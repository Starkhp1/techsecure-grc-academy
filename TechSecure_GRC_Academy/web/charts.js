import { DEFAULT_CRITERIA, riskAssessment } from '../src/grc-calculations.mjs';
import { nistFunctionLabel } from './nist-labels.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const formatLevel = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatPercentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const levelText = value => Number.isFinite(value) ? formatLevel.format(value) : 'Não avaliado';
const percentText = value => Number.isFinite(value) ? formatPercentage.format(value) : 'Não disponível';
const countText = count => count === 1 ? '1 risco' : `${count} riscos`;
const bands = [['low', 'Baixo'], ['moderate', 'Moderado'], ['high', 'Alto'], ['critical', 'Crítico']];
const maxNistLevel = 4;

function defaultRiskHref({ probability, impact, level } = {}) {
  const params = new URLSearchParams();
  if (probability) params.set('p', probability);
  if (impact) params.set('i', impact);
  if (level) params.set('level', level);
  return '#/matriz' + (params.size ? '?' + params : '');
}

const defaultFunctionHref = code => '#/nist?function=' + encodeURIComponent(code);
const infoAttributes = (options, content) => options.tipAttrs?.(content) ?? '';

function infoButton(options, content) {
  if (!options.tipAttrs) return '';
  return `<button class="grc-chart-info" type="button" aria-label="Detalhes de ${escape(content.title)}" ${infoAttributes(options, content)}><span aria-hidden="true">i</span></button>`;
}

