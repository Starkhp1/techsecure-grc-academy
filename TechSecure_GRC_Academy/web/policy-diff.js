const tokens = (text) => String(text ?? '').match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]+/gu) ?? [];
const escape = (text) => String(text).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]));

export function comparePolicyText(previous, updated) {
  const before = tokens(previous);
  const after = tokens(updated);
  const parts = [];
  const append = (type, text) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.type === type) last.text += text;
    else parts.push({ type, text });
  };

  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  append('same', before.slice(0, start).join(''));

  let beforeEnd = before.length;
  let afterEnd = after.length;
  while (beforeEnd > start && afterEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd--;
    afterEnd--;
  }
  const a = before.slice(start, beforeEnd);
  const b = after.slice(start, afterEnd);

  // Para reescritas longas, mostrar o bloco alterado mantém o custo da comparação limitado.
  const width = b.length + 1;
  if (a.length === 0 || b.length === 0 || (a.length + 1) * width > 250000) {
    append('removed', a.join(''));
    append('added', b.join(''));
  } else {
    const matches = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        const index = i * width + j;
        matches[index] = a[i] === b[j] ? 1 + matches[index + width + 1] : Math.max(matches[index + width], matches[index + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        append('same', a[i]);
        i++;
        j++;
      } else if (matches[(i + 1) * width + j] >= matches[i * width + j + 1]) {
        append('removed', a[i]);
        i++;
      } else {
        append('added', b[j]);
        j++;
      }
    }
    append('removed', a.slice(i).join(''));
    append('added', b.slice(j).join(''));
  }
  append('same', before.slice(beforeEnd).join(''));
  return parts;
}

export function renderPolicyDiff(previous, updated, { excerpt = false } = {}) {
  if (previous === updated) return '<p class="notice">As versões selecionadas têm o mesmo texto.</p>';
  let parts = comparePolicyText(previous, updated);
  if (excerpt) {
    const start = parts.findIndex(part => part.type !== 'same');
    const adjacent = parts[start + 1];
    const last = adjacent && adjacent.type !== 'same' ? start + 1 : start;
    const lead = parts[start - 1];
    const tail = parts[last + 1];
    parts = [
      ...(lead ? [{ type: 'same', text: (lead.text.length > 44 ? '… ' : '') + lead.text.slice(-44) }] : []),
      ...parts.slice(start, last + 1).map(part => ({ ...part, text: part.text.length > 100 ? part.text.slice(0, 100) + '…' : part.text })),
      ...(tail ? [{ type: 'same', text: tail.text.slice(0, 55) + (tail.text.length > 55 ? ' …' : '') }] : []),
    ];
  }
  const comparison = parts.map(({ type, text }) => {
    const content = escape(text);
    if (type === 'removed') return `<del>${content}</del>`;
    if (type === 'added') return `<ins>${content}</ins>`;
    return content;
  }).join('');
  return `<div class="policy-diff-legend" aria-label="Legenda da comparação"><del>Removido</del><ins>Adicionado</ins></div>
    <div class="policy-diff-text" aria-label="Texto com remoções e adições">${comparison}</div>`;
}
