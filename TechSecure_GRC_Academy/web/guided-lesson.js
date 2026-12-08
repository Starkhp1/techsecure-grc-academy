import { infoTipButton, interactionRecordHref, matchSearchRecords } from './interactions.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const sectionTitles = [
  ['simple','Em palavras simples'], ['company','Na TechSecure'], ['read','Como ler esta tela'],
  ['why','Por que isso importa'], ['mistake','Erro comum'], ['takeaway','Em uma frase'],
];
const localRoute = href => /^#\/(?:risk|policy|audit|nist|plans|matriz|risks|portfolio|reports|dashboard|estudos|registros)(?:[/?][^#]*)?$/.test(href ?? '');
const fill = (value,state) => String(value ?? '').replace(/\{(\w+)\}/g,(_,key)=>
  state.guidedLessonValues?.[key] ?? state.tourValues?.[key] ?? 'Não avaliado');
const paragraph = (value,state) => escape(fill(value,state));
const control = (action,label,attributes='') =>
  '<button type="button" class="btn small'+(action==='next'?' primary':'')+'" data-tour-control="'+action+'" '+attributes+'>'+escape(label)+'</button>';

export const initialLessonProgress = () => ({chapterId:null,cursor:0,completed:[],answered:{}});

export function advanceLessonProgress(previous,{chapterId,cursor,questionId,complete}) {
  const old = previous ?? initialLessonProgress();
  return {
    chapterId,cursor,
    completed:complete ? [...new Set([...old.completed,chapterId])] : old.completed,
    answered:questionId ? {...old.answered,[chapterId]:[...new Set([...(old.answered[chapterId] ?? []),questionId])]} : old.answered,
  };
}

export function lessonChoices(state) {
  const chapters = state.guidedLesson ?? [];
  const completed = state.guidedLessonProgress?.completed ?? [];
  if (!chapters.length) return '';
  return '<div class="lesson-chooser">'+
    '<button type="button" class="tour-choice" data-tour-control="lesson-start"><strong>Aula guiada</strong><span>cerca de 25 min</span></button>'+
    (state.guidedLessonProgress?.chapterId ? control('lesson-resume','Continuar de onde parei') : '')+
    '<details><summary>Iniciar por capítulo</summary><ol class="lesson-chapter-list">'+chapters.map(chapter=>
      '<li>'+control('lesson-chapter',chapter.title,'data-lesson-choice="'+escape(chapter.id)+'"')+
      '<span class="muted">'+escape(chapter.minutes)+' min'+(completed.includes(chapter.id)?' · Concluído':'')+'</span></li>').join('')+'</ol></details></div>';
}

export function lessonView(state,chapterId,cursor) {
  const chapters = state.guidedLesson ?? [];
  const index = chapters.findIndex(chapter=>chapter.id===chapterId);
  const chapter = chapters[index];
  if (!chapter || cursor<0 || cursor>chapter.steps.length+1) return null;
  const lessonStep = chapter.steps[cursor-1];
  const route = (lessonStep ?? (cursor===0 ? chapter.steps[0] : chapter.steps.at(-1))).route;
  const frame = lessonStep ?? {title:cursor===0?chapter.title:'O que você aprendeu',route,target:'css:.page-head h1'};
  return {step:frame,copy:state.tourCopy,lesson:true,chapter,chapters,index,cursor,lessonStep};
}

function terms(state,ids,{linkOnly=false}={}) {
  const glossary = state.phase1?.catalog?.glossary ?? [];
  return [...new Set(ids)].flatMap(id=>{
    const entry = glossary.find(term=>term.id===id);
    if (!entry) return [];
    const href = interactionRecordHref('glossary',id);
    return [linkOnly ? '<li><a class="link" data-lesson-link href="'+escape(href)+'">'+escape(entry.term)+'</a></li>' :
      '<li>'+infoTipButton(entry.term,{glossaryId:id},'lesson-term')+' <span>'+escape(entry.shortDefinition || entry.definition)+'</span></li>'];
  }).join('');
}

function renderReview(chapter,state) {
  const answered = state.guidedLessonProgress?.answered?.[chapter.id] ?? [];
  return '<h3>Revisão sem nota</h3><p>Escolha uma alternativa para ver a explicação. Você pode refazer a pergunta.</p>'+
    chapter.questions.map((question,index)=>
      '<section class="lesson-question" data-lesson-question="'+escape(question.id)+'"><h4>'+
      (index+1)+'. '+paragraph(question.question,state)+'</h4>'+
      (answered.includes(question.id)?'<p class="lesson-answered">Respondida</p>':'')+
      '<div class="lesson-options">'+question.choices.map((choice,i)=>
        '<button class="btn small" type="button" data-lesson-answer="'+i+'">'+paragraph(choice.text,state)+'</button>').join('')+
      '</div><div data-lesson-feedback aria-live="polite"></div></section>').join('');
}

