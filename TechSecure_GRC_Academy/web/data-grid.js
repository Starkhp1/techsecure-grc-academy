const entries = new Map();
const mounted = new WeakSet();
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const fold = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
const valueAt = (column, row) => column.value ? column.value(row) : row[column.key];
// Valor gravado de uma coluna editável: é o que o servidor confere como "anterior" (a exibição pode padronizar o texto).
const storedValue = (column, row) => column.edit ? row[column.key] ?? null : valueAt(column, row);
const labelFor = (column, value) => column.valueLabel?.(value) ?? value;
const rowId = (config, row) => String(config.rowId ? config.rowId(row) : row.id);
const gridId = id => `grade-${id}`;
const encodedFilters = (search, filters, group) => JSON.stringify([search, filters, group]);
const cellFocus = (id, key) => JSON.stringify(['cell', id, key]);
const validGroups = config => config.columns.filter(column => column.groupable);

function queryState(config) {
  const encoded = config.syncUrl ? config.query?.get(gridId(config.id)) : null;
  let parts;
  try { parts = JSON.parse(encoded); } catch { /* Filtros inválidos na URL são ignorados. */ }
  if (!Array.isArray(parts)) return { encoded, search: '', filters: {}, group: '' };
  const [search, filters, group] = parts;
  return {
    encoded,
    search: typeof search === 'string' ? search.slice(0, 200) : '',
    filters: Object.fromEntries(config.columns.filter(column => column.filterable !== false && typeof filters?.[column.key] === 'string')
      .map(column => [column.key, filters[column.key].slice(0, 200)])),
    group: validGroups(config).some(column => column.key === group) ? group : ''
  };
}

function updateUrl(entry, wrapper) {
  if (!entry.config.syncUrl) return;
  const { location, history } = wrapper.ownerDocument.defaultView;
  const [route, query] = location.hash.split('?');
  const params = new URLSearchParams(query);
  const encoded = entry.search || Object.keys(entry.filters).length || entry.group
    ? encodedFilters(entry.search, entry.filters, entry.group) : null;
  const key = gridId(entry.config.id);
  if (encoded) params.set(key, encoded);
  else params.delete(key);
  entry.encoded = encoded;
  history.replaceState(history.state, '', `${route}${params.size ? `?${params}` : ''}`);
}

export function gridFilterHref(route, id, filters) {
  const [path, query] = route.split('?');
  const params = new URLSearchParams(query);
  params.set(gridId(id), encodedFilters('', filters, ''));
  return `${path}?${params}`;
}

function compareCells(a, b, descending) {
  if (a == null || a === '') return b == null || b === '' ? 0 : 1;
  if (b == null || b === '') return -1;
  const order = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(a, b);
  return descending ? -order : order;
}

function filteredRows(entry) {
  const { columns, rows } = entry.config;
  const search = fold(entry.search.trim());
  const activeFilters = columns.filter(column => entry.filters[column.key]?.trim());
  const matching = rows.filter(row => {
    if (search && !columns.some(column => {
      if (column.searchable === false) return false;
      const value = valueAt(column, row);
      return fold(value).includes(search) || (column.valueLabel && fold(labelFor(column, value)).includes(search));
    })) return false;
    return activeFilters.every(column => {
      const cell = fold(valueAt(column, row));
      const filter = fold(entry.filters[column.key].trim());
      return column.groupable ? cell === filter : cell.includes(filter);
    });
  });
  const sort = columns.find(column => column.key === entry.sort?.key);
  return sort ? matching.sort((a, b) => compareCells(valueAt(sort, a), valueAt(sort, b), entry.sort.descending)) : matching;
}

export function dataGridRows(id, source) {
  const entry = entries.get(id);
  if (!entry) return [];
  const view = source ? { ...entry, config: { ...entry.config, ...source } } : entry;
  return groupsFor(view, filteredRows(view)).flatMap(([, rows]) => rows);
}

function visibleColumns(entry) {
  const visible = entry.config.columns.filter(column => !entry.hidden.has(column.key));
  return visible.length ? visible : entry.config.columns.slice(0, 1);
}

