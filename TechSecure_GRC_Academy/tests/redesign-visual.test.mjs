// REDESIGN V4 · testes do redesenho visual (V1 a V3): cartão "Antes e depois do tratamento" no Dashboard,
// identidade do Projeto 1 (faixa, selo, abas e indicadores que abrem os recortes), barra de filtros aberta quando o
// endereço traz filtro, fonte mínima de 11 px e dica da matriz fora da grade.
// Ajuste visual: "Baixar dados" na linha do título dos cartões do Dashboard e "Insignificante" sem quebra no meio da palavra.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { Store } from '../src/store.mjs';
import { Academy } from '../src/service.mjs';
import { assessRiskResidual } from '../src/risk-residual.mjs';
import { renderDashboard } from '../web/dashboard.js';
import { riskProjectIndicators } from '../web/risk-project.js';
import { gridFilterHref } from '../web/data-grid.js';
import { matrixSample } from './risk-matrix-fixture.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const browserSkip = !playwrightPath || !executablePath ? 'Configure os caminhos do Playwright e do Chromium para o teste de navegador.' : false;

// Residual planejado do cenário: 2 Altos (P3 × I4 e P4 × I3 = 12) e 8 Moderados (P2 × I3 = 6 e P2 × I4 = 8).
const residualSample = {
  'R-01': [3, 4], 'R-02': [4, 3], 'R-03': [2, 3], 'R-04': [2, 4], 'R-05': [2, 3],
  'R-06': [2, 4], 'R-07': [2, 3], 'R-08': [2, 4], 'R-09': [2, 3], 'R-10': [2, 4],
};
const withResidual = risks => risks.map(risk => ({ ...risk, residualAssessment: { probability: residualSample[risk.id][0], impact: residualSample[risk.id][1] } }));
const planHref = filters => gridFilterHref('#/plans', 'tratamento', filters);

// Banco novo numa pasta temporária, com o conteúdo de referência (1 risco Crítico e 9 Altos, 10 planos pendentes).
function seedState(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'techsecure-redesign-'));
  const store = new Store(dir);
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(store, { name: 'Conta de teste', username: 'qa-redesign', password: 'senha-local-redesign' }, true);
  return new Academy(store).state(user);
}

const dashboardOptions = { heading: (eyebrow, title) => `<div class="page-head"><h1>${title}</h1></div>`, chart: () => '', icon: () => '', date: value => String(value ?? '') };
const effectCard = html => /<section class="card dashboard-chart[^"]*" data-dashboard-chart="Antes_e_depois_do_tratamento"[\s\S]*?<\/section>/.exec(html)?.[0];

test('Dashboard: "Antes e depois do tratamento" mostra inerente 1/9/0/0 e residual planejado 0/2/8/0 com a ressalva; sem residual, o cartão some', t => {
  const state = seedState(t);
  assert.equal(effectCard(renderDashboard(state, dashboardOptions)), undefined, 'Sem avaliação residual o cartão não aparece.');
  const card = effectCard(renderDashboard({ ...state, risks: withResidual(state.risks) }, dashboardOptions));
  assert.ok(card, 'Com avaliação residual o cartão aparece.');
  const rows = [...card.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><\/tr>/g)].map(([, level, before, after]) => [level, Number(before), Number(after)]);
  assert.deepEqual(rows, [['Crítico', 1, 0], ['Alto', 9, 2], ['Moderado', 0, 8], ['Baixo', 0, 0]]);
  assert.match(card, /data-effect-caveat>Residual planejado: esperado após os controles dos planos, ainda pendentes\.</);
  assert.deepEqual([...card.matchAll(/data-effect-segment="([a-z]+:[a-z]+)"/g)].map(match => match[1]),
    ['inherent:critical', 'inherent:high', 'residual:high', 'residual:moderate']);
});

