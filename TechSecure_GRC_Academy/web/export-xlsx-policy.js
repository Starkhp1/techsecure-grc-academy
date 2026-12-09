import { policySeal } from './export-data.js';
import { reservedText } from './export-privacy.js';
import { policyClauseNotes, policyControlFacts, policyDocument } from '../src/policy-proposals.mjs';
import {
  actionColors, addBlock, addChart, col, colorRules, columnName, dateSerial,
  firstRow, formula, listCol, listText, origins, panel, policyStates, range, sheet, unique,
} from './export-xlsx-layout.js';

const readable = text => text.replaceAll('**','').replace(/^\|\s*|\s*\|$/g,'').replace(/\s*\|\s*/g,' · ');

export function policyClauses(content) {
  const items = [];
  let subsection = 'Texto da seção';
  let pending = [];
  function flush() {
    if (!pending.length) return;
    items.push({ id:'', subsection, text:pending.map(readable).join('\n') });
    pending = [];
  }
  for (const raw of String(content ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^\|[| :\-]+\|$/.test(line)) continue;
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading) { flush(); subsection = heading[1]; continue; }
    const numbered = /^(\d+(?:\.\d+)+)\.?\s+(.+)$/.exec(line);
    if (numbered) {
      flush();
      items.push({ id:numbered[1],subsection,text:readable(numbered[2]) });
    } else pending.push(line);
  }
  flush();
  return items;
}

function documentControl(data,name) {
  const versionDates = (data.policyVersions ?? []).map(item=>item.date).filter(Boolean).sort();
  return sheet(name,'Metadados documentais e referências normativas.', 'method',
    [col('Campo',29),col('Registro',84)],[
      ['Título','Política de Segurança da Informação'],
      ['Empresa fictícia','TechSecure'],
      ['Versão de referência','0.9'],
      ['Status','Minuta educacional, sem aprovação institucional'],
      ...policyControlFacts(data.policy).filter(([label]) => !['Versão','Status'].includes(label)),
      ...policyDocument.raci.activities.map(([activity, marks]) => ['RACI · ' + activity,
        policyDocument.raci.roles.map((role, index) => role + ': ' + marks[index]).join(' · ')]),
      ['Referência de requisitos','ISO/IEC 27001:2022'],
      ['Referência de controles','ISO/IEC 27002:2022'],
      ['Proteção de dados','Lei Geral de Proteção de Dados Pessoais (LGPD)'],
      ['Último registro de versão',dateSerial(versionDates.at(-1)) == null ? 'Data não registrada' :
        { value:dateSerial(versionDates.at(-1)), format:'datetime' }],
      ['Data de geração',{value:dateSerial(data.day),format:'date'}],
    ]);
}

function clauses(data,name) {
  const list = data.policy.flatMap(section => {
    const hidden = section.content === reservedText;
    const segments = policyClauses(hidden ? data.policyReference?.[section.id] : section.content);
    return (segments.length ? segments : [{id:'',subsection:'Texto da seção',text:section.content}]).map((clause,index)=>{
      const text = hidden ? reservedText : clause.text;
      return { ...clause, text, id:clause.id || section.id + '-C' + String(index+1).padStart(2,'0'), section,
        lgpd:hidden ? '' : /\bLGPD\b|dados pessoais|direitos (?:do|dos) titula/i.test(text ?? '') ? 'Proteção de dados pessoais' : '',
      };
    });
  });
  const target = sheet(name,'Uma linha por cláusula ou parágrafo da minuta. As situações de implementação são entradas da simulação.',
    'input',[col('ID da cláusula',17),col('ID da seção',14),col('Seção',30),col('Subseção',33),col('Texto',74),
      col('Origem',37),col('Riscos associados',29,{input:true,note:'Separe os códigos por vírgula. O mapa usa os códigos completos.'}),
      col('Controles ISO',30,{input:true,note:'Separe os controles por vírgula. O mapa usa os códigos completos.'}),
      col('Tema LGPD',27),listCol('Implementação simulada',24,'Lista_Status_PSI'),
      col('Observações',45,{input:true}),col('Versão do texto',22),
      col('Indicador sugerido',48),col('Tipo de indicador',16),col('Critério de auditoria relacionado',22),
      col('Índice de riscos',21,{hidden:true}),col('Índice de controles',21,{hidden:true})],
    list.map((item,index)=>{
      const row = firstRow+index;
      const tokenise = column => `IF(${column}${row}="","","|"&SUBSTITUTE(SUBSTITUTE(${column}${row}," ",""),",","|")&"|")`;
      return [item.id,item.section.id,item.section.title,item.subsection,item.text,item.section.origin,listText(item.section.riskIds),
        listText(item.section.controlIds),item.lgpd,'Não informado',null,item.section.label,
        policyClauseNotes[item.id]?.indicator ?? '',policyClauseNotes[item.id]?.kind ?? '',policyClauseNotes[item.id]?.criterionId ?? '',
        formula(tokenise('G'),item.section.riskIds?.length ? '|' + item.section.riskIds.join('|') + '|' : ''),
        formula(tokenise('H'),item.section.controlIds?.length ? '|' + item.section.controlIds.join('|') + '|' : '')];
    }),{table:'Tabela_P2_Clausulas'});
  target.rules = colorRules('J',target,[['Não informado','idle'],...actionColors]);
  return { target, list };
}

