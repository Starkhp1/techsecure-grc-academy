// Componentes de interface reutilizáveis (MODERNIZAÇÃO 3.2) e o ajuste de layout para celular (1.6).
// Funções puras que devolvem HTML; o ajuste do celular só reorganiza a tela já montada, sem duplicar elementos.

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export const narrowQuery = '(max-width: 700px)';

// Cabeçalho de página. No celular, só a ação principal fica visível; as demais vão para "Mais ações".
// A página pode indicar a ação principal com data-head-primary; sem isso, vale o primeiro botão destacado.
export function pageHeader(eyebrow, title, sub = '', actions = '') {
  return `<div class="page-head"><div class="page-head-titles"><span class="eyebrow">${escape(eyebrow)}</span><h1>${escape(title)}</h1>${sub ? `<p>${escape(sub)}</p>` : ''}</div>
    <div class="head-actions">${actions}</div>
    <button type="button" class="btn small head-more" data-action="head-more" aria-expanded="false" hidden>Mais ações</button></div>`;
}

// Cabeçalho de projeto (REDESIGN V3): faixa de 4 px e selo na cor do projeto, título, ações primárias, menu "Mais"
// com as secundárias e as abas internas. Mantém .page-head, .page-head-titles e .head-actions: o ajuste do celular
// (adaptLayout e "Mais ações") e o foco do conteúdo continuam iguais aos das outras páginas.
export function projectHeader(number, { eyebrow, title, subtitle = '', actions = '', more = [], tabs = '', seal = '' } = {}) {
  const items = more.filter(Boolean);
  const menu = items.length ? `<details class="xlsx-menu head-menu"><summary class="btn">Mais</summary>
    <div class="xlsx-options" role="group" aria-label="Mais ações do projeto">${items.join('')}</div></details>` : '';
  return `<div class="page-head project-head" data-project="${escape(number)}">
    <div class="project-head-main"><span class="project-seal" aria-hidden="true"><span class="project-seal-number">${escape(String(number).padStart(2, '0'))}</span>${seal}</span>
      <div class="page-head-titles"><span class="eyebrow">${escape(eyebrow)}</span><h1>${escape(title)}</h1>${subtitle ? `<p>${escape(subtitle)}</p>` : ''}</div></div>
    <div class="head-actions">${actions}${menu}</div>
    <button type="button" class="btn small head-more" data-action="head-more" aria-expanded="false" hidden>Mais ações</button>
    ${tabs ? `<div class="project-head-tabs">${tabs}</div>` : ''}</div>`;
}

// Cartão que pode ser recolhido. mobile=true: aberto no desktop e recolhido no celular. O tour e a Aula guiada
// abrem o cartão sozinhos quando o passo aponta para algo dentro dele.
export function foldCard({ title, meta = '', body, className = '', mobile = true, id = '' }) {
  return `<details class="card fold-card ${className}"${mobile ? ' data-collapse-mobile' : ''}${id ? ` id="${escape(id)}"` : ''} open>
    <summary class="fold-card-summary"><h2>${escape(title)}</h2>${meta ? `<span class="muted tiny">${escape(meta)}</span>` : ''}<span class="fold-card-chevron" aria-hidden="true"></span></summary>
    ${body}</details>`;
}

// Cartão de indicador: valor, rótulo e detalhe.
export function kpiCard(value, label, detail = '', className = 'portfolio-kpi') {
  return `<li class="${escape(className)}"><strong>${escape(value)}</strong><span>${escape(label)}</span>${detail ? `<small>${escape(detail)}</small>` : ''}</li>`;
}

// Ajuste da tela montada. No celular: marca a ação principal, mostra "Mais ações" quando há outras, leva o
// "Tour guiado" para dentro do menu e recolhe os cartões marcados. No desktop, desfaz o que for necessário.
export function adaptLayout(root, win = globalThis.window) {
  if (!root?.querySelector) return;
  const narrow = Boolean(win?.matchMedia?.(narrowQuery)?.matches);
  const head = root.querySelector('.page-head');
  const actions = head?.querySelector('.head-actions');
  if (head && actions) {
    const tour = root.querySelector('[data-action="tour-start"]');
    const entry = root.querySelector('.tour-entry');
    if (tour && entry) {
      if (narrow && tour.parentElement === entry) actions.append(tour);
      else if (!narrow && tour.parentElement === actions) entry.append(tour);
    }
    const children = [...actions.children];
    for (const child of children) child.classList.remove('head-primary');
    const marked = child => child.matches('[data-head-primary]') || child.querySelector('[data-head-primary]');
    const primary = children.find(marked) ?? children.find(child => child.matches('.btn.primary') || child.querySelector('.btn.primary'));
    primary?.classList.add('head-primary');
    const others = children.filter(child => child !== primary).length;
    head.classList.toggle('has-primary', Boolean(primary));
    const toggle = head.querySelector('[data-action="head-more"]');
    if (toggle) {
      toggle.hidden = !others;
      toggle.textContent = others ? `Mais ações (${others})` : 'Mais ações';
      toggle.setAttribute('aria-expanded', String(head.classList.contains('head-open')));
    }
  }
  if (narrow) for (const fold of root.querySelectorAll('details[data-collapse-mobile][open]')) fold.open = false;
}

