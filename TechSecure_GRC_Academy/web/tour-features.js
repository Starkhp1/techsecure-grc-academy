import { NIST_FUNCTION_CODES, nistMetrics, riskLevel } from '../src/grc-calculations.mjs';
import { renderNistRadar } from './charts.js';
import { nistFunctionLabel } from './nist-labels.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const twoDecimals = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const level = value => Number.isFinite(value) ? twoDecimals.format(value) : 'Não avaliado';
const riskScale = [1, 2, 3, 4, 5];
const nistRange = value => Number.isInteger(value) && value >= 0 && value <= 4;
const riskRecord = state => (state.risks ?? []).find(risk => risk.id === 'R-02');
const catalogOf = state => state.phase1?.catalog ?? {};
const fill = (template, values) => template.replace(/\{([a-zA-Z]+)\}/g, (_, key) => values[key] ?? '');
const motionAllowed = () => !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function tourRiskScenario(state, probability, impact) {
  const risk = riskRecord(state);
  const p = probability === undefined ? risk?.probability : probability;
  const i = impact === undefined ? risk?.impact : impact;
  return riskLevel(riskScale.includes(p) ? p : null, riskScale.includes(i) ? i : null, state.settings?.criteria);
}

export function tourNistScenario(state, practiceId, rating) {
  const practices = catalogOf(state).nistPractices ?? [];
  const trial = rating === undefined ? practices : practices.map(practice => practice.id === practiceId
    ? { ...practice, current: nistRange(rating) ? rating : null } : practice);
  return nistMetrics(trial);
}

function cleanUp(signal, callback) {
  signal.addEventListener('abort', callback, { once: true });
}

function append(content, tag, className, text) {
  const element = content.ownerDocument.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  content.append(element);
  return element;
}

function button(content, text, signal, onClick) {
  const element = append(content, 'button', 'btn small tour-feature-action', text);
  element.type = 'button';
  element.addEventListener('click', onClick, { signal });
  return element;
}

function hint(content, copy) {
  if (!copy.hint) return;
  const label = append(content, 'p', 'tour-gesture');
  const hand = append(label, 'span', 'tour-gesture-hand', '☞');
  hand.setAttribute('aria-hidden', 'true');
  append(label, 'span', '', copy.hint);
}

function selectableAnchor(anchor, signal, choose) {
  if (!anchor) return;
  anchor.addEventListener('tour-activate', event => choose(event.detail?.target ?? anchor), { signal });
  anchor.addEventListener('pointerover', event => choose(event.target), { signal, capture: true });
}

function riskCell({ state, anchor, content, signal, setMessage, copy }) {
  const { probability, impact } = riskRecord(state) ?? {};
  const result = tourRiskScenario(state);
  hint(content, copy);
  const riskIds = (state.risks ?? []).filter(item => item.probability === probability && item.impact === impact)
    .map(item => item.id).sort((left, right) => left === 'R-02' ? -1 : right === 'R-02' ? 1 : left.localeCompare(right));
  const ids = riskIds.slice(0, 2).join(', ') + (riskIds.length > 2 ? ' · +' + (riskIds.length - 2) : '');
  const confirm = () => setMessage(result.score == null ? (copy.unassessed ?? 'R-02 · Não avaliado no cruzamento dos fatores.')
    : fill(copy.confirmation ?? 'P{probability} × I{impact} = {score} · {classification}. {riskIds}.',
      { probability, impact, score: result.score, classification: result.label, riskIds: ids }));
  button(content, copy.label ?? 'Inspecionar a célula', signal, confirm);
  if (result.score != null) selectableAnchor(anchor, signal, target => {
    if (!target.closest?.('[data-matrix-cell]')) return false;
    confirm();
    return true;
  });
}

