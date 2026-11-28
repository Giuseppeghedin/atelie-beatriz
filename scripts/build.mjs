import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'dist');
const assets=['index.html','style.css','brand.css','brand.svg','core.js','app.js','workspace.js','tour-steps.js','tour.js','tour.css'];
await fs.mkdir(out,{recursive:true});
// Dist is a public allowlist. Stop if an unexpected existing asset is present.
for(const name of await fs.readdir(out))if(![...assets,'healthz'].includes(name))throw Error('Arquivo inesperado em dist: '+name);
for(const name of assets)await fs.copyFile(path.join(root,name),path.join(out,name));
const revision=process.env.WORKERS_CI_COMMIT_SHA||process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||'local';
if(!/^(?:[a-f\d]{7,64}|local)$/i.test(revision))throw Error('Identificador de versão inválido.');
await fs.writeFile(path.join(out,'healthz'),'ok '+revision+'\n');
console.log('Assets públicos preparados. Dados, contas e código do servidor ficam fora de dist/.');
