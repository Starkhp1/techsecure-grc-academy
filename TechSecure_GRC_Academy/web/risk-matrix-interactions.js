import { rowsToCsv } from './data-grid.js';
import { download } from './exports.js';
import { simulationNotice } from './export-data.js';
import { rememberMatrixFilters } from './risk-matrix.js';

const matrixSelector = '[data-risk-matrix]';
const cellSelector = '[data-matrix-cell]';
const triggerSelector = '[data-matrix-trigger]';
const riskSelector = '[data-matrix-risk]';
const exportSelector = '[data-matrix-export]';
const openExportSelector = exportSelector+'[aria-expanded="true"]';
const axes = ['p','i'];
const motionQuery = '(prefers-reduced-motion: reduce)';
const cardinalDirections = {
  ArrowUp:[1,0], ArrowDown:[-1,0], ArrowLeft:[0,-1], ArrowRight:[0,1],
};

export function matrixKeyboardTarget(p,i,key) {
  const change = cardinalDirections[key];
  if (!Array.isArray(change) || ![p,i].every(value=>Number.isInteger(value)&&value>=1&&value<=5)) return null;
  const clamp = value=>Math.max(1,Math.min(5,value));
  return [clamp(p+change[0]),clamp(i+change[1])];
}

function revealPanel(matrix,trigger,scrollToPanel) {
  const panel = matrix.querySelector('[data-matrix-panel-active]');
  if (!panel) return;
  const win = matrix.ownerDocument.defaultView;
  win.requestAnimationFrame(()=>{
    if (!panel.isConnected) return;
    if (win.getComputedStyle(panel).position === 'fixed' && trigger?.isConnected) {
      const overlap = trigger.getBoundingClientRect().bottom + 8 - panel.getBoundingClientRect().top;
      if (overlap > 0) win.scrollBy({top:overlap,behavior:'instant'});
    } else if (scrollToPanel) {
      panel.querySelector('[data-matrix-clear]').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  });
}

function focusCell(matrix,p,i,{ showTooltip = true, scrollToPanel = false } = {}) {
  const triggers = [...matrix.querySelectorAll(triggerSelector)];
  const destination = triggers.find(trigger=>Number(trigger.dataset.p)===p&&Number(trigger.dataset.i)===i);
  if (!destination) return false;
  for (const trigger of triggers) trigger.tabIndex = trigger===destination ? 0 : -1;
  const tooltip = destination.getAttribute('data-infotip');
  if (!showTooltip && tooltip!==null) destination.removeAttribute('data-infotip');
  destination.focus({preventScroll:true});
  if (!showTooltip && tooltip!==null) destination.setAttribute('data-infotip',tooltip);
  destination.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  revealPanel(matrix,destination,scrollToPanel);
  return true;
}

function highlightAxes(matrix,cell) {
  const p = cell?.dataset.p;
  const i = cell?.dataset.i;
  for (const candidate of matrix.querySelectorAll(cellSelector)) {
    const sharesAxis = Boolean(cell)&&(candidate.dataset.p===p||candidate.dataset.i===i);
    candidate.classList.toggle('matrix-cell-related',sharesAxis);
    candidate.classList.toggle('matrix-cell-dimmed',Boolean(cell)&&!sharesAxis);
  }
  for (const axis of axes) {
    for (const label of matrix.querySelectorAll('[data-matrix-axis-'+axis+']')) {
      label.classList.toggle('matrix-axis-active',label.getAttribute('data-matrix-axis-'+axis)===cell?.dataset[axis]);
    }
  }
}

function highlightRisk(matrix,risk,link) {
  const selected = link?.closest('[data-matrix-panel]') && matrix.querySelector(triggerSelector+'[aria-current="location"]')?.closest(cellSelector);
  for (const cell of matrix.querySelectorAll(cellSelector)) {
    if (cell===selected || [...cell.querySelectorAll(riskSelector)].some(item=>item.dataset.matrixRisk===risk)) {
      cell.classList.add('matrix-risk-active');
    }
  }
}

function playEntry(matrix,win) {
  const motion = win.matchMedia(motionQuery);
  if (motion.matches) return;
  const cells = [...matrix.querySelectorAll(cellSelector)];
  const counters = cells.flatMap(cell=>{
    const counter = cell.querySelector('[data-matrix-count]');
    const total = Number(counter?.dataset.matrixCount);
    const delay = (5-Number(cell.dataset.p)+Number(cell.dataset.i)-1)*17;
    cell.style.setProperty('--matrix-delay',delay+'ms');
    cell.classList.add('matrix-entering');
    if (!(total>0)) return [];
    counter.textContent = '0';
    return [{counter,total,delay}];
  });
  const duration = 350;
  const end = duration+8*17;
  const start = win.performance.now();
  function frame(time) {
    if (!matrix.isConnected) return;
    if (motion.matches || time-start>=end) {
      for (const {counter,total} of counters) counter.textContent = String(total);
      for (const cell of cells) cell.classList.remove('matrix-entering');
      return;
    }
    for (const {counter,total,delay} of counters) {
      const fraction = Math.max(0,Math.min(1,(time-start-delay)/duration));
      counter.textContent = String(Math.floor(total*(1-(1-fraction)**3)));
    }
    win.requestAnimationFrame(frame);
  }
  win.requestAnimationFrame(frame);
}

const text = node => node?.textContent.trim().replace(/\s+/g,' ') ?? '';
const axisLabel = (matrix, axis, value) => {
  const label = matrix.querySelector('[data-matrix-axis-'+axis+'="'+value+'"]');
  return [value,label?.title].filter(Boolean).join(' ');
};
const riskIds = (cell,clean) => [...cell.querySelectorAll(riskSelector)].flatMap(link=>{
  const id = link.dataset.matrixRisk;
  const value = clean(id,'risks');
  return value===id || /^R-(?:\d+|EXT-\d+)$/.test(value ?? '') ? [value] : [];
});

function paintRounded(ctx,x,y,w,h,radius,fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,radius);
  ctx.fill();
}

