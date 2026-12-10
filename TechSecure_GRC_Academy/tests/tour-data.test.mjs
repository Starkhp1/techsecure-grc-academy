import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { Store } from '../src/store.mjs';
import { seedTour } from '../src/tour-state.mjs';
import { tourOrigin } from '../src/tour-content.mjs';
import { localRequest } from './transport.mjs';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(),'techsecure-tour-'));
  const app = createApp({dataDir:directory});
  t.after(async()=>{
    await app.close();
    rmSync(directory,{recursive:true,force:true});
  });
  const create = (username,first=false)=>createUser(app.store,
    { name:'Conta para testar o tour',username,password:'TesteTourAcademy123!' },first);
  const credentials = user=>{
    const session = createSession(app.store,user.id);
    return {
      Cookie:'academy_session='+session.token, 'X-CSRF-Token':session.csrf,
      Origin:'http://127.0.0.1:4387','Content-Type':'application/json',
    };
  };
  const owner = create('tour-teste',true);
  const headers = credentials(owner);
  return { app, directory, owner, headers, create, credentials };
}

// Como o app: estado + conteúdo do tour carregado ao abrir (/api/tour-content).
const state = async (app,headers) => ({ ...(await (await localRequest(app,'/api/state',{headers})).json()),
  ...(await (await localRequest(app,'/api/tour-content',{headers})).json()) });
const saved = (app,headers,payload)=>localRequest(app,'/api/action',{
  method:'POST',headers,body:JSON.stringify({action:'save-tour-progress',...payload}),
});
const fill = (text,values) => text.replace(/\{(\w+)\}/g,(_,key)=>{
  assert.ok(Object.hasOwn(values,key),key);
  return values[key];
});
const words = text=>text.trim().split(/\s+/).length;

test('O catálogo do tour tem seed idempotente e mantém etapas persistidas',async t=>{
  const { app, directory, owner, headers } = fixture(t);
  const original = await state(app,headers);
  seedTour(app.store);
  seedTour(app.store);
  assert.deepEqual((await state(app,headers)).tourSteps,original.tourSteps);
  assert.equal(app.store.one('SELECT count(*) AS n FROM tour_steps').n,original.tourSteps.length);
  assert.equal(app.store.one('SELECT count(*) AS n FROM tour_copy').n,1);
  app.store.run("UPDATE tour_steps SET data=json_set(data,'$.title','Postura simulada') WHERE id='dashboard-posture'");
  const reopened = new Store(directory);
  try {
    assert.equal(JSON.parse(reopened.one("SELECT data FROM tour_steps WHERE id='dashboard-posture'").data).title,'Postura simulada');
    assert.deepEqual(reopened.state(owner.id).risks,original.risks);
  } finally { reopened.close(); }
  const demo = { ...(await (await localRequest(app,'/demo/api/state')).json()), ...(await (await localRequest(app,'/demo/api/tour-content')).json()) };
  assert.equal(demo.tourSteps[0].title,'Postura simulada');
  assert.equal(demo.tourProgress,null);
  assert.equal(demo.tourCopy.origin,tourOrigin);
});

test('As cinco rotas usam textos neutros e exemplos extraídos dos registros',async t=>{
  const { app, owner, headers } = fixture(t);
  const initial = await state(app,headers);
  const {tourSteps,tourCopy,tourValues} = initial;
  assert.deepEqual(tourCopy.routes.map(route=>route.id),['full','risks','policy','audit','nist']);
  const terms = new Set(initial.phase1.catalog.glossary.map(term=>term.id));
  const ids = new Set();
  for (const step of tourSteps) {
    assert.equal(step.origin,tourOrigin,step.id);
    assert.ok(step.title && step.summary && step.example,step.id);
    assert.ok(!ids.has(step.id),step.id);
    ids.add(step.id);
    assert.ok(words(step.title)<=6,step.id);
    assert.equal(step.target===null,step.kind!=='step',step.id);
    assert.ok(!step.term || terms.has(step.term),step.id);
    const bubble = [step.title,step.summary,fill(step.example,tourValues)].join(' ');
    assert.ok(words(bubble)<=35,step.id+': '+bubble);
    assert.doesNotMatch([bubble,step.more].join(' '),/\b(?:entrevista|você|seu portfólio|explique ao|diga que)\b/i,step.id);
  }
  for (const project of ['risks','policy','audit','nist']) {
    const checkpoints = tourSteps.filter(step=>step.project===project);
    assert.equal(checkpoints[0].kind,'intro');
    assert.equal(checkpoints.at(-1).kind,'outro');
  }
  assert.equal(tourValues.riskLevel,'20 · Crítico');
  assert.equal(tourValues.riskCell,'P4 × I5');
  assert.deepEqual([tourValues.auditTotal,tourValues.conforming,tourValues.nonconforming,tourValues.notEvaluated,tourValues.rate],
    [12,2,9,1,'18,18%']);
  assert.deepEqual([tourValues.current,tourValues.target,tourValues.gap,tourValues.largest,tourValues.largestGap,tourValues.coverage],
    ['0,67','3,08','2,42','Respond','3,00','12/12']);

  const { store } = app;
  const risk = store.risk(owner.id,'R-02');
  store.saveRisk(owner.id,{...risk,probability:3},risk.revision);
  store.run("UPDATE grc_catalog SET data=json_set(data,'$.status','Conforme') WHERE owner_id=? AND type='audit-criterion' AND id='AUD-12'",owner.id);
  store.run("UPDATE grc_catalog SET data=json_set(data,'$.current',4) WHERE owner_id=? AND type='nist-practice' AND id='PR-01'",owner.id);
  const updated = (await state(app,headers)).tourValues;
  assert.equal(updated.riskLevel,'15 · Alto');
  assert.equal(updated.riskCell,'P3 × I5');
  assert.equal(updated.rate,'25,00%');
  assert.equal(updated.notEvaluated,0);
  assert.equal(updated.current,'0,92');
  assert.equal(updated.gap,'2,17');
  const changedRisk = store.risk(owner.id,'R-02');
  store.saveRisk(owner.id,{...changedRisk,probability:null,reportedScore:null},changedRisk.revision);
  const unassessed = (await state(app,headers)).tourValues;
  assert.equal(unassessed.riskLevel,'Não avaliado');
  assert.equal(unassessed.riskCell,'Não avaliado');
  const demo = await (await localRequest(app,'/demo/api/state')).json();
  assert.equal(demo.tourValues.riskLevel,'20 · Crítico');
  assert.equal(demo.tourValues.current,'0,67');
});

