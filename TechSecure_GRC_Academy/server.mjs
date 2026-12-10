import http from 'node:http';
import {readFileSync,existsSync,statSync,readdirSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {Store} from './src/store.mjs';
import {Academy} from './src/service.mjs';
import {installationId} from './src/installation.mjs';
import {getSession,createSession,createUser,passwordHash,passwordMatches} from './src/auth.mjs';
import {readSiteInfo} from './src/site-config.mjs';
import {check,AppError} from './src/domain.mjs';
import {demoState,stateMeta} from './src/demo-state.mjs';
import {lessonChapters} from './src/public-dataset.mjs';
import {listAuditEvidence,readAuditHistory} from './src/audit-project.mjs';
import {readTourCatalog} from './src/tour-state.mjs';
import {guidedLessonValues,readGuidedLesson} from './src/guided-lesson-state.mjs';
import {appVersion} from './src/app-version.mjs';
import {readChange,readChangePage} from './src/change-history.mjs';
import {encodeBody} from './src/http-compression.mjs';
import {riskPaletteCss} from './web/risk-palette.js';
import {displaySources,neutralContent,neutralText} from './src/content-origin.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const publicSimulation=demoState();
const demoPage=readFileSync(path.join(root,'web','index.html'),'utf8')
 .replace('<title>TechSecure GRC Academy</title>',`<title>Meu Portfólio GRC · TechSecure</title>
  <meta name="description" content="Conheça quatro projetos de GRC da TechSecure em uma demonstração educacional.">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Meu Portfólio GRC · TechSecure">
  <meta property="og:description" content="Projetos educacionais simulados de riscos, política, auditoria e NIST CSF 2.0.">`);
// Nome e frase do site.config.json na demonstração, nas mesmas meta tags do site público (o estado não traz nome).
const attribute=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
function demoPageWithSite(){const site=readSiteInfo();const tags=[site.publicName&&`<meta name="author" content="${attribute(site.publicName)}">`,site.tagline&&`<meta name="techsecure-tagline" content="${attribute(site.tagline)}">`].filter(Boolean).join('');return tags?demoPage.replace('<head>','<head>'+tags):demoPage}
function historyCursor(params){
 const cursor=params.get('cursor');
 check(cursor===null||(/^[1-9]\d{0,15}$/.test(cursor)&&Number.isSafeInteger(Number(cursor))),'Cursor de histórico inválido.');
 return cursor===null?null:Number(cursor);
}
function displayPayload(value,publicView) {
 if (value===null || typeof value!=='object') return value;
 const data={...value};
 for (const field of ['error','message','context']) if (typeof data[field]==='string') data[field]=neutralText(data[field]);
 return publicView?neutralContent(data):displaySources(data);
}

// Arquivos servidos ao navegador (caminho público → arquivo em web/).
export const assets={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css','/exports.js':'exports.js','/tutor.js':'tutor.js','/lesson.js':'lesson.js','/rich-text.js':'rich-text.js','/favicon.svg':'favicon.svg','/src/grc-calculations.mjs':'../src/grc-calculations.mjs',
 '/src/content-origin-labels.mjs':'../src/content-origin-labels.mjs','/design.css':'design.css','/charts.css':'charts.css','/data-grid.css':'data-grid.css','/interactions.css':'interactions.css',
 '/charts.js':'charts.js','/data-grid.js':'data-grid.js','/interactions.js':'interactions.js','/grid-views.js':'grid-views.js',
 '/risk-palette.js':'risk-palette.js','/risk-matrix.js':'risk-matrix.js','/risk-matrix.css':'risk-matrix.css',
 '/risk-matrix-view.js':'risk-matrix-view.js','/risk-matrix-interactions.js':'risk-matrix-interactions.js',
 '/risk-project.js':'risk-project.js','/risk-project.css':'risk-project.css','/risk-relations.js':'risk-relations.js','/risk-relations.css':'risk-relations.css',
 '/policy-view.js':'policy-view.js','/policy-view.css':'policy-view.css','/policy-diff.js':'policy-diff.js','/change-diff.js':'change-diff.js','/export-engine.js':'export-engine.js',
 '/audit-project.js':'audit-project.js','/audit-project.css':'audit-project.css',
 '/nist-project.js':'nist-project.js','/nist-project.css':'nist-project.css',
 '/dashboard.js':'dashboard.js','/dashboard.css':'dashboard.css',
 '/study.js':'study.js','/study.css':'study.css','/interviews.js':'interviews.js','/portfolio.js':'portfolio.js','/navigation.js':'navigation.js',
 '/export-data.js':'export-data.js','/export-office.js':'export-office.js','/export-xlsx.js':'export-xlsx.js',
 '/export-docx.js':'export-docx.js','/export-report.js':'export-report.js','/export-pdf.js':'export-pdf.js','/export-ui.js':'export-ui.js',
 '/export-privacy.js':'export-privacy.js','/demo.js':'demo.js','/project-about.js':'project-about.js','/home.js':'home.js','/change-groups.js':'change-groups.js','/term-hints.js':'term-hints.js','/display-ids.js':'display-ids.js','/policy-document.js':'policy-document.js','/soa.js':'soa.js','/audit-rules.js':'audit-rules.js','/boot-guard.js':'boot-guard.js','/theme-init.js':'theme-init.js','/trace-diagram.js':'trace-diagram.js','/presentation.js':'presentation.js','/presentation.css':'presentation.css','/components.js':'components.js','/src/policy-proposals.mjs':'../src/policy-proposals.mjs','/text-format.js':'text-format.js','/plan-deadlines.js':'plan-deadlines.js','/coherence-notes.js':'coherence-notes.js','/src/responsible-names.mjs':'../src/responsible-names.mjs','/src/trace-links.mjs':'../src/trace-links.mjs','/src/study-links.mjs':'../src/study-links.mjs','/related-actions.js':'related-actions.js','/tour.js':'tour.js','/nist-labels.js':'nist-labels.js',
 '/tour.css':'tour.css','/tour-presentation.js':'tour-presentation.js','/tour-features.js':'tour-features.js','/tour-features.css':'tour-features.css',
 '/guided-lesson.js':'guided-lesson.js','/guided-lesson.css':'guided-lesson.css',
 '/export-xlsx-data.js':'export-xlsx-data.js','/export-xlsx-layout.js':'export-xlsx-layout.js','/export-xlsx-package.js':'export-xlsx-package.js',
 '/export-xlsx-charts.js':'export-xlsx-charts.js','/export-xlsx-risks.js':'export-xlsx-risks.js','/export-xlsx-policy.js':'export-xlsx-policy.js',
 '/export-xlsx-audit.js':'export-xlsx-audit.js','/export-xlsx-nist.js':'export-xlsx-nist.js'};

// Versão do código servido: hash do conteúdo de todos os arquivos acima. A aba aberta compara com a versão
// que carregou e avisa quando o código mudou. O hash só é recalculado quando a data ou o tamanho de algum arquivo muda.
let codeCache={signature:'',version:''};
export function codeVersion(baseDir=root){
 const files=[...new Set(Object.values(assets))].sort().map(file=>path.join(baseDir,'web',file));
 const stats=files.map(file=>{try{const info=statSync(file);return `${info.mtimeMs}:${info.size}`}catch{return 'ausente'}});
 const signature=baseDir+'|'+stats.join('|');
 if(codeCache.signature===signature)return codeCache.version;
 const hash=createHash('sha256');
 for(const [index,file] of files.entries()){hash.update(path.relative(baseDir,file)+'|');if(stats[index]!=='ausente')hash.update(readFileSync(file));hash.update('|')}
 codeCache={signature,version:hash.digest('hex').slice(0,12)};
 return codeCache.version;
}

// Código do próprio servidor (server.mjs, src/ e a paleta usada no CSS). Recarregar a aba não basta quando ele
// muda: o processo em execução continua com a lista de arquivos e as regras antigas. A aba então pede para reiniciar.
function serverFiles(baseDir){
 const source=path.join(baseDir,'src');
 const files=existsSync(source)?readdirSync(source).filter(name=>/\.(?:mjs|sql|md)$/.test(name)).map(name=>path.join(source,name)):[];
 return [path.join(baseDir,'server.mjs'),path.join(baseDir,'web','risk-palette.js'),...files].sort();
}
export function serverCodeFingerprint(baseDir=root,cache=null){
 const files=serverFiles(baseDir);
 const signature=files.map(file=>{try{const info=statSync(file);return `${file}:${info.mtimeMs}:${info.size}`}catch{return file+':ausente'}}).join('|');
 if(cache?.signature===signature)return cache;
 const hash=createHash('sha256');
 for(const file of files){hash.update(path.relative(baseDir,file)+'|');try{hash.update(readFileSync(file))}catch{hash.update('ausente')}hash.update('|')}
 return {signature,hash:hash.digest('hex').slice(0,12)};
}
export function serverRestartWatcher(baseDir=root){
 const started=serverCodeFingerprint(baseDir);
 let current=started;
 return ()=>{current=serverCodeFingerprint(baseDir,current);return current.hash!==started.hash};
}

export function createApp({dataDir=process.env.APP_DATA_DIR||path.join(root,'.data'),port=Number(process.env.PORT||4387)}={}){
 const store=new Store(dataDir),academy=new Academy(store),logins=new Map(),failures=new Map(),restartNeeded=serverRestartWatcher();
 // Hash de referência: login com usuário inexistente custa o mesmo que um login real (não revela quais logins existem).
 let decoyHash=null;const decoy=()=>decoyHash??=passwordHash(randomBytes(24).toString('hex'));
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"};
 async function body(req){let data='';for await(const chunk of req){data+=chunk;check(Buffer.byteLength(data)<4_000_000,'Envio excede o limite de 4 MB.',413)}try{return JSON.parse(data)}catch{throw new AppError('JSON inválido.')}}
 const server=http.createServer(async(req,res)=>{
  const publicView=['/demo/api/state','/demo/api/tour-content'].includes((req.url??'').split('?')[0]);
  const display=publicView||req.headers['x-techsecure-view']==='display';
  const send=(res,status,value,extra={},cacheKey=null)=>{
   const head={...headers,'Content-Type':'application/json; charset=utf-8',...extra};
   const encoded=encodeBody({acceptEncoding:req.headers['accept-encoding'],contentType:head['Content-Type'],cacheKey,
     body:typeof value==='string'?value:JSON.stringify(display?displayPayload(value,publicView):value)});
   if(encoded.encoding)Object.assign(head,{'Content-Encoding':encoded.encoding,'Content-Length':encoded.body.length});
   head.Vary='Accept-Encoding';
   res.writeHead(status,head);res.end(encoded.body)};
  try{
  check(/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||''),'Host não permitido.',403);
  const url=new URL(req.url,`http://${req.headers.host}`);
  if(url.pathname==='/demo'||url.pathname.startsWith('/demo/')){
   if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'A demonstração é somente leitura.'},{Allow:'GET, HEAD'});
   if(url.pathname==='/demo/api/state'){
    const {tourSteps:_simulationSteps,...simulation}=publicSimulation,{tourSteps:_catalogSteps,...catalog}=readTourCatalog(store);
    return send(res,200,{...simulation,...catalog,guidedLessonChapters:lessonChapters(readGuidedLesson(store)),
     guidedLessonValues:guidedLessonValues(publicSimulation,publicSimulation.tourValues)});
   }
   if(url.pathname==='/demo/api/tour-content')return send(res,200,{tourSteps:readTourCatalog(store).tourSteps,guidedLesson:readGuidedLesson(store)});
   if(url.pathname==='/demo'||url.pathname==='/demo/')return send(res,200,demoPageWithSite(),{'Content-Type':'text/html; charset=utf-8'});
   throw new AppError('Página da demonstração não encontrada.',404);
  }
  if(url.pathname.startsWith('/share/')&&['GET','HEAD'].includes(req.method)){
   const item=store.one('SELECT 1 FROM public_portfolios WHERE token=?',url.pathname.slice(7));
   check(item,'Este link foi revogado ou não existe.',404);
   return send(res,302,'',{Location:'/demo'});
  }
  const user=url.pathname.startsWith('/api/')?getSession(store,req.headers.cookie):null;
  if(!['GET','HEAD'].includes(req.method)){check(req.headers.origin===url.origin,'Origem da requisição inválida.',403);check(req.headers['content-type']?.startsWith('application/json'),'Envie JSON.',415)}
  if(url.pathname==='/api/version'&&req.method==='GET')return send(res,200,{codeVersion:codeVersion(),serverRestart:restartNeeded()});
  if(url.pathname==='/api/boot'&&req.method==='GET')return send(res,200,{installationId:installationId(dataDir),appVersion,codeVersion:codeVersion(),setupRequired:!store.one('SELECT id FROM users LIMIT 1'),authenticated:!!user,user:user?{name:user.name,role:user.role}:null});
  if(url.pathname==='/api/setup'&&req.method==='POST'){check(!store.one('SELECT id FROM users LIMIT 1'),'A configuração inicial já foi concluída.',403);const p=await body(req);const u=createUser(store,p,true);const session=createSession(store,u.id);return send(res,200,{ok:true},{'Set-Cookie':`academy_session=${session.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`})}
  if(url.pathname==='/api/login'&&req.method==='POST'){const key=req.socket.remoteAddress;const recent=(logins.get(key)||[]).filter(t=>Date.now()-t<60000);check(recent.length<12,'Muitas tentativas. Aguarde um minuto.',429);recent.push(Date.now());logins.set(key,recent);const p=await body(req);const account=typeof p.username==='string'?p.username.trim().toLowerCase().slice(0,80):'';const failed=(failures.get(account)||[]).filter(t=>Date.now()-t<15*60000);check(failed.length<8,'Muitas tentativas para esta conta. Aguarde 15 minutos.',429);const u=account?store.one('SELECT * FROM users WHERE username=?',account):null;const valid=typeof p.password==='string'&&p.password.length<=256&&passwordMatches(p.password,u?u.password_hash:decoy())&&Boolean(u);if(!valid){failed.push(Date.now());failures.set(account,failed)}check(valid,'Login ou senha incorretos.',401);failures.delete(account);const session=createSession(store,u.id);return send(res,200,{ok:true},{'Set-Cookie':`academy_session=${session.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`})}
  if(url.pathname.startsWith('/api/')){check(user,'Entre para acessar seus dados.',401);if(req.method==='POST')check(req.headers['x-csrf-token']===user.csrf,'Sua sessão precisa ser atualizada. Recarregue a página.',403);
   if(url.pathname==='/api/state'&&req.method==='GET'){
    const state=academy.state(user);
    if(url.searchParams.get('history')==='xlsx'){
     state.changes=store.all('SELECT entity,action,before_data,after_data,created_at FROM change_log WHERE owner_id=? ORDER BY created_at DESC,rowid DESC',user.id)
       .map(row=>({entity:row.entity,action:row.action,before:JSON.parse(row.before_data),after:JSON.parse(row.after_data),createdAt:row.created_at}));
    }
    return send(res,200,{...state,evidenceFiles:store.all('SELECT id,risk_id AS riskId,filename,mime,bytes,sha256,created_at AS createdAt FROM evidence_files WHERE owner_id=? ORDER BY created_at',user.id),auditEvidence:listAuditEvidence(store,user.id),csrf:user.csrf,meta:stateMeta});
   }
   const riskHistoryMatch=/^\/api\/risk-history\/([A-Za-z0-9-]+)$/.exec(url.pathname);
   if(riskHistoryMatch&&req.method==='GET'){
    return send(res,200,neutralContent(store.riskHistory(user.id,riskHistoryMatch[1],historyCursor(url.searchParams))));
   }
   // Registro de alterações sob demanda (MODERNIZAÇÃO 2.2): páginas de lotes inteiros e "antes/depois" de um registro.
   if(url.pathname==='/api/changes'&&req.method==='GET')return send(res,200,neutralContent(readChangePage(store,user.id,url.searchParams.get('cursor'))));
   const changeMatch=/^\/api\/changes\/([A-Za-z0-9-]+)$/.exec(url.pathname);
   if(changeMatch&&req.method==='GET')return send(res,200,neutralContent(readChange(store,user.id,changeMatch[1])));
   // Conteúdo do tour e da Aula guiada: carregado só quando um dos dois é aberto.
   if(url.pathname==='/api/tour-content'&&req.method==='GET')return send(res,200,{tourSteps:readTourCatalog(store).tourSteps,guidedLesson:readGuidedLesson(store)});
   if(url.pathname==='/api/audit/history'&&req.method==='GET')return send(res,200,neutralContent(readAuditHistory(store,user.id,historyCursor(url.searchParams))));
   const auditAttachment=/^\/api\/audit\/evidence\/([A-Za-z0-9-]+)$/.exec(url.pathname);
   if(auditAttachment&&req.method==='GET'){
    const file=store.one('SELECT filename,mime,bytes,data FROM audit_evidence WHERE id=? AND owner_id=? AND data IS NOT NULL',auditAttachment[1],user.id);
    check(file,'Arquivo não encontrado.',404);
    res.writeHead(200,{...headers,'Content-Type':file.mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,'Content-Length':file.bytes});
    res.end(file.data);return;
   }
   if(url.pathname.startsWith('/api/evidence/')&&req.method==='GET'){const file=store.one('SELECT * FROM evidence_files WHERE id=? AND owner_id=?',url.pathname.slice(14),user.id);check(file,'Arquivo não encontrado.',404);res.writeHead(200,{...headers,'Content-Type':file.mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,'Content-Length':file.bytes});res.end(file.data);return}
   if(url.pathname==='/api/action'&&req.method==='POST')return send(res,200,await academy.action(user,await body(req)));
   if(url.pathname==='/api/review-document'&&req.method==='GET'){check(user.role==='admin','Perfil de administrador necessário.',403);const d=store.one('SELECT * FROM documents WHERE id=?',url.searchParams.get('id'));check(d,'Documento não encontrado.',404);return send(res,200,{id:d.id,ownerId:d.owner_id,kind:d.kind,version:d.version,data:JSON.parse(d.data)})}
   if(url.pathname==='/api/logout'&&req.method==='POST'){store.run('DELETE FROM sessions WHERE id=?',user.sessionId);return send(res,200,{ok:true},{'Set-Cookie':'academy_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
   if(url.pathname==='/api/review'&&req.method==='GET'){check(user.role==='admin','Perfil de administrador necessário.',403);const a=store.one('SELECT * FROM attempts WHERE id=?',url.searchParams.get('id'));check(a,'Tentativa não encontrada.',404);return send(res,200,{...a,answers:JSON.parse(a.answers),criteria:JSON.parse(a.criteria),risk:store.risk(a.owner_id,a.risk_id)})}
   throw new AppError('Rota não encontrada.',404);
  }
  check(req.method==='GET'||req.method==='HEAD','Método não permitido.',405);
  if(url.pathname==='/risk-palette.css')return send(res,200,riskPaletteCss(),{'Content-Type':'text/css; charset=utf-8'});
  const file=assets[url.pathname];check(file,'Página não encontrada.',404);const mime=file.endsWith('.css')?'text/css':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.svg')?'image/svg+xml':'text/html';const filePath=path.join(root,'web',file),info=statSync(filePath);return send(res,200,readFileSync(filePath,'utf8'),{'Content-Type':`${mime}; charset=utf-8`},`${filePath}|${info.mtimeMs}|${info.size}`);
 }catch(error){if(!res.headersSent)send(res,error.status||500,{error:error.status?error.message:'Não foi possível concluir a operação. Seus dados já salvos foram preservados.'});if(!error.status)console.error('Erro interno:',error.message)}});
 return {server,store,academy,async start(){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});if(store.one('SELECT id FROM users LIMIT 1'))await store.backup();return `http://127.0.0.1:${server.address().port}`},async close(){await new Promise(r=>server.close(r));store.close()}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const app=createApp();try{const url=await app.start();console.log(`TechSecure GRC Academy em ${url}\nDados persistentes em ${app.store.directory}\nFeche esta janela para encerrar o servidor.`);let closing=false;const stop=async()=>{if(closing)return;closing=true;await app.close();process.exit(0)};process.on('SIGINT',stop);process.on('SIGTERM',stop);const daily=setInterval(()=>app.store.backup().catch(()=>console.error('Não foi possível criar o backup automático.')),24*3600000);daily.unref()}catch(e){console.error(e.code==='EADDRINUSE'?'A aplicação já está aberta na porta configurada.':e.message);process.exit(1)}
}
