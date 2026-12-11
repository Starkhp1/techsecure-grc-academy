// Bloco M5a: subtítulo da Início com a frase do Portfólio, "Detalhes" do Histórico com comparação legível
// (só os campos alterados) e geradores de exportação carregados só quando o visitante exporta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assets, createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { demoState } from '../src/demo-state.mjs';
import { readSiteConfig } from '../src/site-config.mjs';
import { browserModules, buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';
import { homeTagline, renderHome } from '../web/home.js';
import { changeRows, formatChangeValue, renderChangeDiff } from '../web/change-diff.js';
import { gridTypes, workspaceGridColumns } from '../web/grid-views.js';
import { localRequest } from './transport.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;
const appRoot = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const basePath = '/portfolio-grc/';
const exportOnly = ['export-pdf.js', 'export-docx.js', 'export-report.js', 'export-office.js', 'export-xlsx.js', 'export-xlsx-package.js'];

async function built(t) {
  const outDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m5a-'));
  t.after(() => rmSync(outDir, { recursive: true, force: true, maxRetries: 3 }));
  // siteUrl vazio, explícito: o site.config.json versionado traz o endereço publicado, cujo caminho não é /portfolio-grc/.
  const site = await buildPublic({ outDir, config: { basePath, siteUrl: '' }, ogImage: 'fallback' });
  return { ...site, text: file => readFileSync(path.join(outDir, ...file.split('/')), 'utf8') };
}

function fixture(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m5a-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m5a', password: 'senha-local-teste-m5a' }, true);
  const session = createSession(app.store, user.id);
  const cookie = `academy_session=${session.token}`;
  const headers = { origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' };
  const post = body => localRequest(app, '/api/action', { method: 'POST', headers, body: JSON.stringify(body) });
  const get = async resource => (await localRequest(app, resource, { headers: { cookie } })).json();
  return { app, user, session, cookie, post, get };
}

// ---------- (6) Início ----------

test('Início: subtítulo com o nome e a mesma frase de posicionamento do Portfólio; sem frase, volta o texto genérico', () => {
  const { tagline, publicName } = readSiteConfig().config;
  assert.ok(tagline && publicName, 'O site.config.json de referência tem nome e frase.');
  assert.equal(homeTagline({ publicName, tagline }), `${publicName} · ${tagline}`);
  assert.equal(homeTagline({ tagline }), tagline);
  assert.equal(homeTagline({ publicName }), `Governança, riscos e conformidade aplicados a uma empresa fictícia · ${publicName}`);
  assert.equal(homeTagline({}), 'Governança, riscos e conformidade aplicados a uma empresa fictícia');
  const html = renderHome(demoState(), { site: { publicName, tagline: 'Frase <de> teste' } });
  assert.match(html, /<p class="home-tagline">[^<]*Frase &lt;de&gt; teste<\/p>/, 'A frase é escapada.');
});

// ---------- (5) Detalhes do Histórico ----------

test('Detalhes: cada formato gravado vira tabela Campo · Antes · Depois, só com o que mudou', () => {
  // Edição pela tabela: { field, value } antes e { field, previous, value } depois.
  const grid = changeRows({ field: 'probability', value: 3 }, { recordType: 'risk', field: 'probability', origin: 'Edição na planilha', previous: 3, value: 4 });
  assert.deepEqual(grid.map(row => [row.label, row.before, row.after]), [['Probabilidade', 3, 4]]);
  // O mesmo campo muda de nome conforme o registro.
  assert.equal(changeRows({ status: 'Não avaliado' }, { recordType: 'audit-criterion', status: 'Conforme' })[0].label, 'Resultado');
  assert.equal(changeRows({ field: 'status', value: 'Pendente' }, { recordType: 'action', field: 'status', previous: 'Pendente', value: 'Em andamento' })[0].label, 'Situação da ação');
  // Objeto inteiro: campos iguais e de controle (revision, updatedAt, recordType) ficam de fora; aninhados ganham caminho.
  const risk = changeRows(
    { name: 'Acesso', owner: 'TI', revision: 1, updatedAt: '2026-01-01T10:00:00Z', criteria: { version: 1, low: 4, moderate: 9, high: 16 } },
    { name: 'Acesso', owner: 'Segurança', revision: 2, updatedAt: '2026-02-01T10:00:00Z', criteria: { version: 2, low: 4, moderate: 9, high: 16 } });
  assert.deepEqual(risk.map(row => row.label), ['Responsável', 'Critérios de classificação › Versão']);
  // Vínculos: códigos em português, chave técnica do vínculo oculta.
  const revoked = renderChangeDiff({
    before: { risco: 'R-01', item: 'AUD-03', tipo: 'audit-criterion', relacao: 'evaluated-by' },
    after: { risco: 'R-01', item: 'AUD-03', tipo: 'audit-criterion', relacao: 'evaluated-by', vinculo: 'R-01|audit-criterion|AUD-03|evaluated-by', situacao: 'revogado' } });
  assert.match(revoked, /1 campo alterado/);
  assert.match(revoked, /<th scope="row">Situação<\/th><td>Não informado<\/td><td>revogado<\/td>/);
  assert.doesNotMatch(revoked, /evaluated-by|R-01\|/);
  assert.match(renderChangeDiff({ before: null, after: { risco: 'R-01', tipo: 'audit-criterion', relacao: 'evaluated-by' } }),
    /Critério de auditoria[\s\S]*Avaliado por/);
});

test('Detalhes: criação, evento sem campos, texto longo, valores formatados e campo desconhecido', () => {
  const created = renderChangeDiff({ before: null, after: { recordType: 'audit-evidence', kind: 'encerramento', title: 'Registro', description: '', filename: null } });
  assert.match(created, /Registro criado com estes campos/);
  assert.match(created, /<th scope="col">Valor registrado<\/th>/);
  assert.match(created, /Momento da evidência/);
  assert.doesNotMatch(created, /Descrição|Anexo|recordType/, 'Na criação, campos vazios e internos ficam de fora.');
  assert.match(renderChangeDiff({ before: null, after: null }), /não registra campos/);
  assert.match(renderChangeDiff({ before: { status: 'A' }, after: { status: 'A', updatedAt: 'x' } }), /Nenhum campo mudou/);
  const before = 'A política define o controle de acesso com revisão trimestral dos perfis privilegiados e registro das exceções aprovadas pela área responsável, com prazo de validade.';
  const long = renderChangeDiff({ before: { justification: before }, after: { recordType: 'nist-practice', justification: before.replace('trimestral', 'mensal') } });
  assert.match(long, /<del>trimestral<\/del>/);
  assert.match(long, /<ins>mensal<\/ins>/);
  assert.equal(formatChangeValue(true), 'Sim');
  assert.equal(formatChangeValue(false), 'Não');
  assert.equal(formatChangeValue('2026-11-18'), '18/11/2026');
  assert.equal(formatChangeValue(1234.5), '1.234,5');
  assert.equal(formatChangeValue(['presentation', 'lessons'], 'campos'), 'Apresentação, Lições aprendidas');
  assert.equal(formatChangeValue([]), 'Nenhum');
  assert.equal(formatChangeValue({ source: 'Relatório', confirmed: true }), 'Origem: Relatório · Confirmada: Sim');
  const unknown = renderChangeDiff({ before: { campoNovo: 1 }, after: { campoNovo: 2 } });
  assert.match(unknown, /Campo técnico <code>\(campoNovo\)<\/code>/);
  assert.match(unknown, /"Campo técnico" indica/);
  assert.match(renderChangeDiff({ before: { name: '<b>' }, after: { name: '<i>' } }), /&lt;b&gt;[\s\S]*&lt;i&gt;/);
});

test('Detalhes: rótulo em português para todo campo dos riscos, planos e colunas editáveis', () => {
  const state = demoState();
  for (const record of [...state.risks, ...state.plans]) {
    const technical = changeRows(null, record).filter(row => row.technical).map(row => row.key);
    assert.deepEqual(technical, [], record.id);
  }
  for (const [grid, recordType] of Object.entries(gridTypes)) {
    for (const column of workspaceGridColumns(grid, state).filter(item => item.edit)) {
      const [row] = changeRows({ field: column.key, value: 1 }, { recordType, field: column.key, previous: 1, value: 2 });
      assert.equal(row.technical, false, `${grid}.${column.key}`);
    }
  }
});

test('Detalhes: alterações reais (tabela, vínculos, estudo) lidas pela rota do servidor ficam todas legíveis', async t => {
  const env = fixture(t);
  const state = await env.get('/api/state');
  const risk = state.risks.find(item => item.id === 'R-01');
  const link = { riskId: 'R-01', toType: 'audit-criterion', toId: 'AUD-03' };
  for (const body of [
    { action: 'edit-grid-cell', type: 'risk', id: 'R-01', key: 'probability', previous: risk.probability, value: risk.probability === 5 ? 4 : risk.probability + 1, origin: 'Edição na planilha' },
    { action: 'edit-grid-cell', type: 'action', id: 'AN-MFA', key: 'status', previous: 'Pendente', value: 'Em andamento', origin: 'Edição na planilha' },
    { action: 'edit-grid-cell', type: 'finding', id: 'CONST-AUD-05', key: 'priority', previous: null, value: 'Alta', origin: 'Edição na planilha' },
    { action: 'approve-trace-link', ...link },
    { action: 'revoke-trace-link', ...link },
    { action: 'set-study-progress', kind: 'glossary', id: 'iso-27001', field: 'studied', value: true },
  ]) assert.equal((await env.post(body)).status, 200, body.action + ' ' + (body.key ?? ''));
  const ids = env.app.store.all('SELECT id FROM change_log WHERE owner_id = ?', env.user.id).map(row => row.id);
  assert.ok(ids.length >= 6);
  for (const id of ids) {
    const change = await env.get('/api/changes/' + encodeURIComponent(id));
    const html = renderChangeDiff(change);
    assert.doesNotMatch(html, /Campo técnico|recordType|"\w+":/, `${change.entity} · ${change.action}`);
  }
});

// ---------- (4) Exportação sob demanda ----------

test('Exportação sob demanda: o app só importa o gerador por import(), e o servidor entrega os módulos novos', () => {
  const app = readFileSync(path.join(appRoot, 'web', 'app.js'), 'utf8');
  for (const file of exportOnly) assert.doesNotMatch(app, new RegExp(`from ['"]\\./${file.replace('.', '\\.')}['"]`), file);
  assert.match(app, /import\('\.\/export-engine\.js'\)/);
  // Todo módulo do navegador, inclusive os carregados depois, está na lista do servidor.
  const served = new Set(Object.values(assets));
  for (const file of browserModules(path.join(appRoot, 'web', 'app.js'))) {
    const relative = path.relative(path.join(appRoot, 'web'), file).split(path.sep).join('/');
    assert.ok(served.has(relative), relative);
  }
  assert.ok(served.has('export-engine.js') && served.has('change-diff.js'));
});

test('Site público: abertura sem o gerador, parte comum pré-carregada e gerador fora da instalação offline', async t => {
  const site = await built(t);
  const opening = site.text(site.assets['app.js']) + site.text(site.assets['comum.js']);
  const engine = site.text(site.assets['export-engine.js']);
  // Marcas exclusivas do gerador de Excel e de PDF.
  for (const mark of ['xl/workbook.xml', '%PDF-']) {
    assert.ok(engine.includes(mark), mark);
    assert.ok(!opening.includes(mark), mark);
  }
  const html = site.text('index.html');
  assert.match(html, new RegExp(`<link rel="modulepreload" href="${site.assets['comum.js']}">`));
  assert.doesNotMatch(html, /export-engine/);
  assert.ok(!site.precache.includes(site.assets['export-engine.js']));
  assert.ok(site.precache.includes(site.assets['comum.js']));
});

test('No navegador (Privado): Detalhes legível e exportação carregada no primeiro clique, com aviso se falhar', {
  skip: browserSkip, timeout: 150000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m5a-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m5a-nav', password: 'senha-local-teste-m5a' }, true);
  const url = await app.start();
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const session = createSession(app.store, user.id);
  const headers = { origin: url, cookie: `academy_session=${session.token}`, 'x-csrf-token': session.csrf, 'content-type': 'application/json' };
  assert.equal((await fetch(url + '/api/action', { method: 'POST', headers,
    body: JSON.stringify({ action: 'approve-trace-link', riskId: 'R-01', toType: 'audit-criterion', toId: 'AUD-03' }) })).status, 200);
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true });
  await context.addCookies([{ name: 'academy_session', value: session.token, url }]);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  let blocked = false; // erros de rede e o registro da falha são esperados enquanto o teste bloqueia o gerador
  page.on('console', message => { if (message.type() === 'error' && !blocked) errors.push(message.text()); });
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto(url + '/#/history');
  await page.locator('[data-change-log]').waitFor();
  await page.locator('[data-change-log] [data-action="change"]').first().click();
  await page.locator('#modal-root .change-diff').waitFor();
  const details = await page.locator('#modal-root').innerText();
  assert.match(details, /Item vinculado\s+AUD-03/);
  assert.match(details, /Relação\s+Avaliado por/);
  assert.doesNotMatch(details, /[{}]|evaluated-by/);
  await page.keyboard.press('Escape');
  // Nada do gerador até a primeira exportação.
  await page.goto(url + '/#/risks');
  await page.locator('.export-menu summary').first().waitFor();
  assert.ok(!requests.some(item => /\/export-(engine|pdf|xlsx|docx|report|office)/.test(item)), 'Gerador fora da abertura.');
  // Falha ao carregar: aviso claro e nova tentativa possível.
  blocked = true;
  await page.route('**/export-engine.js', route => route.abort());
  await page.locator('.export-menu summary').first().click();
  await page.locator('.export-menu [data-action="download-excel"][data-scope="full"]').first().click();
  await page.locator('#toast', { hasText: 'Não foi possível carregar a exportação. Recarregue a página.' }).waitFor();
  await page.unroute('**/export-engine.js');
  blocked = false;
  // Excel: o gerador chega no clique; o arquivo é baixado.
  await page.locator('.export-menu summary').first().click();
  const excel = page.waitForEvent('download');
  await page.locator('.export-menu [data-action="download-excel"][data-scope="full"]').first().click();
  assert.match((await excel).suggestedFilename(), /\.xlsx$/);
  assert.ok(requests.includes('/export-engine.js'));
  // PDF pelo formulário: usa o mesmo gerador, sem novo pedido.
  const loads = requests.filter(item => item === '/export-engine.js').length;
  await page.locator('.export-menu summary').first().click();
  await page.locator('.export-menu [data-action="open-export"][data-format="pdf"]').first().click();
  const pdf = page.waitForEvent('download');
  await page.locator('form[data-form="export-file"] button[type="submit"]').click();
  assert.match((await pdf).suggestedFilename(), /\.pdf$/);
  assert.equal(requests.filter(item => item === '/export-engine.js').length, loads);
  assert.deepEqual(errors, []);
});

test('No navegador (site público): Início com a frase do Portfólio e abertura sem o gerador de arquivos', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const site = await built(t);
  const preview = createStaticServer({ root: site.outDir, basePath });
  const url = await preview.start();
  t.after(() => preview.close());
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(() => browser.close());
  // Sem service worker: só o que a abertura pede, sem a instalação offline em segundo plano.
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto(url + '#/inicio');
  const home = (await page.locator('.home-tagline').innerText()).trim();
  const { publicName, tagline } = readSiteConfig().config;
  assert.equal(home, `${publicName} · ${tagline}`);
  await page.goto(url + '#/portfolio');
  assert.equal((await page.locator('.portfolio-tagline').innerText()).trim(), tagline);
  await page.goto(url + '#/risks');
  await page.locator('.export-menu summary').first().click();
  assert.ok(await page.locator('.export-menu a[href*="downloads/"]').count() > 0, 'Exportação = links para os arquivos prontos.');
  assert.ok(requests.some(item => item.endsWith(site.assets['comum.js'].slice(7))));
  assert.ok(!requests.some(item => item.includes('export-engine')), 'O site público não baixa o gerador.');
  assert.deepEqual(errors, []);
});
