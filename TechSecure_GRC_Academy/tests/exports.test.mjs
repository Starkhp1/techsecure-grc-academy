import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createUser } from '../src/auth.mjs';
import { demoState } from '../src/demo-state.mjs';
import { nistFunctions, policySections } from '../src/domain.mjs';
import { CONTENT_ORIGINS, displaySources } from '../src/content-origin.mjs';
import { buildExportData, exportFilename, exportsByKind, policySeal, simulationNotice, simulationSeal } from '../web/export-data.js';
import { workbookBlob, workbookModel } from '../web/export-xlsx.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { policyDocxBlob } from '../web/export-docx.js';
import { reportPdfBlob } from '../web/export-pdf.js';
import { buildReport } from '../web/export-report.js';
import { collectExportView } from '../web/export-ui.js';
import { dataGridCsv, gridFilterHref, renderDataGrid } from '../web/data-grid.js';
import { buildShareableExportData, reservedText, shareableCell } from '../web/export-privacy.js';
import { reportText } from '../web/exports.js';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-exports-'));
  assert.equal(path.dirname(directory), path.resolve(tmpdir()));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const user = createUser(app.store, { username: 'teste-exportacoes', name: 'Conta de teste', password: 'TesteExportacoes2026' }, true);
  return { app, user, state: () => ({ ...app.academy.state(user), meta: { nistFunctions, policySections } }) };
}

async function parts(blob) {
  const ZIP = Buffer.from(await blob.arrayBuffer());
  const files = new Map();
  let pos = 0;
  while (ZIP.readUInt32LE(pos) === 0x04034b50) {
    assert.equal(ZIP.readUInt16LE(pos + 8), 0);
    const bytes = ZIP.readUInt32LE(pos + 18);
    const name = ZIP.readUInt16LE(pos + 26);
    const begin = pos + 30 + name + ZIP.readUInt16LE(pos + 28);
    files.set(ZIP.toString('utf8', pos + 30, pos + 30 + name), ZIP.toString('utf8', begin, begin + bytes));
    pos = begin + bytes;
  }
  assert.equal(ZIP.readUInt32LE(pos), 0x02014b50);
  return files;
}

test('Visão atual inclui todas as linhas filtradas, inclusive de outras páginas, e só as seções PSI visíveis', () => {
  const rows = Array.from({ length: 10 }, (_, index) => ({ id: `R-${index}`, result: index % 2 ? 'Crítico' : 'Alto' }));
  const href = gridFilterHref('#/risks','riscos',{ result:'Crítico' });
  const route = { name: 'risks', query: new URLSearchParams(href.split('?')[1]) };
  const html = renderDataGrid({ id:'riscos', label:'Riscos', rows, columns:[{key:'id',label:'ID'},{key:'result',label:'Resultado',groupable:true}],
    scope:'teste-exportacoes', pageSize:2, query:route.query, syncUrl:true });
  assert.equal((html.match(/data-grid-row=/g) ?? []).length, 2);
  assert.deepEqual(collectExportView({ querySelector: selector => selector.includes('riscos') ? {} : null }, route),
    { risks: ['R-1','R-3','R-5','R-7','R-9'] });
  const root = { querySelector: selector => selector === '[data-policy-query]' ? {value:'testes de restauração'} : null,
    querySelectorAll: () => [{dataset:{policySection:'PSI-10'}}] };
  assert.deepEqual(collectExportView(root, { name:'policy', query:new URLSearchParams() }), { policy:['PSI-10'] });
});

