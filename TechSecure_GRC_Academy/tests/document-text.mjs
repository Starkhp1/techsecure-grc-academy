// Leitura do conteúdo dos arquivos exportados (OpenXML e PDF) para as verificações dos testes.
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';

export function decodeXml(text) {
  const entities = { amp:'&',apos:"'",quot:'"',lt:'<',gt:'>' };
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|apos|quot|lt|gt);/gi,(_,name)=>{
    if (name[0]!=='#') return entities[name];
    return String.fromCodePoint(name[1].toLowerCase()==='x'?parseInt(name.slice(2),16):Number(name.slice(1)));
  });
}

// Nomes de atributo do OpenXML são vocabulário do formato, não conteúdo; os valores continuam na varredura.
export const withoutXmlAttributeNames = text => text.replace(/\b[A-Za-z][\w:]*(?==")/g,'');

export function officeParts(buffer) {
  const parts = [];
  let cursor = 0;
  while (cursor+30<=buffer.length && buffer.readUInt32LE(cursor)===0x04034b50) {
    const method = buffer.readUInt16LE(cursor+8);
    const size = buffer.readUInt32LE(cursor+18);
    const nameLength = buffer.readUInt16LE(cursor+26);
    const start = cursor+30+nameLength+buffer.readUInt16LE(cursor+28);
    const name = buffer.toString('utf8',cursor+30,cursor+30+nameLength);
    const content = buffer.subarray(start,start+size);
    assert.ok(method===0 || method===8,'Método de compressão não suportado em '+name);
    parts.push([name,(method===8?inflateRawSync(content):content).toString('utf8')]);
    cursor = start+size;
  }
  assert.ok(parts.length>0 && buffer.readUInt32LE(cursor)===0x02014b50,'Pacote OpenXML sem diretório.');
  return parts;
}

// Texto legível de um pacote OpenXML (sem marcação), para buscas de conteúdo.
export const officeText = parts => parts.filter(([name])=>name.endsWith('.xml'))
  .map(([,contents])=>decodeXml(contents.replace(/<[^>]+>/g,' '))).join(' ');

const windowsText = new TextDecoder('windows-1252');
const utf16 = hex => new TextDecoder('utf-16be').decode(Buffer.from(hex,'hex'));

export function pdfText(content) {
  const original = [...content.matchAll(/\/ActualText\s+<feff([\da-f]+)>/gi)].map(match=>utf16(match[1]));
  const rendered = [...content.matchAll(/<([\da-f]+)>\s*Tj/gi)]
    .map(match=>windowsText.decode(Buffer.from(match[1],'hex')));
  assert.ok(rendered.length,'O PDF deve conter texto acessível à verificação.');
  return [...original,...rendered].join(' ');
}

// Propriedades do documento PDF (dicionário /Info), gravadas em UTF-16BE.
export function pdfInfo(content) {
  return Object.fromEntries([...content.matchAll(/\/(Title|Author|Producer)\s+<feff([\da-f]+)>/gi)]
    .map(([,key,hex])=>[key,utf16(hex)]));
}
