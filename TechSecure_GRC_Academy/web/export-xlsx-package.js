import { contentTypes, officeRels, officeZip, relationships, xml, xmlStart } from './export-office.js';
import { colors, columnName, countRows, firstRow, headerRow, quoteSheet, riskInks, tabColors, workbookAuthor } from './export-xlsx-layout.js';
import { nativeCharts } from './export-xlsx-charts.js';
import { simulationSeal } from './export-data.js';

const namespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const propertiesNs = 'http://schemas.openxmlformats.org/package/2006/metadata/core-properties';
const dxfStyles = ['low','moderate','high','critical','pending','progress','recorded','idle'];
const bodyStyles = {
  body: [0,0], stripe: [0,3], input: [0,4], formula: [0,5], link: [3,3],
  seal: [1,2], title: [2,2], subtitle: [4,6], header: [1,2], total: [5,6], label: [5,6],
  low: [5,7], moderate: [5,8], high: [5,9], critical: [6,10], pending: [5,11], progress: [5,12], recorded: [5,14], idle: [5,13],
};
const formats = { general:0, integer:1, decimal:2, percent:10, date:164, datetime:165 };
const dxfIndex = Object.fromEntries(dxfStyles.map((key, index) => [key, index]));
const styleIndex = (style, format) => Object.keys(bodyStyles).indexOf(style) * Object.keys(formats).length +
  Object.keys(formats).indexOf(format ?? 'general');
const rgb = color => 'FF' + color;
const colorKey = style => style.fill + ':' + style.ink;
const differential = ({fill,ink}) => `<dxf><font><b/><color rgb="${rgb(ink)}"/></font>
    <fill><patternFill><bgColor rgb="${rgb(fill)}"/></patternFill></fill></dxf>`;
const pattern = color => `<patternFill patternType="solid"><fgColor rgb="${rgb(color)}"/><bgColor indexed="64"/></patternFill>`;
const font = (size, color, bold = false, underline = false) => `<font>${bold ? '<b/>' : ''}${underline ? '<u/>' : ''}
  <sz val="${size}"/><color rgb="${rgb(color)}"/><name val="Calibri"/><family val="2"/></font>`;

function stylesXml(customStyles) {
  const fonts = [font(11,colors.ink),font(11,colors.white,true),font(22,colors.white,true),
    font(11,colors.teal,true,true),font(11,colors.muted),font(11,colors.ink,true),font(11,riskInks.critical,true)];
  const fills = ['<patternFill patternType="none"/>','<patternFill patternType="gray125"/>',
    ...[colors.navy,colors.stripe,colors.input,colors.calculated,colors.tealLight,colors.low,colors.moderate,
      colors.high,colors.critical,colors.pending,colors.progress,colors.idle,colors.recorded].map(pattern)];
  const thin = axis => `<${axis} style="thin"><color rgb="${rgb(colors.line)}"/></${axis}>`;
  const xfs = Object.entries(bodyStyles).flatMap(([role, [fontId, fillId]]) => Object.entries(formats).map(([key, format]) =>
    `<xf numFmtId="${format}" fontId="${fontId}" fillId="${fillId}" borderId="${['title','seal','subtitle'].includes(role) ? 0 : 1}" xfId="0"
    applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyNumberFormat="1" applyProtection="1">
    <alignment horizontal="${key === 'general' ? 'left' : 'right'}" vertical="${['header','label','total','title','seal'].includes(role) ? 'center' : 'top'}" wrapText="1"/>
    <protection locked="${role === 'input' ? 0 : 1}"/></xf>`));
  const dxfs = [
    ...dxfStyles.map(style=>differential({fill:colors[style],ink:riskInks[style] ?? colors.ink})),
    ...customStyles.map(differential),
  ];
  return `${xmlStart}<styleSheet xmlns="${namespace}"><numFmts count="2">
    <numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/></numFmts>
    <fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.map(item => '<fill>'+item+'</fill>').join('')}</fills>
    <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>
    <border>${thin('left')}${thin('right')}<top/>${thin('bottom')}<diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    <dxfs count="${dxfs.length}">${dxfs.join('')}</dxfs><tableStyles count="0" defaultTableStyle="TableStyleMedium2"/></styleSheet>`;
}

