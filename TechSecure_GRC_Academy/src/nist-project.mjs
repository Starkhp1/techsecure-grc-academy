import { check, now, text } from './domain.mjs';
import { hasSubstantiveEvidence } from './evidence.mjs';

const contextMigration = 'grc-nist-context-v1';
export const nistContextLinks = [
  ['risk', 'R-04', 'nist-practice', 'GV-01'],
  ['audit-criterion', 'AUD-03', 'nist-practice', 'ID-02'],
  ['audit-criterion', 'AUD-06', 'nist-practice', 'ID-02'],
  ['audit-criterion', 'AUD-10', 'nist-practice', 'DE-02'],
  ['audit-criterion', 'AUD-11', 'nist-practice', 'RS-02'],
  ['audit-criterion', 'AUD-12', 'nist-practice', 'RC-02'],
  ['nist-practice', 'DE-02', 'action', 'AN-MONITORAMENTO'],
];

export function seedNistContext(store, owner) {
  const insert = store.db.prepare(`INSERT INTO grc_links(owner_id, from_type, from_id, to_type, to_id, relation)
    VALUES (?, ?, ?, ?, ?, 'practice-context') ON CONFLICT DO NOTHING`);
  for (const link of nistContextLinks) insert.run(owner, ...link);
}

export function migrateNistContext(store) {
  const applied = () => store.one('SELECT id FROM app_migrations WHERE id=?', contextMigration);
  if (applied()) return;
  store.transaction(() => {
    if (applied()) return;
    for (const { id } of store.all('SELECT id FROM users')) seedNistContext(store, id);
    store.run('INSERT INTO app_migrations(id,applied_at) VALUES(?,?)', contextMigration, now());
  });
}

export function nistRating(value) {
  check(value === null || (Number.isInteger(value) && value >= 0 && value <= 4), 'Informe um inteiro de 0 a 4 ou selecione Não avaliado.');
  return value;
}

export function validateNistAction(action, changed) {
  if (changed.includes('deadlineDays')) {
    check(Number.isInteger(action.deadlineDays) && action.deadlineDays >= 1 && action.deadlineDays <= 90,
      'Informe um prazo inteiro entre 1 e 90 dias.');
  }
  if (changed.includes('responsible')) check(action.responsible?.trim().length >= 2, 'Informe o responsável pela ação.');
  if (action.status === 'Concluído mediante registro' && changed.some(key => key === 'closingEvidence' || key === 'status')) {
    check(hasSubstantiveEvidence(action.closingEvidence), 'Registre a evidência de encerramento antes de concluir a ação.');
  }
}

function assessmentFields(data) {
  const current = nistRating(data.current);
  const target = nistRating(data.target);
  const justification = text(data.justification);
  const assessmentEvidence = text(data.assessmentEvidence ?? '') || null;
  check(justification.length >= 3, 'Justifique a avaliação da prática.');
  check(current === null || hasSubstantiveEvidence(assessmentEvidence), 'Descreva a evidência simulada que sustenta o perfil atual.');
  return { current, target, justification, assessmentEvidence };
}

function actionFields(data) {
  check(['Pendente', 'Em andamento', 'Concluído mediante registro'].includes(data.status), 'Selecione um status válido.');
  return {
    status: data.status,
    responsible: text(data.responsible, 200),
    deadlineDays: data.deadlineDays,
    closingEvidence: text(data.closingEvidence ?? '') || null,
  };
}

export function saveNistRecord(store, owner, { action, id, revision, data }) {
  const practice = action === 'save-nist-assessment';
  const type = practice ? 'nist-practice' : 'action';
  const group = practice ? 'nistPractices' : 'nistActions';
  check(typeof id === 'string' && Number.isSafeInteger(revision) && data && typeof data === 'object' && !Array.isArray(data), 'Registro NIST inválido.');
  return store.transaction(() => {
    const row = store.one('SELECT data FROM grc_catalog WHERE owner_id=? AND type=? AND id=?', owner, type, id);
    const before = row && JSON.parse(row.data);
    check(before?.group === group, 'Registro NIST não encontrado.', 404);
    check((before.revision ?? 0) === revision, 'O registro mudou em outra janela. Atualize a página e tente novamente.', 409);

    const fields = practice ? assessmentFields(data) : actionFields(data);
    const operation = practice ? 'Prática NIST reavaliada' : 'Ação de melhoria NIST atualizada';
    const next = { ...before, ...fields };
    if (!practice) validateNistAction(next, Object.keys(fields));
    if (Object.keys(fields).some(key => fields[key] !== (before[key] ?? null))) {
      next.revision = revision + 1;
      next.updatedAt = now();
      store.run('UPDATE grc_catalog SET data=? WHERE owner_id=? AND type=? AND id=?', JSON.stringify(next), owner, type, id);
      const snapshot = record => Object.fromEntries(Object.keys(fields).map(key => [key, record[key] ?? null]));
      store.log(owner, id, operation, snapshot(before), { recordType: type, ...snapshot(next) });
    }
    return { id, revision: next.revision ?? 0, message: practice ? 'Reavaliação salva.' : 'Ação de melhoria atualizada.' };
  });
}