test('O progresso autentica a conta, valida etapas e grava apenas o estado do tour',async t=>{
  const { app, directory, owner, headers, create, credentials } = fixture(t);
  const other = create('tour-segunda-conta');
  const otherHeaders = credentials(other);
  const tables = ['risks','grc_catalog','grc_links','documents','change_log','plans','settings','audit_evidence'];
  const rows = ()=>Object.fromEntries(tables.map(table=>[table,app.store.all('SELECT * FROM '+table+' ORDER BY rowid')]));
  const before = rows();
  const progress = { route:'risks',stepId:'risks-colors',completed:false };
  assert.equal((await state(app,headers)).tourProgress,null);
  assert.equal((await saved(app,headers,{...progress,route:'audit'})).status,400);
  assert.equal((await saved(app,headers,{...progress,stepId:'inexistente'})).status,400);
  assert.equal((await saved(app,headers,{...progress,completed:'true'})).status,400);
  assert.equal((await saved(app,headers,{...progress,ownerId:other.id})).status,403);
  assert.equal((await saved(app,{...headers,'X-CSRF-Token':'falso'},progress)).status,403);
  assert.equal((await saved(app,{...headers,Cookie:''},progress)).status,401);

  const response = await saved(app,headers,progress);
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).tourProgress,progress);
  assert.deepEqual((await state(app,headers)).tourProgress,progress);
  assert.equal((await state(app,otherHeaders)).tourProgress,null);
  const demo = await localRequest(app,'/demo/api/action',{method:'POST',headers,body:JSON.stringify(progress)});
  assert.equal(demo.status,405);
  assert.equal((await (await localRequest(app,'/demo/api/state',{headers})).json()).tourProgress,null);

  const last = { route:'risks',stepId:'risks-outro',completed:true };
  assert.equal((await saved(app,headers,last)).status,200);
  assert.deepEqual(rows(),before);
  const reopened = new Store(directory);
  try {
    const row = reopened.one('SELECT route,step_id AS stepId,completed FROM tour_progress WHERE owner_id=?',owner.id);
    assert.deepEqual({...row,completed:Boolean(row.completed)},last);
  } finally { reopened.close(); }
});

test('Tour rápido: o progresso "quick" é aceito sem gravar, sem erro no servidor, e não apaga a retomada do tour completo',async t=>{
  const { app, headers } = fixture(t);
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(' '));
  t.after(() => { console.error = original; });
  const count = () => app.store.one('SELECT count(*) AS n FROM tour_progress').n;
  // Sem progresso salvo: o Tour rápido responde 200 e nada é gravado.
  const quick = await saved(app,headers,{ route:'quick',stepId:'dashboard-posture',completed:false });
  assert.equal(quick.status,200);
  assert.deepEqual(await quick.json(),{ tourProgress:null,ignored:true });
  assert.equal(count(),0);
  // Com o tour completo em andamento: o Tour rápido (inclusive concluído) não sobrescreve o ponto de retomada.
  const full = { route:'full',stepId:'risks-colors',completed:false };
  assert.equal((await saved(app,headers,full)).status,200);
  const finished = await saved(app,headers,{ route:'quick',stepId:'portfolio-files',completed:true });
  assert.equal(finished.status,200);
  assert.deepEqual((await finished.json()).tourProgress,full);
  assert.deepEqual((await state(app,headers)).tourProgress,full);
  assert.equal(count(),1);
  // A validação continua: passo fora do Tour rápido é recusado antes de qualquer gravação.
  assert.equal((await saved(app,headers,{ route:'quick',stepId:'risks-colors',completed:false })).status,400);
  assert.deepEqual(errors.filter(line => /Erro interno/.test(line)),[]);
});
