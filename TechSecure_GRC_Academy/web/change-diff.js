// "Detalhes" de um registro do Histórico: comparação legível, só com os campos que mudaram.
// Lê todos os formatos gravados ao longo das versões, sem alterar nada no banco:
// - objeto antes e depois (riscos, planos, auditoria, NIST, estudo, configurações);
// - edição pela tabela: { field, value } antes e { field, previous, value } depois;
// - criação (antes vazio) e eventos sem campos (antes e depois vazios).
import { renderPolicyDiff } from './policy-diff.js';
import { displayDay } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

// Campos de controle interno: mudam a cada gravação ou só identificam o registro no banco.
const internalFields = new Set(['recordType', 'revision', 'updatedAt', 'documentId', 'fileId', 'attemptId', 'group', 'vinculo']);

export const fieldLabels = Object.freeze({
  // Riscos
  id: 'Identificador', name: 'Nome', description: 'Descrição', process: 'Processo', asset: 'Ativo', threat: 'Ameaça',
  vulnerability: 'Vulnerabilidade', consequences: 'Consequências', scenario: 'Cenário', probability: 'Probabilidade', impact: 'Impacto',
  reportedScore: 'Nível consolidado', reportedScoreSource: 'Fonte do nível consolidado',
  probabilityJustification: 'Justificativa da probabilidade', impactJustification: 'Justificativa do impacto',
  existingControls: 'Controles existentes', controls: 'Controles', strategy: 'Estratégia', owner: 'Responsável', priority: 'Prioridade',
  deadline: 'Prazo', status: 'Situação', evidence: 'Evidências', source: 'Origem', title: 'Título', criteria: 'Critérios de classificação',
  criteriaVersion: 'Versão do critério', probabilityResidual: 'Probabilidade residual histórica', impactResidual: 'Impacto residual histórico',
  residualAssessment: 'Avaliação manual do residual', residualJustification: 'Justificativa do residual',
  inherentAssessmentOrigin: 'Origem da avaliação inerente', trainingResidualAnalysis: 'Análise educacional sobre o residual',
  stage: 'Etapa do exercício', previousStageBeforeConsolidation: 'Etapa anterior à consolidação', training: 'Exercício didático',
  suggestion: 'Sugestão', educationalCompletion: 'Conclusão educacional', consolidation: 'Consolidação',
  // Planos de tratamento
  riskId: 'Risco vinculado', elaborationStatus: 'Elaboração do plano', implementationStatus: 'Implementação do plano', authorSource: 'Autoria',
  // Auditoria
  objective: 'Objetivo', scope: 'Escopo', methodology: 'Metodologia', durationBusinessDays: 'Duração (dias úteis)', date: 'Data',
  criterion: 'Critério aplicável', question: 'Pergunta de auditoria', expectedEvidence: 'Evidência esperada',
  presentedEvidence: 'Evidência apresentada', observations: 'Observações', responsible: 'Responsável pela ação', deadlineDays: 'Prazo (dias)',
  dueDays: 'Prazo (dias)', closingEvidence: 'Evidência de encerramento', actionId: 'Ação corretiva vinculada', findingId: 'Constatação vinculada',
  criterionId: 'Critério vinculado', conclusion: 'Conclusão', correction: 'Correção imediata', correctiveAction: 'Ação corretiva',
  result: 'Resultado', controlIds: 'Controles', riskIds: 'Riscos associados', origin: 'Origem', kind: 'Tipo', filename: 'Anexo',
  // NIST CSF
  current: 'Nível atual', target: 'Nível alvo', justification: 'Justificativa', assessmentEvidence: 'Evidência da avaliação',
  // Estudo
  studied: 'Estudado', favorite: 'Favorito', reflection: 'Autoavaliação',
  // Vínculos de rastreabilidade
  risco: 'Risco', item: 'Item vinculado', tipo: 'Tipo de item', relacao: 'Relação', motivo: 'Motivo da sugestão', situacao: 'Situação',
  // Documentos, perfil e configurações
  version: 'Versão', profile: 'Perfil', presentation: 'Apresentação', lessons: 'Lições aprendidas', knowledge: 'Conhecimentos',
  methodologies: 'Metodologias', conclusions: 'Conclusões', low: 'Baixo até', moderate: 'Moderado até', high: 'Alto até',
  confirmed: 'Confirmada', score: 'Nível',
  // Anexos e eventos históricos
  sha256: 'Resumo SHA-256', bytes: 'Tamanho (bytes)', nome: 'Nome do arquivo', campos: 'Campos', secao: 'Seção', pagina: 'Página',
  versao: 'Versão', fontes: 'Fontes', verified: 'Verificada', simulation: 'Simulação', implementationVerified: 'Implementação verificada',
  nextProjectStarted: 'Próximo projeto iniciado', historical: 'Registros históricos', historicalDates: 'Datas históricas',
  answersPreserved: 'Respostas preservadas', correctionsPreserved: 'Correções preservadas',
});

