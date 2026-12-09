// Miolo documental da PSI (Fase 4): controle documental, definições, documentos relacionados, RACI, exceções e
// sanções, fluxo de aprovação e cobertura. O conteúdo vem do catálogo de referência; as datas vêm das versões
// salvas. Nada aqui grava dados nem muda situações: a formalização depende da ação AC-AUD-01.
import { infoTipAttributes, interactionRecordHref } from './interactions.js';
import { plural } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const day = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' });

function lastRevision(state) {
  const dates = [
    ...(state.documents ?? []).filter(item => item.kind === 'policy-section').map(item => item.updatedAt),
    ...(state.versions ?? []).filter(item => (state.documents ?? []).some(document => document.id === item.documentId && document.kind === 'policy-section'))
      .map(item => item.createdAt),
  ].map(value => new Date(value)).filter(date => !Number.isNaN(date.getTime()));
  return dates.length ? new Date(Math.max(...dates)) : null;
}

export function policyCounts(state) {
  const sections = state.phase1?.catalog?.policySections ?? [];
  const proposed = sections.filter(section => section.proposal).length;
  return { total: sections.length, original: sections.length - proposed, proposed };
}

export function policySectionCountText(state) {
  const { total, original, proposed } = policyCounts(state);
  return proposed ? `${plural(total, 'seção', 'seções')} (${original} ${original === 1 ? 'original' : 'originais'} e ${proposed} ${proposed === 1 ? 'proposta complementar' : 'propostas complementares'})`
    : plural(total, 'seção', 'seções');
}

// Riscos e controles ISO que ainda não têm seção da PSI ligada.
export function policyCoverage(state) {
  const links = state.phase1?.links ?? [];
  const covered = (type, id) => type === 'risk'
    ? links.some(link => link.fromType === 'risk' && link.fromId === id && link.toType === 'policy')
    : links.some(link => link.fromType === 'policy' && link.toType === 'control' && link.toId === id);
  const sectionsOf = (type, id) => type === 'risk'
    ? links.filter(link => link.fromType === 'risk' && link.fromId === id && link.toType === 'policy').map(link => link.toId)
    : links.filter(link => link.fromType === 'policy' && link.toType === 'control' && link.toId === id).map(link => link.fromId);
  const risks = (state.risks ?? []).map(risk => ({ id: risk.id, name: risk.name, sections: [...new Set(sectionsOf('risk', risk.id))].sort() }));
  const controls = (state.phase1?.catalog?.isoControls ?? []).map(control => ({ id: control.id, name: control.title, sections: [...new Set(sectionsOf('control', control.id))].sort() }));
  return {
    risks, controls,
    uncoveredRisks: risks.filter(item => !covered('risk', item.id)),
    uncoveredControls: controls.filter(item => !covered('control', item.id)),
  };
}

const sectionLinks = ids => ids.map(id => `<a class="link business-id" href="#/policy/${encodeURIComponent(id)}">${escape(id)}</a>`).join(', ');

function controlBlock(state, document) {
  const { control } = document;
  const last = lastRevision(state);
  const next = last ? new Date(last.getFullYear(), last.getMonth() + control.reviewCycleMonths, last.getDate()) : null;
  const action = (state.phase1?.catalog?.auditActions ?? []).find(item => item.id === control.formalizationActionId);
  const rows = [
    ['Documento', control.title], ['Versão', control.version], ['Status', control.status],
    ['Responsável pelo documento', control.owner], ['Aprovador', control.approver],
    ['Última revisão', last ? `${day.format(last)} (última versão salva de uma seção)` : 'Sem revisão registrada'],
    ['Próxima revisão', next ? `${day.format(next)} (ciclo proposto de ${control.reviewCycleMonths} meses)` : `Definida a partir da aprovação (ciclo proposto de ${control.reviewCycleMonths} meses)`],
    ['Seções', policySectionCountText(state)],
  ];
  return `<dl class="policy-control-grid">${rows.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}
    <div><dt>Formalização</dt><dd>${action ? `<a class="link business-id" href="${escape('#/audit/' + encodeURIComponent(action.id))}">${escape(action.id)}</a> · ${escape(action.title)} · <span class="pill pending">${escape(action.status)}</span>`
      : 'Ação de formalização não cadastrada'}</dd></div></dl>`;
}

function definitions(state, list) {
  const glossary = state.phase1?.catalog?.glossary ?? [];
  return `<dl class="policy-definitions">${list.map(([term, text, glossaryId]) => {
    const concept = glossaryId && glossary.find(item => item.id === glossaryId);
    const label = concept ? `<a class="link" href="${escape(interactionRecordHref('glossary', concept.id))}" ${infoTipAttributes({ glossaryId: concept.id })}>${escape(term)}</a>` : escape(term);
    return `<div><dt>${label}</dt><dd>${escape(text)}</dd></div>`;
  }).join('')}</dl>`;
}

