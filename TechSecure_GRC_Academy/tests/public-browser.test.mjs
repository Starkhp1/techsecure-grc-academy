import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildPublic } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';
import { isDemoAction } from '../web/demo.js';
import { tourStepsFor } from '../web/tour.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;
const basePath = '/portfolio-grc/';

const routes = ['#/inicio','#/portfolio','#/dashboard','#/matriz','#/risk/R-02','#/plans','#/policy','#/policy/PSI-03',
  '#/audit','#/audit?view=plano','#/audit?view=evidencias','#/audit?view=constatacoes','#/audit?view=acoes',
  '#/audit?view=relatorio','#/nist','#/nist?view=plano','#/reports','#/estudos'];
// Rotas pessoais ou legadas: no modo Público abrem uma tela permitida.
const redirects = [['#/journey','#/inicio'],['#/settings','#/inicio'],['#/entrevistas','#/inicio'],['#/history','#/inicio'],
  ['#/exercise/R-07','#/inicio'],['#/risks','#/matriz'],['#/risks?level=Cr%C3%ADtico','#/matriz?level=Cr%C3%ADtico'],['#/audit?view=registros','#/audit'],['#/nist?view=registros','#/nist'],['#/policy/legado','#/policy']];
const hiddenText = /Minha Jornada|Preparação para Entrevistas|Como apresentar este projeto em uma entrevista|Registros legados|Seu estudo:|Sair da demonstração|Modo Demonstração/;
const hiddenLinks = 'a[href="#/journey"],a[href="#/settings"],a[href="#/entrevistas"],a[href="#/history"],a[href^="/"],a[href*="/api/"]';

