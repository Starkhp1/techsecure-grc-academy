// Fase 3 · bloco 3C: telas dos projetos (Projeto 3, Projeto 2, matriz compacta, convite residual,
// Dashboard × Minha Jornada, registro de alterações agrupado e ressalvas uma vez por bloco).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { renderWorkspaceGrid } from '../web/grid-views.js';
import { renderAuditMetrics } from '../web/audit-project.js';
import { policySummaryLine, policyVersionContexts, renderPolicyView } from '../web/policy-view.js';
import { renderRiskMatrix } from '../web/risk-matrix.js';
import { changeEntities, groupChanges } from '../web/change-groups.js';
import { renderResidualRisk, renderRiskDetails } from '../web/risk-project.js';
import { isDemoAction } from '../web/demo.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const route = (name, id = null, query = '') => ({ name, id, query: new URLSearchParams(query) });
const visibleText = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('Projeto 3: colunas padrão do PLANO, linha clicável com seta, texto longo com dica e "Por página" separado do seletor', () => {
  const state = publicDataset();
  const html = renderWorkspaceGrid({ id: 'auditoria', label: 'Checklist de auditoria', state, query: new URLSearchParams() });
  const head = html.split('<thead>')[1].split('</thead>')[0];
  assert.deepEqual([...head.matchAll(/aria-label="Ordenar por ([^"]+)"/g)].map(m => m[1]),
    ['ID', 'Tema', 'Referência', 'Resultado', 'Risco associado', 'Responsável', 'Prazo', 'Status da ação']);
  assert.match(head, /class="data-grid__row-open"><span class="interaction-visually-hidden">Abrir registro<\/span>/);
  assert.match(html, /class="data-grid[^"]*data-grid--page-scroll"/);
  // Linha inteira abre o critério; a seta é o link acessível.
  assert.match(html, /<tr data-grid-row="AUD-04" data-grid-href="#\/audit\/AUD-04" class="data-grid__row--link">/);
  assert.match(html, /<a class="data-grid__row-link" href="#\/audit\/AUD-04" aria-label="Abrir AUD-04">/);
  // Risco associado com link e prazo legível.
  const row = html.split('data-grid-row="AUD-04"')[1].split('</tr>')[0];
  assert.match(row, /href="#\/risk\/R-02"/);
  assert.match(row, /60 dias|30 dias|15 dias|45 dias|90 dias/);
  assert.match(html, /<label class="data-grid__choice"><span>Por página<\/span><select/);
  // Evidência fica oculta por padrão e, quando exibida, quebra a linha com o texto completo na dica.
  assert.doesNotMatch(head, /Evidência apresentada/);
  const constatacoes = renderWorkspaceGrid({ id: 'acoes', label: 'Ações', state, query: new URLSearchParams() });
  assert.match(constatacoes, /<td data-grid-column="closingEvidence" class="data-grid__long"/);
  // Outras tabelas não mudam de comportamento.
  const nist = renderWorkspaceGrid({ id: 'nist', label: 'Práticas', state, query: new URLSearchParams() });
  assert.doesNotMatch(nist, /data-grid-href|data-grid--page-scroll/);
});

test('Projeto 3: barra empilhada Conforme / Não conforme / Não avaliado abaixo dos cards, com links para o checklist filtrado', () => {
  const state = publicDataset();
  const html = renderAuditMetrics(state.phase1.metrics.audit);
  assert.match(html, /18,18%/);
  const bar = html.split('data-audit-composition')[1];
  assert.match(bar, /aria-label="Composição da amostra de 12 critérios: Conforme: 2, Não conforme: 9, Não avaliado: 1\."/);
  assert.deepEqual([...bar.matchAll(/<li><a class="link" href="([^"]+)">.*?<\/span>([^<]+) <strong>(\d+)<\/strong> <span class="muted">\((\d+)%\)/g)].map(m => [m[2], m[3], m[4]]),
    [['Conforme', '2', '17'], ['Não conforme', '9', '75'], ['Não avaliado', '1', '8']]);
  const item = bar.split('<li>').find(part => part.includes('Não conforme <strong>'));
  const link = item.match(/href="([^"]+)"/)[1].replaceAll('&quot;', '"');
  assert.equal(new URLSearchParams(link.split('?')[1]).get('grade-auditoria'), JSON.stringify(['', { status: 'Não conforme' }, '']));
  assert.doesNotMatch(bar, /Não aplicável/);
});

