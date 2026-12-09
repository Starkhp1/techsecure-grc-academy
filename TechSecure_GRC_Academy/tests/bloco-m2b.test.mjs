// Bloco M2b · Dashboard em camadas (MODERNIZAÇÃO 1.1): faixa de indicadores, "O que fazer agora" compacto e abas
// com a aba no endereço. Os números e os gráficos são os mesmos; só a organização da tela muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { dashboardSections, renderDashboard } from '../web/dashboard.js';
import { pageHeader } from '../web/components.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;
const helpers = { heading: pageHeader, chart: type => `<div data-grc-chart="${type}"></div>`, icon: () => '', date: value => String(value) };
const clone = value => JSON.parse(JSON.stringify(value));
const visible = html => html.replace(/<section role="tabpanel"[^>]*hidden>[\s\S]*?<\/section>(?=\s*<section role="tabpanel"|\s*<\/div>)/g, '');

test('Abas Riscos · Auditoria · NIST · Projetos: todos os gráficos continuam na página e só a aba escolhida aparece', () => {
  const state = publicDataset();
  assert.deepEqual(dashboardSections.map(([, label]) => label), ['Riscos', 'Auditoria', 'NIST', 'Projetos']);
  const html = renderDashboard(state, helpers);
  assert.match(html, /role="tablist" aria-label="Seções do Dashboard"/);
  assert.match(html, /id="tab-dashboard-riscos"[^>]*aria-selected="true"/);
  for (const [id] of dashboardSections) assert.match(html, new RegExp(`data-tab-panel="dashboard:${id}"`));
  assert.equal((html.match(/data-tab-panel="dashboard:[a-z]+"[^>]*hidden>/g) ?? []).length, 3);
  assert.deepEqual([...html.matchAll(/data-dashboard-chart="([^"]+)"/g)].map(match => match[1]), ['Matriz_de_riscos', 'Criticidade_dos_riscos',
    'Planos_de_tratamento', 'Resultados_da_auditoria', 'NCs_por_categoria', 'Evolucao_das_acoes', 'Radar_NIST', 'Atual_e_alvo_NIST']);
  const audit = renderDashboard(state, { ...helpers, section: 'auditoria' });
  assert.match(audit, /id="tab-dashboard-auditoria"[^>]*aria-selected="true"/);
  assert.doesNotMatch(audit, /data-tab-panel="dashboard:auditoria"[^>]*hidden/);
  assert.match(renderDashboard(state, { ...helpers, section: 'inexistente' }), /id="tab-dashboard-riscos"[^>]*aria-selected="true"/);
  // Alvos da Aula guiada no Dashboard continuam na página (mesmo os que ficam em outra aba).
  for (const target of ['data-tour-target="posture"', 'data-tour-target="dashboard-matrix"', 'class="stats dashboard-kpis"', 'data-dashboard-chart="Evolucao_das_acoes"']) {
    assert.ok(html.includes(target), target);
  }
  // A Aula guiada ativa a aba escondida antes de apontar (mesmo mecanismo dos cartões recolhidos).
  assert.match(readFileSync(path.join(root, 'web/tour-presentation.js'), 'utf8'), /\[data-tab-panel\]\[hidden\][\s\S]{0,80}revealPanel\(parent\)/);
});

