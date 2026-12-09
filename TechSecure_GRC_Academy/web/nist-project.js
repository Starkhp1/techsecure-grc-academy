import { infoTipAttributes, infoTipButton } from './interactions.js';
import { projectExportButtons } from './export-ui.js';
import { nistFunctionLabel } from './nist-labels.js';
import { canonicalResponsible, responsibleOptions } from '../src/responsible-names.mjs';
import { renderCoherenceNotes } from './coherence-notes.js';
import { renderRelatedActions } from './related-actions.js';

const eyebrow = 'PROJETO 04 · NIST CSF 2.0';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const level = value => value == null ? 'Não avaliado' : value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = value => value == null ? '—' : value.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 2 });
const scale = ['Inexistente', 'Inicial', 'Parcialmente implementado', 'Implementado e acompanhado', 'Otimizado'];
const actionStates = ['Pendente', 'Em andamento', 'Concluído mediante registro'];
const statuses = { Pendente: 'unknown', 'Em andamento': 'blue', 'Concluído mediante registro': 'teal' };
const scaleTip = {
  glossaryId: 'nist-tier', title: 'Escala didática', short: 'A escala de 0 a 4 é educacional e não representa os Tiers oficiais do NIST.',
  description: 'Não avaliado indica evidência insuficiente para atribuir um nível. O nível 0 registra uma prática avaliada como inexistente.',
};
const calculation = {
  title: 'Cálculo do perfil e cobertura', short: 'Média simples por função e peso igual entre as seis funções no indicador geral.',
  description: 'Só entram nas médias as práticas com nível atual e alvo avaliados. Lacuna = alvo − atual. Cobertura = práticas avaliadas ÷ total. Zero é um nível válido. Se uma função ficar sem práticas avaliadas, o indicador geral fica indisponível. Os valores são arredondados só na exibição.',
};
const scaleButton = () => infoTipButton('Escala didática de 0 a 4', scaleTip, 'term-tip');
const origin = record => `<span class="pill blue">${escape(record.origin)}</span>`;
const status = value => `<span class="pill ${statuses[value] ?? 'unknown'}">${escape(value ?? 'Não informado')}</span>`;
const nistPath = id => `#/nist/${encodeURIComponent(id)}`;
const planPath = '#/nist?view=plano';
const functionTranslation = (state, code) => state.meta?.nistFunctions?.find(([id]) => id === code)?.[1];
const ratingText = value => scale[value] ? `${value} · ${scale[value]}` : 'Não avaliado';
const valueText = value => value || 'Não informado';

export function renderNistMetrics(nist, state) {
  if (!nist) return '';
  const largest = nist.functions.find(row => row.code === nist.largestGap);
  const largestName = largest ? nistFunctionLabel(largest.code) : 'Não avaliada';
  const cards = [
    ['Perfil atual', level(nist.current), nist.current != null ? 'de 4' : 'Média geral indisponível'],
    ['Perfil-alvo', level(nist.target), nist.target != null ? 'de 4' : 'Média geral indisponível'],
    ['Lacuna média', level(nist.gap), 'Alvo menos atual'],
    ['Cobertura', `${nist.evaluated}/${nist.total}`, `${percent(nist.coverage)} das práticas`],
  ];
  return `<div class="stats record-metrics nist-metrics" data-tour-target="nist-metrics">${cards.map(([label, value, detail]) => `<div class="card stat">
    ${infoTipButton(label, calculation, 'term-tip stat-label')}<div class="stat-value">${escape(value)}</div>
    <div class="stat-detail">${escape(detail)}</div></div>`).join('')}
    <div class="card stat"><div class="stat-label">Maior lacuna</div><div class="stat-value">${largest ?
      `<a class="link" href="#/nist?function=${encodeURIComponent(largest.code)}" ${infoTipAttributes({ title: largestName, short: functionTranslation(state, largest.code) })}>${escape(largestName)}</a>` : escape(largestName)}</div>
    <div class="stat-detail">${largest ? `${level(largest.gap)} pontos entre atual e alvo` : 'Disponível após avaliar as práticas'}</div></div>
    </div>`;
}

