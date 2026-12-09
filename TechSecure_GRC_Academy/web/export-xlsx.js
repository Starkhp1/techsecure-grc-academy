import { CONTENT_ORIGINS } from '../src/content-origin-labels.mjs';
import { exportsByKind, policySeal, simulationNotice } from './export-data.js';
import { exportPrivacyNote, reservedText } from './export-privacy.js';
import { portfolioProjects } from './portfolio.js';
import { packWorkbook } from './export-xlsx-package.js';
import { riskSheets } from './export-xlsx-risks.js';
import { policySheets } from './export-xlsx-policy.js';
import { auditSheets } from './export-xlsx-audit.js';
import { nistSheets } from './export-xlsx-nist.js';
import {
  actionColors, actionStates, addBlock, addChart, cell, col, colors, dateSerial, firstRow, formula,
  input, linkCell, origins, panel, policyStates, resultColors, riskColors, riskStates, sheet, styled,
  treatmentStates, treatmentStrategies, unique,
} from './export-xlsx-layout.js';

const modules = {
  project1: ['P1',riskSheets,'Histórico'],
  policy: ['P2',policySheets,null],
  audit: ['P3',auditSheets,'Histórico'],
  nist: ['P4',nistSheets,'Histórico de Reavaliações'],
};
const sheetTitles = {
  riskMethod:'Metodologia', risks:'Registro de Riscos', matrix:'Matriz 5x5',
  treatments:'Planos de Tratamento', residual:'Risco Residual', criticalSystems:'Sistemas Críticos', riskPanel:'Painel',
  policyControl:'Controle Documental', clauses:'Cláusulas', policyMap:'Mapa Seção x Risco x Controle',
  versions:'Histórico de Versões', exceptions:'Exceções', policyPanel:'Painel',
  auditPlan:'Plano de Auditoria', checklist:'Checklist', evidence:'Evidências', findings:'Constatações',
  nonconformities:'Não Conformidades', auditActions:'Plano de Ações Corretivas', soa:'Aplicabilidade (SoA)', auditReport:'Relatório', auditPanel:'Painel',
  nistMethod:'Metodologia', profile:'Perfil Atual x Alvo', summary:'Resumo por Função',
  nistActions:'Plano de Melhorias 90 dias', coverage:'Cobertura', nistPanel:'Painel',
};
const glossaries = {
  project1:['ativo','ameaca','vulnerabilidade','probabilidade','impacto','risco-inerente','risco-residual','matriz-5x5','tratamento','plano-tratamento'],
  policy:['psi','sgsi','controles','anexo-a','lgpd','risco','mfa'],
  audit:['planejamento-auditoria','auditoria-escopo','auditoria-criterios','auditoria-evidencias','checklist','constatacao',
    'nao-conformidade','correcao','acao-corretiva','verificacao-eficacia','iso-27001','soa','anexo-a'],
  nist:['nist-csf','perfil-atual','perfil-alvo','gap-analysis','nist-tier','nist-govern','nist-identify','nist-protect',
    'nist-detect','nist-respond','nist-recover','roadmap'],
};
const status = kind => kind === 'policy' ? 'Minuta educacional, sem aprovação institucional' : 'Relatório educacional simulado';
const tips = [
  ['Entrada editável', 'As células azuis recebem os valores do exercício e mantêm listas suspensas quando aplicável.'],
  ['Cálculo protegido','As células cinzas contêm fórmulas. O recálculo automático atualiza os indicadores e gráficos internos.'],
  ['Filtros e ordenação','Os filtros da tabela ficam disponíveis. Para ordenar um intervalo com células bloqueadas, remova temporariamente a proteção da aba. A proteção não usa senha.'],
  ['Escopo do arquivo','Os registros representam o recorte da aplicação no momento da exportação. Alterações no Excel ficam na cópia local.'],
  ['Textos e anexos','Textos livres sem referência pública e nomes de anexos ficam reservados.'],
  [CONTENT_ORIGINS.author,'Redação registrada no sistema como texto do próprio autor.'],
  [CONTENT_ORIGINS.reference,'Texto-base do projeto, disponível para consulta.'],
  [CONTENT_ORIGINS.hypothetical,'Informação fictícia usada na avaliação dos cenários.'],
  ['Links de referência','Os registros dos projetos incluídos abrem a aba correspondente. Os demais vínculos abrem a ficha de referência na Rastreabilidade.'],
];

