// Servidor estático mínimo para conferir o dist-public como num serviço de hospedagem:
// respeita o caminho-base (subpasta do GitHub Pages), responde 404 com a página amigável
// e nunca entrega arquivos fora da pasta publicada.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodeBody } from '../src/http-compression.mjs';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export function normalizeBasePath(basePath = '/') {
  const value = '/' + String(basePath).split('/').filter(Boolean).join('/') + '/';
  return value === '//' ? '/' : value;
}

export function createStaticServer({ root, basePath = '/' }) {
  const directory = resolve(root);
  const base = normalizeBasePath(basePath);
  const inside = file => { const path = relative(directory, file); return path && !path.startsWith('..') && !isAbsolute(path); };
  const notFound = res => {
    const page = resolve(directory, '404.html');
    res.writeHead(404, { 'Content-Type': types['.html'], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(existsSync(page) ? readFileSync(page) : 'Página não encontrada.');
  };
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { return notFound(res); }
    if (pathname.includes('\0')) return notFound(res);
    if (pathname + '/' === base) { res.writeHead(301, { Location: base }); return res.end(); }
    if (!pathname.startsWith(base)) return notFound(res);
    let file = resolve(directory, '.' + '/' + pathname.slice(base.length));
    if (pathname.endsWith('/')) file = resolve(file, 'index.html');
    if (!inside(file) || !existsSync(file) || !statSync(file).isFile()) return notFound(res);
    // Como num serviço de hospedagem: compressão (brotli ou gzip) e cache longo só nos arquivos com hash no nome.
    const type = types[extname(file).toLowerCase()] ?? 'application/octet-stream';
    const info = statSync(file);
    const encoded = encodeBody({ acceptEncoding: req.headers['accept-encoding'], contentType: type, body: readFileSync(file),
      cacheKey: `${file}|${info.mtimeMs}|${info.size}` });
    res.writeHead(200, {
      'Content-Type': type, 'Content-Length': encoded.body.length, Vary: 'Accept-Encoding',
      ...(encoded.encoding ? { 'Content-Encoding': encoded.encoding } : {}),
      'Cache-Control': pathname.startsWith(base + 'assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : encoded.body);
  });
  return {
    server, basePath: base,
    start: (port = 0, host = '127.0.0.1') => new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(port, host, () => done(`http://${host}:${server.address().port}${base}`));
    }),
    close: () => new Promise(done => { server.closeAllConnections?.(); server.close(() => done()); }),
  };
}

function option(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const appRoot = fileURLToPath(new URL('../', import.meta.url));
  const root = resolve(appRoot, option(args, '--dir', 'dist-public'));
  if (!existsSync(resolve(root, 'index.html'))) {
    console.error('Pasta sem index.html: rode "npm run build:public" antes da pré-visualização.');
    process.exit(1);
  }
  const preview = createStaticServer({ root, basePath: option(args, '--base', '/') });
  const url = await preview.start(Number(option(args, '--port', '4173')));
  console.log(`Pré-visualização do modo Público em ${url}`);
  console.log('Pressione Ctrl+C para encerrar.');
}
