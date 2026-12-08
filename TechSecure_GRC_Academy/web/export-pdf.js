import { defaultDocumentAuthor, simulationContext, simulationSeal } from './export-data.js';
import { buildReport } from './export-report.js';
import { plural } from './text-format.js';
import { riskColorNote, riskLegend, riskTone } from './risk-palette.js';

const width = 595.28;
const height = 841.89;
const margin = 44;
const bodyWidth = width - 2 * margin;
const limit = 782;
const ink = '142C3E';
const muted = '476272';
const accent = '00766A';
const target = '3E65A1';
const pale = 'E3EBEF';
const severityFills = Object.fromEntries(riskLegend().map(({label,fill})=>[label,fill.slice(1)]));
const windows1252 = new Map(Object.entries({ '€':128, '‚':130, 'ƒ':131, '„':132, '…':133, '†':134, '‡':135, 'ˆ':136, '‰':137, 'Š':138, '‹':139, 'Œ':140,
  'Ž':142, '‘':145, '’':146, '“':147, '”':148, '•':149, '–':150, '—':151, '˜':152, '™':153, 'š':154, '›':155, 'œ':156, 'ž':158, 'Ÿ':159 }));
const hex = (number, length) => number.toString(16).padStart(length, '0');
const coordinate = number => Number(number.toFixed(3));
const rgb = color => color.match(/../g).map(byte => coordinate(parseInt(byte, 16) / 255)).join(' ');

