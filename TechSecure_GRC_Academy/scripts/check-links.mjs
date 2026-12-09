// Verifica os links relativos dos documentos públicos (README, LEIA-ME, CHANGELOG e docs/): todo arquivo citado
// precisa existir. Links externos (http, https, mailto) e âncoras não são acessados.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const appRoot = fileURLToPath(new URL('../', import.meta.url));

export function documentFiles(root = appRoot) {
  const top = ['README.md', 'LEIA-ME.md', 'CHANGELOG.md', '../README.md'].map(name => join(root, name)).filter(existsSync);
  const docs = join(root, 'docs');
  const nested = existsSync(docs) ? readdirSync(docs, { recursive: true }).map(name => join(docs, String(name)))
    .filter(file => file.endsWith('.md') && statSync(file).isFile()) : [];
  return [...top, ...nested];
}

// Links Markdown [texto](destino) e imagens ![texto](destino), além de src/href em HTML embutido.
export function linksIn(markdown) {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const targets = [
    ...[...withoutCode.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map(match => match[1]),
    ...[...withoutCode.matchAll(/\s(?:src|href)="([^"]+)"/g)].map(match => match[1]),
  ];
  return [...new Set(targets)];
}

export function brokenLinks(root = appRoot) {
  const broken = [];
  for (const file of documentFiles(root)) {
    for (const target of linksIn(readFileSync(file, 'utf8'))) {
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      const path = decodeURIComponent(target.split('#')[0].split('?')[0]);
      if (!path) continue;
      if (!existsSync(resolve(dirname(file), path))) broken.push(`${relative(root, file)} → ${target}`);
    }
  }
  return broken;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const files = documentFiles();
  const broken = brokenLinks();
  if (broken.length) {
    console.error(`Links quebrados (${broken.length}):\n${broken.map(item => `  ${item}`).join('\n')}`);
    process.exitCode = 1;
  } else console.log(`Links verificados em ${files.length} documentos.`);
}