// afterDraw roda depois de o resultado estar na tela: o reposicionamento do tour mede o balão já com o texto final.
function simulator(content, signal, copy, draw, withControls, afterDraw) {
  const panel = append(content, 'section', 'tour-simulator');
  if (copy.label) append(panel, 'strong', 'tour-simulation-title', copy.label);
  append(panel, 'strong', 'tour-simulation-tag', copy.simulation ?? 'Simulação — sem gravação');
  const tools = append(panel, 'div', 'tour-sim-inputs');
  const input = withControls(tools);
  const result = append(panel, 'output', 'tour-sim-result');
  result.setAttribute('data-tour-result', '');
  result.setAttribute('aria-live', 'polite');
  const update = () => { result.textContent = draw(input); afterDraw?.(); };
  tools.addEventListener('input', update, { signal });
  button(panel, copy.restore ?? 'Restaurar valores reais', signal, () => {
    for (const control of input) control.value = control.defaultValue ?? control.dataset.original;
    update();
  }).setAttribute('data-tour-restore', '');
  update();
}

function riskSimulator({ state, anchor, content, signal, copy, setAnchor }) {
  const { probability, impact } = riskRecord(state) ?? {};
  let pointed = anchor;
  const draw = ([p, i]) => {
    const probability = Number(p.value), impact = Number(i.value);
    const result = tourRiskScenario(state, probability, impact);
    const target = result.score == null ? null : anchor?.querySelector(`[data-matrix-cell][data-p="${probability}"][data-i="${impact}"]`);
    pointed = target ?? anchor;
    const formula = copy.formula ?? 'Nível = Probabilidade × Impacto';
    const calculation = result.score == null ? (copy.unassessed ?? 'Não avaliado')
      : p.value + ' × ' + i.value + ' = ' + result.score + ' · ' + result.label;
    return formula + ' · ' + calculation;
  };
  simulator(content, signal, copy, draw, tools =>
    [[copy.probability ?? 'Probabilidade', 'probability', probability], [copy.impact ?? 'Impacto', 'impact', impact]].map(([name, key, baseline]) => {
      const label = append(tools, 'label', '', name);
      const select = append(label, 'select');
      select.setAttribute('data-tour-risk-' + key, '');
      for (const value of ['', ...riskScale]) {
        const option = append(select, 'option', '', value === '' ? (copy.unassessed ?? 'Não avaliado') : value);
        option.value = value;
      }
      select.dataset.original = riskScale.includes(baseline) ? String(baseline) : '';
      select.value = select.dataset.original;
      return select;
    }), () => setAnchor(pointed));
}

function policyScroll({ anchor, content, signal, setMessage, setAnchor, copy }) {
  const destination = anchor?.ownerDocument.querySelector('[data-policy-section="PSI-06"] summary');
  if (!destination) return;
  const opened = new Map();
  function show(summary) {
    const detail = summary.closest('details');
    if (detail) {
      if (!opened.has(detail)) opened.set(detail, detail.open);
      detail.open = true;
    }
    summary.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (!globalThis.matchMedia?.('(min-width: 951px)').matches) setAnchor?.(summary);
    setMessage((copy.confirmation ?? '{title} · seção acompanhada pelo sumário.').replace('{title}',
      summary.querySelector('.policy-section-heading')?.textContent?.trim() ?? summary.textContent.trim()));
  }
  hint(content, copy);
  button(content, copy.label ?? 'Acompanhar a seção 6', signal, () => show(destination));
  cleanUp(signal, () => { for (const [detail, wasOpen] of opened) detail.open = wasOpen; });
  anchor?.addEventListener('tour-activate', event => {
    const item = event.detail?.target?.closest('[data-policy-nav]');
    const section = item?.dataset.policyNav;
    const summary = section && [...anchor.ownerDocument.querySelectorAll('[data-policy-section]')]
      .find(panel => panel.dataset.policySection === section)?.querySelector('summary');
    if (!summary) return;
    show(summary);
  }, { signal });
}

function policyCompare({ anchor, content, signal, setMessage, copy }) {
  const diff = anchor?.querySelector('.policy-diff-text');
  if (!diff) return;
  for (const [tag, label, message] of [['del', copy.removed ?? 'Remoções', copy.removeMessage],
    ['ins', copy.added ?? 'Adições', copy.addMessage]]) {
    if (!diff.querySelector(tag)) continue;
    button(content, label, signal, () => {
      diff.dataset.tourDiff = tag;
      setMessage(message ?? label);
    });
  }
  cleanUp(signal, () => { delete diff.dataset.tourDiff; });
}

