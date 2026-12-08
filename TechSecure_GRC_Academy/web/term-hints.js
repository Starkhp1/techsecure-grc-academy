import { infoTipButton } from './interactions.js';

// Siglas e termos técnicos explicados na primeira ocorrência de cada tela. A explicação vem do glossário
// da Central de Estudos (o mesmo cartão das dicas já existentes); o texto da tela não muda, só ganha a dica.
// A lista é curada: palavras do dia a dia (risco, ativo, impacto) não recebem dica para a leitura não pesar.
const hints = [
  ['mfa', ['MFA']], ['psi', ['PSI']], ['sgsi', ['SGSI']], ['lgpd', ['LGPD']], ['grc', ['GRC']],
  ['soa', ['SoA', 'Declaração de Aplicabilidade']], ['bia', ['BIA']], ['pcn', ['PCN']], ['prd', ['PRD']],
  ['rto', ['RTO']], ['rpo', ['RPO']], ['kpi', ['KPIs', 'KPI']], ['kri', ['KRIs', 'KRI']], ['gmud', ['GMUD']],
  ['cmdb', ['CMDB']], ['nist-csf', ['NIST CSF 2.0', 'NIST CSF']],
  ['iso-27001', ['ISO/IEC 27001', 'ISO 27001']], ['iso-27002', ['ISO/IEC 27002', 'ISO 27002']],
  ['iso-27005', ['ISO/IEC 27005', 'ISO 27005']], ['anexo-a', ['Anexo A']],
  ['risco-inerente', ['risco inerente']], ['risco-residual', ['risco residual']],
  ['nao-conformidade', ['não conformidades', 'não conformidade']], ['acao-corretiva', ['ações corretivas', 'ação corretiva']],
  ['causa-raiz', ['causa raiz']], ['verificacao-eficacia', ['verificação de eficácia']],
  ['menor-privilegio', ['menor privilégio']], ['segregacao-funcoes', ['segregação de funções']],
  ['gap-analysis', ['análise de lacunas', 'gap analysis']], ['perfil-alvo', ['perfil-alvo']], ['perfil-atual', ['perfil atual']],
  ['nist-tier', ['Tier']], ['matriz-5x5', ['matriz 5×5', 'matriz 5x5']], ['failover', ['failover']],
  ['offboarding', ['offboarding']], ['amostragem', ['amostragem']],
];
// Siglas exigem a grafia exata; expressões aceitam inicial maiúscula ou minúscula.
const isAcronym = text => text === text.toUpperCase() || /^[A-Z][a-z]?[A-Z]/.test(text);
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// O nome do produto (TechSecure GRC Academy) não é ocorrência da sigla.
const productName = text => text === 'GRC' ? '(?!\\s+(?:Academy|ACADEMY))' : '';
const pattern = text => new RegExp(`(?<![\\p{L}\\p{N}/-])(?:${escapeRegExp(text)})(?![\\p{L}\\p{N}-])${productName(text)}`, isAcronym(text) ? 'u' : 'iu');
const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

// Onde a dica não entra: controles, títulos, tabelas, gráficos, código, rodapé e trechos que já têm dica.
const skip = ['a', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'summary', 'label', 'input', 'textarea', 'select', 'option',
  'code', 'pre', 'svg', 'footer', 'script', 'style', 'table', 'nav', 'dialog', 'figure', 'kbd', 'sup', 'sub', '[hidden]', '[aria-hidden="true"]',
  '[role="dialog"]', '[data-infotip]', '[contenteditable="true"]', '.pill', '.data-grid', '.no-term-hints',
  '.sidebar', '.topbar', '.info-tip', '.eyebrow'].join(',');

export const termHintIds = hints.map(([id]) => id);

export function termHintMatchers(glossary = []) {
  const ids = new Set(glossary.map(item => item.id));
  return hints.filter(([id]) => ids.has(id)).map(([id, names]) => ({ id, patterns: names.map(pattern) }));
}

// Retorna quantas dicas foram aplicadas. Sem glossário ou sem DOM real (testes em vm), não faz nada.
export function explainTerms(root, glossary = []) {
  const doc = root?.ownerDocument;
  if (!root || typeof doc?.createTreeWalker !== 'function' || !glossary.length) return 0;
  const known = new Map(glossary.map(item => [normalize(item.term), item.id]));
  const explained = new Set();
  for (const node of root.querySelectorAll('[data-infotip-glossary], [data-infotip-term]')) {
    const value = node.dataset.infotipGlossary ?? known.get(normalize(node.dataset.infotipTerm));
    if (value) explained.add(value);
  }
  let pending = termHintMatchers(glossary).filter(item => !explained.has(item.id));
  if (!pending.length) return 0;
  const glossaryNodes = [];
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!node.nodeValue.trim() || !parent || parent.closest(skip)) return 2; // FILTER_REJECT
      // Texto dentro de um <details> fechado não é visto: a primeira ocorrência visível é a que conta.
      const details = parent.closest('details');
      if (details && !details.open && !parent.closest('summary')) return 2;
      return 1; // FILTER_ACCEPT
    },
  });
  while (walker.nextNode()) glossaryNodes.push(walker.currentNode);
  let applied = 0;
  for (let node of glossaryNodes) {
    // Um mesmo trecho pode conter mais de um termo: depois de cada troca, continua no texto que sobrou.
    while (node && pending.length) {
      let best = null;
      for (const item of pending) {
        for (const regex of item.patterns) {
          const match = regex.exec(node.nodeValue);
          if (match && (!best || match.index < best.index || (match.index === best.index && match[0].length > best.text.length))) {
            best = { item, index: match.index, text: match[0] };
          }
        }
      }
      if (!best) break;
      const after = node.splitText(best.index);
      const rest = after.splitText(best.text.length);
      const holder = doc.createElement('template');
      holder.innerHTML = infoTipButton(best.text, { glossaryId: best.item.id }, 'term-tip term-hint');
      after.replaceWith(holder.content);
      pending = pending.filter(item => item !== best.item);
      applied += 1;
      node = rest;
    }
    if (!pending.length) break;
  }
  return applied;
}
