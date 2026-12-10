// Registro de alterações sob demanda (MODERNIZAÇÃO 2.2). O estado leva só um resumo das alterações mais recentes;
// o Histórico pagina de 50 em 50 e o "antes/depois" de cada registro é lido só quando "Detalhes" é aberto.
// Nada é apagado nem resumido no banco: change_log continua completo e é a fonte do Excel com histórico.
//
// Lotes inteiros: a tela agrupa as alterações do mesmo minuto com a mesma ação (change-groups.js). Para que um lote
// nunca fique dividido entre duas páginas, cada página termina no fim de um minuto: depois do 50.º registro, entram
// também os demais registros do mesmo minuto. O cursor da página seguinte é esse minuto ("AAAA-MM-DDTHH:MM").
import { check } from './domain.mjs';

export const changePageSize = 50;
const minuteCursor = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const minute = value => String(value ?? '').slice(0, 16);
const summary = row => ({ id: row.id, entity: row.entity, action: row.action, createdAt: row.created_at });

export function parseChangeCursor(value) {
  if (value === null || value === undefined || value === '') return null;
  check(minuteCursor.test(value), 'Cursor de histórico inválido.');
  return value;
}

export function readChangePage(store, owner, cursor = null, size = changePageSize) {
  const before = parseChangeCursor(cursor);
  const where = before === null ? 'owner_id = ?' : 'owner_id = ? AND created_at < ?';
  const params = before === null ? [owner] : [owner, before];
  const rows = store.all(`SELECT id, entity, action, created_at FROM change_log WHERE ${where}
    ORDER BY created_at DESC, rowid DESC LIMIT ?`, ...params, size + 1);
  const total = store.one('SELECT COUNT(*) AS total FROM change_log WHERE owner_id = ?', owner).total;
  if (rows.length <= size) return { changes: rows.map(summary), nextCursor: null, total };
  // Completa o minuto do último registro da página (lote inteiro na mesma página).
  const boundary = minute(rows[size - 1].created_at);
  const sameMinute = store.all(`SELECT id, entity, action, created_at FROM change_log
    WHERE owner_id = ? AND substr(created_at, 1, 16) = ? ORDER BY created_at DESC, rowid DESC`, owner, boundary);
  const page = [...rows.slice(0, size).filter(row => minute(row.created_at) !== boundary), ...sameMinute];
  const more = store.one('SELECT 1 AS found FROM change_log WHERE owner_id = ? AND created_at < ? LIMIT 1', owner, boundary);
  return { changes: page.map(summary), nextCursor: more ? boundary : null, total };
}

export function readChange(store, owner, id) {
  check(typeof id === 'string' && id.length > 0 && id.length <= 80, 'Registro inválido.');
  const row = store.one('SELECT id, entity, action, before_data, after_data, created_at FROM change_log WHERE id = ? AND owner_id = ?', id, owner);
  check(row, 'Registro não encontrado.', 404);
  return { ...summary(row), before: row.before_data ? JSON.parse(row.before_data) : null, after: row.after_data ? JSON.parse(row.after_data) : null };
}