function animateCounters({ anchor, signal }) {
  if (!anchor || !motionAllowed()) return;
  const counters = [...anchor.querySelectorAll('.stat-value, [data-tour-count]')].flatMap(element => {
    if (element.childElementCount) return [];
    const original = element.textContent.trim();
    const [, whole, digits = '', ending = ''] = /^(-?\d+)(?:,(\d+))?(%)?$/.exec(original) ?? [];
    if (whole == null) return [];
    return [{ element, original, ending, goal: Number(original.replace(',', '.').replace('%', '')),
      format: new Intl.NumberFormat('pt-BR', { minimumFractionDigits: digits.length, maximumFractionDigits: digits.length }) }];
  });
  if (!counters.length) return;
  const start = performance.now();
  let frame;
  function update(time) {
    const fraction = Math.max(0, Math.min(1, (time - start) / 520));
    for (const { element, original, ending, goal, format } of counters) {
      element.textContent = fraction === 1 ? original : format.format(goal * (1 - (1 - fraction) ** 2)) + ending;
    }
    if (fraction < 1) frame = requestAnimationFrame(update);
  }
  update(start);
  cleanUp(signal, () => {
    cancelAnimationFrame(frame);
    for (const { element, original } of counters) element.textContent = original;
  });
}

const nistIcons = [
  'M4 19h16M6 16V9m6 7V5m6 11v-7',
  'M20 20l-4-4m2-5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z',
  'M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Z',
  'M2 12h5l3-6 4 12 3-6h5',
  'M13 2 5 14h7l-1 8 8-12h-7l1-8Z',
  'M4 9a8 8 0 1 1 1 8m-1-8V4m0 5h5',
];

function play(element, frames, options, signal) {
  if (!element?.animate || !motionAllowed()) return;
  const animation = element.animate(frames, options);
  cleanUp(signal, () => animation.cancel());
}

function reveal(elements, delay, signal) {
  if (!motionAllowed()) return;
  elements.forEach((element, index) => play(element, [{ opacity: 0.15 }, { opacity: 1 }],
    { duration: 220, delay: index * delay, fill: 'backwards' }, signal));
}

function nistFunctions({ state, anchor, content, signal }) {
  const glossary = catalogOf(state).glossary ?? [];
  const list = append(content, 'ul', 'tour-nist-functions');
  list.innerHTML = NIST_FUNCTION_CODES.map((code, index) => {
    const name = nistFunctionLabel(code);
    const term = glossary.find(item => item.id === 'nist-' + name.toLowerCase());
    return `<li${index === 0 ? ' class="tour-nist-transversal"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${nistIcons[index]}"/></svg><div>
      <strong>${escape(name)}</strong><small>${escape(term?.shortDefinition)}</small></div></li>`;
  }).join('');
  reveal([...list.children], 135, signal);
  reveal([...anchor?.querySelectorAll('li') ?? []], 135, signal);
}

const functionReadout = (row, copy) => fill(copy.readout ?? '{name} · {currentLabel} {current} · {targetLabel} {target} · {gapLabel} {gap}', {
  name: nistFunctionLabel(row.code), current: level(row.current), target: level(row.target), gap: level(row.gap),
  currentLabel: copy.current ?? 'Atual', targetLabel: copy.target ?? 'Alvo', gapLabel: copy.gap ?? 'Lacuna',
});

