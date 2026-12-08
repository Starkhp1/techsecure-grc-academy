import { check } from './domain.mjs';
import { nistMetrics } from './grc-calculations.mjs';
import { tourValues } from './tour-state.mjs';
import { chaptersA } from './guided-lesson-chapters-a.mjs';
import { chaptersB } from './guided-lesson-chapters-b.mjs';
import { CONTENT_ORIGINS, currentFields, neutralContent } from './content-origin.mjs';

export const guidedLessonOrigin = CONTENT_ORIGINS.reference;
const missing = 'Não avaliado';
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatted = value => Number.isFinite(value) ? decimal.format(value) : missing;
const known = value => value != null && value !== '' ? value : missing;

export function referenceGuidedLesson() {
  return [...chaptersA, ...chaptersB].map(chapter => ({
    ...chapter,
    origin: guidedLessonOrigin,
    steps: chapter.steps.map(step => ({ ...step, origin: guidedLessonOrigin })),
    questions: chapter.questions.map((question, index) => ({
      ...question, id: question.id ?? chapter.id + '-q' + (index + 1), origin: guidedLessonOrigin,
    })),
  }));
}

export function seedGuidedLesson(store) {
  const chapterInsert = store.db.prepare(
    'INSERT INTO guided_lesson_chapters (id,position,origin,data) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING');
  const stepInsert = store.db.prepare(
    'INSERT INTO guided_lesson_steps (chapter_id,id,position,origin,data) VALUES (?,?,?,?,?) ON CONFLICT(chapter_id,id) DO NOTHING');
  const questionInsert = store.db.prepare(
    'INSERT INTO guided_lesson_questions (chapter_id,id,position,origin,data) VALUES (?,?,?,?,?) ON CONFLICT(chapter_id,id) DO NOTHING');
  store.transaction(() => {
    for (const [position, { id, origin, steps, questions, ...chapter }] of referenceGuidedLesson().entries()) {
      chapterInsert.run(id, position, origin, JSON.stringify(chapter));
      for (const [order, { id: stepId, origin, ...step }] of steps.entries()) {
        stepInsert.run(id, stepId, order, origin, JSON.stringify(step));
      }
      for (const [order, { id: questionId, origin, ...question }] of questions.entries()) {
        questionInsert.run(id, questionId, order, origin, JSON.stringify(question));
      }
    }
  });
}

export function readGuidedLesson(store) {
  const decode = ({ id, origin, data }) => ({ ...JSON.parse(data), id, origin });
  const chapters = new Map(store.all('SELECT id,origin,data FROM guided_lesson_chapters ORDER BY position,id')
    .map(row => [row.id, { ...decode(row), steps: [], questions: [] }]));
  for (const row of store.all('SELECT chapter_id,id,origin,data FROM guided_lesson_steps ORDER BY position,id')) {
    chapters.get(row.chapter_id).steps.push(decode(row));
  }
  for (const row of store.all('SELECT chapter_id,id,origin,data FROM guided_lesson_questions ORDER BY position,id')) {
    chapters.get(row.chapter_id).questions.push(currentFields('guided-question', decode(row)));
  }
  return neutralContent([...chapters.values()]);
}

export function readGuidedLessonProgress(store, owner) {
  const position = store.one('SELECT chapter_id AS chapterId,cursor FROM guided_lesson_progress WHERE owner_id=?', owner);
  const completed = store.all('SELECT chapter_id FROM guided_lesson_completed WHERE owner_id=? ORDER BY chapter_id', owner)
    .map(row => row.chapter_id);
  const answered = Object.groupBy(
    store.all('SELECT chapter_id,question_id FROM guided_lesson_answered WHERE owner_id=? ORDER BY chapter_id,question_id', owner),
    row => row.chapter_id,
  );
  return {
    chapterId: position?.chapterId ?? null, cursor: position?.cursor ?? 0, completed,
    answered: Object.fromEntries(Object.entries(answered).map(([chapterId, rows]) => [chapterId, rows.map(row => row.question_id)])),
  };
}

