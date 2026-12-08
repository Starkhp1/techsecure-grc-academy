import { policySections as legacyPolicySections } from './domain.mjs';
import { auditActionsV2, auditCriteriaV2, auditFindingsV2, auditReportV2, policySectionsV2 } from './phase1-policy-audit.mjs';
import { nistActionsV2, nistPracticesV2, riskModelsV2 } from './phase1-learning-nist.mjs';

const projectIds = ['project1', 'policy', 'audit', 'nist'];
const categories = new Map([
  ['Gestão de riscos', ['project1']],
  ['Governança e ISO 27001', ['policy']],
  ['Auditoria e compliance', ['audit']],
  ['Continuidade e recuperação', ['project1', 'nist']],
  ['Indicadores e frameworks', ['nist']],
]);

// Temas compartilhados explicitamente nos cenários dos projetos.
const sharedConcepts = new Map([
  ['grc', projectIds], ['controles', projectIds], ['mfa', projectIds],
  ['iso-27001', ['policy', 'audit']], ['iso-27002', ['policy', 'audit']],
  ['sgsi', ['policy', 'audit']], ['soa', ['policy', 'audit']], ['anexo-a', ['policy', 'audit']],
  ['iso-27005', ['project1']], ['menor-privilegio', ['project1', 'policy']],
  ['segregacao-funcoes', ['project1', 'policy']], ['gestao-acessos', projectIds],
  ['lgpd', ['project1', 'policy']], ['offboarding', projectIds],
  ['teste-restauracao', projectIds], ['backup', ['project1', 'policy', 'nist']],
  ['kpi', projectIds], ['kri', projectIds], ['gestao-fornecedores', projectIds],
]);

const resourceProjects = new Map([
  ['risk', 'project1'], ['policySection', 'policy'], ['auditCriterion', 'audit'],
  ['auditFinding', 'audit'], ['nistPractice', 'nist'],
]);

export const actionStatusKeys = new Map([
  ['Pendente', 'pending'], ['Em andamento', 'inProgress'], ['Concluído mediante registro', 'completed'],
]);
export const treatmentStatusKeys = new Map([...actionStatusKeys, ['Concluído', 'completed']]);

export function statusCounts(records, statusKeys) {
  const counts = { pending: 0, inProgress: 0, completed: 0, unknown: 0 };
  for (const record of records) counts[statusKeys.get(record.status) ?? 'unknown']++;
  return { count: records.length, ...counts };
}

const hasText = value => typeof value === 'string' && Boolean(value.trim());
const hasFields = (record, fields) => Boolean(record && fields.every(field => hasText(record[field])));

function matchesReference(records, reference, complete) {
  const byId = new Map((records ?? []).map(record => [record.id, record]));
  return reference.every(({id}) => {
    const record = byId.get(id);
    return record && complete(record);
  });
}

function contentByProject(state, catalog) {
  const documents = state.documents ?? [];
  const legacyPolicy = documents.filter(document => document.kind === 'policy' && hasText(document.data?.content));
  const revisedSections = new Set(documents.filter(document => document.kind === 'policy-section' &&
    hasText(document.data?.content)).map(document => document.data.sectionId));
  const riskFields = ['asset', 'threat', 'vulnerability', 'description'];
  const planFields = ['objective', 'scope', 'criteria', 'methodology'];
  const auditPlan = (catalog.auditPlan ?? []).some(plan => hasFields(plan, planFields));
  const auditReport = (catalog.auditReport ?? []).some(report => matchesReference(report.sections,
    auditReportV2.sections, section => hasFields(section, ['title', 'content'])));
  const hasAction = action => hasFields(action,['title','responsible','expectedEvidence']) &&
    Number.isInteger(action.deadlineDays) && action.deadlineDays > 0;
  const policy = catalog.policySections?.length
    ? matchesReference(catalog.policySections, policySectionsV2, section =>
        hasText(section.title) && (hasText(section.content) || revisedSections.has(section.id) ||
          legacyPolicy.some(document => document.data.section === section.legacyIndex)))
    : legacyPolicySections.every((_, index) => legacyPolicy.some(document => document.data.section === index));
  return {
    project1: documents.some(document => document.kind === 'project1-final' && hasText(document.data?.content))
      || matchesReference(catalog.riskModels, riskModelsV2, model => hasFields(model, [...riskFields, 'title', 'recommendedControls']))
      || matchesReference(state.risks, riskModelsV2, risk => hasFields(risk, [...riskFields, 'name', 'controls'])),
    policy,
    audit: auditPlan && auditReport && matchesReference(catalog.auditCriteria, auditCriteriaV2, criterion =>
      hasFields(criterion, ['criterion', 'question', 'expectedEvidence']))
      && matchesReference(catalog.auditFindings, auditFindingsV2, finding =>
        hasFields(finding, ['criterionId', 'title', 'conclusion']))
      && matchesReference(catalog.auditActions, auditActionsV2, hasAction),
    nist: matchesReference(catalog.nistPractices, nistPracticesV2, practice =>
      hasFields(practice, ['functionCode', 'category', 'title', 'justification']))
      && matchesReference(catalog.nistActions, nistActionsV2, hasAction),
  };
}

