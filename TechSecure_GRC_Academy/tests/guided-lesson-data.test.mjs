import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { guidedLessonOrigin, seedGuidedLesson } from '../src/guided-lesson-state.mjs';
import { localRequest } from './transport.mjs';

const emptyProgress = { chapterId: null, cursor: 0, completed: [], answered: {} };

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'techsecure-aula-'));
  const app = createApp({ dataDir: directory });
  t.after(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  });
  function account(username, admin = false) {
    const user = createUser(app.store, { name: 'Conta de teste', username, password: 'TesteAulaAcademy321!' }, admin);
    const session = createSession(app.store, user.id);
    const headers = {
      Cookie: 'academy_session=' + session.token, 'X-CSRF-Token': session.csrf,
      Origin: 'http://127.0.0.1:4387', 'Content-Type': 'application/json',
    };
    return {
      user,
      async state() {
        const response = await localRequest(app, '/api/state', { headers });
        assert.equal(response.status, 200);
        // Como o app: o conteúdo do tour e da Aula guiada vem de /api/tour-content, carregado ao abrir.
        const content = await localRequest(app, '/api/tour-content', { headers });
        assert.equal(content.status, 200);
        return { ...(await response.json()), ...(await content.json()) };
      },
      update(data) {
        return localRequest(app, '/api/action', {
          method: 'POST', headers, body: JSON.stringify({ action: 'guided-lesson-progress', ...data }),
        });
      },
    };
  }
  return { app, owner: account('aula-admin', true), account };
}

test('O seed mantém os oito capítulos, os termos do glossário e o catálogo do Tour rápido', async t => {
  const { app, owner } = fixture(t);
  const initial = await owner.state();
  const { guidedLesson, guidedLessonValues } = initial;
  const glossaries = new Set(initial.phase1.catalog.glossary.map(term => term.id));
  assert.equal(guidedLesson.length, 8);
  const count = table => app.store.one('SELECT count(*) AS total FROM ' + table).total;
  for (const chapter of guidedLesson) {
    assert.equal(chapter.origin, guidedLessonOrigin);
    assert.ok(chapter.title?.trim() && chapter.intro?.length, chapter.id);
    assert.ok(chapter.minutes >= 3 && chapter.minutes <= 6, chapter.id);
    assert.ok(chapter.steps.length > 0 && chapter.summary.length === 3, chapter.id);
    assert.ok(chapter.questions.length >= 2 && chapter.questions.length <= 3, chapter.id);
    for (const step of chapter.steps) {
      assert.ok(step.title && step.target && step.route.startsWith('#/') && step.brief, step.id);
      assert.ok(step.panel.simple && step.panel.takeaway, step.id);
      assert.equal(step.origin, guidedLessonOrigin, step.id);
      for (const term of step.terms ?? []) assert.ok(glossaries.has(term), step.id + ' ' + term);
      const authored = [step.brief, ...Object.values(step.panel)].flat().join(' ');
      for (const [, key] of authored.matchAll(/\{(\w+)\}/g)) assert.ok(Object.hasOwn(guidedLessonValues, key), step.id + ' ' + key);
      assert.ok(step.brief.trim().split(/\s+/).length <= 40, step.id);
    }
    for (const question of chapter.questions) {
      assert.equal(question.origin, guidedLessonOrigin, question.id);
      assert.ok(question.question && question.choices.length >= 3);
      assert.ok(question.choices.every(choice => choice.text && choice.explanation && typeof choice.correct === 'boolean'), question.id);
      assert.equal(question.choices.filter(choice => choice.correct).length, 1, question.id);
    }
  }
  seedGuidedLesson(app.store);
  seedGuidedLesson(app.store);
  assert.equal(count('guided_lesson_chapters'), 8);
  assert.equal(count('guided_lesson_steps'), guidedLesson.reduce((sum, chapter) => sum + chapter.steps.length, 0));
  assert.equal(count('guided_lesson_questions'), guidedLesson.reduce((sum, chapter) => sum + chapter.questions.length, 0));
  const current = await owner.state();
  assert.deepEqual(current.guidedLesson, guidedLesson);
  assert.deepEqual(current.tourSteps, initial.tourSteps);
  assert.deepEqual(current.tourCopy, initial.tourCopy);
  app.store.run("UPDATE guided_lesson_chapters SET data=json_set(data,'$.title','Revisão da aula') WHERE id=?", guidedLesson[0].id);
  seedGuidedLesson(app.store);
  assert.equal((await owner.state()).guidedLesson[0].title, 'Revisão da aula');
});

