import assert from 'node:assert/strict';
import test from 'node:test';
import { demoState } from '../src/demo-state.mjs';
import { DEFAULT_CRITERIA } from '../src/grc-calculations.mjs';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { workbookBlob } from '../web/export-xlsx.js';
import { reportPdfBlob } from '../web/export-pdf.js';
import { riskColorNote, riskLegend, riskPaletteCss, riskTone } from '../web/risk-palette.js';
import { matrixSample } from './risk-matrix-fixture.mjs';

function channels(hex) {
  return hex.slice(1).match(/../g).map(byte=>parseInt(byte,16)/255);
}

function contrast(first,second) {
  const luminance = hex=>channels(hex).reduce((sum,value,index)=>{
    const linear = value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4;
    return sum+linear*[.2126,.7152,.0722][index];
  },0);
  const values = [luminance(first),luminance(second)];
  return (Math.max(...values)+.05)/(Math.min(...values)+.05);
}

test('As rampas da matriz e sua legenda compartilham as mesmas cores com contraste AA',()=>{
  const variants = [DEFAULT_CRITERIA,{low:2,moderate:7,high:12},{low:17,moderate:18,high:20}];
  for (const criteria of variants) {
    for (const band of riskLegend(criteria)) {
      for (const sample of band.samples) {
        assert.equal(sample.fill,riskTone(sample.score,criteria).fill);
        assert.equal(sample.key,band.key);
      }
      assert.ok(band.samples.some(sample=>sample.fill===band.fill));
    }
    for (let score=1;score<=25;score++) {
      const full = riskTone(score,criteria);
      const empty = riskTone(score,criteria,{empty:true});
      assert.notEqual(empty.fill,full.fill);
      for (const {ink,fill} of [full,empty]) assert.ok(contrast(ink,fill)>=4.5,ink+' / '+fill);
    }
  }
  assert.equal(new Set(riskLegend().map(band=>band.mark)).size,4);
  assert.equal(new Set([12,16,20].map(score=>riskTone(score).fill)).size,3);
  const critical = [17, 20, 25].map(score=>{
    const full = riskTone(score);
    const soft = riskTone(score,DEFAULT_CRITERIA,{empty:true});
    const [r,g,b] = channels(full.fill);
    const [sr,sg,sb] = channels(soft.fill);
    assert.ok(r>g && g>b && r-g>=.5,full.fill);
    assert.ok(sr>sg && sg>sb && sr-sg<r-g,soft.fill);
    return [full.fill,soft.fill];
  });
  assert.equal(new Set(critical.flat()).size,6);
  for (const band of riskLegend()) {
    assert.ok(riskPaletteCss().includes('--risk-'+band.key+'-solid:'+band.fill));
    assert.ok(riskPaletteCss().includes('--risk-'+band.key+'-ink:'+band.ink));
  }
});

test('PDF e Excel pintam a matriz com a paleta compartilhada e preservam as fórmulas Excel',async()=>{
  const state = demoState();
  const byId = new Map(matrixSample.map(risk=>[risk.id,risk]));
  state.risks = state.risks.map(risk=>({...risk,...byId.get(risk.id)}));
  const data = buildWorkbookData(state,state);
  const color = riskTone(20).fill;
  const empty = riskTone(25,DEFAULT_CRITERIA,{empty:true}).fill;
  for (const kind of ['project1','portfolio']) {
    const pdf = await reportPdfBlob(data,kind).text();
    for (const fill of [color,empty]) {
      const rgb = channels(fill).map(channel=>Number(channel.toFixed(3))).join(' ');
      assert.ok(pdf.split('\n').some(line=>line.startsWith(rgb+' rg ')&&line.endsWith(' re f')),kind+' '+rgb);
    }
    assert.ok(pdf.includes(Buffer.from(riskColorNote,'latin1').toString('hex')),kind);
  }
  const workbook = await workbookBlob(data,'project1').text();
  const dxf = workbook.match(/<dxfs count="\d+">([\s\S]*?)<\/dxfs>/)?.[1].split('</dxf>');
  for (const [address,fill] of [['F7',color],['F6',empty]]) {
    const colorId = dxf.findIndex(text=>text.includes('bgColor rgb="FF'+fill.slice(1)+'"'));
    assert.notEqual(colorId,-1);
    assert.ok(dxf[colorId].includes('color rgb="FF'+riskTone(20).ink.slice(1)+'"'));
    assert.match(workbook,new RegExp('<conditionalFormatting sqref="'+address+'">\\s*<cfRule type="expression" priority="\\d+" dxfId="'+colorId+'"'));
  }
  for (const [address,count,firstId] of [['D7',1,'R-01'],['E7',5,'R-04'],['F7',1,'R-02'],['E8',3,'R-03']]) {
    assert.match(workbook,new RegExp('<c r="'+address+'"[^>]*><f>IF\\(COUNTIFS\\([^<]*?<\\/f><v>'+count+'\\n'+firstId+'\\b'));
  }
  assert.match(workbook,/<c r="F6"[^>]*><f>IF\(COUNTIFS\([^<]*?VALUE\(F\$5\)[^<]*?<\/f><v>—<\/v><\/c>/);
  assert.match(workbook,/<c r="E11"[^>]*><f>&quot;Crítico&quot;&amp;CHAR\(10\)&amp;\(Limite_Alto\+1\)&amp;/);
  const matrix = workbook.split('</worksheet>').find(sheet=>sheet.includes('<c r="E11"')&&sheet.includes('<f>&quot;Crítico&quot;&amp;CHAR(10)'));
  assert.ok(matrix);
  for (const row of [6,7,8,9,10,11]) {
    const height = Number(matrix.match(new RegExp(`<row r="${row}" ht="([^"]+)"`))?.[1]);
    assert.ok(height>=44, `Altura visível da linha ${row}: ${height}`);
  }
  assert.match(matrix,/<pageSetup [^>]*fitToWidth="1" fitToHeight="1"/);
});
