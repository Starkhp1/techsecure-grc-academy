// Fase 4 · regras derivadas da auditoria (MELHORIAS 3.1 e 3.2), calculadas só na exibição. Nada aqui grava dados:
// a prioridade sugerida só vira prioridade quando alguém a registra, e a data-limite vem do prazo em dias.
import { riskAssessment } from '../src/grc-calculations.mjs';
import { todayKey } from './plan-deadlines.js';

// Data de referência da auditoria simulada (data do relatório final). O plano pode trazer outra data salva.
export const auditReferenceDate = '2026-11-18';
export const findingPriorities = ['Crítica', 'Alta', 'Média', 'Baixa'];
const priorityByLevel = { Crítico: 'Crítica', Alto: 'Alta', Moderado: 'Média', Baixo: 'Baixa' };
const isoDay = /^\d{4}-\d{2}-\d{2}$/;

export function auditBaseDate(state) {
  const planned = state?.phase1?.catalog?.auditPlan?.[0]?.date;
  return isoDay.test(planned ?? '') ? planned : auditReferenceDate;
}

export function addDays(day, days) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Regras de vínculo usadas só na exibição (SoA e prioridade sugerida), definidas em src/trace-links.mjs.
import { transversalControls } from '../src/trace-links.mjs';
export { allRisksText, displayControlRisks, transversalControls } from '../src/trace-links.mjs';

// Controle transversal citado pela constatação (ou pelo critério dela), quando houver.
export function transversalControl(state, finding) {
  const criterion = state?.phase1?.catalog?.auditCriteria?.find(item => item.id === finding?.criterionId);
  return [...(finding?.controlIds ?? []), ...(criterion?.controlIds ?? [])].find(id => transversalControls.has(id)) ?? null;
}

// Prioridade sugerida pelo maior nível entre os riscos ligados à constatação (ou ao critério dela). Sem risco ligado,
// um controle transversal vale para todos os riscos: a sugestão usa o de nível mais alto.
export function suggestedPriority(state, finding) {
  if (!finding || String(finding.priority ?? '').trim()) return null;
  const criterion = state?.phase1?.catalog?.auditCriteria?.find(item => item.id === finding.criterionId);
  const linked = finding.riskIds?.length ? finding.riskIds : criterion?.riskIds ?? [];
  const transversal = linked.length ? null : transversalControl(state, finding);
  const riskIds = transversal ? (state?.risks ?? []).map(risk => risk.id) : linked;
  let best = null;
  for (const id of riskIds) {
    const risk = (state?.risks ?? []).find(item => item.id === id);
    const level = risk && riskAssessment(risk, state.settings?.criteria);
    if (level?.score != null && (!best || level.score > best.score)) best = { riskId: id, score: level.score, level: level.label };
  }
  return best ? { value: priorityByLevel[best.level], riskId: best.riskId, level: best.level, score: best.score, transversal } : null;
}

export const suggestedPriorityPattern = /^(Crítica|Alta|Média|Baixa) \(sugerida pelo ([A-Z]+-[A-Z0-9-]+)\)$/;

export function priorityLabel(state, finding) {
  const stored = String(finding?.priority ?? '').trim();
  if (stored) return stored;
  const suggestion = suggestedPriority(state, finding);
  return suggestion ? `${suggestion.value} (sugerida pelo ${suggestion.riskId})` : 'Prioridade a definir';
}

export function priorityNote(state, finding) {
  const suggestion = suggestedPriority(state, finding);
  if (!suggestion) return null;
  const source = suggestion.transversal
    ? `Sugerida pelo ${suggestion.riskId} (${suggestion.score}/25 · ${suggestion.level}), o risco de nível mais alto: ${suggestion.transversal} é transversal e vale para todos os riscos, como a ${transversalControls.get(suggestion.transversal)}.`
    : `Sugerida pelo nível do ${suggestion.riskId} (${suggestion.score}/25 · ${suggestion.level}).`;
  return `${source} A sugestão não é gravada: registre a prioridade para que ela conte na postura do Dashboard.`;
}

// Data-limite da ação = data da auditoria + prazo em dias.
export function actionDeadline(state, action) {
  const days = Number(action?.deadlineDays);
  return Number.isInteger(days) && days > 0 ? addDays(auditBaseDate(state), days) : null;
}

// "Atrasado" só existe no modo Privado; nas telas públicas a data aparece sem situação de prazo.
export function actionDeadlineState(state, action, today = todayKey()) {
  if (state?.readOnly) return null;
  const deadline = actionDeadline(state, action);
  if (!deadline) return 'Sem prazo';
  if (action.status === 'Concluído mediante registro') return 'Concluído';
  return deadline < today ? 'Atrasado' : 'No prazo';
}

export const overdueActions = (state, today = todayKey()) =>
  (state?.phase1?.catalog?.auditActions ?? []).filter(action => actionDeadlineState(state, action, today) === 'Atrasado');
