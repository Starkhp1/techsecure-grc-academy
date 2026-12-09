// Fase 4 · bloco 4E: revogação append-only e vínculos aprovados no site público (ajustes do 4D), evolução semanal
// dos indicadores (MELHORIAS 4.3), estudo ligado aos projetos (4.4 a 4.6) e conteúdo da Fase 4 na busca, no
// glossário e nas exportações (PLANO 4.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { demoState } from '../src/demo-state.mjs';
import { applyApprovedLinks, riskChainIds, traceSuggestions } from '../src/trace-links.mjs';
import { localApprovals, readPublicLinks, writePublicLinks } from '../src/public-links.mjs';
import { weeklyIndicators, weekStart } from '../src/indicator-snapshots.mjs';
import { conceptUses, interviewExamples, nextConcept, projectOfRoute, projectStudy } from '../src/study-links.mjs';
import { renderPortfolioTraceability } from '../web/portfolio.js';
import { renderDashboard } from '../web/dashboard.js';
import { renderStudyCenter } from '../web/study.js';
import { renderInterviews } from '../web/interviews.js';
import { matchSearchRecords } from '../web/interactions.js';
import { buildExportData } from '../web/export-data.js';
import { buildReport } from '../web/export-report.js';
import { localRequest } from './transport.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;
const heading = (...parts) => parts.join(' ');
const field = (label, name, value) => `<input name="${name}" value="${value ?? ''}" aria-label="${label}">`;
const select = (label, name) => `<select name="${name}" aria-label="${label}"></select>`;
const tabs = items => items.map(([, label]) => label).join(' ');
const dashboardHelpers = { heading, chart: () => '', icon: () => '', date: value => String(value) };