test('Projeto 2: seção fechada com resumo de uma linha e vínculos; seção de contexto; barra com versões e modo leitura', () => {
  assert.equal(policySummaryLine('5.1. O acesso deverá depender de identificação.\n\n5.2. Outra cláusula.'), 'O acesso deverá depender de identificação.');
  assert.equal(policySummaryLine('### 3.1 — Alta Direção\n\nA Alta Direção estabelece direcionamento. Depois outra frase.'), 'A Alta Direção estabelece direcionamento.');
  const state = publicDataset();
  const html = renderPolicyView(state, route('policy'));
  const section = id => html.split(`data-policy-section="${id}"`)[1].split('</article>')[0];
  const psi05 = section('PSI-05').split('</summary>')[0];
  assert.match(psi05, /class="policy-section-line">O acesso deverá depender de identificação, autorização e autenticação adequadas\.<\/span>/);
  assert.deepEqual([...psi05.matchAll(/policy-tag policy-tag-(risk|control) business-id">([^<]+)</g)].map(m => m[2]), ['R-01', 'R-02', 'R-06', 'A.5.18', 'A.8.5']);
  assert.doesNotMatch(psi05, /Minuta v0\.9/);
  for (const id of ['PSI-01', 'PSI-02', 'PSI-13']) {
    assert.match(section(id), /Seção de contexto: aplica-se a todos os riscos/, id);
    assert.match(section(id).split('</summary>')[0], /Todos os riscos/, id);
  }
  assert.doesNotMatch(html, /Sem vínculo registrado/);
  // Sem versões além da minuta: só "Modo leitura" (nada de botão sem função).
  assert.match(html, /data-policy-reading aria-pressed="false">Modo leitura</);
  assert.doesNotMatch(html, /data-action="policy-history"/);
  assert.equal(policyVersionContexts(state).length, 0);
  // Com uma redação salva, "Comparar versões" e "Histórico de versões" aparecem na barra.
  const edited = { ...state, readOnly: false, documents: [{ id: 'doc-1', kind: 'policy-section', version: 1, updatedAt: '2026-12-01T10:00:00Z',
    data: { sectionId: 'PSI-05', content: '5.1. Texto revisado.', origin: 'Elaborado pelo autor' } }] };
  const contexts = policyVersionContexts(edited);
  assert.deepEqual(contexts.map(context => [context.id, context.versions.length]), [['PSI-05', 2]]);
  const withVersions = renderPolicyView(edited, route('policy'));
  const tools = withVersions.split('class="policy-tools"')[1].split('</div>')[0];
  assert.match(tools, /data-action="compare-policy-versions">Comparar versões/);
  assert.match(tools, /data-action="policy-history">Histórico de versões/);
  const own = withVersions.split('data-policy-section="PSI-05"')[1].split('</summary>')[0];
  assert.match(own, /policy-section-version">Versão 1</);
  assert.match(withVersions, /<button type="button" class="btn" data-action="edit-policy-section" data-id="PSI-05">Editar seção<\/button>/);
  assert.equal(isDemoAction('policy-history'), true);
  // Durante o tour guiado a barra não mostra as ferramentas extras.
  assert.doesNotMatch(renderPolicyView(edited, route('policy'), { guided: true }), /data-policy-reading|data-action="policy-history"/);
});

test('Matriz compacta no Dashboard e no Portfólio; convite no lugar da grade vazia em Residual e Comparar', () => {
  const state = publicDataset();
  const base = { risks: state.risks, criteria: state.settings.criteria };
  const compact = renderRiskMatrix({ ...base, layout: 'compact' });
  assert.match(compact, /<a class="link rm-full-link" href="#\/matriz">Abrir matriz completa<\/a>/);
  assert.doesNotMatch(compact, /data-matrix-mode|data-matrix-filter/);
  assert.match(compact, /data-matrix-csv/);
  const project = renderRiskMatrix({ ...base, layout: 'project' });
  assert.match(project, /data-matrix-mode="residual"/);
  assert.match(project, /data-matrix-filter="owner"/);
  for (const mode of ['residual', 'compare']) {
    const html = renderRiskMatrix({ ...base, layout: 'project', mode });
    assert.match(html, /data-matrix-invite/, mode);
    assert.doesNotMatch(html, /data-matrix-grid/, mode);
    const buttons = [...html.matchAll(/>Avalie o residual do (R-\d{2})</g)].map(m => m[1]);
    assert.deepEqual(buttons, ['R-02', 'R-04', 'R-06'], mode);
    const readOnly = renderRiskMatrix({ ...base, layout: 'project', mode, readOnly: true });
    assert.match(readOnly, />Ver a ficha do R-02</);
    assert.doesNotMatch(readOnly, /Avalie o residual/);
  }
  assert.doesNotMatch(renderRiskMatrix({ ...base, layout: 'project' }), /data-matrix-invite/);
  // Com uma avaliação residual registrada, a grade volta.
  const assessed = state.risks.map(risk => risk.id === 'R-02' ? { ...risk, residualAssessment: { probability: 2, impact: 5 } } : risk);
  const residual = renderRiskMatrix({ risks: assessed, criteria: state.settings.criteria, layout: 'project', mode: 'residual' });
  assert.doesNotMatch(residual, /data-matrix-invite/);
  assert.match(residual, /data-matrix-grid/);
  // Tabela abaixo da matriz: explica que falta avaliação residual (não é filtro).
  const grid = renderWorkspaceGrid({ id: 'riscos', label: 'Riscos', state, query: new URLSearchParams('mode=residual') });
  assert.match(grid, /Nenhum risco tem avaliação residual registrada/);
  assert.doesNotMatch(grid, /Limpar seleção/);
});

test('Registro de alterações: lotes do mesmo minuto e da mesma ação, sem perder nenhum registro', () => {
  const at = minute => `2026-11-18T21:${minute}:10.000Z`;
  const changes = [
    { id: 'a', entity: 'R-02', action: 'Referência atualizada', createdAt: at('22') },
    ...['R-10', 'R-09', 'R-08', 'R-01', 'R-02'].flatMap((entity, index) => [
      { id: 'p' + index, entity, action: 'Plano detalhado', createdAt: at('04') },
      { id: 'r' + index, entity, action: 'Responsável planejado', createdAt: at('04') },
    ]),
    { id: 'z', entity: 'R-07', action: 'Plano detalhado', createdAt: at('03') },
  ];
  const groups = groupChanges(changes);
  assert.deepEqual(groups.map(group => [group.action, group.items.length]),
    [['Referência atualizada', 1], ['Plano detalhado', 5], ['Responsável planejado', 5], ['Plano detalhado', 1]]);
  assert.equal(groups.flatMap(group => group.items).length, changes.length);
  assert.equal(changeEntities(groups[1].items), 'R-01, R-02 e mais 3');
  assert.equal(changeEntities(groups[0].items), 'R-02');
  assert.deepEqual(groupChanges(changes, 2).map(group => group.items.length), [1, 5]);
});

test('Ficha do risco: a ressalva repetida no início dos campos vira um aviso por bloco, sem alterar o texto gravado', () => {
  const risk = { id: 'R-01', name: 'Teste', probability: 4, impact: 3,
    probabilityJustification: 'Estimativa didática desta revisão (4/5), compatível com o total consolidado de 12/25. O acesso amplo expõe os documentos.',
    impactJustification: 'Estimativa didática desta revisão (3/5), compatível com o total consolidado de 12/25. Alterações indevidas afetam a integridade.',
    probabilityResidual: 2, impactResidual: 3,
    residualJustification: 'Estimativa didática pós-tratamento, condicionada à implementação e à validação dos controles. O risco residual oficial permanece sem avaliação.' };
  const original = JSON.stringify(risk);
  const details = visibleText(renderRiskDetails(risk));
  assert.doesNotMatch(details, /Estimativa didática desta revisão/);
  assert.match(details, /O acesso amplo expõe os documentos\./);
  assert.match(details, /Alterações indevidas afetam a integridade\./);
  assert.equal((details.match(/estimativas didáticas desta revisão, compatíveis com a pontuação consolidada de 12\/25/g) || []).length, 1);
  const residual = visibleText(renderResidualRisk(risk));
  assert.doesNotMatch(residual, /Estimativa didática pós-tratamento/);
  assert.match(residual, /Estimativas pós-tratamento dependem da implementação e da validação dos controles\./);
  assert.match(residual, /O risco residual oficial permanece sem avaliação\./);
  assert.equal(JSON.stringify(risk), original);
  // Texto sem a ressalva continua igual e sem aviso extra.
  const plain = visibleText(renderRiskDetails({ ...risk, probabilityJustification: 'Texto direto.', impactJustification: 'Outro texto.' }));
  assert.match(plain, /Texto direto\./);
  assert.doesNotMatch(plain, /compatíveis com a pontuação consolidada/);
});

test('No navegador (modo Privado): cabeçalho fixo sem rolagem dupla, linha clicável, composição filtrada e modo leitura da PSI', {
  skip: !playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false,
  timeout: 90000,
}, async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'techsecure-3c-'));
  const app = createApp({ dataDir, port: 0 });
  t.after(async () => { await app.close(); rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 }); });
  const user = createUser(app.store, { name: 'Conta de teste', username: 'qa-3c', password: 'senha-local-teste-3c' }, true);
  const { token } = createSession(app.store, user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 560 }, reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'academy_session', value: token, url }]);
    await context.addInitScript(() => localStorage.setItem('techsecure-sobre-projeto-v1', JSON.stringify(['matriz', 'policy', 'audit', 'nist'])));
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));

    await page.goto(url + '/#/audit');
    const viewport = page.locator('#grade-auditoria .data-grid__viewport');
    await viewport.waitFor();
    assert.equal(await viewport.evaluate(node => node.classList.contains('data-grid__viewport--fits')), true);
    assert.equal(await viewport.evaluate(node => node.scrollHeight > node.clientHeight + 1), false, 'sem rolagem interna');
    const head = page.locator('#grade-auditoria thead');
    const natural = await head.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
    await page.evaluate(top => window.scrollTo(0, top + 250), natural);
    await page.waitForFunction(() => Math.abs(document.querySelector('#grade-auditoria thead').getBoundingClientRect().top) < 1);
    const label = await page.evaluate(() => {
      const a = document.querySelector('.data-grid__choice span').getBoundingClientRect();
      const b = document.querySelector('.data-grid__choice select').getBoundingClientRect();
      return a.right <= b.left;
    });
    assert.equal(label, true, '"Por página" à esquerda do seletor');

    await page.locator('tr[data-grid-row="AUD-03"] td[data-grid-column="title"]').click();
    await page.waitForFunction(() => location.hash === '#/audit/AUD-03');

    await page.goto(url + '/#/audit');
    await page.locator('.audit-composition-legend a', { hasText: 'Não conforme' }).click();
    await page.waitForFunction(() => document.querySelectorAll('#grade-auditoria [data-grid-row]').length === 9);

    await page.goto(url + '/#/policy');
    const reading = page.locator('[data-policy-reading]');
    await reading.click();
    assert.equal(await reading.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-policy-panel][open]').count(), await page.locator('[data-policy-panel]').count());
    assert.equal(await page.locator('[data-action="edit-policy-section"]:visible').count(), 0);
    await reading.click();
    assert.equal(await reading.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-policy-section="PSI-05"] .policy-section-line').isVisible(), true);

    await page.goto(url + '/#/matriz?mode=residual');
    await page.locator('[data-matrix-invite] a', { hasText: 'Avalie o residual do R-02' }).click();
    await page.waitForFunction(() => location.hash.startsWith('#/risk/R-02'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
