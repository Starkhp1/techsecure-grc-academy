// Fase 4 · regras de vínculo usadas pelo navegador e pelo servidor. Funções puras: recebem o estado e não gravam nada.
// - Regras só de exibição (A.5.1 transversal; R-01 no A.5.18).
// - Cadeia de rastreabilidade de cada risco a partir dos vínculos gravados (MELHORIAS 3.3).
// - Vínculos sugeridos para completar a cadeia: só passam a valer quando o usuário os aprova no modo Privado.
// - Ações relacionadas (MELHORIAS 3.4): a mesma ação acompanhada em mais de um projeto, sem sincronizar status.

// A.5.1 é transversal, como a PSI-01, seção de contexto que se aplica a todos os riscos.
export const transversalControls = new Map([['A.5.1', 'PSI-01']]);
// O R-01 é tratado pela PSI-05 (com R-02 e R-06), que cita o A.5.18; nenhum critério de auditoria o liga a um controle.
export const displayControlRisks = new Map([['A.5.18', ['R-01']]]);
export const allRisksText = 'Todos os riscos';

// Relação gravada quando um vínculo sugerido é aprovado (sempre do risco para o item).
export const traceRelations = Object.freeze({
  'audit-criterion': 'evaluated-by', 'nist-practice': 'related-practice', action: 'related-action',
});

const unique = values => [...new Set(values.filter(Boolean))];
const byId = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true });

function linkQueries(state) {
  const links = state?.phase1?.links ?? [];
  const out = (fromType, fromIds, relation, toType) => unique(links.filter(link => link.fromType === fromType
    && fromIds.includes(link.fromId) && link.relation === relation && link.toType === toType).map(link => link.toId));
  const into = (toType, toIds, relation, fromType) => unique(links.filter(link => link.toType === toType
    && toIds.includes(link.toId) && link.relation === relation && link.fromType === fromType).map(link => link.fromId));
  return { out, into };
}

const withLinks = (state, links) => ({ ...state, phase1: { ...state.phase1, links: [...(state.phase1?.links ?? []), ...links] } });

// Cadeia gravada de um risco: PSI → controles → critérios e constatações → práticas NIST → ações.
export function riskChainIds(state, riskId) {
  const { out, into } = linkQueries(state);
  const policy = out('risk', [riskId], 'addressed-by', 'policy');
  const audit = out('risk', [riskId], 'evaluated-by', 'audit-criterion');
  const findings = out('audit-criterion', audit, 'produces-finding', 'finding');
  const audited = into('audit-criterion', audit, 'tested-by', 'control');
  const controls = audited.length ? audited : out('policy', policy, 'references-control', 'control');
  const practices = unique([
    ...out('audit-criterion', audit, 'related-practice', 'nist-practice'),
    ...out('finding', findings, 'related-practice', 'nist-practice'),
    ...out('risk', [riskId], 'related-practice', 'nist-practice'),
  ]);
  // Uma mesma prática NIST pode servir a riscos distintos: as ações vêm do critério, da constatação ou de vínculo aprovado.
  const auditActions = unique([
    ...out('audit-criterion', audit, 'planned-action', 'action'),
    ...out('finding', findings, 'corrected-by', 'action'),
  ]);
  const actions = unique([...auditActions, ...out('action', auditActions, 'related-action', 'action'),
    ...out('risk', [riskId], 'related-action', 'action')]);
  return { policy, controls, controlsAudited: audited.length > 0, audit, findings, practices, actions };
}

// Vínculos sugeridos, na ordem em que fazem sentido: critério de auditoria, prática NIST e ação.
// Cada etapa considera as sugestões anteriores, para não sugerir o que já viria com a aprovação de outra.
export function traceSuggestions(state, riskId) {
  if (!state?.risks?.some(risk => risk.id === riskId)) return [];
  const { out, into } = linkQueries(state);
  const criteria = state.phase1?.catalog?.auditCriteria ?? [];
  const suggestions = [];
  let preview = state;
  const add = (toType, toId, reason) => {
    if (suggestions.some(item => item.toType === toType && item.toId === toId)) return;
    const link = { fromType: 'risk', fromId: riskId, toType, toId, relation: traceRelations[toType] };
    suggestions.push({ ...link, reason });
    preview = withLinks(preview, [link]);
  };
  let chain = riskChainIds(state, riskId);
  if (!chain.audit.length) {
    const preferred = [...displayControlRisks].filter(([, ids]) => ids.includes(riskId)).map(([id]) => id);
    for (const control of preferred.length ? preferred : chain.controls) {
      const tested = unique([...out('control', [control], 'tested-by', 'audit-criterion'),
        ...criteria.filter(item => (item.controlIds ?? []).includes(control)).map(item => item.id)]).sort(byId);
      const policy = into('control', [control], 'references-control', 'policy').filter(id => chain.policy.includes(id))[0];
      for (const criterion of tested) {
        add('audit-criterion', criterion, preferred.length
          ? `${criterion} testa o ${control}, controle ligado ao ${riskId} na SoA (a ${policy ?? 'PSI'} trata o ${riskId} e cita o ${control}).`
          : `${criterion} testa o ${control}, citado na ${policy ?? 'PSI'}, que trata o ${riskId}.`);
      }
    }
    chain = riskChainIds(preview, riskId);
  }
  if (!chain.practices.length) {
    const reasons = new Map();
    const note = (id, text) => reasons.set(id, [...(reasons.get(id) ?? []), text]);
    for (const id of out('risk', [riskId], 'practice-context', 'nist-practice')) note(id, `${id} já consta como contexto NIST do ${riskId}`);
    for (const action of chain.actions) {
      for (const id of into('action', [action], 'improved-by', 'nist-practice')) note(id, `a ${action}, ação já ligada ao ${riskId}, melhora a ${id}`);
    }
    for (const [id, texts] of [...reasons].sort(([a], [b]) => byId(a, b))) add('nist-practice', id, `${texts.join('; ')}.`.replace(/^./, char => char.toUpperCase()));
    chain = riskChainIds(preview, riskId);
  }
  if (!chain.actions.length) {
    for (const practice of chain.practices) {
      for (const id of out('nist-practice', [practice], 'improved-by', 'action').sort(byId)) {
        add('action', id, `${id} melhora a ${practice}, prática NIST ligada ao ${riskId}.`);
      }
    }
  }
  return suggestions;
}

