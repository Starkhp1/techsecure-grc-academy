import { riskLegend } from './risk-palette.js';
import { CONTENT_ORIGINS } from '../src/content-origin-labels.mjs';
import { defaultDocumentAuthor } from './export-data.js';

export const headerRow = 5;
export const firstRow = headerRow + 1;
export const workbookAuthor = defaultDocumentAuthor;
const severity = riskLegend();
const riskFills = Object.fromEntries(severity.map(({key,fill})=>[key,fill.slice(1)]));
export const riskInks = Object.fromEntries(severity.map(({key,ink})=>[key,ink.slice(1)]));
export const colors = {
  ink:'172C40', navy:'10283D', teal:'006C64', tealLight:'E9F6F3', line:'DCE5EC',
  white:'FFFFFF', stripe:'F4F8FB', input:'E7F2FE', calculated:'EDF1F4', muted:'506477',
  blue:'345F9B', ...riskFills,
  pending:'F8EDC8', progress:'DDEAFB', recorded:'DDF3E7', idle:'E9EFF4',
};
export const tabColors = {
  cover:colors.navy, index:'506477', method:colors.blue, input:colors.teal,
  dashboard:'188C81', param:'B48429', history:'76587C', links:'3D6595', glossary:'648276',
};

export function columnName(index) {
  let name = '';
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    name = String.fromCharCode(65 + (value - 1) % 26) + name;
  }
  return name;
}

export const quoteSheet = name => "'" + name.replaceAll("'", "''") + "'";
export const countRows = sheet => Math.max(1, sheet.rows.length);
export const cell = (sheet, address) => `${quoteSheet(sheet.name ?? sheet)}!${address}`;
export const range = (sheet, column) => cell(sheet, `$${column}$${firstRow}:$${column}$${firstRow + countRows(sheet) - 1}`);
export const formula = (expression, value = null, format) => ({ formula: expression, value, format });
export const linkCell = (value, sheet, address = 'A1') => ({ value, link: cell(sheet, address) });
export const styled = (value, style, format) => ({ value, style, format });
export const input = (value, format) => styled(value, 'input', format);
export const number = value => Number.isFinite(value) ? value : null;
export const unique = items => [...new Set(items.filter(value => value != null && value !== ''))];
export const listText = items => unique(items ?? []).join(', ');
export const excelString = value => '"' + String(value).replaceAll('"', '""') + '"';

export function dateSerial(value) {
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/.test(value ?? '')) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp / 86_400_000 + 25569 : null;
}

export const col = (title, width, options = {}) => ({ title, width, ...options });
export const listCol = (title, width, list, note) => col(title, width, { input: true, list, note });
export function sheet(name, description, type, columns, rows, options = {}) {
  if (name.length > 31) throw new Error('O título de uma aba Excel excede 31 caracteres.');
  return { name, description, type, columns, rows, ...options };
}

export function rule(column, sheet, test, style) {
  return { ref:`${column}${firstRow}:${column}${firstRow + countRows(sheet) - 1}`, test, style };
}

export function colorRules(column, sheet, items) {
  return items.map(([label, color]) =>
    rule(column, sheet, `${column}${firstRow}=${excelString(label)}`, color));
}

export const riskColors = [['Baixo','low'], ['Moderado','moderate'], ['Alto','high'], ['Crítico','critical']];
export const resultColors = [['Conforme','recorded'], ['Não conforme','critical'], ['Não avaliado','idle'], ['Não aplicável','idle']];
export const actionColors = [['Pendente','pending'], ['Em andamento','progress'], ['Concluído','recorded'], ['Concluído mediante registro','recorded']];
export const actionStates = ['Pendente','Em andamento','Concluído mediante registro'];
export const treatmentStates = ['Pendente','Em andamento','Concluído'];
export const policyStates = ['Não informado','Pendente','Em andamento','Concluído'];
export const riskStates = ['Pendente','Em andamento','Concluído','Identificado','Em tratamento','Monitoramento','Encerrado'];
export const treatmentStrategies = ['Mitigar','Evitar','Transferir','Aceitar'];
export const origins = [CONTENT_ORIGINS.author, CONTENT_ORIGINS.reference, CONTENT_ORIGINS.hypothetical];

export function addBlock(target, title, headers, rows) {
  target.rows.push([], [styled(title, 'header')], headers.map(value => styled(value, 'label')));
  const start = firstRow + target.rows.length;
  target.rows.push(...rows);
  return start;
}

export function addChart(target, { type = 'column', title, start, labels, series, xTitle, yTitle, min, max, format }) {
  target.charts ??= [];
  const length = labels.length;
  const chartIndex = target.charts.length;
  const span = column => cell(target, `$${column}$${start}:$${column}$${start + length - 1}`);
  target.charts.push({
    type, title, xTitle, yTitle, min, max, format,
    labels, categoryRef: span('A'),
    series: series.map(([name, values, color, pointColors], index) => ({ name, values, color, pointColors, ref: span(columnName(index + 1)) })),
    from: { col: 4, row: 4 + chartIndex * 16 },
    to: { col: 11, row: 19 + chartIndex * 16 },
  });
}

export function panel(name, description, rows) {
  return sheet(name, description, 'dashboard',
    [col('Indicador',33), col('Valor',17), col('Contexto',35), col('',4), ...Array.from({ length:7 }, () => col('',11))], rows);
}
