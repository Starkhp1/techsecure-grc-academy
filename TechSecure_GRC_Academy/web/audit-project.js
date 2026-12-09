import { infoTipButton, interactionRecordHref } from './interactions.js';
import { projectExportButtons } from './export-ui.js';
import { plural, pluralWord } from './text-format.js';
import { canonicalResponsible, responsibleOptions } from '../src/responsible-names.mjs';
import { actionDeadline, actionDeadlineState, allRisksText, auditBaseDate, auditReferenceDate, priorityLabel, priorityNote, transversalControl, transversalControls } from './audit-rules.js';
import { displayDay } from './text-format.js';
import { renderCoherenceNotes } from './coherence-notes.js';
import { renderRelatedActions } from './related-actions.js';
import { gridFilterHref } from './data-grid.js';
import { renderSoaSummary } from './soa.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const auditOrigin = 'Dado hipotético da simulação';
const results = ['Conforme', 'Não conforme', 'Não avaliado', 'Não aplicável'];
const statuses = ['Pendente', 'Em andamento', 'Concluído mediante registro'];
const priority = ['Crítica', 'Alta', 'Média', 'Baixa'];
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const numberFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const origin = (label = auditOrigin) => `<span class="pill blue">${escape(label)}</span>`;
const formatted = value => escape(value || 'Não informado');
const days = value => value == null || !Number.isFinite(Number(value)) ? 'Não informado' : `${Number(value)} ${Number(value) === 1 ? 'dia' : 'dias'}`;
const button = (label, action, id, style = '') => `<button type="button" class="btn ${style}" data-action="${action}"${id ? ` data-id="${escape(id)}"` : ''}>${label}</button>`;
const href = id => `#/audit/${encodeURIComponent(id)}`;
const auditLink = (id, title = id) => `<a class="link business-id" href="${href(id)}">${escape(title)}</a>`;

const views = [
  ['plano', 'Plano de auditoria', '#/audit?view=plano'], ['checklist', 'Checklist', '#/audit'],
  ['evidencias', 'Evidências', '#/audit?view=evidencias'],
  ['constatacoes', 'Constatações e NCs', '#/audit?view=constatacoes'], ['acoes', 'Ações corretivas', '#/audit?view=acoes'],
  ['soa', 'Aplicabilidade (SoA)', '#/audit?view=soa'],
  ['relatorio', 'Relatório', '#/audit?view=relatorio'], ['historico', 'Histórico', '#/audit?view=historico'],
];

function dateLabel(value) {
  if (!value) return 'Data não informada';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data não informada' : dateFormatter.format(date);
}

function status(value) {
  const color = { Conforme: 'teal', 'Não conforme': 'critical', 'Não avaliado': 'unknown', 'Não aplicável': 'unknown',
    Pendente: 'unknown', 'Em andamento': 'blue', 'Concluído mediante registro': 'teal', Atrasado: 'critical' }[value] ?? 'unknown';
  return `<span class="pill ${color}">${escape(value || 'Sem ação vinculada')}</span>`;
}

function navigation(active, readOnly) {
  return `<nav class="record-subnav" aria-label="Módulo de auditoria">${views.filter(([key]) => !readOnly || key !== 'historico').map(([key, label, url]) =>
    `<a class="btn small" href="${url}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function links(type, ids = []) {
  return ids.length ? ids.map(id => `<a class="audit-chip business-id" href="${escape(interactionRecordHref(type, id))}">${escape(id)}</a>`).join(' ') : 'Sem vínculo registrado';
}

function facts(entries, target = '') {
  return `<dl class="audit-facts"${target ? ` data-tour-target="${target}"` : ''}>${entries.map(([label, html]) => `<div><dt>${label}</dt><dd>${html}</dd></div>`).join('')}</dl>`;
}

function card(title, content, accessory = '', target = '') {
  return `<section class="card"${target ? ` data-tour-target="${target}"` : ''}><div class="card-head"><h2>${title}</h2>${accessory}</div><div class="card-body">${content}</div></section>`;
}

