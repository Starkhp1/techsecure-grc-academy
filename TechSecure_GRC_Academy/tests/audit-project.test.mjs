import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { localRequest } from './transport.mjs';

const origin = 'http://127.0.0.1:4387';
const hypothetical = 'Dado hipotético da simulação';

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-audit-project-'));
  const app = createApp({ dataDir: directory });
  t.after(async () => { await app.close(); rmSync(directory, { recursive: true, force: true }); });
  const account = (username, admin = false) => {
    const user = createUser(app.store, { username, name: 'Conta de teste ' + username, password: 'TesteAuditoriaGRC1234' }, admin);
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    const get = (url) => localRequest(app, url, { headers: { cookie } });
    return {
      user, get,
      action: (data) => localRequest(app, '/api/action', { method: 'POST', headers: {
        origin, cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json',
      }, body: JSON.stringify(data) }),
      state: async () => (await get('/api/state')).json(),
    };
  };
  return { app, account };
}

const criterion = (state, id) => state.phase1.catalog.auditCriteria.find(record => record.id === id);
const corrective = (state, id) => state.phase1.catalog.auditActions.find(record => record.id === id);
const metrics = state => state.phase1.metrics.audit;
const saveRecord = (user, type, record, fields) => user.action({
  action: 'save-audit-record', type, id: record.id, revision: record.revision ?? 0, data: { ...record, ...fields },
});
const newFinding = {
  action: 'create-audit-finding', criterionId: 'AUD-12', title: 'Resultado do exercício de recuperação', priority: 'Alta',
  conclusion: 'No exercício simulado, o ambiente excedeu o tempo acordado de recuperação.', correction: 'Revisar o cronograma do exercício.',
  correctiveAction: 'Rever o procedimento de recuperação', responsible: 'Infraestrutura', deadlineDays: 20,
  expectedEvidence: 'Resultado de novo exercício com tempos documentados.',
};

test('A amostra inicial tem 12 critérios, nove constatações vinculadas e 18,18% sobre avaliados', async t => {
  const auditor = fixture(t).account('auditoria-base', true);
  const state = await auditor.state();
  const catalog = state.phase1.catalog;
  assert.equal(catalog.auditPlan[0].durationBusinessDays, 5);
  assert.deepEqual(catalog.auditCriteria.map(record => record.id), Array.from({ length: 12 }, (_, index) => `AUD-${String(index + 1).padStart(2, '0')}`));
  assert.deepEqual(metrics(state), { total: 12, conforming: 2, nonconforming: 9, notEvaluated: 1, notApplicable: 0, evaluated: 11, rate: 2 / 11 * 100 });
  assert.equal(metrics(state).rate.toFixed(2), '18.18');
  for (const item of catalog.auditCriteria) {
    assert.equal(item.origin, hypothetical);
    for (const key of ['references','criterion','question','expectedEvidence','presentedEvidence','status','observations','riskIds','owner','actionId','dueDays','actionStatus','closingEvidence']) {
      assert.ok(Object.hasOwn(item, key), `${item.id} · ${key}`);
    }
    assert.equal(catalog.auditFindings.some(finding => finding.criterionId === item.id), item.status === 'Não conforme');
  }
  assert.equal(catalog.auditFindings.length, 9);
  assert.deepEqual(catalog.auditFindings.filter(item => item.id.startsWith('NC-')).map(item => [item.id, item.criterionId, item.priority]), [
    ['NC-01', 'AUD-04', 'Crítica'], ['NC-02', 'AUD-03', 'Alta'], ['NC-03', 'AUD-06', 'Alta'],
  ]);
  assert.equal(catalog.auditActions.length, 9);
  assert.ok(catalog.auditActions.every(item => item.status === 'Pendente' && item.responsible && item.deadlineDays));
  assert.equal(catalog.auditReport[0].sections.length, 11);
});

