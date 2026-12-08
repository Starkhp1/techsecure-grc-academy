// Verificação automática de uma tela aberta no Chromium (bloco 3D): textos inválidos, estados vazios sem
// explicação, texto cortado por overflow e textos sobrepostos. Roda dentro da página (page.evaluate).
export function auditScreen() {
  const problems = [];
  const app = document.querySelector('#app');
  const describe = element => {
    const id = element.id ? '#' + element.id : '';
    const classes = typeof element.className === 'string' && element.className.trim()
      ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return `${element.tagName.toLowerCase()}${id}${classes}`;
  };
  const visible = element => {
    if (!element.isConnected || element.closest('[hidden], details:not([open]) > :not(summary)')) return false;
    const style = getComputedStyle(element);
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return false;
    // Elemento fixo fora da janela (como o atalho "Pular para o conteúdo" antes do foco) não aparece na tela.
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).position === 'fixed') return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    }
    return true;
  };
  // Texto escondido só para leitores de tela (clip de 1 px) não conta como texto visível.
  const screenReaderOnly = element => {
    for (let node = element; node && node !== app; node = node.parentElement) {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if ((style.position === 'absolute' && rect.width <= 2 && rect.height <= 2) || style.clipPath === 'inset(50%)') return true;
    }
    return false;
  };

  // 1. Palavras que denunciam dado ausente.
  const text = app.innerText;
  const invalid = text.match(/\b(?:undefined|null|NaN)\b|\[object Object\]/g);
  if (invalid) problems.push(`texto inválido: ${[...new Set(invalid)].join(', ')}`);

  // 2. Estados vazios: todo cartão visível precisa de texto, e toda tabela sem linhas precisa de uma explicação.
  for (const card of app.querySelectorAll('.card, .empty, .data-grid__empty, .notice')) {
    if (visible(card) && !card.innerText.trim()) problems.push(`bloco sem texto: ${describe(card)}`);
  }
  for (const empty of app.querySelectorAll('.empty, .data-grid__empty')) {
    if (visible(empty) && empty.innerText.trim().length < 12) problems.push(`estado vazio sem explicação: ${describe(empty)}`);
  }
  for (const table of app.querySelectorAll('table')) {
    if (!visible(table) || [...table.tBodies].some(body => body.rows.length)) continue;
    const explained = [...(table.closest('.table-wrap, .card-body, .card')?.querySelectorAll('.empty, .data-grid__empty, .notice') ?? [])]
      .some(node => node.innerText.trim().length >= 12);
    if (!explained) problems.push(`tabela sem linhas nem explicação: ${describe(table)}`);
  }

  // 3. Rolagem horizontal da página inteira.
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    problems.push(`rolagem horizontal da página: ${document.documentElement.scrollWidth}px em ${document.documentElement.clientWidth}px`);
  }

  // 4. Texto cortado: elemento com texto próprio, overflow escondido e conteúdo maior que a caixa, sem reticências
  // nem dica com o texto completo (title).
  const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) textNodes.push(walker.currentNode);
  const owners = new Set(textNodes.map(node => node.parentElement));
  for (const element of owners) {
    if (!visible(element) || screenReaderOnly(element)) continue;
    const style = getComputedStyle(element);
    const clipsX = ['hidden', 'clip'].includes(style.overflowX);
    const clipsY = ['hidden', 'clip'].includes(style.overflowY);
    if (!clipsX && !clipsY) continue;
    const intentional = element.hasAttribute('title') || element.closest('[title]') || style.textOverflow === 'ellipsis' ||
      style.webkitLineClamp !== 'none' && style.webkitLineClamp !== '' && style.webkitLineClamp !== undefined;
    if (intentional) continue;
    if ((clipsX && element.scrollWidth > element.clientWidth + 2) || (clipsY && element.scrollHeight > element.clientHeight + 2)) {
      problems.push(`texto cortado: ${describe(element)} "${element.innerText.trim().slice(0, 40)}"`);
    }
  }

  // 5. Sobreposição: retângulos de linhas de texto de nós diferentes que se cruzam, considerando o recorte
  // dos contêineres com rolagem ou overflow escondido.
  const clipRect = element => {
    let box = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        const rect = node.getBoundingClientRect();
        box = { left: Math.max(box.left, rect.left), top: Math.max(box.top, rect.top),
          right: Math.min(box.right, rect.right), bottom: Math.min(box.bottom, rect.bottom) };
      }
    }
    return box;
  };
  const lines = [];
  textNodes.forEach((node, index) => {
    const element = node.parentElement;
    if (!visible(element) || screenReaderOnly(element)) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    // A caixa da linha usa as métricas da fonte e passa da caixa do elemento quando line-height é 1: o desenho
    // do texto fica dentro do elemento, então o retângulo também é limitado por ele.
    const own = element.getBoundingClientRect();
    const outer = clipRect(element);
    const box = { left: Math.max(outer.left, own.left), top: Math.max(outer.top, own.top),
      right: Math.min(outer.right, own.right), bottom: Math.min(outer.bottom, own.bottom) };
    for (const rect of range.getClientRects()) {
      const clipped = { left: Math.max(rect.left, box.left), top: Math.max(rect.top, box.top),
        right: Math.min(rect.right, box.right), bottom: Math.min(rect.bottom, box.bottom) };
      if (clipped.right - clipped.left > 2 && clipped.bottom - clipped.top > 2) lines.push({ index, element, rect: clipped });
    }
  });
  const reported = new Set();
  for (let a = 0; a < lines.length; a += 1) {
    for (let b = a + 1; b < lines.length; b += 1) {
      const first = lines[a];
      const second = lines[b];
      if (first.index === second.index) continue;
      const width = Math.min(first.rect.right, second.rect.right) - Math.max(first.rect.left, second.rect.left);
      const height = Math.min(first.rect.bottom, second.rect.bottom) - Math.max(first.rect.top, second.rect.top);
      // Tolerância de 3 px: linhas vizinhas com entrelinha justa se tocam sem esconder texto.
      if (width > 3 && height > 3) {
        const key = describe(first.element) + ' × ' + describe(second.element);
        if (!reported.has(key)) {
          reported.add(key);
          problems.push(`texto sobreposto: ${key} ("${first.element.innerText.trim().slice(0, 30)}" × "${second.element.innerText.trim().slice(0, 30)}")`);
        }
      }
    }
  }
  return problems;
}
