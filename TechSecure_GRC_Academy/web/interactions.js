import { renderMarkdownSafe } from './rich-text.js';
import { nistFunctionLabel } from './nist-labels.js';
import { CONTENT_ORIGINS } from '../src/content-origin-labels.mjs';
import { plural, withCodeNotes } from './text-format.js';
import { canonicalResponsible } from '../src/responsible-names.mjs';
import { displayFindingId } from './display-ids.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
const words = value => [...new Set(normalize(value).trim().split(/\s+/).filter(Boolean))];
const format = value => value == null ? 'Não avaliado' : Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const fields = [
  ['glossaryId', 'glossary'], ['term', 'term'], ['title', 'title'], ['short', 'short'],
  ['description', 'description'], ['example', 'example'], ['href', 'href'], ['linkLabel', 'link-label'],
];

export function interactionRecordHref(type, id) {
  const page = { risk: 'risk', glossary: 'estudos', interview: 'entrevistas' }[type];
  return page ? `#/${page}/${encodeURIComponent(id)}` : `#/registros/${type}~${encodeURIComponent(id)}`;
}

export function infoTipAttributes(options = {}) {
  const attributes = fields.filter(([key]) => options[key]).map(([key, attribute]) =>
    `data-infotip-${attribute}="${escape(options[key])}"`);
  return attributes.length ? ['data-infotip', ...attributes].join(' ') : '';
}

export function infoTipButton(label, options = {}, className = '') {
  const tip = infoTipAttributes(options);
  if (!tip) return escape(label);
  return `<button type="button" class="info-tip-trigger ${escape(className)}" aria-expanded="false" aria-controls="interaction-info-popover" data-infotip-button ${tip}>${escape(label)}</button>`;
}

const groups = {
  risk: 'Riscos', policy: 'Política de Segurança da Informação', control: 'Controles ISO',
  audit: 'Critérios de auditoria', finding: 'Constatações e não conformidades', nist: 'Práticas NIST',
  action: 'Planos de ação', glossary: 'Glossário', interview: 'Entrevistas', page: 'Telas dos projetos',
};
const graphTypes = { 'audit-criterion': 'audit', 'nist-practice': 'nist' };
export const originNotes = {
  [CONTENT_ORIGINS.author]: 'Redação que o sistema registra como escrita pelo autor. A validação do conteúdo tem registro próprio.',
  [CONTENT_ORIGINS.reference]: 'Texto-base fornecido para consulta e estudo. O material pertence ao cenário de referência.',
  [CONTENT_ORIGINS.hypothetical]: 'Exemplo do cenário fictício. A comprovação de implementação ou eficácia exige um registro próprio.',
};
const searchIndex = new WeakMap();
const phase4Pages = [
  ['SoA', 'Declaração de Aplicabilidade (SoA)', '#/audit?view=soa',
    ['Aplicabilidade e justificativa dos controles do Anexo A citados nos projetos', 'Situação Simulado, Proposto ou Pendente']],
  ['Aceitação', 'Critério de aceitação de riscos', '#/matriz',
    ['Metodologia da matriz: quem pode aceitar cada nível de risco', 'Riscos críticos exigem decisão da Alta Direção']],
  ['RTO/RPO', 'Sistemas críticos com RTO e RPO', '#/matriz',
    ['Tempo e ponto de recuperação hipotéticos dos sistemas críticos', 'Atendimento, faturamento, servidor de arquivos e conectividade', 'R-03 e R-05']],
  ['Rastreabilidade', 'Mapa de rastreabilidade', '#/portfolio',
    ['Cadeia de cada risco: PSI, controles ISO, auditoria, NIST e planos de ação', 'Vínculos sugeridos e aprovados']],
];

