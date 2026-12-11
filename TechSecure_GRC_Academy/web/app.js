import {renderMarkdownSafe} from './rich-text.js';
import {level,assessment,download,reportLines,reportText} from './exports.js';
import {exportFilename,exportsByKind,simulationNotice} from './export-data.js';
import {buildShareableExportData,exportPrivacyNote,shareableCell} from './export-privacy.js';
import {collectExportView,deliverableLinks,downloadLinks,exportButton,exportForm,projectExportButtons,usePublicDownloads} from './export-ui.js';
import {tutorPanel,tutorHistoryPanel,tutorAction,tutorSubmit} from './tutor.js';
import {renderLesson,lessonAction,updateLessonProgress} from './lesson.js';
import {renderRiskMatrix,renderRiskDistribution,renderNistRadar,renderNistBars} from './charts.js';
import {installRiskMatrixInteractions} from './risk-matrix-interactions.js';
import {rememberMatrixFilters} from './risk-matrix.js';
import {matrixFilterKeys,matrixFilterOptions,matrixHref,matrixMode,matrixReturnHref,matrixRiskRows,matrixRoutes,matrixSelection} from './risk-matrix-view.js';
import {infoTipAttributes,installInteractions,renderInteractionRecord} from './interactions.js';
import {dataGridRows,fitDataGrids,initDataGrids} from './data-grid.js';
import {changeEntities,groupChanges} from './change-groups.js';
import {explainTerms} from './term-hints.js';
import {installIdDisplay} from './display-ids.js';
import {gridRows,gridTypes,renderWorkspaceGrid,workspaceGridColumns} from './grid-views.js';
import {renderRiskDetails,renderResidualRisk,renderRiskReference,renderRiskAttachments,renderRiskChanges,renderRiskMethodology,renderCriticalSystems,riskProjectIndicators} from './risk-project.js';
import {renderRiskRelations} from './risk-relations.js';
import {installPolicyView,policyComparisonState,policyOrigins,policyVersionContexts,policySectionHref,policySectionState,renderPolicyView,renderStoredPolicyVersion} from './policy-view.js';
import {renderPolicyDiff} from './policy-diff.js';
import {renderChangeDiff} from './change-diff.js';
import {renderAuditForm,renderAuditHistory,renderAuditMetrics,renderAuditProject} from './audit-project.js';
import {renderNistForm,renderNistMetrics,renderNistProject} from './nist-project.js';
import {dashboardChartCsv,renderDashboard,renderDashboardActionDay,renderPortfolioProgress,renderProjectCards,todoItems} from './dashboard.js';
import {renderReadingProgress,renderStudyCenter,renderStudySchedule} from './study.js';
import {interviewHref,mountInterviewClock,renderInterviews,startInterviewSession} from './interviews.js';
import {renderPortfolio} from './portfolio.js';
import {traceSuggestions} from '../src/trace-links.mjs';
import {renderRelatedActions} from './related-actions.js';
import {projectOfRoute} from '../src/study-links.mjs';
import {traceDiagram} from './trace-diagram.js';
import {openPresentation} from './presentation.js';
import {activateTab,adaptLayout,bottomNav,emptyState,narrowQuery,pageHeader,projectHeader,skeleton,tabKeydown,toggleHeadActions} from './components.js';
import {renderSidebarMenu} from './navigation.js';
import {demoHome,demoMode,publicMode,siteInfo,stateUrl,tourContentUrl,demoContent,isDemoRoute,isDemoAction,isDemoForm} from './demo.js';
import {aboutKind,renderProjectAbout,setAboutOpen} from './project-about.js';
import {renderHome} from './home.js';
import {createGuidedTour} from './tour.js';
import {nistFunctionLabel} from './nist-labels.js';
import {displayDay,plural} from './text-format.js';
import {deadlineState} from './plan-deadlines.js';
import {renderCoherenceNotes} from './coherence-notes.js';
import {canonicalResponsible,responsibleOptions} from '../src/responsible-names.mjs';
const $=s=>document.querySelector(s),root=$('#app');
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S=null,route=null,modalContext=null,saveTimer=null,lastFocus=null;
let riskHistoryView=null;
let auditHistoryView=null;
let interviewSession=null,stopInterviewClock=null;
initDataGrids(root);
installInteractions({getState:()=>S});
// IDs das constatações no formato exibido (CONST-01); o cadastro continua com CONST-AUD-01.
installIdDisplay();
const syncPolicyView=installPolicyView(root);
const mountRiskMatrices=installRiskMatrixInteractions(root,{
  csvPrivacy:async()=>shareableCell(S,await exportReference()),
  onError:message=>toast(message,true),
});
let matrixFilterFocus;
const demoTourKey='techsecure-demo-tour-v2';
const demoLessonKey='techsecure-demo-lesson-v1';
let tourWrites=Promise.resolve();
const tour=createGuidedTour({
  getState:()=>S,
  getHash:()=>location.hash,
  navigate(hash){if(location.hash!==hash){window.history.replaceState(null,'',hash);window.scrollTo(0,0)}},
  repaint(focus){render(false,focus)},
  saveLessonProgress(payload,progress){
    S.guidedLessonProgress=progress;
    if(demoMode){
      try{sessionStorage.setItem(demoLessonKey,JSON.stringify(progress))}catch{}
      return;
    }
    const owner=S.user?.id;
    tourWrites=tourWrites.then(()=>{
      if(S?.user?.id===owner)return request('/api/action',{method:'POST',body:JSON.stringify({action:'guided-lesson-progress',...payload})});
    }).catch(()=>toast('Não foi possível salvar o progresso da aula.',true));
  },
  saveProgress(progress){
    S.tourProgress=progress;
    if(demoMode){
      try{localStorage.setItem(demoTourKey,JSON.stringify(progress))}catch{}
      return;
    }
    const owner=S.user?.id;
    tourWrites=tourWrites.then(()=>{
      if(S?.user?.id===owner)return request('/api/action',{method:'POST',body:JSON.stringify({action:'save-tour-progress',...progress})});
    }).catch(()=>toast('Não foi possível salvar o progresso do tour.',true));
  }
});

