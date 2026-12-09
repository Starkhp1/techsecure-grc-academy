import { auditCategories } from '../src/grc-calculations.mjs';
import { renderActionEvolution, renderCountBars, renderWeeklyIndicators } from './charts.js';
import { gridFilterHref, rowsToCsv } from './data-grid.js';
import { infoTipAttributes, infoTipButton } from './interactions.js';
import { nistFunctionLabel } from './nist-labels.js';
import { conformityText, plural, pluralWord } from './text-format.js';
import { overduePlans } from './plan-deadlines.js';
import { overdueActions } from './audit-rules.js';
import { divergentActionWarnings, traceSuggestions } from '../src/trace-links.mjs';
import { coherenceAlerts } from './coherence-notes.js';
import { changeEntities, groupChanges } from './change-groups.js';
import { riskMatrixPosition } from './risk-matrix.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const treatmentStates = [['pending','Pendente','pending'], ['inProgress','Em andamento','progress'], ['completed','Concluído','closed']];
const auditStates = [['conforming','Conforme','closed'], ['nonconforming','Não conforme','critical'],
  ['notEvaluated','Não avaliado','pending'], ['notApplicable','Não aplicável','neutral']];
const actionTime = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', timeStyle: 'short' });
const href = (space, id) => `#/${space}/${encodeURIComponent(id)}`;
const projectCards = [
  ['project1','Matriz de riscos','Identificação, avaliação e tratamento de riscos corporativos.','matriz','risk'],
  ['policy','Política de segurança','Diretrizes e responsabilidades de segurança da informação.','policy','file'],
  ['audit','Auditoria ISO 27001','Planejamento, evidências e constatações simuladas.','audit','clipboard'],
  ['nist','Avaliação NIST CSF 2.0','Perfil atual, perfil-alvo e plano de melhorias.','nist','target'],
];
const contentHelp = 'Indica que os materiais previstos do projeto estão preenchidos. Disponibilidade, estudo e verificação de controles são informações distintas.';
const studyHelp = 'Proporção de conceitos, atividades e perguntas vinculados ao projeto que foram marcados como estudados. É uma marcação de estudo, sem nota ou avaliação.';
const actionsHelp = 'Mostra as ações vinculadas por situação registrada no plano. Encerramento de uma ação e verificação da evidência são registros distintos.';

export function renderPortfolioProgress(state, presentation = false) {
  const {withContent,count,study} = state.dashboard.projects;
  const showStudy = !state.readOnly && !presentation && study;
  const help = showStudy
    ? 'Conteúdo elaborado indica que o material do projeto está disponível. Seu estudo mostra o que você marcou como estudado. Não é nota nem avaliação.'
    : 'Conteúdo elaborado indica que o material do projeto está disponível.';
  // Nas telas públicas o texto fica impessoal: o visitante não tem portfólio próprio na página.
  const label = state.readOnly || presentation ? 'Portfólio' : 'Seu portfólio';
  return `<div class="sidebar-bottom sidebar-portfolio" data-portfolio-progress>
    ${infoTipButton(label,{title:label,short:help})}
    <p>Conteúdo: <strong>${withContent} de ${count} ${pluralWord(count, 'projeto elaborado', 'projetos elaborados')}</strong></p>
    ${showStudy ? `<p>Seu estudo: <strong>${study.percent.toLocaleString('pt-BR')}%</strong></p>` : ''}</div>`;
}

