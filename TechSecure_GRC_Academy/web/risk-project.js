import { DEFAULT_CRITERIA, riskAssessment } from '../src/grc-calculations.mjs';
import { infoTipButton } from './interactions.js';
import { canonicalResponsible } from '../src/responsible-names.mjs';
import { skeleton } from './components.js';
import { gridFilterHref } from './data-grid.js';
import { overduePlans } from './plan-deadlines.js';
import { matrixLevel } from './risk-matrix-view.js';

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data não informada' : dates.format(date);
};
const term = (name) => infoTipButton(name, { term: name }, 'term-tip');
const missing = value => value == null || value === '';
const show = (value, fallback = 'Não informado') => escape(missing(value) ? fallback : value);

function fields(items) {
  return `<dl class="details-list risk-record-fields">${items.map(([label, value, glossary, target]) => `
    <div${target ? ` data-tour-target="${target}"` : ''}><dt>${glossary ? term(label) : escape(label)}</dt><dd>${show(value)}</dd></div>`).join('')}</dl>`;
}

// Ressalvas repetidas no início dos campos viram um único aviso por bloco (só na exibição; o texto gravado não muda).
const inherentCaveat = /^Estimativa didática desta revisão \(\d\/5\), compatível com o total consolidado de (\d+)\/25\.\s*/;
const residualCaveat = /^Estimativa didática pós-tratamento, condicionada à implementação e à validação dos controles\.\s*/;
function withoutCaveat(text, pattern) {
  if (typeof text !== 'string') return { text, match: null };
  const match = text.match(pattern);
  return match && text.length > match[0].length ? { text: text.slice(match[0].length), match } : { text, match: null };
}

const scaleValue = value => Number.isInteger(value) && value >= 1 && value <= 5;
const factor = (value) => scaleValue(value) ? `${value}/5` : undefined;

// Critério de aceitação de riscos (Fase 4): decisão exigida em cada faixa da escala configurada. É conteúdo de
// referência da simulação, não um apetite de risco aprovado; as faixas acompanham os limites do critério salvo.
export const acceptanceRules = {
  Baixo: 'Pode ser aceito pelo responsável do risco, com registro da decisão.',
  Moderado: 'Pode ser aceito com monitoramento pelo gestor da área e reavaliação periódica.',
  Alto: 'Exige plano de tratamento com responsável e prazo; a aceitação depende de justificativa registrada.',
  Crítico: 'Exige decisão da Alta Direção: tratar, transferir, evitar ou aceitar formalmente.',
};

export function acceptanceBands(criteria = DEFAULT_CRITERIA) {
  return [['Baixo', 'low', 1, criteria.low], ['Moderado', 'moderate', criteria.low + 1, criteria.moderate],
    ['Alto', 'high', criteria.moderate + 1, criteria.high], ['Crítico', 'critical', criteria.high + 1, 25]]
    .map(([label, key, from, to]) => ({ label, key, from, to, rule: acceptanceRules[label] }));
}

export function acceptanceRule(label) {
  return acceptanceRules[label] ?? 'Sem decisão definida: o risco ainda não tem nível calculado.';
}

