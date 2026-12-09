// Fase 3 · bloco 3E: IDs das constatações padronizados na exibição (MELHORIAS 1.8) e aviso para reiniciar o
// servidor quando o código dele muda (a aba antiga não carrega os arquivos novos só recarregando).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp, serverRestartWatcher } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { displayFindingId, displayIds } from '../web/display-ids.js';
import { renderWorkspaceGrid } from '../web/grid-views.js';
import { indexSearchRecords } from '../web/interactions.js';
import { renderSidebarMenu } from '../web/navigation.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;

test('IDs de constatação: CONST-AUD-nn aparece como CONST-nn; NC, AUD e AC não mudam', () => {
  assert.equal(displayFindingId('CONST-AUD-01'), 'CONST-01');
  assert.equal(displayFindingId('CONST-AUD-11'), 'CONST-11');
  for (const id of ['NC-01', 'AUD-04', 'AC-AUD-01', 'R-02', 'CONST-AUD-1']) assert.equal(displayFindingId(id), id);
  assert.equal(displayIds('Veja CONST-AUD-05 e NC-02; AUD-05 originou CONST-AUD-05.'), 'Veja CONST-05 e NC-02; AUD-05 originou CONST-05.');
});

test('Grade de constatações, busca e menu: ID exibido padronizado, link e cadastro com o ID gravado', () => {
  const state = publicDataset();
  const ids = state.phase1.catalog.auditFindings.map(item => item.id);
  assert.ok(ids.includes('CONST-AUD-01'), 'o cadastro continua com o ID gravado');
  const html = renderWorkspaceGrid({ id: 'constatacoes', label: 'Constatações', state, query: new URLSearchParams() });
  assert.match(html, /href="#\/audit\/CONST-AUD-01">CONST-01<\/a>/);
  assert.match(html, /href="#\/audit\/NC-01">NC-01<\/a>/);
  assert.doesNotMatch(html.replace(/href="[^"]*"|data-grid-[\w-]+="[^"]*"/g, ''), /CONST-AUD-/);
  // Busca global: encontra pelos dois formatos.
  const entry = indexSearchRecords(state).find(item => item.type === 'finding' && item.id === 'CONST-AUD-01');
  assert.match(entry.normalized, /const-01/);
  assert.match(entry.normalized, /const-aud-01/);
  // Selo do menu: o nome acessível separa NCs formais e constatações.
  const menu = renderSidebarMenu(state, { name: 'dashboard', id: null, query: new URLSearchParams() }, () => '');
  assert.match(menu, /aria-label="Constatações e NCs: 3 não conformidades formais e 6 constatações"/);
});

test('Servidor: a assinatura do próprio código acusa a mudança e volta ao normal quando o conteúdo volta', t => {
  const base = mkdtempSync(path.join(tmpdir(), 'techsecure-reinicio-'));
  t.after(() => rmSync(base, { recursive: true, force: true, maxRetries: 3 }));
  mkdirSync(path.join(base, 'src'));
  mkdirSync(path.join(base, 'web'));
  writeFileSync(path.join(base, 'server.mjs'), 'export const a = 1;');
  writeFileSync(path.join(base, 'src', 'domain.mjs'), 'export const b = 1;');
  const restartNeeded = serverRestartWatcher(base);
  assert.equal(restartNeeded(), false);
  writeFileSync(path.join(base, 'src', 'domain.mjs'), 'export const b = 2;');
  assert.equal(restartNeeded(), true);
  writeFileSync(path.join(base, 'src', 'domain.mjs'), 'export const b = 1;');
  assert.equal(restartNeeded(), false, 'O mesmo conteúdo não pede reinício, mesmo com outra data de arquivo.');
  writeFileSync(path.join(base, 'src', 'novo.mjs'), 'export const c = 1;');
  assert.equal(restartNeeded(), true, 'Um módulo novo também pede reinício.');
});

test('No navegador: telas, janelas e busca exibem CONST-nn; links, edição e banco seguem com CONST-AUD-nn; aviso de reinício', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-3e-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-3e', password: 'senha-local-teste-3e' }, true);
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
    const storedText = () => page.evaluate(() => {
      const app = document.querySelector('#app');
      const labels = [...document.querySelectorAll('[aria-label], [title]')].map(node => `${node.getAttribute('aria-label') ?? ''} ${node.getAttribute('title') ?? ''}`);
      return (app.innerText + ' ' + labels.join(' ')).match(/CONST-AUD-\d+/g) ?? [];
    });

    await page.goto(url + '/#/audit?view=constatacoes');
    await page.locator('tr[data-grid-row="CONST-AUD-01"]').waitFor();
    assert.deepEqual(await storedText(), []);
    assert.equal(await page.locator('tr[data-grid-row="CONST-AUD-01"] a.business-id').first().innerText(), 'CONST-01');
    await page.locator('tr[data-grid-row="CONST-AUD-01"] td[data-grid-column="title"]').click();
    await page.waitForFunction(() => location.hash === '#/audit/CONST-AUD-01');
    await page.locator('#app h1').first().waitFor();
    assert.deepEqual(await storedText(), []);
    assert.match(await page.locator('#app').innerText(), /CONST-01/);

    // Dashboard (pendências e postura) e busca Ctrl+K pelo formato exibido.
    await page.goto(url + '/#/dashboard');
    await page.locator('[data-dashboard-todo]').waitFor();
    assert.deepEqual(await storedText(), []);
    await page.keyboard.press('Control+k');
    const search = page.locator('input[type="search"]:focus');
    await search.fill('CONST-01');
    await page.waitForTimeout(300);
    const results = await page.evaluate(() => document.body.innerText);
    assert.match(results, /CONST-01/);
    assert.doesNotMatch(results, /CONST-AUD-01/);
    await page.keyboard.press('Escape');

    // Campo editável não é reescrito: o texto digitado é salvo como está.
    const kept = await page.evaluate(async () => {
      const area = document.createElement('textarea');
      area.textContent = 'Ver CONST-AUD-02';
      const span = document.createElement('span');
      span.textContent = 'Ver CONST-AUD-02';
      document.querySelector('#main-content').append(area, span);
      await new Promise(resolve => setTimeout(resolve, 50));
      const result = [area.value, span.textContent];
      area.remove(); span.remove();
      return result;
    });
    assert.deepEqual(kept, ['Ver CONST-AUD-02', 'Ver CONST-02']);

    // Aviso de reinício: o servidor informa que o próprio código mudou; não há botão de recarregar.
    await page.route('**/api/version', route => route.fulfill({ json: { codeVersion: 'outra-versao', serverRestart: true } }));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const notice = page.locator('#update-notice[data-kind="restart"]');
    await notice.waitFor();
    assert.match(await notice.innerText(), /feche a janela do servidor e abra o Iniciar_TechSecure\.bat de novo/);
    assert.equal(await notice.locator('button').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
  // O banco continua com o ID gravado.
  assert.ok(JSON.stringify(app.store.all('SELECT * FROM grc_catalog')).includes('CONST-AUD-01'));
});