// focus: 'indicators' (Dashboard: conteúdo e ações), 'study' (Minha Jornada: conteúdo e estudo) ou 'all'.
export function renderProjectCards(state, icon, presentation = false, focus = 'all') {
  const items = new Map(state.dashboard.projects.items.map(item=>[item.id,item]));
  return projectCards.map(([id,title,description,path,iconName],index)=>{
    const {elaborated,study,actions,historicalValidation} = items.get(id);
    const showStudy = !state.readOnly && !presentation && study && focus !== 'indicators';
    const showActions = focus !== 'study';
    return `<article class="card project-card" data-project-progress="${id}">
      <header class="project-card-heading"><span class="project-icon">${icon(iconName)}</span>
        <div><span class="eyebrow">Projeto ${index+1}</span><h3><a class="project-card-link" href="#/${path}">${title}</a></h3></div>
      </header><p>${description}</p>
      <dl class="project-indicators">
        <div><dt>${infoTipButton('Conteúdo elaborado',{title:'Conteúdo elaborado',short:contentHelp})}</dt>
          <dd><span class="pill ${elaborated?'teal':'unknown'}">${elaborated?'Elaborado':'Em elaboração'}</span></dd></div>
        ${showStudy ? `<div><dt>${infoTipButton('Estudado por você',{title:'Estudado por você',short:studyHelp})}</dt>
          <dd data-project-study><strong>${study.percent.toLocaleString('pt-BR')}%</strong><small>${study.studied} de ${plural(study.materialCount, 'item', 'itens')}</small></dd></div>` : ''}
        ${showActions ? `<div><dt>${infoTipButton('Ações pendentes',{title:'Ações no plano',short:actionsHelp})}</dt>
          <dd><strong>${actions.pending}</strong></dd>
          <dd class="project-action-breakdown"><ul>
            <li>Ações em andamento <strong>${actions.inProgress}</strong></li>
            <li>Ações concluídas mediante registro <strong>${actions.completed}</strong></li>
            ${actions.verified ? `<li><span class="pill teal">Evidência verificada</span> <strong>${actions.verified}</strong></li>` : ''}
          </ul></dd></div>` : ''}
      </dl>
      ${historicalValidation && !presentation && !state.readOnly && focus !== 'indicators'
        ? `<div class="project-validation">${infoTipButton('Validação anterior registrada',{
          title:'Validação anterior registrada',
          short:'Registro educacional importado da versão anterior da Academy. É uma referência histórica, independente do estudo marcado e da verificação de controles.',
        },'pill unknown')}</div>` : ''}
    </article>`;
  }).join('');
}

function chartCard(id, title, html, description = '') {
  return `<section class="card dashboard-chart" data-dashboard-chart="${id}"${id === 'Matriz_de_riscos' ? ' data-tour-target="dashboard-matrix"' : ''}><div class="card-head"><h2>${title}</h2>
    ${id!=='Matriz_de_riscos' && html.includes('<table>') ? '<button type="button" class="btn small" data-action="download-dashboard-chart">Baixar dados</button>' : ''}
    </div><div class="card-body">${description ? `<p class="dashboard-chart-context muted">${description}</p>` : ''}${html}</div></section>`;
}

// Modo Privado: as pendências que pedem ação agora, cada uma com o link para a lista já filtrada.
// Só leitura dos dados exibidos; nada é gravado nem recalculado.
// Riscos com plano concluído e sem avaliação residual registrada depois da conclusão (MELHORIAS 3.6).
// A pendência é calculada: nada é gravado, e ela some quando a avaliação manual é registrada.
export function residualReviews(state) {
  const risks = new Map((state.risks ?? []).map(risk => [risk.id, risk]));
  const pending = new Map();
  for (const plan of state.plans ?? []) {
    const risk = risks.get(plan.riskId);
    if (plan.status !== 'Concluído' || !risk) continue;
    const assessed = Date.parse(risk.residualAssessment?.assessedAt ?? '');
    const concluded = Date.parse(plan.updatedAt ?? '');
    if (Number.isNaN(assessed) || (!Number.isNaN(concluded) && assessed < concluded)) pending.set(risk.id, risk);
  }
  return [...pending.values()].sort((a, b) => String(a.id).localeCompare(String(b.id), 'pt-BR', { numeric: true }));
}

