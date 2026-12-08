import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { migratePhase1, seedPhase1 } from '../src/phase1.mjs';
import { localRequest } from './transport.mjs';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-nist-project-'));
  assert.equal(path.dirname(directory), path.resolve(tmpdir()));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const account = (username, admin = false) => {
    const user = createUser(app.store, { username, name: 'Conta de teste ' + username, password: 'TesteNistGRC1234' }, admin);
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    return {
      user,
      state: async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json(),
      action: body => localRequest(app, '/api/action', { method: 'POST', headers: {
        origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json',
      }, body: JSON.stringify(body) }),
    };
  };
  return { store: app.store, account };
}

const find = (state, group, id) => state.phase1.catalog[group].find(record => record.id === id);
const save = (action, record, fields) => ({ action, id: record.id, revision: record.revision ?? 0, data: { ...record, ...fields } });

test('Perfis e plano NIST usam as práticas, prazos e vínculos persistidos sem sobrescrever edições', async t => {
  const { account, store } = fixture(t);
  const { user, state } = account('nist-base', true);
  const initial = await state();
  const { catalog, links, metrics } = initial.phase1;
  assert.deepEqual(catalog.nistPractices.map(({ id }) => id), ['GV-01','GV-02','ID-01','ID-02','PR-01','PR-02',
    'DE-01','DE-02','RS-01','RS-02','RC-01','RC-02']);
  assert.deepEqual([metrics.nist.current, metrics.nist.target, metrics.nist.gap].map(value => value.toFixed(2)), ['0.67','3.08','2.42']);
  assert.equal(metrics.nist.largestGap, 'RS');
  assert.equal(metrics.nist.evaluated, 12);
  assert.equal(metrics.nist.coverage, 1);
  assert.deepEqual(catalog.nistActions.map(action => action.deadlineDays), [15,30,30,30,45,60,60,60,60,75,90,90]);
  assert.ok(catalog.nistActions.every(action => action.status === 'Pendente' && action.responsible && action.expectedEvidence));
  assert.ok([...catalog.nistPractices, ...catalog.nistActions].every(item => item.origin === 'Dado hipotético da simulação'));

  store.run("UPDATE grc_catalog SET data=json_set(data,'$.justification',?) WHERE owner_id=? AND type='nist-practice' AND id=?",
    'Justificativa registrada antes da nova migração.', user.id, 'DE-02');
  const originalCatalog = (await state()).phase1.catalog;
  store.run("DELETE FROM grc_links WHERE owner_id=? AND relation='practice-context'", user.id);
  store.run('DELETE FROM app_migrations WHERE id=?', 'grc-nist-context-v1');
  migratePhase1(store);
  migratePhase1(store);
  seedPhase1(store, user.id);
  const migrated = (await state()).phase1;
  assert.deepEqual(migrated.catalog, originalCatalog);
  assert.deepEqual(migrated.links, links);
  assert.ok(links.some(item => item.fromId === 'AUD-10' && item.toId === 'DE-02' && item.relation === 'practice-context'));
});

test('Concluir ação NIST com evidência preserva o perfil e a auditoria até a reavaliação', async t => {
  const { account } = fixture(t);
  const editor = account('nist-edicao', true);
  const other = account('nist-outra-conta');
  const initial = await editor.state();
  const action = find(initial, 'nistActions', 'AN-MFA');
  const completed = save('save-nist-action', action, { status: 'Concluído mediante registro', closingEvidence: 'Teste simulado em contas amostradas.' });
  assert.equal((await editor.action({ ...completed, ownerId: other.user.id })).status, 403);
  assert.equal((await editor.action({ ...completed, data: { ...completed.data, closingEvidence: 'Sem evidência.' } })).status, 400);
  assert.equal((await editor.action({ ...completed, data: { ...completed.data, deadlineDays: 91 } })).status, 400);
  assert.equal((await editor.action(completed)).status, 200);
  assert.equal((await editor.action(completed)).status, 409);
  const after = await editor.state();
  assert.deepEqual(after.phase1.catalog.nistPractices, initial.phase1.catalog.nistPractices);
  assert.deepEqual(after.phase1.metrics, initial.phase1.metrics);
  assert.equal(find(after, 'nistActions', action.id).status, completed.data.status);
  assert.equal(find(await other.state(), 'nistActions', action.id).status, 'Pendente');

  const practice = find(after, 'nistPractices', 'PR-01');
  const reassessment = save('save-nist-assessment', practice, { current: 2, justification: 'MFA validado em parte da amostra simulada.' });
  assert.equal((await editor.action(reassessment)).status, 400);
  assert.equal((await editor.action({ action: 'edit-grid-cell', type: 'nist-practice', id: practice.id, key: 'current',
    previous: 1, value: 2, origin: 'Edição na planilha' })).status, 400);
  reassessment.data.assessmentEvidence = 'A amostra hipotética confirmou MFA ativo nas contas administrativas.';
  assert.equal((await editor.action(reassessment)).status, 200);
  const assessed = await editor.state();
  assert.equal(find(assessed, 'nistPractices', practice.id).current, 2);
  assert.equal(find(assessed, 'nistPractices', practice.id).assessmentEvidence, reassessment.data.assessmentEvidence);
  assert.equal(assessed.phase1.metrics.nist.current, .75);
  assert.deepEqual(assessed.phase1.metrics.audit, initial.phase1.metrics.audit);
  assert.ok(assessed.changes.some(change => change.entity === practice.id && change.action === 'Prática NIST reavaliada'));
});

test('Não avaliado fica fora das médias por função e é distinto do nível zero', async t => {
  const editor = fixture(t).account('nist-cobertura', true);
  const initial = await editor.state();
  const practice = find(initial, 'nistPractices', 'GV-02');
  assert.equal(practice.current, 0);
  const missing = save('save-nist-assessment', practice, { current: null, justification: 'A amostra está indisponível para reavaliação.' });
  assert.equal((await editor.action(missing)).status, 200);
  const after = await editor.state();
  assert.equal(find(after, 'nistPractices', practice.id).target, 3);
  assert.equal(after.phase1.metrics.nist.evaluated, 11);
  assert.equal(after.phase1.metrics.nist.coverage, 11/12);
  assert.equal(after.phase1.metrics.nist.current, .75);
  const restore = save('save-nist-assessment', find(after, 'nistPractices', practice.id), {
    current: 0, justification: practice.justification, assessmentEvidence: 'A revisão simulada confirmou ausência de critérios nos contratos da amostra.',
  });
  assert.equal((await editor.action(restore)).status, 200);
  assert.deepEqual((await editor.state()).phase1.metrics.nist, initial.phase1.metrics.nist);
});
