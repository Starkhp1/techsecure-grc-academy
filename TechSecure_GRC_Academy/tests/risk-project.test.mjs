import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { riskAssessment } from '../src/grc-calculations.mjs';
import { uid } from '../src/domain.mjs';
import { renderRiskMatrix } from '../web/charts.js';
import { localRequest } from './transport.mjs';
import { readChange } from '../src/change-history.mjs';

const residualData = {
  probability: 2,
  impact: 3,
  controls: 'MFA com verificação de cobertura no escopo simulado.',
  rationale: 'O teste simulado reduz a probabilidade estimada e mantém consequências relevantes.',
};

function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'techsecure-risk-project-'));
  const app = createApp({ dataDir: directory });
  t.after(async () => {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const addUser = (username, first = false) => createUser(app.store, {
    username, name: `Conta de teste ${username}`, password: 'SenhaTesteGRC1234',
  }, first);
  const owner = addUser('projeto-riscos', true);
  const requestsFor = (user) => {
    const session = createSession(app.store, user.id);
    const cookie = `academy_session=${session.token}`;
    return {
      action: (data) => localRequest(app, '/api/action', {
        method: 'POST',
        headers: { origin: 'http://127.0.0.1:4387', cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      }),
      state: async () => (await localRequest(app, '/api/state', { headers: { cookie } })).json(),
      get: (pathname) => localRequest(app, pathname, { headers: { cookie } }),
    };
  };
  return { app, owner, addUser, requestsFor, ...requestsFor(owner) };
}

async function newRisk(action) {
  const response = await action({
    action: 'save-risk',
    data: { name: 'Cadastro sem pontuação', status: 'Identificado' },
  });
  assert.equal(response.status, 200);
  return (await response.json()).id;
}

function assess(action, risk, data = residualData, extra = {}) {
  return action({ action: 'assess-risk-residual', id: risk.id, revision: risk.revision, data, ...extra });
}

test('Cadastro sem fatores fica sem pontuação e fora das células da matriz', async (t) => {
  const { action, state } = fixture(t);
  const id = await newRisk(action);
  assert.match(id, /^RC-/);
  const current = await state();
  const risk = current.risks.find((record) => record.id === id);
  assert.equal(risk.probability, null);
  assert.equal(risk.impact, null);
  assert.equal(risk.probabilityResidual, null);
  assert.equal(risk.impactResidual, null);
  assert.deepEqual(riskAssessment(risk), { score: null, label: 'Não avaliado', key: 'unknown' });

  const consolidated = current.risks.find((record) => record.id === 'R-01');
  assert.equal(consolidated.probability, null);
  assert.equal(consolidated.impact, null);
  assert.equal(riskAssessment(consolidated).score, 12);
  assert.equal(riskAssessment(consolidated).reported, true);

  const matrix = renderRiskMatrix({ risks: current.risks, criteria: current.settings.criteria });
  assert.ok(matrix.includes('#/risk/R-02'));
  assert.ok(!matrix.includes(`#/risk/${id}`));
  assert.ok(!matrix.includes('#/risk/R-01'));
});

test('Residual manual exige fatores válidos, controles e justificativa e registra o histórico', async (t) => {
  const { app, owner, action, state } = fixture(t);
  const original = app.store.risk(owner.id, 'R-02');
  for (const invalid of [
    { probability: 0 }, { impact: 6 }, { probability: '2' }, { impact: null },
    { controls: '   ' }, { rationale: '   ' },
  ]) {
    assert.equal((await assess(action, original, { ...residualData, ...invalid })).status, 400);
  }
  assert.deepEqual(app.store.risk(owner.id, original.id), original);

  const saved = await assess(action, original);
  assert.equal(saved.status, 200);
  const response = await saved.json();
  const current = await state();
  const risk = current.risks.find((record) => record.id === original.id);
  assert.deepEqual(risk.residualAssessment, response.assessment);
  assert.equal(risk.residualAssessment.source, 'Avaliação manual');
  assert.equal(risk.residualAssessment.probability, 2);
  assert.equal(risk.residualAssessment.impact, 3);
  assert.equal(risk.residualAssessment.score, 6);
  assert.equal(risk.residualAssessment.classification, 'Moderado');
  assert.equal(risk.residualAssessment.controls, residualData.controls);
  assert.equal(risk.residualAssessment.rationale, residualData.rationale);
  assert.equal(risk.residualAssessment.criteriaVersion, current.settings.criteria.version);
  assert.ok(Number.isFinite(Date.parse(risk.residualAssessment.assessedAt)));
  assert.equal(riskAssessment(risk, current.settings.criteria).score, 20);
  // O estado traz o resumo; o antes/depois vem do registro completo (o mesmo que "Detalhes" abre).
  const summary = current.changes.find((entry) => entry.entity === original.id && entry.action === 'Avaliação manual do risco residual');
  const change = readChange(app.store, owner.id, summary.id);
  assert.equal(change.before.field, 'residualAssessment');
  assert.equal(change.after.field, 'residualAssessment');
  assert.deepEqual(change.after.value, risk.residualAssessment);
});

test('Edição inerente e encerramento do tratamento preservam a avaliação residual', async (t) => {
  const { app, owner, action } = fixture(t);
  const original = app.store.risk(owner.id, 'R-02');
  assert.equal((await assess(action, original)).status, 200);
  const assessed = app.store.risk(owner.id, original.id);

  const general = await action({ action: 'save-risk', id: original.id, revision: assessed.revision, data: {
    probability: 3, impact: 5, description: 'Contexto inerente revisado para o teste.',
  } });
  assert.equal(general.status, 200);
  const updated = app.store.risk(owner.id, original.id);
  assert.equal(riskAssessment(updated).score, 15);
  assert.deepEqual(updated.residualAssessment, assessed.residualAssessment);

  const generalBypass = await action({ action: 'save-risk', id: original.id, revision: updated.revision, data: {
    probabilityResidual: 1, impactResidual: 1, residualJustification: 'Alteração por formulário geral.',
  } });
  assert.equal(generalBypass.status, 400);
  const gridBypass = await action({ action: 'edit-grid-cell', type: 'risk', id: original.id,
    key: 'probabilityResidual', value: 1, previous: 2, origin: 'Edição na planilha',
  });
  assert.equal(gridBypass.status, 400);

  const treatment = await action({ action: 'save-plan', data: {
    riskId: original.id, title: 'Verificar MFA', strategy: 'Mitigar', owner: 'Equipe de TI',
    deadline: '2026-12-31', status: 'Concluído', controls: 'Verificar cobertura do MFA.',
    evidence: 'Resultado simulado da verificação no escopo.',
  } });
  assert.equal(treatment.status, 200);
  assert.deepEqual(app.store.risk(owner.id, original.id), updated);
});

test('Hipótese H-02 mantém origem histórica e é preservada quando chega avaliação manual', async (t) => {
  const { app, owner, action } = fixture(t);
  const original = app.store.risk(owner.id, 'R-02');
  assert.match(original.residualJustification, /H-02.*hipótese/i);
  assert.equal(original.residualAssessment, undefined);
  app.store.transaction(() => app.store.saveRisk(owner.id, {
    ...original, probabilityResidual: 2, impactResidual: 5,
  }, original.revision));
  const legacy = app.store.risk(owner.id, original.id);

  const unrelated = await action({ action: 'save-risk', id: legacy.id, revision: legacy.revision, data: {
    ...legacy, description: 'Atualização de descrição sem nova avaliação residual.',
  } });
  assert.equal(unrelated.status, 200);
  const updated = app.store.risk(owner.id, original.id);
  assert.equal(updated.probabilityResidual, 2);
  assert.equal(updated.impactResidual, 5);
  assert.equal(updated.residualJustification, original.residualJustification);
  assert.equal(updated.residualAssessment, undefined);

  assert.equal((await assess(action, updated)).status, 200);
  const manual = app.store.risk(owner.id, original.id);
  assert.equal(manual.residualAssessment.source, 'Avaliação manual');
  assert.deepEqual(manual.legacyResidualAssessment, {
    probability: 2, impact: 5, rationale: original.residualJustification,
  });
});

test('Avaliação residual isola contas e aceita uma gravação por revisão', async (t) => {
  const { app, owner, action, addUser, requestsFor } = fixture(t);
  const other = addUser('outra-conta-riscos');
  const otherRequests = requestsFor(other);
  const otherRisk = app.store.risk(other.id, 'R-02');
  assert.equal((await assess(action, otherRisk, residualData, { ownerId: other.id })).status, 403);

  const privateId = await newRisk(action);
  const privateRisk = app.store.risk(owner.id, privateId);
  assert.equal((await assess(otherRequests.action, privateRisk)).status, 404);
  assert.deepEqual(app.store.risk(other.id, otherRisk.id), otherRisk);

  const requests = await Promise.all([
    assess(action, privateRisk, { ...residualData, probability: 1 }),
    assess(action, privateRisk, { ...residualData, probability: 3 }),
  ]);
  assert.deepEqual(requests.map((response) => response.status).sort(), [200, 409]);
  const selected = await requests.find((response) => response.status === 200).json();
  const persisted = app.store.risk(owner.id, privateId);
  assert.deepEqual(persisted.residualAssessment, selected.assessment);
  assert.equal(persisted.revision, privateRisk.revision + 1);
  assert.equal(riskAssessment(persisted).score, null);
});

test('Histórico por risco pagina registros antigos e protege o acesso entre contas', async (t) => {
  const { app, owner, action, state, get, addUser, requestsFor } = fixture(t);
  const id = await newRisk(action);
  const other = addUser('outra-conta-historico');
  const otherRequests = requestsFor(other);
  const resource = `/api/risk-history/${encodeURIComponent(id)}`;
  app.store.transaction(() => {
    for (let index = 1; index <= 25; index += 1) {
      app.store.run('INSERT INTO change_log VALUES(?,?,?,?,?,?,?)', uid(), owner.id, id,
        'Ajuste antigo do risco', JSON.stringify({ value: index - 1 }), JSON.stringify({ value: index }),
        `2020-01-${String(index).padStart(2, '0')}T12:00:00.000Z`);
    }
    for (let index = 0; index < 501; index += 1) {
      app.store.log(owner.id, 'R-03', 'Evento de outro risco', null, { index });
    }
    app.store.log(other.id, id, 'Registro da outra conta', null, { value: 'privado' });
  });
  assert.equal((await localRequest(app, resource)).status, 401);
  assert.equal((await otherRequests.get(resource)).status, 404);
  assert.ok(!(await state()).changes.some((change) => change.action === 'Ajuste antigo do risco'));

  const firstResponse = await get(resource);
  assert.equal(firstResponse.status, 200);
  const first = await firstResponse.json();
  assert.equal(first.changes.length, 20);
  assert.ok(Number.isInteger(first.nextCursor));
  const nextResponse = await get(`${resource}?cursor=${first.nextCursor}`);
  assert.equal(nextResponse.status, 200);
  const next = await nextResponse.json();
  assert.equal(next.changes.length, 6);
  assert.equal(next.nextCursor, null);
  const all = [...first.changes, ...next.changes];
  assert.equal(new Set(all.map((change) => change.id)).size, all.length);
  assert.ok(all.every((change) => change.entity === id && change.action !== 'Registro da outra conta'));
  assert.deepEqual(all.filter((change) => change.action === 'Ajuste antigo do risco').map((change) => change.after.value),
    Array.from({ length: 25 }, (_, index) => 25 - index));
});
