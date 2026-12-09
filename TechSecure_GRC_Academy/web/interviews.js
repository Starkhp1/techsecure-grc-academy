import { infoTipAttributes, interactionRecordHref } from './interactions.js';
import { projectLinksList, studyCategories, studyToggle } from './study.js';
import { interviewExamples } from '../src/study-links.mjs';
import { plural } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const title = 'Preparação para Entrevistas';
const allCards = state => state.phase1?.catalog.interviewCards ?? [];
const modes = [['cartoes', 'Cartões'], ['revisao', 'Modo revisão'], ['simulada', 'Entrevista simulada']];

export function interviewHref(mode = 'cartoes', category = '') {
  const query = new URLSearchParams();
  if (mode !== 'cartoes') query.set('modo', mode);
  if (category) query.set('categoria', category);
  return '#/entrevistas' + (query.size ? '?' + query : '');
}

export function startInterviewSession(state, category, timed, random = Math.random) {
  const order = allCards(state).filter(item => !category || item.category === category).map(item => item.id);
  for (let index = order.length - 1; index > 0; index--) {
    const picked = Math.floor(random() * (index + 1));
    [order[index], order[picked]] = [order[picked], order[index]];
  }
  return { ownerId: state.user.id, order, category, timed, position: 0, startedAt: Date.now() };
}

export function mountInterviewClock(root, session) {
  const clock = root.querySelector?.('[data-interview-clock]');
  if (!clock || !session?.timed) return null;
  const tick = () => {
    const seconds = Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000));
    clock.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}

function card(state, question, { select }, simulation) {
  const glossary = state.phase1.catalog.glossary;
  const concepts = question.glossaryIds.map(id => glossary.find(item => item.id === id)).filter(Boolean);
  const reflection = simulation ? `<form class="study-filters interview-reflection" data-form="interview-reflection" data-id="${escape(question.id)}">
    ${select('Autoavaliação qualitativa', 'reflection', [['', 'Sem registro'], 'Quero revisar', 'Consigo explicar'], question.reflection ?? '')}
    <button class="btn small" type="submit">Salvar autoavaliação</button></form>` : '';
  return `<article class="card card-body interview-card" data-interview-card="${escape(question.id)}">
    <p class="muted tiny"><code class="business-id">${escape(question.id)}</code> · ${escape(question.category)}</p>
    <h2 ${simulation ? 'tabindex="-1" data-interview-question' : ''}>${escape(question.question)}</h2>
    <div class="row wrap">${studyToggle('interview', question.id, 'favorite', question.favorite, ['Favoritar', 'Remover favorito'])}
    ${studyToggle('interview', question.id, 'studied', question.studied, ['Marcar como estudada', 'Desmarcar estudo'])}</div>
    <details class="interview-answer" data-answer-id="${escape(question.id)}"><summary>
      <span class="interview-reveal">Revelar resposta</span><span class="interview-hide">Ocultar resposta</span></summary>
      <div class="interview-answer-copy"><span class="pill blue">${escape(question.origin)}</span><p>${escape(question.answer)}</p>
      ${concepts.length ? `<ul class="study-links" aria-label="Conceitos relacionados">${concepts.map(concept =>
        `<li><a class="link" ${infoTipAttributes({ glossaryId: concept.id })} href="${interactionRecordHref('glossary', concept.id)}">${escape(concept.term)}</a></li>`).join('')}</ul>` : ''}
      ${interviewExamples[question.id] ? `<div class="interview-examples" data-interview-examples="${escape(question.id)}"><h3>Exemplo nos seus projetos</h3>${projectLinksList(interviewExamples[question.id], 'Exemplos de resposta nos projetos')}</div>` : ''}</div></details>
    ${reflection}</article>`;
}

const categoryField = (select, categories, category) => select('Categoria', 'categoria', [['', 'Todas as categorias'], ...categories], category);