test('Projeto 1: os cinco indicadores levam aos recortes da matriz e da grade de planos', t => {
  const state = seedState(t);
  const hrefs = html => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'));
  const base = riskProjectIndicators(state);
  assert.equal(base.match(/<li class="p1-indicator/g)?.length, 5);
  assert.deepEqual(hrefs(base), ['#/matriz', '#/matriz?level=Cr%C3%ADtico', '#/matriz?level=Alto', '#/matriz?mode=residual',
    planHref({ status: 'Pendente' }), planHref({ deadlineState: 'Atrasado' })]);
  assert.match(base, /aria-label="Críticos inerentes: 1"/);
  assert.match(base, /aria-label="Altos inerentes: 9"/);
  assert.match(base, />Sem avaliação residual</);
  assert.match(base, />10 pendentes</);
  const residual = riskProjectIndicators({ ...state, risks: withResidual(state.risks) });
  assert.deepEqual(hrefs(residual).slice(3, 5), ['#/matriz?mode=residual&level=Alto', '#/matriz?mode=residual&level=Moderado']);
  assert.match(residual, />2 Altos</);
  assert.match(residual, />8 Moderados</);
});

// App privado num banco temporário: posições da matriz do teste da matriz, dois processos, dois planos atrasados
// (um em andamento) e, quando pedido, a avaliação residual do cenário.
async function browserApp(t, { residual = true } = {}) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-redesign-browser-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-redesign-browser', password: 'senha-local-redesign' }, true);
  const processes = { 'R-01': 'Gestão de acessos', 'R-04': 'Gestão de acessos', 'R-02': 'Continuidade do negócio' };
  for (const { id, probability, impact } of matrixSample) {
    const risk = app.store.risk(user.id, id);
    app.store.saveRisk(user.id, { ...risk, probability, impact, process: processes[id] ?? risk.process }, risk.revision);
  }
  const academy = new Academy(app.store);
  const [first, second] = academy.state(user).plans;
  await academy.action(user, { action: 'save-plan', id: first.id, data: { ...first, owner: 'Segurança da Informação', deadline: '2026-01-15', status: 'Em andamento' } });
  await academy.action(user, { action: 'save-plan', id: second.id, data: { ...second, owner: 'Segurança da Informação', deadline: '2026-02-20' } });
  const assess = () => {
    for (const [id, [probability, impact]] of Object.entries(residualSample)) {
      const risk = app.store.risk(user.id, id);
      assessRiskResidual(app.store, user.id, { id, revision: risk.revision,
        data: { probability, impact, controls: 'Controles do plano de tratamento', rationale: 'Avaliação residual do cenário de teste' } });
    }
  };
  if (residual) assess();
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  t.after(() => browser.close());
  const open = async ({ width = 1440, height = 900, theme = 'light' } = {}) => {
    const mobile = width < 600;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR', reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'academy_session', value: token, url }]);
    // Visitante que já viu a faixa "Sobre este projeto" (aberta só na primeira visita).
    await context.addInitScript(theme => { localStorage.setItem('techsecure-theme', theme); localStorage.setItem('techsecure-sobre-projeto-v1', '["matriz"]'); }, theme);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    return { context, page, errors };
  };
  return { url, open, assess };
}

const goTo = async (page, hash, heading) => {
  await page.evaluate(hash => { location.hash = hash; }, hash);
  await page.getByRole('heading', { name: heading, exact: true }).waitFor();
};

// Linhas ocupadas no cabeçalho do Projeto 1: cada texto numa linha só; ações e abas cada uma numa fileira.
function headLines() {
  const head = document.querySelector('.project-head');
  const lines = node => { const range = document.createRange(); range.selectNodeContents(node); return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size; };
  const spread = selector => { const tops = [...head.querySelectorAll(selector)].map(node => node.getBoundingClientRect().top); return Math.round(Math.max(...tops) - Math.min(...tops)); };
  return { eyebrow: lines(head.querySelector('.eyebrow')), title: lines(head.querySelector('h1')), subtitle: lines(head.querySelector('.page-head-titles p')),
    actionsSpread: spread('.head-actions > *'), tabsSpread: spread('.project-head-tabs nav a, .project-head-tabs [data-action="tour-start"]'),
    actionsBesideTitle: head.querySelector('.head-actions').getBoundingClientRect().top < head.querySelector('h1').getBoundingClientRect().bottom };
}

test('No navegador: Dashboard com o antes e depois; Projeto 1 com faixa, selo, abas e indicadores que abrem os recortes; filtros abertos com ?process=', {
  skip: browserSkip, timeout: 180000,
}, async t => {
  const { url, open, assess } = await browserApp(t, { residual: false });
  const { context, page, errors } = await open();
  await page.goto(url + '/#/dashboard');
  await page.getByRole('heading', { name: 'Dashboard geral', exact: true }).waitFor();
  const card = page.locator('[data-dashboard-chart="Antes_e_depois_do_tratamento"]');
  assert.equal(await card.count(), 0, 'Sem avaliação residual o cartão não aparece.');

  assess();
  await page.reload();
  await card.waitFor();
  const rows = await card.locator('tbody tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.textContent.trim())));
  assert.deepEqual(rows, [['Crítico', '1', '0'], ['Alto', '9', '2'], ['Moderado', '0', '8'], ['Baixo', '0', '0']]);
  const caveat = card.locator('[data-effect-caveat]');
  assert.equal(await caveat.isVisible(), true);
  assert.equal((await caveat.innerText()).trim(), 'Residual planejado: esperado após os controles dos planos, ainda pendentes.');
  assert.deepEqual(await card.locator('[data-effect-segment]').evaluateAll(nodes => nodes.map(node => [node.dataset.effectSegment, node.textContent.trim()])),
    [['inherent:critical', '◉ 1'], ['inherent:high', '◆ 9'], ['residual:high', '◆ 2'], ['residual:moderate', '▲ 8']]);

  // Projeto 1: faixa de 4 px e selo na cor do projeto, aba ativa sublinhada nela; ordem faixa → abas → indicadores → matriz.
  await goTo(page, '#/matriz', 'Matriz de riscos corporativos');
  const identity = await page.evaluate(() => {
    const head = document.querySelector('.project-head');
    const probe = document.createElement('span');
    probe.style.color = 'var(--project-1)';
    head.append(probe);
    const project = getComputedStyle(probe).color;
    probe.remove();
    const seal = head.querySelector('.project-seal');
    const box = seal.getBoundingClientRect();
    const top = selector => document.querySelector(selector).getBoundingClientRect().top;
    const matrix = document.querySelector('#p1-matriz [data-risk-matrix]');
    return {
      project, stripe: [getComputedStyle(head).borderTopWidth, getComputedStyle(head).borderTopColor],
      seal: [seal.textContent.trim(), Math.round(box.width), Math.round(box.height), getComputedStyle(seal).color],
      eyebrow: head.querySelector('.eyebrow').textContent.trim(), subtitle: head.querySelector('.page-head-titles p')?.textContent.trim(),
      activeTab: getComputedStyle(head.querySelector('.project-head-tabs [aria-current="page"]')).boxShadow,
      order: [top('.project-head'), top('.project-head-tabs'), top('.p1-indicators'), top('#p1-matriz')],
      matrixHead: matrix.querySelector('.rm-head').compareDocumentPosition(matrix.querySelector('.rm-main')) & Node.DOCUMENT_POSITION_FOLLOWING,
      headControls: [...matrix.querySelectorAll('.rm-head [data-matrix-mode], .rm-head [data-matrix-filters-toggle], .rm-head [data-tour-target="risk-legend"]')].length,
    };
  });
  assert.deepEqual(identity.stripe, ['4px', identity.project]);
  assert.deepEqual(identity.seal, ['01', 44, 44, identity.project]);
  assert.ok(identity.activeTab.includes(identity.project), `Aba ativa sublinhada na cor do projeto (${identity.activeTab}).`);
  assert.equal(identity.eyebrow, 'PROJETO 01 · GESTÃO DE RISCOS');
  assert.equal(identity.subtitle, '10 riscos da TechSecure avaliados por probabilidade e impacto, com tratamento planejado.');
  assert.ok(identity.order.every((value, index) => index === 0 || value > identity.order[index - 1]), `Ordem das faixas: ${identity.order}`);
  assert.ok(identity.matrixHead, 'Modos, "Filtros" e legenda ficam no cabeçalho do cartão, antes da grade.');
  assert.equal(identity.headControls, 5, 'Inerente, Residual, Comparar, "Filtros" e a legenda no cabeçalho do cartão.');
  // A partir de 1024 px nada quebra linha no cabeçalho. 1024 px com a barra lateral aberta é o caso mais estreito.
  for (const [width, lines] of [[1440, await page.evaluate(headLines)], [1024, null]]) {
    let measured = lines;
    if (!measured) {
      const narrow = await open({ width, height: 768 });
      await narrow.page.goto(url + '/#/matriz');
      await narrow.page.getByRole('heading', { name: 'Matriz de riscos corporativos', exact: true }).waitFor();
      measured = await narrow.page.evaluate(headLines);
      assert.deepEqual(narrow.errors, []);
      await narrow.context.close();
    }
    const { actionsSpread, tabsSpread, ...rest } = measured;
    assert.deepEqual(rest, { eyebrow: 1, title: 1, subtitle: 1, actionsBesideTitle: true }, `${width}px: cabeçalho sem quebra de linha.`);
    assert.ok(actionsSpread < 20 && tabsSpread < 20, `${width}px: ações e abas numa fileira cada (${actionsSpread} e ${tabsSpread} px).`);
  }

  // Abas: três seções da página (sem trocar a rota) e duas páginas.
  assert.deepEqual(await page.locator('.project-head-tabs nav a').evaluateAll(links => links.map(link =>
    [link.textContent.trim(), link.getAttribute('href'), link.dataset.scrollTo ?? null, link.getAttribute('aria-current')])), [
    ['Matriz', '#/matriz', 'p1-matriz', 'page'], ['Riscos', '#/matriz', 'p1-riscos', null], ['Planos de tratamento', '#/plans', null, null],
    ['Critério e aceitação', '#/matriz', 'p1-criterio', null], ['Relatório final', '#/project1', null, null]]);
  await page.locator('.project-head-tabs [data-scroll-to="p1-riscos"]').click();
  await page.waitForFunction(() => { const top = document.querySelector('#p1-riscos').getBoundingClientRect().top; return top >= 0 && top < 120; });
  assert.equal(await page.evaluate(() => location.hash), '#/matriz');
  await page.locator('.project-head-tabs [data-scroll-to="p1-criterio"]').click();
  await page.waitForFunction(() => document.querySelector('#p1-criterio').open && document.querySelector('#p1-criterio').getBoundingClientRect().top < 120);
  assert.equal(await page.evaluate(() => location.hash), '#/matriz');

  // Indicadores: textos e links esperados; cada link abre o recorte com a mesma contagem.
  const indicators = await page.locator('.p1-indicators a').evaluateAll(links => links.map(link => {
    const label = link.closest('.p1-indicator').querySelector('.p1-indicator-label');
    return [[...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim(), link.textContent.trim(), link.getAttribute('href')];
  }));
  assert.deepEqual(indicators, [
    ['Riscos', '10', '#/matriz'],
    ['Críticos inerentes', '1', '#/matriz?level=Cr%C3%ADtico'],
    ['Altos inerentes', '9', '#/matriz?level=Alto'],
    ['Residual planejado', '2 Altos', '#/matriz?mode=residual&level=Alto'],
    ['Residual planejado', '8 Moderados', '#/matriz?mode=residual&level=Moderado'],
    ['Planos', '9 pendentes', planHref({ status: 'Pendente' })],
    ['Planos', '1 em andamento', planHref({ status: 'Em andamento' })],
    ['Planos', '2 atrasados', planHref({ deadlineState: 'Atrasado' })],
  ]);
  for (const [label, text, href] of indicators) {
    await goTo(page, '#/dashboard', 'Dashboard geral');
    await goTo(page, '#/matriz', 'Matriz de riscos corporativos');
    await page.locator(`.p1-indicators a[href="${href}"]`).click();
    await page.waitForFunction(expected => location.hash === expected, href);
    const count = Number.parseInt(text, 10);
    if (href.startsWith('#/matriz')) {
      const expected = `${count} ${count === 1 ? 'risco' : 'riscos'} no recorte`;
      await page.waitForFunction(expected => document.querySelector('[data-risk-matrix] .rm-meta strong')?.textContent.trim() === expected, expected)
        .catch(() => assert.fail(`${label} · ${text}: a matriz não mostra "${expected}".`));
      const residualMode = await page.locator('[data-matrix-mode="residual"]').getAttribute('aria-current');
      assert.equal(residualMode === 'location', href.includes('mode=residual'), `${label} · ${text}: modo da matriz.`);
    } else {
      const expected = `${count} ${count === 1 ? 'registro' : 'registros'} de 10`;
      await page.waitForFunction(expected => document.querySelector('[data-grid-id="tratamento"] tfoot')?.textContent.trim().startsWith(expected), expected)
        .catch(() => assert.fail(`${label} · ${text}: a grade de planos não mostra "${expected}".`));
    }
  }

  // Barra "Filtros": recolhida sem filtro no endereço; aberta, com contador e chip removível, quando ele traz ?process=.
  await goTo(page, '#/matriz', 'Matriz de riscos corporativos');
  const toggle = page.locator('[data-matrix-filters-toggle]');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#risk-matrix-filters').isHidden(), true);
  await goTo(page, '#/dashboard', 'Dashboard geral');
  await goTo(page, '#/matriz?process=' + encodeURIComponent('Gestão de acessos'), 'Matriz de riscos corporativos');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#risk-matrix-filters').isVisible(), true);
  assert.equal(await page.locator('[data-matrix-filter="process"]').inputValue(), 'Gestão de acessos');
  assert.match(await toggle.innerText(), /Filtros\s*1/);
  const chip = page.locator('[data-matrix-chip]');
  assert.equal(await chip.count(), 1);
  assert.equal(await chip.getAttribute('aria-label'), 'Remover filtro Processo: Gestão de acessos');
  assert.equal((await page.locator('[data-risk-matrix] .rm-meta strong').innerText()).trim(), '2 riscos no recorte');
  assert.deepEqual(errors, []);
  await context.close();
});

// Texto visível com tamanho computado abaixo de 11 px (o texto só para leitores de tela fica de fora).
function smallText() {
  const found = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim();
    const element = node.parentElement;
    if (!text || !element || element.closest('script, style, template, .sr-only, .interaction-visually-hidden')) continue;
    if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    const size = Number.parseFloat(getComputedStyle(element).fontSize);
    if (size < 11) found.push(`"${text.slice(0, 40)}" ${size}px <${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}">`);
  }
  return [...new Set(found)];
}

test('No navegador: nenhum texto visível abaixo de 11 px em #/dashboard (4 abas) e #/matriz (modos, filtros, célula e dica)', {
  skip: browserSkip, timeout: 180000,
}, async t => {
  const { url, open } = await browserApp(t);
  const failures = [];
  for (const width of [1440, 390]) {
    const { context, page, errors } = await open({ width, height: width < 600 ? 844 : 900 });
    await page.goto(url + '/#/dashboard');
    await page.getByRole('heading', { name: 'Dashboard geral', exact: true }).waitFor();
    const states = [
      ['#/dashboard?secao=riscos', 'Dashboard geral'], ['#/dashboard?secao=auditoria', 'Dashboard geral'],
      ['#/dashboard?secao=nist', 'Dashboard geral'], ['#/dashboard?secao=projetos', 'Dashboard geral'],
      ['#/matriz', 'Matriz de riscos corporativos'], ['#/matriz?mode=residual', 'Matriz de riscos corporativos'],
      ['#/matriz?mode=compare', 'Matriz de riscos corporativos'], ['#/matriz?p=4&i=4', 'Matriz de riscos corporativos'],
      ['#/matriz?process=' + encodeURIComponent('Gestão de acessos'), 'Matriz de riscos corporativos'],
    ];
    for (const [hash, heading] of states) {
      await goTo(page, hash, heading);
      await page.waitForTimeout(150);
      for (const problem of await page.evaluate(smallText)) failures.push(`${width}px ${hash}: ${problem}`);
    }
    // Dica de uma célula aberta (passar o mouse no desktop; foco pelo teclado no celular).
    await goTo(page, '#/matriz', 'Matriz de riscos corporativos');
    const cell = page.locator('[data-matrix-trigger][data-p="4"][data-i="4"]');
    if (width < 600) await cell.focus(); else await cell.hover();
    await page.locator('#interaction-info-popover.info-tip-matrix').waitFor({ state: 'visible' });
    for (const problem of await page.evaluate(smallText)) failures.push(`${width}px dica da célula: ${problem}`);
    if (errors.length) failures.push(`${width}px: erros de página ${errors.join(' | ')}`);
    await context.close();
  }
  assert.deepEqual(failures, []);
});

test('No navegador: a dica da célula fica fora da grade, não cobre nenhuma célula (critério do tour) e fecha com Esc', {
  skip: browserSkip, timeout: 180000,
}, async t => {
  const { url, open } = await browserApp(t);
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [390, 844]]) {
    const mobile = width < 600;
    const { context, page, errors } = await open({ width, height });
    await page.goto(url + '/#/matriz');
    await page.getByRole('heading', { name: 'Matriz de riscos corporativos', exact: true }).waitFor();
    for (const [p, i] of [[5, 1], [5, 5], [4, 4], [3, 3], [1, 1], [1, 5]]) {
      const where = `${width}px P${p} × I${i}`;
      await page.locator('[data-matrix-grid]').evaluate(grid => grid.scrollIntoView({ block: 'center' }));
      const cell = page.locator(`[data-matrix-trigger][data-p="${p}"][data-i="${i}"]`);
      if (mobile) await cell.evaluate(node => node.focus({ preventScroll: true }));
      else await cell.hover();
      // Mesmo critério geométrico dos testes do tour: retângulos que se cruzam por mais de 1 px se sobrepõem. A condição
      // é esperada (verificada a cada 50 ms), não lida uma vez.
      await page.waitForFunction(([width, height]) => {
        const tip = document.querySelector('#interaction-info-popover');
        if (!tip || tip.hidden || !tip.classList.contains('info-tip-matrix')) return false;
        const box = tip.getBoundingClientRect();
        if (!(box.width > 0 && box.width <= 260.5 && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1)) return false;
        return [...document.querySelectorAll('[data-matrix-trigger]')].every(node => {
          const cell = node.getBoundingClientRect();
          const overlaps = cell.x < box.x + box.width - 1 && cell.x + cell.width > box.x + 1 && cell.y < box.y + box.height - 1 && cell.y + cell.height > box.y + 1;
          return !overlaps;
        });
      }, [width, height], { polling: 50, timeout: 5000 }).catch(async () => {
        const geometry = await page.evaluate(([p, i]) => {
          const rect = node => { if (!node) return null; const { x, y, width, height } = node.getBoundingClientRect(); return [x, y, width, height].map(value => Math.round(value)); };
          const tip = document.querySelector('#interaction-info-popover');
          return JSON.stringify({ tip: rect(tip), hidden: tip?.hidden, grid: rect(document.querySelector('[data-matrix-grid]')),
            cell: rect(document.querySelector(`[data-matrix-trigger][data-p="${p}"][data-i="${i}"]`)), viewport: [innerWidth, innerHeight] });
        }, [p, i]);
        assert.fail(`${where}: dica fora da tela, larga demais ou sobre uma célula. ${geometry}`);
      });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.querySelector('#interaction-info-popover')?.hidden === true)
        .catch(() => assert.fail(`${where}: Esc não fechou a dica.`));
      if (!mobile) await page.mouse.move(2, 2);
    }
    assert.deepEqual(errors, [], `${width}px: erros de página`);
    await context.close();
  }
});