function nistRadar({ state, anchor, content, signal, copy }) {
  const metrics = tourNistScenario(state);
  const rows = metrics.functions;
  const largest = rows.find(row => row.code === metrics.largestGap) ?? rows[0];
  const caption = append(content, 'p', 'tour-radar-caption', functionReadout(largest, copy));
  const accessible = append(content, 'ul', 'interaction-visually-hidden');
  for (const row of rows) append(accessible, 'li', '', functionReadout(row, copy));
  caption.setAttribute('aria-hidden', 'true');
  if (!motionAllowed()) return;
  const radar = anchor?.matches('.grc-radar') ? anchor : anchor?.querySelector('.grc-radar');
  if (!radar) return;
  const interval = 195;
  const seriesTime = rows.length * interval + 180;
  for (const [index, key] of ['current', 'target'].entries()) {
    const series = radar.querySelector('.grc-series-' + key);
    const polygon = series?.querySelector('polygon');
    const length = Math.ceil(polygon?.getTotalLength?.() ?? 0);
    if (length) play(polygon, [{ strokeDasharray: `${length} ${length}`, strokeDashoffset: length, fillOpacity: 0 },
      { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0, fillOpacity: 1 }],
    { duration: seriesTime, delay: index * seriesTime, fill: 'backwards' }, signal);
    series?.querySelectorAll('a').forEach((dot, position) => play(dot, [{ opacity: 0 }, { opacity: 1 }],
      { duration: 170, delay: index * seriesTime + position * interval, fill: 'backwards' }, signal));
  }
  const started = performance.now();
  function updateCaption() {
    const elapsed = performance.now() - started;
    const series = Math.floor(elapsed / seriesTime);
    if (series >= 2) { caption.textContent = functionReadout(largest, copy); return; }
    const row = rows[Math.min(rows.length - 1, Math.floor((elapsed % seriesTime) / interval))];
    caption.textContent = functionReadout(row, copy);
  }
  updateCaption();
  const timer = setInterval(updateCaption, 70);
  const finish = setTimeout(() => { clearInterval(timer); updateCaption(); }, 2 * seriesTime + 40);
  cleanUp(signal, () => { clearInterval(timer); clearTimeout(finish); });
}

function nistPractices({ state, anchor, content, signal, setMessage, copy }) {
  const practices = catalogOf(state).nistPractices ?? [];
  const metrics = tourNistScenario(state);
  const rows = metrics.functions;
  hint(content, copy);
  const label = append(content, 'label', 'tour-function-picker', copy.label ?? 'Função em destaque');
  const select = append(label, 'select');
  select.setAttribute('data-tour-function-picker', '');
  for (const row of rows) {
    const option = append(select, 'option', '', nistFunctionLabel(row.code));
    option.value = row.code;
  }
  const list = append(content, 'ul', 'tour-practice-detail');
  const note = append(content, 'p', 'tour-radar-caption');
  function show(code, announce = true) {
    const row = rows.find(item => item.code === code);
    if (!row) return false;
    if (select.value === code && list.childElementCount && announce) return true;
    select.value = code;
    const included = practices.filter(practice => practice.functionCode === code && nistMetrics([practice]).evaluated);
    list.innerHTML = included.map(practice => `<li><strong>${escape(practice.id)} · ${escape(practice.title)} ·
      ${escape(level(practice.current))} → ${escape(level(practice.target))}</strong>
      <small>${escape(practice.justification || copy.noJustification || 'Justificativa não informada.')}</small></li>`).join('');
    if (!included.length) append(list, 'li', '', copy.noPractices ?? 'Sem práticas avaliadas para esta função.');
    const message = functionReadout(row, copy);
    note.textContent = message;
    if (announce) setMessage(message);
    return true;
  }
  show(metrics.largestGap ?? rows[0].code, false);
  select.addEventListener('change', () => {
    // A caixa de seleção já adotou o novo valor antes do evento.
    list.replaceChildren();
    show(select.value);
  }, { signal });
  selectableAnchor(anchor, signal, target => {
    const marker = target.closest?.('[data-nist-function], a[href*="function="]');
    if (!marker) return false;
    const code = marker.getAttribute('data-nist-function') ?? new URLSearchParams(marker.getAttribute('href')?.split('?')[1]).get('function');
    return show(code);
  });
}

function nistGaps({ state, anchor, content, signal, copy }) {
  const gaps = tourNistScenario(state).functions.filter(row => row.gap !== null).sort((a, b) => b.gap - a.gap);
  if (!gaps.length) {
    append(content, 'p', '', copy.noPractices ?? 'Sem práticas avaliadas.');
    return;
  }
  const list = append(content, 'ol', 'tour-gap-chart');
  list.setAttribute('aria-label', copy.label ?? 'Lacunas por função');
  for (const [index, row] of gaps.entries()) {
    const item = append(list, 'li', index === 0 ? 'tour-largest-gap' : '');
    item.innerHTML = `<span>${escape(nistFunctionLabel(row.code))}</span><span class="tour-gap-track" aria-hidden="true">
      <span class="tour-gap-fill" style="--gap-width:${Math.abs(row.gap) * 25}%"></span></span><strong>${escape(level(row.gap))}</strong>`;
    play(item.querySelector('.tour-gap-fill'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 340, delay: index * 85, fill: 'backwards', easing: 'ease-out' }, signal);
  }
  const bars = anchor?.querySelectorAll('.grc-chart-fill') ?? [];
  for (const [index, bar] of [...bars].entries()) play(bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    { duration: 340, delay: Math.floor(index / 2) * 60, fill: 'backwards', easing: 'ease-out' }, signal);
}

