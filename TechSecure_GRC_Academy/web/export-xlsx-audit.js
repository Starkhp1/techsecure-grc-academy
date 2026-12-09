import { auditCategories, auditCategoryKeys } from '../src/grc-calculations.mjs';
import { plural } from './text-format.js';
import { soaScopeNote } from './soa.js';
import { allRisksText } from './audit-rules.js';
import {
  actionColors, actionStates, addBlock, addChart, cell, col, colors, colorRules, columnName, dateSerial,
  firstRow, formula, listCol, listText, panel, range, resultColors, rule, sheet,
} from './export-xlsx-layout.js';

const certification = 'Indicador da amostra simulada, não representa certificação.';
const checklistResults = resultColors.map(([label])=>label);
const categoryIds = Object.keys(auditCategories);

function actionPlan(data,name) {
  const actions = data.audit.actions;
  const today = dateSerial(data.day);
  const target = sheet(name,'O prazo em dias é somado à data de início. Dias restantes usam a data atual da planilha.',
    'input',[col('Ação',17),col('Critério',15),col('Constatação',20),col('Ação corretiva',43),
      listCol('Responsável',25,'Lista_Responsaveis'),col('Prazo em dias',15,{input:true,validation:{type:'whole',first:'1',second:'3650'}}),
      col('Data de início',16,{input:true,format:'date',validation:{type:'date',first:'DATE(2000,1,1)',second:'DATE(2100,12,31)'},
        note:'A data de início é preenchida na simulação com uma data local.'}),
      col('Data-limite',16,{format:'date',note:'Data de início + prazo em dias. O cálculo aguarda as duas entradas.'}),
      listCol('Situação',22,'Lista_Status_Acoes'),col('Dias restantes',15,{note:'Data-limite menos a data atual. Ações concluídas ficam sem contagem.'}),
      col('Evidência esperada',42),col('Evidência de encerramento',45,{input:true}),col('Origem',33)],
    actions.map((item,index)=>{
      const row = firstRow+index;
      const start = dateSerial(item.date);
      const due = start == null || !Number.isFinite(item.deadlineDays) ? null : start+item.deadlineDays;
      return [item.id,item.criterionId,item.findingId,item.title,item.responsible,item.deadlineDays,start,
        formula(`IF(AND(ISNUMBER(G${row}),ISNUMBER(F${row})),G${row}+F${row},"")`,due),
        item.status,formula(`IF(AND(ISNUMBER(H${row}),I${row}<>"Concluído mediante registro"),H${row}-TODAY(),"")`,
          due == null || item.status === 'Concluído mediante registro' ? null : due-today),item.expectedEvidence,item.closingEvidence,item.origin];
    }),{table:'Tabela_P3_Acoes'});
  target.rules = colorRules('I',target,actionColors).concat([
    rule('H',target,`AND(ISNUMBER($J${firstRow}),$J${firstRow}<0)`,'critical'),
    rule('H',target,`AND(ISNUMBER($J${firstRow}),$J${firstRow}>=0,$J${firstRow}<=7)`,'pending'),
    rule('J',target,`AND(ISNUMBER(J${firstRow}),J${firstRow}<0)`,'critical'),
    rule('J',target,`AND(ISNUMBER(J${firstRow}),J${firstRow}>=0,J${firstRow}<=7)`,'pending'),
  ]);
  return target;
}

