import {removeStoredGrades} from './migrations.mjs';
import {importProject1} from './project1.mjs';
import {DatabaseSync,backup} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {uid,now,DEFAULT_CRITERIA,check} from './domain.mjs';
import {seedRisks} from './seed.mjs';
import {migratePhase1,readPhase1,seedPhase1} from './phase1.mjs';
import {seedTour} from './tour-state.mjs';
import {seedGuidedLesson} from './guided-lesson-state.mjs';
export class Store{
 constructor(directory,options={}){
  this.importReport=options.importReport!==false;
  this.phase1=options.phase1!==false;
  this.directory=directory;
  mkdirSync(directory,{recursive:true});
  mkdirSync(path.join(directory,'backups'),{recursive:true});
  this.db=new DatabaseSync(path.join(directory,'academy.sqlite'));
  try{
   this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
   this.db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
   seedTour(this);
   seedGuidedLesson(this);
   removeStoredGrades(this);
   if(this.importReport){const first=this.one('SELECT id FROM users ORDER BY created_at,rowid LIMIT 1');if(first)importProject1(this,first.id)}
   if(this.phase1)migratePhase1(this);
   this.run("UPDATE tutor_messages SET status='failed',error='A conexão foi interrompida. Reenvie a pergunta para continuar.' WHERE status='pending'");
  }catch(error){this.db.close();throw error}
 }
 one(sql,...p){return this.db.prepare(sql).get(...p)}
 all(sql,...p){return this.db.prepare(sql).all(...p)}
 run(sql,...p){return this.db.prepare(sql).run(...p)}
 transaction(fn){this.db.exec('BEGIN IMMEDIATE');try{const result=fn();this.db.exec('COMMIT');return result}catch(e){this.db.exec('ROLLBACK');throw e}}
 log(owner,entity,action,before,after){this.run('INSERT INTO change_log VALUES(?,?,?,?,?,?,?)',uid(),owner,entity,action,before?JSON.stringify(before):null,after?JSON.stringify(after):null,now())}
 seed(owner,withHistory){for(const r of seedRisks(withHistory))this.run('INSERT INTO risks(owner_id,id,data) VALUES(?,?,?)',owner,r.id,JSON.stringify(r));this.run('INSERT INTO settings(owner_id,data) VALUES(?,?)',owner,JSON.stringify({criteria:DEFAULT_CRITERIA,profile:{name:withHistory?'Pedro Henrique':'',presentation:'',lessons:''},public:false}));this.log(owner,'Histórico','Importação inicial',null,{historical:withHistory,historicalDates:null});if(withHistory&&this.importReport)importProject1(this,owner);if(this.phase1)seedPhase1(this,owner)}
 risk(owner,id){const row=this.one('SELECT * FROM risks WHERE owner_id=? AND id=?',owner,id);check(row,'Risco não encontrado.',404);return {...JSON.parse(row.data),revision:row.revision}}
 riskHistory(owner,id,cursor=null){
  this.risk(owner,id);
  const afterCursor=cursor===null?'':' AND rowid < ?';
  const parameters=cursor===null?[owner,id]:[owner,id,cursor];
  const pageSize=20;
  const rows=this.all(`SELECT rowid AS sequence,id,entity,action,before_data,after_data,created_at FROM change_log
    WHERE owner_id=? AND entity=?${afterCursor} ORDER BY rowid DESC LIMIT ?`,...parameters,pageSize+1);
  const page=rows.slice(0,pageSize);
  return {
   changes:page.map(({id,entity,action,before_data,after_data,created_at})=>({
    id,entity,action,before:before_data?JSON.parse(before_data):null,after:after_data?JSON.parse(after_data):null,createdAt:created_at,
   })),
   nextCursor:rows.length>pageSize?page.at(-1).sequence:null,
  };
 }
 saveRisk(owner,r,revision,history){const current=this.risk(owner,r.id);check(current.revision===revision,'O registro foi atualizado em outra janela. Recarregue antes de salvar.',409);const {revision:ignored,...data}=r;data.updatedAt=now();check(this.run('UPDATE risks SET data=?,revision=revision+1 WHERE owner_id=? AND id=? AND revision=?',JSON.stringify(data),owner,r.id,revision).changes===1,'Conflito de edição.',409);if(history)this.log(owner,r.id,history.origin,{field:history.field,value:history.previous},history);else this.log(owner,r.id,'Risco atualizado',current,data);return data}
 state(owner){const parse=(rows)=>rows.map(r=>({...r,data:JSON.parse(r.data)}));const settings=this.one('SELECT * FROM settings WHERE owner_id=?',owner);return {...(this.phase1?{phase1:readPhase1(this,owner)}:{}),tutorMessages:this.all("SELECT id,risk_id AS riskId,stage,role,source,content,status,request_id AS requestId,error,created_at AS createdAt FROM tutor_messages WHERE owner_id=? ORDER BY created_at,rowid",owner),risks:this.all('SELECT * FROM risks WHERE owner_id=? ORDER BY id',owner).map(r=>({...JSON.parse(r.data),revision:r.revision})),drafts:Object.fromEntries(this.all('SELECT * FROM exercise_states WHERE owner_id=?',owner).map(r=>[r.risk_id,JSON.parse(r.data)])),attempts:this.all('SELECT * FROM attempts WHERE owner_id=? ORDER BY created_at',owner).map(r=>({id:r.id,riskId:r.risk_id,stage:r.stage,answers:JSON.parse(r.answers),criteria:JSON.parse(r.criteria),createdAt:r.created_at})),evaluations:parse(this.all('SELECT * FROM evaluations WHERE owner_id=? ORDER BY created_at',owner)).map(r=>({id:r.id,attemptId:r.attempt_id,source:r.source,evaluatorId:r.evaluator_id,data:r.data,createdAt:r.created_at})),plans:parse(this.all('SELECT * FROM plans WHERE owner_id=?',owner)).map(r=>({id:r.id,riskId:r.risk_id,...r.data})),documents:parse(this.all('SELECT * FROM documents WHERE owner_id=? ORDER BY updated_at',owner)).map(r=>({id:r.id,kind:r.kind,data:r.data,version:r.version,updatedAt:r.updated_at})),versions:parse(this.all('SELECT * FROM document_versions WHERE owner_id=? ORDER BY created_at',owner)).map(r=>({id:r.id,documentId:r.document_id,data:r.data,version:r.version,createdAt:r.created_at})),reviews:parse(this.all('SELECT * FROM reviews WHERE owner_id=? ORDER BY created_at',owner)).map(r=>({id:r.id,documentId:r.document_id,version:r.version,source:r.source,data:r.data,createdAt:r.created_at})),settings:{...JSON.parse(settings.data),revision:settings.revision},changes:this.all('SELECT * FROM change_log WHERE owner_id=? ORDER BY created_at DESC LIMIT 500',owner).map(r=>({id:r.id,entity:r.entity,action:r.action,before:r.before_data?JSON.parse(r.before_data):null,after:r.after_data?JSON.parse(r.after_data):null,createdAt:r.created_at}))}}
 async backup(){const destination=path.join(this.directory,'backups',`academy-${now().replace(/[:.]/g,'-')}.sqlite`);await backup(this.db,destination);return path.basename(destination)}
 close(){this.db.close()}
}
