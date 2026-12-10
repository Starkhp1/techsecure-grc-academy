import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { createApp } from '../server.mjs';
import { createUser } from '../src/auth.mjs';
import { demoState } from '../src/demo-state.mjs';
import { officeZip, xml } from '../web/export-office.js';
import { simulationSeal, policySeal } from '../web/export-data.js';
import { reservedText } from '../web/export-privacy.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { excelFilename, workbookBlob } from '../web/export-xlsx.js';

const reference = demoState();
const packageVersion = JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const now = new Date('2026-11-25T14:00:00Z');
const day = '2026-11-25';
const common = ['Capa','Índice','Leia-me'];
const end = ['Rastreabilidade','Parâmetros','Glossário'];
const expected = {
  project1: [...common, 'Metodologia','Registro de Riscos','Matriz 5x5','Planos de Tratamento',
    'Risco Residual','Sistemas Críticos','Painel','Histórico',...end],
  policy: [...common,'Controle Documental','Cláusulas','Mapa Seção x Risco x Controle','Histórico de Versões',
    'Exceções','Painel',...end],
  audit: [...common,'Plano de Auditoria','Checklist','Evidências','Constatações','Não Conformidades',
    'Plano de Ações Corretivas','Aplicabilidade (SoA)','Relatório','Painel','Histórico',...end],
  nist: [...common,'Metodologia','Perfil Atual x Alvo','Resumo por Função','Plano de Melhorias 90 dias',
    'Cobertura','Painel','Histórico de Reavaliações',...end],
};
expected.portfolio = [...common,'Apresentação','Painel Executivo',
  ...Object.values(expected).flatMap((sheets,index)=>sheets.slice(3,sheets.indexOf('Painel')+1)
    .map(name=>'P'+(index+1)+'_'+(name.length>28?'Mapa Seção x Risco x Ctrl':name))),
  'Rastreabilidade Geral','Como apresentar este projeto','Conclusões e Lições aprendidas','Histórico','Parâmetros','Glossário'];
const filenames = ['P1_Matriz_de_Riscos_v'+packageVersion,'P2_PSI_v0.9','P3_Auditoria_ISO27001','P4_NIST_CSF_2.0','Portfolio_GRC'];
const baseline = buildWorkbookData(reference, reference, { now });

function archive(buffer) {
  const entries = new Map();
  const end = buffer.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  assert.ok(end>0,'Diretório ZIP');
  let at = buffer.readUInt32LE(end+16);
  const count = buffer.readUInt16LE(end+10);
  for (let index=0; index<count; index++) {
    assert.equal(buffer.readUInt32LE(at),0x02014b50);
    const offset = buffer.readUInt32LE(at+42);
    const method = buffer.readUInt16LE(at+10);
    const size = buffer.readUInt32LE(at+20);
    const nameSize = buffer.readUInt16LE(at+28);
    const name = buffer.toString('utf8',at+46,at+46+nameSize);
    assert.equal(buffer.readUInt32LE(offset),0x04034b50,name);
    const start = offset+30+buffer.readUInt16LE(offset+26)+buffer.readUInt16LE(offset+28);
    const content = buffer.subarray(start,start+size);
    assert.ok([0,8].includes(method),name);
    entries.set(name,(method===8 ? inflateRawSync(content) : content).toString('utf8'));
    at += 46+nameSize+buffer.readUInt16LE(at+30)+buffer.readUInt16LE(at+32);
  }
  return entries;
}

const entities = { amp:'&', lt:'<', gt:'>', apos:"'", quot:'"' };
const decode = value => value?.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|apos|quot);/gi,(_,key)=>
  entities[key] ?? String.fromCodePoint(key.startsWith('#x')?parseInt(key.slice(2),16):Number(key.slice(1))));
const attr = (tag,name) => decode(new RegExp('(?:^|\\s)'+name+'="([^"]*)"').exec(tag)?.[1]);
const content = (tag,name) => decode(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+name+'>').exec(tag)?.[1]);
const cellTags = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;

function stringsIn(xml) {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(match=>decode(match[1])).join('');
}

