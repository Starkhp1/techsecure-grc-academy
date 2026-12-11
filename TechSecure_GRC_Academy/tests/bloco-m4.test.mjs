// Bloco M4 · Site público (MODERNIZAÇÃO 2.3 e 2.4): empacotamento só no build público (um JS e um CSS minificados,
// com hash no nome) e PWA (manifesto, ícones e service worker): instalável pelo próprio navegador e offline depois
// da primeira visita. O modo Privado e a demonstração no servidor não registram service worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { browserModules, buildPublic, iconSpecs, pngSize } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;
const basePath = '/portfolio-grc/';

async function built(t, config = {}) {
  const outDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m4-'));
  t.after(() => rmSync(outDir, { recursive: true, force: true, maxRetries: 3 }));
  // siteUrl vazio, explícito: o site.config.json versionado traz o endereço publicado, cujo caminho não é /portfolio-grc/.
  const site = await buildPublic({ outDir, config: { basePath, siteUrl: '', ...config }, ogImage: 'fallback' });
  const read = file => readFileSync(path.join(outDir, ...file.split('/')));
  return { ...site, read, text: file => read(file).toString('utf8') };
}

test('Empacotamento: JS compactado (exportação à parte desde o M5a), um CSS minificado, ordem dos estilos preservada e scripts clássicos separados', async t => {
  const site = await built(t);
  // Abertura = app + parte comum; o gerador de arquivos (export-engine) é carregado só ao exportar.
  const js = site.text(site.assets['app.js']) + site.text(site.assets['comum.js']);
  const css = site.text(site.assets['app.css']);
  const sources = browserModules(new URL('../web/app.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
    .reduce((sum, file) => sum + readFileSync(file).length, 0);
  assert.ok(Buffer.byteLength(js) < sources * 0.9, `JS compactado: ${Buffer.byteLength(js)} bytes de ${sources} no código-fonte.`);
  assert.match(js, /function registerServiceWorker\(/, 'Os nomes originais das funções se mantêm no pacote.');
  assert.doesNotMatch(js, /^\s*\/\/ /m, 'Sem comentários de código.');
  assert.match(js, /Projeto educacional simulado/, 'Textos em português preservados (charset utf8, sem \\u escapado).');
  const imports = [...js.matchAll(/\b(?:from|import)\s*\(?"(\.\.?\/[^"]+)"/g)].map(match => match[1]);
  assert.deepEqual([...new Set(imports)].sort(), ['./' + site.assets['comum.js'].slice(7), './' + site.assets['export-engine.js'].slice(7)].sort(),
    'Só restam as referências entre as partes do pacote.');
  // A ordem dos 18 CSS é a do index.html: o primeiro (styles.css) antes do último (presentation.css).
  // Marcador do styles.css: a largura da barra lateral (os tokens de cor ficam no design.css desde o REDESIGN V1).
  const first = css.indexOf('.sidebar{width:248px');
  assert.ok(first >= 0 && css.indexOf('.presentation-slide-wide') > first);
  assert.ok(css.indexOf('.skeleton-line') > first, 'design.css depois de styles.css.');
  assert.match(css, /\.rm-cell|--rm-/, 'Paleta de risco gerada entra no CSS.');
  // theme-init roda antes de tudo e boot-guard observa o módulo: continuam scripts clássicos, minificados.
  assert.match(site.text(site.assets['theme-init.js']), /techsecure-theme/);
  assert.match(site.text(site.assets['boot-guard.js']), /script\[type="module"\]/);
  const html = site.text('index.html');
  assert.ok(html.indexOf(site.assets['theme-init.js']) < html.indexOf(site.assets['app.js']));
  assert.ok(html.indexOf(site.assets['app.js']) < html.indexOf(site.assets['boot-guard.js']));
  assert.equal((html.match(/<link rel="stylesheet"/g) ?? []).length, 1);
});

test('PWA: manifesto relativo à subpasta, ícones nos tamanhos certos e service worker com a lista desta versão', async t => {
  const site = await built(t);
  const manifest = JSON.parse(site.text('manifest.webmanifest'));
  assert.equal(manifest.name, site.config.siteTitle);
  assert.equal(manifest.short_name, 'TechSecure');
  assert.equal(manifest.lang, 'pt-BR');
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope, manifest.display], ['./', './', './', 'standalone']);
  assert.equal(manifest.theme_color, '#0f766e');
  assert.deepEqual(manifest.icons.map(icon => [icon.sizes, icon.purpose]), [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]);
  for (const [name, size] of iconSpecs) assert.deepEqual(pngSize(site.read(site.assets[name])), { width: size, height: size }, name);
  const html = site.text('index.html');
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<meta name="theme-color" content="#0f766e">/);
  assert.ok(html.includes(`<link rel="apple-touch-icon" href="${site.assets['apple-touch-icon.png']}">`));
  // Service worker: versão do build, tudo para abrir offline (menos os downloads) e nenhum marcador sem preencher.
  const sw = site.text('sw.js');
  assert.ok(sw.includes(JSON.stringify(site.hash)));
  assert.doesNotMatch(sw, /__VERSION__|__PRECACHE__/);
  assert.deepEqual(site.precache.slice(0, 3), ['./', 'manifest.webmanifest', '404.html']);
  // Desde o M5a, o gerador de arquivos fica fora: no site público as exportações são os downloads prontos.
  for (const [name, file] of Object.entries(site.assets)) assert.equal(site.precache.includes(file), name !== 'export-engine.js', file);
  assert.ok(!site.precache.some(file => file.startsWith('downloads/')), 'Downloads ficam fora da instalação (3,4 MB).');
  // Hospedagem: o service worker e o manifesto sempre conferidos com o servidor.
  assert.match(site.text('_headers'), /\/sw\.js\n {2}Cache-Control: no-cache/);
  assert.match(site.text('_headers'), /\/manifest\.webmanifest\n {2}Cache-Control: no-cache/);
  const vercel = JSON.parse(site.text('vercel.json'));
  assert.ok(vercel.headers.some(rule => rule.source === '/sw.js' && rule.headers[0].value === 'no-cache'));
  // O app só registra o service worker no site público.
  assert.match(readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'), /if\(publicMode\)registerServiceWorker\(\);/);
});

test('Prévia local comprime como os hosts e marca só os arquivos com hash como imutáveis', async t => {
  const site = await built(t);
  const preview = createStaticServer({ root: site.outDir, basePath });
  const url = await preview.start();
  t.after(() => preview.close());
  const head = async (file, encoding = 'br') => (await fetch(url + file, { headers: { 'Accept-Encoding': encoding } })).headers;
  const asset = await head(site.assets['app.js']);
  assert.equal(asset.get('content-encoding'), 'br');
  assert.equal(asset.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal((await head('')).get('cache-control'), 'no-cache');
  assert.equal((await head('sw.js')).get('cache-control'), 'no-cache');
  assert.match((await head('manifest.webmanifest')).get('content-type'), /^application\/manifest\+json/);
  assert.equal((await head(site.assets['app.css'], 'gzip')).get('content-encoding'), 'gzip');
});

test('No navegador: instalável sem erros, abre offline (telas, tour e download já baixado) e troca o cache numa publicação nova', {
  skip: browserSkip, timeout: 180000,
}, async t => {
  const site = await built(t);
  const preview = createStaticServer({ root: site.outDir, basePath });
  const url = await preview.start();
  t.after(() => preview.close());
  const { chromium } = await import(pathToFileURL(playwrightPath));
  // Perfil comum (temporário): janela anônima não permite instalar apps, e o Chrome acusa isso.
  const profile = mkdtempSync(path.join(tmpdir(), 'techsecure-m4-perfil-'));
  const context = await chromium.launchPersistentContext(profile, { executablePath, headless: true,
    viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
  t.after(async () => { await context.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); });
  const page = context.pages()[0] ?? await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '#/portfolio');
  await page.locator('#app h1').first().waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 }).catch(() => page.reload());
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  // O próprio Chrome confirma que o app é instalável.
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  const caches = () => page.evaluate(() => caches.keys());
  assert.deepEqual(await caches(), [`techsecure-${site.hash}`]);
  // Um download baixado com rede fica disponível offline.
  const download = Object.values(site.downloads).flatMap(Object.values)[0];
  const downloadUrl = typeof download === 'string' ? download : download.href ?? download.path;
  assert.equal(await page.evaluate(async href => (await fetch(href)).status, downloadUrl), 200);

  // Offline: telas, tour e o download já baixado.
  await context.setOffline(true);
  for (const [route, title] of [['#/portfolio', /Portfólio/], ['#/dashboard', /Dashboard/], ['#/matriz', /Matriz/]]) {
    await page.goto('about:blank');
    await page.goto(url + route);
    assert.match(await page.locator('#app h1').first().innerText(), title, route);
  }
  await page.locator('[data-action="tour-start"]').first().click();
  const dialog = page.getByRole('dialog', { name: /.+/, includeHidden: false });
  await dialog.locator('[data-tour-choice="full"]').click();
  await dialog.locator('[data-tour-control="next"]').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(async href => (await fetch(href)).status, downloadUrl), 200);
  await context.setOffline(false);

  // Página principal com rede primeiro: uma publicação nova aparece na visita seguinte.
  const index = path.join(site.outDir, 'index.html');
  writeFileSync(index, readFileSync(index, 'utf8').replace('<title>', '<meta name="techsecure-teste" content="publicacao-nova">\n<title>'));
  await page.goto('about:blank');
  await page.goto(url + '#/portfolio');
  await page.locator('#app h1').first().waitFor();
  assert.equal(await page.locator('meta[name="techsecure-teste"]').getAttribute('content'), 'publicacao-nova');

  // Publicação nova do service worker: o novo assume e apaga só o cache antigo deste site.
  await page.evaluate(() => caches.open('outro-site').then(cache => cache.put('/x', new Response('x'))));
  const swFile = path.join(site.outDir, 'sw.js');
  writeFileSync(swFile, readFileSync(swFile, 'utf8').replace(JSON.stringify(site.hash), '"versao-nova-teste"'));
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(registration => registration.update()));
  await page.waitForFunction(async () => (await caches.keys()).includes('techsecure-versao-nova-teste'), null, { timeout: 15000 });
  await page.waitForFunction(async hash => !(await caches.keys()).includes('techsecure-' + hash), site.hash, { timeout: 15000 });
  assert.ok((await caches()).includes('outro-site'), 'Caches de outros sites não são tocados.');
  assert.deepEqual(errors, []);
});

test('Modo Privado e demonstração no servidor não registram service worker', { skip: browserSkip, timeout: 120000 }, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m4-privado-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m4', password: 'senha-local-teste-m4' }, true);
  const url = await app.start();
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  assert.equal((await fetch(url + '/sw.js')).status, 404);
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.addCookies([{ name: 'academy_session', value: createSession(app.store, user.id).token, url }]);
  const page = await context.newPage();
  for (const address of ['/#/dashboard', '/demo#/portfolio']) {
    await page.goto(url + address);
    await page.locator('#app h1').first().waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, address);
    assert.equal(await page.locator('link[rel="manifest"]').count(), 0, address);
  }
});
