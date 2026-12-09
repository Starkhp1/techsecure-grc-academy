import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { Store } from '../src/store.mjs';
import { createSession, createUser } from '../src/auth.mjs';
import { now, riskAssessment, uid } from '../src/domain.mjs';
import { auditMetrics, classifyRiskScore, nistMetrics } from '../src/grc-calculations.mjs';
import { migratePhase1, readPhase1, seedPhase1 } from '../src/phase1.mjs';
import { localRequest } from './transport.mjs';

const legacyTables = [
  'users', 'sessions', 'risks', 'exercise_states', 'attempts', 'evaluations',
  'plans', 'documents', 'document_versions', 'reviews', 'settings', 'change_log',
  'public_portfolios', 'evidence_files', 'tutor_messages',
];

function makeDirectory(t) {
  const temporaryRoot = path.resolve(tmpdir());
  const directory = mkdtempSync(path.join(temporaryRoot, 'grc-phase1-'));
  assert.equal(path.dirname(path.resolve(directory)), temporaryRoot);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function makeUser(store, username = 'fase1-participante', first = true) {
  return createUser(store, { name: 'Participante de teste', username, password: 'SenhaLocalTeste123' }, first);
}

function snapshotLegacy(store) {
  return Object.fromEntries(legacyTables.map(table => [table, store.all(`SELECT * FROM ${table} ORDER BY rowid`)]));
}

function ranges(prefix, count) {
  return Array.from({ length: count }, (_, index) => `${prefix}-${String(index + 1).padStart(2, '0')}`);
}

function assertClose(actual, expected) {
  assert.equal(typeof actual, 'number');
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} deveria corresponder a ${expected}`);
}

test('Fase 1 preserva linhas legadas, persiste após reabertura e pode ser repetida', (t) => {
  const store = new Store(makeDirectory(t), { phase1: false });
  try {
    const owner = makeUser(store);
    const risk = store.risk(owner.id, 'R-02');
    store.saveRisk(owner.id, {
      ...risk,
      name: 'Título editado pelo participante',
      probabilityResidual: 2,
      impactResidual: 5,
      residualJustification: 'Hipótese de mitigação registrada pelo participante.',
    }, risk.revision);

    const riskWithoutFactors = store.risk(owner.id, 'R-07');
    assert.equal(riskWithoutFactors.probability, null);
    assert.equal(riskAssessment(riskWithoutFactors).score, 12);

    const date = now();
    const documentId = uid();
    const attemptId = uid();
    const policy = JSON.stringify({ section: 0, content: 'Redação original de objetivo e abrangência.' });
    const correction = JSON.stringify({ ready: true, concept: 'Parecer qualitativo original.' });
    const answer = JSON.stringify({ fields: ['Texto original sobre o ativo.'] });
    store.run('INSERT INTO documents VALUES(?,?,?,?,?,?)', documentId, owner.id, 'policy', policy, 1, date);
    store.run('INSERT INTO document_versions VALUES(?,?,?,?,?,?)', uid(), documentId, owner.id, policy, 1, date);
    store.run('INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?)', uid(), documentId, owner.id, owner.id, 1, 'manual', correction, date);
    store.run('INSERT INTO attempts VALUES(?,?,?,?,?,?,?)', attemptId, owner.id, 'R-07', 0, answer, '{}', date);
    store.run('INSERT INTO evaluations VALUES(?,?,?,?,?,?,?)', uid(), attemptId, owner.id, owner.id, 'manual', correction, date);
    store.run('INSERT INTO exercise_states VALUES(?,?,?)', owner.id, 'R-07', JSON.stringify({ answers: JSON.parse(answer), stage: 0 }));
    store.run('INSERT INTO evidence_files VALUES(?,?,?,?,?,?,?,?,?)', uid(), owner.id, 'R-07', 'evidencia.txt', 'text/plain', 3, 'checksum-fixture', Buffer.from('ABC'), date);

    const before = snapshotLegacy(store);
    migratePhase1(store);
    const first = readPhase1(store, owner.id);
    assert.deepEqual(snapshotLegacy(store), before);
    assert.equal(first.catalog.policySections.length, 20);
    assert.ok(first.links.length > 0);
    assert.deepEqual(first.legacyPolicySections.filter(section => section.documentId === documentId).map(section => section.sectionId), ['PSI-01', 'PSI-02']);
    assert.ok(first.legacyPolicySections.every(section => section.combined));

    migratePhase1(store);
    seedPhase1(store, owner.id);
    seedPhase1(store, owner.id);
    assert.deepEqual(readPhase1(store, owner.id), first);
    assert.deepEqual(snapshotLegacy(store), before);
    assert.deepEqual(store.all('PRAGMA foreign_key_check'), []);
    assert.equal(store.one('PRAGMA integrity_check').integrity_check, 'ok');
    assert.equal(store.one('SELECT COUNT(*) AS count FROM app_migrations WHERE id=?', 'grc-phase1-v1').count, 1);

    const reopened = new Store(store.directory);
    try {
      assert.deepEqual(reopened.state(owner.id).phase1, first);
      assert.deepEqual(snapshotLegacy(reopened), before);
    } finally {
      reopened.close();
    }
  } finally {
    store.close();
  }
});

test('Contas novas recebem catálogo de referência sem herdar o trabalho privado da primeira conta', (t) => {
  const store = new Store(makeDirectory(t));
  try {
    const first = makeUser(store);
    const other = makeUser(store, 'fase1-outra-conta', false);
    const firstState = store.state(first.id);
    const otherState = store.state(other.id);
    assert.ok(firstState.documents.some(record => record.kind === 'project1-final'));
    assert.deepEqual(otherState.documents, []);
    assert.deepEqual(otherState.plans, []);
    assert.equal(otherState.phase1.catalog.riskModels.length, 10);
    assert.equal(otherState.phase1.catalog.policySections.length, 20);
    assert.ok(otherState.phase1.links.length > 0);
    assert.deepEqual(otherState.phase1.catalog.nistPractices, firstState.phase1.catalog.nistPractices);
    const privateSection = { id: 'PSI-PRIVADA', group: 'policySections', content: 'Seção exclusiva da primeira conta.' };
    store.run('INSERT INTO grc_catalog(owner_id,type,id,data) VALUES(?,?,?,?)', first.id, 'policy', privateSection.id, JSON.stringify(privateSection));
    assert.ok(readPhase1(store, first.id).catalog.policySections.some(section => section.id === privateSection.id));
    assert.ok(!readPhase1(store, other.id).catalog.policySections.some(section => section.id === privateSection.id));
    assert.throws(() => store.run(
      'INSERT INTO grc_links(owner_id,from_type,from_id,to_type,to_id,relation) VALUES(?,?,?,?,?,?)',
      other.id, 'risk', 'R-02', 'policy', privateSection.id, 'relação entre contas diferentes',
    ), /FOREIGN KEY constraint failed/);
  } finally {
    store.close();
  }
});

test('O seed de reflexões preenche instalações existentes uma vez e preserva versões autorais', t => {
  const directory = makeDirectory(t);
  const store = new Store(directory, { importReport: false });
  try {
    const author = makeUser(store, 'portfolio-seed-autor');
    const legacy = makeUser(store, 'portfolio-seed-legado', false);
    assert.equal(readPhase1(store, author.id).catalog.portfolioReflections.length, 1);
    store.run('DELETE FROM grc_catalog WHERE type=?', 'portfolio-reflection');
    const authored = JSON.stringify({ conclusions: 'Conclusão original.', lessons: 'Lição original.' });
    const documentId = uid();
    store.run('INSERT INTO documents VALUES(?,?,?,?,?,?)', documentId, author.id, 'portfolio', authored, 1, now());
    store.run('INSERT INTO document_versions VALUES(?,?,?,?,?,?)', uid(), documentId, author.id, authored, 1, now());
    const before = snapshotLegacy(store);
    migratePhase1(store);
    migratePhase1(store);
    seedPhase1(store, author.id);
    seedPhase1(store, author.id);
    assert.deepEqual(snapshotLegacy(store), before);
    for (const owner of [author, legacy]) {
      const models = readPhase1(store, owner.id).catalog.portfolioReflections;
      assert.equal(models.length, 1);
      assert.equal(models[0].origin, 'Conteúdo de referência');
      assert.equal(models[0].conclusions.length, 3);
      assert.equal(models[0].lessons.length, 5);
    }
    const reopened = new Store(directory, { importReport: false });
    try {
      assert.deepEqual(snapshotLegacy(reopened), before);
      assert.equal(reopened.one('SELECT COUNT(*) AS count FROM grc_catalog WHERE type=?', 'portfolio-reflection').count, 2);
    } finally { reopened.close(); }
  } finally { store.close(); }
});

test('Catálogo do Anexo A inclui material, critérios simulados e ações pendentes', (t) => {
  const store = new Store(makeDirectory(t));
  try {
    const owner = makeUser(store);
    const { catalog, metrics } = readPhase1(store, owner.id);
    assert.deepEqual(catalog.riskModels.map(item => item.id).sort(), ranges('R', 10));
    for (const id of ['R-01', 'R-07', 'R-08', 'R-09', 'R-10']) {
      const model = catalog.riskModels.find(item => item.id === id);
      assert.equal(model.probability, null);
      assert.equal(model.impact, null);
    }
    assert.deepEqual(catalog.policySections.map(item => item.id).sort(), ranges('PSI', 20));
    assert.deepEqual(catalog.policySections.filter(item => item.proposal).map(item => item.id), ['PSI-14', 'PSI-15', 'PSI-16', 'PSI-17', 'PSI-18', 'PSI-19', 'PSI-20']);
    assert.ok(catalog.policySections.every(item => item.origin === 'Conteúdo de referência'));
    assert.deepEqual(catalog.auditCriteria.map(item => item.id).sort(), ranges('AUD', 12));
    assert.equal(catalog.auditPlan.length, 1);
    assert.equal(catalog.auditReport.length, 1);
    assert.equal(catalog.auditReport[0].sections.length, 11);
    assert.equal(catalog.auditFindings.length, 9);
    assert.equal(new Set(catalog.auditFindings.map(item => item.criterionId)).size, 9);
    assert.deepEqual(catalog.auditFindings.filter(item => item.id.startsWith('NC-')).map(item => item.id).sort(), ranges('NC', 3));
    assert.deepEqual(catalog.auditCriteria.find(item => item.id === 'AUD-07').controlIds, ['A.5.12', 'A.5.13']);
    const mfa = catalog.auditCriteria.find(item => item.id === 'AUD-04');
    assert.equal(mfa.origin, 'Dado hipotético da simulação');
    assert.ok(mfa.expectedEvidence);
    assert.ok(mfa.presentedEvidence);
    assert.equal(mfa.closingEvidence, null);
    assert.equal(catalog.auditCriteria.find(item => item.id === 'AUD-12').status, 'Não avaliado');
    assert.ok(!catalog.auditFindings.some(item => item.criterionId === 'AUD-12'));
    assert.equal(catalog.auditActions.length, 9);
    assert.equal(catalog.nistPractices.length, 12);
    assert.equal(catalog.nistActions.length, 12);
    assert.equal(Math.max(...catalog.nistActions.map(item => item.deadlineDays)), 90);
    assert.ok([...catalog.auditActions, ...catalog.nistActions].every(item => item.status === 'Pendente'));
    assert.ok(catalog.glossary.length > 40);
    assert.equal(catalog.interviewCards.length, 20);
    assert.deepEqual(catalog.studySchedule.map(item => item.id).sort(), ranges('DIA', 7));

    assert.deepEqual(metrics.audit, {
      total: 12, conforming: 2, nonconforming: 9, notEvaluated: 1, notApplicable: 0,
      evaluated: 11, rate: 2 / 11 * 100,
    });
    const nistFunctions = Object.fromEntries(metrics.nist.functions.map(row => [row.code, [row.current, row.target, row.gap]]));
    assert.deepEqual(nistFunctions, {
      GV: [0.5, 3, 2.5], ID: [1.5, 3, 1.5], PR: [1, 3.5, 2.5],
      DE: [0.5, 3, 2.5], RS: [0, 3, 3], RC: [0.5, 3, 2.5],
    });
    assertClose(metrics.nist.current, 2 / 3);
    assertClose(metrics.nist.target, 37 / 12);
    assertClose(metrics.nist.gap, 29 / 12);
    assert.equal(metrics.nist.evaluated, 12);
    assert.equal(metrics.nist.total, 12);
    assert.equal(metrics.nist.coverage, 1);
    assert.equal(metrics.nist.largestGap, 'RS');
  } finally {
    store.close();
  }
});

test('Nova execução do seed preserva edição do catálogo e ação concluída não altera avaliações', (t) => {
  const store = new Store(makeDirectory(t));
  try {
    const owner = makeUser(store);
    const { catalog, metrics } = readPhase1(store, owner.id);
    const section = catalog.policySections.find(item => item.id === 'PSI-06');
    const edited = { ...section, content: 'Redação própria do participante para esta seção.' };
    store.run("UPDATE grc_catalog SET data=json_set(data,'$.content',?) WHERE owner_id=? AND type=? AND id=?", edited.content, owner.id, 'policy', section.id);
    const action = catalog.auditActions.find(item => item.id === 'AC-AUD-04');
    const completed = { ...action, status: 'Concluído mediante registro', closingEvidence: 'Evidência hipotética de encerramento.' };
    store.run("UPDATE grc_catalog SET data=json_set(data,'$.status',?,'$.closingEvidence',?) WHERE owner_id=? AND type=? AND id=?", completed.status, completed.closingEvidence, owner.id, 'action', action.id);

    migratePhase1(store);
    seedPhase1(store, owner.id);

    const updated = readPhase1(store, owner.id);
    assert.deepEqual(updated.catalog.policySections.find(item => item.id === section.id), edited);
    assert.deepEqual(updated.catalog.auditActions.find(item => item.id === action.id), completed);
    assert.deepEqual(updated.metrics, metrics);
  } finally {
    store.close();
  }
});

test('Cadeias de R-02, R-03 e R-06 ligam PSI, controle, checklist, NC, prática e ação', (t) => {
  const store = new Store(makeDirectory(t));
  try {
    const owner = makeUser(store);
    const { links } = readPhase1(store, owner.id);
    const chains = [
      ['R-02', 'PSI-06', 'A.8.5', 'AUD-04', 'NC-01', 'PR-01', 'AN-MFA'],
      ['R-03', 'PSI-10', 'A.8.13', 'AUD-06', 'NC-03', 'RC-01', 'AN-RESTAURACAO'],
      ['R-06', 'PSI-05', 'A.5.18', 'AUD-03', 'NC-02', 'PR-01', 'AN-REVOGACAO'],
    ];
    const types = ['risk', 'policy', 'control', 'audit-criterion', 'finding', 'nist-practice', 'action'];
    for (const chain of chains) {
      for (let index = 1; index < chain.length; index += 1) {
        const edge = links.find(link =>
          link.fromType === types[index - 1] && link.fromId === chain[index - 1]
          && link.toType === types[index] && link.toId === chain[index]);
        assert.ok(edge?.relation, `${chain[index - 1]} deve se relacionar com ${chain[index]}`);
      }
      assert.ok(links.some(link => link.fromId === chain[4] && link.toId === `AC-${chain[3]}`));
    }
    assert.equal(new Set(links.map(link => JSON.stringify(link))).size, links.length);
  } finally {
    store.close();
  }
});

test('API autenticada entrega o catálogo e os vínculos da própria conta', async (t) => {
  const app = createApp({ dataDir: makeDirectory(t) });
  try {
    const calculationModule = await localRequest(app, '/src/grc-calculations.mjs');
    assert.equal(calculationModule.status, 200);
    assert.match(calculationModule.headers.get('content-type'), /^text\/javascript/);
    assert.equal((await localRequest(app, '/src/auth.mjs')).status, 404);
    const first = makeUser(app.store);
    const second = makeUser(app.store, 'fase1-api-segunda-conta', false);
    const risk = app.store.risk(first.id, 'R-02');
    app.store.saveRisk(first.id, { ...risk, name: 'Edição privada da primeira conta' }, risk.revision);
    assert.equal((await localRequest(app, '/api/state')).status, 401);

    const session = createSession(app.store, second.id);
    const response = await localRequest(app, '/api/state', { headers: { cookie: 'academy_session=' + session.token } });
    assert.equal(response.status, 200);
    const state = await response.json();
    assert.equal(state.user.id, second.id);
    assert.ok(!state.risks.some(item => item.name === 'Edição privada da primeira conta'));
    assert.equal(state.phase1.catalog.auditCriteria.length, 12);
    assert.ok(state.phase1.links.some(link => link.fromId === 'R-02' && link.toId === 'PSI-06'));
  } finally {
    await app.close();
  }
});

test('Conformidade de auditoria usa apenas resultados conclusivos', () => {
  const records = ['Conforme', 'Não conforme', 'Não avaliado', 'Não aplicável'].map(status => ({ status }));
  assert.deepEqual(auditMetrics(records), {
    total: 4, conforming: 1, nonconforming: 1, notEvaluated: 1, notApplicable: 1,
    evaluated: 2, rate: 50,
  });
  assert.equal(auditMetrics(records.slice(2)).rate, null);
});

test('Classificação de risco mantém as fronteiras corporativas do Anexo A', () => {
  const boundaries = [
    [4, 'Baixo'], [5, 'Moderado'], [9, 'Moderado'],
    [10, 'Alto'], [16, 'Alto'], [17, 'Crítico'],
  ];
  for (const [score, label] of boundaries) {
    assert.equal(classifyRiskScore(score).label, label);
  }
});

test('Média NIST dá o mesmo peso às funções e separa ausência de avaliação de zero', () => {
  const practices = [
    { functionCode: 'GV', current: 0, target: 4 },
    { functionCode: 'GV', current: 4, target: 4 },
    { functionCode: 'GV', current: null, target: 4 },
    { functionCode: 'ID', current: 4, target: 4 },
    { functionCode: 'PR', current: 2, target: 3 },
    { functionCode: 'DE', current: 1, target: 3 },
    { functionCode: 'RS', current: 0, target: 3 },
    { functionCode: 'RC', current: 1, target: 3 },
  ];
  const metrics = nistMetrics(practices);
  const govern = metrics.functions.find(row => row.code === 'GV');
  assert.equal(govern.current, 2);
  assert.equal(govern.target, 4);
  assert.equal(govern.gap, 2);
  assert.equal(govern.evaluated, 2);
  assert.equal(govern.total, 3);
  assertClose(govern.coverage, 2 / 3);
  assertClose(metrics.current, 10 / 6);
  assertClose(metrics.target, 20 / 6);
  assertClose(metrics.gap, 10 / 6);
  assertClose(metrics.coverage, 7 / 8);
  assert.equal(metrics.largestGap, 'RS');

  practices[7].current = null;
  const incomplete = nistMetrics(practices);
  const recover = incomplete.functions.find(row => row.code === 'RC');
  assert.equal(recover.current, null);
  assert.equal(recover.target, null);
  assert.equal(recover.gap, null);
  assert.equal(recover.coverage, 0);
  assert.equal(incomplete.current, null);
  assert.equal(incomplete.target, null);
  assert.equal(incomplete.gap, null);
  assertClose(incomplete.coverage, 6 / 8);
});
