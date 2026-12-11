import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { appRoot, buildPublic, pngSize, validateSiteConfig } from '../scripts/build-public.mjs';
import { createStaticServer } from '../scripts/serve-static.mjs';
import { publicSafetyIssues } from '../src/public-dataset.mjs';
import { riskAssessment } from '../src/grc-calculations.mjs';
import { exportsByKind, simulationContext, simulationNotice } from '../web/export-data.js';
import { localRequest } from './transport.mjs';
import { officeParts, officeText, pdfInfo, pdfText } from './document-text.mjs';

const siteConfig = JSON.parse(readFileSync(path.join(appRoot,'site.config.json'),'utf8'));
const { version } = JSON.parse(readFileSync(path.join(appRoot,'package.json'),'utf8'));

async function built(t, config = {}) {
  const outDir = mkdtempSync(path.join(tmpdir(),'techsecure-public-build-'));
  t.after(()=>rmSync(outDir,{recursive:true,force:true,maxRetries:3}));
  const result = await buildPublic({outDir,config,ogImage:'fallback'});
  const read = file => readFileSync(path.join(outDir,...file.split('/')));
  return { ...result, read, text: file => read(file).toString('utf8') };
}

const attributeValues = (html, attribute) => [...html.matchAll(new RegExp(`\\s${attribute}="([^"]*)"`,'g'))].map(match=>match[1]);