function readWorkbook(parts) {
  const source = parts.get('xl/workbook.xml');
  const relations = parts.get('xl/_rels/workbook.xml.rels');
  const destinations = new Map([...relations.matchAll(/<Relationship\b([^>]*)>/g)].map(([,tag])=>[
    attr(tag,'Id'),path.posix.resolve('/','xl',attr(tag,'Target')).slice(1),
  ]));
  const shared = [...(parts.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map(([,value])=>stringsIn(value));
  const sheets = new Map([...source.matchAll(/<sheet\b([^>]*)>/g)].map(([,tag])=>{
    const file = destinations.get(attr(tag,'r:id'));
    const xml = parts.get(file);
    assert.ok(xml,file);
    const cells = new Map([...xml.matchAll(cellTags)].map(([,tag,body=''])=>{
      const type = attr(tag,'t');
      const raw = content(body,'v');
      const value = type==='s' ? shared[Number(raw)] : type==='inlineStr' ? stringsIn(body)
        : type==='str' || type==='e' ? raw : raw==null || raw==='' ? undefined : Number(raw);
      return [attr(tag,'r'),{type,value,formula:content(body,'f'),style:Number(attr(tag,'s'))}];
    }));
    return [attr(tag,'name'),{file,xml,cells}];
  }));
  return {parts,source,sheets,value:(name,ref)=>sheets.get(name)?.cells.get(ref)?.value};
}

async function original(kind,data=baseline) {
  return readWorkbook(archive(Buffer.from(await workbookBlob(data,kind).arrayBuffer())));
}

function closeTo(actual, expected) {
  assert.ok(Math.abs(actual-expected)<1e-12, String(actual)+' em vez de '+expected);
}

function verifyIndicators(book,kind) {
  const prefix = kind==='portfolio';
  const at = (project,tab,address) => book.value((prefix?project+'_':'')+tab,address);
  if (kind==='project1'||prefix) {
    const samplers = ['K7','K8','K9','K10','K11'];
    assert.deepEqual(samplers.map(ref=>at('P1','Registro de Riscos',ref)),[20,12,16,12,16]);
    assert.equal(at('P1','Registro de Riscos','L7'),'Crítico');
    assert.equal(at('P1','Registro de Riscos','K6'),'Não avaliado');
    assert.equal(at('P1','Registro de Riscos','N6'),12);
    assert.match(at('P1','Matriz 5x5','F7'),/\bR-02\b/);
    assert.equal(at('P1','Risco Residual','I7'),'Não avaliado');
  }
  if (kind==='policy'||prefix) {
    assert.equal(at('P2','Painel','B7'),20);
    assert.equal(at('P2','Painel','B8'),policySeal);
    const clauses = book.sheets.get((prefix?'P2_':'')+'Cláusulas').cells;
    const numbering = [...clauses.values()].map(item=>item.value).filter(value=>/^4\.5\.[1-8]$/.test(value));
    assert.deepEqual(numbering,Array.from({length:8},(_,i)=>'4.5.'+(i+1)));
  }
  if (kind==='audit'||prefix) {
    const results = ['B6','B7','B8','B9','B10'].map(ref=>at('P3','Painel',ref));
    assert.deepEqual(results,[12,2,9,1,0]);
    closeTo(at('P3','Painel','B11'),2/11);
    assert.equal(at('P3','Painel','B12'),9);
    assert.equal(at('P3','Não Conformidades','B18'),9);
    assert.equal(at('P3','Plano de Auditoria','B12'),5);
  }
  if (kind==='nist'||prefix) {
    for (const [ref,value] of [['B6',4/6],['B7',18.5/6],['B8',14.5/6],['B10',1],['B11',12],['C9',3]]) {
      closeTo(at('P4','Painel',ref),value);
    }
    assert.equal(at('P4','Painel','B9'),'Respond');
    const values = Array.from({length:6},(_,index)=>['C','D','E'].map(column=>at('P4','Resumo por Função',column+(index+6))));
    assert.deepEqual(values,[[.5,3,2.5],[1.5,3,1.5],[1,3.5,2.5],[.5,3,2.5],[0,3,3],[.5,3,2.5]]);
  }
  if (prefix) {
    assert.equal(book.value('Painel Executivo','B6'),1);
    closeTo(book.value('Painel Executivo','B7'),2/11);
    closeTo(book.value('Painel Executivo','B8'),14.5/6);
    assert.equal(book.value('Painel Executivo','B9'),21);
  }
}

function verifyLinks(book) {
  let total = 0;
  for (const {xml} of book.sheets.values()) {
    for (const [,tag] of xml.matchAll(/<hyperlink\b([^>]*)>/g)) {
      const link = attr(tag,'location');
      const target = /^'((?:[^']|'')+)'!([A-Z]+[1-9]\d*)$/.exec(link);
      assert.ok(target,link);
      assert.ok(book.sheets.get(target[1].replaceAll("''","'"))?.cells.get(target[2])?.value,link);
      total++;
    }
  }
  assert.ok(total>=book.sheets.size);
}