test('Chromium navega no site público servido em subpasta, sem API nem erros, com downloads que respondem 200', {
  skip:!playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false,
  timeout:180000,
}, async t=>{
  const {chromium} = await import(pathToFileURL(playwrightPath));
  const outDir = mkdtempSync(path.join(tmpdir(),'techsecure-public-browser-'));
  t.after(()=>rmSync(outDir,{recursive:true,force:true,maxRetries:3}));
  // siteUrl vazio, explícito: o site.config.json versionado traz o endereço publicado, cujo caminho não é /portfolio-grc/.
  const site = await buildPublic({outDir,config:{basePath,siteUrl:''},ogImage:'fallback'});
  // Como o app: estado + conteúdo do tour (arquivo próprio, lido ao abrir o tour).
  const readAsset = name => JSON.parse(readFileSync(path.join(outDir,...site.assets[name].split('/')),'utf8'));
  const state = { ...readAsset('state.json'), ...readAsset('tour-content.json') };
  const preview = createStaticServer({root:outDir,basePath});
  const url = await preview.start();
  t.after(()=>preview.close());
  const origin = new URL(url).origin;
  const downloads = new Set();
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    for (const [width,height] of [[1440,900],[390,844]]) {
      const mobile = width===390;
      const context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
        reducedMotion:'reduce',locale:'pt-BR',acceptDownloads:true});
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        const errors = [], requests = [], failures = [];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
        page.on('request',request=>requests.push([request.method(),request.url()]));
        page.on('response',response=>{if(response.status()>=400)failures.push(response.status()+' '+response.url());});
        const open = async hash=>{
          await page.goto(url+hash);
          await page.locator('#app .page-head h1').first().waitFor();
        };
        const checkScreen = async label=>{
          const text = await page.locator('#app').innerText();
          assert.doesNotMatch(text,hiddenText,label);
          assert.doesNotMatch(text,/undefined|\bnull\b|NaN/,label);
          assert.equal(await page.locator(hiddenLinks).count(),0,label);
          assert.equal(await page.locator('form[data-form]:not([data-form="export-file"]):not([data-form="nist-filters"]):not([data-form="study-filters"])').count(),0,label);
          const actions = await page.locator('#app [data-action]').evaluateAll(nodes=>nodes.map(node=>node.dataset.action));
          assert.deepEqual(actions.filter(action=>!isDemoAction(action)),[],label);
          assert.equal(await page.locator('.demo-banner').count(),1,label);
          for (const href of await page.locator('a[href*="downloads/"]').evaluateAll(nodes=>nodes.map(node=>node.href))) downloads.add(href);
        };

        await page.goto(url);
        await page.locator('#app .page-head h1').first().waitFor();
        assert.equal(await page.evaluate(()=>location.hash),'#/inicio');
        // Início: links do site.config.json (GitHub preenchido; LinkedIn e currículo vazios ficam ocultos).
        const home = await page.locator('#app').innerText();
        for (const text of ['Fazer a aula guiada','Tour de 2 minutos','Ver os 4 projetos','Postura de risco da TechSecure','Os quatro projetos','Como os projetos se conectam','18,18%','20/25']) assert.ok(home.includes(text),text);
        assert.equal(await page.locator('#app a[href="'+site.config.githubUrl+'"][target="_blank"]').count(),site.config.githubUrl?1:0);
        assert.doesNotMatch(home,/LinkedIn|currículo/i);
        assert.equal(await page.title(),site.config.siteTitle);
        for (const hash of routes) {
          await open(hash);
          assert.equal(await page.evaluate(()=>location.hash),hash);
          await checkScreen(width+' '+hash);
        }
        for (const [hash,target] of redirects) {
          await open(hash);
          assert.equal(await page.evaluate(()=>location.hash),target,hash);
          await checkScreen(width+' '+hash);
        }
        await open('#/risk/R-02');
        assert.match(await page.locator('#app').innerText(),/20/);
        await open('#/audit');
        assert.match(await page.locator('#app').innerText(),/18,18%/);
        await open('#/nist');
        const nistText = await page.locator('#app').innerText();
        for (const value of ['0,67','3,08','2,42']) assert.ok(nistText.includes(value),'NIST '+value);

        // Download real pelo navegador a partir do botão do projeto.
        await open('#/policy');
        await page.locator('.page-head .export-menu summary').click();
        const docx = page.locator('.page-head .export-menu a[href*="downloads/"][href$=".docx"]');
        const [download] = await Promise.all([page.waitForEvent('download'),docx.click()]);
        assert.match(download.suggestedFilename(),/^TechSecure_P2_PSI_v0\.9_v\d+\.\d+\.\d+\.docx$/);

        // Busca no navegador.
        await open('#/dashboard');
        await page.keyboard.press('Control+k');
        const search = page.locator('#interaction-search-input');
        await search.waitFor();
        await search.fill('R-02');
        await page.locator('[data-search-index]').first().waitFor();
        await page.keyboard.press('Escape');

        // CSV da tabela gerado no navegador, pelo menu Exportar da matriz.
        await open('#/matriz');
        await page.locator('.page-head .export-menu summary').click();
        const [csv] = await Promise.all([page.waitForEvent('download'),page.locator('.page-head .export-menu [data-action="export-csv"]').click()]);
        assert.match(csv.suggestedFilename(),/\.csv$/);

        // "Tour de 2 minutos" da página Início começa direto no tour rápido.
        await open('#/inicio');
        await page.locator('[data-action="tour-quick"]').click();
        const quickDialog = page.getByRole('dialog',{name:/.+/,includeHidden:false});
        assert.equal(await quickDialog.locator('h2').textContent(),tourStepsFor(state,'quick')[0].title);
        await quickDialog.locator('[data-tour-control="skip"]').click();
        assert.equal(await page.evaluate(()=>location.hash),'#/inicio');

        // Tour rápido completo e primeiro capítulo da aula guiada, sem gravar nada.
        await open('#/portfolio');
        const dialog = page.getByRole('dialog',{name:/.+/,includeHidden:false});
        const control = name=>dialog.locator('[data-tour-control="'+name+'"]');
        // No celular, o Tour guiado fica em "Mais ações" (cabeçalho compacto, MODERNIZAÇÃO 1.6).
        const startTour = async ()=>{
          const tour = page.locator('[data-action="tour-start"]').first();
          if (!(await tour.isVisible())) await page.locator('[data-action="head-more"]').click();
          await tour.click();
        };
        await startTour();
        await dialog.locator('[data-tour-choice="quick"]').click();
        for (const step of tourStepsFor(state,'quick')) {
          assert.equal(await dialog.locator('h2').textContent(),step.title);
          assert.equal(await page.evaluate(()=>location.hash),step.route);
          await control('next').click();
        }
        assert.equal(await dialog.count(),0);
        await startTour();
        await control('lesson-start').click();
        const lesson = page.locator('.guided-lesson-dialog');
        await lesson.locator('[data-lesson-chapter]').waitFor();
        const chapter = state.guidedLesson[0];
        assert.equal(await lesson.locator('#tour-title').textContent(),chapter.title);
        await page.keyboard.press('ArrowRight');
        for (const [index,step] of chapter.steps.entries()) {
          if (index) await lesson.locator('[data-tour-control="next"]').click();
          assert.equal(await lesson.locator('#tour-title').textContent(),step.title);
          assert.equal(await page.evaluate(()=>location.hash),step.route);
        }
        await page.keyboard.press('Escape');

        assert.deepEqual(errors,[],width+' erros de console');
        // Página 404 amigável e volta ao portfólio pelo caminho-base. O navegador registra o 404 esperado no console.
        const missing = await page.goto(origin+basePath+'pagina-inexistente');
        assert.equal(missing.status(),404);
        assert.match(await page.locator('h1').textContent(),/Página não encontrada/);
        failures.splice(failures.findIndex(item=>item.endsWith('/pagina-inexistente')),1);
        await page.getByRole('link',{name:'Abrir o portfólio'}).click();
        await page.locator('#app .page-head h1').first().waitFor();
        assert.equal(await page.evaluate(()=>location.pathname+location.hash),basePath+'#/inicio');

        assert.deepEqual(errors,['Failed to load resource: the server responded with a status of 404 (Not Found)'],width+' só o 404 esperado');
        assert.deepEqual(failures,[],width+' respostas com erro');
        assert.deepEqual(requests.filter(([method])=>method!=='GET'),[],'Somente leitura: nenhuma escrita.');
        assert.deepEqual(requests.filter(([,address])=>/\/api(?:\/|$)/.test(new URL(address).pathname)),[],'Nenhuma chamada a /api.');
        assert.deepEqual(requests.filter(([,address])=>!address.startsWith(url) && !address.startsWith('data:') && !address.startsWith('blob:')),[],
          'Tudo é servido de dentro do caminho-base.');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }

  const expected = Object.values(site.downloads).flatMap(Object.values).map(href=>url+href);
  assert.deepEqual([...downloads].sort(),[...expected].sort(),'Todos os arquivos aparecem como links na interface.');
  for (const href of downloads) {
    const response = await fetch(href);
    assert.equal(response.status,200,href);
    assert.ok((await response.arrayBuffer()).byteLength>1000,href);
  }
});