test('Build público gera site estático com caminhos relativos, assets versionados e arquivos de hospedagem', async t=>{
  // Cenário sem siteUrl e na raiz, explícito: o site.config.json versionado traz o endereço publicado.
  const site = await built(t,{basePath:'/',siteUrl:''});
  for (const file of ['index.html','404.html','og-image.png','.nojekyll','_headers','vercel.json','manifest.webmanifest','sw.js',
    ...Object.values(site.assets)]) assert.ok(existsSync(path.join(site.outDir,...file.split('/'))),file);
  assert.match(site.hash,/^[0-9a-f]{12}$/);
  // MODERNIZAÇÃO 2.3: um JS e um CSS empacotados, cada arquivo com o hash do próprio conteúdo no nome.
  for (const file of Object.values(site.assets)) assert.match(file,/^assets\/[\w-]+\.[0-9a-f]{10}\.(?:js|css|json|svg|png)$/,file);
  const scripts = readdirSync(path.join(site.outDir,'assets')).filter(file=>/\.(?:m?js|css)$/.test(file)).sort();
  assert.deepEqual(scripts,['app.js','comum.js','export-engine.js','app.css','theme-init.js','boot-guard.js'].map(name=>site.assets[name].slice(7)).sort());
  assert.equal(existsSync(path.join(site.outDir,'web')),false,'Nenhum módulo solto do código-fonte no site.');
  assert.doesNotMatch(site.text(site.assets['app.js']),/node:sqlite|createServer|passwordHash/,'Módulos do servidor ficam fora do pacote.');

  const html = site.text('index.html');
  const links = [...attributeValues(html,'href'),...attributeValues(html,'src')];
  const template = readFileSync(path.join(appRoot,'web','index.html'),'utf8');
  assert.equal((template.match(/<link rel="stylesheet"/g) ?? []).length,18);
  assert.deepEqual(links.sort(),[site.assets['app.css'],site.assets['comum.js'],site.assets['favicon.svg'],site.assets['theme-init.js'],site.assets['app.js'],
    site.assets['boot-guard.js'],site.assets['apple-touch-icon.png'],'manifest.webmanifest'].sort(),'18 CSS viram 1; scripts e ícones com hash.');
  for (const link of links) {
    assert.doesNotMatch(link,/^(?:\/|[a-z]+:)/i,'Caminho relativo: '+link);
    assert.ok(existsSync(path.join(site.outDir,...link.split('/'))),link);
  }
  assert.ok(html.includes(`<meta name="techsecure-mode" content="public" data-state="${site.assets['state.json']}" data-tour-content="${site.assets['tour-content.json']}">`));
  assert.match(html,/<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self';[^"]*connect-src 'self'/);
  assert.match(html,/<html lang="pt-BR">/);
  assert.match(html,new RegExp(`<title>${siteConfig.siteTitle}</title>`));
  assert.match(html,/<meta name="author" content="Pedro Henrique">/);
  for (const property of ['og:title','og:description','og:image','og:image:width','og:image:height','og:locale']) {
    assert.match(html,new RegExp(`<meta property="${property}" content="[^"]+">`),property);
  }
  for (const name of ['twitter:card','twitter:title','twitter:description','twitter:image']) {
    assert.match(html,new RegExp(`<meta name="${name}" content="[^"]+">`),name);
  }
  assert.match(html,/<meta property="og:image" content="og-image.png">/);
  assert.doesNotMatch(html,/rel="canonical"/,'Sem siteUrl não há endereço canônico.');
  assert.deepEqual(pngSize(site.read('og-image.png')),{width:1200,height:630});
  assert.ok(site.warnings.some(warning=>/siteUrl/.test(warning)),'Avisa que o siteUrl está vazio.');

  const headers = site.text('_headers');
  assert.match(headers,/\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(headers,/\/index\.html\n {2}Cache-Control: no-cache/);
  const vercel = JSON.parse(site.text('vercel.json'));
  assert.ok(vercel.headers.some(rule=>rule.source==='/assets/(.*)' && /immutable/.test(rule.headers[0].value)));

  const notFound = site.text('404.html');
  assert.match(notFound,/Página não encontrada/);
  assert.match(notFound,/class="primary" href="\/">Abrir o portfólio/);
  assert.ok(notFound.includes(simulationNotice));
  assert.equal(site.text('.techsecure-public-build').trim(),`${version} ${site.hash}`);
});

test('Build em subpasta usa o caminho-base no 404 e endereço absoluto na prévia quando o siteUrl existe', async t=>{
  const site = await built(t,{basePath:'/portfolio-grc/',siteUrl:'https://exemplo.github.io/portfolio-grc'});
  const html = site.text('index.html');
  assert.match(html,/<link rel="canonical" href="https:\/\/exemplo.github.io\/portfolio-grc\/">/);
  assert.match(html,/<meta property="og:image" content="https:\/\/exemplo.github.io\/portfolio-grc\/og-image.png">/);
  assert.match(html,/<meta name="twitter:image" content="https:\/\/exemplo.github.io\/portfolio-grc\/og-image.png">/);
  assert.match(html,/<meta property="og:url" content="https:\/\/exemplo.github.io\/portfolio-grc\/">/);
  const notFound = site.text('404.html');
  assert.match(notFound,/class="primary" href="\/portfolio-grc\/">Abrir o portfólio/);
  assert.ok(notFound.includes(`href="/portfolio-grc/${site.assets['favicon.svg']}"`));
  assert.deepEqual(site.warnings,[]);
});

test('Dataset público vem do seed oficial, é igual ao da demonstração e mantém os números de referência', async t=>{
  const site = await built(t);
  const dataset = JSON.parse(site.text(site.assets['state.json']));
  const dataDir = mkdtempSync(path.join(tmpdir(),'techsecure-public-reference-'));
  const app = createApp({dataDir});
  t.after(async()=>{await app.close();rmSync(dataDir,{recursive:true,force:true,maxRetries:3});});
  const demo = await (await localRequest(app,'/demo/api/state')).json();
  const { downloads, ...content } = dataset;
  assert.deepEqual(content,demo);
  // Conteúdo do tour e da Aula guiada: arquivo próprio, igual ao da demonstração e também conferido.
  const tour = JSON.parse(site.text(site.assets['tour-content.json']));
  assert.deepEqual(tour,await (await localRequest(app,'/demo/api/tour-content')).json());
  assert.deepEqual(publicSafetyIssues(tour),[]);
  assert.equal(dataset.tourSteps,undefined);
  assert.equal(dataset.guidedLesson,undefined);
  assert.deepEqual(downloads,site.downloads);
  assert.deepEqual(publicSafetyIssues(dataset),[]);
  assert.equal(dataset.readOnly,true);
  assert.equal(dataset.user,undefined);
  assert.equal(dataset.csrf,undefined);
  for (const key of ['drafts','attempts','evaluations','tutorMessages','tourProgress','guidedLessonProgress']) {
    assert.ok(!dataset[key] || Object.keys(dataset[key]).length===0,key);
  }
  const text = JSON.stringify(dataset);
  assert.doesNotMatch(text,/[\w.+-]+@[\w-]+\.[\w.-]+/,'Nenhum e-mail.');
  assert.doesNotMatch(text,/Pedro|Henrique|Gomes|Stark/,'Nenhum nome pessoal no dataset.');
  assert.doesNotMatch(text,/[A-Za-z]:\\\\|\/Users\/|\/home\//,'Nenhum caminho local.');

  const risk = dataset.risks.find(item=>item.id==='R-02');
  assert.equal(riskAssessment(risk,dataset.settings.criteria).score,20);
  assert.equal(dataset.tourValues.riskLevel,'20 · Crítico');
  assert.equal(dataset.tourValues.rate,'18,18%');
  assert.equal(dataset.phase1.metrics.audit.rate.toFixed(2),'18.18');
  const { nist } = dataset.phase1.metrics;
  assert.deepEqual([nist.current,nist.target,nist.gap].map(value=>value.toFixed(2)),['0.67','3.08','2.42']);
  assert.deepEqual([dataset.tourValues.current,dataset.tourValues.target,dataset.tourValues.gap],['0,67','3,08','2,42']);
  assert.equal(dataset.guidedLessonChapters.length,8);
  assert.equal(tour.guidedLesson.length,8);
  assert.ok(dataset.tourQuickStepIds.length>0);
});

test('Downloads pré-gerados têm nomes com versão, o nome público nas propriedades e o aviso de simulação', async t=>{
  const site = await built(t);
  const author = siteConfig.publicName;
  const files = readdirSync(path.join(site.outDir,'downloads')).sort();
  const expected = Object.entries(exportsByKind).flatMap(([kind,{file}])=>
    (kind==='policy'?['docx','pdf','xlsx']:['pdf','xlsx']).map(format=>`TechSecure_${file}_v${version}.${format}`)).sort();
  assert.deepEqual(files,expected);
  assert.deepEqual(Object.keys(site.downloads),Object.keys(exportsByKind));
  for (const [kind,formats] of Object.entries(site.downloads)) {
    for (const [format,href] of Object.entries(formats)) {
      assert.match(href,new RegExp(`^downloads/TechSecure_${exportsByKind[kind].file.replace(/\./g,'\\.')}_v${version.replace(/\./g,'\\.')}\\.${format}$`));
      const content = site.read(href);
      if (format==='pdf') {
        const pdf = content.toString('latin1');
        assert.match(pdf,/^%PDF-1\.4\n/);
        assert.equal(pdfInfo(pdf).Author,author,href);
        assert.equal(pdfInfo(pdf).Title,exportsByKind[kind].title,href);
        assert.ok(pdfText(pdf).includes(simulationNotice),href);
      } else {
        const parts = officeParts(content);
        const core = new Map(parts).get('docProps/core.xml');
        assert.ok(core,href+' sem docProps/core.xml');
        assert.match(core,new RegExp(`<dc:creator>${author}</dc:creator>`),href);
        assert.match(core,new RegExp(`<cp:lastModifiedBy>${author}</cp:lastModifiedBy>`),href);
        assert.ok(officeText(parts).replace(/\s+/g,' ').includes(simulationContext),href);
        assert.doesNotMatch(officeText(parts),/[\w.+-]+@[\w-]+\.[\w.-]+/,href+' sem e-mail');
      }
    }
  }
});

test('Configuração do site recusa e-mail, telefone e caminho-base inválido', ()=>{
  const valid = {publicName:'Nome Público',siteTitle:'Título',description:'Descrição',siteUrl:'',basePath:'/'};
  assert.equal(validateSiteConfig(valid).config.publicName,'Nome Público');
  assert.match(validateSiteConfig(valid).warnings[0],/siteUrl/);
  assert.throws(()=>validateSiteConfig({...valid,publicName:'nome@exemplo.com'}),/e-mail/);
  assert.throws(()=>validateSiteConfig({...valid,publicName:'Nome (11) 91234-5678'}),/telefone/);
  assert.throws(()=>validateSiteConfig({...valid,publicName:''}),/publicName/);
  assert.throws(()=>validateSiteConfig({...valid,basePath:'portfolio'}),/basePath/);
  assert.throws(()=>validateSiteConfig({...valid,basePath:'/a/../b/'}),/basePath/);
  assert.throws(()=>validateSiteConfig({...valid,siteUrl:'exemplo.com'}),/siteUrl/);
  assert.throws(()=>validateSiteConfig({...valid,siteUrl:'https://exemplo.github.io/outro/'}),/basePath/);
  assert.equal(validateSiteConfig({...valid,basePath:'/portfolio-grc/',siteUrl:'https://exemplo.github.io/portfolio-grc'}).config.siteUrl,
    'https://exemplo.github.io/portfolio-grc/');
  assert.doesNotMatch(siteConfig.publicName,/@|\d/);
});

test('Build é reproduzível e não apaga pasta de saída que não veio dele', async t=>{
  const first = await built(t), second = await built(t);
  assert.equal(first.hash,second.hash,'Mesmo conteúdo gera a mesma versão de assets.');
  const foreign = mkdtempSync(path.join(tmpdir(),'techsecure-public-foreign-'));
  t.after(()=>rmSync(foreign,{recursive:true,force:true,maxRetries:3}));
  writeFileSync(path.join(foreign,'importante.txt'),'não apagar');
  await assert.rejects(buildPublic({outDir:foreign,ogImage:'fallback'}),/nada foi apagado/);
  assert.equal(readFileSync(path.join(foreign,'importante.txt'),'utf8'),'não apagar');
  await assert.rejects(buildPublic({outDir:path.dirname(appRoot),ogImage:'fallback'}),/não pode conter o projeto/);
  await buildPublic({outDir:first.outDir,ogImage:'fallback'});
  assert.ok(existsSync(path.join(first.outDir,'index.html')),'Reconstrói por cima do próprio build.');
});

test('Servidor estático respeita o caminho-base, responde 404 amigável e não sai da pasta publicada', async t=>{
  const root = mkdtempSync(path.join(tmpdir(),'techsecure-static-'));
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}));
  mkdirSync(path.join(root,'site'));
  writeFileSync(path.join(root,'segredo.txt'),'fora da pasta');
  writeFileSync(path.join(root,'site','index.html'),'<p>início</p>');
  writeFileSync(path.join(root,'site','404.html'),'<p>Página não encontrada</p>');
  const preview = createStaticServer({root:path.join(root,'site'),basePath:'/portfolio-grc/'});
  const url = await preview.start();
  t.after(()=>preview.close());
  const origin = new URL(url).origin;
  assert.equal(url,origin+'/portfolio-grc/');
  const home = await fetch(url);
  assert.equal(home.status,200);
  assert.match(home.headers.get('content-type'),/text\/html/);
  assert.equal(await home.text(),'<p>início</p>');
  const redirect = await fetch(origin+'/portfolio-grc',{redirect:'manual'});
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('location'),'/portfolio-grc/');
  for (const target of ['/','/index.html','/portfolio-grc/nada.html','/portfolio-grc/%2e%2e/segredo.txt','/portfolio-grc/..%2fsegredo.txt']) {
    const response = await fetch(origin+target);
    assert.equal(response.status,404,target);
    assert.match(await response.text(),/Página não encontrada/,target);
  }
  assert.equal((await fetch(url,{method:'POST'})).status,405);
});
