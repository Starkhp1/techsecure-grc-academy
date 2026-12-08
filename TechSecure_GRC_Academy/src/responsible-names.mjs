// Nomes de áreas responsáveis que são sinônimos de uma mesma área.
// A unificação vale para a exibição e para novos cadastros; registros já gravados ficam como estão.
// Áreas distintas (por exemplo "Infraestrutura e Backup" e "Operações de TI") continuam separadas de propósito.
const synonyms = new Map([
  ['infraestrutura', 'Infraestrutura de TI'],
  ['rh/ti', 'RH e TI'],
]);

export function canonicalResponsible(value) {
  if (typeof value !== 'string') return value;
  return synonyms.get(value.trim().toLocaleLowerCase('pt-BR')) ?? value;
}
