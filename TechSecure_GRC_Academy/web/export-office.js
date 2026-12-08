const encoder = new TextEncoder();
export const xmlStart = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export const officeRels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRels = 'http://schemas.openxmlformats.org/package/2006/relationships';

export function xml(value) {
  return String(value ?? '').replace(/[<>&"']/g, char => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;' })[char])
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
}

function crc32(bytes) {
  let checksum = 0xffffffff;
  for (const byte of bytes) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit++) checksum = (checksum >>> 1) ^ ((checksum & 1) ? 0xedb88320 : 0);
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

export function officeZip(files, type) {
  let offset = 0;
  const parts = [];
  const directory = [];
  for (const [path, contents] of files) {
    const name = encoder.encode(path);
    const data = encoder.encode(contents);
    const checksum = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const header = new DataView(local.buffer);
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true);
    header.setUint16(12, 33, true);
    header.setUint32(14, checksum, true);
    header.setUint32(18, data.length, true);
    header.setUint32(22, data.length, true);
    header.setUint16(26, name.length, true);
    local.set(name, 30);
    parts.push(local, data);

    const entry = new Uint8Array(46 + name.length);
    const metadata = new DataView(entry.buffer);
    metadata.setUint32(0, 0x02014b50, true);
    metadata.setUint16(4, 20, true);
    metadata.setUint16(6, 20, true);
    metadata.setUint16(8, 0x800, true);
    metadata.setUint16(14, 33, true);
    metadata.setUint32(16, checksum, true);
    metadata.setUint32(20, data.length, true);
    metadata.setUint32(24, data.length, true);
    metadata.setUint16(28, name.length, true);
    metadata.setUint32(42, offset, true);
    entry.set(name, 46);
    directory.push(entry);
    offset += local.length + data.length;
  }
  const end = new Uint8Array(22);
  const central = new DataView(end.buffer);
  central.setUint32(0, 0x06054b50, true);
  central.setUint16(8, files.length, true);
  central.setUint16(10, files.length, true);
  central.setUint32(12, directory.reduce((sum, entry) => sum + entry.length, 0), true);
  central.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type });
}

export function relationships(entries) {
  return `${xmlStart}<Relationships xmlns="${packageRels}">${entries.map(([id, type, target]) =>
    `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : officeRels + '/' + type}" Target="${xml(target)}"/>`).join('')}</Relationships>`;
}

export function contentTypes(overrides, defaults = []) {
  return `${xmlStart}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    ${defaults.map(([extension, type]) => `<Default Extension="${extension}" ContentType="${type}"/>`).join('')}
    ${overrides.map(([name, type]) => `<Override PartName="/${name}" ContentType="${type.startsWith('application/') ? type : 'application/vnd.openxmlformats-officedocument.' + type + '+xml'}"/>`).join('')}
    </Types>`;
}