export function todoItems(state) {
  const overdue = overduePlans(state.plans ?? []);
  const lateActions = overdueActions(state);
  const reviews = residualReviews(state);
  const reviewIds = new Set(reviews.map(risk => risk.id));
  const evaluated = new Set((state.evaluations ?? []).map(item => item.attemptId));
  const waiting = (state.attempts ?? []).filter(attempt => !evaluated.has(attempt.id));
  const withoutResidual = (state.risks ?? []).filter(risk => !reviewIds.has(risk.id) && riskMatrixPosition(risk) && !riskMatrixPosition(risk, 'residual'));
  const withoutPriority = (state.phase1?.catalog?.auditFindings ?? []).filter(finding => !String(finding.priority ?? '').trim());
  const ids = list => list.slice(0, 3).map(item => item.id).filter(Boolean);
  const divergent = divergentActionWarnings(state);
  const suggestions = (state.risks ?? []).flatMap(risk => traceSuggestions(state, risk.id));
  const unexplained = coherenceAlerts(state).filter(alert => !alert.explained);
  const relatedHref = item => item.kind === 'plan' ? `#/risk/${encodeURIComponent(item.riskId)}`
    : `#/${/^AC-/.test(item.id) ? 'audit' : 'nist'}/${encodeURIComponent(item.id)}`;
  return [
    { key: 'overdue', count: overdue.length, label: plural(overdue.length, 'plano de tratamento com prazo vencido', 'planos de tratamento com prazo vencido'),
      detail: 'Prazo anterior a hoje e situação diferente de Concluído.', ids: [...new Set(overdue.map(plan => plan.riskId || plan.id))].slice(0, 3),
      href: gridFilterHref('#/plans', 'tratamento', { deadlineState: 'Atrasado' }), cta: 'Ver planos atrasados' },
    { key: 'actions', count: lateActions.length, label: plural(lateActions.length, 'ação corretiva com prazo vencido', 'ações corretivas com prazo vencido'),
      detail: 'Data-limite (data da auditoria + prazo em dias) anterior a hoje e ação não concluída.', ids: ids(lateActions),
      href: gridFilterHref('#/audit?view=acoes', 'acoes', { deadlineState: 'Atrasado' }), cta: 'Ver ações atrasadas' },
    { key: 'related', count: divergent.length, label: plural(divergent.length, 'ação relacionada com situações diferentes', 'ações relacionadas com situações diferentes'),
      detail: 'A mesma ação aparece em mais de um projeto, e os status não são sincronizados. Atualize cada registro no seu projeto.',
      ids: [...new Set(divergent.map(item => item.kind === 'plan' ? item.riskId : item.id))].slice(0, 3),
      href: divergent[0] ? relatedHref(divergent[0]) : '#/audit?view=acoes', cta: 'Ver ações relacionadas' },
    { key: 'reassess', count: reviews.length,
      label: reviews.length === 1 ? `Reavaliar residual do ${reviews[0].id}` : plural(reviews.length, 'risco com plano concluído para reavaliar o residual', 'riscos com plano concluído para reavaliar o residual'),
      detail: 'O plano de tratamento foi concluído e o risco residual ainda não foi avaliado depois disso.', ids: ids(reviews),
      href: reviews.length === 1 ? `#/risk/${encodeURIComponent(reviews[0].id)}` : '#/matriz?mode=residual', cta: 'Avaliar o residual' },
    { key: 'waiting', count: waiting.length, label: plural(waiting.length, 'tentativa aguardando correção', 'tentativas aguardando correção'),
      detail: 'Respostas enviadas que ainda não têm parecer registrado.', ids: [...new Set(waiting.map(item => item.riskId))].slice(0, 3),
      href: '#/history', cta: 'Ver tentativas' },
    { key: 'residual', count: withoutResidual.length, label: plural(withoutResidual.length, 'risco sem avaliação residual', 'riscos sem avaliação residual'),
      detail: 'Riscos com posição inerente na matriz e sem posição depois do tratamento.', ids: ids(withoutResidual),
      href: '#/matriz?mode=residual', cta: 'Abrir a matriz residual' },
    { key: 'trace', count: suggestions.length, label: plural(suggestions.length, 'vínculo sugerido aguardando aprovação', 'vínculos sugeridos aguardando aprovação'),
      detail: 'Sugestões para completar a rastreabilidade pelo tema e pelo controle. Nada é gravado sem aprovação.',
      ids: [...new Set(suggestions.map(item => item.fromId))].slice(0, 3), href: '#/portfolio', cta: 'Abrir o mapa' },
    { key: 'coherence', count: unexplained.length, label: plural(unexplained.length, 'possível inconsistência entre projetos', 'possíveis inconsistências entre projetos'),
      detail: 'Critério Conforme com risco ligado em nível Alto ou Crítico, ou com prática NIST em nível inicial, sem explicação registrada.',
      ids: unexplained.slice(0, 3).map(alert => alert.criterion), href: unexplained[0] ? `#/audit/${encodeURIComponent(unexplained[0].criterion)}` : '#/audit', cta: 'Ver critério' },
    { key: 'priority', count: withoutPriority.length, label: plural(withoutPriority.length, 'constatação sem prioridade', 'constatações sem prioridade'),
      detail: 'Constatações sem prioridade gravada. A tabela sugere uma pelo risco vinculado; registre-a para que conte na postura.', ids: ids(withoutPriority),
      href: '#/audit?view=constatacoes', cta: 'Ver constatações' },
  ];
}