function readingPanel(step,state) {
  const sections = sectionTitles.filter(([key])=>step.panel?.[key]).map(([key,title])=>{
    const value = step.panel[key];
    return '<section><h3>'+title+'</h3>'+(Array.isArray(value)?value:String(value).split(/\n+/)).map(line=>
      '<p>'+paragraph(line,state)+'</p>').join('')+'</section>';
  }).join('');
  const links = (step.links ?? []).filter(item=>localRoute(item.href)).map(link=>
    '<li><a class="link" data-lesson-link href="'+escape(link.href)+'">'+escape(link.label)+'</a></li>').join('');
  return sections+(links?'<section><h3>Registros relacionados</h3><ul>'+links+'</ul><p>O progresso fica salvo ao abrir um registro.</p></section>':'');
}

export function renderLesson(view,state) {
  const {chapter,chapters,index,cursor,lessonStep} = view;
  const completed = state.guidedLessonProgress?.completed ?? [];
  const last = chapter.steps.length+1;
  const label = 'Passo '+(cursor+1)+' de '+(last+1);
  let core;
  if (lessonStep) {
    const vocabulary = terms(state,lessonStep.terms ?? []);
    core = '<p class="lesson-brief">'+paragraph(lessonStep.brief,state)+'</p>'+
      (vocabulary?'<ul class="lesson-vocabulary">'+vocabulary+'</ul>':'')+
      '<div data-tour-feature></div><p class="tour-message" role="status" aria-live="polite"></p>'+
      '<div class="lesson-reading" id="lesson-reading" hidden tabindex="-1" aria-label="Explicação da aula">'+readingPanel(lessonStep,state)+'</div>';
  } else if (cursor===0) {
    core = '<h3>O que você vai aprender</h3><p>'+paragraph(chapter.intro,state)+'</p>';
  } else {
    const allTerms = index===chapters.length-1 ? terms(state,chapters.flatMap(item=>item.steps.flatMap(step=>step.terms ?? [])),{linkOnly:true}) : '';
    core = '<ul>'+chapter.summary.map(item=>'<li>'+paragraph(item,state)+'</li>').join('')+'</ul>'+renderReview(chapter,state)+
      (allTerms?'<section class="lesson-map"><h3>Mapa do que você aprendeu</h3><ul>'+allTerms+
      '</ul><p>Escolha um capítulo para revisitar as telas ou abra um conceito na Central de Estudos.</p></section>':'');
  }
  return '<div class="tour-progress"><div class="tour-progress-label"><span>'+label+'</span><span>Capítulo '+(index+1)+' de '+chapters.length+
    '</span></div><progress value="'+(cursor+1)+'" max="'+(last+1)+'" aria-label="'+label+'"></progress>'+
    '<label class="lesson-index">Índice de capítulos <select data-lesson-chapter>'+
    chapters.map((item,i)=>'<option value="'+escape(item.id)+'"'+(i===index?' selected':'')+'>'+
      (i+1)+'. '+escape(item.title)+(completed.includes(item.id)?' · Concluído':'')+'</option>').join('')+'</select></label></div>'+
    '<div class="tour-body">'+core+'</div><div class="tour-controls">'+
    control('previous','Voltar',cursor===0&&index===0?'disabled':'')+
    control('next',cursor===last&&index===chapters.length-1?'Concluir aula':'Próximo')+
    control('skip','Sair')+(lessonStep?'<button class="btn small" type="button" data-lesson-more aria-expanded="false" aria-controls="lesson-reading">Entender melhor</button>':'')+
    '</div>';
}

