import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRiskMatrix, renderRiskMatrix, riskMatrixPosition } from '../web/risk-matrix.js';
import { riskColorNote, riskLegend, riskTone } from '../web/risk-palette.js';
import { matrixSample } from './risk-matrix-fixture.mjs';

const record = (id, probability, impact) => ({ id, name: `Risco ${id}`, probability, impact });

test('Matriz posiciona os dez riscos da amostra e usa os mesmos tons na legenda', () => {
  const model = buildRiskMatrix(matrixSample);
  assert.equal(model.positioned, 10);
  assert.equal(model.cells.length, 25);
  assert.deepEqual(model.cells.filter(cell => cell.risks.length).map(cell =>
    [cell.probability, cell.impact, cell.score, cell.risks.length]),
  [[4, 3, 12, 1], [4, 4, 16, 5], [4, 5, 20, 1], [3, 4, 12, 3]]);
  assert.equal(model.cells.find(cell => cell.score === 20 && cell.probability === 4).risks[0].id, 'R-02');
  const html = renderRiskMatrix({ risks: matrixSample, probability: 4, impact: 4, layout: 'project' });
  assert.equal((html.match(/data-matrix-trigger/g) ?? []).length, 25);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
  assert.match(html, /Probabilidade 4, impacto 5, nível 20, Crítico, 1 risco/);
  assert.match(html, /10 riscos na matriz: 9 Altos, 1 Crítico/);
  assert.match(html, /Ver todos os 5 riscos nesta célula">\+3/);
  assert.ok(html.includes(riskColorNote));
  assert.equal((html.match(/data-matrix-count="0" hidden><\/span>/g) ?? []).length, 21);
  assert.match(html, /data-tour-target="risk-sample"/);
  assert.match(html, /data-matrix-panel data-matrix-panel-active aria-label="Riscos da célula selecionada"/);
  const panel = html.match(/<ul class="rm-risk-list">([\s\S]*?)<\/ul>/)[1];
  assert.deepEqual([...panel.matchAll(/data-matrix-risk="(R-\d+)"/g)].map(match => match[1]),
    ['R-04', 'R-06', 'R-08', 'R-09', 'R-10']);
  assert.match(panel, /Ativo[\s\S]*Responsável[\s\S]*Status[\s\S]*Abrir ficha/);
  assert.match(html, /href="#\/matriz" class="grc-matrix-link" data-matrix-trigger data-p="4" data-i="4"/);
  for (const band of riskLegend()) {
    assert.ok(html.includes(`data-matrix-range="${band.min}–${band.max}"`));
    const marker = html.match(new RegExp(`data-matrix-band="${band.key}"[^>]*>\\s*<span[^>]*data-matrix-swatches="([^"]+)"`));
    assert.deepEqual(marker[1].split(','), band.samples.map(sample => riskTone(sample.score).fill));
  }
});

test('O painel do Projeto 1 começa com instrução e as outras vistas usam a matriz compacta', () => {
  const project = renderRiskMatrix({ risks: matrixSample, layout: 'project' });
  assert.match(project, /data-matrix-layout="project"/);
  assert.match(project, /Selecione uma célula para ver os riscos/);
  assert.doesNotMatch(project, /data-matrix-panel-active/);
  assert.match(project, /rm-axis-name">Insignificante/);
  assert.match(project, /rm-axis-name">Improvável/);
  assert.match(project, /rm-scale-key[^>]*>[\s\S]*<li>Insignificante<\/li>/);
  const compact = renderRiskMatrix({ risks: matrixSample, layout: 'project', guided: true });
  assert.match(compact, /data-matrix-layout="compact"/);
  assert.doesNotMatch(compact, /data-matrix-panel/);
  assert.equal((compact.match(/data-matrix-trigger/g) ?? []).length, 25);
});

test('Matriz residual ignora fatores históricos e comparação conserva a posição inerente', () => {
  const manual = { ...record('R-02', 4, 5), residualAssessment: { probability: 2, impact: 3, score: 6, classification: 'Moderado' } };
  const legacy = { ...record('R-03', 4, 3), probabilityResidual: 2, impactResidual: 3, legacyResidualAssessment: { probability: 2, impact: 3 } };
  const aggregateOnly = { id: 'R-01', reportedScore: 16 };
  const records = [manual, legacy, aggregateOnly];
  assert.deepEqual(riskMatrixPosition(aggregateOnly), null);
  assert.deepEqual(riskMatrixPosition(legacy, 'residual'), null);
  assert.deepEqual(riskMatrixPosition(manual, 'residual'), { probability: 2, impact: 3 });
  const residual = buildRiskMatrix(records, undefined, 'residual');
  assert.equal(residual.positioned, 1);
  assert.deepEqual(residual.omitted.map(risk => risk.id), ['R-03', 'R-01']);
  const compare = buildRiskMatrix(records, undefined, 'compare');
  assert.equal(compare.positioned, 2);
  assert.deepEqual(compare.omitted, [aggregateOnly]);
  assert.equal(compare.comparisons.length, 1);
  const html = renderRiskMatrix({ risks: records, mode: 'compare' });
  assert.match(html, /data-matrix-vector data-from-p="4" data-from-i="5" data-to-p="2" data-to-i="3"/);
  assert.match(html, /1 risco fora da matriz por falta de probabilidade ou impacto/);
  assert.match(html, /href="#\/matriz\?mode=compare&amp;missing=1"/);
  assert.doesNotMatch(html, /#\/risk\/R-01/);
  const missing = renderRiskMatrix({ risks: records, mode: 'residual', missing: true });
  assert.match(missing, /data-matrix-panel data-matrix-panel-active aria-label="Sem avaliação residual"/);
  assert.match(missing, /2 riscos sem avaliação residual/);
});
