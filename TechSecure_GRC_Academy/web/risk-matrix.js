import { DEFAULT_CRITERIA, riskLevel } from '../src/grc-calculations.mjs';
import { infoTipAttributes } from './interactions.js';
import { darkInk, riskBandTone, riskColorNote, riskLegend, riskTone } from './risk-palette.js';

const probabilities = ['Rara', 'Improvável', 'Possível', 'Provável', 'Quase certa'];
const impacts = ['Insignificante', 'Menor', 'Moderado', 'Maior', 'Severo'];
const scale = [1, 2, 3, 4, 5];
const rows = scale.toReversed();
const modes = [['inherent', 'Inerente'], ['residual', 'Residual'], ['compare', 'Comparar']];
const filterLabels = [['process', 'Processo'], ['owner', 'Responsável'], ['planStatus', 'Status do plano'], ['strategy', 'Estratégia de tratamento']];
const plurals = { low: 'Baixos', moderate: 'Moderados', high: 'Altos', critical: 'Críticos' };
const countText = count => count === 1 ? '1 risco' : `${count} riscos`;
const positionKey = ({ probability, impact }) => `${probability}:${impact}`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, match => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[match]);

const factorPosition = data => scale.includes(data?.probability) && scale.includes(data?.impact)
  ? { probability: data.probability, impact: data.impact }
  : null;

export function riskMatrixPosition(risk, mode = 'inherent') {
  return factorPosition(mode === 'residual' ? risk.residualAssessment : risk);
}

export function buildRiskMatrix(risks, criteria = DEFAULT_CRITERIA, mode = 'inherent') {
  const buckets = new Map();
  const omitted = [];
  const comparisons = [];
  for (const risk of risks) {
    const position = riskMatrixPosition(risk, mode);
    if (position) {
      const key = positionKey(position);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(risk);
    } else omitted.push(risk);
    const residual = mode === 'compare' && riskMatrixPosition(risk, 'residual');
    if (position && residual) comparisons.push({ risk, inherent: position, residual });
  }
  const cells = rows.flatMap(probability => scale.map(impact => {
    const members = buckets.get(positionKey({ probability, impact })) ?? [];
    return { probability, impact, risks: members, ...riskLevel(probability, impact, criteria) };
  }));
  return { cells, omitted, comparisons, positioned: risks.length - omitted.length, total: risks.length };
}

function defaultHref({ probability, impact, mode, risk, missing } = {}) {
  const params = new URLSearchParams();
  if (probability && impact) {
    params.set('p', probability);
    params.set('i', impact);
  }
  if (mode && mode !== 'inherent') params.set('mode', mode);
  if (risk) params.set('risk', risk);
  if (missing) params.set('missing', '1');
  return '#/matriz' + (params.size ? '?' + params : '');
}

const defaultRiskDetailHref = risk => '#/risk/' + encodeURIComponent(risk.id);
const formula = ({ probability, impact, score }) => `P${probability} × I${impact} = ${score}`;
const coordinate = ({ probability, impact }) => `P${probability} × I${impact}`;

const exportTools = `<div class="rm-export">
      <button type="button" class="btn small rm-export-toggle" data-matrix-export aria-expanded="false" aria-controls="risk-matrix-downloads">Exportar</button>
      <div class="rm-downloads" id="risk-matrix-downloads"><button type="button" class="btn small" data-matrix-csv>Baixar dados</button><button type="button" class="btn small" data-matrix-png>Baixar imagem (PNG)</button></div>
    </div>`;

// Versão compacta (Dashboard e Portfólio): sem modos nem filtros; a matriz completa fica no Projeto 1.
function compactControls(fullHref) {
  return `<div class="rm-tools rm-tools-compact"><a class="link rm-full-link" href="${escape(fullHref)}">Abrir matriz completa</a>${exportTools}</div>`;
}

