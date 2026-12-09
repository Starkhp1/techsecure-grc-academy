// Bloco M1 · Vitrine: Portfólio como página de apresentação (1.2), matriz com paleta própria no tema escuro (1.3) e
// tema automático (1.4). Só exibição: nenhum registro nem cálculo muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publicDataset } from '../src/public-dataset.mjs';
import { readSiteConfig, readSiteInfo, validateSiteConfig } from '../src/site-config.mjs';
import { createApp } from '../server.mjs';
import { localRequest } from './transport.mjs';
import { riskChainIds } from '../src/trace-links.mjs';
import { portfolioHighlights, projectResults, renderPortfolio } from '../web/portfolio.js';
import { traceDiagram } from '../web/trace-diagram.js';
import { presentationSlides } from '../web/presentation.js';
import { darkInk, riskLegend, riskPaletteCss, riskTone } from '../web/risk-palette.js';
import { renderRiskMatrix } from '../web/risk-matrix.js';
import { buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;
const helpers = {
  heading: (...parts) => parts.join(' '), btn: (label, action) => `<button data-action="${action}">${label}</button>`,
  icon: () => '', field: () => '', status: label => `<span>${label}</span>`,
};
const clone = value => JSON.parse(JSON.stringify(value));

test('Nome e frase vêm do site.config.json, nunca do código; o conjunto de dados público continua sem nome', async t => {
  const { config } = readSiteConfig();
  const state = publicDataset();
  assert.deepEqual(readSiteInfo(), { publicName: config.publicName, tagline: config.tagline, githubUrl: config.githubUrl });
  assert.equal(state.site, undefined);
  assert.ok(!JSON.stringify(state).includes(config.publicName));
  // Demonstração do servidor: nome e frase nas meta tags da página, como no site público.
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m1-demo-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const demo = await (await localRequest(app, '/demo')).text();
  const attr = value => value.replaceAll('"', '&quot;');
  assert.ok(demo.includes(`<meta name="author" content="${attr(config.publicName)}">`));
  assert.ok(demo.includes(`<meta name="techsecure-tagline" content="${attr(config.tagline)}">`));
  assert.ok(config.tagline.length > 20);
  for (const file of ['web/portfolio.js', 'web/presentation.js', 'web/trace-diagram.js']) {
    const source = readFileSync(path.join(root, file), 'utf8');
    assert.ok(!source.includes(config.publicName) && !source.includes(config.tagline.slice(0, 40)), file);
  }
  const html = renderPortfolio(clone(state), helpers, { site: { publicName: 'Nome Configurado', tagline: 'Frase configurada para o teste.', githubUrl: '' } });
  assert.match(html, /<h2 id="portfolio-hero-title">Nome Configurado<\/h2>/);
  assert.match(html, /Frase configurada para o teste\./);
  const base = { publicName: 'Nome', siteTitle: 'Título', description: 'Descrição' };
  for (const tagline of ['contato@exemplo.com', 'Ligue (11) 98765-4321', 'x'.repeat(221)]) {
    assert.throws(() => validateSiteConfig({ ...base, tagline }), /site\.config\.json inválido/, tagline.slice(0, 20));
  }
  assert.equal(validateSiteConfig({ ...base }).config.tagline, '');
});

test('Primeira tela: quatro números calculados, SoA como "mapeados", quatro projetos e "Ver matriz" no lugar da matriz', () => {
  const state = publicDataset();
  const highlights = portfolioHighlights(state);
  assert.deepEqual(highlights.map(([value]) => value), ['10', '18,18%', '2,42', '31']);
  assert.deepEqual(highlights[3].slice(0, 2), ['31', 'controles do Anexo A mapeados']);
  assert.match(highlights[0][2], /1 crítico · maior: R-02 \(20\/25\)/);
  assert.equal(highlights[1][2], '2 conformes de 11 critérios avaliados');
  assert.deepEqual(projectResults(state), [
    '10 riscos avaliados; maior exposição: R-02 (20/25 · Crítico)', '20 seções: 13 originais e 7 propostas complementares',
    '18,18% de conformidade na amostra; 9 constatações', 'Perfil atual 0,67 → alvo 3,08 (lacuna 2,42)',
  ]);
  const html = renderPortfolio({ ...state, readOnly: false, documents: [], settings: { ...state.settings, profile: {} }, user: { name: 'x' } }, helpers);
  const hero = html.split('class="card portfolio-hero"')[1].split('</section>')[0];
  assert.doesNotMatch(hero, /implementad|verificad/i);
  assert.match(hero, /data-tour-target="portfolio-seal"/);
  assert.match(hero, /Projeto educacional simulado/);
  assert.equal((hero.match(/class="card portfolio-project-card"/g) ?? []).length, 4);
  assert.match(hero, /href="#\/matriz">Ver matriz</);
  assert.doesNotMatch(html, /data-risk-matrix|portfolio-risk-matrix/);
  assert.match(html, /data-action="presentation-open"/);
  // Alvos do tour e da Aula guiada continuam na página.
  for (const target of ['trace-R-02', 'trace-R-03', 'trace-R-06', 'portfolio-exports']) assert.match(html, new RegExp(`data-tour-target="${target}"`));
  assert.match(html, /class="card card-body portfolio-overview"/);
});

test('Diagrama: mesma cadeia do mapa, as seis etapas sempre presentes e "Sem vínculo" explícito com o motivo', () => {
  const state = publicDataset();
  const r02 = traceDiagram(state, 'R-02');
  assert.equal((r02.match(/data-trace-stage=/g) ?? []).length, 6);
  const chain = riskChainIds(state, 'R-02');
  for (const id of [...chain.policy, ...chain.controls, ...chain.audit, ...chain.findings, ...chain.practices, ...chain.actions]) assert.ok(r02.includes(`<code>${id}</code>`), id);
  assert.doesNotMatch(r02, /Sem vínculo/);
  const r09 = traceDiagram(state, 'R-09');
  assert.equal((r09.match(/data-trace-stage=/g) ?? []).length, 6);
  assert.match(r09, /data-trace-stage="nist"><h3>NIST CSF 2\.0<\/h3><p class="trace-empty"><span class="pill unknown">Sem vínculo<\/span><span class="muted">Nenhuma das práticas/);
  // Ajuste do M1: a etapa de ações inclui o plano de tratamento do Projeto 1, com a origem de cada item.
  const r09Plan = state.plans.find(plan => plan.riskId === 'R-09');
  const r09Actions = r09.split('data-trace-stage="action"')[1];
  assert.ok(r09Actions.includes('<span class="portfolio-action-origin">Tratamento</span>') && r09Actions.includes(r09Plan.title));
  assert.doesNotMatch(r09Actions.split('</li></ol>')[0], /Sem vínculo/);
  assert.match(r09, /Sem constatação: AUD-08 ficou Conforme\./);
  assert.match(traceDiagram(state, 'R-01'), /data-trace-stage="audit"><h3>Auditoria e constatações<\/h3><p class="trace-empty"><span class="pill unknown">Sem vínculo<\/span><span class="muted">Nenhum critério da amostra/);
  assert.doesNotMatch(traceDiagram(state, 'R-02', { interactive: false }), /href=/);
  const custom = clone(state);
  custom.plans.find(plan => plan.riskId === 'R-02').title = 'Exigir MFA e governar exceções de acesso';
  const r02Actions = traceDiagram(custom, 'R-02').split('data-trace-stage="action"')[1];
  assert.deepEqual([...r02Actions.matchAll(/portfolio-action-origin">(\w+)</g)].map(match => match[1]), ['Tratamento', 'Auditoria', 'NIST']);
  assert.match(r02Actions, /href="#\/risk\/R-02"><span class="portfolio-action-origin">Tratamento<\/span><span>Exigir MFA e governar exceções de acesso<\/span>/);
  const page = renderPortfolio(state, helpers, { traceRisk: 'R-05' });
  assert.match(page, /data-trace-diagram="R-05"/);
  assert.match(page, /data-action="trace-risk" data-id="R-05" aria-pressed="true"/);
  assert.match(renderPortfolio(state, helpers, { traceRisk: 'R-99' }), /data-trace-diagram="R-02"/);
});

test('Modo apresentação: sete slides com os mesmos números, aviso de simulação e cadeia sem links', () => {
  const state = publicDataset();
  const site = readSiteInfo();
  const slides = presentationSlides(state, site);
  assert.deepEqual(slides.map(slide => slide.title), ['Capa', 'Projeto 1 · Matriz de Riscos', 'Projeto 2 · Política de Segurança da Informação',
    'Projeto 3 · Auditoria ISO 27001', 'Projeto 4 · Avaliação NIST CSF 2.0', 'Rastreabilidade', 'Encerramento']);
  assert.ok(slides[0].html.includes(site.publicName) && slides[0].html.includes(site.tagline.slice(0, 30)));
  assert.match(slides[0].html, /controles do Anexo A mapeados/);
  for (const index of [0, 6]) assert.match(slides[index].html, /Projeto educacional simulado/);
  assert.doesNotMatch(slides[5].html, /href=/);
  assert.equal(slides[5].wide, true);
  assert.match(slides[6].html, /https:\/\/github\.com\/Starkhp1/);
});

test('Paleta escura da matriz: distinta da clara, texto claro com contraste AA em todas as pontuações; exportações sem mudança', () => {
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (let score = 1; score <= 25; score++) {
    for (const empty of [false, true]) {
      const light = riskTone(score, undefined, { empty });
      const dark = riskTone(score, undefined, { empty, dark: true });
      assert.notEqual(dark.fill, light.fill, `${score} ${empty}`);
      assert.equal(dark.ink, darkInk);
      assert.ok(ratio(dark.fill, darkInk) >= 4.5, `${score} ${empty} ${dark.fill}`);
    }
  }
  // A rampa clara (Excel, PDF e DOCX) é a padrão: sem a opção dark, nada muda.
  for (const band of riskLegend()) assert.equal(riskTone(band.score).fill, band.fill);
  assert.match(riskPaletteCss(), /body\.theme-dark \.pill\.critical,body\.theme-dark \.risk-cell\.risk-critical\{background:#[0-9A-F]{6};color:#F4F8FB\}/);
  const matrix = renderRiskMatrix({ risks: publicDataset().risks });
  assert.match(matrix, /--rm-fill-l:#[0-9A-F]{6};--rm-ink-l:#[0-9A-F]{6};--rm-solid-l:#[0-9A-F]{6};--rm-muted-l:#[0-9A-F]{6};--rm-fill-d:#[0-9A-F]{6}/);
  assert.match(matrix, /data-matrix-swatches-dark="#[0-9A-F]{6}/);
});

async function publicSite(t) {
  const site = mkdtempSync(path.join(tmpdir(), 'techsecure-m1-'));
  await buildPublic({ outDir: site, ogImage: 'fallback' });
  const server = createStaticServer({ root: site, basePath: '/' });
  const url = await server.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(async () => { await browser.close(); await server.close(); rmSync(site, { recursive: true, force: true }); });
  return { url, browser };
}

test('No navegador: tema automático segue o sistema desde a primeira pintura; escolha salva prevalece; ciclo de três estados', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, browser } = await publicSite(t);
  const open = async (colorScheme, stored) => {
    const context = await browser.newContext({ colorScheme, viewport: { width: 1280, height: 800 } });
    await context.addInitScript(value => {
      if (value) localStorage.setItem('techsecure-theme', value);
      // Tema no momento em que o #app entra na página: prova que não há piscada antes do app carregar.
      new MutationObserver((records, observer) => {
        if (document.querySelector('#app')) { window.__themeWhenApp = document.body.classList.contains('theme-dark'); observer.disconnect(); }
      }).observe(document, { childList: true, subtree: true });
    }, stored ?? null);
    const page = await context.newPage();
    await page.goto(url + '#/portfolio');
    await page.locator('#app h1').first().waitFor();
    return { context, page, dark: () => page.evaluate(() => document.body.classList.contains('theme-dark')) };
  };
  const auto = await open('dark');
  assert.equal(await auto.page.evaluate(() => window.__themeWhenApp), true);
  assert.equal(await auto.page.evaluate(() => document.body.dataset.themeMode), 'auto');
  await auto.page.emulateMedia({ colorScheme: 'light' });
  await auto.page.waitForFunction(() => !document.body.classList.contains('theme-dark'));
  const button = auto.page.locator('[data-action="theme"]');
  assert.match(await button.getAttribute('aria-label'), /^Tema: Automático \(segue o sistema\)\. Mudar para Claro$/);
  await button.click();
  assert.equal(await auto.page.evaluate(() => localStorage.getItem('techsecure-theme')), 'light');
  await auto.page.locator('[data-action="theme"][data-theme-mode="light"]').click();
  assert.equal(await auto.dark(), true);
  assert.equal(await auto.page.evaluate(() => localStorage.getItem('techsecure-theme')), 'dark');
  await auto.page.locator('[data-action="theme"][data-theme-mode="dark"]').click();
  assert.equal(await auto.page.evaluate(() => localStorage.getItem('techsecure-theme')), 'auto');
  assert.equal(await auto.dark(), false);
  await auto.context.close();
  const savedLight = await open('dark', 'light');
  assert.equal(await savedLight.page.evaluate(() => window.__themeWhenApp), false);
  await savedLight.context.close();
  const savedDark = await open('light', 'dark');
  assert.equal(await savedDark.page.evaluate(() => window.__themeWhenApp), true);
  await savedDark.context.close();
});

test('No navegador (site público): diagrama troca de risco pelo botão e modo apresentação navega pelo teclado', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, browser } = await publicSite(t);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '#/portfolio');
  await page.locator('[data-trace-diagram="R-02"]').waitFor();
  // Site público: nome e frase das meta tags gravadas pelo build a partir do site.config.json.
  const { config } = readSiteConfig();
  assert.equal(await page.locator('#portfolio-hero-title').innerText(), config.publicName);
  assert.equal(await page.locator('.portfolio-tagline').innerText(), config.tagline);
  await page.locator('[data-action="trace-risk"][data-id="R-09"]').click();
  await page.locator('[data-trace-diagram="R-09"]').waitFor();
  assert.match(await page.locator('[data-trace-diagram]').innerText(), /Sem vínculo/);
  assert.match(await page.evaluate(() => location.hash), /risco=R-09/);
  assert.equal(await page.locator('[data-action="trace-risk"][aria-pressed="true"]').innerText(), 'R-09');
  const trigger = page.locator('[data-action="presentation-open"]');
  await trigger.click();
  const dialog = page.locator('.presentation[role="dialog"]');
  await dialog.waitFor();
  const count = () => dialog.locator('.presentation-count').innerText();
  assert.equal(await count(), '1 de 7');
  await page.keyboard.press('ArrowRight');
  assert.equal(await count(), '2 de 7');
  await page.keyboard.press('End');
  assert.equal(await count(), '7 de 7');
  assert.match(await dialog.innerText(), /Projeto educacional simulado/);
  await page.keyboard.press('Home');
  assert.equal(await count(), '1 de 7');
  await dialog.locator('[data-presentation="next"]').click();
  assert.equal(await count(), '2 de 7');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.presentation'));
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.action), 'presentation-open');
  assert.deepEqual(errors, []);
  await context.close();
});