// O mesmo nome de campo muda de sentido conforme o registro.
const contextLabels = Object.freeze({
  'audit-plan': { criteria: 'Critérios acordados', date: 'Data planejada' },
  'audit-criterion': { status: 'Resultado' },
  action: { status: 'Situação da ação', title: 'Ação corretiva' },
  'nist-action': { status: 'Situação da ação' },
  treatment: { title: 'Tratamento', status: 'Situação da ação', evidence: 'Evidência' },
  'audit-evidence': { kind: 'Momento da evidência', description: 'Descrição da evidência' },
});

// Códigos gravados como valor que têm leitura própria na tela.
const valueLabels = Object.freeze({
  tipo: { 'audit-criterion': 'Critério de auditoria', 'nist-practice': 'Prática NIST', action: 'Ação corretiva' },
  relacao: { 'evaluated-by': 'Avaliado por', 'related-practice': 'Prática relacionada', 'related-action': 'Ação relacionada' },
});

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function labelFor(path, recordType) {
  const key = path.at(-1);
  const label = (path.length === 1 && contextLabels[recordType]?.[key]) || fieldLabels[key];
  return { label: label || 'Campo técnico', technical: !label };
}

export function formatChangeValue(value, key = '') {
  if (value === null || value === undefined || value === '') return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'number') return value.toLocaleString('pt-BR');
  if (Array.isArray(value)) {
    if (!value.length) return 'Nenhum';
    // "campos" guarda nomes de campos: mostra os rótulos.
    return value.map(item => key === 'campos' && fieldLabels[item] ? fieldLabels[item]
      : isObject(item) ? (item.title ?? item.name ?? item.id ?? 'Item') : formatChangeValue(item)).join(', ');
  }
  if (isObject(value)) return Object.entries(value).map(([inner, item]) => `${fieldLabels[inner] ?? inner}: ${formatChangeValue(item, inner)}`).join(' · ');
  const text = String(value);
  if (valueLabels[key]?.[text]) return valueLabels[key][text];
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return displayDay(text);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }
  return text;
}

// Campos alterados, com caminho para objetos aninhados (ex.: Critérios de classificação › Baixo até).
function collect(before, after, path, recordType, rows) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  for (const key of keys) {
    if (internalFields.has(key)) continue;
    const previous = before?.[key] ?? null;
    const next = after?.[key] ?? null;
    if (same(previous, next)) continue;
    const current = [...path, key];
    if ((isObject(previous) || previous === null) && (isObject(next) || next === null) && (isObject(previous) || isObject(next))) {
      collect(previous ?? {}, next ?? {}, current, recordType, rows);
      continue;
    }
    const labels = current.map((_, index) => labelFor(current.slice(0, index + 1), recordType));
    rows.push({ key: current.join('.'), label: labels.map(item => item.label).join(' › '), technical: labels.some(item => item.technical),
      field: key, before: previous, after: next });
  }
  return rows;
}

export function changeRows(before, after) {
  const recordType = after?.recordType ?? before?.recordType ?? '';
  // Edição pela tabela: o campo vem nomeado em "field".
  if (typeof after?.field === 'string' && ('value' in after || 'previous' in after)) {
    const previous = 'previous' in after ? after.previous : before?.value;
    if (same(previous, after.value)) return [];
    const { label, technical } = labelFor([after.field], recordType);
    return [{ key: after.field, label, technical, field: after.field, before: previous ?? null, after: after.value ?? null }];
  }
  return collect(isObject(before) ? before : {}, isObject(after) ? after : {}, [], recordType, []);
}

const longText = (a, b) => typeof a === 'string' && typeof b === 'string' && Math.max(a.length, b.length) > 160;

export function renderChangeDiff(change) {
  const before = change?.before ?? null;
  const after = change?.after ?? null;
  if (before === null && after === null) return '<p class="muted">Este evento não registra campos: só a ação e a data.</p>';
  const created = before === null;
  // Na criação, campos vazios não dizem nada: ficam de fora.
  const rows = changeRows(before, after).filter(row => !created || formatChangeValue(row.after) !== 'Não informado');
  if (!rows.length) return '<p class="muted">Nenhum campo mudou de valor nesta gravação.</p>';
  const technical = rows.some(row => row.technical)
    ? '<p class="tiny muted">"Campo técnico" indica um campo interno sem nome em português; o nome original aparece entre parênteses.</p>' : '';
  const body = rows.map(row => {
    const name = escape(row.label) + (row.technical ? ` <code>(${escape(row.key)})</code>` : '');
    if (!created && longText(row.before, row.after)) {
      return `<tr><th scope="row">${name}</th><td colspan="2">${renderPolicyDiff(row.before, row.after)}</td></tr>`;
    }
    const previous = created ? '' : `<td>${escape(formatChangeValue(row.before, row.field))}</td>`;
    return `<tr><th scope="row">${name}</th>${previous}<td>${escape(formatChangeValue(row.after, row.field))}</td></tr>`;
  }).join('');
  const head = created
    ? '<tr><th scope="col">Campo</th><th scope="col">Valor registrado</th></tr>'
    : '<tr><th scope="col">Campo</th><th scope="col">Antes</th><th scope="col">Depois</th></tr>';
  const lead = created ? 'Registro criado com estes campos.' : `${rows.length === 1 ? '1 campo alterado' : rows.length + ' campos alterados'}.`;
  return `<p class="tiny muted">${lead}</p>${technical}<div class="table-wrap change-diff"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