function findRecord(catalog, type, id) {
  const records = { 'audit-plan': catalog.auditPlan, 'audit-criterion': catalog.auditCriteria, finding: catalog.auditFindings, action: catalog.auditActions };
  return records[type]?.find(item => item.id === id);
}

function eligibleCriteria(catalog) {
  const linked = new Set(catalog.auditFindings.map(item => item.criterionId));
  return catalog.auditCriteria.filter(item => item.status === 'Não conforme' && !linked.has(item.id));
}

export function renderAuditMetrics(metrics) {
  if (!metrics) return '';
  const percentage = metrics.rate == null ? '—' : numberFormatter.format(metrics.rate) + '%';
  const tip = infoTipButton('Conformidade da amostra', {
    title: 'Conformidade da amostra', short: 'Conformes ÷ itens com resultado conclusivo × 100. O indicador não representa certificação ISO 27001.',
    description: 'Somente os resultados Conforme e Não conforme entram no denominador. Itens não avaliados ou não aplicáveis ficam fora do cálculo.',
  }, 'term-tip stat-label');
  return `<div class="stats audit-metrics" data-tour-target="audit-metrics">
    <div class="card stat" data-tour-target="audit-rate">${tip}<div class="stat-value">${percentage}</div><div class="stat-detail">${metrics.conforming} de ${metrics.evaluated} ${pluralWord(metrics.evaluated, 'item avaliado', 'itens avaliados')}</div></div>
    <div class="card stat"><div class="stat-label">Critérios da amostra</div><div class="stat-value">${metrics.total}</div><div class="stat-detail">${metrics.evaluated} com resultado conclusivo</div></div>
    <div class="card stat"><div class="stat-label">Não conformes</div><div class="stat-value">${metrics.nonconforming}</div><div class="stat-detail"><span data-tour-count>${metrics.conforming}</span> conformes</div></div>
    <div class="card stat"><div class="stat-label">Fora do cálculo</div><div class="stat-value">${metrics.notEvaluated + metrics.notApplicable}</div><div class="stat-detail"><span data-tour-count>${metrics.notEvaluated}</span> não avaliados · ${metrics.notApplicable} não aplicáveis</div></div>
  </div>${auditComposition(metrics)}`;
}

// Barra empilhada com a composição da amostra; cada parte abre o checklist filtrado pelo resultado.
function auditComposition(metrics) {
  const total = metrics.total;
  if (!total) return '';
  const parts = [['conforming', 'Conforme', 'low'], ['nonconforming', 'Não conforme', 'critical'], ['notEvaluated', 'Não avaliado', 'unknown'],
    ['notApplicable', 'Não aplicável', 'neutral']].map(([key, label, tone]) => ({ label, tone, count: Number(metrics[key]) || 0 }))
    .filter(part => part.count || part.label !== 'Não aplicável');
  const share = count => Math.round(count / total * 100);
  const href = label => gridFilterHref('#/audit', 'auditoria', { status: label });
  const description = parts.map(part => `${part.label}: ${part.count}`).join(', ');
  return `<section class="card audit-composition" aria-labelledby="audit-composition-title" data-audit-composition>
    <div class="audit-composition-head"><h2 id="audit-composition-title">Composição da amostra</h2>
      <p class="muted">${plural(total, 'critério', 'critérios')} · a conformidade considera só os resultados conclusivos (Conforme e Não conforme).</p></div>
    <div class="audit-composition-bar" role="img" aria-label="${escape(`Composição da amostra de ${total} critérios: ${description}.`)}">${parts.filter(part => part.count).map(part =>
      `<a class="audit-composition-segment tone-${part.tone}" style="flex-grow:${part.count}" href="${escape(href(part.label))}" tabindex="-1" aria-hidden="true" title="${escape(`${part.label}: ${part.count} de ${total}`)}"></a>`).join('')}</div>
    <ul class="audit-composition-legend">${parts.map(part => `<li><a class="link" href="${escape(href(part.label))}"><span class="audit-composition-swatch tone-${part.tone}" aria-hidden="true"></span>${part.label} <strong>${part.count}</strong> <span class="muted">(${share(part.count)}%)</span></a></li>`).join('')}</ul>
  </section>`;
}

