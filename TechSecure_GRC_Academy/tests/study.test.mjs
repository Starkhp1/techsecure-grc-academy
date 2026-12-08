import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createUser, createSession } from '../src/auth.mjs';
import { Store } from '../src/store.mjs';
import { seedPhase1 } from '../src/phase1.mjs';
import { glossaryV2, interviewCardsV2 } from '../src/phase1-learning-nist.mjs';
import { startInterviewSession } from '../web/interviews.js';
import { indexSearchRecords } from '../web/interactions.js';
import { localRequest } from './transport.mjs';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-study-'));
  assert.equal(path.dirname(directory), path.resolve(tmpdir()));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const account = (username, admin = false) => {
    const user = createUser(app.store, { username, name: 'Conta de teste ' + username, password: 'SenhaTesteEstudo2026' }, admin);
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    return { user, state: async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json(),
      save: (kind, id, field, value, extra) => localRequest(app, '/api/action', { method: 'POST', headers: {
        origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json',
      }, body: JSON.stringify({ action: 'set-study-progress', kind, id, field, value, ...extra }) }) };
  };
  return { app, directory, account };
}

test('Conceitos, cartões e atividades preservam conteúdo e progresso separado por conta e após reabrir', async t => {
  const { app, directory, account } = fixture(t);
  const editor = account('estudo-base', true);
  const other = account('estudo-outra-conta');
  const baseline = await editor.state();
  const dayId = baseline.phase1.catalog.studySchedule[0].activities[0].id;
  const concept = baseline.phase1.catalog.glossary.find(item => item.id === 'mfa');
  assert.equal((await editor.save('glossary', 'mfa', 'studied', true, { ownerId: other.user.id })).status, 403);
  assert.equal((await editor.save('glossary', 'mfa', 'favorite', true)).status, 400);
  assert.equal((await editor.save('activity', 'DIA-01-inexistente', 'studied', true)).status, 404);
  assert.equal((await editor.save('interview', 'INT-01', 'reflection', 8)).status, 400);
  assert.equal((await editor.save('interview', 'INT-01', 'reflection', '10/10')).status, 400);

  assert.equal((await editor.save('glossary', 'mfa', 'studied', true)).status, 200);
  const flags = await Promise.all(['studied', 'favorite'].map(field => editor.save('interview', 'INT-01', field, true)));
  assert.ok(flags.every(response => response.status === 200));
  assert.equal((await editor.save('interview', 'INT-01', 'reflection', 'Quero revisar')).status, 200);
  assert.equal((await editor.save('activity', dayId, 'studied', true)).status, 200);
  assert.equal((await editor.save('activity', dayId, 'studied', true)).status, 200);
  assert.equal((await editor.state()).changes.filter(change => change.entity === dayId).length, 1);

  seedPhase1(app.store, editor.user.id);
  const reopened = new Store(directory);
  try {
    const { catalog, metrics } = reopened.state(editor.user.id).phase1;
    assert.deepEqual(catalog.glossary.find(item => item.id === concept.id), { ...concept, studied: true });
    assert.deepEqual(catalog.interviewCards[0], { ...baseline.phase1.catalog.interviewCards[0], studied: true, favorite: true, reflection: 'Quero revisar' });
    assert.equal(catalog.studySchedule[0].activities[0].studied, true);
    assert.deepEqual(metrics, baseline.phase1.metrics);
    const otherState = reopened.state(other.user.id).phase1.catalog;
    assert.equal(otherState.glossary.find(item => item.id === 'mfa').studied, undefined);
    assert.equal(otherState.interviewCards[0].favorite, undefined);
    assert.equal(otherState.studySchedule[0].activities[0].studied, undefined);
  } finally { reopened.close(); }

  assert.equal((await editor.save('interview', 'INT-01', 'favorite', false)).status, 200);
  assert.equal((await editor.save('interview', 'INT-01', 'reflection', null)).status, 200);
  const { catalog } = (await editor.state()).phase1;
  assert.equal(catalog.interviewCards[0].favorite, false);
  assert.equal(catalog.interviewCards[0].reflection, null);
  assert.equal(catalog.interviewCards[0].studied, true);
});

test('Sorteio usa todas as perguntas do recorte uma vez e a busca abre os mesmos registros de estudo', () => {
  const state = { user: { id: 'conta-de-teste' }, phase1: { catalog: { glossary: glossaryV2, interviewCards: interviewCardsV2 } } };
  const session = startInterviewSession(state, '', false, () => 0);
  assert.equal(session.order.length, 20);
  assert.equal(new Set(session.order).size, 20);
  assert.notDeepEqual(session.order, interviewCardsV2.map(item => item.id));
  const category = interviewCardsV2[1].category;
  const limited = startInterviewSession(state, category, true, () => .5);
  assert.equal(limited.timed, true);
  assert.deepEqual(new Set(limited.order), new Set(interviewCardsV2.filter(item => item.category === category).map(item => item.id)));
  const index = indexSearchRecords(state);
  assert.equal(index.find(item => item.id === 'mfa').href, '#/estudos/mfa');
  assert.equal(index.find(item => item.id === 'INT-01').href, '#/entrevistas/INT-01');
});
