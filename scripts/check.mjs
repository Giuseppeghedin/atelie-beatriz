import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const js=['core.js','app.js','workspace.js','tour-steps.js','tour.js','backend.cjs','server.cjs','worker.mjs'];
for(const name of js){const result=spawnSync(process.execPath,['--check',path.join(root,name)],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}
const html=await fs.readFile(path.join(root,'index.html'),'utf8');
for(const [,name]of html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|svg))"/g))await fs.access(path.join(root,name));
console.log('Sintaxe e referências da interface verificadas.');
