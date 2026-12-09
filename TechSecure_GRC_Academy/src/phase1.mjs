import { readFileSync } from 'node:fs';
import { ensureTraceEvents, readTraceEvents } from './trace-approval.mjs';
import { ensureIndicatorSnapshots } from './indicator-snapshots.mjs';
import { activeApprovals, revokedLinkKeys, traceLinkKey } from './trace-links.mjs';
import { now } from './domain.mjs';
import { auditMetrics, nistMetrics } from './grc-calculations.mjs';
import { CONTENT_ORIGINS } from './content-origin.mjs';
import { migrateNistContext, nistContextLinks, seedNistContext } from './nist-project.mjs';
import {
  policySectionsV2, isoControlsV2, auditCriteriaV2, auditFindingsV2, auditActionsV2, auditPlanV2, auditReportV2
} from './phase1-policy-audit.mjs';
import {
  nistPracticesV2, nistActionsV2, riskModelsV2, glossaryV2, interviewCardsV2, studyScheduleV2
} from './phase1-learning-nist.mjs';
import { clauseNotesFor, policyDocument, proposedControls, proposedPolicySections } from './policy-proposals.mjs';
import { currentReferenceText } from './content-origin.mjs';

const migrationId = 'grc-phase1-v1';
// Fase 4: seções propostas da PSI e controles do Anexo A citados por elas. Entram só os registros que faltam.
const policyProposalsMigration = 'grc-psi-propostas-v1';
const allPolicySections = [...policySectionsV2, ...proposedPolicySections];
const allIsoControls = [...isoControlsV2, ...proposedControls];
const {reference: modelOrigin, hypothetical: simulationOrigin} = CONTENT_ORIGINS;

const portfolioReflections = ['portfolioReflections', 'portfolio-reflection', [{
  id: 'PORTFOLIO-REFERENCIA',
  source: modelOrigin,
  conclusions: [
    'A avaliação simulada identificou fragilidades nos controles selecionados, especialmente em acessos, autenticação, vulnerabilidades, recuperação, classificação de informações, fornecedores e incidentes.',
    'Os riscos R-02, R-03 e R-06 aparecem nos quatro projetos, e a rastreabilidade entre eles transforma a análise em plano de ação.',
    'Os dados são hipotéticos: o percentual de conformidade de 18,18% refere-se à amostra simulada e não representa certificação.',
  ],
  lessons: [
    'Correção resolve a situação identificada e ação corretiva trata a causa.',
    'Ausência de informação não é não conformidade sem critério aplicável e evidência.',
    'Concluir uma ação não eleva o perfil NIST sem reavaliação com evidência.',
    'Risco residual exige avaliação dos controles considerados.',
    'A escala 0 a 4 é didática e não representa os Tiers oficiais do NIST.',
  ],
}], modelOrigin];

// As ações têm IDs distintos por origem, mas compartilham a mesma entidade de destino.
const catalogGroups = [
  ['riskModels', 'risk', riskModelsV2, simulationOrigin],
  ['policySections', 'policy', allPolicySections, modelOrigin],
  ['isoControls', 'control', allIsoControls, modelOrigin],
  ['auditCriteria', 'audit-criterion', auditCriteriaV2, simulationOrigin],
  ['auditFindings', 'finding', auditFindingsV2, simulationOrigin],
  ['auditActions', 'action', auditActionsV2, simulationOrigin],
  ['auditPlan', 'audit-plan', [auditPlanV2], simulationOrigin],
  ['auditReport', 'audit-report', [auditReportV2], modelOrigin],
  ['nistPractices', 'nist-practice', nistPracticesV2, simulationOrigin],
  ['nistActions', 'action', nistActionsV2, simulationOrigin],
  ['glossary', 'glossary', glossaryV2, modelOrigin],
  ['interviewCards', 'interview', interviewCardsV2, modelOrigin],
  ['studySchedule', 'study-day', studyScheduleV2, modelOrigin],
  portfolioReflections,
];

const practicesByCriterion = new Map([
  ['AUD-01', 'GV-01'], ['AUD-02', 'ID-01'], ['AUD-03', 'PR-01'], ['AUD-04', 'PR-01'],
  ['AUD-05', 'PR-02'], ['AUD-06', 'RC-01'], ['AUD-09', 'GV-02'], ['AUD-10', 'DE-01'],
  ['AUD-11', 'RS-01'], ['AUD-12', 'RC-01']
]);
const nistActionsByCriterion = new Map([
  ['AUD-01', 'AN-PSI'], ['AUD-02', 'AN-INVENTARIO'], ['AUD-03', 'AN-REVOGACAO'], ['AUD-04', 'AN-MFA'],
  ['AUD-05', 'AN-VULNERABILIDADES'], ['AUD-06', 'AN-RESTAURACAO'], ['AUD-07', 'AN-CLASSIFICACAO'],
  ['AUD-09', 'AN-FORNECEDORES'], ['AUD-11', 'AN-INCIDENTES']
]);

