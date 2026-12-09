// Fase 4 · bloco 4A: seções propostas da PSI, controles novos do Anexo A, miolo documental, indicadores das
// cláusulas e contagem dinâmica de seções.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../src/store.mjs';
import { createUser } from '../src/auth.mjs';
import { now, riskAssessment, uid } from '../src/domain.mjs';
import { readPhase1, referencePhase1 } from '../src/phase1.mjs';
import { isoControlsV2, policySectionsV2 } from '../src/phase1-policy-audit.mjs';
import { clauseNotesFor, policyClauseNotes, policyDocument, proposedControls, proposedPolicySections } from '../src/policy-proposals.mjs';
import { currentReferenceText } from '../src/content-origin.mjs';
import { publicDataset } from '../src/public-dataset.mjs';
import { buildShareableExportData } from '../web/export-privacy.js';
import { policyDocxBlob } from '../web/export-docx.js';
import { buildReport } from '../web/export-report.js';
import { workbookBlob } from '../web/export-xlsx.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { policyCounts, policyCoverage, policySectionCountText, renderClauseNotes, renderPolicyDocument } from '../web/policy-document.js';
import { officeParts, officeText } from './document-text.mjs';

const proposedIds = ['PSI-14', 'PSI-15', 'PSI-16', 'PSI-17', 'PSI-18', 'PSI-19', 'PSI-20'];
const sectionNumber = id => Number(id.slice(4));

function directory(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'grc-4a-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  return dir;
}

test('PSI tem as 13 seções originais intactas e 7 propostas complementares com cláusulas, riscos e controles', () => {
  const { catalog, links } = referencePhase1();
  const sections = catalog.policySections;
  assert.equal(sections.length, 20);
  for (const original of policySectionsV2) {
    const current = sections.find(section => section.id === original.id);
    assert.equal(current.content, original.content, original.id);
    assert.equal(current.title, original.title, original.id);
    assert.ok(!current.proposal, original.id);
  }
  assert.deepEqual(sections.filter(section => section.proposal).map(section => section.id), proposedIds);
  const controls = new Set(catalog.isoControls.map(control => control.id));
  for (const section of proposedPolicySections) {
    const clauses = section.content.match(/^\d+\.\d+\. /gm) ?? [];
    assert.ok(clauses.length >= 4 && clauses.length <= 7, `${section.id}: ${clauses.length} cláusulas`);
    assert.ok(clauses.every(clause => clause.startsWith(sectionNumber(section.id) + '.')), section.id);
    assert.ok(section.riskIds.length > 0 && section.controlIds.length > 0, section.id);
    assert.ok(section.controlIds.every(id => controls.has(id)), section.id);
    assert.match(section.status, /^Proposta complementar — versão 0\.9/);
    for (const riskId of section.riskIds) {
      assert.ok(links.some(link => link.fromType === 'risk' && link.fromId === riskId && link.toType === 'policy' && link.toId === section.id), `${riskId} → ${section.id}`);
    }
  }
  assert.equal(catalog.isoControls.length, isoControlsV2.length + proposedControls.length);
  assert.equal(new Set(catalog.isoControls.map(control => control.id)).size, catalog.isoControls.length, 'controles sem repetição');
  assert.deepEqual(proposedControls.map(control => control.id), ['A.5.23', 'A.6.8', 'A.7.1', 'A.7.2', 'A.7.4', 'A.7.5', 'A.7.10',
    'A.7.11', 'A.7.14', 'A.8.10', 'A.8.16', 'A.8.17', 'A.8.20', 'A.8.21', 'A.8.22', 'A.8.24', 'A.8.32']);
});