function filters(state, query, select) {
  const fn = query.get('function') ?? '';
  const category = query.get('category') ?? '';
  const practices = state.phase1.catalog.nistPractices;
  const categories = new Map(practices.map(practice => [practice.category, practice.functionCode]));
  const options = [['', 'Todas as funções'], ...state.meta.nistFunctions.map(([code]) => [code, nistFunctionLabel(code)])];
  return `<form class="nist-filters" data-form="nist-filters" aria-label="Filtros das práticas">
    ${select('Função', 'function', options, fn, 'data-nist-function')}
    <label class="field"><span>Categoria</span><select name="category"><option value="">Todas as categorias</option>
    ${[...categories].sort(([left], [right]) => left.localeCompare(right)).map(([code, owner]) =>
      `<option value="${escape(code)}" data-function="${escape(owner)}"${code === category ? ' selected' : ''}${fn && owner !== fn ? ' hidden disabled' : ''}>${escape(code)}</option>`).join('')}
    </select></label><div class="row wrap"><button class="btn primary" type="submit">Filtrar práticas</button>
    ${fn || category ? '<a class="btn" href="#/nist">Limpar filtros</a>' : ''}</div></form>`;
}

function profile(state, query, { chart, select, table, guided }) {
  return `${chart('nist-metrics')}<div class="grid2 nist-charts">
    <section class="card"><div class="card-head"><h2>Radar das seis funções</h2></div><div class="card-body" data-tour-target="nist-radar">${chart('nist-radar')}</div></section>
    <section class="card" data-tour-target="nist-gaps"><div class="card-head"><h2>Atual × alvo por função</h2></div><div class="card-body">${chart('nist-bars')}</div></section>
    </div><section class="card spaced nist-practices"><div class="card-body">
    <div class="row between wrap"><h2>Práticas do perfil</h2>${scaleButton()}</div>
    <p class="muted tiny">Os IDs das práticas são internos. As categorias usam os códigos do NIST CSF 2.0. Os filtros se aplicam à tabela.</p>
    <details class="nist-scale${guided ? ' nist-scale-guided' : ''}" data-tour-target="nist-scale"><summary>Níveis da escala</summary>
      <ul>${scale.map((label, index) => `<li>${index} · ${label}</li>`).join('')}<li>Não avaliado · evidência insuficiente</li></ul>
      ${guided ? `<p class="notice">${escape(scaleTip.short)}</p>` : ''}</details>${filters(state, query, select)}
    </div>${table('nist', 'Perfis por prática')}</section>`;
}

