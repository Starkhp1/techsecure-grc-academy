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

// Catálogo fixo de áreas responsáveis (MELHORIAS 3.7), usado em todos os formulários e na edição das tabelas.
// Valores gravados fora da lista continuam válidos: aparecem como opção extra até alguém escolher outra área.
export const responsibleAreas = Object.freeze([
  'Alta Direção', 'Alta Direção/GRC', 'Compras e Gestão de Fornecedores', 'Compras/GRC', 'Compras/Jurídico',
  'GRC', 'Gestão de Identidades e Acessos', 'Gestão Documental', 'Gestores/GRC', 'Gestores/TI',
  'Infraestrutura de TI', 'Infraestrutura e Backup', 'Infraestrutura e Continuidade',
  'Monitoramento e Resposta a Incidentes', 'Operações de TI', 'Privacidade e Proteção de Dados', 'Recursos Humanos',
  'RH e TI', 'Segurança da Informação', 'TI', 'TI/GRC', 'TI/Segurança',
]);

export const outOfListSuffix = ' (valor atual, fora da lista)';

// Opções [valor, rótulo] para um select de responsável. O valor gravado fora da lista entra como está.
export function responsibleOptions(current, { empty = null } = {}) {
  const value = typeof current === 'string' ? current.trim() : '';
  const options = responsibleAreas.map(area => [area, area]);
  if (value && !responsibleAreas.includes(value)) options.unshift([value, value + outOfListSuffix]);
  return empty == null ? options : [['', empty], ...options];
}
