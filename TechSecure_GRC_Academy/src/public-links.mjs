// Fase 4 · vínculos aprovados no modo Privado levados ao site público.
// O site público nunca lê o banco durante a montagem dos dados: usa o arquivo versionado public-links.json.
// O build local (npm run build:public) atualiza esse arquivo a partir do banco, em modo somente leitura, com as
// aprovações vigentes do primeiro administrador. Vínculos não aprovados ou revogados ficam fora. Um clone sem banco
// usa o arquivo como está.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { activeApprovals, traceRelations } from './trace-links.mjs';

export const publicLinksFile = new URL('../public-links.json', import.meta.url);
const idPattern = /^[A-Z][A-Z0-9.-]{1,39}$/;
const description = 'Vínculos de rastreabilidade aprovados no modo Privado. Gerado pelo build público; não edite à mão.';

function clean(item) {
  const relation = traceRelations[item?.toType];
  if (!relation || item.relation !== relation || !idPattern.test(item.riskId ?? '') || !idPattern.test(item.toId ?? '')) return null;
  const approvedAt = /^\d{4}-\d{2}-\d{2}/.exec(item.approvedAt ?? '')?.[0] ?? null;
  return { riskId: item.riskId, toType: item.toType, toId: item.toId, relation, approvedAt };
}

const sorted = list => [...list].sort((a, b) => String(a.approvedAt ?? '').localeCompare(String(b.approvedAt ?? ''))
  || `${a.riskId}|${a.toId}`.localeCompare(`${b.riskId}|${b.toId}`));

export function readPublicLinks(file = publicLinksFile) {
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return sorted((Array.isArray(data?.vinculos) ? data.vinculos : []).map(clean).filter(Boolean));
}

// Aprovações vigentes no banco local (somente leitura). Sem banco ou sem a tabela de eventos, devolve null.
export function localApprovals(dataDir) {
  const file = path.join(dataDir, 'academy.sqlite');
  if (!existsSync(file)) return null;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'trace_link_events'").get()) return null;
    const owner = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY rowid LIMIT 1").get()?.id;
    if (!owner) return null;
    const events = db.prepare(`SELECT risk_id AS riskId, to_type AS toType, to_id AS toId, relation, kind, reason, created_at AS createdAt
      FROM trace_link_events WHERE owner_id = ? ORDER BY created_at, rowid`).all(owner);
    return sorted(activeApprovals(events).map(clean).filter(Boolean));
  } finally { db.close(); }
}

export function writePublicLinks(approvals, file = publicLinksFile) {
  const content = `${JSON.stringify({ descricao: description, vinculos: sorted(approvals.map(clean).filter(Boolean)) }, null, 2)}\n`;
  // O git pode trocar LF por CRLF no Windows: a comparação ignora o tipo de quebra de linha.
  const previous = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  if (previous === content) return false;
  writeFileSync(file, content);
  return true;
}