export function indexSearchRecords(state) {
  if (!state) return [];
  if (searchIndex.has(state)) return searchIndex.get(state);
  const entries = [];
  const catalog = state.phase1?.catalog ?? {};
  const documents = state.documents ?? [];
  const add = (type, record, title, texts, href = interactionRecordHref(type, record.id)) => {
    // A busca encontra o ID gravado e o ID exibido (CONST-AUD-01 e CONST-01).
    const identifiers = record.id && record.id !== title ? [...new Set([String(record.id), displayFindingId(record.id)])].join(' ') : '';
    const details = [identifiers, title, ...texts].filter(text => typeof text === 'string' && text.trim());
    entries.push({ type, id: record.id, label: record.referenceId ?? record.id, title, details, record, href, normalized: normalize(details.join(' ')) });
  };

  for (const risk of state.risks ?? []) {
    const model = catalog.riskModels?.find(item => item.id === risk.id);
    add('risk', risk, risk.name, [risk.description, risk.asset, risk.threat, risk.vulnerability, risk.controls, model?.description]);
  }
  for (const section of catalog.policySections ?? []) {
    const legacy = state.phase1?.legacyPolicySections?.find(item => item.sectionId === section.id);
    const document = documents.find(item => item.id === legacy?.documentId);
    const draft = documents.find(item => item.kind === 'policy-section' && item.data.sectionId === section.id);
    const record = draft ? { ...section, content: draft.data.content, origin: draft.data.origin, documentVersion: draft.version } : section;
    add('policy', record, section.title, [record.content, section.content === record.content ? null : section.content, document?.data?.content]);
  }
  for (const control of catalog.isoControls ?? []) add('control', control, control.title, [control.intent, control.reference]);
  for (const criterion of catalog.auditCriteria ?? []) {
    add('audit', criterion, criterion.title, [criterion.criterion, criterion.question, criterion.status, ...(criterion.controlIds ?? [])]);
  }
  for (const finding of catalog.auditFindings ?? []) {
    add('finding', finding, finding.title, [finding.conclusion, finding.correctiveAction, finding.criterionId, ...(finding.controlIds ?? [])]);
  }
  for (const practice of catalog.nistPractices ?? []) {
    const functionName = state.meta?.nistFunctions?.find(([code]) => code === practice.functionCode)?.[1];
    add('nist', practice, practice.title, [practice.category, nistFunctionLabel(practice.functionCode), functionName, practice.justification]);
  }
  for (const action of [...(catalog.auditActions ?? []), ...(catalog.nistActions ?? [])]) {
    add('action', action, action.title, [action.status, action.expectedEvidence, action.criterionId, action.responsible]);
  }
  // Conteúdo da Fase 4 que não é um registro do catálogo: a busca leva direto à tela.
  for (const [id, title, href, texts] of phase4Pages) add('page', { id }, title, texts, href);
  for (const concept of catalog.glossary ?? []) {
    add('glossary', concept, concept.term, [concept.shortDefinition, concept.definition, concept.category,
      concept.purpose, concept.corporateExample, concept.techSecureExample, ...(state.readOnly ? [] : [concept.interviewAnswer])]);
  }
  if (!state.readOnly) {
    for (const interview of catalog.interviewCards ?? []) {
      add('interview', interview, interview.question, [interview.category, interview.answer]);
    }
  }
  for (const { id, kind, data } of documents) {
    if (kind === 'audit' && data?.criterion) {
      const record = { ...data, id, referenceId: id.slice(0, 8), status: data.result, expectedEvidence: data.expected, presentedEvidence: data.evidence };
      add('audit', record, data.criterion, [data.question, data.result, data.correctiveAction, data.observations]);
    }
    if (kind === 'nist' && data?.reference) {
      const record = { ...data, id, referenceId: data.reference, functionCode: data.function, justification: data.evidence };
      add('nist', record, data.practice || data.reference, [data.reference, data.category, data.evidence]);
    }
  }

  searchIndex.set(state, entries);
  return entries;
}

function searchRank(entry, query) {
  const id = normalize(entry.id);
  const title = normalize(entry.title);
  if (id === query) return 0;
  if (title === query) return 1;
  if (id.startsWith(query) || title.startsWith(query)) return 2;
  return title.includes(query) ? 3 : 4;
}

export function matchSearchRecords(state, query) {
  const tokens = words(query);
  if (!tokens.length) return [];
  const term = tokens.join(' ');
  return indexSearchRecords(state).filter(entry => tokens.every(token => entry.normalized.includes(token))).sort((a, b) =>
    searchRank(a, term) - searchRank(b, term) || a.title.localeCompare(b.title, 'pt-BR', { numeric: true }));
}