function planPage(state, plan) {
  if (!plan) return '<div class="notice"><p>O checklist reúne os critérios de auditoria disponíveis.</p><a class="link" href="#/audit">Abrir checklist</a></div>';
  const planned = plan.date?.split('-').reverse().join('/');
  return card('Planejamento da auditoria', `<p class="audit-origin">${origin(plan.origin)}</p>${facts([
    ['Organização', formatted(plan.organization)], ['Tipo', formatted(plan.type)], ['Objetivo', formatted(plan.objective)], ['Escopo', formatted(plan.scope)],
    ['Critérios acordados para a simulação', formatted(plan.criteria)], ['Metodologia', formatted(plan.methodology)],
    ['Duração sugerida', plan.durationBusinessDays == null ? 'Não informada' : plural(Number(plan.durationBusinessDays), 'dia útil', 'dias úteis')],
    ['Data planejada', planned ? formatted(planned) : `${escape(displayDay(auditReferenceDate))} <span class="muted">(data de referência da simulação, usada para calcular os prazos das ações)</span>`],
    ['Responsável', formatted(plan.owner)],
  ])}`, button('Editar plano', 'edit-audit-plan', plan.id), 'audit-plan');
}

function evidenceEntries(items) {
  if (!items.length) return '<p class="muted">Evidências adicionais podem ser cadastradas como descrição ou anexo e aparecem nesta lista.</p>';
  return `<ul class="audit-record-list">${items.map(item => `<li><div class="audit-record-heading">
    <strong>${escape(item.title)}</strong><span class="muted tiny">${escape(dateLabel(item.createdAt))}</span></div>
    <p class="audit-origin">${origin(item.origin)} <span class="pill unknown">${item.kind === 'encerramento' ? 'Encerramento' : 'Apresentada'}</span> ${auditLink(item.criterionId)}</p>
    <p class="audit-copy">${escape(item.description)}</p>
    ${item.filename ? `<a class="link" download href="/api/audit/evidence/${encodeURIComponent(item.id)}">Baixar ${escape(item.filename)}</a>` : ''}
  </li>`).join('')}</ul>`;
}

function evidencePage(state, catalog, route) {
  const id = route.query.get('criterio');
  const criterion = catalog.auditCriteria.find(item => item.id === id);
  const items = (state.auditEvidence ?? []).filter(item => !criterion || item.criterionId === id);
  const seed = criterion ? [criterion] : catalog.auditCriteria;
  const registered = !state.readOnly || items.length ? card('Evidências cadastradas',
    `${criterion ? `<p>Critério ${auditLink(id)} · <a href="#/audit?view=evidencias" class="link">Ver todos</a></p>` : ''}${evidenceEntries(items)}`,
    button('Cadastrar evidência', 'register-audit-evidence', criterion?.id, 'primary')) : '';
  return `<div class="audit-stack">${registered}
    ${card('Evidências apresentadas no checklist', `<ul class="audit-record-list">${seed.map(item => `<li><strong>${auditLink(item.id)} · ${escape(item.title)}</strong>
      <p class="audit-origin">${origin(item.origin)}</p><p class="audit-copy">${formatted(item.presentedEvidence)}</p></li>`).join('')}</ul>`)}</div>`;
}

function evidenceComparison(record, presented) {
  return `<div class="audit-evidence-pair"><div><h3>Evidência esperada</h3><p>${formatted(record.expectedEvidence)}</p></div>
    <div><h3>Evidência apresentada</h3><p>${formatted(presented ?? record.presentedEvidence)}</p></div></div>`;
}

