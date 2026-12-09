import { classifyRiskScore } from '../src/grc-calculations.mjs';
import { riskBandTone, riskLegend } from './risk-palette.js';
import { acceptanceBands, criticalSystems } from './risk-project.js';
import {
  addBlock, addChart, cell, col, colors, columnName, colorRules, dateSerial, firstRow, formula, listCol,
  number, panel, range, riskColors, rule, sheet, styled, treatmentStates, actionColors, unique,
} from './export-xlsx-layout.js';

const unassessed = 'Não avaliado';
const riskFactor = value => Number.isInteger(value) && value >= 1 && value <= 5;
const count = (items, property, value) => items.filter(item => item[property] === value).length;
const classification = ref => `IF(ISNUMBER(${ref}),IF(${ref}<=Limite_Baixo,"Baixo",IF(${ref}<=Limite_Moderado,"Moderado",IF(${ref}<=Limite_Alto,"Alto","Crítico"))),"Não avaliado")`;
const dateColumn = title => col(title,14,{format:'date',input:true,validation:{type:'date',first:'DATE(2000,1,1)',second:'DATE(2100,12,31)'}});
const dueRules = (target, due, state, completed) => [
  rule(due,target,`AND(ISNUMBER($${due}${firstRow}),$${due}${firstRow}<TODAY(),$${state}${firstRow}<>"${completed}")`,'critical'),
  rule(due,target,`AND(ISNUMBER($${due}${firstRow}),$${due}${firstRow}>=TODAY(),$${due}${firstRow}<=TODAY()+7,$${state}${firstRow}<>"${completed}")`,'pending'),
];
const matrixBands = [
  ['low','1','Limite_Baixo'],
  ['moderate','Limite_Baixo+1','Limite_Moderado'],
  ['high','Limite_Moderado+1','Limite_Alto'],
  ['critical','Limite_Alto+1','25'],
];

function matrixFill(ref, test, key, score, empty = false) {
  const { fill, ink } = riskBandTone(key,score,{empty});
  return { ref,test,fill:fill.slice(1),ink:ink.slice(1) };
}

