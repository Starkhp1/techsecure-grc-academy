import { CONTENT_ORIGINS } from '../src/content-origin-labels.mjs';
import { buildExportData } from './export-data.js';
import { soaFixedTexts } from './soa.js';
import { suggestedPriorityPattern } from './audit-rules.js';

export const reservedText = 'Conteúdo autoral reservado nesta exportação';
export const exportPrivacyNote = 'As exportações mantêm os resultados, vínculos e versões. Textos livres, nomes de anexos e dados da conta ficam reservados.';
const referenceStrings = new WeakMap();
const fixedValues = [
  'Conforme', 'Não conforme', 'Não aplicável', 'Não avaliado', 'Pendente', 'Em andamento',
  'Concluído', 'Concluído mediante registro', 'Identificado', 'Em tratamento', 'Monitoramento', 'Encerrado',
  'Baixo', 'Moderado', 'Alto', 'Crítico', 'Baixa', 'Média', 'Alta', 'Crítica', 'Urgente',
  'Governança', 'Pessoas', 'Físicos', 'Tecnológicos', 'Organizacionais', 'Sem categoria', 'Não informado', 'Anexo A', 'Legado',
  'Mitigar', 'Evitar', 'Transferir', 'Aceitar', 'Elaborado', 'Não comprovada', 'Cadastro manual',
  ...Object.values(CONTENT_ORIGINS), 'Origem não registrada no legado', 'Origem não registrada', 'Exercício pendente',
  'Minuta v0.9', 'Proposta complementar v0.9', 'Probabilidade × impacto', 'Pontuação consolidada', 'Participante, com avaliação',
  'Histórico confirmado pelo participante', 'apresentada', 'encerramento',
  'low', 'moderate', 'high', 'critical', 'unknown',
  'Relatório final informado pelo participante — 18/11/2026',
  'Não avaliado. H-02 é uma hipótese didática e não constitui avaliação residual oficial.',
  ...soaFixedTexts, 'Atrasado', 'No prazo', 'Sem prazo', 'Prioridade a definir', 'Não conformidade formal', 'Constatação',
];
// Listas de IDs separadas por vírgula; cada ID passa pela mesma verificação.
const idLists = new Set(['risks', 'riskIds', 'policyIds', 'criterionIds', 'findingIds']);
const dateFields = new Set(['date', 'deadline', 'updatedAt', 'sourceDate']);
const numericFields = new Set(['version','low','moderate','high','probability','impact','reportedScore','score',
  'probabilityResidual','impactResidual','durationBusinessDays','deadlineDays','dueDays','current','target','gap']);
const isoDate = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/;

function safeStrings(reference) {
  if (!referenceStrings.has(reference)) {
    const strings = new Set(fixedValues);
    function collect(value) {
      if (typeof value === 'string') strings.add(value);
      else if (value && typeof value === 'object') Object.values(value).forEach(collect);
    }
    collect(reference);
    referenceStrings.set(reference, strings);
  }
  return referenceStrings.get(reference);
}