// Sem avaliação residual registrada, os modos Residual e Comparar mostram um convite no lugar da grade vazia.
function residualInvite(risks, criteria, mode, riskHref, readOnly) {
  const ranked = risks.map(risk => ({ risk, position: factorPosition(risk) }))
    .filter(item => item.position)
    .map(item => ({ ...item, level: riskLevel(item.position.probability, item.position.impact, criteria) }))
    .sort((a, b) => b.level.score - a.level.score || String(a.risk.id).localeCompare(String(b.risk.id)))
    .slice(0, 3);
  const purpose = mode === 'compare'
    ? 'A comparação mostra o deslocamento de cada risco entre a posição inerente e a residual.'
    : 'A grade residual mostra a posição de cada risco depois do tratamento.';
  const next = readOnly
    ? 'Nesta simulação ainda não há avaliação residual registrada. A ficha de cada risco explica o critério.'
    : 'Ainda não há avaliação residual registrada. Comece pelos riscos de maior nível.';
  return `<div class="rm-invite" data-matrix-invite><h3>Nenhuma avaliação residual registrada</h3><p>${purpose} ${next}</p>
    ${ranked.length ? `<ul>${ranked.map(({ risk, level }) => `<li><a class="btn small${readOnly ? '' : ' primary'}" href="${escape(riskHref(risk, { mode }))}">${readOnly ? 'Ver a ficha do' : 'Avalie o residual do'} ${escape(risk.id)}</a>
      <span>${escape(risk.name ?? '')} · ${level.score}/25 · ${escape(level.label)}</span></li>`).join('')}</ul>` : ''}</div>`;
}

// Escolha do usuário sobre os filtros (abertos ou recolhidos), mantida enquanto ele continua na matriz; null volta
// ao padrão: abertos só quando o endereço traz um dos quatro filtros.
let filtersOpened = null;
export function rememberMatrixFilters(open) { filtersOpened = open == null ? null : Boolean(open); }

// Projeto 1 (REDESIGN V3): no topo do cartão, o título, o modo em controle segmentado e o botão "Filtros" à
// esquerda; a legenda das faixas à direita.
function projectHead(mode, href, heading, legendHtml, filterToggle) {
  return `<div class="rm-head"><div class="rm-head-start">${heading}<nav class="rm-modes" aria-label="Modo da matriz">${modes.map(([key, label]) =>
    `<a data-matrix-mode="${key}" href="${escape(href({ mode: key }))}"${key === mode ? ' aria-current="location"' : ''}>${label}</a>`).join('')}</nav>${filterToggle}</div>
    ${legendHtml}</div>`;
}

// Filtros recolhíveis: o botão "Filtros" mostra quantos estão ativos, cada filtro ativo vira um chip que o remove,
// e os quatro filtros abrem logo abaixo. Abrem expandidos quando o endereço já traz um dos quatro filtros.
function filterControls(filters, filterOptions, activeFilters) {
  const open = filtersOpened ?? filterLabels.some(([key]) => filters[key]);
  const count = activeFilters.length;
  const toggle = `<button type="button" class="btn small rm-filter-toggle" data-matrix-filters-toggle aria-expanded="${open}" aria-controls="risk-matrix-filters">Filtros${count
    ? ` <span class="rm-filter-count">${count}<span class="interaction-visually-hidden"> ${count === 1 ? 'ativo' : 'ativos'}</span></span>` : ''}</button>`;
  const chips = count ? `<ul class="rm-filter-chips" aria-label="Filtros ativos">${activeFilters.map(({ label, value, href }) => `<li><a class="rm-filter-chip" data-matrix-chip href="${escape(href)}"
    aria-label="${escape(`Remover filtro ${label}: ${value}`)}"><span>${escape(label)}: <strong>${escape(value)}</strong></span><span aria-hidden="true">×</span></a></li>`).join('')}</ul>` : '';
  const panel = `<div class="rm-filters" id="risk-matrix-filters" role="group" aria-label="Filtros rápidos da matriz"${open ? '' : ' hidden'}>${filterLabels.map(([key, label]) => {
    const options = (filterOptions[key] ?? []).map(option => typeof option === 'string' ? { value: option, label: option } : option);
    return `<label><span>${label}</span><select data-matrix-filter="${key}"><option value="">Todos</option>${options.map(option =>
      `<option value="${escape(option.value)}"${filters[key] === option.value ? ' selected' : ''}>${escape(option.label ?? option.value)}</option>`).join('')}</select></label>`;
  }).join('')}</div>`;
  return { toggle, chips, panel };
}

