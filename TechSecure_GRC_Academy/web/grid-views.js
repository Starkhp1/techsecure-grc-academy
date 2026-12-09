import { assessment } from './exports.js';
import { renderDataGrid } from './data-grid.js';
import { infoTipAttributes, interactionRecordHref, originNotes } from './interactions.js';
import { auditCategories, auditCategoryKeys } from '../src/grc-calculations.mjs';
import { nistFunctionLabel } from './nist-labels.js';
import { matrixMode, matrixRiskRows } from './risk-matrix-view.js';
import { displayDay, plural } from './text-format.js';
import { deadlineState, isOpenPlan } from './plan-deadlines.js';
import { canonicalResponsible, responsibleOptions } from '../src/responsible-names.mjs';
import { riskMatrixPosition } from './risk-matrix.js';
import { displayFindingId } from './display-ids.js';
import { soaJustification, soaRiskText, soaRows, soaSituations } from './soa.js';
import { actionDeadline, actionDeadlineState, findingPriorities, priorityLabel, priorityNote } from './audit-rules.js';

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const display = (value) => value === null || value === undefined || value === '' ? '—' : escape(value);
const evidenceEdit = { type: 'text', nullable: true, maxLength: 12000 };
// Responsável: lista fixa (MELHORIAS 3.7). O valor gravado fora da lista continua disponível na própria linha.
const responsibleEditFor = key => ({ type: 'select', options: row => responsibleOptions(canonicalResponsible(row?.[key])) });
// Responsável exibido e filtrado pelo nome unificado da área; o valor gravado não muda.
const responsibleColumn = (key, extra = {}) => ({ key, label: 'Responsável', groupable: true, edit: responsibleEditFor(key),
  value: row => canonicalResponsible(row[key]), ...extra });
const auditResults = ['Conforme', 'Não conforme', 'Não avaliado', 'Não aplicável'];
const explanation = {
  'Não avaliado': 'A avaliação ainda carece de informação suficiente para uma conclusão.',
  'Não aplicável': 'A análise registrou a ausência de aplicabilidade ao escopo simulado.',
  'Conforme': 'A evidência hipotética atende ao critério da amostra simulada.',
  'Não conforme': 'A evidência hipotética sustenta um desvio em relação ao critério avaliado.',
  'Pendente': 'A atividade proposta ainda aguarda implementação ou registro.',
  'Em andamento': 'O trabalho correspondente está em execução.',
  'Concluído mediante registro': 'O encerramento possui registro. A verificação de eficácia é uma etapa distinta.',
  'Atrasado': 'O prazo registrado já passou e o registro ainda não foi concluído. Calculado com a data de hoje; o status gravado não muda.',
  'No prazo': 'O prazo registrado ainda não venceu.',
  'Sem prazo': 'O plano não tem prazo registrado.',
  'Prioridade a definir': 'A constatação ainda não tem prioridade registrada.',
  ...originNotes,
};
const statusClass = {
  'Conforme': 'low', 'Não conforme': 'critical', 'Não avaliado': 'unknown', 'Não aplicável': 'unknown',
  'Pendente': 'unknown', 'Em andamento': 'blue', 'Concluído': 'teal', 'Concluído mediante registro': 'teal',
  'Atrasado': 'critical', 'No prazo': 'low', 'Sem prazo': 'unknown', 'Prioridade a definir': 'unknown',
};

export function contextualTerm(term) {
  return `<button type="button" class="term-tip" ${infoTipAttributes({ term })}>${escape(term)}</button>`;
}

function infoBadge(value, key = statusClass[value] || 'unknown', title = value, detail = explanation[value]) {
  if (!value) return '—';
  if (!detail) return `<span class="pill ${key}">${escape(value)}</span>`;
  return `<button type="button" class="pill pill-tip ${key}" ${infoTipAttributes({ title, short: detail })}>${escape(value)}</button>`;
}

function recordLink(kind, id, label = id) {
  return `<a class="link business-id" href="${escape(interactionRecordHref(kind, id))}">${escape(label)}</a>`;
}

function riskLink(id) {
  return `<a class="link business-id" href="#/risk/${encodeURIComponent(id)}">${escape(id)}</a>`;
}

function auditLink(id) {
  return id ? `<a class="link business-id" href="#/audit/${encodeURIComponent(id)}">${escape(displayFindingId(id))}</a>` : '—';
}