function todoNow(state) {
  const items = todoItems(state);
  const open = items.filter(item => item.count);
  const body = open.length
    ? `<ul class="dashboard-todo-list">${open.map(item => `<li data-todo="${item.key}"><div><strong>${escape(item.label)}</strong>
      <p class="muted">${escape(item.detail)}${item.ids.length ? ` Primeiros: ${item.ids.map(id => `<span class="business-id">${escape(id)}</span>`).join(', ')}.` : ''}</p></div>
      <a class="btn small" href="${escape(item.href)}">${escape(item.cta)}</a></li>`).join('')}</ul>`
    : '<p class="muted">Sem pendências nos pontos acompanhados: planos e ações corretivas atrasados, ações relacionadas com situações diferentes, residual a reavaliar após plano concluído, tentativas sem correção, riscos sem avaliação residual, vínculos sugeridos, possíveis inconsistências e constatações sem prioridade.</p>';
  return `<section class="card dashboard-todo" data-dashboard-todo aria-labelledby="dashboard-todo"><div class="card-head"><h2 id="dashboard-todo">O que fazer agora</h2>
    ${open.length ? `<span class="muted tiny">${plural(open.reduce((sum, item) => sum + item.count, 0), 'pendência', 'pendências')}</span>` : ''}</div>
    <div class="card-body">${body}</div></section>`;
}

function posture(state) {
  const { risks, urgentFinding } = state.dashboard.posture;
  const metrics = state.phase1?.metrics.nist;
  const gap = metrics?.functions.find(fn => fn.code === metrics.largestGap);
  const gapName = gap && nistFunctionLabel(gap.code);
  const translation = gap && state.meta?.nistFunctions?.find(([code]) => code === gap.code)?.[1];
  const exposureTip = infoTipButton('Maiores exposições', { title: 'Maiores exposições',
    short: 'Até três riscos ordenados pelo nível inerente registrado.',
    description: 'Em empates, vêm primeiro os riscos associados a constatações com maior prioridade, depois os que têm os dois fatores informados e, por último, a ordem dos IDs.',
  }, 'term-tip');
  const urgencyTip = infoTipButton('Não conformidade mais urgente', { title: 'Não conformidade mais urgente',
    short: 'Prioridade da constatação, seguida do menor prazo registrado em caso de empate.',
    description: 'Só entram constatações com resultado atual Não conforme no checklist. O encerramento de uma ação não muda o resultado da auditoria.',
  }, 'term-tip');
  return `<section class="card dashboard-posture" data-tour-target="posture"><div class="card-head"><h2>Postura de risco em 10 segundos</h2></div>
    <div class="dashboard-posture-grid"><div class="dashboard-posture-exposures"><h3>${exposureTip}</h3>
    ${risks.length ? `<ol>${risks.map(risk => `<li><a class="link" href="${href('risk', risk.id)}"><span class="business-id">${escape(risk.id)}</span>
      <span>${escape(risk.name)}</span></a><span class="pill ${escape(risk.key)}">${risk.score} · ${escape(risk.label)}</span></li>`).join('')}</ol>` :
      '<p class="muted">A exposição é calculada quando há riscos com nível informado.</p><a class="link" href="#/matriz">Consultar a matriz</a>'}</div>
    <div><h3>Maior lacuna NIST</h3>${gap ? `<a class="dashboard-posture-link link" href="#/nist?function=${escape(gap.code)}" ${infoTipAttributes({ title: gapName, short: translation })}>${escape(gapName)}</a>
    <p class="muted">${number.format(gap.gap)} pontos entre atual e alvo</p>` : '<p class="muted">A lacuna é calculada com pares de níveis atual e alvo.</p><a class="link" href="#/nist">Abrir perfil NIST</a>'}</div>
    <div><h3>${urgencyTip}</h3>${urgentFinding ? `<a class="dashboard-posture-link link" href="${href('audit', urgentFinding.id)}">
      <span class="business-id">${escape(urgentFinding.id)}</span> · ${escape(urgentFinding.title)}</a><p class="muted">
      ${escape(urgentFinding.priority ?? 'Prioridade a definir')}${urgentFinding.deadlineDays ? ` · ${plural(urgentFinding.deadlineDays, 'dia')}` : ''}</p>` :
      '<p class="muted">O checklist atual está sem constatações não conformes.</p><a class="link" href="#/audit">Consultar checklist</a>'}</div></div></section>`;
}