function zoneEdges(cell, byPosition) {
  const { probability, impact, key } = cell;
  const neighborKey = (p, i) => byPosition.get(`${p}:${i}`)?.key;
  const edges = [];
  if (neighborKey(probability + 1, impact) !== key) edges.push('top');
  if (neighborKey(probability - 1, impact) !== key) edges.push('bottom');
  if (neighborKey(probability, impact - 1) !== key) edges.push('left');
  if (neighborKey(probability, impact + 1) !== key) edges.push('right');
  return edges.join(' ');
}

function renderCell(cell, settings) {
  const { probability, impact, score, label, key, risks } = cell;
  const { criteria, mode, href, riskHref, tipAttrs, selected, selectedRisk, firstFocus, byPosition } = settings;
  const count = risks.length;
  const active = cell === selected;
  const tone = riskTone(score, criteria, { empty: !count });
  const subdued = riskTone(score, criteria, { empty: true });
  const toneDark = riskTone(score, criteria, { empty: !count, dark: true });
  const subduedDark = riskTone(score, criteria, { empty: true, dark: true });
  const link = href(active ? { mode } : { probability, impact, mode });
  const tip = {
    title: `${formula(cell)} · ${label}`,
    short: `${countText(count)} ${count === 1 ? 'registrado' : 'registrados'} na célula.`,
    description: mode === 'residual' ? 'Posição conforme os fatores da avaliação manual registrada.' : 'Nível = probabilidade × impacto. A posição vem dos fatores dos riscos registrados.',
    example: count ? risks.map(risk => [risk.id, risk.name].filter(Boolean).join(' · ')).join('\n') : 'Nenhum risco registrado nesta célula.',
  };
  const context = { mode, probability, impact };
  const chips = risks.slice(0, 2).map(risk => `<a class="rm-chip" data-matrix-risk="${escape(risk.id)}" href="${escape(riskHref(risk, context))}"
    aria-label="${escape(`Abrir ficha de ${risk.id}${risk.name ? ` · ${risk.name}` : ''}`)}">${escape(risk.id)}</a>`);
  if (count > 2) chips.push(`<a class="rm-chip rm-chip-more" data-matrix-overflow href="${escape(href(context))}" aria-label="Ver todos os ${count} riscos nesta célula">+${count - 2}</a>`);
  return `<div class="grc-matrix-cell grc-risk-${key}${!count ? ' rm-empty' : ''}${active ? ' rm-selected' : ''}${risks.some(risk => risk.id === selectedRisk) ? ' rm-risk-highlight' : ''}"
    data-matrix-cell data-p="${probability}" data-i="${impact}" data-level="${score}" data-band="${key}" data-zone="${zoneEdges(cell, byPosition)}"${risks.some(risk => risk.id === 'R-02') ? ' data-tour-target="risk-sample"' : ''}
    data-matrix-summary="${escape(`${formula(cell)} · ${label} · ${countText(count)}`)}" style="--rm-fill-l:${tone.fill};--rm-ink-l:${tone.ink};--rm-solid-l:${tone.solid};--rm-muted-l:${subdued.fill};--rm-fill-d:${toneDark.fill};--rm-ink-d:${toneDark.ink};--rm-solid-d:${toneDark.solid};--rm-muted-d:${subduedDark.fill}">
    <a href="${escape(link)}" class="grc-matrix-link" data-matrix-trigger data-p="${probability}" data-i="${impact}"
      tabindex="${cell === firstFocus ? '0' : '-1'}" aria-label="Probabilidade ${probability}, impacto ${impact}, nível ${score}, ${label}, ${countText(count)}"
      aria-expanded="${active}"${active ? ' aria-current="location"' : ''} ${tipAttrs(tip)}>
      <span class="grc-matrix-score" aria-hidden="true">${score}</span><span class="rm-mark" aria-hidden="true">${tone.mark}</span>
      <span class="grc-matrix-count" aria-hidden="true" data-matrix-count="${count}"${count ? '' : ' hidden'}>${count || ''}</span>
    </a>${chips.length ? `<div class="rm-chips">${chips.join('')}</div>` : ''}</div>`;
}

