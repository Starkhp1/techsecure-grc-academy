import { check, now, text, uid } from './domain.mjs';
import { hasSubstantiveEvidence, validateEvidenceFile } from './evidence.mjs';
import { canonicalResponsible } from './responsible-names.mjs';

const simulationOrigin = 'Dado hipotético da simulação';
const results = ['Conforme', 'Não conforme', 'Não avaliado', 'Não aplicável'];
const actionStatuses = ['Pendente', 'Em andamento', 'Concluído mediante registro'];
const priorities = ['Crítica', 'Alta', 'Média', 'Baixa'];
const limit = 20;

function required(value, field, max = 12000, minimum = 3) {
  const cleaned = text(value, max);
  check(cleaned.length >= minimum, `Preencha o campo ${field}.`);
  return cleaned;
}

function selection(value, options, message) {
  check(options.includes(value), message);
  return value;
}

function days(value, max = 3650) {
  check(Number.isInteger(value) && value >= 1 && value <= max, `Informe um prazo inteiro entre 1 e ${max} dias.`);
  return value;
}

function optionalDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value, 'Informe uma data válida.');
  return value;
}

function record(store, owner, type, id) {
  const row = store.one('SELECT data FROM grc_catalog WHERE owner_id=? AND type=? AND id=?', owner, type, id);
  check(row, 'Registro de auditoria não encontrado.', 404);
  return JSON.parse(row.data);
}

export function isAuditRecord(type, data) {
  return ['audit-plan', 'audit-criterion', 'finding'].includes(type) || (type === 'action' && data.group === 'auditActions');
}

function hasEvidence(store, owner, criterionId, kind, inline) {
  if (hasSubstantiveEvidence(inline)) return true;
  return store.all('SELECT description FROM audit_evidence WHERE owner_id=? AND criterion_id=? AND kind=?', owner, criterionId, kind)
    .some(row => hasSubstantiveEvidence(row.description));
}

export function validateAuditChange(store, owner, type, next, changed) {
  if (type === 'audit-criterion' && changed.some(key => ['status', 'presentedEvidence', 'observations'].includes(key))) {
    if (next.status === 'Conforme' || next.status === 'Não conforme') {
      check(hasEvidence(store, owner, next.id, 'apresentada', next.presentedEvidence), 'Registre evidências suficientes antes de concluir a avaliação.');
    }
    if (next.status === 'Não aplicável') check(next.observations?.trim().length >= 5, 'Justifique a não aplicabilidade nas observações.');
  }
  if (type === 'action' && next.group === 'auditActions' && next.status === 'Concluído mediante registro'
      && changed.some(key => key === 'status' || key === 'closingEvidence')) {
    check(hasEvidence(store, owner, next.criterionId, 'encerramento', next.closingEvidence), 'Registre a evidência de encerramento antes de concluir a ação.');
  }
}

function updateRecord(store, owner, type, before, fields, operation) {
  const changed = Object.keys(fields).filter(key => (before[key] ?? null) !== fields[key]);
  if (!changed.length) return before;
  const next = { ...before, ...fields, revision: (before.revision ?? 0) + 1, updatedAt: now() };
  validateAuditChange(store, owner, type, next, changed);
  store.run('UPDATE grc_catalog SET data=? WHERE owner_id=? AND type=? AND id=?', JSON.stringify(next), owner, type, before.id);
  const snapshot = data => Object.fromEntries(changed.map(key => [key, data[key] ?? null]));
  store.log(owner, before.id, operation, snapshot(before), { recordType: type, ...snapshot(next) });
  return next;
}