// Topo dos cartões do Dashboard: o centro do botão no centro da primeira linha do título, começando no topo dela ou
// acima (como nos cartões de título curto), encostado na borda direita e sem cobrir o título.
function chartHeads() {
  const round = value => Math.round(value * 10) / 10;
  return [...document.querySelectorAll('[data-dashboard-chart]')].filter(card => card.checkVisibility()).flatMap(card => {
    const head = card.querySelector('.card-head'), title = head.querySelector('h2'), button = head.querySelector('.btn');
    if (!button) return [];
    const range = document.createRange();
    range.selectNodeContents(title);
    const first = range.getClientRects()[0], box = button.getBoundingClientRect(), headBox = head.getBoundingClientRect();
    return [{ id: card.dataset.dashboardChart, title: title.textContent.trim(),
      center: round((box.top + box.bottom) / 2 - (first.top + first.bottom) / 2), top: round(box.top - first.top),
      right: round(headBox.right - Number.parseFloat(getComputedStyle(head).paddingRight) - box.right),
      clear: box.left >= title.getBoundingClientRect().right }];
  });
}

test('No navegador: no Dashboard, "Baixar dados" fica no topo do título e à direita, inclusive em "Situação dos planos de tratamento" (1024 e 1440 px)', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, open } = await browserApp(t);
  for (const [width, height] of [[1440, 900], [1024, 768]]) {
    const { context, page, errors } = await open({ width, height });
    await page.goto(url + '/#/dashboard');
    await page.getByRole('heading', { name: 'Dashboard geral', exact: true }).waitFor();
    const heads = [];
    for (const [section, card] of [['riscos', 'Planos_de_tratamento'], ['auditoria', 'NCs_por_categoria'], ['nist', 'Radar_NIST']]) {
      await goTo(page, '#/dashboard?secao=' + section, 'Dashboard geral');
      await page.locator(`[data-dashboard-chart="${card}"]`).waitFor();
      heads.push(...await page.evaluate(chartHeads));
    }
    assert.equal(heads.find(head => head.id === 'Planos_de_tratamento')?.title, 'Situação dos planos de tratamento', `${width}px: cartão dos planos com "Baixar dados".`);
    for (const head of heads) {
      assert.ok(Math.abs(head.center) <= 2 && head.top <= 1 && Math.abs(head.right) <= 1 && head.clear,
        `${width}px ${head.id}: "Baixar dados" fora da linha do título ou da borda direita ${JSON.stringify(head)}.`);
    }
    assert.deepEqual(errors, [], `${width}px: erros de página`);
    await context.close();
  }
});

