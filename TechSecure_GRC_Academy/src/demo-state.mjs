import { DEFAULT_CRITERIA, STAGES, FIELDS, policySections, nistFunctions, nistReferences, docRubric, metrics } from './domain.mjs';
import { readDashboard } from './dashboard.mjs';
import { referencePhase1 } from './phase1.mjs';
import { project1Scenarios } from './project1.mjs';
import { seedRisks } from './seed.mjs';
import { referenceTourCatalog } from './tour-content.mjs';
import { tourValues } from './tour-state.mjs';
import { appVersion } from './app-version.mjs';
import { neutralContent } from './content-origin.mjs';
import { applyApprovedLinks } from './trace-links.mjs';
import { readPublicLinks } from './public-links.mjs';

export const stateMeta = { stages: STAGES, fields: FIELDS, policySections, nistFunctions, nistReferences, docRubric };

// O conteúdo público não traz preparação para entrevista: sem respostas modelo no glossário, sem cartões
// de entrevista e sem o cronograma pessoal de estudo (telas que só existem no modo Privado).
function publicPhase1(phase1) {
  const catalog = phase1.catalog;
  return { ...phase1, catalog: { ...catalog, interviewCards: [], studySchedule: [],
    glossary: (catalog.glossary ?? []).map(({ interviewAnswer, ...concept }) => concept) } };
}

// Only repository-authored reference records are used. An authenticated session
// or Store must never be needed to produce the public response.
export function demoState() {
  const phase1 = publicPhase1(referencePhase1());
  const origin = 'Dado hipotético da simulação';
  const simulationRisks = project1Scenarios();
  const baseline = new Map(seedRisks().map(risk => [risk.id, risk]));
  const risks = simulationRisks.map(({ id, name, score, controls }) => {
    const risk = baseline.get(id);
    return { ...risk, name, controls, source: origin, reportedScore: score, reportedScoreSource: origin,
      stage: 0, status: 'Identificado', revision: 0 };
  });
  const plans = simulationRisks.map(({ id, name, controls }) => ({
    id: 'TR-' + id, riskId: id, title: 'Tratamento — ' + name, controls, strategy: 'Mitigar', owner: '',
    status: 'Pendente', implementationStatus: 'Não comprovada', elaborationStatus: 'Elaborado', source: origin,
  }));
  const state = {
    readOnly: true, appVersion, phase1, risks, plans, meta: stateMeta, settings: { criteria: DEFAULT_CRITERIA, profile: {} },
    documents: [], versions: [], reviews: [], changes: [], attempts: [], evaluations: [], drafts: {},
    auditEvidence: [], evidenceFiles: [],
  };
  // Vínculos aprovados no modo Privado (public-links.json), validados contra as sugestões da referência.
  const linked = applyApprovedLinks(state, readPublicLinks()).state;
  const snapshot = { ...linked, metrics:metrics(linked), dashboard:readDashboard(null,null,linked) };
  return neutralContent({ ...snapshot, ...referenceTourCatalog(), tourProgress:null, tourValues:tourValues(snapshot) });
}
