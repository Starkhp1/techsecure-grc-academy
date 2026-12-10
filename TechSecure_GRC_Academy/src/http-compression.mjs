// Compressão das respostas do servidor local (MODERNIZAÇÃO 2.1), só com o zlib do Node. Brotli quando o navegador
// aceita, senão gzip. Arquivos estáticos são comprimidos uma vez e guardados em memória até o arquivo mudar;
// o estado (JSON) é comprimido a cada resposta. Anexos e respostas pequenas seguem sem compressão.
// Nível 5 do brotli: quase o mesmo tamanho do nível 9 (287 KB contra 285 KB nos arquivos web) em um quarto do tempo,
// o que evita atrasar a primeira abertura depois de iniciar o servidor.
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const quality = 5;
const compressible = /^(?:application\/json|text\/(?:html|css|javascript|plain)|image\/svg\+xml)\b/;
export const minimumBytes = 1024;
const cache = new Map();

export function acceptedEncoding(header = '') {
  const accepted = new Map(String(header).split(',').map(part => {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    const q = params.map(param => /^\s*q=([\d.]+)\s*$/.exec(param)?.[1]).find(Boolean);
    return [name, q === undefined ? 1 : Number(q)];
  }));
  const allowed = name => (accepted.get(name) ?? accepted.get('*') ?? 0) > 0;
  if (allowed('br')) return 'br';
  if (allowed('gzip')) return 'gzip';
  return null;
}

function compress(encoding, buffer) {
  return encoding === 'br'
    ? brotliCompressSync(buffer, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: buffer.length } })
    : gzipSync(buffer, { level: 6 });
}

// cacheKey: identifica um arquivo estático e sua versão (caminho, data e tamanho). Sem ele, nada é guardado.
export function encodeBody({ acceptEncoding, contentType, body, cacheKey = null }) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8');
  const encoding = acceptedEncoding(acceptEncoding);
  if (!encoding || buffer.length < minimumBytes || !compressible.test(String(contentType ?? ''))) return { body: buffer, encoding: null };
  if (!cacheKey) return { body: compress(encoding, buffer), encoding };
  const key = `${encoding}|${cacheKey}`;
  if (!cache.has(key)) {
    for (const old of cache.keys()) if (old.startsWith(`${encoding}|${cacheKey.split('|')[0]}|`)) cache.delete(old);
    cache.set(key, compress(encoding, buffer));
  }
  return { body: cache.get(key), encoding };
}
