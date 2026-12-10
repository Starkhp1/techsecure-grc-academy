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
      // A barra inferior do celular é fixa e o conteúdo rola por baixo dela de propósito (com folga no fim da página):
      // só a sobreposição entre textos da própria barra conta.
      if (Boolean(first.element.closest('.bottom-nav')) !== Boolean(second.element.closest('.bottom-nav'))) continue;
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

// Fase 5 · 5.5: contraste WCAG AA dos textos visíveis (4,5:1; 3:1 para texto grande, 24 px ou 18,66 px em negrito).
// A cor do texto e a do fundo são combinadas com a transparência dos elementos e de seus ancestrais. Fundos com
// imagem ou gradiente não são medidos. Roda dentro da página (page.evaluate).
export function auditContrast(limit = 40) {
  const app = document.querySelector('#app') ?? document.body;
  const parse = value => {
    // color-mix() chega como color(srgb r g b / a), com canais de 0 a 1.
    const srgb = /color\(srgb ([^)]+)\)/.exec(value ?? '');
    if (srgb) {
      const [r, g, b, a = 1] = srgb[1].split(/[ /]+/).filter(Boolean).map(Number);
      return [r * 255, g * 255, b * 255, a];
    }
    const match = /rgba?\(([^)]+)\)/.exec(value ?? '');
    if (!match) return null;
    const [r, g, b, a = 1] = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return [r, g, b, a];
  };
  const blend = (top, bottom) => [0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
  const luminance = ([r, g, b]) => {
    const channel = value => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const background = element => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage && style.backgroundImage !== 'none') return null;
      const color = parse(style.backgroundColor);
      if (color && color[3] > 0) { layers.push(color); if (color[3] >= 1) break; }
    }
    return layers.reduceRight((under, layer) => blend(layer, under), [255, 255, 255, 1]);
  };
  const opacity = element => { let value = 1; for (let node = element; node; node = node.parentElement) value *= Number(getComputedStyle(node).opacity); return value; };
  const problems = [];
  const seen = new Set();
  const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node && problems.length < limit; node = walker.nextNode()) {
    const text = node.textContent.trim();
    const element = node.parentElement;
    if (!text || !element || seen.has(element)) continue;
    seen.add(element);
    if (element.closest('[hidden], [aria-hidden="true"], details:not([open]) > :not(summary), button:disabled, [disabled], option, .sr-only')) continue;
    const style = getComputedStyle(element);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2 || rect.bottom < 0 || rect.top > innerHeight * 3) continue;
    const back = background(element);
    const fore = parse(style.color);
    if (!back || !fore) continue;
    const alpha = fore[3] * opacity(element);
    const color = blend([fore[0], fore[1], fore[2], alpha], back);
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const value = ratio(color, back);
    if (value < (large ? 3 : 4.5)) {
      problems.push(`contraste ${value.toFixed(2)}:1 (mínimo ${large ? 3 : 4.5}) em ${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}: "${text.slice(0, 50)}"`);
    }
  }
  return problems;
}
