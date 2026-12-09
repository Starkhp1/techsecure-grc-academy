// Codificador mínimo para o GIF do README: lê PNG (8 bits, RGB ou RGBA, sem entrelaçamento), reduz a escala,
// monta uma paleta de até 256 cores por quadro e grava GIF89a animado com compressão LZW. Sem dependências externas.
import { inflateSync } from 'node:zlib';

export function decodePng(buffer) {
  const signature = '89504e470d0a1a0a';
  if (buffer.subarray(0, 8).toString('hex') !== signature) throw new Error('Arquivo não é PNG.');
  let offset = 8;
  let width = 0, height = 0, colorType = 0, depth = 0, interlace = 0;
  const data = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const chunk = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') ({ width, height, depth, colorType, interlace } = {
      width: chunk.readUInt32BE(0), height: chunk.readUInt32BE(4), depth: chunk[8], colorType: chunk[9], interlace: chunk[12] });
    else if (type === 'IDAT') data.push(chunk);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  if (depth !== 8 || ![2, 6].includes(colorType) || interlace) throw new Error('PNG fora do formato esperado (8 bits, RGB/RGBA).');
  const channels = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const pixels = Buffer.alloc(width * height * 3);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? line[x - channels] : 0;
      const up = previous[x];
      const corner = x >= channels ? previous[x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const estimate = left + up - corner;
        const [a, b, c] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - corner)];
        value += a <= b && a <= c ? left : b <= c ? up : corner;
      }
      line[x] = value & 255;
    }
    for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) pixels[(y * width + x) * 3 + c] = line[x * channels + c];
    previous = line;
  }
  return { width, height, pixels };
}

// Redução por média de área (boa para texto de interface).
export function resize({ width, height, pixels }, targetWidth) {
  const targetHeight = Math.round(height * targetWidth / width);
  const out = Buffer.alloc(targetWidth * targetHeight * 3);
  const sx = width / targetWidth, sy = height / targetHeight;
  for (let y = 0; y < targetHeight; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < targetWidth; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      const sum = [0, 0, 0];
      let count = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const index = (yy * width + xx) * 3;
        sum[0] += pixels[index]; sum[1] += pixels[index + 1]; sum[2] += pixels[index + 2]; count++;
      }
      const target = (y * targetWidth + x) * 3;
      for (let c = 0; c < 3; c++) out[target + c] = Math.round(sum[c] / count);
    }
  }
  return { width: targetWidth, height: targetHeight, pixels: out };
}

// Paleta pelas cores mais frequentes (5 bits por canal) e mapeamento para a cor mais próxima.
export function quantize({ width, height, pixels }) {
  const bins = new Map();
  const key = index => ((pixels[index] >> 3) << 10) | ((pixels[index + 1] >> 3) << 5) | (pixels[index + 2] >> 3);
  for (let index = 0; index < pixels.length; index += 3) {
    const k = key(index);
    const bin = bins.get(k) ?? [0, 0, 0, 0];
    bin[0] += pixels[index]; bin[1] += pixels[index + 1]; bin[2] += pixels[index + 2]; bin[3]++;
    bins.set(k, bin);
  }
  const palette = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 256)
    .map(([r, g, b, n]) => [Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
  const nearest = new Map();
  const indexes = new Uint8Array(width * height);
  for (let index = 0, p = 0; index < pixels.length; index += 3, p++) {
    const k = key(index);
    let best = nearest.get(k);
    if (best === undefined) {
      let distance = Infinity;
      for (let i = 0; i < palette.length; i++) {
        const [r, g, b] = palette[i];
        const d = (r - pixels[index]) ** 2 + (g - pixels[index + 1]) ** 2 + (b - pixels[index + 2]) ** 2;
        if (d < distance) { distance = d; best = i; }
      }
      nearest.set(k, best);
    }
    indexes[p] = best;
  }
  while (palette.length < 256) palette.push([0, 0, 0]);
  return { width, height, palette, indexes };
}

function lzw(indexes, minCodeSize = 8) {
  const clear = 1 << minCodeSize, end = clear + 1;
  const bytes = [];
  let bitBuffer = 0, bitCount = 0, codeSize = minCodeSize + 1, next = end + 1;
  let dictionary = new Map();
  const write = code => {
    bitBuffer |= code << bitCount; bitCount += codeSize;
    while (bitCount >= 8) { bytes.push(bitBuffer & 255); bitBuffer >>>= 8; bitCount -= 8; }
  };
  write(clear);
  let prefix = indexes[0];
  for (let i = 1; i < indexes.length; i++) {
    const symbol = indexes[i];
    const combined = prefix * 256 + symbol;
    const found = dictionary.get(combined);
    if (found !== undefined) { prefix = found; continue; }
    write(prefix);
    if (next < 4096) {
      dictionary.set(combined, next++);
      if (next > (1 << codeSize) && codeSize < 12) codeSize++;
    } else {
      write(clear);
      dictionary = new Map(); codeSize = minCodeSize + 1; next = end + 1;
    }
    prefix = symbol;
  }
  write(prefix);
  write(end);
  if (bitCount > 0) bytes.push(bitBuffer & 255);
  return Buffer.from(bytes);
}

const subBlocks = data => {
  const parts = [];
  for (let offset = 0; offset < data.length; offset += 255) {
    const part = data.subarray(offset, offset + 255);
    parts.push(Buffer.from([part.length]), part);
  }
  parts.push(Buffer.from([0]));
  return Buffer.concat(parts);
};

// frames: [{ width, height, palette, indexes }] de mesmo tamanho; delay em centésimos de segundo.
export function encodeGif(frames, delay = 300) {
  const { width, height } = frames[0];
  const u16 = value => [value & 255, (value >> 8) & 255];
  const parts = [Buffer.from('GIF89a', 'ascii'), Buffer.from([...u16(width), ...u16(height), 0x00, 0, 0]),
    Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0', 'ascii'), 0x03, 0x01, 0, 0, 0x00])];
  for (const frame of frames) {
    parts.push(Buffer.from([0x21, 0xf9, 0x04, 0x04, ...u16(delay), 0x00, 0x00]));
    parts.push(Buffer.from([0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0x87]));
    parts.push(Buffer.from(frame.palette.flat()));
    parts.push(Buffer.from([8]), subBlocks(lzw(frame.indexes)));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}
