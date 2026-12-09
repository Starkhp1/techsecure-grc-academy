// Formatação de textos exibidos: concordância de número e datas no padrão dd/mm/aaaa.
// Só muda a apresentação; os valores gravados continuam como estão.

// plural(1, 'tentativa') → "1 tentativa"; plural(3, 'tentativa') → "3 tentativas".
export function plural(count, singular, pluralForm = singular + 's') {
  const value = Number(count) || 0;
  return `${value.toLocaleString('pt-BR')} ${Math.abs(value) === 1 ? singular : pluralForm}`;
}

// Só a palavra, para frases como "2 de 11 itens avaliados".
export const pluralWord = (count, singular, pluralForm = singular + 's') =>
  Math.abs(Number(count) || 0) === 1 ? singular : pluralForm;

// Conformidade da auditoria: "2 conformes de 11 critérios avaliados" (o primeiro número é o de conformes).
export const conformityText = (conforming, evaluated) =>
  `${Number(conforming) || 0} ${pluralWord(conforming, 'conforme', 'conformes')} de ${plural(evaluated, 'critério avaliado', 'critérios avaliados')}`;

// "2026-12-11" → "11/12/2026". Outros valores (já formatados, vazios ou livres) voltam como vieram.
export function displayDay(value) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

// Siglas de cenários citadas em textos salvos ou de referência, explicadas na primeira leitura.
export const scenarioCodes = {
  'H-02': 'H-02 é a hipótese didática de risco residual do R-02: supõe MFA eficaz e controles validados e não substitui a avaliação residual oficial.',
};

export const codeNotes = text => typeof text === 'string'
  ? Object.entries(scenarioCodes).filter(([code]) => text.includes(code)).map(([, note]) => note) : [];

// Acrescenta a explicação ao fim do texto, sem alterar o que já estava escrito.
export const withCodeNotes = text => [text, ...codeNotes(text)].filter(Boolean).join(' ');
