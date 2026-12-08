import { NIST_FUNCTION_CODES } from '../src/grc-calculations.mjs';
import { nistLabels } from './nist-labels.js';
import {
  actionColors, addBlock, addChart, cell, col, colorRules, columnName, firstRow, formula, listCol,
  listText, panel, range, rule, sheet,
} from './export-xlsx-layout.js';

const unassessed = 'Não avaliado';
const validRating = value => Number.isInteger(value) && value >= 0 && value <= 4;
const nonOfficial = 'A escala didática de 0 a 4 não representa os Tiers oficiais do NIST.';
const bandStarts = Array.from({length:13},(_,index)=>1+index*7);

function profile(data,name) {
  return sheet(name,'Níveis atuais e alvo em escala didática. Evidências sustentam a reavaliação. Ações encerradas mantêm o perfil.',
    'input',[col('Prática',14),col('Código da função',13),col('Função',16),col('Categoria',13),col('Descrição',35),
      listCol('Atual',17,'Escala_NIST','Zero é um nível avaliado. Altere o perfil atual apenas após uma reavaliação, com evidência.'),
      listCol('Alvo',17,'Escala_NIST','Escolha um nível de 0 a 4 ou Não avaliado.'),col('Lacuna',12,{format:'decimal',note:'Alvo menos atual. Requer os dois níveis na escala didática.'}),
      col('Par avaliado',13,{note:'1 indica dois níveis válidos de 0 a 4. Só esses pares entram nas médias.'}),
      col('Justificativa',48,{input:true}),col('Evidência da reavaliação',47,{input:true}),col('Evidência esperada',46),
      col('Riscos',22),col('Controles ISO',24),col('Origem',34)],
    data.nist.practices.map((item,index)=>{
      const row = firstRow+index, pair = `F${row}:G${row}`;
      const valid = validRating(item.current) && validRating(item.target);
      return [item.id,item.functionCode,nistLabels[item.functionCode],item.category,item.title,
        item.current ?? unassessed,item.target ?? unassessed,formula(`IF(I${row}=1,G${row}-F${row},"")`,valid?item.target-item.current:null),
        formula(`IF(COUNT(${pair})=2,IF(AND(MIN(${pair})>=0,MAX(${pair})<=4,INT(F${row})=F${row},INT(G${row})=G${row}),1,0),0)`,valid?1:0),
        item.justification,item.assessmentEvidence,item.expected?.join('\n'),listText(item.riskIds),listText(item.controlIds),item.origin];
    }),{table:'Tabela_P4_Perfil'});
}

function byFunction(data,name,practices) {
  const ids = range(practices,'B'), paired = range(practices,'I');
  const metrics = data.nist.metrics;
  const end = firstRow + NIST_FUNCTION_CODES.length - 1;
  return sheet(name,'As médias usam apenas as práticas que têm atual e alvo válidos. A linha geral dá o mesmo peso às seis funções.',
    'dashboard',[col('Código',11),col('Função',19),col('Atual',13,{format:'decimal'}),col('Alvo',13,{format:'decimal'}),
      col('Lacuna',14,{format:'decimal'}),col('Avaliadas',13),col('Práticas',13),col('Cobertura',14,{format:'percent'})],
    [...NIST_FUNCTION_CODES.map((code,index)=>{
      const row = firstRow+index;
      const result = metrics.functions.find(item=>item.code === code);
      const average = (letter,value)=>formula(`IF(F${row}=0,"",AVERAGEIFS(${range(practices,letter)},${ids},A${row},${paired},1))`,value);
      return [code,nistLabels[code],average('F',result.current),average('G',result.target),average('H',result.gap),
        formula(`COUNTIFS(${ids},A${row},${paired},1)`,result.evaluated),
        formula(`COUNTIF(${ids},A${row})`,result.total),formula(`IF(G${row}=0,"",F${row}/G${row})`,result.coverage)];
    }),['Geral','Seis funções',...['current','target','gap'].map((key,index)=>{
      const letter = columnName(index+2);
      const span = `${letter}${firstRow}:${letter}${end}`;
      return formula(`IF(COUNT(${span})=6,AVERAGE(${span}),"")`,metrics[key]);
    }),formula(`SUM(F${firstRow}:F${end})`,metrics.evaluated),formula(`SUM(G${firstRow}:G${end})`,metrics.total),
    formula(`IF(G${end+1}=0,"",F${end+1}/G${end+1})`,metrics.coverage)]],{
      rules:[{ref:`H${firstRow}:H${end+1}`,dataBar:true}],
    });
}

