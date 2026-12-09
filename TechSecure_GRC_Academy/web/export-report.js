import { exportsByKind, list, missing, policySeal, residualNotes } from './export-data.js';
import { displayDay, plural } from './text-format.js';
import { canonicalResponsible } from '../src/responsible-names.mjs';
import { clauseNotesFor, policyControlFacts } from '../src/policy-proposals.mjs';
import { acceptanceBands, criticalSystems } from './risk-project.js';

const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const number = value => value == null ? 'Não avaliado' : decimal.format(value);
const heading = text => ({ kind: 'heading', text });
const section = (title, blocks) => ({ title, blocks });
const chart = (name, payload) => ({ kind: 'chart', name, payload });
const facts = entries => entries.map(([label, value]) => `${label} — ${missing(value)}`);
const records = (items, block, empty) => items.length ? items.flatMap(block) : [empty];

function riskReport(data, historical = true) {
  const evaluated = data.risks.filter(item => item.current.score != null);
  const { low, moderate, high, version } = data.criteria;
  const sections = [
    section('Metodologia e indicadores', [
      `${plural(data.risks.length, 'risco cadastrado', 'riscos cadastrados')}, ${evaluated.length} com avaliação ou nível consolidado. Critérios v${version}. Baixo até ${low}, Moderado até ${moderate}, Alto até ${high} e Crítico até 25.`,
      'Nível inerente = probabilidade × impacto. O nível consolidado é utilizado quando os fatores estão ausentes e há pontuação registrada. O residual exige avaliação manual.',
      chart('bars', { title: 'Distribuição por criticidade', rows: ['Baixo','Moderado','Alto','Crítico'].map(label => [label,evaluated.filter(item => item.current.label === label).length]) }),
    ]),
    section('Matriz de riscos 5×5', [chart('matrix', { risks: data.risks, criteria: data.criteria })]),
    section('Critério de aceitação de riscos', acceptanceBands(data.criteria).map(({ label, from, to, rule }) => `${label} (${from} a ${to}) — ${rule}`)),
    section('Sistemas críticos (valores hipotéticos)', criticalSystems.map(item =>
      `${item.name} · ${item.area} — RTO ${item.rto} · RPO ${item.rpo} · Riscos ${item.riskIds.join(', ')}`)),
    section('Riscos cadastrados', records(data.risks, risk => [heading(`${risk.id} · ${risk.name}`), ...facts([
      ['Ativo',risk.asset],['Ameaça',risk.threat],['Vulnerabilidade',risk.vulnerability],['Descrição',risk.description],['Consequências',risk.consequences],
      ['Probabilidade',risk.probability],['Impacto',risk.impact],['Nível inerente',risk.current.score == null ? 'Não avaliado' : `${risk.current.score}/25 · ${risk.current.label}`],
      ['Origem da avaliação',risk.assessmentSource],['Controles existentes',risk.existingControls],['Controles propostos',risk.controls],
      ['Responsável',canonicalResponsible(risk.owner)],['Prazo',displayDay(risk.deadline)],['Evidência',risk.evidence],
      ['Residual manual',risk.residualAssessment ? `${risk.residualAssessment.score}/25 · ${risk.residualAssessment.classification}` : 'Não avaliado'],
    ]), ...[risk.probabilityJustification && `Justificativa da probabilidade — ${risk.probabilityJustification}`,
      risk.impactJustification && `Justificativa do impacto — ${risk.impactJustification}`, residualNotes(risk)].filter(Boolean)],
    'Nenhum risco corresponde ao recorte exportado.')),
    section('Planos de tratamento', records(data.plans, plan => [heading(`${plan.riskId} · ${plan.title}`), ...facts([
      ['Estratégia',plan.strategy],['Responsável',canonicalResponsible(plan.owner)],['Prazo',displayDay(plan.deadline)],['Situação do plano',plan.status],
      ['Comprovação da implementação',plan.implementationStatus],['Controles',plan.controls],
      ['Evidência',plan.evidence],['Origem',plan.authorSource ?? plan.source],
    ])], 'Nenhum plano de tratamento corresponde ao recorte exportado.')),
  ];
  if (historical && data.historicalProject1?.content) sections.push(section('Consolidação histórica do Projeto 1', [
    ...(data.historicalProject1.educationallyCompleted === true ?
      ['Validação anterior registrada — histórico educacional de uma versão anterior da Academy.'] : []),
    `Origem — ${missing(data.historicalProject1.source)}`, data.historicalProject1.content,
  ]));
  return sections;
}

