import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../src/store.mjs';
import {Academy} from '../src/service.mjs';
import {createUser} from '../src/auth.mjs';
import {uid,now,riskAssessment,rubric,genericEvaluation,docRubric,nistReferences} from '../src/domain.mjs';
import {reportText,assessment} from '../web/exports.js';
import {demoState} from '../src/demo-state.mjs';
import {buildShareableExportData} from '../web/export-privacy.js';
import {buildReport} from '../web/export-report.js';
import {reportPdfBlob} from '../web/export-pdf.js';
import {workbookBlob} from '../web/export-xlsx.js';
import {renderMarkdownSafe} from '../web/rich-text.js';
const temp=()=>mkdtempSync(path.join(tmpdir(),'academy-qualitative-'));
const user=s=>createUser(s,{name:'Pedro QA',username:'no-grades-qa',password:'SenhaTeste12345'},true);
const evaluation={criteria:rubric(0).map(c=>({...c,status:'Atende',strengths:'Conceito identificado adequadamente.',errors:'Nenhum erro conceitual identificado.',improvements:'Explicitar as evidências esperadas.',suggestion:'Exemplo profissional contextualizado.'})),concept:'Conceito aplicado e explicado na correção.'};
function noGradeKeys(value, path=''){
 if(!value||typeof value!=='object')return;
 for(const [key,child] of Object.entries(value)){
  const field=path+key;
  const corporateTotal=key==='total'&&path.startsWith('phase1.metrics.');
  assert(corporateTotal||!['grade','originalGrade','previousGrade','total','max'].includes(key),'Campo educacional remanescente: '+field);
  noGradeKeys(child,field+'.');
 }
}

test('Migração remove notas existentes sem apagar respostas, correções e pontuações corporativas',()=>{
 const directory=temp(),s=new Store(directory,{importReport:false}),u=user(s),attemptId=uid();
 const legacy={criteria:[{label:'Critério',max:10,score:8,strengths:'Acerto preservado.',errors:'Limitação preservada.',improvements:'Melhoria preservada.',suggestion:'Redação preservada.'}],total:8,concept:'Explicação preservada.'};
 const r=s.risk(u.id,'R-02');r.grade=9.2;r.originalGrade=9.2;r.acceptedStages={0:{attemptId,score:8}};r.probabilityResidual=2;r.impactResidual=5;
 s.run('UPDATE risks SET data=? WHERE owner_id=? AND id=?',JSON.stringify(r),u.id,r.id);
 const answers={score:20,classification:'Crítico',justification:'Texto original do participante.'};
 s.run('INSERT INTO attempts VALUES(?,?,?,?,?,?,?)',attemptId,u.id,r.id,3,JSON.stringify(answers),JSON.stringify({rubric:[{label:'Critério',max:10}],criteria:{low:4,moderate:9,high:16}}),now());
 s.run('INSERT INTO evaluations VALUES(?,?,?,?,?,?,?)',uid(),attemptId,u.id,u.id,'manual',JSON.stringify(legacy),now());
 const documentId=uid();s.run('INSERT INTO documents VALUES(?,?,?,?,?,?)',documentId,u.id,'policy',JSON.stringify({section:0,content:'Conteúdo da política.'}),1,now());
 s.run('INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?)',uid(),documentId,u.id,u.id,1,'manual',JSON.stringify(legacy),now());
 s.run('INSERT INTO public_portfolios VALUES(?,?,?,?)',uid(),u.id,JSON.stringify({report:'R-02: 20/25 — Crítico.\nNota educacional: 9,2/10.\nAcerto preservado.'}),now());
 s.log(u.id,r.id,'Histórico legado',{grade:9.2,acceptedStages:{0:{score:8}}},{grade:9.5});
 s.run("DELETE FROM app_migrations WHERE id='qualitative-evaluation-v1'");s.close();
 const migrated=new Store(directory,{importReport:false});try{
  const st=migrated.state(u.id);noGradeKeys(st);assert.deepEqual(st.attempts[0].answers,answers);assert.equal(st.attempts[0].answers.score,20);
  const ev=st.evaluations[0].data;assert.equal(ev.ready,true);assert.equal(ev.criteria[0].strengths,'Acerto preservado.');assert.equal(ev.criteria[0].improvements,'Melhoria preservada.');
  assert.equal(ev.criteria[0].status,'Atende');assert.equal(st.reviews[0].data.ready,true);
  const risk=migrated.risk(u.id,r.id);assert.equal(riskAssessment(risk).score,20);assert.equal(risk.probabilityResidual*risk.impactResidual,10);
  const pub=JSON.parse(migrated.one('SELECT data FROM public_portfolios').data);assert(!pub.report.includes('9,2/10'));assert(pub.report.includes('20/25'));
  assert(readdirSync(path.join(directory,'backups')).some(f=>f.startsWith('antes-acompanhamento-qualitativo-')));
 }finally{migrated.close()}
});

