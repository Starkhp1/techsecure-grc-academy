import { mountTourFeature } from './tour-features.js';
import { mountLessonControls } from './guided-lesson.js';
import { revealPanel } from './components.js';

const focusSelector = 'a[href],button,input,select,textarea,summary,[tabindex]';
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const px = n => Math.round(n)+'px';

function openTarget(root, id) {
  if (!id) return null;
  const candidates = id.startsWith('css:') ? [...root.querySelectorAll(id.slice(4))]
    : [...root.querySelectorAll('[data-tour-target]')].filter(node=>node.dataset.tourTarget===id);
  for (const target of candidates) {
    if (target.matches('details')) target.open = true;
    for (let parent=target.parentElement;parent&&parent!==root;parent=parent.parentElement) {
      if (parent.matches('details')) parent.open = true;
      // Celular: ação guardada em "Mais ações" fica visível enquanto o passo aponta para ela.
      if (parent.matches('.page-head:not(.head-open)')) parent.classList.add('head-open');
      // Aba escondida (Dashboard): ativa a aba antes de apontar.
      if (parent.matches('[data-tab-panel][hidden]')) revealPanel(parent);
    }
    if (target.getClientRects().length && getComputedStyle(target).visibility==='visible') return target;
  }
  return null;
}

function visibleRect(node, width, height) {
  const rect = node.getBoundingClientRect();
  let left = rect.left, right = rect.right, top = rect.top, bottom = rect.bottom;
  for (let container=node.parentElement;container&&container!==document.body;container=container.parentElement) {
    const {overflowX,overflowY} = getComputedStyle(container);
    if (overflowX==='visible'&&overflowY==='visible') continue;
    const bounds = container.getBoundingClientRect();
    if (overflowX!=='visible') { left=Math.max(left,bounds.left); right=Math.min(right,bounds.right); }
    if (overflowY!=='visible') { top=Math.max(top,bounds.top); bottom=Math.min(bottom,bounds.bottom); }
  }
  return { left:clamp(left,0,width), right:clamp(right,0,width), top:clamp(top,0,height), bottom:clamp(bottom,0,height) };
}

