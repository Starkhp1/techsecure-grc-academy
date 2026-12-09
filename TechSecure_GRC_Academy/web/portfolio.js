import { riskRelationGroups } from './risk-relations.js';
import { exportButton, portfolioExcelButton } from './export-ui.js';
import { indexSearchRecords, infoTipAttributes } from './interactions.js';
import { traceGaps, traceSuggestionPreview, traceSuggestions } from '../src/trace-links.mjs';
import { simulationNotice } from './export-data.js';
import { codeNotes } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
export const portfolioProjects = [
  {
    title: 'Matriz de Riscos', href: '#/matriz',
    objective: 'Avaliar a exposição a riscos corporativos e propor tratamentos.',
    method: 'Identificação de cenários, matriz 5×5 de probabilidade e impacto e planejamento dos tratamentos.',
    interview: 'Explique como você identificou ameaças, vulnerabilidades e consequências, avaliou os riscos e propôs estratégias de tratamento.',
    summary: 'A matriz demonstra como cenários são avaliados por probabilidade e impacto e como cada nível de risco orienta o tratamento.',
    links: [['Planos de tratamento', '#/plans']],
  },
  {
    title: 'Política de Segurança da Informação', href: '#/policy',
    objective: 'Reunir diretrizes e responsabilidades para a segurança da informação.',
    method: 'Redação da minuta e vinculação das seções a riscos e controles ISO.',
    interview: 'Mostre como você transformou riscos e requisitos de segurança em diretrizes, responsabilidades e políticas corporativas.',
    summary: 'A minuta demonstra como riscos e controles ISO se traduzem em diretrizes, responsabilidades e regras de segurança da informação.',
    links: [['Ler a minuta', '#/policy/PSI-01']],
  },
  {
    title: 'Auditoria ISO 27001', href: '#/audit',
    objective: 'Avaliar a amostra simulada e propor ações corretivas.',
    method: 'Planejamento, amostragem e comparação entre critérios e evidências hipotéticas.',
    interview: 'Descreva como você confrontou critérios e evidências, registrou não conformidades e propôs ações corretivas para tratar as causas.',
    summary: 'A auditoria demonstra como critérios e evidências sustentam constatações e ações corretivas com responsável e prazo.',
    links: [['Constatações e NCs', '#/audit?view=constatacoes'], ['Ações corretivas', '#/audit?view=acoes'], ['Relatório', '#/audit?view=relatorio']],
  },
  {
    title: 'Avaliação NIST CSF 2.0', href: '#/nist',
    objective: 'Priorizar melhorias a partir da diferença entre o perfil atual e o alvo.',
    method: 'Avaliação didática das práticas, médias por função, análise de lacunas e plano de 90 dias.',
    interview: 'Compare o perfil atual ao perfil-alvo e explique como as lacunas orientaram o plano de evolução da segurança cibernética.',
    summary: 'A avaliação demonstra como as lacunas entre o perfil atual e o alvo orientam um plano de melhorias de 90 dias.',
    links: [['Plano de 90 dias', '#/nist?view=plano']],
  },
];
const traceColumns = [
  ['risk', 'Risco'], ['policy', 'PSI'], ['control', 'Controles ISO'], ['audit', 'Auditoria e constatações'],
  ['nist', 'NIST'], ['action', 'Planos de ação'],
];

function projectLink(item) {
  const page = { policy: 'policy', audit: 'audit', finding: 'audit', nist: 'nist' }[item.type];
  if (item.type === 'action') return `#/${item.record.criterionId ? 'audit' : 'nist'}/${encodeURIComponent(item.id)}`;
  return page ? `#/${page}/${encodeURIComponent(item.id)}` : item.href;
}

function traceItem(item, extra = '') {
  const name = item.type === 'nist' ? [item.record.category, item.title].filter(Boolean).join(' · ') : item.title;
  const source = item.type === 'action' ? (item.record.criterionId ? 'Auditoria' : 'NIST') : '';
  return `<a class="link" href="${escape(projectLink(item))}"><span class="portfolio-trace-id"><code>${escape(item.id)}</code>
    ${source ? `<span class="portfolio-action-origin">${source}</span>` : ''}${extra}</span><span>${escape(name)}</span></a>`;
}