function relationshipMatrix(data,name,policy) {
  const risks = unique([...Array.from({length:10},(_,index)=>'R-'+String(index+1).padStart(2,'0')),
    ...data.policy.flatMap(item=>item.riskIds ?? [])]);
  const controls = unique([...(data.controls ?? []).map(item=>item.id), ...data.policy.flatMap(item=>item.controlIds ?? [])]);
  const ids = [...risks,...controls];
  const marksEnd = columnName(1+ids.length), risksEnd = columnName(1+risks.length);
  const target = sheet(name,'1 indica vínculo na tabela Cláusulas. Cada risco ou controle conta uma vez por seção.', 'links',
    [col('ID da seção',13),col('Seção',34),...ids.map(id=>col(id,10)),col('Total de riscos',15),col('Total de controles',15)],
    data.policy.map((item,index)=>{
      const row = firstRow+index;
      const marks = ids.map((id,j)=>{
        const isRisk = j < risks.length;
        const tokenRange = range(policy,isRisk?'P':'Q');
        const associated = (isRisk?item.riskIds:item.controlIds)?.includes(id);
        const token = String(id).replaceAll('"','""');
        return formula(`IF(COUNTIFS(${range(policy,'B')},$A${row},${tokenRange},"*|${token}|*")>0,1,"")`,associated?1:null);
      });
      return [item.id,item.title,...marks,
        formula(`COUNT(C${row}:${risksEnd}${row})`,risks.filter(id=>item.riskIds?.includes(id)).length),
        formula(controls.length?`COUNT(${columnName(2+risks.length)}${row}:${marksEnd}${row})`:'0',
          controls.filter(id=>item.controlIds?.includes(id)).length)];
    }));
  target.rules = [{ ref:`C${firstRow}:${marksEnd}${firstRow+Math.max(1,data.policy.length)-1}`, test:`C${firstRow}=1`, style:'recorded' }];
  return target;
}