function lines(ctx,value,maxWidth) {
  const rows = [];
  let line = '';
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const next = [line,word].filter(Boolean).join(' ');
    if (line && ctx.measureText(next).width>maxWidth) {
      rows.push(line);
      line = word;
    } else line = next;
  }
  return line?[...rows,line]:rows;
}

function paintMatrix(canvas,matrix,clean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Prévia PNG indisponível.');
  const win = matrix.ownerDocument.defaultView;
  const margin = 26, startX = 136, startY = 111, size = 101, gap = 7, width = 696, height = 821;
  const point = (p,i)=>[startX+(i-1)*(size+gap),startY+(5-p)*(size+gap)];
  const dark = matrix.closest('.theme-dark') || matrix.ownerDocument.body.classList.contains('theme-dark');
  const paper = dark?'#121F2A':'#F7FAFC';
  const ink = dark?'#F2F7FA':'#172634';
  const secondary = dark?'#C4D4DF':'#41576A';
  canvas.width = width*2;
  canvas.height = height*2;
  ctx.scale(2,2);
  ctx.fillStyle = paper;
  ctx.fillRect(0,0,width,height);
  const write = (value,x,y,font,color=ink,align='left',maxWidth=width)=>{
    ctx.font = font+' system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value,x,y,maxWidth);
  };
  const mode = matrix.dataset.matrixView;
  const modeLabels = {inherent:'Inerente',residual:'Residual',compare:'Comparar'};
  write('Matriz de riscos 5×5',margin,34,'700 26px');
  write([modeLabels[mode], 'Escala educacional'].filter(Boolean).join(' · '),margin,61,'500 13px',secondary);

  ctx.save();
  ctx.translate(19,startY+(5*size+4*gap)/2);
  ctx.rotate(-Math.PI/2);
  write('Probabilidade',0,0,'700 14px',ink,'center');
  ctx.restore();
  for (let value=1;value<=5;value++) {
    const [x,y] = point(value,value);
    write(axisLabel(matrix,'p',value),startX-9,y+size/2,'600 12px',ink,'right',95);
    write(axisLabel(matrix,'i',value),x+size/2,startY-17,'600 12px',ink,'center',size+4);
  }
  write('Impacto',startX+(5*size+4*gap)/2,80,'700 14px',ink,'center');

  const marks = new Map();
  const legend = [...matrix.querySelectorAll('[data-matrix-band]')];
  for (const item of legend) {
    const swatch = item.querySelector('[data-matrix-swatch]');
    marks.set(item.dataset.matrixBand,swatch?.dataset.matrixMark ?? text(swatch));
  }
  for (const cell of matrix.querySelectorAll(cellSelector)) {
    const [x,y] = point(Number(cell.dataset.p),Number(cell.dataset.i));
    const style = win.getComputedStyle(cell);
    const color = style.color;
    const count = Number(cell.querySelector('[data-matrix-count]')?.dataset.matrixCount ?? 0);
    paintRounded(ctx,x,y,size,size,7,style.getPropertyValue('--rm-fill').trim());
    const edges = { top:[x+7,y+1,x+size-7,y+1], right:[x+size-1,y+7,x+size-1,y+size-7],
      bottom:[x+7,y+size-1,x+size-7,y+size-1], left:[x+1,y+7,x+1,y+size-7] };
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const edge of (cell.dataset.zone ?? '').split(' ')) {
      if (!edges[edge]) continue;
      ctx.moveTo(...edges[edge].slice(0,2));
      ctx.lineTo(...edges[edge].slice(2));
    }
    ctx.stroke();
    write(cell.dataset.level,x+8,y+12,'650 12px',color);
    write(marks.get(cell.dataset.band)||'',x+size-8,y+12,'700 13px',color,'right');
    if (count) write(String(count),x+size/2,y+53,'750 31px',color,'center');
    const ids = riskIds(cell,clean);
    if (ids.length) {
      const overflow = count-ids.length;
      const detail = [...ids,...(overflow>0?['+'+overflow]:[])].join(' · ');
      write(detail,x+size/2,y+83,'650 11px',color,'center',size-10);
    }
    if (cell.querySelector(triggerSelector+'[aria-current="location"]')) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x+3,y+3,size-6,size-6);
    }
  }
  for (const vector of matrix.querySelectorAll('[data-matrix-vector]')) {
    const coords = ['fromP','fromI','toP','toI'].map(key=>Number(vector.dataset[key]));
    if (!coords.every(value=>Number.isInteger(value)&&value>=1&&value<=5)) continue;
    const [fromX,fromY] = point(...coords.slice(0,2)).map(value=>value+size/2);
    const [toX,toY] = point(...coords.slice(2)).map(value=>value+size/2);
    const angle = Math.atan2(toY-fromY,toX-fromX), arrowSize = 10;
    ctx.beginPath();
    if (fromX===toX&&fromY===toY) ctx.arc(fromX,fromY,19,0,Math.PI*2);
    else {
      ctx.moveTo(fromX,fromY);
      ctx.lineTo(toX,toY);
      ctx.lineTo(toX-arrowSize*Math.cos(angle-Math.PI/6),toY-arrowSize*Math.sin(angle-Math.PI/6));
      ctx.moveTo(toX,toY);
      ctx.lineTo(toX-arrowSize*Math.cos(angle+Math.PI/6),toY-arrowSize*Math.sin(angle+Math.PI/6));
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#FAFCFF';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#173447';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  legend.forEach((item,index)=>{
    const x = margin+index*(width-2*margin)/4;
    const y = 677;
    const swatch = item.querySelector('[data-matrix-swatch]');
    if (!swatch) return;
    const colors = ((dark && swatch.dataset.matrixSwatchesDark) || swatch.dataset.matrixSwatches)?.split(',').filter(Boolean) ?? [];
    const gradient = ctx.createLinearGradient(x,0,x+36,0);
    colors.forEach((color,i)=>gradient.addColorStop(i/Math.max(1,colors.length-1),color));
    paintRounded(ctx,x,y,36,13,4,colors.length?gradient:win.getComputedStyle(swatch).backgroundColor);
    write([text(swatch),item.dataset.label,item.dataset.range].filter(Boolean).join(' '),x,y+26,'650 12px');
  });
  write(text(matrix.querySelector('[data-matrix-color-note]')),margin,725,'500 12px',secondary);
  ctx.font = '650 13px system-ui, sans-serif';
  const summary = text(matrix.querySelector('.rm-summary'));
  lines(ctx,summary,width-2*margin).forEach((line,index)=>write(line,margin,750+index*17,'650 13px',ink));
  ctx.font = '500 11px system-ui, sans-serif';
  lines(ctx,simulationNotice,width-2*margin).forEach((line,index)=>write(line,margin,791+index*15,'500 11px',secondary));
}

