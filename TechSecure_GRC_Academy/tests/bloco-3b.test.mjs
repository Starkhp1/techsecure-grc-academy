// Fase 3 · bloco 3B: página Início, faixa "Sobre este projeto", menu único "Exportar" e aviso de versão nova.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp, codeVersion } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset, publicTourContent } from '../src/public-dataset.mjs';
import { readResume, validateSiteConfig } from '../scripts/build-public.mjs';
import { deliverableLinks, projectExportButtons, usePublicDownloads } from '../web/export-ui.js';
import { aboutProjects, keyResults, renderProjectAbout, setAboutOpen } from '../web/project-about.js';
import { renderHome } from '../web/home.js';
import { createGuidedTour } from '../web/tour.js';
import { renderSidebarMenu } from '../web/navigation.js';
import { demoHome, isDemoAction, isDemoRoute } from '../web/demo.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const memoryStorage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
};
const visibleText = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('Exportar: um único menu por projeto, com PDF, DOCX e Excel na política e Excel, PDF e CSV nos demais', () => {
  usePublicDownloads(null);
  const policy = projectExportButtons('policy');
  assert.equal((policy.match(/<details/g) || []).length, 1);
  assert.match(policy, /<summary class="btn primary">Exportar<\/summary>/);
  assert.deepEqual([...policy.matchAll(/data-action="([^"]+)" data-kind="policy" data-(?:format|scope)="([^"]+)"/g)].map(m => m[1] + ':' + m[2]),
    ['open-export:pdf', 'open-export:docx', 'download-excel:full']);
  assert.doesNotMatch(policy, /export-csv/);
  for (const kind of ['project1', 'audit', 'nist']) {
    const menu = projectExportButtons(kind);
    assert.match(menu, /Excel · projeto completo/);
    assert.match(menu, /Excel · visão atual/);
    assert.match(menu, /PDF · relatório/);
    assert.match(menu, /data-action="export-csv" data-export-csv hidden>CSV · tabela desta tela/);
    assert.doesNotMatch(menu, /Baixar Excel/);
  }
  // Modo Público: links para os arquivos prontos; o CSV continua sendo gerado no navegador.
  usePublicDownloads({ policy: { pdf: 'downloads/p.pdf', docx: 'downloads/p.docx', xlsx: 'downloads/p.xlsx' },
    audit: { pdf: 'downloads/a.pdf', xlsx: 'downloads/a.xlsx' } });
  try {
    const publicPolicy = projectExportButtons('policy');
    assert.deepEqual([...publicPolicy.matchAll(/href="([^"]+)" download/g)].map(m => m[1]), ['downloads/p.pdf', 'downloads/p.docx', 'downloads/p.xlsx']);
    const publicAudit = projectExportButtons('audit');
    assert.deepEqual([...publicAudit.matchAll(/href="([^"]+)" download/g)].map(m => m[1]), ['downloads/a.xlsx', 'downloads/a.pdf']);
    assert.match(publicAudit, /data-action="export-csv"/);
    assert.ok(isDemoAction('export-csv'));
    assert.match(deliverableLinks('policy'), /href="downloads\/p\.docx" download>Política em DOCX/);
  } finally { usePublicDownloads(null); }
});

test('Sobre este projeto: mesmo modelo nos quatro projetos, números dos dados, aberta só na primeira visita', () => {
  const previous = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage(), configurable: true, writable: true });
  try {
    const state = publicDataset();
    assert.deepEqual(aboutProjects, ['matriz', 'policy', 'audit', 'nist']);
    const expected = {
      matriz: ['R-02 = 20/25', '10 riscos avaliados', '9 Altos · 1 Crítico', '10 planos de tratamento'],
      policy: ['20 seções', '13 originais e 7 propostas complementares', '10 de 10', '31 controles', '14 nas seções originais'],
      audit: ['18,18%', '2 conformes de 11 critérios avaliados', '9 constatações', '3 não conformidades formais', '9 ações corretivas'],
      nist: ['0,67 → 3,08', '2,42', 'RS · Respond', '12 ações'],
    };
    const chapters = { matriz: 'matriz-de-riscos', policy: 'politica-de-seguranca', audit: 'auditoria-iso', nist: 'nist' };
    for (const project of aboutProjects) {
      const { toggle, panel: first } = renderProjectAbout(state, project, { deliverables: '<a href="x">arquivo</a>' });
      assert.match(first, new RegExp(`id="sobre-${project}" data-project-about="${project}" aria-labelledby="sobre-${project}-titulo">`), project);
      assert.match(toggle, new RegExp(`data-action="toggle-about" data-project="${project}"\\s+aria-controls="sobre-${project}" aria-expanded="true">Sobre este projeto`), project);
      assert.match(first, /aria-expanded="true">Recolher<\/button>/, project);
      for (const title of ['Contexto', 'Objetivo', 'O que foi feito', 'Como ler esta tela', 'Resultados-chave', 'Entregáveis', 'Habilidades demonstradas']) {
        assert.ok(first.includes(`<h3>${title}</h3>`), `${project}: ${title}`);
      }
      const text = visibleText(first);
      for (const value of expected[project]) assert.ok(text.includes(value), `${project}: ${value}`);
      assert.match(first, new RegExp(`data-action="tour-chapter" data-chapter="${chapters[project]}">Entender esta tela`));
      assert.doesNotMatch(text, /undefined|\bnull\b|\bNaN\b/, project);
      assert.doesNotMatch(text, /(?:^|[^\p{L}])(?:você|seu|sua)(?:[^\p{L}]|$)/iu, `${project}: texto sem segunda pessoa`);
      const items = (first.match(/<ol>[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length;
      assert.ok(items >= 3 && items <= 5, `${project}: ${items} itens em "Como ler esta tela"`);
      // Na mesma sessão a faixa mantém o estado escolhido; numa nova sessão (outro carregamento) já começa recolhida.
      assert.doesNotMatch(renderProjectAbout(state, project).panel, / hidden>/, project);
      setAboutOpen(project, false);
      const closed = renderProjectAbout(state, project);
      assert.match(closed.panel, /aria-labelledby="[^"]+" hidden>/, project);
      assert.match(closed.toggle, /aria-expanded="false"/, project);
    }
    assert.deepEqual(JSON.parse(globalThis.localStorage.getItem('techsecure-sobre-projeto-v1')), aboutProjects);
    // Durante o tour a faixa fica recolhida, para não deslocar os destaques.
    setAboutOpen('matriz', true);
    assert.match(renderProjectAbout(state, 'matriz', { guided: true }).panel, / hidden>/);
    // Sem o capítulo correspondente, o botão abre a Central de Estudos.
    assert.match(renderProjectAbout({ ...state, guidedLesson: [] }, 'nist').panel, /<a class="btn small" href="#\/estudos">Entender esta tela<\/a>/);
    assert.deepEqual(renderProjectAbout(state, 'outro'), { toggle: '', panel: '' });
    assert.deepEqual(keyResults({ risks: [], plans: [] }, 'audit'), []);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: previous, configurable: true, writable: true });
  }
});

test('Início: apresentação, atalhos, links do site.config.json, postura de risco, quatro projetos e a cadeia entre eles', () => {
  const state = publicDataset();
  const html = renderHome(state, { site: { siteTitle: 'Meu Portfólio GRC · TechSecure', publicName: 'Nome Público',
    description: 'Descrição do portfólio.', githubUrl: 'https://github.com/Starkhp1', linkedinUrl: '', resume: '' } });
  const text = visibleText(html);
  assert.match(html, /<h1>Meu Portfólio GRC · TechSecure<\/h1>/);
  assert.ok(text.includes('Descrição do portfólio.'));
  assert.ok(text.includes('Nome Público'));
  assert.match(html, /data-action="tour-lesson">Fazer a aula guiada · \d+ min/);
  assert.match(html, /data-action="tour-quick">Tour de 2 minutos/);
  assert.match(html, /<a class="btn" href="#\/portfolio">Ver os 4 projetos<\/a>/);
  assert.doesNotMatch(html, /currículo/i, 'Sem resumeFile, o botão do currículo fica oculto.');
  assert.match(html, /href="https:\/\/github\.com\/Starkhp1" target="_blank" rel="noopener noreferrer">GitHub ↗/);
  assert.doesNotMatch(html, /LinkedIn/, 'LinkedIn vazio fica oculto.');
  for (const value of ['10', '20/25', 'R-02 · Crítico', '18,18%', '2 conformes de 11 critérios avaliados', '0,67', 'perfil-alvo 3,08 · lacuna 2,42']) {
    assert.ok(text.includes(value), value);
  }
  assert.equal((html.match(/class="card home-project"/g) || []).length, 4);
  assert.equal((html.match(/Resultado-chave:/g) || []).length, 4);
  assert.ok(text.includes('Como os projetos se conectam'));
  for (const step of ['R-02', 'PSI-05', 'AUD-04', '(NC-01)', 'PR-01']) assert.ok(text.includes(step), step);
  assert.doesNotMatch(text, /undefined|\bnull\b|NaN/);
  // Currículo e LinkedIn aparecem quando configurados; endereços de outros sites ficam ocultos.
  const filled = renderHome(state, { site: { linkedinUrl: 'https://www.linkedin.com/in/perfil', githubUrl: 'https://exemplo.com/Starkhp1',
    resume: 'downloads/Curriculo_Nome.pdf' } });
  assert.match(filled, /href="downloads\/Curriculo_Nome\.pdf" download>Baixar currículo \(PDF\)/);
  assert.match(filled, />LinkedIn ↗/);
  assert.doesNotMatch(filled, /GitHub/);
  assert.match(renderHome(state), /<h1>Meu Portfólio GRC · TechSecure<\/h1>/);
  // Início é a entrada do modo somente leitura e aparece no menu só nele.
  assert.equal(demoHome, '#/inicio');
  assert.ok(isDemoRoute('inicio'));
  const icon = () => '';
  assert.match(renderSidebarMenu(state, { name: 'inicio', query: new URLSearchParams() }, icon), /href="#\/inicio"[^>]*aria-current="page"/);
  assert.doesNotMatch(renderSidebarMenu({ ...state, readOnly: false }, { name: 'dashboard', query: new URLSearchParams() }, icon), /#\/inicio/);
});

test('Atalhos do tour começam direto no tour rápido, na aula ou num capítulo e voltam à tela de origem', () => {
  // Como o app: estado + conteúdo do tour carregado ao abrir (MODERNIZAÇÃO 2.2).
  const state = { ...publicDataset(), ...publicTourContent() };
  for (const [command, choice, first] of [['quick', undefined, state.tourSteps.find(step => state.tourQuickStepIds.includes(step.id))],
    ['lesson', undefined, state.guidedLesson[0].steps[0]], ['chapter', 'auditoria-iso', state.guidedLesson.find(item => item.id === 'auditoria-iso').steps[0]]]) {
    let hash = '#/inicio';
    const tour = createGuidedTour({ getState: () => state, getHash: () => hash, navigate: next => { hash = next; },
      repaint() {}, saveProgress() {}, saveLessonProgress() {} });
    tour.handle(command, choice);
    assert.equal(tour.active, true, command);
    assert.equal(hash, first.route, command);
    tour.handle('skip');
    assert.equal(tour.active, false, command);
    assert.equal(hash, '#/inicio', command);
  }
});

test('Versão do código: muda quando um arquivo servido muda e volta quando o conteúdo volta; /api/version responde sem login', async t => {
  const base = mkdtempSync(path.join(tmpdir(), 'techsecure-versao-'));
  t.after(() => rmSync(base, { recursive: true, force: true, maxRetries: 3 }));
  mkdirSync(path.join(base, 'web'));
  writeFileSync(path.join(base, 'web', 'app.js'), 'console.log(1);');
  writeFileSync(path.join(base, 'web', 'index.html'), '<!doctype html>');
  const first = codeVersion(base);
  assert.match(first, /^[a-f0-9]{12}$/);
  assert.equal(codeVersion(base), first);
  writeFileSync(path.join(base, 'web', 'app.js'), 'console.log(2);');
  const changed = codeVersion(base);
  assert.notEqual(changed, first);
  writeFileSync(path.join(base, 'web', 'app.js'), 'console.log(1);');
  assert.equal(codeVersion(base), first, 'O mesmo conteúdo dá a mesma versão, mesmo com outra data de arquivo.');

  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-versao-app-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const url = await app.start();
  const version = await (await fetch(url + '/api/version')).json();
  const boot = await (await fetch(url + '/api/boot')).json();
  assert.deepEqual(Object.keys(version), ['codeVersion', 'serverRestart']);
  assert.equal(version.serverRestart, false);
  assert.equal(version.codeVersion, codeVersion());
  assert.equal(boot.codeVersion, version.codeVersion);
});

test('site.config.json: GitHub e LinkedIn só como https do próprio site; currículo só PDF sem contatos', async t => {
  const base = { publicName: 'Nome Público', siteTitle: 'Título', description: 'Descrição' };
  const { config } = validateSiteConfig({ ...base, githubUrl: 'https://github.com/Starkhp1/', linkedinUrl: '', resumeFile: '' });
  assert.equal(config.githubUrl, 'https://github.com/Starkhp1');
  assert.equal(config.linkedinUrl, '');
  assert.equal(config.resumeFile, '');
  assert.equal(validateSiteConfig(base).config.githubUrl, '');
  for (const wrong of [{ githubUrl: 'http://github.com/x' }, { githubUrl: 'https://github.com.exemplo.com/x' }, { githubUrl: 'https://github.com/' },
    { linkedinUrl: 'https://linkedin.com.br/in/x' }, { linkedinUrl: 'https://www.linkedin.com/in/x?trk=1' },
    { resumeFile: '../curriculo.pdf' }, { resumeFile: 'C:/curriculo.pdf' }, { resumeFile: 'curriculo.docx' },
    // Caminhos locais de qualquer sistema, recusados também quando o teste roda no Linux ou no macOS.
    { resumeFile: 'C:\\Users\\conta\\curriculo.pdf' }, { resumeFile: 'C:curriculo.pdf' }, { resumeFile: 'd:/docs/curriculo.pdf' },
    { resumeFile: '\\\\servidor\\pasta\\curriculo.pdf' }, { resumeFile: '//servidor/pasta/curriculo.pdf' },
    { resumeFile: '/home/conta/curriculo.pdf' }, { resumeFile: '/curriculo.pdf' }, { resumeFile: '\\curriculo.pdf' },
    { resumeFile: '~/curriculo.pdf' }, { resumeFile: 'file:///C:/curriculo.pdf' }, { resumeFile: 'public-assets\\curriculo.pdf' },
    { resumeFile: 'public-assets/../../curriculo.pdf' }]) {
    assert.throws(() => validateSiteConfig({ ...base, ...wrong }), /site\.config\.json inválido/, JSON.stringify(wrong));
  }
  assert.equal(validateSiteConfig({ ...base, resumeFile: 'public-assets/curriculo.pdf' }).config.resumeFile, 'public-assets/curriculo.pdf');
  const dir = mkdtempSync(path.join(tmpdir(), 'techsecure-curriculo-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const pdf = (name, body) => { writeFileSync(path.join(dir, name), '%PDF-1.4\n' + body + '\n%%EOF'); return name; };
  const warnings = [];
  const resume = readResume({ ...config, resumeFile: pdf('limpo.pdf', '<< /Filter /FlateDecode >> stream x endstream') }, dir, warnings);
  assert.equal(resume.path, 'downloads/Curriculo_Nome_Publico.pdf');
  assert.match(warnings.join(' '), /texto comprimido/);
  assert.equal(readResume(config, dir, []), null);
  assert.throws(() => readResume({ ...config, resumeFile: pdf('email.pdf', '(contato@exemplo.com) Tj') }, dir, []), /e-mail ou telefone/);
  assert.throws(() => readResume({ ...config, resumeFile: pdf('fone.pdf', '((11) 98765-4321) Tj') }, dir, []), /e-mail ou telefone/);
  writeFileSync(path.join(dir, 'falso.pdf'), 'não é PDF');
  assert.throws(() => readResume({ ...config, resumeFile: 'falso.pdf' }, dir, []), /não é um PDF válido/);
  assert.throws(() => readResume({ ...config, resumeFile: 'ausente.pdf' }, dir, []), /não existe/);
});

test('No navegador (modo Privado): menu Exportar com CSV, faixa aberta só na primeira visita, "Entender esta tela" e aviso de versão nova', {
  skip: !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false,
  timeout: 90000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-3b-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-3b', password: 'senha-local-teste-3b' }, true);
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true });
    await context.addCookies([{ name: 'academy_session', value: token, url }]);
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));

    // Matriz: faixa aberta na primeira visita; menu Exportar com o CSV da tabela.
    await page.goto(url + '/#/matriz');
    const band = page.locator('[data-project-about="matriz"]');
    await band.waitFor();
    const headerToggle = page.locator('.page-head [data-action="toggle-about"]');
    assert.equal(await headerToggle.getAttribute('aria-expanded'), 'true');
    assert.match(await band.innerText(), /R-02 = 20\/25/);
    const menu = page.locator('.page-head .export-menu');
    assert.equal(await menu.count(), 1);
    await menu.locator('summary').click();
    const csv = menu.locator('[data-action="export-csv"]');
    assert.equal(await csv.isVisible(), true);
    const [download] = await Promise.all([page.waitForEvent('download'), csv.click()]);
    assert.match(download.suggestedFilename(), /\.csv$/);
    assert.equal(await menu.evaluate(node => node.open), false, 'O menu fecha depois da escolha.');

    // "Recolher" deixa só o botão do cabeçalho; após recarregar (segunda visita) a faixa começa recolhida.
    // No Projeto 1 (REDESIGN V3) o botão "Sobre este projeto" fica no menu "Mais", que está fechado: ao recolher,
    // o foco volta ao botão do menu, o controle visível que reabre a faixa.
    const moreMenu = page.locator('.page-head .head-menu');
    await band.getByRole('button', { name: 'Recolher' }).click();
    assert.equal(await band.isHidden(), true);
    assert.equal(await headerToggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.evaluate(() => document.activeElement?.matches('.page-head .head-menu > summary')), true);
    await page.reload();
    await page.locator('#app .page-head h1').waitFor();
    assert.equal(await band.isHidden(), true);
    await moreMenu.locator('summary').click();
    await headerToggle.click();
    assert.equal(await band.isVisible(), true);
    assert.equal(await headerToggle.getAttribute('aria-expanded'), 'true');
    assert.equal(await moreMenu.evaluate(node => node.open), false, 'O menu "Mais" fecha depois da escolha.');

    // Política: menu com PDF, DOCX e Excel; nenhum CSV.
    await page.goto(url + '/#/policy');
    await page.locator('[data-project-about="policy"]').waitFor();
    const policyItems = await page.locator('.export-menu .xlsx-options > *').evaluateAll(nodes => nodes.map(node => node.textContent.trim()));
    assert.deepEqual(policyItems, ['PDF · documento da política', 'DOCX · documento editável', 'Excel · cláusulas']);

    // "Entender esta tela" abre o capítulo da aula guiada correspondente.
    await page.goto(url + '/#/audit');
    const auditBand = page.locator('[data-project-about="audit"]');
    await auditBand.waitFor();
    await auditBand.locator('[data-action="tour-chapter"]').click();
    const lesson = page.locator('.guided-lesson-dialog');
    await lesson.waitFor();
    assert.equal(await lesson.locator('#tour-title').textContent(), 'Projeto 3: Auditoria ISO 27001');
    await page.keyboard.press('Escape');

    // Aviso de versão nova: o servidor passa a informar outro código com a aba aberta.
    assert.equal(await page.locator('#update-notice').count(), 0);
    await page.route('**/api/version', route => route.fulfill({ json: { codeVersion: 'outra-versao' } }));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    const notice = page.locator('#update-notice');
    await notice.waitFor();
    assert.match(await notice.innerText(), /Há uma versão nova, recarregue a página\./);
    await page.unroute('**/api/version');
    await Promise.all([page.waitForEvent('load'), notice.getByRole('button', { name: 'Recarregar' }).click()]);
    await page.locator('#app .page-head h1').first().waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#update-notice').count(), 0, 'Depois de recarregar, a versão confere e o aviso some.');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