for (const [index,[kind,names]] of Object.entries(expected).entries()) {
  test('Excel '+kind+' tem estrutura nativa, fórmulas, nomes e links internos válidos', async ()=>{
    const book = await original(kind);
    assert.equal(excelFilename(kind,baseline),'TechSecure_'+filenames[index]+'_'+day+'.xlsx');
    assert.equal(book.value('Capa','B8'),kind==='policy'?'0.9':packageVersion);
    assert.ok(book.sheets.get('Capa').xml.includes('v'+packageVersion+'  •  '+day));
    assert.deepEqual([...book.sheets.keys()],names);
    assert.match(book.source,/calcMode="auto" fullCalcOnLoad="1"/);
    assert.match(book.source,/<definedName name="Escala_Risco">/);
    assert.match(book.source,/<definedName name="Inicio_NIST">/);
    assert.equal([...book.source.matchAll(/name="_xlnm.Print_Titles"/g)].length,names.length);
    const parts = [...book.parts];
    const relatedParts = pattern=>parts.filter(([file])=>pattern.test(file)).map(([,value])=>value);
    const tables = relatedParts(/^xl\/tables\/table\d+\.xml$/);
    assert.ok(tables.length>=4);
    for (const table of tables) {
      assert.match(table,/<autoFilter ref="A5:/);
      assert.match(table,/totalsRowCount="1"/);
      assert.match(table,/showRowStripes="1"/);
      assert.match(table,/<totalsRowFormula>SUBTOTAL\(/);
    }
    const charts = relatedParts(/^xl\/charts\/chart\d+\.xml$/);
    assert.equal(charts.length,kind==='portfolio'?15:3);
    for (const chart of charts) {
      assert.match(chart,/<c:title>/);
      assert.match(chart,/<c:legend>/);
      assert.match(chart,/<c:(?:barChart|radarChart)>/);
      assert.match(chart,/<c:numRef><c:f>&apos;[^<]+!\$[B-D]\$/);
    }
    const notes = relatedParts(/^xl\/comments\d+\.xml$/).join('');
    assert.match(notes,/<comment ref="[A-Z]+5"/);
    assert.match(book.parts.get('docProps/core.xml'),/<dc:creator>TechSecure GRC Academy \(projeto educacional simulado\)<\/dc:creator>/);
    assert.match(book.parts.get('docProps/app.xml'),/<Company>TechSecure GRC Academy \(projeto educacional simulado\)<\/Company>/);
    assert.ok(parts.every(([file,value])=>!/vbaProject|TargetMode="External"/i.test(file+' '+value)),kind);
    let validations = 0, conditional = 0, formulas = 0;
    for (const tab of book.sheets.values()) {
      assert.equal(tab.cells.get('A1').value,simulationSeal);
      assert.match(tab.xml,/topLeftCell="B6"[^>]*state="frozen"/);
      assert.match(tab.xml,/<sheetProtection [^>]*autoFilter="0"/);
      assert.match(tab.xml,/<pageSetup[^>]*fitToWidth="1"/);
      assert.match(tab.xml,/<oddFooter>.*Página/);
      validations += Number(/<dataValidations count="(\d+)"/.exec(tab.xml)?.[1] ?? 0);
      conditional += (tab.xml.match(/<conditionalFormatting /g) ?? []).length;
      for (const entered of tab.cells.values()) {
        assert.notEqual(entered.type,'e');
        if (!entered.formula) continue;
        assert.doesNotMatch(entered.formula,/\b(?:XLOOKUP|LET|LAMBDA|TEXTJOIN|FILTER|UNIQUE)\(/i);
        formulas++;
      }
    }
    assert.ok(validations>=6 && conditional>=5 && formulas>=25,kind);
    verifyLinks(book);
    verifyIndicators(book,kind);
  });
}

test('Excel respeita recortes, vínculos, entradas editáveis e o histórico autorizado do banco', async t=>{
  const directory = mkdtempSync(path.join(tmpdir(),'techsecure-excel-state-'));
  const app = createApp({ dataDir:directory,port:0 });
  t.after(async()=>{
    await app.close();
    rmSync(directory,{recursive:true,force:true});
  });
  const login = { username:'qa-xlsx-privado',name:'Pessoa Privada QA XLSX',password:'QaExcelCadastro2026!' };
  const owner = createUser(app.store,login,true);
  const other = createUser(app.store,{ ...login,username:'qa-xlsx-conta-separada' },false);
  const secrets = [login.name,login.username,login.password,owner.id,'xlsx-pessoal@teste.invalid',
    'C:\\Users\\PastaReservada','/home/registro-interno','sk-privado-excel-qa','arquivo-pessoal.xlsx'];
  const privateText = secrets.join('\n');
  const old = app.store.risk(owner.id,'R-02');
  app.store.saveRisk(owner.id,{ ...old,probability:3,evidence:privateText },old.revision);
  await app.academy.action(owner,{ action:'save-policy-section',expectedVersion:0,
    data:{ sectionId:'PSI-06',content:privateText,origin:'Elaborado pelo autor' } });
  app.store.transaction(()=>{
    for (let i=0;i<505;i++) app.store.log(owner.id,'R-02','Edição em planilha',{ probability:4 },{ probability:3 });
    app.store.log(other.id,'R-02','Edição em planilha',{ name:'Registro de outra conta' },{ name:privateText });
  });
  const base = await app.start();
  const session = await fetch(base+'/api/login',{ method:'POST',headers:{ Origin:base,'Content-Type':'application/json' },body:JSON.stringify(login) });
  assert.equal(session.status,200);
  const headers = { Cookie:session.headers.get('set-cookie').split(';')[0] };
  const response = await fetch(base+'/api/state?history=xlsx',{ headers });
  assert.equal(response.status,200);
  const latest = await response.json();
  const normal = await (await fetch(base+'/api/state',{ headers })).json();
  const ownerLogs = app.store.one('SELECT count(*) AS n FROM change_log WHERE owner_id=?',owner.id).n;
  assert.equal(normal.changesTotal,ownerLogs);
  assert.ok(normal.changes.every(change=>!('before' in change)&&!('after' in change)));
  assert.ok(latest.changes.every(change=>'before' in change&&'after' in change));
  assert.equal(latest.changes.length,ownerLogs);
  assert.ok(latest.changes.length>505);
  const refused = await fetch(base+'/api/state?history=xlsx');
  assert.equal(refused.status,401);
  await refused.json();
  const options = { selection:{ risks:['R-02'],policy:['PSI-06'],auditCriteria:['AUD-04'],practices:['PR-01'] },
    scope:'Visão atual', now };
  const data = buildWorkbookData(latest,reference,options);
  assert.ok(data.history.some(row=>row.id==='R-02'&&row.field==='Probabilidade'&&row.before===4&&row.after===3));
  const book = await original('portfolio',data);
  assert.equal(book.value('P1_Registro de Riscos','A6'),'R-02');
  assert.equal(book.value('P1_Registro de Riscos','K6'),15);
  assert.equal(book.value('P1_Registro de Riscos','L6'),'Alto');
  assert.equal(book.value('P1_Registro de Riscos','A7'),'Total visível');
  assert.match(book.value('P1_Matriz 5x5','F8'),/\bR-02\b/);
  assert.equal(book.value('P2_Cláusulas','B6'),'PSI-06');
  assert.equal(book.value('P2_Cláusulas','E6'),reservedText);
  assert.match(book.sheets.get('P2_Histórico de Versões').xml,/Versão 1/);
  assert.equal(book.value('P3_Checklist','A6'),'AUD-04');
  assert.equal(book.value('P3_Painel','B6'),1);
  assert.equal(book.value('P3_Painel','B11'),0);
  assert.equal(book.value('P4_Perfil Atual x Alvo','A6'),'PR-01');
  assert.equal(book.value('P4_Painel','B6'),'');
  const trace = book.sheets.get('Rastreabilidade Geral').xml;
  assert.match(trace,/location="&apos;P3_Checklist&apos;!A6"/);
  assert.match(trace,/location="&apos;P3_Constatações&apos;!A6"/);
  assert.match(trace,/location="&apos;P4_Perfil Atual x Alvo&apos;!A6"/);
  assert.ok(!trace.includes('R-03'));
  const riskCells = book.sheets.get('P1_Registro de Riscos').cells;
  const formats = book.parts.get('xl/styles.xml').split('<cellXfs ')[1].split('</cellXfs>')[0];
  const styles = [...formats.matchAll(/<xf\b[^>]*>[\s\S]*?<\/xf>/g)].map(([tag])=>tag);
  assert.match(styles[riskCells.get('I6').style],/<protection locked="0"/);
  assert.match(styles[riskCells.get('K6').style],/<protection locked="1"/);
  assert.match(riskCells.get('K6').formula,/\bI6\*J6\b/);
  const combined = [...book.parts.values()].join('\n');
  for (const value of [...secrets,latest.csrf,'Registro de outra conta']) assert.ok(!combined.includes(value),value);
  const filtered = await original('policy',buildWorkbookData(latest,reference,{ selection:{policy:[]},now }));
  assert.equal(filtered.value('Painel','B6'),0);
  assert.equal(filtered.value('Rastreabilidade','A6'),'Sem vínculos no recorte');
});

const officePaths = process.platform==='win32'
  ? [path.join(process.env.ProgramFiles ?? 'C:/Program Files','LibreOffice','program','soffice.com'),
    ...(process.env.PATH ?? '').split(path.delimiter).map(directory=>path.join(directory,'soffice.com'))]
  : ['/usr/bin/libreoffice','/usr/local/bin/libreoffice','/opt/homebrew/bin/libreoffice',
    '/Applications/LibreOffice.app/Contents/MacOS/soffice'];
const office = [process.env.TECHSECURE_LIBREOFFICE,...officePaths].find(file=>file&&existsSync(file));

async function editWorkbook(book, edits) {
  const parts = new Map(book.parts);
  for (const [sheet,ref,value] of edits) {
    const file = book.sheets.get(sheet).file;
    const original = parts.get(file);
    const cells = [...original.matchAll(cellTags)];
    const target = cells.find(([,tag])=>attr(tag,'r')===ref);
    assert.ok(target,sheet+'!'+ref);
    const start = '<c r="'+ref+'" s="'+attr(target[1],'s')+'"';
    const patched = value==null ? start+'/>' : typeof value==='number' ? start+'><v>'+value+'</v></c>'
      : start+' t="inlineStr"><is><t>'+xml(value)+'</t></is></c>';
    parts.set(file,original.slice(0,target.index)+patched+original.slice(target.index+target[0].length));
  }
  return Buffer.from(await officeZip([...parts]).arrayBuffer());
}

test('LibreOffice abre e recalcula os cinco XLSX e responde a edições locais', {
  skip:office?false:'LibreOffice ausente. Os demais testes verificam fórmulas e resultados armazenados.',
}, async t=>{
  const directory = mkdtempSync(path.join(tmpdir(),'techsecure-excel-calc-'));
  const output = path.join(directory,'calc');
  const profile = path.join(directory,'profile');
  mkdirSync(output);
  mkdirSync(path.join(profile,'user'),{recursive:true});
  // A importação padrão no modo headless pode manter os valores em cache. Este
  // perfil temporário pede recálculo integral para detectar fórmulas quebradas.
  writeFileSync(path.join(profile,'user','registrymodifications.xcu'),
    '<oor:items xmlns:oor="http://openoffice.org/2001/registry">'+
    '<item oor:path="/org.openoffice.Office.Calc/Formula/Load">'+
    '<prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item></oor:items>');
  t.after(()=>rmSync(directory,{recursive:true,force:true,maxRetries:4}));
  const files = [];
  const save = (name,buffer)=>{
    const file = path.join(directory,name+'.xlsx');
    writeFileSync(file,buffer);
    files.push(file);
  };
  for (const kind of Object.keys(expected)) save(kind,Buffer.from(await workbookBlob(baseline,kind).arrayBuffer()));
  save('risk-edit',await editWorkbook(await original('project1'),[
    ['Registro de Riscos','I7',3],['Registro de Riscos','I8',null],
  ]));
  save('policy-edit',await editWorkbook(await original('policy'),[
    ['Cláusulas','J6','Em andamento'],['Cláusulas','G6','R-01'],
  ]));
  save('audit-edit',await editWorkbook(await original('audit'),[
    ['Checklist','H6','Conforme'],['Plano de Ações Corretivas','G6',45823],
  ]));
  const nist = await original('nist');
  save('nist-action',await editWorkbook(nist,[
    ['Plano de Melhorias 90 dias','H6','Concluído mediante registro'],['Parâmetros','B10',46200],
  ]));
  save('nist-edit',await editWorkbook(nist,[['Perfil Atual x Alvo','F6','Não avaliado']]));
  await promisify(execFile)(office,['-env:UserInstallation='+pathToFileURL(profile).href,
    '--headless','--convert-to','xlsx:Calc MS Excel 2007 XML','--outdir',output,...files],{timeout:90000,windowsHide:true});
  const load = name=>readWorkbook(archive(readFileSync(path.join(output,name+'.xlsx'))));
  const recalculated = new Map(files.map(file=>{
    const name = path.basename(file,'.xlsx');
    const book = load(name);
    for (const [tab,sheet] of book.sheets) {
      for (const [ref,cell] of sheet.cells) assert.notEqual(cell.type,'e',name+' '+tab+'!'+ref+' '+cell.value);
    }
    return [name,book];
  }));
  for (const [kind,names] of Object.entries(expected)) {
    const book = recalculated.get(kind);
    assert.deepEqual([...book.sheets.keys()],names);
    verifyIndicators(book,kind);
  }
  const risk = recalculated.get('risk-edit');
  assert.equal(risk.value('Registro de Riscos','K7'),15);
  assert.equal(risk.value('Registro de Riscos','L7'),'Alto');
  assert.equal(risk.value('Registro de Riscos','K8'),'Não avaliado');
  assert.equal(risk.value('Registro de Riscos','N8'),12);
  assert.doesNotMatch(risk.value('Matriz 5x5','F7'),/\bR-02\b/);
  assert.match(risk.value('Matriz 5x5','F8'),/\bR-02\b/);
  assert.equal(risk.value('Risco Residual','I7'),'Não avaliado');
  const policy = recalculated.get('policy-edit');
  assert.equal(policy.value('Mapa Seção x Risco x Controle','C6'),1);
  const statusRow = [...policy.sheets.get('Painel').cells].find(([ref,item])=>ref.startsWith('A')&&item.value==='Em andamento')[0];
  assert.equal(policy.value('Painel','B'+statusRow.slice(1)),1);
  const audit = recalculated.get('audit-edit');
  closeTo(audit.value('Painel','B11'),3/11);
  assert.equal(audit.value('Não Conformidades','B18'),8);
  assert.equal(audit.value('Plano de Ações Corretivas','H6'),45823+audit.value('Plano de Ações Corretivas','F6'));
  const action = recalculated.get('nist-action');
  closeTo(action.value('Painel','B6'),4/6);
  assert.equal(action.value('Painel','B11'),11);
  assert.equal(action.value('Plano de Melhorias 90 dias','L6'),'•');
  assert.equal(action.value('Plano de Melhorias 90 dias','G6'),46200+action.value('Plano de Melhorias 90 dias','E6'));
  const edit = recalculated.get('nist-edit');
  closeTo(edit.value('Painel','B6'),3.5/6);
  closeTo(edit.value('Painel','B10'),11/12);
  assert.equal(edit.value('Perfil Atual x Alvo','I6'),0);
});
