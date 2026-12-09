// Fase 4 · 4D · MELHORIAS 3.4: a mesma ação acompanhada em mais de um projeto (por exemplo, o MFA no plano do R-02,
// na AC-AUD-04 e na AN-MFA). Os status não são sincronizados: o cartão mostra as outras ocorrências e avisa quando as
// situações divergem, para que cada registro seja atualizado no seu projeto.
import { relatedActionGroup } from '../src/trace-links.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const statusClass = { Pendente: 'unknown', 'Em andamento': 'blue', Concluído: 'teal', 'Concluído mediante registro': 'teal' };
const kinds = { 'audit-action': 'Auditoria', 'nist-action': 'NIST', plan: 'Plano de tratamento' };

function href(item) {
  if (item.kind === 'audit-action') return `#/audit/${encodeURIComponent(item.id)}`;
  if (item.kind === 'nist-action') return `#/nist/${encodeURIComponent(item.id)}`;
  return `#/risk/${encodeURIComponent(item.riskId)}`;
}

function entry(item) {
  const name = item.kind === 'plan' ? `Plano do ${item.riskId}` : item.id;
  return `<li><a class="link related-action" href="${escape(href(item))}"><span class="related-action-id"><code class="business-id">${escape(name)}</code>
    <span class="portfolio-action-origin">${kinds[item.kind]}</span></span><span>${escape(item.title || 'Sem título')}</span></a>
    <span class="pill ${statusClass[item.status] ?? 'unknown'}">${escape(item.status || 'Pendente')}</span></li>`;
}

// kind: 'action' (ação de auditoria ou NIST) ou 'plan' (plano de tratamento).
export function renderRelatedActions(state, kind, id) {
  const group = relatedActionGroup(state, kind, id);
  if (!group) return '';
  const lists = kind === 'plan'
    ? [['Ações dos outros projetos para este risco', group.same]]
    : [['Mesma ação em outro projeto', group.same], ['Planos de tratamento dos riscos ligados', group.plans]];
  const sections = lists.filter(([, items]) => items.length)
    .map(([label, items]) => `<div class="related-actions-group"><h3>${escape(label)}</h3><ul>${items.map(entry).join('')}</ul></div>`).join('');
  const warnings = group.warnings.map(text => `<p class="notice related-actions-warning" role="note"><strong>Situações diferentes.</strong> ${escape(text)}</p>`).join('');
  const heading = `acoes-relacionadas-${encodeURIComponent(id)}`;
  return `<section class="card related-actions" aria-labelledby="${heading}"><div class="card-head"><h2 id="${heading}">Ações relacionadas</h2></div>
    <div class="card-body">${warnings}${sections}
    <p class="muted tiny">Os status não são sincronizados: concluir aqui não altera os outros registros. Atualize cada um no seu projeto.</p></div></section>`;
}