export function shareableCell(state, reference) {
  const strings = safeStrings(reference);
  const aliases = new Map(state.risks.filter(item => /^RC-[a-f0-9]{8}$/.test(item.id))
    .map((item, index) => [item.id, `R-EXT-${String(index + 1).padStart(2, '0')}`]));
  function clean(value, key) {
    if (Array.isArray(value)) return value.map(item => clean(item, key));
    if (value == null || value === '') return value;
    if (typeof value === 'number') return numericFields.has(key) && Number.isFinite(value) ? value : null;
    if (typeof value !== 'string') return undefined;
    if (strings.has(value)) return value;
    if (dateFields.has(key) && isoDate.test(value)) return value;
    if (key === 'label' && /^(?:Legado · versão|Versão) [1-9]\d{0,6}$/.test(value)) return value;
    if (['id','riskId','riskIds','risks'].includes(key) && aliases.has(value)) return aliases.get(value);
    // IDs das constatações no formato gravado (CONST-AUD-01) e no exibido (CONST-01).
    if (['id','findingId','findingIds'].includes(key) && /^CONST-(?:AUD-)?(0[1-9]|1[0-2])$/.test(value)) return value;
    // Prioridade sugerida pelo risco vinculado: texto do sistema com um ID de risco verificado.
    const suggestion = key === 'priority' && suggestedPriorityPattern.exec(value);
    if (suggestion) {
      const riskId = clean(suggestion[2], 'riskId');
      return riskId === reservedText ? reservedText : `${suggestion[1]} (sugerida pelo ${riskId})`;
    }
    const delimiter = idLists.has(key) && value.includes(', ') ? ', ' : ' · ';
    if (['controls','category','functionCode',...idLists].includes(key) && value.includes(delimiter)) {
      const parts = value.split(delimiter).map(part => clean(part, key));
      if (!parts.includes(reservedText)) return parts.join(delimiter);
    }
    return reservedText;
  }
  return clean;
}

// The export boundary admits reference prose by exact match only. Origin labels
// are user-editable and cannot make arbitrary text suitable for a public file.
export function buildShareableExportData(state, reference, options) {
  const data = buildExportData(state, options);
  const clean = shareableCell(state, reference);
  const pick = (record, keys) => record && Object.fromEntries(keys.split(' ')
    .filter(key => Object.hasOwn(record, key)).map(key => [key, clean(record[key], key)]));
  const risks = data.risks.map(risk => ({
    ...pick(risk, 'id name asset threat vulnerability description consequences probability impact reportedScore assessmentSource existingControls controls owner deadline evidence probabilityJustification impactJustification status strategy priority process updatedAt probabilityResidual impactResidual residualJustification'),
    current: pick(risk.current, 'score label key'),
    residualAssessment: pick(risk.residualAssessment, 'score classification probability impact controls rationale'),
    legacyResidualAssessment: pick(risk.legacyResidualAssessment, 'probability impact rationale'),
  }));
  const { audit, nist } = data;
  return {
    day: data.day, date: data.date, scope: data.scope, appVersion: reference.appVersion,
    criteria: pick(data.criteria, 'version low moderate high'), risks,
    plans: data.plans.map(plan => pick(plan, 'riskId title strategy owner deadline status elaborationStatus implementationStatus controls evidence authorSource source')),
    policy: data.policy.map(item => pick(item, 'id title label origin riskIds controlIds content')),
    audit: {
      metrics: audit.metrics,
      plan: pick(audit.plan, 'organization objective scope criteria methodology owner date durationBusinessDays'),
      report: audit.report && { sections: audit.report.sections.map(item => pick(item, 'id title content')) },
      criteria: audit.criteria.map(item => pick(item, 'id title controlIds status criterion question expectedEvidence presentedEvidence observations owner origin')),
      findings: audit.findings.map(item => pick(item, 'id criterionId title priority conclusion presentedEvidence correction correctiveAction owner dueDays origin')),
      actions: audit.actions.map(item => pick(item, 'id title criterionId findingId responsible deadlineDays deadline status expectedEvidence closingEvidence origin')),
      evidence: audit.evidence.map(item => pick(item, 'criterionId kind title description filename origin')),
    },
    nist: {
      metrics: nist.metrics, names: nist.names,
      practices: nist.practices.map(item => pick(item, 'id functionCode category title current target justification assessmentEvidence origin')),
      actions: nist.actions.map(item => pick(item, 'id title practiceIds responsible deadlineDays status expectedEvidence closingEvidence origin')),
    },
    portfolio: pick(data.portfolio, 'presentation knowledge methodologies conclusions lessons'),
    historicalProject1: data.historicalProject1 && {
      ...pick(data.historicalProject1, 'title source sourceDate content'),
      ...(data.historicalProject1.educationallyCompleted === true ? { educationallyCompleted: true } : {}),
    },
  };
}
