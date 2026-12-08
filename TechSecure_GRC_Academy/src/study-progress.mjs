import { check } from './domain.mjs';

const types = new Map([['glossary', 'glossary'], ['interview', 'interview'], ['activity', 'study-day']]);
const reflections = ['Quero revisar', 'Consigo explicar'];

export function setStudyProgress(store, owner, { kind, id, field, value }) {
  const type = types.get(kind);
  check(type && typeof id === 'string' && id.length <= 120, 'Material de estudo inválido.');
  const isReflection = field === 'reflection' && kind === 'interview';
  const isFlag = field === 'studied' || (field === 'favorite' && kind === 'interview');
  check((isFlag && typeof value === 'boolean') || (isReflection && (value === null || reflections.includes(value))),
    'Progresso de estudo inválido.');
  const recordId = kind === 'activity' ? /^DIA-\d{2}(?=-)/.exec(id)?.[0] : id;
  check(recordId, 'Atividade de estudo inválida.');

  return store.transaction(() => {
    const stored = store.one('SELECT data FROM grc_catalog WHERE owner_id=? AND type=? AND id=?', owner, type, recordId);
    check(stored, 'Material de estudo não encontrado.', 404);
    const record = JSON.parse(stored.data);
    const subject = kind === 'activity' ? record.activities?.find(item => item.id === id) : record;
    check(subject, 'Atividade de estudo não encontrada.', 404);
    const before = subject[field] ?? (isReflection ? null : false);
    if (before === value) return { id, field, value };
    subject[field] = value;
    store.run('UPDATE grc_catalog SET data=? WHERE owner_id=? AND type=? AND id=?', JSON.stringify(record), owner, type, recordId);
    const label = field === 'favorite' ? 'Favorito atualizado' : isReflection ? 'Autoavaliação qualitativa registrada' : 'Progresso de estudo atualizado';
    store.log(owner, id, label, { [field]: before }, { recordType: type, [field]: value });
    return { id, field, value, message: label + '.' };
  });
}
