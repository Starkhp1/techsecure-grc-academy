// Fase 4 · Declaração de Aplicabilidade (SoA) do Projeto 3. As linhas são calculadas a partir dos controles do
// catálogo e dos vínculos já gravados (seções da PSI, critérios, constatações e riscos). Nada é gravado aqui, e a
// situação nunca indica implementação nem verificação: Simulado = avaliado na auditoria simulada; Proposto = citado
// só em proposta complementar da PSI; Pendente = os demais.
import { auditCategories, auditCategoryKeys } from '../src/grc-calculations.mjs';
import { infoTipAttributes } from './interactions.js';
import { plural } from './text-format.js';
import { allRisksText, displayControlRisks, transversalControls } from './audit-rules.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export const soaSituations = {
  Simulado: 'Controle avaliado na auditoria simulada. O resultado do critério aparece ao lado; a situação não indica implementação.',
  Proposto: 'Controle citado apenas em proposta complementar da PSI, ainda sem avaliação na auditoria simulada.',
  Pendente: 'Controle citado nos projetos, sem avaliação concluída na auditoria simulada.',
};
export const soaApplicable = 'Sim';
export const soaScopeNote = 'A declaração lista os controles do Anexo A citados nos quatro projetos e nas propostas complementares da PSI. Os demais controles do Anexo A não foram analisados nesta simulação; por isso, não aparecem como excluídos.';

// Justificativa montada pelo sistema a partir dos vínculos de cada controle: frases fixas e IDs, sem texto livre.
// Nas exportações compartilháveis, cada ID passa pela mesma verificação de privacidade (função label).
const joinList = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
const resultWords = { Conforme: 'conforme', 'Não conforme': 'não conforme' };

export function soaJustification(row, label = id => id) {
  const ids = list => joinList(list.map(label));
  const evaluated = row.criteria.filter(item => resultWords[item.status]);
  const waiting = row.criteria.filter(item => !resultWords[item.status]);
  const parts = [
    row.allRisks ? `Selecionado para tratar todos os riscos (controle transversal, como na ${label(row.allRisks)})`
      : row.riskIds.length ? `Selecionado para tratar ${ids(row.riskIds)}`
      : row.policyIds.length ? `Selecionado por requisito da política (${ids(row.policyIds)})`
      : 'Selecionado por constar do catálogo de controles dos projetos',
    row.riskIds.length && row.situation === 'Proposto' ? `previsto na proposta complementar ${ids(row.policyIds)}` : null,
    evaluated.length ? `avaliado em ${joinList(evaluated.map(item => `${label(item.id)} (${resultWords[item.status]})`))}` : null,
    waiting.length ? `aguarda avaliação em ${ids(waiting.map(item => item.id))}` : null,
    row.actionIds.length ? `${row.actionIds.length === 1 ? 'ação' : 'ações'} ${ids(row.actionIds)}` : null,
  ];
  return parts.filter(Boolean).join('; ');
}

// Valores fixos das colunas, para a camada de privacidade das exportações reconhecer o texto.
export const soaFixedTexts = [...Object.keys(soaSituations), soaApplicable, allRisksText];
// Texto da coluna de riscos: IDs, ou "Todos os riscos" para o controle transversal.
export const soaRiskText = (row, label = id => id) => row.allRisks ? allRisksText : row.riskIds.map(label).join(', ');

const unique = values => [...new Set(values.filter(Boolean))];
const controlOrder = id => String(id).replace(/^A\./, '').split('.').map(Number);
export function compareControlIds(a, b) {
  const [x, y] = [controlOrder(a), controlOrder(b)];
  return x[0] - y[0] || x[1] - y[1] || String(a).localeCompare(String(b));
}
const byNumber = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true });

function auditResult(statuses) {
  if (!statuses.length) return null;
  if (statuses.includes('Não conforme')) return 'Não conforme';
  if (statuses.includes('Conforme')) return 'Conforme';
  return statuses.includes('Não aplicável') && statuses.every(value => value === 'Não aplicável') ? 'Não aplicável' : 'Não avaliado';
}

