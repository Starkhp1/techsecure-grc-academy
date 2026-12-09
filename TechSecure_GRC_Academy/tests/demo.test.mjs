import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createGuidedTour, tourStepsFor, tourStepText } from '../web/tour.js';
import { demoState } from '../src/demo-state.mjs';
import { isDemoAction, isDemoForm, isDemoRoute } from '../web/demo.js';
import { localRequest } from './transport.mjs';

test('Demonstração pública isolada, com quatro projetos e API sem escrita', async t => {
  const app = createApp({ dataDir: mkdtempSync(path.join(tmpdir(), 'techsecure-demo-')) });
  t.after(() => app.store.close());
  const setup = await localRequest(app, '/api/setup', {
    method: 'POST', headers: { Origin: 'http://127.0.0.1:4387', 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Pessoa Privada Demo QA', username: 'login-privado-demo', password: 'SenhaTeste12345' }),
  });
  const cookie = setup.headers.get('Set-Cookie').split(';')[0];
  const headers = { Cookie: cookie };
  const privateData = await (await localRequest(app, '/api/state', { headers })).json();
  const before = JSON.stringify(app.store.all('SELECT data FROM risks'));
  const response = await localRequest(app, '/demo/api/state', { headers });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Set-Cookie'), undefined);
  const payload = await response.text();
  assert.equal(payload, await (await localRequest(app, '/demo/api/state')).text());
  for (const value of ['Pessoa Privada Demo QA', 'login-privado-demo', privateData.csrf, privateData.user.id,
    cookie.split('=')[1], 'password_hash', 'sessionId', 'apiKey', 'ownerId', '.data/academy.sqlite']) {
    assert.ok(!payload.includes(value), value);
  }
  const state = JSON.parse(payload);
  assert.equal(state.readOnly, true);
  assert.equal(state.dashboard.projects.withContent, 4);
  assert.equal(state.dashboard.projects.study,null);
  assert.ok(state.dashboard.projects.items.every(item=>item.elaborated && item.study===null && !item.historicalValidation));
  assert.equal(state.risks.find(risk => risk.id === 'R-02').probability, 4);
  assert.equal(state.phase1.catalog.policySections.length, 20);
  assert.equal(state.phase1.metrics.audit.evaluated, 11);
  assert.equal(state.phase1.metrics.nist.largestGap, 'RS');
  assert.ok(state.phase1.catalog.auditActions.every(action => action.status === 'Pendente'));
  assert.ok(state.phase1.catalog.nistActions.every(action => action.status === 'Pendente'));
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal((await localRequest(app, '/demo/api/action', { headers, method })).status, 405);
  }
  assert.equal((await localRequest(app, '/demo/api/audit/evidence/privada', { headers })).status, 404);
  assert.equal(JSON.stringify(app.store.all('SELECT data FROM risks')), before);
  const html = await (await localRequest(app, '/demo')).text();
  assert.match(html, /Meu Portfólio GRC.*TechSecure/);
  assert.match(html, /property="og:title"/);
  assert.ok(isDemoRoute('portfolio'));
  assert.ok(!isDemoRoute('settings'));
  assert.ok(!isDemoAction('assess-residual'));
  assert.ok(!isDemoAction('reassess-nist-practice'));
  assert.ok(!isDemoAction('remove-risk'));
  assert.ok(!isDemoForm('risk'));
  assert.ok(isDemoForm('export-file'));
});

test('Cada percurso pode avançar, voltar, ser pulado, retomado e reiniciado', () => {
  for (const {id} of demoState().tourCopy.routes) {
    const state = demoState();
    const steps = tourStepsFor(state,id);
    let hash = '#/portfolio';
    const tour = createGuidedTour({getState:()=>state,getHash:()=>hash,navigate:next=>hash=next,
      repaint(){},saveProgress:progress=>state.tourProgress=progress});
    tour.handle('tour-start');
    tour.handle('choose',id);
    assert.equal(hash,steps[0].route);
    assert.equal(state.tourProgress.stepId,steps[0].id);
    tour.handle('next');
    assert.equal(hash,steps[1].route);
    tour.handle('previous');
    assert.equal(state.tourProgress.stepId,steps[0].id);
    tour.handle('next');
    tour.handle('skip');
    assert.equal(tour.active,false);
    assert.equal(hash,'#/portfolio');
    tour.handle('tour-start');
    tour.handle('resume');
    assert.equal(state.tourProgress.stepId,steps[1].id);
    tour.handle('restart');
    assert.equal(state.tourProgress.stepId,steps[0].id);
    for (const step of steps) {
      assert.equal(state.tourProgress.stepId,step.id);
      tour.handle('next');
    }
    assert.equal(tour.active,false);
    assert.equal(state.tourProgress.completed,true);
  }
});

test('Bolhas têm texto breve, dados do estado e links para o glossário existente', () => {
  const state = demoState();
  const {tourSteps,tourValues} = state;
  assert.deepEqual([tourValues.riskLevel,tourValues.auditTotal,tourValues.conforming,tourValues.nonconforming,
    tourValues.notEvaluated,tourValues.rate,tourValues.current,tourValues.target,tourValues.gap,tourValues.largest,tourValues.largestGap]
    .map(String),['20 · Crítico','12','2','9','1','18,18%','0,67','3,08','2,42','Respond','3,00']);
  for (const step of tourSteps) {
    assert.ok(step.title&&step.summary&&step.example&&(step.more||step.term),step.id);
    const {title,summary,example} = tourStepText(state,step);
    const words = text=>text.trim().split(/\s+/).length;
    assert.ok(words(title)<=6,step.id);
    assert.ok(words([title,summary,example].join(' '))<=35,step.id);
    assert.ok(step.kind!=='step'||step.target,step.id);
    if (step.term) assert.ok(state.phase1.catalog.glossary.some(item=>item.id===step.term),step.id);
    assert.doesNotMatch([title,summary,example,step.more].join(' '),/como apresentar este projeto em uma entrevista|(?:explique|descreva) como você/i,step.id);
  }
});
