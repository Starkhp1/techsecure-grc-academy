// Fase M1 · modo apresentação do Portfólio (MODERNIZAÇÃO 1.2): um slide por vez, em tela cheia quando o navegador
// permite. Setas, Page Up e Page Down, Home e End navegam; Esc fecha e devolve o foco ao botão que abriu.
// Só leitura: os slides usam os mesmos números e a mesma cadeia do Portfólio, sem links para não navegar por baixo.
import { portfolioFacts, portfolioHighlights, portfolioProjects, projectResults } from './portfolio.js';
import { defaultTraceRisk, traceDiagram } from './trace-diagram.js';
import { simulationNotice } from './export-data.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function presentationSlides(state, site = state.site ?? {}) {
  const facts = portfolioFacts(state);
  const results = projectResults(state, facts);
  const kpis = portfolioHighlights(state, facts).map(([value, label, detail]) =>
    `<li><strong>${escape(value)}</strong><span>${escape(label)}</span>${detail ? `<small>${escape(detail)}</small>` : ''}</li>`).join('');
  const notice = `<p class="presentation-notice">${escape(simulationNotice)}</p>`;
  const riskId = defaultTraceRisk(state);
  const cover = { title: 'Capa', html: `<p class="presentation-eyebrow">Portfólio educacional de GRC</p>
    <h2>${escape(site.publicName || 'Meu Portfólio GRC')}</h2>${site.tagline ? `<p class="presentation-lead">${escape(site.tagline)}</p>` : ''}
    <ul class="presentation-kpis">${kpis}</ul>${notice}` };
  const projects = portfolioProjects.map((project, index) => ({ title: `Projeto ${index + 1} · ${project.title}`, html: `
    <p class="presentation-eyebrow">Projeto ${index + 1} de 4</p><h2>${escape(project.title)}</h2>
    <dl class="presentation-facts"><div><dt>Objetivo</dt><dd>${escape(project.objective)}</dd></div>
    <div><dt>Método</dt><dd>${escape(project.method)}</dd></div>
    <div><dt>Resultado</dt><dd><strong>${escape(results[index])}</strong></dd></div></dl>
    <p class="presentation-lead">${escape(project.summary)}</p>` }));
  const trace = { title: 'Rastreabilidade', wide: true, html: `<p class="presentation-eyebrow">Rastreabilidade</p>
    <h2>Um risco, quatro projetos${riskId ? `: ${escape(riskId)}` : ''}</h2>${riskId ? traceDiagram(state, riskId, { interactive: false }) : ''}` };
  const closing = { title: 'Encerramento', html: `<p class="presentation-eyebrow">Para explorar</p><h2>Obrigado</h2>
    <ul class="presentation-list"><li>Dashboard, os quatro projetos e o mapa de rastreabilidade estão no menu lateral.</li>
    <li>Excel, PDF e DOCX de cada projeto estão em "Exportar".</li>
    ${site.githubUrl ? `<li>Repositório: <span class="presentation-url">${escape(site.githubUrl)}</span></li>` : ''}</ul>${notice}` };
  return [cover, ...projects, trace, closing];
}

let active = null;

export function closePresentation() {
  if (!active) return;
  const { overlay, trigger, onKey, onFullscreen, doc } = active;
  active = null;
  doc.removeEventListener('keydown', onKey, true);
  doc.removeEventListener('fullscreenchange', onFullscreen);
  if (doc.fullscreenElement === overlay) doc.exitFullscreen?.().catch?.(() => {});
  overlay.remove();
  doc.body.classList.remove('presentation-open');
  trigger?.focus?.();
}

export function openPresentation(state, trigger, site = state.site ?? {}) {
  closePresentation();
  const doc = trigger?.ownerDocument ?? globalThis.document;
  const slides = presentationSlides(state, site);
  const overlay = doc.createElement('div');
  overlay.className = 'presentation';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Modo apresentação do portfólio');
  overlay.tabIndex = -1;
  let index = 0;
  const paint = keep => {
    const slide = slides[index];
    overlay.innerHTML = `<div class="presentation-stage"><section class="presentation-slide${slide.wide ? ' presentation-slide-wide' : ''}" data-presentation-slide="${index + 1}"
      aria-roledescription="slide" aria-label="${escape(`${index + 1} de ${slides.length}: ${slide.title}`)}">${slide.html}</section></div>
      <nav class="presentation-nav" aria-label="Navegação dos slides">
      <button type="button" class="btn" data-presentation="prev"${index === 0 ? ' disabled' : ''}>← Anterior</button>
      <span class="presentation-count" aria-live="polite">${index + 1} de ${slides.length}</span>
      <button type="button" class="btn" data-presentation="next"${index === slides.length - 1 ? ' disabled' : ''}>Próximo →</button>
      <button type="button" class="btn" data-presentation="close">Sair (Esc)</button></nav>`;
    const target = keep && overlay.querySelector(`[data-presentation="${keep}"]:not([disabled])`);
    (target || overlay).focus();
  };
  const go = (next, keep) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, next));
    if (clamped === index) return;
    index = clamped;
    paint(keep);
  };
  const onKey = event => {
    if (!active) return;
    const keys = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 };
    if (event.key === 'Escape') { event.preventDefault(); closePresentation(); return; }
    if (event.key in keys) { event.preventDefault(); go(index + keys[event.key]); return; }
    if (event.key === 'Home') { event.preventDefault(); go(0); return; }
    if (event.key === 'End') { event.preventDefault(); go(slides.length - 1); return; }
    if (event.key === 'Tab') {
      // O foco fica dentro da apresentação.
      const buttons = [...overlay.querySelectorAll('button:not([disabled])')];
      if (!buttons.length) return;
      const position = buttons.indexOf(doc.activeElement);
      event.preventDefault();
      buttons[(position + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    }
  };
  overlay.addEventListener('click', event => {
    const action = event.target.closest('[data-presentation]')?.dataset.presentation;
    if (action === 'prev') go(index - 1, 'prev');
    else if (action === 'next') go(index + 1, 'next');
    else if (action === 'close') closePresentation();
  });
  // Ao sair da tela cheia pelo navegador (Esc), a apresentação fecha junto.
  const onFullscreen = () => { if (active && !doc.fullscreenElement && active.fullscreen) closePresentation(); };
  active = { overlay, trigger, onKey, onFullscreen, doc, fullscreen: false };
  doc.body.appendChild(overlay);
  doc.body.classList.add('presentation-open');
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('fullscreenchange', onFullscreen);
  paint();
  const request = overlay.requestFullscreen?.();
  request?.then?.(() => { if (active?.overlay === overlay) active.fullscreen = true; }).catch?.(() => {});
  return { slides: slides.length };
}