function simulationPage(state, session, list, category, categories, helpers) {
  const { select } = helpers;
  if (!session || session.ownerId !== state.user.id || session.category !== category) {
    return `<section class="card card-body study-filter-card"><h2>Pratique uma pergunta por vez</h2><p class="muted">O sorteio percorre a categoria escolhida sem repetir perguntas.</p>
      <form class="study-filters" data-form="interview-start">${categoryField(select, categories, category)}
      <label class="study-option"><input type="checkbox" name="tempo"> Mostrar cronômetro por pergunta</label>
      ${list.length ? '<button type="submit" class="btn primary">Iniciar simulação</button>' : '<p class="muted">A categoria não contém perguntas para simular.</p><a class="link" href="#/entrevistas">Ver cartões de entrevista</a>'}</form></section>`;
  }
  const question = list.find(item => item.id === session.order[session.position]);
  if (!question) return `<section class="card card-body study-filter-card"><h2>Simulação concluída</h2><p>Você percorreu ${plural(session.order.length, 'pergunta')}.</p>
    <div class="row wrap"><button type="button" class="btn primary" data-action="reset-interview">Nova simulação</button>
    <a class="btn" href="${escape(interviewHref('revisao', category))}">Abrir modo revisão</a></div></section>`;
  return `<div class="study-stack interview-session"><div class="row between wrap"><p class="muted">Pergunta ${session.position + 1} de ${session.order.length}</p>
    ${session.timed ? '<span class="business-id"><span class="muted">Tempo nesta pergunta</span> <time data-interview-clock>00:00</time></span>' : ''}</div>
    ${card(state, question, helpers, true)}<div class="row wrap"><button type="button" class="btn primary" data-action="next-interview">
    ${session.position + 1 === session.order.length ? 'Encerrar simulação' : 'Próxima pergunta'}</button>
    <button type="button" class="btn" data-action="reset-interview">Reiniciar simulação</button></div></div>`;
}

export function renderInterviews(state, route, session, helpers) {
  const { heading, select, tabs } = helpers;
  const cards = allCards(state);
  const categories = studyCategories(cards);
  const category = categories.includes(route.query.get('categoria')) ? route.query.get('categoria') : '';
  const mode = modes.some(([id]) => id === route.query.get('modo')) ? route.query.get('modo') : 'cartoes';
  const studied = cards.filter(item => item.studied === true).length;
  const header = heading('ESTUDO', title, `${studied} de ${plural(cards.length, 'pergunta estudada', 'perguntas estudadas')}.`,
    route.id ? '<a class="btn" href="#/entrevistas">Ver todas as perguntas</a>' : '<a class="btn" href="#/estudos">Central de Estudos GRC</a>');
  if (route.id) {
    const question = cards.find(item => item.id === route.id);
    return header + (question ? card(state, question, helpers, false) : '<div class="notice"><p>O cartão não foi localizado. O catálogo reúne as perguntas disponíveis.</p><a class="link" href="#/entrevistas">Ver todas as perguntas</a></div>');
  }
  const navigation = tabs(modes.map(([id, label]) => [id, label, interviewHref(id, category)]), mode);
  const list = cards.filter(item => !category || item.category === category);
  if (mode === 'simulada') return header + navigation + simulationPage(state, session, list, category, categories, helpers);
  const visible = mode === 'revisao' ? list.filter(item => item.favorite || item.studied || item.reflection === 'Quero revisar') : list;
  return header + navigation + `<section class="card card-body study-filter-card">${mode === 'revisao' ?
    '<p class="muted">Perguntas favoritas, estudadas ou sinalizadas para revisão na simulação.</p>' : ''}
    <form class="study-filters" data-form="interview-filters" data-mode="${mode}" aria-label="Filtro das perguntas">${categoryField(select, categories, category)}
    <button type="submit" class="btn primary">Filtrar perguntas</button>
    ${category ? `<a class="btn" href="${escape(interviewHref(mode))}">Limpar filtro</a>` : ''}</form></section>
    ${visible.length ? `<div class="study-card-grid spaced">${visible.map(question => card(state, question, helpers, false)).join('')}</div>`
      : `<section class="card card-body spaced"><p class="muted">${mode === 'revisao'
        ? 'Favoritos e perguntas marcadas como estudadas ou para revisão aparecem aqui.'
        : 'O recorte atual não contém perguntas.'}</p><a class="link" href="#/entrevistas">Ver cartões de entrevista</a></section>`}`;
}