export function toggleHeadActions(button) {
  const head = button.closest('.page-head');
  if (!head) return;
  const open = head.classList.toggle('head-open');
  button.setAttribute('aria-expanded', String(open));
  if (open) head.querySelector('.head-actions :is(a, button, summary):not([hidden])')?.focus();
}

// Abas (MODERNIZAÇÃO 1.1). Todos os painéis ficam na página; só o escolhido aparece. O tour e a Aula guiada
// ativam a aba certa antes de apontar para algo dentro dela (revealPanel).
export function tabList(group, items, current, label) {
  return `<div class="tab-list" role="tablist" aria-label="${escape(label)}">${items.map(([id, text]) =>
    `<button type="button" role="tab" class="tab" id="tab-${escape(group)}-${escape(id)}" data-action="tab" data-tab-group="${escape(group)}" data-id="${escape(id)}"
      aria-selected="${id === current}" aria-controls="panel-${escape(group)}-${escape(id)}" tabindex="${id === current ? 0 : -1}">${escape(text)}</button>`).join('')}</div>`;
}

export function tabPanel(group, id, current, html) {
  return `<section role="tabpanel" class="tab-panel" id="panel-${escape(group)}-${escape(id)}" data-tab-panel="${escape(group)}:${escape(id)}"
    aria-labelledby="tab-${escape(group)}-${escape(id)}" tabindex="-1"${id === current ? '' : ' hidden'}>${html}</section>`;
}

export function activateTab(root, group, id) {
  const tabs = [...(root?.querySelectorAll?.(`[role="tab"][data-tab-group="${group}"]`) ?? [])];
  if (!tabs.some(tab => tab.dataset.id === id)) return false;
  for (const tab of tabs) {
    const selected = tab.dataset.id === id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of root.querySelectorAll(`[data-tab-panel^="${group}:"]`)) panel.hidden = panel.dataset.tabPanel !== `${group}:${id}`;
  return true;
}

export function revealPanel(panel) {
  const [group, id] = (panel?.dataset?.tabPanel ?? '').split(':');
  if (group && id) activateTab(panel.ownerDocument, group, id);
}

// Setas, Home e End movem entre as abas do mesmo grupo (padrão de abas acessíveis); onSelect ativa a escolhida.
export function tabKeydown(event, onSelect) {
  const tab = event.target?.closest?.('[role="tab"][data-tab-group]');
  if (!tab) return;
  const tabs = [...tab.parentElement.querySelectorAll('[role="tab"]')];
  const index = tabs.indexOf(tab);
  const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  const target = tabs[(next + tabs.length) % tabs.length];
  target.focus();
  onSelect(target);
}

// Esqueleto de carregamento (MODERNIZAÇÃO 1.5): blocos cinza no lugar de "Carregando…". O texto fica para leitores
// de tela, e o bloco se anuncia como status.
export function skeleton(label = 'Carregando…', lines = 3) {
  const widths = ['92%', '76%', '84%', '64%', '88%'];
  return `<div class="skeleton" role="status"><span class="sr-only">${escape(label)}</span>${Array.from({ length: lines }, (_, index) =>
    `<span class="skeleton-line" style="width:${widths[index % widths.length]}" aria-hidden="true"></span>`).join('')}</div>`;
}

// Estado vazio padronizado: ícone, frase, explicação e ação.
const emptyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H5v20h14V7l-5-5Z M14 2v6h5 M9 14h6"/></svg>';
export function emptyState({ title, text = '', action = '', icon = emptyIcon, tag = 'div' }) {
  return `<${tag} class="empty empty-state">${icon}<strong>${escape(title)}</strong>${text ? `<p>${escape(text)}</p>` : ''}${action ? `<div class="empty-state-action">${action}</div>` : ''}</${tag}>`;
}

// Barra de navegação inferior no celular (MODERNIZAÇÃO 1.6). items: { id, label, icon, href | menu | attrs, badge }.
// "menu" abre uma lista curta acima da barra (por exemplo, os quatro projetos).
export function bottomNav(items, current) {
  const entry = item => {
    const inner = `${item.icon}<span>${escape(item.label)}</span>${item.badge ? `<span class="bottom-nav-badge" aria-label="${escape(item.badgeLabel ?? '')}">${escape(item.badge)}</span>` : ''}`;
    const active = item.id === current ? ' aria-current="page"' : '';
    if (item.menu) {
      return `<li><details class="bottom-nav-menu"><summary class="bottom-nav-item"${item.id === current ? ' data-current' : ''}>${inner}</summary>
        <ul class="bottom-nav-sheet" aria-label="${escape(item.label)}">${item.menu.map(([label, href]) => `<li><a href="${escape(href)}">${escape(label)}</a></li>`).join('')}</ul></details></li>`;
    }
    return item.href
      ? `<li><a class="bottom-nav-item" href="${escape(item.href)}"${active}>${inner}</a></li>`
      : `<li><button type="button" class="bottom-nav-item" ${item.attrs ?? ''}>${inner}</button></li>`;
  };
  return `<nav class="bottom-nav" aria-label="Navegação rápida"><ul>${items.map(entry).join('')}</ul></nav>`;
}
