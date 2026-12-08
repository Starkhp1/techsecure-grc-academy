export const DEFAULT_CRITERIA = { version: 1, low: 4, moderate: 9, high: 16 };
export const NIST_FUNCTION_CODES = ['GV', 'ID', 'PR', 'DE', 'RS', 'RC'];

export const auditCategories = Object.freeze({
  'A.5': 'Organizacionais', 'A.6': 'Pessoas', 'A.7': 'Físicos', 'A.8': 'Tecnológicos', none: 'Sem categoria',
});

export function auditCategoryKeys(controlIds = []) {
  const keys = controlIds.map(id => /^A\.[5-8](?=\.)/.exec(id)?.[0]).filter(Boolean);
  return keys.length ? [...new Set(keys)] : ['none'];
}

export function classifyRiskScore(score, criteria = DEFAULT_CRITERIA) {
  if (score == null) return { score: null, label: 'Não avaliado', key: 'unknown' };
  if (score <= criteria.low) return { score, label: 'Baixo', key: 'low' };
  if (score <= criteria.moderate) return { score, label: 'Moderado', key: 'moderate' };
  if (score <= criteria.high) return { score, label: 'Alto', key: 'high' };
  return { score, label: 'Crítico', key: 'critical' };
}

export function riskLevel(probability, impact, criteria) {
  const score = probability == null || impact == null ? null : probability * impact;
  return classifyRiskScore(score, criteria);
}

export function riskAssessment(risk, criteria) {
  if (risk.probability != null && risk.impact != null) {
    return riskLevel(risk.probability, risk.impact, criteria);
  }
  const { reportedScore } = risk;
  if (Number.isInteger(reportedScore) && reportedScore >= 1 && reportedScore <= 25) {
    return { ...classifyRiskScore(reportedScore, criteria), reported: true };
  }
  return classifyRiskScore(null, criteria);
}

export function auditMetrics(criteria) {
  const counts = { conforming: 0, nonconforming: 0, notEvaluated: 0, notApplicable: 0 };
  for (const criterion of criteria) {
    switch (criterion.status) {
      case 'Conforme': counts.conforming++; break;
      case 'Não conforme': counts.nonconforming++; break;
      case 'Não aplicável': counts.notApplicable++; break;
      default: counts.notEvaluated++;
    }
  }
  const evaluated = counts.conforming + counts.nonconforming;
  return { total: criteria.length, ...counts, evaluated, rate: evaluated ? counts.conforming / evaluated * 100 : null };
}

const nistRating = value => Number.isInteger(value) && value >= 0 && value <= 4;
const mean = (items, key) => items.length ? items.reduce((sum, item) => sum + item[key], 0) / items.length : null;
const coverage = (evaluated, total) => total ? evaluated / total : null;

export function nistMetrics(practices) {
  const functions = NIST_FUNCTION_CODES.map(code => {
    const items = practices.filter(practice => practice.functionCode === code);
    const assessed = items.filter(practice => nistRating(practice.current) && nistRating(practice.target));
    const current = mean(assessed, 'current');
    const target = mean(assessed, 'target');
    const evaluated = assessed.length;
    const total = items.length;
    return { code, current, target, gap: evaluated ? target - current : null, evaluated, total, coverage: coverage(evaluated, total) };
  });
  const evaluated = functions.reduce((sum, item) => sum + item.evaluated, 0);
  const total = functions.reduce((sum, item) => sum + item.total, 0);
  const complete = functions.every(item => item.evaluated > 0);
  const largestGap = functions.reduce((largest, item) => {
    return item.gap !== null && (!largest || item.gap > largest.gap) ? item : largest;
  }, null);
  return {
    functions,
    current: complete ? mean(functions, 'current') : null,
    target: complete ? mean(functions, 'target') : null,
    gap: complete ? mean(functions, 'gap') : null,
    evaluated, total, coverage: coverage(evaluated, total), largestGap: largestGap?.code ?? null
  };
}
