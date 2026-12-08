import { check, now, rating, riskLevel, text } from './domain.mjs';

export function preserveResidualAssessment(risk, data) {
  const message = 'Use Avaliar risco residual para alterar os fatores ou a fundamentação.';
  for (const field of ['probabilityResidual', 'impactResidual']) {
    if (Object.hasOwn(data, field)) check(rating(data[field]) === (risk[field] ?? null), message);
  }
  if (Object.hasOwn(data, 'residualJustification')) {
    check(text(data.residualJustification ?? '') === (risk.residualJustification ?? '').trim(), message);
  }
}

export function assessRiskResidual(store, ownerId, { id, revision, data }) {
  check(typeof id === 'string' && id.length <= 120 && Number.isInteger(revision), 'Informe o risco e a revisão em avaliação.');
  check(data && typeof data === 'object' && !Array.isArray(data), 'Informe os dados da avaliação residual.');
  const probability = rating(data.probability, false);
  const impact = rating(data.impact, false);
  const controls = text(data.controls ?? '');
  const rationale = text(data.rationale ?? '');
  check(controls.length >= 3, 'Informe os controles considerados na avaliação.');
  check(rationale.length >= 3, 'Fundamente a probabilidade e o impacto residuais.');

  return store.transaction(() => {
    const risk = store.risk(ownerId, id);
    check(risk.revision === revision, 'O registro foi atualizado em outra janela. Recarregue antes de salvar.', 409);
    const { criteria } = JSON.parse(store.one('SELECT data FROM settings WHERE owner_id = ?', ownerId).data);
    const { score, label } = riskLevel(probability, impact, criteria);
    const current = risk.residualAssessment;
    if (current?.probability === probability && current.impact === impact && current.controls === controls
      && current.rationale === rationale && current.criteriaVersion === criteria.version) {
      return { id, assessment: current, message: 'Avaliação residual já registrada.' };
    }

    const historical = {
      probability: risk.probabilityResidual ?? null,
      impact: risk.impactResidual ?? null,
      rationale: risk.residualJustification ?? '',
    };
    const hasHistorical = historical.probability !== null || historical.impact !== null || Boolean(historical.rationale);
    if (!current && hasHistorical) risk.legacyResidualAssessment = historical;

    const assessment = {
      source: 'Avaliação manual', assessedAt: now(), probability, impact, score, classification: label,
      controls, rationale, criteriaVersion: criteria.version,
    };
    risk.residualAssessment = assessment;
    risk.probabilityResidual = probability;
    risk.impactResidual = impact;
    risk.residualJustification = rationale;
    store.saveRisk(ownerId, risk, revision, {
      recordType: 'risk', field: 'residualAssessment', origin: 'Avaliação manual do risco residual',
      previous: current ?? (hasHistorical ? historical : null), value: assessment,
    });
    return { id, assessment, message: 'Avaliação residual registrada.' };
  });
}