function register(data, name) {
  const columns = [
    col('ID',14), col('Risco',39,{input:true}), col('Descrição',46,{input:true}), listCol('Processo',24,'Lista_Processos'),
    col('Ativo',36,{input:true}), col('Ameaça',38,{input:true}), col('Vulnerabilidade',42,{input:true}), col('Consequências',42,{input:true}),
    listCol('Probabilidade',14,'Escala_Risco','Inteiro de 1 a 5. Deixe em branco quando o fator não estiver informado.'),
    listCol('Impacto',11,'Escala_Risco','Inteiro de 1 a 5. Deixe em branco quando o fator não estiver informado.'),
    col('Nível',15,{note:'Nível = probabilidade × impacto. Sem os dois fatores, a avaliação por matriz fica indisponível.'}),
    col('Classificação',16,{note:'Aplica os limites definidos na aba Parâmetros ao nível por fatores.'}),
    col('Nível consolidado',17,{note:'Pontuação histórica registrada no sistema. Pode existir mesmo sem fatores.'}),
    col('Nível nos indicadores',19,{note:'Usa a avaliação por fatores quando disponível e, na falta dela, o nível consolidado registrado.'}),
    col('Classe nos indicadores',19,{note:'Classificação do nível utilizado nos indicadores.'}),
    col('Controles existentes',45,{input:true}), col('Controles recomendados',45,{input:true}),
    listCol('Estratégia',18,'Lista_Estrategias'), listCol('Responsável',23,'Lista_Responsaveis'),
    dateColumn('Prazo'), listCol('Situação',19,'Lista_Status_Risco'), col('Evidências',45,{input:true}),
    col('Origem do conteúdo',35), col('Justificativa da probabilidade',42,{input:true}), col('Justificativa do impacto',42,{input:true}),
    col('Ordem por nível',12,{hidden:true, note:'Posição no ranking do painel com desempate pela ordem de registro.'}),
    col('Origem da avaliação',34), col('Atualizado em (UTC)',26),
  ];
  // Colunas visíveis precisam ficar antes do apoio oculto para manter a área de impressão contígua.
  columns.push(columns.splice(25,1)[0]);
  const registered = sheet(name,'Fatores, campos do cenário e avaliação corporativa. O nível consolidado fica em coluna própria.',
    'input',columns,[],{table:'Tabela_P1_Riscos'});
  const ranked = data.risks.filter(item => item.current.score != null).sort((a,b) => b.current.score - a.current.score);
  const end = firstRow + Math.max(data.risks.length,1) - 1;
  registered.rows = data.risks.map((item,index) => {
    const row = firstRow + index;
    const score = riskFactor(item.probability) && riskFactor(item.impact) ? item.probability * item.impact : null;
    const p = 'I' + row, i = 'J' + row;
    const validFactor = ref => `ISNUMBER(${ref}),${ref}>=1,${ref}<=5,IFERROR(INT(${ref})=${ref},FALSE)`;
    return [item.id,item.name,item.description,item.process,item.asset,item.threat,item.vulnerability,item.consequences,
      number(item.probability),number(item.impact),
      formula(`IF(AND(${validFactor(p)},${validFactor(i)}),${p}*${i},"Não avaliado")`,score ?? unassessed),
      formula(classification('K'+row),classifyRiskScore(score,data.criteria).label),
      number(item.reportedScore),formula(`IF(ISNUMBER(K${row}),K${row},IF(ISNUMBER(M${row}),M${row},"Não avaliado"))`,item.current.score ?? unassessed),
      formula(classification('N'+row),item.current.label),
      item.existingControls,item.controls,item.strategy,item.owner,dateSerial(item.deadline),item.status,item.evidence,item.origin || item.source,
      item.probabilityJustification,item.impactJustification,item.assessmentSource,item.updatedAt || 'Não informado',
      formula(`IF(ISNUMBER(N${row}),COUNTIF($N$${firstRow}:$N$${end},">"&N${row})+COUNTIF($N$${firstRow}:N${row},N${row}),"")`,
        item.current.score == null ? null : ranked.indexOf(item) + 1)];
  });
  const byBand = [
    ['<=Limite_Baixo','low'],
    ['>Limite_Baixo','moderate','<=Limite_Moderado'],
    ['>Limite_Moderado','high','<=Limite_Alto'],
    ['>Limite_Alto','critical'],
  ];
  registered.rules = ['K','N'].flatMap(column => byBand.map(([minimum,style,maximum]) => {
    const address = column + firstRow;
    return rule(column,registered,`AND(ISNUMBER(${address}),${address}${minimum}${maximum ? ',' + address + maximum : ''})`,style);
  })).concat(colorRules('L',registered,riskColors),colorRules('O',registered,riskColors),colorRules('U',registered,actionColors),dueRules(registered,'T','U','Concluído'));
  return registered;
}