// Cada indicador: o número abre a lista completa e o detalhe abre o recorte já filtrado.
function indicators(state) {
  const { projects, policy, audit, treatment } = state.dashboard;
  const results = audit.results;
  const open = treatment.pending + treatment.inProgress;
  const overdue = overduePlans(state.plans).length;
  const planFilter = filters => gridFilterHref('#/plans', 'tratamento', filters);
  const auditFilter = status => gridFilterHref('#/audit', 'auditoria', { status });
  const items = [
    ['Projetos elaborados', `${projects.withContent}/${projects.count}`, '#/portfolio', 'Consultar conteúdo dos projetos', '#/portfolio', contentHelp],
    ['Riscos cadastrados', state.risks.length, '#/matriz', `${state.metrics.evaluated} com nível informado`, '#/matriz',
      'Conta todos os riscos cadastrados. O nível pode vir dos fatores registrados ou da pontuação consolidada no relatório.'],
    ['Planos de tratamento', treatment.count, '#/plans',
      `${open} em aberto${overdue ? ` · ${plural(overdue, 'atrasado')}` : ''}`,
      overdue ? planFilter({ deadlineState: 'Atrasado' }) : planFilter({ open: 'Sim' }),
      'Total de planos salvos. Abertos são aqueles com situação Pendente ou Em andamento. Atrasado: prazo vencido, calculado com a data de hoje.'],
    ['Seções da PSI', `${policy.withContent}/${policy.count}`, '#/policy',
      `${policy.proposed ? `${plural(policy.proposed, 'proposta complementar', 'propostas complementares')} · ` : ''}${policy.revised} com revisão salva`, '#/policy',
      'Seções com conteúdo disponível, incluindo as propostas complementares. Revisões salvas são registros de edição da política.'],
    ['Critérios de auditoria avaliados', `${results.evaluated}/${results.criteriaCount}`, '#/audit',
      `${audit.controls.evaluated} de ${plural(audit.controls.count, 'controle do Anexo A', 'controles do Anexo A')}`, '#/audit',
      'Critério é cada item do checklist da auditoria; conclusivo é o critério com resultado Conforme ou Não conforme. Um critério pode verificar mais de um controle do Anexo A da ISO/IEC 27001, por isso a contagem de controles é diferente.'],
    ['Conformidade da amostra', results.rate == null ? '—' : `${number.format(results.rate)}%`, '#/audit',
      conformityText(results.conforming, results.evaluated), auditFilter('Conforme'),
      'Conformes ÷ itens com resultado conclusivo × 100. Não representa certificação ISO 27001.'],
    ['Não conformidades', results.nonconforming, auditFilter('Não conforme'),
      plural(audit.findings, 'constatação vinculada', 'constatações vinculadas'), '#/audit?view=constatacoes',
      'Critérios atualmente não conformes. Itens não avaliados ficam fora desse total.'],
    ['Ações corretivas propostas', audit.actions.count, '#/audit?view=acoes',
      `${audit.actions.completed} com encerramento registrado`, gridFilterHref('#/audit?view=acoes', 'acoes', { status: 'Concluído mediante registro' }),
      'Total de ações corretivas cadastradas na auditoria. A eficácia exige verificação com evidência.'],
  ];
  return `<div class="stats dashboard-kpis">${items.map(([label, value, valueLink, detail, detailLink, short]) => `<div class="card stat">
    ${infoTipButton(label, { title: label, short }, 'term-tip stat-label')}<a class="stat-value stat-value-link" href="${escape(valueLink)}"
      aria-label="${escape(label)}: ${escape(value)}">${escape(value)}</a>
    <a class="link stat-detail" href="${escape(detailLink)}">${escape(detail)}</a></div>`).join('')}</div>`;
}