// "Insignificante" visível na matriz (nome do eixo do impacto; no celular, a legenda da escala): a palavra numa linha
// só e sem corte por contêiner com overflow. No eixo, ela cabe na caixa do nome sem a trilha do rótulo crescer além
// da coluna, ou seja, sem depender de hifenização (o Chromium dos testes não tem os dicionários de hifenização).
function insignificante() {
  const found = [];
  for (const node of document.querySelectorAll('[data-risk-matrix] :is(.rm-axis-name, .rm-scale-key li)')) {
    const text = node.firstChild;
    if (!node.checkVisibility() || text?.nodeType !== Node.TEXT_NODE) continue;
    const start = text.textContent.indexOf('Insignificante');
    if (start < 0) continue;
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + 'Insignificante'.length);
    const word = range.getBoundingClientRect();
    const clippedBy = [];
    for (let element = node.parentElement; element; element = element.parentElement) {
      if (getComputedStyle(element).overflowX === 'visible') continue;
      const box = element.getBoundingClientRect();
      if (word.left < box.left - .5 || word.right > box.right + .5) clippedBy.push(element.className || element.tagName);
    }
    const result = { where: node.matches('.rm-axis-name') ? 'eixo' : 'legenda', text: node.textContent.trim(),
      lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size, clippedBy };
    if (result.where === 'eixo') {
      const label = node.closest('.rm-axis-label'), style = getComputedStyle(label);
      const content = label.getBoundingClientRect().width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      result.track = Number.parseFloat(style.gridTemplateColumns);
      result.trackWithinColumn = result.track <= content + .5;
      result.fits = node.getBoundingClientRect().width >= word.width - .5;
    }
    found.push(result);
  }
  return found;
}

