import { CONTENT_ORIGINS } from './content-origin-labels.mjs';
export { CONTENT_ORIGINS };

const { reference, author, hypothetical } = CONTENT_ORIGINS;

// Instalações anteriores podem ter uma camada local de compatibilidade, mantida fora do
// repositório, com rótulos e campos usados antes da nomenclatura atual. Sem ela, como em
// uma instalação nova, não há valores antigos a traduzir. TECHSECURE_COMPAT=0 a desliga.
async function loadCompatibility() {
  if (globalThis.process?.env?.TECHSECURE_COMPAT === '0') return {};
  try {
    return await import(new URL('../_privado/compat/origens-legadas.mjs', import.meta.url).href);
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') return {};
    throw error;
  }
}
const compatibility = await loadCompatibility();

const normalize = value => value.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const originAliases = new Map([
  ['modelo da simulação techsecure', reference],
  ['participante, com avaliação', author],
  ['dado hipotético', hypothetical],
  ...(compatibility.originAliases ?? []).map(([label, target]) => [normalize(label), target]),
]);
const legacyPhrases = compatibility.legacyPhrases ?? [];
const legacyFieldMap = compatibility.legacyFields ?? {};

// Frases de referência gravadas antes da Fase 4 que citavam a contagem fixa de seções da PSI. A troca é só de
// exibição: o banco continua com o texto original.
const currentPhrases = [
  ['A versão 0.9 é uma minuta educacional com 13 seções e sem aprovação institucional.',
    'A versão 0.9 é uma minuta educacional, sem aprovação institucional, com as seções originais e as propostas complementares.'],
  ['Os IDs PSI-01 a PSI-13 identificam as seções.', 'Os IDs PSI-01, PSI-02 e seguintes identificam as seções.'],
];
const currentPhrase = value => currentPhrases.reduce((text, [before, after]) => text.includes(before) ? text.replaceAll(before, after) : text, value);

export function currentReferenceText(value) {
  if (Array.isArray(value)) return value.map(currentReferenceText);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, currentReferenceText(item)]));
  }
  return typeof value === 'string' ? currentPhrase(value) : value;
}

// Os apelidos servem somente para leitura e validação retrocompatível.
export function displayOrigin(value) {
  if (typeof value !== 'string') return value;
  return originAliases.get(normalize(value)) ?? value;
}

export function neutralText(value) {
  if (typeof value !== 'string') return value;
  const label = displayOrigin(value);
  return currentPhrase(legacyPhrases.reduce((result,[pattern,replacement])=>result.replace(pattern,replacement),label));
}

// Lê registros gravados com nomes de campo anteriores, sem alterar o banco.
export function currentFields(kind, record) {
  const renames = legacyFieldMap[kind];
  if (!renames || record === null || typeof record !== 'object') return record;
  const result = { ...record };
  for (const [legacy, current] of renames) {
    if (!Object.hasOwn(result, legacy)) continue;
    result[current] ??= result[legacy];
    delete result[legacy];
  }
  return result;
}

// Projeção de estruturas serializáveis usadas em demonstração, leitura e exportação.
export function neutralContent(value) {
  if (Array.isArray(value)) return value.map(neutralContent);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,neutralContent(item)]));
  }
  return neutralText(value);
}

// A leitura privada mantém os campos editáveis como foram digitados.
export function displaySources(value, field = '') {
  if (Array.isArray(value)) return value.map(item=>displaySources(item,field));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,displaySources(item,key)]));
  }
  return /(?:source|origin)$/.test(field.toLowerCase()) || ['action','error'].includes(field) ? neutralText(value) : value;
}
