import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../src/store.mjs';
import { createUser } from '../src/auth.mjs';
import { renderRiskRelations } from '../web/risk-relations.js';

test('Relacionados segue os vínculos persistidos e separa ações da mesma prática NIST', (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-risk-relations-'));
  const store = new Store(directory);
  t.after(() => { store.close(); rmSync(directory, { recursive: true, force: true }); });
  const user = createUser(store, { name: 'Conta de teste', username: 'relacoes-risco', password: 'SenhaLocalTeste123' }, true);
  const state = store.state(user.id);

  const cases = [
    ['R-02', ['policy~PSI-06', 'control~A.8.5', 'audit~AUD-04', 'finding~NC-01', 'nist~PR-01', 'action~AC-AUD-04', 'action~AN-MFA'], 'AN-REVOGACAO'],
    ['R-03', ['policy~PSI-10', 'control~A.8.13', 'audit~AUD-06', 'finding~NC-03', 'nist~RC-01', 'action~AC-AUD-06', 'action~AN-RESTAURACAO'], 'AN-MFA'],
    ['R-06', ['policy~PSI-05', 'control~A.5.18', 'audit~AUD-03', 'finding~NC-02', 'nist~PR-01', 'action~AC-AUD-03', 'action~AN-REVOGACAO'], 'AN-MFA'],
  ];
  for (const [riskId, destinations, unrelatedAction] of cases) {
    const html = renderRiskRelations(state, riskId);
    for (const destination of destinations) assert.ok(html.includes(`href="#/registros/${destination}"`), `${riskId}: ${destination}`);
    assert.ok(!html.includes(`action~${unrelatedAction}`), `${riskId}: ${unrelatedAction}`);
  }
  assert.match(renderRiskRelations(state, 'R-INEXISTENTE'), /href="#\/portfolio">Consultar o mapa/);
});