function matrix(data,name,risks) {
  const probabilities = [5,4,3,2,1], impacts = [1,2,3,4,5];
  const combos = probabilities.flatMap(p => impacts.map(i => [p,i]));
  const pRange = range(risks,'I'), iRange = range(risks,'J'), levelRange = range(risks,'K');
  const legendIndex = probabilities.length;
  const rows = Array.from({length:Math.max(legendIndex+1,data.risks.length)},()=>[]);
  const last = firstRow + Math.max(1,data.risks.length) - 1;
  const rules = [];
  for (const [index,[p,i]] of combos.entries()) {
    const matrixRow = firstRow + probabilities.indexOf(p);
    const address = columnName(i) + matrixRow;
    const helper = columnName(index + 7);
    let accumulated = '';
    data.risks.forEach((item,j) => {
      const row = firstRow + j;
      const previous = j === 0 ? '""' : helper + (row - 1);
      if (item.probability === p && item.impact === i) accumulated += (accumulated ? ', ' : '') + item.id;
      rows[j][index+7] = formula(`IF(AND(${cell(risks,'I'+row)}=${p},${cell(risks,'J'+row)}=${i},ISNUMBER(${cell(risks,'K'+row)})),IF(${previous}="","",${previous}&", ")&${cell(risks,'A'+row)},${previous})`,accumulated);
    });
    const matched = data.risks.filter(item => item.probability === p && item.impact === i);
    const ids = matched.map(item => item.id).join(', ');
    // Os cabeçalhos da matriz são texto. VALUE converte a referência do eixo de impacto.
    const countFormula = `COUNTIFS(${pRange},$A${matrixRow},${iRange},VALUE(${columnName(i)}$${firstRow-1}),${levelRange},">=1")`;
    rows[matrixRow-firstRow][0] = p;
    rows[matrixRow-firstRow][i] = formula(`IF(${countFormula}=0,"—",${countFormula}&CHAR(10)&${helper}${last})`,
      ids ? matched.length+'\n'+ids : '—');
    const score = `$A${matrixRow}*VALUE(${columnName(i)}$${firstRow-1})`;
    for (const [key,start,end] of matrixBands) {
      const within = `${score}>=${start},${score}<=${end}`;
      rules.push(matrixFill(address,`AND(${within},${address}="—")`,key,p*i,true),
        matrixFill(address,`AND(${within},${address}<>"—")`,key,p*i));
    }
  }
  const scores = [...new Set(combos.map(([p,i])=>p*i))].sort((a,b)=>a-b);
  rows[legendIndex][0] = styled('Faixas de criticidade','label');
  riskLegend(data.criteria).forEach(({label,key,min,max},index)=>{
    const [,start,end] = matrixBands[index];
    const address = columnName(index+1)+(firstRow+legendIndex);
    rows[legendIndex][index+1] = { ...formula(
      `"${label}"&CHAR(10)&(${start})&"–"&${end}`,label+'\n'+min+'–'+max), style:key };
    for (const [scoreIndex,score] of scores.entries()) {
      // Usa o maior produto que pertence à faixa, inclusive depois de ajustar seus limites.
      const higher = scores[scoreIndex+1];
      const upperCheck = higher ? `,${higher}>${end}` : '';
      rules.push(matrixFill(address,`AND(${score}>=${start},${score}<=${end}${upperCheck})`,key,score));
    }
  });
  const minimumRowHeight = Math.max(44, 25 + 16 * Math.ceil(data.risks.length / 3));
  return sheet(name,'Linhas de probabilidade e colunas de impacto. Cada célula mostra a quantidade e os IDs com os dois fatores informados.',
    'dashboard',[col('Probabilidade / Impacto',24),...impacts.map(i=>col(String(i),21)),col('',3),
      ...combos.map(([p,i])=>col(`IDs ${p} × ${i}`,18,{hidden:true}))],rows,{rules, minimumRowHeight, visibleRows:legendIndex+1, singlePage:true});
}

function treatments(data,name) {
  const target = sheet(name,'Planos associados aos riscos do recorte. Conteúdo, situação da ação e comprovação da implementação têm registros próprios.',
    'input',[col('ID',13),col('Risco',14),col('Ação de tratamento',45,{input:true}),listCol('Estratégia',18,'Lista_Estrategias'),
      listCol('Responsável',25,'Lista_Responsaveis'),dateColumn('Prazo'),listCol('Situação da ação',19,'Lista_Status_Tratamento'),
      col('Conteúdo elaborado',19),col('Controles e verificação',53,{input:true}),col('Evidência registrada',44,{input:true}),col('Origem',31),
      col('Comprovação da implementação',24)],
    data.plans.map((item,index)=>[item.id ?? `PT-${index+1}`,item.riskId,item.title,item.strategy,item.owner,dateSerial(item.deadline),item.status,
      item.elaborationStatus,item.controls,item.evidence,item.authorSource ?? item.source,item.implementationStatus]),{table:'Tabela_P1_Tratamentos'});
  target.rules = colorRules('G',target,actionColors).concat(dueRules(target,'F','G','Concluído'));
  return target;
}

