// IDs das constatações padronizados só na exibição (MELHORIAS 1.8). O cadastro guarda CONST-AUD-01, CONST-AUD-02…
// (o número repete o do critério AUD); na tela eles aparecem como CONST-01, CONST-02…, no mesmo formato PREFIXO-nn
// de NC-01, AUD-01, AC-AUD-01 e R-01. Rotas, vínculos, edições e banco continuam com o ID gravado.
const stored = /\bCONST-AUD-(\d{2})\b/g;

export const displayFindingId = id => String(id ?? '').replace(/^CONST-AUD-(\d{2})$/, 'CONST-$1');
export const displayIds = text => String(text ?? '').replace(stored, 'CONST-$1');

// Textos que o usuário edita não são tocados: a troca é visual e nunca pode chegar a um formulário salvo.
const untouchable = 'textarea, input, select, script, style, [contenteditable="true"]';
const attributes = ['aria-label', 'title', 'data-infotip-title', 'data-infotip-short', 'data-infotip-description'];

function rewrite(node) {
  if (node.nodeType === 3) {
    if (node.nodeValue.includes('CONST-AUD-') && !node.parentElement?.closest(untouchable)) node.nodeValue = displayIds(node.nodeValue);
    return;
  }
  if (node.nodeType !== 1 || node.closest(untouchable)) return;
  const elements = [node, ...node.querySelectorAll('*')];
  for (const element of elements) {
    for (const name of attributes) {
      const value = element.getAttribute(name);
      if (value?.includes('CONST-AUD-')) element.setAttribute(name, displayIds(value));
    }
  }
  const walker = node.ownerDocument.createTreeWalker(node, 4);
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (text.nodeValue.includes('CONST-AUD-') && !text.parentElement?.closest(untouchable)) text.nodeValue = displayIds(text.nodeValue);
  }
}

// Observa a página inteira (telas, janelas, busca e dicas): tudo o que entra na tela passa pela troca.
export function installIdDisplay(root = globalThis.document?.body) {
  if (!root || typeof MutationObserver !== 'function') return () => {};
  rewrite(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') rewrite(record.target);
      else if (record.type === 'attributes') {
        const value = record.target.getAttribute(record.attributeName);
        if (value?.includes('CONST-AUD-')) record.target.setAttribute(record.attributeName, displayIds(value));
      }
      else for (const node of record.addedNodes) rewrite(node);
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attributes });
  return () => observer.disconnect();
}