function teachSearch(dialog,state,signal,anchor,setMessage,copy) {
  const feature = dialog.querySelector('[data-tour-feature]');
  feature.innerHTML = '<p class="tour-gesture"><span aria-hidden="true">☞</span> '+escape(copy.hint ?? 'Experimente buscar por um ID ou conceito.')+'</p>'+
    '<label class="lesson-index">Busca da Academy <input data-lesson-search type="search" placeholder="Ex.: R-02"></label>'+
    '<ul class="lesson-search-results" aria-live="polite"></ul>';
  const input = feature.querySelector('input');
  const results = feature.querySelector('ul');
  anchor?.addEventListener('tour-activate',()=>input.focus(),{signal});
  input.addEventListener('input',()=>{
    const matches = matchSearchRecords(state,input.value).filter(item=>item.type!=='interview' && localRoute(item.href)).slice(0,5);
    results.innerHTML = matches.length ? matches.map(item=>
      '<li><a class="link" data-lesson-link href="'+escape(item.href)+'">'+escape([item.label,item.title].filter(Boolean).join(' · '))+'</a></li>').join('') :
      input.value.trim()?'<li>Nenhum registro no recorte.</li>':'';
    setMessage(matches.length?(copy.confirmation ?? 'Busca realizada. Escolha um vínculo ou avance.'):'');
  },{signal});
  feature.addEventListener('keydown',event=>{
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    const links = [...results.querySelectorAll('a')];
    if (!links.length) return;
    const index = links.indexOf(event.target);
    const next = event.key==='ArrowDown' ? links[Math.min(index+1,links.length-1)]
      : index<0 ? links.at(-1) : links[index-1] ?? input;
    event.preventDefault();
    next.focus();
  },{signal});
}

export function mountLessonControls({dialog,view,state,signal,handle,position,anchor,setMessage}) {
  const index = dialog.querySelector('[data-lesson-chapter]');
  index.addEventListener('change',()=>handle('lesson-chapter',index.value),{signal});
  const toggle = dialog.querySelector('[data-lesson-more]');
  const reading = dialog.querySelector('#lesson-reading');
  function showReading(open) {
    reading.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent = open?'Fechar explicação':'Entender melhor';
    dialog.classList.toggle('guided-lesson-expanded',open);
    position(true);
    const destination = open?reading:toggle;
    destination.focus({preventScroll:true});
    if (open) {
      const body = reading.closest('.tour-body');
      body.scrollTop += reading.getBoundingClientRect().top - body.getBoundingClientRect().top;
    }
  }
  toggle?.addEventListener('click',()=>showReading(reading.hidden),{signal});
  const copy = view.step.featureCopy ?? {};
  if (view.step.feature==='lesson-search') teachSearch(dialog,state,signal,anchor,setMessage,copy);
  if (view.step.feature==='lesson-links' && anchor) {
    const target = dialog.querySelector('[data-tour-feature]');
    target.innerHTML = '<p class="tour-gesture"><span aria-hidden="true">☞</span> '+escape(copy.hint ?? 'Escolha um vínculo no registro destacado.')+
      '</p><button type="button" class="btn small">'+escape(copy.label ?? 'Explorar os vínculos')+'</button>';
    function previewLink(link) {
      const href = link?.getAttribute('href');
      if (!localRoute(href)) return;
      target.querySelector('a')?.remove();
      const preview = target.ownerDocument.createElement('a');
      preview.href = href;
      preview.className = 'link';
      preview.dataset.lessonLink = '';
      preview.textContent = 'Abrir '+link.textContent.trim();
      target.append(preview);
      setMessage(copy.confirmation ?? 'Vínculo encontrado. Abra o registro ou avance na aula.');
    }
    target.querySelector('button').addEventListener('click',()=>previewLink(anchor.querySelector('a[href]')),{signal});
    anchor.addEventListener('tour-activate',event=>previewLink(event.detail?.target?.closest('a')),{signal});
  }
  dialog.addEventListener('click',event=>{
    const answer = event.target.closest('[data-lesson-answer]');
    if (!answer) return;
    const section = answer.closest('[data-lesson-question]');
    const question = view.chapter.questions.find(item=>item.id===section.dataset.lessonQuestion);
    const selected = Number(answer.dataset.lessonAnswer);
    if (!question?.choices[selected]) return;
    section.querySelector('[data-lesson-feedback]').innerHTML =
      '<p><strong>Resposta correta</strong> '+paragraph(question.choices.find(item=>item.correct).text,state)+'</p><ul>'+
      question.choices.map((choice,i)=>'<li><strong>'+paragraph(choice.text,state)+'</strong>'+
        (i===selected?' <span class="muted">(sua escolha)</span>':'')+' <span>'+paragraph(choice.explanation,state)+'</span></li>').join('')+'</ul>';
    handle('lesson-answer',question.id);
  },{signal});
  return {closeReading:()=>{
    if (!reading || reading.hidden) return false;
    showReading(false);
    return true;
  }};
}
