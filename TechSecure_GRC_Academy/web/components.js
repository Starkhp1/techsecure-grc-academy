// Componentes de interface reutilizáveis (MODERNIZAÇÃO 3.2) e o ajuste de layout para celular (1.6).
// Funções puras que devolvem HTML; o ajuste do celular só reorganiza a tela já montada, sem duplicar elementos.

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export const narrowQuery = '(max-width: 700px)';

// Cabeçalho de página. No celular, só a ação principal fica visível; as demais vão para "Mais ações".
export function pageHeader(eyebrow, title, sub = '', actions = '') {
  return `<div class="page-head"><div class="page-head-titles"><span class="eyebrow">${escape(eyebrow)}</span><h1>${escape(title)}</h1>${sub ? `<p>${escape(sub)}</p>` : ''}</div>
    <div class="head-actions">${actions}</div>
    <button type="button" class="btn small head-more" data-action="head-more" aria-expanded="false" hidden>Mais ações</button></div>`;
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
    const primary = children.find(child => child.matches('.btn.primary') || child.querySelector('.btn.primary'));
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