export function mountTourPresentation({root,host,view,state,handle,focus}) {
  const controller = new AbortController();
  const {signal} = controller;
  const dialog = host.querySelector('[role="dialog"]');
  const spotlight = host.querySelector('.tour-spotlight');
  const {step,copy,lesson} = view;
  const actualTarget = openTarget(root,step?.target);
  const featureAnchor = actualTarget ?? (lesson ? openTarget(root,step.fallbackTarget ?? 'css:.page-head h1') : null);
  if (lesson) dialog.dataset.lessonAnchor = actualTarget?'target':featureAnchor?'fallback':'unavailable';
  const lessonTip = node => lesson && node?.closest?.('[data-lesson-tip]');
  let anchor = featureAnchor, frame = 0;
  const mobile = matchMedia('(max-width: 640px)');
  const message = dialog.querySelector('.tour-message');
  const setMessage = text => { if (message) message.textContent = text ?? ''; };
  root.setAttribute('aria-hidden','true');
  root.classList.add('tour-background');
  document.body.classList.add('tour-presenting');
  const tabStates = [...root.querySelectorAll(focusSelector)].map(node=>[node,node.getAttribute('tabindex')]);
  for (const [node] of tabStates) node.tabIndex = -1;

  function position(align = false) {
    const margin = 12, gap = 17;
    const w = Math.min(host.clientWidth || window.innerWidth, window.visualViewport?.width ?? window.innerWidth);
    const h = Math.min(window.innerHeight,window.visualViewport?.height ?? window.innerHeight);
    const expanded = Boolean(lesson && dialog.classList.contains('guided-lesson-expanded'));
    const sidePanel = expanded && w>=1024;
    const small = Boolean(step) && (mobile.matches || (expanded && !sidePanel));
    dialog.classList.toggle('tour-mobile',small);
    dialog.style.bottom = small ? px(window.innerHeight - h + margin) : '';
    if (small) dialog.style.top = 'auto';
    const width = dialog.offsetWidth, height = dialog.offsetHeight;
    let x = small ? margin : Math.max(margin,(w-width)/2), y = (h-height)/2, side = '';
    root.style.setProperty('--tour-reserve',anchor?px(height+64):'0px');
    if (anchor?.isConnected) {
      if (align) anchor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const bounds = visibleRect(anchor,w,h);
      const centerX = (bounds.left+bounds.right)/2, centerY = (bounds.top+bounds.bottom)/2;
      if (sidePanel) {
        side = bounds.right>w-width-margin && bounds.left>=width+gap+margin ? 'left' : 'right';
        x = side==='left' ? margin : w-width-margin;
        y = margin;
      } else if (!small && bounds.bottom+gap+height<=h-margin) {
        x = centerX-width/2; y = bounds.bottom+gap; side = 'below';
      } else if (!small && bounds.top-gap-height>=margin) {
        x = centerX-width/2; y = bounds.top-gap-height; side = 'above';
      } else if (!small && bounds.right+gap+width<=w-margin) {
        x = bounds.right+gap; y = centerY-height/2; side = 'right';
      } else if (!small && bounds.left-gap-width>=margin) {
        x = bounds.left-gap-width; y = centerY-height/2; side = 'left';
      } else {
        x = small ? margin : centerX-width/2; y = h-height-margin; side = 'below';
        if (align) {
          const offset = anchor.getBoundingClientRect().top - margin - 24;
          if (offset>0 || bounds.bottom<=0) window.scrollBy({top:offset,behavior:'instant'});
        }
      }
      x = clamp(x,margin,w-width-margin);
      y = clamp(y,margin,h-height-margin);
    }
    dialog.dataset.side = side;
    const dockRight = sidePanel && side==='right';
    dialog.style.left = dockRight?'auto':px(x);
    dialog.style.right = dockRight?px(window.innerWidth-w+margin):'';
    if (!small) dialog.style.top = px(y);
    if (!anchor?.isConnected) {
      spotlight.classList.remove('tour-spotlight-visible');
      return;
    }
    const panel = dialog.getBoundingClientRect();
    const highlighted = visibleRect(anchor,w,h);
    if (side==='below') highlighted.bottom=Math.min(highlighted.bottom,panel.top-7);
    if (side==='above') highlighted.top=Math.max(highlighted.top,panel.bottom+7);
    if (side==='right') highlighted.right=Math.min(highlighted.right,panel.left-7);
    if (side==='left') highlighted.left=Math.max(highlighted.left,panel.right+7);
    spotlight.classList.toggle('tour-spotlight-visible',highlighted.right>highlighted.left&&highlighted.bottom>highlighted.top);
    spotlight.style.left = px(highlighted.left);
    spotlight.style.top = px(highlighted.top);
    spotlight.style.width = px(Math.max(0,highlighted.right-highlighted.left));
    spotlight.style.height = px(Math.max(0,highlighted.bottom-highlighted.top));
    const centerX = (highlighted.left+highlighted.right)/2, centerY = (highlighted.top+highlighted.bottom)/2;
    dialog.style.setProperty('--tour-arrow-x',px(clamp(centerX-panel.left,18,panel.width-18)));
    dialog.style.setProperty('--tour-arrow-y',px(clamp(centerY-panel.top,18,panel.height-18)));
  }

  // Depois de trocar o ponto destacado, a reposição do quadro seguinte também alinha a rolagem: se o balão mudar de
  // tamanho nesse meio-tempo (texto, quebra de linha), o ponto volta a ficar visível em vez de ficar coberto pelo balão.
  // Vale uma vez só, para não puxar de volta uma rolagem feita depois pela pessoa.
  let realign = false;
  function requestPosition() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(()=>{ const align = realign; realign = false; position(align); });
  }
  function setAnchor(element) {
    if (element && root.contains(element)) { anchor = element; position(true); realign = true; requestPosition(); }
  }

  host.addEventListener('click',event=>{
    const control = event.target.closest('[data-tour-control]');
    if (control) handle(control.dataset.tourControl,control.dataset.lessonChoice ?? control.dataset.tourChoice);
    else {
      const link = event.target.closest('#tour-more a[href], [data-lesson-link]');
      if (!link) return;
      event.preventDefault();
      const hash = link.getAttribute('href');
      handle('study');
      window.location.hash = hash;
    }
  },{signal});
  document.addEventListener('click',event=>{
    if (host.contains(event.target) || lessonTip(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (featureAnchor?.contains(event.target)) featureAnchor.dispatchEvent(new CustomEvent('tour-activate',{detail:{target:event.target}}));
  },{capture:true,signal});
  document.addEventListener('submit',event=>{
    if (host.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  },{capture:true,signal});
  const title = dialog.querySelector('h2');
  document.addEventListener('focusin',event=>{
    if (!dialog.contains(event.target) && !lessonTip(event.target)) title.focus({preventScroll:true});
  },{signal});
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape') {
      if (lesson && event.defaultPrevented && (lessonTip(event.target) || event.target.matches('[data-infotip]'))) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (!lessonControls?.closeReading()) handle('skip');
      return;
    }
    if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k') {
      event.preventDefault(); event.stopImmediatePropagation();
      dialog.querySelector('[data-lesson-search]')?.focus();
      return;
    }
    if (step && !event.target.matches('input,select,textarea') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault(); event.stopImmediatePropagation(); handle(event.key==='ArrowLeft'?'previous':'next'); return;
    }
    if (event.key!=='Tab' || (lesson && event.defaultPrevented)) return;
    const nodes = [...dialog.querySelectorAll(focusSelector)].filter(node=>!node.disabled&&node.tabIndex>=0&&node.getClientRects().length);
    const edge = event.shiftKey ? nodes[0] : nodes.at(-1);
    if (document.activeElement===edge || !nodes.includes(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey?nodes.at(-1):nodes[0])?.focus();
    }
  },{capture:true,signal});

  const lessonControls = lesson ? mountLessonControls({dialog,view,state,signal,handle,position,anchor:actualTarget,setMessage}) : null;
  if (step?.target && !actualTarget) setMessage(copy.fallback);
  position(true);
  if (step) mountTourFeature({step,state,anchor:featureAnchor,content:dialog.querySelector('[data-tour-feature]'),signal,setMessage,setAnchor});
  position(true);
  const observer = new ResizeObserver(requestPosition);
  observer.observe(dialog);
  if (featureAnchor) observer.observe(featureAnchor);
  window.addEventListener('resize',requestPosition,{signal});
  window.visualViewport?.addEventListener('resize',requestPosition,{signal});
  window.addEventListener('scroll',requestPosition,{capture:true,passive:true,signal});
  if (focus || !dialog.contains(document.activeElement)) title.focus({preventScroll:true});
  return ()=>{
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    root.removeAttribute('aria-hidden');
    root.classList.remove('tour-background');
    root.style.removeProperty('--tour-reserve');
    document.body.classList.remove('tour-presenting');
    for (const [node,value] of tabStates) {
      if (value==null) node.removeAttribute('tabindex');
      else node.setAttribute('tabindex',value);
    }
  };
}