function treatmentChart(treatment) {
  const rows = treatmentStates.map(([key, label, color]) => ({ label, count: treatment[key], color,
    href: gridFilterHref('#/plans', 'tratamento', { status: label }) }));
  if (treatment.unknown) rows.push({ label: 'Não informado', count: treatment.unknown, color: 'neutral' });
  return renderCountBars({ rows, title: 'Situação dos planos de tratamento', empty: 'A distribuição é calculada a partir dos planos cadastrados.',
    emptyAction: { href: '#/plans', label: 'Abrir planos de tratamento' },
    source: 'planos de tratamento registrados na conta', rule: 'Participação = planos com este status ÷ total de planos.', tipAttrs: infoTipAttributes });
}

function auditCharts(audit) {
  const results = auditStates.map(([key, label, color]) => ({ label, count: audit.results[key], color,
    href: gridFilterHref('#/audit', 'auditoria', { status: label }) }));
  const categories = Object.entries(auditCategories).filter(([key]) => key !== 'none' || audit.categories.none)
    .map(([id, category]) => ({ label: id === 'none' ? category : `${id} · ${category}`, count: audit.categories[id], color: 'critical',
      href: gridFilterHref('#/audit', 'auditoria', { status: 'Não conforme', category }) }));
  const report = renderCountBars({ rows: results, title: 'Resultados do checklist', empty: 'A distribuição é calculada a partir dos critérios do checklist.',
    emptyAction: { href: '#/audit', label: 'Abrir checklist' },
    source: 'checklist da auditoria interna simulada', rule: 'Participação = critérios com este resultado ÷ total de critérios.', tipAttrs: infoTipAttributes });
  const nonconformities = renderCountBars({ rows: categories, total: audit.results.nonconforming, title: 'Não conformidades por categoria',
    empty: 'O checklist atual está sem critérios não conformes.', emptyAction: { href: '#/audit', label: 'Consultar resultados' },
    source: 'controles vinculados aos critérios não conformes',
    rule: 'Participação = critérios não conformes nesta categoria ÷ total de critérios não conformes.', tipAttrs: infoTipAttributes });
  return [report, nonconformities];
}

function activityList(state, date) {
  if (!state.changes.length) return '<p class="muted">As alterações salvas aparecem neste painel.</p><a class="link" href="#/history">Abrir histórico</a>';
  // Alterações do mesmo minuto com a mesma ação aparecem como um lote; os registros individuais ficam no Histórico.
  return `<ol class="dashboard-activity">${groupChanges(state.changes, 5).map(({ items, action, createdAt }) => {
    const [change] = items;
    const single = items.length === 1;
    return `<li>
    <div><strong>${escape(single ? change.entity : changeEntities(items))} · ${escape(action)}</strong>
    <time datetime="${escape(createdAt)}" class="muted tiny">${escape(date(createdAt))}${single ? '' : ` · ${plural(items.length, 'registro')}`}</time></div>
    ${single ? `<button type="button" class="btn small" data-action="change" data-id="${escape(change.id)}">Detalhes</button>` : '<a class="btn small" href="#/history">Ver detalhes</a>'}</li>`;
  }).join('')}</ol>`;
}

