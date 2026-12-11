import { riskAssessment, riskLevel } from '../src/grc-calculations.mjs';
import { riskMatrixPosition } from './risk-matrix.js';
import { canonicalResponsible } from '../src/responsible-names.mjs';

export const matrixRoutes = new Set(['matriz','risks','dashboard','portfolio']);
export const matrixFilterKeys = ['process','owner','planStatus','strategy'];
export const matrixMode = query => ['residual','compare'].includes(query.get('mode')) ? query.get('mode') : 'inherent';
export const matrixSelection = query => ['p','i','missing'].some(key=>query.has(key));
// Nível usado pelo filtro "level": no modo residual, o da última avaliação residual (a mesma cor da célula);
// nos demais modos, o nível inerente registrado. Sem avaliação residual, o risco não tem nível residual.
export function matrixLevel(risk, mode, criteria) {
  if (mode!=='residual') return riskAssessment(risk,criteria).label;
  const position = riskMatrixPosition(risk,'residual');
  return position ? riskLevel(position.probability,position.impact,criteria).label : null;
}
const collate = value => String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const sortLabels = (a,b) => a.localeCompare(b,'pt-BR');

export function matrixFilterOptions(state) {
  const options = records => [...new Set(records.filter(value=>typeof value==='string'&&value.trim()))].sort(sortLabels);
  return {
    process:options((state.risks??[]).map(risk=>risk.process)),
    owner:options((state.risks??[]).map(risk=>canonicalResponsible(risk.owner))),
    planStatus:options((state.plans??[]).map(plan=>plan.status)),
    strategy:options([...(state.plans??[]).map(plan=>plan.strategy),...(state.risks??[]).map(risk=>risk.strategy)]),
  };
}

export function matrixRiskRows(state, query, { select = true } = {}) {
  const { risks = [], plans = [] } = state;
  const text = collate(query.get('q'));
  const severity = query.get('level');
  const mode = matrixMode(query);
  const probability = Number(query.get('p')), impact = Number(query.get('i'));
  const missing = query.get('missing')==='1';
  const process = query.get('process'), owner = query.get('owner'), status = query.get('status');
  const planStatus = query.get('planStatus'), strategy = query.get('strategy');
  const plansByRisk = new Map();
  if (planStatus||strategy) for (const plan of plans) {
    if (!plansByRisk.has(plan.riskId)) plansByRisk.set(plan.riskId,[]);
    plansByRisk.get(plan.riskId).push(plan);
  }
  return risks.filter(risk=>{
    if (text&&!collate([risk.id,risk.name,risk.asset,risk.description].join(' ')).includes(text)) return false;
    if (severity&&matrixLevel(risk,mode,state.settings.criteria)!==severity) return false;
    if ((process&&risk.process!==process)||(owner&&canonicalResponsible(risk.owner)!==owner)||(status&&risk.status!==status)) return false;
    if (planStatus||strategy) {
      const linked = plansByRisk.get(risk.id) ?? [];
      const matches = linked.some(plan=>(!planStatus||plan.status===planStatus)&&(!strategy||plan.strategy===strategy));
      if (!matches&&(linked.length||planStatus||risk.strategy!==strategy)) return false;
    }
    if (!select) return true;
    const position = riskMatrixPosition(risk,mode);
    if (missing) return !position;
    if (mode==='residual'&&!position) return false;
    // URLs antigas aceitam um único fator como filtro.
    const factors = mode==='residual' ? position : risk;
    return (!probability||factors?.probability===probability)&&(!impact||factors?.impact===impact);
  });
}

export function matrixHref(name, query, { mode = matrixMode(query), probability, impact, risk, missing } = {}) {
  const path = matrixRoutes.has(name) && name !== 'risks' ? name : 'matriz';
  const next = new URLSearchParams(query);
  for (const key of ['p','i','mode','risk','missing']) next.delete(key);
  if (mode==='residual'||mode==='compare') next.set('mode',mode);
  if (probability) next.set('p',probability);
  if (impact) next.set('i',impact);
  if (risk) next.set('risk',risk);
  if (missing) next.set('missing','1');
  return '#/'+path+(next.size?'?'+next:'');
}

export function matrixReturnHref(hash) {
  return /^#\/(?:matriz|risks|dashboard|portfolio)(?:\?[^#]*)?$/.test(hash??'') ? hash.replace(/^#\/risks\b/, '#/matriz') : '#/matriz';
}
