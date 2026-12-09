import { indicatorSnapshot, readWeeklyIndicators, recordIndicatorSnapshot } from './indicator-snapshots.mjs';
import { auditCategories, auditCategoryKeys, auditMetrics, riskAssessment } from './grc-calculations.mjs';
import { actionStatusKeys, readProjectProgress, statusCounts, treatmentStatusKeys } from './project-progress.mjs';

const priorities = ['Crítica', 'Alta', 'Média', 'Baixa'];
const priorityRank = value => priorities.includes(value) ? priorities.indexOf(value) : priorities.length;
const dayKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const hasText = value => typeof value === 'string' && Boolean(value.trim());
const assessed = criterion => criterion.status === 'Conforme' || criterion.status === 'Não conforme';

function policyMetrics(state, sections) {
  const current = state.documents.filter(document => document.kind === 'policy-section' && hasText(document.data.content));
  if (!sections.length) {
    const legacy = state.documents.filter(document => document.kind === 'policy' && hasText(document.data.content));
    return { count: legacy.length, withContent: legacy.length, revised: legacy.length };
  }
  const withRevision = new Set(current.map(document => document.data.sectionId));
  return {
    count: sections.length,
    withContent: sections.filter(section => withRevision.has(section.id) || hasText(section.content)).length,
    revised: sections.filter(section => withRevision.has(section.id)).length,
    proposed: sections.filter(section => section.proposal).length,
  };
}

function auditSummary(state, catalog) {
  const criteria = catalog.auditCriteria ?? [];
  const actions = catalog.auditActions ?? [];
  const nonconforming = criteria.filter(criterion => criterion.status === 'Não conforme');
  const criteriaById = new Map(nonconforming.map(criterion => [criterion.id, criterion]));
  const categories = Object.fromEntries(Object.keys(auditCategories).map(key => [key, 0]));
  for (const item of nonconforming) {
    for (const key of auditCategoryKeys(item.controlIds)) categories[key]++;
  }
  const actionsByCriterion = new Map(actions.map(action => [action.criterionId, action]));
  const activeFindings = (catalog.auditFindings ?? []).filter(finding => criteriaById.has(finding.criterionId))
    .map(finding => ({
      id: finding.id, title: finding.title, priority: finding.priority ?? null,
      riskIds: criteriaById.get(finding.criterionId).riskIds ?? [],
      deadlineDays: actionsByCriterion.get(finding.criterionId)?.deadlineDays ?? finding.dueDays ?? null,
    })).sort((first, second) => priorityRank(first.priority) - priorityRank(second.priority)
      || (first.deadlineDays ?? Infinity) - (second.deadlineDays ?? Infinity) || first.id.localeCompare(second.id, 'pt-BR'));
  const controls = records => new Set(records.flatMap(item => item.controlIds ?? [])).size;
  const { total: criteriaCount, ...results } = state.phase1?.metrics.audit ?? auditMetrics(criteria);
  return {
    results: { criteriaCount, ...results }, categories, activeFindings,
    controls: { count: controls(criteria), evaluated: controls(criteria.filter(assessed)) },
    actions: statusCounts(actions, actionStatusKeys),
  };
}

function exposures(risks, criteria, findings) {
  const riskPriorities = new Map();
  for (const finding of findings) {
    for (const id of finding.riskIds) {
      riskPriorities.set(id, Math.min(riskPriorities.get(id) ?? priorities.length, priorityRank(finding.priority)));
    }
  }
  const rank = id => riskPriorities.get(id) ?? priorities.length;
  return risks.map(record => ({ id: record.id, name: record.name, ...riskAssessment(record, criteria) }))
    .filter(risk => Number.isFinite(risk.score))
    .sort((first, second) => second.score - first.score || rank(first.id) - rank(second.id)
      || Number(Boolean(first.reported)) - Number(Boolean(second.reported)) || first.id.localeCompare(second.id, 'pt-BR'))
    .slice(0, 3);
}

function actionEvolution(store, owner) {
  const events = store.all(`WITH statuses AS (
    SELECT c.rowid AS sequence, c.entity AS id, c.created_at AS at, json_extract(a.data,'$.group') AS source,
      CASE WHEN json_extract(c.after_data,'$.field')='status' THEN json_extract(c.before_data,'$.value')
        ELSE json_extract(c.before_data,'$.status') END AS previousStatus,
      CASE WHEN json_extract(c.after_data,'$.field')='status' THEN json_extract(c.after_data,'$.value')
        ELSE json_extract(c.after_data,'$.status') END AS status
    FROM change_log c JOIN grc_catalog a ON a.owner_id=c.owner_id AND a.type='action' AND a.id=c.entity
    WHERE c.owner_id=? AND json_extract(a.data,'$.group') IN ('auditActions','nistActions')
  ) SELECT id, at, source, previousStatus, status FROM statuses
    WHERE previousStatus <> status ORDER BY at, sequence`, owner);
  const days = new Map();
  for (const event of events) {
    const key = actionStatusKeys.get(event.status);
    const at = new Date(event.at);
    if (!key || !actionStatusKeys.has(event.previousStatus) || !Number.isFinite(at.getTime())) continue;
    const day = dayKey.format(at);
    if (!days.has(day)) days.set(day, { day, pending: 0, inProgress: 0, completed: 0, events: [] });
    const point = days.get(day);
    point[key]++;
    point.events.push(event);
  }
  return [...days.values()].slice(-14);
}

export function readDashboard(store, owner, state) {
  const catalog = state.phase1?.catalog ?? {};
  const policy = policyMetrics(state, catalog.policySections ?? []);
  const audit = auditSummary(state, catalog);
  const { activeFindings, ...auditTotals } = audit;
  const dashboard = {
    projects: readProjectProgress(state, catalog), policy, audit: { ...auditTotals, findings: activeFindings.length },
    treatment: statusCounts(state.plans, treatmentStatusKeys),
    actions: statusCounts([...(catalog.auditActions ?? []), ...(catalog.nistActions ?? [])], actionStatusKeys),
    posture: { risks: exposures(state.risks, state.settings.criteria, activeFindings), urgentFinding: activeFindings[0] ?? null },
    evolution: store && state.phase1 ? actionEvolution(store, owner) : [],
  };
  // Modo Privado: grava um retrato novo quando os indicadores mudam (MELHORIAS 4.3) e devolve a série semanal.
  if (store && owner && state.phase1) recordIndicatorSnapshot(store, owner, indicatorSnapshot(state, dashboard));
  return { ...dashboard, weekly: store && owner && state.phase1 ? readWeeklyIndicators(store, owner) : [] };
}