// Aprovação e revogação são eventos só de inclusão (append-only): para cada vínculo vale o último evento registrado.
export const traceLinkKey = item => [item.riskId ?? item.fromId, item.toType, item.toId, item.relation].join('|');

function lastEvents(events) {
  const last = new Map();
  for (const event of events ?? []) last.set(traceLinkKey(event), event);
  return [...last.values()];
}

export const activeApprovals = events => lastEvents(events).filter(event => event.kind === 'aprovado')
  .map(({ riskId, toType, toId, relation, reason, createdAt }) => ({ riskId, toType, toId, relation, reason, approvedAt: createdAt }));

export const revokedLinkKeys = events => new Set(lastEvents(events).filter(event => event.kind === 'revogado').map(traceLinkKey));

// Site público: aplica as aprovações na ordem em que foram feitas e só aceita as que continuam sendo sugestões válidas
// nos dados de referência. Vínculos não aprovados (ou revogados) nunca entram.
export function applyApprovedLinks(state, approvals = []) {
  let current = state;
  const applied = [];
  const skipped = [];
  for (const approval of [...approvals].sort((a, b) => String(a.approvedAt ?? '').localeCompare(String(b.approvedAt ?? '')))) {
    const suggestion = traceSuggestions(current, approval.riskId)
      .find(item => item.toType === approval.toType && item.toId === approval.toId && item.relation === approval.relation);
    if (!suggestion) { skipped.push(approval); continue; }
    current = withLinks(current, [{ fromType: 'risk', fromId: approval.riskId, toType: approval.toType, toId: approval.toId, relation: approval.relation }]);
    applied.push({ ...approval, reason: suggestion.reason });
  }
  return { state: { ...current, phase1: { ...current.phase1, traceApprovals: applied } }, applied, skipped };
}

// Itens que passam a aparecer na cadeia quando as sugestões forem aprovadas (prévia, sem gravar).
export function traceSuggestionPreview(state, riskId, suggestions = traceSuggestions(state, riskId)) {
  const current = riskChainIds(state, riskId);
  const next = riskChainIds(withLinks(state, suggestions.map(({ reason, ...link }) => link)), riskId);
  return Object.fromEntries(['audit', 'findings', 'practices', 'actions'].map(key => [key, next[key].filter(id => !current[key].includes(id))]));
}

// Por que uma coluna da cadeia continua vazia quando não há sugestão.
export function traceGaps(state, riskId, chain = riskChainIds(state, riskId)) {
  const criteria = (state.phase1?.catalog?.auditCriteria ?? []).filter(item => chain.audit.includes(item.id));
  const statusOf = status => criteria.filter(item => item.status === status).map(item => item.id);
  const conforming = statusOf('Conforme');
  const waiting = criteria.filter(item => !['Conforme', 'Não conforme'].includes(item.status)).map(item => item.id);
  const reason = [];
  if (conforming.length) reason.push(`${conforming.join(' e ')} ficou Conforme`);
  if (waiting.length) reason.push(`${waiting.join(' e ')} aguarda avaliação`);
  const why = reason.join('; ');
  return {
    audit: chain.audit.length ? null : 'Nenhum critério da amostra de auditoria avalia este risco.',
    findings: chain.audit.length && !chain.findings.length ? `Sem constatação: ${why || 'nenhuma registrada'}.` : null,
    practices: chain.practices.length ? null : 'Nenhuma das práticas da amostra NIST corresponde a este tema.',
    actions: chain.actions.length ? null : why ? `Sem ação corretiva: ${why}.` : 'Sem ação registrada para este risco.',
  };
}