test('A aula usa os dados da conta e acompanha avaliações editadas', async t => {
  const { app, owner } = fixture(t);
  const initial = (await owner.state()).guidedLessonValues;
  assert.equal(initial.riskLevel, '20 · Crítico');
  assert.equal(initial.riskCell, 'P4 × I5');
  assert.equal(initial.staff, '250');
  assert.deepEqual([initial.auditTotal, initial.auditConforming, initial.auditNonconforming, initial.auditUnassessed],
    [12, 2, 9, 1]);
  assert.equal(initial.auditEvaluationFormula, '2 ÷ 11 = 18,18%');
  assert.equal(initial.auditDuration, 5);
  assert.equal(initial.auditReportSections, 11);
  assert.deepEqual([initial.nistCurrent, initial.nistTarget, initial.nistGap, initial.nistLargest, initial.nistLargestGap],
    ['0,67', '3,08', '2,42', 'Respond', '3,00']);
  assert.deepEqual([initial.nistRSCurrent, initial.nistRSTarget], ['0,00', '3,00']);
  assert.match(initial.rtoExample, /quatro horas/);
  assert.match(initial.rpoExample, /uma hora/);

  const risk = app.store.risk(owner.user.id, 'R-02');
  app.store.saveRisk(owner.user.id, { ...risk, probability: 3 }, risk.revision);
  app.store.run("UPDATE grc_catalog SET data=json_set(data,'$.status','Conforme') WHERE owner_id=? AND type='audit-criterion' AND id='AUD-12'", owner.user.id);
  app.store.run("UPDATE grc_catalog SET data=json_set(data,'$.current',2) WHERE owner_id=? AND type='nist-practice' AND id='PR-01'", owner.user.id);
  const changed = (await owner.state()).guidedLessonValues;
  assert.equal(changed.riskLevel, '15 · Alto');
  assert.equal(changed.riskCell, 'P3 × I5');
  assert.equal(changed.auditEvaluationFormula, '3 ÷ 12 = 25,00%');
  assert.equal(changed.nistPRCurrent, '1,50');
  assert.equal(changed.nistCurrent, '0,75');
  assert.equal(changed.nistGap, '2,33');
  const current = app.store.risk(owner.user.id, 'R-02');
  app.store.saveRisk(owner.user.id, { ...current, probability: null }, current.revision);
  const unassessed = (await owner.state()).guidedLessonValues;
  assert.equal(unassessed.riskCell, 'Não avaliado');
  assert.equal(unassessed.riskLevel, 'Não avaliado');
});

test('O progresso registra apenas posição, conclusão e IDs respondidos da própria conta', async t => {
  const { app, owner, account } = fixture(t);
  const initial = await owner.state();
  const student = account('aula-participante');
  const [first, second] = initial.guidedLesson;
  const recap = first.steps.length + 1;
  const questionId = first.questions[0].id;
  assert.deepEqual(initial.guidedLessonProgress, emptyProgress);
  assert.equal((await owner.update({ chapterId: first.id, cursor: 1 })).status, 200);
  assert.equal((await owner.update({ chapterId: first.id, cursor: recap + 1 })).status, 400);
  assert.equal((await owner.update({ chapterId: first.id, cursor: 1, questionId })).status, 400);
  assert.equal((await owner.update({ chapterId: second.id, cursor: second.steps.length + 1, questionId })).status, 400);
  assert.equal((await owner.update({ chapterId: first.id, cursor: 1, complete: true })).status, 400);
  assert.equal((await owner.update({ chapterId: first.id, cursor: 1, ownerId: student.user.id })).status, 403);

  const answer = { chapterId: first.id, cursor: recap, questionId, selected: 0, correct: true, score: 10 };
  assert.equal((await owner.update(answer)).status, 200);
  assert.equal((await owner.update({ ...answer, selected: 2, correct: false, score: 0, complete: true })).status, 200);
  assert.deepEqual([...Object.keys(app.store.one('SELECT * FROM guided_lesson_answered'))],
    ['owner_id', 'chapter_id', 'question_id']);
  const response = await owner.update({ chapterId: second.id, cursor: 0 });
  assert.equal(response.status, 200);
  const { guidedLessonProgress } = await response.json();
  assert.deepEqual(guidedLessonProgress, {
    chapterId: second.id, cursor: 0, completed: [first.id], answered: { [first.id]: [questionId] },
  });
  const resumed = await owner.state();
  assert.deepEqual(resumed.guidedLessonProgress, guidedLessonProgress);
  assert.deepEqual((await student.state()).guidedLessonProgress, emptyProgress);
  for (const key of ['phase1', 'risks', 'plans', 'settings', 'tourProgress', 'changes', 'evaluations']) {
    assert.deepEqual(resumed[key], initial[key], key);
  }
  const demo = await (await localRequest(app, '/demo/api/tour-content')).json();
  assert.equal(demo.guidedLesson.length, 8);
  const demoState = await (await localRequest(app, '/demo/api/state')).json();
  assert.ok(demoState.guidedLessonValues);
  assert.equal(demoState.guidedLessonProgress, undefined);
  assert.equal((await localRequest(app, '/demo/api/action', { method: 'POST' })).status, 405);
});