function fixture(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-4e-'));
  let app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-4e', password: 'senha-local-teste-4e' }, true);
  const session = createSession(app.store, user.id);
  const cookie = `academy_session=${session.token}`;
  const headers = () => ({ origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' });
  const post = body => localRequest(app, '/api/action', { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  const state = async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json();
  const reopen = async () => { await app.close(); app = createApp({ dataDir, port: 0 }); return app; };
  return { get app() { return app; }, dataDir, user, session, post, state, reopen };
}

const link = (riskId, toType, toId) => ({ riskId, toType, toId });

test('Revogação append-only: o vínculo deixa de valer, nada é apagado e a sugestão volta', async t => {
  const env = fixture(t);
  const send = (action, body) => env.post({ action, ...body });
  assert.equal((await send('revoke-trace-link', link('R-01', 'audit-criterion', 'AUD-03'))).status, 409);
  assert.equal((await send('approve-trace-link', link('R-01', 'audit-criterion', 'AUD-03'))).status, 200);
  const approved = await env.state();
  assert.deepEqual(riskChainIds(approved, 'R-01').audit, ['AUD-03']);
  assert.deepEqual(approved.phase1.traceApprovals.map(item => `${item.riskId}>${item.toId}`), ['R-01>AUD-03']);
  // Vínculo da referência não é revogável.
  assert.equal((await send('revoke-trace-link', link('R-02', 'audit-criterion', 'AUD-04'))).status, 409);
  const revoked = await send('revoke-trace-link', link('R-01', 'audit-criterion', 'AUD-03'));
  assert.equal(revoked.status, 200);
  assert.match((await revoked.json()).message, /continua no histórico/);
  const after = await env.state();
  assert.deepEqual(riskChainIds(after, 'R-01').audit, []);
  assert.deepEqual(after.phase1.traceApprovals, []);
  assert.deepEqual(traceSuggestions(after, 'R-01').map(item => item.toId), ['AUD-03']);
  assert.equal(after.phase1.links.length, approved.phase1.links.length - 1);
  const store = env.app.store;
  assert.equal(store.one("SELECT count(*) AS n FROM grc_links WHERE owner_id=? AND from_id='R-01' AND to_id='AUD-03'", env.user.id).n, 1);
  assert.deepEqual(store.all('SELECT kind FROM trace_link_events WHERE owner_id=? ORDER BY rowid', env.user.id).map(row => row.kind), ['aprovado', 'revogado']);
  assert.deepEqual(store.all("SELECT action FROM change_log WHERE owner_id=? AND entity='R-01' AND action LIKE 'Vínculo%' ORDER BY rowid", env.user.id).map(row => row.action),
    ['Vínculo sugerido aprovado', 'Vínculo aprovado revogado']);
  assert.equal((await send('revoke-trace-link', link('R-01', 'audit-criterion', 'AUD-03'))).status, 409);
  // Nova aprovação depois da revogação: mais um evento, o vínculo volta a valer.
  assert.equal((await send('approve-trace-link', link('R-01', 'audit-criterion', 'AUD-03'))).status, 200);
  assert.deepEqual(riskChainIds(await env.state(), 'R-01').audit, ['AUD-03']);
  assert.equal(store.one('SELECT count(*) AS n FROM trace_link_events WHERE owner_id=?', env.user.id).n, 3);
  // A métrica e a postura não mudam com aprovação nem revogação.
  assert.deepEqual(after.phase1.metrics, approved.phase1.metrics);
  assert.deepEqual(after.dashboard.posture, approved.dashboard.posture);
});

test('Aprovações feitas no 4D (só no histórico) viram eventos na migração e podem ser revogadas', async t => {
  const env = fixture(t);
  const owner = env.user.id;
  let store = env.app.store;
  store.run("INSERT INTO grc_links(owner_id, from_type, from_id, to_type, to_id, relation) VALUES (?, 'risk', 'R-04', 'nist-practice', 'GV-01', 'related-practice')", owner);
  store.log(owner, 'R-04', 'Vínculo sugerido aprovado', null, { risco: 'R-04', item: 'GV-01', tipo: 'nist-practice', relacao: 'related-practice', motivo: 'teste' });
  store.run("DELETE FROM app_migrations WHERE id = 'grc-trace-events-v1'");
  store.db.exec('DROP TABLE trace_link_events');
  store = (await env.reopen()).store;
  const events = store.all('SELECT id, kind, risk_id FROM trace_link_events WHERE owner_id=?', owner);
  assert.equal(events.length, 1);
  assert.match(events[0].id, /^historico-/);
  const state = store.state(owner);
  assert.deepEqual(state.phase1.traceApprovals.map(item => `${item.riskId}>${item.toId}`), ['R-04>GV-01']);
  assert.deepEqual(localApprovals(env.dataDir).map(item => `${item.riskId}>${item.toId}`), ['R-04>GV-01']);
});

test('Site público: só vínculos aprovados e ainda vigentes, validados contra as sugestões da referência', async t => {
  const env = fixture(t);
  const file = path.join(env.dataDir, 'public-links-teste.json');
  assert.deepEqual(localApprovals(path.join(env.dataDir, 'nao-existe')), null);
  await env.post({ action: 'approve-trace-link', ...link('R-01', 'audit-criterion', 'AUD-03') });
  await env.post({ action: 'approve-trace-link', ...link('R-05', 'action', 'AN-RESTAURACAO') });
  await env.post({ action: 'revoke-trace-link', ...link('R-05', 'action', 'AN-RESTAURACAO') });
  const approvals = localApprovals(env.dataDir);
  assert.deepEqual(approvals.map(item => `${item.riskId}>${item.toType}>${item.toId}>${item.relation}`), ['R-01>audit-criterion>AUD-03>evaluated-by']);
  assert.match(approvals[0].approvedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(writePublicLinks(approvals, file), true);
  assert.equal(writePublicLinks(approvals, file), false);
  const listed = readPublicLinks(file);
  // Um item que não é sugestão válida na referência fica fora, mesmo se constar do arquivo.
  const { state, applied, skipped } = applyApprovedLinks(demoState(), [...listed, { riskId: 'R-02', toType: 'audit-criterion', toId: 'AUD-01', relation: 'evaluated-by', approvedAt: '2026-12-10' }]);
  assert.deepEqual(applied.map(item => item.toId), ['AUD-03']);
  assert.deepEqual(skipped.map(item => item.toId), ['AUD-01']);
  assert.deepEqual(riskChainIds(state, 'R-01').audit, ['AUD-03']);
  assert.deepEqual(riskChainIds(state, 'R-05').actions, []);
  assert.deepEqual(riskChainIds(state, 'R-04').practices, []);
  const html = renderPortfolioTraceability(state);
  assert.match(html, /Vínculo aprovado/);
  assert.doesNotMatch(html, /Revogar vínculo|Aprovar vínculo/);
  // O arquivo versionado é válido e é o que o dataset público usa.
  assert.deepEqual(publicDataset().phase1.traceApprovals.map(item => item.toId), readPublicLinks().map(item => item.toId));
});

test('4.3 · retrato dos indicadores: só grava quando muda, nunca sobrescreve, e o Dashboard mostra a série semanal', async t => {
  const env = fixture(t);
  const count = () => env.app.store.one('SELECT count(*) AS n FROM indicator_snapshots WHERE owner_id=?', env.user.id).n;
  const first = await env.state();
  assert.equal(count(), 1);
  await env.state();
  assert.equal(count(), 1);
  const [week] = first.dashboard.weekly;
  assert.deepEqual([week.risks.critical, week.risks.high, week.actions.pending, week.auditRate, week.nist.current, week.nist.target, week.nist.gap],
    [1, 9, 21, 18.18, 0.67, 3.08, 2.42]);
  const edited = await env.post({ action: 'edit-grid-cell', type: 'action', id: 'AN-MFA', key: 'status', previous: 'Pendente', value: 'Em andamento', origin: 'Edição na planilha' });
  assert.equal(edited.status, 200);
  const second = await env.state();
  assert.equal(count(), 2);
  assert.equal(second.dashboard.weekly.length, 1);
  assert.equal(second.dashboard.weekly[0].actions.inProgress, 1);
  const rows = env.app.store.all('SELECT data FROM indicator_snapshots WHERE owner_id=? ORDER BY sequence', env.user.id);
  assert.equal(JSON.parse(rows[0].data).actions.inProgress, 0);
  const html = renderDashboard(second, dashboardHelpers);
  assert.match(html, /Evolução semanal dos indicadores/);
  assert.match(html, /Ações concluídas 0/);
  assert.doesNotMatch(renderDashboard(publicDataset(), dashboardHelpers), /Evolução semanal/);
  // Semana de segunda a domingo, no horário de Brasília; vale o último retrato da semana.
  assert.equal(weekStart('2026-12-07T02:30:00.000Z'), '2026-11-30');
  assert.equal(weekStart('2026-12-07T12:00:00.000Z'), '2026-12-07');
  const series = weeklyIndicators([
    { createdAt: '2026-12-01T12:00:00.000Z', data: { auditRate: 1 } }, { createdAt: '2026-12-03T12:00:00.000Z', data: { auditRate: 2 } },
    { createdAt: '2026-12-08T12:00:00.000Z', data: { auditRate: 3 } },
  ]);
  assert.deepEqual(series.map(item => [item.week, item.auditRate]), [['2026-11-30', 2], ['2026-12-07', 3]]);
});

test('4.4 a 4.6 · conceito mostra onde aparece, entrevista aponta o exemplo e a Central sugere o próximo conceito', async t => {
  const env = fixture(t);
  const state = await env.state();
  const glossary = new Map(state.phase1.catalog.glossary.map(item => [item.id, item]));
  assert.equal(glossary.size, 71);
  for (const id of Object.keys(conceptUses)) assert.ok(glossary.has(id), id);
  for (const { concepts } of Object.values(projectStudy)) for (const id of concepts) assert.ok(glossary.has(id), id);
  const cards = state.phase1.catalog.interviewCards.map(item => item.id);
  assert.deepEqual(Object.keys(interviewExamples).sort(), [...cards].sort());
  const routes = new Set(['risk', 'policy', 'audit', 'nist', 'matriz', 'plans', 'portfolio', 'dashboard']);
  for (const [, href] of [...Object.values(conceptUses), ...Object.values(interviewExamples)].flat()) assert.ok(routes.has(href.slice(2).split(/[/?]/)[0]), href);

  const concept = renderStudyCenter(state, { id: 'risco-residual', query: new URLSearchParams() }, { heading, field, select });
  assert.match(concept, /Onde isso aparece nos seus projetos/);
  assert.match(concept, /href="#\/matriz\?mode=residual"/);
  const interview = renderInterviews(state, { id: 'INT-04', query: new URLSearchParams() }, null, { heading, select, tabs });
  assert.match(interview, /Exemplo nos seus projetos/);
  assert.match(interview, /href="#\/risk\/R-02"/);

  assert.deepEqual(['matriz', 'risk', 'plans', 'policy', 'audit', 'nist', 'estudos'].map(projectOfRoute), ['matriz', 'matriz', 'matriz', 'policy', 'audit', 'nist', null]);
  assert.equal(nextConcept(state.phase1.catalog.glossary, 'audit').concept.id, 'iso-27001');
  assert.equal(nextConcept(state.phase1.catalog.glossary, null).concept.id, 'risco');
  assert.equal((await env.post({ action: 'set-study-progress', kind: 'glossary', id: 'iso-27001', field: 'studied', value: true })).status, 200);
  const studied = await env.state();
  const next = nextConcept(studied.phase1.catalog.glossary, 'audit');
  assert.deepEqual([next.concept.id, next.studied, next.total], ['anexo-a', 1, 17]);
  const center = renderStudyCenter(studied, { query: new URLSearchParams() }, { heading, field, select, recentProject: 'audit' });
  assert.match(center, /Você abriu por último o Projeto 3 · Auditoria ISO 27001/);
  assert.match(center, /data-study-next="audit"/);
  assert.match(center, /1 de 17 conceitos deste projeto estudados/);
  const publicCenter = renderStudyCenter(publicDataset(), { query: new URLSearchParams() }, { heading, field, select, recentProject: 'nist' });
  assert.match(publicCenter, /Você abriu por último o Projeto 4/);
  assert.doesNotMatch(publicCenter, /conceitos deste projeto estudados/);
});

test('PLANO 4.6 · glossário, busca e exportações trazem o conteúdo da Fase 4, sem mudar os números', () => {
  const state = publicDataset();
  const glossary = state.phase1.catalog.glossary.map(item => item.id);
  assert.ok(glossary.includes('aceitacao-risco') && glossary.includes('rastreabilidade'));
  assert.equal(glossary.length, 71);
  for (const [query, href] of [['RTO', '#/matriz'], ['aplicabilidade', '#/audit?view=soa'], ['aceitação de riscos', '#/matriz'], ['rastreabilidade', '#/portfolio']]) {
    assert.ok(matchSearchRecords(state, query).some(item => item.type === 'page' && item.href === href), query);
  }
  const report = JSON.stringify(buildReport(buildExportData(state), 'project1'));
  assert.match(report, /Critério de aceitação de riscos/);
  assert.match(report, /Crítico \(17 a 25\) — Exige decisão da Alta Direção/);
  assert.match(report, /Sistema de faturamento · Financeiro — RTO 8 horas · RPO 4 horas · Riscos R-03, R-05/);
  assert.equal(state.risks.find(item => item.id === 'R-02').probability * state.risks.find(item => item.id === 'R-02').impact, 20);
  assert.equal(Math.round(state.phase1.metrics.audit.rate * 100) / 100, 18.18);
  assert.deepEqual(['current', 'target', 'gap'].map(key => Math.round(state.phase1.metrics.nist[key] * 100) / 100), [0.67, 3.08, 2.42]);
});

test('No navegador: aprovar e revogar no mapa, série semanal no Dashboard e próximo conceito pelo projeto aberto', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const env = fixture(t);
  const url = await env.app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'academy_session', value: env.session.token, url }]);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url + '/#/portfolio');
    const row = page.locator('tr[data-portfolio-chain="R-04"]');
    await row.locator('[data-action="approve-trace-link"][data-id="GV-01"]').click();
    await page.locator('[role="dialog"] [data-action="confirm-trace-link"]').click();
    await row.locator('[data-action="revoke-trace-link"][data-id="GV-01"]').waitFor();
    assert.match(await row.innerText(), /Vínculo aprovado/);
    await row.locator('[data-action="revoke-trace-link"][data-id="GV-01"]').click();
    assert.match(await page.locator('[role="dialog"]').innerText(), /Nada é apagado/);
    await page.locator('[role="dialog"] [data-action="confirm-revoke-trace-link"]').click();
    await row.locator('[data-action="approve-trace-link"][data-id="GV-01"]').waitFor();
    assert.doesNotMatch(await row.innerText(), /Vínculo aprovado/);
    await page.goto(url + '/#/dashboard?secao=projetos');
    await page.locator('[data-dashboard-chart="Evolucao_semanal"]').waitFor();
    assert.match(await page.locator('[data-dashboard-chart="Evolucao_semanal"]').innerText(), /Semana de/);
    await page.goto(url + '/#/nist');
    await page.goto(url + '/#/estudos');
    await page.locator('[data-study-next="nist"]').waitFor();
    assert.match(await page.locator('[data-study-next]').innerText(), /Projeto 4 · Avaliação NIST CSF 2\.0/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
