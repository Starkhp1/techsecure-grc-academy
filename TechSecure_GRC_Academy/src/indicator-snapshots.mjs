// Fase 4 · 4E · MELHORIAS 4.3: retrato dos indicadores ao longo do tempo (modo Privado).
// Ao ler o estado, o servidor compara os indicadores com o último retrato da conta e grava um retrato novo só quando
// algo mudou. Cada retrato é uma linha nova (append-only): nada é atualizado nem apagado. O Dashboard mostra o último
// retrato de cada semana. Os números vêm dos mesmos cálculos das telas; nenhum cálculo muda.
import { riskAssessment } from './grc-calculations.mjs';
import { now } from './domain.mjs';

const round = value => Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
const counts = source => Object.fromEntries(['pending', 'inProgress', 'completed'].map(key => [key, source?.[key] ?? 0]));

export function ensureIndicatorSnapshots(store) {
  store.db.exec(`CREATE TABLE IF NOT EXISTS indicator_snapshots (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL, data TEXT NOT NULL CHECK (json_valid(data)), created_at TEXT NOT NULL)`);
}

export function indicatorSnapshot(state, dashboard) {
  const risks = { critical: 0, high: 0, moderate: 0, low: 0, unknown: 0 };
  for (const risk of state.risks ?? []) {
    const key = riskAssessment(risk, state.settings?.criteria).key;
    risks[key in risks ? key : 'unknown'] += 1;
  }
  const nist = state.phase1?.metrics?.nist ?? {};
  return {
    risks, plans: counts(dashboard.treatment), actions: counts(dashboard.actions),
    auditRate: round(state.phase1?.metrics?.audit?.rate), nist: { current: round(nist.current), target: round(nist.target), gap: round(nist.gap) },
  };
}

export function recordIndicatorSnapshot(store, owner, data) {
  const content = JSON.stringify(data);
  const last = store.one('SELECT data FROM indicator_snapshots WHERE owner_id = ? ORDER BY sequence DESC LIMIT 1', owner);
  if (last?.data === content) return false;
  store.run('INSERT INTO indicator_snapshots(owner_id, data, created_at) VALUES (?, ?, ?)', owner, content, now());
  return true;
}

// Semana começando na segunda-feira, no horário de Brasília.
const brasiliaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export function weekStart(iso) {
  const day = new Date(`${brasiliaDay.format(new Date(iso))}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

export function weeklyIndicators(rows, limit = 12) {
  const weeks = new Map();
  for (const row of rows) weeks.set(weekStart(row.createdAt), { week: weekStart(row.createdAt), recordedAt: row.createdAt, ...row.data });
  return [...weeks.values()].slice(-limit);
}

export function readWeeklyIndicators(store, owner, limit = 12) {
  const rows = store.all('SELECT data, created_at AS createdAt FROM indicator_snapshots WHERE owner_id = ? ORDER BY sequence', owner)
    .map(row => ({ ...row, data: JSON.parse(row.data) }));
  return weeklyIndicators(rows, limit);
}
