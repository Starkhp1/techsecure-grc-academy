// Fase 3 · bloco 3D: textos e acabamento. Siglas explicadas na primeira ocorrência de cada tela, modo Público
// sem preparação para entrevista, bloco "O que fazer agora" no Dashboard do modo Privado, aula guiada apontando
// para #/matriz e verificação automática de todas as telas no Chromium (1440 e 390 px, temas claro e escuro).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { referencePhase1 } from '../src/phase1.mjs';
import { referenceTourCatalog } from '../src/tour-content.mjs';
import { referenceGuidedLesson } from '../src/guided-lesson-state.mjs';
import { buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';
import { renderInteractionRecord } from '../web/interactions.js';
import { renderDashboard, renderPortfolioProgress, todoItems } from '../web/dashboard.js';
import { termHintIds, termHintMatchers } from '../web/term-hints.js';
import { auditScreen } from './screen-audit.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false;
const visibleText = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const dashboardHelpers = {
  heading: (eyebrow, title, sub, actions) => `<h1>${title}</h1>${actions}`, chart: () => '', icon: () => '', date: value => String(value),
};

test('Glossário: toda sigla da lista de dicas existe no glossário de referência', () => {
  const glossary = referencePhase1().catalog.glossary;
  assert.equal(termHintMatchers(glossary).length, termHintIds.length);
  assert.ok(termHintIds.includes('mfa') && termHintIds.includes('nist-csf') && termHintIds.includes('iso-27001'));
});

test('Modo Público: sem "Como explicar em entrevista", sem cartões de entrevista e sem cronograma pessoal', () => {
  const state = publicDataset();
  const catalog = state.phase1.catalog;
  assert.ok(catalog.glossary.length > 60);
  assert.equal(catalog.glossary.some(concept => 'interviewAnswer' in concept), false);
  assert.deepEqual(catalog.interviewCards, []);
  assert.deepEqual(catalog.studySchedule, []);
  assert.doesNotMatch(JSON.stringify(state), /Como explicar em entrevista|preparação para entrevista/i);
  const record = renderInteractionRecord(state, 'glossary~mfa');
  assert.match(record, /Aplicação na TechSecure/);
  assert.doesNotMatch(record, /Como explicar em entrevista/);
  // O modo Privado continua exibindo o campo, que é material de estudo pessoal.
  const reference = referencePhase1();
  const privateRecord = renderInteractionRecord({ readOnly: false, phase1: reference }, 'glossary~mfa');
  assert.match(privateRecord, /Como explicar em entrevista/);
  // Barra lateral impessoal nas telas públicas.
  assert.match(renderPortfolioProgress(state), />Portfólio</);
  assert.doesNotMatch(renderPortfolioProgress(state), /Seu portfólio|Seu estudo/);
  assert.match(renderPortfolioProgress({ ...state, readOnly: false, dashboard: { ...state.dashboard,
    projects: { ...state.dashboard.projects, study: { percent: 0 } } } }), /Seu portfólio/);
});

test('O que fazer agora: pendências contadas sem alterar dados e com link para a lista filtrada', () => {
  const state = {
    plans: [
      { id: 'p1', riskId: 'R-02', deadline: '2020-01-01', status: 'Pendente' },
      { id: 'p2', riskId: 'R-03', deadline: '2999-01-01', status: 'Pendente' },
      { id: 'p3', riskId: 'R-04', deadline: '2020-01-01', status: 'Concluído' },
    ],
    attempts: [{ id: 'a1', riskId: 'R-07' }, { id: 'a2', riskId: 'R-08' }],
    evaluations: [{ attemptId: 'a2' }],
    risks: [{ id: 'R-01', probability: 4, impact: 4 }, { id: 'R-02', probability: 4, impact: 5, residualAssessment: { probability: 2, impact: 3 } }, { id: 'R-09' }],
    phase1: { catalog: { auditFindings: [{ id: 'NC-01', priority: 'Crítica' }, { id: 'NC-02', priority: '' }] } },
  };
  const before = JSON.stringify(state);
  const items = todoItems(state);
  assert.deepEqual(items.map(item => [item.key, item.count, item.ids]), [
    ['overdue', 1, ['R-02']], ['actions', 0, []], ['related', 0, []], ['reassess', 0, []], ['waiting', 1, ['R-07']], ['residual', 1, ['R-01']],
    ['trace', 0, []], ['coherence', 0, []], ['priority', 1, ['NC-02']],
  ]);
  assert.match(items[0].href, /^#\/plans\?/);
  assert.match(decodeURIComponent(items[0].href), /Atrasado/);
  assert.equal(items.find(item => item.key === 'residual').href, '#/matriz?mode=residual');
  assert.equal(JSON.stringify(state), before);

  const reference = publicDataset();
  const privateHtml = renderDashboard({ ...reference, readOnly: false }, dashboardHelpers);
  assert.match(privateHtml, /data-dashboard-todo/);
  assert.match(visibleText(privateHtml), /O que fazer agora/);
  assert.match(visibleText(privateHtml), /riscos sem avaliação residual/);
  assert.doesNotMatch(renderDashboard(reference, dashboardHelpers), /O que fazer agora/);
  assert.doesNotMatch(renderDashboard({ ...reference, readOnly: false }, { ...dashboardHelpers, guided: true }), /O que fazer agora/);
  // Sem pendência, o bloco explica o que foi verificado em vez de ficar vazio.
  const clean = renderDashboard({ ...reference, readOnly: false, risks: [], plans: [], attempts: [],
    phase1: { ...reference.phase1, catalog: { ...reference.phase1.catalog, auditFindings: [], auditActions: [], auditCriteria: [] } } }, dashboardHelpers);
  assert.match(visibleText(clean), /Sem pendências nos pontos acompanhados/);
});

test('Aula guiada e tour: nenhum passo aponta para #/risks, no código e no banco novo', t => {
  assert.doesNotMatch(JSON.stringify(referenceTourCatalog()), /#\/risks\b/);
  assert.doesNotMatch(JSON.stringify(referenceGuidedLesson()), /#\/risks\b/);
  assert.match(JSON.stringify(referenceGuidedLesson()), /#\/matriz/);
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-3d-rotas-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  for (const table of ['tour_steps', 'guided_lesson_steps', 'guided_lesson_chapters']) {
    assert.doesNotMatch(JSON.stringify(app.store.all(`SELECT * FROM ${table}`)), /#\/risks\b/, table);
  }
});

test('No navegador: a verificação de telas detecta texto inválido, vazio sem explicação, corte e sobreposição', {
  skip: browserSkip, timeout: 60000,
}, async () => {
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.setContent(`<div id="app">
      <p>Total: undefined</p>
      <section class="card" style="height:80px"></section>
      <table><thead><tr><th>Coluna</th></tr></thead><tbody></tbody></table>
      <div style="width:60px;overflow:hidden;white-space:nowrap">Texto longo que não cabe na caixa</div>
      <div style="position:relative;height:40px"><span style="position:absolute;left:0;top:0">Primeiro</span><span style="position:absolute;left:10px;top:2px">Segundo</span></div>
      <div style="width:1200px">Largo</div></div>`);
    const problems = (await page.evaluate(auditScreen)).join('\n');
    assert.match(problems, /texto inválido: undefined/);
    assert.match(problems, /bloco sem texto/);
    assert.match(problems, /tabela sem linhas nem explicação/);
    assert.match(problems, /texto cortado/);
    assert.match(problems, /texto sobreposto/);
    assert.match(problems, /rolagem horizontal da página/);
    // Corte intencional, com reticências e o texto completo no title, não é problema.
    await page.setContent('<div id="app"><div class="card"><div title="Texto completo" style="width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Texto longo que não cabe</div></div></div>');
    assert.deepEqual(await page.evaluate(auditScreen), []);
  } finally {
    await browser.close();
  }
});

test('No navegador: todas as telas dos dois modos, em 1440 e 390 px e nos temas claro e escuro, sem dado ausente, vazio sem texto, corte ou sobreposição', {
  skip: browserSkip, timeout: 300000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-3d-'));
  const site = mkdtempSync(path.join(tmpdir(), 'techsecure-3d-site-'));
  const app = createApp({ dataDir, port: 0 });
  const preview = createStaticServer({ root: site, basePath: '/portfolio-grc/' });
  t.after(async () => {
    await preview.close();
    await app.close();
    rmSync(site, { recursive: true, force: true });
    rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 });
  });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-3d', password: 'senha-local-teste-3d' }, true);
  const { token } = createSession(app.store, user.id);
  const privateUrl = await app.start();
  // siteUrl vazio, explícito: o site.config.json versionado traz o endereço publicado, cujo caminho não é /portfolio-grc/.
  await buildPublic({ outDir: site, config: { basePath: '/portfolio-grc/', siteUrl: '' }, ogImage: 'fallback' });
  const publicUrl = await preview.start();
  const shared = ['dashboard', 'matriz', 'matriz?mode=residual', 'matriz?mode=compare', 'risk/R-02', 'plans', 'policy', 'policy/PSI-06',
    'audit', 'audit?view=plano', 'audit?view=constatacoes', 'audit?view=acoes', 'audit/AUD-04', 'audit/NC-01', 'nist', 'nist?view=plano',
    'nist/PR-01', 'reports', 'estudos', 'estudos/mfa', 'portfolio'];
  const modes = [
    ['Privado', privateUrl + '/', [...shared, 'journey', 'exercise/R-07', 'entrevistas', 'history', 'settings', 'project1', 'registros/control~A.5.1']],
    ['Público', publicUrl, ['inicio', ...shared]],
  ];
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  const failures = [];
  try {
    await Promise.all([[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'light'], [390, 844, 'dark']].map(async ([width, height, theme]) => {
      for (const [mode, base, routes] of modes) {
        const mobile = width < 600;
        const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR', reducedMotion: 'reduce' });
        if (mode === 'Privado') await context.addCookies([{ name: 'academy_session', value: token, url: privateUrl }]);
        await context.addInitScript(value => localStorage.setItem('techsecure-theme', value), theme);
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        for (const route of routes) {
          const where = `${mode} ${width}px ${theme === 'dark' ? 'escuro' : 'claro'} #/${route}`;
          await page.goto(base + '#/' + route);
          await page.locator('#app h1').first().waitFor();
          await page.waitForTimeout(200);
          for (const problem of await page.evaluate(auditScreen)) failures.push(`${where}: ${problem}`);
          // Uma dica por termo em cada tela.
          const hinted = await page.$$eval('#main-content .term-hint', nodes => nodes.map(node => node.dataset.infotipGlossary));
          if (new Set(hinted).size !== hinted.length) failures.push(`${where}: termo explicado mais de uma vez`);
          if (mode === 'Público') {
            const text = await page.locator('#app').innerText();
            const personal = text.match(/Como explicar em entrevista|Preparação para entrevista|Como apresentar este projeto|\bvocê\b|Seu portfólio|Seu estudo/gi);
            if (personal) failures.push(`${where}: texto de preparação ou em segunda pessoa (${personal.join(', ')})`);
          }
        }
        if (errors.length) failures.push(`${mode} ${width}px ${theme}: erros de página ${errors.join(' | ')}`);
        await context.close();
      }
    }));
    assert.deepEqual(failures, []);

    // Dica de sigla: abre o cartão do glossário com o link para a Central de Estudos.
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(publicUrl + '#/audit');
    const hint = page.locator('#main-content .term-hint').first();
    await hint.click();
    const popover = page.locator('#interaction-info-popover');
    await popover.waitFor({ state: 'visible' });
    assert.match(await popover.innerText(), /Ver na Central de Estudos/);
    // Dashboard: o bloco de pendências existe só no modo Privado.
    await page.goto(publicUrl + '#/dashboard');
    await page.locator('#app h1').first().waitFor();
    assert.equal(await page.locator('[data-dashboard-todo]').count(), 0);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addCookies([{ name: 'academy_session', value: token, url: privateUrl }]);
    const privatePage = await context.newPage();
    await privatePage.goto(privateUrl + '/#/dashboard');
    await privatePage.locator('[data-dashboard-todo]').waitFor();
    assert.match(await privatePage.locator('[data-dashboard-todo]').innerText(), /O que fazer agora/);
  } finally {
    await browser.close();
  }
});