// Ações relacionadas (MELHORIAS 3.4). Os status nunca são sincronizados: a tela mostra as outras ocorrências e avisa
// quando as situações divergem.
const statusKey = status => status === 'Concluído mediante registro' ? 'Concluído' : status || 'Pendente';
const isClosed = status => statusKey(status) === 'Concluído';

function actionRecord(state, id) {
  const catalog = state.phase1?.catalog ?? {};
  const audit = (catalog.auditActions ?? []).find(item => item.id === id);
  if (audit) return { kind: 'audit-action', id, title: audit.title, status: audit.status, criterionId: audit.criterionId };
  const nist = (catalog.nistActions ?? []).find(item => item.id === id);
  return nist ? { kind: 'nist-action', id, title: nist.title, status: nist.status } : null;
}

function risksOfAction(state, id) {
  const { out, into } = linkQueries(state);
  const record = actionRecord(state, id);
  const audits = record?.kind === 'audit-action' ? [id] : into('action', [id], 'related-action', 'action');
  const criteria = (state.phase1?.catalog?.auditCriteria ?? []).filter(item => audits.some(action => actionRecord(state, action)?.criterionId === item.id));
  return unique([
    ...into('audit-criterion', criteria.map(item => item.id), 'evaluated-by', 'risk'),
    ...criteria.flatMap(item => item.riskIds ?? []),
    ...into('action', [id, ...audits], 'related-action', 'risk'),
  ]).sort(byId);
}

// Grupo de uma ação (de auditoria ou NIST) ou de um plano de tratamento: a mesma ação nos outros projetos e os planos
// de tratamento dos riscos envolvidos.
export function relatedActionGroup(state, kind, id) {
  const { out, into } = linkQueries(state);
  const plans = state.plans ?? [];
  let same = [];
  let riskIds = [];
  let self;
  if (kind === 'plan') {
    const plan = plans.find(item => item.id === id);
    if (!plan) return null;
    self = { kind: 'plan', id, title: plan.title, status: plan.status, riskId: plan.riskId };
    riskIds = [plan.riskId];
    same = riskChainIds(state, plan.riskId).actions.map(action => actionRecord(state, action)).filter(Boolean);
  } else {
    self = actionRecord(state, id);
    if (!self) return null;
    same = unique([...out('action', [id], 'related-action', 'action'), ...into('action', [id], 'related-action', 'action')])
      .map(action => actionRecord(state, action)).filter(Boolean);
    riskIds = risksOfAction(state, id);
  }
  const relatedPlans = kind === 'plan' ? [] : plans.filter(plan => riskIds.includes(plan.riskId))
    .map(plan => ({ kind: 'plan', id: plan.id, title: plan.title, status: plan.status, riskId: plan.riskId }));
  const members = [...same, ...relatedPlans];
  if (!members.length) return null;
  const warnings = [];
  const open = list => list.filter(item => !isClosed(item.status));
  const describe = list => [...list].sort((a, b) => byId(a.id, b.id))
    .map(item => `${item.kind === 'plan' ? `plano do ${item.riskId}` : item.id} (${statusKey(item.status)})`).join(', ');
  const actions = [self, ...same].filter(item => item.kind !== 'plan');
  if (kind !== 'plan' && new Set(actions.map(item => statusKey(item.status))).size > 1) {
    warnings.push(`A mesma ação está com situações diferentes: ${describe(actions)}.`);
  }
  for (const plan of kind === 'plan' ? [self] : relatedPlans) {
    const tracked = kind === 'plan' ? same : actions;
    if (isClosed(plan.status) && open(tracked).length) warnings.push(`O plano do ${plan.riskId} está Concluído, mas ${describe(open(tracked))} ${open(tracked).length > 1 ? 'seguem' : 'segue'} em aberto.`);
    if (!isClosed(plan.status) && tracked.length && !open(tracked).length) warnings.push(`As ações relacionadas foram concluídas (${describe(tracked)}), mas o plano do ${plan.riskId} segue ${statusKey(plan.status)}.`);
  }
  return { self, same, plans: relatedPlans, riskIds, warnings: unique(warnings) };
}

// Avisos de situação divergente, para "O que fazer agora". Cada aviso aparece uma vez, com a primeira tela que o mostra.
export function divergentActionWarnings(state) {
  const found = new Map();
  const candidates = [...(state.phase1?.catalog?.auditActions ?? []).map(item => ['action', item.id]),
    ...(state.phase1?.catalog?.nistActions ?? []).map(item => ['action', item.id]), ...(state.plans ?? []).map(item => ['plan', item.id])];
  for (const [kind, id] of candidates) {
    const group = relatedActionGroup(state, kind, id);
    for (const text of group?.warnings ?? []) if (!found.has(text)) found.set(text, { text, kind, id, riskId: group.self.riskId ?? group.riskIds[0] ?? null });
  }
  return [...found.values()];
}