test('Faixa de indicadores: maior exposição, conformidade, lacuna NIST e prazos vencidos (Privado) ou ações em aberto (Público)', () => {
  const state = publicDataset();
  const strip = renderDashboard(state, helpers).split('class="card dashboard-posture"')[1].split('</section>')[0];
  const cards = [...strip.matchAll(/class="dashboard-kpi kpi-tone-([a-z]+)"><h3>([^<]+)/g)].map(match => [match[2], match[1]]);
  assert.deepEqual(cards, [['Maior exposição', 'critical'], ['Conformidade da amostra', 'neutral'], ['Lacuna NIST', 'neutral'], ['Ações em aberto', 'neutral']]);
  assert.match(strip, /<span class="kpi-value">20\/25<\/span>/);
  assert.match(strip, /18,18%<\/a>/);
  assert.match(strip, /2 conformes de 11 critérios avaliados/);
  assert.match(strip, /<span class="kpi-value">2,42<\/span>/);
  assert.match(strip, />21<\/a>/);
  assert.deepEqual([...strip.matchAll(/href="#\/risk\/(R-\d{2})"/g)].map(match => match[1]), ['R-02', 'R-06', 'R-04']);
  assert.doesNotMatch(strip, /kpi-trend/, 'Sem série semanal no site público: sem seta de tendência.');
  // Privado com duas semanas registradas: setas de tendência pela série semanal.
  const priv = { ...clone(state), readOnly: false, attempts: [], evaluations: [], changes: [], documents: [], settings: { ...state.settings, profile: {} } };
  priv.dashboard.weekly = [
    { week: '2026-11-30', recordedAt: '2026-12-02T12:00:00.000Z', risks: { critical: 2 }, auditRate: 9.09, nist: { gap: 2.6 } },
    { week: '2026-12-07', recordedAt: '2026-12-09T12:00:00.000Z', risks: { critical: 1 }, auditRate: 18.18, nist: { gap: 2.42 } },
  ];
  const privStrip = renderDashboard(priv, helpers).split('class="card dashboard-posture"')[1].split('</section>')[0];
  assert.match(privStrip, /<h3>Prazos vencidos<\/h3>/);
  assert.match(privStrip, /kpi-trend kpi-trend-good">▼ 1 risco crítico desde a semana de 30\/11\/2026/);
  assert.match(privStrip, /kpi-trend kpi-trend-good">▲ 9,09 p\.p\. desde a semana de 30\/11\/2026/);
  assert.match(privStrip, /kpi-trend kpi-trend-good">▼ 0,18 desde a semana de 30\/11\/2026/);
});

test('"O que fazer agora" compacto: uma linha por item, regra na dica ⓘ, atrasados em destaque e botão com nome acessível', () => {
  const state = { ...clone(publicDataset()), readOnly: false, attempts: [], evaluations: [], documents: [], settings: { ...publicDataset().settings, profile: {} } };
  const html = renderDashboard(state, helpers);
  const todo = html.split('class="card dashboard-todo"')[1].split('</section>')[0];
  const items = [...todo.matchAll(/<li data-todo="([a-z]+)" class="dashboard-todo-item( dashboard-todo-urgent)?">/g)];
  assert.ok(items.length > 0);
  for (const [, key, urgent] of items) assert.equal(Boolean(urgent), ['overdue', 'actions'].includes(key), key);
  assert.match(todo, /class="grc-chart-info dashboard-rule-tip" aria-label="Regra: /);
  assert.match(todo, /class="btn small dashboard-todo-cta" href="[^"]+" aria-label="[^"]+"><span>/);
  assert.doesNotMatch(todo, /<p class="muted">/, 'A explicação técnica saiu do texto corrido.');
});

test('No navegador: aba no endereço, troca por clique e por teclado, Aula guiada abre a aba certa; Dashboard mais curto', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m2b-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m2b', password: 'senha-local-teste-m2b' }, true);
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(async () => { await browser.close(); await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: 'academy_session', value: token, url }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '/#/dashboard');
  await page.locator('#app h1').first().waitFor();
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  assert.ok(screens <= 3.2, `Dashboard com ${screens.toFixed(1)} telas`);
  assert.equal(await page.locator('[data-tab-panel="dashboard:riscos"]').isVisible(), true);
  await page.locator('#tab-dashboard-auditoria').click();
  assert.match(await page.evaluate(() => location.hash), /secao=auditoria/);
  assert.equal(await page.locator('[data-dashboard-chart="Evolucao_das_acoes"]').isVisible(), true);
  assert.equal(await page.locator('[data-tab-panel="dashboard:riscos"]').isVisible(), false);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-dashboard-nist');
  assert.equal(await page.locator('[data-tab-panel="dashboard:nist"]').isVisible(), true);
  await page.reload();
  await page.locator('#app h1').first().waitFor();
  assert.equal(await page.locator('#tab-dashboard-nist').getAttribute('aria-selected'), 'true');
  // Mecanismo usado pela Aula guiada: um painel escondido é ativado antes de apontar.
  await page.goto(url + '/#/dashboard');
  await page.locator('#app h1').first().waitFor();
  await page.evaluate(async () => {
    const { revealPanel } = await import('/components.js');
    revealPanel(document.querySelector('[data-dashboard-chart="Evolucao_das_acoes"]').closest('[data-tab-panel]'));
  });
  assert.equal(await page.locator('[data-dashboard-chart="Evolucao_das_acoes"]').isVisible(), true);
  assert.equal(await page.locator('#tab-dashboard-auditoria').getAttribute('aria-selected'), 'true');
  assert.deepEqual(errors, []);
});