function groupsFor(entry, rows) {
  const group = validGroups(entry.config).find(column => column.key === entry.group);
  if (!group) return [[null, rows]];
  const buckets = new Map();
  for (const row of rows) {
    const name = String(valueAt(group, row) || 'Não informado');
    if (!buckets.has(name)) buckets.set(name, []);
    buckets.get(name).push(row);
  }
  return [...buckets].map(([name, items]) => [labelFor(group, name), items]);
}

const textValue = value => value == null || value === '' ? '—' : escapeHtml(value);

function displayValue(column, row) {
  const value = valueAt(column, row);
  return column.render ? column.render(value, row) : textValue(value);
}

// Opções do editor: lista fixa ou função da linha (por exemplo, para manter um valor gravado fora da lista).
const editorOptions = (editor, row) => typeof editor.options === 'function' ? editor.options(row) : editor.options;

function editorMarkup(entry, column, id, value) {
  const editor = column.edit;
  const row = entry.config.rows.find(item => rowId(entry.config, item) === id);
  const fieldAttrs = `data-grid-input="editor" data-grid-focus="editor" aria-label="${escapeHtml(`${column.label} · ${id}`)}" ${entry.busy ? 'disabled' : ''}`;
  let control;
  if (editor.type === 'select') {
    control = `<select ${fieldAttrs}>${editorOptions(editor, row).map(option => {
      const [key, label] = Array.isArray(option) ? option : [option, option];
      return `<option value="${escapeHtml(key)}" ${String(key ?? '') === value ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('')}</select>`;
  } else {
    const type = ['number', 'date'].includes(editor.type) ? editor.type : 'text';
    const steps = type === 'number' ? `step="${editor.integer === false ? 'any' : '1'}"` : '';
    control = `<input type="${type}" ${steps} ${fieldAttrs} value="${escapeHtml(value)}">`;
  }
  return `<form class="data-grid__editor" data-grid-editor novalidate>${control}
    <div class="data-grid__editor-actions"><button class="btn small primary" type="submit" ${entry.busy ? 'disabled' : ''}>Salvar</button>
    <button class="btn small" type="button" data-grid-command="cancel" ${entry.busy ? 'disabled' : ''}>Cancelar</button></div></form>`;
}

// Nome da linha para o link de abrir: o valor exibido na coluna do ID (ex.: CONST-01), ou o ID gravado.
const rowName = (config, row, id) => { const column = config.columns.find(item => item.key === 'id'); const value = column ? valueAt(column, row) : null; return value == null || value === '' ? id : value; };

function rowMarkup(entry, columns, row) {
  const id = rowId(entry.config, row);
  const editing = entry.editor?.id === id;
  const editedColumn = editing && entry.config.columns.find(column => column.key === entry.editor.key);
  const draft = editedColumn?.edit ? rowWithDraft(row, editedColumn, entry.editor) : row;
  // Linha inteira clicável: a seta no fim é o link acessível; o clique no restante da linha usa o mesmo endereço.
  const href = entry.config.rowHref?.(row);
  const opener = entry.config.rowHref ? `<td class="data-grid__row-open">${href ? `<a class="data-grid__row-link" href="${escapeHtml(href)}" aria-label="${escapeHtml(`Abrir ${rowName(entry.config, row, id)}`)}"><span aria-hidden="true">→</span></a>` : ''}</td>` : '';
  return `<tr data-grid-row="${escapeHtml(id)}"${href ? ` data-grid-href="${escapeHtml(href)}" class="data-grid__row--link"` : ''}>${columns.map(column => {
    const editable = entry.config.persist && column.edit && (!column.edit.canEdit || column.edit.canEdit(row));
    const displayRow = !editable && column.value ? draft : row;
    const value = valueAt(column, displayRow);
    // Textos longos quebram a linha e mostram o conteúdo completo na dica do navegador.
    const longText = column.long && typeof value === 'string' && value ? ` title="${escapeHtml(value)}"` : '';
    const className = [column.cellClass?.(value, displayRow) ?? '', column.long ? 'data-grid__long' : ''].filter(Boolean).join(' ');
    let content = displayValue(column, displayRow);
    if (editable) {
      const active = editing && entry.editor.key === column.key;
      const editButton = `<button type="button" class="data-grid__cell-edit"
        data-grid-command="edit" data-grid-key="${escapeHtml(column.key)}" data-grid-focus="${escapeHtml(cellFocus(id, column.key))}"
        aria-label="${escapeHtml(`Editar ${column.label} · ${id}: ${value ?? 'Não informado'}`)}" ${entry.busy ? 'disabled' : ''}>${column.render ? '' : escapeHtml(value ?? '') || '—'}<span aria-hidden="true">✎</span></button>`;
      if (active) content = editorMarkup(entry, column, id, entry.editor.raw);
      else if (column.render) content = `<span class="data-grid__cell-composed">${content}${editButton}</span>`;
      else content = editButton;
    }
    return `<td data-grid-column="${escapeHtml(column.key)}" class="${escapeHtml(className)}"${longText}>${content}</td>`;
  }).join('')}${opener}</tr>`;
}

function option(value, label, selected) {
  return `<option value="${escapeHtml(value)}" ${selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
}

function filterControl(entry, column) {
  if (column.filterable === false) return '';
  const key = escapeHtml(column.key);
  const value = entry.filters[column.key];
  const attrs = `data-grid-input="filter" data-grid-key="${key}" data-grid-focus="filtro:${key}" aria-label="Filtrar ${escapeHtml(column.label)}"`;
  if (!column.groupable) return `<input type="search" ${attrs} placeholder="Filtrar" maxlength="200" value="${escapeHtml(value)}">`;
  const choices = [...new Set(entry.config.rows.map(row => String(valueAt(column, row) ?? '').trim()).filter(Boolean))].sort(collator.compare);
  if (value && !choices.includes(value)) choices.push(value);
  return `<select ${attrs}>${option('', 'Todos', !value)}${choices.map(choice => option(choice, labelFor(column, choice), value === choice)).join('')}</select>`;
}

function toolbar(entry, visible, matching) {
  const { columns, persist, exportCsv } = entry.config;
  const groups = validGroups(entry.config);
  const count = Object.keys(entry.filters).length;
  const editable = persist && columns.some(column => column.edit);
  const control = 'btn data-grid__control';
  return `<div class="data-grid__toolbar" role="group" aria-label="Ferramentas da tabela">
    <input type="search" class="data-grid__control data-grid__search" data-grid-input="search" data-grid-focus="search" placeholder="Buscar na tabela" aria-label="Buscar na tabela" maxlength="200" value="${escapeHtml(entry.search)}">
    ${columns.some(column => column.filterable !== false) ? `<button type="button" class="${control}" data-grid-command="filters" data-grid-focus="filters" aria-expanded="${entry.filtersOpen}">Filtros${count ? ` (${count})` : ''}</button>` : ''}
    ${entry.search || count || entry.group ? `<button class="${control}" type="button" data-grid-command="clear">Limpar filtros</button>` : ''}
    ${columns.length > 1 ? `<details class="data-grid__column-menu" ${entry.columnsOpen ? 'open' : ''}><summary class="${control}" data-grid-focus="columns">Colunas <span class="data-grid__chevron" aria-hidden="true"></span></summary><div class="data-grid__columns" aria-label="Colunas visíveis">${columns.map(column => `<label><input type="checkbox" value="${escapeHtml(column.key)}" data-grid-change="column" data-grid-focus="${escapeHtml(`coluna:${column.key}`)}" ${entry.hidden.has(column.key) ? '' : 'checked'} ${visible.length === 1 && !entry.hidden.has(column.key) ? 'disabled' : ''}>${escapeHtml(column.label)}</label>`).join('')}</div></details>` : ''}
    <button type="button" class="${control}" data-grid-command="density" data-grid-focus="density">${entry.compact ? 'Vista confortável' : 'Vista compacta'}</button>
    ${groups.length ? `<select class="data-grid__control" aria-label="Agrupar" data-grid-change="group" data-grid-focus="group">${option('', 'Agrupar', !entry.group)}${groups.map(column => option(column.key, column.label, entry.group === column.key)).join('')}</select>` : ''}
    ${editable ? `<button type="button" class="${control}" data-grid-command="undo" data-grid-focus="undo" ${entry.busy || !entry.undo.length ? 'disabled' : ''}>Desfazer</button><button type="button" class="${control}" data-grid-command="redo" data-grid-focus="redo" ${entry.busy || !entry.redo.length ? 'disabled' : ''}>Refazer</button>` : ''}
    ${exportCsv && matching.length ? `<button type="button" class="${control}" data-grid-command="csv">Exportar CSV</button>` : ''}
  </div>`;
}

function view(entry) {
  const { config } = entry;
  const visible = visibleColumns(entry);
  const matching = dataGridRows(config.id);
  const pages = Math.max(1, Math.ceil(matching.length / entry.pageSize));
  entry.page = Math.min(entry.page, pages - 1);
  const start = entry.page * entry.pageSize;
  const selected = matching.slice(start, start + entry.pageSize);
  const groups = groupsFor(entry, selected);
  const totals = visible.map(column => column.aggregate ? column.aggregate(matching.map(row => valueAt(column, row)), matching) : null);
  const pageSizes = [...new Set([10, 20, 50, config.pageSize || 10])].sort((a, b) => a - b);
  const recordCount = `${matching.length} ${matching.length === 1 ? 'registro' : 'registros'}${matching.length !== config.rows.length ? ` de ${config.rows.length}` : ''}`;
  const emptyState = config.rows.length ?
    '<p>Nenhum registro corresponde aos filtros. A lista completa reaparece ao limpar a seleção.</p><button class="btn small" type="button" data-grid-command="clear">Limpar filtros</button>' :
    `<p>${escapeHtml(config.empty || 'A tabela mostra os registros disponíveis para este módulo.')}</p>${config.emptyAction ?? ''}`;
  const span = visible.length + (config.rowHref ? 1 : 0);
  const footer = totals.some(value => value != null)
    ? (config.rowHref ? [...totals, null] : totals).map((value, index) => `<td>${index === 0 ? `<strong>${recordCount}</strong>` : ''}${value == null ? '' : `${index === 0 ? ' · ' : ''}${escapeHtml(value)}`}</td>`).join('')
    : `<td colspan="${span}" aria-live="polite">${recordCount}</td>`;

  return `<section id="${escapeHtml(gridId(config.id))}" class="data-grid${entry.compact ? ' data-grid--compact' : ''}${config.pageScroll ? ' data-grid--page-scroll' : ''}" data-grid-id="${escapeHtml(config.id)}" aria-label="${escapeHtml(config.label)}" aria-busy="${entry.busy}">
    ${toolbar(entry, visible, matching)}
    <div class="data-grid__notice${entry.error ? ' data-grid__notice--error' : ''}" data-grid-notice role="status">${escapeHtml(entry.message)}</div>
    <div class="data-grid__viewport" role="region" aria-label="${escapeHtml(config.label)}" tabindex="0">
      <table class="data-grid__table">
        <thead><tr>${visible.map(column => {
          const sorting = entry.sort?.key === column.key;
          const header = column.sortable === false ? escapeHtml(column.label) : `<button type="button" data-grid-command="sort" data-grid-key="${escapeHtml(column.key)}" data-grid-focus="${escapeHtml(`sort:${column.key}`)}" aria-label="Ordenar por ${escapeHtml(column.label)}">${escapeHtml(column.label)} <span aria-hidden="true">${sorting ? entry.sort.descending ? '↓' : '↑' : '↕'}</span></button>`;
          return `<th scope="col" ${sorting ? `aria-sort="${entry.sort.descending ? 'descending' : 'ascending'}"` : ''}>${header}</th>`;
        }).join('')}${config.rowHref ? '<th scope="col" class="data-grid__row-open"><span class="interaction-visually-hidden">Abrir registro</span></th>' : ''}</tr>${entry.filtersOpen ? `<tr class="data-grid__filter-row">${visible.map(column => `<th>${filterControl(entry, column)}</th>`).join('')}${config.rowHref ? '<th></th>' : ''}</tr>` : ''}</thead>
        ${selected.length ? groups.map(([label, rows]) => `<tbody>${label === null ? '' : `<tr class="data-grid__group"><th scope="rowgroup" colspan="${span}">${escapeHtml(label)}</th></tr>`}${rows.map(row => rowMarkup(entry, visible, row)).join('')}</tbody>`).join('') : `<tbody><tr><td colspan="${span}"><div class="data-grid__empty">${emptyState}</div></td></tr></tbody>`}
        ${matching.length ? `<tfoot><tr>${footer}</tr></tfoot>` : ''}
      </table>
    </div>
    ${config.rows.length > pageSizes[0] ? `<div class="data-grid__footer"><label class="data-grid__choice"><span>Por página</span><select data-grid-change="rows" data-grid-focus="rows">${pageSizes.map(size => option(size, size, size === entry.pageSize)).join('')}</select></label>
      ${pages > 1 ? `<nav class="data-grid__pager" aria-label="Páginas de ${escapeHtml(config.label)}"><button type="button" class="btn small" data-grid-command="previous" data-grid-focus="previous" ${entry.page === 0 ? 'disabled' : ''}>Anterior</button><span aria-live="polite">${entry.page + 1} de ${pages}</span><button type="button" class="btn small" data-grid-command="next" data-grid-focus="next" ${entry.page === pages - 1 ? 'disabled' : ''}>Próxima</button></nav>` : ''}</div>` : ''}
  </section>`;
}

export function renderDataGrid(config) {
  let entry = entries.get(config.id);
  if (!entry || entry.config.scope !== config.scope) {
    entry = {
      search: '', filters: {}, group: '', page: 0, pageSize: config.pageSize || 10,
      hidden: new Set(config.columns.filter(column => column.hidden).map(column => column.key)),
      compact: false, filtersOpen: false, columnsOpen: false, busy: false, message: '', undo: [], redo: []
    };
    entries.set(config.id, entry);
  }
  entry.config = config;
  if (config.syncUrl && config.query) {
    const query = queryState(config);
    if (query.encoded !== entry.encoded) {
      Object.assign(entry, query, { page: 0 });
      if (Object.keys(query.filters).length) entry.filtersOpen = true;
    }
  }
  return view(entry);
}

function matchGrid(target) {
  const wrapper = target.closest('[data-grid-id]');
  const entry = wrapper && entries.get(wrapper.dataset.gridId);
  return entry ? { wrapper, entry } : null;
}

function focusState(node) {
  if (!node?.dataset?.gridFocus) return null;
  return { key: node.dataset.gridFocus, start: node.selectionStart, end: node.selectionEnd };
}

function repaint(wrapper, entry, focus) {
  if (entries.get(entry.config.id) !== entry) return;
  const document = wrapper.ownerDocument;
  const current = document.getElementById(gridId(entry.config.id));
  if (!current) return;
  const target = focus ?? focusState(document.activeElement);
  const viewport = current.querySelector('.data-grid__viewport');
  entry.columnsOpen = current.querySelector('.data-grid__column-menu')?.open ?? false;
  const template = document.createElement('template');
  template.innerHTML = view(entry);
  const next = template.content.firstElementChild;
  current.replaceWith(next);
  const nextViewport = next.querySelector('.data-grid__viewport');
  nextViewport.scrollLeft = viewport.scrollLeft;
  nextViewport.scrollTop = viewport.scrollTop;
  fitDataGrids(next.parentElement);
  const node = target && [...next.querySelectorAll('[data-grid-focus]')].find(item => item.dataset.gridFocus === target.key && !item.disabled);
  if (node) {
    node.focus({ preventScroll: true });
    if (target.start != null) node.setSelectionRange?.(target.start, target.end);
  }
}

function editValue(editor, raw, row, badInput) {
  if (badInput) return { error: editor.type === 'date' ? 'Informe uma data válida.' : 'Informe um número válido.' };
  const normalized = raw.trim();
  let value = normalized;
  if (editor.nullable && !normalized) value = null;
  else if (editor.type === 'number') {
    const number = Number(normalized);
    if (!normalized || !Number.isFinite(number) || (editor.integer !== false && !Number.isInteger(number))) return { error: 'Informe um número válido.' };
    if ((editor.min != null && number < editor.min) || (editor.max != null && number > editor.max)) {
      return { error: editor.min != null && editor.max != null ? `Informe um valor entre ${editor.min} e ${editor.max}.` : editor.min != null ? `Informe um valor a partir de ${editor.min}.` : `Informe um valor de até ${editor.max}.` };
    }
    value = number;
  } else if (editor.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return { error: 'Informe uma data válida.' };
  } else if (editor.type === 'select') {
    const keys = editorOptions(editor, row).map(option => Array.isArray(option) ? option[0] : option);
    value = keys.find(key => String(key ?? '') === raw);
    if (value === undefined) return { error: 'Selecione uma das opções.' };
  } else if ((editor.required && !normalized) || (editor.minLength && normalized.length < editor.minLength)) {
    return { error: editor.minLength ? `Informe ao menos ${editor.minLength} caracteres.` : 'Preencha este campo.' };
  } else if (editor.maxLength && normalized.length > editor.maxLength) return { error: `Use até ${editor.maxLength} caracteres.` };
  const error = editor.validate?.(value, row);
  return error ? { error } : { value };
}

function editorContext(entry) {
  const row = entry.config.rows.find(item => rowId(entry.config, item) === entry.editor?.id);
  const column = entry.config.columns.find(item => item.key === entry.editor?.key);
  return { row, column };
}

function rowWithDraft(row, column, editor) {
  const { value, error } = editValue(column.edit, editor.raw, row, editor.badInput);
  return error ? row : { ...row, [column.key]: value };
}

function previewEdit(wrapper, entry, input) {
  const { row, column } = editorContext(entry);
  if (!row || !column) return;
  entry.editor.raw = input.value;
  entry.editor.badInput = input.validity.badInput;
  const draft = rowWithDraft(row, column, entry.editor);
  for (const cell of input.closest('[data-grid-row]').querySelectorAll('[data-grid-column]')) {
    const derived = entry.config.columns.find(item => item.key === cell.dataset.gridColumn);
    if (!derived?.value || derived === column || cell.querySelector('[data-grid-command="edit"]')) continue;
    cell.className = derived.cellClass?.(valueAt(derived, draft), draft) ?? '';
    cell.innerHTML = displayValue(derived, draft);
  }
  if (entry.error) {
    entry.error = false;
    entry.message = '';
    wrapper.querySelector('[data-grid-notice]').textContent = '';
  }
}

const origins = { edit: 'Edição na planilha', undo: 'Desfazer na planilha', redo: 'Refazer na planilha' };

async function persistChange(wrapper, entry, operation, change) {
  const { id, key, before, after } = change;
  const column = entry.config.columns.find(item => item.key === key);
  const row = entry.config.rows.find(item => rowId(entry.config, item) === id);
  const [previous, value] = operation === 'undo' ? [after, before] : [before, after];
  const focus = { key: operation === 'edit' ? cellFocus(id, key) : operation };
  if (!column?.edit || !row || (column.edit.canEdit && !column.edit.canEdit(row)) || !Object.is(storedValue(column, row), previous)) {
    Object.assign(entry, { message: 'O registro mudou. Recarregue os dados antes de editar.', error: true });
    repaint(wrapper, entry, focus);
    return;
  }
  const confirmation = column.edit.confirm;
  if (confirmation && !wrapper.ownerDocument.defaultView.confirm(typeof confirmation === 'string' ? confirmation : `Confirmar alteração de ${column.label}?`)) return;
  Object.assign(entry, { busy: true, message: 'Salvando alteração…', error: false });
  repaint(wrapper, entry);
  try {
    const updated = await entry.config.persist({ id, key, value, previous, row, origin: origins[operation] });
    entry.config = { ...entry.config, rows: entry.config.rows.map(item => {
      if (rowId(entry.config, item) !== id) return item;
      return updated && typeof updated === 'object' && rowId(entry.config, updated) === id
        ? updated : { ...item, [key]: value };
    }) };
    if (operation === 'edit') {
      entry.undo.push(change);
      entry.redo.length = 0;
    } else {
      entry[operation].pop();
      entry[operation === 'undo' ? 'redo' : 'undo'].push(change);
    }
    entry.editor = null;
    entry.message = 'Alteração salva.';
  } catch (error) {
    Object.assign(entry, { message: error?.message || 'Não foi possível salvar a alteração.', error: true });
    if (entry.editor) focus.key = 'editor';
  } finally {
    entry.busy = false;
    repaint(wrapper, entry, focus);
  }
}

function csvCell(value) {
  let string = String(value ?? '');
  if (typeof value === 'string' && (/^[\s]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value))) string = `'${string}`;
  return `"${string.replace(/"/g, '""')}"`;
}

export function rowsToCsv(rows) {
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
}

export function dataGridCsv(id, clean = value => value) {
  const entry = entries.get(id);
  if (!entry) return '';
  const columns = visibleColumns(entry);
  // column.csv monta o texto a partir de valores já filtrados (por exemplo, frases do sistema com IDs).
  return rowsToCsv([columns.map(column => column.label), ...dataGridRows(id).map(row => columns.map(column =>
    column.csv ? column.csv(row, clean) : clean(valueAt(column, row), column.key)))]);
}

async function downloadCsv(wrapper, entry) {
  const clean = await entry.config.csvPrivacy?.();
  const { ownerDocument } = wrapper;
  const { URL } = ownerDocument.defaultView;
  const link = ownerDocument.createElement('a');
  const url = URL.createObjectURL(new Blob([dataGridCsv(entry.config.id, clean)], { type: 'text/csv;charset=utf-8' }));
  link.href = url;
  link.download = entry.config.csvFileName || `TechSecure_${entry.config.id}.csv`;
  ownerDocument.body.append(link);
  link.click();
  link.remove();
  ownerDocument.defaultView.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Tabelas com rolagem pela página: quando cabem na largura, o cabeçalho fixo acompanha a página.
// Se não couberem (tela estreita ou muitas colunas), a tabela volta a rolar na horizontal.
export function fitDataGrids(root) {
  for (const viewport of root?.querySelectorAll?.('.data-grid--page-scroll .data-grid__viewport') ?? []) {
    const table = viewport.querySelector('.data-grid__table');
    viewport.classList.toggle('data-grid__viewport--fits', Boolean(table) && table.offsetWidth <= viewport.clientWidth + 1);
  }
}

function openRow(event) {
  const row = event.target.closest?.('tr[data-grid-href]');
  if (!row || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
  if (event.target.closest('a, button, input, select, textarea, summary, label, form, [data-grid-command]')) return false;
  const view = row.ownerDocument.defaultView;
  if (view.getSelection?.().toString()) return false;
  view.location.hash = row.dataset.gridHref;
  return true;
}

function onClick(event) {
  if (openRow(event)) return;
  const control = event.target.closest('[data-grid-command]');
  if (!control) return;
  const { wrapper, entry } = matchGrid(control) || {};
  if (!entry || entry.busy) return;
  const { gridCommand: command, gridKey: key } = control.dataset;
  let focus;
  switch (command) {
    case 'filters': entry.filtersOpen = !entry.filtersOpen; break;
    case 'density': entry.compact = !entry.compact; break;
    case 'clear':
      Object.assign(entry, { search: '', filters: {}, group: '', page: 0 });
      updateUrl(entry, wrapper);
      focus = { key: 'search' };
      break;
    case 'sort': entry.sort = { key, descending: entry.sort?.key === key && !entry.sort.descending }; entry.page = 0; break;
    case 'previous': entry.page--; break;
    case 'next': entry.page++; break;
    case 'csv':
      void downloadCsv(wrapper, entry).catch(error => {
        Object.assign(entry, { error: true, message: error.message });
        repaint(wrapper, entry);
      });
      return;
    case 'edit': {
      const id = control.closest('[data-grid-row]').dataset.gridRow;
      const row = entry.config.rows.find(item => rowId(entry.config, item) === id);
      const column = entry.config.columns.find(item => item.key === key);
      // "before" é o valor gravado (o servidor compara com ele); o editor abre com o valor exibido ou sugerido.
      const before = storedValue(column, row);
      const initial = column.edit?.initial ? column.edit.initial(row) : valueAt(column, row);
      entry.editor = { id, key, before, raw: String(initial ?? '') };
      Object.assign(entry, { error: false, message: '' });
      focus = { key: 'editor' };
      break;
    }
    case 'cancel':
      focus = { key: cellFocus(entry.editor.id, entry.editor.key) };
      Object.assign(entry, { editor: null, error: false, message: '' });
      break;
    case 'undo': case 'redo': {
      const change = entry[command].at(-1);
      if (change) void persistChange(wrapper, entry, command, change);
      return;
    }
    default: return;
  }
  repaint(wrapper, entry, focus);
}

export function initDataGrids(root) {
  if (!root?.addEventListener || mounted.has(root)) return;
  mounted.add(root);
  root.addEventListener('click', onClick);
  // Remede quando o layout muda (folhas de estilo ou fontes ainda carregando, janela redimensionada).
  const view = root.ownerDocument?.defaultView;
  view?.addEventListener?.('resize', () => fitDataGrids(root));
  view?.addEventListener?.('load', () => fitDataGrids(root));
  if (view?.ResizeObserver) new view.ResizeObserver(() => fitDataGrids(root)).observe(root);
  root.addEventListener('input', event => {
    const input = event.target;
    const { gridInput, gridKey } = input.dataset;
    if (!gridInput) return;
    const { wrapper, entry } = matchGrid(input);
    if (entry.busy) return;
    if (gridInput === 'editor') { previewEdit(wrapper, entry, input); return; }
    if (gridInput === 'search') entry.search = input.value;
    else if (input.value) entry.filters[gridKey] = input.value;
    else delete entry.filters[gridKey];
    entry.page = 0;
    updateUrl(entry, wrapper);
    repaint(wrapper, entry);
  });
  root.addEventListener('change', event => {
    const input = event.target;
    const { gridChange } = input.dataset;
    if (input.dataset.gridInput === 'editor' && input.tagName === 'SELECT') {
      const { wrapper, entry } = matchGrid(input);
      previewEdit(wrapper, entry, input);
      return;
    }
    if (!gridChange) return;
    const { wrapper, entry } = matchGrid(input);
    if (entry.busy) return;
    if (gridChange === 'column') {
      if (input.checked) entry.hidden.delete(input.value);
      else entry.hidden.add(input.value);
    } else if (gridChange === 'rows') Object.assign(entry, { pageSize: Number(input.value), page: 0 });
    else {
      Object.assign(entry, { group: input.value, page: 0 });
      updateUrl(entry, wrapper);
    }
    repaint(wrapper, entry);
  });
  root.addEventListener('submit', event => {
    if (!event.target.matches('[data-grid-editor]')) return;
    event.preventDefault();
    const { wrapper, entry } = matchGrid(event.target);
    if (entry.busy) return;
    const { row, column } = editorContext(entry);
    if (!column || !row) return;
    const { value, error } = editValue(column.edit, entry.editor.raw, row, entry.editor.badInput);
    if (error) {
      Object.assign(entry, { error: true, message: error });
      repaint(wrapper, entry, { key: 'editor' });
      return;
    }
    const before = entry.editor.before;
    if (Object.is(before, value)) {
      wrapper.querySelector('[data-grid-command="cancel"]').click();
      return;
    }
    void persistChange(wrapper, entry, 'edit', { id: entry.editor.id, key: column.key, before, after: value });
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !event.target.closest('[data-grid-editor]')) return;
    event.preventDefault();
    event.stopPropagation();
    event.target.closest('[data-grid-editor]').querySelector('[data-grid-command="cancel"]').click();
  });
}
