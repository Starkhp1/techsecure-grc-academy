import { highlightSearch, infoTipAttributes, interactionRecordHref, matchSearchRecords } from './interactions.js';
import { plural } from './text-format.js';
import { conceptUses, nextConcept } from '../src/study-links.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const studyTitle = 'Central de Estudos GRC';

// Lista de links para telas dos projetos (conceito → onde aparece; pergunta → exemplo de resposta).
export function projectLinksList(links, label) {
  return links?.length ? `<ul class="study-links" aria-label="${escape(label)}">${links.map(([text, href]) =>
    `<li><a class="link" href="${escape(href)}">${escape(text)}</a></li>`).join('')}</ul>` : '';
}

const materials = state => state.phase1?.catalog ?? {};
const countStudied = records => records.filter(item => item.studied === true).length;
export const studyCategories = records => [...new Set(records.map(item => item.category).filter(Boolean))];

export function studyToggle(kind, id, field, checked, labels) {
  const label = labels[checked ? 1 : 0];
  return `<button type="button" class="btn small study-toggle" data-action="set-study-progress" data-learning-kind="${kind}"
    data-id="${escape(id)}" data-field="${field}" data-value="${!checked}" aria-pressed="${Boolean(checked)}">${escape(label)}</button>`;
}

function conceptLink(concept, query = '') {
  return `<a class="link" href="${interactionRecordHref('glossary', concept.id)}${query}" ${infoTipAttributes({ glossaryId: concept.id })}>${escape(concept.term)}</a>`;
}

function conceptPage(state, concept, backlink, heading) {
  const fields = [['Definição', concept.definition], ['Finalidade', concept.purpose], ['Exemplo corporativo', concept.corporateExample],
    ['Aplicação na TechSecure', concept.techSecureExample],
    ...(state.readOnly ? [] : [['Como explicar em entrevista', concept.interviewAnswer]])];
  const related = (concept.relatedIds ?? []).map(id => materials(state).glossary.find(item => item.id === id)).filter(Boolean);
  return heading(studyTitle, concept.term, concept.category, `<a class="btn" href="${backlink}">Voltar aos conceitos</a>` +
    studyToggle('glossary', concept.id, 'studied', concept.studied, ['Marcar como estudado', 'Desmarcar estudo'])) +
    `<section class="card card-body study-concept" data-study-concept="${escape(concept.id)}"><div class="row wrap">
    <span class="pill blue">${escape(concept.origin)}</span>${concept.studied ? '<span class="pill teal">Estudado</span>' : ''}</div>
    ${fields.map(([name, definition]) => `<div><h2>${name}</h2><p>${escape(definition)}</p></div>`).join('')}</section>
    ${conceptUses[concept.id] ? `<section class="card card-body spaced study-uses" data-concept-uses="${escape(concept.id)}"><h2>Onde isso aparece nos seus projetos</h2>
      ${projectLinksList(conceptUses[concept.id], 'Telas dos projetos que usam o conceito')}</section>` : ''}
    ${related.length ? `<section class="card card-body spaced study-related"><h2>Conceitos relacionados</h2><ul class="study-links">
      ${related.map(item => `<li>${conceptLink(item)}</li>`).join('')}</ul></section>` : ''}`;
}

export function renderStudyCenter(state, route, { heading, field, select, recentProject = null }) {
  const glossary = materials(state).glossary ?? [];
  const categories = studyCategories(glossary);
  const category = categories.find(value => value === route.query.get('categoria')) ?? '';
  const search = (route.query.get('q') ?? '').trim().slice(0, 160);
  const filters = new URLSearchParams();
  if (category) filters.set('categoria', category);
  if (search) filters.set('q', search);
  const query = filters.size ? `?${escape(filters.toString())}` : '';
  const back = '#/estudos' + query;
  if (route.id) {
    const concept = glossary.find(item => item.id === route.id);
    return concept ? conceptPage(state, concept, back, heading) : heading(studyTitle, 'Conceito indisponível', '',
      `<a class="btn" href="${back}">Ver conceitos</a>`);
  }
  const list = search ? matchSearchRecords(state, search).filter(item => item.type === 'glossary').map(item => item.record) : glossary;
  const visible = list.filter(item => !category || item.category === category);
  return heading('ESTUDO', studyTitle, state.readOnly ? `${plural(glossary.length, 'conceito de referência', 'conceitos de referência')}.` : `${countStudied(glossary)} de ${plural(glossary.length, 'conceito estudado', 'conceitos estudados')}.`,
    state.readOnly ? '' : '<a class="btn" href="#/journey/cronograma">Cronograma de 7 dias</a>') +
    suggestionCard(state, glossary, recentProject, query) +
    `<section class="card card-body study-filter-card"><form class="study-filters" data-form="study-filters" aria-label="Filtros dos conceitos">
    ${field('Buscar conceito', 'q', search, 'search', '', 'maxlength="160" placeholder="Ex.: risco residual"')}
    ${select('Categoria', 'categoria', [['', 'Todas as categorias'], ...categories], category)}
    <div class="row wrap"><button type="submit" class="btn primary">Buscar</button>${filters.size ? '<a class="btn" href="#/estudos">Limpar filtros</a>' : ''}</div></form></section>
    <div class="study-stack spaced">${visible.length ? categories.filter(group => visible.some(item => item.category === group)).map(group =>
      `<section class="card study-group"><div class="card-head"><h2>${escape(group)}</h2></div>
      <ul class="study-index">${visible.filter(item => item.category === group).map(item => `<li data-glossary-card="${escape(item.id)}">
        <div><a class="link" href="${interactionRecordHref('glossary', item.id)}${query}">${highlightSearch(item.term, search)}</a>
        <p>${highlightSearch(item.shortDefinition, search)}</p></div>${item.studied ? '<span class="pill teal">Estudado</span>' : ''}</li>`).join('')}</ul></section>`).join('') :
      '<section class="card card-body"><p class="muted">A busca não encontrou conceitos no recorte atual.</p><a class="link" href="#/estudos">Ver todos os conceitos</a></section>'}</div>`;
}

