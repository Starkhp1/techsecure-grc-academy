import test from 'node:test';
import assert from 'node:assert/strict';
import { dataGridCsv, dataGridRows, renderDataGrid } from '../web/data-grid.js';

test('a grade lê filtros compartilháveis, agrupa a lista filtrada e escapa rótulos', () => {
  const id = 'filtros-fixture';
  const query = new URLSearchParams({ [`grade-${id}`]: JSON.stringify(['joao', { status: 'pendente' }, 'category']) });
  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'owner', label: 'Responsável' },
    { key: 'status', label: 'Status', groupable: true },
    { key: 'category', label: 'Categoria', groupable: true }
  ];
  const rows = [
    { id: '01', owner: 'João', status: 'Pendente', category: '<A>' },
    { id: '02', owner: 'João', status: 'Pendente', category: 'B' },
    { id: '03', owner: 'João', status: 'Pendente', category: '<A>' },
    { id: '04', owner: 'João', status: 'Não pendente', category: 'B' },
    { id: '05', owner: 'Ana', status: 'Pendente', category: 'B' }
  ];
  const markup = renderDataGrid({ id, label: 'Exemplo', rows, columns, query, syncUrl: true });
  assert.deepEqual(dataGridRows(id).map(row => row.id), ['01', '03', '02']);
  assert.match(markup, /&lt;A&gt;/);
  assert.ok(!markup.includes('<A>'));
  assert.match(markup, /3 registros de 5/);
  assert.match(markup, /Limpar filtros/);

  renderDataGrid({ id, label: 'Exemplo', rows, columns, query: new URLSearchParams(), syncUrl: true });
  assert.deepEqual(dataGridRows(id).map(row => row.id), ['01', '02', '03', '04', '05']);
});

test('o CSV cobre todas as páginas, respeita colunas visíveis e neutraliza fórmulas', () => {
  const id = 'csv-fixture';
  const rows = Array.from({ length: 11 }, (_, i) => ({ id: i, name: i ? `Registro; ${i}` : ' =1+1', private: 'Oculto' }));
  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'name', label: 'Registro' },
    { key: 'private', label: 'Campo oculto', hidden: true }
  ];
  const markup = renderDataGrid({ id, label: 'Exemplo', rows, columns, exportCsv: true });
  assert.match(markup, /Próxima/);
  assert.match(markup, /Exportar CSV/);
  assert.ok(!markup.includes('data-grid-row="10"'));
  const csv = dataGridCsv(id);
  assert.equal(csv.split('\r\n').length, 12);
  assert.match(csv, /^\uFEFF"ID";"Registro"/);
  assert.match(csv, /"0";"' =1\+1"/);
  assert.match(csv, /"10";"Registro; 10"/);
  assert.doesNotMatch(csv, /oculto/i);
});

test('a grade oferece edição só quando há uma operação de persistência', () => {
  const id = 'edicao-fixture';
  const rows = [{ id: 'R-02', probability: 4, impact: 5 }];
  const columns = [
    { key: 'probability', label: 'Probabilidade', edit: { type: 'number', min: 1, max: 5 } },
    { key: 'score', label: 'Nível', value: row => row.probability * row.impact }
  ];
  const config = { id, label: 'Riscos', rows, columns };
  const readOnly = renderDataGrid(config);
  assert.doesNotMatch(readOnly, /data-grid-command="edit"|Desfazer|Refazer/);
  const editable = renderDataGrid({ ...config, persist() { assert.fail('Renderização não deve persistir dados.'); } });
  assert.match(editable, /data-grid-command="edit"/);
  assert.match(editable, />20<\/td>/);
  assert.match(editable, /data-grid-command="undo"[^>]* disabled/);
});