function loadDemoTourProgress(){
  try{return JSON.parse(localStorage.getItem(demoTourKey))}catch{return null}
}
function loadDemoLessonProgress(){
  try{return JSON.parse(sessionStorage.getItem(demoLessonKey))}catch{return null}
}
const paths={'theme-auto':'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z M12 3v18 M12 7h4 M12 11h6 M12 15h5',home:'M3 11 12 3l9 8 M5 10v11h5v-6h4v6h5V10',shield:'M12 3 3 7v5c0 6 9 10 9 10s9-4 9-10V7l-9-4Z M8 12l3 3 5-6',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',matrix:'M4 4h16v16H4z M4 9.3h16 M4 14.7h16 M9.3 4v16 M14.7 4v16',book:'M4 3h7a3 3 0 0 1 3 3v16a5 5 0 0 0-5-3H4V3Z M14 6a3 3 0 0 1 3-3h4v16h-2a5 5 0 0 0-5 3',risk:'m12 3 10 18H2L12 3Z M12 9v5 M12 17h.01',file:'M14 2H5v20h14V7l-5-5Z M14 2v6h5 M8 12h8 M8 16h8',check:'m5 12 4 4 10-10',clipboard:'M9 4H5v18h14V4h-4 M9 2h6v5H9z M8 12h8 M8 17h5',chart:'M3 3v18h18 M7 15l4-5 4 3 6-8',target:'M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 12l9-9 M16 3h5v5',briefcase:'M3 7h18v14H3z M8 7V3h8v4 M3 12c6 3 12 3 18 0 M11 12h2v4h-2z',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v6l4 2',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3l1-2h4l1 2 3 2 3 1v4l-1 2 1 3v3l-3 1-3 2-1 2h-4l-1-2-3-2-3-1v-4l1-2-1-3V6l3-1 3-2Z',arrow:'M4 12h16 M14 6l6 6-6 6',left:'M20 12H4 M10 6l-6 6 6 6',save:'M4 3h13l4 4v14H3V3Z M7 3v7h10V3 M7 21v-8h10v8',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',bell:'M18 8a6 6 0 0 0-12 0v7l-2 3h16l-2-3V8 M10 21h4',chevron:'m9 5 7 7-7 7',menu:'M3 6h18 M3 12h18 M3 18h18',download:'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',plus:'M12 4v16 M4 12h16',close:'m5 5 14 14 M19 5 5 19',info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7h.01',spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',users:'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M2 21v-3a7 7 0 0 1 14 0v3 M17 3a4 4 0 0 1 0 8 M19 14a6 6 0 0 1 3 5v2',logout:'M9 3H3v18h6 M8 12h13 M16 7l5 5-5 5',edit:'m15 4 5 5 M4 15 16 3l5 5L9 20l-6 1 1-6Z',lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',refresh:'M20 7a9 9 0 1 0 1 8 M20 2v6h-6'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
const fmt=n=>n==null?'Pendente':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
const date=d=>d?new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Data não informada';
const status=(label,key='')=>`<span class="pill ${key||({'Concluído':'teal','Em andamento':'blue','Pendente':'unknown'}[label]||'unknown')}">${e(label)}</span>`;
const badge=r=>{const l=assessment(r,S.settings.criteria);return status(`${l.score==null?'':l.score+' · '}${l.label}`,l.key)};
const btn=(label,action,extra='',cls='')=>`<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const field=(label,name,value='',type='textarea',help='',attrs='')=>`<label class="field"><span>${e(label)}</span>${type==='textarea'?`<textarea name="${name}" ${attrs}>${e(value)}</textarea>`:`<input type="${type}" name="${name}" value="${e(value)}" ${attrs}>`}${help?`<small>${e(help)}</small>`:''}</label>`;
const select=(label,name,options,value='',attrs='')=>`<label class="field"><span>${e(label)}</span><select name="${name}" ${attrs}>${options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${e(t)}</option>`}).join('')}</select></label>`;
const empty=(title,sub='',actions='')=>emptyState({title,text:sub,action:actions,icon:icon('file')});
function toast(message,error=false,undo=null){
  const el=$('#toast');
  el.textContent=message;
  if(undo){
    // MODERNIZAÇÃO 1.5: desfazer só onde a regra permite; o desfazer é sempre uma ação nova, nada é apagado.
    const button=document.createElement('button');button.type='button';button.className='btn small toast-action';button.textContent=undo.label;
    button.addEventListener('click',async()=>{el.className='';clearTimeout(toast.timer);try{await undo.run()}catch(err){toast(err.message,true)}},{once:true});
    el.append(' ',button);
  }
  el.className=`show ${error?'error':''}`;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='',error||undo?8000:4500);
}
async function request(url,options={}){
  if(demoMode&&((url!==stateUrl&&url!==tourContentUrl)||(options.method&&options.method!=='GET')))throw new Error('A demonstração é somente leitura.');
  const response=await fetch(url,{...options,headers:{'Content-Type':'application/json','X-TechSecure-View':'display',...(S?.csrf?{'X-CSRF-Token':S.csrf}:{}),...options.headers}});
  const data=await response.json();
  if(!response.ok){if(response.status===401&&S){S=null;await boot()}throw new Error(data.error||'Não foi possível concluir a operação.')}
  return data;
}
async function refresh(){S=await request('/api/state');if(tourContent)Object.assign(S,tourContent)}
// MODERNIZAÇÃO 2.2: o estado do modo Privado não traz o roteiro do tour nem o conteúdo da Aula guiada.
let tourContent=null;
async function ensureTourContent(){if(S?.tourSteps)return;tourContent??=await request(demoMode?tourContentUrl:'/api/tour-content',demoMode?{credentials:'omit'}:{});Object.assign(S,tourContent)}
// Aviso de versão nova (só no modo Privado). A aba guarda na memória o código que carregou; se o servidor passar
// a servir outro código (atualização ou arquivos alterados), a aba avisa em vez de continuar com a versão antiga.
let loadedCode=null,codeTimer=null;
function watchCodeVersion(version){
  if(demoMode||!version||loadedCode)return;
  loadedCode=version;
  const check=()=>{if(document.visibilityState!=='hidden')void checkCodeVersion()};
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);
  codeTimer=setInterval(check,60000);
}
async function checkCodeVersion(){
  if(!loadedCode||$('#update-notice[data-kind="restart"]'))return;
  let version;
  try{version=await fetch('/api/version',{cache:'no-store'}).then(response=>response.ok?response.json():null)}catch{return}
  // Código do servidor alterado: recarregar não basta, o servidor precisa ser reiniciado.
  if(version?.serverRestart)showUpdateNotice(true);
  else if(version?.codeVersion&&version.codeVersion!==loadedCode)showUpdateNotice();
}
function showUpdateNotice(restart=false){
  if(restart)clearInterval(codeTimer);
  const previous=$('#update-notice');
  if(previous&&(previous.dataset.kind==='restart'||!restart))return;
  previous?.remove();
  const notice=document.createElement('div');
  notice.id='update-notice';
  notice.className='update-notice';
  notice.dataset.kind=restart?'restart':'reload';
  notice.setAttribute('role','alert');
  notice.innerHTML=restart
    ?'<span>O TechSecure foi atualizado. Para ver a versão nova, feche a janela do servidor e abra o Iniciar_TechSecure.bat de novo; recarregar a página não basta.</span>'
    :'<span>Há uma versão nova, recarregue a página.</span><button type="button" class="btn small primary">Recarregar</button>';
  notice.querySelector('button')?.addEventListener('click',()=>location.reload());
  document.body.append(notice);
}
let referenceRequest;
function exportReference(){
  if(demoMode)return Promise.resolve(S);
  referenceRequest??=fetch(stateUrl,{credentials:'omit'}).then(response=>{
    if(!response.ok)throw new Error('Não foi possível carregar a referência segura para exportação.');
    return response.json();
  }).catch(error=>{referenceRequest=null;throw error});
  return referenceRequest;
}
async function exportData(options){
  const state=S;
  return buildShareableExportData(state,await exportReference(),options);
}
function captureExcelView(){
  const current=readRoute();
  return {hash:location.hash, route:current, selection:collectExportView(root,current)};
}
// Geradores de Excel, PDF, DOCX e relatório: carregados no primeiro pedido de exportação, não na abertura.
let exportEngine=null;
function loadExportEngine(){
  exportEngine??=import('./export-engine.js').catch(cause=>{
    exportEngine=null;console.error('Falha ao carregar a exportação.',cause);
    const error=new Error('Não foi possível carregar a exportação. Recarregue a página.',{cause});error.name='ExportEngineError';throw error;
  });
  return exportEngine;
}
let excelWorking=false;
async function downloadExcel(kind, view){
  if(!Object.hasOwn(exportsByKind,kind))throw new Error('Escolha um projeto disponível.');
  if(excelWorking)throw new Error('A geração anterior ainda está em andamento.');
  excelWorking=true;
  document.body.insertAdjacentHTML('beforeend','<div data-excel-progress class="busy-overlay" role="status"><div><span class="spinner" aria-hidden="true"></span>Gerando planilha Excel…</div></div>');
  try{
    const [{buildWorkbookData,excelFilename,workbookBlob},latest,reference]=await Promise.all([
      loadExportEngine(),demoMode?request(stateUrl,{credentials:'omit'}):request('/api/state?history=xlsx'),exportReference()
    ]);
    await new Promise(resolve=>setTimeout(resolve,0));
    let selection=view?.selection??{};
    if(view&&view.hash===location.hash){
      selection=collectExportView(root,view.route,grid=>dataGridRows(grid,{
        rows:gridRows(latest,grid,view.route.query),columns:workspaceGridColumns(grid,latest,view.route.query)
      }));
    }
    if(view?.route.name==='policy'&&!selection.policy&&/^PSI-\d{2}$/.test(view.route.id??''))selection.policy=[view.route.id];
    const data=buildWorkbookData(latest,reference,{selection,scope:view?`Visão atual · ${names[view.route.name]??'Tela atual'}`:'Todos os registros'});
    download(workbookBlob(data,kind),excelFilename(kind,data));
    toast('Planilha Excel gerada.');
  }catch(error){
    if(error.name==='ExportEngineError')throw error;
    console.error('Falha na geração da planilha Excel.',error);
    throw new Error('Não foi possível gerar a planilha Excel. Verifique a conexão com a Academy e tente novamente.',{cause:error});
  }finally{
    $('[data-excel-progress]')?.remove();
    excelWorking=false;
  }
}
async function action(data,{redraw=true,loading=false}={}){if(loading)document.body.insertAdjacentHTML('beforeend','<div class="busy-overlay" role="status"><div><span class="spinner"></span>Avaliando suas respostas… A tentativa já está salva.</div></div>');try{const result=await request('/api/action',{method:'POST',body:JSON.stringify(data)});await refresh();if(redraw)render();if(result.message)toast(result.message);return result}finally{$('.busy-overlay')?.remove()}}
function readRoute(){const raw=(location.hash||'#/dashboard').slice(2),[path,qs='']=raw.split('?'),parts=path.split('/');return {name:parts[0],id:parts[1],query:new URLSearchParams(qs)}}
const names={inicio:'Início',dashboard:'Dashboard Geral',journey:'Minha Jornada',exercise:'Projeto 1 · Matriz de riscos',policy:'Projeto 2 · Política de segurança',audit:'Projeto 3 · Auditoria ISO 27001',nist:'Projeto 4 · NIST CSF 2.0',matriz:'Projeto 1 · Matriz de riscos',risks:'Matriz de riscos corporativos',risk:'Detalhes do risco',plans:'Planos de tratamento',reports:'Indicadores e relatórios',estudos:'Central de Estudos GRC',entrevistas:'Preparação para Entrevistas',portfolio:'Meu Portfólio GRC',history:'Histórico de avaliações',settings:'Configurações',registros:'Registro de referência',project1:'Relatório final do Projeto 1'};
// Cabeçalho de página único (components.js): no celular, ação principal visível e as demais em "Mais ações".
function heading(eyebrow,title,sub='',actions=''){return pageHeader(eyebrow,title,sub,actions)}
function tourStartButton(){return S.tourCopy?btn(e(S.tourCopy.title),'tour-start','','small'):''}
function shell(content){
  const initials=S.user?.name.split(' ').slice(0,2).map(name=>name[0]).join('');
  const profile=demoMode?(publicMode?'':'<a class="btn small" href="/">Sair da demonstração</a>'):`<a class="icon-btn activity-link" href="#/history" aria-label="Histórico de atividades">${icon('bell')}</a>
    <a class="user" href="#/settings"><div class="avatar">${e(initials)}</div><div><strong>${e(S.user.name)}</strong><small>Analista GRC em formação</small></div></a>`;
  return `<button type="button" class="skip-link" data-action="skip-content">Pular para o conteúdo principal</button>
    <aside class="sidebar" id="primary-sidebar"><a class="brand" href="${demoMode?demoHome:'#/dashboard'}"><div class="logo-mark">${icon('shield')}</div><div class="console-brand"><strong>TechSecure</strong><small>GRC ACADEMY</small></div></a>
    <button type="button" class="btn small sidebar-close" data-action="mobile" aria-label="Fechar navegação">${icon('close')} Fechar menu</button>
    ${renderSidebarMenu(S,route,icon,tour.active)}
    ${renderPortfolioProgress(S,tour.active)}</aside>
    <div class="workspace"><header class="topbar"><div class="row">
    <button type="button" class="icon-btn mobile-menu" data-action="mobile" aria-label="Abrir navegação" aria-controls="primary-sidebar" aria-expanded="false">${icon('menu')}</button>
    <button type="button" class="icon-btn console-collapse" data-action="collapse-nav" aria-label="Recolher ou expandir navegação" aria-expanded="${!document.body.classList.contains('console-compact')}">${icon('menu')}</button>
    <div class="breadcrumb"><span>Academia</span><span>/</span><span>${e(names[route.name]||'TechSecure')}</span></div></div>
    <div class="top-actions"><button class="console-search" type="button" data-open-search aria-label="Busca global" aria-keyshortcuts="Control+k Meta+k">${icon('search')}<span>Buscar no sistema</span><kbd>Ctrl K</kbd></button>
    <button type="button" class="icon-btn console-help" data-open-shortcuts aria-label="Atalhos de teclado">?</button>
    ${themeButton()}${profile}</div></header>
    <main class="content" id="main-content" tabindex="-1">
    ${demoMode?`<div class="demo-banner"${route.name==='portfolio'?' data-tour-target="portfolio-seal"':''}><strong>${simulationNotice}</strong><span>Somente leitura</span></div>`:''}
    ${S.tourCopy&&route.name!=='matriz'&&route.name!=='risks'?'<div class="tour-entry">'+tourStartButton()+'</div>':''}
    ${content}<footer class="footnote"><span>${icon('shield')} TechSecure GRC Academy · v${e(S.appVersion)} · projeto educacional simulado</span><span>ISO 27001 · ISO 27005 · NIST CSF 2.0</span></footer>
    </main>${quickNav()}</div>`;
}
function matrix(){return chart('matrix')}
function chart(type){return `<div data-grc-chart="${type}">${chartContent(type)}</div>`}
// Filtros ativos da matriz do Projeto 1, cada um com o endereço que o remove e mantém o restante do recorte.
function matrixActiveFilters(name,query,mode){
  const keep={mode,probability:query.get('p'),impact:query.get('i'),risk:query.get('risk'),missing:query.get('missing')==='1'};
  return [['level',mode==='residual'?'Criticidade residual':'Criticidade'],['process','Processo'],['owner','Responsável'],
    ['planStatus','Status do plano'],['strategy','Estratégia de tratamento']].filter(([key])=>query.get(key)).map(([key,label])=>{
    const next=new URLSearchParams(query);
    next.delete(key);
    return {label,value:query.get(key),href:matrixHref(name,next,keep)};
  });
}
function matrixContent(){
  const {name,query}=route;
  const mode=matrixMode(query);
  const href=selection=>matrixHref(name,query,selection);
  const project=name==='matriz'||name==='risks';
  const html=renderRiskMatrix({
    risks:matrixRiskRows(S,query,{select:false}),criteria:S.settings.criteria,tipAttrs:infoTipAttributes,
    mode,probability:Number(query.get('p')),impact:Number(query.get('i')),selectedRisk:query.get('risk'),
    missing:query.get('missing')==='1',riskHref:href,
    filters:Object.fromEntries(matrixFilterKeys.map(key=>[key,query.get(key)])),filterOptions:matrixFilterOptions(S),
    riskDetailHref:(risk,position)=>'#/risk/'+encodeURIComponent(risk.id)+'?'+new URLSearchParams({matrix:href({...position,risk:risk.id})}),
    layout:project?'project':'compact',guided:tour.active,readOnly:Boolean(S.readOnly),
    heading:project?'<h2 class="rm-title" id="p1-matriz-titulo">Matriz 5 × 5</h2>':'',activeFilters:project?matrixActiveFilters(name,query,mode):[],
  });
  return html+(!tour.active && ['dashboard','portfolio'].includes(name) && matrixSelection(query)
    ? `<div class="matrix-selection-table spaced">${tableGrid('riscos','Riscos do recorte da matriz')}</div>` : '');
}
function chartContent(type){
  const riskOptions={risks:S.risks,criteria:S.settings.criteria,tipAttrs:infoTipAttributes,riskHref:riskSelectionHref};
  if(type==='matrix')return matrixContent();
  if(type==='distribution')return renderRiskDistribution({...riskOptions,selectedLevel:matrixMode(route.query)==='residual'?null:route.query.get('level')});
  if(type==='audit-metrics')return auditMetricsMarkup();
  if(type==='nist-metrics')return renderNistMetrics(S.phase1?.metrics.nist,S);
  if(type==='plan-metrics')return planMetricsMarkup();
  const nist={functions:S.phase1?.metrics.nist.functions||[],practices:S.phase1?.catalog.nistPractices||[],
    translations:Object.fromEntries(S.meta.nistFunctions),selectedFunction:route.query.get('function'),tipAttrs:infoTipAttributes};
  return type==='nist-radar'?renderNistRadar(nist):renderNistBars(nist);
}
function planMetricsMarkup(){
  return metricCards([
    ['Planos elaborados',S.plans.filter(planElaborated).length],
    ['Ações pendentes',S.dashboard.treatment.pending],
    ['Ações em andamento',S.dashboard.treatment.inProgress],
    ['Ações concluídas mediante registro',S.dashboard.treatment.completed,'Registros de encerramento do plano. A verificação de uma evidência é registrada separadamente.'],
  ]);
}
function metricCards(items){
  return `<div class="stats record-metrics">${items.map(([label,value,description])=>{
    const help=description?`<button class="term-tip stat-label" type="button" ${infoTipAttributes({title:label,short:description})}>${e(label)}</button>`:`<div class="stat-label">${e(label)}</div>`;
    return `<div class="card stat">${help}<div class="stat-value">${e(value)}</div></div>`;
  }).join('')}</div>`;
}
async function persistGrid(gridId, entry){
  const {id,key,value,previous,origin}=entry;
  await action({action:'edit-grid-cell',type:gridTypes[gridId],id,key,value:value??null,previous:previous??null,origin},{redraw:false});
  for(const target of root.querySelectorAll('[data-grc-chart]'))target.innerHTML=chartContent(target.dataset.grcChart);
  mountRiskMatrices();
  if(gridId==='riscos'&&!gridRows(S,gridId,route.query).some(row=>row.id===id))setTimeout(render,0);
  return gridRows(S,gridId).find(row=>row.id===id);
}
function tableGrid(id,label){
  const state=S;
  return renderWorkspaceGrid({id,label,state,query:route.query,persist:demoMode?undefined:entry=>persistGrid(id,entry),
    csvPrivacy:async()=>shareableCell(state,await exportReference())});
}
function distribution(){return chart('distribution')}
function dashboard(){return renderDashboard(S,{heading,chart,icon,date,guided:tour.active,section:route.query.get('secao')})}
function journey(){
  if(route.id==='cronograma')return renderStudySchedule(S,heading);
  return heading('APRENDER · PRATICAR · EVOLUIR','Minha jornada de aprendizagem','Quatro projetos para praticar GRC e montar um portfólio educacional.',
    '<a class="btn primary" href="#/journey/cronograma">Cronograma de 7 dias</a><a class="btn" href="#/history">Histórico de atividades</a>')+
    `<div class="grid2">${renderProjectCards(S,icon,false,'study')}</div><section class="card spaced"><div class="card-head"><h2>Registros de estudo</h2></div>
    <div class="card-body">${renderReadingProgress(S)}</div></section>`;
}
function riskTabs(id){return `<div class="risk-tabs">${S.risks.filter(r=>r.training).map(r=>`<a class="risk-tab ${r.id===id?'active':''}" href="#/exercise/${r.id}">${r.stage===4?icon('check'):r.id===id?'<span class="dot"></span>':''}${r.id}</a>`).join('')}</div>`}
const latestAttempt=r=>S.attempts.filter(a=>a.riskId===r.id&&a.stage===r.stage).at(-1);
const evaluation=a=>a?S.evaluations.filter(ev=>ev.attemptId===a.id).at(-1):null;
function feedback(ev){return '<div class="row between"><span class="eyebrow">CORREÇÃO '+e(ev.source)+'</span>'+status(ev.data.ready?'Pronto para continuar':'Ajustes necessários',ev.data.ready?'teal':'high')+'</div>'+ev.data.criteria.map(c=>'<div class="feedback"><div class="row between"><strong>'+e(c.label)+'</strong>'+status(c.status||'Revisado',c.status==='Revisar'?'high':'teal')+'</div><p><strong>Acertos:</strong> '+e(c.strengths)+'</p><p><strong>Erros / limitações:</strong> '+e(c.errors||'Não informados.')+'</p><p><strong>Melhorias:</strong> '+e(c.improvements)+'</p><p><strong>Redação sugerida:</strong> '+e(c.suggestion||'Não informada.')+'</p></div>').join('')+'<p class="text-sm">'+e(ev.data.concept)+'</p><p class="muted tiny spaced">Registrada em '+date(ev.createdAt)+' · Fonte: '+e(ev.source)+'. '+(ev.source==='Resposta externa importada'?'Conteúdo externo informado pelo usuário. Autoria não verificada.':'')+'</p>'}
function scenarioCard(r){const paras=(r.scenario||'Cenário ainda não configurado.').split('\n\n');return `<section class="card"><div class="card-head"><div class="row">${icon('briefcase')}<h2>Seu cenário corporativo</h2></div>${status('Simulação','blue')}</div><div class="card-body"><div class="row wrap" style="margin-bottom:17px"><span class="mini-info">${icon('users')} ≈ 250 funcionários</span><span class="mini-info">${icon('shield')} TechSecure</span></div><div class="scenario">${paras.map(p=>p.startsWith('•')?'<ul>'+p.split('\n').map(l=>`<li>${e(l.replace(/^• /,''))}</li>`).join('')+'</ul>':`<p style="margin-bottom:12px">${e(p)}</p>`).join('')}</div><div class="notice spaced">${icon('info')}Fundamente sua análise no cenário. Diferencie os fatos confirmados das hipóteses.</div></div></section>`}
// Exercício concluído com tentativa ainda sem correção: avisa em vez de esconder a pendência.
function pendingAttemptNotice(r){const pending=S.attempts.filter(a=>a.riskId===r.id&&!evaluation(a));if(!pending.length)return '';return `<div class="notice warn" role="status" style="margin-bottom:18px">${icon('info')}Este exercício está concluído, mas ${pending.length===1?'há 1 tentativa':'há '+pending.length+' tentativas'} aguardando correção manual. <a class="link" href="#/history?risk=${e(r.id)}">Ver no histórico</a>${S.user?.role==='admin'?' · <a class="link" href="#/settings">Corrigir em Configurações</a>':''}</div>`}
function exercise(){const r=S.risks.find(r=>r.id===(route.id||'R-07'));if(!r)return empty('Exercício não encontrado.');if(r.stage<4&&r.scenario&&S.lessons?.[r.id])return renderLesson(S,r,{heading,riskTabs,exerciseFields,date,icon});const a=latestAttempt(r),ev=evaluation(a),draft=S.drafts[r.id]?.stage===r.stage?S.drafts[r.id].answers:null,values=draft||a?.answers||{};const title=r.id==='R-07'?'Patch Management':r.name;let html=heading('PROJETO 01 · MATRIZ DE RISCOS',`${r.id} · ${title}`,'Pratique a análise de riscos em um cenário corporativo simulado.',`<a href="#/history?risk=${r.id}" class="btn">${icon('clock')} Histórico</a>`)+riskTabs(r.id);if(r.stage===4)return html+pendingAttemptNotice(r)+`<div class="card banner"><span class="eyebrow">EXERCÍCIO CONCLUÍDO</span><h2>${e(r.name)}</h2><p>Conclusão educacional registrada. Suas respostas e correções permanecem no histórico. Os controles propostos ainda exigem comprovação de implementação.</p>${S.documents.some(d=>d.kind==='project1-final')?'<a class="btn" href="#/project1">Relatório final do Projeto 1</a>':''}</div><div class="grid2 spaced"><div class="card"><div class="card-head"><h2>Análise registrada</h2>${badge(r)}</div><div class="card-body">${riskDetails(r)}<div class="row wrap spaced"><a href="#/risk/${r.id}" class="btn">Abrir risco corporativo ${icon('arrow')}</a>${btn('Refazer exercício','retry',`data-id="${r.id}" data-stage="0"`)}</div></div></div><div class="stack">${scenarioCard(r)}${renderResidualRisk(r)}</div></div>${S.drafts[r.id]?'<section class="card spaced"><div class="card-body"><h3>Rascunho preservado</h3><pre class="text-sm">'+e(JSON.stringify(S.drafts[r.id].answers,null,2))+'</pre><p class="muted tiny">Use Refazer exercício para continuar editando.</p></div></section>':''}`;if(!r.scenario)return html+`<section class="card"><div class="card-body">${empty('Este exercício ainda não tem um cenário.','Tema sugerido: '+r.suggestion)}${S.user.role==='admin'?btn(icon('edit')+' Configurar cenário','scenario',`data-id="${r.id}"`,'primary'):''}</div></section>`;
 html+=`<div class="steps card">${S.meta.stages.map((name,i)=>`<div class="step ${i===r.stage?'active':i<r.stage?'done':''}"><span class="step-num">${i<r.stage?icon('check'):i+1}</span><div><strong>${name}</strong><small>${i<r.stage?'Concluída':i===r.stage?'Você está aqui':'Próxima etapa'}</small></div></div>`).join('')}</div><div class="exercise-grid"><div class="stack"><section class="card"><div class="card-head"><div><div class="row"><span class="section-number">0${r.stage+1}</span><h2>${S.meta.stages[r.stage]}</h2></div><p>${r.stage===0?'Analise o cenário e responda aos cinco campos abaixo.':r.stage===3?'Confirme o cálculo e proponha o tratamento do risco.':'Selecione uma classificação e fundamente sua escolha.'}</p></div>${status('Correção orientada','teal')}</div><form data-form="exercise" data-id="${r.id}"><div class="card-body">${exerciseFields(r,values)}</div><div class="form-footer"><small id="draft-status">${S.drafts[r.id]?'Rascunho salvo em '+date(S.drafts[r.id].savedAt):'Suas respostas ainda não foram enviadas.'}</small>${btn(icon('save')+' Salvar rascunho','draft',`data-id="${r.id}"`)}<button class="btn primary" type="submit">${a?'Enviar nova tentativa':'Enviar respostas'} ${icon('arrow')}</button></div></form></section>${tutorPanel(S,r)}${a?`<section class="card" id="evaluation-card"><div class="card-head"><h2>Correção da tentativa</h2>${btn(icon('eye')+' Ver respostas','attempt',`data-id="${a.id}"`,'small')}</div><div class="card-body">${ev?feedback(ev):`<div class="notice">${icon('info')}A tentativa foi salva e aguarda correção manual. Você também pode copiar o contexto no tutor para uma revisão externa. Suas respostas foram preservadas.</div>`}<div class="row wrap spaced">${S.user.role==='admin'?btn(icon('edit')+' Avaliação manual','manual',`data-id="${a.id}"`):''}${ev?.data.ready?btn('Confirmar e continuar '+icon('arrow'),'advance',`data-id="${r.id}" data-attempt="${a.id}"`,'primary'):''}</div></div></section>`:''}</div><div class="stack">${scenarioCard(r)}<section class="card"><div class="card-head"><h2>Como sua resposta é avaliada</h2>${icon('book')}</div><div class="card-body">${rubric(r.stage).map(c=>`<div class="rubric-mini"><span>${c.label}</span><span>Revisão qualitativa</span></div>`).join('')}<div class="row between text-sm" style="border-top:1px solid var(--line);padding-top:13px;margin-top:8px"><strong>Resultado da etapa</strong><strong>Parecer do tutor</strong></div><p class="muted tiny spaced">A avaliação deve explicar acertos, erros e melhorias. O avanço depende da sua confirmação.</p></div></section><section class="card"><div class="card-body"><span class="eyebrow">DICA DO INSTRUTOR</span><h3>Uma análise clara começa pelos conceitos.</h3><div class="help-row"><strong>Ativo</strong><p>O que tem valor para a organização e precisa de proteção.</p></div><div class="help-row"><strong>Ameaça e vulnerabilidade</strong><p>A ameaça pode causar dano. A vulnerabilidade é uma fragilidade que pode ser explorada.</p></div><div class="help-row"><strong>Risco e controle</strong><p>Relacione evento e consequências. Proponha uma medida que trate a fragilidade.</p></div></div></section></div></div>`;return html}