function acceptanceTable(criteria, risks) {
  const riskLink = id => `<a class="link business-id" href="#/risk/${encodeURIComponent(id)}">${escape(id)}</a>`;
  return `<div class="table-wrap"><table class="risk-acceptance"><thead><tr><th scope="col">Nível</th><th scope="col">Faixa</th>
    <th scope="col">Decisão exigida</th><th scope="col">Riscos nesta faixa</th></tr></thead><tbody>${acceptanceBands(criteria).map(band => {
      const ids = risks.filter(risk => riskAssessment(risk, criteria).label === band.label).map(risk => risk.id);
      return `<tr><th scope="row"><span class="pill ${band.key}">${band.label}</span></th><td>${band.from}–${band.to}</td><td>${escape(band.rule)}</td>
        <td>${ids.length ? ids.map(riskLink).join(' ') : '<span class="muted">Nenhum</span>'}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

export function renderRiskMethodology(criteria = DEFAULT_CRITERIA, risks = [], id = '') {
  return `<details class="risk-methodology"${id ? ` id="${escape(id)}"` : ''}><summary>Como a matriz calcula o nível de risco e quando um risco pode ser aceito</summary>
    <p>Probabilidade e impacto variam de 1 a 5. A multiplicação determina o nível de risco inerente.</p>
    <ul><li>Baixo: 1–${criteria.low}</li><li>Moderado: ${criteria.low + 1}–${criteria.moderate}</li>
      <li>Alto: ${criteria.moderate + 1}–${criteria.high}</li><li>Crítico: ${criteria.high + 1}–25</li></ul>
    <p>A matriz posiciona apenas riscos com os dois fatores informados. Uma pontuação consolidada existente aparece na lista e na distribuição. Quando faltam fatores e pontuação, a classificação é “Não avaliado”.</p>
    <h3>Critério de aceitação de riscos</h3>
    <p>Conteúdo de referência da simulação, calculado a partir dos limites do critério v${escape(criteria.version)}. Não representa apetite de risco aprovado pela organização. Riscos de nível ${criteria.high + 1} ou mais exigem decisão da Alta Direção.</p>
    ${acceptanceTable(criteria, risks)}
  </details>`;
}

// Sistemas críticos com objetivos de recuperação hipotéticos, ligados aos riscos de indisponibilidade (R-05) e de
// ransomware (R-03). Não há análise de impacto no negócio (BIA) por trás destes números.
export const criticalSystems = [
  { name: 'Sistema de atendimento ao cliente', area: 'Atendimento', rto: '4 horas', rpo: '1 hora', riskIds: ['R-03', 'R-05'] },
  { name: 'Sistema de faturamento', area: 'Financeiro', rto: '8 horas', rpo: '4 horas', riskIds: ['R-03', 'R-05'] },
  { name: 'Servidor principal de arquivos (contratos e documentos)', area: 'Operações e jurídico', rto: '24 horas', rpo: '24 horas', riskIds: ['R-03', 'R-05'] },
  { name: 'Conectividade com a internet e acesso remoto', area: 'Toda a empresa', rto: '4 horas', rpo: 'Não se aplica (não armazena dados)', riskIds: ['R-05'] },
];

export function renderCriticalSystems(riskId = null, { fold = false } = {}) {
  const systems = riskId ? criticalSystems.filter(system => system.riskIds.includes(riskId)) : criticalSystems;
  if (!systems.length) return '';
  const glossary = (label, id) => infoTipButton(label, { glossaryId: id }, 'term-tip');
  const riskLink = id => `<a class="link business-id" href="#/risk/${encodeURIComponent(id)}">${escape(id)}</a>`;
  const titleId = `critical-systems-${riskId ? escape(riskId) : 'todos'}`;
  const title = riskId ? 'Sistemas críticos ligados a este risco' : 'Sistemas críticos e objetivos de recuperação';
  const intro = `<p>Valores hipotéticos, sem ${glossary('BIA', 'bia')}. Mostram como ${glossary('RTO', 'rto')} e ${glossary('RPO', 'rpo')} se ligam aos riscos de indisponibilidade (R-05) e de ransomware (R-03).</p>`;
  const seal = '<span class="pill blue">Dado hipotético da simulação</span>';
  // Na página da matriz o cartão fica num <details> aberto, com o selo visível no resumo (REDESIGN V3).
  const head = fold ? `<details class="card fold-card risk-critical-systems" open><summary class="fold-card-summary"><h2 id="${titleId}">${title}</h2>${seal}
      <span class="fold-card-chevron" aria-hidden="true"></span></summary><div class="card-body risk-critical-intro">${intro}</div>`
    : `<section class="card risk-critical-systems" aria-labelledby="${titleId}">
    <div class="card-head"><div><h2 id="${titleId}">${title}</h2>
      ${intro}</div>
      ${seal}</div>`;
  return `${head}
    <div class="table-wrap"><table><thead><tr><th scope="col">Sistema</th><th scope="col">Área</th><th scope="col">RTO</th><th scope="col">RPO</th><th scope="col">Riscos</th></tr></thead>
    <tbody>${systems.map(system => `<tr><th scope="row">${escape(system.name)}</th><td>${escape(system.area)}</td><td>${escape(system.rto)}</td>
      <td>${escape(system.rpo)}</td><td>${system.riskIds.map(riskLink).join(' ')}</td></tr>`).join('')}</tbody></table></div>
    <div class="card-body"><p class="muted tiny">A PSI-10 (cláusula 10.5) pede que backups e recuperação considerem RTO e RPO; o teste de restauração é avaliado no critério AUD-06.
      <a class="link" href="#/policy/PSI-10">Abrir a PSI-10</a> · <a class="link" href="#/audit/AUD-06">Abrir o AUD-06</a></p></div>
  ${fold ? '</details>' : '</section>'}`;
}

// Faixa de indicadores do Projeto 1 (REDESIGN V3). Cada valor leva ao recorte filtrado: a matriz por nível
// (inerente ou residual) ou a planilha de planos. Só leitura: os números vêm dos registros, sem gravar nada.
const levelOrder = [['Crítico', 'Crítico', 'Críticos'], ['Alto', 'Alto', 'Altos'], ['Moderado', 'Moderado', 'Moderados'], ['Baixo', 'Baixo', 'Baixos']];
const countWord = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;
const matrixQuery = params => '#/matriz?' + new URLSearchParams(params);

export function riskProjectIndicators(state) {
  const risks = state.risks ?? [];
  const plans = state.plans ?? [];
  const criteria = state.settings?.criteria ?? DEFAULT_CRITERIA;
  const tally = mode => risks.reduce((counts, risk) => {
    const label = matrixLevel(risk, mode, criteria) ?? 'missing';
    counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});
  const inherent = tally('inherent');
  const residual = tally('residual');
  const link = (href, text, label = text) => `<a href="${escape(href)}" aria-label="${escape(label)}">${escape(text)}</a>`;
  const residualParts = levelOrder.filter(([key]) => residual[key]).map(([key, singular, plural]) =>
    link(matrixQuery({ mode: 'residual', level: key }), countWord(residual[key], singular, plural), `Residual planejado: ${countWord(residual[key], singular, plural)}`));
  if (residual.missing && residualParts.length) residualParts.push(link(matrixQuery({ mode: 'residual', missing: '1' }),
    `${residual.missing} sem residual`, `Residual planejado: ${residual.missing} sem avaliação residual`));
  const pending = plans.filter(plan => plan.status === 'Pendente').length;
  const progress = plans.filter(plan => plan.status === 'Em andamento').length;
  const late = overduePlans(plans).length;
  const planHref = filters => gridFilterHref('#/plans', 'tratamento', filters);
  const planParts = plans.length ? [
    link(planHref({ status: 'Pendente' }), countWord(pending, 'pendente', 'pendentes'), `Planos: ${countWord(pending, 'pendente', 'pendentes')}`),
    progress ? link(planHref({ status: 'Em andamento' }), `${progress} em andamento`, `Planos: ${progress} em andamento`) : '',
    link(planHref({ deadlineState: 'Atrasado' }), countWord(late, 'atrasado', 'atrasados'), `Planos: ${countWord(late, 'atrasado', 'atrasados')}`),
  ].filter(Boolean) : [link('#/plans', 'Nenhum plano cadastrado', 'Planos: nenhum plano cadastrado')];
  const number = (label, value, href, tone = '') => `<li class="p1-indicator${tone ? ` p1-tone-${tone}` : ''}"><span class="p1-indicator-label">${tone ? `<span class="p1-mark" aria-hidden="true">${{ critical: '◉', high: '◆' }[tone]}</span>` : ''}${escape(label)}</span>
    <a class="p1-indicator-value" href="${escape(href)}" aria-label="${escape(`${label}: ${value}`)}">${escape(value)}</a></li>`;
  const text = (label, parts) => `<li class="p1-indicator"><span class="p1-indicator-label">${escape(label)}</span>
    <span class="p1-indicator-text">${parts.join('<span aria-hidden="true"> · </span>')}</span></li>`;
  return `<ul class="p1-indicators" aria-label="Indicadores do Projeto 1">
    ${number('Riscos', risks.length, '#/matriz')}
    ${number('Críticos inerentes', inherent['Crítico'] ?? 0, matrixQuery({ level: 'Crítico' }), 'critical')}
    ${number('Altos inerentes', inherent['Alto'] ?? 0, matrixQuery({ level: 'Alto' }), 'high')}
    ${text('Residual planejado', residualParts.length ? residualParts : [link(matrixQuery({ mode: 'residual' }), 'Sem avaliação residual', 'Residual planejado: sem avaliação residual')])}
    ${text('Planos', planParts)}</ul>`;
}

export function renderRiskDetails(risk, criteria = DEFAULT_CRITERIA) {
  const inherent = riskAssessment(risk, criteria);
  const score = inherent.score == null ? 'Não avaliado' : `${inherent.score}/25 · ${inherent.label}`;
  const provenance = inherent.reported ? (risk.reportedScoreSource || 'Pontuação consolidada disponível no registro') :
    inherent.score === null ? 'Aguardando informação dos dois fatores' : (risk.inherentAssessmentOrigin || 'Fatores registrados no cenário simulado');
  const probability = withoutCaveat(risk.probabilityJustification, inherentCaveat);
  const impact = withoutCaveat(risk.impactJustification, inherentCaveat);
  const consolidated = (probability.match ?? impact.match)?.[1];
  const deadline = typeof risk.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(risk.deadline) ? risk.deadline.split('-').reverse().join('/') : risk.deadline;
  return `<div class="risk-record-groups">
    <section aria-labelledby="risk-context-heading"><h3 id="risk-context-heading">Identificação e contexto</h3>
      ${fields([['ID', risk.id], ['Processo de negócio', risk.process], ['Descrição', risk.description], ['Ativo', risk.asset, true, 'risk-asset'],
        ['Ameaça', risk.threat, true, 'risk-threat'], ['Vulnerabilidade', risk.vulnerability, true, 'risk-vulnerability'],
        ['Consequências', risk.consequences, false, 'risk-consequence']])}
    </section>
    <section aria-labelledby="inherent-heading"><h3 id="inherent-heading">${term('Risco inerente')}</h3>
      ${fields([['Probabilidade', factor(risk.probability), true], ['Impacto', factor(risk.impact), true], ['Nível e classificação', score],
        ['Critério de aceitação', inherent.score == null ? null : acceptanceRule(inherent.label)],
        ['Origem da avaliação', provenance], ['Justificativa da probabilidade', probability.text],
        ['Justificativa do impacto', impact.text]])}
      ${consolidated ? `<p class="tiny muted risk-caveat">Probabilidade e impacto são estimativas didáticas desta revisão, compatíveis com a pontuação consolidada de ${escape(consolidated)}/25.</p>` : ''}
      ${inherent.reported ? '<p class="tiny muted">Pontuação consolidada preservada. A matriz exige os dois fatores para posicionar este risco.</p>' : ''}
    </section>
    <section aria-labelledby="risk-treatment-heading"><h3 id="risk-treatment-heading">Tratamento e evidências</h3>
      ${fields([['Controles existentes', risk.existingControls], ['Controles recomendados', risk.controls],
        ['Estratégia de tratamento', risk.strategy, false, 'risk-treatment'],
        ['Responsável', canonicalResponsible(risk.owner)], ['Prioridade', risk.priority], ['Prazo', deadline],
        [risk.training ? 'Situação do exercício' : 'Situação do risco', risk.status], ['Evidências simuladas / referências', risk.evidence],
        ['Última atualização', risk.updatedAt ? formatDate(risk.updatedAt) : null]])}
    </section>
  </div>`;
}

export function renderResidualRisk(risk, editAction = '') {
  const manual = risk.residualAssessment;
  const historical = risk.legacyResidualAssessment ?? (!manual ? {
    probability: risk.probabilityResidual, impact: risk.impactResidual, rationale: risk.residualJustification,
  } : null);
  const historicalFactors = scaleValue(historical?.probability) && scaleValue(historical?.impact);
  const rationale = withoutCaveat(historical?.rationale, residualCaveat);
  return `<section class="card risk-residual" aria-labelledby="risk-residual-heading" data-tour-target="risk-residual">
    <div class="card-head"><div><h2 id="risk-residual-heading">${term('Risco residual')}</h2><p>Avaliação educacional simulada${rationale.match ? '. Estimativas pós-tratamento dependem da implementação e da validação dos controles.' : ''}</p></div>${editAction}</div>
    <div class="card-body">
    ${manual ? `<p class="risk-residual-value"><strong>${escape(manual.score)}/25 · ${escape(manual.classification)}</strong><span class="pill teal">Avaliação manual</span></p>
      ${fields([['Probabilidade residual', factor(manual.probability)], ['Impacto residual', factor(manual.impact)],
        ['Controles considerados', manual.controls], ['Justificativa da avaliação', manual.rationale],
        ['Registrada em', manual.assessedAt ? formatDate(manual.assessedAt) : null]])}` :
    '<p><strong>Não avaliado manualmente.</strong> A avaliação manual registra os dois fatores residuais, os controles considerados e a justificativa.</p>'}
    ${historicalFactors || historical?.rationale ? `<details class="risk-history-entry risk-legacy-residual"${manual ? '' : ' open'}>
      <summary>Registro didático anterior</summary>
      ${historicalFactors ? `<p>Fatores históricos: ${escape(historical.probability)} × ${escape(historical.impact)}.</p>` : ''}
      ${rationale.text ? `<p class="risk-copy">${escape(rationale.text)}</p>` : ''}
    </details>` : ''}
    </div>
  </section>`;
}

export function renderRiskReference(reference) {
  const identification = reference?.modelAnswers?.identification;
  if (!identification) return '';
  return `<section class="card" aria-labelledby="risk-reference-heading">
    <div class="card-head"><h2 id="risk-reference-heading">Referência do Anexo A</h2></div>
    <div class="card-body"><details class="risk-methodology"><summary>${escape(reference.modelAnswers.origin)}</summary>
      ${fields([['Ativo', identification.asset], ['Ameaça', identification.threat], ['Vulnerabilidade', identification.vulnerability],
        ['Risco e consequências', identification.riskAndConsequences], ['Controles recomendados', identification.recommendedControls]])}
    </details></div>
  </section>`;
}

export function renderRiskAttachments(files) {
  if (!files.length) return '';
  return `<section class="card" aria-labelledby="risk-evidence-heading"><div class="card-head"><h2 id="risk-evidence-heading">Anexos de evidência</h2></div>
    <ul class="risk-evidence-list">${files.map(file => `<li><a class="link" href="/api/evidence/${encodeURIComponent(file.id)}">${escape(file.filename)}</a>
    ${file.createdAt ? `<small>${escape(formatDate(file.createdAt))}</small>` : ''}</li>`).join('')}</ul>
  </section>`;
}

const labels = {
  name: 'Nome', description: 'Descrição', process: 'Processo', asset: 'Ativo', threat: 'Ameaça', vulnerability: 'Vulnerabilidade',
  consequences: 'Consequências', probability: 'Probabilidade', impact: 'Impacto', reportedScore: 'Nível consolidado',
  probabilityJustification: 'Justificativa da probabilidade', impactJustification: 'Justificativa do impacto',
  existingControls: 'Controles existentes', controls: 'Controles', strategy: 'Estratégia', owner: 'Responsável',
  priority: 'Prioridade', deadline: 'Prazo', status: 'Situação', evidence: 'Evidências', source: 'Origem', title: 'Título',
  criteriaVersion: 'Versão do critério', probabilityResidual: 'Probabilidade residual histórica', impactResidual: 'Impacto residual histórico',
  residualAssessment: 'Avaliação manual do residual', residualJustification: 'Justificativa do residual',
  inherentAssessmentOrigin: 'Origem da avaliação inerente', trainingResidualAnalysis: 'Análise educacional sobre o residual',
  filename: 'Anexo', stage: 'Etapa do exercício', riskId: 'Risco vinculado', implementationStatus: 'Implementação do plano',
};

function formatChange(value) {
  if (missing(value)) return '—';
  if (typeof value !== 'object') return value;
  if ('probability' in value && 'impact' in value) {
    const factors = scaleValue(value.probability) && scaleValue(value.impact) ? `${value.probability} × ${value.impact}` : '';
    return [factors, value.classification, value.controls, value.rationale].filter(Boolean).join(' · ') || '—';
  }
  return JSON.stringify(value);
}

function describeChange(event) {
  if (event.after?.field) {
    const { field, value } = event.after;
    if (field === 'residualAssessment' && event.before?.value && !event.before.value.classification) {
      return [['Registro didático anterior', event.before.value, 'Preservado na ficha'], [labels[field], null, value]];
    }
    return [[labels[field] || field, event.before?.value ?? event.after.previous, value]];
  }
  return Object.entries(labels).filter(([key]) => {
    const before = event.before?.[key] ?? null;
    const after = event.after?.[key] ?? null;
    return before !== after && JSON.stringify(before) !== JSON.stringify(after);
  }).map(([key, label]) => [label, event.before?.[key], event.after?.[key]]);
}

export function renderRiskChanges(view) {
  const list = view.changes.map(event => {
    const changes = describeChange(event);
    return `<li><details class="risk-history-entry"><summary><span>${escape(event.action)}</span>
      <time datetime="${escape(event.createdAt)}">${escape(formatDate(event.createdAt))}</time></summary>
      ${changes.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Campo</th><th scope="col">Valor anterior</th><th scope="col">Valor novo</th></tr></thead><tbody>
        ${changes.map(([label, before, after]) => `<tr><th scope="row">${escape(label)}</th><td>${escape(formatChange(before))}</td><td>${escape(formatChange(after))}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="tiny muted">Evento registrado na trilha deste risco.</p>'}
      </details></li>`;
  }).join('');
  return `${list ? `<ol class="risk-history-list">${list}</ol>` : view.loading || view.error ? '' :
    '<p class="muted">As alterações salvas aparecem nesta trilha.</p><a href="#/history" class="link">Consultar histórico geral</a>'}
    ${view.loading ? skeleton('Carregando alterações…', 2) : ''}
    ${view.error ? `<p role="alert" class="notice warn">${escape(view.error)}</p><button type="button" class="btn small" data-action="risk-history-retry">Tentar novamente</button>` :
      !view.loading && view.nextCursor !== null ? '<button type="button" class="btn small" data-action="risk-history-more">Mostrar alterações anteriores</button>' : ''}`;
}
