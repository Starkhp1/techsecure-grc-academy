import { defaultDocumentAuthor, list, policySeal, simulationNotice, simulationSeal } from './export-data.js';
import { clauseNotesFor, policyControlFacts } from '../src/policy-proposals.mjs';
import { contentTypes, officeRels, officeZip, relationships, xml, xmlStart } from './export-office.js';

const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const run = (text, bold = false) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const runs = text => String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
  .map(part => part.startsWith('**') && part.endsWith('**') ? run(part.slice(2,-2),true) : run(part)).join('');
const paragraph = (text, style = 'Normal') => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${runs(text)}</w:p>`;

function styles() {
  const style = (id, name, p, r) => `<w:style w:type="paragraph" w:styleId="${id}"${id === 'Normal' ? ' w:default="1"' : ''}>
    <w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}<w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  return `${xmlStart}<w:styles xmlns:w="${ns}">
    <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault></w:docDefaults>
    ${style('Normal','Normal','<w:widowControl/><w:spacing w:after="112" w:line="290" w:lineRule="auto"/>','<w:color w:val="1A2C3A"/><w:sz w:val="22"/>')}
    ${style('Title','Title','<w:keepNext/><w:spacing w:after="220"/>','<w:b/><w:color w:val="000000"/><w:sz w:val="54"/>')}
    ${style('Heading1','heading 1','<w:keepNext/><w:keepLines/><w:spacing w:before="284" w:after="100"/><w:outlineLvl w:val="0"/>','<w:b/><w:color w:val="163047"/><w:sz w:val="32"/>')}
    ${style('Heading2','heading 2','<w:keepNext/><w:spacing w:before="160" w:after="90"/><w:outlineLvl w:val="1"/>','<w:b/><w:color w:val="163047"/><w:sz w:val="25"/>')}
    ${style('Source','Origem e versão','<w:keepNext/><w:spacing w:after="90"/>','<w:color w:val="415D6D"/><w:sz w:val="19"/>')}
    ${style('Seal','Selo educacional','<w:keepNext/><w:spacing w:after="112"/>','<w:b/><w:color w:val="006C64"/><w:sz w:val="21"/>')}
    ${style('Footer','footer','<w:spacing w:after="0"/>','<w:color w:val="415D6D"/><w:sz w:val="17"/>')}
    ${style('TableText','Texto da tabela','<w:spacing w:after="55" w:before="55"/>','<w:sz w:val="20"/>')}
    ${style('TableHeader','Cabeçalho da tabela','<w:keepNext/><w:spacing w:after="55" w:before="55"/>','<w:b/><w:color w:val="163047"/><w:sz w:val="20"/>')}
    </w:styles>`;
}

const markdownRow = line => /^\s*\|.*\|\s*$/.test(line ?? '');
const tableRule = line => /^\s*\|[\s:|\-]+\|\s*$/.test(line ?? '');
const cells = line => line.trim().slice(1,-1).split(/(?<!\\)\|/).map(cell => cell.trim().replaceAll('\\|','|'));