function auditRows(state, catalog) {
  const actions = new Map((catalog?.auditActions ?? []).map(action => [action.criterionId, action]));
  const closing = new Map((state.auditEvidence ?? []).filter(item => item.kind === 'encerramento').reverse().map(item => [item.criterionId, item.title]));
  return (catalog?.auditCriteria ?? []).map(row => {
    const action = actions.get(row.id);
    return { ...row, correctiveAction: action?.title ?? null, deadlineDays: action?.deadlineDays ?? row.dueDays,
      actionStatus: action?.status ?? row.actionStatus, closingEvidence: action?.closingEvidence || closing.get(row.id) || row.closingEvidence };
  });
}

export function gridRows(state, id, query = new URLSearchParams()) {
  const catalog = state.phase1?.catalog;
  if (id === 'riscos') return matrixRiskRows(state,query);
  if (id === 'tratamento') return state.plans;
  if (id === 'auditoria') return auditRows(state, catalog);
  if (id === 'constatacoes') return catalog?.auditFindings || [];
  if (id === 'acoes') return catalog?.auditActions || [];
  if (id === 'soa') return soaRows(state);
  if (id === 'nist') return (catalog?.nistPractices || []).filter(row =>
    (!query.get('function') || row.functionCode === query.get('function')) && (!query.get('category') || row.category === query.get('category')));
  return [];
}

export const gridTypes = {
  riscos: 'risk', tratamento: 'treatment', auditoria: 'audit-criterion', constatacoes: 'finding', acoes: 'action', nist: 'nist-practice',
};

function selectEdit(options, confirm = false) {
  return { type: 'select', options: options.map(value => [value, value]), confirm };
}

function numberEdit(min, max, confirm = false) {
  return { type: 'number', min, max, integer: true, nullable: true, confirm };
}

function riskColumns(criteria, plans = []) {
  const calculated = (row) => assessment(row, criteria);
  const treatment = row => plans.find(plan => plan.riskId === row.id)?.status ?? 'Sem plano';
  return [
    { key: 'id', label: 'ID', render: riskLink },
    { key: 'name', label: 'Risco', edit: { type: 'text', minLength: 3, maxLength: 200 } },
    { key: 'asset', label: 'Ativo', edit: evidenceEdit, groupable: true },
    { key: 'probability', label: 'Probabilidade', edit: numberEdit(1, 5, 'Confirme a alteração da probabilidade corporativa.') },
    { key: 'impact', label: 'Impacto', edit: numberEdit(1, 5, 'Confirme a alteração do impacto corporativo.') },
    { key: 'score', label: 'Nível', value: row => calculated(row).score, render: (value, row) => {
      const risk = calculated(row);
      const formula = risk.reported ? 'Pontuação consolidada do relatório histórico.' : 'Nível = probabilidade × impacto.';
      return infoBadge(value ?? 'Não avaliado', risk.key, 'Nível de risco', formula);
    }, cellClass: (_value, row) => `risk-cell risk-${calculated(row).key}` },
    { key: 'severity', label: 'Criticidade', value: row => calculated(row).label, render: (value, row) => infoBadge(value, calculated(row).key, 'Criticidade', `Faixas da metodologia corporativa: 1–${criteria.low}, ${criteria.low+1}–${criteria.moderate}, ${criteria.moderate+1}–${criteria.high} e ${criteria.high+1}–25.`), groupable: true },
    responsibleColumn('owner'),
    { key: 'status', label: 'Exercício', render: value => infoBadge(value, statusClass[value], 'Exercício', 'Situação do exercício de análise deste risco na Academy.'), groupable: true },
    { key: 'treatment', label: 'Tratamento', value: treatment, render: value => infoBadge(value, statusClass[value], 'Tratamento', 'Situação do plano de tratamento vinculado ao risco.'), groupable: true },
  ];
}