export function soaRows(state) {
  const catalog = state.phase1?.catalog ?? {};
  const links = state.phase1?.links ?? [];
  const sections = new Map((catalog.policySections ?? []).map(section => [section.id, section]));
  const criteria = new Map((catalog.auditCriteria ?? []).map(criterion => [criterion.id, criterion]));
  return [...(catalog.isoControls ?? [])].sort((a, b) => compareControlIds(a.id, b.id)).map(control => {
    const policyIds = unique(links.filter(link => link.fromType === 'policy' && link.toType === 'control' && link.toId === control.id)
      .map(link => link.fromId)).filter(id => sections.has(id)).sort(byNumber);
    const criterionIds = unique([
      ...links.filter(link => link.fromType === 'control' && link.fromId === control.id && link.toType === 'audit-criterion').map(link => link.toId),
      ...[...criteria.values()].filter(criterion => (criterion.controlIds ?? []).includes(control.id)).map(criterion => criterion.id),
    ]).filter(id => criteria.has(id)).sort(byNumber);
    const findingIds = unique([
      ...links.filter(link => link.fromType === 'audit-criterion' && criterionIds.includes(link.fromId) && link.toType === 'finding').map(link => link.toId),
      ...(catalog.auditFindings ?? []).filter(finding => criterionIds.includes(finding.criterionId)).map(finding => finding.id),
    ]).sort(byNumber);
    // Riscos tratados: os do critério de auditoria quando houver; senão, os das seções da PSI que citam o controle.
    // Regras de exibição (audit-rules.js): controle transversal vale para todos os riscos; vínculos complementares somam-se.
    const allRisks = transversalControls.get(control.id) ?? null;
    const auditedRisks = unique([
      ...links.filter(link => link.fromType === 'risk' && link.toType === 'audit-criterion' && criterionIds.includes(link.toId)).map(link => link.fromId),
      ...criterionIds.flatMap(id => criteria.get(id).riskIds ?? []),
    ]);
    const riskIds = allRisks ? [] : unique([...(auditedRisks.length ? auditedRisks
      : links.filter(link => link.fromType === 'risk' && link.toType === 'policy' && policyIds.includes(link.toId)).map(link => link.fromId)),
      ...(displayControlRisks.get(control.id) ?? [])]).sort(byNumber);
    const actionIds = unique([
      ...criterionIds.map(id => criteria.get(id).actionId),
      ...(catalog.auditActions ?? []).filter(action => criterionIds.includes(action.criterionId)).map(action => action.id),
    ]).sort(byNumber);
    const statuses = criterionIds.map(id => criteria.get(id).status);
    const evaluated = statuses.some(value => value === 'Conforme' || value === 'Não conforme');
    const original = policyIds.some(id => !sections.get(id).proposal);
    const proposalOnly = policyIds.length > 0 && !original && !criterionIds.length;
    const [categoryKey] = auditCategoryKeys([control.id]);
    const row = {
      id: control.id, title: control.title, category: auditCategories[categoryKey] ?? auditCategories.none,
      applicable: soaApplicable, situation: evaluated ? 'Simulado' : proposalOnly ? 'Proposto' : 'Pendente',
      result: auditResult(statuses), riskIds, allRisks, policyIds, criterionIds, findingIds, actionIds,
      criteria: criterionIds.map(id => ({ id, status: criteria.get(id).status })),
    };
    return { ...row, justification: soaJustification(row) };
  });
}

export function soaCounts(rows) {
  return Object.fromEntries(['Simulado', 'Proposto', 'Pendente'].map(key => [key, rows.filter(row => row.situation === key).length]));
}

export function renderSoaSummary(state) {
  const rows = soaRows(state);
  const counts = soaCounts(rows);
  const pill = (key, color) => `<button type="button" class="pill pill-tip ${color}" ${infoTipAttributes({ title: key, short: soaSituations[key] })}>${plural(counts[key], key.toLowerCase(), key.toLowerCase() + 's')}</button>`;
  return `<section class="card soa-summary" aria-labelledby="soa-title"><div class="card-head"><div>
    <h2 id="soa-title">Declaração de Aplicabilidade (<button type="button" class="term-tip" ${infoTipAttributes({ glossaryId: 'soa' })}>SoA</button>)</h2>
    <p>${plural(rows.length, 'controle do Anexo A', 'controles do Anexo A')} · Conteúdo de referência da simulação</p></div>
    <span class="pill blue">Conteúdo de referência</span></div>
    <div class="card-body"><div class="row wrap soa-counts">${pill('Simulado', 'blue')}${pill('Proposto', 'unknown')}${pill('Pendente', 'pending')}</div>
    <p class="muted">${escape(soaScopeNote)}</p>
    <p class="muted tiny">Nenhum controle aparece como implementado ou verificado: a simulação registra avaliações e propostas, não a operação real dos controles.</p></div></section>`;
}
