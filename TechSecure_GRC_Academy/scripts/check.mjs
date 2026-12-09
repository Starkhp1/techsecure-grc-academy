// npm run check: verificação completa, na ordem em que um erro aparece mais cedo.
// 1. sintaxe · 2. termos proibidos e segredos · 3. testes · 4. links dos documentos · 5. build público.
// O build vai para uma pasta temporária e não lê o banco local (--sem-banco): a verificação não altera arquivos do projeto.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const node = process.execPath;
const output = mkdtempSync(join(tmpdir(), 'techsecure-check-'));
const steps = [
  ['Sintaxe', [node, 'scripts/check-syntax.mjs']],
  ['Termos proibidos e segredos', [node, '--test', 'tests/sem-termos-proibidos.test.mjs', 'tests/seguranca-aplicacao.test.mjs']],
  ['Testes', [node, '--test', 'tests/*.test.mjs']],
  ['Links dos documentos', [node, 'scripts/check-links.mjs']],
  ['Build público', [node, 'scripts/build-public.mjs', '--sem-banco', '--out', output]],
];

let failed = null;
try {
  for (const [label, [command, ...args]] of steps) {
    console.log(`\n▶ ${label}`);
    const started = Date.now();
    const result = spawnSync(command, args, { cwd: appRoot, stdio: 'inherit', shell: false });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    if (result.status !== 0) { failed = label; console.error(`✖ ${label} falhou (${seconds} s).`); break; }
    console.log(`✔ ${label} (${seconds} s)`);
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
if (failed) process.exitCode = 1;
else console.log('\nVerificação completa sem falhas.');