export function excelFilename(kind,data) {
  const names = {
    project1:['P1_Matriz_de_Riscos',data.appVersion && `v${data.appVersion}`].filter(Boolean).join('_'), policy:'P2_PSI_v0.9',
    audit:'P3_Auditoria_ISO27001',nist:'P4_NIST_CSF_2.0',portfolio:'Portfolio_GRC',
  };
  return `TechSecure_${names[kind]}_${data.day}.xlsx`;
}

function moduleNames(prefix,combined) {
  return Object.fromEntries(Object.entries(sheetTitles).map(([key,title])=>[
    key, combined ? prefix+'_'+(key==='policyMap'?'Mapa Seção x Risco x Ctrl':title) : title,
  ]));
}

function cover(kind,data,title,mainPanel) {
  return sheet('Capa',title,'cover',[col('Identificação',36),col('Resumo do arquivo',83)],[
    ['Projeto',title],['Empresa fictícia','TechSecure'],
    kind === 'policy' ? ['Versão da minuta','0.9'] : ['Versão da Academy',data.appVersion],
    ['Data de geração',{value:dateSerial(data.day),format:'date'}],['Status documental',status(kind)],['Recorte',data.scope],
    ['Indicadores',linkCell('Abrir painel',mainPanel)],['Conteúdo',linkCell('Abrir índice','Índice')],['Aviso',simulationNotice],
    [],[styled('Legenda de cores','header'),styled('Aplicação','header')],
    ...riskColors.map(([label,color])=>[styled(label,color),'Criticidade do nível de risco']),
    ...resultColors.map(([label,color])=>[styled(label,color),'Resultado da auditoria simulada']),
    ...actionColors.filter(([label])=>label!=='Concluído mediante registro').map(([label,color])=>[styled(label,color),'Situação de tratamento ou ação']),
    [input('Azul-claro'),'Célula de entrada'],[styled('Cinza','formula'),'Célula calculada'],
  ]);
}

function parameters(data) {
  const parties = unique([
    'Não informado',...data.risks.map(item=>item.owner),...data.plans.map(item=>item.owner),
    ...data.audit.criteria.map(item=>item.owner),...data.audit.actions.map(item=>item.responsible),
    ...data.nist.actions.map(item=>item.responsible),
  ]).filter(label=>label!==reservedText);
  const lists = [
    ['Escala_Risco','Probabilidade e impacto',[1,2,3,4,5]],
    ['Escala_NIST','Níveis didáticos NIST',[0,1,2,3,4,'Não avaliado']],
    ['Lista_Resultados','Resultados de auditoria',resultColors.map(([label])=>label)],
    ['Lista_Status_Risco','Situação de riscos',riskStates],
    ['Lista_Status_Tratamento','Situação de tratamento',treatmentStates],
    ['Lista_Status_Acoes','Situação de ações',actionStates],
    ['Lista_Status_PSI','Implementação simulada da PSI',policyStates],
    ['Lista_Criticidade','Classificação do risco',riskColors.map(([label])=>label)],
    ['Lista_Estrategias','Estratégias de tratamento',treatmentStrategies],
    ['Lista_Responsaveis','Funções responsáveis',parties],
    ['Lista_Processos','Processos',unique(['Não informado',...data.risks.map(item=>item.process)])],
    ['Lista_Categorias_NIST','Categorias NIST',unique(data.nist.practices.map(item=>item.category))],
    ['Lista_Origens','Origens do conteúdo',origins],
  ];
  const name = 'Parâmetros';
  const names = Object.fromEntries(['Limite_Baixo','Limite_Moderado','Limite_Alto','Versao_Criterios','Inicio_NIST'].map((key,index)=>
    [key,cell(name,`$B$${firstRow+index}`)]));
  const rows = [
    ['Limite baixo',input(data.criteria.low),'Maior produto classificado como Baixo.'],
    ['Limite moderado',input(data.criteria.moderate),'Maior produto classificado como Moderado.'],
    ['Limite alto',input(data.criteria.high),'Produtos acima deste valor e até 25 são Críticos.'],
    ['Versão dos critérios',data.criteria.version,'Versão salva no sistema ao gerar o arquivo.'],
    ['Início do plano NIST',input(null,'date'),'Preencha uma data para calcular o cronograma de 90 dias.'],
  ];
  let offset = 0;
  for (const [key,title,values] of lists) {
    const items = values.length ? values : ['Não informado'];
    names[key] = cell(name,`$E$${firstRow+offset}:$E$${firstRow+offset+items.length-1}`);
    items.forEach((value,index)=>{
      rows[offset+index] ??= [];
      rows[offset+index][3] = index===0 ? styled(title,'label') : null;
      rows[offset+index][4] = value;
    });
    offset += items.length+1;
  }
  const validations = [
    { ref:'B6', first:'AND(ISNUMBER(B6),INT(B6)=B6,B6>=1,B6<B7)' },
    { ref:'B7', first:'AND(ISNUMBER(B7),INT(B7)=B7,B7>B6,B7<B8)' },
    { ref:'B8', first:'AND(ISNUMBER(B8),INT(B8)=B8,B8>B7,B8<=24)' },
  ].map(rule=>({ ...rule, type:'custom', title:'Limite de risco', note:'Use inteiros crescentes entre 1 e 24.', required:true }));
  validations.push({ ref:'B10', type:'date', first:'DATE(2000,1,1)', second:'DATE(2100,12,31)',
    title:'Início do plano NIST', note:'Use uma data para iniciar o cronograma de 90 dias.' });
  return { names, tab:sheet(name,'Valores do sistema, limites da matriz e listas usadas na validação.', 'param',
    [col('Parâmetro',30),col('Valor',17),col('Aplicação',47),col('Lista de validação',33),col('Valor permitido',37)],rows,{validations}) };
}