function axes() {
  const label = (value, name, axis) => `<span class="rm-axis-label" data-matrix-axis-${axis}="${value}" title="${name}"><strong>${value}</strong>
    <span class="rm-axis-name">${name}</span></span>`;
  return [rows.map(value => label(value, probabilities[value - 1], 'p')).join(''), scale.map(value => label(value, impacts[value - 1], 'i')).join('')];
}

function scaleKey() {
  return `<dl class="rm-scale-key" aria-label="Nomes da escala educacional">${[['Probabilidade', probabilities], ['Impacto', impacts]].map(([title, names]) =>
    `<div><dt>${title}</dt><dd><ol>${names.map(name => `<li>${name}</li>`).join('')}</ol></dd></div>`).join('')}</dl>`;
}

function comparisonVectors(comparisons) {
  if (!comparisons.length) return '';
  const groups = new Map();
  for (const entry of comparisons) {
    const key = positionKey(entry.inherent) + '→' + positionKey(entry.residual);
    if (!groups.has(key)) groups.set(key, { ...entry, ids: [] });
    groups.get(key).ids.push(entry.risk.id);
  }
  const center = ({ probability, impact }) => ({ x: impact - .5, y: 5.5 - probability });
  return `<svg class="rm-vectors" viewBox="0 0 5 5" preserveAspectRatio="none" aria-hidden="true">${[...groups.values()].map(({ inherent, residual, ids }) => {
    const start = center(inherent);
    const end = center(residual);
    const data = `data-matrix-vector data-from-p="${inherent.probability}" data-from-i="${inherent.impact}" data-to-p="${residual.probability}" data-to-i="${residual.impact}"`;
    const title = `<title>${escape(`${ids.join(', ')} · ${coordinate(inherent)} → ${coordinate(residual)}`)}</title>`;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (!length) return `<circle cx="${start.x}" cy="${start.y}" r=".24" ${data}>${title}</circle>`;
    const x = dx / length;
    const y = dy / length;
    const tipX = end.x - .24 * x;
    const tipY = end.y - .24 * y;
    const tailX = tipX - .12 * x;
    const tailY = tipY - .12 * y;
    return `<g>${title}<line x1="${start.x + .24 * x}" y1="${start.y + .24 * y}" x2="${tipX}" y2="${tipY}" ${data}/>
      <polyline points="${tailX + .075 * y},${tailY - .075 * x} ${tipX},${tipY} ${tailX - .075 * y},${tailY + .075 * x}"/></g>`;
  }).join('')}</svg>`;
}

function legend(bands, cells) {
  return `<div class="rm-legend-wrap" data-tour-target="risk-legend"><ul class="rm-legend" aria-label="Faixas de criticidade">${bands.map(({ key, label, min, max, fill, ink, mark, samples }) => {
    const validScores = new Set(cells.filter(cell => cell.key === key).map(cell => cell.score));
    const valid = samples.filter(sample => validScores.has(sample.score));
    const tones = valid.map(sample => sample.fill);
    const stops = tones.length ? tones : [fill];
    const darkStops = (valid.length ? valid : samples.slice(0, 1)).map(sample => riskBandTone(key, sample.score, { dark: true }).fill);
    const ramp = list => list.length > 1 ? `linear-gradient(90deg, ${list.join(',')})` : 'none';
    const gradient = `--rm-swatch-l:${stops[0]};--rm-swatch-img-l:${ramp(stops)};--rm-swatch-ink-l:${ink};--rm-swatch-d:${darkStops[0]};--rm-swatch-img-d:${ramp(darkStops)};--rm-swatch-ink-d:${darkInk};`;
    const range = `${min}–${max}`;
    return `<li data-matrix-legend-entry data-matrix-band="${key}" data-band="${key}" data-label="${label}" data-range="${range}" data-matrix-label="${label}" data-matrix-range="${range}">
      <span data-matrix-swatch data-matrix-swatches="${stops.join(',')}" data-matrix-swatches-dark="${darkStops.join(',')}" class="rm-legend-mark" style="${gradient}" aria-hidden="true">${mark}</span>
      <span>${label} <strong>${range}</strong></span></li>`;
  }).join('')}</ul><p class="rm-color-note" data-matrix-color-note>${riskColorNote}</p></div>`;
}

