import { buildShareableExportData, reservedText, shareableCell } from './export-privacy.js';
import { policyComparisonState, policySectionState } from './policy-view.js';
import { riskRelationGroups } from './risk-relations.js';
import { unique } from './export-xlsx-layout.js';
import { soaJustification, soaRows } from './soa.js';
import { auditBaseDate } from './audit-rules.js';
import { displayFindingId } from './display-ids.js';

const historyFields = {
  name:'Nome', title:'Título', description:'Descrição', process:'Processo', asset:'Ativo', threat:'Ameaça',
  vulnerability:'Vulnerabilidade', consequences:'Consequências', probability:'Probabilidade', impact:'Impacto',
  probabilityJustification:'Justificativa da probabilidade', impactJustification:'Justificativa do impacto',
  reportedScore:'Nível consolidado', existingControls:'Controles existentes', controls:'Controles',
  strategy:'Estratégia', owner:'Responsável', responsible:'Responsável', priority:'Prioridade',
  deadline:'Prazo', deadlineDays:'Prazo em dias', dueDays:'Prazo em dias', evidence:'Evidência',
  residualAssessment:'Avaliação manual do residual', closingEvidence:'Evidência de encerramento',
  status:'Situação', classification:'Classificação', version:'Versão', origin:'Origem do conteúdo',
  implementationStatus:'Situação da implementação', current:'Perfil atual', target:'Perfil-alvo',
  justification:'Justificativa', assessmentEvidence:'Evidência de reavaliação', criterion:'Critério',
  question:'Pergunta', observations:'Observações', expectedEvidence:'Evidência esperada',
  presentedEvidence:'Evidência apresentada', objective:'Objetivo', scope:'Escopo', criteria:'Critérios',
  methodology:'Metodologia', durationBusinessDays:'Duração em dias úteis', date:'Data',
  kind:'Tipo de evidência', filename:'Arquivo anexado', correction:'Correção imediata',
  correctiveAction:'Ação corretiva', conclusion:'Conclusão', riskIds:'Riscos vinculados', controlIds:'Controles vinculados',
};
const safeHistoryOrigins = new Set(['Edição direta', 'Desfazer', 'Refazer', 'Edição em planilha',
  'Desfazer edição', 'Refazer edição', 'Edição manual', 'Registro do sistema']);
const historyEvents = new Set(['Seção da PSI versionada','Evidência simulada cadastrada','Constatação simulada cadastrada',
  'Ação corretiva criada','Prática NIST reavaliada','Ação de melhoria NIST atualizada','Registro de auditoria editado',
  'Evidência anexada','Conclusão educacional incorporada do relatório final',
  'Relatório final e dez planos incorporados','Risco atualizado','Risco criado','Avaliação manual de risco residual']);

function pickClean(clean, item, keys) {
  return Object.fromEntries(keys.split(' ').map(key => [key, clean(item?.[key], key)]));
}

function addRecords(index, clean, module, type, records) {
  for (const record of records ?? []) {
    const id = clean(record.id, 'id');
    if (!id || id === reservedText) continue;
    index.set(record.id, { id, module, type, title: clean(record.name || record.title, 'title') || id,
      origin: clean(record.origin ?? record.source, 'origin') });
  }
}

function policyVersions(state, clean, sections) {
  return sections.flatMap(section => {
    const versions = section.id === 'Legado' ? (state.documents ?? [])
      .filter(doc => doc.kind === 'policy' && doc.data.section === 0)
      .flatMap(doc => policyComparisonState(state, 'legacy~' + doc.id)?.versions ?? []) :
      policySectionState(state, section.id)?.versions ?? [];
    return versions.map(item => ({ ...pickClean(clean,item,'label origin date content'), sectionId:section.id, title:section.title }));
  });
}

function historyValue(clean, field, value) {
  if (field === 'filename') return value ? reservedText : null;
  if (field === 'residualAssessment' && value && typeof value === 'object') {
    return ['probability','impact','score','classification','controls','rationale']
      .map(key => clean(value[key], key)).filter(value => value != null && value !== '').join(' · ');
  }
  const result = clean(value, field);
  return Array.isArray(result) ? unique(result).join(', ') : result;
}