function history(data,name,module) {
  const items = (data.history ?? []).filter(item=>!module || item.module===module);
  return sheet(name,'Alterações registradas no sistema. Valores reservados mantêm o registro e o campo da alteração.', 'history',
    [col('Projeto',12),col('Registro',19),col('Campo',28),col('Valor anterior',42),col('Valor novo',42),
      col('Data (UTC)',20,{format:'datetime'}),col('Origem',34),col('Operação',37)],
    items.length ? items.map(item=>[item.module,item.id,item.field,item.before,item.after,dateSerial(item.date),item.origin,item.operation]) :
      [['',null,'Sem alterações no recorte']],{table:'Tabela_Historico'});
}

function glossary(data,kind) {
  const ids = glossaries[kind];
  const entries = (data.glossary ?? []).filter(item=>!ids || ids.includes(item.id));
  const terms = entries.length ? entries : (data.glossary ?? []).slice(0,10);
  return sheet('Glossário','Definições curtas e exemplos do catálogo de referência da TechSecure.', 'glossary',
    [col('Termo',29),col('Definição curta',54),col('Exemplo da TechSecure',61),col('Origem',34)],
    terms.map(item=>[item.term,item.shortDefinition,item.techSecureExample,item.origin]),{table:'Tabela_Glossario'});
}