function residual(data,name) {
  const target = sheet(name,'Registro manual. Hipóteses didáticas anteriores aparecem separadas da avaliação residual.',
    'input',[col('Risco',13),col('Título',43),listCol('Probabilidade manual',17,'Escala_Risco'),listCol('Impacto manual',16,'Escala_Risco'),
      col('Nível manual',14,{input:true,validation:{type:'whole',first:'1',second:'25'},note:'Informe o nível da avaliação manual. O arquivo não calcula o produto residual.'}),
      listCol('Classificação manual',19,'Lista_Criticidade'),col('Controles considerados',51,{input:true}),col('Justificativa',49,{input:true}),
      col('Avaliação',17,{note:'Identifica a presença de nível manual, controles e justificativa. A fórmula não atribui nota.'}),
      col('Análise didática anterior',48)],
    data.risks.map((item,j)=>{
      const row = firstRow + j;
      const r = item.residualAssessment ?? {};
      const older = item.legacyResidualAssessment ?? {};
      return [item.id,item.name,r.probability,r.impact,r.score,r.classification,r.controls,r.rationale,
        formula(`IF(AND(ISNUMBER(E${row}),LEN(TRIM(G${row}))>0,LEN(TRIM(H${row}))>0),"Avaliação manual","Não avaliado")`,
          r.score != null && r.controls && r.rationale ? 'Avaliação manual' : unassessed),
        older.rationale ?? item.residualJustification];
    }),{table:'Tabela_P1_Residual'});
  target.rules = colorRules('F',target,riskColors);
  return target;
}

function riskDashboard(data,name,risks,plans) {
  const labels = riskColors.map(([label])=>label);
  const riskCounts = labels.map(label=>data.risks.filter(item=>item.current.label===label).length);
  const classRange = range(risks,'O'), scoreRange = range(risks,'N'), idRange = range(risks,'A');
  const total = data.risks.length;
  const incomplete = data.risks.filter(item=>!riskFactor(item.impact) || !riskFactor(item.probability)).length;
  const dash = panel(name,'Indicadores do recorte. A classificação usa os fatores ou o nível consolidado registrado.',
    [['Riscos críticos',formula(`COUNTIF(${classRange},"Crítico")`,riskCounts.at(-1)),'Criticidade do nível nos indicadores'],
      ['Riscos no recorte',formula(`COUNTA(${idRange})`,total)],
      ['Riscos sem nível informado',formula(`COUNTIF(${classRange},"Não avaliado")`,data.risks.filter(item=>item.current.score==null).length)],
      ['Riscos sem posição na matriz',formula(`COUNTIF(${range(risks,'L')},"Não avaliado")`,incomplete),'Falta probabilidade ou impacto válido'],
      ['Planos pendentes',formula(`COUNTIF(${range(plans,'G')},"Pendente")`,count(data.plans,'status','Pendente'))]]);
  const severityStart = addBlock(dash,'Riscos por criticidade',['Classificação','Riscos'],labels.map((label,j)=>
    [label,formula(`COUNTIF(${classRange},A${firstRow+dash.rows.length+3+j})`,riskCounts[j])]));
  addChart(dash,{title:'Riscos por criticidade',start:severityStart,labels,series:[['Riscos',riskCounts,colors.teal,riskColors.map(([,style])=>colors[style])]],
    xTitle:'Classificação',yTitle:'Riscos'});
  const planCounts = treatmentStates.map(label=>count(data.plans,'status',label));
  const planStart = addBlock(dash,'Planos por situação',['Situação','Planos'],treatmentStates.map((label,j)=>
    [label,formula(`COUNTIF(${range(plans,'G')},A${firstRow+dash.rows.length+3+j})`,planCounts[j])]));
  addChart(dash,{title:'Planos por situação',start:planStart,labels:treatmentStates,series:[['Planos',planCounts]],xTitle:'Situação',yTitle:'Planos'});
  const processes = unique(data.risks.map(item=>item.process));
  const processLabels = ['Não informado',...processes,'Outros processos'];
  const processCounts = [data.risks.filter(item=>!item.process).length,...processes.map(process=>count(data.risks,'process',process)),0];
  const processStart = firstRow + dash.rows.length + 3;
  addBlock(dash,'Distribuição por processo',['Processo','Riscos'],processLabels.map((label,j)=>[label,
    formula(j === processLabels.length-1 ? `B${firstRow+1}-SUM(B${processStart}:B${processStart+j-1})` :
      `COUNTIFS(${idRange},"<>",${range(risks,'D')},${j ? 'A'+(processStart+j) : '""'})`,processCounts[j])]));
  addChart(dash,{type:'bar',title:'Distribuição por processo',start:processStart,labels:processLabels,series:[['Riscos',processCounts]],xTitle:'Processo',yTitle:'Riscos'});
  const ranking = data.risks.filter(item=>item.current.score != null).sort((a,b)=>b.current.score-a.current.score).slice(0,5);
  const lookup = (column,rank) => `IFERROR(INDEX(${column},MATCH(${rank},${range(risks,'AB')},0)),"")`;
  addBlock(dash,'Cinco maiores exposições',['Risco','Nível','Título'],Array.from({length:5},(_,j)=>[
    formula(lookup(idRange,j+1),ranking[j]?.id),formula(lookup(scoreRange,j+1),ranking[j]?.current.score),
    formula(lookup(range(risks,'B'),j+1),ranking[j]?.name),
  ]));
  return dash;
}

