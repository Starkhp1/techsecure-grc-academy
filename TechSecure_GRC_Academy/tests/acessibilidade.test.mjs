// Fase 5 · 5.5: acessibilidade e responsividade no Chromium.
// Contraste AA em 1440, 1024, 768 e 390 px, nos temas claro e escuro e nos dois modos; corte e sobreposição em
// 1024 e 768 px (1440 e 390 já são cobertos pelo teste do bloco 3D); teclado, foco visível e dicas por foco e toque.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';
import { auditContrast, auditScreen } from './screen-audit.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const skip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de acessibilidade.' : false;
const routes = ['inicio', 'dashboard', 'matriz', 'risk/R-02', 'plans', 'policy', 'policy/PSI-06', 'audit', 'audit?view=constatacoes',
  'audit?view=acoes', 'audit?view=soa', 'audit/NC-01', 'nist', 'nist/PR-01', 'reports', 'estudos', 'estudos/mfa', 'portfolio'];

async function environment(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-a11y-'));
  const site = mkdtempSync(path.join(tmpdir(), 'techsecure-a11y-site-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-a11y', password: 'senha-local-teste-a11y' }, true);
  const { token } = createSession(app.store, user.id);
  const privateUrl = await app.start();
  await buildPublic({ outDir: site, ogImage: 'fallback' });
  const preview = createStaticServer({ root: site, basePath: '/' });
  const publicUrl = await preview.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(async () => {
    await browser.close(); await preview.close(); await app.close();
    rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); rmSync(site, { recursive: true, force: true });
  });
  const context = async ({ width, height = 900, theme = 'light', mode = 'publico', touch = width < 600 }) => {
    const created = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: 'pt-BR', reducedMotion: 'reduce' });
    await created.addInitScript(value => {
      localStorage.setItem('techsecure-theme', value);
      localStorage.setItem('techsecure-sobre-projeto-v1', JSON.stringify(['matriz', 'policy', 'audit', 'nist']));
      // Sem transições: a medição não pega cores no meio da troca de tema.
      document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend',
        '<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style>'));
    }, theme);
    if (mode === 'privado') await created.addCookies([{ name: 'academy_session', value: token, url: privateUrl }]);
    return created;
  };
  const urlFor = (mode, route) => `${mode === 'privado' ? privateUrl + '/' : publicUrl}#/${route}`;
  return { context, urlFor };
}

test('Contraste AA em quatro larguras e dois temas; sem corte nem sobreposição em 1024 e 768 px', { skip, timeout: 600000 }, async t => {
  const { context, urlFor } = await environment(t);
  const failures = [];
  const combos = [1440, 1024, 768, 390].flatMap(width => ['light', 'dark'].flatMap(theme => ['privado', 'publico'].map(mode => ({ width, theme, mode }))));
  for (let index = 0; index < combos.length; index += 4) {
    await Promise.all(combos.slice(index, index + 4).map(async ({ width, theme, mode }) => {
      const browserContext = await context({ width, theme, mode });
      const page = await browserContext.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const route of routes) {
        await page.goto(urlFor(mode, route));
        await page.locator('#app h1').first().waitFor();
        await page.waitForTimeout(100);
        const where = `${mode} ${width}px ${theme === 'dark' ? 'escuro' : 'claro'} #/${route}`;
        for (const problem of await page.evaluate(auditContrast)) failures.push(`${where}: ${problem}`);
        if (width === 1024 || width === 768) for (const problem of await page.evaluate(auditScreen)) failures.push(`${where}: ${problem}`);
      }
      if (errors.length) failures.push(`${mode} ${width}px ${theme}: erros de página ${errors.join(' | ')}`);
      await browserContext.close();
    }));
  }
  assert.deepEqual(failures, []);
});

test('Teclado: atalho para o conteúdo, foco sempre visível, busca com Ctrl+K e Esc; dicas abrem por foco e por toque', { skip, timeout: 120000 }, async t => {
  const { context, urlFor } = await environment(t);
  const desktop = await context({ width: 1440 });
  const page = await desktop.newPage();
  await page.goto(urlFor('publico', 'dashboard'));
  await page.locator('#app h1').first().waitFor();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.action), 'skip-content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
  // Os próximos 25 elementos focáveis mostram indicador de foco visível (contorno ou sombra) e ficam na tela.
  const invisible = [];
  for (let step = 0; step < 25; step++) {
    await page.keyboard.press('Tab');
    const state = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const indicator = (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || (style.boxShadow && style.boxShadow !== 'none');
      return { name: `${element.tagName.toLowerCase()} ${(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 40)}`,
        indicator, onScreen: rect.bottom > 0 && rect.top < innerHeight && rect.width > 0 };
    });
    if (state && (!state.indicator || !state.onScreen)) invisible.push(state);
  }
  assert.deepEqual(invisible, []);
  // Dica por foco: um termo com dica abre o balão ao receber foco pelo teclado.
  const tip = page.locator('.dashboard-posture button[data-infotip]').first();
  await tip.focus();
  await page.locator('#interaction-info-tip').waitFor();
  assert.ok((await page.locator('#interaction-info-tip').innerText()).trim().length > 0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  const search = page.locator('dialog[open]');
  await search.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.tagName.toLowerCase()), 'input');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await desktop.close();

  // Dica por toque (390 px, tela sensível ao toque): tocar no botão de informação abre o balão.
  const phone = await context({ width: 390, height: 844 });
  const mobile = await phone.newPage();
  await mobile.goto(urlFor('publico', 'dashboard'));
  await mobile.locator('#app h1').first().waitFor();
  const button = mobile.locator('.dashboard-posture button[data-infotip]').first();
  await button.scrollIntoViewIfNeeded();
  await button.tap();
  await mobile.locator('#interaction-info-tip').waitFor();
  const box = await mobile.locator('.info-tip').first().boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 391, JSON.stringify(box));
  await phone.close();
});