function detailPanel(selected, missing, omitted, settings) {
  const { href, mode, keyRisk, riskHref, layout } = settings;
  const active = Boolean(selected || missing);
  if (!active && layout !== 'project') return '';
  const outside = missing && !selected;
  const title = outside ? (mode === 'residual' ? 'Sem avaliação residual' : 'Fora da matriz') : 'Riscos da célula selecionada';
  const context = { mode, probability: selected?.probability, impact: selected?.impact, missing: outside };
  const members = selected ? selected.risks : omitted;
  return `<section class="rm-panel" data-matrix-panel${active ? ' data-matrix-panel-active' : ''} aria-label="${escape(title)}">
    <div class="rm-panel-heading"><div><h3>${escape(title)}</h3>
    ${active ? `<p>${selected ? `${formula(selected)} · ${selected.label} · ` : ''}${countText(members.length)}</p>` : ''}</div>
    ${active ? `<a class="btn small" data-matrix-clear href="${escape(href({ mode }))}">Limpar</a>` : ''}</div>
    ${!active ? '<p class="rm-panel-empty">Selecione uma célula para ver os riscos</p>' : members.length ? `<ul class="rm-risk-list">${members.map(risk => `<li${risk.id === keyRisk ? ' class="rm-panel-active"' : ''}>
      <a class="link rm-risk-title" data-matrix-risk="${escape(risk.id)}" href="${escape(href({ ...context, risk: risk.id }))}"><strong>${escape(risk.id)}</strong>${risk.name ? ` · ${escape(risk.name)}` : ''}</a>
      <dl><div><dt>Ativo</dt><dd>${escape(risk.asset || 'Não informado')}</dd></div><div><dt>Responsável</dt><dd>${escape(risk.owner || 'Não informado')}</dd></div>
      <div><dt>Status</dt><dd>${escape(risk.status || 'Não informado')}</dd></div></dl>
      <a class="btn small" href="${escape(riskHref(risk, context))}">Abrir ficha<span class="interaction-visually-hidden"> de ${escape(risk.id)}</span></a></li>`).join('')}</ul>`
    : '<p class="muted rm-panel-empty">Nenhum risco nesta seleção.</p>'}</section>`;
}

function alternative(model, href, riskHref, mode) {
  const rowHtml = model.cells.map(cell => {
    const { risks, label, probability, impact } = cell;
    const context = { probability, impact, mode };
    return `<tr><th scope="row"><a href="${escape(href(context))}">${formula(cell)}</a></th>
      <td>${label}</td><td>${risks.length}</td><td data-matrix-export-field="risks">${risks.map(risk => `<a href="${escape(riskHref(risk, context))}">${escape(risk.id)}</a>`).join(', ') || '—'}</td></tr>`;
  }).join('');
  const movements = model.comparisons.length ? `<p class="rm-table-movements">${model.comparisons.map(({ risk, inherent, residual }) =>
    `${escape(risk.id)}: ${coordinate(inherent)} → ${coordinate(residual)}`).join(' · ')}</p>` : '';
  return `<details class="grc-chart-alternative grc-matrix-alternative"><summary>Ver dados em tabela</summary>
    <div class="grc-chart-table-scroll"><table data-matrix-table><caption>Riscos posicionados na matriz</caption>
    <thead><tr><th scope="col">Probabilidade e impacto</th><th scope="col">Criticidade</th><th scope="col">Quantidade</th><th scope="col">Riscos</th></tr></thead><tbody>${rowHtml}</tbody></table></div>${movements}</details>`;
}

