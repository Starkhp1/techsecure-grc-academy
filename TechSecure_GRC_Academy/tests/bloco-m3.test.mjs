// Bloco M3 · Dados (MODERNIZAÇÃO 2.1 e 2.2): compressão no servidor e estado sob demanda. O estado leva só o resumo
// das alterações mais recentes (lotes inteiros); o Histórico pagina de 50 em 50; tour e Aula guiada carregam ao abrir.
// Nenhum registro é apagado: change_log continua completo e é a fonte do Excel, da evolução das ações e dos detalhes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { uid } from '../src/domain.mjs';
import { acceptedEncoding } from '../src/http-compression.mjs';
import { changePageSize, readChangePage } from '../src/change-history.mjs';
import { groupChanges } from '../web/change-groups.js';
import { indexSearchRecords } from '../web/interactions.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para os testes de navegador.' : false;

async function server(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-m3-'));
  const app = createApp({ dataDir, port: 0 });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-m3', password: 'senha-local-teste-m3' }, true);
  const other = createUser(app.store, { name: 'Outra conta', username: 'qa-m3-outra', password: 'senha-local-teste-m3b' });
  const url = await app.start();
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const cookie = account => 'academy_session=' + createSession(app.store, account.id).token;
  const own = cookie(user);
  const get = (resource, headers = {}) => fetch(url + resource, { headers: { cookie: own, 'X-TechSecure-View': 'display', ...headers } });
  return { app, user, other, url, own, cookie, get };
}

// Registros com data controlada (no futuro, para ficarem à frente dos registros criados com a conta).
const minuteAt = (n, second = 0) => new Date(Date.UTC(2030, 0, 1, 12, 0, 0) - n * 60000 + second * 1000).toISOString();
function seed(store, owner, rows) {
  store.transaction(() => {
    for (const { entity, action, at } of rows) {
      store.run('INSERT INTO change_log VALUES(?,?,?,?,?,?,?)', uid(), owner, entity, action,
        JSON.stringify({ probability: 3 }), JSON.stringify({ probability: 4, nota: 'x'.repeat(400) }), at);
    }
  });
}
// 45 avulsos · lote de 12 no mesmo minuto com duas ações intercaladas (atravessa a posição 50) · 80 avulsos ·
// lote de 30 (atravessa a posição 50 da terceira página) · 20 avulsos.
function scenario() {
  const rows = [];
  let n = 0;
  const single = count => { for (let i = 0; i < count; i++) rows.push({ entity: `R-0${(n % 9) + 1}`, action: 'Edição de teste', at: minuteAt(n++) }); };
  const batch = (count, actions) => { for (let i = 0; i < count; i++) rows.push({ entity: `R-${String(i + 10)}`, action: actions[i % actions.length], at: minuteAt(n, 59 - i) }); n++; };
  single(45); batch(12, ['Lote A', 'Lote B']); single(80); batch(30, ['Lote C']); single(20);
  return rows;
}
const groupKeys = changes => groupChanges(changes).map(group => `${group.key}|${group.items.length}`);

test('Compressão: brotli ou gzip conforme o navegador, mesmo conteúdo, Vary e nada comprimido abaixo de 1 KB ou em anexos', async t => {
  const { app, user, get } = await server(t);
  assert.equal(acceptedEncoding('gzip, deflate, br'), 'br');
  assert.equal(acceptedEncoding('gzip;q=1.0, br;q=0'), 'gzip');
  assert.equal(acceptedEncoding('identity'), null);
  const plain = await get('/api/state', { 'Accept-Encoding': 'identity' });
  assert.equal(plain.headers.get('content-encoding'), null);
  assert.equal(plain.headers.get('vary'), 'Accept-Encoding');
  const reference = await plain.json();
  delete reference.dashboard; // o retrato semanal tem horário próprio a cada leitura
  for (const encoding of ['br', 'gzip']) {
    // Lido em bytes crus pelo http do Node (o fetch descomprime sozinho).
    const raw = await new Promise((resolve, reject) => {
      http.get(new URL('/api/state', 'http://127.0.0.1:' + app.server.address().port),
        { headers: { cookie: 'academy_session=' + createSession(app.store, user.id).token, 'Accept-Encoding': encoding, 'X-TechSecure-View': 'display' } }, response => {
          const chunks = []; response.on('data', chunk => chunks.push(chunk)); response.on('end', () => resolve({ headers: response.headers, body: Buffer.concat(chunks) }));
        }).on('error', reject);
    });
    assert.equal(raw.headers['content-encoding'], encoding);
    assert.equal(Number(raw.headers['content-length']), raw.body.length);
    const decoded = JSON.parse((encoding === 'br' ? brotliDecompressSync : gunzipSync)(raw.body).toString('utf8'));
    delete decoded.dashboard;
    assert.deepEqual({ ...decoded, csrf: null }, { ...reference, csrf: null });
  }
  // Arquivo estático comprimido e igual ao original; resposta pequena sem compressão.
  const js = await get('/app.js', { 'Accept-Encoding': 'br' });
  assert.equal(js.headers.get('content-encoding'), 'br');
  assert.match(await js.text(), /function refresh\(\)/);
  assert.equal((await get('/api/version', { 'Accept-Encoding': 'br' })).headers.get('content-encoding'), null);
  // Anexo de evidência: segue byte a byte, sem compressão.
  const data = Buffer.from('linha de evidência\n'.repeat(400));
  app.store.run('INSERT INTO evidence_files VALUES(?,?,?,?,?,?,?,?,?)', 'ev-m3', user.id, 'R-02', 'evidencia.txt', 'text/plain', data.length, 'x', data, new Date().toISOString());
  const file = await get('/api/evidence/ev-m3', { 'Accept-Encoding': 'br' });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-encoding'), null);
  assert.equal(Buffer.from(await file.arrayBuffer()).length, data.length);
});

