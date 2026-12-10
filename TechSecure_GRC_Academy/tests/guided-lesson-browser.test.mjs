import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;

async function verifyGeometry(page, label) {
  const layout = report=>{
    const dialog = document.querySelector('.guided-lesson-dialog')?.getBoundingClientRect().toJSON();
    const highlight = document.querySelector('.tour-spotlight-visible')?.getBoundingClientRect().toJSON();
    const width = document.documentElement.clientWidth, height = window.innerHeight;
    if (report) return {dialog,highlight,width,height};
    if (!highlight || !dialog || highlight.width<=0 || highlight.height<=0) return false;
    const overlap = dialog.x<highlight.right-1 && dialog.right>highlight.x+1 &&
      dialog.y<highlight.bottom-1 && dialog.bottom>highlight.y+1;
    return !overlap && dialog.x>=0 && dialog.y>=0 && dialog.right<=width+1 && dialog.bottom<=height+1;
  };
  try { await page.waitForFunction(layout,false,{timeout:2200}); }
  catch (error) { assert.fail(label+' '+JSON.stringify(await page.evaluate(layout,true))+' '+error.message); }
}

async function simulateFeature(page, dialog, step) {
  const readout = dialog.locator('[data-tour-result]');
  const before = await readout.textContent();
  if (step.feature==='risk-whatif') {
    const probability = dialog.locator('[data-tour-risk-probability]');
    const impact = dialog.locator('[data-tour-risk-impact]');
    await probability.selectOption('2');
    await impact.selectOption('3');
    assert.match(await readout.textContent(),/2 × 3 = 6 · Moderado/);
  } else {
    const rating = dialog.locator('[data-tour-nist-rating]');
    await rating.fill('4');
    assert.match(await readout.textContent(),/PR-01.*nível 4.*Protect/);
  }
  assert.notEqual(await readout.textContent(),before);
  await dialog.locator('[data-tour-restore]').click();
  assert.equal(await readout.textContent(),before);
  assert.equal(await page.locator('form[data-form="nist-practice"]').count(),0);
}

async function showGlossary(page, dialog) {
  const term = dialog.locator('.lesson-term').first();
  await term.focus();
  const popup = page.locator('#interaction-info-popover[data-lesson-tip]');
  await popup.waitFor({state:'visible'});
  assert.ok(await popup.textContent());
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.equal(await dialog.count(),1);
}

