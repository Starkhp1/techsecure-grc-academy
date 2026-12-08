// Notas de coerência entre projetos: explicam por que um critério de auditoria pode estar Conforme
// enquanto o risco ou a prática NIST relacionados continuam com exposição alta.
// A nota só aparece enquanto a situação descrita for verdadeira nos dados.
import { riskAssessment } from '../src/grc-calculations.mjs';

const pairs = [
  {
    criterion: 'AUD-08', risk: 'R-09',
    text: 'O critério AUD-08 (Conscientização) ficou Conforme porque a amostra apresentou registros de treinamento. '
      + 'O R-09 (engenharia social e phishing) continua com nível alto: a auditoria verificou a existência do controle '
      + 'na amostra, e o risco mede a exposição, que depende da eficácia do treinamento.',
  },
  {
    criterion: 'AUD-10', risk: 'R-10', practice: 'DE-01',
    text: 'O critério AUD-10 (Registros de eventos) ficou Conforme porque os registros amostrados estavam protegidos. '
      + 'O R-10 continua com nível alto e a prática NIST DE-01 segue em nível inicial: proteger os registros não é o mesmo '
      + 'que monitorá-los e responder a incidentes.',
  },
];

function applies(state, pair) {
  const catalog = state.phase1?.catalog;
  const criterion = catalog?.auditCriteria?.find(item => item.id === pair.criterion);
  const risk = state.risks?.find(item => item.id === pair.risk);
  if (criterion?.status !== 'Conforme' || !risk) return false;
  return ['high', 'critical'].includes(riskAssessment(risk, state.settings?.criteria).key);
}

export function coherenceNotes(state, id) {
  return pairs.filter(pair => [pair.criterion, pair.risk, pair.practice].includes(id) && applies(state, pair)).map(pair => pair.text);
}

export function renderCoherenceNotes(state, id, escape) {
  return coherenceNotes(state, id).map(text =>
    `<div class="notice coherence-note" role="note"><strong>Coerência entre projetos.</strong> ${escape(text)}</div>`).join('');
}
