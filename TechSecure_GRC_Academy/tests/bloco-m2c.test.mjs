// Bloco M2c · Microinterações e navegação no celular (MODERNIZAÇÃO 1.5 e 1.6): esqueleto no lugar de "Carregando…",
// transição entre telas, toast com "Desfazer" só onde a regra permite, estado vazio padronizado e barra inferior.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { readTraceEvents } from '../src/trace-approval.mjs';
import { bottomNav, emptyState, skeleton } from '../web/components.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(path.join(root, file), 'utf8');
const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;

test('Componentes: esqueleto com texto para leitor de tela, estado vazio padronizado e barra inferior com item atual', () => {
  const sk = skeleton('Carregando histórico…', 2);
  assert.match(sk, /class="skeleton" role="status"><span class="sr-only">Carregando histórico…<\/span>/);
  assert.equal((sk.match(/skeleton-line/g) ?? []).length, 2);
  const empty = emptyState({ title: 'Nada <aqui>', text: 'Sem registros.', action: '<a class="btn" href="#/x">Ir</a>' });
  assert.match(empty, /class="empty empty-state"/);
  assert.match(empty, /<strong>Nada &lt;aqui&gt;<\/strong><p>Sem registros\.<\/p>/);
  assert.match(empty, /class="empty-state-action"><a class="btn" href="#\/x">Ir<\/a>/);
  const nav = bottomNav([
    { id: 'a', label: 'Início', icon: '', href: '#/inicio' },
    { id: 'p', label: 'Projetos', icon: '', menu: [['Projeto 1', '#/risks']] },
    { id: 'b', label: 'Busca', icon: '', attrs: 'data-open-search' },
  ], 'p');
  assert.match(nav, /<nav class="bottom-nav" aria-label="Navegação rápida">/);
  assert.match(nav, /<a class="bottom-nav-item" href="#\/inicio">/);
  assert.match(nav, /<details class="bottom-nav-menu"><summary class="bottom-nav-item" data-current>/);
  assert.match(nav, /<a href="#\/risks">Projeto 1<\/a>/);
  assert.match(nav, /<button type="button" class="bottom-nav-item" data-open-search>/);
});

test('Esqueleto na abertura e nos históricos; a mensagem de falha do carregamento continua legível', () => {
  const index = read('web/index.html');
  assert.match(index, /<div class="loading loading-skeleton" role="status"><p class="sr-only">Carregando a TechSecure…<\/p>/);
  assert.match(index, /class="skeleton-page" aria-hidden="true"/);
  assert.match(read('web/boot-guard.js'), /loading-failed/);
  assert.match(read('web/design.css'), /\.loading-failed p\.sr-only \{ position: static;/);
  assert.match(read('web/audit-project.js'), /skeleton\('Carregando histórico…'\)/);
  assert.match(read('web/risk-project.js'), /skeleton\('Carregando alterações…', 2\)/);
  for (const file of ['web/index.html', 'web/audit-project.js', 'web/risk-project.js']) assert.doesNotMatch(read(file).replace(/<p class="sr-only">[^<]*<\/p>/g, ''), />Carregando[^<]*…<\/(p|div)>/, file);
  // Animação desligada para quem pede menos movimento; transição entre telas idem.
  assert.match(read('web/design.css'), /prefers-reduced-motion: reduce\) \{ \.skeleton-line, \.skeleton-block \{ animation: none; \} \}/);
  assert.match(read('web/app.js'), /document\.startViewTransition&&!calm/);
  assert.match(read("web/app.js"), /transition\.ready\?\.catch\?\.\(\(\)=>\{\}\);transition\.finished\?\.catch/);
});

