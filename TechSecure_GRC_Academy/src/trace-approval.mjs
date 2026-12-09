// Fase 4 · aprovação e revogação de vínculos sugeridos para a rastreabilidade (modo Privado).
// Cada decisão é um evento novo em trace_link_events (append-only): nada é apagado nem sobrescrito. A aprovação
// também grava o vínculo em grc_links (aditivo); a revogação só registra o evento, e a leitura deixa de considerar
// o vínculo cujo último evento é uma revogação. As duas ações ficam no histórico do risco.
import { check, now, uid } from './domain.mjs';
import { activeApprovals, traceLinkKey, traceSuggestions } from './trace-links.mjs';

const migrationId = 'grc-trace-events-v1';

export function ensureTraceEvents(store) {
  store.db.exec(`CREATE TABLE IF NOT EXISTS trace_link_events (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, risk_id TEXT NOT NULL, to_type TEXT NOT NULL, to_id TEXT NOT NULL,
    relation TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('aprovado', 'revogado')), reason TEXT, created_at TEXT NOT NULL)`);
  if (store.one('SELECT id FROM app_migrations WHERE id = ?', migrationId)) return;
  // Aprovações feitas antes da tabela existir (bloco 4D) vêm do histórico; o id fixo torna a cópia idempotente.
  store.transaction(() => {
    if (store.one('SELECT id FROM app_migrations WHERE id = ?', migrationId)) return;
    for (const row of store.all(`SELECT id, owner_id, after_data, created_at FROM change_log
      WHERE action = 'Vínculo sugerido aprovado' ORDER BY created_at, rowid`)) {
      const data = JSON.parse(row.after_data ?? '{}');
      if (![data.risco, data.tipo, data.item, data.relacao].every(value => typeof value === 'string')) continue;
      store.run(`INSERT INTO trace_link_events(id, owner_id, risk_id, to_type, to_id, relation, kind, reason, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'aprovado', ?, ?) ON CONFLICT(id) DO NOTHING`,
      `historico-${row.id}`, row.owner_id, data.risco, data.tipo, data.item, data.relacao, data.motivo ?? null, row.created_at);
    }
    store.run('INSERT INTO app_migrations(id, applied_at) VALUES (?, ?)', migrationId, now());
  });
}

export function readTraceEvents(store, owner) {
  return store.all(`SELECT risk_id AS riskId, to_type AS toType, to_id AS toId, relation, kind, reason, created_at AS createdAt
    FROM trace_link_events WHERE owner_id = ? ORDER BY created_at, rowid`, owner);
}

function linkPayload(payload) {
  const { riskId, toType, toId } = payload ?? {};
  check([riskId, toType, toId].every(value => typeof value === 'string' && value.length > 0 && value.length <= 80), 'Vínculo inválido.');
  return { riskId, toType, toId };
}

function addEvent(store, owner, link, kind, reason) {
  store.run(`INSERT INTO trace_link_events(id, owner_id, risk_id, to_type, to_id, relation, kind, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, uid(), owner, link.riskId, link.toType, link.toId, link.relation, kind, reason ?? null, now());
}

export function approveTraceLink(store, owner, payload) {
  const { riskId, toType, toId } = linkPayload(payload);
  const state = store.state(owner);
  check(state.risks.some(risk => risk.id === riskId), 'Risco não encontrado.', 404);
  const suggestion = traceSuggestions(state, riskId).find(item => item.toType === toType && item.toId === toId);
  check(suggestion, 'Este vínculo não está mais entre as sugestões. Atualize a página.', 409);
  const link = { riskId, toType, toId, relation: suggestion.relation };
  store.transaction(() => {
    addEvent(store, owner, link, 'aprovado', suggestion.reason);
    store.run(`INSERT INTO grc_links(owner_id, from_type, from_id, to_type, to_id, relation)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`, owner, 'risk', riskId, toType, toId, suggestion.relation);
    store.log(owner, riskId, 'Vínculo sugerido aprovado', null,
      { risco: riskId, item: toId, tipo: toType, relacao: suggestion.relation, motivo: suggestion.reason });
  });
  return { message: `Vínculo aprovado: ${riskId} → ${toId}.` };
}

export function revokeTraceLink(store, owner, payload) {
  const { riskId, toType, toId } = linkPayload(payload);
  const approval = activeApprovals(readTraceEvents(store, owner))
    .find(item => item.riskId === riskId && item.toType === toType && item.toId === toId);
  check(approval, 'Só um vínculo aprovado e ainda vigente pode ser revogado. Atualize a página.', 409);
  store.transaction(() => {
    addEvent(store, owner, approval, 'revogado', null);
    store.log(owner, riskId, 'Vínculo aprovado revogado', { risco: riskId, item: toId, tipo: toType, relacao: approval.relation },
      { risco: riskId, item: toId, tipo: toType, relacao: approval.relation, vinculo: traceLinkKey(approval), situacao: 'revogado' });
  });
  return { message: `Vínculo revogado: ${riskId} → ${toId}. O registro da aprovação continua no histórico.` };
}