function historyRows(changes, records, visible, clean, full) {
  return (changes ?? []).flatMap(event => {
    const record = records.get(event.entity);
    if (!record || (!visible.has(record.id) && !(full && record.type === 'context'))) return [];
    const before = event.before ?? {};
    const after = event.after ?? {};
    const fields = after.field && Object.hasOwn(historyFields, after.field) ? [after.field] :
      Object.keys(historyFields).filter(key => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null));
    const origin = safeHistoryOrigins.has(after.origin) ? after.origin :
      safeHistoryOrigins.has(event.action) ? event.action : (clean(after.origin,'origin') || 'Registro do sistema');
    const operation = historyEvents.has(event.action) ? event.action : 'Alteração registrada';
    const date = clean(event.createdAt,'date');
    return (fields.length ? fields : [null]).map(field => ({
      module:record.module, id:record.id, field:historyFields[field] ?? 'Registro', date, operation, origin,
      before:field ? historyValue(clean,field,after.field ? before.value ?? after.previous : before[field]) : null,
      after:field ? historyValue(clean,field,after.field ? after.value : after[field]) : null,
    }));
  });
}

export function buildWorkbookData(state, reference, options) {
  const data = buildShareableExportData(state, reference, options);
  const clean = shareableCell(state,reference);
  const catalog = state.phase1?.catalog ?? {};
  const links = state.phase1?.links ?? [];
  const canonical = reference.phase1?.catalog ?? {};
  const records = new Map();
  addRecords(records,clean,'P1','Risco',state.risks);
  addRecords(records,clean,'P2','PSI',catalog.policySections);
  addRecords(records,clean,'P3','Controle ISO',catalog.isoControls);
  addRecords(records,clean,'P3','Critério',catalog.auditCriteria);
  addRecords(records,clean,'P3','Constatação',catalog.auditFindings);
  addRecords(records,clean,'P3','Ação de auditoria',catalog.auditActions);
  addRecords(records,clean,'P4','Prática NIST',catalog.nistPractices);
  addRecords(records,clean,'P4','Melhoria NIST',catalog.nistActions);
  records.set('PLANO-AUDITORIA', { id:'PLANO-AUDITORIA', module:'P3', type:'context' });
  records.set('Projeto 1', { id:'Projeto 1', module:'P1', type:'context' });
  const plans = new Map((state.plans ?? []).map(plan => [plan.id,plan]));
  const planIds = options?.selection?.plans ?? [...plans.keys()];
  const activePlans = new Map(unique(planIds).map(id => plans.get(id)).filter(plan => plan &&
    data.risks.some(risk => risk.id === clean(plan.riskId,'riskId')))
    .map((plan,index) => [plan.id, 'PT-' + String(index + 1).padStart(3,'0')]));
  for (const [raw,id] of activePlans) records.set(raw,{ id, module:'P1', type:'Tratamento' });
  const exportedPlans = [...activePlans.values()];
  data.plans = data.plans.map((item,index) => ({ ...item, id:exportedPlans[index] ?? 'PT-' + String(index + 1).padStart(3,'0') }));
  const riskById = new Map(state.risks.map(item => [clean(item.id,'id'),item]));
  data.risks = data.risks.map(item => {
    const source = riskById.get(item.id);
    const attachments = state.evidenceFiles?.filter(file=>file.riskId===source?.id).length ?? 0;
    const evidence = [item.evidence,attachments ? `Anexos registrados: ${attachments}.` : null].filter(Boolean).join('\n');
    return { ...item, ...pickClean(clean,source,'origin source'), evidence };
  });
  if (data.audit.plan) data.audit.plan.type = clean(catalog.auditPlan?.[0]?.type,'type');
  data.audit.criteria = data.audit.criteria.map(item => ({ ...item, ...pickClean(clean,
    catalog.auditCriteria?.find(criterion => criterion.id === item.id),'references riskIds correctiveAction actionId dueDays actionStatus closingEvidence') }));
  data.audit.findings = data.audit.findings.map(item => ({ ...item, ...pickClean(clean,
    catalog.auditFindings?.find(finding => finding.id === item.id),'controlIds riskIds expectedEvidence result status actionId criterion') }));
  data.audit.actions = data.audit.actions.map(item => ({ ...item,
    // Início = data da auditoria (modo Privado). No modo público fica vazio, e a planilha não calcula atraso.
    date:clean(catalog.auditActions?.find(action=>action.id===item.id)?.date,'date') ?? (state.readOnly ? undefined : auditBaseDate(state)) }));
  const criterionIds = new Set(data.audit.criteria.map(item=>item.id));
  const evidenceDates = (state.auditEvidence ?? []).filter(item=>criterionIds.has(item.criterionId)).map(item=>clean(item.createdAt,'date'));
  data.audit.evidence = data.audit.evidence.map((item,index) => ({ ...item,
    id:'EV-' + String(index + 1).padStart(3,'0'), date:evidenceDates[index] }));
  data.nist.practices = data.nist.practices.map(item => {
    const incoming = links.filter(link => link.toType === 'nist-practice' && link.toId === item.id);
    const criterionIds = incoming.filter(link => link.fromType === 'audit-criterion').map(link => link.fromId);
    const relatedCriteria = catalog.auditCriteria?.filter(criterion => criterionIds.includes(criterion.id)) ?? [];
    const actionIds = links.filter(link => link.fromType === 'nist-practice' && link.fromId === item.id && link.toType === 'action').map(link => link.toId);
    const relatedActions = catalog.nistActions?.filter(action => actionIds.includes(action.id)) ?? [];
    return { ...item, riskIds:unique([...incoming.filter(link => link.fromType === 'risk').map(link => link.fromId),
      ...relatedCriteria.flatMap(criterion => criterion.riskIds ?? [])]).map(id => clean(id,'riskId')),
      controlIds:unique(relatedCriteria.flatMap(criterion => criterion.controlIds ?? [])).map(id => clean(id,'id')),
      expected:unique(relatedActions.map(action => clean(action.expectedEvidence,'expectedEvidence'))),
    };
  });
  const visible = new Set([data.risks,data.plans,data.policy,data.audit.criteria,data.audit.findings,data.audit.actions,
    data.nist.practices,data.nist.actions].flat().map(item => item.id));
  const selectedModules = new Set();
  if (options?.selection?.policy != null) selectedModules.add('P2');
  if (options?.selection?.auditCriteria != null || options?.selection?.findings != null || options?.selection?.auditActions != null) selectedModules.add('P3');
  if (options?.selection?.practices != null || options?.selection?.nistActions != null) selectedModules.add('P4');
  const diagram = state.risks.flatMap(risk => {
    const id = clean(risk.id,'id');
    if (!id || id === reservedText || !visible.has(id)) return [];
    const groups = Object.fromEntries(riskRelationGroups(state,risk.id).map(group => [group.type,group.items.map(item=>item.id)]));
    groups.nist.push(...data.nist.practices.filter(practice=>practice.riskIds.includes(id)).map(practice=>practice.id));
    const related = Object.fromEntries(Object.entries(groups).map(([type,ids])=>[type,
      unique(ids).map(id=>records.get(id)).filter(item=>item && (!selectedModules.has(item.module) ||
        item.type === 'Controle ISO' || visible.has(item.id)))]));
    const matches = module => Object.values(related).flat().some(item=>item.module===module && item.type!=='Controle ISO');
    if ([...selectedModules].some(module=>!matches(module))) return [];
    return [{ risk:records.get(risk.id), ...related,
      treatment:data.plans.filter(plan => plan.riskId === id).map(plan => ({ id:plan.id, title:plan.title, type:'Tratamento', module:'P1', origin:plan.authorSource ?? plan.source })) }];
  });
  const ref = catalog.portfolioReflections?.[0];
  const savedPortfolio = state.documents?.find(item=>item.kind==='portfolio')?.data;
  const settingsProfile = state.settings?.profile;
  const portfolioOrigins = Object.fromEntries(['presentation','methodologies','conclusions','lessons'].map(key=>{
    const record = savedPortfolio?.[key] ? savedPortfolio : settingsProfile;
    return [key, record?.[key] ? clean(record.origins?.[key] ?? record.origin ?? 'Origem não registrada','origin') : undefined];
  }));
  return { ...data, diagram, readOnly:Boolean(state.readOnly),
    history:historyRows(state.changes,records,visible,clean,!Object.keys(options?.selection ?? {}).length),
    policyVersions:policyVersions(state,clean,data.policy),
    policyReference:Object.fromEntries((canonical.policySections ?? []).map(section => [section.id,section.content])),
    controls:(catalog.isoControls ?? []).map(item => pickClean(clean,item,'id title origin')),
    soa:soaRows(state).map(row => ({ ...row, title:clean(row.title,'title'), riskIds:clean(row.riskIds,'riskIds'),
      justification:soaJustification(row, id => clean(id,'id')),
      findingIds:row.findingIds.map(displayFindingId) })),
    glossary:(catalog.glossary ?? []).map(item => pickClean(clean,item,'id term shortDefinition techSecureExample origin')),
    portfolioModel:{ ...pickClean(clean,ref,'conclusions lessons origin') }, portfolioOrigins,
  };
}
