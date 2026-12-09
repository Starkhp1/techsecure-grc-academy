// Fase 4 · bloco 4B: Declaração de Aplicabilidade (SoA), critério de aceitação de riscos, sistemas críticos com RTO
// e RPO hipotéticos e aviso quando a página não termina de carregar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { DEFAULT_CRITERIA } from '../src/grc-calculations.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { compareControlIds, renderSoaSummary, soaCounts, soaJustification, soaRows } from '../web/soa.js';
import { renderWorkspaceGrid } from '../web/grid-views.js';
import { dataGridCsv } from '../web/data-grid.js';
import { reservedText, shareableCell } from '../web/export-privacy.js';
import { renderAuditProject } from '../web/audit-project.js';
import { workbookBlob } from '../web/export-xlsx.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { acceptanceBands, criticalSystems, renderCriticalSystems, renderRiskDetails, renderRiskMethodology } from '../web/risk-project.js';
import { officeParts } from './document-text.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;
const clone = value => JSON.parse(JSON.stringify(value));

test('SoA: um controle por linha, com o mesmo ID e o mesmo título do catálogo, e situação calculada', () => {
  const state = publicDataset();
  const before = clone(state);
  const rows = soaRows(state);
  const controls = state.phase1.catalog.isoControls;
  assert.equal(rows.length, controls.length);
  assert.equal(rows.length, 31);
  for (const row of rows) assert.equal(row.title, controls.find(control => control.id === row.id).title, row.id);
  assert.deepEqual(rows.map(row => row.id), [...controls.map(control => control.id)].sort(compareControlIds));
  assert.deepEqual(soaCounts(rows), { Simulado: 13, Proposto: 17, Pendente: 1 });
  assert.ok(rows.every(row => ['Simulado', 'Proposto', 'Pendente'].includes(row.situation) && row.applicable === 'Sim'));
  assert.doesNotMatch(JSON.stringify(rows), /Implementad|Verificad/);
  const byId = Object.fromEntries(rows.map(row => [row.id, row]));
  assert.deepEqual([byId['A.8.5'].situation, byId['A.8.5'].result, byId['A.8.5'].criterionIds, byId['A.8.5'].findingIds], ['Simulado', 'Não conforme', ['AUD-04'], ['NC-01']]);
  assert.ok(byId['A.8.5'].riskIds.includes('R-02'));
  assert.deepEqual([byId['A.5.30'].situation, byId['A.5.30'].result, byId['A.5.30'].criterionIds], ['Pendente', 'Não avaliado', ['AUD-12']]);
  assert.deepEqual([byId['A.8.24'].situation, byId['A.8.24'].policyIds, byId['A.8.24'].riskIds], ['Proposto', ['PSI-17'], ['R-04']]);
  // Justificativa gerada pelos vínculos de cada controle (riscos, critério e resultado, ação).
  assert.equal(byId['A.8.8'].justification, 'Selecionado para tratar R-07; avaliado em AUD-05 (não conforme); ação AC-AUD-05');
  assert.equal(byId['A.8.5'].justification, 'Selecionado para tratar R-02; avaliado em AUD-04 (não conforme); ação AC-AUD-04');
  assert.equal(byId['A.6.3'].justification, 'Selecionado para tratar R-09; avaliado em AUD-08 (conforme)');
  assert.equal(byId['A.5.30'].justification, 'Selecionado para tratar R-05; aguarda avaliação em AUD-12');
  assert.equal(byId['A.8.24'].justification, 'Selecionado para tratar R-04; previsto na proposta complementar PSI-17');
  assert.ok(new Set(rows.filter(row => row.situation === 'Simulado').map(row => row.justification)).size > 8, 'justificativas distintas');
  assert.deepEqual(state, before, 'a SoA não altera os dados');
});

test('SoA sem risco ligado cita a política; IDs passam pela verificação de privacidade', () => {
  const state = clone(publicDataset());
  state.phase1.links = state.phase1.links.filter(link => !(link.fromType === 'risk' && link.toType === 'policy' && link.toId === 'PSI-17'));
  const row = soaRows(state).find(item => item.id === 'A.8.24');
  assert.equal(row.justification, 'Selecionado por requisito da política (PSI-17)');
  assert.equal(soaJustification(soaRows(publicDataset()).find(item => item.id === 'A.8.8'), id => id === 'R-07' ? 'X' : id),
    'Selecionado para tratar X; avaliado em AUD-05 (não conforme); ação AC-AUD-05');
});

