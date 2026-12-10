import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { readProjectProgress } from '../src/project-progress.mjs';
import { localRequest } from './transport.mjs';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-dashboard-'));
  assert.equal(path.dirname(directory), path.resolve(tmpdir()));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const account = (username, admin = false) => {
    const user = createUser(app.store, { username, name: 'Conta de teste ' + username, password: 'TesteDashboardGRC2026' }, admin);
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    const action = body => localRequest(app, '/api/action', { method: 'POST', headers: {
      origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json',
    }, body: JSON.stringify(body) });
    return { user, action, state: async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json(),
      grid: (type, id, key, previous, value) => action({ action: 'edit-grid-cell', type, id, key, previous, value, origin: 'Edição na planilha' }) };
  };
  return { store: app.store, account };
}

test('Dashboard conta dados salvos e muda a postura após editar risco, plano e auditoria', async t => {
  const { account } = fixture(t);
  const editor = account('dashboard-base', true);
  const first = await editor.state();
  const initial = first.dashboard;
  assert.equal(initial.projects.count, 4);
  assert.equal(initial.projects.withContent, 4);
  assert.ok(initial.projects.items.every(project=>project.elaborated && project.study.percent===0));
  assert.deepEqual(initial.policy, { count: 20, withContent: 20, revised: 0, proposed: 7 });
  assert.equal(initial.treatment.count, first.plans.length);
  assert.equal(initial.treatment.pending, 10);
  assert.deepEqual(initial.audit.controls, { count: 14, evaluated: 13 });
  assert.equal(initial.audit.results.evaluated, 11);
  assert.equal(initial.audit.results.rate.toFixed(2), '18.18');
  assert.deepEqual(initial.audit.categories, { 'A.5': 6, 'A.6': 0, 'A.7': 0, 'A.8': 3, none: 0 });
  assert.equal(initial.audit.findings, 9);
  assert.equal(initial.audit.actions.count, 9);
  assert.deepEqual(initial.actions, { count: 21, pending: 21, inProgress: 0, completed: 0, unknown: 0 });
  assert.deepEqual(initial.posture.risks.map(risk => risk.id), ['R-02', 'R-06', 'R-04']);
  assert.equal(initial.posture.urgentFinding.id, 'NC-01');
  assert.equal(first.phase1.metrics.nist.largestGap, 'RS');
  assert.deepEqual(initial.evolution, []);

  assert.equal((await editor.grid('risk', 'R-03', 'probability', 3, 5)).status, 200);
  assert.equal((await editor.grid('risk', 'R-03', 'impact', 4, 5)).status, 200);
  assert.equal((await editor.grid('treatment', first.plans[0].id, 'status', 'Pendente', 'Em andamento')).status, 200);
  assert.equal((await editor.grid('audit-criterion', 'AUD-04', 'status', 'Não conforme', 'Não avaliado')).status, 200);
  const after = (await editor.state()).dashboard;
  assert.equal(after.posture.risks[0].id, 'R-03');
  assert.equal(after.posture.risks[0].score, 25);
  assert.equal(after.posture.urgentFinding.id, 'NC-02');
  assert.equal(after.treatment.pending, 9);
  assert.equal(after.treatment.inProgress, 1);
  assert.equal(after.audit.controls.evaluated, 12);
  assert.equal(after.audit.results.evaluated, 10);
  assert.equal(after.audit.results.rate, 20);
  assert.equal(after.audit.results.nonconforming, 8);
  assert.equal(after.audit.categories['A.8'], 2);
  assert.equal(after.audit.findings, 8);
  assert.deepEqual(after.evolution, []);
});

test('Estudo pessoal conta só marcações explícitas e deduplica materiais compartilhados', async t => {
  const { store, account } = fixture(t);
  const editor = account('progresso-conteudo',true);
  const other = account('progresso-outra-conta');
  const current = async () => (await editor.state()).dashboard.projects;
  const initial = await current();
  const historical = store.one("SELECT data FROM documents WHERE owner_id=? AND kind='project1-final'",editor.user.id);
  assert.ok(historical);
  assert.deepEqual(initial.items.map(item=>[item.id,item.elaborated,item.study.percent,item.historicalValidation]),
    [['project1',true,0,true],['policy',true,0,false],['audit',true,0,false],['nist',true,0,false]]);
  assert.equal(initial.study.studied,0);
  const mark = async (kind,id,field,value)=>{
    const result = await editor.action({ action:'set-study-progress',kind,id,field,value });
    assert.equal(result.status,200);
  };
  await mark('interview','INT-06','favorite',true);
  assert.deepEqual(await current(),initial);
  await mark('glossary','mfa','studied',true);
  let progress = await current();
  assert.deepEqual(progress.items.map(item=>item.study.studied),[1,1,1,1]);
  assert.equal(progress.study.studied,1);
  assert.ok(progress.study.percent>0);
  await mark('activity','DIA-05-lacuna-em-resposta','studied',true);
  progress = await current();
  assert.deepEqual(progress.items.map(item=>item.study.studied),[1,1,1,2]);
  await mark('interview','INT-06','studied',true);
  progress = await current();
  assert.deepEqual(progress.items.map(item=>item.study.studied),[1,2,2,2]);
  assert.equal(progress.study.studied,3);
  assert.equal((await other.state()).dashboard.projects.study.percent,0);
  await mark('glossary','mfa','studied',false);
  await mark('activity','DIA-05-lacuna-em-resposta','studied',false);
  await mark('interview','INT-06','studied',false);
  assert.deepEqual(await current(),initial);
  assert.deepEqual(store.one("SELECT data FROM documents WHERE owner_id=? AND kind='project1-final'",editor.user.id),historical);
});

