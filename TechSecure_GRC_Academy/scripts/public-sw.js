// Service worker do site público (MODERNIZAÇÃO 2.4). O build (scripts/build-public.mjs) preenche a versão e a lista
// de arquivos desta publicação e grava o resultado, minificado, em sw.js na raiz do site. O modo Privado não usa.
// - Arquivos com hash no nome (assets/): servidos do cache, porque o conteúdo de um nome nunca muda.
// - Página principal: rede primeiro, com limite de 3 s; sem rede ou com rede lenta, a cópia guardada.
// - Downloads: rede primeiro; um arquivo baixado uma vez fica disponível offline.
// - Publicação nova: este service worker assume sozinho e apaga só os caches antigos deste site.
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const PREFIX = 'techsecure-';
const CACHE = PREFIX + VERSION;
const DOWNLOADS = PREFIX + 'downloads-' + VERSION;
const PAGE_TIMEOUT = 3000;
const scope = new URL(self.registration.scope);
const pageUrl = scope.href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(PRECACHE.map(path => new URL(path, scope).href)))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE && key !== DOWNLOADS).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Uma navegação não aceita resposta marcada como redirecionada vinda do cache: guarda uma cópia sem a marca.
async function storable(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function page(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then(async response => {
    if (response.ok) await cache.put(pageUrl, await storable(response.clone()));
    return response;
  });
  network.catch(() => {});
  const timeout = new Promise(resolve => setTimeout(resolve, PAGE_TIMEOUT, null));
  try {
    const first = await Promise.race([network, timeout]);
    if (first) return first;
  } catch { /* sem rede: vale a cópia guardada */ }
  return (await cache.match(pageUrl)) ?? network;
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function download(request) {
  const cache = await caches.open(DOWNLOADS);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function networkFirst(request) {
  try { return await fetch(request); } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) event.respondWith(page(request));
  else if (path.startsWith('assets/')) event.respondWith(cacheFirst(request));
  else if (path.startsWith('downloads/')) event.respondWith(download(request));
  else if (PRECACHE.includes(path)) event.respondWith(networkFirst(request));
});
