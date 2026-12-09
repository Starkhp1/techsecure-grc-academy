// Fase M1 · rastreabilidade em diagrama (MODERNIZAÇÃO 1.2): Risco → PSI → Controles ISO → Auditoria → NIST → Ações.
// Usa a mesma cadeia gravada do mapa detalhado (riskRelationGroups). Etapa sem vínculo aparece como "Sem vínculo",
// com o motivo quando ele é conhecido; nada some do diagrama.
import { riskRelationGroups } from './risk-relations.js';
import { traceGaps } from '../src/trace-links.mjs';
import { riskAssessment } from '../src/grc-calculations.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

// Endereço de cada item da cadeia na tela do projeto correspondente.
export function traceHref(item) {
  const page = { policy: 'policy', audit: 'audit', finding: 'audit', nist: 'nist' }[item.type];
  if (item.type === 'action') return `#/${item.record.criterionId ? 'audit' : 'nist'}/${encodeURIComponent(item.id)}`;
  return page ? `#/${page}/${encodeURIComponent(item.id)}` : item.href;
}

export const traceStages = [
  ['policy', 'PSI'], ['control', 'Controles ISO'], ['audit', 'Auditoria e constatações'], ['nist', 'NIST CSF 2.0'], ['action', 'Planos de ação'],
];

const byId = (a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true });
export const traceRisks = state => [...(state.risks ?? [])].sort(byId);
export const defaultTraceRisk = state => (state.risks ?? []).some(risk => risk.id === 'R-02') ? 'R-02' : traceRisks(state)[0]?.id ?? null;

function node(item, interactive) {
  const name = item.type === 'nist' ? [item.record.category, item.title].filter(Boolean).join(' · ') : item.title;
  const source = item.type === 'action' ? (item.record.criterionId ? 'Auditoria' : 'NIST') : '';
  const body = `<code>${escape(item.id)}</code>${source ? `<span class="portfolio-action-origin">${source}</span>` : ''}<span>${escape(name)}</span>`;
  return `<li>${interactive ? `<a class="trace-node" href="${escape(traceHref(item))}">${body}</a>` : `<span class="trace-node">${body}</span>`}</li>`;
}

// Plano de tratamento do Projeto 1 (origem "Tratamento"), aberto na ficha do risco, onde os planos são exibidos.
function planNode(plan, riskId, interactive) {
  const body = `<span class="portfolio-action-origin">Tratamento</span><span>${escape(plan.title || 'Plano de tratamento')}</span>${plan.status ? `<small class="muted">${escape(plan.status)}</small>` : ''}`;
  return `<li>${interactive ? `<a class="trace-node" href="#/risk/${encodeURIComponent(riskId)}">${body}</a>` : `<span class="trace-node">${body}</span>`}</li>`;
}

// Cadeia de um risco. interactive=false: sem links (modo apresentação, para não navegar por baixo da camada).
// A etapa "Planos de ação" reúne o plano de tratamento do risco (Projeto 1) e as ações de auditoria e NIST.
export function traceDiagram(state, riskId, { interactive = true } = {}) {
  const risk = (state.risks ?? []).find(item => item.id === riskId);
  if (!risk) return '<p class="muted">Nenhum risco cadastrado para mostrar a cadeia.</p>';
  const groups = Object.fromEntries(riskRelationGroups(state, riskId).map(({ type, items }) => [type, items]));
  groups.audit = [...(groups.audit ?? []), ...(groups.finding ?? [])];
  const gaps = traceGaps(state, riskId);
  const reasons = { audit: gaps.audit ?? gaps.findings, nist: gaps.practices, action: gaps.actions };
  const level = riskAssessment(risk, state.settings?.criteria);
  const levelText = level.score == null ? 'Sem nível calculado' : `${level.score}/25 · ${level.label}`;
  const riskBody = `<code>${escape(risk.id)}</code><span>${escape(risk.name)}</span><span class="pill ${escape(level.key)}">${escape(levelText)}</span>`;
  const plans = (state.plans ?? []).filter(plan => plan.riskId === riskId);
  const stages = traceStages.map(([key, label]) => {
    const items = groups[key] ?? [];
    const extra = key === 'action' ? plans.map(plan => planNode(plan, riskId, interactive)) : [];
    const note = key === 'audit' && items.length && gaps.findings ? `<p class="trace-note muted">${escape(gaps.findings)}</p>` : '';
    const filled = items.length + extra.length;
    const body = filled ? `<ul>${extra.join('')}${items.map(item => node(item, interactive)).join('')}</ul>${note}`
      : `<p class="trace-empty"><span class="pill unknown">Sem vínculo</span>${reasons[key] ? `<span class="muted">${escape(reasons[key])}</span>` : ''}</p>`;
    return `<li class="trace-stage${filled ? '' : ' trace-stage-empty'}" data-trace-stage="${key}"><h3>${label}</h3>${body}</li>`;
  });
  return `<ol class="trace-flow" aria-label="${escape(`Cadeia de rastreabilidade do ${risk.id}`)}">
    <li class="trace-stage trace-stage-risk" data-trace-stage="risk"><h3>Risco</h3>${interactive
      ? `<a class="trace-node" href="#/risk/${encodeURIComponent(risk.id)}">${riskBody}</a>` : `<span class="trace-node">${riskBody}</span>`}</li>
    ${stages.join('')}</ol>`;
}

// Seção do Portfólio: escolha do risco (botões) e o diagrama. A escolha fica no endereço (?risco=R-03).
export function renderTraceSection(state, selected) {
  const risks = traceRisks(state);
  if (!risks.length) return '';
  const current = risks.some(risk => risk.id === selected) ? selected : defaultTraceRisk(state);
  return `<section class="card portfolio-diagram" aria-labelledby="trace-diagram-title"><div class="card-head"><div>
    <h2 id="trace-diagram-title">Rastreabilidade: um risco, quatro projetos</h2>
    <p>Escolha um risco para seguir a cadeia da política até as ações. Cada item abre o registro no projeto.</p></div></div>
    <div class="card-body"><div class="trace-risk-picker" role="group" aria-label="Escolher o risco do diagrama">${risks.map(risk =>
      `<button type="button" class="btn small" data-action="trace-risk" data-id="${escape(risk.id)}" aria-pressed="${risk.id === current}" title="${escape(risk.name)}">${escape(risk.id)}</button>`).join('')}</div>
    <div class="trace-diagram" data-trace-diagram="${escape(current)}" aria-live="polite">${traceDiagram(state, current)}</div>
    <p class="muted tiny">O mapa detalhado, logo abaixo, mostra os dez riscos lado a lado.</p></div></section>`;
}
