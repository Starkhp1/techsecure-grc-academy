import {now} from './domain.mjs';
import path from 'node:path';

// Only educational scores are removed. Corporate P × I, residuals and NIST
// implementation levels belong to other domains and must remain intact.
export function withoutGrades(value){
 if(Array.isArray(value))return value.map(withoutGrades);
 if(!value||typeof value!=='object')return value;
 const out={};
 for(const [key,v] of Object.entries(value)){
  if(['grade','originalGrade','previousGrade','gradeUnknown','mean'].includes(key))continue;
  if(key==='acceptedStages'){out[key]=Object.fromEntries(Object.entries(v||{}).map(([stage,data])=>{const {score,...rest}=data;return [stage,withoutGrades(rest)]}));continue}
  if(key==='rubric'&&Array.isArray(v)){out[key]=v.map(c=>({label:c.label}));continue}
  out[key]=typeof v==='string'&&['concept','strengths','errors','improvements','suggestion'].includes(key)?stripGradeText(v):withoutGrades(v);
 }
 if(Array.isArray(out.criteria)){
  const wasGraded=typeof out.total==='number';
  out.criteria=out.criteria.map(c=>{const {score,max,...rest}=c;return {...rest,...(Number.isFinite(score)&&Number.isFinite(max)?{status:score>=max*.7?'Atende':'Revisar'}:{})}});
  if(wasGraded)out.ready=out.total>=7;
  delete out.total;
 }
 return out;
}

export function stripGradeText(value){return String(value)
 .replace(/^.*(?:nota educacional|nota final|média educacional|média geral|nota mínima|notas por|nota conhecida).*$/gmi,'')
 .replace(/(?:\*\*)?(?:nota(?: total| da etapa| educacional)?|pontuação educacional)(?:\*\*)?\s*[:=–—-]?\s*\*?\*?\d+(?:[.,]\d+)?\s*(?:\/\s*10|pontos?)(?:\*\*)?/gi,'')
 .replace(/\b\d+(?:[.,]\d+)?\s*\/\s*10\b/g,'')
 .replace(/\n{3,}/g,'\n\n').trim()}

export function removeStoredGrades(store){
 store.db.exec('CREATE TABLE IF NOT EXISTS app_migrations(id TEXT PRIMARY KEY,applied_at TEXT NOT NULL)');
 if(store.one('SELECT id FROM app_migrations WHERE id=?','qualitative-evaluation-v1'))return;
 if(store.one('SELECT id FROM users LIMIT 1'))store.db.prepare('VACUUM INTO ?').run(path.join(store.directory,'backups','antes-acompanhamento-qualitativo-'+Date.now()+'.sqlite'));
 store.transaction(()=>{
  for(const table of ['risks','exercise_states','evaluations','reviews','documents','document_versions','plans','settings','public_portfolios']){
   for(const row of store.all(`SELECT rowid AS rowKey,data FROM ${table}`)){
    const data=withoutGrades(JSON.parse(row.data));
    if(table==='public_portfolios'&&typeof data.report==='string')data.report=stripGradeText(data.report);
    store.run(`UPDATE ${table} SET data=? WHERE rowid=?`,JSON.stringify(data),row.rowKey);
   }
  }
  for(const row of store.all('SELECT id,criteria FROM attempts'))store.run('UPDATE attempts SET criteria=? WHERE id=?',JSON.stringify(withoutGrades(JSON.parse(row.criteria))),row.id);
  for(const row of store.all('SELECT id,before_data,after_data FROM change_log'))store.run('UPDATE change_log SET before_data=?,after_data=? WHERE id=?',row.before_data?JSON.stringify(withoutGrades(JSON.parse(row.before_data))):null,row.after_data?JSON.stringify(withoutGrades(JSON.parse(row.after_data))):null,row.id);
  for(const row of store.all("SELECT id,content FROM tutor_messages WHERE role='assistant'"))store.run('UPDATE tutor_messages SET content=? WHERE id=?',stripGradeText(row.content),row.id);
  store.run('INSERT INTO app_migrations VALUES(?,?)','qualitative-evaluation-v1',now());
  for(const row of store.all('SELECT id FROM users'))store.log(row.id,'Aprendizagem','Avaliações convertidas para acompanhamento qualitativo',null,{answersPreserved:true,correctionsPreserved:true});
 });
}