test('Evidência insuficiente mantém AUD-12 fora do cálculo até a decisão explícita', async t => {
  const { account } = fixture(t);
  const auditor = account('auditoria-evidencia', true);
  const initial = await auditor.state();
  const recovery = criterion(initial, 'AUD-12');
  assert.equal((await saveRecord(auditor, 'audit-criterion', recovery, { status: 'Não conforme' })).status, 400);
  assert.equal((await auditor.action({ action: 'edit-grid-cell', type: 'audit-criterion', id: recovery.id,
    key: 'status', value: 'Não conforme', previous: 'Não avaliado', origin: 'Edição na planilha' })).status, 400);
  assert.equal((await auditor.action(newFinding)).status, 400);

  const invalid = await auditor.action({ action: 'save-audit-evidence', criterionId: recovery.id, kind: 'apresentada',
    title: 'Anexo inválido', description: 'Documento de teste do exercício.', file: { filename: 'falso.pdf', mime: 'application/pdf', base64: Buffer.from('texto comum').toString('base64') } });
  assert.equal(invalid.status, 400);
  const registered = await auditor.action({ action: 'save-audit-evidence', criterionId: recovery.id, kind: 'apresentada',
    title: 'Teste simulado de recuperação', description: 'O exercício registrou tempo acima do limite acordado.',
    file: { filename: 'atestacao.txt', mime: 'text/plain', base64: Buffer.from('Registro simulado do exercício.').toString('base64') } });
  assert.equal(registered.status, 200);
  const { id } = await registered.json();
  const afterEvidence = await auditor.state();
  assert.equal(criterion(afterEvidence, recovery.id).status, 'Não avaliado');
  assert.deepEqual(metrics(afterEvidence), metrics(initial));
  assert.equal(afterEvidence.auditEvidence[0].origin, hypothetical);
  assert.equal(afterEvidence.auditEvidence[0].filename, 'atestacao.txt');
  assert.equal(afterEvidence.auditEvidence[0].data, undefined);
  const download = await auditor.get(`/api/audit/evidence/${id}`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /atestacao\.txt/);
  const other = account('auditoria-outra-conta');
  assert.equal((await other.get(`/api/audit/evidence/${id}`)).status, 404);
  assert.deepEqual((await other.state()).auditEvidence, []);
  assert.equal((await auditor.action({ ...newFinding, ownerId: other.user.id })).status, 403);

  assert.equal((await saveRecord(auditor, 'audit-criterion', recovery, { status: 'Não conforme' })).status, 200);
  const finding = await auditor.action(newFinding);
  assert.equal(finding.status, 200);
  assert.equal((await finding.json()).id, 'CONST-AUD-12');
  assert.equal((await auditor.action(newFinding)).status, 409);
  const updated = await auditor.state();
  assert.equal(metrics(updated).evaluated, 12);
  assert.equal(metrics(updated).nonconforming, 10);
  assert.equal(corrective(updated, 'AC-AUD-12').status, 'Pendente');
  assert.equal(criterion(updated, recovery.id).actionId, 'AC-AUD-12');
  assert.ok(updated.phase1.links.some(item => item.fromId === 'CONST-AUD-12' && item.toId === 'AC-AUD-12'));
});

test('Editar o plano e registrar encerramento mantém a avaliação independente e gera histórico', async t => {
  const auditor = fixture(t).account('auditoria-encerramento', true);
  const start = await auditor.state();
  const plan = start.phase1.catalog.auditPlan[0];
  const action = corrective(start, 'AC-AUD-04');
  assert.equal((await saveRecord(auditor, 'audit-plan', plan, { objective: 'Avaliar o cenário de estudo com critérios acordados.', durationBusinessDays: 6 })).status, 200);
  assert.equal((await saveRecord(auditor, 'audit-plan', plan, { objective: 'Alteração com versão anterior.' })).status, 409);
  const closure = { responsible: 'TI', deadlineDays: 25, status: 'Concluído mediante registro' };
  assert.equal((await saveRecord(auditor, 'action', action, closure)).status, 400);
  assert.equal((await auditor.action({ action: 'save-audit-evidence', criterionId: 'AUD-04', kind: 'encerramento',
    title: 'Registro simulado de encerramento', description: 'A equipe documentou o resultado do teste de autenticação.' })).status, 200);
  assert.equal((await saveRecord(auditor, 'action', action, closure)).status, 200);

  const current = await auditor.state();
  assert.equal(current.phase1.catalog.auditPlan[0].durationBusinessDays, 6);
  assert.equal(corrective(current, action.id).deadlineDays, 25);
  assert.equal(corrective(current, action.id).status, closure.status);
  assert.equal(criterion(current, 'AUD-04').status, 'Não conforme');
  assert.deepEqual(metrics(current), metrics(start));
  assert.deepEqual(current.phase1.metrics.nist, start.phase1.metrics.nist);
  const auditHistory = await (await auditor.get('/api/audit/history')).json();
  assert.ok(auditHistory.changes.some(item => item.entity === plan.id && item.before.durationBusinessDays === 5 && item.after.durationBusinessDays === 6));
  assert.ok(auditHistory.changes.some(item => item.entity === action.id && item.before.status === 'Pendente' && item.after.status === closure.status));
  assert.ok(auditHistory.changes.some(item => item.entity === 'AUD-04' && item.after.kind === 'encerramento'));
});

test('O histórico de auditoria pagina somente as alterações da própria conta', async t => {
  const { app, account } = fixture(t);
  const auditor = account('auditoria-historico', true);
  const other = account('auditoria-historico-outra');
  for (let index = 0; index < 22; index++) app.store.log(auditor.user.id, 'AUD-04', `Alteração ${index}`, null, { index });
  app.store.log(auditor.user.id, 'R-02', 'Alteração do risco', null, { field: 'impact' });
  app.store.log(other.user.id, 'AUD-04', 'Alteração privada', null, { field: 'status' });
  const first = await (await auditor.get('/api/audit/history')).json();
  assert.equal(first.changes.length, 20);
  assert.ok(Number.isSafeInteger(first.nextCursor));
  assert.equal(first.changes[0].action, 'Alteração 21');
  const second = await (await auditor.get(`/api/audit/history?cursor=${first.nextCursor}`)).json();
  assert.deepEqual(second.changes.map(item => item.action), ['Alteração 1', 'Alteração 0']);
  assert.equal(second.nextCursor, null);
  assert.equal((await auditor.get('/api/audit/history?cursor=abc')).status, 400);
});