function policyReport(data) {
  return data.policy.length ? [section('Controle documental', facts(policyControlFacts(data.policy))), ...data.policy.map(item => section(`${item.id} · ${item.title}`, [
    `${item.label} · ${item.origin}`, ...facts([['Riscos relacionados', list(item.riskIds)],['Controles ISO',list(item.controlIds)]]),
    item.content || 'Não informado',
    ...clauseNotesFor(item.id).map(note => `Indicador sugerido ${note.clause} (${note.kind}) — ${note.indicator}${note.criterionId ? ` · Critério de auditoria ${note.criterionId}` : ''}`),
  ]))] : [section('Seções da política', ['Nenhuma seção corresponde ao recorte exportado.'])];
}

function auditReport({ audit }) {
  const { plan = {}, metrics, criteria, findings, actions, evidence } = audit;
  const summaries = new Map([
    ['01', [`${metrics.conforming} de ${plural(metrics.evaluated, 'critério avaliado', 'critérios avaliados')} ${metrics.conforming === 1 ? 'está conforme' : 'estão conformes'}. Conformidade da amostra — ${metrics.rate == null ? 'Não avaliada' : `${number(metrics.rate)}%`}.`,
      `${metrics.notEvaluated} sem avaliação e ${metrics.notApplicable} não aplicáveis. A conformidade da amostra não representa certificação ISO 27001.`,
      chart('bars', { title: 'Resultados da auditoria', rows: [['Conforme',metrics.conforming],['Não conforme',metrics.nonconforming],['Não avaliado',metrics.notEvaluated],['Não aplicável',metrics.notApplicable]] })]],
    ['02', [missing(plan.objective), ...facts([['Organização',plan.organization],['Responsável',plan.owner],['Data planejada',plan.date]])]],
    ['03', [missing(plan.scope)]], ['04', [missing(plan.criteria)]],
    ['05', [missing(plan.methodology), `Duração planejada — ${plan.durationBusinessDays ? plural(plan.durationBusinessDays, 'dia útil', 'dias úteis') : 'Não informada'}.`]],
    ['06', [...records(criteria, item => [heading(`${item.id} · ${item.title}`), ...facts([
      ['Resultado',item.status],['Controles',list(item.controlIds)],['Pergunta',item.question],['Critério acordado',item.criterion],
      ['Evidência esperada',item.expectedEvidence],['Evidência apresentada',item.presentedEvidence],['Observações',item.observations],['Origem',item.origin],
    ])], 'Nenhum critério corresponde ao recorte exportado.'),
    ...evidence.flatMap(item => [heading(`${item.criterionId} · ${item.title}`), ...facts([['Descrição',item.description],['Anexo registrado',item.filename],['Origem',item.origin]])])]],
    ['07', records(findings, item => [heading(`${item.id} · ${item.title}`), ...facts([
      ['Critério',item.criterionId],['Prioridade',item.priority],['Conclusão',item.conclusion],['Evidência',item.presentedEvidence],['Correção',item.correction],['Ação corretiva',item.correctiveAction],['Origem',item.origin],
    ])], 'Nenhuma constatação corresponde ao recorte exportado.')],
    ['08', records(criteria.filter(item => item.status === 'Não conforme'), item => {
      const finding = findings.find(record => record.criterionId === item.id);
      return [`${item.id} · ${item.title} · ${finding?.id ?? 'Constatação não incluída no recorte'}`];
    }, 'O checklist no recorte exportado não contém critérios não conformes.')],
    ['10', records(actions, item => [heading(`${item.id} · ${item.title}`), ...facts([
      ['Critério',item.criterionId],['Constatação',item.findingId],['Responsável',canonicalResponsible(item.responsible)],['Prazo',item.deadlineDays == null ? null : plural(item.deadlineDays, 'dia')],['Data-limite',item.deadline ? displayDay(item.deadline) : null],
      ['Situação',item.status],['Evidência esperada',item.expectedEvidence],['Evidência de encerramento',item.closingEvidence],['Origem',item.origin],
    ])], 'Nenhuma ação corretiva corresponde ao recorte exportado.')],
    ['11', [`${metrics.total === 1 ? 'Do' : 'Dos'} ${plural(metrics.total, 'critério')} no recorte, ${metrics.evaluated} têm resultado conclusivo e ${metrics.nonconforming} estão não conformes. A eficácia das ações requer verificação com evidência simulada.`]],
  ]);
  const source = audit.report?.sections ?? [...summaries.keys()].map(id => ({ id, title: {
    '01':'Resumo executivo','02':'Objetivo','03':'Escopo','04':'Critérios','05':'Metodologia','06':'Evidências simuladas',
    '07':'Constatações','08':'Não conformidades','10':'Plano de ações corretivas','11':'Conclusão',
  }[id] }));
  return source.map(item => section(`${Number(item.id)}. ${item.title}`, summaries.get(item.id) ?? [missing(item.content)]));
}

