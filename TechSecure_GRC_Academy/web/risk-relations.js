import { indexSearchRecords } from './interactions.js';
import { riskChainIds } from '../src/trace-links.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

// A cadeia vem de src/trace-links.mjs, a mesma regra usada no mapa de rastreabilidade e na aprovação de vínculos.
export function riskRelationGroups(state, riskId) {
  const { policy, controls, controlsAudited, audit, findings, practices, actions } = riskChainIds(state, riskId);
  const auditedControls = controlsAudited ? controls : [];
  const groups = [
    ['policy', 'Política de Segurança da Informação', policy],
    ['control', auditedControls.length ? 'Controles auditados' : 'Controles referenciados na PSI', controls],
    ['audit', 'Auditoria ISO 27001', audit],
    ['finding', 'Constatações e não conformidades', findings],
    ['nist', 'NIST CSF 2.0', practices],
    ['action', 'Planos de ação', actions],
  ];
  const records = new Map(indexSearchRecords(state).map(item => [`${item.type}~${item.id}`, item]));
  return groups.map(([type, label, ids]) => ({
    type, label, items: [...new Set(ids)].map(id => records.get(`${type}~${id}`)).filter(Boolean),
  }));
}

export function renderRiskRelations(state, riskId) {
  const sections = riskRelationGroups(state, riskId).map(({ label, items }) => {
    if (!items.length) return '';
    return `<div class="risk-relations-group">
      <h3>${escape(label)}</h3>
      <ul>${items.map(item => `<li><a class="risk-relation" href="${escape(item.href)}">
        <code class="business-id">${escape(item.id)}</code><span>${escape(item.title)}</span>
      </a></li>`).join('')}</ul>
    </div>`;
  }).join('');
  if (!sections && state.readOnly) return '';
  const heading = `relacoes-${encodeURIComponent(riskId)}`;
  return `<section class="card risk-relations" aria-labelledby="${heading}">
    <div class="card-head"><h2 id="${heading}">Relacionados</h2></div>
    <div class="card-body risk-relations-body">${sections || '<p class="muted text-sm">Este risco ainda não integra uma cadeia de rastreabilidade. O portfólio reúne as cadeias disponíveis.</p><a class="link" href="#/portfolio">Consultar o mapa</a>'}</div>
  </section>`;
}