function policyPanel(data,name,policy,matrix,list) {
  const sections = unique(data.policy.map(item=>item.id));
  const sourceLabels = unique([...origins,...list.map(item=>item.section.origin)]);
  const sourceCounts = sourceLabels.map(label=>list.filter(item=>item.section.origin===label).length);
  const nameRange = range(policy,'A'), sectionRange = range(policy,'B');
  const sectionCounts = sections.map(label=>list.filter(item=>item.section.id===label).length);
  const riskCounts = sections.map(label=>unique(data.policy.filter(item=>item.id===label).flatMap(item=>item.riskIds ?? [])).length);
  const dash = panel(name,'Cobertura documental e vínculos da minuta educacional.',[
    ['Cláusulas no recorte',formula(`COUNTA(${nameRange})`,list.length)],
    ['Seções com conteúdo',formula(`COUNTIF(${range(matrix,'A')},"<>")`,sections.length)],
    ['Documentação',policySeal],
  ]);
  const sectionStart = firstRow + dash.rows.length + 3;
  const riskTotal = columnName(matrix.columns.length-2);
  const rows = sections.length ? sections.map((label,index)=>[
    label,formula(`COUNTIF(${sectionRange},A${sectionStart+index})`,sectionCounts[index]),
    formula(`SUMIFS(${range(matrix,riskTotal)},${range(matrix,'A')},A${sectionStart+index})`,riskCounts[index]),
  ]) : [['Sem seções',formula('0',0),formula('0',0)]];
  addBlock(dash,'Cláusulas e cobertura por seção',['Seção','Cláusulas','Riscos associados'],rows);
  addChart(dash,{type:'bar',title:'Cláusulas e riscos por seção',start:sectionStart,labels:sections.length?sections:['Sem seções'],
    series:[['Cláusulas',sections.length?sectionCounts:[0]],['Riscos associados',sections.length?riskCounts:[0]]],xTitle:'Seção',yTitle:'Registros'});
  const originStart = firstRow + dash.rows.length + 3;
  addBlock(dash,'Cláusulas por origem',['Origem','Cláusulas'],sourceLabels.map((label,index)=>[
    label,formula(`COUNTIF(${range(policy,'F')},A${originStart+index})`,sourceCounts[index])]));
  addChart(dash,{type:'bar',title:'Cláusulas por origem',start:originStart,labels:sourceLabels,series:[['Cláusulas',sourceCounts]],xTitle:'Origem',yTitle:'Cláusulas'});
  const statusStart = firstRow + dash.rows.length + 3;
  const counts = policyStates.map(label=>label==='Não informado'?list.length:0);
  addBlock(dash,'Implementação simulada',['Situação','Cláusulas'],policyStates.map((label,index)=>[
    label,formula(`COUNTIF(${range(policy,'J')},A${statusStart+index})`,counts[index])]));
  addChart(dash,{title:'Implementação simulada das cláusulas',start:statusStart,labels:policyStates,series:[['Cláusulas',counts]],xTitle:'Situação',yTitle:'Cláusulas'});
  return dash;
}

export function policySheets(data,names) {
  const {target,list} = clauses(data,names.clauses);
  const matrix = relationshipMatrix(data,names.policyMap,target);
  const versions = sheet(names.versions,'Versões do catálogo e alterações registradas na PSI. Datas em horário registrado pelo sistema.',
    'history',[col('Seção',17),col('Registro',35),col('Versão',25),col('Data (UTC)',24,{format:'datetime'}),col('Origem',38),
      col('Campo',26),col('Valor anterior',38),col('Valor novo',38)],
    [...(data.policyVersions ?? []).map(item=>[item.sectionId,item.title,item.label,dateSerial(item.date),item.origin,
      item.content===reservedText?'Texto da versão':null,null,item.content===reservedText?reservedText:null]),
      ...(data.history ?? []).filter(entry=>entry.module==='P2').map(entry=>
        [entry.id,entry.operation,null,dateSerial(entry.date),entry.origin,entry.field,entry.before,entry.after])],{table:'Tabela_P2_Versoes'});
  const exceptions = sheet(names.exceptions,'Modelo de registro de exceção para o exercício, inicialmente em branco.', 'input',
    [col('ID',14,{input:true}),col('Cláusula',16,{input:true}),col('Justificativa',55,{input:true}),
      listCol('Responsável',26,'Lista_Responsaveis'),col('Início',14,{input:true,format:'date'}),
      col('Revisão',14,{input:true,format:'date'}),col('Condições da exceção',44,{input:true})],
    Array.from({length:8},()=>[]),{table:'Tabela_P2_Excecoes'});
  const sectionRows = [...new Set(data.policy.map(item=>item.id))].map(id=>({
    id,row:firstRow+list.findIndex(item=>item.section.id===id),
  }));
  return { sheets:[documentControl(data,names.policyControl),target,matrix,versions,exceptions,policyPanel(data,names.policyPanel,target,matrix,list)],
    records:[{sheet:target,locations:sectionRows}] };
}