function treatmentColumns(state) {
  const withDeadlines = (state?.plans ?? []).some(plan => deadlineState(plan) !== 'Sem prazo');
  return [
    { key: 'riskId', label: 'Risco vinculado', render: riskLink, groupable: true },
    { key: 'title', label: 'Tratamento', edit: { type: 'text', minLength: 3, maxLength: 300 } },
    { key: 'strategy', label: 'Estratégia', groupable: true },
    responsibleColumn('owner'),
    { key: 'deadline', label: 'Prazo', render: value => value ? escape(displayDay(value)) : '—', edit: { type: 'date', nullable: true } },
    ...(withDeadlines ? [{ key: 'deadlineState', label: 'Situação do prazo', value: row => deadlineState(row), render: value => infoBadge(value), groupable: true }] : []),
    { key: 'open', label: 'Em aberto', hidden: true, groupable: true, value: row => isOpenPlan(row) ? 'Sim' : 'Não' },
    { key: 'status', label: 'Situação da ação', groupable: true, render: value => infoBadge(value), edit: selectEdit(['Pendente', 'Em andamento', 'Concluído'], 'Confirme a mudança de situação do plano.') },
    { key: 'evidence', label: 'Evidência', hidden: true, edit: evidenceEdit },
    { key: 'authorSource', label: 'Origem', hidden: true, groupable: true, render: value => infoBadge(value) },
  ];
}

function auditColumns() {
  return [
    { key: 'id', label: 'ID', render: auditLink },
    { key: 'title', label: 'Tema' },
    { key: 'controls', label: 'Referência', value: row => row.references.join(' · '), render: (_value, row) => row.controlIds.map(id => recordLink('control', id)).join(' · ') },
    { key: 'category', label: 'Categoria do controle', hidden: true, value: row => auditCategoryKeys(row.controlIds).map(key => auditCategories[key]).join(' · ') },
    { key: 'criterion', label: 'Critério aplicável', hidden: true, long: true },
    { key: 'question', label: 'Pergunta de auditoria', hidden: true, long: true },
    { key: 'status', label: 'Resultado', groupable: true, render: value => infoBadge(value), edit: selectEdit(auditResults, 'Confirme a alteração do resultado de auditoria.') },
    { key: 'risks', label: 'Risco associado', value: row => row.riskIds.join(' · '), render: (_value, row) => row.riskIds.map(riskLink).join(' · ') || '—' },
    responsibleColumn('owner'),
    { key: 'deadlineDays', label: 'Prazo', value: row => Number.isFinite(row.deadlineDays) ? plural(row.deadlineDays, 'dia', 'dias') : null },
    { key: 'actionStatus', label: 'Status da ação', groupable: true, render: value => infoBadge(value) },
    { key: 'presentedEvidence', label: 'Evidência apresentada', hidden: true, long: true, edit: evidenceEdit },
    { key: 'expectedEvidence', label: 'Evidência esperada', hidden: true, long: true },
    { key: 'observations', label: 'Observações', hidden: true, long: true, edit: evidenceEdit },
    { key: 'correctiveAction', label: 'Ação corretiva', hidden: true, render: (value, row) => value ? `${auditLink(row.actionId)} · ${escape(value)}` : '—' },
    { key: 'closingEvidence', label: 'Evidência de encerramento', hidden: true, long: true },
    { key: 'origin', label: 'Origem', hidden: true, render: value => infoBadge(value) },
  ];
}

function findingColumns(state) {
  return [
    // A busca, a ordenação e o CSV usam o ID exibido; o link continua com o ID gravado.
    { key: 'id', label: 'Constatação', value: row => displayFindingId(row.id), render: (_value, row) => auditLink(row.id) },
    { key: 'kind', label: 'Tipo', groupable: true, value: row => /^NC-/.test(row.id ?? '') ? 'Não conformidade formal' : 'Constatação' },
    { key: 'title', label: 'Tema' },
    { key: 'criterionId', label: 'Critério vinculado', render: auditLink },
    // Sem prioridade gravada: sugestão pelo nível do risco vinculado (MELHORIAS 3.1). Só a prioridade gravada conta na postura.
    { key: 'priority', label: 'Prioridade', groupable: true, value: row => priorityLabel(state, row),
      render: (value, row) => value === 'Prioridade a definir' ? infoBadge(value)
        : row.priority ? escape(value) : infoBadge(value, 'unknown', 'Prioridade sugerida', priorityNote(state, row)),
      edit: { ...selectEdit(findingPriorities, 'Confirme a prioridade da constatação.'), initial: row => row.priority || priorityLabel(state, row).split(' (')[0] } },
    responsibleColumn('owner'),
    { key: 'evidence', label: 'Evidência simulada', hidden: true, long: true },
    { key: 'origin', label: 'Origem', hidden: true, render: value => infoBadge(value) },
  ];
}