async function openApp(t, viewport) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m2c-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m2c', password: 'senha-local-teste-m2c' }, true);
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(async () => { await browser.close(); await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  await context.addCookies([{ name: 'academy_session', value: token, url }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  return { app, user, url, page, errors };
}

test('No celular: barra inferior Dashboard · Projetos · Pendências · Busca · Portfólio (Privado) e Início · Projetos · Portfólio · Busca (demonstração)', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, page, errors } = await openApp(t, { width: 390, height: 844 });
  await page.goto(url + '/#/portfolio');
  await page.locator('#app h1').first().waitFor();
  const labels = () => page.locator('.bottom-nav > ul > li .bottom-nav-item').allInnerTexts();
  assert.deepEqual((await labels()).map(text => text.replace(/\d+/g, '').trim()), ['Dashboard', 'Projetos', 'Pendências', 'Busca', 'Portfólio']);
  assert.equal(await page.locator('.bottom-nav a[href="#/portfolio"]').getAttribute('aria-current'), 'page');
  assert.match(await page.locator('.bottom-nav-badge').getAttribute('aria-label') ?? await page.locator('.bottom-nav-badge').innerText(), /\d/);
  // Projetos abre a lista dos quatro projetos.
  await page.locator('.bottom-nav-menu summary').click();
  assert.equal(await page.locator('.bottom-nav-sheet a').count(), 4);
  await page.locator('.bottom-nav-sheet a').first().click();
  await page.waitForFunction(() => location.hash !== '#/portfolio');
  await page.locator('#app h1').first().waitFor();
  assert.notEqual(await page.locator('.bottom-nav summary[data-current]').count(), 0, 'Dentro de um projeto, "Projetos" fica marcado.');
  // Pendências leva ao "O que fazer agora" do Dashboard, com o foco no título.
  await page.locator('.bottom-nav [data-action="bottom-todo"]').click();
  await page.waitForFunction(() => document.activeElement?.closest('[data-dashboard-todo]'));
  assert.match(await page.evaluate(() => location.hash), /^#\/dashboard/);
  // Busca abre a busca global; o menu lateral continua disponível.
  await page.locator('.bottom-nav [data-open-search]').click();
  await page.locator('dialog[open] input').first().waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.mobile-menu').isVisible(), true, 'O menu lateral continua disponível.');
  // O fim da página não fica escondido atrás da barra.
  const covered = await page.evaluate(() => {
    const bar = document.querySelector('.bottom-nav').getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(document.querySelector('.workspace .content')).paddingBottom);
    return pad >= bar.height;
  });
  assert.equal(covered, true);
  // Na tela larga a barra não aparece.
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await page.locator('.bottom-nav').isVisible(), false);
  // Demonstração: quatro destinos públicos, sem Pendências.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '/demo#/portfolio');
  await page.locator('#app h1').first().waitFor();
  assert.deepEqual((await labels()).map(text => text.trim()), ['Início', 'Projetos', 'Portfólio', 'Busca']);
  assert.equal(await page.locator('.bottom-nav [data-action="bottom-todo"]').count(), 0);
  assert.deepEqual(errors, []);
});

test('Toast com "Desfazer": aprovar vínculo e desfazer grava uma revogação nova (nada é apagado); estudo volta ao estado anterior', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { app, user, url, page, errors } = await openApp(t, { width: 1440, height: 900 });
  await page.goto(url + '/#/portfolio');
  await page.locator('#app h1').first().waitFor();
  const approve = page.locator('[data-action="approve-trace-link"]').first();
  await approve.evaluate(element => element.closest('details')?.setAttribute('open', ''));
  await approve.click();
  await page.locator('[data-action="confirm-trace-link"]').click();
  const undo = page.locator('#toast .toast-action');
  await undo.waitFor();
  assert.equal(await undo.innerText(), 'Desfazer');
  assert.deepEqual(readTraceEvents(app.store, user.id).map(event => event.kind), ['aprovado']);
  await undo.click();
  await page.waitForFunction(() => !document.querySelector('#toast .toast-action') || !document.querySelector('#toast').classList.contains('show') || document.querySelector('#toast').textContent.includes('evog'));
  await page.waitForTimeout(300);
  const events = readTraceEvents(app.store, user.id);
  assert.deepEqual(events.map(event => event.kind), ['aprovado', 'revogado'], 'O desfazer é um registro novo; a aprovação continua no histórico.');
  assert.equal(new Set(events.map(event => `${event.riskId}~${event.toType}~${event.toId}`)).size, 1);
  // Estudo: marcar e desfazer devolve o botão ao estado anterior.
  await page.goto(url + '/#/estudos/iso-27001');
  await page.locator('#app h1').first().waitFor();
  const toggle = page.locator('[data-action="set-study-progress"][data-field="studied"]').first();
  const id = await toggle.getAttribute('data-id');
  const selector = `[data-action="set-study-progress"][data-field="studied"][data-id="${id}"]`;
  assert.equal(await page.locator(selector).first().getAttribute('aria-pressed'), 'false');
  await page.locator(selector).first().click();
  await page.waitForFunction(sel => document.querySelector(sel)?.getAttribute('aria-pressed') === 'true', selector);
  await page.locator('#toast .toast-action').click();
  await page.waitForFunction(sel => document.querySelector(sel)?.getAttribute('aria-pressed') === 'false', selector);
  assert.deepEqual(errors, []);
});
