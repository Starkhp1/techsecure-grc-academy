import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../src/store.mjs';
import {Academy} from '../src/service.mjs';
import {createUser} from '../src/auth.mjs';
import {createApp} from '../server.mjs';
import {localRequest} from './transport.mjs';
const temp=()=>mkdtempSync(path.join(tmpdir(),'academy-security-'));
test('Anexos: assinatura, extensão, tamanho, hash e acesso por proprietário',async()=>{const s=new Store(temp()),u=createUser(s,{name:'Dono QA',username:'owner-qa',password:'SenhaTeste12345'},true),a=new Academy(s);try{const p={action:'upload-evidence',riskId:'R-07',filename:'evidencia.txt',mime:'text/plain',base64:Buffer.from('Evidência simulada de testes.').toString('base64')};const result=await a.action(u,p);const file=s.one('SELECT * FROM evidence_files WHERE id=?',result.id);assert.equal(file.owner_id,u.id);assert.equal(file.sha256.length,64);assert.equal(file.data.length,file.bytes);await assert.rejects(a.action(u,{...p,filename:'arquivo.pdf',mime:'application/pdf'}));await assert.rejects(a.action(u,{...p,filename:'../arquivo.txt'}));await assert.rejects(a.action(u,{...p,base64:Buffer.alloc(2*1024*1024+1,1).toString('base64')}));const backup=await s.backup();assert(existsSync(path.join(s.directory,'backups',backup)))}finally{s.close()}});
test('Link de portfólio abre só a simulação e pode ser revogado',async()=>{
 const app=createApp({dataDir:temp()}),origin='http://127.0.0.1:4387';
 try{
  const setup=await localRequest(app,'/api/setup',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
   body:JSON.stringify({name:'Pessoa Reservada QA',username:'portfolio-qa',password:'SenhaTeste12345'})});
  const cookie=setup.headers.get('Set-Cookie').split(';')[0];
  const state=await(await localRequest(app,'/api/state',{headers:{Cookie:cookie}})).json();
  assert.equal(state.publicPortfolio,null);
  const headers={Origin:origin,'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':state.csrf};
  const secret='Snapshot antigo com conta@privado.test e chave protegida';
  const publication=await(await localRequest(app,'/api/action',{method:'POST',headers,
   body:JSON.stringify({action:'publish-portfolio',report:secret})})).json();
  const stored=app.store.one('SELECT data FROM public_portfolios WHERE token=?',publication.token);
  assert.deepEqual(JSON.parse(stored.data),{simulation:true});
  app.store.run('UPDATE public_portfolios SET data=? WHERE token=?',JSON.stringify({report:secret}),publication.token);
  const shared=await localRequest(app,'/share/'+publication.token);
  assert.equal(shared.status,302);
  assert.equal(shared.headers.get('Location'),'/demo');
  assert.equal(await shared.text(),'');
  assert.equal(JSON.parse(app.store.one('SELECT data FROM public_portfolios WHERE token=?',publication.token).data).report,secret);
  await localRequest(app,'/api/action',{method:'POST',headers,body:'{"action":"unpublish-portfolio"}'});
  assert.equal((await localRequest(app,'/share/'+publication.token)).status,404);
 }finally{app.store.close()}
});
test('Senha alterada e dados secretos não expostos pelo estado',async()=>{const s=new Store(temp()),u=createUser(s,{name:'Dono QA',username:'secrets-qa',password:'SenhaTeste12345'},true),a=new Academy(s);try{for(const action of ['configure-integration','disable-integration','request-evaluation','request-document-evaluation'])await assert.rejects(a.action(u,{action,key:'fake-unit-test-key-not-real'}),/Ação não encontrada/);const state=JSON.stringify(a.state(u));assert(!state.includes('fake-unit-test-key'));assert(!state.includes('password_hash'));assert(!state.includes('sessionId'));assert(!('integration' in a.state(u)));await assert.rejects(a.action(u,{action:'change-password',currentPassword:'errada',newPassword:'SenhaNova12345'}));await a.action({...u,sessionId:'test'},{action:'change-password',currentPassword:'SenhaTeste12345',newPassword:'SenhaNova12345'})}finally{s.close()}});