test('Estado: sem o roteiro do tour nem o conteúdo da Aula guiada (vêm de /api/tour-content) e só resumos das alterações', async t => {
  const { app, user, url, get } = await server(t);
  seed(app.store, user.id, scenario());
  const state = await (await get('/api/state')).json();
  assert.equal(state.tourSteps, undefined);
  assert.equal(state.guidedLesson, undefined);
  assert.equal(state.guidedLessonChapters.length, 8);
  assert.deepEqual(Object.keys(state.guidedLessonChapters[0]).sort(), ['id', 'minutes', 'title']);
  assert.ok(state.tourCopy && state.tourQuickStepIds.length, 'O botão do tour e a Início continuam com o que precisam.');
  const content = await (await get('/api/tour-content')).json();
  assert.ok(content.tourSteps.length > 40);
  assert.equal(content.guidedLesson.length, 8);
  assert.ok(content.guidedLesson.every(chapter => chapter.steps.length && chapter.questions.length));
  assert.equal((await fetch(url + '/api/tour-content')).status, 401);
  // Resumos: sem antes/depois; total do banco; lote do limite inteiro (45 avulsos + lote de 12 = 57).
  assert.ok(state.changes.every(change => Object.keys(change).sort().join() === 'action,createdAt,entity,id'));
  assert.equal(state.changes.length, 57);
  assert.equal(state.changesTotal, app.store.one('SELECT COUNT(*) AS n FROM change_log WHERE owner_id=?', user.id).n);
  assert.equal(state.changesCursor, minuteAt(45).slice(0, 16));
  // Demonstração (M4): mesmo formato, com o conteúdo do tour num endereço próprio.
  const demo = await (await fetch(url + '/demo/api/state')).json();
  assert.equal(demo.tourSteps, undefined);
  assert.equal(demo.guidedLessonChapters.length, 8);
  const demoContent = await (await fetch(url + '/demo/api/tour-content')).json();
  assert.ok(demoContent.tourSteps.length && demoContent.guidedLesson.length);
});