function catalogLinks() {
  const links = [];
  const link = (...values) => links.push(values);
  for (const section of allPolicySections) {
    for (const riskId of section.riskIds) link('risk', riskId, 'policy', section.id, 'addressed-by');
    for (const controlId of section.controlIds) link('policy', section.id, 'control', controlId, 'references-control');
  }
  for (const criterion of auditCriteriaV2) {
    for (const controlId of criterion.controlIds) link('control', controlId, 'audit-criterion', criterion.id, 'tested-by');
    for (const riskId of criterion.riskIds) link('risk', riskId, 'audit-criterion', criterion.id, 'evaluated-by');
    const practiceId = practicesByCriterion.get(criterion.id);
    if (practiceId) link('audit-criterion', criterion.id, 'nist-practice', practiceId, 'related-practice');
  }
  for (const finding of auditFindingsV2) {
    link('audit-criterion', finding.criterionId, 'finding', finding.id, 'produces-finding');
    const practiceId = practicesByCriterion.get(finding.criterionId);
    if (practiceId) link('finding', finding.id, 'nist-practice', practiceId, 'related-practice');
  }
  for (const action of auditActionsV2) {
    link('audit-criterion', action.criterionId, 'action', action.id, 'planned-action');
    link('finding', action.findingId, 'action', action.id, 'corrected-by');
    const nistActionId = nistActionsByCriterion.get(action.criterionId);
    if (nistActionId) link('action', action.id, 'action', nistActionId, 'related-action');
  }
  for (const action of nistActionsV2) {
    for (const practiceId of action.practiceIds) link('nist-practice', practiceId, 'action', action.id, 'improved-by');
  }
  return links;
}

const catalogRecords = ([group, type, records, origin]) => records.map(record => ({ origin, source: 'Anexo A', ...record }));
const catalogMetrics = catalog => ({ audit: auditMetrics(catalog.auditCriteria), nist: nistMetrics(catalog.nistPractices) });

function seedMissingPortfolioReflections(store) {
  const [group, type] = portfolioReflections;
  const [record] = catalogRecords(portfolioReflections);
  // Instalações que já concluíram a Fase 1 recebem somente este modelo.
  store.run(`INSERT INTO grc_catalog(owner_id, type, id, data, risk_id)
    SELECT id, ?, ?, ?, NULL FROM users
    WHERE NOT EXISTS (SELECT 1 FROM grc_catalog WHERE owner_id = users.id AND type = ? AND id = ?)
    ON CONFLICT(owner_id, type, id) DO NOTHING`,
  type, record.id, JSON.stringify({ ...record, group }), type, record.id);
}

// Metadados das cláusulas vêm do código (conteúdo de referência) e são anexados na leitura, sem gravar no banco.
function withClauseNotes(catalog) {
  const policySections = (catalog.policySections ?? []).map(section => {
    const notes = clauseNotesFor(section.id);
    return notes.length ? { ...section, clauseNotes: notes } : section;
  });
  return { ...catalog, policySections };
}

export function referencePhase1() {
  const catalog = Object.fromEntries(catalogGroups.map(group => [group[0], catalogRecords(group)]));
  const links = [...catalogLinks(), ...nistContextLinks.map(link => [...link, 'practice-context'])]
    .map(([fromType, fromId, toType, toId, relation]) => ({ fromType, fromId, toType, toId, relation }));
  return { catalog: withClauseNotes(catalog), links, legacyPolicySections: [], policyDocument, metrics: catalogMetrics(catalog) };
}

export function seedPhase1(store, owner) {
  const apply = () => {
    const findRisk = store.db.prepare('SELECT id FROM risks WHERE owner_id = ? AND id = ?');
    const insert = store.db.prepare(`INSERT INTO grc_catalog(owner_id, type, id, data, risk_id) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(owner_id, type, id) DO NOTHING`);
    for (const definition of catalogGroups) {
      const [group, type] = definition;
      for (const record of catalogRecords(definition)) {
        const data = { ...record, group };
        const riskId = type === 'risk' ? findRisk.get(owner, record.id)?.id ?? null : null;
        insert.run(owner, type, record.id, JSON.stringify(data), riskId);
      }
    }
    const link = store.db.prepare(`INSERT INTO grc_links(owner_id, from_type, from_id, to_type, to_id, relation)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`);
    for (const values of catalogLinks()) link.run(owner, ...values);
    seedNistContext(store, owner);
  };
  if (store.db.isTransaction) return apply();
  return store.transaction(apply);
}