test('Indicadores sugeridos e critérios das cláusulas são referência: cláusula existe e critério existe', () => {
  const { catalog } = referencePhase1();
  const criteria = new Set(catalog.auditCriteria.map(item => item.id));
  for (const [clause, note] of Object.entries(policyClauseNotes)) {
    const section = catalog.policySections.find(item => sectionNumber(item.id) === Number(clause.split('.')[0]));
    assert.ok(section?.content.includes(clause + '. ') || section?.content.includes(`### ${clause} — `), `cláusula ${clause} existe`);
    assert.ok(['KPI', 'KRI'].includes(note.kind), clause);
    if (note.criterionId) assert.ok(criteria.has(note.criterionId), `${clause}: ${note.criterionId}`);
  }
  assert.deepEqual(catalog.policySections.find(item => item.id === 'PSI-06').clauseNotes, clauseNotesFor('PSI-06'));
  const html = renderClauseNotes(catalog.policySections.find(item => item.id === 'PSI-06'));
  assert.match(html, /Indicador sugerido/);
  assert.match(html, /href="#\/audit\/AUD-04"/);
  assert.match(html, /data-glossary-id="kpi"|kpi/);
  assert.equal(renderClauseNotes({ clauseNotes: [] }), '');
});

test('Miolo documental: tudo pendente, ligado à AC-AUD-01 e com cobertura calculada dos vínculos', () => {
  const state = publicDataset();
  assert.ok(policyDocument.approvalFlow.every(step => step.status === 'Pendente'));
  assert.equal(policyDocument.control.formalizationActionId, 'AC-AUD-01');
  const html = renderPolicyDocument(state);
  for (const text of ['Controle documental', 'Definições', 'Documentos relacionados', 'Matriz de responsabilidades (RACI)',
    'Exceções e sanções', 'Fluxo de aprovação', 'Cobertura da política', 'AC-AUD-01']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Aprovad[ao]<|Implementad[ao]|Verificad[ao]/);
  assert.deepEqual(policyCounts(state), { total: 20, original: 13, proposed: 7 });
  assert.equal(policySectionCountText(state), '20 seções (13 originais e 7 propostas complementares)');
  const coverage = policyCoverage(state);
  assert.equal(coverage.risks.length, 10);
  assert.equal(coverage.uncoveredRisks.length, 0);
  assert.equal(coverage.controls.length, 31);
  assert.ok(coverage.controls.find(item => item.id === 'A.8.24').sections.includes('PSI-17'));
});

test('Migração acrescenta as propostas sem alterar registros existentes nem revisões da PSI', t => {
  const dir = directory(t);
  let store = new Store(dir, { importReport: false });
  const owner = createUser(store, { name: 'Participante 4A', username: 'bloco-4a', password: 'SenhaLocalTeste123' }, true);
  // Simula um banco anterior ao 4A: sem as linhas novas nem o registro da migração.
  const removed = [...proposedIds, ...proposedControls.map(item => item.id)];
  const marks = removed.map(() => '?').join(',');
  store.run(`DELETE FROM grc_links WHERE owner_id = ? AND (to_id IN (${marks}) OR from_id IN (${marks}))`, owner.id, ...removed, ...removed);
  store.run(`DELETE FROM grc_catalog WHERE owner_id = ? AND type = 'policy' AND id IN (${proposedIds.map(() => '?').join(',')})`, owner.id, ...proposedIds);
  store.run(`DELETE FROM grc_catalog WHERE owner_id = ? AND type = 'control' AND id IN (${proposedControls.map(() => '?').join(',')})`, owner.id, ...proposedControls.map(item => item.id));
  store.run("DELETE FROM app_migrations WHERE id = 'grc-psi-propostas-v1'");
  const edited = JSON.parse(store.one("SELECT data FROM grc_catalog WHERE owner_id = ? AND type = 'policy' AND id = 'PSI-01'", owner.id).data);
  store.run("UPDATE grc_catalog SET data = ? WHERE owner_id = ? AND type = 'policy' AND id = 'PSI-01'",
    JSON.stringify({ ...edited, content: 'Texto do banco anterior, que deve permanecer.' }), owner.id);
  const documentId = uid();
  const revision = JSON.stringify({ sectionId: 'PSI-06', content: 'Revisão salva antes da migração.' });
  store.run('INSERT INTO documents VALUES(?,?,?,?,?,?)', documentId, owner.id, 'policy-section', revision, 1, now());
  assert.equal(readPhase1(store, owner.id).catalog.policySections.length, 13);
  const before = store.all('SELECT * FROM documents ORDER BY rowid');
  store.close();

  store = new Store(dir, { importReport: false });
  try {
    const { catalog, links } = readPhase1(store, owner.id);
    assert.equal(catalog.policySections.length, 20);
    assert.equal(catalog.policySections.find(item => item.id === 'PSI-01').content, 'Texto do banco anterior, que deve permanecer.');
    assert.deepEqual(store.all('SELECT * FROM documents ORDER BY rowid'), before);
    assert.ok(links.some(link => link.fromId === 'R-04' && link.toId === 'PSI-17'));
    assert.ok(proposedControls.every(control => catalog.isoControls.some(item => item.id === control.id)));
    assert.equal(store.all("SELECT id FROM app_migrations WHERE id = 'grc-psi-propostas-v1'").length, 1);
    const rows = store.one('SELECT COUNT(*) AS total FROM grc_catalog WHERE owner_id = ?', owner.id).total;
    store.close();
    store = new Store(dir, { importReport: false });
    assert.equal(store.one('SELECT COUNT(*) AS total FROM grc_catalog WHERE owner_id = ?', owner.id).total, rows, 'repetir não duplica');
  } finally { store.close(); }
});