function timeline(actions) {
  const sorted = [...actions].sort((a, b) => (a.deadlineDays ?? Infinity) - (b.deadlineDays ?? Infinity));
  const pending = sorted.filter(action => action.status === 'Pendente').length;
  return `<section class="card"><div class="card-head" data-tour-target="nist-roadmap"><h2>Linha do tempo de 90 dias</h2><span class="pill unknown">${pending} pendentes de ${sorted.length}</span></div>
    <div class="card-body"><p class="muted">Os marcos indicam o prazo em dias a partir do início do plano. Concluir uma ação registra a entrega. O perfil atual só muda pela reavaliação da prática.</p></div>
    ${sorted.length ? `<div class="table-wrap" role="region" aria-label="Linha do tempo das melhorias" tabindex="0">
    <table class="nist-timeline"><thead><tr><th scope="col">Melhoria e prazo</th><th scope="col">Responsável e evidência esperada</th><th scope="col">Status</th>
    <th scope="col"><div class="nist-timeline-scale">${Array.from({ length: 7 }, (_, index) => `<span>${index * 15}</span>`).join('')}</div></th></tr></thead><tbody>
    ${sorted.map(action => {
      const days = Number.isInteger(action.deadlineDays) ? action.deadlineDays : null;
      const deadline = days == null ? 'Prazo não informado' : `Dia ${days}`;
      return `<tr><th scope="row"><a class="link" href="${nistPath(action.id)}">${escape(action.title)}</a><span class="sub">${deadline}</span></th>
        <td>${escape(valueText(canonicalResponsible(action.responsible)))}<span class="sub">${escape(valueText(action.expectedEvidence))}</span></td>
        <td>${status(action.status)}</td><td><div class="nist-timeline-track" aria-hidden="true">
        ${days == null ? '' : `<span class="nist-timeline-mark" style="--nist-day:${Math.max(0, Math.min(90, days)) / 90 * 100}%"></span>`}</div></td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="card-body"><p class="muted">As propostas de melhoria são organizadas aqui a partir das lacunas do perfil.</p><a class="link" href="#/nist">Consultar perfil NIST</a></div>'}</section>`;
}

function fieldList(rows) {
  return `<dl class="nist-facts">${rows.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`;
}

function relationList(title, entries, readOnly) {
  if (readOnly && !entries.length) return '';
  return `<section class="card"><div class="card-head"><h2>${title}</h2></div><div class="card-body">
    ${entries.length ? `<ul class="nist-relation-list">${entries.map(({ id, label, href, context, status: itemStatus }) => `<li>
      <a class="link" href="${escape(href)}"><code class="business-id">${escape(id)}</code> <span>${escape(label)}</span></a>
      ${context ? '<span class="sub">Vínculo de contexto</span>' : ''}${itemStatus ? status(itemStatus) : ''}</li>`).join('')}</ul>` :
    '<p class="muted">Os vínculos disponíveis aparecem no mapa de rastreabilidade.</p><a class="link" href="#/portfolio">Consultar o mapa</a>'}</div></section>`;
}

function practiceRelations(state, id) {
  const { catalog, links } = state.phase1;
  const incoming = links.filter(link => link.toType === 'nist-practice' && link.toId === id);
  const outgoing = links.filter(link => link.fromType === 'nist-practice' && link.fromId === id && link.toType === 'action');
  const related = (type, records) => records.flatMap(record => {
    const link = incoming.find(item => item.fromType === type && item.fromId === record.id);
    return link ? [{ id: record.id, label: record.title, href: `#/audit/${encodeURIComponent(record.id)}`,
      context: link.relation === 'practice-context' }] : [];
  });
  const criteria = related('audit-criterion', catalog.auditCriteria);
  const audit = [...criteria, ...related('finding', catalog.auditFindings)];
  const risks = state.risks.flatMap(risk => {
    const direct = incoming.find(link => link.fromType === 'risk' && link.fromId === risk.id);
    const through = links.filter(link => link.fromType === 'risk' && link.fromId === risk.id && link.toType === 'audit-criterion')
      .flatMap(link => criteria.filter(criterion => criterion.id === link.toId));
    if (!direct && !through.length) return [];
    const context = (!direct || direct.relation === 'practice-context') && through.every(criterion => criterion.context);
    return [{ id: risk.id, label: risk.name, href: `#/risk/${encodeURIComponent(risk.id)}`, context }];
  });
  const actions = catalog.nistActions.flatMap(action => {
    const link = outgoing.find(item => item.toId === action.id);
    return link ? [{ id: action.id, label: action.title, href: nistPath(action.id), status: action.status,
      context: link.relation === 'practice-context' }] : [];
  });
  return `<div class="nist-relations spaced" data-tour-target="nist-links">${relationList('Riscos', risks, state.readOnly)}${relationList('Auditoria ISO 27001', audit, state.readOnly)}${relationList('Plano de melhorias', actions, state.readOnly)}</div>`;
}

function practiceDetail(state, practice, heading, guided) {
  const { id, title, functionCode, category, current, target, justification, assessmentEvidence } = practice;
  const readOnly = state.readOnly || guided;
  const reassess = readOnly
    ? (guided ? '<span class="pill blue" data-tour-target="nist-reassess">Reavaliar prática · disponível na ficha autenticada</span>' : '')
    : `<button type="button" class="btn primary" data-tour-target="nist-reassess" data-action="reassess-nist-practice" data-id="${escape(id)}">Reavaliar prática</button>`;
  return heading(eyebrow, `${id} · ${title}`, `${nistFunctionLabel(functionCode)} · Categoria ${category}`,
    `<a class="btn" href="#/nist?function=${encodeURIComponent(functionCode)}">Voltar às práticas</a>` + reassess + projectExportButtons('nist'))+
    `<section class="card"><div class="card-head"><h2>Avaliação da prática</h2>${scaleButton()}</div><div class="card-body nist-stack">
    <div>${origin(practice)}</div>${fieldList([['Perfil atual', ratingText(current)], ['Perfil-alvo', ratingText(target)],
      ['Lacuna', current == null || target == null ? 'Não avaliada' : level(target - current)]])}
    <div><h3>Justificativa</h3><p class="nist-copy">${escape(valueText(justification))}</p></div>
    ${assessmentEvidence ? `<div><h3>Evidência simulada da reavaliação</h3><p class="nist-copy">${escape(assessmentEvidence)}</p></div>` : ''}
    </div></section>${renderCoherenceNotes(state, id, escape)}${practiceRelations(state, id)}`;
}

function actionDetail(state, action, heading) {
  const { id, title, deadlineDays, responsible, closingEvidence, expectedEvidence } = action;
  const linked = state.phase1.links.filter(link => link.toType === 'action' && link.toId === id && link.fromType === 'nist-practice');
  const practices = state.phase1.catalog.nistPractices.flatMap(practice => {
    const link = linked.find(item => item.fromId === practice.id);
    return link ? [{ id: practice.id, label: practice.title, href: nistPath(practice.id), context: link.relation === 'practice-context' }] : [];
  });
  return heading(eyebrow, title, 'Plano de melhorias de 90 dias', `<a class="btn" href="${planPath}">Voltar à linha do tempo</a>
  <button type="button" class="btn primary" data-action="edit-nist-action" data-id="${escape(id)}">Atualizar ação</button>` + projectExportButtons('nist'))+
    `<section class="card"><div class="card-head"><h2>Execução da melhoria</h2>${status(action.status)}</div><div class="card-body nist-stack">
    <div>${origin(action)}</div>${fieldList([['Ação', id], ['Prazo', deadlineDays == null ? 'Não informado' : `Dia ${deadlineDays}`],
      ['Responsável proposto', valueText(canonicalResponsible(responsible))], ['Evidência esperada', valueText(expectedEvidence)],
      ['Evidência de encerramento', valueText(closingEvidence)]])}
    <p class="notice">O perfil atual só muda com uma reavaliação da prática acompanhada de evidência simulada.</p></div></section>
    <div class="spaced">${relationList('Práticas relacionadas', practices, state.readOnly)}</div>
    <div class="spaced">${renderRelatedActions(state, 'action', id)}</div>`;
}

export function renderNistProject(state, route, helpers) {
  const { heading, legacy, tabs, guided } = helpers;
  const catalog = state.phase1?.catalog;
  if (!catalog) return legacy();
  if (route.id) {
    const practice = catalog.nistPractices.find(item => item.id === route.id);
    if (practice) return practiceDetail(state, practice, heading, guided);
    const action = catalog.nistActions.find(item => item.id === route.id);
    if (action) return actionDetail(state, action, heading);
    return heading(eyebrow, 'Registro NIST indisponível', '', '<a class="btn" href="#/nist">Voltar ao perfil</a>');
  }
  const view = route.query.get('view');
  const navigation = tabs([['simulacao', 'Perfil da simulação', '#/nist'], ['plano', 'Plano de 90 dias', planPath],
    ], ['plano', 'registros'].includes(view) ? view : 'simulacao');
  if (state.readOnly && view === 'registros') return navigation + '<div class="notice"><p>A demonstração reúne as práticas de referência.</p><a class="link" href="#/nist">Abrir perfil NIST</a></div>';
  if (view === 'registros') return navigation + legacy();
  const header = heading(eyebrow, view === 'plano' ? 'Plano de melhorias' : 'Perfil atual e perfil-alvo',
    'Avaliação educacional com dados hipotéticos da TechSecure.',
    (helpers.about?.toggle ?? '') + '<a class="btn" href="https://doi.org/10.6028/NIST.CSWP.29" target="_blank" rel="noopener noreferrer">Referência oficial do NIST ↗</a>' + projectExportButtons('nist'));
  return header + (helpers.about?.panel ?? '') + navigation + (view === 'plano' ? timeline(catalog.nistActions) : profile(state, route.query, helpers));
}

export function renderNistForm(kind, record, { field, select }) {
  const practice = kind === 'practice';
  const options = [['', 'Não avaliado'], ...scale.map((label, index) => [index, `${index} · ${label}`])];
  const scaleSelect = (label, name) => select(label, name, options, record[name] ?? '');
  return `<form data-form="nist-${kind}" data-id="${escape(record.id)}" data-revision="${record.revision ?? 0}">
    ${practice ? `${scaleButton()}<div class="grid2 spaced">${scaleSelect('Perfil atual', 'current')}${scaleSelect('Perfil-alvo', 'target')}</div>
    ${field('Justificativa', 'justification', record.justification, 'textarea', '', 'required minlength="3" maxlength="12000"')}
    ${field('Evidência simulada da reavaliação', 'assessmentEvidence', record.assessmentEvidence ?? '', 'textarea',
      'Descreva o que foi verificado no cenário para sustentar um nível atual de 0 a 4.', 'maxlength="12000"')}` :
    `${select('Status', 'status', actionStates, record.status)}<div class="grid2">
    ${select('Responsável proposto', 'responsible', responsibleOptions(canonicalResponsible(record.responsible ?? ''), { empty: 'Selecione' }), canonicalResponsible(record.responsible ?? ''), 'required')}
    ${field('Prazo em dias', 'deadlineDays', record.deadlineDays ?? '', 'number', '', 'required min="1" max="90" step="1"')}</div>
    ${field('Evidência simulada de encerramento', 'closingEvidence', record.closingEvidence ?? '', 'textarea',
      'Preencha para registrar a ação como concluída.', 'maxlength="12000"')}`}
    <button class="btn primary" type="submit">${practice ? 'Salvar reavaliação' : 'Salvar ação'}</button></form>`;
}