export function renderRiskMatrix(options = {}) {
  const { risks = [], criteria = DEFAULT_CRITERIA, probability, impact, filters = {}, filterOptions = {}, selectedRisk,
    missing = false, guided = false, riskHref: href = defaultHref, riskDetailHref: riskHref = defaultRiskDetailHref,
    tipAttrs = infoTipAttributes, fullHref = '#/matriz', readOnly = false, heading = '', activeFilters = [] } = options;
  const layout = !guided && options.layout === 'project' ? 'project' : 'compact';
  const mode = modes.some(([key]) => key === options.mode) ? options.mode : 'inherent';
  const model = buildRiskMatrix(risks, criteria, mode);
  const selected = model.cells.find(cell => cell.probability === Number(probability) && cell.impact === Number(impact));
  const firstFocus = selected ?? model.cells.find(cell => cell.risks.some(risk => risk.id === selectedRisk)) ?? model.cells.find(cell => cell.risks.length) ?? model.cells[0];
  const byPosition = new Map(model.cells.map(cell => [positionKey(cell), cell]));
  const bands = riskLegend(criteria);
  const counts = new Map(bands.map(({ key }) => [key, 0]));
  for (const cell of model.cells) counts.set(cell.key, counts.get(cell.key) + cell.risks.length);
  const breakdown = bands.filter(({ key }) => counts.get(key)).map(({ key, label }) => {
    const count = counts.get(key);
    return `${count} ${count === 1 ? label : plurals[key]}`;
  });
  const outsideHref = options.missingHref ?? href({ mode, missing: true });
  const [pLabels, iLabels] = axes();
  const invite = (mode === 'residual' && !model.positioned) || (mode === 'compare' && !model.comparisons.length)
    ? residualInvite(risks, criteria, mode, riskHref, readOnly) : '';
  const project = layout === 'project';
  const legendHtml = legend(bands, model.cells);
  const filterUi = project && filterControls(filters, filterOptions, activeFilters);
  return `<div class="grc-chart grc-risk-matrix" data-risk-matrix data-matrix-layout="${layout}" data-matrix-view="${mode}">
    ${project ? projectHead(mode, href, heading, legendHtml, filterUi.toggle) + filterUi.chips + filterUi.panel : ''}<div class="rm-main">
    ${!project && heading ? `<div class="rm-head">${heading}</div>` : ''}${guided || project ? '' : compactControls(fullHref)}
    <p class="rm-meta"><span>Escala educacional de 1 a 5${heading ? ` · Critério v${escape(criteria.version ?? 1)}` : ''}</span><strong>${countText(model.total)} no recorte</strong></p>
    ${invite || `<div class="rm-board-shell"><div class="rm-board" data-tour-target="risks-matrix"><span class="rm-p-title">Probabilidade</span>
      <div class="rm-y-axis" aria-hidden="true">${pLabels}</div><div class="rm-plot">
      <div class="grc-matrix-grid" role="group" aria-label="Matriz de probabilidade e impacto em escala de um a cinco" data-matrix-grid>
       ${model.cells.map(cell => renderCell(cell, { criteria, mode, href, riskHref, tipAttrs, selected, selectedRisk, firstFocus, byPosition })).join('')}
      </div>${comparisonVectors(model.comparisons)}</div><div class="rm-x-axis" aria-hidden="true">${iLabels}</div><span class="rm-i-title">Impacto</span></div></div>
    ${project ? '' : legendHtml}
    <p class="grc-chart-summary rm-summary" aria-live="polite">${countText(model.positioned)} na matriz${breakdown.length ? `: ${breakdown.join(', ')}` : ''}.</p>`}
    ${mode === 'compare' && model.comparisons.length ? '<p class="grc-chart-summary">A contagem usa posições inerentes. As setas indicam o destino residual registrado. Os anéis indicam posições iguais.</p>' : ''}
    ${model.omitted.length ? `<p class="grc-chart-summary">${mode === 'residual' ? countText(model.omitted.length) + ' sem avaliação residual.' : countText(model.omitted.length) + ' fora da matriz por falta de probabilidade ou impacto.'} <a class="link" data-matrix-missing aria-expanded="${missing}" href="${escape(outsideHref)}">${mode === 'residual' ? 'Sem avaliação residual' : 'Listar riscos fora da matriz'}</a></p>` : ''}
    ${invite ? '' : scaleKey()}${project ? `<div class="rm-foot">${exportTools}</div>` : ''}</div>
    ${detailPanel(selected, missing, model.omitted, { href, mode, keyRisk: selectedRisk, riskHref, layout })}
    ${guided ? '' : alternative(model, href, riskHref, mode)}</div>`;
}