function criterionPage(state, catalog, item) {
  const action = catalog.auditActions.find(record => record.criterionId === item.id);
  const finding = catalog.auditFindings.find(record => record.criterionId === item.id);
  const entries = (state.auditEvidence ?? []).filter(record => record.criterionId === item.id);
  const presented = entries.filter(record => record.kind === 'apresentada');
  const closing = entries.filter(record => record.kind === 'encerramento');
  const context = `<p class="audit-origin">${origin(item.origin)} ${status(item.status)}</p>`;
  return `<div class="audit-stack">${renderCoherenceNotes(state, item.id, escape)}${card(escape(item.id + ' · ' + item.title), `${item.id === 'AUD-12'
      ? `<div data-tour-target="audit-criterion">${context}${facts([['Critério aplicável', formatted(item.criterion)]])}</div>` : context}
    ${facts([
      ['Referência normativa', `${links('control', item.controlIds)}<p>${formatted(item.references?.join(' · '))}</p>`],
      ['Pergunta de auditoria', formatted(item.question)],
      ['Observações', formatted(item.observations)], ['Riscos associados', findingRisks(state, item)],
      ['Responsável no checklist', formatted(canonicalResponsible(item.owner))], ['Constatação', finding ? auditLink(finding.id, `${finding.id} · ${finding.title}`) : 'Sem constatação registrada'],
      ['Ação corretiva', action ? auditLink(action.id, `${action.id} · ${action.title}`) : 'Sem ação vinculada'],
      ['Prazo da ação', action ? deadlineText(state, action) : days(item.dueDays)], ['Status da ação', status(action?.status ?? item.actionStatus)],
      ['Evidência de encerramento', formatted(action?.closingEvidence ?? item.closingEvidence)],
    ])}`, button('Editar critério', 'edit-audit-criterion', item.id, 'primary'))}
    ${card('Evidência do critério', `<div${item.id === 'AUD-12' ? '' : ' data-tour-target="audit-criterion"'}>
      ${item.id === 'AUD-12' ? '' : facts([['Critério aplicável', formatted(item.criterion)], ['Resultado', status(item.status)]])}
      ${evidenceComparison(item)}</div>${!state.readOnly || presented.length ? `<h3 class="spaced">Registros apresentados</h3>${evidenceEntries(presented)}` : ''}
      ${closing.length ? `<h3 class="spaced">Registros de encerramento</h3>${evidenceEntries(closing)}` : ''}`,
    button('Cadastrar evidência', 'register-audit-evidence', item.id))}</div>`;
}

function findingPage(state, catalog, item) {
  const action = catalog.auditActions.find(record => record.id === item.actionId);
  const criterion = catalog.auditCriteria.find(record => record.id === item.criterionId);
  const entries = (state.auditEvidence ?? []).filter(record => record.criterionId === item.criterionId && record.kind === 'apresentada');
  return `<div class="audit-stack">${card(escape(item.id + ' · ' + item.title), `<p class="audit-origin">${origin(item.origin)} ${status(item.result)}</p>
    ${facts([
      ['Critério do checklist', auditLink(item.criterionId)], ['Controles ISO', links('control', item.controlIds)], ['Riscos associados', findingRisks(state, item)],
      ['Critério aplicável', formatted(item.criterion)], ['Conclusão da constatação', formatted(item.conclusion)],
      ['Prioridade', item.priority ? formatted(item.priority) : `${escape(priorityLabel(state, item))}${priorityNote(state, item) ? `<span class="sub muted">${escape(priorityNote(state, item))}</span>` : ''}`],
    ])}${facts([
      ['Correção imediata', formatted(item.correction)], ['Ação corretiva proposta', formatted(item.correctiveAction ?? action?.title)],
    ], 'audit-finding')}${facts([
      ['Responsável pela constatação', formatted(canonicalResponsible(item.owner))], ['Prazo da ação', action ? deadlineText(state, action) : days(item.dueDays)],
      ['Status da ação', status(action?.status ?? item.status)], ['Plano corretivo', action ? auditLink(action.id, `${action.id} · ${action.title}`) : 'Sem ação vinculada'],
      ...(criterion && criterion.status !== item.result ? [['Resultado atual do critério', status(criterion.status)]] : []),
    ])}`)}
    ${card('Evidência da constatação', `${evidenceComparison(item, item.evidence)}${!state.readOnly || entries.length ? `<h3 class="spaced">Registros adicionais do critério</h3>${evidenceEntries(entries)}` : ''}`,
    button('Cadastrar evidência', 'register-audit-evidence', item.criterionId))}</div>`;
}