// Próximo conceito sugerido pelo projeto aberto por último (MELHORIAS 4.6).
function suggestionCard(state, glossary, recentProject, query) {
  const next = nextConcept(glossary, recentProject);
  const context = next.recent ? `Você abriu por último o ${next.label}.` : `Comece pelo ${next.label}.`;
  const progress = state.readOnly ? '' : ` ${next.studied} de ${plural(next.total, 'conceito deste projeto estudado', 'conceitos deste projeto estudados')}.`;
  const body = next.concept
    ? `<p>${escape(context)} Próximo conceito sugerido: ${conceptLink(next.concept, query)}.${escape(progress)}</p><p class="muted">${escape(next.concept.shortDefinition ?? '')}</p>`
    : `<p>${escape(context)} Todos os conceitos deste projeto já foram marcados como estudados.</p>`;
  return `<section class="card card-body study-next" data-study-next="${escape(next.project)}"><h2>Próximo conceito sugerido</h2>${body}</section>`;
}

function scheduleResources(state, resources) {
  const catalog = materials(state);
  const sources = {
    glossary: [catalog.glossary, 'estudos', 'term'], interviewCard: [catalog.interviewCards, 'entrevistas', 'question'],
    risk: [state.risks, 'risk', 'name'], policySection: [catalog.policySections, 'policy', 'title'],
    auditCriterion: [catalog.auditCriteria, 'audit', 'title'], auditFinding: [catalog.auditFindings, 'audit', 'title'],
    nistPractice: [catalog.nistPractices, 'nist', 'title'],
  };
  return `<ul class="study-links">${resources.map(({ kind, id }) => {
    const [records, route, label] = sources[kind] ?? [];
    const entry = records?.find(item => item.id === id);
    if (!entry) return '';
    return `<li><a class="link" href="#/${route}/${encodeURIComponent(id)}">${label === 'term' || label === 'question' ? '' : `<code>${escape(id)}</code> · `}${escape(entry[label])}</a></li>`;
  }).join('')}</ul>`;
}

const percent = (studied, count) => count ? Math.round(studied / count * 100) : 0;
const progress = (studied, count, label) => `<progress class="study-progress" value="${studied}" max="${Math.max(count, 1)}" aria-label="${escape(label)}"></progress>`;

export function renderStudySchedule(state, heading) {
  const days = materials(state).studySchedule ?? [];
  const activities = days.flatMap(day => day.activities);
  const studied = countStudied(activities);
  return heading('MINHA JORNADA', 'Cronograma intensivo de 7 dias', `${studied} de ${activities.length} atividades estudadas · ${percent(studied, activities.length)}%`,
    '<a class="btn" href="#/journey">Voltar à jornada</a>') +
    (days.length ? `<section class="card card-body study-summary"><h2>Progresso geral</h2><p>${countDaysStudied(days)} de ${plural(days.length, 'dia concluído', 'dias concluídos')}</p>
    ${progress(studied, activities.length, 'Progresso geral do cronograma')}</section><div class="study-stack spaced">${days.map(day => {
      const done = countStudied(day.activities);
      return `<section class="card study-day" data-study-day="${escape(day.id)}"><div class="card-head"><div><h2>Dia ${day.day} · ${escape(day.title)}</h2></div>
        <span class="pill ${done === day.activities.length ? 'teal' : 'unknown'}">${done}/${day.activities.length} · ${percent(done, day.activities.length)}%</span></div>
        <div class="card-body">${progress(done, day.activities.length, `Progresso do dia ${day.day}`)}
        <ul class="study-day-activities">${day.activities.map(activity => `<li data-study-activity="${escape(activity.id)}"><div class="row between wrap">
          <h3>${escape(activity.title)}</h3>${studyToggle('activity', activity.id, 'studied', activity.studied, ['Marcar como estudada', 'Desmarcar estudo'])}</div>
          ${scheduleResources(state, activity.resources ?? [])}</li>`).join('')}</ul></div></section>`;
    }).join('')}</div>` : '<div class="notice"><p>As atividades de referência estão na Central de Estudos GRC.</p><a class="link" href="#/estudos">Abrir Central de Estudos</a></div>');
}

function countDaysStudied(days) {
  return days.filter(day => day.activities.length && day.activities.every(item => item.studied === true)).length;
}

export function renderReadingProgress(state) {
  const { glossary = [], interviewCards = [], studySchedule = [] } = materials(state);
  return `<ul class="study-reading-progress">
    <li><a href="#/estudos" class="link">Conceitos estudados</a><strong>${countStudied(glossary)}/${glossary.length}</strong></li>
    <li><a href="#/entrevistas" class="link">Perguntas estudadas</a><strong>${countStudied(interviewCards)}/${interviewCards.length}</strong></li>
    <li><a href="#/journey/cronograma" class="link">Dias de estudo concluídos</a><strong>${countDaysStudied(studySchedule)}/${studySchedule.length}</strong></li>
    </ul>`;
}
