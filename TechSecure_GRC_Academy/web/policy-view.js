import { highlightSearch, infoTipAttributes, infoTipButton, interactionRecordHref, originNotes } from './interactions.js';
import { renderMarkdownSafe } from './rich-text.js';
import { projectExportButtons } from './export-ui.js';
import { renderPolicyDiff } from './policy-diff.js';
import { CONTENT_ORIGINS } from '../src/content-origin-labels.mjs';
import { plural } from './text-format.js';
import { renderClauseNotes, renderPolicyDocument } from './policy-document.js';

export const policyOrigins = [CONTENT_ORIGINS.author, CONTENT_ORIGINS.reference, CONTENT_ORIGINS.hypothetical];

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const dateLabel = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data não informada' : dateFormatter.format(date);
};
const legacyOrigin = 'Origem não registrada no legado';
let readingMode = false;
export const policyReadingMode = () => readingMode;
const seal = 'Minuta educacional v0.9 — sem aprovação institucional';

function versionOf(document, row, legacy) {
  const { data, version } = row ?? document;
  return {
    id: row?.id ?? document.id,
    label: legacy ? `Legado · versão ${version}` : `Versão ${version}`,
    content: data.content,
    origin: data.origin || (legacy ? legacyOrigin : 'Origem não registrada'),
    date: row?.createdAt ?? document.updatedAt,
  };
}

function documentVersions(state, document, legacy = false) {
  if (!document) return [];
  const versions = (state.versions ?? []).filter(item => item.documentId === document.id)
    .sort((a, b) => b.version - a.version);
  if (!versions.some(item => item.version === document.version)) {
    return [versionOf(document, null, legacy), ...versions.map(item => versionOf(document, item, legacy))];
  }
  return versions.map(item => versionOf(document, item, legacy));
}

export function policySectionState(state, sectionId) {
  const section = state.phase1?.catalog?.policySections?.find(item => item.id === sectionId);
  if (!section) return null;
  const documents = state.documents ?? [];
  const draft = documents.find(item => item.kind === 'policy-section' && item.data.sectionId === sectionId) ?? null;
  const relation = state.phase1?.legacyPolicySections?.find(item => item.sectionId === sectionId);
  const original = documents.find(item => item.id === relation?.documentId && item.kind === 'policy');
  const legacy = original ? { document: original, combined: relation.combined } : null;
  const reference = { id: 'reference', label: section.proposal ? 'Proposta complementar v0.9' : 'Minuta v0.9', content: section.content, origin: section.origin || policyOrigins[1] };
  const versions = [
    ...documentVersions(state, draft),
    ...documentVersions(state, legacy?.combined ? null : legacy?.document, true),
    reference,
  ];
  return { section, draft, legacy, versions };
}

export function policyComparisonState(state, id) {
  if (id?.startsWith('legacy~')) {
    const document = (state.documents ?? []).find(item => item.kind === 'policy' && item.id === id.slice(7) && item.data.section === 0);
    return document ? { title: 'Objetivo e abrangência · registro legado', versions: documentVersions(state, document, true) } : null;
  }
  const selected = policySectionState(state, id);
  return selected ? { title: selected.section.title, versions: selected.versions } : null;
}

export function policySectionHref(id, query = '') {
  const suffix = id ? '/' + encodeURIComponent(id) : '';
  return '#/policy' + suffix + (query ? '?' + new URLSearchParams({ q: query }) : '');
}

function renderText(version, highlightOrigin = false) {
  const className = 'pill ' + (version.origin === policyOrigins[0] ? 'teal' : 'blue');
  const label = originNotes[version.origin] ? infoTipButton(version.origin, { title: version.origin, short: originNotes[version.origin] }, className)
    : '<span class="'+className+'">'+escape(version.origin)+'</span>';
  return `<div class="policy-source"${highlightOrigin ? ' data-tour-target="policy-origin"' : ''}>${label}
    <span>${escape(version.label)}${version.date ? ' · ' + escape(dateLabel(version.date)) : ''}</span></div>
    <div class="lesson-rich policy-text" data-policy-mark>${renderMarkdownSafe(version.content)}</div>`;
}