function actionStatuses(actions) {
  if (!actions.count) return '';
  const statuses = [['Ações pendentes', actions.pending], ['Ações em andamento', actions.inProgress], ['Ações concluídas mediante registro', actions.completed]];
  if (actions.unknown) statuses.push(['Sem status informado', actions.unknown]);
  return `<dl class="dashboard-action-statuses" aria-label="Situação atual das ações">${statuses.map(([label, count]) =>
    `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('')}</dl>`;
}

export function renderDashboard(state, { heading, chart, icon, date, guided = false }) {
  const { audit, treatment, actions, evolution } = state.dashboard;
  const [auditResults, categories] = auditCharts(audit);
  const presentation = state.readOnly || guided;
  const showEvolution = !state.readOnly || evolution.length;
  const evolutionChart = showEvolution ? renderActionEvolution({ days: evolution, tipAttrs: infoTipAttributes }) : '';
  return heading('TECHSECURE GRC ACADEMY', 'Dashboard geral', 'Indicadores da simulação educacional.',
    (presentation ? '' : '<a class="btn" href="#/journey">Minha jornada</a>')+'<a class="btn" href="#/reports">Indicadores e relatórios</a>') +
    `<div class="dashboard-stack">${presentation ? '' : todoNow(state)}${posture(state)}${indicators(state)}
    <div class="grid2 dashboard-panels risk-matrix-layout">
    ${chartCard('Matriz_de_riscos', 'Matriz de riscos 5×5', chart('matrix'), 'Posição definida pela probabilidade e pelo impacto registrados.')}
    ${chartCard('Criticidade_dos_riscos', 'Riscos por criticidade', chart('distribution'), 'Inclui níveis calculados e pontuações consolidadas.')}
    ${chartCard('Planos_de_tratamento', 'Situação dos planos de tratamento', treatmentChart(treatment))}
    ${chartCard('Resultados_da_auditoria', 'Resultados da auditoria', auditResults)}
    ${chartCard('NCs_por_categoria', 'Não conformidades por categoria', categories, 'Cada critério conta uma vez por categoria de controle do Anexo A.')}
    ${chartCard('Evolucao_das_acoes', showEvolution ? 'Evolução das ações' : 'Situação das ações', actionStatuses(actions) + evolutionChart,
      showEvolution ? 'Ações de auditoria e NIST. O gráfico reúne até 14 datas com mudanças registradas, em horário de Brasília.' : 'Ações de auditoria e NIST na simulação.')}
    ${state.readOnly ? '' : chartCard('Evolucao_semanal', 'Evolução semanal dos indicadores', renderWeeklyIndicators({ weeks: state.dashboard.weekly ?? [] }),
      'Um retrato é registrado quando os indicadores mudam, sem apagar os anteriores. Cada linha mostra o último retrato da semana (segunda a domingo).')}
    </div>
    <section class="dashboard-stack" aria-labelledby="dashboard-nist"><h2 id="dashboard-nist">Perfil NIST CSF 2.0</h2>
    ${chart('nist-metrics')}<div class="grid2 dashboard-panels">
    ${chartCard('Radar_NIST', 'Radar das seis funções', chart('nist-radar'))}
    ${chartCard('Atual_e_alvo_NIST', 'Atual × alvo por função', chart('nist-bars'))}</div></section>
    ${presentation ? '' : `<section class="card"><div class="card-head"><h2>Atividades recentes</h2><a href="#/history" class="link tiny">Ver histórico</a></div>
    <div class="card-body">${activityList(state, date)}</div></section>`}
    <section class="dashboard-stack" aria-labelledby="dashboard-projects"><h2 id="dashboard-projects">${presentation ? 'Projetos da simulação' : 'Indicadores por projeto'}</h2><div class="grid2">${renderProjectCards(state,icon,presentation,'indicators')}</div></section>
    </div>`;
}

export function renderDashboardActionDay(state, day) {
  const point = state.dashboard.evolution.find(item => item.day === day);
  if (!point) return null;
  const catalog = state.phase1.catalog;
  return { title: `Mudanças nas ações · ${point.day.split('-').reverse().join('/')}`, html: `<ul class="dashboard-activity">
    ${point.events.map(({ id, at, source, previousStatus, status }) => {
      const action = catalog[source].find(item => item.id === id);
      const module = source === 'auditActions' ? 'audit' : 'nist';
      return `<li><div><a class="link" href="${href(module, id)}"><span class="business-id">${escape(id)}</span> · ${escape(action?.title)}</a>
        <p>${escape(previousStatus)} → ${escape(status)}</p></div><time datetime="${escape(at)}" class="muted tiny">${actionTime.format(new Date(at))}</time></li>`;
    }).join('')}</ul>` };
}

export function dashboardChartCsv(button, clean = value => value) {
  const chart = button.closest('[data-dashboard-chart]');
  const table = chart?.querySelector('table');
  return table ? { name: `TechSecure_${chart.dataset.dashboardChart}.csv`,
    content: rowsToCsv(Array.from(table.rows, (row, rowIndex) => Array.from(row.cells, (cell, columnIndex) => {
      const value = cell.textContent.trim();
      return chart.dataset.dashboardChart === 'Matriz_de_riscos' && rowIndex && columnIndex === 3 ? clean(value, 'risks') : value;
    }))) } : null;
}