function actionColumns(state) {
  return [
    { key: 'id', label: 'ID', render: auditLink },
    { key: 'title', label: 'Ação' },
    { key: 'criterionId', label: 'Critério', render: auditLink },
    { key: 'findingId', label: 'Constatação', value: row => displayFindingId(row.findingId) || null, render: (_value, row) => auditLink(row.findingId), hidden: true },
    responsibleColumn('responsible'),
    { key: 'deadlineDays', label: 'Prazo (dias)', edit: numberEdit(1, 3650) },
    // Data-limite = data da auditoria + prazo (MELHORIAS 3.2). A situação do prazo só aparece no modo Privado.
    { key: 'deadline', label: 'Data-limite', value: row => actionDeadline(state, row), render: value => value ? escape(displayDay(value)) : '—' },
    ...(state.readOnly ? [] : [{ key: 'deadlineState', label: 'Situação do prazo', groupable: true, value: row => actionDeadlineState(state, row), render: value => infoBadge(value) }]),
    { key: 'status', label: 'Status', groupable: true, render: value => infoBadge(value), edit: selectEdit(['Pendente', 'Em andamento', 'Concluído mediante registro'], 'Confirme a mudança de situação da ação.') },
    { key: 'expectedEvidence', label: 'Evidência esperada', hidden: true, long: true },
    { key: 'closingEvidence', label: 'Registro de encerramento', long: true, edit: evidenceEdit },
  ];
}

// Declaração de Aplicabilidade: somente leitura, calculada dos vínculos gravados.
function soaColumns() {
  const ids = (key, link, label = id => id) => ({ key, value: row => row[key].map(label).join(', ') || null,
    render: (_value, row) => row[key].length ? row[key].map(link).join(' ') : '—' });
  const soaClass = { Simulado: 'blue', Proposto: 'unknown', Pendente: 'pending' };
  return [
    { key: 'id', label: 'Controle', render: value => recordLink('control', value) },
    { key: 'title', label: 'Título' },
    { key: 'category', label: 'Tema', groupable: true, hidden: true },
    { key: 'applicable', label: 'Aplicável', groupable: true },
    { key: 'justification', label: 'Justificativa', long: true, csv: (row, clean) => soaJustification(row, id => clean(id, 'id')) },
    { key: 'situation', label: 'Situação', groupable: true, render: value => infoBadge(value, soaClass[value], value, soaSituations[value]) },
    { key: 'result', label: 'Resultado na auditoria', groupable: true, value: row => row.result,
      render: value => value ? infoBadge(value) : '<span class="muted">Sem critério na amostra</span>' },
    { ...ids('riskIds', riskLink), label: 'Riscos', value: row => soaRiskText(row) || null,
      render: (_value, row) => row.allRisks ? `<span class="pill unknown">${escape(soaRiskText(row))}</span>` : row.riskIds.map(riskLink).join(' ') || '—' },
    { ...ids('policyIds', id => `<a class="link business-id" href="#/policy/${encodeURIComponent(id)}">${escape(id)}</a>`), label: 'Seções da PSI' },
    { ...ids('criterionIds', auditLink), label: 'Critérios', hidden: true },
    { ...ids('findingIds', auditLink, displayFindingId), label: 'Constatações' },
  ];
}

function nistColumns(labels) {
  const didacticScale = selectEdit([0, 1, 2, 3, 4], 'Confirme a alteração no perfil didático.');
  didacticScale.options = [[null, 'Não avaliado'], ...didacticScale.options];
  const scaleValue = value => value == null ? infoBadge('Não avaliado') : display(value);
  return [
    { key: 'id', label: 'Prática', render: value => `<a class="link business-id" href="#/nist/${encodeURIComponent(value)}">${escape(value)}</a>` },
    { key: 'title', label: 'Descrição' },
    { key: 'functionCode', label: 'Função', value: row => `${row.functionCode} · ${labels[row.functionCode] || row.functionCode}`,
      valueLabel: value => nistFunctionLabel(String(value).split(' · ')[0]), groupable: true,
      render: (_value, row) => infoBadge(nistFunctionLabel(row.functionCode), 'unknown', nistFunctionLabel(row.functionCode), labels[row.functionCode]) },
    { key: 'category', label: 'Categoria', groupable: true },
    { key: 'current', label: 'Atual', render: scaleValue },
    { key: 'target', label: 'Alvo', render: scaleValue, edit: didacticScale },
    { key: 'gap', label: 'Lacuna', value: row => Number.isInteger(row.current) && Number.isInteger(row.target) ? row.target - row.current : null, render: value => value == null ? '—' : infoBadge(String(value), value > 0 ? 'high' : 'low', 'Lacuna NIST', 'Lacuna = nível-alvo − nível atual na escala didática de 0 a 4.') },
    { key: 'justification', label: 'Justificativa', hidden: true, edit: { type: 'text', minLength: 3, maxLength: 12000 } },
    { key: 'origin', label: 'Origem', hidden: true, render: value => infoBadge(value) },
  ];
}

