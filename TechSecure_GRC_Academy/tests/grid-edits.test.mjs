import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createUser, createSession } from '../src/auth.mjs';
import { localRequest } from './transport.mjs';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-grid-edit-'));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const owner = createUser(app.store, { name: 'Conta de teste', username: 'teste-grade', password: 'SenhaTesteGRC1234' }, true);
  const session = createSession(app.store, owner.id);
  const edit = (data) => localRequest(app, '/api/action', {
    method: 'POST',
    headers: { origin: 'http://127.0.0.1:4387', cookie: `academy_session=${session.token}`, 'x-csrf-token': session.csrf, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'edit-grid-cell', origin: 'Edição na planilha', ...data }),
  });
  return { app, owner, edit };
}

test('Edição de risco persiste, registra cada alteração e recusa edição concorrente', async (t) => {
  const { app, owner, edit } = fixture(t);
  const set = (value, previous, origin) => edit({ type: 'risk', id: 'R-02', key: 'probability', value, previous, ...(origin && { origin }) });
  assert.equal((await set(6, 4)).status, 400);
  assert.equal((await set(3, 4)).status, 200);
  assert.equal((await set(2, 4)).status, 409);
  assert.equal((await set(4, 3, 'Desfazer na planilha')).status, 200);
  assert.equal((await set(3, 4, 'Refazer na planilha')).status, 200);
  const risk = app.store.risk(owner.id, 'R-02');
  assert.equal(risk.probability, 3);
  assert.equal(risk.impact, 5);
  const changes = app.store.riskHistory(owner.id, 'R-02').changes.filter(change => change.after?.field === 'probability');
  assert.deepEqual(changes.map(change => change.after.value).sort(), [3, 3, 4]);
  assert.equal(new Set(changes.map(change => change.action)).size, 3);
  const other = createUser(app.store, { name: 'Outra conta', username: 'outra-grade', password: 'SenhaTesteGRC1234' });
  assert.equal((await edit({ ownerId: other.id, type: 'risk', id: 'R-02', key: 'impact', value: 2, previous: null })).status, 403);
});

test('Resultados exigem registro suficiente e encerrar ação preserva as avaliações', async (t) => {
  const { app, owner, edit } = fixture(t);
  const metrics = () => app.store.state(owner.id).phase1.metrics;
  const before = metrics();
  assert.equal((await edit({ type: 'audit-criterion', id: 'AUD-12', key: 'status', value: 'Conforme', previous: 'Não avaliado' })).status, 400);
  const action = { type: 'action', id: 'AC-AUD-04' };
  const conclusion = { ...action, key: 'status', previous: 'Pendente', value: 'Concluído mediante registro' };
  assert.equal((await edit(conclusion)).status, 400);
  assert.equal((await edit({ ...action, key: 'closingEvidence', previous: null, value: 'Registro simulado de validação.' })).status, 200);
  assert.equal((await edit(conclusion)).status, 200);
  assert.deepEqual(metrics(), before);
  assert.equal((await edit({ type: 'nist-practice', id: 'PR-01', key: 'current', value: null, previous: 1 })).status, 200);
  assert.equal(metrics().nist.evaluated, 11);
  assert.equal(metrics().nist.functions.find(row => row.code === 'PR').current, 1);
});
