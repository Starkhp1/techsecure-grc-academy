// Fase 4 · bloco 4D: rastreabilidade completa com vínculos sugeridos (MELHORIAS 3.3), ações relacionadas sem
// sincronização (3.4) e alertas automáticos de coerência (3.5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { divergentActionWarnings, relatedActionGroup, riskChainIds, traceGaps, traceSuggestionPreview, traceSuggestions } from '../src/trace-links.mjs';
import { renderPortfolioTraceability } from '../web/portfolio.js';
import { renderRelatedActions } from '../web/related-actions.js';
import { coherenceAlerts, renderCoherenceNotes } from '../web/coherence-notes.js';
import { renderAuditProject } from '../web/audit-project.js';
import { todoItems } from '../web/dashboard.js';
import { localRequest } from './transport.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;
const clone = value => JSON.parse(JSON.stringify(value));
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const auditHelpers = { metrics: () => '', table: () => '', legacy: () => '', heading: (...parts) => parts.join(' ') };

function fixture(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-4d-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-4d', password: 'senha-local-teste-4d' }, true);
  const session = createSession(app.store, user.id);
  const cookie = `academy_session=${session.token}`;
  const post = body => localRequest(app, '/api/action', { method: 'POST', headers: {
    origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const state = async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json();
  return { app, user, session, post, state };
}

test('3.3 · sugestões pelo tema e pelo controle: R-01 → AUD-03, R-04 → GV-01, R-05 → AN-RESTAURACAO; R-09 explicado', () => {
  const state = publicDataset();
  const before = JSON.stringify(state);
  const all = state.risks.map(risk => [risk.id, traceSuggestions(state, risk.id).map(item => `${item.toType}:${item.toId}:${item.relation}`)]);
  assert.deepEqual(Object.fromEntries(all.filter(([, list]) => list.length)), {
    'R-01': ['audit-criterion:AUD-03:evaluated-by'],
    'R-04': ['nist-practice:GV-01:related-practice'],
    'R-05': ['action:AN-RESTAURACAO:related-action'],
  });
  assert.match(traceSuggestions(state, 'R-01')[0].reason, /AUD-03 testa o A\.5\.18/);
  assert.match(traceSuggestions(state, 'R-04')[0].reason, /contexto NIST do R-04.*AN-CLASSIFICACAO/);
  // Prévia: o que viria junto com a aprovação do AUD-03 para o R-01.
  assert.deepEqual(traceSuggestionPreview(state, 'R-01'), { audit: ['AUD-03'], findings: ['NC-02'], practices: ['PR-01'], actions: ['AC-AUD-03', 'AN-REVOGACAO'] });
  // R-09: nenhuma prática da amostra NIST trata conscientização; a lacuna é explicada, sem sugestão inventada.
  assert.deepEqual(traceSuggestions(state, 'R-09'), []);
  assert.deepEqual(traceGaps(state, 'R-09'), { audit: null, findings: 'Sem constatação: AUD-08 ficou Conforme.',
    practices: 'Nenhuma das práticas da amostra NIST corresponde a este tema.', actions: 'Sem ação corretiva: AUD-08 ficou Conforme.' });
  assert.equal(traceGaps(state, 'R-05').findings, 'Sem constatação: AUD-12 aguarda avaliação.');
  assert.equal(JSON.stringify(state), before);
});

test('3.3 · mapa com os 10 riscos; sugestões e botão de aprovação só no modo Privado', () => {
  const reference = publicDataset();
  const publicHtml = renderPortfolioTraceability(reference);
  assert.equal((publicHtml.match(/data-portfolio-chain="/g) ?? []).length, 10);
  assert.doesNotMatch(publicHtml, /Aprovar vínculo|portfolio-suggestion-tag/);
  assert.match(publicHtml, /Nenhum critério da amostra de auditoria avalia este risco/);
  assert.match(publicHtml, /Sem constatação: AUD-08 ficou Conforme/);
  for (const id of ['R-02', 'R-03', 'R-06']) assert.match(publicHtml, new RegExp(`data-tour-target="trace-${id}"`));
  const privateHtml = renderPortfolioTraceability({ ...reference, readOnly: false });
  assert.equal((privateHtml.match(/data-action="approve-trace-link"/g) ?? []).length, 3);
  assert.match(privateHtml, /3 sugestões/);
  assert.match(privateHtml, /data-risk="R-01" data-type="audit-criterion" data-id="AUD-03"/);
  assert.match(privateHtml, /Com a aprovação/);
  const trace = todoItems({ ...reference, readOnly: false }).find(item => item.key === 'trace');
  assert.deepEqual([trace.count, trace.ids, trace.href], [3, ['R-01', 'R-04', 'R-05'], '#/portfolio']);
});

test('3.3 · aprovação no servidor: só sugestões atuais, gravação aditiva e registro no histórico', async t => {
  const { app, user, post, state } = fixture(t);
  const before = await state();
  const linkCount = before.phase1.links.length;
  const send = body => post({ action: 'approve-trace-link', ...body });
  assert.equal((await send({ riskId: 'R-02', toType: 'audit-criterion', toId: 'AUD-01' })).status, 409);
  assert.equal((await send({ riskId: 'R-01', toType: 'audit-criterion' })).status, 400);
  assert.equal((await send({ riskId: 'R-99', toType: 'audit-criterion', toId: 'AUD-03' })).status, 404);
  const approved = await send({ riskId: 'R-01', toType: 'audit-criterion', toId: 'AUD-03' });
  assert.equal(approved.status, 200);
  assert.match((await approved.json()).message, /R-01 → AUD-03/);
  const after = await state();
  assert.equal(after.phase1.links.length, linkCount + 1);
  assert.ok(after.phase1.links.some(link => link.fromId === 'R-01' && link.toId === 'AUD-03' && link.relation === 'evaluated-by'));
  // Nada além do vínculo novo muda: catálogo, riscos e números continuam iguais.
  assert.deepEqual(after.phase1.catalog, before.phase1.catalog);
  assert.deepEqual(after.risks, before.risks);
  assert.deepEqual(after.phase1.metrics, before.phase1.metrics);
  assert.deepEqual(after.dashboard.posture, before.dashboard.posture);
  const chain = riskChainIds(after, 'R-01');
  assert.deepEqual([chain.audit, chain.findings, chain.practices, chain.actions], [['AUD-03'], ['NC-02'], ['PR-01'], ['AC-AUD-03', 'AN-REVOGACAO']]);
  assert.deepEqual(traceSuggestions(after, 'R-01'), []);
  const log = app.store.all('SELECT entity, action, after_data FROM change_log WHERE owner_id=? AND action=?', user.id, 'Vínculo sugerido aprovado');
  assert.equal(log.length, 1);
  assert.equal(log[0].entity, 'R-01');
  assert.match(log[0].after_data, /AUD-03/);
  assert.equal((await send({ riskId: 'R-01', toType: 'audit-criterion', toId: 'AUD-03' })).status, 409);
  // O modo Público não aceita ações.
  const demo = await localRequest(app, '/demo/api/action', { method: 'POST', headers: { origin: 'http://127.0.0.1:4387', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'approve-trace-link', riskId: 'R-04', toType: 'nist-practice', toId: 'GV-01' }) });
  assert.ok(demo.status >= 400);
});

test('3.4 · ação relacionada: MFA no plano do R-02, na AC-AUD-04 e na AN-MFA, com aviso de divergência sem sincronizar', () => {
  const state = publicDataset();
  const group = relatedActionGroup(state, 'action', 'AC-AUD-04');
  assert.deepEqual([group.same.map(item => item.id), group.plans.map(item => item.riskId), group.warnings], [['AN-MFA'], ['R-02'], []]);
  assert.deepEqual(relatedActionGroup(state, 'action', 'AN-MFA').same.map(item => item.id), ['AC-AUD-04']);
  const plan = state.plans.find(item => item.riskId === 'R-02');
  assert.deepEqual(relatedActionGroup(state, 'plan', plan.id).same.map(item => item.id), ['AC-AUD-04', 'AN-MFA']);
  assert.deepEqual(divergentActionWarnings(state), []);

  const changed = clone(state);
  changed.phase1.catalog.nistActions.find(item => item.id === 'AN-MFA').status = 'Em andamento';
  changed.plans.find(item => item.riskId === 'R-02').status = 'Concluído';
  const snapshot = JSON.stringify(changed);
  const warnings = divergentActionWarnings(changed).map(item => item.text);
  assert.deepEqual(warnings, [
    'A mesma ação está com situações diferentes: AC-AUD-04 (Pendente), AN-MFA (Em andamento).',
    'O plano do R-02 está Concluído, mas AC-AUD-04 (Pendente), AN-MFA (Em andamento) seguem em aberto.',
  ]);
  assert.equal(JSON.stringify(changed), snapshot);
  const card = renderRelatedActions(changed, 'action', 'AC-AUD-04');
  assert.match(card, /Ações relacionadas/);
  assert.match(card, /Mesma ação em outro projeto/);
  assert.match(card, /href="#\/nist\/AN-MFA"/);
  assert.match(card, /Plano do R-02/);
  assert.match(card, /Situações diferentes\./);
  assert.match(card, /Os status não são sincronizados/);
  const page = renderAuditProject(changed, { name: 'audit', id: 'AC-AUD-04', query: new URLSearchParams() }, auditHelpers);
  assert.match(page, /Ações relacionadas/);
  const todo = todoItems({ ...changed, readOnly: false }).find(item => item.key === 'related');
  assert.deepEqual([todo.count, todo.href], [2, '#/audit/AC-AUD-04']);
  // Ação sem par em outro projeto nem risco ligado não ganha cartão.
  assert.equal(renderRelatedActions(state, 'action', 'AN-MATRIZ'), '');
});

test('3.5 · alerta automático: critério Conforme com risco Alto ou prática NIST inicial', () => {
  const state = publicDataset();
  const alerts = coherenceAlerts(state);
  assert.deepEqual(alerts.map(item => [item.criterion, item.risks, item.practices, item.explained]),
    [['AUD-08', ['R-09'], [], true], ['AUD-10', ['R-10'], ['DE-01'], true]]);
  assert.equal(todoItems({ ...state, readOnly: false }).find(item => item.key === 'coherence').count, 0);
  const changed = clone(state);
  changed.phase1.catalog.auditCriteria.find(item => item.id === 'AUD-05').status = 'Conforme';
  const alert = coherenceAlerts(changed).find(item => item.criterion === 'AUD-05');
  assert.deepEqual([alert.risks, alert.practices, alert.explained], [['R-07'], ['PR-02'], false]);
  assert.match(alert.text, /^O AUD-05 \(.+\) ficou Conforme, avaliando o A\.8\.8, mas o R-07 está com nível Alto \(12\/25\) e a prática NIST PR-02 está no nível 1 de 4\./);
  for (const id of ['AUD-05', 'R-07', 'PR-02', 'A.8.8']) assert.match(renderCoherenceNotes(changed, id, escape), /Possível inconsistência\./);
  assert.match(renderCoherenceNotes(changed, 'R-09', escape), /Coerência entre projetos\./);
  const todo = todoItems({ ...changed, readOnly: false }).find(item => item.key === 'coherence');
  assert.deepEqual([todo.count, todo.ids, todo.href], [1, ['AUD-05'], '#/audit/AUD-05']);
});

test('No navegador: aprovar R-01 → AUD-03 no mapa, ver a cadeia na ficha do risco e o cartão de ações relacionadas', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { app, session, state } = fixture(t);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'academy_session', value: session.token, url }]);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url + '/#/portfolio');
    const row = page.locator('tr[data-portfolio-chain="R-01"]');
    await row.waitFor();
    await row.locator('[data-action="approve-trace-link"][data-id="AUD-03"]').click();
    const dialog = page.locator('[role="dialog"]');
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /AUD-03 testa o A\.5\.18/);
    await dialog.locator('[data-action="confirm-trace-link"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-action="approve-trace-link"][data-id="AUD-03"]'));
    assert.match(await row.innerText(), /AUD-03[\s\S]*NC-02/);
    assert.ok((await state()).phase1.links.some(link => link.fromId === 'R-01' && link.toId === 'AUD-03'));
    await page.goto(url + '/#/risk/R-01');
    await page.locator('.risk-relations').waitFor();
    assert.match(await page.locator('.risk-relations').innerText(), /AUD-03/);
    await page.goto(url + '/#/audit/AC-AUD-04');
    await page.locator('.related-actions').waitFor();
    assert.match(await page.locator('.related-actions').innerText(), /AN-MFA[\s\S]*Plano do R-02/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
