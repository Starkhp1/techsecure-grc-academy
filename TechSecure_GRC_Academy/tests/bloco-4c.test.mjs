// Fase 4 · bloco 4C: prioridade sugerida pelo risco (3.1), prazos das ações como datas (3.2), "Reavaliar residual"
// (3.6) e lista fixa de responsáveis (3.7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { outOfListSuffix, responsibleAreas, responsibleOptions } from '../src/responsible-names.mjs';
import { actionDeadline, actionDeadlineState, auditBaseDate, overdueActions, priorityLabel, priorityNote, suggestedPriority } from '../web/audit-rules.js';
import { soaRows } from '../web/soa.js';
import { renderWorkspaceGrid } from '../web/grid-views.js';
import { dataGridCsv } from '../web/data-grid.js';
import { reservedText, shareableCell } from '../web/export-privacy.js';
import { residualReviews, todoItems } from '../web/dashboard.js';
import { renderAuditForm, renderAuditProject } from '../web/audit-project.js';
import { buildExportData } from '../web/export-data.js';
import { buildReport } from '../web/export-report.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { localRequest } from './transport.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;
const clone = value => JSON.parse(JSON.stringify(value));
const finding = (state, id) => state.phase1.catalog.auditFindings.find(item => item.id === id);
const action = (state, id) => state.phase1.catalog.auditActions.find(item => item.id === id);

