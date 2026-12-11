// Fase 5 · 5.4: imagens do README, link configurável do site público e versão com fonte única.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodeGif, quantize, resize } from '../scripts/gif-encoder.mjs';
import { readmeScreens, siteLinkBlock, updateReadmeLink } from '../scripts/readme-media.mjs';
import { appVersion } from '../src/app-version.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

test('Imagens do README existem e o GIF do tour é um GIF89a animado válido', () => {
  for (const [name] of readmeScreens) {
    const png = decodePng(readFileSync(path.join(root, 'docs', 'img', `${name}.png`)));
    assert.deepEqual([png.width, png.height], [1440, 900], name);
  }
  const gif = readFileSync(path.join(root, 'docs', 'img', 'tour-rapido.gif'));
  assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.equal(gif.at(-1), 0x3b);
  assert.ok(gif.includes(Buffer.from('NETSCAPE2.0')));
  assert.ok(gif.length < 2_000_000, `${gif.length} bytes`);
});

test('Codificador: paleta de até 256 cores, redução de escala e estrutura do GIF', () => {
  const width = 8, height = 4;
  const pixels = Buffer.alloc(width * height * 3);
  for (let index = 0; index < width * height; index++) pixels.set(index % 2 ? [255, 255, 255] : [20, 90, 80], index * 3);
  const frame = quantize({ width, height, pixels });
  assert.equal(frame.palette.length, 256);
  assert.deepEqual(frame.palette.slice(0, 2).sort(), [[20, 90, 80], [255, 255, 255]].sort());
  const small = resize({ width, height, pixels }, 4);
  assert.deepEqual([small.width, small.height], [4, 2]);
  const gif = encodeGif([frame, frame], 100);
  assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.equal(gif.readUInt16LE(6), width);
  assert.equal(gif.readUInt16LE(8), height);
  assert.equal([...gif].filter((byte, index) => byte === 0x2c && gif[index - 1] === 0x00 && gif[index - 8] === 0x21).length, 2);
});

test('README: bloco do site público vem do siteUrl e não muda o resto do texto', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'techsecure-readme-'));
  try {
    const file = path.join(dir, 'README.md');
    writeFileSync(file, 'Antes\n<!-- site-publico:inicio -->\nvelho\n<!-- site-publico:fim -->\nDepois\n');
    assert.equal(updateReadmeLink(file, 'https://exemplo.github.io/portfolio-grc/'), true);
    assert.equal(readFileSync(file, 'utf8'), 'Antes\n<!-- site-publico:inicio -->\n**Site público:** [https://exemplo.github.io/portfolio-grc/](https://exemplo.github.io/portfolio-grc/)\n<!-- site-publico:fim -->\nDepois\n');
    assert.equal(updateReadmeLink(file, 'https://exemplo.github.io/portfolio-grc/'), false);
    assert.match(siteLinkBlock(''), /será informado aqui depois da publicação/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const readme = path.join(root, '..', 'README.md');
  if (existsSync(readme)) {
    const text = readFileSync(readme, 'utf8');
    assert.match(text, /<!-- site-publico:inicio -->[\s\S]*<!-- site-publico:fim -->/);
    assert.match(text, /Projeto educacional simulado/);
  }
});

test('Versão 2.2.0 com fonte única: package.json, app e CHANGELOG', () => {
  const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(manifest.version, '2.2.0');
  assert.equal(appVersion, manifest.version);
  const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.equal(/^## (\d+\.\d+\.\d+)/m.exec(changelog)?.[1], manifest.version);
});