test('Páginas de 50: lotes nunca divididos entre páginas, nada repetido ou perdido, cursor validado e só da própria conta', async t => {
  const { app, user, other, url, cookie, get } = await server(t);
  seed(app.store, user.id, scenario());
  app.store.log(other.id, 'R-02', 'Registro da outra conta', null, { segredo: 'privado' });
  const all = app.store.all('SELECT id, created_at FROM change_log WHERE owner_id=? ORDER BY created_at DESC, rowid DESC', user.id);
  const pages = [];
  let cursor = null;
  do {
    const response = await get('/api/changes' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
    assert.equal(response.status, 200);
    const page = await response.json();
    pages.push(page);
    cursor = page.nextCursor;
  } while (cursor && pages.length < 20);
  // Página 4: os 20 avulsos mais os registros criados com a conta (mais antigos que o cenário).
  assert.deepEqual(pages.slice(0, 3).map(page => page.changes.length), [57, 50, 60], 'Os lotes de 12 e de 30 completam a página em que começam.');
  assert.equal(pages.slice(3).reduce((sum, page) => sum + page.changes.length, 0), 20 + all.length - 187);
  const loaded = pages.flatMap(page => page.changes);
  assert.deepEqual(loaded.map(change => change.id), all.map(row => row.id), 'Todos os registros, uma vez cada, na ordem.');
  // Nenhum lote (mesmo minuto + mesma ação) aparece em duas páginas; agrupar página a página = agrupar tudo.
  const perPage = pages.map(page => new Set(groupChanges(page.changes).map(group => group.key)));
  for (let a = 0; a < perPage.length; a++) for (let b = a + 1; b < perPage.length; b++) {
    for (const key of perPage[a]) assert.ok(!perPage[b].has(key), `Lote ${key} dividido entre as páginas ${a + 1} e ${b + 1}`);
  }
  assert.deepEqual(pages.flatMap(page => groupKeys(page.changes)), groupKeys(loaded));
  assert.ok(groupKeys(loaded).includes(`${minuteAt(45).slice(0, 16)}|Lote A|6`) && groupKeys(loaded).includes(`${minuteAt(45).slice(0, 16)}|Lote B|6`));
  assert.ok(groupKeys(loaded).includes(`${minuteAt(126).slice(0, 16)}|Lote C|30`));
  // A mesma regra vale direto no módulo, com outro tamanho de página.
  const small = readChangePage(app.store, user.id, null, 46);
  assert.equal(small.changes.length, 57);
  assert.equal(changePageSize, 50);
  // Cursor inválido, detalhe de outra conta e registro da outra conta fora das páginas.
  assert.equal((await get('/api/changes?cursor=2030-01-01')).status, 400);
  assert.equal((await get("/api/changes?cursor=' OR 1=1")).status, 400);
  const foreign = app.store.one('SELECT id FROM change_log WHERE owner_id=?', other.id).id;
  assert.equal((await get('/api/changes/' + foreign)).status, 404);
  assert.ok(!loaded.some(change => change.id === foreign));
  const detail = await (await get('/api/changes/' + all[0].id)).json();
  assert.deepEqual(detail.before, { probability: 3 });
  assert.equal(detail.after.probability, 4);
  assert.equal((await fetch(url + '/api/changes/' + all[0].id, { headers: { cookie: cookie(other) } })).status, 404);
});

test('Ninguém conta menos com só os resumos: atividades recentes, evolução, série semanal, rastreabilidade, busca e Excel', async t => {
  const { app, user, own, get } = await server(t);
  const post = async payload => {
    const state = await (await get('/api/state')).json();
    return fetch(`http://127.0.0.1:${app.server.address().port}/api/action`, { method: 'POST',
      headers: { cookie: own, 'X-CSRF-Token': state.csrf, Origin: `http://127.0.0.1:${app.server.address().port}`,
        'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  };
  // Uma ação muda de status e um vínculo é aprovado; depois, 400 alterações mais novas, em minutos diferentes.
  const before = await (await get('/api/state')).json();
  const action = before.phase1.catalog.nistActions.find(item => item.id === 'AN-MFA');
  assert.equal((await post({ action: 'save-nist-action', id: action.id, revision: 0, data: { ...action, status: 'Em andamento' } })).status, 200);
  const { traceSuggestions } = await import('../src/trace-links.mjs');
  const suggestion = before.risks.map(risk => traceSuggestions(before, risk.id)[0]).find(Boolean);
  assert.ok(suggestion, 'Há ao menos uma sugestão de vínculo no estado inicial.');
  assert.equal((await post({ action: 'approve-trace-link', riskId: suggestion.fromId, toType: suggestion.toType, toId: suggestion.toId })).status, 200);
  const middle = await (await get('/api/state')).json();
  seed(app.store, user.id, Array.from({ length: 400 }, (_, i) => ({ entity: 'R-03', action: 'Registro de volume', at: minuteAt(i) })));
  const after = await (await get('/api/state')).json();
  // Atividades recentes do Dashboard: os 5 lotes mostrados são os mesmos do registro completo, com a mesma contagem.
  const full = app.store.all('SELECT id, entity, action, created_at AS createdAt FROM change_log WHERE owner_id=? ORDER BY created_at DESC, rowid DESC', user.id);
  assert.deepEqual(groupChanges(after.changes, 5).map(g => [g.key, g.items.length]), groupChanges(full, 5).map(g => [g.key, g.items.length]));
  assert.equal(after.changes.length, 50);
  // Evolução das ações (lê change_log no servidor): a transição antiga continua contada.
  const events = after.dashboard.evolution.flatMap(point => point.events.map(event => event.id));
  assert.ok(events.includes('AN-MFA'));
  assert.deepEqual(after.dashboard.evolution, middle.dashboard.evolution);
  // Série semanal (retratos próprios) e vínculos aprovados (trace_link_events) não dependem do registro no estado.
  assert.deepEqual(after.dashboard.weekly.map(({ week, risks, auditRate, nist }) => ({ week, risks, auditRate, nist })),
    middle.dashboard.weekly.map(({ week, risks, auditRate, nist }) => ({ week, risks, auditRate, nist })));
  assert.ok(after.phase1.traceApprovals.some(item => item.riskId === suggestion.fromId && item.toId === suggestion.toId));
  assert.deepEqual(after.phase1.traceApprovals, middle.phase1.traceApprovals);
  // Busca global: o índice não usa o registro de alterações.
  const withFull = { ...after, changes: full };
  assert.deepEqual(indexSearchRecords(after).map(entry => entry.href ?? entry.title), indexSearchRecords(withFull).map(entry => entry.href ?? entry.title));
  // Excel com histórico: registro completo, com antes e depois.
  const xlsx = await (await get('/api/state?history=xlsx')).json();
  assert.equal(xlsx.changes.length, full.length);
  assert.ok(xlsx.changes.every(change => 'before' in change && 'after' in change));
  // Estado não cresce com o uso: mais 400 alterações, mesmo tamanho de resumo.
  const size = value => Buffer.byteLength(JSON.stringify({ changes: value.changes, changesCursor: value.changesCursor }));
  seed(app.store, user.id, Array.from({ length: 400 }, (_, i) => ({ entity: 'R-04', action: 'Registro de volume', at: minuteAt(-1000 - i) })));
  const later = await (await get('/api/state')).json();
  assert.ok(Math.abs(size(later) - size(after)) < 300, `Resumo passou de ${size(after)} para ${size(later)} bytes.`);
  assert.equal(later.changesTotal, full.length + 400);
});

test('No navegador: Histórico com "Ver mais" sem repetir lotes, "Detalhes" lido na hora e tour/Aula guiada carregados ao abrir', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { app, user, url, own } = await server(t);
  seed(app.store, user.id, scenario());
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.addCookies([{ name: 'academy_session', value: own.split('=')[1], url }]);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto(url + '/#/history');
  await page.locator('[data-change-log]').waitFor();
  const headings = () => page.locator('[data-change-log] .list-item h3').allInnerTexts();
  const dates = () => page.locator('[data-change-log] .list-item > div > p').allInnerTexts();
  assert.match(await page.locator('[data-change-log] [role="status"]').innerText(), /Mostrando 57 registros de \d+/);
  for (let round = 0; round < 3; round++) {
    const count = (await headings()).length;
    await page.locator('[data-action="more-changes"]').click();
    await page.waitForFunction(previous => document.querySelectorAll('[data-change-log] .list-item').length > previous, count);
  }
  const shown = await headings();
  const when = await dates();
  const keys = shown.map((title, index) => `${title}|${when[index]}`);
  assert.equal(new Set(keys).size, keys.length, 'Nenhum lote aparece duas vezes depois de "Ver mais".');
  assert.ok(when.some(text => /12 registros no mesmo minuto|6 registros no mesmo minuto/.test(text)));
  assert.ok(when.some(text => /30 registros no mesmo minuto/.test(text)));
  // "Detalhes": antes/depois lido do servidor ao abrir.
  await page.locator('[data-change-log] [data-action="change"]').first().click();
  await page.locator('#modal-root .change-diff').waitFor();
  // Desde o M5a, comparação legível em vez do JSON cru.
  const details = await page.locator('#modal-root').innerText();
  assert.match(details, /Probabilidade\s+\d\s+4/);
  assert.doesNotMatch(details, /[{}]|"probability"/);
  assert.ok(requests.some(item => /^\/api\/changes\/[A-Za-z0-9-]+$/.test(item)));
  await page.keyboard.press('Escape');
  // Tour e Aula guiada: o conteúdo é pedido uma vez, na primeira abertura.
  await page.goto(url + '/#/dashboard');
  await page.locator('#app h1').first().waitFor();
  assert.equal(requests.filter(item => item === '/api/tour-content').length, 0);
  const dialog = page.getByRole('dialog', { name: /.+/, includeHidden: false });
  await page.locator('[data-action="tour-start"]').first().click();
  await dialog.locator('[data-tour-choice="full"]').click();
  await dialog.locator('[data-tour-control="next"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('[data-action="tour-start"]').first().click();
  await dialog.locator('[data-tour-choice="full"]').waitFor();
  assert.equal(requests.filter(item => item === '/api/tour-content').length, 1);
  assert.deepEqual(errors, []);
});