// Prazo em dias + data-limite (data da auditoria + prazo). "Atrasado" só no modo Privado.
// Sem risco gravado, um controle transversal (A.5.1) vale para todos os riscos. Só exibição: nada é gravado.
function findingRisks(state, item) {
  const transversal = item.riskIds?.length ? null : transversalControl(state, item);
  if (!transversal) return links('risk', item.riskIds);
  return `<span class="pill unknown">${escape(allRisksText)}</span><span class="sub muted">${escape(transversal)} é transversal e vale para todos os riscos, como a ${escape(transversalControls.get(transversal))}.</span>`;
}

function deadlineText(state, action) {
  const deadline = actionDeadline(state, action);
  if (!deadline) return days(action.deadlineDays);
  const situation = actionDeadlineState(state, action);
  return `${escape(days(action.deadlineDays))} · data-limite ${escape(displayDay(deadline))}${situation === 'Atrasado' ? ' ' + status('Atrasado') : ''}<span class="sub muted">Contado a partir de ${escape(displayDay(auditBaseDate(state)))}, data da auditoria simulada.</span>`;
}

function actionPage(state, item) {
  const closing = (state.auditEvidence ?? []).filter(record => record.criterionId === item.criterionId && record.kind === 'encerramento');
  return `<div class="audit-stack">${card(escape(item.id + ' · ' + item.title), `<p class="audit-origin">${origin(item.origin)} ${status(item.status)}</p>
    ${facts([
      ['Critério do checklist', auditLink(item.criterionId)], ['Constatação', auditLink(item.findingId)], ['Responsável', formatted(canonicalResponsible(item.responsible))],
      ['Prazo simulado', deadlineText(state, item)], ['Evidência esperada de encerramento', formatted(item.expectedEvidence)],
      ['Registro de encerramento', formatted(item.closingEvidence)],
    ])}`, button('Editar ação', 'edit-audit-action', item.id, 'primary'))}
    ${renderRelatedActions(state, 'action', item.id)}
    ${!state.readOnly || closing.length ? card('Evidências de encerramento', evidenceEntries(closing), button('Cadastrar evidência de encerramento', 'register-audit-closure', item.criterionId)) : ''}</div>`;
}

function reportPage(catalog, metrics, entries) {
  const report = catalog.auditReport[0];
  if (!report) return '<div class="notice"><p>Os resultados disponíveis podem ser consultados no checklist.</p><a class="link" href="#/audit">Abrir checklist</a></div>';
  const plan = catalog.auditPlan[0];
  const groups = {
    '01': `<p>A auditoria interna simulada abrange ${plural(metrics.total, 'critério')}. Dos ${metrics.evaluated} avaliados, ${metrics.conforming} estão conformes e ${metrics.nonconforming} estão não conformes.</p>
      <p>Conformidade da amostra · ${metrics.rate == null ? 'sem resultados conclusivos' : numberFormatter.format(metrics.rate) + '%'}.</p>`,
    '02': `<p>${formatted(plan?.objective)}</p>`, '03': `<p>${formatted(plan?.scope)}</p>`,
    '04': `<p>${formatted(plan?.criteria)}</p>`, '05': `<p>${formatted(plan?.methodology)}</p>`,
    '06': `<ul>${catalog.auditCriteria.map(item => `<li>${auditLink(item.id)} · ${formatted(item.presentedEvidence)} ${status(item.status)}</li>`).join('')}</ul>
      <p>${entries.length} ${entries.length === 1 ? 'evidência adicional cadastrada' : 'evidências adicionais cadastradas'}. <a class="link" href="#/audit?view=evidencias">Consultar evidências</a></p>`,
    '07': `<ul>${catalog.auditFindings.map(item => `<li>${auditLink(item.id, `${item.id} · ${item.title}`)} · ${formatted(item.conclusion)}</li>`).join('')}</ul>`,
    '08': metrics.nonconforming ? `<ul>${catalog.auditCriteria.filter(item => item.status === 'Não conforme').map(item => {
      const finding = catalog.auditFindings.find(record => record.criterionId === item.id);
      return `<li>${finding ? auditLink(finding.id, `${finding.id} · ${finding.title}`) : `${auditLink(item.id, `${item.id} · ${item.title}`)} · Aguardando registro da constatação`}</li>`;
    }).join('')}</ul>` : '<p>O checklist atual está sem resultados não conformes.</p><a class="link" href="#/audit">Consultar checklist</a>',
    '10': `<ul>${catalog.auditActions.map(item => `<li>${auditLink(item.id, `${item.id} · ${item.title}`)} · ${formatted(canonicalResponsible(item.responsible))} · ${days(item.deadlineDays)} ${status(item.status)}</li>`).join('')}</ul>`,
    '11': `<p>A amostra simulada registra ${metrics.nonconforming} ${metrics.nonconforming === 1 ? 'critério não conforme' : 'critérios não conformes'} e ${metrics.notEvaluated} sem avaliação conclusiva.</p>
      <p>Os próximos passos incluem acompanhar as ações corretivas e verificar sua eficácia com evidências antes de uma nova avaliação.</p>`,
  };
  return `<div class="audit-stack"><div class="notice">${origin()} <span>Relatório de auditoria interna simulada</span></div>
    ${report.sections.map(item => `<section class="card audit-report-section" id="audit-report-${escape(item.id)}" data-audit-report-section="${escape(item.id)}">
      <div class="card-head"><h2><span class="business-id">${escape(item.id)}</span> ${escape(item.title)}</h2></div>
      <div class="card-body">${groups[item.id] ?? `<p>${escape(item.content)}</p><p class="audit-origin">${origin(report.origin)}</p>`}</div></section>`).join('')}</div>`;
}

