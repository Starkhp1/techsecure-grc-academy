// npm run build:public — gera dist-public/, o site estático do modo Público.
// Sem servidor, login nem API: HTML, CSS, JS, o JSON de dados do seed oficial e as exportações prontas.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertPublicSafe, publicDataset, publicTourContent } from '../src/public-dataset.mjs';
import { localApprovals, readPublicLinks, writePublicLinks } from '../src/public-links.mjs';
import { findings } from '../src/term-scan.mjs';
import { exportsByKind, simulationNotice, simulationSeal } from '../web/export-data.js';
import { buildShareableExportData } from '../web/export-privacy.js';
import { buildWorkbookData } from '../web/export-xlsx-data.js';
import { workbookBlob } from '../web/export-xlsx.js';
import { reportPdfBlob } from '../web/export-pdf.js';
import { policyDocxBlob } from '../web/export-docx.js';
import { riskPaletteCss } from '../web/risk-palette.js';
import { normalizeBasePath } from './serve-static.mjs';

export const appRoot = fileURLToPath(new URL('../', import.meta.url));
export const ogImageSize = { width: 1200, height: 630 };
const buildMarker = '.techsecure-public-build';
const fallbackImage = join(appRoot, 'public-assets', 'og-image.png');
// Cores do app instalado (as mesmas do favicon e do tema claro).
export const brandColor = '#0f766e';
const backgroundColor = '#f4f6f9';

// ---------- site.config.json ----------
// A validação fica em src/site-config.mjs (usada também pelo servidor); as funções seguem exportadas daqui.
export { localPath, readSiteConfig, validateSiteConfig } from '../src/site-config.mjs';
import { readSiteConfig, validateSiteConfig, localPath } from '../src/site-config.mjs';

// ---------- Exportações pré-geradas ----------

const toBuffer = async blob => Buffer.from(await blob.arrayBuffer());

export async function generateDownloads(reference, { author, now }) {
  const options = { now, scope: 'Todos os registros' };
  const shareable = buildShareableExportData(reference, reference, options);
  const workbook = buildWorkbookData(reference, reference, options);
  const files = [], manifest = {};
  for (const [kind, { file }] of Object.entries(exportsByKind)) {
    const base = `TechSecure_${file}_v${reference.appVersion}`;
    const formats = [['xlsx', () => workbookBlob(workbook, kind, { author })], ['pdf', () => reportPdfBlob(shareable, kind, { author })]];
    if (kind === 'policy') formats.push(['docx', () => policyDocxBlob(shareable, { author })]);
    manifest[kind] = {};
    for (const [format, make] of formats) {
      const name = `${base}.${format}`;
      files.push({ path: `downloads/${name}`, content: await toBuffer(make()) });
      manifest[kind][format] = `downloads/${name}`;
    }
  }
  return { files, manifest };
}

// ---------- Currículo (opcional) ----------

// O build lê o PDF e recusa e-mail ou telefone em texto aberto. Texto comprimido dentro do PDF não é legível aqui:
// nesse caso o build avisa para conferir o arquivo antes de publicar.
const resumeContacts = [/[\w.+-]+@[\w-]+\.[\w.-]+/, /(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]\d{4}\b/];
export function readResume(config, baseDir, warnings) {
  if (!config.resumeFile) return null;
  const file = resolve(baseDir, config.resumeFile);
  if (!existsSync(file)) throw new Error(`O currículo indicado em "resumeFile" não existe: ${config.resumeFile}`);
  const content = readFileSync(file);
  if (content.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('"resumeFile" não é um PDF válido.');
  const text = content.toString('latin1');
  if (resumeContacts.some(pattern => pattern.test(text))) throw new Error('O currículo contém e-mail ou telefone; publique uma versão sem contatos.');
  if (findings('resumeFile', text).length) throw new Error('O currículo contém termo não permitido no site público.');
  if (/\/FlateDecode/.test(text)) warnings.push('O currículo tem texto comprimido que o build não consegue ler: confira que ele não traz e-mail nem telefone.');
  const name = 'Curriculo_' + config.publicName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') + '.pdf';
  return { path: 'downloads/' + name, content };
}

// ---------- Grafo de arquivos do navegador ----------

const staticImport = /^\s*(?:import\s*(?:[\w*{}\s,$]+from\s*)?|export\s*[\w*{}\s,$]+from\s*)['"]([^'"]+)['"]/gm;
const dynamicImport = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

export function browserModules(entry) {
  const seen = new Set();
  const visit = file => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of [...source.matchAll(staticImport), ...source.matchAll(dynamicImport)]) {
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
        throw new Error(`${relative(appRoot, file)} importa "${specifier}", que não roda no navegador.`);
      }
      visit(resolve(dirname(file), specifier));
    }
  };
  visit(entry);
  return [...seen];
}