function relatedDocuments(list) {
  return `<div class="table-wrap"><table><thead><tr><th scope="col">Documento derivado</th><th scope="col">Seções de origem</th><th scope="col">Situação</th></tr></thead>
    <tbody>${list.map(item => `<tr><td>${escape(item.title)}</td><td>${sectionLinks(item.sectionIds)}</td><td><span class="pill pending">${escape(item.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function raciTable({ roles, activities, legend }) {
  return `<p class="muted text-sm">${escape(legend)}</p><div class="table-wrap"><table class="policy-raci"><thead><tr><th scope="col">Atividade</th>${roles.map(role => `<th scope="col">${escape(role)}</th>`).join('')}</tr></thead>
    <tbody>${activities.map(([activity, marks]) => `<tr><th scope="row">${escape(activity)}</th>${marks.map(mark => `<td>${escape(mark)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function approvalFlow(state, document) {
  const action = (state.phase1?.catalog?.auditActions ?? []).find(item => item.id === document.control.formalizationActionId);
  return `<ol class="policy-flow">${document.approvalFlow.map(({ step, status }) => `<li><strong>${escape(step)}</strong><span class="pill pending">${escape(status)}</span></li>`).join('')}</ol>
    <p class="muted text-sm">As etapas seguem pendentes até a formalização da política${action ? `, acompanhada pela ação <a class="link business-id" href="${escape('#/audit/' + encodeURIComponent(action.id))}">${escape(action.id)}</a> (situação atual: ${escape(action.status)})` : ''}.</p>`;
}

function coverage(state) {
  const { risks, controls, uncoveredRisks, uncoveredControls } = policyCoverage(state);
  const summary = (label, uncovered, total, noun) => uncovered.length
    ? `<p><strong>${plural(uncovered.length, noun.one, noun.many)} sem seção da PSI:</strong> ${uncovered.map(item => `<span class="business-id">${escape(item.id)}</span>`).join(', ')}.</p>`
    : `<p>${escape(label)}: todos os ${total} têm ao menos uma seção da PSI.</p>`;
  const table = (title, rows) => `<div class="table-wrap"><table><thead><tr><th scope="col">${title}</th><th scope="col">Seções da PSI</th></tr></thead>
    <tbody>${rows.map(item => `<tr><td><span class="business-id">${escape(item.id)}</span> · ${escape(item.name)}</td><td>${item.sections.length ? sectionLinks(item.sections) : '<span class="muted">Sem seção ligada</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  return `${summary('Riscos', uncoveredRisks, risks.length, { one: 'risco', many: 'riscos' })}
    ${summary('Controles ISO do catálogo', uncoveredControls, controls.length, { one: 'controle ISO', many: 'controles ISO' })}
    <div class="policy-coverage">${table('Risco', risks)}${table('Controle ISO', controls)}</div>`;
}

export function renderPolicyDocument(state) {
  const document = state.phase1?.policyDocument;
  if (!document) return '';
  const part = (id, title, html) => `<details class="policy-document-part" data-policy-document="${id}"><summary>${escape(title)}</summary><div>${html}</div></details>`;
  return `<section class="card policy-document" aria-labelledby="policy-document-title"><div class="card-head"><h2 id="policy-document-title">Controle documental</h2>
    <span class="pill blue">Conteúdo de referência</span></div><div class="card-body">
    ${controlBlock(state, document)}
    <div class="policy-document-parts">
    ${part('definicoes', 'Definições', definitions(state, document.definitions))}
    ${part('documentos', 'Documentos relacionados', relatedDocuments(document.relatedDocuments))}
    ${part('raci', 'Matriz de responsabilidades (RACI)', raciTable(document.raci))}
    ${part('excecoes', 'Exceções e sanções', `<h3>Exceções</h3><ul>${document.exceptions.map(item => `<li>${escape(item)}</li>`).join('')}</ul>
      <h3>Sanções</h3><ul>${document.sanctions.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`)}
    ${part('aprovacao', 'Fluxo de aprovação', approvalFlow(state, document))}
    ${part('cobertura', 'Cobertura da política', coverage(state))}
    </div></div></section>`;
}

// Indicador sugerido e critério de auditoria das cláusulas que têm esses campos.
export function renderClauseNotes(section) {
  const notes = section.clauseNotes ?? [];
  if (!notes.length) return '';
  return `<div class="policy-clause-notes"><h3>Indicadores e critérios das cláusulas</h3><div class="table-wrap"><table>
    <thead><tr><th scope="col">Cláusula</th><th scope="col">Indicador sugerido</th><th scope="col">Critério de auditoria relacionado</th></tr></thead>
    <tbody>${notes.map(note => `<tr><td><span class="business-id">${escape(note.clause)}</span></td>
      <td><button type="button" class="pill pill-tip ${note.kind === 'KRI' ? 'high' : 'blue'}" ${infoTipAttributes({ glossaryId: note.kind === 'KRI' ? 'kri' : 'kpi' })}>${escape(note.kind)}</button> ${escape(note.indicator)}</td>
      <td>${note.criterionId ? `<a class="link business-id" href="#/audit/${encodeURIComponent(note.criterionId)}">${escape(note.criterionId)}</a>` : '<span class="muted">Sem critério na auditoria simulada</span>'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