function auditFields(type, form) {
  if (type === 'audit-plan') return {
    objective: required(form.objective, 'objetivo'), scope: required(form.scope, 'escopo'),
    criteria: required(form.criteria, 'critérios acordados'), methodology: required(form.methodology, 'metodologia'),
    durationBusinessDays: days(form.durationBusinessDays, 365), owner: text(form.owner ?? '', 200), date: optionalDate(form.date),
  };
  if (type === 'audit-criterion') return {
    criterion: required(form.criterion, 'critério aplicável'), question: required(form.question, 'pergunta de auditoria'),
    expectedEvidence: required(form.expectedEvidence, 'evidência esperada'), presentedEvidence: text(form.presentedEvidence ?? ''),
    status: selection(form.status, results, 'Selecione um resultado válido.'),
    observations: text(form.observations ?? ''), owner: text(form.owner ?? '', 200),
  };
  return {
    title: required(form.title, 'ação corretiva', 200), responsible: required(form.responsible, 'responsável', 200, 2),
    deadlineDays: days(form.deadlineDays), expectedEvidence: required(form.expectedEvidence, 'evidência esperada de encerramento'),
    closingEvidence: text(form.closingEvidence ?? ''), status: selection(form.status, actionStatuses, 'Selecione um status válido.'),
  };
}

export function saveAuditRecord(store, owner, { type, id, revision, data }) {
  check(['audit-plan', 'audit-criterion', 'action'].includes(type) && typeof id === 'string'
    && Number.isSafeInteger(revision) && data && typeof data === 'object' && !Array.isArray(data), 'Registro de auditoria inválido.');
  return store.transaction(() => {
    const current = record(store, owner, type, id);
    check(isAuditRecord(type, current), 'A ação não pertence ao plano de auditoria.', 404);
    check((current.revision ?? 0) === revision, 'O registro mudou em outra janela. Atualize a página e tente novamente.', 409);
    const next = updateRecord(store, owner, type, current, auditFields(type, data), 'Registro de auditoria editado');
    return { id, revision: next.revision ?? 0, message: 'Registro de auditoria salvo.' };
  });
}

