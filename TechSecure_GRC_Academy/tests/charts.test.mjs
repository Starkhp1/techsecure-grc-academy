import test from 'node:test';
import assert from 'node:assert/strict';
import { nistMetrics } from '../src/grc-calculations.mjs';
import { renderRiskMatrix, renderRiskDistribution, renderNistRadar, renderNistBars } from '../web/charts.js';

test('Matriz fornece filtros por célula, fórmulas e dados tabulares com riscos da conta', () => {
  const tips = [];
  const html = renderRiskMatrix({
    risks: [
      { id: 'R-02', probability: 4, impact: 5 },
      { id: 'R-SEM', reportedScore: 12 },
    ],
    probability: 4,
    impact: 5,
    tipAttrs: content => { tips.push(content); return 'data-tip-test="true"'; },
  });

  assert.equal([...html.matchAll(/class="grc-matrix-cell /g)].length, 25);
  assert.match(html, /href="#\/matriz" class="grc-matrix-link" data-matrix-trigger data-p="4" data-i="5"[^>]+aria-current="location"/);
  assert.match(html, /aria-label="Probabilidade 4, impacto 5, nível 20, Crítico, 1 risco"/);
  assert.doesNotMatch(html, /class="grc-chart-info"/);
  assert.match(html, /P4 × I5 = 20 · Crítico · 1 risco/);
  assert.match(html, /1 risco fora da matriz/);
  assert.match(html, /#\/risk\/R-02/);
  assert.doesNotMatch(html, /#\/risk\/R-SEM/);
  assert.ok(tips.some(tip => tip.example.includes('R-02') && tip.description.includes('probabilidade × impacto')));
});

test('Distribuição inclui níveis calculados e pontuações consolidadas e usa estado vazio real', () => {
  const html = renderRiskDistribution({
    risks: [
      { id: 'R-02', probability: 4, impact: 5 },
      { id: 'R-SEM', reportedScore: 12 },
      { id: 'R-SEM-AVALIACAO' },
    ],
    selectedLevel: 'Alto',
  });
  assert.match(html, /Alto · 1 risco de 2 avaliados · 50%/);
  assert.match(html, /#\/matriz\?level=Cr%C3%ADtico/);
  assert.match(html, /href="#\/matriz"[^>]+aria-current="location"/);
  assert.match(renderRiskDistribution({ risks: [{ id: 'R-SEM-AVALIACAO' }] }), /quando houver riscos/);
});

test('Radar e barras mostram zero avaliado, cobertura e vínculos das funções, mantendo lacunas desconhecidas', () => {
  const practices = [
    { id: 'GV-01', functionCode: 'GV', current: 0, target: 3, title: 'Política', origin: 'Dado hipotético' },
    { id: 'GV-02', functionCode: 'GV', current: null, target: 3, title: 'Sem avaliação' },
    { id: 'RC-01', functionCode: 'RC', current: 2, target: 3, title: 'Recuperação' },
  ];
  const tips = [];
  const options = {
    functions: nistMetrics(practices).functions,
    practices,
    translations: { GV: 'Governar', RC: 'Recuperar' },
    tipAttrs: content => { tips.push(content); return 'data-tip-test="true"'; },
  };
  for (const render of [renderNistRadar, renderNistBars]) {
    const html = render(options);
    assert.match(html, /#\/nist\?function=GV/);
    assert.match(html, /0,00/);
    assert.match(html, /Não avaliado/);
    assert.match(html, /1\/2 · 50%/);
    assert.match(html, /Ver dados em tabela/);
    assert.match(html, /data-grc-series="current" checked/);
  }
  const gvTip = tips.find(tip => tip.title === 'Govern' && tip.description);
  assert.match(gvTip.description, /1 de 2 \(50%\).*Fonte: Dado hipotético/);
  assert.match(gvTip.example, /GV-01/);
  assert.doesNotMatch(gvTip.example, /GV-02/);
  assert.equal([...renderNistRadar(options).matchAll(/class="grc-radar-dot"/g)].length, 4);
  assert.match(renderNistRadar({ functions: nistMetrics([]).functions }), /quando houver práticas avaliadas/);
});
