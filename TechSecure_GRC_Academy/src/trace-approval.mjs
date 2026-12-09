// Fase 4 · 4D · MELHORIAS 3.3: aprovação de um vínculo sugerido para a rastreabilidade (modo Privado).
// Só grava um vínculo que esteja entre as sugestões calculadas agora; a inclusão é aditiva (nada é apagado ou
// sobrescrito) e fica registrada no histórico do risco.
import { check } from './domain.mjs';
import { traceSuggestions } from './trace-links.mjs';

export function approveTraceLink(store, owner, payload) {
  const { riskId, toType, toId } = payload ?? {};
  check([riskId, toType, toId].every(value => typeof value === 'string' && value.length > 0 && value.length <= 80), 'Vínculo inválido.');
  const state = store.state(owner);
  check(state.risks.some(risk => risk.id === riskId), 'Risco não encontrado.', 404);
  const suggestion = traceSuggestions(state, riskId).find(item => item.toType === toType && item.toId === toId);
  check(suggestion, 'Este vínculo não está mais entre as sugestões. Atualize a página.', 409);
  store.transaction(() => {
    store.run(`INSERT INTO grc_links(owner_id, from_type, from_id, to_type, to_id, relation)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`, owner, 'risk', riskId, toType, toId, suggestion.relation);
    store.log(owner, riskId, 'Vínculo sugerido aprovado', null,
      { risco: riskId, item: toId, tipo: toType, relacao: suggestion.relation, motivo: suggestion.reason });
  });
  return { message: `Vínculo aprovado: ${riskId} → ${toId}.` };
}
