import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { comparePolicyText, renderPolicyDiff } from '../web/policy-diff.js';
import { riskPaletteCss } from '../web/risk-palette.js';
import { localRequest } from './transport.mjs';

const origin = 'http://127.0.0.1:4387';
const indexFile = new URL('../web/index.html', import.meta.url);

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-policy-project-'));
  const app = createApp({ dataDir: directory });
  t.after(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });

  const addUser = (username, first = false) => {
    const user = createUser(app.store, { username, name: `Usuário de teste ${username}`, password: 'SenhaTesteGRC1234' }, first);
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    return {
      user,
      action: (data) => localRequest(app, '/api/action', {
        method: 'POST',
        headers: { origin, cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      }),
      state: async () => {
        const response = await localRequest(app, '/api/state', { headers: { cookie } });
        assert.equal(response.status, 200);
        return response.json();
      },
    };
  };
  return { app, addUser };
}

function policyWrite({ action }, sectionId, content, expectedVersion, extra = {}) {
  return action({ action: 'save-policy-section', data: { sectionId, content }, expectedVersion, ...extra });
}

function policyDocument(state, sectionId) {
  return state.documents.find(document => document.kind === 'policy-section' && document.data.sectionId === sectionId);
}

function history(state, documentId) {
  return state.versions.filter(version => version.documentId === documentId).sort((a, b) => a.version - b.version);
}