test('PDFs e DOCX usam os textos e recortes salvos, sem acrescentar registros fora da seleção', async t => {
  const { app, user, state } = fixture(t);
  const content = 'Redação salta do registro & contém a versão efetivamente salva.';
  await app.academy.action(user, { action:'save-policy-section', expectedVersion:0,
    data:{ sectionId:'PSI-06', content, origin:CONTENT_ORIGINS.author } });
  const data = buildExportData(state(), { selection: { risks:['R-02'], policy:['PSI-06'], auditCriteria:['AUD-04'], practices:['RS-02'] },
    scope: 'Visão atual', now: new Date('2026-11-25T14:00:00Z') });
  assert.equal(exportFilename('policy', 'pdf', data), 'TechSecure_P2_PSI_v0.9_2026-11-25.pdf');
  assert.deepEqual(data.risks.map(item=>item.id), ['R-02']);
  assert.ok(data.plans.every(item=>item.riskId==='R-02'));
  assert.equal(data.historicalProject1, null);
  assert.deepEqual(data.audit.findings.map(item=>item.id), ['NC-01']);
  assert.equal(data.audit.metrics.evaluated, 1);
  assert.equal(data.audit.metrics.rate, 0);
  assert.equal(data.nist.metrics.evaluated, 1);
  assert.equal(data.nist.metrics.current, null);
  assert.deepEqual(data.nist.actions.map(item=>item.practiceIds), [['RS-02']]);
  const doc = await parts(policyDocxBlob(data));
  assert.match(doc.get('word/document.xml'), /Redação salta do registro &amp; contém a versão efetivamente salva/);
  assert.match(doc.get('word/document.xml'), new RegExp(policySeal));
  assert.ok(doc.get('word/document.xml').includes(simulationNotice));
  assert.ok(doc.get('word/document.xml').includes(CONTENT_ORIGINS.author));
  assert.doesNotMatch(doc.get('word/document.xml'), /PSI-01|PSI-13/);
  assert.match(doc.get('word/footer1.xml'), new RegExp(simulationSeal));
  assert.match(doc.get('word/footer1.xml'), /w:instr="PAGE"/);
  const completeDoc = await parts(policyDocxBlob(buildExportData(state())));
  assert.match(completeDoc.get('word/document.xml'), /<w:tbl>/);
  assert.match(completeDoc.get('word/document.xml'), /w:pStyle w:val="Heading2"/);
  assert.doesNotMatch(completeDoc.get('word/document.xml'), /### 4\.1|\*\*Pública:\*\*/);

  for (const kind of Object.keys(exportsByKind)) {
    const report = buildReport(data, kind);
    assert.ok(report.sections.length >= 1);
    assert.match(await reportPdfBlob(data,kind).text(), /^%PDF-1\.4\n/);
  }
  assert.equal(buildReport(data,'audit').sections.length,11);
  const policyBlocks = buildReport(data,'policy').sections;
  assert.equal(policyBlocks[0].title,'Controle documental');
  assert.ok(policyBlocks.find(item=>item.title.startsWith('PSI-06')).blocks.includes(content));
  assert.ok(policyBlocks.find(item=>item.title.startsWith('PSI-06')).blocks.some(block=>String(block).startsWith('Indicador sugerido 6.3')));
  assert.equal(buildReport(data,'portfolio').sections.filter(item=>item.newPage).length,4);
});

test('Todos os formatos de compartilhamento preservam o recorte e reservam identificadores e texto livre', async t => {
  const { app, user, state } = fixture(t);
  const records = state();
  const secrets = ['Ana Pessoa Particular', 'usuario-reservado', 'pessoal@exemplo.test', '431.250.390-17',
    'sk-test-segredo-ficticio', 'C:\\Users\\ArquivoPrivado', '/home/conta/arquivo', 'provedor-interno-89', 'anexo-protegido.txt'];
  const content = secrets.join('\n');
  await app.academy.action(user, { action: 'save-policy-section', expectedVersion: 0,
    data: { sectionId: 'PSI-06', content, origin: CONTENT_ORIGINS.reference } });
  const draft = state();
  draft.risks[1].owner = secrets[0];
  draft.risks[1].description = content;
  draft.risks.push({ ...draft.risks[1], id: 'RC-329abc40', name: secrets[0] });
  draft.auditEvidence = [{ id: user.id, criterionId: 'AUD-04', kind: 'apresentada', title: secrets[2],
    filename: secrets[8], description: content }];
  draft.settings.profile.presentation = content;
  draft.integration = { model: secrets[7] };
  draft.csrf = secrets[4];
  draft.user.username = secrets[1];
  const reference = demoState();
  draft.plans[0].authorSource = CONTENT_ORIGINS.reference;
  assert.equal(shareableCell(draft, reference)(displaySources(draft.plans[0]).authorSource, 'authorSource'), CONTENT_ORIGINS.reference);
  const data = buildShareableExportData(draft, reference, { selection: { risks: ['R-02','RC-329abc40'],
    policy: ['PSI-06'], auditCriteria: ['AUD-04'], practices: ['RS-02'] }, scope: 'Visão atual' });
  assert.deepEqual(data.risks.map(risk => risk.id), ['R-02','R-EXT-01']);
  assert.equal(data.risks[0].current.score, 20);
  assert.equal(data.policy[0].label, 'Versão 1');
  assert.equal(data.policy[0].content, reservedText);
  assert.equal(data.audit.metrics.rate, 0);
  assert.equal(data.nist.metrics.evaluated, 1);
  assert.equal(data.nist.metrics.current, null);
  assert.equal(records.phase1.catalog.policySections.length, 20);
  assert.equal(draft.documents.find(doc => doc.kind === 'policy-section').data.content, content);
  const book = await parts(workbookBlob(data,'portfolio'));
  const doc = await parts(policyDocxBlob(data));
  const pdf = await reportPdfBlob(data,'portfolio').text();
  const visiblePdf = Array.from(pdf.matchAll(/<([0-9a-f]+)> Tj/gi), match => Buffer.from(match[1], 'hex').toString('latin1')).join('\n');
  renderDataGrid({ id: 'privacy-test', label: 'Riscos', rows: draft.risks.filter(risk => risk.id === 'RC-329abc40'),
    columns: [{ key: 'id', label: 'ID' }, { key: 'name', label: 'Título' }, { key: 'owner', label: 'Responsável' }] });
  const csv = dataGridCsv('privacy-test', shareableCell(draft, reference));
  assert.match(csv, /R-EXT-01/);
  const outputs = [JSON.stringify(data), ...book.values(), ...doc.values(), pdf, visiblePdf, csv,
    reportText(buildReport(data,'project1'))].join('\n');
  assert.match(outputs, new RegExp(reservedText));
  for (const value of [...secrets, user.id, 'RC-329abc40']) assert.ok(!outputs.includes(value), value);
});

test('Exportações usam a versão da Academy e distinguem o status do plano da comprovação', async t => {
  const { state } = fixture(t);
  const snapshot = state();
  const reference = demoState();
  const packageVersion = JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
  snapshot.plans[0].status = 'Concluído';
  const data = buildShareableExportData(snapshot, reference);
  assert.equal(data.appVersion,packageVersion);
  const riskReport = buildReport(data,'project1');
  const readable = reportText(riskReport,simulationSeal);
  assert.ok(readable.startsWith(simulationNotice));
  assert.match(readable,/Situação do plano — Concluído/);
  assert.match(readable,/Comprovação da implementação — Não comprovada/);
  assert.match(readable,/Validação anterior registrada/);
  assert.doesNotMatch(readable,/Evidência verificada|Conclusão validada/);
  assert.doesNotMatch(JSON.stringify(data),/"(?:progress|study|studied|portfolioProgress)":/);
  const pdf = await reportPdfBlob(data,'project1').text();
  const printed = Array.from(pdf.matchAll(/<([0-9a-f]+)> Tj/gi), match => Buffer.from(match[1], 'hex').toString('latin1'));
  assert.ok(printed.join(' ').replaceAll('\u0097','—').includes(simulationNotice));
  assert.ok(printed.some(line=>line.startsWith('v'+packageVersion+' · ')));
  const doc = await parts(policyDocxBlob(data));
  assert.ok(doc.get('word/footer1.xml').includes('Minuta v0.9 · Academy v'+packageVersion));
  const xlsx = await parts(workbookBlob(data,'policy'));
  assert.ok(xlsx.get('xl/worksheets/sheet1.xml').includes(simulationNotice));
  assert.ok(xlsx.get('xl/worksheets/sheet3.xml').includes(CONTENT_ORIGINS.reference));
});

test('Excel do portfólio preserva a origem de uma referência copiada e distingue o texto autoral', async t => {
  const { app, user, state } = fixture(t);
  const source = state().phase1.catalog.portfolioReflections[0].conclusions[0];
  await app.academy.action(user, { action:'save-document', kind:'portfolio',
    data:{ conclusions:source, lessons:'Redação original registrada na conta para o teste.' } });
  const model = workbookModel(buildWorkbookData(state(),demoState()));
  const reflections = model.sheets.find(sheet=>sheet.name==='Conclusões e Lições aprendidas');
  assert.deepEqual(reflections.rows, [
    ['Conclusões',source,CONTENT_ORIGINS.reference],
    ['Lições aprendidas',reservedText,CONTENT_ORIGINS.author],
  ]);
});