const historyLabels = {
  objective: 'Objetivo', scope: 'Escopo', criteria: 'Critérios acordados', methodology: 'Metodologia', durationBusinessDays: 'Duração (dias úteis)',
  date: 'Data planejada', owner: 'Responsável', criterion: 'Critério aplicável', question: 'Pergunta de auditoria', observations: 'Observações',
  expectedEvidence: 'Evidência esperada', presentedEvidence: 'Evidência apresentada', status: 'Situação', responsible: 'Responsável pela ação',
  deadlineDays: 'Prazo (dias)', title: 'Título', closingEvidence: 'Evidência de encerramento', actionId: 'Ação corretiva vinculada',
  conclusion: 'Conclusão', correction: 'Correção imediata', correctiveAction: 'Ação corretiva', priority: 'Prioridade', filename: 'Anexo', description: 'Descrição',
  result: 'Resultado', evidence: 'Evidência apresentada', expected: 'Evidência esperada',
};

function historyDifferences(item) {
  if (item.after?.field) {
    return [[historyLabels[item.after.field] || item.after.field, item.before?.value, item.after.value]];
  }
  return Object.entries(historyLabels).filter(([key]) => (item.before?.[key] ?? null) !== (item.after?.[key] ?? null))
    .map(([key, label]) => [label, item.before?.[key], item.after?.[key]]);
}

export function renderAuditHistory(view) {
  if (!view) return '<p class="muted" role="status">Carregando histórico…</p>';
  const items = view.changes.map(item => {
    const fields = historyDifferences(item);
    return `<li><details><summary><strong>${escape(item.entity === 'audit-plan' ? 'Plano legado' : item.entity === 'audit' ? 'Constatação legada' : item.entity)}</strong> · ${escape(item.action)}
      <span class="muted tiny">${escape(dateLabel(item.createdAt))}</span></summary>
      ${fields.length ? `<div class="table-wrap audit-history-diff"><table><thead><tr><th>Campo</th><th>Valor anterior</th><th>Valor novo</th></tr></thead>
        <tbody>${fields.map(([label, before, after]) => `<tr><th scope="row">${escape(label)}</th><td>${formatted(before)}</td><td>${formatted(after)}</td></tr>`).join('')}</tbody></table></div>` : ''}</details></li>`;
  }).join('');
  const feedback = view.error ? `<p class="notice warn" role="alert">${escape(view.error)}</p>${button('Tentar novamente', 'audit-history-retry')}` :
    view.loading ? '<p class="muted" role="status">Carregando histórico…</p>' : view.nextCursor ? button('Mostrar alterações anteriores', 'audit-history-more') : '';
  return `${items ? `<ul class="audit-history-list">${items}</ul>` : !view.loading && !view.error ?
    '<p class="muted">As alterações salvas dos critérios, constatações e ações aparecem nesta trilha.</p><a class="link" href="#/audit">Abrir checklist</a>' : ''}${feedback}`;
}

