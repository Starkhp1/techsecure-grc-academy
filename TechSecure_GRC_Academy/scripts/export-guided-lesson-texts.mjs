import { writeFileSync } from 'node:fs';
import { referenceGuidedLesson, guidedLessonOrigin } from '../src/guided-lesson-state.mjs';

const sections = [
  ['simple', 'Em palavras simples'], ['company', 'Na TechSecure'], ['read', 'Como ler esta tela'],
  ['why', 'Por que isso importa'], ['mistake', 'Erro comum'], ['takeaway', 'Em uma frase'],
];

const paragraph = value => Array.isArray(value) ? value.join('\n\n') : value;
const glossaries = ids => ids.map(id => '\x60#/estudos/' + id + '\x60').join(', ');
const lines = [
  '# Aula guiada · TechSecure GRC Academy', '',
  'Origem dos textos — ' + guidedLessonOrigin + '.', '',
  'As expressões entre chaves recebem os valores do cenário exibido pela Academy durante a aula.', '',
];

for (const [index, chapter] of referenceGuidedLesson().entries()) {
  lines.push('## Capítulo ' + (index + 1) + ' — ' + chapter.title, '',
    'Tempo previsto — ' + chapter.minutes + ' min.', '', '### Abertura', '', paragraph(chapter.intro), '');
  for (const [position, step] of chapter.steps.entries()) {
    lines.push('### Passo ' + (position + 1) + ' — ' + step.title, '', '**Bolha**', '', paragraph(step.brief), '');
    lines.push('Tela — \x60' + step.route + '\x60. Elemento — \x60' + step.target + '\x60.', '');
    for (const [key, label] of sections) {
      if (step.panel[key]) lines.push('**' + label + '**', '', paragraph(step.panel[key]), '');
    }
    if (step.terms?.length) lines.push('Glossário do passo — ' + glossaries(step.terms) + '.', '');
    if (step.links?.length) {
      lines.push('**Registros relacionados**', '', ...step.links.map(link => '- ' + link.label + ' — \x60' + link.href + '\x60.'), '');
    }
    if (step.featureCopy) {
      lines.push('**Textos da interação**', '');
      for (const [label, value] of Object.entries(step.featureCopy)) {
        lines.push('- \x60' + label + '\x60 — ' + paragraph(value));
      }
      lines.push('');
    }
  }
  lines.push('### O que você aprendeu', '', ...chapter.summary.map(text => '- ' + text), '', '### Revisão', '');
  for (const [position, question] of chapter.questions.entries()) {
    lines.push('#### Pergunta ' + (position + 1), '', question.question, '');
    question.choices.forEach(({ text, correct, explanation }, choice) => {
      lines.push('- ' + String.fromCharCode(65 + choice) + '. ' + text + (correct ? ' **Resposta esperada.**' : '') + ' ' + explanation);
    });
    lines.push('');
  }
}

writeFileSync(new URL('../docs/AULA_GUIADA_TEXTOS.md', import.meta.url), lines.join('\n'), 'utf8');
