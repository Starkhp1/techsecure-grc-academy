// Varredura de termos não permitidos no conteúdo publicado. A lista fica só na cópia local do autor
// (_privado/termos-proibidos.mjs), fora do repositório; sem ela, a varredura não roda e nada é bloqueado.
let list = null;
try {
  list = await import('../_privado/termos-proibidos.mjs');
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}

export const termScanAvailable = Boolean(list);
export const findings = (location, text) => list ? list.findings(location, text) : [];