export function saveAuditEvidence(store, owner, input) {
  check(typeof input.criterionId === 'string', 'Informe o critério da evidência.');
  const kind = selection(input.kind, ['apresentada', 'encerramento'], 'Selecione o tipo de evidência.');
  const title = required(input.title, 'título', 200);
  const description = required(input.description, 'descrição da evidência');
  const file = input.file == null ? null : validateEvidenceFile(input.file);
  const id = uid();
  const createdAt = now();
  return store.transaction(() => {
    record(store, owner, 'audit-criterion', input.criterionId);
    store.run(`INSERT INTO audit_evidence(id,owner_id,criterion_id,kind,title,description,filename,mime,bytes,sha256,data,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, id, owner, input.criterionId, kind, title, description, file?.filename ?? null,
      file?.mime ?? null, file?.bytes ?? null, file?.sha256 ?? null, file?.data ?? null, createdAt);
    store.log(owner, input.criterionId, 'Evidência simulada cadastrada', null, { recordType: 'audit-evidence', kind, title, description, filename: file?.filename ?? null });
    return { id, message: 'Evidência simulada cadastrada.' };
  });
}

export function createAuditFinding(store, owner, input) {
  check(typeof input.criterionId === 'string', 'Informe o critério da constatação.');
  const title = required(input.title, 'título', 200);
  const priority = selection(input.priority, priorities, 'Selecione uma prioridade válida.');
  const conclusion = required(input.conclusion, 'conclusão da constatação');
  const correction = text(input.correction ?? '');
  const correctiveAction = required(input.correctiveAction, 'ação corretiva', 200);
  const responsible = canonicalResponsible(required(input.responsible, 'responsável', 200, 2));
  const deadlineDays = days(input.deadlineDays);
  const expectedEvidence = required(input.expectedEvidence, 'evidência esperada de encerramento');
  return store.transaction(() => {
    const criterion = record(store, owner, 'audit-criterion', input.criterionId);
    check(criterion.status === 'Não conforme', 'Selecione um critério cujo resultado registrado seja Não conforme.');
    check(!store.one("SELECT id FROM grc_catalog WHERE owner_id=? AND type='finding' AND json_extract(data,'$.criterionId')=?", owner, criterion.id), 'O critério já tem constatação registrada.', 409);
    const registeredEvidence = store.all("SELECT title,description FROM audit_evidence WHERE owner_id=? AND criterion_id=? AND kind='apresentada' ORDER BY rowid", owner, criterion.id)
      .filter(row => hasSubstantiveEvidence(row.description));
    const evidence = hasSubstantiveEvidence(criterion.presentedEvidence) ? criterion.presentedEvidence :
      registeredEvidence.map(item => `${item.title}: ${item.description}`).join('\n');
    check(evidence, 'Registre evidências suficientes para a constatação.');
    const findingId = `CONST-${criterion.id}`;
    const actionId = `AC-${criterion.id}`;
    const finding = { id: findingId, group: 'auditFindings', origin: simulationOrigin, criterionId: criterion.id, actionId,
      title, priority, conclusion, correction, correctiveAction, owner: responsible, dueDays: deadlineDays,
      criterion: criterion.criterion, expectedEvidence: criterion.expectedEvidence, presentedEvidence: evidence,
      evidence, controlIds: criterion.controlIds, riskIds: criterion.riskIds, result: 'Não conforme', status: 'Pendente' };
    const action = { id: actionId, group: 'auditActions', origin: simulationOrigin, criterionId: criterion.id, findingId,
      title: correctiveAction, responsible, deadlineDays, expectedEvidence, closingEvidence: null, status: 'Pendente' };
    store.run('INSERT INTO grc_catalog(owner_id,type,id,data) VALUES(?,?,?,?)', owner, 'finding', findingId, JSON.stringify(finding));
    store.run('INSERT INTO grc_catalog(owner_id,type,id,data) VALUES(?,?,?,?)', owner, 'action', actionId, JSON.stringify(action));
    for (const [fromType, fromId, toType, toId, relation] of [
      ['audit-criterion', criterion.id, 'finding', findingId, 'produces-finding'],
      ['audit-criterion', criterion.id, 'action', actionId, 'planned-action'],
      ['finding', findingId, 'action', actionId, 'corrected-by'],
    ]) {
      store.run('INSERT INTO grc_links VALUES(?,?,?,?,?,?)', owner, fromType, fromId, toType, toId, relation);
    }
    updateRecord(store, owner, 'audit-criterion', criterion, { actionId }, 'Ação corretiva vinculada');
    store.log(owner, findingId, 'Constatação simulada cadastrada', null, finding);
    store.log(owner, actionId, 'Ação corretiva criada', null, action);
    return { id: findingId, message: 'Constatação cadastrada com ação corretiva pendente.' };
  });
}

export function listAuditEvidence(store, owner) {
  return store.all(`SELECT id,criterion_id AS criterionId,kind,title,description,filename,mime,bytes,created_at AS createdAt
    FROM audit_evidence WHERE owner_id=? ORDER BY rowid DESC`, owner).map(item => ({ ...item, origin: simulationOrigin }));
}

export function readAuditHistory(store, owner, cursor = null) {
  const rows = store.all(`SELECT entry.rowid AS sequence,entry.id,entity,action,before_data,after_data,created_at FROM change_log AS entry
    WHERE owner_id=? AND (? IS NULL OR entry.rowid < ?) AND (
      entity IN ('audit','audit-plan') OR EXISTS (
        SELECT 1 FROM grc_catalog AS record WHERE record.owner_id=entry.owner_id AND record.id=entry.entity
          AND (record.type IN ('audit-plan','audit-criterion','finding') OR (record.type='action' AND json_extract(record.data,'$.group')='auditActions'))
      )
    ) ORDER BY entry.rowid DESC LIMIT ?`, owner, cursor, cursor, limit + 1);
  const entries = rows.slice(0, limit);
  return {
    changes: entries.map(({ id, entity, action, before_data, after_data, created_at }) => ({
      id, entity, action, before: before_data ? JSON.parse(before_data) : null,
      after: after_data ? JSON.parse(after_data) : null, createdAt: created_at,
    })),
    nextCursor: rows.length > limit ? entries.at(-1).sequence : null,
  };
}