// Célula do mapa: vínculos gravados; no modo Privado, também os sugeridos (com botão de aprovação) e o que viria junto.
function traceCell({ recorded, suggested = [], preview = [], gap = null, approved = new Map(), readOnly = true }) {
  const approvedItem = (item, approval) => `<li class="portfolio-trace-approved">${traceItem(item, '<span class="portfolio-suggestion-tag">Vínculo aprovado</span>')}
    ${readOnly ? '' : `<button type="button" class="btn small" data-action="revoke-trace-link" data-risk="${escape(approval.riskId)}" data-type="${escape(approval.toType)}" data-id="${escape(approval.toId)}">Revogar vínculo</button>`}</li>`;
  const items = [
    ...recorded.map(item => approved.has(`${item.type}~${item.id}`) ? approvedItem(item, approved.get(`${item.type}~${item.id}`)) : `<li>${traceItem(item)}</li>`),
    ...suggested.map(({ item, suggestion }) => `<li class="portfolio-trace-suggested">${traceItem(item, '<span class="portfolio-suggestion-tag">Sugerido</span>')}
      <p class="portfolio-trace-reason">${escape(suggestion.reason)}</p>
      <button type="button" class="btn small" data-action="approve-trace-link" data-risk="${escape(suggestion.fromId)}" data-type="${escape(suggestion.toType)}" data-id="${escape(suggestion.toId)}">Aprovar vínculo</button></li>`),
    ...preview.map(item => `<li class="portfolio-trace-preview">${traceItem(item, '<span class="portfolio-suggestion-tag">Com a aprovação</span>')}</li>`),
  ];
  const note = gap ? `<p class="muted portfolio-trace-gap">${escape(gap)}</p>` : '';
  if (!items.length) return note || '<span class="muted">Sem vínculo cadastrado para este risco.</span>';
  return `<ul>${items.join('')}</ul>${note}`;
}

const suggestionTypes = { 'audit-criterion': 'audit', 'nist-practice': 'nist', action: 'action' };

