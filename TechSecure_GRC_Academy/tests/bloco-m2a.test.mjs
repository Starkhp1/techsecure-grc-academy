// Bloco M2a · cabeçalho compacto no celular e Portfólio mais curto (MODERNIZAÇÃO 1.6 e 3.2). Só exibição.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { publicDataset } from '../src/public-dataset.mjs';
import { foldCard, kpiCard, pageHeader } from '../web/components.js';
import { renderPortfolio } from '../web/portfolio.js';
import { buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;
const helpers = {
  heading: pageHeader, btn: (label, action) => `<button class="btn" data-action="${action}">${label}</button>`,
  icon: () => '', field: () => '', status: label => `<span>${label}</span>`,
};

test('Componentes: cabeçalho com "Mais ações", cartão recolhível no celular e cartão de indicador', () => {
  const head = pageHeader('PROJETO 03', 'Auditoria ISO 27001', 'Simulação', '<button class="btn primary">Exportar</button><button class="btn">Sobre</button>');
  assert.match(head, /<div class="page-head"><div class="page-head-titles">/);
  assert.match(head, /<button type="button" class="btn small head-more" data-action="head-more" aria-expanded="false" hidden>Mais ações<\/button>/);
  const fold = foldCard({ title: 'Contexto', body: '<p>x</p>' });
  assert.match(fold, /^<details class="card fold-card " data-collapse-mobile open>/);
  assert.match(fold, /<summary class="fold-card-summary"><h2>Contexto<\/h2>/);
  assert.doesNotMatch(foldCard({ title: 'Fixo', body: '', mobile: false }), /data-collapse-mobile/);
  assert.equal(kpiCard('31', 'controles do Anexo A mapeados', 'na SoA'),
    '<li class="portfolio-kpi"><strong>31</strong><span>controles do Anexo A mapeados</span><small>na SoA</small></li>');
});

test('Portfólio: mapa detalhado, contexto, entrevista e conclusões são cartões recolhíveis no celular; alvos do tour mantidos', () => {
  const state = publicDataset();
  const html = renderPortfolio(state, helpers);
  const folds = [...html.matchAll(/<details class="card fold-card[^"]*"[^>]*data-collapse-mobile open>\s*<summary class="fold-card-summary"><h2[^>]*>([^<]+)<\/h2>/g)].map(match => match[1]);
  assert.deepEqual(folds, ['Mapa de rastreabilidade', 'Contexto e metodologias', 'Resumo do projeto', 'Conclusões e lições aprendidas']);
  for (const target of ['trace-R-02', 'trace-R-03', 'trace-R-06', 'portfolio-exports']) assert.match(html, new RegExp(`data-tour-target="${target}"`));
  assert.match(html, /class="card-body portfolio-overview"/);
  // Primeira tela e diagrama continuam fora dos cartões recolhíveis.
  assert.ok(html.indexOf('portfolio-hero') < html.indexOf('<details'));
  assert.ok(html.indexOf('data-trace-diagram') < html.indexOf('<details'));
});

async function publicSite(t) {
  const site = mkdtempSync(path.join(tmpdir(), 'techsecure-m2a-'));
  await buildPublic({ outDir: site, ogImage: 'fallback' });
  const server = createStaticServer({ root: site, basePath: '/' });
  const url = await server.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(async () => { await browser.close(); await server.close(); rmSync(site, { recursive: true, force: true }); });
  return { url, browser };
}

test('No navegador (390 px): Portfólio em até 6 telas, cabeçalho compacto e "Tour guiado" em "Mais ações"', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, browser } = await publicSite(t);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => localStorage.setItem('techsecure-theme', 'light'));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '#/portfolio');
  await page.locator('#app h1').first().waitFor();
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  assert.ok(screens <= 6, `Portfólio com ${screens.toFixed(1)} telas no celular`);
  assert.equal(await page.locator('details[data-collapse-mobile][open]').count(), 0);
  assert.equal(await page.locator('details[data-collapse-mobile]').count(), 4);
  // Portfólio: "Modo apresentação" em destaque; o Excel fica em "Mais ações".
  assert.equal(await page.locator('.page-head .head-primary').getAttribute('data-action'), 'presentation-open');
  assert.equal(await page.locator('[data-action="presentation-open"]').isVisible(), true);
  assert.equal(await page.locator('.page-head [data-tour-target="portfolio-exports"]').isVisible(), false);
  // Cabeçalho: só a ação principal visível; as demais (inclusive o tour) em "Mais ações".
  for (const route of ['portfolio', 'dashboard', 'matriz', 'audit', 'nist']) {
    await page.goto(url + '#/' + route);
    await page.locator('#app h1').first().waitFor();
    const start = await page.evaluate(() => {
      const head = document.querySelector('.page-head');
      let next = head.nextElementSibling;
      while (next && !next.getBoundingClientRect().height) next = next.nextElementSibling;
      return ((next ?? head).getBoundingClientRect().top + scrollY) / innerHeight;
    });
    assert.ok(start < 0.45, `#/${route}: conteúdo começa em ${Math.round(start * 100)}% da tela`);
  }
  await page.goto(url + '#/audit');
  await page.locator('#app h1').first().waitFor();
  const more = page.locator('[data-action="head-more"]');
  assert.match(await more.innerText(), /^Mais ações \(\d\)$/);
  const tour = page.locator('[data-action="tour-start"]');
  assert.equal(await tour.isVisible(), false);
  assert.equal(await page.locator('.page-head .head-actions [data-action="tour-start"]').count(), 1);
  assert.equal(await page.locator('.page-head .head-primary').count(), 1);
  await more.tap();
  assert.equal(await more.getAttribute('aria-expanded'), 'true');
  assert.equal(await tour.isVisible(), true);
  // O tour abre sozinho o mapa detalhado recolhido quando aponta para uma linha dele.
  await tour.tap();
  const dialog = page.getByRole('dialog', { name: /.+/, includeHidden: false });
  await dialog.locator('[data-tour-choice="full"]').tap();
  let opened = false;
  for (let step = 0; step < 80 && !opened; step++) {
    opened = await page.evaluate(() => document.querySelector('details.portfolio-trace')?.open === true
      && Boolean(document.querySelector('.tour-spotlight-visible')));
    if (!opened) await dialog.locator('[data-tour-control="next"]').tap();
  }
  assert.ok(opened, 'O tour completo chegou ao mapa detalhado e o abriu.');
  assert.equal(await page.locator('[data-tour-target="trace-R-02"]').isVisible(), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test('No navegador (1440 px): nada muda no desktop — cartões abertos, sem "Mais ações" e tour na linha própria', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, browser } = await publicSite(t);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url + '#/portfolio');
  await page.locator('#app h1').first().waitFor();
  assert.equal(await page.locator('details[data-collapse-mobile][open]').count(), 4);
  assert.equal(await page.locator('[data-action="head-more"]').isVisible(), false);
  assert.equal(await page.locator('.tour-entry [data-action="tour-start"]').count(), 1);
  // Ao estreitar a janela para celular, a tela é remontada com o cabeçalho compacto.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector('.page-head .head-actions [data-action="tour-start"]'));
  assert.equal(await page.locator('details[data-collapse-mobile][open]').count(), 0);
  await page.close();
});
