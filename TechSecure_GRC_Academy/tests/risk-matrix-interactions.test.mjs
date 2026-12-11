import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { matrixKeyboardTarget } from '../web/risk-matrix-interactions.js';
import { matrixSample } from './risk-matrix-fixture.mjs';

test('As setas percorrem as células seguindo a orientação dos eixos',()=>{
  assert.deepEqual(matrixKeyboardTarget(3,3,'ArrowUp'),[4,3]);
  assert.deepEqual(matrixKeyboardTarget(3,3,'ArrowDown'),[2,3]);
  assert.deepEqual(matrixKeyboardTarget(3,3,'ArrowLeft'),[3,2]);
  assert.deepEqual(matrixKeyboardTarget(3,3,'ArrowRight'),[3,4]);
});

test('A navegação conserva focos extremos e preserva outras teclas',()=>{
  assert.deepEqual(matrixKeyboardTarget(5,2,'ArrowUp'),[5,2]);
  assert.deepEqual(matrixKeyboardTarget(1,2,'ArrowDown'),[1,2]);
  assert.deepEqual(matrixKeyboardTarget(3,1,'ArrowLeft'),[3,1]);
  assert.deepEqual(matrixKeyboardTarget(3,5,'ArrowRight'),[3,5]);
  assert.equal(matrixKeyboardTarget(3,3,'Enter'),null);
  assert.equal(matrixKeyboardTarget(0,6,'ArrowUp'),null);
  assert.equal(matrixKeyboardTarget(2.5,1,'ArrowLeft'),null);
});

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;