export function renderPortfolioTraceability(state) {
  const risks = [...(state.risks ?? [])].sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
  if (!risks.length && state.readOnly) return '';
  const records = new Map(indexSearchRecords(state).map(item => [`${item.type}~${item.id}`, item]));
  const record = (type, id) => records.get(`${type}~${id}`);
  let pending = 0;
  const body = risks.map(risk => {
    const groups = Object.fromEntries(riskRelationGroups(state, risk.id).map(({ type, items }) => [type, items]));
    const gaps = traceGaps(state, risk.id);
    const suggestions = state.readOnly ? [] : traceSuggestions(state, risk.id);
    const preview = suggestions.length ? traceSuggestionPreview(state, risk.id, suggestions) : { audit: [], findings: [], practices: [], actions: [] };
    pending += suggestions.length;
    const suggested = column => suggestions.filter(item => suggestionTypes[item.toType] === column)
      .map(suggestion => ({ suggestion, item: record(column, suggestion.toId) })).filter(entry => entry.item);
    const primary = new Set(suggestions.map(item => item.toId));
    const previewed = (type, ids) => ids.filter(id => !primary.has(id)).map(id => record(type, id)).filter(Boolean);
    // Vínculos que vieram de aprovação (eventos vigentes no modo Privado; public-links.json no site público).
    const approved = new Map((state.phase1?.traceApprovals ?? []).filter(item => item.riskId === risk.id)
      .map(item => [`${suggestionTypes[item.toType]}~${item.toId}`, item]));
    const options = { approved, readOnly: Boolean(state.readOnly) };
    const cells = {
      policy: traceCell({ ...options, recorded: groups.policy }),
      control: traceCell({ ...options, recorded: groups.control }),
      audit: traceCell({ ...options, recorded: [...groups.audit, ...groups.finding], suggested: suggested('audit'),
        preview: [...previewed('audit', preview.audit), ...previewed('finding', preview.findings)], gap: suggestions.some(item => item.toType === 'audit-criterion') || preview.findings.length ? null : gaps.audit ?? gaps.findings }),
      nist: traceCell({ ...options, recorded: groups.nist, suggested: suggested('nist'), preview: previewed('nist', preview.practices),
        gap: suggestions.some(item => item.toType === 'nist-practice') || preview.practices.length ? null : gaps.practices }),
      action: traceCell({ ...options, recorded: groups.action, suggested: suggested('action'), preview: previewed('action', preview.actions),
        gap: suggestions.some(item => item.toType === 'action') || preview.actions.length ? null : gaps.actions }),
    };
    const riskId = `portfolio-trace-${risk.id}`;
    return `<tr role="row" data-portfolio-chain="${escape(risk.id)}" data-tour-target="trace-${escape(risk.id)}"><th id="${escape(riskId)}" role="rowheader" scope="row">
      <a class="link" href="#/risk/${encodeURIComponent(risk.id)}" ${infoTipAttributes({ title: risk.id, short: risk.name })}>
      <code>${escape(risk.id)}</code><span class="portfolio-risk-title">${escape(risk.name)}</span></a></th>
      ${traceColumns.slice(1).map(([key, label]) => `<td role="cell" headers="${escape(riskId)} portfolio-column-${key}">
      <span class="portfolio-trace-label" aria-hidden="true">${label}</span>${cells[key]}</td>`).join('')}</tr>`;
  }).join('');
  const intro = state.readOnly
    ? 'Cada linha liga um risco à PSI, aos controles ISO, à auditoria, ao NIST e aos planos de ação registrados. Quando falta um elo, a célula explica o motivo.'
    : `Cada linha liga um risco à PSI, aos controles ISO, à auditoria, ao NIST e aos planos de ação registrados. ${pending
      ? `Itens marcados como Sugerido completam a cadeia pelo tema e pelo controle (${pending === 1 ? '1 sugestão' : `${pending} sugestões`}): só passam a valer depois de aprovados, e a aprovação fica no histórico do risco.`
      : 'Não há vínculos sugeridos pendentes.'}`;
  return `<section class="card portfolio-trace"><div class="card-head"><h2 id="portfolio-trace-title">Mapa de rastreabilidade</h2></div>
    ${risks.length ? `<div class="card-body portfolio-trace-intro"><p class="muted">${escape(intro)}</p></div>
    <div class="table-wrap" role="region" aria-label="Cadeias de rastreabilidade por risco" tabindex="0"><table role="table" aria-labelledby="portfolio-trace-title">
    <colgroup>${traceColumns.map(([key]) => `<col class="portfolio-column-${key}">`).join('')}</colgroup>
    <thead role="rowgroup"><tr role="row">${traceColumns.map(([key, label]) => `<th id="portfolio-column-${key}" role="columnheader" scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup">${body}</tbody></table></div>` : '<div class="card-body"><p>As cadeias aparecem quando há riscos cadastrados.</p><a class="link" href="#/matriz">Consultar riscos corporativos</a></div>'}</section>`;
}

function projectCards(state) {
  const report = state.documents.some(item => item.kind === 'project1-final');
  return `<section class="study-stack" aria-labelledby="portfolio-projects"><h2 id="portfolio-projects">Os quatro projetos</h2>
    <div class="study-card-grid">${portfolioProjects.map((project, index) => `<article class="card card-body portfolio-project">
    <h3><a href="${project.href}" class="link"><span class="business-id">Projeto ${index + 1}</span> · ${project.title}</a></h3>
    <p>${project.objective}</p><p class="muted">${project.method}</p><ul class="study-links">
    ${[...project.links, ...(index === 0 && report ? [['Relatório final', '#/project1']] : [])].map(([label, target]) =>
      `<li><a class="link" href="${target}">${label}</a></li>`).join('')}</ul></article>`).join('')}</div></section>`;
}

function editPortfolio(document, profile, { field, icon }) {
  const data = document?.data ?? {};
  return `<details class="card card-body portfolio-editor"><summary>Editar apresentação, metodologias e reflexões</summary>
    <form data-form="portfolio" data-id="${escape(document?.id)}" data-version="${document?.version ?? 0}">
    ${field('Apresentação do portfólio','presentation',data.presentation ?? profile.presentation ?? '')}
    ${field('Conhecimentos desenvolvidos','knowledge',data.knowledge ?? '')}
    ${field('Metodologias utilizadas','methodologies',data.methodologies ?? '')}
    ${field('Conclusões','conclusions',data.conclusions ?? '')}
    ${field('Lições aprendidas','lessons',data.lessons ?? profile.lessons ?? '')}
    <button class="btn primary" type="submit">${icon('save')} Salvar versão</button></form></details>`;
}

function sharePanel(publicPortfolio, { btn, icon, status }) {
  return `<section class="card"><div class="card-head"><h2>Visualização sem login</h2>${status(publicPortfolio ? 'Ativada' : 'Desativada', publicPortfolio ? 'teal' : 'unknown')}</div>
    <div class="card-body"><p class="muted text-sm">Ative um link local revogável para o catálogo simulado.</p>
    ${publicPortfolio ? `<div class="notice spaced"><a class="link" target="_blank" rel="noopener" href="/share/${encodeURIComponent(publicPortfolio.token)}">Abrir link da demonstração</a></div>
    <div class="row wrap spaced">${btn('Renovar link','publish')}${btn('Revogar link','unpublish','','danger')}</div>` :
      `<div class="spaced">${btn(icon('eye')+' Ativar link revogável','publish')}</div>`}</div></section>`;
}

function projectNarrative(presentationMode) {
  return `<section class="card card-body portfolio-interview"><h2>${presentationMode ? 'Resumo do projeto' : 'Como apresentar este projeto em uma entrevista'}</h2>
    <div class="portfolio-interview-grid">${portfolioProjects.map((project, index) => `<div><h3><a class="link" href="${project.href}">Projeto ${index + 1} · ${project.title}</a></h3>
      <p>${presentationMode ? project.summary : project.interview}</p></div>`).join('')}</div>
    ${presentationMode ? '' : '<a class="link" href="#/entrevistas?modo=simulada">Praticar na entrevista simulada</a>'}</section>`;
}

function reflections(state, saved, profile, { status, btn }, presentationMode) {
  const model = state.phase1?.catalog.portfolioReflections?.[0];
  const sections = [
    ['Conclusões', saved.conclusions, model?.conclusions],
    ['Lições aprendidas', saved.lessons?.trim() || profile.lessons, model?.lessons],
  ];
  const content = sections.map(([title, authored, reference]) => {
    if (authored?.trim()) return `<div><h2>${title}</h2><p class="portfolio-copy">${escape(authored)}</p></div>`;
    if (reference?.length) return `<div><div class="portfolio-reflection-title"><h2>${title}</h2>${status(model.origin, 'blue')}</div>
      <ul class="portfolio-reflection-list">${reference.map(line => `<li>${escape(line)}</li>`).join('')}</ul></div>`;
    return presentationMode ? '' : `<div><h2>${title}</h2><p>As reflexões da simulação podem ser registradas na edição do portfólio.</p>
      ${btn('Abrir editor do portfólio', 'open-portfolio-editor', '', 'small')}</div>`;
  }).join('');
  return content ? `<section class="card card-body portfolio-overview">${content}</section>` : '';
}

export function renderPortfolio(state, helpers, { guided = false, noticeInLayout = false } = {}) {
  const { heading, btn, icon, matrix } = helpers;
  const presentationMode = state.readOnly || guided;
  const document = presentationMode ? null : state.documents.find(item => item.kind === 'portfolio');
  const profile = presentationMode ? {} : state.settings.profile;
  const saved = document?.data ?? {};
  const presentation = saved.presentation || profile.presentation;
  return heading('PORTFÓLIO', 'Meu Portfólio GRC', presentationMode ? 'Quatro projetos da empresa fictícia TechSecure.' : `${profile.name || state.user.name} · Portfólio educacional de GRC`,
    (presentationMode ? '' : '<a class="btn" href="/demo">Modo Demonstração</a>') +
    btn(icon('eye')+' Prévia','preview-report','data-kind="portfolio"') +
    `<div class="row wrap" data-tour-target="portfolio-exports">${portfolioExcelButton()}${exportButton('portfolio',guided ? 'Exportar PDF' : 'Exportar portfólio')}</div>`) +
    `<div class="study-stack portfolio-page">${noticeInLayout?'':`<p class="notice portfolio-origin" data-tour-target="portfolio-seal">${escape(simulationNotice)}</p>`}
    <section class="card card-body portfolio-overview"><div><h2>Apresentação do portfólio</h2>
    ${presentation ? `<p class="portfolio-copy">${escape(presentation)}</p>` : '<p>Portfólio de aprendizagem em governança, riscos e compliance, com entregas dos quatro projetos da TechSecure.</p>'}
    </div><div><h2>Contexto da TechSecure</h2><p>Empresa fictícia de tecnologia, com cerca de 250 colaboradores e sistemas que tratam informações internas e de clientes. A simulação cobre acessos, dados pessoais, continuidade, fornecedores e resposta a incidentes.</p></div>
    <div><h2>Metodologias e conhecimentos</h2><p>Matriz 5×5, PSI vinculada a riscos e controles ISO, auditoria baseada em evidências e análise de lacunas NIST CSF 2.0.</p>
    ${saved.methodologies ? `<p class="portfolio-copy">${escape(saved.methodologies)}</p>${codeNotes(saved.methodologies).map(note => `<p class="muted text-sm">${escape(note)}</p>`).join('')}` : ''}${saved.knowledge ? `<p class="portfolio-copy">${escape(saved.knowledge)}</p>` : ''}
    <a class="link" href="#/dashboard">Ver indicadores no Dashboard Geral</a></div></section>
    ${projectCards(state)}
    ${matrix ? `<section class="card portfolio-risk-matrix"><div class="card-head"><h2>Matriz de riscos 5×5</h2></div>
      <div class="card-body">${matrix()}</div></section>` : ''}
    ${renderPortfolioTraceability(state)}
    ${guided ? '' : projectNarrative(presentationMode)}${reflections(state, saved, profile, helpers, presentationMode)}
    ${presentationMode ? '' : editPortfolio(document, profile, helpers)+sharePanel(state.publicPortfolio, helpers)}</div>`;
}
