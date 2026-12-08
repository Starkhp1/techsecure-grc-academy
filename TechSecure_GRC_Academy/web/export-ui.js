import { dataGridRows } from './data-grid.js';

const grids = { riscos: 'risks', tratamento: 'plans', auditoria: 'auditCriteria', constatacoes: 'findings', acoes: 'auditActions', nist: 'practices' };

export function exportButton(kind, label = 'Exportar', style = '', format = 'pdf') {
  return `<button type="button" class="btn ${style}" data-action="open-export" data-kind="${kind}" data-format="${format}">${label}</button>`;
}

export function projectExportButtons(kind) {
  return `<details class="xlsx-menu"><summary class="btn primary">Baixar Excel</summary>
    <div class="xlsx-options" aria-label="Escopo da planilha">
      <button type="button" class="btn small" data-action="download-excel" data-kind="${kind}" data-scope="full">Projeto completo</button>
      <button type="button" class="btn small" data-action="download-excel" data-kind="${kind}" data-scope="view">Visão atual (respeita filtros)</button>
    </div></details>` + exportButton(kind);
}

export const portfolioExcelButton = () => '<button type="button" class="btn primary" data-action="download-excel" data-kind="portfolio" data-scope="full">Baixar portfólio completo (Excel)</button>';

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