test('A matriz se adapta a quatro larguras e preserva seleção, teclado, toque e downloads no Chromium', {
  skip:!playwrightPath || !executablePath ? 'Configure os caminhos do Playwright e do Chromium para o teste de navegador.' : false,
  timeout:90000,
}, async t=>{
  const {chromium} = await import(pathToFileURL(playwrightPath));
  const directory = mkdtempSync(path.join(tmpdir(),'techsecure-matriz-browser-'));
  const app = createApp({dataDir:directory,port:0});
  t.after(async()=>{await app.close();rmSync(directory,{recursive:true,force:true,maxRetries:3});});
  const user = createUser(app.store,{name:'Conta de teste',username:'matriz-qa',password:'teste-matriz-123'},true);
  for (const {id,probability,impact} of matrixSample) {
    const risk = app.store.risk(user.id,id);
    app.store.saveRisk(user.id,{...risk,probability,impact},risk.revision);
  }
  const {token} = createSession(app.store,user.id);
  const url = await app.start();
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    for (const [width,height] of [[1440,900],[1024,768],[768,960],[390,844]]) for (const theme of ['dark','light']) {
      const mobile = width===390;
      const context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
        reducedMotion:'reduce',acceptDownloads:true,locale:'pt-BR'});
      try {
        await context.addCookies([{name:'academy_session',value:token,url}]);
        await context.addInitScript(theme=>localStorage.setItem('techsecure-theme',theme),theme);
        // Visitante que já viu a faixa "Sobre este projeto" (aberta só na primeira visita): o teste mede a matriz.
        await context.addInitScript(()=>localStorage.setItem('techsecure-sobre-projeto-v1','["matriz"]'));
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        const errors = [], writes = [];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{if(request.method()!=='GET')writes.push(request.method());});
        await page.goto(url+'/#/portfolio');
        const matrix = page.locator('[data-risk-matrix]');
        // Bloco M1: o Portfólio não repete a matriz; o cartão do Projeto 1 leva a ela.
        await page.getByRole('heading',{name:'Meu Portfólio GRC',exact:true}).waitFor();
        assert.equal(await matrix.count(),0);
        assert.equal(await page.locator('.portfolio-project-card a[href="#/matriz"]',{hasText:'Ver matriz'}).count(),1);
        for (const [route,heading] of [['dashboard','Dashboard geral']]) {
          await page.evaluate(route=>location.hash='#/'+route,route);
          await page.getByRole('heading',{name:heading,exact:true}).waitFor();
          assert.equal(await matrix.count(),1);
          assert.equal(await matrix.getAttribute('data-matrix-layout'),'compact');
          assert.equal(await matrix.locator('[data-matrix-trigger]').count(),25);
          assert.equal(await matrix.locator('[data-matrix-panel]').count(),0);
        }
        assert.equal(await page.locator('body').evaluate(body=>body.classList.contains('theme-dark')),theme==='dark');
        await page.evaluate(()=>location.hash='#/matriz');
        await page.getByRole('heading',{name:'Matriz de riscos corporativos',exact:true}).waitFor();
        assert.equal(await matrix.getAttribute('data-matrix-layout'),'project');
        const trigger = (p,i)=>matrix.locator('[data-matrix-trigger][data-p="'+p+'"][data-i="'+i+'"]');
        const critical = trigger(4,5);
        const criticalTip = page.locator('#interaction-info-popover').filter({hasText:'P4 × I5 = 20 · Crítico'});
        assert.match(await critical.getAttribute('aria-label'),/Probabilidade 4, impacto 5, nível 20, Crítico, 1 risco/);
        assert.equal(await matrix.locator('[data-matrix-trigger]').count(),25);
        assert.equal(await matrix.locator('[data-matrix-trigger][tabindex="0"]').count(),1);
        const layout = await matrix.evaluate(node=>{
          const box = selector=>node.querySelector(selector).getBoundingClientRect().toJSON();
          const nav = [...node.querySelectorAll('[data-matrix-mode]')].map(link=>link.offsetTop);
          return {
            board:box('.rm-board'), main:box('.rm-main'), cell:box('[data-matrix-cell]'),
            panel:box('[data-matrix-panel]'), summary:box('.rm-summary'), legend:box('.rm-legend-wrap'),
            viewport:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth, nav,
          };
        });
        assert.ok(Math.abs(layout.cell.width-layout.cell.height)<1);
        assert.ok(layout.board.left>=0 && layout.board.right<=layout.viewport+1 && layout.scrollWidth<=width+1);
        assert.equal(new Set(layout.nav).size,1);
        // REDESIGN V3: os quatro filtros ficam na barra recolhível "Filtros", fechada quando o endereço não traz
        // filtro. Abertos, mantêm 4 colunas a partir de 1024 px e 2 abaixo disso.
        const filtersToggle = matrix.locator('[data-matrix-filters-toggle]');
        assert.equal(await filtersToggle.getAttribute('aria-expanded'),'false');
        assert.equal(await matrix.locator('.rm-filters').isHidden(),true);
        await filtersToggle.click();
        assert.equal(await filtersToggle.getAttribute('aria-expanded'),'true');
        const columns = await matrix.locator('.rm-filters').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length);
        assert.equal(columns,width>=1024?4:2);
        await filtersToggle.click();
        assert.equal(await matrix.locator('.rm-filters').isHidden(),true);
        // REDESIGN V3: o painel da célula fica à direita da matriz a partir de 1180 px e abaixo dela nas telas menores.
        if (width>=1180) {
          assert.ok(layout.board.width<=600 && layout.panel.left>=layout.main.right);
          assert.ok(Math.abs(layout.main.top-layout.panel.top)<2);
        } else assert.ok(layout.panel.top>=layout.main.bottom);
        if (width===1440) assert.ok(layout.legend.bottom<=height && layout.summary.bottom<=height,JSON.stringify(layout));
        assert.equal(await matrix.locator('.rm-axis-name').first().isVisible(),!mobile);
        assert.equal(await matrix.locator('.rm-scale-key').isVisible(),mobile);
        assert.equal(await matrix.locator('[data-matrix-export]').isVisible(),mobile);
        assert.equal(await matrix.locator('.rm-chip').first().isVisible(),!mobile);
        assert.equal(await matrix.locator('[data-matrix-count="0"]:visible').count(),0);
        assert.equal(await matrix.locator('[data-matrix-count="0"]').count(),21);
        assert.equal(await matrix.locator('.grc-matrix-score:visible').count(),25);
        assert.equal(await matrix.locator('.rm-mark:visible').count(),25);
        const colorContrast = await matrix.locator('[data-matrix-cell]').evaluateAll(cells=>{
          const luminance = value=>value.match(/\d+/g).map(channel=>Number(channel)/255).reduce((sum,channel,index)=>
            sum+(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4)*[.2126,.7152,.0722][index],0);
          return cells.map(cell=>{
            const values = [luminance(getComputedStyle(cell).backgroundColor),
              luminance(getComputedStyle(cell.querySelector('.grc-matrix-score')).color)].sort((a,b)=>b-a);
            return (values[0]+.05)/(values[1]+.05);
          });
        });
        assert.ok(colorContrast.every(value=>value>=4.5),JSON.stringify({width,theme,colorContrast}));
        assert.match(await matrix.locator('.rm-summary').textContent(),/10 riscos na matriz: 9 Altos, 1 Crítico/);
        assert.match(await matrix.locator('[data-matrix-panel]').textContent(),/Selecione uma célula para ver os riscos/);

        const panel = matrix.locator('[data-matrix-panel-active]');
        if (!mobile) {
          const peak = matrix.locator('[data-matrix-cell][data-p="4"][data-i="4"]');
          const chips = peak.locator('.rm-chip[data-matrix-risk]');
          assert.equal(await chips.count(),2);
          assert.deepEqual(await chips.allTextContents(),['R-04','R-06']);
          assert.ok(await chips.evaluateAll(nodes=>nodes.every(node=>node.offsetHeight>=24 && node.scrollWidth<=node.clientWidth)));
          const overflow = peak.getByRole('link',{name:'Ver todos os 5 riscos nesta célula'});
          assert.equal(await overflow.textContent(),'+3');
          assert.ok((await overflow.boundingBox()).height>=24);
          await overflow.click();
          await panel.waitFor();
          assert.deepEqual(await panel.locator('.rm-risk-title strong').allTextContents(),['R-04','R-06','R-08','R-09','R-10']);
          assert.match(new URL(page.url()).hash,/p=4&i=4/);
          await page.keyboard.press('Escape');
          await panel.waitFor({state:'detached'});
          await critical.hover();
          await criticalTip.waitFor({state:'visible'});
          await page.mouse.move(0,0);
        }
        await critical.focus();
        await criticalTip.getByText(/R-02/).waitFor({state:'visible'});
        await page.keyboard.press('ArrowLeft');
        assert.equal(await trigger(4,4).evaluate(node=>node===document.activeElement),true);
        assert.equal(await matrix.locator('.matrix-cell-related').count(),9);
        assert.equal(await matrix.locator('.matrix-axis-active').count(),2);
        await page.keyboard.press('ArrowRight');
        if (mobile) await critical.tap();
        else await page.keyboard.press('Enter');
        await page.waitForURL(current=>{
          const query = new URLSearchParams(current.hash.split('?')[1]);
          return query.get('p')==='4'&&query.get('i')==='5';
        });
        await panel.waitFor();
        assert.match(await panel.textContent(),/R-02/);
        assert.equal(await critical.getAttribute('aria-current'),'location');
        assert.equal(await critical.evaluate(node=>node===document.activeElement),true);
        await criticalTip.getByText(/R-02/).waitFor({state:'visible'});
        assert.deepEqual(await page.locator('[data-grid-row]').evaluateAll(rows=>rows.map(row=>row.dataset.gridRow)),['R-02']);
        const panelBox = await panel.boundingBox();
        if (mobile) {
          assert.ok(panelBox.y+panelBox.height>=height-12);
          assert.equal(await panel.evaluate(node=>getComputedStyle(node).position),'fixed');
        } else assert.notEqual(await panel.evaluate(node=>getComputedStyle(node).position),'fixed');
        await page.keyboard.press('Escape');
        await panel.waitFor({state:'detached'});
        assert.equal(await critical.evaluate(node=>node===document.activeElement),true);
        await criticalTip.waitFor({state:'hidden'});
        if (mobile) {
          await page.reload();
          await critical.tap();
          await panel.waitFor();
          await criticalTip.getByText(/R-02/).waitFor({state:'visible'});
          const selectedTap = await critical.evaluate(node=>{
            const {x,y,width,height} = node.getBoundingClientRect();
            const cx = x+width/2, cy = y+height/2;
            return {x:cx,y:cy,hit:node.contains(document.elementFromPoint(cx,cy))};
          });
          assert.ok(selectedTap.hit,JSON.stringify(selectedTap));
          await page.touchscreen.tap(selectedTap.x,selectedTap.y);
          await panel.waitFor({state:'detached'});
          await critical.tap();
          await panel.waitFor();
          await panel.getByRole('link',{name:'Limpar',exact:true}).tap();
          await panel.waitFor({state:'detached'});
        } else {
          await critical.click();
          await panel.waitFor();
          const hash = new URL(page.url()).hash;
          await page.reload();
          await panel.waitFor();
          assert.equal(new URL(page.url()).hash,hash);
          await critical.click();
          await panel.waitFor({state:'detached'});
        }
        const exportToggle = matrix.locator('[data-matrix-export]');
        if (mobile) {
          await exportToggle.tap();
          assert.equal(await exportToggle.getAttribute('aria-expanded'),'true');
          await page.keyboard.press('Escape');
          assert.equal(await exportToggle.getAttribute('aria-expanded'),'false');
        }
        for (const [selector,extension] of [['[data-matrix-png]','png'],['[data-matrix-csv]','csv']]) {
          if (mobile) await exportToggle.tap();
          const ready = page.waitForEvent('download');
          await matrix.locator(selector).click();
          const file = await ready;
          assert.ok(file.suggestedFilename().endsWith('.'+extension));
          const bytes = readFileSync(await file.path());
          if (extension==='png') {
            assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
            assert.ok(bytes.readUInt32BE(16)>1000&&bytes.readUInt32BE(20)>1000);
          } else assert.match(bytes.toString('utf8'),/R-02/);
          if (mobile) assert.equal(await exportToggle.getAttribute('aria-expanded'),'false');
        }
        await matrix.getByText('Ver dados em tabela',{exact:true}).click();
        assert.equal(await matrix.locator('[data-matrix-table]:visible tbody tr').count(),25);
        await matrix.locator('a[data-matrix-mode="residual"]').click();
        await page.locator('[data-risk-matrix][data-matrix-view="residual"]').waitFor();
        assert.ok((await matrix.locator('[data-matrix-count]').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.matrixCount)))).every(value=>value===0));
        const missing = matrix.getByRole('link',{name:'Sem avaliação residual',exact:true});
        await missing.click();
        await panel.waitFor();
        await page.keyboard.press('Escape');
        await panel.waitFor({state:'detached'});
        assert.equal(await missing.evaluate(node=>node===document.activeElement),true);
        assert.deepEqual(writes,[]);
        assert.deepEqual(errors,[]);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});
