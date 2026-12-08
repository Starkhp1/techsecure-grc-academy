import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../src/store.mjs';
import { createUser } from '../src/auth.mjs';
import { nistMetrics } from '../src/grc-calculations.mjs';
import { tourNistScenario, tourRiskScenario } from '../web/tour-features.js';

test('Simulações do tour usam a amostra persistida e restauram sem alterar o SQLite', t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'techsecure-tour-sandbox-'));
  const store = new Store(folder);
  t.after(() => {
    store.close();
    rmSync(folder, { recursive: true, force: true });
  });
  const owner = createUser(store, { name: 'Conta de teste', username: 'qa-tour-sandbox', password: 'SenhaTesteTour2026!' }, true);
  const state = store.state(owner.id);
  const snapshot = structuredClone(state);
  const actualRisk = tourRiskScenario(state);
  assert.deepEqual(actualRisk, { score: 20, label: 'Crítico', key: 'critical' });
  assert.deepEqual(tourRiskScenario(state, 3, 5), { score: 15, label: 'Alto', key: 'high' });
  assert.equal(tourRiskScenario(state, null, 5).label, 'Não avaliado');
  assert.deepEqual(tourRiskScenario(state), actualRisk);

  const { nistPractices } = state.phase1.catalog;
  const actualNist = nistMetrics(nistPractices);
  const sandbox = tourNistScenario(state, 'PR-01', 3);
  assert.equal(sandbox.functions.find(row => row.code === 'PR').gap, 1.5);
  assert.equal(sandbox.gap, 2.25);
  assert.deepEqual(tourNistScenario(state, 'PR-01'), actualNist);
  assert.deepEqual(structuredClone(state), snapshot);
  assert.deepEqual(structuredClone(store.state(owner.id)), snapshot);
});
