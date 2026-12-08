import { dataGridRows } from './data-grid.js';

const grids = { riscos: 'risks', tratamento: 'plans', auditoria: 'auditCriteria', constatacoes: 'findings', acoes: 'auditActions', nist: 'practices' };

// No modo Público os arquivos são pré-gerados no build: os botões viram links de download.
let publicDownloads = null;
const formatLabels = { xlsx: 'Excel', pdf: 'PDF', docx: 'DOCX' };
const attribute = value => String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

export function usePublicDownloads(manifest) {
  publicDownloads = manifest && typeof manifest === 'object' ? manifest : null;
}

function downloadLink(kind, format, label, style = '') {
  const href = publicDownloads?.[kind]?.[format];
  return href ? `<a class="btn ${style}" href="${attribute(href)}" download>${label}</a>` : '';
}

export function downloadLinks(kind, style = '') {
  return ['xlsx', 'pdf', 'docx'].map(format => downloadLink(kind, format, 'Baixar ' + formatLabels[format], style)).join('');
}

export function exportButton(kind, label = 'Exportar', style = '', format = 'pdf') {
  if (publicDownloads) return downloadLink(kind, format, label, style);
  return `<button type="button" class="btn ${style}" data-action="open-export" data-kind="${kind}" data-format="${format}">${label}</button>`;
}

// Um único menu "Exportar" por projeto. Projeto 2: PDF, DOCX e Excel de cláusulas; demais: Excel, PDF e CSV.
// No modo Público os arquivos vêm prontos do build; o CSV é gerado no navegador a partir da tabela da tela.
// O item CSV começa oculto e só aparece quando a tela tem uma tabela que exporta CSV (ver render() em app.js).
const csvItem = '<button type="button" class="btn small" data-action="export-csv" data-export-csv hidden>CSV · tabela desta tela</button>';
const menuItem = (action, kind, label, extra = '') =>
  `<button type="button" class="btn small" data-action="${action}" data-kind="${kind}" ${extra}>${label}</button>`;

function privateItems(kind) {
  if (kind === 'policy') {
    return menuItem('open-export', kind, 'PDF · documento da política', 'data-format="pdf"') +
      menuItem('open-export', kind, 'DOCX · documento editável', 'data-format="docx"') +
      menuItem('download-excel', kind, 'Excel · cláusulas', 'data-scope="full"');
  }
  return menuItem('download-excel', kind, 'Excel · projeto completo', 'data-scope="full"') +
    menuItem('download-excel', kind, 'Excel · visão atual (respeita filtros)', 'data-scope="view"') +
    menuItem('open-export', kind, 'PDF · relatório', 'data-format="pdf"') + csvItem;
}

function publicItems(kind) {
  if (kind === 'policy') {
    return downloadLink(kind, 'pdf', 'PDF · documento da política', 'small') +
      downloadLink(kind, 'docx', 'DOCX · documento editável', 'small') + downloadLink(kind, 'xlsx', 'Excel · cláusulas', 'small');
  }
  return downloadLink(kind, 'xlsx', 'Excel · projeto completo', 'small') + downloadLink(kind, 'pdf', 'PDF · relatório', 'small') + csvItem;
}

export function projectExportButtons(kind) {
  return `<details class="xlsx-menu export-menu"><summary class="btn primary">Exportar</summary>
    <div class="xlsx-options" role="group" aria-label="Formatos de exportação">${publicDownloads ? publicItems(kind) : privateItems(kind)}</div></details>`;
}

// Entregáveis da faixa "Sobre este projeto": os mesmos arquivos do menu, com o nome do formato.
export function deliverableLinks(kind) {
  const formats = kind === 'policy' ? [['pdf', 'Política em PDF'], ['docx', 'Política em DOCX'], ['xlsx', 'Cláusulas em Excel']]
    : [['xlsx', 'Planilha Excel'], ['pdf', 'Relatório PDF']];
  return formats.map(([format, label]) => publicDownloads ? downloadLink(kind, format, label, 'small')
    : format === 'xlsx' ? menuItem('download-excel', kind, label, 'data-scope="full"')
      : menuItem('open-export', kind, label, `data-format="${format}"`)).join('');
}

export const portfolioExcelButton = () => publicDownloads ? downloadLink('portfolio', 'xlsx', 'Baixar portfólio completo (Excel)', 'primary') : '<button type="button" class="btn primary" data-action="download-excel" data-kind="portfolio" data-scope="full">Baixar portfólio completo (Excel)</button>';

export function collectExportView(root, route, readGrid = dataGridRows) {
  const selected = {};
  for (const [grid, kind] of Object.entries(grids)) {
    if (root.querySelector(`[data-grid-id="${grid}"]`)) selected[kind] = readGrid(grid).map(item => item.id);
  }
  if (route.name === 'policy' && root.querySelector('[data-policy-query]')?.value.trim()) {
    selected.policy = [...root.querySelectorAll('[data-policy-section]:not([hidden])')].map(node => node.dataset.policySection);
  }
  if (route.name === 'risk' && route.id) selected.risks = [route.id];
  if (route.name === 'audit') {
    const criterion = route.query.get('criterio');
    if (criterion) selected.auditCriteria = [criterion];
    if (route.id) {
      const group = route.id.startsWith('AUD-') ? 'auditCriteria' : route.id.startsWith('AC-') ? 'auditActions' : 'findings';
      selected[group] = [route.id];
    }
  }
  if (route.name === 'nist' && route.id) selected[route.id.startsWith('AN-') ? 'nistActions' : 'practices'] = [route.id];
  return selected;
}

export function exportForm(kind, format, entries, view, select, privacyNote) {
  const choices = Object.entries(entries).map(([key, item]) => [key, item.title]);
  const filtered = Object.keys(view).length !== 0;
  return `<form data-form="export-file" class="export-file-form">
    ${select('Conteúdo','kind',choices,kind,'data-export-kind')}
    <label class="field"><span>Formato</span><select name="format">
      <option value="pdf"${format === 'pdf' ? ' selected' : ''}>Relatório PDF</option>
      <option value="xlsx"${format === 'xlsx' ? ' selected' : ''}>Planilha Excel (.xlsx)</option>
      <option value="docx"${kind === 'policy' ? '' : ' hidden disabled'}${format === 'docx' ? ' selected' : ''}>Documento editável (.docx)</option>
    </select></label>
    ${select('Escopo','scope',[['full','Exportar tudo'],['view','Exportar visão atual']],filtered ? 'view' : 'full')}
    <p class="muted text-sm">A visão atual usa o recorte desta tela e inclui todas as páginas das tabelas filtradas. Os indicadores são recalculados para o recorte exportado.</p>
    <p class="muted text-sm">${privacyNote}</p>
    <button type="submit" class="btn primary spaced">Baixar arquivo</button></form>`;
}