function rubric(stage){return (stage===0?S.meta.fields:stage===3?['Cálculo e classificação','Tratamento e controles','Responsáveis, evidências e risco residual']:['Classificação',stage===1?'Fatores relevantes':'Consequências','Fundamentação técnica e evidências']).map(label=>({label}))}
function exerciseFields(r,v){if(r.stage===0)return S.meta.fields.map((label,i)=>`<label class="field"><span class="field-heading"><i>0${i+1}</i>${label}</span><textarea name="field${i}" maxlength="6000" placeholder="Escreva sua análise…" required minlength="3">${e(v.fields?.[i]||'')}</textarea></label>`).join('');if(r.stage<3){const labels=r.stage===1?['Muito baixa','Baixa','Média','Alta','Muito alta']:['Insignificante','Baixo','Moderado','Alto','Crítico'];return `<label class="text-sm"><strong>${r.stage===1?'Probabilidade de ocorrência':'Impacto potencial'}</strong></label><div class="rating-options">${labels.map((l,i)=>`<label class="rating-option"><input type="radio" name="rating" value="${i+1}" ${Number(v.rating)===i+1?'checked':''} required><span><b>${i+1}</b>${l}</span></label>`).join('')}</div>${field('Justificativa técnica','justification',v.justification||'','textarea','Use fatos do cenário e sinalize as hipóteses.','required minlength="15" maxlength="10000" style="min-height:180px"')}<div class="notice">Escala didática própria. Não é uma classificação obrigatória das normas ISO.</div>`}const l=assessment(r,S.settings.criteria);return `<div class="calculation"><div><strong>${r.probability}</strong><small>Probabilidade</small></div><span>×</span><div><strong>${r.impact}</strong><small>Impacto</small></div><span>=</span><div><strong>${l.score}</strong><small>${l.label} · até 25</small></div></div><div class="grid2">${field('Confirme o nível calculado','score',v.score||'','number','','required min="1" max="25"')}${select('Confirme a classificação','classification',[['','Selecione…'],'Baixo','Moderado','Alto','Crítico'],v.classification,'required')}</div>${select('Estratégia de tratamento','strategy',[['','Selecione…'],'Mitigar','Evitar','Transferir','Aceitar'],v.strategy,'required')}${field('Controles e ações recomendadas','controls',v.controls||'','textarea','','required minlength="3"')}${field('Responsável pela implementação','owner',v.owner||'','text','','required minlength="3"')}${field('Evidências para verificar os controles','evidence',v.evidence||'','textarea','Descreva evidências esperadas; não afirme que já existem.','required minlength="3"')}${field('Explique o risco residual','residual',v.residual||'','textarea','Explique o risco que permanece após o tratamento e como será reavaliado.','required minlength="3"')}`}
function riskDetails(r){return renderRiskDetails(r,S.settings.criteria)}
function riskSelectionHref({probability,impact,level:severity}={}){
  const parameters=new URLSearchParams();
  if(probability)parameters.set('p',probability);
  if(impact)parameters.set('i',impact);
  if(severity)parameters.set('level',severity);
  const path='matriz';
  return '#/'+path+(parameters.size?'?'+parameters:'');
}
// Leva à seção da página e põe o foco nela; uma seção recolhível (<details>) é aberta antes.
function scrollToSection(target){
  if(target.tagName==='DETAILS')target.open=true;
  const focus=target.tagName==='DETAILS'?target.querySelector('summary'):target;
  if(focus===target&&!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  target.scrollIntoView({block:'start',behavior:calm?'auto':'smooth'});
  focus?.focus({preventScroll:true});
}
function risks(){
  const query=route.query;
  const filters=[['p','Probabilidade'],['i','Impacto'],['level',matrixMode(query)==='residual'?'Criticidade residual':'Criticidade'],['q','Busca'],['owner','Responsável'],['status','Exercício'],
    ['process','Processo'],['planStatus','Situação do plano'],['strategy','Estratégia']]
    .filter(([key])=>query.get(key)).map(([key,label])=>`${label} ${query.get(key)}`);
  const pending=S.risks.filter(risk=>assessment(risk,S.settings.criteria).score===null).length;
  const band=about('matriz');
  const total=S.risks.length;
  // Abas internas (REDESIGN V3): Matriz, Riscos e Critério rolam até a seção desta página; as demais abrem a rota.
  const section=(id,label,current=false)=>`<a class="btn small" href="#/matriz" data-scroll-to="${id}"${current?' aria-current="page"':''}>${label}</a>`;
  const tabs=`<nav class="record-subnav" aria-label="Seções do Projeto 1">${section('p1-matriz','Matriz',true)}${section('p1-riscos','Riscos')}
    <a class="btn small" href="#/plans">Planos de tratamento</a>${section('p1-criterio','Critério e aceitação')}<a class="btn small" href="#/project1">Relatório final</a></nav>${S.tourCopy?'<div class="tour-entry">'+tourStartButton()+'</div>':''}`;
  return projectHeader(1,{eyebrow:'PROJETO 01 · GESTÃO DE RISCOS',title:'Matriz de riscos corporativos',
    subtitle:total?`${total} ${total===1?'risco da TechSecure avaliado':'riscos da TechSecure avaliados'} por probabilidade e impacto, com tratamento planejado.`:'Dados hipotéticos da simulação.',
    actions:btn(icon('plus')+' Novo risco','edit-risk','','primary')+projectExportButtons('project1'),
    more:[band.toggle,tour.active?'':`<a href="#/exercise/R-07" class="btn">${icon('book')} Atividades</a>`],seal:icon('matrix'),tabs})+band.panel+riskProjectIndicators(S)+`
    <section class="card project-risk-matrix-card" id="p1-matriz" aria-labelledby="p1-matriz-titulo">
      <div class="card-body">${matrix()}${renderRiskMethodology(S.settings.criteria,S.risks,'p1-criterio')}</div></section>
    <div class="record-filter spaced">
      ${filters.length?`<span>${e(filters.join(' · '))}</span>`:''}
      ${filters.length?`<a href="${matrixHref(route.name,new URLSearchParams(),{mode:matrixMode(query)})}" class="btn small">Limpar filtros</a>`:''}
      ${pending&&query.get('level')!=='Não avaliado'?`<a class="btn small risk-unrated-link" href="${riskSelectionHref({level:'Não avaliado'})}">Não avaliados · ${pending}</a>`:''}
    </div>
    <section class="card" id="p1-riscos">${tableGrid('riscos','Riscos corporativos')}</section>
    <div class="p1-bottom-grid spaced"><section class="card"><div class="card-head"><h2>Distribuição de criticidade</h2></div><div class="card-body">${distribution()}</div></section>
    ${renderCriticalSystems(null,{fold:true})}</div>`;
}
function riskPage(){
  const r=S.risks.find(r=>r.id===route.id);
  if(!r)return empty('Risco não encontrado.','A matriz lista os riscos corporativos disponíveis.','<a class="btn small" href="#/matriz">Voltar à matriz</a>');
  const plans=S.plans.filter(p=>p.riskId===r.id);
  const reference=S.phase1?.catalog.riskModels.find(model=>model.id===r.id);
  const files=(S.evidenceFiles||[]).filter(file=>file.riskId===r.id);
  const editResidual=btn(icon('edit')+(r.residualAssessment?' Nova avaliação manual':' Registrar avaliação manual'),
    'assess-residual',`data-id="${e(r.id)}"`,'small');
  const history=riskHistoryView?.state===S&&riskHistoryView.id===r.id?riskHistoryView:initialRiskHistory(r.id);
  return heading(r.id,r.name,'Ficha de risco corporativo simulado.',`<a href="${e(matrixReturnHref(route.query.get('matrix')))}" class="btn">${icon('left')} Voltar à matriz</a>`+
    btn(icon('edit')+' Editar risco','edit-risk',`data-id="${e(r.id)}"`,'primary')+projectExportButtons('project1'))+renderCoherenceNotes(S,r.id,e)+`
    <div class="risk-profile-layout">
      <div class="stack">
        <section class="card"><div class="card-head"><h2>Ficha do risco</h2>${badge(r)}</div><div class="card-body">${riskDetails(r)}</div></section>
        ${renderResidualRisk(r,editResidual)}
        ${renderRiskAttachments(files)}
        ${demoMode&&!history.changes.length?'':`<section class="card" aria-labelledby="risk-history-title">
          <div class="card-head"><h2 id="risk-history-title">Histórico de alterações</h2></div>
          <div class="card-body" data-risk-history="${e(r.id)}">${renderRiskChanges(history)}</div>
        </section>`}
        ${renderRiskReference(reference)}
      </div>
      <div class="stack risk-plan-stack">
        <div data-tour-target="risk-links">${renderRiskRelations(S,r.id)}</div>
        ${renderCriticalSystems(r.id)}
        ${demoMode&&!plans.length?'':`<section class="card">
          <div class="card-head"><h2>Planos de tratamento</h2>${plans.length?btn(icon('plus')+' Adicionar','edit-plan',`data-risk="${e(r.id)}"`,'small'):''}</div>
          ${planList(plans,{expanded:true,riskId:r.id})}
        </section>`}
        ${plans.map(plan=>renderRelatedActions(S,'plan',plan.id)).join('')}
        ${r.training&&!tour.active?`<a href="#/exercise/${e(r.id)}" class="btn">Abrir atividade educacional ${icon('arrow')}</a>`:''}
      </div>
    </div>`;
}
function initialRiskHistory(id){
  return {id,state:S,changes:[],nextCursor:null,loading:!demoMode,error:null};
}
function riskHistoryHost(){return root.querySelector?.('[data-risk-history]')}
async function loadRiskHistory(append=false){
  const host=riskHistoryHost();
  if(!host)return;
  const id=host.dataset.riskHistory;
  if(riskHistoryView?.state!==S||riskHistoryView.id!==id)riskHistoryView=initialRiskHistory(id);
  const view=riskHistoryView;
  if(view.requestInFlight||(append&&view.nextCursor===null))return;
  view.loading=true;
  view.error=null;
  view.requestInFlight=true;
  view.retryAppend=append;
  host.innerHTML=renderRiskChanges(view);
  const query=append?'?cursor='+view.nextCursor:'';
  try{
    const page=await request('/api/risk-history/'+encodeURIComponent(id)+query);
    view.changes=append?[...view.changes,...page.changes]:page.changes;
    view.nextCursor=page.nextCursor;
  }catch(error){view.error=error.message}
  finally{view.loading=false;view.requestInFlight=false}
  const target=riskHistoryHost();
  if(riskHistoryView===view&&S===view.state&&target?.dataset.riskHistory===id)target.innerHTML=renderRiskChanges(view);
}
const PLAN_ACTION_LABELS={'Pendente':'Ação pendente','Em andamento':'Ação em andamento','Concluído':'Ação concluída mediante registro'};
function planElaborated(plan){
 return plan.elaborationStatus==='Elaborado'||Boolean(plan.title?.trim()&&plan.owner?.trim()&&plan.controls?.trim());
}
function planList(list,{expanded=false,riskId=''}={}){
 if(!list.length)return empty('Nenhum plano de tratamento registrado.','O plano documenta as ações, os responsáveis e os prazos deste risco.',
   btn('Adicionar plano','edit-plan',`data-risk="${e(riskId)}"`,'small'));
 return list.map(p=>`
 <div class="list-item treatment-plan">
  <div class="treatment-plan-content">
   <span class="eyebrow">${e(p.riskId)} · ${e(p.strategy)}</span>
   <h3>${e(p.title)}</h3>
   <p>${e(canonicalResponsible(p.owner)||'Não informado')} · Prazo: ${e(displayDay(p.deadline)||'Não informado')}${deadlineState(p)==='Atrasado'?' '+status('Atrasado','critical'):''}</p>
   <div class="treatment-plan-status">
    ${planElaborated(p)?status('Conteúdo elaborado','teal'):status('Em elaboração')}
    <p>${e(PLAN_ACTION_LABELS[p.status]||'Situação sem registro')}${p.authorSource?`<br>Origem: ${e(p.authorSource)}`:''}</p>
   </div>
   ${p.controls||p.evidence?`<details class="treatment-plan-details"${expanded?' open':''}>
    <summary>Ações e critérios de verificação</summary>
    ${p.controls?`<p class="treatment-plan-notes">${e(p.controls)}</p>`:''}
    ${p.evidence?`<h4>Evidência registrada</h4><p class="treatment-plan-notes">${e(p.evidence)}</p>`:''}
   </details>`:''}
  </div>
  ${btn(icon('edit'),'edit-plan',`data-id="${p.id}" aria-label="Editar plano"`,'small')}
 </div>`).join('');
}
function plans(){
  return heading('TRATAMENTO DE RISCOS','Planos de tratamento','Conteúdo dos planos e situação registrada das ações.',
    btn(icon('plus')+' Novo plano','edit-plan','','primary')+projectExportButtons('project1'))+
    chart('plan-metrics')+`<section class="card">${tableGrid('tratamento','Planos de tratamento')}</section>`;
}
function reviewSummary(d){const reviews=S.reviews.filter(r=>r.documentId===d.id&&r.version===d.version);return reviews.length?'<div class="notice spaced">Revisão atual: <strong>'+(reviews.at(-1).data.ready?'Pronto para continuar':'Ajustes necessários')+'</strong> · '+e(reviews.at(-1).source)+'. '+btn('Ver correção','document-reviews','data-id="'+d.id+'"','small')+'</div>':'<div class="notice warn spaced">Versão atual ainda não revisada. Salvar conteúdo não representa aprovação técnica.</div>'}
// Faixa "Sobre este projeto": só na visão principal de cada projeto (a primeira exibição conta como visita).
function about(project){return renderProjectAbout(S,project,{deliverables:deliverableLinks(aboutKind(project)),guided:tour.active})}
function policy(){return renderPolicyView(S,route,{guided:tour.active,about:about('policy')})}
function legacyAudit(){const plan=S.documents.find(d=>d.kind==='audit-plan'),p=plan?.data||{},findings=S.documents.filter(d=>d.kind==='audit');return heading('PROJETO 03 · AUDITORIA INTERNA SIMULADA','Registros legados de auditoria','Documentos e constatações preservados da versão anterior.',btn(icon('plus')+' Nova constatação','edit-audit','','primary'))+`<section class="card"><div class="card-head"><h2>Planejamento da auditoria</h2>${status(plan?'Versão '+plan.version:'Pendente')}</div><form data-form="audit-plan" data-id="${plan?.id||''}"><div class="card-body grid2">${field('Objetivo','objective',p.objective||'','textarea','','required')}${field('Escopo','scope',p.scope||'','textarea','','required')}${field('Critérios e requisitos de referência','criteria',p.criteria||'','textarea','Informe cláusulas/controles aplicáveis e suas referências.','required')}${field('Metodologia e amostragem','methodology',p.methodology||'','textarea','','required')}${field('Data planejada','date',p.date||'','date')}${field('Responsável','owner',p.owner||'','text')}</div><div class="form-footer"><small>Critérios devem ser adequados ao escopo.</small><button class="btn primary" type="submit">${icon('save')} Salvar planejamento</button></div></form></section><section class="card spaced"><div class="card-head"><div><h2>Constatações legadas</h2><p>${plural(findings.length,'registro')} · ${plural(findings.filter(d=>d.data.result==='Não conforme').length,'não conformidade','não conformidades')}</p></div></div><div class="table-wrap"><table><thead><tr><th>REQUISITO / PERGUNTA</th><th>RESULTADO</th><th>EVIDÊNCIA SIMULADA</th><th>REVISÃO</th><th>AÇÕES</th></tr></thead><tbody>${findings.map(d=>`<tr><td><strong>${e(d.data.criterion)}</strong><span class="sub">${e(d.data.question)}</span></td><td>${status(d.data.result,d.data.result==='Não conforme'?'critical':d.data.result==='Conforme'?'teal':'unknown')}</td><td>${e((d.data.evidence||'Não apresentada').slice(0,95))}</td><td>${S.reviews.some(r=>r.documentId===d.id&&r.version===d.version)?'Avaliada':'Pendente'}</td><td><div class="row">${btn('Editar','edit-audit',`data-id="${d.id}"`,'small')}${btn('Avaliar','review-document',`data-id="${d.id}"`,'small')}</div></td></tr>`).join('')}</tbody></table>${findings.length?'':empty('Nenhuma constatação registrada nos documentos legados.','O checklist da simulação reúne critérios e evidências disponíveis.','<a class="btn small" href="#/audit">Abrir checklist</a>')}</div></section>`}
function auditMetricsMarkup(){return renderAuditMetrics(S.phase1?.metrics.audit)}
function tabs(items,selected){
  return `<nav class="record-subnav" aria-label="Visões do módulo">${items.map(([id,label,href])=>
    `<a class="btn small" href="${e(href)}"${id===selected?' aria-current="page"':''}>${e(label)}</a>`).join('')}</nav>`;
}
function audit(){
  const main=!route.id&&route.query.get('view')!=='registros'&&Boolean(S.phase1?.catalog);
  return renderAuditProject(S,route,{metrics:()=>chart('audit-metrics'),table:tableGrid,legacy:legacyAudit,about:main?about('audit'):undefined,
    history:demoMode?{changes:[],nextCursor:null}:auditHistoryView?.state===S?auditHistoryView:null,heading});
}
function auditHistoryHost(){return root.querySelector?.('[data-audit-history]')}
async function loadAuditHistory(more=false){
  const host=auditHistoryHost();
  if(!host)return;
  if(auditHistoryView?.state!==S)auditHistoryView={state:S,changes:[],nextCursor:null};
  const view=auditHistoryView;
  if(view.loading||(more&&!view.nextCursor))return;
  view.loading=true;
  view.error=null;
  view.retryMore=more;
  host.innerHTML=renderAuditHistory(view);
  try{
    const page=await request('/api/audit/history'+(more?'?cursor='+view.nextCursor:''));
    view.changes=more?[...view.changes,...page.changes]:page.changes;
    view.nextCursor=page.nextCursor;
  }catch(error){view.error=error.message}
  finally{view.loading=false}
  const current=auditHistoryHost();
  if(current&&auditHistoryView===view&&S===view.state)current.innerHTML=renderAuditHistory(view);
}
function nist(){
  const main=!route.id&&route.query.get('view')!=='registros'&&Boolean(S.phase1?.catalog);
  return renderNistProject(S,route,{heading,tabs,chart,select,table:tableGrid,legacy:legacyNist,guided:tour.active,about:main?about('nist'):undefined});
}
function legacyNist(){const records=S.documents.filter(d=>d.kind==='nist');return heading('PROJETO 04 · NIST CSF 2.0','Avaliações registradas','Registros legados de subcategorias oficiais. O perfil da simulação usa as práticas internas do Anexo A.',btn(icon('plus')+' Avaliar prática','edit-nist','','primary'))+`<section class="card spaced"><div class="card-head"><h2>Avaliações registradas</h2><a class="link tiny" href="https://doi.org/10.6028/NIST.CSWP.29" target="_blank" rel="noopener noreferrer">Referência oficial ↗</a></div><div class="table-wrap"><table><thead><tr><th>FUNÇÃO / SUBCATEGORIA</th><th>PRÁTICA E EVIDÊNCIA</th><th>ATUAL → ALVO</th><th>LACUNA</th><th>AÇÕES</th></tr></thead><tbody>${records.map(d=>`<tr><td><strong>${e(d.data.reference)}</strong><span class="sub">${e(S.meta.nistFunctions.find(r=>r[0]===d.data.function)?.[1]||'')}</span></td><td>${e(d.data.practice||'Não informada')}<span class="sub">${e(d.data.evidence.slice(0,100))}</span></td><td>${d.data.current} → ${d.data.target}</td><td>${Math.max(0,d.data.target-d.data.current)}</td><td><div class="row">${btn('Editar','edit-nist',`data-id="${d.id}"`,'small')}${btn('Avaliar','review-document',`data-id="${d.id}"`,'small')}</div></td></tr>`).join('')}</tbody></table>${records.length?'':empty('Nenhuma prática avaliada.','Selecione uma subcategoria oficial e sustente sua avaliação com evidências simuladas.')}</div></section>`}
// Ações dos três projetos em um só total, com a quebra por origem.
function actionTotals(){
  const catalog=S.phase1?.catalog??{};
  const open=list=>list.filter(item=>item.status==='Pendente'||item.status==='Em andamento').length;
  const origins=[['Planos de tratamento','#/plans',S.plans],['Ações corretivas da auditoria','#/audit?view=acoes',catalog.auditActions??[]],['Plano de 90 dias do NIST','#/nist?view=plano',catalog.nistActions??[]]]
    .map(([label,href,list])=>({label,href,total:list.length,open:open(list)}));
  return {origins,total:origins.reduce((sum,item)=>sum+item.total,0),open:origins.reduce((sum,item)=>sum+item.open,0)};
}
function actionOrigins(){
  const {origins,total}=actionTotals();
  return `<section class="card spaced"><div class="card-head"><h2>Ações por origem</h2><span class="muted tiny">${plural(total,'ação','ações')} no total</span></div>${origins.map(item=>`<div class="list-item"><div><h3><a class="link" href="${item.href}">${e(item.label)}</a></h3><p>${plural(item.open,'em aberto','em aberto')} de ${item.total}</p></div></div>`).join('')}</section>`;
}
function reports(){
  const {projects,treatment}=S.dashboard;
  const items=[
    ['Projetos elaborados',`${projects.withContent} de ${projects.count}`],
    ['Riscos identificados',S.metrics.identified],
    ['Ações em aberto',`${actionTotals().open} de ${actionTotals().total}`,'Soma das ações de todas as origens: planos de tratamento, ações corretivas da auditoria e plano de 90 dias do NIST. Em aberto = Pendente ou Em andamento.'],
  ];
  if(!S.readOnly&&projects.study)items.push(['Estudado por você',projects.study.percent.toLocaleString('pt-BR')+'%',
    'Proporção de materiais vinculados aos projetos que você marcou como estudados.']);
  return heading('INFORMAÇÃO PARA DECIDIR','Indicadores e relatórios','Indicadores calculados a partir dos registros salvos.',
    exportButton('portfolio','Exportar Excel consolidado','','xlsx'))+metricCards(items)+
    `<div class="${S.readOnly?'':'grid2'}"><section class="card"><div class="card-head"><h2>Distribuição dos riscos</h2></div><div class="card-body">${distribution()}</div></section>
    ${S.readOnly?'':`<section class="card"><div class="card-head"><h2>Registros de estudo</h2></div><div class="card-body">${renderReadingProgress(S)}</div></section>`}</div>
    ${actionOrigins()}
    <section class="card spaced"><div class="card-head"><h2>Central de exportações</h2>${status('Simulação educacional','blue')}</div>
    ${Object.entries(exportsByKind).map(([kind,item])=>`<div class="list-item"><div><h3>${item.title}</h3></div>
    <div class="row">${publicMode?downloadLinks(kind,'small'):exportButton(kind,'Exportar','small')+(kind==='policy'?exportButton('policy','DOCX','small','docx'):'')}</div></div>`).join('')}</section>`;
}
function portfolio(){return renderPortfolio(S,{heading,field,btn,icon,status},{guided:tour.active,noticeInLayout:demoMode,traceRisk:route.query.get('risco'),site:S.site??siteInfo})}
let changeLogView=null;
function changeLogState(){
  if(changeLogView?.state!==S)changeLogView={state:S,changes:S.changes??[],nextCursor:S.changesCursor??null,total:S.changesTotal??(S.changes??[]).length,loading:false,error:null};
  return changeLogView;
}
async function loadMoreChanges(){
  const view=changeLogState();
  if(view.loading||!view.nextCursor)return;
  view.loading=true;view.error=null;paintChangeLog();
  try{const page=await request('/api/changes?cursor='+encodeURIComponent(view.nextCursor));
    const seen=new Set(view.changes.map(change=>change.id));
    view.changes=[...view.changes,...page.changes.filter(change=>!seen.has(change.id))];view.nextCursor=page.nextCursor;view.total=page.total}
  catch(error){view.error=error.message}
  finally{view.loading=false}
  if(changeLogView===view)paintChangeLog();
}
function paintChangeLog(){const host=root.querySelector('[data-change-log]');if(host)host.innerHTML=changeLogBody()}
function changeLog(){return '<div data-change-log>'+changeLogBody()+'</div>'}
function changeLogBody(){
  const view=changeLogState();
  if(!view.changes.length)return empty('Nenhuma alteração registrada.','As alterações salvas aparecem neste registro.');
  const footer='<div class="change-log-footer"><p class="muted tiny" role="status">Mostrando '+plural(view.changes.length,'registro')+' de '+view.total+'.</p>'+
    (view.error?'<p class="notice">'+e(view.error)+'</p>':'')+
    (view.loading?skeleton('Carregando mais registros…',2):view.nextCursor?btn('Ver mais','more-changes','','small'):'')+'</div>';
  return changeGroupsHtml(view.changes)+footer;
}
function changeGroupsHtml(changes){
  // Entradas do mesmo minuto com a mesma ação aparecem juntas; cada registro continua acessível em "Ver detalhes".
  return groupChanges(changes).map(g=>{
    if(g.items.length===1){const c=g.items[0];return '<div class="list-item"><div><h3>'+e(c.entity)+' · '+e(c.action)+'</h3><p>'+date(c.createdAt)+'</p></div>'+btn('Detalhes','change','data-id="'+c.id+'"','small')+'</div>'}
    return '<div class="list-item change-group" data-change-group><div><h3>'+e(changeEntities(g.items))+' · '+e(g.action)+'</h3><p>'+date(g.createdAt)+' · '+plural(g.items.length,'registro')+' no mesmo minuto</p>'+
      '<details class="change-group-details"><summary>Ver detalhes</summary><ul>'+g.items.map(c=>'<li><span>'+e(c.entity)+'</span>'+btn('Detalhes','change','data-id="'+c.id+'"','small')+'</li>').join('')+'</ul></details></div></div>';
  }).join('')
}
function history(){const risk=route.query.get('risk')||'',historical=S.risks.filter(r=>r.training&&r.stage===4&&(!risk||r.id===risk)),attempts=S.attempts.filter(a=>!risk||a.riskId===risk);return heading('RASTREABILIDADE DA APRENDIZAGEM','Histórico de atividades','Respostas, correções e etapas concluídas preservadas.')+'<section class="card"><div class="card-head"><h2>Exercícios concluídos</h2><a href="#/history" class="link tiny">Todos os registros</a></div><div class="table-wrap"><table><thead><tr><th>EXERCÍCIO</th><th>STATUS</th><th>ORIGEM</th></tr></thead><tbody>'+historical.map(r=>'<tr><td><a class="link" href="#/exercise/'+r.id+'"><strong>'+r.id+' · '+e(r.name)+'</strong></a></td><td>'+status('Concluído')+'</td><td>'+e(r.educationalCompletion?.source||r.source||'Não informada')+'</td></tr>').join('')+'</tbody></table>'+(historical.length?'':empty(risk?'Este risco ainda não tem exercício concluído.':'Nenhum exercício concluído até agora.','Um exercício aparece aqui quando as quatro etapas são concluídas.','<a class="btn small" href="#/journey">Abrir Minha Jornada</a>'))+'</div></section><section class="card spaced"><div class="card-head"><h2>Tentativas e correções</h2><span>'+plural(attempts.length,'tentativa')+'</span></div><div class="table-wrap"><table><thead><tr><th>RISCO / ETAPA</th><th>DATA</th><th>PARECER</th><th>FONTE</th><th></th></tr></thead><tbody>'+attempts.slice().reverse().map(a=>{const ev=evaluation(a);return '<tr><td><strong>'+a.riskId+'</strong><span class="sub">'+S.meta.stages[a.stage]+'</span></td><td>'+date(a.createdAt)+'</td><td>'+(ev?(ev.data.ready?'Pronto para continuar':'Ajustes necessários'):'Aguardando correção')+'</td><td>'+e(ev?.source||'—')+'</td><td>'+btn('Respostas e correções','attempt','data-id="'+a.id+'"','small')+'</td></tr>'}).join('')+'</tbody></table>'+(attempts.length?'':empty('As tentativas enviadas aparecem nesta lista.','Minha Jornada reúne os exercícios disponíveis.','<a class="btn small" href="#/journey">Abrir Minha Jornada</a>'))+'</div></section>'+tutorHistoryPanel(S,risk)+'<section class="card spaced"><div class="card-head"><h2>Registro de alterações</h2></div>'+changeLog()+'</section>'+(risk?'':legacyRecordsCard())}
// Registros da versão anterior da Academy: consultados a partir do Histórico, fora das abas dos projetos.
function legacyRecordsCard(){const audit=S.documents.filter(d=>d.kind==='audit'||d.kind==='audit-plan').length,nist=S.documents.filter(d=>d.kind==='nist').length;if(!audit&&!nist)return '';return `<section class="card spaced"><div class="card-head"><div><h2>Registros legados</h2><p>Documentos da versão anterior da Academy, preservados para consulta.</p></div></div><div class="card-body row wrap">${audit?`<a class="btn small" href="#/audit?view=registros">Auditoria · ${plural(audit,'registro')}</a>`:''}${nist?`<a class="btn small" href="#/nist?view=registros">NIST · ${plural(nist,'avaliação registrada','avaliações registradas')}</a>`:''}</div></section>`}
function settings(){return heading('PREFERÊNCIAS E ADMINISTRAÇÃO','Configurações','Perfil, critérios didáticos, usuários e dados locais.',btn(icon('logout')+' Sair','logout'))+`<div class="grid2"><div class="stack"><section class="card"><div class="card-head"><h2>Meu perfil</h2>${status(S.user.role==='admin'?'Administrador':'Participante','teal')}</div><form data-form="profile"><div class="card-body">${field('Nome no portfólio','name',S.settings.profile.name||S.user.name,'text','Este campo altera a apresentação do portfólio.','required')}${field('Apresentação profissional','presentation',S.settings.profile.presentation||'')}${field('Lições aprendidas','lessons',S.settings.profile.lessons||'')}</div><div class="form-footer"><button class="btn primary" type="submit">Salvar perfil</button></div></form></section><section class="card"><div class="card-head"><h2>Dados e recuperação</h2>${icon('lock')}</div><div class="card-body"><p class="text-sm muted">Os registros são salvos em um banco SQLite local. Backups automáticos são criados ao iniciar e a cada 24 horas de execução.</p><div class="row wrap spaced">${S.user.role==='admin'?btn(icon('save')+' Criar backup do banco','backup'):''}${btn(icon('download')+' Exportar dados GRC (JSON)','json')}</div><div class="notice spaced">O JSON reúne dados de GRC para consulta. ${exportPrivacyNote} Use o backup do banco para recuperação da instalação.</div></div></section><section class="card"><div class="card-head"><h2>Alterar minha senha</h2></div><form data-form="password"><div class="card-body">${field('Senha atual','currentPassword','','password','','required autocomplete="current-password"')}${field('Nova senha','newPassword','','password','Use pelo menos 10 caracteres.','required minlength="10" maxlength="256" autocomplete="new-password"')}</div><div class="form-footer"><button class="btn" type="submit">Alterar senha</button></div></form></section></div><div class="stack">${S.user.role==='admin'?`<section class="card"><div class="card-head"><h2>Escala de riscos</h2>${status('Versão '+S.settings.criteria.version,'blue')}</div><form data-form="criteria"><div class="card-body"><p class="muted text-sm" style="margin-bottom:20px">Defina os limites superiores. Pontuação = probabilidade × impacto. Alterações geram uma nova versão e preservam as rubricas históricas.</p><div class="grid3">${field('Baixo até','low',S.settings.criteria.low,'number','','required min="1" max="22"')}${field('Moderado até','moderate',S.settings.criteria.moderate,'number','','required min="2" max="23"')}${field('Alto até','high',S.settings.criteria.high,'number','','required min="3" max="24"')}</div><div class="notice">Escala didática. Não obrigatória pelas normas ISO. Crítico: acima do limite alto até 25.</div></div><div class="form-footer"><button type="submit" class="btn">Salvar nova versão</button></div></form></section>`:''}</div></div>${S.user.role==='admin'?`<section class="card spaced"><div class="card-head"><div><h2>Usuários e revisão manual</h2><p>Somente administradores podem registrar correções manuais e criar usuários.</p></div>${btn(icon('plus')+' Novo usuário','new-user','','primary')}</div><div class="table-wrap"><table><thead><tr><th>NOME</th><th>LOGIN</th><th>PERFIL</th></tr></thead><tbody>${S.users.map(u=>`<tr><td>${e(u.name)}</td><td>${e(u.username)}</td><td>${status(u.role==='admin'?'Administrador':'Participante',u.role==='admin'?'teal':'blue')}</td></tr>`).join('')}</tbody></table></div><div class="card-head"><h3>Tentativas aguardando revisão</h3></div>${S.pendingReviews.length?S.pendingReviews.map(a=>`<div class="list-item"><div><h3>${e(a.student)} · ${a.risk_id}</h3><p>${S.meta.stages[a.stage]} · ${date(a.created_at)}</p></div>${btn('Avaliar manualmente','admin-review',`data-id="${a.id}"`,'small')}</div>`).join(''):empty('A fila de revisão está vazia.','Novas tentativas submetidas para parecer manual aparecem aqui.','<a class="btn small" href="#/history">Consultar histórico</a>')}</section>`:''}${S.user.role==='admin'&&S.pendingDocuments?.length?`<section class="card spaced"><div class="card-head"><h2>Documentos aguardando revisão</h2></div>${S.pendingDocuments.map(d=>`<div class="list-item"><div><h3>${e(d.student)} · ${e(d.kind)}</h3><p>Versão ${d.version}</p></div>${btn('Avaliar documento','admin-document-review',`data-id="${d.id}"`,'small')}</div>`).join('')}</section>`:''}<section class="card spaced"><div class="card-head"><h2>Referências e metodologia</h2></div><div class="card-body"><div class="row wrap"><a class="link text-sm" href="https://www.iso.org/standard/27001" target="_blank" rel="noopener">ISO/IEC 27001:2022 ↗</a><a class="link text-sm" href="https://www.iso.org/standard/75652.html" target="_blank" rel="noopener">ISO/IEC 27002:2022 ↗</a><a class="link text-sm" href="https://www.iso.org/standard/80585.html" target="_blank" rel="noopener">ISO/IEC 27005:2022 ↗</a><a class="link text-sm" href="https://doi.org/10.6028/NIST.CSWP.29" target="_blank" rel="noopener">NIST CSF 2.0 ↗</a></div><p class="muted tiny spaced">O acompanhamento educacional usa correções qualitativas por critério e confirmação do participante. A escala NIST didática não equivale aos Tiers oficiais. O aplicativo não substitui os textos oficiais das normas.</p></div></section>`}
// Abas (Dashboard): troca o painel sem remontar a tela e guarda a aba no endereço (?secao=).
function selectTab(button){
  const {tabGroup:group,id}=button.dataset;
  if(!activateTab(root,group,id))return;
  if(group==='dashboard'){const query=new URLSearchParams(route.query);query.set('secao',id);window.history.replaceState?.(null,'','#/dashboard?'+query.toString())}
  mountRiskMatrices();fitDataGrids(root);
}
document.addEventListener?.('keydown',event=>tabKeydown(event,selectTab));
// Barra de navegação inferior no celular. Privado: Dashboard · Projetos · Pendências · Busca · Portfólio.
// Público e demonstração: Início · Projetos · Portfólio · Busca.
const projectMenu=[['Projeto 1 · Matriz de Riscos','#/matriz'],['Projeto 2 · Política de Segurança','#/policy'],['Projeto 3 · Auditoria ISO 27001','#/audit'],['Projeto 4 · NIST CSF 2.0','#/nist']];
const projectRoutes=new Set(['matriz','risks','risk','plans','policy','audit','nist','project1']);
let focusTodoAfterRender=false;
function focusTodo(){const box=$('[data-dashboard-todo]');const title=box?.querySelector('h2');if(!title)return;title.tabIndex=-1;box.scrollIntoView({block:'start'});title.focus({preventScroll:true})}
function quickNav(){
  const current=projectRoutes.has(route.name)?'projetos':route.name;
  const search={id:'busca',label:'Busca',icon:icon('search'),attrs:'data-open-search aria-label="Busca global"'};
  const projects={id:'projetos',label:'Projetos',icon:icon('clipboard'),menu:projectMenu};
  const portfolio={id:'portfolio',label:'Portfólio',icon:icon('briefcase'),href:'#/portfolio'};
  if(demoMode)return bottomNav([{id:'inicio',label:'Início',icon:icon('home'),href:'#/inicio'},projects,portfolio,search],current);
  const pending=todoItems(S).reduce((sum,item)=>sum+item.count,0);
  return bottomNav([{id:'dashboard',label:'Dashboard',icon:icon('grid'),href:'#/dashboard'},projects,
    {id:'pendencias',label:'Pendências',icon:icon('check'),attrs:'data-action="bottom-todo"',badge:pending?String(pending):'',badgeLabel:`${pending} pendências`},search,portfolio],current);
}
function recentProject(){try{return localStorage.getItem('techsecure-projeto-recente')}catch{return null}}
// Botão de tema com três estados (MODERNIZAÇÃO 1.4): Automático → Claro → Escuro.
const themeLabels={auto:['Automático (segue o sistema)','theme-auto'],light:['Claro','sun'],dark:['Escuro','moon']};
function themeButton(){
  const theme=globalThis.TechSecureTheme;
  const mode=theme?theme.mode():(document.body.classList.contains('theme-dark')?'dark':'light');
  const next=theme?theme.next():(mode==='dark'?'light':'dark');
  const [label,glyph]=themeLabels[mode]??themeLabels.auto;
  return `<button type="button" class="icon-btn" data-action="theme" data-theme-mode="${mode}" aria-label="Tema: ${label}. Mudar para ${themeLabels[next][0].split(' (')[0]}" title="Tema: ${label}">${icon(glyph)}</button>`;
}
function render(scrollPolicy=true,tourFocus=false){
  stopInterviewClock?.();
  stopInterviewClock=null;
  const menuScroll=root.querySelector?.('.sidebar')?.scrollTop??0;
  route=readRoute();
  // Projeto aberto por último, para sugerir o próximo conceito na Central de Estudos (só neste navegador).
  const openedProject=projectOfRoute(route.name);
  if(openedProject){try{localStorage.setItem('techsecure-projeto-recente',openedProject)}catch{}}
  // A Matriz de Riscos tem um só endereço: links antigos para #/risks abrem #/matriz com os mesmos filtros.
  if(route.name==='risks'){
    const query=route.query.toString();
    window.history.replaceState?.(null,'','#/matriz'+(query?'?'+query:''));
    route={...route,name:'matriz'};
  }
  if(demoMode&&!isDemoRoute(route.name)){
    window.history.replaceState(null,'',demoHome);
    route=readRoute();
  }
  // Registros legados pertencem ao histórico pessoal: a leitura pública abre a visão principal do projeto.
  if(demoMode&&((['audit','nist'].includes(route.name)&&route.query.get('view')==='registros')||(route.name==='policy'&&route.id==='legado'))){
    window.history.replaceState(null,'','#/'+route.name);
    route=readRoute();
  }
  const views={
    inicio:demoMode?()=>renderHome(S,{site:siteInfo}):dashboard,project1:project1Report,dashboard,journey,exercise,matriz:risks,risks,risk:riskPage,plans,policy,audit,nist,
    registros:()=>renderInteractionRecord(S,route.id),reports,portfolio,history,settings,
    estudos:()=>renderStudyCenter(S,route,{heading,field,select,recentProject:recentProject()}),
    entrevistas:()=>renderInterviews(S,route,interviewSession,{heading,select,tabs}),
  };
  const html=shell((views[route.name]||dashboard)());
  if(demoMode)root.replaceChildren(demoContent(html));
  else root.innerHTML=html;
  const sidebar=root.querySelector?.('.sidebar');
  if(sidebar)sidebar.scrollTop=menuScroll;
  // Celular: cabeçalho compacto e cartões recolhidos (o tour abre o que precisar).
  adaptLayout(root);
  // No site público, o Início leva o título do portfólio (o mesmo da prévia de link).
  document.title=route.name==='inicio'&&demoMode&&siteInfo.siteTitle?siteInfo.siteTitle:`${names[route.name]||'Academy'} · TechSecure`;
  syncPolicyView({scroll:scrollPolicy});
  tour.mount({root,host:$('#tour-root'),focus:tourFocus});
  mountRiskMatrices();
  // Siglas e termos técnicos ganham a explicação do glossário na primeira ocorrência da tela.
  explainTerms(root.querySelector?.('#main-content'),S.phase1?.catalog?.glossary??[]);
  fitDataGrids(root);
  // CSV do menu Exportar: aparece só quando a tela tem uma tabela que exporta CSV.
  const csvGrid=Boolean(root.querySelector?.('[data-grid-command="csv"]'));
  for(const item of root.querySelectorAll?.('[data-export-csv]')??[])item.hidden=!csvGrid;
  if(route.name==='entrevistas')stopInterviewClock=mountInterviewClock(root,interviewSession);
  if(demoMode)return;
  if(auditHistoryHost()&&auditHistoryView?.state!==S)void loadAuditHistory();
  const host=riskHistoryHost();
  if(host&&(riskHistoryView?.state!==S||riskHistoryView.id!==host.dataset.riskHistory))void loadRiskHistory();
}
function authPage(setup){stopInterviewClock?.();stopInterviewClock=null;interviewSession=null;root.innerHTML=`<div class="auth-page"><section class="auth-story"><a class="brand" href="#"><div class="logo-mark">${icon('shield')}</div><div><strong>TechSecure</strong><small>GRC ACADEMY</small></div></a><h1>Prática de GRC em <em>cenários simulados.</em></h1><p>Seu ambiente de prática em governança, riscos e conformidade. Os quatro projetos usam cenários de uma empresa fictícia.</p><div class="auth-steps"><span>${icon('risk')} Identifique e trate riscos corporativos</span><span>${icon('clipboard')} Avalie controles e evidências</span><span>${icon('briefcase')} Monte seu portfólio educacional</span></div></section><section class="auth-form-wrap"><form class="auth-form" data-form="${setup?'setup':'login'}"><span class="eyebrow">BEM-VINDO À SUA ACADEMY</span><h2>${setup?'Prepare seu espaço de aprendizagem.':'Continue sua jornada.'}</h2><p>${setup?'Crie sua conta de administrador para iniciar. O histórico confirmado será importado uma única vez.':'Entre para acessar seus projetos e continuar de onde parou.'}</p>${setup?field('Nome completo','name','','text','','required autocomplete="name"'):''}${field('Login','username','','text','','required autocomplete="username" minlength="3"')}${field(setup?'Crie uma senha':'Senha','password','','password',setup?'Pelo menos 10 caracteres.':'',`required ${setup?'minlength="10"':''} maxlength="256" autocomplete="${setup?'new-password':'current-password'}"`)}<button class="btn primary" type="submit">${setup?'Criar conta e abrir o Dashboard':'Entrar na Academy'} ${icon('arrow')}</button><div class="auth-error" role="alert"></div><div class="auth-note">${icon('lock')} Seus dados são salvos neste computador. Projeto educacional; todas as análises corporativas são simuladas.</div><p><a class="link" href="/demo">Abrir Modo Demonstração</a></p></form></section></div>`}
// MODERNIZAÇÃO 2.4: só no site público. O service worker guarda os arquivos desta versão: o site abre offline e pode
// ser instalado pelo próprio navegador. Registrado depois do carregamento, para não disputar a rede com a primeira tela.
function registerServiceWorker(){const sw=globalThis.navigator?.serviceWorker;if(!sw)return;const go=()=>sw.register('sw.js').catch(()=>{});if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true})}
async function boot(){
  try{
    if(demoMode){
      S=await request(stateUrl,{credentials:'omit'});
      usePublicDownloads(publicMode?S.downloads:null);
      S.tourProgress=loadDemoTourProgress();
      S.guidedLessonProgress=loadDemoLessonProgress();
      if(!location.hash||!isDemoRoute(readRoute().name))window.history.replaceState(null,'',location.pathname+demoHome);
      render();
      if(publicMode)registerServiceWorker();
      return;
    }
    const b=await request('/api/boot');
    watchCodeVersion(b.codeVersion);
    if(!b.authenticated){authPage(b.setupRequired);return}
    await refresh();
    if(!location.hash)location.hash='#/dashboard';else render();
  }catch(err){root.innerHTML=`<div class="loading"><h2>Não foi possível abrir a Academy.</h2><p>${e(err.message)}</p><button class="btn" data-action="reload">Tentar novamente</button></div>`}
}
function modal(title,html,wide=false){
  const host=$('#modal-root');
  if(!host.children.length)lastFocus=document.activeElement;
  host.innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-head"><h2 id="modal-title">${e(title)}</h2><button type="button" class="icon-btn" data-action="close" aria-label="Fechar janela">${icon('close')}</button></header><div class="modal-body">${html}</div></section></div>`;
  root.inert=true;
  document.body.style.overflow='hidden';
  host.querySelector('button')?.focus();
}
function closeModal(){
  const host=$('#modal-root');
  if(!host.children.length)return;
  host.replaceChildren();
  root.inert=false;
  document.body.style.overflow='';
  modalContext=null;
  (lastFocus?.isConnected&&lastFocus!==document.body?lastFocus:$('#main-content'))?.focus({preventScroll:true});
  lastFocus=null;
}
function answerDisplay(a){if(a.stage===0)return a.answers.fields.map((v,i)=>`<div class="help-row"><strong>${S.meta.fields[i]}</strong><p style="white-space:pre-wrap">${e(v)}</p></div>`).join('');if(a.stage<3)return `<p class="text-sm"><strong>Classificação: ${a.answers.rating}/5</strong></p><pre class="text-sm">${e(a.answers.justification)}</pre>`;return `<dl class="details-list">${Object.entries(a.answers).map(([k,v])=>`<div><dt>${e({score:'Pontuação',classification:'Classificação',strategy:'Estratégia',controls:'Controles',owner:'Responsável',evidence:'Evidências',residual:'Risco residual'}[k])}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`}
function manualModal(a,ownerId=null,doc=null){modalContext={attempt:a,ownerId,document:doc};const rules=doc?S.meta.docRubric:rubric(a.stage);modal(doc?'Avaliação manual do documento':'Avaliação manual · '+a.riskId,`<div class="notice warn">Avaliação atribuída por um administrador. Use os critérios e fundamente a correção. ${ownerId&&ownerId!==S.user.id?'Participante de outra conta.':'Se você avaliar seu próprio exercício, esta é uma autoavaliação manual.'}</div><details class="spaced" open><summary class="text-sm">Respostas / conteúdo enviado</summary><div style="margin-top:15px">${doc?`<pre class="text-sm">${e(JSON.stringify(doc.data,null,2))}</pre>`:answerDisplay(a)}</div></details><form data-form="manual" class="spaced">${rules.map((c,i)=>`<fieldset class="review-fieldset"><legend>${e(c.label)}</legend>${select('Parecer do critério','status'+i,[['','Selecione'],'Atende','Revisar'],'','required')}${field('Acertos','strengths'+i,'','textarea','','required minlength="2" maxlength="6000"')}${field('Erros ou limitações','errors'+i,'','textarea','','required maxlength="6000"')}${field('Melhorias recomendadas','improvements'+i,'','textarea','','required minlength="2" maxlength="6000"')}${field('Redação profissional sugerida','suggestion'+i,'','textarea','','required maxlength="6000"')}</fieldset>`).join('')}${field('Fundamentação e conceito técnico explicado','concept','','textarea','','required minlength="5" maxlength="10000"')}<button class="btn primary" type="submit">Registrar avaliação manual ${icon('check')}</button></form>`,true);modalContext={attempt:a,ownerId,document:doc}}
function editRisk(r=null){const d=r||{};const rateOptions=[['','Não informado'],[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']];modal(r?`Editar ${r.id}`:'Novo risco corporativo',`<form data-form="risk" data-id="${d.id||''}" data-revision="${d.revision??''}">${field('Nome do risco','name',d.name||'','text','','required minlength="3" maxlength="200"')}${field('Descrição do risco','description',d.description||'')}${field('Processo de negócio','process',d.process||'','text')}<div class="grid2">${field('Ativo','asset',d.asset||'')}${field('Ameaça','threat',d.threat||'')}${field('Vulnerabilidade','vulnerability',d.vulnerability||'')}${field('Consequências','consequences',d.consequences||'')}${select('Probabilidade atual','probability',rateOptions,d.probability??'')}${select('Impacto atual','impact',rateOptions,d.impact??'')}</div><div id="risk-calculation" class="notice">Informe probabilidade e impacto para registrar um valor simulado.</div><div class="grid2 spaced">${field('Justificativa da probabilidade','probabilityJustification',d.probabilityJustification||'')}${field('Justificativa do impacto','impactJustification',d.impactJustification||'')}${field('Controles existentes','existingControls',d.existingControls||'')}${field('Controles recomendados','controls',d.controls||'')}${select('Estratégia de tratamento','strategy',[['','Não informada'],'Mitigar','Evitar','Transferir','Aceitar'],d.strategy||'')}${select('Responsável','owner',responsibleOptions(canonicalResponsible(d.owner||''),{empty:'Não informado'}),canonicalResponsible(d.owner||''))}${select('Prioridade','priority',[['','Não informada'],'Baixa','Média','Alta','Urgente'],d.priority||'')}${field('Prazo','deadline',d.deadline||'','date')}</div>${d.training?`<div class="notice">Status do exercício: ${e(d.status)}. O avanço é controlado pelo fluxo educacional.</div>`:select('Status','status',['Identificado','Em tratamento','Monitoramento','Encerrado'],d.status||'Identificado')}${field('Evidências simuladas / referências','evidence',d.evidence||'') }<div class="notice warn">A avaliação corporativa registra a exposição ao risco. O histórico de alterações é preservado.</div><div class="row spaced"><button class="btn primary" type="submit">${icon('save')} Salvar risco</button></div></form>`,true)}
function assessResidual(risk){
  if(!risk)return;
  const current=risk.residualAssessment;
  const options=[['','Selecione'],...[1,2,3,4,5]];
  modal(`Avaliar risco residual · ${risk.id}`,`
    <form data-form="risk-residual" data-id="${e(risk.id)}" data-revision="${risk.revision}">
      <div class="grid2">${select('Probabilidade residual','probability',options,current?.probability??'','required')}
      ${select('Impacto residual','impact',options,current?.impact??'','required')}</div>
      ${field('Controles considerados','controls',current?.controls||'','textarea',
        'Descreva quais controles você considerou nesta estimativa simulada.','required minlength="3" maxlength="12000"')}
      ${field('Justificativa da avaliação','rationale',current?.rationale||'','textarea',
        'Explique por que esses controles mudam ou mantêm a probabilidade e o impacto.','required minlength="3" maxlength="12000"')}
      <p id="residual-calculation" class="notice" aria-live="polite">Informe os dois fatores residuais para visualizar o cálculo.</p>
      <button class="btn primary spaced" type="submit">${icon('save')} Salvar avaliação manual</button>
    </form>`,true);
}
function editPolicySection(id){
 const model=policySectionState(S,id);
 if(!model)return;
 const current=model.versions[0];
 const options=[['','Selecione'],...policyOrigins];
 modal(`Editar ${id} · ${model.section.title}`,`<form class="policy-editor" data-form="policy-section" data-id="${e(id)}" data-version="${model.draft?.version??0}">
  <p class="notice">A edição será salva como uma nova versão. A minuta de referência e os textos anteriores ficam disponíveis para consulta.</p>
  ${select('Origem do texto','origin',options,current.origin,'required')}
  ${field('Conteúdo da seção','content',current.content,'textarea','','required minlength="10" maxlength="50000"')}
  <div class="row wrap spaced"><button class="btn primary" type="submit">${icon('save')} Salvar nova versão</button>
  ${btn('Cancelar','close')}</div></form>`,true);
}
function comparisonContent(before,after){
 if(!before||!after)return '<p class="notice" role="alert">Selecione duas versões disponíveis.</p>';
 return `<p class="muted text-sm policy-comparison-origins">${e(before.label)} · ${e(before.origin)} → ${e(after.label)} · ${e(after.origin)}</p>
  ${renderPolicyDiff(before.content,after.content)}`;
}
function comparePolicyVersions(id){
 // Pela barra de ferramentas (sem seção): usa a seção em destaque no sumário ou a primeira com mais de uma versão.
 const contexts=policyVersionContexts(S);
 if(!id){
  const active=root.querySelector?.('.policy-toc [aria-current="location"]')?.dataset.policyNav;
  id=(contexts.find(context=>context.id===active)??contexts[0])?.id;
 }
 const section=policyComparisonState(S,id);
 if(!section||section.versions.length<2)return;
 const [after,before]=section.versions;
 const options=section.versions.map(version=>[version.id,version.label]);
 const chooser=contexts.length>1?`<label class="field"><span>Seção</span><select data-policy-compare-section>${contexts.map(context=>`<option value="${e(context.id)}"${context.id===id?' selected':''}>${e(context.title)}</option>`).join('')}</select></label>`:'';
 modal(`Comparar versões · ${section.title}`,`${chooser}<form data-form="policy-compare" data-id="${e(id)}">
  <div class="grid2">${select('Versão anterior','before',options,before.id,'required')}${select('Versão revisada','after',options,after.id,'required')}</div>
  <button class="btn primary" type="submit">Comparar</button></form>
  <div id="policy-comparison" class="spaced" aria-live="polite">${comparisonContent(before,after)}</div>`,true);
}
function policyHistory(){
 const contexts=policyVersionContexts(S);
 modal('Histórico de versões da política',contexts.length?`<p class="muted text-sm">Seções com mais de uma redação registrada. A minuta de referência v0.9 continua disponível em cada seção.</p>
  <div class="policy-history-list">${contexts.map(context=>`<section class="policy-history-item"><div class="row between wrap"><h3>${e(context.title)}</h3>
   <button type="button" class="btn small" data-action="compare-policy-versions" data-id="${e(context.id)}">Comparar versões</button></div>
   <ul>${context.versions.map(version=>`<li><div><strong>${e(version.label)}</strong><small>${e(version.origin)}</small></div>
    <button type="button" class="btn small" data-action="view-policy-version" data-id="${e(context.id)}" data-version="${e(version.id)}">Ver texto</button></li>`).join('')}</ul></section>`).join('')}</div>`
  :'<p class="muted">Todas as seções estão na minuta de referência v0.9. Uma edição salva cria a próxima versão.</p>',true);
}
function viewPolicyVersion(id,versionId){
 const section=policyComparisonState(S,id);
 const version=section?.versions.find(item=>item.id===versionId);
 if(version)modal(`${section.title} · ${version.label}`,renderStoredPolicyVersion(version),true);
}
function editPlan(id='',riskId=''){const p=S.plans.find(p=>p.id===id)||{};modal(id?'Editar plano de tratamento':'Novo plano de tratamento',`<form data-form="plan" data-id="${id}">${select('Risco vinculado','riskId',S.risks.map(r=>[r.id,r.id+' · '+r.name]),p.riskId||riskId||'R-07','required')}${field('Ação de tratamento','title',p.title||'','text','','required minlength="3"')}${select('Estratégia','strategy',['Mitigar','Evitar','Transferir','Aceitar'],p.strategy||'Mitigar')}<div class="grid2">${select('Responsável','owner',responsibleOptions(canonicalResponsible(p.owner||''),{empty:'Selecione'}),canonicalResponsible(p.owner||''),'required')}${field('Prazo','deadline',p.deadline||'','date')}</div>${field('Controles e critérios de verificação','controls',p.controls||'','textarea','','required minlength="3"')}${select('Situação da ação','status',Object.entries(PLAN_ACTION_LABELS),p.status||'Pendente')}${field('Evidência de encerramento','evidence',p.evidence||'','textarea','Obrigatória para registrar o encerramento da ação.')}<button class="btn primary" type="submit">Salvar plano ${icon('check')}</button></form>`)}
function openAuditForm(kind,id){
  const view=renderAuditForm(S,kind,id,{field,select});
  if(view)modal(view.title,view.html,true);
}
function openNistForm(kind,id){
  const records=kind==='practice'?S.phase1?.catalog.nistPractices:S.phase1?.catalog.nistActions;
  const record=records?.find(item=>item.id===id);
  if(record)modal(kind==='practice'?`Reavaliar prática · ${id}`:`Atualizar ação · ${id}`,renderNistForm(kind,record,{field,select}));
}
async function auditAttachment(file){
  if(!file?.name)return null;
  if(!file.size||file.size>2*1024*1024)throw new Error('Selecione um arquivo de até 2 MB com conteúdo.');
  const types={pdf:'application/pdf',png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg',txt:'text/plain'};
  const mime=types[file.name.split('.').at(-1).toLowerCase()];
  if(!mime)throw new Error('Use PDF, PNG, JPEG ou TXT.');
  const base64=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(new Error('Não foi possível ler o anexo.'));
    reader.readAsDataURL(file);
  });
  return {filename:file.name,mime,base64};
}
function editAudit(id=''){const d=S.documents.find(d=>d.id===id),p=d?.data||{};modal('Constatação de auditoria simulada',`<form data-form="audit" data-id="${id}">${field('Requisito / critério de auditoria','criterion',p.criterion||'','text','','required minlength="3"')}${field('Pergunta de verificação','question',p.question||'','textarea','','required minlength="3"')}${field('Evidência esperada','expected',p.expected||'')}${field('Evidência apresentada (simulada)','evidence',p.evidence||'')}${select('Resultado','result',['Não avaliado','Conforme','Não conforme','Não aplicável'],p.result||'Não avaliado')}${field('Observações e fundamentação','observations',p.observations||'','textarea','Justifique a não aplicabilidade, quando selecionada.')}${field('Responsável','owner',p.owner||'','text')}${field('Ação corretiva recomendada','correctiveAction',p.correctiveAction||'')}${d?reviewSummary(d):''}<div class="row spaced"><button class="btn primary" type="submit">Salvar constatação</button></div></form>`)}
function editNist(id=''){const d=S.documents.find(d=>d.id===id),p=d?.data||{};modal('Avaliação de prática · NIST CSF 2.0',`<div class="notice" style="margin-bottom:20px">Escala didática: 0 não implementado; 1 inicial; 2 parcial; 3 implementado; 4 medido e melhorado. Não são Tiers oficiais.</div><form data-form="nist" data-id="${id}">${select('Subcategoria oficial (descrição didática em português)','reference',S.meta.nistReferences.map(r=>[r[0],r[0]+' · '+r[3]]),p.reference||S.meta.nistReferences[0][0])}${field('Prática existente','practice',p.practice||'')}<div class="grid2">${select('Perfil atual','current',[0,1,2,3,4].map(n=>[n,n+' / 4']),p.current??0)}${select('Perfil-alvo','target',[0,1,2,3,4].map(n=>[n,n+' / 4']),p.target??0)}</div>${field('Evidências simuladas','evidence',p.evidence||'','textarea','','required minlength="5"')}${field('Lacuna identificada','gap',p.gap||'')}${field('Melhoria / ação priorizada','action',p.action||'')}<div class="grid2">${field('Responsável','owner',p.owner||'','text')}${field('Prazo','deadline',p.deadline||'','date')}</div>${d?reviewSummary(d):''}<button class="btn primary spaced" type="submit">Salvar avaliação</button></form>`)}
function reviewDocument(id){const d=S.documents.find(d=>d.id===id);if(!d)return;modal('Revisar documento · v'+d.version,`<pre class="text-sm">${e(JSON.stringify(d.data,null,2))}</pre><div class="row wrap spaced">${S.user.role==='admin'?btn('Usar rubrica manual','manual-document',`data-id="${id}"`):''}${btn('Ver avaliações','document-reviews',`data-id="${id}"`)}</div><div class="notice spaced">A avaliação do documento é registrada manualmente pelo administrador.</div>`)}
function exerciseAnswers(form,stage){const f=Object.fromEntries(new FormData(form));if(stage===0)return {fields:[0,1,2,3,4].map(i=>f['field'+i]||'')};if(stage<3)return {rating:Number(f.rating)||null,justification:f.justification||''};return {...f,score:Number(f.score)||null}}
async function saveDraft(form,silent=false){if(!form||!S)return;const r=S.risks.find(r=>r.id===form.dataset.id);if(!r||r.stage>=4)return;const answers=exerciseAnswers(form,r.stage),result=await request('/api/action',{method:'POST',body:JSON.stringify({action:'draft',riskId:r.id,stage:r.stage,answers})});const savedAt=new Date().toISOString();S.drafts[r.id]={stage:r.stage,answers,savedAt};if($('#draft-status'))$('#draft-status').textContent='Rascunho salvo em '+date(savedAt);if(!silent)toast(result.message)}
const tutorEnv=()=>({state:()=>S,action,refresh,render,modal,closeModal,toast,saveDraft,attempt:latestAttempt});
async function persistStudyProgress(kind,id,field,value){
  const hash=location.hash;
  const opened=new Set([...root.querySelectorAll('[data-answer-id][open]')].map(detail=>detail.dataset.answerId));
  const result=await action({action:'set-study-progress',kind,id,field,value},{redraw:false});
  if(typeof value==='boolean'&&['studied','favorite'].includes(field))toast(result?.message||'Progresso salvo.',false,{label:'Desfazer',run:()=>persistStudyProgress(kind,id,field,!value)});
  if(location.hash!==hash)return;
  render();
  for(const detail of root.querySelectorAll('[data-answer-id]'))if(opened.has(detail.dataset.answerId))detail.open=true;
  const control=[...root.querySelectorAll('[data-action="set-study-progress"],form[data-form="interview-reflection"]')]
    .find(item=>item.dataset.id===id&&(field==='reflection'?item.dataset.form==='interview-reflection':item.dataset.field===field));
  (field==='reflection'?control?.querySelector('select'):control)?.focus({preventScroll:true});
}
function toggleMobileMenu(open){
  if(!$('.sidebar'))return;
  $('.sidebar').classList.toggle('open',open);
  $('.workspace').inert=open;
  $('.mobile-menu').setAttribute('aria-expanded',String(open));
  $(open?'.sidebar-close':'.mobile-menu')?.focus();
}

async function handleClick(b){
 const d=b.dataset,id=d.id;
 if(demoMode&&!isDemoAction(d.action))return;
 const exportMenu=b.closest('.xlsx-menu[open]');
 if(exportMenu&&d.action!=='download-excel')exportMenu.open=false;
 const tourCommand={'tour-start':['tour-start'],'tour-quick':['quick'],'tour-lesson':['lesson'],'tour-chapter':['chapter',d.chapter]}[d.action];
 if(tourCommand){
   await tourWrites;
   if(demoMode){
     S=await request(stateUrl,{credentials:'omit'});
     S.tourProgress=loadDemoTourProgress();
     S.guidedLessonProgress=loadDemoLessonProgress();
   }else await refresh();
   await ensureTourContent();
   return tour.handle(...tourCommand);
 }
 if(d.action.startsWith('lesson-'))return lessonAction(b,tutorEnv());
 if(d.action.startsWith('tutor-'))return tutorAction(b,tutorEnv());
 switch(d.action){
 case 'skip-content':$('#main-content')?.focus();return;
 case 'open-portfolio-editor':{
  const editor=$('.portfolio-editor');
  if(editor){editor.open=true;editor.querySelector('input, textarea')?.focus()}
  return;
 }
 case 'set-study-progress':await persistStudyProgress(d.learningKind,id,d.field,d.value==='true');return;
 case 'next-interview':{
  if(interviewSession?.ownerId!==S.user.id||interviewSession.position>=interviewSession.order.length)return;
  interviewSession.position++;
  interviewSession.startedAt=Date.now();
  render();
  root.querySelector('[data-interview-question], [data-action="reset-interview"]')?.focus();
  return;
 }
 case 'reset-interview':interviewSession=null;render();root.querySelector('[data-form="interview-start"] select')?.focus();return;
case 'mobile':toggleMobileMenu(!$('.sidebar').classList.contains('open'));return;
 case 'collapse-nav':{const compact=document.body.classList.toggle('console-compact');b.setAttribute('aria-expanded',String(!compact));localStorage.setItem('techsecure-sidebar',compact?'compact':'full');return;}
 case 'theme':{const theme=globalThis.TechSecureTheme;if(theme)theme.set(theme.next());else{document.body.classList.toggle('theme-dark');try{localStorage.setItem('techsecure-theme',document.body.classList.contains('theme-dark')?'dark':'light')}catch{}}render(false);$('[data-action="theme"]')?.focus();return}
 case 'reload':await boot();return;
 case 'close':closeModal();return;
 case 'trace-risk':{
  // Diagrama de rastreabilidade: troca só o diagrama e guarda a escolha no endereço, sem recarregar a página.
  const box=$('[data-trace-diagram]');if(!box)return;
  box.dataset.traceDiagram=id;box.innerHTML=traceDiagram(S,id);
  document.querySelectorAll('[data-action="trace-risk"]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.id===id)));
  const query=new URLSearchParams(route.query);query.set('risco',id);window.history.replaceState?.(null,'','#/portfolio?'+query.toString());
  return;
 }
 case 'presentation-open':openPresentation(S,b,S.site??siteInfo);return;
 case 'head-more':toggleHeadActions(b);return;
 case 'tab':selectTab(b);return;
 case 'bottom-todo':if(route.name==='dashboard')focusTodo();else{focusTodoAfterRender=true;location.hash='#/dashboard'}return;
 case 'approve-trace-link':{
  // Vínculo sugerido do mapa de rastreabilidade: só é gravado depois da confirmação explícita.
  const suggestion=traceSuggestions(S,d.risk).find(item=>item.toType===d.type&&item.toId===id);
  if(!suggestion){toast('Este vínculo não está mais entre as sugestões.');render();return}
  modal('Aprovar vínculo sugerido',`<p>Vincular <strong>${e(d.risk)}</strong> a <strong>${e(id)}</strong>.</p>
    <p class="muted spaced">${e(suggestion.reason)}</p>
    <p class="notice spaced">O vínculo passa a valer no mapa de rastreabilidade e na ficha do risco${d.type==="audit-criterion"?", e o critério passa a contar entre os que avaliam o risco":""}. A aprovação fica no histórico do ${e(d.risk)}; os demais registros não mudam.</p>
    <div class="row spaced"><button type="button" class="btn primary" data-action="confirm-trace-link" data-risk="${e(d.risk)}" data-type="${e(d.type)}" data-id="${e(id)}">Aprovar vínculo</button>
    <button type="button" class="btn" data-action="close">Cancelar</button></div>`);
  return;
 }
 case 'confirm-trace-link':{closeModal();const link={riskId:d.risk,toType:d.type,toId:id};const result=await action({action:'approve-trace-link',...link});
  toast(result.message,false,{label:'Desfazer',run:()=>action({action:'revoke-trace-link',...link})});return;}
 case 'revoke-trace-link':
  // Revogação é um registro novo: a aprovação continua no histórico e o vínculo deixa de valer nas telas.
  modal('Revogar vínculo aprovado',`<p>Revogar o vínculo <strong>${e(d.risk)}</strong> → <strong>${e(id)}</strong>.</p>
    <p class="notice spaced">Nada é apagado: a revogação é registrada no histórico do ${e(d.risk)}, ao lado da aprovação, e o vínculo deixa de valer no mapa, na ficha do risco e no site público gerado depois. A sugestão volta a aparecer e pode ser aprovada de novo.</p>
    <div class="row spaced"><button type="button" class="btn primary" data-action="confirm-revoke-trace-link" data-risk="${e(d.risk)}" data-type="${e(d.type)}" data-id="${e(id)}">Revogar vínculo</button>
    <button type="button" class="btn" data-action="close">Cancelar</button></div>`);
  return;
 case 'confirm-revoke-trace-link':{closeModal();const link={riskId:d.risk,toType:d.type,toId:id};const result=await action({action:'revoke-trace-link',...link});
  toast(result.message,false,{label:'Desfazer',run:()=>action({action:'approve-trace-link',...link})});return;}
 case 'draft':clearTimeout(saveTimer);await saveDraft($('form[data-form="exercise"]'));return;
 case 'manual':{const a=S.attempts.find(a=>a.id===id);manualModal(a);return}
 case 'advance':{const r=S.risks.find(r=>r.id===id);clearTimeout(saveTimer);await action({action:'advance',riskId:id,attemptId:d.attempt,revision:r.revision});window.scrollTo(0,0);return}
 case 'retry':{const r=S.risks.find(r=>r.id===id);await action({action:'retry',riskId:id,stage:Number(d.stage),revision:r.revision});return}
 case 'attempt':{const a=S.attempts.find(a=>a.id===id);modal(`${a.riskId} · ${S.meta.stages[a.stage]}`,`<p class="muted tiny">Tentativa de ${date(a.createdAt)} · Critério v${a.criteria.criteria.version}</p><h3 class="spaced">Respostas enviadas</h3><div class="spaced">${answerDisplay(a)}</div><h3 class="spaced">Todas as avaliações desta tentativa</h3>${S.evaluations.filter(ev=>ev.attemptId===id).map(ev=>`<div class="spaced">${feedback(ev)}</div>`).join('')||'<p class="muted text-sm spaced">Aguardando avaliação.</p>'}`,true);return}
 case 'edit-risk':editRisk(S.risks.find(r=>r.id===id));return;
case 'assess-residual':assessResidual(S.risks.find(r=>r.id===id));return;
 case 'risk-history-more':await loadRiskHistory(true);return;
 case 'risk-history-retry':await loadRiskHistory(riskHistoryView?.retryAppend);return;
 case 'edit-plan':editPlan(id,d.risk);return;
case 'edit-policy-section':editPolicySection(id);return;
 case 'compare-policy-versions':comparePolicyVersions(id);return;
 case 'policy-history':policyHistory();return;
 case 'view-policy-version':viewPolicyVersion(id,d.version);return;
case 'edit-audit-plan':openAuditForm('audit-plan',id);return;
 case 'edit-audit-criterion':openAuditForm('audit-criterion',id);return;
 case 'edit-audit-action':openAuditForm('action',id);return;
 case 'register-audit-evidence':openAuditForm('evidence',id);return;
 case 'register-audit-closure':openAuditForm('closure',id);return;
 case 'create-audit-finding':openAuditForm('finding',id);return;
 case 'audit-history-more':await loadAuditHistory(true);return;
 case 'audit-history-retry':await loadAuditHistory(auditHistoryView?.retryMore);return;
 case 'edit-audit':editAudit(id);return;
 case 'reassess-nist-practice':openNistForm('practice',id);return;
 case 'edit-nist-action':openNistForm('action',id);return;
 case 'edit-nist':editNist(id);return;
 case 'open-export':{
  const view=collectExportView(root,route);
  modal('Exportar dados do GRC',exportForm(d.kind,d.format,exportsByKind,view,select,exportPrivacyNote));
  modalContext={view,source:names[route.name]??'Tela atual'};
  return;
 }
 case 'toggle-about':{
  // Abre ou recolhe a faixa sem redesenhar a tela; a escolha vale para a sessão.
  const panel=root.querySelector('[data-project-about="'+d.project+'"]');
  if(!panel)return;
  const open=panel.hidden;
  panel.hidden=!open;
  setAboutOpen(d.project,open);
  for(const control of root.querySelectorAll('[data-action="toggle-about"][data-project="'+d.project+'"]'))control.setAttribute('aria-expanded',String(open));
  // No Projeto 1, "Sobre este projeto" fica no menu "Mais": o menu fecha e, ao recolher, o foco volta ao botão dele.
  const menu=b.closest('details.head-menu');
  if(menu)menu.open=false;
  const title=panel.querySelector('h2');
  if(open){title?.setAttribute('tabindex','-1');title?.focus()}
  else{
    const toggle=root.querySelector('.page-head [data-action="toggle-about"]');
    const closed=toggle?.closest('details:not([open])');
    (closed?closed.querySelector('summary'):toggle)?.focus();
  }
  return;
 }
 case 'export-csv':{
  const table=root.querySelector('[data-grid-command="csv"]');
  if(table)table.click();else toast('Esta tela não tem tabela com registros para exportar em CSV.',true);
  return;
 }
 case 'download-excel':{
  const view=d.scope==='view'?captureExcelView():null;
  const menu=b.closest('.xlsx-menu');
  if(menu){menu.open=false;menu.querySelector('summary')?.focus()}
  await downloadExcel(d.kind,view);
  return;
 }
 case 'download-dashboard-chart':{
  const clean=shareableCell(S,await exportReference());
  const csv=dashboardChartCsv(b,clean);
  if(csv)download(new Blob([csv.content],{type:'text/csv;charset=utf-8'}),csv.name);
  return;
 }
 case 'dashboard-action-day':{
  const view=renderDashboardActionDay(S,id);
  if(view)modal(view.title,view.html);
  return;
 }
 case 'editable':{
  const {buildReport}=await loadExportEngine();
  const report=buildReport(await exportData(),d.kind||'portfolio');
  const text=reportText(report,exportPrivacyNote);
  download(new Blob([text],{type:'text/plain;charset=utf-8'}),`TechSecure_${d.kind||'portfolio'}_Editavel.txt`);return;
 }
 case 'json':{
  const data=await exportData();
  const json={format:'techsecure-grc-v2',simulation:simulationNotice,...data};
  download(new Blob([JSON.stringify(json,null,2)],{type:'application/json'}),'TechSecure_Dados_GRC.json');return;
 }
 case 'preview-report':{
  const {buildReport}=await loadExportEngine();
  const report=buildReport(await exportData(),d.kind||'portfolio');
  const preview=[exportPrivacyNote,'',...reportLines(report)];
  modal('Prévia do portfólio · simulação educacional',`<pre class="text-sm">${e(preview.join('\n'))}</pre>`,true);return;
 }
 case 'more-changes':await loadMoreChanges();return;
 case 'change':{const c=await request('/api/changes/'+encodeURIComponent(id));modal(c.entity+' · '+c.action,`<p class="muted tiny">${date(c.createdAt)}</p>${renderChangeDiff(c)}`,true);return}
 case 'scenario':{const r=S.risks.find(r=>r.id===id);modal('Configurar cenário de treinamento',`<form data-form="scenario" data-id="${id}"><p class="notice" style="margin-bottom:20px">Tema sugerido: ${e(r.suggestion||r.name)}. O exercício continuará pendente até a realização das etapas.</p>${field('Tema / nome','name',r.name==='A definir'?'':r.name,'text','','required minlength="3"')}${field('Cenário completo','scenario',r.scenario||'','textarea','Informe os ativos, fatos confirmados, contexto e consequências possíveis. Não preencha as respostas do participante.','required minlength="40" style="min-height:240px"')}<button class="btn primary" type="submit">Salvar cenário</button></form>`);return}
 case 'version':{const v=S.versions.find(v=>v.id===id);modal('Versão histórica '+v.version,`<p class="muted tiny">${date(v.createdAt)} · Registro preservado.</p><pre class="text-sm">${e(JSON.stringify(v.data,null,2))}</pre>`);return}
 case 'review-document':reviewDocument(id);return;
 case 'manual-document':{const doc=S.documents.find(d=>d.id===id);manualModal(null,null,doc);return}
 case 'document-reviews':{const doc=S.documents.find(d=>d.id===id);const reviews=S.reviews.filter(r=>r.documentId===id);modal('Avaliações do documento',reviews.length?reviews.slice().reverse().map(r=>`<div class="spaced"><h3>Versão ${r.version}${r.version===doc.version?' · Atual':' · Histórica'}</h3>${feedback(r)}</div>`).join(''):empty('Nenhuma avaliação registrada.'),true);return}
 case 'new-user':modal('Adicionar usuário',`<form data-form="new-user">${field('Nome completo','name','','text','','required')}${field('Login','username','','text','','required minlength="3" autocomplete="off"')}${field('Senha inicial','password','','password','','required minlength="10" maxlength="256" autocomplete="new-password"')}${select('Perfil','role',[['student','Participante'],['admin','Administrador']],'student')}<button class="btn primary" type="submit">Criar usuário</button></form>`);return;
 case 'admin-document-review':{const d=await request('/api/review-document?id='+encodeURIComponent(id));manualModal(null,d.ownerId,d);return}
 case 'admin-review':{const r=await request('/api/review?id='+encodeURIComponent(id));manualModal({id:r.id,riskId:r.risk_id,stage:r.stage,answers:r.answers,criteria:r.criteria},r.owner_id);return}
 case 'backup':await action({action:'backup'},{redraw:false});return;
 case 'publish':await action({action:'publish-portfolio'});return;
 case 'unpublish':await action({action:'unpublish-portfolio'});return;
 case 'logout':await request('/api/logout',{method:'POST',body:'{}'});S=null;closeModal();await boot();return;
 }}
const pendingClicks=new WeakSet();
document.addEventListener('click',async event=>{
  // O menu Exportar fecha ao clicar fora dele ou num dos seus links de download.
  for(const menu of document.querySelectorAll?.('.xlsx-menu[open]')??[])if(!menu.contains(event.target)||event.target.closest('a[href]'))menu.open=false;
  // Abas internas do Projeto 1 (Matriz, Riscos, Critério): rolam até a seção desta página sem trocar a rota.
  const section=event.target.closest?.('a[data-scroll-to]');
  if(section&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
    const target=document.getElementById(section.dataset.scrollTo);
    if(target){event.preventDefault();scrollToSection(target);return}
  }
  const b=event.target.closest('[data-action]');
  if(!b)return;
  if(b.tagName!=='A')event.preventDefault();
  if(b.disabled||pendingClicks.has(b))return;
  pendingClicks.add(b);
  try{await handleClick(b)}catch(err){toast(err.message,true)}finally{pendingClicks.delete(b)}
});
document.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches?.('[data-policy-compare-section]')){comparePolicyVersions(input.value);return}
  const matrixFilter=input.dataset?.matrixFilter;
  if(matrixFilterKeys.includes(matrixFilter)){
    const query=new URLSearchParams(route.query);
    if(input.value)query.set(matrixFilter,input.value);else query.delete(matrixFilter);
    matrixFilterFocus=matrixFilter;
    location.hash=matrixHref(route.name,query);
    return;
  }
  if(input.matches('[data-export-kind]')){
    const format=input.form.elements.format;
    const editable=Array.from(format.options).find(option=>option.value==='docx');
    editable.hidden=editable.disabled=input.value!=='policy';
    if(editable.disabled&&format.value==='docx')format.value='pdf';
    return;
  }
  if(!input.matches('[data-nist-function]'))return;
  const category=input.form.elements.category;
  for(const option of category.options)option.hidden=option.disabled=Boolean(input.value&&option.value&&option.dataset.function!==input.value);
  if(category.selectedOptions[0]?.disabled)category.value='';
});
document.addEventListener('submit',async event=>{const form=event.target;if(!form.dataset.form)return;event.preventDefault();if(demoMode&&!isDemoForm(form.dataset.form))return;const button=form.querySelector('button[type="submit"]');if(button?.disabled)return;if(button)button.disabled=true;const f=Object.fromEntries(new FormData(form));try{switch(form.dataset.form){
 case 'tutor-chat':case 'tutor-import-reply':case 'tutor-import-evaluation':await tutorSubmit(form,tutorEnv());break;
 case 'setup':case 'login':await request('/api/'+form.dataset.form,{method:'POST',body:JSON.stringify(f)});window.history.replaceState(null,'',location.pathname+'#/dashboard');await boot();break;
 case 'export-file':{
  if(!Object.hasOwn(exportsByKind,f.kind)||!['pdf','xlsx','docx'].includes(f.format)||(f.format==='docx'&&f.kind!=='policy'))
    throw new Error('Selecione um conteúdo e formato disponíveis.');
  const current=f.scope==='view';
  if(f.format==='xlsx'){
    await downloadExcel(f.kind,current?captureExcelView():null);
    closeModal();
    break;
  }
  const label=button?.textContent;if(button)button.textContent='Preparando…';
  let engine,data;
  try{[engine,data]=await Promise.all([loadExportEngine(),exportData({selection:current?modalContext?.view:{},scope:current?`Visão atual · ${modalContext?.source??'Tela atual'}`:'Todos os registros'})])}
  finally{if(button)button.textContent=label}
  const file=f.format==='pdf'?engine.reportPdfBlob(data,f.kind):engine.policyDocxBlob(data);
  download(file,exportFilename(f.kind,f.format,data));closeModal();toast('Arquivo gerado.');break;
 }
 case 'study-filters':{
  const filters=new URLSearchParams();
  if(f.q.trim())filters.set('q',f.q.trim());
  if(f.categoria)filters.set('categoria',f.categoria);
  location.hash='#/estudos'+(filters.size?'?'+filters:'');break;
 }
 case 'interview-filters':location.hash=interviewHref(form.dataset.mode,f.categoria);break;
 case 'interview-start':{
  const started=startInterviewSession(S,f.categoria,Boolean(f.tempo));
  if(!started.order.length){toast('Nenhuma pergunta nesta categoria.',true);break;}
  interviewSession=started;
  const path=interviewHref('simulada',f.categoria);
  if(location.hash!==path)location.hash=path;
  else {render();root.querySelector('[data-interview-question]')?.focus();}
  break;
 }
 case 'interview-reflection':await persistStudyProgress('interview',form.dataset.id,'reflection',f.reflection||null);break;
 case 'exercise':{clearTimeout(saveTimer);const r=S.risks.find(r=>r.id===form.dataset.id);await action({action:'submit',riskId:r.id,stage:r.stage,revision:r.revision,answers:exerciseAnswers(form,r.stage)});document.querySelector('#evaluation-card')?.scrollIntoView({behavior:'smooth',block:'start'});break}
 case 'manual':{const c=modalContext,rules=c.document?S.meta.docRubric:rubric(c.attempt.stage);const ev={criteria:rules.map((r,i)=>({status:f['status'+i],strengths:f['strengths'+i],errors:f['errors'+i],improvements:f['improvements'+i],suggestion:f['suggestion'+i]})),concept:f.concept};if(c.document)await action({action:'review-document',ownerId:c.ownerId,documentId:c.document.id,evaluation:ev});else await action({action:'manual-evaluation',ownerId:c.ownerId,attemptId:c.attempt.id,evaluation:ev});closeModal();break}
case 'risk':{
  for(const key of ['probability','impact'])f[key]=f[key]===''?null:Number(f[key]);
  const id=form.dataset.id||undefined;
  const result=await action({action:'save-risk',id,revision:id?Number(form.dataset.revision):undefined,data:f});
  closeModal();location.hash='#/risk/'+encodeURIComponent(result.id);break;
 }
 case 'risk-residual':{
  const data={...f,probability:Number(f.probability),impact:Number(f.impact)};
  await action({action:'assess-risk-residual',id:form.dataset.id,revision:Number(form.dataset.revision),data});
  closeModal();root.querySelector?.('[data-action="assess-residual"]')?.focus();break;
 }
 case 'plan':await action({action:'save-plan',id:form.dataset.id||undefined,data:f});closeModal();break;
 case 'scenario':{const r=S.risks.find(r=>r.id===form.dataset.id);await action({action:'scenario',riskId:r.id,revision:r.revision,name:f.name,scenario:f.scenario});closeModal();break}
case 'policy-section':{
  const sectionId=form.dataset.id;
  await action({action:'save-policy-section',data:{sectionId,content:f.content,origin:f.origin},expectedVersion:Number(form.dataset.version)},{redraw:false});
  closeModal();
  window.history.replaceState(null,'',policySectionHref(sectionId));
  render();
  root.querySelector(`[data-action="edit-policy-section"][data-id="${sectionId}"]`)?.focus({preventScroll:true});
  break;
 }
 case 'policy-compare':{
  const section=policyComparisonState(S,form.dataset.id);
  const before=section?.versions.find(version=>version.id===f.before);
  const after=section?.versions.find(version=>version.id===f.after);
  $('#policy-comparison').innerHTML=comparisonContent(before,after);
  break;
 }
case 'audit-record':{
  if(f.durationBusinessDays!==undefined)f.durationBusinessDays=Number(f.durationBusinessDays);
  if(f.deadlineDays!==undefined)f.deadlineDays=Number(f.deadlineDays);
  await action({action:'save-audit-record',type:form.dataset.type,id:form.dataset.id,revision:Number(form.dataset.revision),data:f});
  closeModal();break;
 }
 case 'audit-evidence':{
  const file=await auditAttachment(f.attachment);
  await action({action:'save-audit-evidence',criterionId:f.criterionId,kind:f.kind,title:f.title,description:f.description,file});
  closeModal();break;
 }
 case 'audit-finding':{
  const result=await action({action:'create-audit-finding',...f,deadlineDays:Number(f.deadlineDays)},{redraw:false});
  closeModal();location.hash='#/audit/'+encodeURIComponent(result.id);break;
 }
 case 'nist-filters':{
  const query=new URLSearchParams();
  if(f.function)query.set('function',f.function);
  if(f.category)query.set('category',f.category);
  const href=query.size?`#/nist?${query}`:'#/nist';
  if(location.hash!==href){
    window.history.pushState(null,'',href);
    render();
    root.querySelector('[data-nist-function]')?.focus({preventScroll:true});
  }
  break;
 }
 case 'nist-practice':case 'nist-action':{
  const practice=form.dataset.form==='nist-practice';
  if(practice){for(const key of ['current','target'])f[key]=f[key]===''?null:Number(f[key]);}
  else f.deadlineDays=Number(f.deadlineDays);
  await action({action:practice?'save-nist-assessment':'save-nist-action',id:form.dataset.id,revision:Number(form.dataset.revision),data:f});
  closeModal();
  root.querySelector(practice?'[data-action="reassess-nist-practice"]':'[data-action="edit-nist-action"]')?.focus();break;
 }
 case 'audit-plan':case 'audit':case 'nist':case 'portfolio':{const kind=form.dataset.form;if(kind==='nist'){f.current=Number(f.current);f.target=Number(f.target)}await action({action:'save-document',kind,id:form.dataset.id||undefined,expectedVersion:kind==='portfolio'?Number(form.dataset.version):S.documents.find(d=>d.id===form.dataset.id)?.version,data:f});if(kind==='audit'||kind==='nist')closeModal();break}
 case 'profile':await action({action:'settings',revision:S.settings.revision,profile:f});break;
 case 'criteria':await action({action:'settings',revision:S.settings.revision,criteria:{low:Number(f.low),moderate:Number(f.moderate),high:Number(f.high)}});break;
 case 'new-user':await action({action:'create-user',data:f});closeModal();break;
 case 'password':await action({action:'change-password',currentPassword:f.currentPassword,newPassword:f.newPassword});form.reset();break;
 }}catch(err){if(form.dataset.form==='login'||form.dataset.form==='setup')form.querySelector('.auth-error').textContent=err.message;else toast(err.message,true)}finally{if(button)button.disabled=false}});