function checklist(data,name,actions) {
  const criteria = data.audit.criteria;
  const evidenceColumn = columnName(18+categoryIds.length);
  let ranking = 0;
  const target = sheet(name,'Critérios e evidências da amostra. O resultado é registrado na coluna Resultado.',
    'input',[col('Critério',14),col('Tema',30),col('Referência normativa',42),col('Critério aplicável',48),
      col('Pergunta de auditoria',43),col('Evidência esperada',49),col('Evidência apresentada',49,{input:true}),
      listCol('Resultado',18,'Lista_Resultados','Selecione o resultado sustentado pelas evidências. Sem informação suficiente, use Não avaliado.'),
      col('Observações',44,{input:true}),col('Risco associado',21),listCol('Responsável',23,'Lista_Responsaveis'),
      col('Ação corretiva',39),col('Prazo em dias',14),col('Situação da ação',22),col('Evidência de encerramento',42),
      col('Origem',33),col('Controles',24),col('Ordem das NCs',14,{hidden:true}),...categoryIds.map(id=>col(id,11,{hidden:true})),
      col('Registro de encerramento',30,{hidden:true})],
    criteria.map((item,index)=>{
      const row = firstRow+index;
      const action = data.audit.actions.find(record=>record.criterionId === item.id);
      const lookup = (column,defaultValue,fallback='""') => {
        const ref = `INDEX(${range(actions,column)},MATCH(A${row},${range(actions,'B')},0))`;
        return formula(`IFERROR(IF(${ref}="",${fallback},${ref}),${fallback})`,defaultValue);
      };
      const nc = item.status === 'Não conforme';
      if (nc) ranking++;
      const categories = auditCategoryKeys(item.controlIds);
      const recordedEvidence = data.audit.evidence.find(record=>record.criterionId===item.id && record.kind==='encerramento')?.description
        || item.closingEvidence;
      const source = evidenceColumn+row;
      return [item.id,item.title,listText(item.references ?? item.controlIds),item.criterion,item.question,item.expectedEvidence,
        item.presentedEvidence,item.status,item.observations,listText(item.riskIds),item.owner,
        lookup('D',action?.title),lookup('F',action?.deadlineDays),lookup('I',action?.status),
        lookup('L',action?.closingEvidence || recordedEvidence,`IF(${source}="","",${source})`),item.origin,listText(item.controlIds),
        formula(`IF(H${row}="Não conforme",COUNTIF($H$${firstRow}:H${row},"Não conforme"),"")`,nc?ranking:null),
        ...categoryIds.map(id=>categories.includes(id)?1:0),recordedEvidence,
      ];
    }),{table:'Tabela_P3_Checklist'});
  target.rules = colorRules('H',target,resultColors).concat(colorRules('N',target,actionColors));
  return target;
}

function findings(data,name) {
  return sheet(name,'Constatações fundamentadas em critérios e evidências da auditoria simulada.', 'input',
    [col('Constatação',19),col('Critério',15),col('Tema',35),col('Prioridade',14),col('Resultado registrado',20),
    col('Critério aplicável',44),col('Conclusão',52),col('Evidência esperada',47),col('Evidência apresentada',47),
    col('Correção imediata',40),col('Ação corretiva',42),col('Controles',23),col('Riscos',19),
    listCol('Responsável',25,'Lista_Responsaveis'),col('Prazo em dias',14),col('Plano vinculado',18),col('Origem',32)],
    data.audit.findings.map(item=>[item.id,item.criterionId,item.title,item.priority,item.result,item.criterion,item.conclusion,
      item.expectedEvidence,item.presentedEvidence,item.correction,item.correctiveAction,listText(item.controlIds),listText(item.riskIds),
      item.owner,item.dueDays,item.actionId,item.origin]),{table:'Tabela_P3_Constatacoes'});
}

function nonconformities(data,name,check,find) {
  const results = data.audit.criteria.filter(item=>item.status === 'Não conforme');
  const match = (index,column) => `IFERROR(INDEX(${range(check,column)},MATCH(${index},${range(check,'R')},0)),"")`;
  return sheet(name,'A lista acompanha os resultados do Checklist. Uma constatação só aparece quando existe um registro vinculado.', 'history',
    [col('Critério',15),col('Tema',33),col('Constatação vinculada',22),col('Evidência apresentada',69),col('Controles ISO',28),
      col('Registro contado',14,{hidden:true})],
    data.audit.criteria.map((_,index)=>{
      const row = firstRow+index;
      const result = results[index];
      const finding = data.audit.findings.find(item=>item.criterionId===result?.id);
      const evidence = `INDEX(${range(check,'G')},MATCH(A${row},${range(check,'A')},0))`;
      return [formula(match(index+1,'A'),result?.id),formula(match(index+1,'B'),result?.title),
        formula(`IF(A${row}="","",IFERROR(INDEX(${range(find,'A')},MATCH(A${row},${range(find,'B')},0)),"Sem constatação registrada"))`,
          result ? finding?.id ?? 'Sem constatação registrada' : null),
        formula(`IF(A${row}="","",IF(${evidence}="","",${evidence}))`,result?.presentedEvidence),
        formula(match(index+1,'Q'),result ? listText(result.controlIds):null),formula(`IF(A${row}="",0,1)`,result?1:0)];
    }),{table:'Tabela_P3_NCs',totalColumn:'F'});
}

