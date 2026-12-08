import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineState, isOpenPlan, overduePlans, todayKey } from '../web/plan-deadlines.js';

test('Situação do prazo é calculada na exibição a partir da data de hoje', () => {
  const today = '2026-12-08';
  assert.equal(deadlineState({ deadline: '2026-11-27', status: 'Pendente' }, today), 'Atrasado');
  assert.equal(deadlineState({ deadline: '2026-11-27', status: 'Em andamento' }, today), 'Atrasado');
  assert.equal(deadlineState({ deadline: '2026-11-27', status: 'Concluído' }, today), 'Concluído');
  assert.equal(deadlineState({ deadline: '2026-12-08', status: 'Pendente' }, today), 'No prazo', 'Vence hoje: ainda no prazo.');
  assert.equal(deadlineState({ deadline: '2026-12-11', status: 'Pendente' }, today), 'No prazo');
  assert.equal(deadlineState({ status: 'Pendente' }, today), 'Sem prazo');
  assert.equal(deadlineState({ deadline: 'a definir', status: 'Pendente' }, today), 'Sem prazo');
  const plans = [{ deadline: '2026-11-27', status: 'Pendente' }, { deadline: '2026-12-04', status: 'Concluído' }, { status: 'Pendente' }];
  assert.equal(overduePlans(plans, today).length, 1);
  assert.deepEqual(plans.map(isOpenPlan), [true, false, true]);
  assert.match(todayKey(new Date('2026-12-08T02:00:00Z')), /^2026-12-07$/, 'Usa o fuso de São Paulo.');
});
