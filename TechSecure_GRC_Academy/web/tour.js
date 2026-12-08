import { interactionRecordHref, renderInfoTipMore } from './interactions.js';
import { mountTourPresentation } from './tour-presentation.js';
import { advanceLessonProgress, lessonChoices, lessonView, renderLesson } from './guided-lesson.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const interpolate = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (_, key) => values?.[key] ?? '');

export function tourStepsFor(state, route) {
  const steps = state?.tourSteps ?? [];
  if (route==='quick') return steps.filter(step=>state?.tourQuickStepIds?.includes(step.id));
  return route === 'full' ? steps : steps.filter(step => step.project === route);
}

export function tourStepText(state, step) {
  const values = state.tourValues;
  const example = step.when && !values?.[step.when] ? step.exampleUnavailable : step.example;
  return { title:step.title, summary:interpolate(step.summary,values), example:interpolate(example,values),
    more:interpolate(step.more,values) };
}

const button = (action, label, { primary = false, disabled = false, choice = '' } = {}) =>
  '<button type="button" class="btn small '+(primary?'primary':'')+'" data-tour-control="'+action+'"'+
  (choice?' data-tour-choice="'+escape(choice)+'"':'')+(disabled?' disabled':'')+'>'+escape(label)+'</button>';

function renderChooser(copy, progress, state) {
  const choice = item =>
    '<li><button type="button" class="tour-choice" data-tour-control="choose" data-tour-choice="'+escape(item.id)+'"><strong>'+
    escape(item.label)+'</strong><span>'+escape(item.duration)+'</span></button></li>';
  return '<div class="tour-body"><ul class="tour-choices">'+choice({id:'quick',label:'Tour rápido',duration:'2 min'})+'</ul>'+
    lessonChoices(state)+'<h3>Mais opções de tour</h3><ul class="tour-choices">'+copy.routes.map(choice).join('')+'</ul></div>'+
    '<div class="tour-controls">'+(progress?button('resume',copy.resume,{primary:true}):'')+button('skip',copy.skip)+'</div>';
}

function renderStep(view, state) {
  const {step, copy, position, total, project, nextProject, next, count} = view;
  const {summary, example, more} = tourStepText(state,step);
  const term = state.phase1?.catalog?.glossary?.find(item=>item.id===step.term);
  const href = term ? interactionRecordHref('glossary',term.id) : '#/estudos';
  const info = renderInfoTipMore({ description:more || term?.definition, example:term?.techSecureExample,
    href, linkLabel:copy.study, id:'tour-more' });
  const meta = step.kind==='intro' ? '<p class="tour-intro-meta">'+escape(interpolate(copy.introMeta,{steps:count}))+'</p>' : '';
  const progress = interpolate(copy.progress,{step:position,total});
  const currentProject = project ? interpolate(copy.project,{number:project}) : copy.routes[0].label;
  const morePanel = '<details class="tour-more"><summary>'+escape(copy.more)+'</summary>'+info+'</details>';
  const nextLabel = next ? step.kind==='outro' && next.kind==='intro' ? copy.nextProject : copy.next : copy.finish;
  return '<div class="tour-progress"><div class="tour-progress-label"><span>'+escape(progress)+'</span><span>'+
    escape(currentProject)+'</span></div><progress value="'+position+'" max="'+total+'" aria-label="'+escape(progress)+'"></progress></div>'+
    '<div class="tour-body">'+meta+'<dl class="tour-description"><div><dt>'+escape(copy.what)+'</dt><dd>'+escape(summary)+
    '</dd></div><div><dt>'+escape(copy.example)+'</dt><dd>'+escape(example)+'</dd></div></dl>'+
    morePanel+'<div data-tour-feature></div><p class="tour-message" role="status" aria-live="polite"></p></div>'+
    '<div class="tour-controls">'+button('previous',copy.back,{disabled:position===1})+
    button('next',nextLabel,{primary:true})+(nextProject?button('next-project',copy.nextProject):'')+
    button('skip',copy.skip)+button('restart',copy.restart)+'</div>';
}