function auditDashboard(data,name,check,actions) {
  const result = data.audit.metrics;
  const count = value=>`COUNTIF(${range(check,'H')},"${value}")`;
  const dash = panel(name,'Indicadores e categorias do checklist no escopo exportado.',[
    ['Critérios da amostra',formula(`COUNTA(${range(check,'A')})`,result.total)],
    ['Conformes',formula(count('Conforme'),result.conforming)],
    ['Não conformes',formula(count('Não conforme'),result.nonconforming)],
    ['Não avaliados',formula(count('Não avaliado'),result.notEvaluated)],
    ['Não aplicáveis',formula(count('Não aplicável'),result.notApplicable)],
    ['Conformidade da amostra',formula('IF(SUM(B7:B8)=0,"",B7/SUM(B7:B8))',result.rate == null ? null : result.rate/100,'percent'),certification],
    ['Ações corretivas pendentes',formula(`COUNTIF(${range(actions,'I')},"Pendente")`,data.audit.actions.filter(item=>item.status==='Pendente').length)],
  ]);
  dash.rules = [{ref:'B11',dataBar:true}];
  const counts = [result.conforming,result.nonconforming,result.notEvaluated,result.notApplicable];
  const resultStart = addBlock(dash,'Resultados do checklist',['Resultado','Critérios'],checklistResults.map((label,index)=>
    [label,formula('B'+(firstRow+1+index),counts[index])]));
  addChart(dash,{title:'Resultados do checklist',start:resultStart,labels:checklistResults,series:[['Critérios',counts,colors.teal,
    resultColors.map(([,style])=>colors[style])]],xTitle:'Resultado',yTitle:'Critérios'});
  const categoryCounts = categoryIds.map(id=>data.audit.criteria.filter(item=>item.status==='Não conforme' && auditCategoryKeys(item.controlIds).includes(id)).length);
  const categoryLabels = categoryIds.map(id=>auditCategories[id]);
  const categoryStart = addBlock(dash,'NCs por categoria',['Categoria','Não conformidades'],categoryLabels.map((label,index)=>[
    label,formula(`SUMIFS(${range(check,columnName(18+index))},${range(check,'H')},"Não conforme")`,categoryCounts[index]),
  ]));
  addChart(dash,{type:'bar',title:'Não conformidades por categoria',start:categoryStart,labels:categoryLabels,
    series:[['Critérios não conformes',categoryCounts,'9C3B52']],xTitle:'Categoria',yTitle:'Critérios'});
  const actionCounts = actionStates.map(status=>data.audit.actions.filter(item=>item.status===status).length);
  const next = firstRow+dash.rows.length+3;
  addBlock(dash,'Ações corretivas por situação',['Situação','Ações'],actionStates.map((label,index)=>[
    label,formula(`COUNTIF(${range(actions,'I')},A${next+index})`,actionCounts[index]),
  ]));
  addChart(dash,{type:'bar',title:'Ações corretivas por situação',start:next,labels:actionStates,series:[['Ações',actionCounts]],
    xTitle:'Situação',yTitle:'Ações'});
  return dash;
}