function nistReport({ nist }) {
  const { metrics, names, practices, actions } = nist;
  const largest = metrics.functions.find(fn => fn.code === metrics.largestGap);
  return [section('Perfis e indicadores de lacuna', [
    'Escala didática de 0 a 4 para as práticas do cenário. Os níveis da simulação não representam os Tiers oficiais do NIST.',
    `Perfil atual — ${number(metrics.current)}. Perfil-alvo — ${number(metrics.target)}. Lacuna média — ${number(metrics.gap)}. Cobertura — ${metrics.evaluated}/${metrics.total}.`,
    largest ? `Maior lacuna — ${names[largest.code] ?? largest.code} (${largest.code}), ${number(largest.gap)}.` : 'Maior lacuna indisponível para este recorte.',
    'A média geral atribui peso igual às seis funções. Ela fica indisponível se uma função não tiver práticas com atual e alvo avaliados.',
    chart('radar', { functions:metrics.functions, names }),
    ...metrics.functions.map(fn => `${fn.code} · ${names[fn.code] ?? fn.code} — atual ${number(fn.current)}, alvo ${number(fn.target)}, lacuna ${number(fn.gap)}. Cobertura ${fn.evaluated}/${fn.total}.`),
  ]), section('Práticas avaliadas', records(practices, item => [heading(`${item.id} · ${item.category} · ${item.title}`), ...facts([
    ['Atual',item.current ?? 'Não avaliado'],['Alvo',item.target ?? 'Não avaliado'],['Justificativa',item.justification],['Origem',item.origin],
    ...(item.assessmentEvidence ? [['Evidência de reavaliação',item.assessmentEvidence]] : []),
  ])], 'Nenhuma prática corresponde ao recorte exportado.')),
  section('Plano de melhorias de 90 dias', records(actions, item => [heading(`${item.id} · ${item.title}`), ...facts([
    ['Práticas',list(item.practiceIds)],['Responsável',canonicalResponsible(item.responsible)],['Prazo',item.deadlineDays == null ? null : plural(item.deadlineDays, 'dia')],
    ['Situação',item.status],['Evidência esperada',item.expectedEvidence],['Evidência de encerramento',item.closingEvidence],['Origem',item.origin],
  ])], 'Nenhuma ação de melhoria corresponde ao recorte exportado.'))];
}

const builders = { project1: riskReport, policy: policyReport, audit: auditReport, nist: nistReport };

export function buildReport(snapshot, kind) {
  const data = snapshot;
  const cover = { title: exportsByKind[kind].title, note: kind === 'policy' ? policySeal : '' };
  if (kind !== 'portfolio') return { ...cover, sections: builders[kind](data) };
  const { portfolio } = data;
  return { ...cover, sections: [section('Apresentação e contexto', [...facts([
    ['Apresentação',portfolio.presentation], ['Conhecimentos desenvolvidos',portfolio.knowledge], ['Metodologias',portfolio.methodologies],
  ]), 'A TechSecure é uma empresa fictícia de tecnologia. Os projetos aplicam métodos de governança, riscos e conformidade a um cenário educacional.']),
  ...Object.entries(builders).map(([id, build], index) => ({ title: `Projeto ${index + 1} · ${exportsByKind[id].title}`, newPage: true,
    blocks: [...(id === 'policy' ? [policySeal] : []), ...build(data, false).flatMap(item => [heading(item.title), ...item.blocks])] })),
  section('Conclusões e lições aprendidas', facts([['Conclusões',portfolio.conclusions],['Lições aprendidas',portfolio.lessons]]))] };
}