test('SoA acompanha o resultado gravado do critério: avaliar o AUD-12 torna o A.5.30 simulado', () => {
  const state = clone(publicDataset());
  state.phase1.catalog.auditCriteria.find(item => item.id === 'AUD-12').status = 'Conforme';
  const row = soaRows(state).find(item => item.id === 'A.5.30');
  assert.deepEqual([row.situation, row.result], ['Simulado', 'Conforme']);
});

test('Aba SoA no Projeto 3, também no modo público, com grade, links e CSV sem texto reservado', () => {
  for (const readOnly of [false, true]) {
    const state = { ...publicDataset(), readOnly };
    const html = renderAuditProject(state, { name: 'audit', query: new URLSearchParams('view=soa') }, {
      metrics: () => '', legacy: () => '', heading: (...parts) => parts.join(' '),
      table: (id, label) => renderWorkspaceGrid({ id, label, state, query: new URLSearchParams() }),
    });
    assert.match(html, /href="#\/audit\?view=soa" aria-current="page">Aplicabilidade \(SoA\)/);
    assert.match(html, /Declaração de Aplicabilidade/);
    assert.match(html, /13 simulados/);
    assert.match(html, /17 propostos/);
    assert.match(html, /1 pendente/);
    assert.match(html, /data-grid-row="A\.8\.24"/);
    assert.match(html, /href="#\/policy\/PSI-17"/);
    assert.match(html, /href="#\/registros\/control~A\.8\.5"/);
  }
  const state = publicDataset();
  renderWorkspaceGrid({ id: 'soa', label: 'SoA', state, query: new URLSearchParams() });
  const csv = dataGridCsv('soa', shareableCell(state, state));
  assert.ok(!csv.includes(reservedText), csv.split('\n').find(line => line.includes(reservedText)));
  for (const text of ['A.8.24', 'Uso de criptografia', 'Proposto', 'Simulado', 'NC-01', 'CONST-01', 'R-03, R-05',
    'Selecionado para tratar R-07; avaliado em AUD-05 (não conforme); ação AC-AUD-05']) assert.ok(csv.includes(text), text);
  assert.match(renderSoaSummary(state), /data-infotip-glossary-id="soa"|glossary/);
});

test('CSV das constatações mantém o ID exibido (CONST-01) em vez de reservá-lo', () => {
  const state = publicDataset();
  renderWorkspaceGrid({ id: 'constatacoes', label: 'Constatações', state, query: new URLSearchParams() });
  const csv = dataGridCsv('constatacoes', shareableCell(state, state));
  assert.match(csv, /CONST-01/);
  assert.match(csv, /NC-01/);
  const ids = csv.split('\n').slice(1).map(line => line.split(',')[0].replaceAll('"', ''));
  assert.ok(!ids.includes(reservedText));
});

test('Excel da auditoria traz a aba "Aplicabilidade (SoA)" com os 31 controles e sem texto reservado', async () => {
  const state = publicDataset();
  const book = buildWorkbookData(state, state);
  assert.equal(book.soa.length, 31);
  const parts = new Map(officeParts(Buffer.from(await workbookBlob(book, 'audit').arrayBuffer())));
  assert.match(parts.get('xl/workbook.xml'), /name="Aplicabilidade \(SoA\)"/);
  const xml = [...parts].filter(([name]) => name.startsWith('xl/')).map(([, value]) => value).join('');
  for (const text of ['Tabela_P3_SoA', 'Uso de criptografia', 'Selecionado para tratar R-02; avaliado em AUD-04 (não conforme); ação AC-AUD-04', 'Sem critério na amostra', 'CONST-01'])
    assert.ok(xml.includes(text), text);
  const soaSheet = book.soa.map(row => JSON.stringify(row)).join('');
  assert.ok(!soaSheet.includes(reservedText));
});