test('Textos antigos com "13 seções" são trocados só na exibição; números do portfólio não mudam', t => {
  const old = 'A versão 0.9 é uma minuta educacional com 13 seções e sem aprovação institucional.';
  assert.doesNotMatch(currentReferenceText({ text: old }).text, /13 seções/);
  assert.doesNotMatch(currentReferenceText('Os IDs PSI-01 a PSI-13 identificam as seções.'), /PSI-13/);
  const sources = ['src', 'web'].flatMap(folder => readdirSync(new URL(`../${folder}/`, import.meta.url))
    .filter(name => /\.(?:m?js)$/.test(name)).map(name => [`${folder}/${name}`, readFileSync(new URL(`../${folder}/${name}`, import.meta.url), 'utf8')]));
  for (const [name, source] of sources) {
    if (name === 'src/content-origin.mjs') continue;
    assert.doesNotMatch(source, /minuta educacional com 13 seções|PSI-01 a PSI-13 identificam/, name);
  }
  const { metrics } = referencePhase1();
  assert.ok(Math.abs(metrics.audit.rate - 2 / 11 * 100) < 1e-10);
  assert.ok(Math.abs(metrics.nist.current - 2 / 3) < 1e-10);
  assert.ok(Math.abs(metrics.nist.target - 37 / 12) < 1e-10);
  assert.ok(Math.abs(metrics.nist.gap - 29 / 12) < 1e-10);
  const store = new Store(directory(t), { importReport: false });
  try {
    const owner = createUser(store, { name: 'Participante 4A', username: 'bloco-4a-num', password: 'SenhaLocalTeste123' }, true);
    assert.equal(riskAssessment(store.risk(owner.id, 'R-02')).score, 20);
  } finally { store.close(); }
});

test('Exportações levam as propostas, o controle documental e a data do recorte nas propriedades do DOCX', async () => {
  const state = publicDataset();
  const data = buildShareableExportData(state, state, { now: new Date('2026-11-25T14:00:00Z') });
  assert.equal(data.policy.length, 20);
  assert.equal(data.policy.filter(item => item.label.startsWith('Proposta complementar')).length, 7);
  const parts = new Map(officeParts(Buffer.from(await policyDocxBlob(data).arrayBuffer())));
  assert.match(parts.get('docProps/core.xml'), /<dcterms:created [^>]*>2026-11-25T12:00:00Z</);
  const text = officeText([...parts]);
  for (const value of ['Controle documental', 'PSI-17', 'Criptografia', 'Proposta complementar v0.9', 'AC-AUD-01', 'Indicadores sugeridos', '6.3 · KPI'])
    assert.ok(text.includes(value), value);
  const report = buildReport(data, 'policy');
  assert.equal(report.sections[0].title, 'Controle documental');
  assert.ok(report.sections[0].blocks.some(block => String(block).includes('20 (13 originais e 7 propostas complementares)')));
  const book = new Map(officeParts(Buffer.from(await workbookBlob(buildWorkbookData(state, state), 'policy').arrayBuffer())));
  const shared = [...book].filter(([name]) => name.startsWith('xl/')).map(([, xml]) => xml).join('');
  for (const value of ['Indicador sugerido', 'Tipo de indicador', 'Critério de auditoria relacionado', 'PSI-20', 'A.8.32'])
    assert.ok(shared.includes(value), value);
});