function nistSimulator({ state, anchor, content, signal, copy }) {
  const practices = catalogOf(state).nistPractices ?? [];
  const practice = practices.find(item => item.id === 'PR-01');
  if (!practice) {
    append(content, 'p', '', copy.noPractices ?? 'Prática indisponível para simulação.');
    return;
  }
  const baseline = tourNistScenario(state);
  const svg = anchor?.matches('.grc-radar') ? anchor : anchor?.querySelector('.grc-radar');
  const original = svg ? [...svg.querySelectorAll(':scope > g[class^="grc-series-"]')] : [];
  const preview = svg ? null : append(content, 'div', 'tour-radar-preview');
  const template = content.ownerDocument.createElement('template');
  const restoreGraph = () => {
    if (!svg) { preview.replaceChildren(); return; }
    svg.querySelectorAll('[data-tour-preview]').forEach(element => element.remove());
    svg.append(...original);
  };
  cleanUp(signal, restoreGraph);
  function draw([slider]) {
    const rating = Number(slider.value);
    const value = nistRange(rating) ? rating : null;
    const isBaseline = (practice.current ?? null) === value;
    const metrics = isBaseline ? baseline : tourNistScenario(state, practice.id, value);
    slider.setAttribute('aria-valuetext', value == null ? 'Não avaliado' : String(value));
    restoreGraph();
    if (!isBaseline) {
      template.innerHTML = renderNistRadar({ functions: metrics.functions });
      const image = template.content.querySelector('.grc-radar');
      if (image) {
        const groups = [...image.querySelectorAll(':scope > g[class^="grc-series-"]')];
        for (const group of groups) {
          group.setAttribute('data-tour-preview', '');
          group.querySelectorAll('a').forEach(link => {
            link.removeAttribute('href');
            link.removeAttribute('tabindex');
          });
        }
        if (svg) {
          original.forEach(group => group.remove());
          svg.append(...groups);
        } else preview.replaceChildren(image);
      }
    }
    const row = metrics.functions.find(item => item.code === practice.functionCode);
    return fill(copy.readout ?? '{id} · nível {rating} · {name} · lacuna {gap} · lacuna geral {overall}',
      { id: practice.id, rating: value ?? 'Não avaliado', name: nistFunctionLabel(row.code), gap: level(row.gap), overall: level(metrics.gap) });
  }
  simulator(content, signal, { simulation: 'Simulação — não altera a avaliação', ...copy }, draw, tools => {
    const label = append(tools, 'label', '', fill(copy.ratingLabel ?? 'Nível atual de {id}', { id: practice.id }));
    const slider = append(label, 'input');
    slider.type = 'range';
    slider.min = nistRange(practice.current) ? '0' : '-1';
    slider.max = '4';
    slider.step = '1';
    slider.defaultValue = String(nistRange(practice.current) ? practice.current : -1);
    slider.value = slider.defaultValue;
    slider.setAttribute('data-tour-nist-rating', '');
    return [slider];
  });
}

const features = {
  'risk-cell': riskCell,
  'risk-whatif': riskSimulator,
  'policy-scroll': policyScroll,
  'policy-compare': policyCompare,
  counters: animateCounters,
  'nist-functions': nistFunctions,
  'nist-radar': nistRadar,
  'nist-practices': nistPractices,
  'nist-gaps': nistGaps,
  'nist-whatif': nistSimulator,
  'nist-roadmap': ({ anchor, signal }) => reveal([...anchor?.closest('.card')?.querySelectorAll('.nist-timeline tbody tr') ?? []], 95, signal),
};

export function mountTourFeature({ step, state, anchor, content, signal, setMessage, setAnchor }) {
  if (!content || signal.aborted || !Object.hasOwn(features, step.feature)) return;
  features[step.feature]({ state, anchor, content, signal, setMessage, setAnchor, copy: step.featureCopy ?? {} });
}
