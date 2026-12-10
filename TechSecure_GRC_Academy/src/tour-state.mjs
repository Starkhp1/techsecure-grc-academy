import { check } from './domain.mjs';
import { DEFAULT_CRITERIA, auditMetrics, nistMetrics, riskAssessment } from './grc-calculations.mjs';
import { tourCopy, tourOrigin, tourSteps } from './tour-content.mjs';
import { neutralContent } from './content-origin.mjs';

export const quickTourSteps = new Set(['dashboard-posture','risks-cell','psi-overview','audit-indicator',
  'nist-profiles','trace-r02','portfolio-simulation','portfolio-files']);
const allowedRoutes = new Set(['quick',...tourCopy.routes.map(route=>route.id)]);
const nistNames = {
  GV:'Govern', ID:'Identify', PR:'Protect', DE:'Detect', RS:'Respond', RC:'Recover',
};
const missing = 'Não avaliado';
const decimal = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const formatNumber = value => Number.isFinite(value) ? decimal.format(value) : missing;
const factor = value => Number.isInteger(value) && value >= 1 && value <= 5;

function brief(value) {
  const words = String(value ?? '').trim().replace(/[.\s]+$/,'').match(/\S+/g) ?? [];
  const excerpt = words.slice(0,12).join(' ');
  if (words.length>12 || excerpt.length>120) return excerpt.slice(0,119)+'…';
  return excerpt || 'informação indisponível';
}

const assessmentLabel = ({score,label}) => score == null ? label : score+' · '+label;

export function tourValues(state) {
  const risks = state.risks ?? [];
  const catalog = state.phase1?.catalog ?? {};
  const criteria = state.settings?.criteria ?? DEFAULT_CRITERIA;
  const { low, moderate, high } = criteria;
  const example = risks.find(risk=>risk.id==='R-02') ?? {};
  const riskLevel = assessmentLabel(riskAssessment(example,criteria));
  const mapped = risks.filter(risk=>factor(risk.probability) && factor(risk.impact)).length;
  const riskCell = factor(example.probability) && factor(example.impact)
    ? 'P'+example.probability+' × I'+example.impact : missing;
  const top = state.dashboard?.posture?.risks?.[0];
  const auditCriteria = catalog.auditCriteria ?? [];
  const auditStatus = id => auditCriteria.find(criterion=>criterion.id===id)?.status ?? missing;
  const audit = state.phase1?.metrics?.audit ?? auditMetrics(auditCriteria);
  const actions = catalog.auditActions ?? [];
  const nist = state.phase1?.metrics?.nist ?? nistMetrics(catalog.nistPractices ?? []);
  const nistActions = catalog.nistActions ?? [];
  const largest = nist.functions.find(item=>item.code===nist.largestGap);
  const roadmapDays = Math.max(0,...nistActions.map(item=>item.deadlineDays ?? 0));
  const pending = values => values.filter(item=>item.status==='Pendente').length;
  return {
    topRisk:top ? top.id+' · '+assessmentLabel(top) : missing, mapped, riskLevel, riskCell,
    riskAsset:brief(example.asset), riskThreat:brief(example.threat), riskVulnerability:brief(example.vulnerability),
    riskConsequence:brief(example.consequences || example.description),
    low, moderate, high, moderateStart:low+1, highStart:moderate+1, criticalStart:high+1,
    sections:catalog.policySections?.length ?? 0,
    auditTotal:audit.total, conforming:audit.conforming, nonconforming:audit.nonconforming,
    notEvaluated:audit.notEvaluated, evaluated:audit.evaluated, rate:audit.rate == null ? missing : formatNumber(audit.rate)+'%',
    aud04Status:auditStatus('AUD-04'), aud12Status:auditStatus('AUD-12'),
    auditActions:actions.length, auditPending:pending(actions),
    current:formatNumber(nist.current), target:formatNumber(nist.target), gap:formatNumber(nist.gap),
    largest:nistNames[nist.largestGap] ?? missing, largestGap:formatNumber(largest?.gap),
    nistHasGaps:Boolean(largest),
    coverage:nist.total ? nist.evaluated+'/'+nist.total : missing,
    nistActions:nistActions.length, nistPending:pending(nistActions), roadmapDays,
  };
}

export function seedTour(store) {
  const insert = store.db.prepare('INSERT INTO tour_steps (id,position,origin,data) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING');
  store.transaction(()=>{
    for (const [position,{id,origin,...data}] of tourSteps.entries()) {
      insert.run(id,position,origin,JSON.stringify(data));
    }
    store.run("INSERT INTO tour_copy (id,origin,data) VALUES ('default',?,?) ON CONFLICT(id) DO NOTHING",
      tourOrigin,JSON.stringify(tourCopy));
  });
}

export function readTourCatalog(store) {
  const copy = store.one("SELECT origin,data FROM tour_copy WHERE id='default'");
  return neutralContent({
    tourQuickStepIds:[...quickTourSteps],
    tourSteps:store.all('SELECT id,origin,data FROM tour_steps ORDER BY position,id')
      .map(row=>({ ...JSON.parse(row.data),id:row.id,origin:row.origin })),
    tourCopy:{ ...JSON.parse(copy.data),origin:copy.origin },
  });
}

export function readTourProgress(store,owner) {
  const row = store.one('SELECT route,step_id AS stepId,completed FROM tour_progress WHERE owner_id=?',owner);
  return row ? { ...row,completed:Boolean(row.completed) } : null;
}

export function saveTourProgress(store,owner,{route,stepId,completed}) {
  check(typeof route==='string' && allowedRoutes.has(route),'Percurso do tour inválido.');
  check(typeof stepId==='string' && stepId.length<=64 && typeof completed==='boolean','Progresso do tour inválido.');
  const row = store.one("SELECT json_extract(data,'$.project') AS project FROM tour_steps WHERE id=?",stepId);
  check(row && (route==='full' || row.project===route || (route==='quick' && quickTourSteps.has(stepId))),
    'Passo indisponível neste percurso do tour.');
  // O Tour rápido não guarda ponto de retomada: a tabela só aceita os percursos completos (e mudar essa regra
  // exigiria recriá-la). O pedido válido é aceito sem gravar, e o progresso salvo do tour completo é preservado.
  if (route==='quick') return { tourProgress:readTourProgress(store,owner), ignored:true };
  store.run(`INSERT INTO tour_progress (owner_id,route,step_id,completed) VALUES (?,?,?,?)
    ON CONFLICT(owner_id) DO UPDATE SET route=excluded.route,step_id=excluded.step_id,completed=excluded.completed
    WHERE route<>excluded.route OR step_id<>excluded.step_id OR completed<>excluded.completed`,owner,route,stepId,Number(completed));
  return { tourProgress:{route,stepId,completed} };
}