export function saveGuidedLessonProgress(store, owner, { chapterId, cursor, questionId, complete }) {
  check(typeof chapterId === 'string' && chapterId.length <= 96 && Number.isInteger(cursor) && cursor >= 0,
    'Posição da aula inválida.');
  check(complete === undefined || typeof complete === 'boolean', 'Conclusão da aula inválida.');
  const chapter = store.one('SELECT id FROM guided_lesson_chapters WHERE id=?', chapterId);
  check(chapter, 'Capítulo indisponível.');
  const last = store.one('SELECT COUNT(*) AS total FROM guided_lesson_steps WHERE chapter_id=?', chapterId).total + 1;
  check(cursor <= last, 'Passo indisponível neste capítulo.');
  if (questionId !== undefined) {
    check(cursor === last && typeof questionId === 'string' && questionId.length <= 128
      && store.one('SELECT 1 FROM guided_lesson_questions WHERE chapter_id=? AND id=?', chapterId, questionId),
    'Pergunta indisponível nesta revisão.');
  }
  check(!complete || cursor === last, 'A conclusão é registrada no resumo do capítulo.');
  return store.transaction(() => {
    store.run('INSERT INTO guided_lesson_progress (owner_id,chapter_id,cursor) VALUES (?,?,?) '
      + 'ON CONFLICT(owner_id) DO UPDATE SET chapter_id=excluded.chapter_id,cursor=excluded.cursor '
      + 'WHERE chapter_id<>excluded.chapter_id OR cursor<>excluded.cursor', owner, chapterId, cursor);
    if (questionId !== undefined) store.run(
      'INSERT INTO guided_lesson_answered (owner_id,chapter_id,question_id) VALUES (?,?,?) ON CONFLICT DO NOTHING',
      owner, chapterId, questionId);
    if (complete) store.run(
      'INSERT INTO guided_lesson_completed (owner_id,chapter_id) VALUES (?,?) ON CONFLICT DO NOTHING', owner, chapterId);
    return { guidedLessonProgress: readGuidedLessonProgress(store, owner) };
  });
}

export function guidedLessonValues(state, values = tourValues(state)) {
  const catalog = state.phase1?.catalog ?? {};
  const nist = state.phase1?.metrics?.nist ?? nistMetrics(catalog.nistPractices ?? []);
  const risks = state.risks ?? [];
  const plans = state.plans ?? [];
  const example = risks.find(risk => risk.id === 'R-02');
  const staff = risks.find(risk => risk.id === 'R-07')?.scenario
    ?.match(/(?:possui|aproximadamente|cerca de)\s+(\d{1,5})\s+(?:colaborador(?:es)?|funcion[aá]rio(?:s)?)/i)?.[1];
  const reportSections = catalog.auditReport?.[0]?.sections?.length;
  const glossaryExample = id => known(catalog.glossary?.find(term => term.id === id)?.corporateExample);
  const functions = Object.fromEntries(nist.functions.flatMap(item => [
    ['nist' + item.code + 'Current', formatted(item.current)],
    ['nist' + item.code + 'Target', formatted(item.target)],
    ['nist' + item.code + 'Gap', formatted(item.gap)],
  ]));
  return {
    ...values, ...functions, staff: known(staff),
    riskLevel: values.riskCell === missing ? missing : values.riskLevel,
    riskAsset: example?.asset ? values.riskAsset : missing, riskThreat: example?.threat ? values.riskThreat : missing,
    riskVulnerability: example?.vulnerability ? values.riskVulnerability : missing,
    riskConsequence: example?.consequences || example?.description ? values.riskConsequence : missing,
    policyCount: values.sections, auditEvaluated: values.evaluated, auditConforming: values.conforming,
    auditNonconforming: values.nonconforming, auditUnassessed: values.notEvaluated, auditPercent: values.rate,
    auditEvaluationFormula: values.evaluated ? values.conforming + ' ÷ ' + values.evaluated + ' = ' + values.rate : missing,
    auditDuration: known(catalog.auditPlan?.[0]?.durationBusinessDays), auditReportSections: known(reportSections),
    planTotal: plans.length, planPending: plans.filter(plan => plan.status === 'Pendente').length,
    nistCurrent: values.current, nistTarget: values.target, nistGap: values.gap,
    nistLargest: values.largest, nistLargestGap: values.largestGap, nistCoverage: values.coverage,
    nistDays: values.nistActions ? values.roadmapDays : missing,
    rtoExample: glossaryExample('rto'), rpoExample: glossaryExample('rpo'),
  };
}
