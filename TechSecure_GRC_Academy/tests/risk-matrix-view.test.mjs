import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CRITERIA } from '../src/grc-calculations.mjs';
import { gridRows } from '../web/grid-views.js';
import { matrixFilterOptions, matrixHref, matrixReturnHref, matrixRiskRows } from '../web/risk-matrix-view.js';

const state = {
  risks:[
    {id:'R-02',name:'Acessos',owner:'TI',process:'Identidades',probability:4,impact:5,
      residualAssessment:{probability:2,impact:3,score:6,classification:'Moderado'}},
    {id:'R-03',name:'Backups',owner:'TI',process:'Continuidade',probability:4,impact:4,probabilityResidual:2,impactResidual:3},
    {id:'R-11',name:'Trilha',owner:'GRC',process:'Identidades',probability:4,reportedScore:20},
  ],
  plans:[
    {riskId:'R-02',status:'Pendente',strategy:'Mitigar'},
    {riskId:'R-02',status:'Em andamento',strategy:'Aceitar'},
    {riskId:'R-03',status:'Pendente',strategy:'Evitar'},
  ],
  settings:{criteria:DEFAULT_CRITERIA},
};
const params = text => new URLSearchParams(text);
const ids = rows => rows.map(risk=>risk.id);

test('O recorte da matriz e da planilha usa os mesmos filtros e a mesma posição',()=>{
  const query = params('process=Identidades&owner=TI&planStatus=Pendente&strategy=Mitigar&p=4&i=5');
  assert.deepEqual(ids(matrixRiskRows(state,query,{select:false})),['R-02']);
  assert.deepEqual(ids(gridRows(state,'riscos',query)),['R-02']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('planStatus=Pendente&strategy=Aceitar'))),[]);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=residual&p=2&i=3'))),['R-02']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=residual&missing=1'))),['R-03','R-11']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=compare&p=4&i=4'))),['R-03']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('missing=1'))),['R-11']);
  assert.deepEqual(matrixFilterOptions(state),{
    process:['Continuidade','Identidades'], owner:['GRC','TI'],
    planStatus:['Em andamento','Pendente'], strategy:['Aceitar','Evitar','Mitigar'],
  });
});

test('URLs da matriz preservam filtro rápido e retornam da ficha ao recorte',()=>{
  const query = params('owner=TI&mode=residual&p=2&i=3&risk=R-02');
  assert.equal(matrixHref('portfolio',query),'#/portfolio?owner=TI&mode=residual');
  const next = matrixHref('dashboard',query,{mode:'compare',probability:4,impact:5,risk:'R-02'});
  assert.equal(next,'#/dashboard?owner=TI&mode=compare&p=4&i=5&risk=R-02');
  assert.equal(matrixReturnHref(next),next);
  assert.equal(matrixReturnHref('https://example.invalid/risks'),'#/matriz');
});

// REDESIGN V2: os links do cartão "Antes e depois do tratamento" abrem a matriz residual filtrada pelo nível residual.
test('No modo residual, o filtro de criticidade usa o nível da avaliação residual; nos demais, o inerente',()=>{
  assert.deepEqual(ids(gridRows(state,'riscos',params('level=Crítico'))),['R-02','R-11']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=compare&level=Crítico'))),['R-02','R-11']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=residual&level=Moderado'))),['R-02']);
  assert.deepEqual(ids(gridRows(state,'riscos',params('mode=residual&level=Crítico'))),[]);
  assert.deepEqual(ids(matrixRiskRows(state,params('mode=residual&level=Moderado'),{select:false})),['R-02']);
});
