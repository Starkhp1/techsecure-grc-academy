import {uid,now,check,text,rating,riskLevel,rubric,answersFor,evaluationFor,genericEvaluation,validateCriteria,docRubric,policySections,nistReferences,nistFunctions,metrics} from './domain.mjs';
import {requireAdmin,createUser,passwordMatches,passwordHash} from './auth.mjs';
import {saveEvidence} from './evidence.mjs';
import {Tutor} from './tutor.mjs';
import {lessonFor} from './pedagogy.mjs';
import {editGridCell} from './grid-edits.mjs';
import {approveTraceLink,revokeTraceLink} from './trace-approval.mjs';
import {readSiteInfo} from './site-config.mjs';
import {assessRiskResidual,preserveResidualAssessment} from './risk-residual.mjs';
import {savePolicySection} from './policy-editor.mjs';
import {createAuditFinding,saveAuditEvidence,saveAuditRecord} from './audit-project.mjs';
import {saveNistRecord} from './nist-project.mjs';
import {readDashboard} from './dashboard.mjs';
import {setStudyProgress} from './study-progress.mjs';
import {readTourCatalog,readTourProgress,saveTourProgress,tourValues} from './tour-state.mjs';
import {guidedLessonValues,readGuidedLesson,readGuidedLessonProgress,saveGuidedLessonProgress} from './guided-lesson-state.mjs';
import {appVersion} from './app-version.mjs';
import {canonicalResponsible} from './responsible-names.mjs';
import {CONTENT_ORIGINS,displayOrigin,displaySources,neutralContent,neutralText} from './content-origin.mjs';
const parse=r=>r?JSON.parse(r.data):null;
function portfolioOrigins(data, previous, reference, ownRecord) {
 const normalized = value => neutralText(value).replace(/\s+/g,' ').trim();
 return Object.fromEntries(Object.entries(data).flatMap(([field,value])=>{
  if (!value) return [];
  const examples = reference?.[field] ?? [];
  if (Array.isArray(examples) && [...examples,examples.join('\n')].some(item=>normalized(item)===normalized(value))) {
   return [[field,CONTENT_ORIGINS.reference]];
  }
  const origin = previous?.[field]===value ? displayOrigin(previous.origins?.[field] ?? previous.origin)
   : ownRecord ? CONTENT_ORIGINS.author : null;
  return origin ? [[field,origin]] : [];
 }));
}
const writable=['name','asset','threat','vulnerability','description','consequences','existingControls','controls','process','owner','priority','deadline','evidence','strategy','probabilityJustification','impactJustification'];
export class Academy{
 constructor(store){this.store=store;this.tutor=new Tutor(store)}
 state(user){
  const s=this.store.state(user.id),dashboard=readDashboard(this.store,user.id,s);
  const snapshot={...s,dashboard}, values=tourValues(snapshot);
  const presentation=displaySources(snapshot);
  const reports=new Set(s.documents.filter(document=>document.kind==='project1-final').map(document=>document.id));
  const presentReport=document=>({...document,data:{...document.data,content:neutralText(document.data.content)}});
  presentation.documents=presentation.documents.map(document=>reports.has(document.id)?presentReport(document):document);
  presentation.versions=presentation.versions.map(version=>reports.has(version.documentId)?presentReport(version):version);
  // Histórico: versões anteriores e registro de alterações são exibidos com a nomenclatura atual; o banco não muda.
  presentation.versions=neutralContent(presentation.versions);
  presentation.changes=neutralContent(presentation.changes);
  const {tourSteps,...tourCatalog}=readTourCatalog(this.store);
  return {...presentation,appVersion,site:readSiteInfo(),...tourCatalog,tourProgress:readTourProgress(this.store,user.id),tourValues:neutralContent(values),
   guidedLessonChapters:readGuidedLesson(this.store).map(({id,title,minutes})=>({id,title,minutes})),guidedLessonProgress:readGuidedLessonProgress(this.store,user.id),
   guidedLessonValues:neutralContent(guidedLessonValues(snapshot,values)),
   lessons:Object.fromEntries(s.risks.filter(r=>r.training).map(r=>[r.id,lessonFor(r,s.risks)])),publicPortfolio:this.store.one("SELECT token,created_at FROM public_portfolios WHERE owner_id=?",user.id)||null,metrics:metrics(s),user:{id:user.id,name:user.name,username:user.username,role:user.role},pendingDocuments:user.role==='admin'?this.store.all("SELECT d.id,d.owner_id AS ownerId,d.kind,d.version,u.name AS student FROM documents d JOIN users u ON u.id=d.owner_id WHERE d.kind IN ('policy','audit','nist') AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.document_id=d.id AND r.version=d.version) ORDER BY d.updated_at DESC LIMIT 100"):[],pendingReviews:user.role==='admin'?this.store.all("SELECT a.id,a.risk_id,a.stage,a.created_at,u.name AS student FROM attempts a JOIN users u ON u.id=a.owner_id WHERE NOT EXISTS(SELECT 1 FROM evaluations e WHERE e.attempt_id=a.id) ORDER BY a.created_at DESC LIMIT 100"):[],users:user.role==='admin'?this.store.all('SELECT id,name,username,role FROM users ORDER BY created_at'):[]}
 }
 owner(user,p){if(p.ownerId&&p.ownerId!==user.id){requireAdmin(user);check(this.store.one('SELECT id FROM users WHERE id=?',p.ownerId),'Usuário não encontrado.',404);return p.ownerId}return user.id}
 attempt(owner,id){const a=this.store.one('SELECT * FROM attempts WHERE id=? AND owner_id=?',id,owner);check(a,'Tentativa não encontrada.',404);return {...a,answers:JSON.parse(a.answers),criteria:JSON.parse(a.criteria)}}
 evaluateAttempt(user,owner,a,data,source){const e=evaluationFor(a.stage,data);const id=uid();this.store.transaction(()=>{this.store.run('INSERT INTO evaluations VALUES(?,?,?,?,?,?,?)',id,a.id,owner,user.id,source,JSON.stringify(e),now());this.store.log(owner,a.risk_id,`Avaliação ${source}`,null,{attemptId:a.id})});return e}
 async action(user,p){const s=this.store,owner=this.owner(user,p);check(typeof p.action==='string','Ação inválida.');switch(p.action){
 case 'save-tour-progress':{check(owner===user.id,'Registre somente o progresso da própria conta.',403);return saveTourProgress(s,owner,p)}
 case 'guided-lesson-progress':{check(owner===user.id,'Registre somente o progresso da própria conta.',403);return saveGuidedLessonProgress(s,owner,p)}
 case 'edit-grid-cell':{check(owner===user.id,'Edite somente registros da própria conta.',403);return editGridCell(s,owner,p)}
 case 'approve-trace-link':{check(owner===user.id,'Aprove vínculos somente na própria conta.',403);return approveTraceLink(s,owner,p)}
 case 'revoke-trace-link':{check(owner===user.id,'Revogue vínculos somente na própria conta.',403);return revokeTraceLink(s,owner,p)}
 case 'assess-risk-residual':{check(owner===user.id,'Avalie somente riscos da própria conta.',403);return assessRiskResidual(s,owner,p)}
 case 'save-policy-section':{check(owner===user.id,'Edite apenas seções da própria conta.',403);return savePolicySection(s,owner,p)}
 case 'set-study-progress':{
  check(owner===user.id,'Registre somente o progresso da própria conta.',403);
  check(s.phase1,'O catálogo de estudos está indisponível.',409);
  return setStudyProgress(s,owner,p);
 }
 case 'save-nist-assessment':case 'save-nist-action':{
  check(owner===user.id,'Registre somente avaliações e ações da própria conta.',403);
  check(s.phase1,'O catálogo NIST está indisponível.',409);
  return saveNistRecord(s,owner,p);
 }
 case 'save-audit-record':case 'save-audit-evidence':case 'create-audit-finding':{
  check(owner===user.id,'Registre somente dados de auditoria da própria conta.',403);
  check(s.phase1,'O catálogo de auditoria está indisponível.',409);
  if(p.action==='save-audit-record')return saveAuditRecord(s,owner,p);
  if(p.action==='save-audit-evidence')return saveAuditEvidence(s,owner,p);
  return createAuditFinding(s,owner,p);
 }
 case 'draft':{check(owner===user.id,'Você só pode responder suas próprias atividades.',403);const r=s.risk(owner,p.riskId);check(r.stage<4,'Este exercício já foi concluído. Use refazer.');check(p.stage===r.stage,'Etapa indisponível.',409);check(JSON.stringify(p.answers).length<50000,'Rascunho muito extenso.');s.run('INSERT INTO exercise_states VALUES(?,?,?) ON CONFLICT(owner_id,risk_id) DO UPDATE SET data=excluded.data',owner,r.id,JSON.stringify({stage:r.stage,answers:p.answers,savedAt:now()}));return {message:'Rascunho salvo.'}}
 case 'submit':{check(owner===user.id,'Você só pode responder suas próprias atividades.',403);const r=s.risk(owner,p.riskId);check(r.training&&r.stage<4&&r.scenario,'Configure o cenário antes de responder.');check(r.stage===p.stage&&r.revision===p.revision,'A etapa ou o risco mudou. Atualize a página.',409);const answers=answersFor(r.stage,p.answers),id=uid(),criteria=JSON.parse(s.one('SELECT data FROM settings WHERE owner_id=?',owner).data).criteria;s.transaction(()=>{s.run('INSERT INTO attempts VALUES(?,?,?,?,?,?,?)',id,owner,r.id,r.stage,JSON.stringify(answers),JSON.stringify({rubric:rubric(r.stage),criteria,probability:r.probability,impact:r.impact}),now());s.log(owner,r.id,'Tentativa enviada',null,{attemptId:id,stage:r.stage});s.run('INSERT INTO exercise_states VALUES(?,?,?) ON CONFLICT(owner_id,risk_id) DO UPDATE SET data=excluded.data',owner,r.id,JSON.stringify({stage:r.stage,answers,savedAt:now()}))});return {message:'Respostas salvas. Aguardando avaliação.',attemptId:id}}
 case 'manual-evaluation':{requireAdmin(user);const a=this.attempt(owner,p.attemptId);return {evaluation:this.evaluateAttempt(user,owner,a,p.evaluation,'manual'),message:'Avaliação manual registrada com fundamentação.'}}
 case 'advance':{check(owner===user.id,'Só o participante pode confirmar o avanço.',403);const r=s.risk(owner,p.riskId);check(r.stage<4&&r.revision===p.revision,'A etapa mudou. Atualize a página.',409);const a=this.attempt(owner,p.attemptId);check(a.risk_id===r.id&&a.stage===r.stage,'Tentativa de outra etapa.');const latest=s.one('SELECT id FROM attempts WHERE owner_id=? AND risk_id=? AND stage=? ORDER BY created_at DESC,rowid DESC LIMIT 1',owner,r.id,r.stage);check(latest.id===a.id,'Avalie a tentativa mais recente.');const e=parse(s.one('SELECT * FROM evaluations WHERE attempt_id=? AND owner_id=? ORDER BY created_at DESC,rowid DESC LIMIT 1',a.id,owner));check(e&&e.ready===true,'Revise a correção e os ajustes solicitados antes de continuar.');s.transaction(()=>{r.acceptedStages={...(r.acceptedStages||{}),[r.stage]:{attemptId:a.id,confirmedAt:now()}};if(r.stage===0){[r.asset,r.threat,r.vulnerability,r.description,r.controls]=a.answers.fields;r.consequences=r.description}if(r.stage===1){if(r.probability!==a.answers.rating)r.inherentAssessmentOrigin='Valor simulado';r.probability=a.answers.rating;r.probabilityJustification=a.answers.justification}if(r.stage===2){if(r.impact!==a.answers.rating)r.inherentAssessmentOrigin='Valor simulado';r.impact=a.answers.rating;r.impactJustification=a.answers.justification}if(r.stage===3){check(r.probability===a.criteria.probability&&r.impact===a.criteria.impact,'A avaliação corporativa mudou. Envie uma nova confirmação do cálculo.',409);const expected=riskLevel(a.criteria.probability,a.criteria.impact,a.criteria.criteria);check(a.answers.score===expected.score&&a.answers.classification===expected.label,'Revise o cálculo e a classificação antes de concluir.');r.strategy=a.answers.strategy;r.controls=a.answers.controls;r.owner=a.answers.owner;r.evidence=a.answers.evidence;r.trainingResidualAnalysis=a.answers.residual;r.criteria=a.criteria.criteria;r.criteriaVersion=a.criteria.criteria.version}r.stage++;r.status=r.stage===4?'Concluído':'Em andamento';s.saveRisk(owner,r,p.revision);s.log(owner,r.id,'Avanço confirmado',null,{stage:r.stage,attemptId:a.id});s.run('DELETE FROM exercise_states WHERE owner_id=? AND risk_id=?',owner,r.id)});return {message:r.stage===4?'Exercício concluído. Correções e respostas preservadas.':'Próxima etapa liberada.'}}
 case 'retry':{check(owner===user.id,'Só o participante pode refazer.',403);const r=s.risk(owner,p.riskId);const stage=Number(p.stage);check(Number.isInteger(stage)&&stage>=0&&stage<4&&stage<=r.stage,'Etapa não disponível.');s.transaction(()=>{r.stage=stage;delete r.educationalCompletion;r.acceptedStages=Object.fromEntries(Object.entries(r.acceptedStages||{}).filter(([key])=>Number(key)<stage));r.status='Em andamento';s.saveRisk(owner,r,p.revision);s.log(owner,r.id,'Nova tentativa iniciada',null,{stage})});return {message:'Nova tentativa iniciada. O histórico de respostas e correções foi preservado.'}}
 case 'save-risk':{
  check(p.data&&typeof p.data==='object'&&!Array.isArray(p.data),'Informe os dados do risco.');
  const r=p.id?s.risk(owner,p.id):{id:`RC-${uid().slice(0,8)}`,training:false,stage:0,status:'Identificado',probability:null,impact:null,probabilityResidual:null,impactResidual:null,source:'Cadastro manual'};
  if(p.id)check(r.revision===p.revision,'O registro foi atualizado em outra janela. Recarregue antes de salvar.',409);
  preserveResidualAssessment(r,p.data);
  for(const key of writable)if(Object.hasOwn(p.data,key))r[key]=text(p.data[key],key==='name'?200:12000);
  // Novos cadastros usam o nome unificado da área; edições de registros existentes gravam o que foi digitado.
  if(!p.id&&r.owner)r.owner=canonicalResponsible(r.owner);
  check(r.name?.length>=3,'Informe um nome para o risco.');
  const originalProbability=r.probability??null,originalImpact=r.impact??null;
  for(const key of ['probability','impact']){
   if(!Object.hasOwn(p.data,key))continue;
   const value=rating(p.data[key]);
   r[key]=value;
  }
  if((r.probability!==originalProbability||r.impact!==originalImpact)&&(r.probability!=null||r.impact!=null))r.inherentAssessmentOrigin='Valor simulado';
  if(!r.training&&Object.hasOwn(p.data,'status')){
   check(['Identificado','Em tratamento','Monitoramento','Encerrado'].includes(p.data.status),'Status inválido.');
   r.status=p.data.status;
  }
  r.criteria=JSON.parse(s.one('SELECT data FROM settings WHERE owner_id=?',owner).data).criteria;
  r.criteriaVersion=r.criteria.version;
  s.transaction(()=>{
   if(p.id)s.saveRisk(owner,r,p.revision);
   else{
    s.run('INSERT INTO risks(owner_id,id,data) VALUES(?,?,?)',owner,r.id,JSON.stringify({...r,updatedAt:now()}));
    s.log(owner,r.id,'Risco criado',null,r);
   }
  });
  return {message:'Risco salvo.',id:r.id};
 }
 case 'scenario':{requireAdmin(user);const r=s.risk(owner,p.riskId);check(!s.one('SELECT id FROM attempts WHERE owner_id=? AND risk_id=? LIMIT 1',owner,r.id),'Este cenário já tem respostas. Crie outro exercício para manter a rastreabilidade.');r.scenario=text(p.scenario,20000);r.name=text(p.name,200);check(r.scenario.length>=40&&r.name.length>=3,'Descreva o nome e um cenário completo.');s.transaction(()=>s.saveRisk(owner,r,p.revision));return {message:'Cenário configurado. O exercício permanece pendente.'}}
 case 'save-plan':{s.risk(owner,p.data.riskId);const before=p.id?s.one('SELECT * FROM plans WHERE owner_id=? AND id=?',owner,p.id):null;check(!p.id||before,'Plano não encontrado.',404);const d={...parse(before),title:text(p.data.title,300),strategy:text(p.data.strategy,60),owner:p.id?text(p.data.owner,200):canonicalResponsible(text(p.data.owner,200)),deadline:text(p.data.deadline,20),status:text(p.data.status,40),controls:text(p.data.controls),evidence:text(p.data.evidence),updatedAt:now()};check(d.title.length>=3&&d.owner.length>=2&&d.controls.length>=3,'Preencha ação, responsável e controles.');check(['Pendente','Em andamento','Concluído'].includes(d.status),'Status inválido.');check(['Mitigar','Evitar','Transferir','Aceitar'].includes(d.strategy),'Estratégia inválida.');check(d.status!=='Concluído'||d.evidence.length>=5,'Registre evidências antes de concluir o plano.');if(d.elaborationStatus)d.implementationStatus=d.status==='Concluído'?'Evidências simuladas registradas':'Não comprovada';const id=p.id||uid();s.transaction(()=>{s.run('INSERT INTO plans VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET risk_id=excluded.risk_id,data=excluded.data',id,owner,p.data.riskId,JSON.stringify(d));s.log(owner,p.data.riskId,'Plano de tratamento salvo',parse(before),d)});return {message:'Plano de tratamento salvo.',id}}
 case 'save-document':{const kind=p.kind;check(['policy','audit-plan','audit','nist','portfolio','policy-approval'].includes(kind),'Tipo de documento inválido.');const before=p.id?s.one('SELECT * FROM documents WHERE owner_id=? AND id=?',owner,p.id):null;check(!p.id||before,'Documento não encontrado.',404);check(!before||before.kind===kind,'Tipo de documento não pode ser alterado.');let data={};if(kind==='policy'){check(Number.isInteger(p.data.section)&&policySections[p.data.section],'Seção inválida.');data={section:p.data.section,content:text(p.data.content,50000)};check(data.content.length>=10,'Escreva o conteúdo da seção.');check(!s.one('SELECT id FROM documents WHERE owner_id=? AND kind=? AND json_extract(data,\'$.section\')=? AND id<>?',owner,kind,data.section,p.id||''),'Essa seção já existe. Atualize o registro existente.',409)}else if(kind==='policy-approval'){requireAdmin(user);const state=s.state(owner);const policy=state.documents.filter(d=>d.kind==='policy');check(policy.length===12&&policy.every(d=>state.reviews.some(r=>r.documentId===d.id&&r.version===d.version&&r.data.ready===true)),'As 12 seções precisam de avaliação aprovada na versão atual.');data={approved:true,policyVersions:Object.fromEntries(policy.map(d=>[d.id,d.version])),approvedAt:now(),approver:user.name,label:'Aprovação simulada — sem validade institucional'}}else if(kind==='nist'){const ref=nistReferences.find(r=>r[0]===p.data.reference);check(ref,'Selecione uma subcategoria oficial disponível.');check(Number.isInteger(p.data.current)&&p.data.current>=0&&p.data.current<=4&&Number.isInteger(p.data.target)&&p.data.target>=0&&p.data.target<=4,'Escala NIST didática: inteiros de 0 a 4.');data={reference:ref[0],function:ref[1],category:ref[2],current:p.data.current,target:p.data.target};for(const k of ['practice','evidence','gap','action','owner','deadline'])data[k]=text(p.data[k]||'');check(data.evidence.length>=5,'Registre evidência simulada que sustente a avaliação.')}else{const fields=kind==='audit'?['criterion','question','expected','evidence','result','observations','owner','correctiveAction']:kind==='audit-plan'?['objective','scope','criteria','methodology','date','owner']:['presentation','knowledge','methodologies','conclusions','lessons'];for(const k of fields)data[k]=text(p.data[k]||'',30000);if(kind==='audit'){check(['Conforme','Não conforme','Não avaliado','Não aplicável'].includes(data.result),'Resultado inválido.');check(data.criterion.length>=3&&data.question.length>=3,'Informe critério e pergunta de auditoria.');check(!['Conforme','Não conforme'].includes(data.result)||data.evidence.length>=5,'Uma conclusão exige evidência registrada.');check(data.result!=='Não aplicável'||data.observations.length>=5,'Justifique a não aplicabilidade.')}}if(kind==='portfolio'){const reference=parse(s.one("SELECT data FROM grc_catalog WHERE owner_id=? AND type='portfolio-reflection' LIMIT 1",owner));data.origins=portfolioOrigins(data,parse(before),reference,owner===user.id)}if(before&&p.expectedVersion!==undefined)check(before.version===p.expectedVersion,'O documento foi atualizado em outra janela. Recarregue antes de salvar.',409);const id=p.id||uid(),version=(before?.version||0)+1;s.transaction(()=>{s.run('INSERT INTO documents VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,version=excluded.version,updated_at=excluded.updated_at',id,owner,kind,JSON.stringify(data),version,now());s.run('INSERT INTO document_versions VALUES(?,?,?,?,?,?)',uid(),id,owner,JSON.stringify(data),version,now());s.log(owner,kind,'Documento versionado',parse(before),{id,version,...data})});return {message:'Documento salvo com uma nova versão.',id}}
 case 'review-document':{const d=s.one('SELECT * FROM documents WHERE owner_id=? AND id=?',owner,p.documentId);check(d,'Documento não encontrado.',404);requireAdmin(user);const source='manual',evaluation=genericEvaluation(docRubric,p.evaluation);check(s.one('SELECT version FROM documents WHERE id=?',d.id).version===d.version,'O documento mudou durante a avaliação. Tente novamente.',409);s.run('INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?)',uid(),d.id,owner,user.id,d.version,source,JSON.stringify(evaluation),now());return {message:'Revisão registrada.',evaluation}}
 case 'settings':{const row=s.one('SELECT * FROM settings WHERE owner_id=?',owner);check(p.revision===row.revision,'Configuração mudou. Atualize a página.',409);const before=JSON.parse(row.data),data=structuredClone(before);if(p.criteria){requireAdmin(user);const limits=validateCriteria(p.criteria);data.criteria={...limits,version:before.criteria.version+1}}if(p.profile)data.profile={name:text(p.profile.name,120),presentation:text(p.profile.presentation),lessons:text(p.profile.lessons)};s.transaction(()=>{s.run('UPDATE settings SET data=?,revision=revision+1 WHERE owner_id=?',JSON.stringify(data),owner);s.log(owner,'Configurações','Critérios e perfil atualizados',before,data)});return {message:'Configurações salvas. Avaliações anteriores mantêm seus critérios.'}}
 case 'tutor-save':check(owner===user.id,'Salve perguntas somente na sua própria conta.',403);return this.tutor.save(owner,p);
 case 'tutor-export':return this.tutor.export(owner,p);
 case 'tutor-import-reply':check(owner===user.id,'Registre respostas somente na sua própria conta.',403);return this.tutor.importReply(owner,p);
 case 'tutor-import-evaluation':check(owner===user.id||user.role==='admin','Sem permissão.',403);return this.tutor.importEvaluation(user,owner,p);
 case 'upload-evidence':return saveEvidence(s,owner,p);
 case 'change-password':{check(owner===user.id,'Você só pode alterar sua própria senha.',403);const current=s.one('SELECT password_hash FROM users WHERE id=?',user.id);check(typeof p.currentPassword==='string'&&p.currentPassword.length<=256&&passwordMatches(p.currentPassword,current.password_hash),'Senha atual incorreta.',403);s.run('UPDATE users SET password_hash=? WHERE id=?',passwordHash(p.newPassword),user.id);s.run('DELETE FROM sessions WHERE user_id=? AND id<>?',user.id,user.sessionId);s.log(user.id,'Conta','Senha alterada',null,null);return {message:'Senha alterada. Outras sessões foram encerradas.'}}
 case 'create-user':{requireAdmin(user);const u=createUser(s,p.data);return {message:'Usuário criado com dados separados.',id:u.id}}
 case 'backup':{requireAdmin(user);return {message:`Backup local criado: ${await s.backup()}`}}
 case 'publish-portfolio':{const token=uid();s.transaction(()=>{s.run('DELETE FROM public_portfolios WHERE owner_id=?',owner);s.run('INSERT INTO public_portfolios VALUES(?,?,?,?)',token,owner,'{"simulation":true}',now());s.log(owner,'Portfólio','Visualização por link ativada',null,null)});return {message:'Link da demonstração ativado neste computador.',token}}
 case 'unpublish-portfolio':{s.run('DELETE FROM public_portfolios WHERE owner_id=?',owner);s.log(owner,'Portfólio','Visualização por link desativada',null,null);return {message:'Link revogado.'}}
 default:check(false,'Ação não encontrada.',404)
 }}
}