function coverage(data,name,summary) {
  const metrics = [...data.nist.metrics.functions, data.nist.metrics];
  const optional = (letter,row,value) => formula(`IF(${cell(summary,letter+row)}="","",${cell(summary,letter+row)})`,value);
  return sheet(name,'Cobertura = práticas com atual e alvo válidos ÷ total de práticas no recorte.', 'dashboard',
    [col('Função',18),col('Avaliadas',13),col('Total',13),col('Cobertura',18,{format:'percent'})],
    metrics.map((result,index)=>[nistLabels[result.code] ?? 'Geral',formula(cell(summary,'F'+(firstRow+index)),result.evaluated),
      formula(cell(summary,'G'+(firstRow+index)),result.total),optional('H',firstRow+index,result.coverage)]),
    {rules:[{ref:`D${firstRow}:D${firstRow+metrics.length-1}`,dataBar:true}]});
}

function improvements(data,name) {
  const actions = data.nist.actions;
  const startColumn = 11;
  const target = sheet(name,'Cronograma de 90 dias. Preencha Início do plano NIST em Parâmetros. As faixas mostram a janela até o prazo.',
    'input',[col('Ação',22),col('Melhoria',39),col('Práticas',23),listCol('Responsável proposto',24,'Lista_Responsaveis'),
      col('Prazo em dias',13,{input:true,validation:{type:'whole',first:'1',second:'90'}}),
      col('Início do plano',15,{format:'date'}),col('Data-limite',15,{format:'date',note:'Soma o prazo ao início do plano definido em Parâmetros.'}),
      listCol('Situação',20,'Lista_Status_Acoes'),col('Evidência esperada',39),
      col('Evidência de encerramento',40,{input:true}),col('Origem',34),
      ...bandStarts.map(start=>col(`${start}–${Math.min(start+6,90)}`,9))],
    actions.map((item,index)=>{
      const row = firstRow+index;
      return [item.id,item.title,listText(item.practiceIds),item.responsible,item.deadlineDays,
        formula('IF(Inicio_NIST="","",Inicio_NIST)'),
        formula(`IF(AND(ISNUMBER(F${row}),ISNUMBER(E${row})),F${row}+E${row},"")`),
        item.status,item.expectedEvidence,item.closingEvidence,item.origin,
        ...bandStarts.map(start=>formula(`IF(AND(ISNUMBER($F${row}),ISNUMBER($E${row}),$E${row}>=${start}),"•","")`))];
    }),{table:'Tabela_P4_Melhorias'});
  target.rules = colorRules('H',target,actionColors).concat([
    rule('G',target,`AND(ISNUMBER($G${firstRow}),$G${firstRow}<TODAY(),$H${firstRow}<>"Concluído mediante registro")`,'critical'),
    rule('G',target,`AND(ISNUMBER($G${firstRow}),$G${firstRow}>=TODAY(),$G${firstRow}<=TODAY()+7,$H${firstRow}<>"Concluído mediante registro")`,'pending'),
    ...bandStarts.map((_,index)=>{
      const column = columnName(startColumn+index);
      return rule(column,target,`${column}${firstRow}="•"`,'recorded');
    }),
  ]);
  return target;
}

