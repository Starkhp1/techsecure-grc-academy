import { demoState } from './demo-state.mjs';
import { guidedLessonValues, referenceGuidedLesson } from './guided-lesson-state.mjs';
import { referenceTourCatalog } from './tour-content.mjs';
import { neutralContent } from './content-origin.mjs';
import { quickTourSteps } from './tour-state.mjs';
import { findings } from './term-scan.mjs';

// Dados do modo Público. Saem só do seed oficial no código (conteúdo de referência da simulação),
// sem abrir o banco: nenhuma conta, histórico, progresso ou texto pessoal entra no site.
// O roteiro do tour e o conteúdo da Aula guiada ficam fora (publicTourContent): só são lidos quando um dos dois abre.
export function publicDataset({ downloads = {} } = {}) {
  const { tourSteps, ...state } = demoState();
  return neutralContent({
    ...state,
    tourQuickStepIds: [...quickTourSteps],
    guidedLessonChapters: lessonChapters(referenceGuidedLesson()),
    guidedLessonValues: guidedLessonValues(state, state.tourValues),
    downloads,
  });
}

export const lessonChapters = lesson => lesson.map(({ id, title, minutes }) => ({ id, title, minutes }));

export function publicTourContent() {
  return neutralContent({ tourSteps: referenceTourCatalog().tourSteps, guidedLesson: referenceGuidedLesson() });
}

// Campos que identificam pessoas, sessões ou estudo pessoal: no dataset público só podem estar vazios.
const personalKeys = /^(?:users?|csrf|sessions?(?:Id)?|password\w*|token|e-?mail|phone|telefone|drafts|attempts|evaluations|tutorMessages|tourProgress|guidedLessonProgress|evidenceFiles|auditEvidence|changes|versions|reviews|pendingReviews|pendingDocuments|publicPortfolio)$/i;
const personalValues = [
  ['e-mail', /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ['telefone', /(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]\d{4}\b/],
  ['CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
  ['caminho local', /\b[A-Za-z]:\\|\\Users\\|\/Users\/|\/home\//],
  ['token', /\b[a-f0-9]{32,}\b|\bsk-[\w-]{8,}|\b[A-Za-z0-9+/]{48,}={0,2}/],
];
const isEmpty = value => value == null || (Array.isArray(value) ? value.length === 0
  : typeof value === 'object' ? Object.values(value).every(isEmpty) : value === '');

export function publicSafetyIssues(data) {
  const issues = [];
  const visit = (value, where, key = '') => {
    if (personalKeys.test(key) && !isEmpty(value)) issues.push(`${where}: campo pessoal preenchido`);
    if (Array.isArray(value)) return value.forEach((item, index) => visit(item, `${where}[${index}]`, key));
    if (value !== null && typeof value === 'object') {
      return Object.entries(value).forEach(([name, item]) => visit(item, `${where}.${name}`, name));
    }
    if (typeof value !== 'string') return;
    for (const [label, pattern] of personalValues) if (pattern.test(value)) issues.push(`${where}: ${label}`);
    for (const hit of findings(where, value)) issues.push(`${hit} (termo proibido)`);
  };
  visit(data, 'dados');
  return issues;
}

export function assertPublicSafe(data) {
  const issues = publicSafetyIssues(data);
  if (issues.length) throw new Error('O dataset público contém dados não publicáveis:\n' + issues.slice(0, 20).join('\n'));
  return data;
}