export function renderStoredPolicyVersion(version) {
  return renderText(version);
}

// Primeira frase do texto atual, sem marcação, para o resumo de uma linha da seção fechada.
export function policySummaryLine(content) {
  const paragraphs = String(content ?? '').split(/\r?\n\s*\r?\n/).map(text => text.trim()).filter(text => text && !text.startsWith('#'));
  const plain = (paragraphs[0] ?? '').replace(/^\d+(\.\d+)*\.?\s+/, '').replace(/[*_`>]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  const sentence = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
  return sentence.length > 180 ? sentence.slice(0, 177).trimEnd() + '…' : sentence;
}

function sectionLinks(state, section) {
  const links = state.phase1.links ?? [];
  return {
    riskIds: [...new Set(links.filter(link => link.fromType === 'risk' && link.toType === 'policy' && link.toId === section.id).map(link => link.fromId))],
    controlIds: [...new Set(links.filter(link => link.fromType === 'policy' && link.fromId === section.id && link.toType === 'control').map(link => link.toId))],
  };
}

const contextNote = 'Seção de contexto: aplica-se a todos os riscos';

function summaryTags({ riskIds, controlIds }, proposal = false) {
  const tag = (id, kind) => `<span class="policy-tag policy-tag-${kind} business-id">${escape(id)}</span>`;
  return `<span class="policy-section-tags" aria-label="Vínculos da seção">${proposal ? '<span class="policy-tag policy-tag-proposal">Proposta complementar</span>' : ''}${riskIds.length ? riskIds.map(id => tag(id, 'risk')).join('')
    : '<span class="policy-tag policy-tag-context">Todos os riscos</span>'}${controlIds.map(id => tag(id, 'control')).join('')}</span>`;
}

function renderRelations(state, section, highlight = false) {
  const { riskIds, controlIds } = sectionLinks(state, section);
  const chips = (type, ids) => ids.length ? ids.map(id => {
    const reference = type === 'risk' ? (state.risks ?? []).find(item => item.id === id) :
      (state.phase1.catalog.isoControls ?? []).find(item => item.id === id);
    const label = reference?.name ?? reference?.title ?? id;
    return `<a class="policy-chip business-id" href="${escape(interactionRecordHref(type, id))}" aria-label="${escape(id + ' · ' + label)}"
      ${infoTipAttributes({ title: id, short: label, description: reference?.intent ?? reference?.description })}>${escape(id)}</a>`;
  }).join('') : '<span class="muted">Sem controle vinculado</span>';
  return `<dl class="policy-relations"${highlight ? ' data-tour-target="policy-links"' : ''}><div><dt>Riscos relacionados</dt><dd>${riskIds.length ? chips('risk', riskIds) : `<span class="muted">${contextNote}</span>`}</dd></div>
    <div><dt>Controles ISO</dt><dd>${chips('control', controlIds)}</dd></div></dl>`;
}

function renderVersionList(versions, contextId) {
  if (versions.length < 2) return '';
  return `<details class="policy-versions"><summary>Histórico de versões <span class="muted">(${versions.length})</span></summary>
    <ul>${versions.map(version => `<li><div><strong>${escape(version.label)}</strong><small>${escape(version.origin)}${version.date ? ' · ' + escape(dateLabel(version.date)) : ''}</small></div>
    <button type="button" class="btn small" data-action="view-policy-version" data-id="${escape(contextId)}" data-version="${escape(version.id)}">Ver texto</button></li>`).join('')}</ul></details>`;
}

function comparisonButton(versions, contextId) {
  return versions.length > 1 ? `<button type="button" class="btn small" data-action="compare-policy-versions" data-id="${escape(contextId)}">Comparar versões</button>` : '';
}

function tourComparison(versions) {
  const [current, previous] = versions;
  const clause = current.content?.split(/\r?\n/).find(line => line.includes('MFA deverá'));
  const example = !previous && clause;
  const preview = previous ? renderPolicyDiff(previous.content, current.content, { excerpt: true })
    : example ? renderPolicyDiff(clause.replace('MFA deverá', 'MFA poderá'), clause)
    : '<p class="muted">O histórico contém apenas a versão atual desta seção.</p>';
  return `<section class="policy-tour-comparison" data-tour-target="policy-versions"><h3>Comparação de versões</h3>
    ${previous ? `<p class="muted text-sm">${escape(previous.label)} → ${escape(current.label)}</p>` : ''}
    ${example ? '<p class="muted text-sm">Prévia didática de um trecho da minuta, sem registro de nova versão.</p>' : ''}
    ${preview}</section>`;
}

function renderSection(state, model, active, guided) {
  const { section, draft, legacy, versions } = model;
  const [current] = versions;
  const modelVersion = versions.at(-1);
  const previous = draft && !legacy?.combined ? versions.find(item => item.label.startsWith('Legado')) : null;
  const focus = section.id === active;
  const own = current !== modelVersion;
  return `<article id="policy-${escape(section.id)}" class="card policy-section" data-policy-section="${escape(section.id)}">
    <details data-policy-panel${focus || (readingMode && !guided) ? ' open' : ''}>
      <summary><span class="policy-section-title"><span class="policy-section-code business-id" data-policy-mark>${escape(section.id)}</span>
        <span class="policy-section-heading" data-policy-mark>${escape(section.title)}</span>${own ? `<span class="policy-section-version">${escape(current.label)}</span>` : ''}</span>
        <span class="policy-section-line">${escape(policySummaryLine(current.content))}</span>
        ${summaryTags(sectionLinks(state, section), section.proposal)}</summary>
      <div class="policy-section-body">
        ${renderText(current, focus)}
        ${current !== modelVersion ? `<details class="policy-archive" data-policy-secondary><summary>Consultar texto de referência ${section.proposal ? 'da proposta' : 'da minuta'} v0.9</summary>${renderText(modelVersion)}</details>` : ''}
        ${previous ? `<details class="policy-archive" data-policy-secondary><summary>Consultar redação legada</summary>${renderText(previous)}</details>` : ''}
        ${legacy?.combined ? '<p class="policy-legacy-link"><a class="link" href="#/policy/legado" data-policy-nav="legado">Consultar Objetivo e abrangência no registro legado</a></p>' : ''}
        ${renderRelations(state, section, focus)}
        ${renderClauseNotes(section)}
        ${guided && focus ? tourComparison(versions) : ''}
        ${renderVersionList(versions, section.id)}
        ${guided ? '' : `<div class="policy-section-actions">${comparisonButton(versions, section.id)}${state.readOnly ? '' :
          `<button type="button" class="btn" data-action="edit-policy-section" data-id="${escape(section.id)}">Editar seção</button>`}</div>`}
      </div>
    </details>
  </article>`;
}

function renderCombinedLegacy(combined, active) {
  if (!combined) return '';
  const { contextId, versions } = combined;
  return `<article class="card policy-section policy-combined" id="policy-legado" data-policy-section="legado" data-policy-combined>
    <details data-policy-panel${active === 'legado' ? ' open' : ''}><summary><span class="policy-section-heading" data-policy-mark>Objetivo e abrangência</span>
      <span class="policy-section-version">Registro legado</span></summary><div class="policy-section-body">
      <p class="muted text-sm">Redação histórica preservada em um único texto.</p>
      ${renderText(versions[0])}${renderVersionList(versions, contextId)}
      <div class="policy-section-actions">${comparisonButton(versions, contextId)}</div></div>
    </details>
  </article>`;
}

export function policyVersionContexts(state) {
  const sections = (state.phase1?.catalog?.policySections ?? []).toSorted((a, b) => a.id.localeCompare(b.id));
  const contexts = sections.map(section => ({ id: section.id, title: section.title, versions: policySectionState(state, section.id).versions }));
  for (const document of (state.documents ?? []).filter(item => item.kind === 'policy' && item.data.section === 0)) {
    contexts.push({ id: 'legacy~' + document.id, title: 'Objetivo e abrangência · registro legado', versions: documentVersions(state, document, true) });
  }
  return contexts.filter(context => context.versions.length > 1);
}

export function renderPolicyView(state, route, { guided = false, about = { toggle: '', panel: '' } } = {}) {
  const sections = (state.phase1?.catalog?.policySections ?? []).toSorted((a, b) => a.id.localeCompare(b.id));
  if (!sections.length) {
    return `<header class="page-head"><h1>Política de Segurança da Informação</h1></header><p class="notice">As seções da minuta estão indisponíveis.</p>`;
  }
  const combinedDocument = (state.documents ?? []).find(item => item.kind === 'policy' && item.data.section === 0);
  const combined = combinedDocument ? { contextId: 'legacy~' + combinedDocument.id, versions: documentVersions(state, combinedDocument, true) } : null;
  const target = sections.find(item => item.id === route.id)?.id ??
    (route.id === 'legado' && combined ? 'legado' : route.id != null && /^\d+$/.test(route.id) ?
      sections.find(item => item.legacyIndex === Number(route.id))?.id : null);
  const active = target ?? sections[0].id;
  const query = route.query?.get('q')?.slice(0, 100) ?? '';
  const historyNote = (state.documents ?? []).some(item => item.kind === 'policy-approval') ?
    '<p class="muted text-sm">Existe um registro histórico de aprovação simulada da política anterior.</p>' : '';
  const versioned = !guided && policyVersionContexts(state).length > 0;
  const tools = `<div class="policy-tools" role="group" aria-label="Ferramentas da política">
    ${versioned ? '<button class="btn small" type="button" data-action="compare-policy-versions">Comparar versões</button><button class="btn small" type="button" data-action="policy-history">Histórico de versões</button>' : ''}
    <button class="btn small" type="button" data-policy-reading aria-pressed="${readingMode}">Modo leitura</button></div>`;
  return `<div class="policy-workspace${readingMode && !guided ? ' policy-reading-mode' : ''}" data-policy-view data-policy-target="${escape(target ?? '')}">
    <header class="page-head policy-title"><div><span class="eyebrow">PROJETO 02 · DIRETRIZES DE SEGURANÇA</span>
      <h1>Política de Segurança da Informação</h1><p class="policy-seal" data-tour-target="policy-title"><span>${seal}</span></p>${historyNote}</div>
      <div class="head-actions">${about.toggle}${projectExportButtons('policy')}</div></header>
    ${about.panel}
    ${guided ? '' : renderPolicyDocument(state)}
    <div class="policy-layout">
      <aside class="card policy-toc" data-tour-target="policy-toc"><h2>Sumário</h2><nav aria-label="Seções da política">${sections.map((item, index) =>
        `${item.proposal && !sections[index - 1]?.proposal ? '<p class="policy-toc-group">Propostas complementares</p>' : ''}<a href="${escape(policySectionHref(item.id, query))}" data-policy-nav="${escape(item.id)}"${item.id === active ? ' aria-current="location"' : ''}><code>${escape(item.id)}</code> <span>${escape(item.title)}</span></a>`).join('')}
        ${combined ? `<a href="${escape(policySectionHref('legado', query))}" data-policy-nav="legado"${active === 'legado' ? ' aria-current="location"' : ''}><span>Objetivo e abrangência · legado</span></a>` : ''}
      </nav></aside>
      <div class="policy-reading">
        <div class="card policy-toolbar" role="search" aria-label="Buscar na política"><div class="policy-search-field"><label for="policy-query">Buscar na política</label>
          <div class="policy-search-input"><input id="policy-query" type="search" placeholder="Rotulagem, autenticação…" maxlength="100" value="${escape(query)}" data-policy-query>
          <button class="btn small" type="button" data-policy-clear${query ? '' : ' hidden'}>Limpar</button></div></div>
          <div class="policy-toolbar-actions"><button class="btn small" type="button" data-policy-expand>Expandir todas</button>${guided ? '' : tools}</div>
          <p class="policy-search-status muted" role="status" data-policy-count>${plural(sections.length, 'seção', 'seções')}</p></div>
        <section class="card card-body empty" data-policy-empty hidden><h2>Nenhum resultado</h2><p>O termo pesquisado não aparece nas seções da política.</p><button type="button" class="btn small" data-policy-clear>Limpar busca</button></section>
        <div class="policy-sections">${sections.map(item => renderSection(state, policySectionState(state, item.id), active, guided)).join('')}
          ${renderCombinedLegacy(combined, active)}</div>
      </div>
    </div>
  </div>`;
}

function markMatches(target, query) {
  for (const mark of target.querySelectorAll('mark[data-policy-match]')) mark.replaceWith(mark.textContent);
  target.normalize();
  if (!query) return;
  const document = target.ownerDocument;
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const html = highlightSearch(node.nodeValue, query);
    if (!html.includes('<mark>')) continue;
    const template = document.createElement('template');
    template.innerHTML = html.replaceAll('<mark>', '<mark data-policy-match>');
    node.replaceWith(template.content);
  }
}

export function installPolicyView(root) {
  const view = () => root.querySelector('[data-policy-view]');
  const panels = container => [...container.querySelectorAll('[data-policy-section]')].filter(item => !item.hidden);
  let pendingFrame = false;

  function setActive(container, id) {
    for (const item of container.querySelectorAll('.policy-toc [data-policy-nav]')) {
      if (item.dataset.policyNav === id) item.setAttribute('aria-current', 'location');
      else item.removeAttribute('aria-current');
    }
  }

  function spy() {
    const container = view();
    if (!container) return;
    const visible = panels(container);
    const marker = Math.min(window.innerHeight * 0.27, 200);
    const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const active = atEnd ? visible.at(-1) : visible.findLast(item => item.getBoundingClientRect().top <= marker) ?? visible[0];
    setActive(container, active?.dataset.policySection);
  }

  function onScroll() {
    if (pendingFrame || !view()) return;
    pendingFrame = true;
    requestAnimationFrame(() => { pendingFrame = false; spy(); });
  }

  function expandLabel(container) {
    const button = container.querySelector('[data-policy-expand]');
    const visible = panels(container);
    const allOpen = visible.every(item => item.querySelector('[data-policy-panel]').open);
    button.disabled = !visible.length;
    button.textContent = allOpen && visible.length ? 'Recolher todas' : 'Expandir todas';
    button.dataset.policyExpand = allOpen ? 'close' : 'open';
  }

  function filter(container, updateURL) {
    const input = container.querySelector('[data-policy-query]');
    const query = input.value.trim();
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const tocItems = new Map([...container.querySelectorAll('.policy-toc [data-policy-nav]')].map(link => [link.dataset.policyNav, link]));
    let count = 0;
    let combined = false;
    for (const item of container.querySelectorAll('[data-policy-section]')) {
      const id = item.dataset.policySection;
      const target = item.querySelector('[data-policy-panel]');
      const toc = tocItems.get(id);
      const markable = [...item.querySelectorAll('[data-policy-mark]')];
      const searchable = normalize(id + ' ' + markable.map(node => node.textContent).join(' '));
      const matches = terms.every(term => searchable.includes(term));
      item.hidden = !matches;
      if (toc) { toc.hidden = !matches; toc.setAttribute('href', policySectionHref(id, query)); }
      if (matches && item.hasAttribute('data-policy-combined')) combined = true;
      else if (matches) count++;
      if (terms.length && matches) target.open = true;
      for (const text of markable) markMatches(text, matches ? query : '');
      if (terms.length && matches) {
        for (const details of item.querySelectorAll('[data-policy-secondary]')) details.open = !!details.querySelector('[data-policy-match]');
      }
    }
    if (!terms.length) {
      for (const details of container.querySelectorAll('[data-policy-before-search]')) {
        details.open = details.dataset.policyBeforeSearch === 'open';
        delete details.dataset.policyBeforeSearch;
      }
    }
    container.querySelector('[data-policy-clear]').hidden = !input.value;
    container.querySelector('[data-policy-empty]').hidden = count > 0 || combined;
    container.querySelector('[data-policy-count]').textContent = query ?
      `${count} ${count === 1 ? 'seção encontrada' : 'seções encontradas'}${combined ? ' · registro legado encontrado' : ''}` : `${count} seções`;
    if (updateURL) {
      const active = container.querySelector('.policy-toc [aria-current="location"]');
      history.replaceState(null, '', policySectionHref(active && !active.hidden ? active.dataset.policyNav : '', query));
    }
    expandLabel(container);
    spy();
  }

  function beginSearch(container) {
    for (const item of container.querySelectorAll('[data-policy-panel], [data-policy-secondary]')) {
      if (item.dataset.policyBeforeSearch == null) item.dataset.policyBeforeSearch = item.open ? 'open' : 'closed';
    }
  }

  function goTo(container, id, focus = false) {
    const target = panels(container).find(item => item.dataset.policySection === id);
    if (!target) return;
    target.querySelector('[data-policy-panel]').open = true;
    target.scrollIntoView({ block: 'start' });
    if (focus) target.querySelector('summary').focus({ preventScroll: true });
    setActive(container, id);
  }

  root.addEventListener('input', event => {
    if (!event.target.matches('[data-policy-query]')) return;
    const container = view();
    if (event.target.value.trim()) beginSearch(container);
    filter(container, true);
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-policy-nav], [data-policy-clear], [data-policy-expand], [data-policy-reading]');
    const container = view();
    if (!button || !container) return;
    if (button.hasAttribute('data-policy-reading')) {
      readingMode = !readingMode;
      container.classList.toggle('policy-reading-mode', readingMode);
      button.setAttribute('aria-pressed', String(readingMode));
      // Entrar abre todas as seções; sair devolve cada seção ao estado anterior.
      for (const item of container.querySelectorAll('[data-policy-panel]')) {
        if (readingMode) { item.dataset.policyBeforeReading = item.open ? 'open' : 'closed'; item.open = true; }
        else if (item.dataset.policyBeforeReading) { item.open = item.dataset.policyBeforeReading === 'open'; delete item.dataset.policyBeforeReading; }
      }
      expandLabel(container);
    } else if (button.hasAttribute('data-policy-clear')) {
      const input = container.querySelector('[data-policy-query]');
      input.value = '';
      filter(container, true);
      input.focus();
    } else if (button.hasAttribute('data-policy-expand')) {
      for (const item of panels(container)) item.querySelector('[data-policy-panel]').open = button.dataset.policyExpand === 'open';
      expandLabel(container);
    } else if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      const id = button.dataset.policyNav;
      const input = container.querySelector('[data-policy-query]');
      if (!panels(container).some(item => item.dataset.policySection === id)) {
        input.value = '';
        filter(container, false);
      }
      const query = input.value.trim();
      const href = policySectionHref(id, query);
      if (location.hash !== href) history.pushState(null, '', href);
      goTo(container, id, true);
    }
  });
  root.addEventListener('toggle', event => {
    const container = view();
    if (container && event.target.matches('[data-policy-panel]')) expandLabel(container);
  }, true);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  return function syncPolicyView({ scroll = true } = {}) {
    const container = view();
    if (!container) return;
    if (container.querySelector('[data-policy-query]').value.trim()) beginSearch(container);
    filter(container, false);
    const target = container.dataset.policyTarget;
    if (scroll && target) requestAnimationFrame(() => { if (view() === container) goTo(container, target); });
  };
}
