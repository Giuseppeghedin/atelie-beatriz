import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
await fs.mkdir(out, { recursive: true });
for (const name of ['index.html', 'style.css', 'core.js', 'app.js']) {
  await fs.copyFile(path.join(root, name), path.join(out, name));
}
const revision = process.env.CF_PAGES_COMMIT_SHA || process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || 'local';
if (!/^(?:[a-f\d]{7,64}|local)$/i.test(revision)) throw new Error('Identificador de versão inválido.');
await fs.writeFile(path.join(out, 'healthz'), `ok ${revision}\n`);
console.log('Arquivos estáticos e verificação de versão preparados em dist/.');