function reportSheet(data,name,dash,check,find,actions) {
  const audit = data.audit;
  const totals = audit.metrics;
  const titles = ['Resumo executivo','Objetivo','Escopo','Critérios','Metodologia','Evidências simuladas','Constatações',
    'Não conformidades','Recomendações','Plano de ações corretivas','Conclusão'];
  const lines = new Map([
    [0,formula(`${cell(dash,'B6')}&" critérios. "&${cell(dash,'B7')}&" conformes e "&${cell(dash,'B8')}&" não conformes. Conformidade: "&IF(ISNUMBER(${cell(dash,'B11')}),TEXT(${cell(dash,'B11')},"0.00%"),"não avaliada")`,
      `${plural(totals.total, 'critério')}. ${totals.conforming} ${totals.conforming === 1 ? 'conforme' : 'conformes'} e ${totals.nonconforming} ${totals.nonconforming === 1 ? 'não conforme' : 'não conformes'}. Conformidade: ${totals.rate == null ? 'não avaliada' : totals.rate.toFixed(2)+'%'}`)],
    [5,formula(`COUNTIFS(${range(check,'A')},"<>",${range(check,'G')},"<>")&" critérios com evidência apresentada"`,
      audit.criteria.filter(item=>item.presentedEvidence).length+' critérios com evidência apresentada')],
    [6,formula(`COUNTA(${range(find,'A')})&" constatações registradas"`,audit.findings.length+' constatações registradas')],
    [7,formula(`${cell(dash,'B8')}&" critérios não conformes"`,totals.nonconforming+' critérios não conformes')],
    [9,formula(`COUNTA(${range(actions,'A')})&" ações cadastradas e "&${cell(dash,'B12')}&" pendentes"`,
      `${plural(audit.actions.length, 'ação cadastrada', 'ações cadastradas')} e ${plural(audit.actions.filter(item=>item.status==='Pendente').length, 'pendente')}`)],
    [10,formula(`${cell(dash,'B9')}&" critérios sem avaliação. "&${cell(dash,'B10')}&" não aplicáveis."`,
      `${plural(totals.notEvaluated, 'critério')} sem avaliação. ${plural(totals.notApplicable, 'não aplicável', 'não aplicáveis')}.`)],
  ]);
  return sheet(name,`Relatório em 11 seções. ${certification}`,'method',
    [col('Nº',9),col('Seção',27),col('Texto de referência',75),col('Dados do recorte',43)],
    titles.map((title,index)=>[String(index+1).padStart(2,'0'),title,audit.report?.sections?.[index]?.content,lines.get(index)]));
}

// Declaração de Aplicabilidade: controles citados nos projetos. A situação nunca indica implementação.
function soaSheet(data,name) {
  return sheet(name,soaScopeNote,'history',
    [col('Controle',12),col('Título',44),col('Tema',17),col('Aplicável',11),col('Justificativa',62),col('Situação',13),
      col('Resultado na auditoria',22),col('Riscos',22),col('Seções da PSI',24),col('Critérios',14),col('Constatações',18)],
    (data.soa ?? []).map(item=>[item.id,item.title,item.category,item.applicable,item.justification,item.situation,
      item.result ?? 'Sem critério na amostra',item.allRisks ? allRisksText : listText(item.riskIds),listText(item.policyIds),listText(item.criterionIds),listText(item.findingIds)]),
    {table:'Tabela_P3_SoA'});
}

export function auditSheets(data,names) {
  const audit = data.audit;
  const plan = audit.plan ?? {};
  const auditPlan = sheet(names.auditPlan,'Escopo, critérios acordados e execução da auditoria interna simulada.', 'method',
    [col('Campo',29),col('Registro',88)],[
      ['Organização',plan.organization],['Tipo',plan.type],['Objetivo',plan.objective],['Escopo',plan.scope],['Critérios',plan.criteria],
      ['Metodologia',plan.methodology],['Duração em dias úteis',plan.durationBusinessDays],
      ['Data planejada',{value:dateSerial(plan.date),format:'date'}],['Responsável',plan.owner],
    ]);
  const actions = actionPlan(data,names.auditActions);
  const check = checklist(data,names.checklist,actions);
  const find = findings(data,names.findings);
  const nc = nonconformities(data,names.nonconformities,check,find);
  const evidence = sheet(names.evidence,'Evidências da amostra e registros adicionais. Os arquivos originais permanecem no sistema privado.',
    'history',[col('Registro',16),col('Critério',15),col('Tipo',19),col('Título',34),col('Evidência esperada',48),
      col('Evidência apresentada ou descrição',54),col('Anexo',32),col('Origem',35),col('Data do registro (UTC)',24,{format:'datetime'})],
    [...audit.criteria.map(item=>['EV-'+item.id,item.id,'Checklist',item.title,item.expectedEvidence,item.presentedEvidence,null,item.origin]),
      ...audit.evidence.map((item,index)=>[item.id ?? `EV-${index+1}`,item.criterionId,item.kind,item.title,null,item.description,item.filename,item.origin,dateSerial(item.date)])],
    {table:'Tabela_P3_Evidencias'});
  const dash = auditDashboard(data,names.auditPanel,check,actions);
  return { sheets:[auditPlan,check,evidence,find,nc,actions,soaSheet(data,names.soa),reportSheet(data,names.auditReport,dash,check,find,actions),dash],
    records:[{sheet:check,ids:audit.criteria.map(item=>item.id)},{sheet:find,ids:audit.findings.map(item=>item.id)},
      {sheet:actions,ids:audit.actions.map(item=>item.id)}] };
}