test('O servidor entrega todos os arquivos locais referenciados em index.html', async (t) => {
  const { app } = fixture(t);
  const html = readFileSync(indexFile, 'utf8');
  const indexURL = new URL('/index.html', origin);
  const page = await localRequest(app, indexURL.pathname);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html\b/i);
  assert.equal(await page.text(), html);

  const references = new Set();
  function addReference(reference, base) {
    const url = new URL(reference, base);
    if (!reference.startsWith('#') && url.origin === origin) references.add(url.pathname + url.search);
  }
  const tags = html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<[a-z][^>]*>/gi);
  for (const [tag] of tags) {
    for (const match of tag.matchAll(/\s(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'`=<>]+))/gi)) {
      addReference(match[1] ?? match[2] ?? match[3], indexURL);
    }
  }

  assert.ok(references.size > 0, 'O index.html deve referenciar arquivos locais.');
  const mimeTypes = new Map([
    ['.css', 'text/css'], ['.js', 'text/javascript'], ['.mjs', 'text/javascript'],
    ['.svg', 'image/svg+xml'], ['.html', 'text/html'], ['.json', 'application/json'],
  ]);
  for (const reference of references) {
    const response = await localRequest(app, reference);
    assert.equal(response.status, 200, `O servidor deve entregar ${reference}.`);
    const assetUrl = new URL(reference, indexURL);
    const { pathname } = assetUrl;
    const expectedMime = mimeTypes.get(path.posix.extname(pathname));
    assert.ok(expectedMime, `Defina o tipo de conteúdo esperado de ${pathname}.`);
    assert.equal(response.headers.get('content-type')?.split(';')[0].trim(), expectedMime, pathname);

    const source = new URL(pathname.startsWith('/src/') ? `..${pathname}` : `../web${pathname}`, import.meta.url);
    const content = await response.text();
    const expectedContent = pathname === '/risk-palette.css' ? riskPaletteCss() : readFileSync(source, 'utf8');
    assert.equal(content, expectedContent, `O conteúdo servido de ${pathname} deve corresponder à fonte.`);
    if (expectedMime === 'text/javascript') {
      for (const [, , dependency] of content.matchAll(/^\s*(?:import\s+(?:[^\n;]*?\s+from\s+)?|export\s+[^\n;]*?\s+from\s+)(['"])([^'"]+)\1/gm)) {
        if (/^(?:\.\.?\/|\/)/.test(dependency)) addReference(dependency, assetUrl);
      }
    }
  }
});

test('PSI mantém as 13 seções originais e as 7 propostas separadas das revisões autorais', async (t) => {
  const { addUser } = fixture(t);
  const student = addUser('psiv2-versionamento', true);
  const original = (await student.state()).phase1.catalog.policySections;
  assert.deepEqual(original.filter(section => !section.proposal).map(section => section.id).sort(), Array.from({ length: 13 }, (_, index) => `PSI-${String(index + 1).padStart(2, '0')}`));
  assert.deepEqual(original.filter(section => section.proposal).map(section => section.id).sort(), Array.from({ length: 7 }, (_, index) => `PSI-${index + 14}`));
  const model = original.find(section => section.id === 'PSI-13');
  assert.equal(model.origin, 'Conteúdo de referência');

  await policyWrite(student, model.id, model.content, 0);
  assert.equal(policyDocument(await student.state(), model.id), undefined, 'Copiar integralmente o modelo não deve gerar autoria do participante.');

  const firstContent = 'Texto autoral sobre registros e responsabilidades na revisão da política.';
  const first = await policyWrite(student, model.id, firstContent, 0);
  assert.equal(first.status, 200);
  const initial = await first.json();
  assert.equal(initial.version, 1);

  const secondContent = 'Texto autoral revisado com prazos de revisão e registro das exceções.';
  const second = await policyWrite(student, model.id, secondContent, 1);
  assert.equal(second.status, 200);
  const revision = await second.json();
  assert.equal(revision.id, initial.id);
  assert.equal(revision.version, 2);

  const repeated = await policyWrite(student, model.id, secondContent, 2);
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).version, 2);

  const current = await student.state();
  assert.equal(policyDocument(current, model.id).version, 2);
  assert.deepEqual(policyDocument(current, model.id).data, { sectionId: model.id, content: secondContent, origin: 'Elaborado pelo autor' });
  assert.deepEqual(history(current, initial.id).map(({ version, data }) => ({ version, ...data })), [
    { version: 1, sectionId: model.id, content: firstContent, origin: 'Elaborado pelo autor' },
    { version: 2, sectionId: model.id, content: secondContent, origin: 'Elaborado pelo autor' },
  ]);
  assert.deepEqual(current.phase1.catalog.policySections, original);
});

test('As revisões armazenam a origem selecionada e mantêm a anterior', async (t) => {
  const { addUser } = fixture(t);
  const student = addUser('psiv2-origens', true);
  const sectionId = 'PSI-04';
  const initial = { sectionId, content: 'Exemplo de classificação dos documentos fictícios da TechSecure.', origin: 'Dado hipotético da simulação' };
  const first = await student.action({ action: 'save-policy-section', data: initial, expectedVersion: 0 });
  assert.equal(first.status, 200);
  const { id } = await first.json();
  const moved = { ...initial, origin: 'Conteúdo de referência' };
  const second = await student.action({ action: 'save-policy-section', data: moved, expectedVersion: 1 });
  assert.equal(second.status, 200);
  assert.deepEqual(history(await student.state(), id).map(version => version.data), [initial, {...moved,origin:'Conteúdo de referência'}]);
  const invalid = await student.action({ action: 'save-policy-section', data: { ...initial, origin: 'Institucional' }, expectedVersion: 2 });
  assert.equal(invalid.status, 400);
});

test('A comparação mantém os dois textos íntegros e escapa marcação do usuário', () => {
  const previous = 'A revisão será mensal.\n';
  const updated = 'A revisão será trimestral.\n<img src=x onerror=alert(1)>';
  const pieces = comparePolicyText(previous, updated);
  assert.equal(pieces.filter(piece => piece.type !== 'added').map(piece => piece.text).join(''), previous);
  assert.equal(pieces.filter(piece => piece.type !== 'removed').map(piece => piece.text).join(''), updated);
  const html = renderPolicyDiff(previous, updated);
  assert.match(html, /<del>mensal<\/del><ins>trimestral<\/ins>/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img|<script/);
});

test('Edição da PSI preserva o documento legado combinado e todas as suas versões', async (t) => {
  const { addUser } = fixture(t);
  const student = addUser('psiv2-legado', true);
  const original = await student.action({ action: 'save-document', kind: 'policy', data: { section: 0, content: 'Versão histórica de objetivo e abrangência em um único documento.' } });
  assert.equal(original.status, 200);
  const { id } = await original.json();
  const legacyRevision = await student.action({ action: 'save-document', kind: 'policy', id, expectedVersion: 1, data: { section: 0, content: 'Nova versão histórica mantendo objetivo e abrangência combinados.' } });
  assert.equal(legacyRevision.status, 200);

  const before = await student.state();
  const legacyDocument = state => state.documents.find(document => document.id === id);
  const links = state => state.phase1.legacyPolicySections.filter(section => section.documentId === id);
  assert.deepEqual(history(before, id).map(version => version.version), [1, 2]);
  assert.deepEqual(links(before).map(section => section.sectionId).sort(), ['PSI-01', 'PSI-02']);
  assert.ok(links(before).every(section => section.combined));

  const objective = await policyWrite(student, 'PSI-01', 'Redação nova e independente para o objetivo do documento.', 0);
  const scope = await policyWrite(student, 'PSI-02', 'Redação nova e independente para a abrangência do documento.', 0);
  assert.equal(objective.status, 200);
  assert.equal(scope.status, 200);

  const after = await student.state();
  assert.deepEqual(legacyDocument(after), legacyDocument(before));
  assert.deepEqual(history(after, id), history(before, id));
  assert.deepEqual(links(after), links(before));
  assert.notEqual(policyDocument(after, 'PSI-01').id, policyDocument(after, 'PSI-02').id);
});

test('A PSI isola as redações por conta e aceita apenas uma escrita para a mesma versão', async (t) => {
  const { addUser } = fixture(t);
  const first = addUser('psiv2-primeira', true);
  const second = addUser('psiv2-segunda');
  const sectionId = 'PSI-05';
  const competing = await Promise.all([
    policyWrite(first, sectionId, 'Primeira redação desenvolvida para a seção de acessos.', 0),
    policyWrite(first, sectionId, 'Segunda redação concorrente para a seção de acessos.', 0),
  ]);
  assert.deepEqual(competing.map(response => response.status).sort(), [200, 409]);
  assert.equal((await policyWrite(first, sectionId, 'Outra redação com uma versão atrasada.', 0)).status, 409);
  const privateText = 'Redação privada e independente da outra conta participante.';
  assert.equal((await policyWrite(second, sectionId, privateText, 0)).status, 200);
  assert.equal((await policyWrite(first, sectionId, 'Mudança de redação enviada de outra conta.', 1, { ownerId: second.user.id })).status, 403);

  const firstState = await first.state();
  const secondState = await second.state();
  const firstSection = policyDocument(firstState, sectionId);
  const secondSection = policyDocument(secondState, sectionId);
  assert.notEqual(firstSection.id, secondSection.id);
  assert.equal(firstSection.version, 1);
  assert.equal(history(firstState, firstSection.id).length, 1);
  assert.equal(secondSection.data.content, privateText);
  assert.ok(!JSON.stringify(firstState).includes(privateText));
  assert.ok(!JSON.stringify(secondState).includes(firstSection.data.content));
});
