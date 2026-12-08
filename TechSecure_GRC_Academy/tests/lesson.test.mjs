import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../src/store.mjs';
import {createUser} from '../src/auth.mjs';
import {Academy} from '../src/service.mjs';
import {STAGES,FIELDS,rubric} from '../src/domain.mjs';
import {lessonFor} from '../src/pedagogy.mjs';
import {renderLesson,renderMarkdownSafe,lessonAction,updateLessonProgress} from '../web/lesson.js';
import {installationId} from '../src/installation.mjs';
import {createApp} from '../server.mjs';
import {localRequest} from './transport.mjs';
import manifest from '../package.json' with { type: 'json' };
const temp=()=>mkdtempSync(path.join(tmpdir(),'academy-lesson-'));
function fixture(){const s=new Store(temp(),{importReport:false}),u=createUser(s,{name:'Pedro teste',username:'lesson-test',password:'SenhaQA12345!'},true),a=new Academy(s);return {s,u,a}}
const helpers={heading:(a,b,c)=>`<header><h1>${b}</h1><p>${c}</p></header>`,riskTabs:()=>'',exerciseFields:()=>'<div>campos da etapa</div>',date:()=> 'Data de teste',icon:()=>''};
function state(a,u){return {...a.state(u),meta:{stages:STAGES,fields:FIELDS}}}
test('Aula guiada traz objetivo, cenário, orientação, cinco perguntas e dicas sem preencher respostas',()=>{const {s,u,a}=fixture();try{const st=state(a,u),r=s.risk(u.id,'R-07');const html=renderLesson(st,r,helpers);for(const title of ['1. Objetivo do exercício','2. Cenário corporativo','3. Como pensar como um analista GRC','4. Sua atividade prática'])assert(html.includes(title));assert.equal((html.match(/<summary>Ver dica<\/summary>/g)||[]).length,5);assert(html.includes('0/5 respondidas'));assert(html.includes('R-06 concluído'));assert(!html.includes('name="rating"'));for(let i=0;i<5;i++)assert.match(html,new RegExp('name="field'+i+'"[^>]*><\\/textarea>'))}finally{s.close()}});
test('Rascunho preenchido mantém o texto e o progresso em cinco de cinco',async()=>{const {s,u,a}=fixture();try{const fields=['Os computadores do meu rascunho','Ameaça descrita pelo participante','Fragilidades identificadas','Risco descrito pelo participante','Controle recomendado pelo participante'];await a.action(u,{action:'draft',riskId:'R-07',stage:0,answers:{fields}});const html=renderLesson(state(a,u),s.risk(u.id,'R-07'),helpers);assert(html.includes('5/5 respondidas'));for(const f of fields)assert(html.includes(f));assert.deepEqual(s.state(u.id).drafts['R-07'].answers.fields,fields)}finally{s.close()}});
test('Correção individual revela um critério por vez e pede confirmação antes do resultado',()=>{const {s,u,a}=fixture();try{const st=state(a,u),r=s.risk(u.id,'R-07'),attempt={id:'attempt-lesson',riskId:r.id,stage:0,answers:{fields:['meu ativo','minha ameaça','minha vulnerabilidade','meu risco','meu controle']}};st.attempts=[attempt];st.evaluations=[{id:'eval-lesson',attemptId:attempt.id,source:'manual',data:{ready:true,concept:'Explicação do conceito técnico.',criteria:rubric(0).map((c,i)=>({...c,status:'Atende',strengths:'ACERTO CAMPO '+i,errors:'Nenhum erro identificado.',improvements:'Explicitar evidências.',suggestion:'Redação profissional do campo '+i}))}}];let html=renderLesson(st,r,helpers);assert(html.includes('ACERTO CAMPO 0'));assert(!html.includes('ACERTO CAMPO 1'));assert(html.includes('Entendi, corrigir o próximo campo'));assert(!html.includes('data-action="advance"'));globalThis.localStorage={getItem:()=> '5'};try{html=renderLesson(st,r,helpers);assert(html.includes('CORREÇÃO DA ETAPA CONCLUÍDA'));assert(html.includes('data-action="advance"'))}finally{delete globalThis.localStorage}}finally{s.close()}});
test('Formatação de mensagens aceita títulos e listas, mas escapa HTML e scripts',()=>{const html=renderMarkdownSafe('## Acertos\n**Boa identificação**\n- Ponto um\n- <img src=x onerror=alert(1)>\n<script>alert(2)</script>');assert(html.includes('<h3>Acertos</h3>'));assert(html.includes('<strong>Boa identificação</strong>'));assert(html.includes('<ul>'));assert(!html.includes('<img'));assert(!html.includes('<script>'));assert(html.includes('&lt;script&gt;'))});
test('Dados da aula refletem somente a etapa atual e o histórico confirmado',()=>{const {s,u}=fixture();try{const r=s.risk(u.id,'R-07');const guide=lessonFor(r,s.state(u.id).risks);assert.equal(guide.stage,0);assert(!('grade' in guide.previous));assert.equal(guide.questions.length,5);assert(!('probability' in guide));assert(!('impact' in guide));assert(guide.method.includes('aguardando confirmação'))}finally{s.close()}});
test('Identidade da instalação distingue bancos e a versão do pacote aparece no boot e nos dois estados',async()=>{
  const one=createApp({dataDir:temp()}),two=createApp({dataDir:temp()});
  try {
    const a=await(await localRequest(one,'/api/boot')).json(),b=await(await localRequest(two,'/api/boot')).json();
    assert.equal(a.installationId,installationId(one.store.directory));
    assert.notEqual(a.installationId,b.installationId);
    assert(!JSON.stringify(a).includes(one.store.directory));
    const setup=await localRequest(one,'/api/setup',{
      method:'POST',headers:{Origin:'http://127.0.0.1:4387','Content-Type':'application/json'},
      body:JSON.stringify({name:'Verificação de versão',username:'version-qa',password:'SenhaQA12345!'}),
    });
    assert.equal(setup.status,200);
    const headers={Cookie:setup.headers.get('Set-Cookie').split(';')[0]};
    const account=await(await localRequest(one,'/api/state',{headers})).json();
    const demo=await(await localRequest(one,'/demo/api/state')).json();
    for (const response of [a,b,account,demo]) assert.equal(response.appVersion,manifest.version);
  } finally {
    one.store.close();
    two.store.close();
  }
});