export function workspaceGridColumns(id,state,query = new URLSearchParams()) {
  return {
    riscos: () => {
      const columns = riskColumns(state.settings.criteria, state.plans);
      if (matrixMode(query)==='inherent') return columns;
      return [...columns,{key:'matrixResidual',label:'Posição residual manual',value:row=>{
        const position=riskMatrixPosition(row,'residual');
        return position ? 'P'+position.probability+' × I'+position.impact : 'Sem avaliação residual';
      }}];
    }, tratamento: () => treatmentColumns(state),
    auditoria: auditColumns, constatacoes: () => findingColumns(state), acoes: () => actionColumns(state), soa: soaColumns,
    nist: () => nistColumns(Object.fromEntries(state.meta.nistFunctions)),
  }[id]();
}

export function renderWorkspaceGrid({ id, label, state, query, persist, csvPrivacy }) {
  const columns = workspaceGridColumns(id,state,query);
  const rows = gridRows(state, id, query);
  const emptyStates = {
    riscos: ['A matriz e a distribuição são preenchidas quando há riscos cadastrados.', '<button type="button" class="btn small" data-action="edit-risk">Adicionar risco</button>'],
    tratamento: ['Planos de tratamento registram medidas, responsáveis e prazos dos riscos.', '<button type="button" class="btn small" data-action="edit-plan">Adicionar plano</button>'],
    auditoria: ['Os critérios do checklist partem do plano de auditoria.', '<a class="btn small" href="#/audit?view=plano">Consultar plano</a>'],
    constatacoes: ['As constatações surgem dos critérios com evidência de desvio.', '<a class="btn small" href="#/audit">Abrir checklist</a>'],
    acoes: ['As ações corretivas documentam o tratamento das constatações.', '<a class="btn small" href="#/audit?view=constatacoes">Consultar constatações</a>'],
    soa: ['A declaração lista os controles do Anexo A citados nos projetos e nas seções da PSI.', '<a class="btn small" href="#/policy">Consultar a PSI</a>'],
    nist: ['As práticas servem de base para a avaliação e o plano de 90 dias.', '<a class="btn small" href="#/nist?view=plano">Consultar plano</a>'],
  };
  const hasRouteFilter = !rows.length && gridRows(state, id).length > 0;
  // Modo residual sem nenhuma avaliação registrada: o vazio não vem de filtro, e sim da falta de avaliação.
  const noResidual = id === 'riscos' && matrixMode(query) === 'residual' && !(state.risks ?? []).some(risk => riskMatrixPosition(risk, 'residual'));
  const [empty, emptyAction] = noResidual
    ? ['Nenhum risco tem avaliação residual registrada. O convite acima da tabela indica por onde começar.', '<a class="btn small" href="#/matriz">Ver a matriz inerente</a>']
    : hasRouteFilter
    ? ['O recorte atual não contém registros. A lista completa reaparece após limpar a seleção.',
      `<a class="btn small" href="#/${id === 'riscos' ? 'matriz' : 'nist'}">Limpar seleção</a>`]
    : emptyStates[id];
  // Projeto 3: a página rola (sem rolagem dupla) e a linha inteira abre o registro.
  const audit = ['auditoria', 'constatacoes', 'acoes', 'soa'].includes(id);
  return renderDataGrid({ id, label, rows, columns, scope: state.user?.id ?? 'demo', pageSize: id === 'soa' ? 50 : ['auditoria', 'nist'].includes(id) ? 12 : undefined,
    query, syncUrl: true, exportCsv: id !== 'nist', persist, csvPrivacy, empty, emptyAction,
    pageScroll: audit, rowHref: audit ? row => !row.id ? null : id === 'soa' ? interactionRecordHref('control', row.id) : `#/audit/${encodeURIComponent(row.id)}` : undefined });
}