test('Chromium percorre os oito capítulos com atalhos, simuladores e revisão sem escrita na demonstração', {
  skip:!playwrightPath || !executablePath ? 'Configure o Playwright e o Chromium para o teste de navegador.' : false,
  timeout:120000,
}, async t=>{
  const {chromium} = await import(pathToFileURL(playwrightPath));
  const directory = mkdtempSync(join(tmpdir(),'techsecure-aula-browser-'));
  const app = createApp({dataDir:directory,port:0});
  t.after(async()=>{await app.close();rmSync(directory,{recursive:true,force:true,maxRetries:3});});
  const url = await app.start();
  const reference = async()=>({...await (await fetch(url+'/demo/api/state')).json(),...await (await fetch(url+'/demo/api/tour-content')).json()});
  const baseline = await reference();
  assert.equal(baseline.guidedLesson.length,8);
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    for (const [width,height,theme] of [[1440,900,'dark'],[390,844,'light']]) {
      const mobile = width===390;
      const context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
        reducedMotion:'reduce',locale:'pt-BR'});
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(4500);
        const errors = [], writes = [];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('request',request=>{if(request.method()!=='GET')writes.push(request.method());});
        await page.addInitScript(theme=>localStorage.setItem('techsecure-theme',theme),theme);
        await page.goto(url+'/demo');
        const entry = page.locator('[data-action="tour-start"]');
        const tour = page.locator('.tour-dialog');
        const dialog = page.locator('.guided-lesson-dialog');
        const control = name=>tour.locator('[data-tour-control="'+name+'"]');
        const header = dialog.locator('#tour-title');
        const index = dialog.locator('[data-lesson-chapter]');
        const reading = dialog.locator('#lesson-reading');
        const expand = dialog.locator('[data-lesson-more]');
        assert.equal(await page.locator('body').evaluate(body=>body.classList.contains('theme-dark')),theme==='dark');
        await entry.click();
        assert.match(await tour.textContent(),/Tour rápido/);
        await control('lesson-start').click();
        await index.waitFor();
        assert.equal(await page.locator('.tour-spotlight').evaluate(node=>getComputedStyle(node).animationName),'none');
        const chapters = baseline.guidedLesson;
        for (const [chapterIndex,chapter] of chapters.entries()) {
          assert.equal(await header.textContent(),chapter.title);
          assert.equal(await index.inputValue(),chapter.id);
          assert.match(await dialog.locator('.tour-progress-label').textContent(),new RegExp('Capítulo '+(chapterIndex+1)+' de 8'));
          assert.equal(await dialog.getByText('O que você vai aprender',{exact:true}).count(),1);
          for (const [stepIndex,step] of chapter.steps.entries()) {
            if (stepIndex===0) await page.keyboard.press('ArrowRight');
            else await control('next').click();
            assert.equal(await header.textContent(),step.title,chapter.id+' '+step.id);
            assert.equal(await page.evaluate(()=>location.hash),step.route,step.id);
            assert.equal(await dialog.getAttribute('data-lesson-anchor'),'target',step.id);
            assert.match(await dialog.locator('.tour-progress-label').textContent(),new RegExp('Passo '+(stepIndex+2)+' de '+(chapter.steps.length+2)));
            assert.ok(await dialog.locator('.lesson-brief').textContent());
            assert.equal(await control('next').isEnabled(),true);
            if (chapterIndex===0 && stepIndex===0) await showGlossary(page,dialog);
            await expand.click();
            await reading.waitFor({state:'visible'});
            assert.equal(await expand.getAttribute('aria-expanded'),'true');
            assert.equal(await reading.getByRole('heading',{name:'Em palavras simples',exact:true}).count(),1,step.id);
            assert.equal(await reading.getByRole('heading',{name:'Em uma frase',exact:true}).count(),1,step.id);
            await verifyGeometry(page,width+' '+step.id+' com explicação');
            assert.equal(await reading.evaluate(node=>node===document.activeElement),true);
            await page.keyboard.press('Escape');
            await reading.waitFor({state:'hidden'}).catch(async error=>{
              const state = await page.evaluate(()=>({
                active:document.activeElement?.id,
                tooltip:document.querySelector('#interaction-info-popover')?.hidden,
              }));
              assert.fail(width+' '+step.id+' Escape '+JSON.stringify(state)+' '+error.message);
            });
            assert.equal(await expand.evaluate(node=>node===document.activeElement),true);
            if (['risk-whatif','nist-whatif'].includes(step.feature)) await simulateFeature(page,dialog,step);
            if (step.feature==='lesson-search') {
              await page.keyboard.press('Control+k');
              const search = dialog.locator('[data-lesson-search]');
              assert.equal(await search.evaluate(node=>node===document.activeElement),true);
              await search.fill('AUD-04');
              const result = dialog.locator('.lesson-search-results [href="#/registros/audit~AUD-04"]');
              await result.waitFor();
              assert.match(await result.textContent(),/AUD-04/);
            }
          }
          await control('next').click();
          assert.equal(await header.textContent(),'O que você aprendeu');
          const questions = dialog.locator('[data-lesson-question]');
          assert.equal(await questions.count(),chapter.questions.length);
          for (const [questionIndex,question] of chapter.questions.entries()) {
            const item = questions.nth(questionIndex);
            const feedback = item.locator('[data-lesson-feedback]');
            await item.locator('[data-lesson-answer]').first().click();
            assert.equal(await feedback.getAttribute('aria-live'),'polite');
            assert.equal(await feedback.locator('li').count(),question.choices.length);
            assert.match(await feedback.textContent(),/Resposta correta/);
            assert.doesNotMatch(await feedback.textContent(),/\d+\s*%\s*de acertos|aprovado|reprovado/i);
            await item.locator('[data-lesson-answer]').last().click();
            assert.equal(await feedback.locator('li').count(),question.choices.length);
          }
          if (chapterIndex===chapters.length-1) {
            assert.ok(await dialog.locator('.lesson-map [href^="#/estudos/"]').count()>10);
          }
          await control('next').click();
        }
        await dialog.waitFor({state:'detached'});
        assert.equal(await entry.evaluate(node=>node===document.activeElement),true);
        await entry.click();
        await tour.getByText('Iniciar por capítulo',{exact:true}).click();
        await control('lesson-chapter').filter({hasText:chapters[4].title}).click();
        assert.equal(await index.inputValue(),chapters[4].id);
        await page.keyboard.press('ArrowRight');
        assert.equal(await header.textContent(),chapters[4].steps[0].title);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached'});
        await entry.click();
        await control('lesson-resume').click();
        assert.equal(await header.textContent(),chapters[4].steps[0].title);
        await index.selectOption(chapters[7].id);
        assert.equal(await header.textContent(),chapters[7].title);
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Shift+Tab');
        assert.equal(await expand.evaluate(node=>node===document.activeElement),true);
        await page.keyboard.press('Tab');
        assert.equal(await index.evaluate(node=>node===document.activeElement),true);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached'});
        assert.deepEqual(writes,[]);
        assert.deepEqual(errors,[]);
      } finally {
        await context.close();
      }
    }
    const after = await reference();
    for (const field of ['risks','settings','dashboard','phase1','guidedLesson','guidedLessonValues']) {
      assert.deepEqual(after[field],baseline[field],field);
    }
  } finally {
    await browser.close();
  }
});