export function renderAuditProject(state, route, { metrics, table, legacy, history, heading, about = { toggle: '', panel: '' } }) {
  const catalog = state.phase1?.catalog;
  const selected = route.query.get('view') ?? 'checklist';
  const nav = active => navigation(active, state.readOnly);
  if (state.readOnly && selected === 'registros') return nav('') + '<div class="notice"><p>A demonstração apresenta o checklist de referência.</p><a class="link" href="#/audit">Abrir checklist</a></div>';
  if (!catalog || selected === 'registros') return nav('registros') + legacy();
  const header = heading('PROJETO 03 · AUDITORIA INTERNA SIMULADA', 'Auditoria ISO 27001', 'TechSecure · Dados hipotéticos da simulação',
    about.toggle + projectExportButtons('audit'));
  if (route.id) {
    const criterion = findRecord(catalog, 'audit-criterion', route.id);
    if (criterion) return header + nav('checklist') + criterionPage(state, catalog, criterion);
    const finding = findRecord(catalog, 'finding', route.id);
    if (finding) return header + nav('constatacoes') + findingPage(state, catalog, finding);
    const action = findRecord(catalog, 'action', route.id);
    if (action) return header + nav('acoes') + actionPage(state, action);
    return header + nav('') + '<div class="notice"><p>O registro não foi localizado. O checklist lista os critérios disponíveis.</p><a class="link" href="#/audit">Abrir checklist</a></div>';
  }
  const body = {
    plano: () => planPage(state, catalog.auditPlan[0]),
    checklist: () => metrics() + `<section class="card">${table('auditoria', 'Checklist de auditoria')}</section>`,
    evidencias: () => evidencePage(state, catalog, route),
    constatacoes: () => `<section class="card"><div class="card-head"><h2>Constatações registradas</h2>
      ${eligibleCriteria(catalog).length ? button('Nova constatação', 'create-audit-finding', null, 'primary') : ''}</div>${table('constatacoes', 'Constatações de auditoria')}</section>`,
    acoes: () => `<section class="card" data-tour-target="audit-actions">${table('acoes', 'Plano de ações corretivas')}</section>`,
    soa: () => renderSoaSummary(state) + `<section class="card spaced" data-tour-target="audit-soa">${table('soa', 'Declaração de Aplicabilidade')}</section>`,
    relatorio: () => reportPage(catalog, state.phase1.metrics.audit, state.auditEvidence ?? []),
    historico: () => state.readOnly && !history?.changes?.length
      ? '<div class="notice"><p>O checklist da demonstração apresenta a avaliação de referência.</p><a class="link" href="#/audit">Consultar checklist</a></div>'
      : card('Histórico de alterações', `<div data-audit-history>${renderAuditHistory(history)}</div>`),
  };
  const page = Object.hasOwn(body, selected) ? selected : 'checklist';
  return header + about.panel + nav(page) + body[page]();
}