function text(page, value, x, y, size = 10.5, bold = false, color = ink) {
  const normalized = String(value).normalize('NFC');
  let extended = false;
  const encoded = [...normalized].map(char => {
    const code = char.charCodeAt(0);
    const byte = windows1252.get(char) ?? ((code >= 32 && code <= 126) || (code >= 160 && code <= 255) ? code : null);
    if (byte === null) extended = true;
    return hex(byte ?? 63, 2);
  }).join('');
  if (extended) page.push(`/Span << /ActualText <feff${normalized.split('').map(char => hex(char.charCodeAt(0), 4)).join('')}> >> BDC`);
  page.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg 1 0 0 1 ${coordinate(x)} ${coordinate(height - y)} Tm <${encoded}> Tj ET`);
  if (extended) page.push('EMC');
}

function measure(value, size, bold = false) {
  return [...value.normalize('NFD').replace(/\p{M}/gu, '')].reduce((sum, char) => sum + (' ilI.,:;!|'.includes(char) ? .28 :
    'MWmw@%—'.includes(char) ? .88 : /[A-Z]/.test(char) ? .72 : .56), 0) * size * (bold ? 1.045 : 1);
}

function wrap(value, maxWidth, size, bold = false) {
  const lines = [];
  let line = '';
  for (const token of String(value).trim().split(/\s+/)) {
    const next = line ? `${line} ${token}` : token;
    if (measure(next, size, bold) <= maxWidth) { line = next; continue; }
    if (line) lines.push(line);
    line = '';
    for (const char of token) {
      if (line && measure(line + char, size, bold) > maxWidth) { lines.push(line); line = ''; }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function box(page, x, y, w, h, color) {
  page.push(`${rgb(color)} rg ${coordinate(x)} ${coordinate(height - y - h)} ${coordinate(w)} ${coordinate(h)} re f`);
}

function path(page, points, color, closed = false, thickness = .8) {
  if (points.length < 2) return;
  page.push(`${rgb(color)} RG ${thickness} w ${[...points].map(([x,y], index) => `${coordinate(x)} ${coordinate(height - y)} ${index === 0 ? 'm' : 'l'}`).join(' ')}${closed ? ' h' : ''} S`);
}

function bars(page, y, { title, rows }) {
  text(page,title,margin + 13,y + 22,10.5,true);
  const max = Math.max(1,...rows.map(([, value]) => value));
  rows.forEach(([label, count], index) => {
    const top = y + 35 + index * 22;
    text(page,label,margin + 13,top + 8,10);
    const x = margin + 121;
    const available = bodyWidth - 178;
    box(page,x,top,available,9,pale);
    if (count) box(page,x,top,count / max * available,9,severityFills[label] ?? (label === 'Não conforme' ? 'A9435A' : accent));
    text(page,count,margin + bodyWidth - 41,top + 8,10,true);
  });
}

function riskMark(page, key, x, y, color) {
  const radius = 3;
  if (key === 'moderate') {
    path(page,[[x,y-radius],[x+radius,y+radius],[x-radius,y+radius]],color,true);
    return;
  }
  if (key === 'high') {
    path(page,[[x,y-radius],[x+radius,y],[x,y+radius],[x-radius,y]],color,true);
    return;
  }
  const circle = Array.from({length:12},(_,index)=>{
    const angle = Math.PI*index/6;
    return [x+Math.cos(angle)*radius,y+Math.sin(angle)*radius];
  });
  if (key === 'critical') path(page,circle,color,true);
  box(page,x-1,y-1,2,2,color);
}

function matrix(page, y, { risks, criteria }) {
  const x = margin + 122;
  const size = 63;
  const top = y + 25;
  text(page,'Probabilidade',margin + 10,y + 20,9,true);
  let positioned = 0;
  for (let p = 5; p >= 1; p--) {
    const row = top + (5 - p) * 30;
    text(page,p,x - 24,row + 19,10,true);
    for (let i = 1; i <= 5; i++) {
      const col = x + (i - 1) * size;
      const count = risks.filter(risk => risk.probability === p && risk.impact === i).length;
      positioned += count;
      const tone = riskTone(p*i,criteria,{empty:count===0});
      const hexFill = tone.fill.slice(1), hexInk = tone.ink.slice(1);
      box(page,col,row,size - 2,28,hexFill);
      text(page,tone.score,col + 5,row + 10,7.5,false,hexInk);
      riskMark(page,tone.key,col+size-9,row+8,hexInk);
      if (count) {
        const amount = String(count);
        text(page,amount,col+(size-measure(amount,13,true))/2,row + 23,13,true,hexInk);
      }
      if (p === 1) text(page,i,col + (size-6)/2,row + 42,10,true);
    }
  }
  text(page,'Impacto',x + 5 * size + 7,top + 162,9,true);
  riskLegend(criteria).forEach(({key,label,min,max,lowFill,highFill,ink:markInk},index)=>{
    const left = margin+10+index*123;
    box(page,left,y+204,8,11,lowFill.slice(1));
    box(page,left+8,y+204,8,11,highFill.slice(1));
    riskMark(page,key,left+8,y+209.5,markInk.slice(1));
    text(page,`${label} ${min}–${max}`,left+21,y+213,9,true);
  });
  text(page,riskColorNote,margin + 10,y + 229,9,false,muted);
  text(page,`${plural(positioned, 'risco posicionado', 'riscos posicionados')}. ${risks.length - positioned} sem os dois fatores.`,margin + 10,y + 243,9,false,muted);
}

function radar(page, y, { functions }) {
  const cx = width / 2;
  const cy = y + 116;
  const radius = 79;
  const point = (index, level) => {
    const angle = index * 2 * Math.PI / functions.length - Math.PI / 2;
    return [cx + radius * level / 4 * Math.cos(angle), cy + radius * level / 4 * Math.sin(angle)];
  };
  for (let level = 1; level <= 4; level++) path(page, functions.map((_, index) => point(index,level)), pale, true);
  functions.forEach(({code}, index) => {
    path(page, [[cx,cy],point(index,4)],pale);
    const [px,py] = point(index,4.56);
    text(page,code,px - 7,py + 3,8.5,true,muted);
  });
  for (const [key, color] of [['target',target],['current',accent]]) {
    const points = functions.flatMap((fn,index) => fn[key] == null ? [] : [point(index,fn[key])]);
    if (points.length === functions.length) path(page,points,color,true,1.5);
    for (const [x,yy] of points) box(page,x - 1.9,yy - 1.9,3.8,3.8,color);
  }
  box(page,margin + 14,y + 221,9,8,accent);
  text(page,'Atual',margin + 29,y + 229,9,true);
  box(page,margin + 75,y + 221,9,8,target);
  text(page,'Alvo',margin + 90,y + 229,9,true);
  text(page,'Govern (GV) · função transversal',margin + 149,y + 229,9,false,muted);
  if (functions.every(fn => fn.current == null)) text(page,'Nenhuma prática avaliada no recorte.',margin + 14,y + 247,9,false,muted);
}

const charts = { bars, matrix, radar };

function printableLine(line) {
  return line.replace(/^#{1,6}\s+/, '').replace(/\*\*(.*?)\*\*/g,'$1')
    .replace(/^\s*[-*]\s+/, '• ').replace(/^\|(.*)\|$/, (_, cells) => cells.split('|').map(cell => cell.trim()).join(' · '));
}

// Texto de metadados em UTF-16BE, aceito por qualquer leitor de PDF.
function infoText(value) {
  const units = [...String(value)].flatMap(char => { const code = char.codePointAt(0); return code > 0xffff ? [0xd800 + ((code - 0x10000) >> 10), 0xdc00 + ((code - 0x10000) & 0x3ff)] : [code]; });
  return '<FEFF' + units.map(unit => unit.toString(16).padStart(4, '0').toUpperCase()).join('') + '>';
}

function serialize(pages, { title, author }) {
  const pageIds = pages.map((_, index) => 5 + 2 * index);
  const objects = [`<< /Type /Catalog /Pages 2 0 R >>`, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  pages.forEach((commands,index) => {
    const stream = commands.join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[index] + 1} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objects.push(`<< /Title ${infoText(title)} /Author ${infoText(author)} /Producer ${infoText('TechSecure GRC Academy')} >>`);
  const infoId = objects.length;
  const pieces = ['%PDF-1.4\n'];
  let offset = pieces[0].length;
  const xref = ['0000000000 65535 f \n'];
  objects.forEach((object,index) => {
    const entry = `${index + 1} 0 obj\n${object}\nendobj\n`;
    xref.push(`${String(offset).padStart(10,'0')} 00000 n \n`);
    pieces.push(entry);
    offset += entry.length;
  });
  pieces.push(`xref\n0 ${objects.length + 1}\n${xref.join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
  return new Blob(pieces,{type:'application/pdf'});
}

export function printablePdf(report, data, { author = defaultDocumentAuthor } = {}) {
  const cover = [];
  const index = [];
  const pages = [cover,index];
  const contents = [];
  let page;
  let y;
  function nextPage() {
    page = [];
    pages.push(page);
    text(page,report.title,margin,36,9,false,muted);
    y = 68;
  }
  function ensure(space) { if (!page || y + space > limit) nextPage(); }
  function paragraph(value) {
    for (const raw of String(value ?? '').split(/\r?\n/)) {
      if (/^\s*\|[\s:|\-]+\|\s*$/.test(raw)) continue;
      const lines = wrap(printableLine(raw),bodyWidth,10.5);
      if (!lines.length) { y += 5; continue; }
      for (const line of lines) { ensure(15); text(page,line,margin,y); y += 15; }
    }
    y += 3;
  }
  function heading(value,size) {
    const lines = wrap(value,bodyWidth,size,true);
    ensure(38 + lines.length * (size + 4));
    for (const line of lines) { text(page,line,margin,y,size,true,size > 13 ? ink : accent); y += size + 4; }
    y += 5;
  }
  for (const section of report.sections) {
    if (section.newPage && page) nextPage();
    ensure(104);
    y += 9;
    const before = pages.length;
    heading(section.title,16);
    contents.push([section.title,pages.length > before ? pages.length : before]);
    for (const block of section.blocks) {
      if (typeof block === 'string') paragraph(block);
      else if (block.kind === 'heading') heading(block.text,12);
      else if (block.kind === 'chart') {
        const chartHeight = block.name === 'bars' ? 43 + block.payload.rows.length * 22 : 256;
        ensure(chartHeight + 10);
        charts[block.name](page,y,block.payload);
        y += chartHeight + 6;
      }
    }
  }

  text(cover,'TechSecure GRC Academy',margin,88,15,true,accent);
  let coverY = 235;
  for (const line of wrap(report.title,bodyWidth,31,true)) { text(cover,line,margin,coverY,31,true); coverY += 40; }
  text(cover,simulationSeal+'.',margin,coverY + 12,11,true,accent);
  let coverNote = coverY + 34;
  for (const line of wrap(simulationContext,bodyWidth,11)) { text(cover,line,margin,coverNote,11); coverNote += 17; }
  for (const line of wrap(report.note ?? '',bodyWidth,11)) { text(cover,line,margin,coverNote,11); coverNote += 17; }
  text(cover,`Gerado em ${data.date}`,margin,coverNote + 22,10.5,false,muted);
  for (const line of wrap(data.scope,bodyWidth,10.5)) { coverNote += 16; text(cover,line,margin,coverNote + 24,10.5,false,muted); }

  text(index,'Sumário',margin,82,25,true);
  let entryY = 118;
  for (const [label, position] of contents) {
    const lines = wrap(label,bodyWidth - 42,10.5);
    text(index,position,width - margin - measure(String(position),10.5),entryY,10.5,true,accent);
    for (const line of lines) { text(index,line,margin,entryY,10.5); entryY += 15; }
    path(index,[[margin,entryY - 8],[width - margin,entryY - 8]],pale);
    entryY += 9;
  }
  pages.forEach((commands, index) => {
    path(commands,[[margin,801],[width - margin,801]],pale);
    text(commands,simulationSeal,margin,816,8.2,false,muted);
    const footer = [data.appVersion && `v${data.appVersion}`, data.date, `${index + 1}/${pages.length}`].filter(Boolean).join(' · ');
    text(commands,footer,width - margin - measure(footer,8.2),816,8.2,false,muted);
  });
  return serialize(pages, { title: report.title, author });
}

export function reportPdfBlob(data, kind, options = {}) {
  return printablePdf(buildReport(data,kind),data,options);
}
