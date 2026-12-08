import { indexSearchRecords } from './interactions.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function riskRelationGroups(state, riskId) {
  const links = state.phase1?.links ?? [];
  const outgoing = (fromType, fromIds, relation, toType) => links
    .filter(edge => edge.fromType === fromType && fromIds.includes(edge.fromId)
      && edge.relation === relation && edge.toType === toType)
    .map(edge => edge.toId);
  const policy = outgoing('risk', [riskId], 'addressed-by', 'policy');
  const audit = outgoing('risk', [riskId], 'evaluated-by', 'audit-criterion');
  const findings = outgoing('audit-criterion', audit, 'produces-finding', 'finding');
  const auditedControls = links.filter(edge => edge.fromType === 'control' && edge.relation === 'tested-by'
    && edge.toType === 'audit-criterion' && audit.includes(edge.toId)).map(edge => edge.fromId);
  const controls = auditedControls.length ? auditedControls : outgoing('policy', policy, 'references-control', 'control');
  const practices = [
    ...outgoing('audit-criterion', audit, 'related-practice', 'nist-practice'),
    ...outgoing('finding', findings, 'related-practice', 'nist-practice'),
  ];
  const auditActions = [
    ...outgoing('audit-criterion', audit, 'planned-action', 'action'),
    ...outgoing('finding', findings, 'corrected-by', 'action'),
  ];
  // Uma mesma prática NIST pode servir a riscos distintos. O vínculo da ação de auditoria delimita o plano correspondente.
  const actions = [...auditActions, ...outgoing('action', auditActions, 'related-action', 'action')];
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
