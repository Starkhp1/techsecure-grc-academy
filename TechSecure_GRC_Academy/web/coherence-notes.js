// Alertas de coerência entre projetos (MELHORIAS 1.10 e 3.5). A verificação é automática: aponta um critério de
// auditoria Conforme cujo risco ligado está com nível Alto ou Crítico, ou cuja prática NIST ligada está em nível
// inicial (0 ou 1). Quando a situação já tem explicação registrada, a nota mostra a explicação; nos demais casos,
// aparece como "possível inconsistência". O alerta só existe enquanto a situação for verdadeira nos dados.
import { riskAssessment } from '../src/grc-calculations.mjs';

const explanations = [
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
export const lowPracticeLevel = 1;

const unique = values => [...new Set(values.filter(Boolean))];
const joinList = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;

export function coherenceAlerts(state) {
  const catalog = state.phase1?.catalog;
  const links = state.phase1?.links ?? [];
  if (!catalog) return [];
  const alerts = [];
  for (const criterion of catalog.auditCriteria ?? []) {
    if (criterion.status !== 'Conforme') continue;
    const riskIds = unique([...links.filter(link => link.fromType === 'risk' && link.relation === 'evaluated-by'
      && link.toType === 'audit-criterion' && link.toId === criterion.id).map(link => link.fromId), ...(criterion.riskIds ?? [])]);
    const risks = riskIds.flatMap(id => {
      const risk = state.risks?.find(item => item.id === id);
      const level = risk && riskAssessment(risk, state.settings?.criteria);
      return level && ['high', 'critical'].includes(level.key) ? [{ id, score: level.score, label: level.label }] : [];
    });
    const practiceIds = unique(links.filter(link => link.fromType === 'audit-criterion' && link.fromId === criterion.id
      && link.relation === 'related-practice' && link.toType === 'nist-practice').map(link => link.toId));
    const practices = practiceIds.flatMap(id => {
      const practice = catalog.nistPractices?.find(item => item.id === id);
      return practice && practice.current != null && practice.current <= lowPracticeLevel ? [{ id, current: practice.current }] : [];
    });
    if (!risks.length && !practices.length) continue;
    const known = explanations.find(item => item.criterion === criterion.id && risks.some(risk => risk.id === item.risk));
    const controls = criterion.controlIds ?? [];
    const parts = [
      ...risks.map(risk => `o ${risk.id} está com nível ${risk.label} (${risk.score}/25)`),
      ...practices.map(practice => `a prática NIST ${practice.id} está no nível ${practice.current} de 4`),
    ];
    const text = known?.text ?? `O ${criterion.id} (${criterion.title}) ficou Conforme${controls.length ? `, avaliando o ${joinList(controls)}` : ''}, `
      + `mas ${joinList(parts)}. Pode ser intencional (a auditoria verifica a existência do controle na amostra, e o risco `
      + 'mede a exposição); confira a amostra ou registre a explicação.';
    alerts.push({ criterion: criterion.id, controls, risks: risks.map(risk => risk.id), practices: practices.map(practice => practice.id),
      explained: Boolean(known), text });
  }
  return alerts;
}

const involves = (alert, id) => [alert.criterion, ...alert.controls, ...alert.risks, ...alert.practices].includes(id);

export function coherenceNotes(state, id) {
  return coherenceAlerts(state).filter(alert => involves(alert, id)).map(alert => alert.text);
}

export function renderCoherenceNotes(state, id, escape) {
  return coherenceAlerts(state).filter(alert => involves(alert, id)).map(alert =>
    `<div class="notice coherence-note" role="note"><strong>${alert.explained ? 'Coerência entre projetos.' : 'Possível inconsistência.'}</strong> ${escape(alert.text)}</div>`).join('');
}