test('Relatório incorpora dez riscos e dez planos sem inferir fatores, implementação ou novos projetos',()=>{
 const directory=temp(),s=new Store(directory,{importReport:false}),u=user(s);
 const other=createUser(s,{name:'Outra conta',username:'other-report',password:'SenhaTeste12345'});
 const draft={stage:0,answers:{fields:['Rascunho que deve permanecer','','','','']},savedAt:now()};s.run('INSERT INTO exercise_states VALUES(?,?,?)',u.id,'R-07',JSON.stringify(draft));s.close();
 let reopened=new Store(directory);try{
  const st=new Academy(reopened).state(u);
  assert.equal(st.risks.length,10);assert.equal(st.plans.length,10);assert(st.plans.every(p=>p.elaborationStatus==='Elaborado'&&p.status==='Pendente'&&p.evidence===''));
  assert.equal(st.plans.filter(p=>p.authorSource === 'Elaborado pelo autor').length,5);
  assert.deepEqual(st.drafts['R-07'],draft);assert.equal(st.metrics.progress[0],1);assert.deepEqual(st.metrics.progress.slice(1),[0,0,0]);assert.equal(st.metrics.evaluated,10);assert.equal(st.metrics.identified,10);
  assert.deepEqual(st.metrics.levels.map(l=>l.count),[0,0,9,1]);
  const r2=reopened.risk(u.id,'R-02');assert.equal(riskAssessment(r2).score,20);assert.equal(r2.probabilityResidual,null);assert.equal(r2.impactResidual,null);
  for(const id of ['R-01','R-07','R-08','R-09','R-10']){const r=reopened.risk(u.id,id);assert.equal(r.probability,null);assert.equal(r.impact,null);assert.equal(riskAssessment(r).reported,true);assert.equal(assessment(r).score,riskAssessment(r).score)}
  noGradeKeys(st);assert.equal(reopened.state(other.id).documents.length,0);assert.equal(reopened.state(other.id).plans.length,0);
  const doc=st.documents.find(d=>d.kind==='project1-final');assert(doc.data.content.includes('EXC-MFA-005'));assert(doc.data.content.includes('PAC-C04'));assert(!/\d[,.\d]*\s*\/10/.test(doc.data.content));
  const n=st.changes.length;reopened.close();reopened=new Store(directory);assert.equal(reopened.state(u.id).changes.length,n);assert.equal(reopened.state(u.id).plans.length,10);assert.equal(reopened.state(u.id).documents.filter(d=>d.kind==='project1-final').length,1);
 }finally{reopened.close()}
});

test('Critérios qualitativos descartam campos numéricos e exigem parecer válido',()=>{
 const input=structuredClone(evaluation);input.total=10;input.criteria[0].score=2;input.criteria[0].max=2;
 const e=genericEvaluation(rubric(0),input);noGradeKeys(e);assert.equal(e.ready,true);assert(!('score' in e.criteria[0]));
 input.criteria[0].status='Revisar';assert.equal(genericEvaluation(rubric(0),input).ready,false);input.criteria[0].status='10/10';assert.throws(()=>genericEvaluation(rubric(0),input));
});

test('PDF, Excel e portfólio mantêm risco corporativo e omitem notas educacionais',async()=>{
 const s=new Store(temp()),u=user(s),a=new Academy(s);try{
  const data=buildShareableExportData(a.state(u),demoState());
  const report=reportText(buildReport(data,'project1'));assert(report.includes('20/25'));assert(!report.includes('Nota educacional'));assert(!/9[.,]2\s*\/\s*10/.test(report));assert(report.includes('H-02'));assert(report.includes('Não avaliado'));
  assert((await reportPdfBlob(data,'project1').text()).startsWith('%PDF-1.4'));
  const xml=new TextDecoder().decode(await workbookBlob(data).arrayBuffer());assert(!xml.includes('Nota educacional'));assert(xml.includes('Nível nos indicadores'));
  const html=renderMarkdownSafe('| Evidência | Limitação |\n|---|---|\n| EV-01 | <img src=x onerror=alert(1)> |');assert(html.includes('<table>'));assert(!html.includes('<img'));assert(html.includes('&lt;img'));
 }finally{s.close()}
});

test('Política, auditoria e NIST usam revisão qualitativa da versão atual para concluir',async()=>{
 const s=new Store(temp()),u=user(s),a=new Academy(s);
 const review={criteria:docRubric.map(c=>({...c,...evaluation.criteria[0]})),concept:evaluation.concept};
 try{
  for(let section=0;section<12;section++){const d=await a.action(u,{action:'save-document',kind:'policy',data:{section,content:'Diretriz simulada com responsabilidades e critérios de verificação.'}});await a.action(u,{action:'review-document',documentId:d.id,evaluation:review})}
  await a.action(u,{action:'save-document',kind:'policy-approval',data:{}});assert.equal(a.state(u).metrics.progress[1],1);
  await a.action(u,{action:'save-document',kind:'audit-plan',data:{scope:'Ambiente simulado',criteria:'Política e critérios aplicáveis'}});
  for(let i=0;i<3;i++){const d=await a.action(u,{action:'save-document',kind:'audit',data:{criterion:'Critério simulado '+i,question:'A evidência sustenta o requisito?',result:'Não conforme',evidence:'Registro simulado que demonstra o desvio.'}});await a.action(u,{action:'review-document',documentId:d.id,evaluation:review})}
  for(const [reference] of nistReferences){const d=await a.action(u,{action:'save-document',kind:'nist',data:{reference,current:1,target:3,evidence:'Evidência simulada com escopo descrito.'}});await a.action(u,{action:'review-document',documentId:d.id,evaluation:review})}
  assert.deepEqual(a.state(u).metrics.progress,[1,1,1,1]);noGradeKeys(a.state(u));
  const d=s.state(u.id).documents.find(d=>d.kind==='policy');await a.action(u,{action:'save-document',kind:'policy',id:d.id,expectedVersion:d.version,data:{section:d.data.section,content:'Diretriz alterada: a nova versão ainda precisa de revisão.'}});
  await assert.rejects(a.action(u,{action:'save-document',kind:'policy-approval',data:{}}));assert(a.state(u).metrics.progress[1]<1);
 }finally{s.close()}
});