test('Completude e verificação de evidência refletem apenas seus próprios registros', async t => {
  const { account } = fixture(t);
  const editor = account('progresso-acoes',true);
  const initial = await editor.state();
  const byId = (state,id)=>state.dashboard.projects.items.find(item=>item.id===id);
  assert.deepEqual(byId(initial,'audit').actions,{pending:9,inProgress:0,completed:0,verified:0});
  const modified = structuredClone(initial);
  modified.phase1.catalog.auditFindings.pop();
  assert.equal(readProjectProgress(modified).items.find(item=>item.id==='audit').elaborated,false);
  assert.equal((await editor.grid('action','AC-AUD-04','closingEvidence',null,'Registro simulado de encerramento.')).status,200);
  assert.equal((await editor.grid('action','AC-AUD-04','status','Pendente','Concluído mediante registro')).status,200);
  const saved = await editor.state();
  assert.deepEqual(byId(saved,'audit').actions,{pending:8,inProgress:0,completed:1,verified:0});
  const action = saved.phase1.catalog.auditActions.find(item=>item.id==='AC-AUD-04');
  action.evidenceVerified = true;
  assert.deepEqual(readProjectProgress(saved).items.find(item=>item.id==='audit').actions,
    {pending:8,inProgress:0,completed:1,verified:1});
  assert.equal(byId(await editor.state(),'audit').actions.verified,0);
});

test('Evolução usa transições da própria conta, com data local e além da lista de atividades recentes', async t => {
  const { store, account } = fixture(t);
  const editor = account('dashboard-historico', true);
  const other = account('dashboard-outro');
  const state = await editor.state();
  const action = state.phase1.catalog.nistActions.find(item => item.id === 'AN-MFA');
  assert.equal((await editor.action({ action: 'save-nist-action', id: action.id, revision: 0,
    data: { ...action, status: 'Em andamento' } })).status, 200);
  const auditId = 'AC-AUD-04';
  assert.equal((await editor.grid('action', auditId, 'closingEvidence', null, 'Registro simulado de encerramento.')).status, 200);
  assert.equal((await editor.grid('action', auditId, 'status', 'Pendente', 'Concluído mediante registro')).status, 200);
  assert.equal((await editor.grid('action', auditId, 'status', 'Concluído mediante registro', 'Pendente')).status, 200);
  assert.equal((await other.grid('action', auditId, 'status', 'Pendente', 'Em andamento')).status, 200);
  const { id: owner } = editor.user;
  store.transaction(() => {
    store.run("UPDATE change_log SET created_at=? WHERE owner_id=?", '2026-11-23T00:00:00.000Z', owner);
    store.run("UPDATE change_log SET created_at=? WHERE owner_id=? AND entity=?", '2026-11-24T01:30:00.000Z', owner, action.id);
    store.run("UPDATE change_log SET created_at=? WHERE owner_id=? AND entity=? AND json_extract(after_data,'$.value')=?",
      '2026-11-24T02:45:00.000Z', owner, auditId, 'Concluído mediante registro');
    store.run("UPDATE change_log SET created_at=? WHERE owner_id=? AND entity=? AND json_extract(after_data,'$.value')=?",
      '2026-11-24T13:00:00.000Z', owner, auditId, 'Pendente');
    for (let index = 0; index < 502; index++) store.log(owner, 'R-03', 'Registro de teste', null, { index });
    store.run("UPDATE change_log SET created_at=? WHERE owner_id=? AND action='Registro de teste'", '2026-11-25T12:00:00.000Z', owner);
  });
  const after = await editor.state();
  // Os 502 registros de teste estão no mesmo minuto: formam um único lote, que vem inteiro no estado (nunca cortado).
  assert.equal(after.changes.length, 502);
  assert.ok(after.changes.every(change => change.entity === 'R-03' && !('before' in change) && !('after' in change)));
  assert.equal(after.changesTotal, store.one('SELECT COUNT(*) AS n FROM change_log WHERE owner_id=?', owner).n);
  assert.deepEqual(after.dashboard.evolution.map(({ day, pending, inProgress, completed, events }) =>
    [day, pending, inProgress, completed, events.map(event => event.id)]),
  [['2026-11-23', 0, 1, 1, ['AN-MFA', 'AC-AUD-04']], ['2026-11-24', 1, 0, 0, ['AC-AUD-04']]]);
  assert.equal(after.dashboard.evolution[0].events[0].source, 'nistActions');
  assert.equal(after.dashboard.evolution[0].events[1].source, 'auditActions');
  assert.deepEqual(after.phase1.metrics, state.phase1.metrics);
  assert.equal((await other.state()).dashboard.evolution.flatMap(day => day.events).length, 1);
});