// Keep offsets into the display text when an accent has been removed from a search match.
export function highlightSearch(value, query) {
  const text = String(value ?? '');
  const offsets = [];
  let cursor = 0;
  for (const char of text) {
    offsets.push(...Array(normalize(char).length).fill(cursor));
    cursor += char.length;
  }
  offsets.push(text.length);
  const source = normalize(text);
  const ranges = [];
  for (const token of words(query)) {
    for (let index = source.indexOf(token); index >= 0; index = source.indexOf(token, index + token.length)) {
      ranges.push([offsets[index], offsets[index + token.length]]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous && range[0] < previous[1]) previous[1] = Math.max(previous[1], range[1]);
    else merged.push(range);
  }
  let end = 0;
  let result = '';
  for (const [start, stop] of merged) {
    result += escape(text.slice(end, start)) + '<mark>' + escape(text.slice(start, stop)) + '</mark>';
    end = stop;
  }
  return result + escape(text.slice(end));
}

function snippet(entry, query) {
  const tokens = words(query);
  const extras = entry.details.slice(entry.id && entry.id !== entry.title ? 2 : 1);
  const matching = extras.find(text => tokens.some(token => normalize(text).includes(token)));
  const source = (matching ?? extras[0] ?? '').replace(/\s+/g, ' ');
  const normalized = normalize(source);
  const index = tokens.map(token => normalized.indexOf(token)).find(position => position >= 0) ?? 0;
  const start = Math.max(0, index - 35);
  const end = Math.min(source.length, start + 135);
  return (start ? '…' : '') + source.slice(start, end) + (end < source.length ? '…' : '');
}

function recordFields(type, record, readOnly = false) {
  switch (type) {
    case 'policy': return [['Situação', record.status], ['Versão', record.documentVersion]];
    case 'control': return [['Intenção', record.intent], ['Referência', record.reference]];
    case 'audit': return [['Resultado', record.status], ['Critério', record.criterion], ['Pergunta', record.question],
      ['Evidência esperada', record.expectedEvidence], ['Evidência apresentada', record.presentedEvidence], ['Observações', record.observations]];
    case 'finding': return [['Resultado', record.result], ['Prioridade', record.priority], ['Conclusão', record.conclusion],
      ['Evidência esperada', record.expectedEvidence], ['Evidência apresentada', record.presentedEvidence],
      ['Correção', record.correction], ['Ação corretiva', record.correctiveAction], ['Situação', record.status]];
    case 'nist': return [['Função e categoria', `${record.functionCode} · ${record.category}`], ['Perfil atual', format(record.current)],
      ['Perfil-alvo', format(record.target)], ['Lacuna', format(record.current == null || record.target == null ? null : record.target - record.current)],
      ['Justificativa', record.justification]];
    case 'action': return [['Situação', record.status], ['Responsável proposto', canonicalResponsible(record.responsible)],
      ['Prazo', record.deadlineDays == null ? null : plural(record.deadlineDays, 'dia')], ['Evidência esperada', record.expectedEvidence],
      ['Evidência de encerramento', record.closingEvidence]];
    case 'glossary': return [['Definição', record.definition], ['Finalidade', record.purpose], ['Exemplo corporativo', record.corporateExample],
      ['Aplicação na TechSecure', withCodeNotes(record.techSecureExample)],
      ...(readOnly ? [] : [['Como explicar em entrevista', record.interviewAnswer]])];
    case 'interview': return [['Categoria', record.category], ['Conteúdo de referência', record.answer]];
    default: return [];
  }
}

function relatedRecords(state, entry) {
  const relations = [];
  for (const link of state.phase1?.links ?? []) {
    const from = graphTypes[link.fromType] ?? link.fromType;
    const to = graphTypes[link.toType] ?? link.toType;
    if (from === entry.type && link.fromId === entry.id) relations.push([to, link.toId]);
    if (to === entry.type && link.toId === entry.id) relations.push([from, link.fromId]);
  }
  for (const id of entry.record.relatedIds ?? entry.record.glossaryIds ?? []) relations.push(['glossary', id]);
  const keys = new Set(relations.map(([type, id]) => `${type}~${id}`));
  return indexSearchRecords(state).filter(item => keys.has(`${item.type}~${item.id}`));
}

export function renderInteractionRecord(state, key) {
  let decoded;
  try { decoded = decodeURIComponent(key ?? ''); } catch { decoded = ''; }
  const entry = indexSearchRecords(state).find(item => `${item.type}~${item.id}` === decoded);
  if (!entry) return '<section class="card card-body interaction-record"><h1>Registro indisponível</h1><p>Confira o identificador ou pesquise novamente.</p><button type="button" class="btn" data-open-search>Buscar registros</button></section>';
  const { record, type, title, id } = entry;
  const related = relatedRecords(state, entry);
  const legacy = type === 'policy' && state.phase1?.legacyPolicySections?.find(item => item.sectionId === id);
  const original = legacy && state.documents?.find(item => item.id === legacy.documentId);
  const heading = type === 'glossary' ? 'Central de Estudos · Glossário' : groups[type];
  const content = recordFields(type, record, state.readOnly).filter(([, value]) => value !== null && value !== undefined && value !== '');
  const origin = record.origin && infoTipButton(record.origin, { short: originNotes[record.origin] }, 'pill');
  const auditRoute = (type === 'audit' && /^AUD-\d+$/.test(id)) || (type === 'finding' && /^(?:NC-|CONST-AUD-)\d+$/.test(id)) ||
    (type === 'action' && /^AC-AUD-\d+$/.test(id));
  const nistRoute = type === 'nist' || (type === 'action' && state.phase1?.catalog.nistActions.some(item => item.id === id));
  return `<header class="page-head"><div><span class="eyebrow">${escape(heading)}</span><h1>${escape(title)}</h1><p><code>${escape(entry.label)}</code></p></div><div class="row wrap">
    ${type === 'policy' ? `<a class="btn primary" href="#/policy/${encodeURIComponent(id)}">Abrir seção na PSI</a>` : ''}
    ${auditRoute ? `<a class="btn primary" href="#/audit/${encodeURIComponent(id)}">Abrir na auditoria</a>` : ''}
    ${nistRoute ? `<a class="btn primary" href="#/nist/${encodeURIComponent(id)}">Abrir no Projeto 4</a>` : ''}
    <button type="button" class="btn" data-open-search>Buscar registros</button></div></header>
    <section class="card card-body interaction-record">${origin ? `<p class="interaction-origin">${origin}</p>` : ''}
      ${content.length ? `<dl>${content.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>` : ''}
      ${record.content ? `<div class="interaction-record-content lesson-rich">${renderMarkdownSafe(record.content)}</div>` : ''}
      ${original ? `<details class="interaction-record-content"><summary>Redação legada · versão ${escape(legacy.version)}</summary><div class="lesson-rich">${renderMarkdownSafe(original.data.content)}</div><a class="link" href="#/policy/${legacy.combined ? 'legado' : encodeURIComponent(id)}">Ver histórico na PSI</a></details>` : ''}
    </section>${related.length ? `<section class="card card-body spaced interaction-record"><h2>Relacionados</h2><ul class="interaction-record-links">${related.map(item =>
      `<li><a href="${escape(item.href)}"><code>${escape(item.id)}</code> <span>${escape(item.title)}</span></a></li>`).join('')}</ul></section>` : ''}`;
}

export function renderInfoTipMore({ description, example, href, linkLabel, id, hidden = false }) {
  if (!description && !example && !href) return '';
  return '<div class="info-tip-more"'+(id?' id="'+escape(id)+'"':'')+(hidden?' hidden':'')+'>'+
    (description?'<p>'+escape(description)+'</p>':'')+
    (example?'<p><strong>Na TechSecure</strong><br>'+escape(example)+'</p>':'')+
    (href?.startsWith('#/')?'<a href="'+escape(href)+'">'+escape(linkLabel)+'</a>':'')+'</div>';
}

function tipContent(trigger, state) {
  const data = trigger.dataset;
  const query = normalize(data.infotipGlossary ?? data.infotipTerm);
  const glossary = query && state?.phase1?.catalog?.glossary?.find(item => normalize(item.id) === query || normalize(item.term) === query);
  const href = data.infotipHref ?? (glossary ? interactionRecordHref('glossary', glossary.id) : '');
  return {
    title: data.infotipTitle ?? glossary?.term ?? data.infotipTerm ?? '',
    short: data.infotipShort ?? glossary?.shortDefinition ?? '',
    description: data.infotipDescription ?? glossary?.definition ?? '',
    example: data.infotipExample ?? glossary?.techSecureExample ?? '',
    href: href.startsWith('#/') ? href : '',
    linkLabel: data.infotipLinkLabel ?? (glossary ? 'Ver na Central de Estudos' : 'Ver detalhes'),
  };
}

export function installInteractions({ getState }) {
  const popup = document.createElement('div');
  popup.id = 'interaction-info-popover';
  popup.className = 'info-tip';
  popup.hidden = true;
  document.body.append(popup);

  const dialog = document.createElement('dialog');
  dialog.className = 'interaction-dialog';
  dialog.setAttribute('aria-labelledby', 'interaction-dialog-title');
  document.body.append(dialog);

  let tipTrigger = null;
  let showTimer = null;
  let expandTimer = null;
  let hideTimer = null;
  let restoreFocus = null;
  let enabledSearchItems = [];
  let activeSearchItem = -1;
  let suppressFocusTip = false;
  let touchedMatrixCell = null;
  let tipPinned = false;
  let focusResult = false;

  // Célula da matriz (REDESIGN V3): a dica fica fora da grade, à direita dela ou acima, na altura ou na coluna da
  // célula, e nunca cobre células vizinhas. Sem espaço nesses lados, vai para a esquerda ou para baixo da grade.
  function placeOutsideGrid(grid, cell, limit, margin) {
    const area = grid.getBoundingClientRect();
    const width = popup.offsetWidth, height = popup.offsetHeight;
    const viewport = document.documentElement.clientWidth;
    const clampY = y => Math.max(margin, Math.min(y, limit - height - margin));
    const clampX = x => Math.max(margin, Math.min(x, viewport - width - margin));
    const centered = clampX(cell.left + (cell.width - width) / 2);
    const candidates = [
      [area.right + margin, clampY(cell.top), area.right + margin + width <= viewport - margin],
      [centered, area.top - margin - height, area.top - margin - height >= margin],
      [area.left - margin - width, clampY(cell.top), area.left - margin - width >= margin],
      [centered, area.bottom + margin, area.bottom + margin + height <= limit - margin],
    ];
    let [x, y] = candidates.find(([, , fits]) => fits) ?? [];
    if (x === undefined) {
      // Grade maior que a tela: a dica fica do lado com mais espaço (acima ou abaixo), com altura limitada e rolagem.
      const room = { above: area.top - margin * 2, below: limit - area.bottom - margin * 2 };
      const below = room.below >= room.above;
      popup.style.maxHeight = `${Math.max(80, below ? room.below : room.above)}px`;
      x = centered;
      y = below ? area.bottom + margin : area.top - margin - popup.offsetHeight;
    }
    popup.style.left = `${Math.round(x)}px`;
    popup.style.top = `${Math.round(Math.max(margin, y))}px`;
  }

  function positionTip() {
    if (popup.hidden) return;
    if (!tipTrigger?.isConnected) { hideTip(); return; }
    const { top, bottom, left, width } = tipTrigger.getBoundingClientRect();
    const boundary = document.documentElement;
    const margin = 9;
    const panel = tipTrigger.closest('[data-risk-matrix]')?.querySelector('[data-matrix-panel-active]');
    const limit = panel && getComputedStyle(panel).position === 'fixed'
      ? Math.min(boundary.clientHeight, panel.getBoundingClientRect().top)
      : boundary.clientHeight;
    popup.style.maxHeight = '';
    const grid = tipTrigger.matches('[data-matrix-trigger]') && tipTrigger.closest('[data-matrix-grid]');
    popup.classList.toggle('info-tip-matrix', Boolean(grid));
    if (grid) { placeOutsideGrid(grid, tipTrigger.getBoundingClientRect(), limit, margin); return; }
    const blockSize = popup.offsetHeight;
    const inlineSize = popup.offsetWidth;
    const below = bottom + margin + blockSize <= limit;
    const above = top - margin - blockSize >= 0;
    let x = Math.max(margin, Math.min(left + (width - inlineSize) / 2, boundary.clientWidth - inlineSize - margin));
    let y = below || !above ? bottom + margin : top - blockSize - margin;
    if (!below && !above) {
      y = Math.min(Math.max(top, margin), limit - blockSize - margin);
      if (left + width + inlineSize + margin * 2 <= boundary.clientWidth) x = left + width + margin;
      else if (left >= inlineSize + margin * 2) x = left - inlineSize - margin;
      else {
        const preferBelow = limit - bottom > top;
        const available = (preferBelow ? limit - bottom : top) - margin * 2;
        popup.style.maxHeight = `${Math.max(80, available)}px`;
        y = preferBelow ? bottom + margin : top - popup.offsetHeight - margin;
      }
    }
    popup.style.left = `${Math.round(x)}px`;
    popup.style.top = `${Math.round(Math.max(margin, y))}px`;
  }

  function hideTip() {
    clearTimeout(showTimer);
    showTimer = null;
    clearTimeout(expandTimer);
    clearTimeout(hideTimer);
    if (tipTrigger) {
      const labels = (tipTrigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== 'interaction-info-tip');
      if (labels.length) tipTrigger.setAttribute('aria-describedby', labels.join(' '));
      else tipTrigger.removeAttribute('aria-describedby');
      if (tipTrigger.hasAttribute('data-infotip-button')) tipTrigger.setAttribute('aria-expanded', 'false');
    }
    popup.hidden = true;
    delete popup.dataset.lessonTip;
    tipTrigger = null;
    tipPinned = false;
  }

  function expandTip() {
    const rich = popup.querySelector('.info-tip-more');
    if (!rich || !rich.hidden) return;
    rich.hidden = false;
    popup.style.maxHeight = '';
    positionTip();
  }

  const canShowTip = trigger => !document.body.classList.contains('tour-presenting') || trigger.closest('.guided-lesson-dialog');
  function showTip(trigger, expanded = false) {
    if (!trigger?.isConnected || dialog.open || !canShowTip(trigger)) return;
    clearTimeout(hideTimer);
    if (tipTrigger === trigger) { if (expanded) expandTip(); return; }
    hideTip();
    const content = tipContent(trigger, getState());
    if (!content.short && !content.description && !content.href && !content.example) return;
    tipTrigger = trigger;
    if (trigger.closest('.guided-lesson-dialog')) popup.dataset.lessonTip = '';
    const brief = content.short || content.description;
    const detail = content.description !== brief ? content.description : '';
    const hasDetails = detail || content.example || content.href;
    popup.innerHTML = `<div role="tooltip" id="interaction-info-tip">${content.title ? `<strong>${escape(content.title)}</strong>` : ''}${brief ? `<p>${escape(brief)}</p>` : ''}</div>
      ${renderInfoTipMore({ ...content, description:detail, hidden:true })}`;
    const labels = (trigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    trigger.setAttribute('aria-describedby', [...labels, 'interaction-info-tip'].join(' '));
    if (trigger.hasAttribute('data-infotip-button')) trigger.setAttribute('aria-expanded', 'true');
    popup.style.maxHeight = '';
    popup.hidden = false;
    positionTip();
    if (expanded) expandTip();
    else if (hasDetails) expandTimer = setTimeout(expandTip, 420);
  }

  function queueTip(trigger) {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    showTimer = setTimeout(() => { showTimer = null; showTip(trigger); }, 150);
  }

  function queueHide() {
    clearTimeout(showTimer);
    showTimer = null;
    if (tipPinned) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideTip, 180);
  }

  function activeOption(position, scroll = true) {
    const input = dialog.querySelector('input');
    const options = dialog.querySelectorAll('[role="option"]');
    if (!options.length) { activeSearchItem = -1; input?.removeAttribute('aria-activedescendant'); return; }
    activeSearchItem = (position + options.length) % options.length;
    options.forEach((option, index) => option.setAttribute('aria-selected', String(index === activeSearchItem)));
    const selected = options[activeSearchItem];
    input.setAttribute('aria-activedescendant', selected.id);
    if (scroll) selected.scrollIntoView({ block: 'nearest' });
  }

  function paintResults(input) {
    const query = input.value;
    const results = matchSearchRecords(getState(), query);
    const list = dialog.querySelector('#interaction-search-results');
    const announcement = dialog.querySelector('[role="status"]');
    const resultGroups = new Map();
    for (const item of results) {
      if (!resultGroups.has(item.type)) resultGroups.set(item.type, []);
      resultGroups.get(item.type).push(item);
    }
    enabledSearchItems = [];
    list.innerHTML = [...resultGroups].map(([key, items]) => `<div class="interaction-search-group" role="group" aria-label="${escape(groups[key])}">
      <h3 role="presentation">${escape(groups[key])}</h3>${items.map(item => {
        const position = enabledSearchItems.push(item) - 1;
        const extract = snippet(item, query);
        return `<div role="option" id="interaction-result-${position}" data-search-index="${position}" aria-selected="false">
          <strong>${highlightSearch(item.title, query)}</strong><code>${highlightSearch(item.label, query)}</code>
          ${extract ? `<span>${highlightSearch(extract, query)}</span>` : ''}</div>`;
      }).join('')}</div>`).join('');
    list.scrollTop = 0;
    announcement.textContent = !query.trim() ? 'Busque por termo, nome ou identificador.' :
      results.length ? `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'}` : 'Nenhum resultado. Tente outro termo.';
    input.setAttribute('aria-expanded', String(Boolean(results.length)));
    activeOption(0, false);
  }

  function openDialog(mode, opener) {
    if (!getState() || document.querySelector('#modal-root [aria-modal="true"]')) return;
    if (dialog.open) {
      if (mode !== 'search') return;
      const input = dialog.querySelector('input');
      if (input) { input.select(); return; }
      opener = restoreFocus;
      closeDialog(false);
    }
    hideTip();
    restoreFocus = opener ?? document.activeElement;
    const isSearch = mode === 'search';
    const title = isSearch ? 'Busca global' : 'Atalhos do teclado';
    dialog.innerHTML = `<div class="interaction-dialog-heading"><h2 id="interaction-dialog-title">${title}</h2><button type="button" class="icon-btn" data-dialog-close aria-label="Fechar ${isSearch ? 'busca' : 'atalhos'}" ${isSearch ? '' : 'autofocus'}>✕</button></div>
      ${isSearch ? `<label for="interaction-search-input" class="interaction-visually-hidden">Buscar registros</label><input autofocus id="interaction-search-input" type="search" placeholder="Digite um termo ou identificador" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="interaction-search-results" autocomplete="off" maxlength="140">
        <p role="status" class="interaction-search-status"></p><div role="listbox" aria-label="Resultados" id="interaction-search-results"></div>
        <footer class="interaction-dialog-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> Selecionar</span><span><kbd>Enter</kbd> Abrir resultado</span><span><kbd>Esc</kbd> Fechar</span></footer>` :
        '<dl class="interaction-shortcuts"><div><dt>Abrir a busca global</dt><dd><kbd>Ctrl</kbd> ou <kbd>⌘</kbd> + <kbd>K</kbd></dd></div><div><dt>Ver atalhos</dt><dd><kbd>?</kbd></dd></div><div><dt>Percorrer os resultados da busca</dt><dd><kbd>↑</kbd> <kbd>↓</kbd></dd></div><div><dt>Abrir o resultado selecionado</dt><dd><kbd>Enter</kbd></dd></div><div><dt>Fechar busca, atalhos ou dica</dt><dd><kbd>Esc</kbd></dd></div></dl>'}`;
    dialog.showModal();
    if (isSearch) paintResults(dialog.querySelector('input'));
  }

  function closeDialog(restore = true) {
    if (!dialog.open) return;
    dialog.close();
    if (restore && restoreFocus?.isConnected) restoreFocus.focus();
    restoreFocus = null;
  }

  function openResult(index) {
    const result = enabledSearchItems[index];
    if (!result) return;
    focusResult = location.hash !== result.href;
    closeDialog(!focusResult);
    location.hash = result.href;
  }

  document.addEventListener('pointerdown', event => {
    touchedMatrixCell = event.pointerType === 'touch' ? event.target.closest('[data-matrix-trigger]') : null;
  });
  document.addEventListener('pointercancel', () => { touchedMatrixCell = null; });
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const trigger = event.target.closest('[data-infotip]');
    if (trigger && canShowTip(trigger) && (!tipPinned || trigger === tipTrigger) && !trigger.contains(event.relatedTarget)) queueTip(trigger);
    if (popup.contains(event.target)) clearTimeout(hideTimer);
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'touch') return;
    if (tipTrigger === document.activeElement || popup.contains(document.activeElement)) return;
    const trigger = event.target.closest('[data-infotip]');
    if (trigger && !trigger.contains(event.relatedTarget) && !popup.contains(event.relatedTarget)) queueHide();
    if (popup.contains(event.target) && !popup.contains(event.relatedTarget) && !tipTrigger?.contains(event.relatedTarget)) queueHide();
  });
  document.addEventListener('focusin', event => {
    const trigger = event.target.closest('[data-infotip]');
    if (trigger && trigger !== touchedMatrixCell && !suppressFocusTip) showTip(trigger, true);
    else if (popup.contains(event.target)) clearTimeout(hideTimer);
    else if (tipTrigger) hideTip();
  });
  document.addEventListener('click', event => {
    touchedMatrixCell = null;
    const search = event.target.closest('[data-open-search]');
    const shortcuts = event.target.closest('[data-open-shortcuts]');
    const tipButton = event.target.closest('button[data-infotip]');
    if (search || shortcuts) { event.preventDefault(); openDialog(search ? 'search' : 'shortcuts', search || shortcuts); }
    if (tipButton) {
      event.preventDefault();
      if (tipTrigger === tipButton && tipPinned) hideTip();
      else { showTip(tipButton, true); tipPinned = tipTrigger === tipButton; }
    } else if (!popup.contains(event.target) || event.target.closest('.info-tip a')) {
      hideTip();
    }
  });
  dialog.addEventListener('input', event => { if (event.target.id === 'interaction-search-input') paintResults(event.target); });
  dialog.addEventListener('click', event => {
    const option = event.target.closest('[data-search-index]');
    if (option) openResult(Number(option.dataset.searchIndex));
    if (event.target === dialog || event.target.closest('[data-dialog-close]')) closeDialog();
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });

  document.addEventListener('keydown', event => {
    if (document.body.classList.contains('tour-presenting') &&
        ((event.key.toLowerCase()==='k' && (event.ctrlKey||event.metaKey)) || event.key==='?')) return;
    if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !event.altKey && getState()) {
      event.preventDefault();
      openDialog('search');
    } else if (event.key === '?' && !dialog.open && getState() && !event.target.closest('input, textarea, select, [contenteditable="true"]')) {
      event.preventDefault();
      openDialog('shortcuts');
    } else if (event.key === 'Escape' && (dialog.open || tipTrigger || showTimer !== null)) {
      if (dialog.open) {
        event.preventDefault();
        closeDialog();
      } else {
        const selectedMatrix = event.target.closest('[data-risk-matrix]')?.querySelector('[data-matrix-clear]');
        if (!selectedMatrix) event.preventDefault();
        const saved = tipTrigger;
        const focusInside = popup.contains(document.activeElement);
        suppressFocusTip = true;
        hideTip();
        if (focusInside) saved?.focus();
        suppressFocusTip = false;
      }
    } else if (dialog.open && event.target.id === 'interaction-search-input') {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeOption(activeSearchItem + (event.key === 'ArrowDown' ? 1 : -1));
      } else if (event.key === 'Enter') {
        event.preventDefault();
        openResult(activeSearchItem);
      }
    } else if (event.key === 'Tab' && !event.shiftKey && event.target === tipTrigger && popup.querySelector('a')) {
      event.preventDefault();
      expandTip();
      popup.querySelector('a').focus();
    } else if (event.key === 'Tab' && event.shiftKey && popup.contains(event.target) && tipTrigger) {
      event.preventDefault();
      tipTrigger.focus();
    } else if (event.key === 'Tab' && popup.contains(event.target) && tipTrigger) {
      const previous = tipTrigger;
      suppressFocusTip = true;
      hideTip();
      previous.focus();
      suppressFocusTip = false;
    }
  }, true);
  window.addEventListener('resize', positionTip);
  document.addEventListener('scroll', positionTip, true);
  window.addEventListener('hashchange', () => {
    hideTip();
    closeDialog(false);
    if (!focusResult) return;
    focusResult = false;
    queueMicrotask(() => {
      const heading = document.querySelector('main h1');
      if (!heading) return;
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    });
  });
}