function fixture(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-4c-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-4c', password: 'senha-local-teste-4c' }, true);
  const session = createSession(app.store, user.id);
  const cookie = `academy_session=${session.token}`;
  const post = body => localRequest(app, '/api/action', { method: 'POST', headers: {
    origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const state = async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json();
  return { app, user, session, post, state };
}

test('3.1 · prioridade sugerida pelo nível do risco; CONST-01 sem risco fica "a definir"; prioridade gravada prevalece', () => {
  const state = publicDataset();
  assert.equal(priorityLabel(state, finding(state, 'CONST-AUD-05')), 'Alta (sugerida pelo R-07)');
  assert.equal(priorityLabel(state, finding(state, 'CONST-AUD-02')), 'Alta (sugerida pelo R-07)');
  // CONST-01 não tem risco gravado, mas cita o A.5.1, transversal como a PSI-01: vale o risco de nível mais alto.
  assert.equal(priorityLabel(state, finding(state, 'CONST-AUD-01')), 'Crítica (sugerida pelo R-02)');
  assert.match(priorityNote(state, finding(state, 'CONST-AUD-01')), /A.5.1 é transversal e vale para todos os riscos, como a PSI-01/);
  assert.equal(finding(state, 'CONST-AUD-01').riskIds.length, 0);
  const orphan = clone(state);
  Object.assign(finding(orphan, 'CONST-AUD-01'), { controlIds: [] });
  orphan.phase1.catalog.auditCriteria.find(item => item.id === 'AUD-01').controlIds = [];
  assert.equal(priorityLabel(orphan, finding(orphan, 'CONST-AUD-01')), 'Prioridade a definir');
  assert.equal(priorityLabel(state, finding(state, 'NC-01')), 'Crítica');
  assert.equal(suggestedPriority(state, finding(state, 'NC-01')), null);
  const changed = clone(state);
  changed.risks.find(risk => risk.id === 'R-07').reportedScore = 20;
  assert.equal(priorityLabel(changed, finding(changed, 'CONST-AUD-05')), 'Crítica (sugerida pelo R-07)');
  // A sugestão não grava nada e não muda a contagem de "sem prioridade" nem a constatação mais urgente.
  assert.equal(finding(state, 'CONST-AUD-05').priority, undefined);
  assert.equal(todoItems({ ...state, readOnly: false }).find(item => item.key === 'priority').count, 6);
  assert.equal(state.dashboard.posture.urgentFinding.id, 'NC-01');
  const html = renderWorkspaceGrid({ id: 'constatacoes', label: 'Constatações', state, query: new URLSearchParams() });
  assert.match(html, /Alta \(sugerida pelo R-07\)/);
  assert.ok(html.includes('Crítica (sugerida pelo R-02)'));
  const csv = dataGridCsv('constatacoes', shareableCell(state, state));
  assert.match(csv, /Alta \(sugerida pelo R-07\)/);
  assert.ok(!csv.includes(reservedText));
  const report = buildReport(buildExportData(state), 'audit');
  assert.ok(JSON.stringify(report).includes('Alta (sugerida pelo R-07)'));
});

test('3.1 · prioridade registrada manualmente no modo Privado passa a contar na postura', async t => {
  const { post, state } = fixture(t);
  const before = await state();
  assert.equal(before.dashboard.posture.urgentFinding.id, 'NC-01');
  assert.equal((await post({ action: 'edit-grid-cell', type: 'finding', id: 'CONST-AUD-05', key: 'priority', previous: null, value: 'Urgente', origin: 'Edição na planilha' })).status, 400);
  assert.equal((await post({ action: 'edit-grid-cell', type: 'finding', id: 'CONST-AUD-05', key: 'priority', previous: null, value: 'Alta', origin: 'Edição na planilha' })).status, 200);
  const after = await state();
  assert.equal(finding(after, 'CONST-AUD-05').priority, 'Alta');
  assert.equal(priorityLabel(after, finding(after, 'CONST-AUD-05')), 'Alta');
  assert.equal(todoItems(after).find(item => item.key === 'priority').count, 5);
});

test('3.2 · data-limite = data da auditoria (18/11/2026) + prazo; "Atrasado" só no modo Privado', () => {
  const state = { ...publicDataset(), readOnly: false };
  assert.equal(auditBaseDate(state), '2026-11-18');
  assert.equal(actionDeadline(state, action(state, 'AC-AUD-03')), '2026-12-03');
  assert.equal(actionDeadline(state, action(state, 'AC-AUD-04')), '2026-12-18');
  assert.equal(actionDeadline(state, action(state, 'AC-AUD-09')), '2027-02-16');
  assert.equal(actionDeadlineState(state, action(state, 'AC-AUD-03'), '2026-12-09'), 'Atrasado');
  assert.equal(actionDeadlineState(state, action(state, 'AC-AUD-04'), '2026-12-09'), 'No prazo');
  assert.equal(actionDeadlineState(state, { ...action(state, 'AC-AUD-03'), status: 'Concluído mediante registro' }, '2026-12-09'), 'Concluído');
  assert.deepEqual(overdueActions(state, '2026-12-09').map(item => item.id), ['AC-AUD-03']);
  const planned = clone(state);
  planned.phase1.catalog.auditPlan[0].date = '2026-12-01';
  assert.equal(actionDeadline(planned, action(planned, 'AC-AUD-03')), '2026-12-16');

  const privateGrid = renderWorkspaceGrid({ id: 'acoes', label: 'Ações', state, query: new URLSearchParams() });
  assert.match(privateGrid, /03\/12\/2026/);
  assert.match(privateGrid, /Situação do prazo/);
  const publicState = publicDataset();
  assert.equal(actionDeadlineState(publicState, action(publicState, 'AC-AUD-03'), '2026-12-09'), null);
  const publicGrid = renderWorkspaceGrid({ id: 'acoes', label: 'Ações', state: publicState, query: new URLSearchParams() });
  assert.match(publicGrid, /03\/12\/2026/);
  assert.doesNotMatch(publicGrid, /Atrasado|Situação do prazo/);
  const page = renderAuditProject(publicState, { name: 'audit', id: 'AC-AUD-03', query: new URLSearchParams() },
    { metrics: () => '', table: () => '', legacy: () => '', heading: (...parts) => parts.join(' ') });
  assert.match(page, /15 dias · data-limite 03\/12\/2026/);
  assert.doesNotMatch(page, /Atrasado/);
  const plan = renderAuditProject(publicState, { name: 'audit', query: new URLSearchParams('view=plano') },
    { metrics: () => '', table: () => '', legacy: () => '', heading: (...parts) => parts.join(' ') });
  assert.match(plan, /18\/11\/2026 <span class="muted">\(data de referência da simulação/);
  // Exportações: data-limite no relatório; início preenchido no Excel só no modo Privado.
  assert.ok(JSON.stringify(buildReport(buildExportData(publicState), 'audit')).includes('03/12/2026'));
  assert.equal(buildWorkbookData(state, state).audit.actions.find(item => item.id === 'AC-AUD-03').date, '2026-11-18');
  assert.equal(buildWorkbookData(publicState, publicState).audit.actions.find(item => item.id === 'AC-AUD-03').date, undefined);
  const csv = (renderWorkspaceGrid({ id: 'acoes', label: 'Ações', state, query: new URLSearchParams() }), dataGridCsv('acoes', shareableCell(state, state)));
  assert.ok(!csv.includes(reservedText), csv);
});

test('3.6 · plano concluído sem avaliação residual posterior gera "Reavaliar residual do R-xx", sem gravar nada', () => {
  const state = {
    risks: [{ id: 'R-02', probability: 4, impact: 5 }, { id: 'R-03', probability: 3, impact: 4,
      residualAssessment: { probability: 2, impact: 2, assessedAt: '2026-12-05T10:00:00.000Z' } }],
    plans: [{ id: 'p1', riskId: 'R-02', status: 'Concluído', updatedAt: '2026-12-04T10:00:00.000Z' },
      { id: 'p2', riskId: 'R-03', status: 'Concluído', updatedAt: '2026-12-01T10:00:00.000Z' }],
    phase1: { catalog: { auditFindings: [], auditActions: [] } },
  };
  const before = JSON.stringify(state);
  assert.deepEqual(residualReviews(state).map(risk => risk.id), ['R-02']);
  const item = todoItems(state).find(entry => entry.key === 'reassess');
  assert.equal(item.label, 'Reavaliar residual do R-02');
  assert.equal(item.href, '#/risk/R-02');
  // O mesmo risco não é contado duas vezes como "sem avaliação residual".
  assert.equal(todoItems(state).find(entry => entry.key === 'residual').count, 0);
  state.plans[1].updatedAt = '2026-12-06T10:00:00.000Z';
  assert.deepEqual(residualReviews(state).map(risk => risk.id), ['R-02', 'R-03']);
  assert.match(todoItems(state).find(entry => entry.key === 'reassess').label, /2 riscos com plano concluído/);
  state.plans[1].updatedAt = '2026-12-01T10:00:00.000Z';
  state.plans[0].status = 'Em andamento';
  assert.deepEqual(residualReviews(state), []);
  assert.equal(JSON.stringify({ ...state, plans: state.plans.map((plan, index) => index ? plan : { ...plan, status: 'Concluído' }) }), before);
});

test('3.7 · lista fixa de responsáveis nos formulários e na grade; valor fora da lista continua disponível', () => {
  assert.ok(responsibleAreas.includes('Infraestrutura de TI') && responsibleAreas.includes('Alta Direção/GRC'));
  assert.deepEqual(responsibleOptions('Área antiga')[0], ['Área antiga', 'Área antiga' + outOfListSuffix]);
  assert.equal(responsibleOptions('TI').length, responsibleAreas.length);
  const state = publicDataset();
  for (const area of new Set([...state.phase1.catalog.auditActions.map(item => item.responsible), ...state.phase1.catalog.nistActions.map(item => item.responsible)]))
    assert.ok(responsibleAreas.includes(area) || ['Infraestrutura', 'RH/TI'].includes(area), area);
  const select = (label, name, options, value, attrs = '') => `<select name="${name}" ${attrs}>${options.map(([key, text]) => `<option value="${key}"${key === value ? ' selected' : ''}>${text}</option>`).join('')}</select>`;
  const field = () => '';
  const form = renderAuditForm(state, 'action', 'AC-AUD-06', { field, select }).html;
  assert.match(form, /<select name="responsible" required>/);
  assert.match(form, /<option value="Infraestrutura de TI" selected>/);
  const custom = clone(state);
  action(custom, 'AC-AUD-06').responsible = 'Facilities';
  assert.match(renderAuditForm(custom, 'action', 'AC-AUD-06', { field, select }).html, /<option value="Facilities" selected>Facilities \(valor atual, fora da lista\)/);
});

test('No navegador: editar o responsável "Infraestrutura" na grade grava sem conflito; ação atrasada aparece no Dashboard', {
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
    await page.goto(url + '/#/audit?view=acoes');
    const row = page.locator('tr[data-grid-row="AC-AUD-06"]');
    await row.waitFor();
    assert.match(await row.innerText(), /18\/12\/2026/);
    await row.locator('[data-grid-command="edit"][data-grid-key="responsible"]').click();
    const editor = row.locator('select[data-grid-input="editor"]');
    assert.equal(await editor.inputValue(), 'Infraestrutura de TI');
    await editor.selectOption('Infraestrutura e Backup');
    await row.locator('form[data-grid-editor] button[type="submit"]').click();
    await page.waitForFunction(() => !document.querySelector('select[data-grid-input="editor"]'));
    await page.waitForTimeout(400);
    const saved = (await state()).phase1.catalog.auditActions.find(item => item.id === 'AC-AUD-06');
    assert.equal(saved.responsible, 'Infraestrutura e Backup');
    assert.doesNotMatch(await page.locator('#app').innerText(), /mudou em outra janela/);
    await page.goto(url + '/#/dashboard');
    await page.locator('[data-todo="actions"]').waitFor();
    assert.match(await page.locator('[data-todo="actions"]').innerText(), /AC-AUD-03/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Ajuste do 4C · vínculos exibidos: A.5.1 transversal (todos os riscos) e R-01 no A.5.18, sem gravar vínculos', () => {
  const state = publicDataset();
  const before = JSON.stringify(state.phase1);
  const rows = new Map(soaRows(state).map(row => [row.id, row]));
  assert.equal(rows.get('A.5.1').allRisks, 'PSI-01');
  assert.deepEqual(rows.get('A.5.1').riskIds, []);
  assert.equal(rows.get('A.5.1').justification, 'Selecionado para tratar todos os riscos (controle transversal, como na PSI-01); avaliado em AUD-01 (não conforme); ação AC-AUD-01');
  assert.deepEqual(rows.get('A.5.18').riskIds, ['R-01', 'R-06']);
  assert.match(rows.get('A.5.18').justification, /^Selecionado para tratar R-01 e R-06; avaliado em AUD-03/);
  // Todo risco aparece em ao menos um controle da SoA (A.5.1 cobre todos; R-01 agora também tem vínculo próprio).
  for (const risk of state.risks) assert.ok([...rows.values()].some(row => row.riskIds.includes(risk.id)), risk.id);
  assert.equal(JSON.stringify(state.phase1), before);
  assert.ok(!state.phase1.links.some(link => link.fromId === 'R-01' && link.toId === 'A.5.18'));
  const html = renderWorkspaceGrid({ id: 'soa', label: 'SoA', state, query: new URLSearchParams() });
  assert.match(html, /Todos os riscos/);
  const csv = dataGridCsv('soa', shareableCell(state, state));
  assert.ok(csv.split(/\r?\n/).some(line => line.startsWith('"A.5.1";') && line.includes('"Todos os riscos"')), csv);
  assert.ok(!csv.includes(reservedText));
  const workbook = buildWorkbookData(state, state);
  assert.equal(workbook.soa.find(row => row.id === 'A.5.1').allRisks, 'PSI-01');
  const page = renderAuditProject(state, { name: 'audit', id: 'CONST-AUD-01', query: new URLSearchParams() },
    { metrics: () => '', table: () => '', legacy: () => '', heading: (...parts) => parts.join(' ') });
  assert.match(page, /Todos os riscos/);
  assert.ok(page.includes('Crítica (sugerida pelo R-02)'));
});
