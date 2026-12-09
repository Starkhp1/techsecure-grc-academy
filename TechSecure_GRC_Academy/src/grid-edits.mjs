import { check, now, rating, text } from './domain.mjs';
import { isAuditRecord, validateAuditChange } from './audit-project.mjs';
import { nistRating, validateNistAction } from './nist-project.mjs';

const origins = new Set(['Edição na planilha', 'Desfazer na planilha', 'Refazer na planilha']);
const choices = (values) => (value) => {
  check(values.includes(value), 'Selecione um valor da lista.');
  return value;
};
const optionalText = (limit) => (value) => value === null ? null : text(value, limit);
const requiredText = (limit) => (value) => {
  const result = text(value, limit);
  check(result.length >= 3, 'Informe pelo menos três caracteres.');
  return result;
};
const optionalDate = (value) => {
  if (value == null || value === '') return value;
  const date = new Date(value + 'T00:00:00Z');
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime())
    && date.toISOString().startsWith(value), 'Informe uma data válida.');
  return value;
};
const actionDeadline = (value) => {
  check(value === null || (Number.isInteger(value) && value >= 1 && value <= 3650), 'Informe um prazo entre 1 e 3.650 dias.');
  return value;
};
const textOrNull = optionalText(12000);
const owner = optionalText(200);
const fieldsByType = new Map([
  ['risk', { name: requiredText(200), asset: textOrNull, probability: rating, impact: rating, owner }],
  ['treatment', {
    title: requiredText(300), owner, deadline: optionalDate, evidence: textOrNull,
    status: choices(['Pendente', 'Em andamento', 'Concluído'])
  }],
  ['audit-criterion', {
    status: choices(['Conforme', 'Não conforme', 'Não avaliado', 'Não aplicável']),
    presentedEvidence: textOrNull, observations: textOrNull, owner
  }],
  ['finding', { owner, priority: choices(['Crítica', 'Alta', 'Média', 'Baixa']) }],
  ['action', {
    responsible: owner, deadlineDays: actionDeadline, closingEvidence: textOrNull,
    status: choices(['Pendente', 'Em andamento', 'Concluído mediante registro'])
  }],
  ['nist-practice', { current: nistRating, target: nistRating, justification: requiredText(12000) }]
]);

function validateTransition(store, owner, type, key, next) {
  if (isAuditRecord(type, next)) return validateAuditChange(store, owner, type, next, [key]);
  if (type === 'action' && next.group === 'nistActions') return validateNistAction(next, [key]);
  if (type === 'nist-practice' && key === 'current') {
    check(next.current === null, 'Abra a ficha e registre uma reavaliação com evidência para atribuir um nível atual.');
  }
  if (type === 'action' && ['status', 'closingEvidence'].includes(key) && next.status === 'Concluído mediante registro') {
    check(next.closingEvidence?.length >= 5, 'Registre a evidência de encerramento antes de concluir a ação.');
  }
  if (type === 'treatment' && ['status', 'evidence'].includes(key) && next.status === 'Concluído') {
    check(next.evidence?.length >= 5, 'Registre evidências antes de concluir o plano.');
  }
}

export function editGridCell(store, ownerId, { type, id, key, value, previous, origin }) {
  const fields = fieldsByType.get(type);
  check(fields && Object.hasOwn(fields, key) && origins.has(origin) && typeof id === 'string' && id.length <= 120,
    'Campo de planilha inválido.');
  const normalize = fields[key];
  check(value !== undefined && previous !== undefined, 'Informe os valores da alteração.');
  const newValue = normalize(value);

  return store.transaction(() => {
    const isRisk = type === 'risk';
    const isTreatment = type === 'treatment';
    const table = isRisk ? 'risks' : isTreatment ? 'plans' : 'grc_catalog';
    const where = isRisk || isTreatment ? 'owner_id = ? AND id = ?' : 'owner_id = ? AND id = ? AND type = ?';
    const parameters = isRisk || isTreatment ? [ownerId, id] : [ownerId, id, type];
    const row = store.one(`SELECT data${isRisk ? ', revision' : ''} FROM ${table} WHERE ${where}`, ...parameters);
    check(row, 'Registro da planilha não encontrado.', 404);
    const before = JSON.parse(row.data);
    const oldValue = before[key] ?? null;
    check(previous === oldValue, 'Este campo mudou em outra janela. Atualize a página e tente novamente.', 409);
    if (newValue === oldValue) return { value: oldValue };

    const next = { ...before, [key]: newValue, updatedAt: now() };
    if (isRisk && ['probability', 'impact'].includes(key)) next.inherentAssessmentOrigin = 'Valor simulado';
    if (isAuditRecord(type, next) || type === 'nist-practice' || next.group === 'nistActions') next.revision = (before.revision ?? 0) + 1;
    validateTransition(store, ownerId, type, key, next);
    if (type === 'nist-practice' && key === 'current') next.assessmentEvidence = null;
    const history = { recordType: type, field: key, origin, previous: oldValue, value: newValue };
    if (isRisk) {
      store.saveRisk(ownerId, next, row.revision, history);
    } else {
      if (isTreatment && key === 'status' && next.elaborationStatus) {
        next.implementationStatus = newValue === 'Concluído' ? 'Evidências simuladas registradas' : 'Não comprovada';
      }
      store.run(`UPDATE ${table} SET data = ? WHERE ${where}`, JSON.stringify(next), ...parameters);
      store.log(ownerId, id, origin, { field: key, value: oldValue }, { ...history });
    }
    return { value: newValue };
  });
}