function tableAlternative(caption, headers, rows) {
  return `<details class="grc-chart-alternative"><summary>Ver dados em tabela</summary>
    <div class="grc-chart-table-scroll"><table><caption>${escape(caption)}</caption>
    <thead><tr>${headers.map(label => `<th scope="col">${escape(label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map((cell, index) => index === 0
      ? `<th scope="row">${cell}</th>` : `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div></details>`;
}

const note = (message, action) => `<p class="grc-chart-note">${escape(message)}</p>${action ?
  `<a class="link grc-chart-empty-action" href="${escape(action.href)}">${escape(action.label)}</a>` : ''}`;
const summaryText = message => `<p class="grc-chart-summary">${escape(message)}</p>`;

export { renderRiskMatrix } from './risk-matrix.js';

function meter(value, maximum, className = '') {
  return `<svg viewBox="0 0 ${maximum} 1" preserveAspectRatio="none" class="grc-chart-meter ${className}" aria-hidden="true">
    <rect width="${maximum}" height="1" class="grc-chart-track"></rect>
    <rect width="${Math.min(maximum, Math.max(0, value))}" height="1" class="grc-chart-fill"></rect>
  </svg>`;
}

export function renderCountBars(options) {
  const { rows, title, empty, source, rule } = options;
  const total = options.total ?? rows.reduce((sum, row) => sum + row.count, 0);
  if (!total) return note(empty, options.emptyAction);
  const alternative = [];
  const bars = rows.map(({ label, count, href, color }) => {
    const participation = percentText(count / total);
    const detail = { title: label, short: `${count} de ${total} · ${participation}`,
      description: `${rule} ${count} ÷ ${total} = ${participation}. Fonte: ${source}.` };
    const link = href ? `href="${escape(href)}"` : '';
    const tag = href ? 'a' : 'div';
    alternative.push([href ? `<a ${link}>${escape(label)}</a>` : escape(label), String(count), participation]);
    return `<div class="grc-risk-bar dashboard-count-bar dashboard-mark-${escape(color)}">
      <${tag} ${link} class="dashboard-count-label" aria-label="${escape(label + ' · ' + detail.short)}" ${infoAttributes(options, detail)}>
      <span class="grc-chart-bar-label"><span class="grc-chart-swatch" aria-hidden="true"></span>${escape(label)}</span>
      ${meter(count, total)}<span class="grc-chart-number">${count}</span></${tag}>${infoButton(options, detail)}</div>`;
  });
  return `<div class="grc-chart dashboard-count-bars">${bars.join('')}
    ${summaryText(rows.map(row => `${row.label} ${row.count}`).join(' · ') + '.')}
    ${tableAlternative(title, ['Categoria', 'Quantidade', 'Participação'], alternative)}</div>`;
}

const actionSeries = [['inProgress', 'Em andamento', 'progress'], ['completed', 'Concluído mediante registro', 'closed'],
  ['pending', 'Retorno a pendente', 'pending']];
const localDay = day => day.split('-').reverse().join('/');

export function renderActionEvolution(options) {
  const { days } = options;
  if (!days.length) return note('O histórico ainda não tem mudanças de status nas ações de auditoria e NIST.',
    { href: '#/audit?view=acoes', label: 'Consultar ações corretivas' });
  const total = point => actionSeries.reduce((sum, [key]) => sum + point[key], 0);
  const max = Math.max(...days.map(total));
  const legend = `<div class="grc-chart-legend grc-series-legend" role="group" aria-label="Séries de status">${actionSeries.map(([key, label, color]) =>
    `<label class="dashboard-mark-${color}"><input type="checkbox" data-status-series="${key}" checked><span class="grc-chart-swatch" aria-hidden="true"></span>${label}</label>`).join('')}</div>`;
  const table = [];
  const bars = days.map(point => {
    const date = escape(localDay(point.day));
    const attributes = `type="button" data-action="dashboard-action-day" data-id="${escape(point.day)}"`;
    const detail = { title: date, short: `${total(point)} mudanças registradas`,
      description: actionSeries.map(([key, label]) => `${label} · ${point[key]}`).join(' • ') + '. Fonte: histórico de ações corretivas e melhorias NIST.' };
    let start = 0;
    const segments = actionSeries.map(([key, , color]) => {
      const count = point[key];
      const x = start;
      start += count;
      return count ? `<rect x="${x}" width="${count}" height="1" class="dashboard-mark-${color} dashboard-status-${key} grc-chart-fill"></rect>` : '';
    });
    table.push([`<button class="link" ${attributes}>${date}</button>`, ...actionSeries.map(([key]) => String(point[key])), String(total(point))]);
    return `<div class="grc-risk-bar dashboard-evolution-row"><button class="dashboard-count-label" ${attributes} aria-label="${date} · ${total(point)} mudanças. Ver registros.">
      <time datetime="${escape(point.day)}">${date}</time><svg viewBox="0 0 ${max} 1" preserveAspectRatio="none" class="grc-chart-meter" aria-hidden="true">
      <rect width="${max}" height="1" class="grc-chart-track"></rect>${segments.join('')}</svg><span class="grc-chart-number">${total(point)}</span></button>
      ${infoButton(options, detail)}</div>`;
  });
  return `<div class="grc-chart dashboard-evolution">${legend}${bars.join('')}
    ${summaryText(`${days.reduce((sum, point) => sum + total(point), 0)} mudanças registradas em ${days.length} datas. Último registro em ${localDay(days.at(-1).day)}.`)}
    ${tableAlternative('Mudanças de status por data em horário de Brasília', ['Data', ...actionSeries.map(([, label]) => label), 'Total'], table)}</div>`;
}

export function renderRiskDistribution(options = {}) {
  const { risks = [], criteria = DEFAULT_CRITERIA, selectedLevel } = options;
  const href = options.riskHref ?? defaultRiskHref;
  const counts = new Map();
  let evaluated = 0;
  for (const risk of risks) {
    const result = riskAssessment(risk, criteria);
    if (!Number.isFinite(result.score)) continue;
    counts.set(result.key, (counts.get(result.key) ?? 0) + 1);
    evaluated += 1;
  }
  if (!evaluated) return note('A distribuição será exibida quando houver riscos com nível calculado ou pontuação consolidada.');

  const rows = [];
  const bars = bands.map(([key, label]) => {
    const count = counts.get(key) ?? 0;
    const percentage = count / evaluated;
    const selected = label === selectedLevel;
    const linkHref = escape(href(selected ? {} : { level: label }));
    const summary = `${countText(count)} de ${evaluated} avaliados · ${percentText(percentage)}`;
    const content = {
      title: label, short: summary,
      description: `Participação = quantidade da faixa ÷ riscos avaliados. ${count} ÷ ${evaluated} = ${percentText(percentage)}. Fonte: níveis calculados e pontuações consolidadas da conta.`,
    };
    rows.push([`<a href="${linkHref}">${label}</a>`, String(count), percentText(percentage)]);
    return `<div class="grc-risk-bar grc-risk-${key}">
      <a href="${linkHref}" aria-label="${escape(label + ' · ' + summary)}"${selected ? ' aria-current="location"' : ''} ${infoAttributes(options, content)}>
        <span class="grc-chart-bar-label"><span class="grc-chart-swatch" aria-hidden="true"></span>${label}</span>
        ${meter(percentage, 1)}
        <span class="grc-chart-number">${count}</span>
      </a>
      ${infoButton(options, content)}
    </div>`;
  });
  return `<div class="grc-chart grc-risk-distribution">${bars.join('')}
    ${summaryText(`${countText(evaluated)} com nível informado. ${bands.map(([key, label]) => `${label} ${counts.get(key) ?? 0}`).join(' · ')}.`)}
    ${tableAlternative('Distribuição dos riscos avaliados', ['Criticidade', 'Quantidade', 'Participação'], rows)}</div>`;
}

function functionTitle(row) {
  return nistFunctionLabel(row.code);
}

function practiceInfo(row, options) {
  const label = functionTitle(row);
  const translation = options.translations?.[row.code];
  const practices = (options.practices ?? []).filter(practice => practice.functionCode === row.code);
  const assessed = practices.filter(practice => Number.isInteger(practice.current) && Number.isInteger(practice.target)
    && practice.current >= 0 && practice.current <= maxNistLevel && practice.target >= 0 && practice.target <= maxNistLevel);
  const formatList = records => records.map(item => [item.id, item.title].filter(Boolean).join(' · ')).join('; ');
  const sources = [...new Set(practices.map(item => item.origin).filter(Boolean))].join(', ');
  return {
    title: label,
    short: `${translation ? translation + ' · ' : ''}Atual ${levelText(row.current)} · Alvo ${levelText(row.target)} · Lacuna ${levelText(row.gap)}`,
    description: `Média = soma dos níveis ÷ práticas avaliadas. Lacuna = alvo − atual. Cobertura: ${row.evaluated} de ${row.total} (${percentText(row.coverage)}). Fonte: ${sources || 'avaliações NIST registradas na conta'}.`,
    example: assessed.length ? `Práticas avaliadas: ${formatList(assessed)}.` : 'Nenhuma prática avaliada nesta função.',
  };
}

function functionLink(row, options, label, className = '', tooltip = null) {
  const href = options.functionHref ?? defaultFunctionHref;
  const name = functionTitle(row);
  const selected = row.code === options.selectedFunction;
  const translation = options.translations?.[row.code];
  const tip = tooltip ?? (translation ? { title: name, short: translation } : null);
  return `<a class="${className}" href="${escape(href(row.code))}" data-nist-function="${escape(row.code)}" aria-label="${escape(`Filtrar práticas de ${name} · Atual ${levelText(row.current)} · Alvo ${levelText(row.target)}`)}"${selected ? ' aria-current="location"' : ''} ${tip ? infoAttributes(options, tip) : ''}>${label}</a>`;
}

function seriesLegend() {
  return `<div class="grc-chart-legend grc-series-legend" role="group" aria-label="Séries exibidas">
    <label><input type="checkbox" data-grc-series="current" checked><span class="grc-chart-swatch grc-series-swatch-current" aria-hidden="true"></span>Atual</label>
    <label><input type="checkbox" data-grc-series="target" checked><span class="grc-chart-swatch grc-series-swatch-target" aria-hidden="true"></span>Alvo</label>
    <span class="grc-chart-scale">Escala didática de 0 a ${maxNistLevel}</span>
    </div>`;
}

function nistTable(rows, options) {
  return tableAlternative('Perfil NIST por função', ['Função', 'Atual', 'Alvo', 'Lacuna', 'Cobertura'], rows.map(row => [
    functionLink(row, options, escape(functionTitle(row))),
    levelText(row.current), levelText(row.target), levelText(row.gap),
    `${row.evaluated}/${row.total} · ${percentText(row.coverage)}`,
  ]));
}

function nistSummary(rows) {
  return summaryText('Atual e alvo por função · ' + rows.map(row =>
    `${functionTitle(row)} ${levelText(row.current)} → ${levelText(row.target)}`).join(' · ') + '.');
}

const hasAssessment = rows => rows.some(row => Number.isFinite(row.current) || Number.isFinite(row.target));

function radarPoint(index, value, count) {
  const angle = Math.PI * 2 * index / count - Math.PI / 2;
  return [170 + 104 * value / maxNistLevel * Math.cos(angle), 147 + 104 * value / maxNistLevel * Math.sin(angle)]
    .map(coordinate => coordinate.toFixed(2));
}

function radarSvg(rows, options) {
  const points = level => rows.map((_, index) => radarPoint(index, level, rows.length).join(',')).join(' ');
  const center = radarPoint(0, 0, rows.length);
  const axes = rows.map((row, index) => {
    const [x, y] = radarPoint(index, maxNistLevel, rows.length);
    const [labelX, labelY] = radarPoint(index, 4.65, rows.length);
    return `<line x1="${center[0]}" y1="${center[1]}" x2="${x}" y2="${y}"></line>
      <text x="${labelX}" y="${labelY}" text-anchor="middle" dominant-baseline="central">${escape(row.code)}</text>`;
  });
  const href = options.functionHref ?? defaultFunctionHref;
  const series = ['target', 'current'].map(key => {
    const label = key === 'target' ? 'Alvo' : 'Atual';
    const vertices = rows.map((row, index) => Number.isFinite(row[key]) ? radarPoint(index, row[key], rows.length) : null);
    const polygon = vertices.every(Boolean) ? `<polygon points="${vertices.map(vertex => vertex.join(',')).join(' ')}"></polygon>` : '';
    const markers = vertices.map((vertex, index) => {
      if (!vertex) return '';
      const row = rows[index];
      const name = functionTitle(row);
      return `<a href="${escape(href(row.code))}" data-nist-function="${escape(row.code)}" tabindex="0" aria-label="${escape(`Filtrar ${name}; ${label} ${levelText(row[key])}`)}" ${infoAttributes(options, practiceInfo(row, options))}>
          <circle class="grc-radar-zone" cx="${vertex[0]}" cy="${vertex[1]}" r="11"></circle>
          <circle class="grc-radar-dot" cx="${vertex[0]}" cy="${vertex[1]}" r="4"></circle>
        </a>`;
    });
    return `<g class="grc-series-${key}">${polygon}${markers.join('')}</g>`;
  });
  return `<svg viewBox="0 0 340 294" class="grc-radar" role="group" aria-label="Radar de atual e alvo por função">
    ${rows.some(row => row.code === 'GV') ? `<circle class="grc-radar-govern" cx="${center[0]}" cy="${center[1]}" r="128" aria-hidden="true"></circle>` : ''}
    <g class="grc-radar-grid" aria-hidden="true">${[1, 2, 3, 4].map(level => `<polygon points="${points(level)}"></polygon>`).join('')}${axes.join('')}</g>
    ${series.join('')}</svg>`;
}

export function renderNistRadar(options = {}) {
  const rows = options.functions ?? [];
  if (!rows.length) return note('Nenhuma função do NIST registrada.');
  const govern = rows.find(row => row.code === 'GV');
  const governance = govern ? `<p class="grc-radar-govern-caption">${functionLink(govern, options, 'Govern (GV)', 'link',
    { glossaryId: 'nist-govern' })} · função transversal às demais</p>` : '';
  const keys = `<ul class="grc-radar-functions" aria-label="Filtrar por função NIST" data-tour-target="nist-functions">${rows.map(row => `<li>
    ${functionLink(row, options, `<span class="grc-nist-code">${escape(row.code)}</span>${escape(functionTitle(row))}`)}
    ${infoButton(options, practiceInfo(row, options))}
    </li>`).join('')}</ul>`;
  return `<div class="grc-chart grc-nist-chart grc-nist-radar">${hasAssessment(rows) ? seriesLegend() + radarSvg(rows, options)
    : note('O radar será preenchido quando houver práticas avaliadas.')}${governance}${keys}${nistSummary(rows)}${nistTable(rows, options)}</div>`;
}

export function renderNistBars(options = {}) {
  const rows = options.functions ?? [];
  if (!rows.length) return note('Nenhuma função do NIST registrada.');
  const bars = rows.map(row => {
    const name = functionTitle(row);
    const tooltip = practiceInfo(row, options);
    const metrics = ['current', 'target'].map(series => {
      const value = row[series];
      return `<span class="grc-nist-bar-line grc-series-${series}">${meter(Number.isFinite(value) ? value : 0, maxNistLevel)}
         <span class="grc-chart-number">${levelText(value)}</span></span>`;
    });
    return `<div class="grc-nist-bar">
      ${functionLink(row, options, `<span class="grc-nist-function"><span class="grc-nist-code">${escape(row.code)}</span>${escape(name)}</span>${metrics.join('')}`, 'grc-nist-bar-link', tooltip)}
      ${infoButton(options, tooltip)}
      </div>`;
  });
  return `<div class="grc-chart grc-nist-chart grc-nist-bars">${hasAssessment(rows) ? seriesLegend() : note('As barras serão preenchidas quando houver práticas avaliadas.')}
    ${bars.join('')}${nistSummary(rows)}${nistTable(rows, options)}</div>`;
}

// Fase 4 · 4E · MELHORIAS 4.3: último retrato de cada semana (modo Privado). Cada linha mostra os riscos por nível
// numa barra empilhada e, ao lado, planos concluídos, ações concluídas, conformidade da auditoria e perfil NIST.
const weeklyLevels = [['critical', 'Crítico'], ['high', 'Alto'], ['moderate', 'Moderado'], ['low', 'Baixo']];
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const recordedDay = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' });
const weekLabel = week => `${week.slice(8, 10)}/${week.slice(5, 7)}/${week.slice(0, 4)}`;

export function renderWeeklyIndicators(options) {
  const { weeks = [] } = options;
  if (!weeks.length) return note('O primeiro retrato é registrado quando os indicadores forem calculados nesta conta.');
  const total = week => weeklyLevels.reduce((sum, [key]) => sum + (week.risks?.[key] ?? 0), 0);
  const max = Math.max(1, ...weeks.map(total));
  const legend = `<div class="grc-chart-legend" aria-hidden="true">${weeklyLevels.map(([key, label]) =>
    `<span class="pill ${key}">${label}</span>`).join('')}</div>`;
  const rows = weeks.map(week => {
    let start = 0;
    const segments = weeklyLevels.map(([key]) => {
      const count = week.risks?.[key] ?? 0;
      const x = start;
      start += count;
      return count ? `<rect x="${x}" width="${count}" height="1" class="weekly-level-${key}"></rect>` : '';
    }).join('');
    const label = `Semana de ${weekLabel(week.week)}`;
    const detail = weeklyLevels.map(([key, name]) => `${name} ${week.risks?.[key] ?? 0}`).join(' · ');
    return `<div class="dashboard-weekly-row"><span class="dashboard-weekly-week"><time datetime="${escape(week.week)}">${escape(label)}</time></span>
      <svg viewBox="0 0 ${max} 1" preserveAspectRatio="none" class="grc-chart-meter" role="img" aria-label="${escape(`${label}: riscos ${detail}`)}">
      <rect width="${max}" height="1" class="grc-chart-track"></rect>${segments}</svg>
      <span class="dashboard-weekly-facts">Planos concluídos ${week.plans?.completed ?? 0} · Ações concluídas ${week.actions?.completed ?? 0}
      · Conformidade ${week.auditRate == null ? '—' : decimal.format(week.auditRate) + '%'} · NIST atual ${week.nist?.current == null ? '—' : decimal.format(week.nist.current)}</span></div>`;
  });
  const table = weeks.map(week => [escape(weekLabel(week.week)), ...weeklyLevels.map(([key]) => String(week.risks?.[key] ?? 0)),
    String(week.plans?.completed ?? 0), String(week.actions?.pending ?? 0), String(week.actions?.inProgress ?? 0), String(week.actions?.completed ?? 0),
    week.auditRate == null ? '—' : decimal.format(week.auditRate) + '%', week.nist?.current == null ? '—' : decimal.format(week.nist.current)]);
  const last = weeks.at(-1);
  return `<div class="grc-chart dashboard-weekly">${legend}${rows.join('')}
    ${summaryText(weeks.length === 1
      ? `1 semana registrada. A série ganha uma linha por semana conforme os indicadores mudam; último retrato em ${recordedDay.format(new Date(last.recordedAt))}.`
      : `${weeks.length} semanas registradas; último retrato em ${recordedDay.format(new Date(last.recordedAt))}.`)}
    ${tableAlternative('Último retrato de cada semana', ['Semana', ...weeklyLevels.map(([, label]) => `Riscos ${label.toLowerCase()}s`),
      'Planos concluídos', 'Ações pendentes', 'Ações em andamento', 'Ações concluídas', 'Conformidade da auditoria', 'NIST atual'], table)}</div>`;
}
