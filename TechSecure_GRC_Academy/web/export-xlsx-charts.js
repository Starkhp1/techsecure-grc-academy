import { officeRels, relationships, xml, xmlStart } from './export-office.js';
import { colors } from './export-xlsx-layout.js';

const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const chartNs = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const spreadsheet = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const seriesColors = [colors.teal, colors.blue, 'A85616'];
const solid = color => `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;
const shape = color => `<c:spPr>${solid(color)}</c:spPr>`;

function title(value, size = 1100) {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r>
    <a:rPr lang="pt-BR" sz="${size}"><a:latin typeface="Calibri"/></a:rPr><a:t>${xml(value)}</a:t>
    </a:r></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>`;
}

function points(values) {
  return values.map((value, index) => value == null || value === '' ? '' :
    `<c:pt idx="${index}"><c:v>${xml(value)}</c:v></c:pt>`).join('');
}

function seriesXml(chart, series, index) {
  const color = series.color ?? seriesColors[index % seriesColors.length];
  const radar = chart.type === 'radar';
  const formatting = radar ? `<c:spPr><a:ln w="25500">${solid(color)}</a:ln></c:spPr>
    <c:marker><c:symbol val="circle"/><c:size val="5"/>${shape(color)}</c:marker>` : shape(color);
  return `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:v>${xml(series.name)}</c:v></c:tx>
    ${formatting}${(series.pointColors ?? []).map((item, i) => `<c:dPt><c:idx val="${i}"/>${shape(item)}</c:dPt>`).join('')}
    <c:cat><c:strRef><c:f>${xml(chart.categoryRef)}</c:f><c:strCache><c:ptCount val="${chart.labels.length}"/>
    ${points(chart.labels)}</c:strCache></c:strRef></c:cat>
    <c:val><c:numRef><c:f>${xml(series.ref)}</c:f><c:numCache><c:formatCode>${xml(chart.format ?? 'General')}</c:formatCode>
    <c:ptCount val="${series.values.length}"/>${points(series.values)}</c:numCache></c:numRef></c:val></c:ser>`;
}

function axes(chart) {
  const bar = chart.type === 'bar';
  return `<c:catAx><c:axId val="20"/><c:scaling><c:orientation val="${bar ? 'maxMin' : 'minMax'}"/></c:scaling>
    <c:axPos val="${bar ? 'l' : 'b'}"/>${chart.xTitle ? title(chart.xTitle, 1000) : ''}<c:majorTickMark val="none"/>
    <c:tickLblPos val="nextTo"/><c:crossAx val="21"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx>
    <c:valAx><c:axId val="21"/><c:scaling><c:orientation val="minMax"/>${chart.max != null ? `<c:max val="${chart.max}"/>` : ''}<c:min val="${chart.min ?? 0}"/></c:scaling>
    <c:axPos val="${bar ? 'b' : 'l'}"/><c:majorGridlines/>${chart.yTitle ? title(chart.yTitle, 1000) : ''}
    <c:numFmt formatCode="${xml(chart.format ?? '0')}" sourceLinked="0"/><c:majorTickMark val="none"/><c:tickLblPos val="nextTo"/>
    <c:crossAx val="20"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
}

function chartXml(chart) {
  const data = chart.series.map((series, index) => seriesXml(chart, series, index)).join('');
  const axisIds = '<c:axId val="20"/><c:axId val="21"/>';
  const plot = chart.type === 'radar' ? `<c:radarChart><c:radarStyle val="marker"/><c:varyColors val="0"/>${data}${axisIds}</c:radarChart>`
    : `<c:barChart><c:barDir val="${chart.type === 'bar' ? 'bar' : 'col'}"/><c:grouping val="clustered"/>
       <c:varyColors val="0"/>${data}<c:gapWidth val="70"/><c:overlap val="0"/>${axisIds}</c:barChart>`;
  return `${xmlStart}<c:chartSpace xmlns:c="${chartNs}" xmlns:a="${drawing}">
    <c:date1904 val="0"/><c:lang val="pt-BR"/><c:roundedCorners val="0"/><c:chart>${title(chart.title)}
    <c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}${axes(chart)}</c:plotArea>
    <c:legend><c:legendPos val="b"/><c:layout/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart>
    <c:spPr>${solid(colors.white)}<a:ln>${solid(colors.line)}</a:ln></c:spPr>
    <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>
    </c:chartSpace>`;
}

const point = (tag, { col, row }) => `<xdr:${tag}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff>
  <xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${tag}>`;

export function nativeCharts(charts, drawingId, firstChart) {
  const images = charts.map((chart, index) => {
    const id = index + 1;
    return `<xdr:twoCellAnchor editAs="oneCell">${point('from', chart.from)}${point('to', chart.to)}
      <xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="${xml(chart.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${chartNs}">
      <c:chart xmlns:c="${chartNs}" xmlns:r="${officeRels}" r:id="rId${id}"/></a:graphicData></a:graphic></xdr:graphicFrame>
      <xdr:clientData/></xdr:twoCellAnchor>`;
  }).join('');
  const reference = `drawings/drawing${drawingId}.xml`;
  const files = [
    [`xl/${reference}`, `${xmlStart}<xdr:wsDr xmlns:xdr="${spreadsheet}" xmlns:a="${drawing}">${images}</xdr:wsDr>`],
    [`xl/drawings/_rels/drawing${drawingId}.xml.rels`, relationships(charts.map((_, index) => [`rId${index + 1}`,'chart',`../charts/chart${firstChart + index}.xml`]))],
    ...charts.map((chart, index) => [`xl/charts/chart${firstChart + index}.xml`, chartXml(chart)]),
  ];
  return { reference, files, types: [[`xl/${reference}`, 'drawing'], ...charts.map((_, index) =>
    [`xl/charts/chart${firstChart + index}.xml`, 'drawingml.chart'])] };
}