document.addEventListener('input',event=>{const form=event.target.closest('form');if(form?.dataset.form==='exercise'){updateLessonProgress(form);clearTimeout(saveTimer);$('#draft-status').textContent='Alterações ainda não salvas…';saveTimer=setTimeout(()=>saveDraft(form,true).catch(err=>toast(err.message,true)),1100)}if(form?.dataset.form==='risk'){const p=form.elements.probability.value,i=form.elements.impact.value;const l=level(p?Number(p):null,i?Number(i):null,S.settings.criteria);$('#risk-calculation').textContent=l.score?`Nível atual: ${p} × ${i} = ${l.score}/25 — ${l.label}`:'Avaliação corporativa pendente.'}if(form?.dataset.form==='risk-residual'){
  const p=form.elements.probability.value,i=form.elements.impact.value;
  const result=level(p?Number(p):null,i?Number(i):null,S.settings.criteria);
  $('#residual-calculation').textContent=result.score?`Estimativa manual: ${p} × ${i} = ${result.score}/25 · ${result.label}`:'Informe os dois fatores residuais para visualizar o cálculo.';
 }
});
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented)return;
  if(event.key==='Escape'){
    const menu=event.target.closest?.('.xlsx-menu[open]');
    if(menu){menu.open=false;menu.querySelector('summary')?.focus();return}
    closeModal();
    if($('.sidebar')?.classList.contains('open'))toggleMobileMenu(false);
  }
  if(event.key==='Tab'&&$('#modal-root').children.length){
    const nodes=[...$('#modal-root').querySelectorAll('button,a[href],input,select,textarea,summary')]
      .filter(node=>!node.disabled&&node.tabIndex>=0&&node.getClientRects().length);
    const first=nodes[0],last=nodes.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
  }
});
window.addEventListener('hashchange',()=>{
  const current=readRoute();
  const insideMatrix=matrixRoutes.has(current.name)&&current.name===route?.name;
  // Quem chega à matriz vindo de outra tela vê os filtros no padrão (abertos se o endereço trouxer filtro).
  if(!insideMatrix)rememberMatrixFilters(null);
  const scroll=window.scrollY;
  clearTimeout(saveTimer);
  closeModal();
  tour.routeChanged(location.hash);
  if(!S)return;
  const paint=()=>{
    render();
    window.scrollTo(0,insideMatrix?scroll:0);
    if(matrixFilterFocus){
      root.querySelector('[data-matrix-filter="'+matrixFilterFocus+'"]')?.focus({preventScroll:true});
      matrixFilterFocus=null;
    }else if(!insideMatrix)$('#main-content')?.focus({preventScroll:true});
    if(focusTodoAfterRender){focusTodoAfterRender=false;focusTodo()}
  };
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if(document.startViewTransition&&!calm&&!tour.active&&!insideMatrix){
    // Uma navegação rápida interrompe a transição anterior; a tela é desenhada do mesmo jeito, só sem a animação.
    // Um erro ao desenhar continua aparecendo (updateCallbackDone não é silenciado).
    const transition=document.startViewTransition(paint);
    transition.ready?.catch?.(()=>{});transition.finished?.catch?.(()=>{});
  }
  else paint();
});
window.matchMedia?.('(max-width: 700px)').addEventListener('change',event=>{
  if(!event.matches&&$('.sidebar')?.classList.contains('open'))toggleMobileMenu(false);
});
// O tema é aplicado pelo theme-init.js antes da primeira pintura; aqui só a preferência da barra lateral.
try{if(localStorage.getItem('techsecure-sidebar')==='compact')document.body.classList.add('console-compact')}catch{}
// Tema automático: quando o sistema troca de claro para escuro (ou o contrário), o botão e a tela acompanham.
document.addEventListener?.('techsecure-theme',()=>{if(S)render(false)});
// Ao cruzar a largura do celular, a tela é montada de novo com o cabeçalho e os cartões certos.
globalThis.matchMedia?.(narrowQuery)?.addEventListener?.('change',()=>{if(S)render(false)});
await boot();

function project1Report(){const d=S.documents.find(d=>d.kind==='project1-final');return heading('PORTFÓLIO · SIMULAÇÃO EDUCACIONAL','Relatório final — Projeto 1',d?'Conclusão educacional confirmada em 18/11/2026.':'Consolidação histórica do Projeto 1.',projectExportButtons('project1')+btn('Editável (TXT)','editable','data-kind="project1"'))+(d?'<section class="card"><div class="card-body"><p class="notice">Fonte: '+e(d.data.source)+'. Fotografia da conclusão educacional; alterações posteriores na matriz são consultadas em Riscos corporativos.</p><article class="lesson-rich report-rich spaced">'+renderMarkdownSafe(d.data.content)+'</article></div></section>':empty('Relatório final ainda não incorporado.','A matriz e as fichas mostram os registros disponíveis do Projeto 1.','<a class="btn small" href="#/matriz">Abrir matriz</a>'))}
