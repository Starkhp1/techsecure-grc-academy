// Fase 5 · 5.1: controles de segurança do modo Privado, conforme docs/SEGURANCA_DA_APLICACAO.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { createUser } from '../src/auth.mjs';
import { localRequest } from './transport.mjs';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://127.0.0.1:4387';

function fixture(t) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-seg-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  createUser(app.store, { name: 'Conta de teste', username: 'seg-qa', password: 'senha-local-teste-seg' }, true);
  const login = (username, password, address = '10.0.0.1') => localRequest(app, '/api/login', { method: 'POST', remoteAddress: address,
    headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  return { app, login };
}

test('Cabeçalhos de segurança e cookie de sessão HttpOnly e SameSite=Strict', async t => {
  const { app, login } = fixture(t);
  const page = await localRequest(app, '/');
  for (const [name, value] of [['x-content-type-options', 'nosniff'], ['x-frame-options', 'DENY'], ['referrer-policy', 'no-referrer'],
    ['cross-origin-opener-policy', 'same-origin'], ['cross-origin-resource-policy', 'same-origin'], ['cache-control', 'no-store']]) {
    assert.equal(page.headers.get(name), value, name);
  }
  assert.match(page.headers.get('permissions-policy'), /camera=\(\).*microphone=\(\)/);
  const csp = page.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self';/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.match(csp, /frame-ancestors 'none'/);
  const ok = await login('seg-qa', 'senha-local-teste-seg');
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('set-cookie'), /^academy_session=[a-f0-9]{64}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=43200$/);
});

test('Login: mesma resposta para usuário inexistente, limite por conta e por origem', async t => {
  const { login } = fixture(t);
  const unknown = await login('nao-existe', 'qualquer-senha-123');
  const wrong = await login('seg-qa', 'senha-errada-123');
  assert.deepEqual([unknown.status, wrong.status], [401, 401]);
  assert.equal((await unknown.json()).error, (await wrong.json()).error);
  // 8 erros na mesma conta, vindos de origens diferentes, bloqueiam a conta por 15 minutos (inclusive a senha certa).
  for (let index = 1; index < 8; index++) assert.equal((await login('seg-qa', 'senha-errada-123', `10.0.1.${index}`)).status, 401);
  assert.equal((await login('seg-qa', 'senha-local-teste-seg', '10.0.2.1')).status, 429);
  // 12 tentativas por minuto por origem, qualquer que seja a conta.
  for (let index = 0; index < 12; index++) assert.notEqual((await login(`outra-${index}`, 'x-senha-teste-1', '10.0.3.1')).status, 429);
  assert.equal((await login('outra', 'x-senha-teste-1', '10.0.3.1')).status, 429);
});

test('Login certo zera o contador de erros da conta', async t => {
  const { login } = fixture(t);
  for (let index = 0; index < 7; index++) await login('seg-qa', 'senha-errada-123', `10.0.4.${index}`);
  assert.equal((await login('seg-qa', 'senha-local-teste-seg', '10.0.5.1')).status, 200);
  assert.equal((await login('seg-qa', 'senha-errada-123', '10.0.5.2')).status, 401);
});

test('Arquivos: só a lista fechada é servida; caminhos fora da pasta e módulos do servidor dão 404', async t => {
  const { app } = fixture(t);
  for (const pathname of ['/../server.mjs', '/%2e%2e/server.mjs', '/src/auth.mjs', '/src/store.mjs', '/.data/academy.sqlite',
    '/package.json', '/web/app.js', '/..%2fserver.mjs']) {
    assert.equal((await localRequest(app, pathname)).status, 404, pathname);
  }
  assert.equal((await localRequest(app, '/app.js')).status, 200);
  assert.equal((await localRequest(app, '/', { headers: { host: 'exemplo.com' } })).status, 403);
  const foreign = await localRequest(app, '/api/login', { method: 'POST', headers: { origin: 'http://exemplo.com', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(foreign.status, 403);
  const big = await localRequest(app, '/api/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ username: 'x'.repeat(4_100_000) }) });
  assert.equal(big.status, 413);
});

// Padrões de segredo: chaves privadas, tokens de serviços comuns e senhas escritas no código.
const secretPatterns = [
  ['chave privada', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['token do GitHub', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['chave da AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['token do Slack', /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/],
  ['chave de API genérica', /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b/],
  ['senha no código', /\b(?:password|senha|secret|api[_-]?key)\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
];
// Senhas de teste usadas pelas suítes (contas temporárias em pastas descartáveis) não são segredos.
const testOnly = /^(?:tests|_privado\/tests)\//;

test('Repositório sem segredos e sem dados locais versionados', () => {
  let files;
  try {
    files = execFileSync('git', ['ls-files', '-z'], { cwd: appRoot, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    return; // Fora de um repositório git (ex.: pacote baixado), não há lista de arquivos versionados.
  }
  assert.deepEqual(files.filter(file => /(^|\/)(?:_privado|\.data|\.updates|backup-[^/]*)\/|(?:^|\/)debug\.log$|\.(?:sqlite3?|db)$/i.test(file)), []);
  const found = [];
  for (const file of files) {
    if (testOnly.test(file) || /\.(?:png|jpe?g|gif|ico|xlsx|docx|pdf|woff2?)$/i.test(file)) continue;
    const full = path.join(appRoot, file);
    let content;
    try { if (statSync(full).size > 3_000_000) continue; content = readFileSync(full, 'utf8'); } catch { continue; }
    for (const [label, pattern] of secretPatterns) if (pattern.test(content)) found.push(`${file}: ${label}`);
  }
  assert.deepEqual(found, []);
});