function studyMaterials(catalog) {
  const item = (record, projects) => ({ studied: record.studied === true, projects: new Set(projects) });
  const glossary = new Map((catalog.glossary ?? []).map(concept => [
    concept.id, item(concept, sharedConcepts.get(concept.id) ?? categories.get(concept.category)),
  ]));
  const cards = new Map((catalog.interviewCards ?? []).map(card => {
    const topics = (card.glossaryIds ?? []).flatMap(id => [...(glossary.get(id)?.projects ?? [])]);
    return [card.id, item(card, topics.length ? topics : categories.get(card.category))];
  }));
  const activities = (catalog.studySchedule ?? []).flatMap(day => (day.activities ?? []).map(activity =>
    item(activity, (activity.resources ?? []).flatMap(resource => {
      if (resourceProjects.has(resource.kind)) return [resourceProjects.get(resource.kind)];
      if (resource.kind === 'glossary') return [...(glossary.get(resource.id)?.projects ?? [])];
      if (resource.kind === 'interviewCard') return [...(cards.get(resource.id)?.projects ?? [])];
      return [];
    }))));
  return [...glossary.values(), ...cards.values(), ...activities].filter(material => material.projects.size > 0);
}

function studyCounts(materials) {
  const materialCount = materials.length;
  const studied = materials.filter(item => item.studied).length;
  return { studied, materialCount, percent: materialCount ? Math.round(studied / materialCount * 1000) / 10 : 0 };
}

function actionsForProjects(state, catalog) {
  const audit = catalog.auditActions ?? [];
  const nist = catalog.nistActions ?? [];
  const byId = new Map([...audit, ...nist].map(action => [action.id, action]));
  const sections = new Set((catalog.policySections ?? []).map(section => section.id));
  const linkedPolicyActions = (state.phase1?.links ?? []).flatMap(link => {
    if (link.fromType === 'policy' && link.toType === 'action' && sections.has(link.fromId)) return [link.toId];
    if (link.toType === 'policy' && link.fromType === 'action' && sections.has(link.toId)) return [link.fromId];
    return [];
  });
  const policy = [...new Set(linkedPolicyActions)].map(id => byId.get(id)).filter(Boolean);
  return { project1: state.plans ?? [], policy, audit, nist };
}

export function readProjectProgress(state, catalog = state.phase1?.catalog ?? {}) {
  const content = contentByProject(state, catalog);
  const materials = state.readOnly ? [] : studyMaterials(catalog);
  const actions = actionsForProjects(state, catalog);
  const validated = !state.readOnly && (
    (state.documents ?? []).some(document => document.kind === 'project1-final' && document.data?.educationallyCompleted === true)
    || (state.risks ?? []).some(risk => risk.educationalCompletion?.confirmed === true));
  const items = projectIds.map(id => {
    const records = actions[id];
    const { pending, inProgress, completed } = statusCounts(records, id === 'project1' ? treatmentStatusKeys : actionStatusKeys);
    return {
      id, elaborated: content[id],
      study: state.readOnly ? null : studyCounts(materials.filter(material => material.projects.has(id))),
      actions: { pending, inProgress, completed, verified: records.filter(record => record.evidenceVerified === true).length },
      historicalValidation: id === 'project1' && validated,
    };
  });
  return { count: items.length, withContent: items.filter(item => item.elaborated).length,
    study: state.readOnly ? null : studyCounts(materials), items };
}