const publicPath = file => {
  const path = relative(appRoot, file).split(sep).join('/');
  if (!/^(?:web|src)\/[\w.-]+$/.test(path)) throw new Error(`Arquivo fora de web/ e src/ no site público: ${path}`);
  return path;
};

// ---------- Empacotamento (MODERNIZAÇÃO 2.3) ----------
// No desenvolvimento e no modo Privado os arquivos continuam separados, sem passo de build. Aqui o app vira um JS e um
// CSS minificados, e cada arquivo leva o hash do próprio conteúdo no nome: o que não mudou de uma publicação para a
// outra mantém o nome e continua no cache do visitante.
async function loadEsbuild() {
  try { return await import('esbuild'); }
  catch { throw new Error('O build público usa o esbuild (dependência de desenvolvimento). Rode "npm ci" na pasta TechSecure_GRC_Academy e tente de novo.'); }
}

const contentHash = content => createHash('sha256').update(content).digest('hex').slice(0, 10);
export function hashedName(name, content) {
  const dot = name.lastIndexOf('.');
  return `assets/${name.slice(0, dot)}.${contentHash(content)}${name.slice(dot)}`;
}

// JS sem espaços nem código morto, mas com os nomes originais: nomes curtos gerados ao acaso
// mudariam a cada versão, dificultariam a leitura do código publicado e poderiam formar palavras indesejadas.
const compactJs = { minifyWhitespace: true, minifySyntax: true, charset: 'utf8', legalComments: 'none' };

