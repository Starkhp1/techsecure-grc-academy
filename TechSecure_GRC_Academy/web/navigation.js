const groups = [
  ['VISÃO GERAL', [
    ['Início','inicio','home'], ['Dashboard Geral','dashboard','grid'], ['Minha Jornada','journey','book'],
  ]],
  ['PROJETOS PRÁTICOS', [
    ['Projeto 1 — Matriz de Riscos','matriz','risk',1],
    ['Projeto 2 — Política de Segurança da Informação','policy','file',2],
    ['Projeto 3 — Auditoria ISO 27001','audit','clipboard',3],
    ['Projeto 4 — NIST CSF 2.0','nist','target',4],
  ]],
  ['GESTÃO E RESULTADOS', [
    ['Planos de Tratamento','plans','clipboard'],
    ['Constatações e NCs','audit?view=constatacoes','shield'], ['Planos de Ação','audit?view=acoes','check'],
    ['Indicadores e Relatórios','reports','chart'],
  ]],
  ['ESTUDO E PORTFÓLIO', [
    ['Central de Estudos GRC','estudos','book'], ['Preparação para Entrevistas','entrevistas','users'],
    ['Meu Portfólio GRC','portfolio','briefcase'], ['Configurações','settings','settings'],
  ]],
];

function activeItem(route) {
  if (['risk', 'risks', 'exercise', 'project1'].includes(route.name)) return 'matriz';
  if (route.name === 'audit') {
    if (route.id?.startsWith('AC-') || route.query.get('view') === 'acoes') return 'audit?view=acoes';
    if (/^(NC-|CONST-)/.test(route.id ?? '') || route.query.get('view') === 'constatacoes') return 'audit?view=constatacoes';
  }
  return route.name;
}

export function renderSidebarMenu(state, route, icon, guided = false) {
  const active = activeItem(route);
  const nonconforming = state.phase1?.metrics.audit.nonconforming ?? 0;
  // O selo conta os critérios não conformes; o nome acessível separa NCs formais e constatações.
  const findings = state.phase1?.catalog?.auditFindings ?? [];
  const formal = findings.filter(item => /^NC-/.test(item.id ?? '')).length;
  const countLabel = findings.length ? `: ${formal} ${formal === 1 ? 'não conformidade formal' : 'não conformidades formais'} e ${findings.length - formal} ${findings.length - formal === 1 ? 'constatação' : 'constatações'}` : '';
  return `<nav class="sidebar-menu" aria-label="Menu principal">${groups.map(([group, items]) => {
    // Início só existe no site público e na demonstração; no modo Privado a entrada é o Dashboard.
    const entries = items.filter(([, path]) => (!state.readOnly || isDemoRoute(path.split('?')[0])) &&
      (path !== 'inicio' || state.readOnly) &&
      (!guided || !['journey','estudos','entrevistas'].includes(path)));
    const title = guided && group === 'ESTUDO E PORTFÓLIO' ? 'PORTFÓLIO' : group;
    return `<div class="nav-label">${title}</div>
    ${entries.map(([label, path, image, project]) => `<a class="nav-item${path === active ? ' active' : ''}" href="#/${path}"${project ? ` data-project="${project}"` : ''}
    aria-label="${label}${path === 'audit?view=constatacoes' ? countLabel : ''}" title="${label}${path === 'audit?view=constatacoes' ? countLabel : ''}"${path === active ? ' aria-current="page"' : ''}>${project
      ? `<span class="nav-project-badge" aria-hidden="true">P${project}</span>` : icon(image)}<span>${label}${
      path === 'audit?view=constatacoes' && nonconforming ? `<small class="sidebar-menu-count" aria-hidden="true">${nonconforming}</small>` : ''}</span></a>`).join('')}`;
  }).join('')}</nav>`;
}

import { isDemoRoute } from './demo.js';