export function createGuidedTour({ getState, getHash, navigate, repaint, saveProgress, saveLessonProgress = ()=>{} }) {
  let chooser = false, route = null, index = 0, origin = '', presentation, lesson = null;
  const state = () => getState() ?? {};
  const steps = () => tourStepsFor(state(),route);
  const current = () => steps()[index];
  const available = value => value==='quick' || state().tourCopy?.routes.some(item=>item.id===value);
  function resumable() {
    const progress = state().tourProgress;
    return progress && !progress.completed && tourStepsFor(state(),progress.route).some(step=>step.id===progress.stepId)
      ? progress : null;
  }

  function remember(completed = false) {
    if (current()) saveProgress({ route,stepId:current().id,completed });
  }
  function move(position) {
    const step = steps()[position];
    if (!step) return;
    index = position;
    if (step.route !== getHash()) navigate(step.route);
    remember();
    repaint(true);
  }
  function begin(value, position = 0) {
    if (!available(value) || !tourStepsFor(state(),value).length) return;
    chooser = false;
    route = value;
    move(position);
  }
  function finish({ completed = false, restoreRoute = true, restoreFocus = true } = {}) {
    if (completed) remember(true);
    chooser = false;
    route = null;
    lesson = null;
    if (restoreRoute && origin && origin!==getHash()) navigate(origin);
    repaint(restoreFocus);
  }

  function view() {
    const copy = state().tourCopy;
    if (!copy || (!chooser && !route && !lesson)) return null;
    if (chooser) return {copy,progress:resumable()};
    if (lesson) return lessonView(state(),lesson.chapterId,lesson.cursor);
    const list = steps(), step = list[index];
    if (!step) return null;
    const project = copy.routes.findIndex(item=>item.id===step.project);
    const next = list[index+1];
    return {copy,step,position:index+1,total:list.length,project:Math.max(0,project),next,
      count:list.filter(item=>item.project===step.project && item.kind==='step').length,
      nextProject:!['full','quick'].includes(route)&&!next ? copy.routes[project+1]?.id : null};
  }
  function rememberLesson(extra = {}) {
    const payload = {...lesson,...extra};
    saveLessonProgress(payload,advanceLessonProgress(state().guidedLessonProgress,payload));
  }
  function moveLesson(chapterId,cursor) {
    const next = lessonView(state(),chapterId,cursor);
    if (!next) return;
    chooser = false;
    route = null;
    lesson = {chapterId,cursor};
    if (next.step.route!==getHash()) navigate(next.step.route);
    rememberLesson();
    repaint(true);
  }
  function moveWithinLesson(direction) {
    const {chapter,chapters,index,cursor} = view();
    const last = chapter.steps.length+1;
    if (direction>0 && cursor===last) {
      rememberLesson({complete:true});
      const next = chapters[index+1];
      if (next) moveLesson(next.id,0);
      else finish();
    } else if (direction<0 && cursor===0 && index>0) {
      const previous = chapters[index-1];
      moveLesson(previous.id,previous.steps.length+1);
    } else moveLesson(chapter.id,cursor+direction);
  }
  function handle(action, choice) {
    switch (action) {
      case 'tour-start':
        if (!state().tourCopy) break;
        origin = getHash();
        chooser = true;
        route = null;
        lesson = null;
        repaint(true);
        break;
      case 'choose': begin(choice); break;
      // Atalhos das páginas (Início e "Entender esta tela"): começam direto, sem passar pela escolha.
      case 'quick': origin = getHash(); begin('quick'); break;
      case 'lesson': origin = getHash(); moveLesson(state().guidedLesson?.[0]?.id,0); break;
      case 'chapter': origin = getHash(); moveLesson(choice,0); break;
      case 'lesson-start': moveLesson(state().guidedLesson?.[0]?.id,0); break;
      case 'lesson-resume': {
        const saved = state().guidedLessonProgress;
        if (saved?.chapterId) moveLesson(saved.chapterId,saved.cursor);
        break;
      }
      case 'lesson-chapter': moveLesson(choice,0); break;
      case 'lesson-answer': if (lesson) rememberLesson({questionId:choice}); break;
      case 'resume': {
        const progress = resumable();
        if (progress) begin(progress.route,tourStepsFor(state(),progress.route).findIndex(step=>step.id===progress.stepId));
        break;
      }
      case 'restart': if (route) move(0); break;
      case 'previous': if (lesson) moveWithinLesson(-1); else if (index>0) move(index-1); break;
      case 'next':
        if (lesson) { moveWithinLesson(1); break; }
        if (!current()) break;
        if (index+1<steps().length) move(index+1);
        else finish({completed:true});
        break;
      case 'next-project': {
        const next = view()?.nextProject;
        if (!next) break;
        remember(true);
        begin(next);
        break;
      }
      case 'skip': finish(); break;
      case 'study': finish({restoreRoute:false,restoreFocus:false}); break;
    }
  }
  return {
    get active() { return chooser || Boolean(route || lesson); },
    handle,
    routeChanged(hash) {
      if (route && hash!==current()?.route) route = null;
      if (lesson && hash!==view()?.step.route) lesson = null;
      chooser = false;
    },
    mount({root,host,focus}) {
      presentation?.();
      presentation = null;
      if (!host) return;
      const model = view();
      if (!model) {
        host.replaceChildren();
        if (focus) root.querySelector('[data-action="tour-start"]')?.focus({preventScroll:true});
        return;
      }
      const {step,copy} = model;
      host.innerHTML = '<div class="tour-spotlight" aria-hidden="true"></div><section role="dialog" aria-modal="true" aria-labelledby="tour-title"'+
        ' class="info-tip tour-dialog'+(step?'':' tour-chooser')+(model.lesson?' guided-lesson-dialog':'')+'"><span class="tour-pointer" aria-hidden="true"></span>'+
        '<header class="tour-heading"><h2 id="tour-title" tabindex="-1" aria-live="polite">'+escape(step?.title ?? copy.title)+'</h2>'+
        (step?'':'<p>'+escape(copy.description)+'</p>')+'</header>'+
        (model.lesson?renderLesson(model,state()):step?renderStep(model,state()):renderChooser(copy,model.progress,state()))+'</section>';
      presentation = mountTourPresentation({root,host,view:model,state:state(),handle,focus});
    },
  };
}