// Partes do JS geradas pelo esbuild (MODERNIZAÇÃO M5a: a exportação fica num arquivo carregado só ao exportar).
// Cada parte recebe o mesmo esquema de nome com hash dos outros arquivos, e as referências entre elas são
// reescritas: primeiro as partes importadas, depois quem as importa, para o hash refletir o conteúdo final.
export function scriptParts(outputFiles, metafile) {
  const esbuildHash = /\.[A-Z2-7]{8}\.js$/;
  const outputs = new Map(outputFiles.filter(file => file.path.endsWith('.js')).map(file => [basename(file.path), file.text]));
  const imports = new Map([...outputs].map(([name, text]) =>
    [name, [...new Set([...text.matchAll(/["']\.\/([\w.-]+\.js)["']/g)].map(match => match[1]).filter(dep => outputs.has(dep)))]]));
  const logicalNames = new Map();
  for (const name of outputs.keys()) {
    // O esbuild chama de "chunk" o código usado tanto pelo app quanto pelas partes carregadas depois.
    const base = name.replace(esbuildHash, '').replace(/^chunk$/, 'comum');
    let logical = base + '.js';
    for (let index = 2; [...logicalNames.values()].includes(logical); index += 1) logical = `${base}-${index}.js`;
    logicalNames.set(name, logical);
  }
  const finalNames = new Map();
  const parts = [];
  const visit = (name, trail) => {
    if (finalNames.has(name)) return;
    if (trail.includes(name)) throw new Error(`Importação circular entre partes do pacote: ${[...trail, name].join(' → ')}.`);
    for (const dep of imports.get(name)) visit(dep, [...trail, name]);
    let text = outputs.get(name);
    for (const dep of imports.get(name)) text = text.split('./' + dep).join('./' + basename(finalNames.get(dep)));
    const buffer = Buffer.from(text);
    finalNames.set(name, hashedName(logicalNames.get(name), buffer));
    parts.push([logicalNames.get(name), buffer]);
  };
  for (const name of outputs.keys()) visit(name, []);
  // O que o app importa de forma estática (direta ou indiretamente) vai em <link rel="modulepreload">: o navegador
  // baixa junto com o app, sem esperar ler o app para descobrir a dependência.
  const outputsByName = new Map(Object.entries(metafile.outputs).map(([path, output]) => [basename(path), output]));
  const preload = new Set();
  const walk = name => {
    for (const item of outputsByName.get(name)?.imports ?? []) {
      const dep = basename(item.path);
      if (item.kind !== 'import-statement' || preload.has(logicalNames.get(dep))) continue;
      preload.add(logicalNames.get(dep));
      walk(dep);
    }
  };
  walk([...logicalNames].find(([, logical]) => logical === 'app.js')[0]);
  return { parts, preload: [...preload] };
}

async function siteAssets(dataset, tourContent, icons) {
  const esbuild = await loadEsbuild();
  const webDir = join(appRoot, 'web');
  const template = readFileSync(join(webDir, 'index.html'), 'utf8');
  // O grafo de módulos é conferido antes: nada do servidor entra no pacote do navegador.
  const modules = new Set(browserModules(join(webDir, 'app.js')).map(publicPath));
  const bundle = await esbuild.build({ entryPoints: [join(webDir, 'app.js')], absWorkingDir: appRoot, bundle: true, format: 'esm',
    splitting: true, outdir: join(appRoot, 'dist-public-js'), entryNames: '[name].[hash]', chunkNames: '[name].[hash]',
    ...compactJs, target: 'es2022', write: false, metafile: true, logLevel: 'silent' });
  for (const input of Object.keys(bundle.metafile.inputs)) {
    const path = input.split(sep).join('/');
    if (!modules.has(path)) throw new Error(`O pacote do navegador incluiu ${path}, fora dos módulos conferidos.`);
  }
  const scripts = scriptParts(bundle.outputFiles, bundle.metafile);
  const styles = [...template.matchAll(/<link rel="stylesheet" href="\/([^"]+)">/g)].map(([, name]) =>
    name === 'risk-palette.css' ? riskPaletteCss() : readFileSync(join(webDir, name), 'utf8'));
  const css = await esbuild.transform(styles.join('\n'), { loader: 'css', minify: true, charset: 'utf8', legalComments: 'none' });
  const classic = async name => (await esbuild.transform(readFileSync(join(webDir, name), 'utf8'),
    { loader: 'js', ...compactJs })).code;
  const entries = [
    ...scripts.parts,
    ['app.css', css.code],
    ['theme-init.js', await classic('theme-init.js')],
    ['boot-guard.js', await classic('boot-guard.js')],
    ['favicon.svg', readFileSync(join(webDir, 'favicon.svg'))],
    ['state.json', JSON.stringify(dataset)],
    ['tour-content.json', JSON.stringify(tourContent)],
    ...Object.entries(icons),
  ];
  const names = {};
  const files = new Map();
  for (const [name, content] of entries) {
    const buffer = Buffer.from(content);
    names[name] = hashedName(name, buffer);
    files.set(names[name], buffer);
  }
  const hash = createHash('sha256');
  for (const path of [...files.keys()].sort()) hash.update(path).update('\0');
  return { template, files, names, preload: scripts.preload, hash: hash.digest('hex').slice(0, 12), styles: styles.length };
}

// ---------- Páginas ----------

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
export const publicCsp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";

function indexHtml(template, { config, names, preload = [], imageUrl, resume }) {
  const meta = (attribute, name, content) => `  <meta ${attribute}="${name}" content="${escapeHtml(content)}">`;
  const head = [
    `<title>${escapeHtml(config.siteTitle)}</title>`,
    `  <meta http-equiv="Content-Security-Policy" content="${publicCsp}">`,
    '  <meta name="referrer" content="no-referrer">',
    meta('name', 'description', config.description),
    meta('name', 'author', config.publicName),
    config.tagline ? meta('name', 'techsecure-tagline', config.tagline) : '',
    `  <meta name="techsecure-mode" content="public" data-state="${names['state.json']}" data-tour-content="${names['tour-content.json']}">`,
    // App instalável (MODERNIZAÇÃO 2.4): manifesto, cor da barra do navegador e ícone da tela inicial do iPhone.
    '  <link rel="manifest" href="manifest.webmanifest">',
    meta('name', 'theme-color', brandColor),
    `  <link rel="apple-touch-icon" href="${names['apple-touch-icon.png']}">`,
    // Links da página Início. Ficam no HTML, junto do nome do autor, e não no JSON de dados.
    `  <meta name="techsecure-site" content="${escapeHtml(config.siteTitle)}" data-github="${escapeHtml(config.githubUrl)}" data-linkedin="${escapeHtml(config.linkedinUrl)}" data-resume="${escapeHtml(resume ?? '')}">`,
    config.siteUrl ? `  <link rel="canonical" href="${escapeHtml(config.siteUrl)}">` : '',
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'pt_BR'),
    meta('property', 'og:site_name', 'TechSecure GRC Academy'),
    meta('property', 'og:title', config.siteTitle),
    meta('property', 'og:description', config.description),
    config.siteUrl ? meta('property', 'og:url', config.siteUrl) : '',
    meta('property', 'og:image', imageUrl),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', String(ogImageSize.width)),
    meta('property', 'og:image:height', String(ogImageSize.height)),
    meta('property', 'og:image:alt', `${config.siteTitle}: quatro projetos simulados de GRC`),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', config.siteTitle),
    meta('name', 'twitter:description', config.description),
    meta('name', 'twitter:image', imageUrl),
  ].filter(Boolean).join('\n');
  let html = template.replace(/<title>[^<]*<\/title>/, () => head);
  // Os 18 CSS viram um; os scripts e o favicon apontam para as versões com hash.
  html = html.replace(/^[ \t]*<link rel="stylesheet" href="\/[^"]+">\r?\n/gm, '');
  const modulePreload = preload.map(name => `  <link rel="modulepreload" href="${names[name]}">\n`).join('');
  html = html.replace('</head>', () => `  <link rel="stylesheet" href="${names['app.css']}">\n${modulePreload}</head>`);
  html = html.replace(/(\s(?:href|src))="\/([^"]+)"/g, (_, attribute, path) => {
    if (!names[path]) throw new Error(`O index.html usa /${path}, que não tem versão empacotada.`);
    return `${attribute}="${names[path]}"`;
  });
  if (/(?:href|src)="\//.test(html)) throw new Error('O index.html público ainda contém caminho absoluto.');
  return html;
}

function notFoundHtml({ config, favicon }) {
  const base = config.basePath;
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <meta name="robots" content="noindex">
  <title>Página não encontrada · ${escapeHtml(config.siteTitle)}</title>
  <link rel="icon" href="${base}${favicon}">
  <style>
    :root { color-scheme: light dark; --bg:#f4f6f9; --surface:#fff; --ink:#172c40; --muted:#53677b; --line:#e4eaf0; --accent:#006c64; }
    @media (prefers-color-scheme: dark) { :root { --bg:#101d29; --surface:#172837; --ink:#e0e9ef; --muted:#a9bbca; --line:#2b4050; --accent:#62cfb8; } }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px; background:var(--bg); color:var(--ink);
      font-family:"Segoe UI", system-ui, -apple-system, sans-serif; }
    main { max-width:560px; background:var(--surface); border:1px solid var(--line); border-radius:16px; padding:32px; }
    .brand { display:flex; gap:12px; align-items:center; font-weight:700; }
    .brand svg { width:40px; height:40px; }
    h1 { font-size:28px; margin:24px 0 8px; }
    p { line-height:1.55; color:var(--muted); }
    nav { display:flex; flex-wrap:wrap; gap:12px; margin:24px 0; }
    a { display:inline-block; padding:10px 16px; border-radius:10px; border:1px solid var(--accent); color:var(--accent); font-weight:600; text-decoration:none; }
    a.primary { background:var(--accent); color:var(--surface); }
    a:focus-visible { outline:3px solid var(--accent); outline-offset:2px; }
    small { display:block; color:var(--muted); font-size:13px; }
  </style>
</head>
<body>
  <main>
    <div class="brand"><svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#0f766e"/><path d="M24 7 39 13v12c0 8-15 16-15 16S9 33 9 25V13Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M16 18h16m-8 0v14" stroke="#fff" stroke-width="3"/></svg>TechSecure GRC Academy</div>
    <h1>Página não encontrada</h1>
    <p>O endereço aberto não existe neste portfólio. Ele pode ter mudado depois de uma atualização do site.</p>
    <nav aria-label="Caminhos sugeridos">
      <a class="primary" href="${base}">Abrir o portfólio</a>
      <a href="${base}#/dashboard">Ver o Dashboard</a>
      <a href="${base}#/estudos">Central de Estudos</a>
    </nav>
    <small>${escapeHtml(simulationNotice)}</small>
  </main>
</body>
</html>
`;
}

const longCache = 'public, max-age=31536000, immutable';
const securityHeaders = [
  ['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'no-referrer'], ['X-Frame-Options', 'DENY'],
  ['Content-Security-Policy', "frame-ancestors 'none'"],
];

function hostFiles() {
  const netlify = ['/*', ...securityHeaders.map(([name, value]) => `  ${name}: ${value}`),
    '/', '  Cache-Control: no-cache', '/index.html', '  Cache-Control: no-cache',
    '/downloads/*', '  Cache-Control: no-cache', '/sw.js', '  Cache-Control: no-cache', '/manifest.webmanifest', '  Cache-Control: no-cache',
    '/assets/*', `  Cache-Control: ${longCache}`, ''].join('\n');
  const header = ([key, value]) => ({ key, value });
  const vercel = { headers: [
    { source: '/(.*)', headers: securityHeaders.map(header) },
    { source: '/', headers: [header(['Cache-Control', 'no-cache'])] },
    { source: '/index.html', headers: [header(['Cache-Control', 'no-cache'])] },
    { source: '/downloads/(.*)', headers: [header(['Cache-Control', 'no-cache'])] },
    { source: '/sw.js', headers: [header(['Cache-Control', 'no-cache'])] },
    { source: '/manifest.webmanifest', headers: [header(['Cache-Control', 'no-cache'])] },
    { source: '/assets/(.*)', headers: [header(['Cache-Control', longCache])] },
  ] };
  return [['.nojekyll', ''], ['_headers', netlify], ['vercel.json', JSON.stringify(vercel, null, 2) + '\n']];
}

// ---------- Imagem de prévia (Open Graph) ----------

export function pngSize(buffer) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature) || buffer.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

export function ogImageHtml(config) {
  const template = readFileSync(join(appRoot, 'scripts', 'og-image.html'), 'utf8');
  const values = { siteTitle: config.siteTitle, notice: simulationSeal + ' · dados hipotéticos' };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => escapeHtml(values[key] ?? ''));
}

async function renderOgImage(html) {
  const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT, executablePath = process.env.TECHSECURE_CHROMIUM;
  if (!playwrightPath || !executablePath) return null;
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({ viewport: ogImageSize, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    return await page.screenshot({ type: 'png' });
  } finally { await browser.close(); }
}

async function ogImage(config, { mode, updateFallback, warnings }) {
  let image = mode === 'fallback' ? null : await renderOgImage(ogImageHtml(config));
  let source = 'gerada';
  if (image && updateFallback && (!existsSync(fallbackImage) || !readFileSync(fallbackImage).equals(image))) {
    mkdirSync(dirname(fallbackImage), { recursive: true });
    writeFileSync(fallbackImage, image);
  }
  if (!image) {
    if (!existsSync(fallbackImage)) throw new Error('Sem Chromium para gerar a imagem de prévia e sem public-assets/og-image.png. Configure TECHSECURE_PLAYWRIGHT e TECHSECURE_CHROMIUM.');
    image = readFileSync(fallbackImage);
    source = 'cópia de public-assets';
    if (mode !== 'fallback') warnings.push('Chromium não configurado: a imagem de prévia veio da cópia versionada em public-assets/og-image.png.');
  }
  const size = pngSize(image);
  if (!size || size.width !== ogImageSize.width || size.height !== ogImageSize.height) {
    throw new Error(`A imagem de prévia deve ser PNG ${ogImageSize.width}×${ogImageSize.height}.`);
  }
  return { image, source };
}

// ---------- App instalável (MODERNIZAÇÃO 2.4) ----------
// Ícones gerados do favicon.svg pelo Chromium, como a imagem de prévia; sem Chromium, valem as cópias versionadas
// em public-assets/. "maskable" e o ícone da Apple ocupam o quadrado inteiro (o sistema recorta o formato).
export const iconSpecs = [
  ['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon.png', 180, true],
];

export function iconHtml(size, fullBleed) {
  const svg = readFileSync(join(appRoot, 'web', 'favicon.svg')).toString('base64');
  const inner = fullBleed ? Math.round(size * 0.8) : size;
  return `<!doctype html><html><head><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden;` +
    `background:${fullBleed ? brandColor : 'transparent'}}body{display:grid;place-items:center}</style></head>` +
    `<body><img src="data:image/svg+xml;base64,${svg}" width="${inner}" height="${inner}" alt=""></body></html>`;
}

async function renderIcons() {
  const playwrightPath = process.env.TECHSECURE_PLAYWRIGHT, executablePath = process.env.TECHSECURE_CHROMIUM;
  if (!playwrightPath || !executablePath) return null;
  const { chromium } = await import(pathToFileURL(playwrightPath));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const images = {};
    for (const [name, size, fullBleed] of iconSpecs) {
      const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
      await page.setContent(iconHtml(size, fullBleed), { waitUntil: 'load' });
      images[name] = await page.screenshot({ type: 'png', omitBackground: !fullBleed });
      await page.close();
    }
    return images;
  } finally { await browser.close(); }
}

async function appIcons({ mode, updateFallback, warnings }) {
  const fallback = name => join(appRoot, 'public-assets', name);
  let images = mode === 'fallback' ? null : await renderIcons();
  if (images && updateFallback) {
    for (const [name, image] of Object.entries(images)) {
      if (!existsSync(fallback(name)) || !readFileSync(fallback(name)).equals(image)) writeFileSync(fallback(name), image);
    }
  }
  if (!images) {
    const missing = iconSpecs.map(([name]) => name).filter(name => !existsSync(fallback(name)));
    if (missing.length) throw new Error(`Sem Chromium para gerar os ícones do app e sem as cópias em public-assets/: ${missing.join(', ')}.`);
    images = Object.fromEntries(iconSpecs.map(([name]) => [name, readFileSync(fallback(name))]));
    if (mode !== 'fallback') warnings.push('Chromium não configurado: os ícones do app vieram das cópias versionadas em public-assets/.');
  }
  for (const [name, size] of iconSpecs) {
    const actual = pngSize(images[name]);
    if (!actual || actual.width !== size || actual.height !== size) throw new Error(`O ícone ${name} deve ser PNG ${size}×${size}.`);
  }
  return images;
}

export function webManifest(config, names) {
  const icon = (name, size, purpose) => ({ src: names[name], sizes: `${size}x${size}`, type: 'image/png', purpose });
  return JSON.stringify({
    id: './', name: config.siteTitle, short_name: 'TechSecure', description: config.description, lang: 'pt-BR', dir: 'ltr',
    start_url: './', scope: './', display: 'standalone', background_color: backgroundColor, theme_color: brandColor,
    icons: [icon('icon-192.png', 192, 'any'), icon('icon-512.png', 512, 'any'), icon('icon-maskable-512.png', 512, 'maskable')],
  }, null, 2) + '\n';
}

async function serviceWorker(version, precache) {
  const esbuild = await loadEsbuild();
  const source = readFileSync(join(appRoot, 'scripts', 'public-sw.js'), 'utf8')
    .replace("'__VERSION__'", () => JSON.stringify(version)).replace('__PRECACHE__', () => JSON.stringify(precache));
  if (source.includes('__VERSION__') || source.includes('__PRECACHE__')) throw new Error('Modelo do service worker sem os marcadores esperados.');
  return (await esbuild.transform(source, { loader: 'js', ...compactJs })).code;
}

// ---------- Build ----------

function prepareOutput(outDir) {
  const target = resolve(outDir);
  const projectFromTarget = relative(target, appRoot);
  if (projectFromTarget === '' || (!projectFromTarget.startsWith('..') && !isAbsolute(projectFromTarget))) {
    throw new Error('A pasta de saída não pode conter o projeto.');
  }
  if (existsSync(target)) {
    if (!statSync(target).isDirectory()) throw new Error(`${target} não é uma pasta.`);
    if (readdirSync(target).length && !existsSync(join(target, buildMarker))) {
      throw new Error(`${target} já tem arquivos que não vieram deste build; nada foi apagado.`);
    }
    rmSync(target, { recursive: true, force: true, maxRetries: 3 });
  }
  mkdirSync(target, { recursive: true });
  return target;
}

export async function buildPublic({ outDir = join(appRoot, 'dist-public'), configFile = join(appRoot, 'site.config.json'),
  config: overrides = {}, now = new Date(), ogImage: ogMode = 'auto', updateFallback = false } = {}) {
  const { config, warnings } = readSiteConfig(configFile, overrides);
  const reference = publicDataset();
  const downloads = await generateDownloads(reference, { author: config.publicName, now });
  const resume = readResume(config, dirname(resolve(configFile)), warnings);
  const dataset = assertPublicSafe(publicDataset({ downloads: downloads.manifest }));
  const tourContent = assertPublicSafe(publicTourContent());
  const icons = await appIcons({ mode: ogMode, updateFallback, warnings });
  const { template, files: assets, names, preload, hash } = await siteAssets(dataset, tourContent, icons);
  // Guardado pelo service worker na instalação: o site inteiro, menos os downloads (3,4 MB, guardados ao baixar) e o
  // gerador de arquivos: no site público as exportações são links para os downloads prontos, e o gerador não é usado.
  const precache = ['./', 'manifest.webmanifest', '404.html', ...[...assets.keys()].filter(path => path !== names['export-engine.js'])];
  const imageUrl = config.siteUrl ? config.siteUrl + 'og-image.png' : 'og-image.png';
  const preview = await ogImage(config, { mode: ogMode, updateFallback, warnings });

  const target = prepareOutput(outDir);
  const files = [
    ...[...assets].map(([path, content]) => ({ path, content })),
    ...downloads.files,
    ...(resume ? [resume] : []),
    { path: 'index.html', content: indexHtml(template, { config, names, preload, imageUrl, resume: resume?.path }) },
    { path: '404.html', content: notFoundHtml({ config, favicon: names['favicon.svg'] }) },
    { path: 'manifest.webmanifest', content: webManifest(config, names) },
    { path: 'sw.js', content: await serviceWorker(hash, precache) },
    { path: 'og-image.png', content: preview.image },
    ...hostFiles().map(([path, content]) => ({ path, content })),
    { path: buildMarker, content: `${dataset.appVersion} ${hash}\n` },
  ];
  for (const { path, content } of files) {
    const file = join(target, ...path.split('/'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return { outDir: target, hash, assets: names, precache, config, warnings, ogImage: preview.source, downloads: downloads.manifest,
    files: files.map(({ path }) => path) };
}

function option(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  // --base aceita "/portfolio-grc/" ou só "portfolio-grc" (alguns terminais reescrevem argumentos iniciados por "/").
  const base = option(args, '--base');
  const overrides = Object.fromEntries([['basePath', base === undefined ? undefined : normalizeBasePath(base)], ['siteUrl', option(args, '--site-url')]]
    .filter(([, value]) => value !== undefined));
  try {
    // Vínculos aprovados no modo Privado: lidos do banco local (somente leitura) e gravados em public-links.json.
    // --sem-banco usa o arquivo versionado como está; --dados aponta outra pasta de dados.
    const dataDir = resolve(appRoot, option(args, '--dados') ?? process.env.APP_DATA_DIR ?? '.data');
    const approvals = args.includes('--sem-banco') ? null : localApprovals(dataDir);
    if (approvals) {
      const changed = writePublicLinks(approvals);
      console.log(`Vínculos aprovados no banco local: ${approvals.length}${changed ? ' (public-links.json atualizado)' : ''}.`);
    } else {
      const reason = args.includes('--sem-banco') ? 'opção --sem-banco' : existsSync(join(dataDir, 'academy.sqlite'))
        ? 'o banco ainda não tem o registro de aprovações; abra o servidor atualizado uma vez' : 'banco local não encontrado';
      console.log(`Vínculos aprovados: ${reason}; valem os do public-links.json versionado.`);
    }
    const listed = readPublicLinks().length;
    const result = await buildPublic({ outDir: resolve(appRoot, option(args, '--out') ?? 'dist-public'), config: overrides, updateFallback: true });
    const applied = publicDataset().phase1.traceApprovals?.length ?? 0;
    console.log(`Vínculos aprovados no site público: ${applied} de ${listed}${applied < listed ? ' (os demais não são mais sugestões válidas na referência)' : ''}.`);
    console.log(`Site público gerado em ${relative(appRoot, result.outDir) || '.'} (${result.files.length} arquivos, versão de assets ${result.hash}).`);
    console.log(`Caminho-base: ${result.config.basePath} · Imagem de prévia: ${result.ogImage}.`);
    console.log(`Downloads: ${Object.values(result.downloads).flatMap(Object.values).length} arquivos em downloads/.`);
    for (const warning of result.warnings) console.warn('Aviso: ' + warning);
  } catch (error) {
    console.error('Falha no build público: ' + error.message);
    process.exitCode = 1;
  }
}