function csvText(matrix,clean) {
  const table = matrix.querySelector('[data-matrix-table]');
  if (!table) return '';
  return rowsToCsv([...table.rows].map(row=>[...row.cells].map(cell=>{
    const field = cell.dataset.matrixExportField;
    const value = text(cell);
    return field && value!=='—' ? clean(value,field) : value;
  })));
}

export function installRiskMatrixInteractions(root,{csvPrivacy,onError=()=>{}}={}) {
  const initialized = new WeakSet();
  const hovers = new WeakMap();
  let pendingFocus = null;

  function update(matrix) {
    highlightAxes(matrix,hovers.get(matrix) ?? matrix.ownerDocument.activeElement?.closest(cellSelector));
  }
  root.addEventListener('pointerover',event=>{
    if (event.pointerType==='touch') return;
    const matrix = event.target.closest(matrixSelector);
    const cell = event.target.closest(cellSelector);
    if (!matrix || !cell || hovers.get(matrix)===cell) return;
    hovers.set(matrix,cell);
    update(matrix);
  });
  root.addEventListener('pointerout',event=>{
    const matrix = event.target.closest(matrixSelector);
    if (!matrix || event.target.closest(cellSelector)?.contains(event.relatedTarget)) return;
    hovers.delete(matrix);
    update(matrix);
  });
  root.addEventListener('change',event=>{
    if (event.target.closest?.('[data-matrix-filter]')) rememberMatrixFilters(true);
  });
  root.addEventListener('focusin',event=>{
    const matrix = event.target.closest(matrixSelector);
    if (!matrix) return;
    const cell = event.target.closest(triggerSelector);
    if (cell) {
      for (const trigger of matrix.querySelectorAll(triggerSelector)) trigger.tabIndex = trigger===cell?0:-1;
    }
    update(matrix);
  });
  root.addEventListener('focusout',event=>{
    const matrix = event.target.closest(matrixSelector);
    if (matrix&&!event.relatedTarget?.closest?.(cellSelector)) highlightAxes(matrix,hovers.get(matrix));
  });
  root.addEventListener('keydown',event=>{
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || root.classList.contains('tour-background')) return;
    const matrix = event.target.closest(matrixSelector);
    const trigger = event.target.closest(triggerSelector);
    if (trigger && matrix) {
      const next = matrixKeyboardTarget(Number(trigger.dataset.p),Number(trigger.dataset.i),event.key);
      if (next) {
        event.preventDefault();
        hovers.delete(matrix);
        focusCell(matrix,...next);
        return;
      }
    }
    if (event.key==='Escape') {
      const openExport = (matrix??root).querySelector(openExportSelector);
      if (openExport?.getClientRects().length) {
        event.preventDefault();
        openExport.setAttribute('aria-expanded','false');
        openExport.focus({preventScroll:true});
        return;
      }
      const clear = (matrix??root).querySelector('[data-matrix-clear]');
      if (clear) {
        event.preventDefault();
        clear.click();
      }
    }
  });
  root.addEventListener('click',async event=>{
    if (event.defaultPrevented) return;
    const openExport = root.querySelector(openExportSelector);
    if (openExport && !openExport.parentElement.contains(event.target)) openExport.setAttribute('aria-expanded','false');
    const exportToggle = event.target.closest(exportSelector);
    if (exportToggle) {
      exportToggle.setAttribute('aria-expanded',String(exportToggle!==openExport));
      return;
    }
    const filtersToggle = event.target.closest('[data-matrix-filters-toggle]');
    if (filtersToggle) {
      // Abre ou recolhe os quatro filtros; a escolha vale até a página ser recarregada.
      const open = filtersToggle.getAttribute('aria-expanded')!=='true';
      filtersToggle.setAttribute('aria-expanded',String(open));
      const region = filtersToggle.ownerDocument.getElementById(filtersToggle.getAttribute('aria-controls'));
      if (region) region.hidden = !open;
      rememberMatrixFilters(open);
      return;
    }
    const matrix = event.target.closest(matrixSelector);
    if (!matrix) return;
    const file = event.target.closest('[data-matrix-png],[data-matrix-csv]');
    if (file) {
      event.preventDefault();
      if (openExport) {
        openExport.setAttribute('aria-expanded','false');
        openExport.focus({preventScroll:true});
      }
      const isPng = file.hasAttribute('data-matrix-png');
      try {
        const clean = await csvPrivacy?.() ?? (value=>value);
        if (isPng) {
          const canvas = matrix.ownerDocument.createElement('canvas');
          paintMatrix(canvas,matrix,clean);
          const png = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
          if (!png) throw new Error('PNG indisponível.');
          download(png,'TechSecure_Matriz_de_Riscos.png');
        } else {
          const csv = csvText(matrix,clean);
          if (csv) download(new Blob([csv],{type:'text/csv;charset=utf-8'}),'TechSecure_Matriz_de_Riscos.csv');
        }
      } catch {
        onError(isPng?'Não foi possível baixar a imagem da matriz.':'Não foi possível baixar os dados da matriz.');
      }
      return;
    }
    const riskLink = event.target.closest(riskSelector);
    if (riskLink) highlightRisk(matrix,riskLink.dataset.matrixRisk,riskLink);
    if (event.altKey||event.ctrlKey||event.metaKey||event.shiftKey) return;
    const chip = event.target.closest('[data-matrix-chip]');
    if (chip?.getAttribute('href')?.startsWith('#/')) { pendingFocus = {hash:chip.getAttribute('href'),chip:true}; return; }
    const cellLink = event.target.closest(triggerSelector+', [data-matrix-overflow]');
    const link = cellLink ?? riskLink ?? event.target.closest('[data-matrix-clear], [data-matrix-missing], a[data-matrix-mode]');
    const hash = link?.getAttribute('href');
    if (!hash?.startsWith('#/')) return;
    const current = matrix.querySelector(triggerSelector+'[aria-current="location"]');
    const cell = cellLink?.closest(cellSelector) ?? current;
    const overflow = link.hasAttribute('data-matrix-overflow');
    if (hash === matrix.ownerDocument.defaultView.location.hash) {
      if (overflow) revealPanel(matrix,current,true);
      return;
    }
    const closing = link.hasAttribute('data-matrix-clear') || cellLink?.hasAttribute('aria-current');
    pendingFocus = {hash,mode:link.dataset.matrixMode,p:Number(cell?.dataset.p),i:Number(cell?.dataset.i),
      risk:riskLink?.dataset.matrixRisk, closing, overflow, scrollToPanel:!closing&&(overflow||event.detail>0),
      missing:link.hasAttribute('data-matrix-missing')||(closing&&!current)};
  });

  return function mountRiskMatrices() {
    const win = root.ownerDocument.defaultView;
    let restored = false;
    for (const matrix of root.querySelectorAll(matrixSelector)) {
      if (initialized.has(matrix)) continue;
      initialized.add(matrix);
      if (!root.classList.contains('tour-background')) playEntry(matrix,win);
      if (restored || pendingFocus?.hash!==win.location.hash || root.classList.contains('tour-background')) continue;
      const {p,i,mode,risk,closing,overflow,scrollToPanel,missing,chip} = pendingFocus;
      if (chip) {
        const control = matrix.querySelector('[data-matrix-filters-toggle]');
        if (control) { control.focus({preventScroll:true}); restored=true; }
      } else if (mode) {
        const control = [...matrix.querySelectorAll('a[data-matrix-mode]')].find(item=>item.dataset.matrixMode===mode);
        if (control) { control.focus({preventScroll:true}); restored=true; }
      } else if (risk) {
        const control = [...matrix.querySelectorAll('[data-matrix-panel] '+riskSelector)].find(item=>item.dataset.matrixRisk===risk);
        if (control) { control.focus({preventScroll:true}); restored=true; }
      } else if (missing) {
        const control = matrix.querySelector('[data-matrix-missing]');
        if (control) {
          control.focus({preventScroll:true});
          revealPanel(matrix,control,scrollToPanel);
          restored=true;
        }
      } else if (p&&i) restored=focusCell(matrix,p,i,{showTooltip:!closing&&!overflow,scrollToPanel});
    }
    pendingFocus = null;
    return restored;
  };
}
