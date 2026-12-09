import { auditMetrics, DEFAULT_CRITERIA, nistMetrics, riskAssessment } from '../src/grc-calculations.mjs';
import { policySectionState } from './policy-view.js';
import { nistLabels } from './nist-labels.js';
import { actionDeadline, priorityLabel } from './audit-rules.js';

export const simulationSeal = 'Projeto educacional simulado — TechSecure GRC Academy';
export const simulationContext = 'Dados hipotéticos; não representa auditoria real, certificação nem experiência profissional.';
export const simulationNotice = simulationSeal + '. ' + simulationContext;
// Autor registrado nas propriedades dos arquivos quando nenhum nome público é informado.
export const defaultDocumentAuthor = 'TechSecure GRC Academy (projeto educacional simulado)';
export const policySeal = 'Minuta educacional v0.9 — sem aprovação institucional';
export const exportsByKind = {
  project1: { title: 'Matriz de Riscos', file: 'P1_Matriz_de_Riscos' },
  policy: { title: 'Política de Segurança da Informação', file: 'P2_PSI_v0.9' },
  audit: { title: 'Auditoria Interna Simulada', file: 'P3_Auditoria_ISO_27001' },
  nist: { title: 'Avaliação NIST CSF 2.0', file: 'P4_NIST_CSF_2.0' },
  portfolio: { title: 'Portfólio GRC', file: 'Portfolio_GRC' },
};

const timeZone = 'America/Sao_Paulo';
const isoDay = new Intl.DateTimeFormat('sv-SE', { timeZone });
const displayDay = new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short' });
export const missing = value => value === null || value === undefined || value === '' ? 'Não informado' : String(value);
export const list = values => values?.length ? values.join(', ') : 'Não informado';

export function inherentOrigin(risk, current) {
  if (current.reported) return risk.reportedScoreSource || 'Pontuação consolidada';
  return current.score === null ? 'Não avaliado' : (risk.inherentAssessmentOrigin || 'Probabilidade × impacto');
}

export function residualNotes(risk) {
  const manual = risk.residualAssessment;
  const legacy = risk.legacyResidualAssessment ?? (manual ? null : {
    probability: risk.probabilityResidual, impact: risk.impactResidual, rationale: risk.residualJustification,
  });
  return [manual ? `Controles considerados — ${manual.controls}. Justificativa — ${manual.rationale}` : '',
    legacy && (legacy.probability != null || legacy.impact != null || legacy.rationale) ?
      `Registro didático anterior — probabilidade ${missing(legacy.probability)}, impacto ${missing(legacy.impact)}. ${legacy.rationale || ''}`.trim() : '']
    .filter(Boolean).join('\n');
}

function pick(items, ids) {
  if (ids == null) return items;
  const index = new Map(items.map(item => [item.id, item]));
  return [...new Set(ids)].map(id => index.get(id)).filter(Boolean);
}

function policyRecords(state, catalog, ids) {
  const sections = pick(catalog.policySections ?? [], ids).map(section => {
    const { versions } = policySectionState(state, section.id);
    const [current] = versions;
    const links = state.phase1.links ?? [];
    return { ...current, id: section.id, title: section.title,
      riskIds: links.filter(link => link.fromType === 'risk' && link.toType === 'policy' && link.toId === section.id).map(link => link.fromId),
      controlIds: links.filter(link => link.fromType === 'policy' && link.fromId === section.id && link.toType === 'control').map(link => link.toId) };
  });
  const legacy = (state.documents ?? []).filter(item => item.kind === 'policy');
  for (const doc of legacy) {
    if (catalog.policySections?.length && doc.data.section !== 0) continue;
    if (ids && !ids.includes('legado')) continue;
    sections.push({ id: 'Legado', title: state.meta?.policySections?.[doc.data.section] ?? 'Objetivo e abrangência',
      label: `Legado · versão ${doc.version}`, content: doc.data.content, origin: doc.data.origin ?? 'Origem não registrada no legado' });
  }
  return sections;
}

function auditRecords(state, catalog, selection) {
  const findings = pick(catalog.auditFindings ?? [], selection.findings);
  const actions = pick(catalog.auditActions ?? [], selection.auditActions);
  const linked = selection.findings != null ? findings : selection.auditActions != null ? actions : null;
  const criteria = pick(catalog.auditCriteria ?? [], selection.auditCriteria ?? linked?.map(item => item.criterionId));
  const includes = new Set(criteria.map(item => item.id));
  return { plan: catalog.auditPlan?.[0], report: catalog.auditReport?.[0], criteria, metrics: auditMetrics(criteria),
    // Prioridade sugerida pelo risco (quando não há prioridade gravada) e data-limite das ações (MELHORIAS 3.1 e 3.2).
    findings: findings.filter(item => includes.has(item.criterionId)).map(item => ({ ...item, priority: priorityLabel(state, item) })),
    actions: actions.filter(item => includes.has(item.criterionId)).map(item => ({ ...item, deadline: actionDeadline(state, item) })),
    evidence: (state.auditEvidence ?? []).filter(item => includes.has(item.criterionId)) };
}

function nistRecords(state, catalog, selection) {
  const actions = pick(catalog.nistActions ?? [], selection.nistActions);
  const related = (state.phase1?.links ?? []).filter(link => link.fromType === 'nist-practice' && link.toType === 'action');
  const practices = pick(catalog.nistPractices ?? [], selection.practices ?? (selection.nistActions != null ?
    [...new Set(actions.flatMap(item => [...(item.practiceIds ?? []), ...related.filter(link => link.toId === item.id).map(link => link.fromId)]))] : null));
  const ids = new Set(practices.map(item => item.id));
  const visibleActions = selection.practices == null ? actions : actions.flatMap(action => {
    const practiceIds = [...new Set([...(action.practiceIds ?? []), ...related.filter(link => link.toId === action.id).map(link => link.fromId)])]
      .filter(id => ids.has(id));
    return practiceIds.length ? [{ ...action, practiceIds }] : [];
  });
  return { practices, metrics: nistMetrics(practices), names: nistLabels, actions: visibleActions };
}

export function buildExportData(state, { selection = {}, scope = 'Todos os registros', now = new Date() } = {}) {
  const catalog = state.phase1?.catalog ?? {};
  const criteria = state.settings?.criteria ?? DEFAULT_CRITERIA;
  const plans = pick(state.plans ?? [], selection.plans);
  const risks = pick(state.risks ?? [], selection.risks ?? (selection.plans != null ? [...new Set(plans.map(plan => plan.riskId))] : null));
  const riskIds = new Set(risks.map(item => item.id));
  const documents = state.documents ?? [];
  const profile = documents.find(doc => doc.kind === 'portfolio')?.data ?? {};
  return {
    day: isoDay.format(now), date: displayDay.format(now), scope, criteria, appVersion: state.appVersion,
    risks: risks.map(risk => { const current = riskAssessment(risk, criteria); return { ...risk, current, assessmentSource: inherentOrigin(risk, current) }; }),
    plans: plans.filter(item => riskIds.has(item.riskId)),
    policy: policyRecords(state, catalog, selection.policy),
    audit: auditRecords(state, catalog, selection), nist: nistRecords(state, catalog, selection),
    portfolio: { ...profile, presentation: profile.presentation || state.settings?.profile?.presentation,
      lessons: profile.lessons || state.settings?.profile?.lessons },
    historicalProject1: selection.risks == null && selection.plans == null ? documents.find(doc => doc.kind === 'project1-final')?.data : null,
  };
}

export function exportFilename(kind, extension, data) {
  return `TechSecure_${exportsByKind[kind].file}_${data.day}.${extension}`;
}
