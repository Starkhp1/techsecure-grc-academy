import test from 'node:test';
import assert from 'node:assert/strict';
import { auditCriteriaV2, auditFindingsV2, isoControlsV2, policySectionsV2 } from '../src/phase1-policy-audit.mjs';
import { glossaryV2, interviewCardsV2, nistActionsV2, nistPracticesV2, riskModelsV2 } from '../src/phase1-learning-nist.mjs';
import { highlightSearch, indexSearchRecords, infoTipAttributes, infoTipButton, matchSearchRecords, renderInteractionRecord } from '../web/interactions.js';

const state = {
  risks: riskModelsV2.map(({ id, title, description }) => ({ id, name: title, description })),
  phase1: {
    catalog: {
      policySections: policySectionsV2, isoControls: isoControlsV2, auditCriteria: auditCriteriaV2, auditFindings: auditFindingsV2,
      nistPractices: nistPracticesV2, nistActions: nistActionsV2, glossary: glossaryV2, interviewCards: interviewCardsV2,
    },
    links: [{ fromType: 'finding', fromId: 'NC-01', toType: 'nist-practice', toId: 'PR-01' }],
  },
};

test('Busca global indexa os registros e prioriza identificadores exatos', () => {
  assert.deepEqual(indexSearchRecords(null), []);
  assert.equal(matchSearchRecords(state, 'r-02')[0].href, '#/risk/R-02');
  assert.equal(matchSearchRecords(state, 'nc-01')[0].href, '#/registros/finding~NC-01');
  const types = new Set(indexSearchRecords(state).map(entry => entry.type));
  assert.deepEqual(types, new Set(['risk', 'policy', 'control', 'audit', 'finding', 'nist', 'action', 'page', 'glossary', 'interview']));
  assert.ok(matchSearchRecords(state, 'politica seguranca').some(entry => entry.type === 'policy'));
  assert.ok(matchSearchRecords(state, 'mfa').some(entry => entry.type === 'action'));
  assert.ok(matchSearchRecords(state, 'vulnerabilidade').some(entry => entry.type === 'interview'));
  assert.deepEqual(matchSearchRecords(state, '   '), []);
});

test('Busca preserva acentos e escapa conteúdo proveniente dos registros', () => {
  assert.equal(highlightSearch('Política de Segurança', 'politica seg'), '<mark>Política</mark> de <mark>Seg</mark>urança');
  assert.equal(highlightSearch('<b onclick="alert(1)">Olá</b>', 'ola'), '&lt;b onclick=&quot;alert(1)&quot;&gt;<mark>Olá</mark>&lt;/b&gt;');
  assert.equal(highlightSearch('MFA', 'MFA MF'), '<mark>MFA</mark>');
});

test('Detalhe abre dados persistidos e permite navegar por relações', () => {
  const html = renderInteractionRecord(state, 'finding~NC-01');
  assert.match(html, /Ausência de MFA/);
  assert.match(html, /Evidência esperada/);
  assert.match(html, /href="#\/registros\/nist~PR-01"/);
  assert.match(renderInteractionRecord(state, 'glossary~risco'), /Como explicar em entrevista/);
  assert.match(renderInteractionRecord(state, '%'), /Registro indisponível/);
});

test('Atributos do InfoTip preservam rótulos acessíveis e escapam texto', () => {
  assert.equal(infoTipAttributes(), '');
  const html = infoTipButton('<MFA>', { glossaryId: 'mfa', description: 'Acesso "protegido"' });
  assert.match(html, /type="button"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /data-infotip-glossary="mfa"/);
  assert.match(html, /Acesso &quot;protegido&quot;/);
  assert.match(html, /&lt;MFA&gt;/);
});
