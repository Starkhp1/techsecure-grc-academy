import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { tourStepsFor } from '../web/tour.js';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;

test('Chromium percorre o tour no desktop e celular com foco, movimento reduzido e retomada', {
  skip:!playwrightPath || !executablePath ? 'Configure os caminhos do Playwright e do Chromium para o teste de navegador.' : false,
  timeout:90000,
}, async t=>{
  const {chromium} = await import(pathToFileURL(playwrightPath));
  const directory = mkdtempSync(path.join(tmpdir(),'techsecure-tour-browser-'));
  const app = createApp({dataDir:directory,port:0});
  t.after(async()=>{await app.close();rmSync(directory,{recursive:true,force:true,maxRetries:3});});
  const url = await app.start();
  const initial = {...await (await fetch(url+'/demo/api/state')).json(),...await (await fetch(url+'/demo/api/tour-content')).json()};
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    for (const [width,height] of [[1440,900],[390,844]]) {
      const mobile = width===390;
      const context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
        reducedMotion:mobile?'reduce':'no-preference',locale:'pt-BR'});
      try {
        const page = await context.newPage();
        const errors = [], writes = [];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{if(request.method()!=='GET')writes.push(request.method());});
        await page.goto(url+'/demo');
        if (mobile) await page.locator('[data-action="theme"]').click();
        const entry = page.locator('[data-action="tour-start"]');
        const dialog = page.getByRole('dialog',{name:/.+/,includeHidden:false});
        const control = name=>dialog.locator('[data-tour-control="'+name+'"]');
        const choose = async id=>{
          await entry.click();
          await dialog.locator('[data-tour-choice="'+id+'"]').click();
        };
        for (const {id} of [{id:'quick'}, ...initial.tourCopy.routes]) {
          await choose(id);
          for (const step of tourStepsFor(initial,id)) {
            assert.equal(await dialog.locator('h2').textContent(),step.title);
            assert.equal(await page.evaluate(()=>location.hash),step.route);
            // Balão dentro da tela e, com alvo, destaque visível sem sobrepor o balão. A condição é esperada (verificada a
            // cada 50 ms, até 10 s), não lida uma vez: se o texto do balão quebrar uma linha a mais (outra fonte, como no
            // Linux do GitHub), o balão cresce depois do posicionamento e o tour corrige no quadro seguinte.
            await page.waitForFunction(([width,height,withTarget])=>{
              const panel = document.querySelector('#tour-root [role="dialog"]');
              if (!panel) return false;
              const box = panel.getBoundingClientRect();
              if (!(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1)) return false;
              if (!withTarget) return true;
              const highlight = document.querySelector('.tour-spotlight-visible')?.getBoundingClientRect();
              if (!(highlight&&highlight.width>0&&highlight.height>0)) return false;
              const overlaps = highlight.x<box.x+box.width-1&&highlight.x+highlight.width>box.x+1&&
                highlight.y<box.y+box.height-1&&highlight.y+highlight.height>box.y+1;
              return !overlaps;
            },[width,height,Boolean(step.target)],{polling:50,timeout:10000}).catch(async error=>{
              const geometry = await page.evaluate(()=>{
                const rect = node=>{ if (!node) return null; const {x,y,width,height} = node.getBoundingClientRect(); return [x,y,width,height].map(value=>Math.round(value*100)/100); };
                const panel = document.querySelector('#tour-root [role="dialog"]');
                return JSON.stringify({box:rect(panel),highlight:rect(document.querySelector('.tour-spotlight-visible')),side:panel?.dataset.side,
                  scrollY:Math.round(scrollY),viewport:[innerWidth,innerHeight]});
              });
              assert.fail(`${width}px ${step.id}: balão fora da tela ou sobre o destaque. ${geometry} (${error.message.split('\n')[0]})`);
            });
            if (step.target) {
              const target = page.locator('[data-tour-target="'+step.target+'"]');
              assert.equal(await target.count(),1,step.id);
              if (['dashboard-matrix','risks-matrix','risk-legend','risk-sample'].includes(step.target)) {
                assert.ok(await target.evaluate(node=>node.closest('[data-risk-matrix]') || node.querySelector('[data-risk-matrix]')),step.id);
                assert.equal(await page.locator('[data-risk-matrix] [data-matrix-trigger]').count(),25,step.id);
              }
            }
            if (step.id==='risks-cell') {
              assert.equal(await page.locator('[data-tour-target="risk-sample"]').getAttribute('data-p'),'4');
              assert.equal(await page.locator('[data-tour-target="risk-sample"]').getAttribute('data-i'),'5');
              await dialog.getByRole('button',{name:'Inspecionar a célula'}).click();
              assert.match(await dialog.locator('.tour-message').textContent(),/P4 × I5 = 20 · Crítico/);
            }
            if (step.id==='risks-simulation') {
              // A condição é verificada a cada 50 ms, e não a cada quadro de animação: numa máquina sem placa de vídeo e com
              // vários navegadores abertos (GitHub Actions) os quadros podem atrasar. Se o tempo acabar, a mensagem traz a
              // geometria (célula, anel, balão, lado e rolagem) para mostrar em que estado o tour ficou.
              const geometry = (p,i)=>page.evaluate(([p,i])=>{
                const rect = node=>{ if (!node) return null; const {x,y,width,height} = node.getBoundingClientRect(); return [x,y,width,height].map(Math.round); };
                const bubble = document.querySelector('.tour-dialog');
                return JSON.stringify({cell:rect(document.querySelector('[data-matrix-cell][data-p="'+p+'"][data-i="'+i+'"]')),
                  ring:rect(document.querySelector('.tour-spotlight-visible')),bubble:rect(bubble),side:bubble?.dataset.side,
                  scrollY:Math.round(scrollY),viewport:[innerWidth,innerHeight],
                  values:[...document.querySelectorAll('[data-tour-risk-probability],[data-tour-risk-impact]')].map(select=>select.value),
                  result:document.querySelector('[data-tour-result]')?.textContent});
              },[p,i]);
              const pointsTo = (p,i)=>page.waitForFunction(([p,i])=>{
                const cell = document.querySelector('[data-matrix-cell][data-p="'+p+'"][data-i="'+i+'"]');
                const spotlight = document.querySelector('.tour-spotlight-visible');
                if (!cell||!spotlight) return false;
                const target = cell.getBoundingClientRect();
                const ring = spotlight.getBoundingClientRect();
                const bubble = document.querySelector('.tour-dialog').getBoundingClientRect();
                return Math.abs(ring.x-target.x)<2 && Math.abs(ring.y-target.y)<2 &&
                  Math.abs(ring.width-target.width)<2 && Math.abs(ring.height-target.height)<2 &&
                  (ring.right<=bubble.left || ring.left>=bubble.right || ring.bottom<=bubble.top || ring.top>=bubble.bottom);
              },[p,i],{polling:50,timeout:30000}).catch(async error=>{
                assert.fail(`${width}px: o destaque não chegou à célula P${p} × I${i}. ${await geometry(p,i)} (${error.message.split('\n')[0]})`);
              });
              await pointsTo(4,5);
              await dialog.locator('[data-tour-risk-probability]').selectOption('2');
              await dialog.locator('[data-tour-risk-impact]').selectOption('3');
              await pointsTo(2,3);
              assert.match(await dialog.locator('[data-tour-result]').textContent(),/2 × 3 = 6 · Moderado/);
              await dialog.locator('[data-tour-restore]').click();
              await pointsTo(4,5);
            }
            if (mobile) {
              assert.equal(await page.locator('.tour-spotlight').evaluate(node=>getComputedStyle(node).animationName),'none');
            }
            await control('next').click();
          }
          assert.equal(await dialog.count(),0,id);
        }
        await choose('risks');
        const contrast = await dialog.evaluate(panel=>{
          const rgb = value=>value.match(/[\d.]+/g).map(Number);
          const luminance = color=>color.slice(0,3).map(value=>{
            const channel = value/255;
            return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
          }).reduce((value,channel,index)=>value+channel*[0.2126,0.7152,0.0722][index],0);
          return [...panel.querySelectorAll('h2,.tour-progress-label,.tour-description,.tour-controls button:not(:disabled)')].map(node=>{
            let background;
            for (let element=node;element;element=element.parentElement) {
              background = rgb(getComputedStyle(element).backgroundColor);
              if (background.length===3 || background[3]===1) break;
            }
            const values = [luminance(rgb(getComputedStyle(node).color)),luminance(background)].sort((a,b)=>b-a);
            return (values[0]+0.05)/(values[1]+0.05);
          });
        });
        assert.ok(contrast.every(ratio=>ratio>=4.5),JSON.stringify(contrast));
        await page.keyboard.press('ArrowRight');
        assert.match(await dialog.textContent(),/Passo 2 de /);
        await page.keyboard.press('ArrowLeft');
        assert.match(await dialog.textContent(),/Passo 1 de /);
        await page.keyboard.press('Shift+Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.dataset.tourControl),'restart');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.tagName),'SUMMARY');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Escape');
        assert.equal(await dialog.count(),0);
        assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'tour-start');
        await page.reload();
        await entry.click();
        await control('resume').click();
        assert.match(await dialog.textContent(),/Passo 2 de /);
        await control('restart').click();
        assert.match(await dialog.textContent(),/Passo 1 de /);
        await dialog.getByText('Saiba mais',{exact:true}).click();
        await dialog.getByRole('link',{name:'Ver na Central de Estudos'}).click();
        await page.waitForURL(current=>current.hash.startsWith('#/estudos/'));
        assert.equal(await dialog.count(),0);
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
