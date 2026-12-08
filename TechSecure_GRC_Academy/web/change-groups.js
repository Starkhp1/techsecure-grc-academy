// Agrupa, só na exibição, as alterações gravadas no mesmo minuto com a mesma ação
// (por exemplo, dez planos atualizados de uma vez). Nenhum registro é apagado ou alterado.
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const minute = value => String(value ?? '').slice(0, 16);

export function groupChanges(changes = [], limit = Infinity) {
  const groups = [];
  const index = new Map();
  for (const change of changes) {
    const key = `${minute(change.createdAt)}|${change.action}`;
    let group = index.get(key);
    if (!group) {
      if (groups.length >= limit) continue;
      group = { key, action: change.action, createdAt: change.createdAt, items: [] };
      index.set(key, group);
      groups.push(group);
    }
    group.items.push(change);
  }
  return groups;
}

// "R-01" · "R-01, R-02" · "R-01, R-02 e mais 8".
export function changeEntities(items) {
  const entities = [...new Set(items.map(item => String(item.entity ?? '')).filter(Boolean))].sort(collator.compare);
  if (entities.length <= 3) return entities.join(', ');
  return `${entities[0]}, ${entities[1]} e mais ${entities.length - 2}`;
}