export function migratePhase1(store) {
  const applied = () => store.one('SELECT id FROM app_migrations WHERE id = ?', migrationId);
  const migrated = !applied() && store.transaction(() => {
    if (applied()) return false;
    store.db.exec(readFileSync(new URL('./phase1-schema.sql', import.meta.url), 'utf8'));
    for (const { id } of store.all('SELECT id FROM users')) seedPhase1(store, id);
    store.run('INSERT INTO app_migrations(id, applied_at) VALUES (?, ?)', migrationId, now());
    return true;
  });
  migrateNistContext(store);
  if (!migrated) seedMissingPortfolioReflections(store);
  migratePolicyProposals(store);
  migrateGlossaryPhase4(store);
  ensureTraceEvents(store);
  ensureIndicatorSnapshots(store);
  return migrated;
}

// Reaplica a semente com INSERT … DO NOTHING: entram as seções e os controles novos e seus vínculos; nenhum
// registro existente é alterado, inclusive as seções editadas pelo usuário.
function migratePolicyProposals(store) {
  if (store.one('SELECT id FROM app_migrations WHERE id = ?', policyProposalsMigration)) return false;
  return store.transaction(() => {
    if (store.one('SELECT id FROM app_migrations WHERE id = ?', policyProposalsMigration)) return false;
    for (const { id } of store.all('SELECT id FROM users')) seedPhase1(store, id);
    store.run('INSERT INTO app_migrations(id, applied_at) VALUES (?, ?)', policyProposalsMigration, now());
    return true;
  });
}

// Fase 4 · 4E: conceitos novos do glossário (critério de aceitação e rastreabilidade) entram pela semente,
// com INSERT … DO NOTHING; nenhum registro existente é alterado.
const glossaryPhase4Migration = 'grc-glossario-fase4-v1';
function migrateGlossaryPhase4(store) {
  if (store.one('SELECT id FROM app_migrations WHERE id = ?', glossaryPhase4Migration)) return false;
  return store.transaction(() => {
    if (store.one('SELECT id FROM app_migrations WHERE id = ?', glossaryPhase4Migration)) return false;
    for (const { id } of store.all('SELECT id FROM users')) seedPhase1(store, id);
    store.run('INSERT INTO app_migrations(id, applied_at) VALUES (?, ?)', glossaryPhase4Migration, now());
    return true;
  });
}

export function readPhase1(store, owner) {
  const catalog = Object.fromEntries(catalogGroups.map(([group]) => [group, []]));
  for (const row of store.all('SELECT data FROM grc_catalog WHERE owner_id = ? ORDER BY rowid', owner)) {
    const { group, ...record } = JSON.parse(row.data);
    catalog[group].push(record);
  }
  // Vínculo aprovado e depois revogado continua gravado, mas deixa de valer (o último evento é a revogação).
  const traceEvents = readTraceEvents(store, owner);
  const revoked = revokedLinkKeys(traceEvents);
  const links = store.all(`SELECT from_type AS fromType, from_id AS fromId, to_type AS toType, to_id AS toId, relation
    FROM grc_links WHERE owner_id = ? ORDER BY from_type, from_id, to_type, to_id, relation`, owner)
    .filter(link => link.fromType !== 'risk' || !revoked.has(traceLinkKey(link)));
  const legacyPolicySections = store.all(`SELECT c.id AS sectionId, d.id AS documentId, d.version,
    json_extract(c.data, '$.legacyIndex') = 0 AS combined
    FROM grc_catalog c JOIN documents d ON d.owner_id = c.owner_id AND d.kind = 'policy'
      AND json_extract(d.data, '$.section') = json_extract(c.data, '$.legacyIndex')
    WHERE c.owner_id = ? AND c.type = 'policy' ORDER BY c.id, d.id`, owner)
    .map(row => ({ ...row, combined: Boolean(row.combined) }));
  return {
    catalog: currentReferenceText(withClauseNotes(catalog)), links, legacyPolicySections, policyDocument,
    metrics: catalogMetrics(catalog), traceApprovals: activeApprovals(traceEvents)
  };
}
