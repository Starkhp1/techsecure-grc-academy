import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Store} from '../src/store.mjs';
import {createUser} from '../src/auth.mjs';
test('Atualizador preserva conta, rascunho e segredos locais, com backup antes da migração',{skip:process.platform!=='win32'},()=>{
 const target=mkdtempSync(path.join(tmpdir(),'techsecure-old-install-'));
 writeFileSync(path.join(target,'server.mjs'),'// Arquivo da instalação anterior de teste.');
 mkdirSync(path.join(target,'src'));writeFileSync(path.join(target,'src','schema.sql'),'-- versão anterior de teste');
 const store=new Store(path.join(target,'.data'));const user=createUser(store,{name:'Pedro QA',username:'update-qa',password:'SenhaQA12345!'},true);
 const draft={stage:0,answers:{fields:['Computadores do meu rascunho','','','','']},savedAt:new Date().toISOString()};store.run('INSERT INTO exercise_states VALUES(?,?,?)',user.id,'R-07',JSON.stringify(draft));
 const risks=store.state(user.id).risks;const hash=store.one('SELECT password_hash FROM users WHERE id=?',user.id).password_hash;
 store.db.exec('DROP TABLE tutor_messages');store.close();writeFileSync(path.join(target,'.data','marker.key'),'segredo-local-de-teste');
 const script=fileURLToPath(new URL('../scripts/update.ps1',import.meta.url));const result=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',script,'-Destination',target],{encoding:'utf8',timeout:30000,env:{...process.env,TECHSECURE_NODE:process.execPath}});
 assert.equal(result.status,0,result.stderr||result.stdout);assert(readFileSync(path.join(target,'web','tutor.js'),'utf8').includes('tutorPanel'));assert.equal(readFileSync(path.join(target,'.data','marker.key'),'utf8'),'segredo-local-de-teste');
 assert.match(readFileSync(path.join(target,'README.md'),'utf8'),/Modo Demonstração/);
 assert.match(readFileSync(path.join(target,'docs','AULA_GUIADA_TEXTOS.md'),'utf8'),/Capítulo 8/);
 assert.equal(existsSync(path.join(target,'_privado')),false);
 const migrated=new Store(path.join(target,'.data'));try{assert.equal(migrated.one('SELECT password_hash FROM users WHERE id=?',user.id).password_hash,hash);assert.deepEqual(migrated.state(user.id).risks,risks);assert.deepEqual(migrated.state(user.id).drafts['R-07'],draft);assert.deepEqual(migrated.state(user.id).tutorMessages,[]);assert(readdirSync(path.join(target,'.data','backups')).some(n=>n.startsWith('antes-atualizacao-')));assert(readdirSync(path.join(target,'.updates')).length>0)}finally{migrated.close()}
});