export function riskSheets(data,names) {
  const risks = register(data,names.risks);
  const plans = treatments(data,names.treatments);
  const method = sheet(names.riskMethod,'Escalas e critérios para o risco inerente e o risco residual.', 'method',
    [col('Método',29),col('Descrição',89)], [
      ['Probabilidade e impacto','Cada fator vai de 1 a 5. O nível inerente por fatores é o produto dos dois valores.'],
      ['Baixo',formula('"1 a "&Limite_Baixo',`1 a ${data.criteria.low}`)],
      ['Moderado',formula('(Limite_Baixo+1)&" a "&Limite_Moderado',`${data.criteria.low+1} a ${data.criteria.moderate}`)],
      ['Alto',formula('(Limite_Moderado+1)&" a "&Limite_Alto',`${data.criteria.moderate+1} a ${data.criteria.high}`)],
      ['Crítico',formula('(Limite_Alto+1)&" a 25"',`${data.criteria.high+1} a 25`)],
      ['Pontuação consolidada','Mantém a avaliação registrada para os indicadores. A matriz exibe apenas riscos com os dois fatores informados.'],
      ['Risco residual','Exige avaliação manual, documentação dos controles considerados e justificativa.'],
      ...acceptanceBands(data.criteria).map(({ label, from, to, rule }) => [`Aceitação · ${label} (${from} a ${to})`, rule]),
    ]);
  // Fase 4 · conteúdo de referência: sistemas críticos com RTO e RPO hipotéticos, ligados ao R-03 e ao R-05.
  const systems = sheet(names.criticalSystems,'Valores hipotéticos de referência para a simulação; não representam medições.','history',
    [col('Sistema',44),col('Área',22),col('RTO',14),col('RPO',30),col('Riscos ligados',16)],
    criticalSystems.map(item => [item.name,item.area,item.rto,item.rpo,item.riskIds.join(', ')]),{table:'Tabela_P1_Sistemas_Criticos'});
  return { sheets:[method,risks,matrix(data,names.matrix,risks),plans,residual(data,names.residual),systems,riskDashboard(data,names.riskPanel,risks,plans)],
    records:[{sheet:risks,ids:data.risks.map(item=>item.id)},{sheet:plans,ids:data.plans.map((item,index)=>item.id ?? `PT-${index+1}`)}] };
}