const descriptor = value => value != null && typeof value === 'object' ? value : { value };
const textCell = value => String(value ?? '').slice(0,32767);

function renderCell(raw, address, column, row, links) {
  const item = descriptor(raw);
  const role = item.style ?? (item.formula ? 'formula' : item.link ? 'link' : column?.input && row >= firstRow ? 'input' : (row % 2 ? 'stripe' : 'body'));
  const value = item.value;
  const format = item.format ?? (row >= firstRow ? column?.format : null) ?? (typeof value === 'number' ? 'integer' : 'general');
  const style = styleIndex(role, format);
  if (item.link) links.push([address,item.link]);
  if (item.formula != null) {
    const isNumber = Number.isFinite(value);
    return `<c r="${address}" s="${style}"${isNumber ? '' : ' t="str"'}><f>${xml(item.formula)}</f><v>${xml(textCell(value))}</v></c>`;
  }
  if (Number.isFinite(value)) return `<c r="${address}" s="${style}"><v>${value}</v></c>`;
  if (value == null) return `<c r="${address}" s="${style}"/>`;
  return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(textCell(value))}</t></is></c>`;
}

function fitLines(value, width) {
  if (value == null) return 1;
  const limit = Math.max(4, Math.floor((width - 1) * 0.90));
  return String(value).split('\n').reduce((count, line) => {
    let length = 0, used = 1;
    for (const word of line.trim().split(/\s+/)) {
      if (length > 0 && length + word.length + 1 > limit) { used++; length = 0; }
      used += Math.max(0, Math.ceil(word.length / limit) - 1);
      length += (word.length % limit || (word.length ? limit : 0)) + (length ? 1 : 0);
    }
    return count + used;
  }, 0);
}

function visibleTotalFormula(sheet) {
  const column = sheet.totalColumn ?? 'A';
  const functionCode = sheet.totalColumn ? 109 : 103;
  return `SUBTOTAL(${functionCode},${column}${firstRow}:${column}${firstRow + countRows(sheet) - 1})`;
}

function tableDefinition(sheet, id) {
  const end = firstRow + countRows(sheet);
  const last = columnName(sheet.columns.length - 1);
  return `${xmlStart}<table xmlns="${namespace}" id="${id}" name="${sheet.table}" displayName="${sheet.table}"
    ref="A${headerRow}:${last}${end}" totalsRowCount="1" totalsRowShown="1">
    <autoFilter ref="A${headerRow}:${last}${end - 1}"/><tableColumns count="${sheet.columns.length}">
    ${sheet.columns.map((column, index) => `<tableColumn id="${index + 1}" name="${xml(column.title)}"${index === 0 ? ' totalsRowLabel="Total visível"' : index === 1 ? ' totalsRowFunction="custom"' : ''}>
      ${index === 1 ? `<totalsRowFormula>${visibleTotalFormula(sheet)}</totalsRowFormula>` : ''}</tableColumn>`).join('')}
    </tableColumns><tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`;
}

function validationsXml(sheet) {
  const end = firstRow + countRows(sheet) - 1;
  const columnRules = sheet.columns.flatMap((column, index) => {
    const validation = column.list ? { type:'list', first:column.list } : column.validation;
    if (!validation) return [];
    const letter = columnName(index);
    return [{ ...validation, ref:`${letter}${firstRow}:${letter}${end}`, title:column.title, note:column.note }];
  });
  const rules = [...columnRules, ...(sheet.validations ?? [])].map(validation =>
    `<dataValidation type="${validation.type}"${validation.second != null ? ' operator="between"' : ''} allowBlank="${validation.required ? 0 : 1}"
      showInputMessage="1" showErrorMessage="1" showDropDown="0" errorStyle="stop" promptTitle="${xml(validation.title.slice(0,32))}"
      prompt="${xml((validation.note ?? 'Selecione um valor da lista.').slice(0,250))}" errorTitle="Valor inválido"
      error="Use um valor permitido pelos parâmetros da planilha." sqref="${validation.ref}">
      <formula1>${xml(validation.first)}</formula1>${validation.second != null ? `<formula2>${xml(validation.second)}</formula2>` : ''}</dataValidation>`);
  return rules.length ? `<dataValidations count="${rules.length}">${rules.join('')}</dataValidations>` : '';
}

function ruleXml(rule, index, customIndex) {
  const priority = index + 1;
  const contents = rule.dataBar ?
    `<cfRule type="dataBar" priority="${priority}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/>
      <color rgb="${rgb(colors.teal)}"/></dataBar></cfRule>`
    : `<cfRule type="expression" priority="${priority}" dxfId="${rule.fill ? customIndex.get(colorKey(rule)) : dxfIndex[rule.style]}"><formula>${xml(rule.test)}</formula></cfRule>`;
  return `<conditionalFormatting sqref="${rule.ref}">${contents}</conditionalFormatting>`;
}

function headerNotes(sheet, id) {
  const notes = sheet.columns.flatMap((column, index) => column.note ? [[index, column.note]] : []);
  if (!notes.length) return null;
  const comments = `${xmlStart}<comments xmlns="${namespace}"><authors><author>${xml(workbookAuthor)}</author></authors><commentList>
    ${notes.map(([index, note]) => `<comment ref="${columnName(index)}${headerRow}" authorId="0"><text><t xml:space="preserve">${xml(note)}</t></text></comment>`).join('')}
    </commentList></comments>`;
  const vml = `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"
    xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="1"/></o:shapelayout>
    <v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe">
    <v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>
    ${notes.map(([index], noteIndex) => `<v:shape id="_x0000_s${1025 + noteIndex}" type="#_x0000_t202" style="position:absolute;width:220pt;height:74pt;z-index:1;visibility:hidden"
      fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/>
      <v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"/></v:textbox>
      <x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${index}, 12, ${headerRow - 1}, 10, ${index + 3}, 15, ${headerRow + 4}, 10</x:Anchor>
      <x:AutoFill>False</x:AutoFill><x:Row>${headerRow - 1}</x:Row><x:Column>${index}</x:Column></x:ClientData></v:shape>`).join('')}</xml>`;
  return [[`xl/comments${id}.xml`, comments], [`xl/drawings/notes${id}.vml`, vml]];
}

function dimensions(sheet) {
  return { column: Math.max(sheet.columns.filter(column => !column.hidden).length, ...(sheet.charts ?? []).map(chart => chart.to.col), 1),
    row: Math.max(headerRow + (sheet.visibleRows ?? countRows(sheet)) + (sheet.table ? 1 : 0),
      ...(sheet.charts ?? []).map(chart => chart.to.row), headerRow),
  };
}

function worksheet(sheet, version, day, relations, customIndex) {
  const { column, row: printLast } = dimensions(sheet);
  const columns = sheet.columns;
  const last = columnName(Math.max(columns.length, column) - 1);
  const lastVisible = columnName(column - 1);
  const rows = sheet.rows.length ? Array.from(sheet.rows, row => row ?? []) : [[]];
  const totals = sheet.table ? [[{value:'Total visível',style:'total'}, {formula:visibleTotalFormula(sheet),
    value:rows.filter(row => Boolean(descriptor(row[0]).value)).length,style:'total'}]] : [];
  const formatted = [[{value:simulationSeal,style:'seal'}],[{value:sheet.name,style:'title'}],
    [{value:sheet.description,style:'subtitle'}],[],columns.map(field => ({ value:field.title,style:'header' })),...rows,...totals];
  const links = [];
  const visibleCount = columns.filter(field => !field.hidden).length;
  const hasInputs = sheet.rows.length && columns.some(field => field.input || field.list);
  const rendered = formatted.map((line, index) => {
    const row = index + 1;
    const across = row < headerRow ? (row <= 3 ? 1 : 0) : Math.max(line.length, hasInputs ? columns.length : 0);
    const hiddenSupport = sheet.visibleRows != null && row > headerRow + sheet.visibleRows;
    const fit = Array.from(line.slice(0, visibleCount), (raw, x) =>
      fitLines(descriptor(raw).value, columns[x]?.width ?? 12));
    const height = [22,36,34,9,Math.max(30, 15 * Math.max(1, ...fit) + 7)][index] ??
      (hiddenSupport ? 20 : Math.min(405, Math.max(21, (sheet.minimumRowHeight ?? 0), 15 * Math.max(1, ...fit) + 7)));
    return `<row r="${row}" ht="${height}" customHeight="1">${Array.from({length:across}, (_, x) =>
      hiddenSupport && x < visibleCount ? '' : renderCell(line[x], columnName(x) + row, columns[x], row, links)).join('')}</row>`;
  }).join('');
  const merges = lastVisible === 'A' ? '' : `<mergeCells count="3">${[1,2,3].map(row => `<mergeCell ref="A${row}:${lastVisible}${row}"/>`).join('')}</mergeCells>`;
  const hyperlink = links.length ? `<hyperlinks>${links.map(([ref, target]) => `<hyperlink ref="${ref}" location="${xml(target)}"/>`).join('')}</hyperlinks>` : '';
  const chartPanel = Boolean(sheet.charts?.length);
  const singlePage = chartPanel || sheet.type === 'index' || sheet.singlePage;
  const paperSize = column >= 20 ? 66 : column >= 13 || chartPanel || (sheet.type === 'index' && printLast > 33) ? 8 : 9;
  const footerDate = [version && `v${version}`,day].filter(Boolean).join('  •  ');
  const footer = `&LTechSecure GRC Academy &C ${footerDate}&RPágina &P de &N`;
  return `${xmlStart}<worksheet xmlns="${namespace}" xmlns:r="${officeRels}">
    <sheetPr><tabColor rgb="${rgb(tabColors[sheet.type])}"/><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:${last}${Math.max(printLast, formatted.length)}"/>
    <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="${headerRow}" topLeftCell="B${firstRow}" activePane="bottomRight" state="frozen"/>
      <selection pane="bottomRight" activeCell="B${firstRow}" sqref="B${firstRow}"/></sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="20"/><cols>${columns.map((field, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${field.width}" customWidth="1"${field.hidden ? ' hidden="1"' : ''}/>`).join('')}</cols>
    <sheetData>${rendered}</sheetData><sheetProtection sheet="1" objects="1" scenarios="1" sort="0" autoFilter="0"/>
    ${merges}${(sheet.rules ?? []).map((rule,index)=>ruleXml(rule,index,customIndex)).join('')}${validationsXml(sheet)}${hyperlink}
    <printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.55" header="0.2" footer="0.25"/>
    <pageSetup paperSize="${paperSize}" fitToWidth="1" fitToHeight="${singlePage ? 1 : 0}" orientation="${column > 4 && !chartPanel ? 'landscape' : 'portrait'}"/>
    <headerFooter><oddFooter>${xml(footer)}</oddFooter></headerFooter>
    ${relations.drawing ? `<drawing r:id="${relations.drawing}"/>` : ''}
    ${relations.notes ? `<legacyDrawing r:id="${relations.notes}"/>` : ''}
    ${relations.table ? `<tableParts count="1"><tablePart r:id="${relations.table}"/></tableParts>` : ''}</worksheet>`;
}

function properties(title, day, author = workbookAuthor) {
  const core = `${xmlStart}<cp:coreProperties xmlns:cp="${propertiesNs}" xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
    <dc:title>${xml(title)}</dc:title><dc:creator>${xml(author)}</dc:creator><cp:lastModifiedBy>${xml(author)}</cp:lastModifiedBy>
    <dcterms:created xsi:type="dcterms:W3CDTF">${day}T12:00:00Z</dcterms:created>
    <dcterms:modified xsi:type="dcterms:W3CDTF">${day}T12:00:00Z</dcterms:modified></cp:coreProperties>`;
  const app = `${xmlStart}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
    <Application>TechSecure GRC Academy</Application><Company>${xml(workbookAuthor)}</Company></Properties>`;
  return [['docProps/core.xml',core],['docProps/app.xml',app]];
}

export function packWorkbook({ title, sheets, names, day, version, author }) {
  const palette = new Map(sheets.flatMap(sheet=>(sheet.rules ?? []).filter(rule=>rule.fill))
    .map(rule=>[colorKey(rule),rule]));
  const customIndex = new Map([...palette.keys()].map((key,index)=>[key,dxfStyles.length+index]));
  const sortedNames = [
    ...Object.entries(names).map(([name, ref]) => `<definedName name="${name}">${xml(ref)}</definedName>`),
    ...sheets.flatMap((sheet, index) => {
      const {column, row} = dimensions(sheet);
      return [['_xlnm.Print_Titles',`${quoteSheet(sheet.name)}!$1:$${headerRow}`],
        ['_xlnm.Print_Area',`${quoteSheet(sheet.name)}!$A$1:$${columnName(column - 1)}$${row}`]].map(([name, ref]) =>
        `<definedName name="${name}" localSheetId="${index}">${xml(ref)}</definedName>`);
    }),
  ];
  const bookRels = sheets.map((_, index) => [`rId${index + 1}`,'worksheet',`worksheets/sheet${index + 1}.xml`]);
  const parts = [
    ['_rels/.rels',relationships([['rId1','officeDocument','xl/workbook.xml'],
      ['rId2','http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties','docProps/core.xml'],['rId3','extended-properties','docProps/app.xml']])],
    ['xl/workbook.xml',`${xmlStart}<workbook xmlns="${namespace}" xmlns:r="${officeRels}">
      <bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((sheet, index) =>
        `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets>
      <definedNames>${sortedNames.join('')}</definedNames><calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels',relationships([...bookRels,[`rId${sheets.length + 1}`,'styles','styles.xml']])],
    ['xl/styles.xml',stylesXml([...palette.values()])], ...properties(title, day, author || workbookAuthor),
  ];
  const types = [['xl/workbook.xml','spreadsheetml.sheet.main'],['xl/styles.xml','spreadsheetml.styles'],
    ['docProps/core.xml','application/vnd.openxmlformats-package.core-properties+xml'],['docProps/app.xml','extended-properties']];
  let nextChart = 1;
  sheets.forEach((sheet, index) => {
    const id = index + 1;
    const rels = [];
    const references = {};
    const relate = (type, target) => {
      const rid = `rId${rels.length + 1}`;
      rels.push([rid,type,target]);
      return rid;
    };
    if (sheet.table) {
      const target = `tables/table${id}.xml`;
      references.table = relate('table','../' + target);
      parts.push([`xl/${target}`, tableDefinition(sheet,id)]);
      types.push([`xl/${target}`,'spreadsheetml.table']);
    }
    const notes = headerNotes(sheet,id);
    if (notes) {
      relate('comments', `../comments${id}.xml`);
      references.notes = relate('vmlDrawing', `../drawings/notes${id}.vml`);
      parts.push(...notes);
      types.push([`xl/comments${id}.xml`,'spreadsheetml.comments']);
    }
    if (sheet.charts?.length) {
      const charts = nativeCharts(sheet.charts,id,nextChart);
      nextChart += sheet.charts.length;
      references.drawing = relate('drawing','../' + charts.reference);
      parts.push(...charts.files);
      types.push(...charts.types);
    }
    if (rels.length) parts.push([`xl/worksheets/_rels/sheet${id}.xml.rels`, relationships(rels)]);
    parts.push([`xl/worksheets/sheet${id}.xml`, worksheet(sheet,version,day,references,customIndex)]);
    types.push([`xl/worksheets/sheet${id}.xml`, 'spreadsheetml.worksheet']);
  });
  const manifest = contentTypes(types, [['vml','application/vnd.openxmlformats-officedocument.vmlDrawing']]);
  return officeZip([['[Content_Types].xml',manifest], ...parts], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