test('Critério de aceitação segue a escala configurada; nível 17 ou mais exige decisão da Alta Direção', () => {
  const state = publicDataset();
  const html = renderRiskMethodology(DEFAULT_CRITERIA, state.risks);
  assert.match(html, /Critério de aceitação de riscos/);
  assert.match(html, /Riscos de nível 17 ou mais exigem decisão da Alta Direção/);
  assert.match(html, /<td>17–25<\/td><td>Exige decisão da Alta Direção[^<]*<\/td>\s*<td><a class="link business-id" href="#\/risk\/R-02">R-02<\/a><\/td>/);
  assert.match(html, /Não representa apetite de risco aprovado/);
  const custom = { version: 2, low: 3, moderate: 8, high: 14 };
  assert.deepEqual(acceptanceBands(custom).map(band => [band.label, band.from, band.to]),
    [['Baixo', 1, 3], ['Moderado', 4, 8], ['Alto', 9, 14], ['Crítico', 15, 25]]);
  assert.match(renderRiskMethodology(custom, state.risks), /Riscos de nível 15 ou mais/);
  const r02 = state.risks.find(risk => risk.id === 'R-02');
  assert.match(renderRiskDetails(r02), /Critério de aceitação<\/dt><dd>Exige decisão da Alta Direção/);
  const r03 = state.risks.find(risk => risk.id === 'R-03');
  assert.match(renderRiskDetails(r03), /Critério de aceitação<\/dt><dd>Exige plano de tratamento/);
});

test('Sistemas críticos com RTO e RPO hipotéticos, ligados só ao R-03 e ao R-05', () => {
  assert.equal(criticalSystems.length, 4);
  assert.ok(criticalSystems.every(system => system.riskIds.every(id => ['R-03', 'R-05'].includes(id)) && system.rto && system.rpo));
  const all = renderCriticalSystems();
  assert.match(all, /Dado hipotético da simulação/);
  assert.equal((all.match(/<tr><th scope="row">/g) ?? []).length, 4);
  for (const id of ['rto', 'rpo', 'bia']) assert.match(all, new RegExp(`data-infotip-glossary-id="${id}"|${id}`));
  assert.match(all, /href="#\/policy\/PSI-10"/);
  assert.equal((renderCriticalSystems('R-03').match(/<tr><th scope="row">/g) ?? []).length, 3);
  assert.equal((renderCriticalSystems('R-05').match(/<tr><th scope="row">/g) ?? []).length, 4);
  assert.equal(renderCriticalSystems('R-01'), '');
});

test('Aviso de carregamento: index.html carrega o boot-guard depois do app.js e o servidor entrega os arquivos novos', async t => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('src="/boot-guard.js"') > html.indexOf('src="/app.js"'));
  const guard = readFileSync(new URL('../web/boot-guard.js', import.meta.url), 'utf8');
  assert.match(guard, /Iniciar_TechSecure\.bat/);
  assert.doesNotMatch(guard, /^\s*(?:import|export)\s/m);
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-4b-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const url = await app.start();
  for (const file of ['/soa.js', '/boot-guard.js']) assert.equal((await fetch(url + file)).status, 200, file);
});

test('No navegador: SoA, metodologia e sistemas críticos; módulo ausente mostra o aviso em vez de "Carregando"', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-4b-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-4b', password: 'senha-local-teste-4b' }, true);
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'academy_session', value: token, url }]);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url + '/#/audit?view=soa');
    await page.locator('tr[data-grid-row="A.8.24"]').waitFor();
    assert.equal(await page.locator('tr[data-grid-row]').count() > 0, true);
    assert.match(await page.locator('.soa-summary').innerText(), /13 simulados/);
    await page.goto(url + '/#/matriz');
    await page.locator('.risk-critical-systems').waitFor();
    await page.locator('.risk-methodology summary').click();
    assert.match(await page.locator('.risk-methodology').innerText(), /Exige decisão da Alta Direção/);
    await page.goto(url + '/#/risk/R-05');
    await page.locator('.risk-critical-systems').waitFor();
    assert.deepEqual(errors, []);

    // Simula um servidor aberto antes da atualização: um módulo novo responde 404.
    const stale = await context.newPage();
    await stale.route('**/soa.js', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'Página não encontrada.' }));
    await stale.goto(url + '/#/dashboard');
    await stale.locator('#app .loading-failed[role="alert"]').waitFor();
    assert.match(await stale.locator('#app').innerText(), /feche a janela do servidor, abra o Iniciar_TechSecure\.bat de novo/);
    assert.equal(await stale.locator('#app .loading-failed button').innerText(), 'Recarregar a página');
  } finally { await browser.close(); }
});