function traceability(data,name,blocks) {
  const byId = new Map();
  for (const {sheet,ids,locations} of blocks.flatMap(part=>part.records)) {
    for (const {id,row} of locations ?? ids.map((id,index)=>({id,row:firstRow+index}))) {
      byId.set(id, {sheet,row});
    }
  }
  const focus = ['R-02','R-03','R-06'];
  const chains = [...(data.diagram ?? [])].sort((a,b)=>(focus.indexOf(a.risk.id)<0?3:focus.indexOf(a.risk.id))-
    (focus.indexOf(b.risk.id)<0?3:focus.indexOf(b.risk.id)));
  const groups = chain=>[chain.policy,chain.control,chain.audit,chain.finding,chain.nist,
    chain.action.filter(item=>item.type==='Ação de auditoria'),chain.action.filter(item=>item.type==='Melhoria NIST'),chain.treatment];
  const rows = chains.flatMap(chain=>{
    const lanes = groups(chain);
    return Array.from({length:Math.max(1,...lanes.map(items=>items.length))},(_,index)=>[chain.risk,...lanes.map(items=>items[index])]);
  });
  const descriptors = new Map(rows.flat().filter(item=>item && !byId.has(item.id)).map(item=>[item.id,item]));
  const referenceStart = firstRow + Math.max(rows.length,1) + 3;
  [...descriptors.values()].forEach((item,index)=>byId.set(item.id,{sheet:name,row:referenceStart+index}));
  const href = item=>{
    if (!item) return null;
    const target = byId.get(item.id);
    return target ? linkCell(item.id,target.sheet,'A'+target.row) : item.id;
  };
  const lines = rows.length ? rows.map(row=>row.map(href)) : [['Sem vínculos no recorte']];
  if (descriptors.size) lines.push([], [styled('Registros vinculados','header')],
    ['ID','Tipo','Título','Origem'].map(value=>styled(value,'label')),
    ...[...descriptors.values()].map(item=>[item.id,item.type,item.title,item.origin]));
  const trace = sheet(name,'Cada coluna lista os vínculos do risco. Os códigos abrem a linha de destino dentro do arquivo.',
    'links',[col('Risco',25),col('PSI',26),col('Controle ISO',40),col('Checklist',32),col('Constatação',23),
      col('Prática NIST',18),col('Ação de auditoria',22),col('Melhoria NIST',23),col('Tratamento',17)],lines);
  for (const [index,row] of rows.entries()) {
    const risk = byId.get(row[0].id);
    if (risk?.sheet?.table==='Tabela_P1_Riscos') {
      const source = risk.sheet.rows[risk.row-firstRow];
      if (typeof source?.[0] === 'string') source[0] = linkCell(row[0].id,trace,'A'+(firstRow+index));
    }
  }
  return trace;
}

function executive(data,parts) {
  const dashboards = parts.map(part=>part.sheets.at(-1));
  const [risk,,audit,nist] = dashboards;
  const capture = (target,address,value,format)=>formula(`IF(${cell(target,address)}="","",${cell(target,address)})`,value,format);
  const critical = data.risks.filter(item=>item.current.label==='Crítico').length;
  const conformity = data.audit.metrics.rate == null ? null : data.audit.metrics.rate/100;
  const auditPending = data.audit.actions.filter(item=>item.status==='Pendente').length;
  const nistPending = data.nist.actions.filter(item=>item.status==='Pendente').length;
  const gap = data.nist.metrics.gap;
  const dash = panel('Painel Executivo','Indicadores dos quatro projetos no escopo exportado.',[
    ['Riscos críticos',capture(risk,'B6',critical),'Classe inerente nos indicadores'],
    ['Conformidade da amostra',capture(audit,'B11',conformity,'percent'),'Resultado de auditoria interna simulada'],
    ['Lacuna média NIST',capture(nist,'B8',gap,'decimal'),'Peso igual entre as seis funções'],
    ['Ações pendentes',formula(`${cell(audit,'B12')}+${cell(nist,'B11')}`,auditPending+nistPending),'Ações corretivas e melhorias NIST'],
  ]);
  dash.rules = [{ref:'B7',dataBar:true}];
  const first = addBlock(dash,'Postura e melhorias',['Indicador','Registros'],[
    ['Riscos críticos',formula('B6',critical)],['Ações de auditoria',capture(audit,'B12',auditPending)],['Melhorias NIST',capture(nist,'B11',nistPending)],
  ]);
  addChart(dash,{title:'Exposições críticas e ações pendentes',start:first,labels:['Riscos críticos','Ações de auditoria','Melhorias NIST'],
    series:[['Registros',[critical,auditPending,nistPending],colors.teal,['BD4459',colors.blue,colors.teal]]],yTitle:'Registros'});
  const second = addBlock(dash,'Auditoria interna',['Indicador','Percentual'],[['Conformidade',formula('IF(ISNUMBER(B7),B7,"")',conformity,'percent')]]);
  addChart(dash,{title:'Conformidade da amostra',start:second,labels:['Conformidade'],series:[['Amostra',[conformity]]],yTitle:'Percentual',max:1,format:'0%'});
  const third = addBlock(dash,'Perfil NIST',['Indicador','Pontos'],[['Lacuna média',formula('IF(ISNUMBER(B8),B8,"")',gap,'decimal')]]);
  addChart(dash,{title:'Lacuna média do perfil NIST',start:third,labels:['Lacuna média'],series:[['Lacuna',[gap]]],yTitle:'Pontos',min:-4,max:4,format:'0.0'});
  return dash;
}