export function renderAuditForm(state, kind, id, { field, select }) {
  const catalog = state.phase1?.catalog;
  if (!catalog) return null;
  const textarea = (label, name, value = '', required = false) => field(label, name, value, 'textarea', '', `${required ? 'required minlength="3" ' : ''}maxlength="12000"`);
  const short = (label, name, value = '', required = false, minimum = 3) => field(label, name, value, 'text', '', `${required ? `required minlength="${minimum}" ` : ''}maxlength="200"`);
  const number = (label, name, value, max) => field(label, name, value, 'number', '', `required min="1" max="${max}" step="1"`);
  const criterionOptions = list => list.map(item => [item.id, `${item.id} · ${item.title}`]);
  // Responsável: lista fixa; um valor gravado fora da lista continua selecionado até ser trocado.
  const responsible = (name, value, required = false) => {
    const current = canonicalResponsible(value ?? '') ?? '';
    return select('Responsável', name, responsibleOptions(current, { empty: required ? 'Selecione' : 'Não informado' }), current, required ? 'required' : '');
  };
  const footer = label => `<div class="row wrap spaced"><button type="submit" class="btn primary">${label}</button>${button('Cancelar', 'close')}</div>`;
  const simulation = `<p class="audit-origin">${origin()}</p>`;
  if (kind === 'evidence' || kind === 'closure') {
    return { title: 'Cadastrar evidência simulada', html: `<form data-form="audit-evidence">${simulation}
      ${select('Critério', 'criterionId', [['', 'Selecione'], ...criterionOptions(catalog.auditCriteria)], id ?? '', 'required')}
      ${select('Tipo de evidência', 'kind', [['apresentada', 'Apresentada'], ['encerramento', 'Encerramento']], kind === 'closure' ? 'encerramento' : 'apresentada', 'required')}
      ${short('Título', 'title', '', true)}${textarea('Descrição da evidência', 'description', '', true)}
      ${field('Anexo opcional', 'attachment', '', 'file', 'PDF, PNG, JPEG ou TXT de até 2 MB.', 'accept=".pdf,.png,.jpg,.jpeg,.txt"')}
      ${footer('Cadastrar evidência')}</form>` };
  }
  if (kind === 'finding') {
    const candidates = eligibleCriteria(catalog);
    if (!candidates.length) return null;
    return { title: 'Nova constatação simulada', html: `<form data-form="audit-finding">${simulation}
      ${select('Critério não conforme', 'criterionId', criterionOptions(candidates), id ?? '', 'required')}
      ${short('Título', 'title', '', true)}${select('Prioridade', 'priority', priority, 'Média', 'required')}
      ${textarea('Conclusão da constatação', 'conclusion', '', true)}${textarea('Correção imediata', 'correction')}
      ${short('Ação corretiva', 'correctiveAction', '', true)}
      <div class="grid2">${responsible('responsible', '', true)}${number('Prazo em dias', 'deadlineDays', '', 3650)}</div>
      ${textarea('Evidência esperada de encerramento', 'expectedEvidence', '', true)}${footer('Cadastrar constatação')}</form>` };
  }
  const item = findRecord(catalog, kind, id);
  if (!item) return null;
  const fields = {
    'audit-plan': () => `${textarea('Objetivo', 'objective', item.objective, true)}${textarea('Escopo', 'scope', item.scope, true)}
      ${textarea('Critérios acordados', 'criteria', item.criteria, true)}${textarea('Metodologia', 'methodology', item.methodology, true)}
      <div class="grid2">${number('Duração em dias úteis', 'durationBusinessDays', item.durationBusinessDays, 365)}${field('Data planejada', 'date', item.date, 'date')}</div>${responsible('owner', item.owner)}`,
    'audit-criterion': () => `${textarea('Critério aplicável', 'criterion', item.criterion, true)}${textarea('Pergunta de auditoria', 'question', item.question, true)}
      ${textarea('Evidência esperada', 'expectedEvidence', item.expectedEvidence, true)}${textarea('Evidência apresentada', 'presentedEvidence', item.presentedEvidence)}
      ${select('Resultado', 'status', results, item.status, 'required')}${textarea('Observações', 'observations', item.observations)}${responsible('owner', item.owner)}`,
    action: () => `${short('Ação corretiva', 'title', item.title, true)}<div class="grid2">${responsible('responsible', item.responsible, true)}
      ${number('Prazo em dias', 'deadlineDays', item.deadlineDays, 3650)}</div>${select('Status da ação', 'status', statuses, item.status, 'required')}
      ${textarea('Evidência esperada de encerramento', 'expectedEvidence', item.expectedEvidence, true)}${textarea('Registro de encerramento', 'closingEvidence', item.closingEvidence)}`,
  };
  return { title: `Editar ${item.id} · ${item.title}`, html: `<form data-form="audit-record" data-type="${kind}" data-id="${escape(item.id)}" data-revision="${item.revision ?? 0}">
    ${simulation}${fields[kind]()}${footer('Salvar registro')}</form>` };
}
