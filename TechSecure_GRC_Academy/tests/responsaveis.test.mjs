import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../src/store.mjs';
import { Academy } from '../src/service.mjs';
import { createUser } from '../src/auth.mjs';
import { canonicalResponsible } from '../src/responsible-names.mjs';

function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'techsecure-responsaveis-'));
  const store = new Store(dir, { importReport: false });
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(store, { name: 'Conta de teste', username: 'responsaveis', password: 'SenhaQA12345!' }, true);
  return { store, user, academy: new Academy(store) };
}

test('Só os sinônimos são unificados; áreas distintas continuam separadas', () => {
  assert.equal(canonicalResponsible('Infraestrutura'), 'Infraestrutura de TI');
  assert.equal(canonicalResponsible(' infraestrutura '), 'Infraestrutura de TI');
  assert.equal(canonicalResponsible('RH/TI'), 'RH e TI');
  for (const name of ['Infraestrutura e Backup', 'Operações de TI', 'Infraestrutura de TI', 'TI', 'TI/GRC', 'Gestores/TI', '']) {
    assert.equal(canonicalResponsible(name), name);
  }
  assert.equal(canonicalResponsible(null), null);
});

test('Novos cadastros gravam o nome unificado e edições de registros antigos não são reescritas', async t => {
  const { store, user, academy } = fixture(t);
  await academy.action(user, { action: 'save-risk', data: { name: 'Risco novo de teste', owner: 'RH/TI' } });
  const created = store.state(user.id).risks.find(risk => risk.name === 'Risco novo de teste');
  assert.equal(created.owner, 'RH e TI');

  const legacy = store.risk(user.id, 'R-01');
  await academy.action(user, { action: 'save-risk', id: legacy.id, revision: legacy.revision, data: { ...legacy, owner: 'Infraestrutura' } });
  assert.equal(store.risk(user.id, 'R-01').owner, 'Infraestrutura', 'A edição grava exatamente o que foi digitado.');

  await academy.action(user, { action: 'save-plan', data: { riskId: 'R-01', title: 'Plano novo de teste', strategy: 'Mitigar',
    owner: 'Infraestrutura', deadline: '2026-12-31', status: 'Pendente', controls: 'Controle de teste.', evidence: '' } });
  const plan = store.state(user.id).plans.find(item => item.title === 'Plano novo de teste');
  assert.equal(plan.owner, 'Infraestrutura de TI');
  await academy.action(user, { action: 'save-plan', id: plan.id, data: { ...plan, owner: 'RH/TI' } });
  assert.equal(store.state(user.id).plans.find(item => item.id === plan.id).owner, 'RH/TI');
});