function portfolioContent(data) {
  const profile = data.portfolio ?? {};
  const model = data.portfolioModel ?? {};
  const origin = (key, references) => !profile[key] || references.includes(profile[key])
    ? CONTENT_ORIGINS.reference : data.portfolioOrigins?.[key] ?? 'Origem não registrada';
  const intro = 'Portfólio de aprendizagem em governança, riscos e compliance, com entregas dos quatro projetos da TechSecure.';
  const methods = 'Matriz 5×5, PSI vinculada a riscos e controles ISO, auditoria baseada em evidências e análise de lacunas NIST CSF 2.0.';
  const presentation = sheet('Apresentação','Contexto e entregas do portfólio de GRC.', 'method',
    [col('Item',34),col('Descrição',84),col('Origem',35)],[
      ['Apresentação',profile.presentation || intro,origin('presentation',[intro])],
      ['Contexto','Empresa fictícia de tecnologia, com cerca de 250 colaboradores e sistemas que tratam informações internas e de clientes. A simulação cobre acessos, dados pessoais, continuidade, fornecedores e resposta a incidentes.',origins[2]],
      ['Metodologias',profile.methodologies || methods,origin('methodologies',[methods])],
      ...portfolioProjects.map(project=>[project.title,project.method,origins[1]]),
    ]);
  const narrative = sheet('Como apresentar este projeto','Descrição da entrega e da metodologia usada em cada projeto.', 'method',
    [col('Projeto',40),col(data.readOnly?'Resumo do projeto':'Preparação para entrevista',90),col('Origem',36)],
    portfolioProjects.map(project=>[project.title,data.readOnly?project.summary:project.interview,origins[1]]));
  const reflections = sheet('Conclusões e Lições aprendidas','Reflexões registradas e conteúdo de referência do portfólio.', 'method',
    [col('Seção',29),col('Conteúdo',93),col('Origem',36)],
    [['Conclusões','conclusions'],['Lições aprendidas','lessons']].flatMap(([label,key])=>{
      const reference = model[key] ?? [];
      return profile[key] ? [[label,profile[key],origin(key,[...reference,reference.join('\n')])]]
        : reference.map(line=>[label,line,model.origin ?? CONTENT_ORIGINS.reference]);
    }));
  return [presentation,narrative,reflections];
}

export function workbookModel(snapshot,kind='portfolio') {
  const data = snapshot;
  const combined = kind==='portfolio';
  const active = combined ? Object.keys(modules) : [kind];
  const parts = active.map(key=>{
    const [prefix,build] = modules[key];
    return build(data,moduleNames(prefix,combined));
  });
  const title = exportsByKind[kind].title;
  const dashboard = combined ? executive(data,parts) : parts[0].sheets.at(-1);
  const trace = traceability(data,combined?'Rastreabilidade Geral':'Rastreabilidade',parts);
  const { names,tab } = parameters(data);
  const index = sheet('Índice','Navegação interna do arquivo.', 'index',[col('Aba',43),col('Conteúdo',91)],[]);
  const readme = sheet('Leia-me','Uso do arquivo e origem dos dados compartilháveis.', 'method',
    [col('Assunto',33),col('Orientação',96)],tips.map(([label,text])=>[
      label==='Entrada editável' ? input(label) : label==='Cálculo protegido' ? styled(label,'formula') : label,
      label==='Textos e anexos' ? exportPrivacyNote : text,
    ]));
  const common = [cover(kind,data,title,dashboard),index,readme];
  let sheets;
  if (combined) {
    const [presentation,narrative,reflections] = portfolioContent(data);
    sheets = [...common,presentation,dashboard, ...parts.flatMap(part=>part.sheets),trace,narrative,reflections,history(data,'Histórico'),tab,glossary(data,kind)];
  } else {
    const [prefix,,historyName] = modules[kind];
    sheets = [...common,...parts[0].sheets,...(historyName?[history(data,historyName,prefix)]:[]),trace,tab,glossary(data,kind)];
  }
  index.rows = sheets.filter(item=>item!==index).map(item=>[linkCell(item.name,item),item.description]);
  return { title,sheets,names,day:data.day,version:data.appVersion };
}

export function workbookBlob(data,kind='portfolio',{ author } = {}) {
  return packWorkbook({ ...workbookModel(data,kind), author });
}