function dashboard(data,name,summary,actions) {
  const metrics = data.nist.metrics;
  const totalRow = firstRow + NIST_FUNCTION_CODES.length;
  const lookup = (col,row,value,format) => formula(`IF(${cell(summary,col+row)}="","",${cell(summary,col+row)})`,value,format);
  const gaps = cell(summary,`$E$${firstRow}:$E$${totalRow-1}`);
  const functions = cell(summary,`$B$${firstRow}:$B$${totalRow-1}`);
  const largest = metrics.functions.find(item=>item.code===metrics.largestGap);
  const dash = panel(name,'Indicadores por função e comparação entre os perfis atual e alvo.',[
    ['Perfil atual',lookup('C',totalRow,metrics.current,'decimal'),'Média das seis funções'],
    ['Perfil-alvo',lookup('D',totalRow,metrics.target,'decimal'),'Média das seis funções'],
    ['Lacuna média',lookup('E',totalRow,metrics.gap,'decimal'),'Alvo menos atual'],
    ['Maior lacuna',formula(`IF(COUNT(${gaps})=0,"",INDEX(${functions},MATCH(MAX(${gaps}),${gaps},0)))`,
      nistLabels[metrics.largestGap]),formula(`IF(COUNT(${gaps})=0,"",MAX(${gaps}))`,largest?.gap,'decimal')],
    ['Cobertura geral',lookup('H',totalRow,metrics.coverage,'percent')],
    ['Melhorias pendentes',formula(`COUNTIF(${range(actions,'H')},"Pendente")`,data.nist.actions.filter(item=>item.status==='Pendente').length)],
  ]);
  dash.rules = [{ref:'B10',dataBar:true}];
  const results = metrics.functions;
  const labels = results.map(item=>nistLabels[item.code]);
  const current = results.map(item=>item.current), target = results.map(item=>item.target), gapsValues = results.map(item=>item.gap);
  const start = addBlock(dash,'Perfis por função',['Função','Atual','Alvo'],results.map((item,index)=>[
    labels[index],lookup('C',firstRow+index,item.current,'decimal'),lookup('D',firstRow+index,item.target,'decimal'),
  ]));
  addChart(dash,{type:'radar',title:'Radar dos perfis NIST',start,labels,series:[['Atual',current],['Alvo',target]],yTitle:'Nível didático',max:4,format:'0.0'});
  addChart(dash,{title:'Atual × alvo por função',start,labels,series:[['Atual',current],['Alvo',target]],xTitle:'Função',yTitle:'Nível didático',max:4,format:'0.0'});
  const gapStart = addBlock(dash,'Lacunas por função',['Função','Lacuna'],results.map((item,index)=>[
    labels[index],lookup('E',firstRow+index,item.gap,'decimal'),
  ]));
  addChart(dash,{type:'bar',title:'Lacuna por função',start:gapStart,labels,series:[['Lacuna',gapsValues,'A85616']],
    xTitle:'Função',yTitle:'Pontos',min:-4,max:4,format:'0.0'});
  return dash;
}

export function nistSheets(data,names) {
  const method = sheet(names.nistMethod,'Funções, escala e agregação do cenário NIST CSF 2.0.', 'method',
    [col('Item',26),col('Descrição',87)],[
      ['Govern','Função transversal que orienta as demais funções.'],
      ['Identify','Compreender ativos, riscos e oportunidades de melhoria.'],
      ['Protect','Aplicar medidas de proteção e prevenção.'],
      ['Detect','Identificar eventos e sinais adversos.'],
      ['Respond','Tratar incidentes e coordenar a comunicação.'],
      ['Recover','Restaurar serviços e comunicar a recuperação.'],
      ['Escala',nonOfficial],
      ['0 a 4','Inexistente, inicial, parcialmente implementado, implementado e acompanhado, otimizado.'],
      ['Não avaliado','Evidência insuficiente para atribuir nível. Pares incompletos ficam fora das médias.'],
      ['Agregação','Média simples por função. A média geral usa o mesmo peso para cada uma das seis funções avaliadas.'],
      ['Plano de 90 dias','A conclusão de uma melhoria mantém o perfil atual. Uma alteração de perfil exige reavaliação com evidência.'],
    ]);
  const practices = profile(data,names.profile);
  const summary = byFunction(data,names.summary,practices);
  const actions = improvements(data,names.nistActions);
  return { sheets:[method,practices,summary,actions,coverage(data,names.coverage,summary),dashboard(data,names.nistPanel,summary,actions)],
    records:[{sheet:practices,ids:data.nist.practices.map(item=>item.id)},{sheet:actions,ids:data.nist.actions.map(item=>item.id)}] };
}
