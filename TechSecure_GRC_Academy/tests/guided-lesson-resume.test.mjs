import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';

const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT;
const executablePath = process.env.TECHSECURE_CHROMIUM;

test('A conta retoma a Aula guiada após recarregar e a explicação preserva o simulador', {
  skip:!playwrightPath || !executablePath,
  timeout:60000,
}, async t=>{
  const dataDir = mkdtempSync(path.join(tmpdir(),'academy-aula-retomada-'));
  const app = createApp({dataDir,port:0});
  t.after(async()=>{await app.close();rmSync(dataDir,{recursive:true,force:true,maxRetries:3});});
  const user = createUser(app.store,{name:'Conta de teste',username:'aula-qa',password:'aula-local-teste-123'},true);
  const {token} = createSession(app.store,user.id);
  const url = await app.start();
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath,headless:true });
  try {
    const context = await browser.newContext({ viewport:{width:1440,height:900},reducedMotion:'reduce' });
    await context.addCookies([{name:'academy_session',value:token,url}]);
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(url+'/#/portfolio');
    const chooser = () => page.locator('[data-action="tour-start"]').click();
    const dialog = page.locator('.guided-lesson-dialog');
    const button = name => dialog.getByRole('button',{name,exact:true});
    await chooser();
    await page.locator('[data-tour-control="lesson-start"]').click();
    await button('Próximo').click();
    const term = dialog.locator('[data-infotip-glossary="grc"]');
    await term.focus();
    const tip = page.locator('#interaction-info-popover[data-lesson-tip]');
    await tip.waitFor();
    assert.match(await tip.textContent(),/Ver na Central de Estudos/);
    await page.keyboard.press('Escape');
    await tip.waitFor({state:'detached'});
    assert.equal(await term.evaluate(el=>el===document.activeElement),true);
    const lesson = (await (await context.request.get(url+'/api/tour-content')).json()).guidedLesson;
    const matrixChapter = lesson.find(item=>item.steps.some(step=>step.feature==='risk-whatif'));
    await dialog.locator('[data-lesson-chapter]').selectOption(matrixChapter.id);
    const cursor = matrixChapter.steps.findIndex(step=>step.feature==='risk-whatif')+1;
    for (let i=0;i<cursor;i++) await button('Próximo').click();
    const probability = dialog.locator('[data-tour-risk-probability]');
    await probability.selectOption('2');
    await button('Entender melhor').click();
    await dialog.getByRole('heading',{name:'Em palavras simples'}).waitFor();
    assert.equal(await probability.inputValue(),'2');
    await page.keyboard.press('Escape');
    assert.equal(await button('Entender melhor').evaluate(el=>el===document.activeElement),true);
    assert.equal(await probability.inputValue(),'2');
    await button('Sair').click();
    await chooser();
    await page.reload();
    await chooser();
    await page.locator('[data-tour-control="lesson-resume"]').click();
    assert.equal(await dialog.locator('[data-lesson-chapter]').inputValue(),matrixChapter.id);
    assert.match(await dialog.locator('.tour-progress-label').textContent(),new RegExp('Passo '+(cursor+1)+' de '));
    assert.equal(await probability.inputValue(),'4');
    for (let i=cursor;i<=matrixChapter.steps.length;i++) await button('Próximo').click();
    await dialog.getByRole('heading',{name:'O que você aprendeu',exact:true}).waitFor();
    const written = page.waitForResponse(res=>res.url().endsWith('/api/action')&&
      res.request().postDataJSON()?.questionId===matrixChapter.questions[0].id);
    await dialog.locator('[data-lesson-answer]').first().click();
    await dialog.getByText('Resposta correta',{exact:true}).waitFor();
    const response = await written;
    assert.ok(response.ok());
    const payload = response.request().postDataJSON();
    assert.deepEqual(Object.keys(payload).sort(),['action','chapterId','cursor','questionId']);
    assert.deepEqual((await response.json()).guidedLessonProgress.answered[matrixChapter.id],[matrixChapter.questions[0].id]);
  } finally {
    await browser.close();
  }
});
