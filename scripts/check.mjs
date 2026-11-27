import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const name of ['core.js', 'app.js']) {
  new vm.Script(await fs.readFile(path.join(root, name), 'utf8'), { filename: name });
}
const html = await fs.readFile(path.join(root, 'index.html'), 'utf8');
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  if (/^(?:https?:|data:)/.test(match[1])) continue;
  await fs.access(path.join(root, match[1]));
}
console.log('OK: sintaxe JavaScript e arquivos referenciados pelo HTML.');