test('No navegador: "Insignificante" no eixo do impacto não quebra no meio da palavra, no Projeto 1 e no Dashboard, no modo Privado e na demonstração (1024 e 390 px)', {
  skip: browserSkip, timeout: 120000,
}, async t => {
  const { url, open } = await browserApp(t);
  for (const [width, height] of [[1024, 768], [390, 844]]) {
    const { context, page, errors } = await open({ width, height });
    for (const [mode, base] of [['Privado', url + '/'], ['demonstração', url + '/demo']]) {
      for (const [hash, heading, scope] of [['#/matriz', 'Matriz de riscos corporativos', '#p1-matriz'],
        ['#/dashboard?secao=riscos', 'Dashboard geral', '[data-dashboard-chart="Matriz_de_riscos"]']]) {
        const where = `${width}px ${mode} ${hash}`;
        await page.goto(base + hash);
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        await page.locator(`${scope} [data-risk-matrix]`).waitFor();
        const words = await page.evaluate(insignificante);
        assert.ok(words.length > 0, `${where}: "Insignificante" visível na matriz.`);
        for (const word of words) {
          assert.equal(word.where, width < 600 ? 'legenda' : 'eixo', `${where}: onde a escala aparece.`);
          assert.equal(word.text, 'Insignificante', `${where}: o rótulo não é trocado.`);
          assert.equal(word.lines, 1, `${where}: "Insignificante" quebrou no meio da palavra ${JSON.stringify(word)}.`);
          assert.deepEqual(word.clippedBy, [], `${where}: "Insignificante" cortado.`);
          if (word.where === 'eixo') {
            assert.ok(Number.isFinite(word.track) && word.trackWithinColumn && word.fits,
              `${where}: "Insignificante" não cabe na coluna sem hifenizar ${JSON.stringify(word)}.`);
          }
        }
      }
    }
    assert.deepEqual(errors, [], `${width}px: erros de página`);
    await context.close();
  }
});