function wordTable(rows) {
  const columns = rows[0].length;
  const widths = columns === 2 ? [6360,3270] : Array.from({length:columns}, () => Math.floor(9630 / columns));
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:bottom w:val="single" w:color="C6D7E0" w:sz="5"/>
    <w:insideH w:val="single" w:color="D9E4E9" w:sz="4"/></w:tblBorders></w:tblPr>
    <w:tblGrid>${widths.map(width=>`<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>${rows.map((row,index) => `<w:tr>${index===0?'<w:trPr><w:tblHeader/></w:trPr>':''}
    ${row.map((value,column)=>`<w:tc><w:tcPr><w:tcW w:w="${widths[column]??widths.at(-1)}" w:type="dxa"/>${index===0?'<w:shd w:fill="E5EFF2"/>':''}</w:tcPr>
    ${paragraph(value,index===0?'TableHeader':'TableText')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
}

function writtenBody(content) {
  const lines = String(content || 'Não informado').split(/\r?\n/);
  const blocks = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index].trim();
    if (!line) continue;
    if (markdownRow(line) && tableRule(lines[index + 1])) {
      const rows = [cells(line)];
      index++;
      while (markdownRow(lines[index + 1])) rows.push(cells(lines[++index]));
      if (rows.every(row => row.length === rows[0].length)) blocks.push(wordTable(rows));
      else blocks.push(...rows.map(row=>paragraph(row.join(' · '))));
      continue;
    }
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    blocks.push(heading ? paragraph(heading[1],'Heading2') : paragraph(line.replace(/^[-*]\s+/, '• ')));
  }
  return blocks.join('');
}

function documentControl(data) {
  return [paragraph('Controle documental', 'Heading1'), ...policyControlFacts(data.policy).map(([label, value]) => paragraph(`${label} — ${value}`, 'Source'))].join('');
}

function clauseNotes(section) {
  const notes = clauseNotesFor(section.id);
  return notes.length ? [paragraph('Indicadores sugeridos', 'Heading2'), ...notes.map(note =>
    paragraph(`${note.clause} · ${note.kind} — ${note.indicator}${note.criterionId ? ` · Critério de auditoria ${note.criterionId}` : ''}`, 'Source'))].join('') : '';
}

function policySections(data) {
  if (!data.policy.length) return paragraph('Nenhuma seção corresponde ao recorte exportado.');
  return documentControl(data) + data.policy.map(section => [
    paragraph(`${section.id} · ${section.title}`, 'Heading1'),
    paragraph(`${section.label} · ${section.origin}`, 'Source'),
    ...(section.riskIds?.length || section.controlIds?.length ? [paragraph(`Riscos relacionados — ${list(section.riskIds)}. Controles ISO — ${list(section.controlIds)}.`, 'Source')] : []),
    writtenBody(section.content),
    clauseNotes(section),
  ].join('')).join('');
}

function coreProperties(title, author, day) {
  const stamp = /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? `${day}T12:00:00Z` : new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return `${xmlStart}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
    <dc:title>${xml(title)}</dc:title><dc:creator>${xml(author)}</dc:creator><cp:lastModifiedBy>${xml(author)}</cp:lastModifiedBy>
    <dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified></cp:coreProperties>`;
}

export function policyDocxBlob(snapshot, { author = defaultDocumentAuthor } = {}) {
  const data = snapshot;
  const title = 'Política de Segurança da Informação';
  const pageSetup = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/>' +
    '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1247" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
  const document = `${xmlStart}<w:document xmlns:w="${ns}" xmlns:r="${officeRels}"><w:body>
    ${paragraph(title, 'Title')}${paragraph(policySeal, 'Seal')}${paragraph(simulationNotice, 'Source')}
    ${paragraph(`Gerado em ${data.date} · ${data.scope}`, 'Source')}
    ${policySections(data)}${pageSetup}</w:body></w:document>`;
  const signature = ['Minuta v0.9', data.appVersion && `Academy v${data.appVersion}`, data.date, 'Página '].filter(Boolean).join(' · ');
  const footer = `${xmlStart}<w:ftr xmlns:w="${ns}">${paragraph(simulationSeal, 'Footer')}
    <w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr>${run(signature)}<w:fldSimple w:instr="PAGE">${run('1')}</w:fldSimple></w:p></w:ftr>`;
  return officeZip([
    ['[Content_Types].xml',contentTypes([['word/document.xml','wordprocessingml.document.main'],['word/styles.xml','wordprocessingml.styles'],['word/footer1.xml','wordprocessingml.footer'],
      ['docProps/core.xml','application/vnd.openxmlformats-package.core-properties+xml']])],
    ['_rels/.rels',relationships([['rId1','officeDocument','word/document.xml'],
      ['rId2','http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties','docProps/core.xml']])],
    ['docProps/core.xml',coreProperties(title,author,data.day)],
    ['word/document.xml',document],['word/styles.xml',styles()],['word/footer1.xml',footer],
    ['word/_rels/document.xml.rels',relationships([['rId1','styles','styles.xml'],['rId2','footer','footer1.xml']])],
  ],mime);
}
