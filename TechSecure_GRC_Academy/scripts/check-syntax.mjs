import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = [join(root, 'server.mjs')];
for (const directory of ['scripts', 'src', 'web', 'tests']) {
  const entries = readdirSync(join(root, directory), { recursive: true, withFileTypes: true });
  files.push(...entries.filter(entry => entry.isFile() && /\.(?:m?js|cjs)$/.test(entry.name))
    .map(entry => join(entry.parentPath, entry.name)));
}
const failures = [];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) failures.push(relative(root, file));
}
if (failures.length) {
  console.error('Falhas de sintaxe em ' + failures.join(', '));
  process.exitCode = 1;
} else console.log(`Sintaxe verificada em ${files.length} arquivos.`);
