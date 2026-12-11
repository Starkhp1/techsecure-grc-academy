import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,mkdtempSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../src/store.mjs';
import {createUser} from '../src/auth.mjs';
import {Academy} from '../src/service.mjs';
import {STAGES,FIELDS,policySections,nistFunctions,nistReferences,docRubric} from '../src/domain.mjs';
import {level,assessment} from '../web/exports.js';
import {renderMarkdownSafe} from '../web/rich-text.js';
import {tutorPanel,tutorHistoryPanel} from '../web/tutor.js';
import {renderLesson,lessonAction,updateLessonProgress} from '../web/lesson.js';
import {renderRiskMatrix,renderRiskDistribution,renderNistRadar,renderNistBars} from '../web/charts.js';
import {rememberMatrixFilters} from '../web/risk-matrix.js';
import {matrixFilterKeys,matrixFilterOptions,matrixHref,matrixMode,matrixReturnHref,matrixRiskRows,matrixRoutes,matrixSelection} from '../web/risk-matrix-view.js';
import {infoTipAttributes,renderInteractionRecord} from '../web/interactions.js';
import {contextualTerm,gridRows,gridTypes,renderWorkspaceGrid} from '../web/grid-views.js';
import {readTourCatalog} from '../src/tour-state.mjs';
import {readGuidedLesson} from '../src/guided-lesson-state.mjs';
import {renderRiskDetails,renderResidualRisk,renderRiskReference,renderRiskAttachments,renderRiskChanges,renderRiskMethodology,renderCriticalSystems,riskProjectIndicators} from '../web/risk-project.js';
import {renderRiskRelations} from '../web/risk-relations.js';
import {changeEntities,groupChanges} from '../web/change-groups.js';
import {policyComparisonState,policyOrigins,policyVersionContexts,policySectionState,renderPolicyView,renderStoredPolicyVersion} from '../web/policy-view.js';
import {renderPolicyDiff} from '../web/policy-diff.js';
import {renderChangeDiff} from '../web/change-diff.js';
import {renderAuditForm,renderAuditHistory,renderAuditMetrics,renderAuditProject} from '../web/audit-project.js';
import {renderNistForm,renderNistMetrics,renderNistProject} from '../web/nist-project.js';
import {renderDashboard,renderPortfolioProgress,renderProjectCards,todoItems} from '../web/dashboard.js';
import {renderSidebarMenu} from '../web/navigation.js';
import {mountInterviewClock,renderInterviews} from '../web/interviews.js';
import {renderPortfolio} from '../web/portfolio.js';
import {renderReadingProgress,renderStudyCenter,renderStudySchedule} from '../web/study.js';
import {deliverableLinks,exportButton,projectExportButtons} from '../web/export-ui.js';
import {aboutKind,renderProjectAbout,setAboutOpen} from '../web/project-about.js';
import {renderHome} from '../web/home.js';
import {exportsByKind,simulationNotice} from '../web/export-data.js';
import {exportPrivacyNote} from '../web/export-privacy.js';
import {demoHome,isDemoRoute} from '../web/demo.js';
import {createGuidedTour} from '../web/tour.js';
import {nistFunctionLabel} from '../web/nist-labels.js';
import {displayDay,plural} from '../web/text-format.js';
import {deadlineState} from '../web/plan-deadlines.js';
import {renderCoherenceNotes} from '../web/coherence-notes.js';
import {canonicalResponsible,responsibleOptions} from '../src/responsible-names.mjs';
import {traceSuggestions} from '../src/trace-links.mjs';
import {renderRelatedActions} from '../web/related-actions.js';
import {projectOfRoute} from '../src/study-links.mjs';
import {traceDiagram} from '../web/trace-diagram.js';
import {openPresentation} from '../web/presentation.js';
import {activateTab,adaptLayout,bottomNav,emptyState,narrowQuery,pageHeader,projectHeader,skeleton,tabKeydown,toggleHeadActions} from '../web/components.js';
import {demoState} from '../src/demo-state.mjs';
// Corpo da página sem o menu Exportar do cabeçalho e sem a faixa "Sobre este projeto", que reúnem as exportações.
const pageBody=html=>html.replace(/<details class="xlsx-menu export-menu">[\s\S]*?<\/details>/g,'').replace(/<section class="card project-about"[\s\S]*?<\/section>/g,'').replace(/<button[^>]*data-action="toggle-about"[\s\S]*?<\/button>/g,'');
function uiFixture(options={importReport:false}){const dir=mkdtempSync(path.join(tmpdir(),'academy-ui-')),store=new Store(dir,options),user=createUser(store,{name:'Pedro QA',username:'qa-ui',password:'SenhaQA12345!'},true),academy=new Academy(store);const state={...academy.state(user),tourSteps:readTourCatalog(store).tourSteps,guidedLesson:readGuidedLesson(store),meta:{stages:STAGES,fields:FIELDS,policySections,nistFunctions,nistReferences,docRubric}};const app={innerHTML:''},toast={className:''},modal={innerHTML:'',children:[],querySelector(){return null}};const document={querySelector(selector){return {'#app':app,'#toast':toast,'#modal-root':modal}[selector]||null},addEventListener(){},body:{classList:{contains(){return false},add(){},remove(){}},style:{}},title:''};const location={hash:'#/exercise/R-07'};const window={addEventListener(){},scrollTo(){},history:{pushState(_state,_title,hash){location.hash=hash},replaceState(_state,_title,hash){location.hash=hash}}};const context=vm.createContext({document,window,location,URLSearchParams,localStorage:{getItem(){return null}},setTimeout,clearTimeout,console,nistFunctionLabel,displayDay,plural,deadlineState,renderCoherenceNotes,canonicalResponsible,responsibleOptions,traceSuggestions,renderRelatedActions,projectOfRoute,traceDiagram,openPresentation,activateTab,adaptLayout,bottomNav,emptyState,narrowQuery,pageHeader,projectHeader,skeleton,tabKeydown,toggleHeadActions,todoItems,demoMode:false,publicMode:false,stateUrl:'/demo/api/state',tourContentUrl:'/demo/api/tour-content',downloadLinks:()=>'',usePublicDownloads(){},createGuidedTour,isDemoRoute,simulationNotice,exportPrivacyNote,exportsByKind,exportButton,projectExportButtons,deliverableLinks,aboutKind,setAboutOpen,renderProjectAbout,renderHome,demoHome,siteInfo:{},renderSidebarMenu,mountInterviewClock,renderInterviews,renderPortfolio,renderReadingProgress,renderStudyCenter,renderStudySchedule,renderDashboard,renderPortfolioProgress,renderProjectCards,renderNistForm,renderNistMetrics,renderNistProject,renderAuditForm,renderAuditHistory,renderAuditMetrics,renderAuditProject,installPolicyView:()=>()=>{},policyComparisonState,policyOrigins,policyVersionContexts,policySectionState,renderPolicyView,renderStoredPolicyVersion,renderPolicyDiff,renderChangeDiff,renderRiskDetails,renderResidualRisk,renderRiskReference,renderRiskAttachments,renderRiskChanges,renderRiskMethodology,renderCriticalSystems,riskProjectIndicators,renderRiskRelations,initDataGrids(){},fitDataGrids(){},explainTerms(){return 0},installIdDisplay(){},changeEntities,groupChanges,installInteractions(){},installRiskMatrixInteractions:()=>()=>false,rememberMatrixFilters,matrixFilterKeys,matrixFilterOptions,matrixHref,matrixMode,matrixReturnHref,matrixRiskRows,matrixRoutes,matrixSelection,renderRiskMatrix,renderRiskDistribution,renderNistRadar,renderNistBars,infoTipAttributes,renderInteractionRecord,contextualTerm,gridRows,gridTypes,renderWorkspaceGrid,level,assessment,renderMarkdownSafe,tutorPanel,tutorHistoryPanel,renderLesson,lessonAction,updateLessonProgress});let source=readFileSync(new URL('../web/app.js',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'').replace(/^await boot\(\);/gm,'');source+='\nglobalThis.testUI={tour:(command,choice)=>{tour.handle(command,choice);return root.innerHTML},setState:s=>S=s,render:hash=>{location.hash=hash;render();return root.innerHTML},auth:setup=>{authPage(setup);return root.innerHTML},manual:a=>{manualModal(a);return document.querySelector("#modal-root").innerHTML},residual:r=>{assessResidual(r);return document.querySelector("#modal-root").innerHTML},policyEdit:id=>{editPolicySection(id);return document.querySelector("#modal-root").innerHTML},policyCompare:id=>{comparePolicyVersions(id);return document.querySelector("#modal-root").innerHTML},exerciseAnswers};';vm.runInContext(source,context);context.testUI.setState(state);return {store,context,state}}

test('A auditoria abre plano, checklist completo, evidências, constatações, ações e relatório',()=>{
 const {store,context}=uiFixture();
 try{
  const overview=context.testUI.render('#/audit');
  assert.match(overview,/18,18%/);
  assert.match(overview,/2 conformes de 11 critérios avaliados/);
  assert.match(overview,/não representa certificação ISO 27001/);
  const plan=context.testUI.render('#/audit?view=plano');
  assert.match(plan,/Planejamento da auditoria/);
  assert.match(plan,/5 dias úteis/);
  assert.match(plan,/Critérios acordados para a simulação/);
  const criterion=context.testUI.render('#/audit/AUD-04');
  for(const text of ['Referência normativa','Critério aplicável','Pergunta de auditoria','Evidência esperada','Evidência apresentada','Observações','Riscos associados','Responsável no checklist','Ação corretiva','Prazo da ação','Status da ação','Evidência de encerramento']){
   assert.ok(criterion.includes(text),text);
  }
  assert.match(criterion,/#\/audit\/AC-AUD-04/);
  assert.match(context.testUI.render('#/audit/AUD-12'),/Não avaliado/);
  assert.match(context.testUI.render('#/audit?view=evidencias'),/Cadastrar evidência/);
  for(const [route,title] of [['NC-01','Ausência de MFA'],['NC-02','Contas de ex-funcionários ativas'],['NC-03','Ausência de testes de restauração'],['CONST-AUD-09','Requisitos contratuais insuficientes']]){
   const detail=context.testUI.render('#/audit/'+route);
   assert.ok(detail.includes(title),title);
   assert.match(detail,/Evidência da constatação/);
   assert.match(detail,/Dado hipotético da simulação/);
  }
  const action=context.testUI.render('#/audit/AC-AUD-04');
  assert.match(action,/Responsável/);
  assert.match(action,/30 dias/);
  assert.match(action,/Pendente/);
  assert.match(action,/Cadastrar evidência de encerramento/);
  const report=context.testUI.render('#/audit?view=relatorio');
  assert.equal((report.match(/data-audit-report-section=/g)||[]).length,11);
  assert.match(report,/18,18%/);
  assert.match(report,/#\/audit\/NC-01/);
  assert.doesNotMatch(pageBody(report),/data-kind="audit".*(?:Excel|PDF)/);
  assert.match(context.testUI.render('#/audit?view=historico'),/Histórico de alterações/);
 }finally{store.close()}
});
test('Projeto 1 abre a matriz, filtra riscos e separa hipótese de avaliação manual na ficha',()=>{
 const {store,context,state}=uiFixture({importReport:true});
 try{
  const matrix=context.testUI.render('#/matriz?p=4&i=5');
  assert.equal((matrix.match(/class="grc-matrix-link"/g)||[]).length,25);
  assert.match(matrix,/#\/matriz\?p=4&amp;i=5/);
  assert.match(matrix,/data-grid-row="R-02"/);
  assert.doesNotMatch(matrix,/data-grid-row="R-03"/);
  const r=state.risks.find(risk=>risk.id==='R-02');
  r.probabilityResidual=2;r.impactResidual=5;
  // MODERNIZAÇÃO 2.2: o estado só tem resumos; a ficha mostra o esqueleto e lê o histórico da rota paginada.
  const event={id:'c1',entity:r.id,action:'Edição na planilha',createdAt:new Date().toISOString(),
    before:{field:'probability',value:3},after:{field:'probability',value:4,origin:'Edição na planilha'}};
  state.changes.unshift({id:event.id,entity:event.entity,action:event.action,createdAt:event.createdAt});
  const sheet=context.testUI.render('#/risk/R-02');
  assert.match(sheet,/Carregando alterações…/);
  const page=renderRiskChanges({id:r.id,state,changes:[event],nextCursor:null,loading:false,error:null});
  assert.match(sheet,/Não avaliado manualmente/);
  assert.match(sheet,/Registro didático anterior/);
  assert.match(sheet,/H-02/);
  assert.match(sheet,/Histórico de alterações/);
  assert.match(page,/Valor anterior/);
  assert.match(page,/Edição na planilha/);
  for(const id of ['policy~PSI-06','audit~AUD-04','nist~PR-01','action~AN-MFA']){
   assert.ok(sheet.includes('#/registros/'+id));
  }
  const form=context.testUI.residual(r);
  assert.match(form,/data-form="risk-residual"/);
  assert.match(form,/name="probability" required/);
  assert.match(form,/name="controls" required/);
  assert.match(form,/name="rationale" required/);
  r.residualAssessment={probability:2,impact:3,score:6,classification:'Moderado',controls:'MFA',rationale:'Teste local simulado.'};
  r.legacyResidualAssessment={probability:2,impact:5,rationale:'Hipótese H-02'};
  const updated=context.testUI.render('#/risk/R-02');
  assert.match(updated,/6\/25 · Moderado/);
  assert.match(updated,/Hipótese H-02/);
  assert.doesNotMatch(updated,/Não avaliado manualmente/);
 }finally{store.close()}
});
test('As rotas principais e os detalhes renderizam com dados iniciais',()=>{const {store,context}=uiFixture();try{for(const name of ['dashboard','journey','exercise/R-07','policy','audit','nist','risks','risk/R-01','plans','reports','portfolio','history','settings']){const html=context.testUI.render('#/'+name);assert.match(html,/<main\b[^>]*id="main-content"[^>]*tabindex="-1"/,name);assert(!html.includes('[object Object]'),name);assert(!html.includes('undefined'),name)}}finally{store.close()}});
test('A PSI renderiza o sumário completo, as referências e o fluxo de revisão',()=>{
 const {store,context,state}=uiFixture({importReport:true});
 try{
  const initial='As contas privilegiadas exigem revisão mensal.';
  const updatedText='As contas privilegiadas exigem revisão trimestral.';
  state.documents.push({id:'psi-example',kind:'policy-section',version:2,data:{sectionId:'PSI-06',content:updatedText,origin:'Dado hipotético da simulação'}},
    {id:'historical-policy',kind:'policy',version:1,data:{section:0,content:'Redação legada conjunta da conta.'}});
  state.versions.push({id:'version-one',documentId:'psi-example',version:1,data:{content:initial,origin:'Elaborado pelo autor'}},
    {id:'version-two',documentId:'psi-example',version:2,data:{content:updatedText,origin:'Dado hipotético da simulação'}});
  state.phase1.legacyPolicySections.push({sectionId:'PSI-01',documentId:'historical-policy',combined:true,version:1},
    {sectionId:'PSI-02',documentId:'historical-policy',combined:true,version:1});
  const html=context.testUI.render('#/policy/PSI-06?q=mensal');
  assert.equal((html.match(/data-policy-section="PSI-/g)||[]).length,20);
  assert.match(html,/Minuta educacional v0\.9 — sem aprovação institucional/);
  assert.match(html,/data-policy-target="PSI-06"/);
  assert.match(html,/data-policy-query/);
  assert.match(html,/value="mensal"/);
  assert.match(html,/data-policy-nav="PSI-06" aria-current="location"/);
  assert.match(html,/#\/risk\/R-02/);
  assert.match(html,/#\/registros\/control~A\.8\.5/);
  assert.match(html,/Dado hipotético da simulação/);
  assert.match(html,/Conteúdo de referência/);
  assert.match(html,/Origem não registrada no legado/);
  assert.equal((html.match(/Redação legada conjunta da conta\./g)||[]).length,1);
  assert.doesNotMatch(pageBody(html),/data-kind="policy".*(?:PDF|Editável)/);
  assert.match(context.testUI.render('#/policy/1'),/data-policy-target="PSI-03"/);
  const form=context.testUI.policyEdit('PSI-06');
  assert.match(form,/data-form="policy-section" data-id="PSI-06" data-version="2"/);
  assert.match(form,/Dado hipotético da simulação" selected/);
  assert.match(context.testUI.policyCompare('PSI-06'),/<del>mensal<\/del><ins>trimestral<\/ins>/);
  const doc=context.testUI.render('#/registros/policy~PSI-06');
  assert.match(doc,/#\/policy\/PSI-06/);
  assert.ok(doc.includes(updatedText));
 }finally{store.close()}
});
test('R-07 abre com cinco respostas vazias e não antecipa probabilidade/impacto',()=>{const {store,context}=uiFixture();try{const html=context.testUI.render('#/exercise/R-07');assert.equal((html.match(/name="field[0-4]"/g)||[]).length,5);for(let i=0;i<5;i++)assert.match(html,new RegExp('name="field'+i+'"[^>]*><\\/textarea>'));assert(!html.includes('name="rating"'));assert(html.includes('não foram enviadas'))}finally{store.close()}});
test('Histórico e telas vazias não inventam resultados',()=>{const {store,context}=uiFixture();try{const history=context.testUI.render('#/history');assert(history.includes('Exercícios concluídos'));assert(!history.includes('NOTA EDUCACIONAL'));assert(!history.includes('9,2 / 10'));const nist=context.testUI.render('#/nist?view=registros');assert(nist.includes('Nenhuma prática avaliada'));const audit=context.testUI.render('#/audit?view=registros');assert(audit.includes('Nenhuma constatação registrada'));const auth=context.testUI.auth(true);assert(auth.includes('autocomplete="new-password"'));assert(!auth.includes('value="Senha'))}finally{store.close()}});
test('Planilhas, indicadores da amostra e seleções por URL usam os registros persistidos',()=>{
 const {store,context}=uiFixture({importReport:true});
 try{
  const risks=context.testUI.render('#/risks?p=4&i=5');
  assert.match(risks,/data-grid-id="riscos"/);
  assert.match(risks,/data-grid-row="R-02"/);
  assert.doesNotMatch(risks,/data-grid-row="R-03"/);
  const nist=context.testUI.render('#/nist?function=RS');
  assert.match(nist,/data-grc-chart="nist-radar"/);
  assert.match(nist,/data-grid-row="RS-01"/);
  assert.doesNotMatch(nist,/data-grid-row="PR-01"/);
  assert.match(nist,/0,67/);
  const audit=context.testUI.render('#/audit');
  assert.match(audit,/18,18%/);
  assert.match(audit,/data-open-search/);
  assert.match(context.testUI.render('#/audit?view=acoes'),/data-grid-id="acoes"/);
  assert.match(context.testUI.render('#/audit?view=constatacoes'),/data-grid-id="constatacoes"/);
  assert.match(context.testUI.render('#/registros/finding~NC-01'),/NC-01/);
 }finally{store.close()}
});
test('Conteúdo do usuário é escapado em todas as páginas relevantes',()=>{const {store,context,state}=uiFixture();try{state.risks[0].name='<img src=x onerror=alert(1)>';context.testUI.setState(state);for(const name of ['risks','risk/R-01','history']){const html=context.testUI.render('#/'+name);assert(!html.includes('<img src=x'));assert(html.includes('&lt;img'))}}finally{store.close()}});

test('Relatório final, indicadores, histórico e detalhes renderizam sem notas após a consolidação',()=>{const {store,context}=uiFixture({importReport:true});try{for(const page of ['dashboard','journey','project1','exercise/R-07','risks','risk/R-02','plans','reports','portfolio','history','settings']){const html=context.testUI.render('#/'+page);assert(!html.includes('undefined'),page);assert(!html.includes('[object Object]'),page);assert(!/nota educacional|nota mínima|evolução das notas|média das avaliações|NOTA EDUCACIONAL/i.test(html),page)}const report=context.testUI.render('#/project1');assert(report.includes('<table>'));assert(report.includes('PAC-C04'));assert(report.includes('EXC-MFA-005'));assert(report.includes('20/25'));assert(!/9[.,]2\s*\/\s*10/.test(report));const risk=context.testUI.render('#/risk/R-02');assert(risk.includes('20/25 · Crítico'));assert(risk.includes('Não avaliado'))}finally{store.close()}});

test('Correção manual usa parecer por critério sem campo para nota',()=>{const {store,context}=uiFixture();try{const html=context.testUI.manual({id:'test-attempt',riskId:'R-07',stage:0,answers:{fields:['meu ativo','minha ameaça','minha vulnerabilidade','meu risco','meu controle']}});assert.equal((html.match(/name="status[0-4]"/g)||[]).length,5);assert(!html.includes('review-score'));assert(!html.includes('name="score'));assert(html.includes('Redação profissional sugerida'))}finally{store.close()}});
test('O NIST mostra cobertura, filtros, radar transversal e navegação entre as 12 práticas e ações',()=>{
  const {store,context,state}=uiFixture();
  try{
    const profile=context.testUI.render('#/nist');
    for(const text of ['0,67','3,08','2,42','12/12','>Respond</a>','data-infotip-short="Responder"','não representa os Tiers oficiais','função transversal às demais'])assert.ok(profile.includes(text),text);
    assert.doesNotMatch(profile,/Respond \(Responder\)/);
    const previousGrouping = new URLSearchParams({ 'grade-nist': JSON.stringify(['', { functionCode: 'RS · Responder' }, 'functionCode']) });
    const grouped = context.testUI.render('#/nist?' + previousGrouping);
    assert.match(grouped, /scope="rowgroup"[^>]*>Respond<\/th>/);
    assert.deepEqual([...grouped.matchAll(/data-grid-row="([^"]+)"/g)].map(match => match[1]),['RS-01','RS-02']);
    assert.match(profile,/class="grc-radar-govern"/);
    assert.equal((profile.match(/data-grid-row="[A-Z]{2}-\d{2}"/g)||[]).length,12);
    assert.doesNotMatch(profile,/data-grid-command="csv"/);
    const filtered=context.testUI.render('#/nist?function=RS&category=RS.CO');
    assert.deepEqual(filtered.match(/data-grid-row="[A-Z]{2}-\d{2}"/g),['data-grid-row="RS-02"']);
    assert.match(filtered,/12\/12/);
    for(const practice of state.phase1.catalog.nistPractices){
      const detail=context.testUI.render(`#/nist/${practice.id}`);
      assert.ok(detail.includes(practice.justification),practice.id);
      for(const route of ['risk/R-','audit/AUD-','nist/AN-'])assert.ok(detail.includes(`href="#/${route}`),`${practice.id} · ${route}`);
    }
    const plan=context.testUI.render('#/nist?view=plano');
    assert.match(plan,/12 pendentes de 12/);
    assert.match(plan,/Dia 15/);
    assert.match(plan,/Dia 90/);
    const action=context.testUI.render('#/nist/AN-MFA');
    assert.match(action,/href="#\/nist\/PR-01"/);
    assert.match(action,/data-action="edit-nist-action"/);
  }finally{store.close();}
});
test('O dashboard mostra postura, indicadores e gráficos com vínculos para as tabelas',()=>{
  const {store,context}=uiFixture({importReport:true});
  try{
    const dashboard=context.testUI.render('#/dashboard');
    for(const text of ['Postura de risco em 10 segundos','Critérios de auditoria avaliados','11/12','13 de 14 controles do Anexo A','18,18%',
      'Atividades recentes','Respond','Situação atual das ações','O histórico ainda não tem mudanças de status'])assert.ok(dashboard.includes(text),text);
    const posture=dashboard.split('class="card dashboard-posture"')[1].split('</section>')[0];
    assert.deepEqual([...posture.matchAll(/href="#\/risk\/(R-\d{2})"/g)].map(match=>match[1]),['R-02','R-06','R-04']);
    assert.match(posture,/href="#\/audit\/NC-01"/);
    assert.match(posture,/href="#\/nist\?function=RS"/);
    assert.equal((dashboard.match(/data-dashboard-chart=/g)||[]).length,9);
    assert.equal((dashboard.match(/data-action="download-dashboard-chart"/g)||[]).length,7);
    assert.match(dashboard,/data-matrix-csv/);
    const drilldown=dashboard.match(/href="([^"]+)"[^>]*aria-label="A.8 · Tecnológicos · 3 de 9/)[1];
    const category=context.testUI.render(drilldown);
    assert.deepEqual([...category.matchAll(/data-grid-row="(AUD-\d{2})"/g)].map(match=>match[1]),['AUD-04','AUD-05','AUD-06']);
  }finally{store.close();}
});
test('Cards, barra lateral e relatórios separam conteúdo, estudo e encerramento',()=>{
  const {store,context,state}=uiFixture({importReport:true});
  try{
    for(const route of ['dashboard','journey']){
      const html=context.testUI.render('#/'+route);
      const cards=[...html.matchAll(/data-project-progress="([^"]+)">([\s\S]*?)<\/article>/g)];
      assert.deepEqual(cards.map(match=>match[1]),['project1','policy','audit','nist']);
      // Dashboard: conteúdo e ações (indicadores). Minha Jornada: conteúdo e estudo, sem repetir os indicadores.
      const study=route==='journey';
      for(const [index,[,id,card]] of cards.entries()){
        assert.match(card,/Conteúdo elaborado/);
        assert.match(card,/<span class="pill teal">Elaborado<\/span>/);
        assert.equal(/Estudado por você/.test(card),study,id);
        assert.equal(/data-project-study><strong>0%/.test(card),study,id);
        assert.equal(/Ações pendentes/.test(card),!study,id);
        assert.equal(/Ações em andamento/.test(card),!study,id);
        assert.equal(/Ações concluídas mediante registro/.test(card),!study,id);
        assert.ok(card.includes('Validação anterior registrada')===(study&&index===0),id);
        assert.doesNotMatch(card,/Evidência verificada/);
      }
      assert.equal(html.includes('<h2>Registros de estudo</h2>'),study,route);
      assert.match(html,/Conteúdo: <strong>4 de 4 projetos elaborados/);
      assert.match(html,/Seu estudo: <strong>0%/);
      assert.ok(html.includes('TechSecure GRC Academy · v'+state.appVersion+' · projeto educacional simulado'));
      assert.doesNotMatch(html,/Conclusão validada|Portfólio concluído|Pendente\s+0%/i);
    }
    const report=context.testUI.render('#/reports');
    assert.match(report,/Estudado por você/);
    assert.doesNotMatch(report,/Projetos concluídos|Portfólio concluído/i);
  }finally{store.close();}
});
test('Menu do Anexo A, glossário, entrevistas e cronograma abrem materiais e mostram o progresso',()=>{
  const {store,context,state}=uiFixture();
  try{
    const dashboard=context.testUI.render('#/dashboard');
    const menu=dashboard.split('aria-label="Menu principal"')[1].split('</nav>')[0];
    assert.deepEqual([...menu.matchAll(/aria-label="([^"]+)" title=/g)].map(match=>match[1]),[
      'Dashboard Geral','Minha Jornada','Projeto 1 — Matriz de Riscos','Projeto 2 — Política de Segurança da Informação',
      'Projeto 3 — Auditoria ISO 27001','Projeto 4 — NIST CSF 2.0','Planos de Tratamento',
      'Constatações e NCs: 3 não conformidades formais e 6 constatações','Planos de Ação','Indicadores e Relatórios','Central de Estudos GRC','Preparação para Entrevistas',
      'Meu Portfólio GRC','Configurações',
    ]);
    const {glossary,interviewCards,studySchedule}=state.phase1.catalog;
    const index=context.testUI.render('#/estudos');
    assert.equal([...index.matchAll(/data-glossary-card=/g)].length,glossary.length);
    for(const concept of glossary){
      const detail=context.testUI.render(`#/estudos/${concept.id}`);
      for(const label of ['Definição','Finalidade','Exemplo corporativo','Aplicação na TechSecure','Como explicar em entrevista'])assert.ok(detail.includes(label),concept.id);
      assert.ok([concept.definition,concept.purpose,concept.corporateExample,concept.techSecureExample,concept.interviewAnswer].every(value=>value?.trim()),concept.id);
    }
    assert.match(context.testUI.render('#/estudos?q=risco+residual'),/data-glossary-card="risco-residual"/);
    const interviews=context.testUI.render('#/entrevistas');
    assert.equal([...interviews.matchAll(/data-answer-id=/g)].length,20);
    assert.match(interviews,/0 de 20 perguntas estudadas/);
    interviewCards[0].favorite=true;
    interviewCards[1].studied=true;
    assert.deepEqual([...context.testUI.render('#/entrevistas?modo=revisao').matchAll(/data-interview-card="([^"]+)"/g)].map(match=>match[1]),['INT-01','INT-02']);
    studySchedule[0].activities[0].studied=true;
    const calendar=context.testUI.render('#/journey/cronograma');
    assert.equal([...calendar.matchAll(/data-study-day=/g)].length,7);
    assert.equal([...calendar.matchAll(/data-study-activity=/g)].length,14);
    assert.match(calendar,/1 de 14 atividades estudadas · 7%/);
    assert.match(calendar,/href="#\/audit\/NC-02"/);
    const audit=context.testUI.render('#/audit?view=acoes');
    assert.match(audit,/aria-label="Planos de Ação" title="Planos de Ação" aria-current="page"/);
  }finally{store.close();}
});

test('Portfólio abre os quatro projetos, contextualiza a simulação e usa os vínculos de cada risco',()=>{
  const {store,context}=uiFixture();
  try{
    const html=context.testUI.render('#/portfolio');
    assert.match(html,/Projeto educacional simulado — TechSecure GRC Academy/);
    assert.match(html,/Como apresentar este projeto em uma entrevista/);
    assert.equal([...html.matchAll(/class="card portfolio-project-card"/g)].length,4);
    for(const [risk,policy,iso,audit,finding,nist,action,unrelated] of [
      ['R-02','PSI-06','A.8.5','AUD-04','NC-01','PR-01','AN-MFA','AN-REVOGACAO'],
      ['R-03','PSI-10','A.8.13','AUD-06','NC-03','RC-01','AN-RESTAURACAO','AN-MFA'],
      ['R-06','PSI-05','A.5.18','AUD-03','NC-02','PR-01','AN-REVOGACAO','AN-MFA'],
    ]){
      const row=html.split(`data-portfolio-chain="${risk}"`)[1].split('</tr>')[0];
      for(const route of [`risk/${risk}`,`policy/${policy}`,`registros/control~${iso}`,`audit/${audit}`,`audit/${finding}`,`nist/${nist}`,`nist/${action}`])
        assert.ok(row.includes(`href="#/${route}"`),`${risk} · ${route}`);
      assert.ok(!row.includes(`#/nist/${unrelated}`),risk);
    }
  }finally{store.close();}
});

test('Portfólio exibe conclusões e lições do seed e respeita a redação do dono', () => {
  const { store, context, state } = uiFixture();
  try {
    const model = context.testUI.render('#/portfolio');
    assert.match(model, /Conteúdo de referência/);
    assert.match(model, /A avaliação simulada identificou fragilidades/);
    assert.match(model, /Concluir uma ação não eleva o perfil NIST sem reavaliação com evidência/);
    assert.doesNotMatch(model, /Nenhuma (?:conclusão|lição) registrada/);
    context.testUI.setState({ ...state, documents: [{ kind: 'portfolio', version: 1,
      data: { conclusions: 'Conclusão escrita pelo dono.', lessons: 'Lição escrita pelo dono.' } }, ...state.documents] });
    const authored = context.testUI.render('#/portfolio');
    assert.match(authored, /Conclusão escrita pelo dono./);
    assert.match(authored, /Lição escrita pelo dono./);
    assert.doesNotMatch(authored, /A avaliação simulada identificou fragilidades|Concluir uma ação não eleva o perfil NIST sem reavaliação com evidência/);
  } finally { store.close(); }
});

test('O tour e a demonstração exibem resumo neutro e o dono mantém sua preparação de entrevista', () => {
  const { store, context, state } = uiFixture();
  const personal = /Como apresentar este projeto em uma entrevista|(?:Explique|Mostre|Descreva) como você|Praticar na entrevista simulada/;
  try {
    assert.match(context.testUI.render('#/portfolio'), personal);
    const publicHtml = renderPortfolio(demoState(), {
      heading: (_eyebrow, title) => `<h1>${title}</h1>`, btn: () => '', icon: () => '', status: label => label,
    });
    assert.match(publicHtml, /Resumo do projeto/);
    assert.match(publicHtml, /A matriz demonstra como cenários são avaliados/);
    assert.doesNotMatch(publicHtml, personal);
    context.testUI.tour('tour-start');
    assert.equal(context.location.hash,'#/portfolio');
    state.tourSteps.forEach((step,index)=>{
      const html = index===0 ? context.testUI.tour('choose','full') : context.testUI.tour('next');
      assert.equal(context.location.hash,step.route);
      assert.doesNotMatch(html, personal);
      assert.doesNotMatch(html, /href="#\/(?:estudos|entrevistas|journey)(?:[/"?])/);
      if (step.target) assert.ok(html.includes('data-tour-target="'+step.target+'"'),step.id);
    });
    assert.match(context.testUI.tour('next'), personal);
  } finally { store.close(); }
});

test('Exercício em andamento mostra o tutor em modo externo, sem correção automática', () => {
  const { store, context, state } = uiFixture();
  try {
    assert.ok(state.risks.find(risk => risk.id === 'R-07').stage < 4, 'R-07 deve estar em andamento');
    const html = context.testUI.render('#/exercise/R-07');
    const tutor = html.slice(html.indexOf('id="tutor-card"'));
    assert.ok(html.includes('id="tutor-card"'));
    assert.ok(tutor.includes('Modo externo'));
    assert.ok(tutor.includes('Salvar pergunta'));
    assert.ok(tutor.includes('Copiar contexto da etapa'));
    assert.ok(!tutor.includes('href="#/settings"'), 'O tutor não aponta para configuração de chave.');
    for (const absent of ['API configurada', 'Enviar ao tutor', 'data-action="tutor-evaluate"', 'data-action="tutor-retry"', 'request-evaluation']) {
      assert.ok(!html.includes(absent), absent);
    }
  } finally {
    store.close();
  }
});

test('Melhorias da Fase 2: entrada no Dashboard, matriz com um só endereço, plural, datas e sigla H-02',()=>{
  const {store,context,state}=uiFixture({importReport:true});
  try{
    const home=context.testUI.render('');
    assert.match(home,/class="nav-item active" href="#\/dashboard"/);
    assert.match(context.testUI.auth(true),/Criar conta e abrir o Dashboard/);

    const matrix=context.testUI.render('#/risks?p=4&i=5');
    assert.equal(context.location.hash,'#/matriz?p=4&i=5');
    assert.match(matrix,/class="nav-item active" href="#\/matriz"/);
    assert.doesNotMatch(matrix,/href="#\/risks/);
    assert.doesNotMatch(matrix,/Matriz de Riscos Corporativos<\/span>/);
    assert.match(context.testUI.render('#/risk/R-02'),/class="nav-item active" href="#\/matriz"/);

    const attempt={id:'tentativa-1',riskId:'R-07',stage:0,status:'pending',createdAt:'2026-11-13T12:00:00.000Z',answers:{},criteria:{}};
    context.testUI.setState({...state,attempts:[attempt]});
    const history=context.testUI.render('#/history');
    assert.match(history,/>1 tentativa</);
    assert.doesNotMatch(history,/1 tentativas/);

    assert.ok(state.plans.length>0);
    const plans=state.plans.map((plan,index)=>index===0?{...plan,deadline:'2026-12-11'}:plan);
    context.testUI.setState({...state,plans});
    const planList=context.testUI.render('#/plans');
    assert.match(planList,/11\/12\/2026/);
    assert.doesNotMatch(planList,/>2026-12-11</);

    const documents=[...state.documents,{id:'portfolio-h02',kind:'portfolio',version:1,ownerId:state.user.id,data:{methodologies:'Análise hipotética de risco residual no cenário H-02.'}}];
    context.testUI.setState({...state,documents});
    const portfolio=context.testUI.render('#/portfolio');
    assert.match(portfolio,/no cenário H-02\./);
    assert.match(portfolio,/H-02 é a hipótese didática de risco residual do R-02/);
  }finally{store.close()}
});

test('Bloco 3A: números clicáveis, prazos atrasados, colunas da matriz, NCs, responsáveis, coerência e ações por origem',()=>{
  const {store,context,state}=uiFixture({importReport:true});
  try{
    const dashboard=context.testUI.render('#/dashboard');
    const values=[...dashboard.matchAll(/<a class="stat-value stat-value-link" href="([^"]+)"/g)].map(match=>match[1]);
    assert.equal(values.length,8,'Todo número do painel abre uma lista.');
    assert.ok(values.some(href=>/^#\/audit\?/.test(href)&&href.includes('auditoria')),'Não conformidades abre o checklist filtrado.');
    const nc=context.testUI.render(values.find(href=>/^#\/audit\?/.test(href)&&href.includes('auditoria')));
    assert.equal([...nc.matchAll(/data-grid-row="(AUD-\d{2})"/g)].length,9);

    const plans=state.plans.map((plan,index)=>index===0?{...plan,deadline:'2020-01-15',status:'Pendente'}:{...plan,deadline:'2999-12-31'});
    context.testUI.setState({...state,plans});
    const overdue=context.testUI.render('#/dashboard');
    assert.match(overdue,/em aberto · 1 atrasado/);
    const filtered=context.testUI.render(overdue.match(/href="([^"]+)">\d+ em aberto · 1 atrasado/)[1].replace(/&amp;/g,'&'));
    assert.equal([...filtered.matchAll(/data-grid-row="/g)].length,1,'O detalhe abre só o plano atrasado.');
    assert.match(filtered,/Atrasado/);
    assert.match(filtered,/15\/01\/2020/);
    assert.match(context.testUI.render('#/risk/'+plans[0].riskId),/Atrasado/);
    context.testUI.setState(state);

    const matrix=context.testUI.render('#/matriz');
    assert.match(matrix,/>Exercício</);
    assert.match(matrix,/>Tratamento</);
    assert.doesNotMatch(matrix,/data-grid-sort="status"[^>]*>Situação</);

    const findings=context.testUI.render('#/audit?view=constatacoes');
    assert.match(findings,/Não conformidade formal/);
    // Sem prioridade gravada, a tabela mostra a sugestão do risco (CONST-01: A.5.1 transversal, risco mais alto R-02).
    assert.ok(findings.includes('Crítica (sugerida pelo R-02)'));
    assert.doesNotMatch(findings,/<td[^>]*>—<\/td>/);

    const risks=state.risks.map(risk=>risk.id==='R-01'?{...risk,owner:'Infraestrutura'}:risk.id==='R-03'?{...risk,owner:'RH/TI'}:risk.id==='R-05'?{...risk,owner:'Infraestrutura e Backup'}:risk);
    context.testUI.setState({...state,risks});
    const owners=context.testUI.render('#/matriz');
    assert.match(owners,/Infraestrutura de TI/);
    assert.match(owners,/RH e TI/);
    assert.match(owners,/Infraestrutura e Backup/);
    assert.doesNotMatch(owners,/>RH\/TI</);
    assert.match(context.testUI.render('#/risk/R-01'),/Infraestrutura de TI/);
    context.testUI.setState(state);

    for(const route of ['#/audit/AUD-08','#/risk/R-09','#/audit/AUD-10','#/risk/R-10','#/nist/DE-01'])
      assert.match(context.testUI.render(route),/Coerência entre projetos/,route);
    assert.doesNotMatch(context.testUI.render('#/audit/AUD-01'),/Coerência entre projetos/);

    const reports=context.testUI.render('#/reports');
    assert.match(reports,/Ações em aberto/);
    assert.match(reports,/31 ações no total/);
    assert.match(reports,/Ações por origem/);

    assert.doesNotMatch(context.testUI.render('#/audit'),/Registros legados/);
    assert.doesNotMatch(context.testUI.render('#/nist'),/Registros legados/);
    const legacy={id:'legado-1',kind:'audit',version:1,ownerId:state.user.id,data:{title:'Constatação antiga',result:'Não conforme'}};
    context.testUI.setState({...state,documents:[...state.documents,legacy]});
    const history=context.testUI.render('#/history');
    assert.match(history,/Registros legados/);
    assert.match(history,/href="#\/audit\?view=registros"/);
  }finally{store.close()}
});

test('Bloco 3A: exercício concluído avisa quando há tentativa aguardando correção',()=>{
  const {store,context,state}=uiFixture();
  try{
    const risks=state.risks.map(risk=>risk.id==='R-07'?{...risk,stage:4}:risk);
    const attempt={id:'tentativa-pendente',riskId:'R-07',stage:0,createdAt:'2026-11-13T12:00:00.000Z',answers:{},criteria:{}};
    context.testUI.setState({...state,risks,attempts:[attempt],evaluations:[]});
    const html=context.testUI.render('#/exercise/R-07');
    assert.match(html,/EXERCÍCIO CONCLUÍDO/);
    assert.match(html,/há 1 tentativa aguardando correção manual/);
    context.testUI.setState({...state,risks,attempts:[]});
    assert.doesNotMatch(context.testUI.render('#/exercise/R-07'),/aguardando correção manual/);
  }finally{store.close()}
});
