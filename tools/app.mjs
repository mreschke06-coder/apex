// Baut docs/app.js und gibt dem Offline-Speicher eine neue Nummer, sobald sich irgendeine Datei geaendert hat.
// Aufruf: node tools/app.mjs            oeffentliche Fassung nach docs/
//         node tools/app.mjs ziel.js form.json   private Fassung mit eigenen Werten (STARTFORM, MODELL)
import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import fs from 'node:fs';import path from 'node:path';
const {build}=createRequire(import.meta.url)('esbuild'),R=path.resolve(import.meta.dirname,'..'),[,,ziel,form]=process.argv;
await build({entryPoints:[R+'/src/app.js'],bundle:true,format:'esm',minify:true,target:'es2022',outfile:ziel||R+'/docs/app.js',logLevel:'warning',nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),define:form?Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(form,'utf8'))).map(([k,v])=>[k,JSON.stringify(v)])):{}});
if(!ziel){const A=R+'/docs',h=createHash('sha256'),alle=fs.readdirSync(A,{recursive:true}).map(String).filter(f=>fs.statSync(A+'/'+f).isFile()&&f!='sw.js'&&f!='.nojekyll'&&!f.startsWith('kalender')).sort();for(const f of alle)h.update(f).update(fs.readFileSync(A+'/'+f));
  const s=fs.readFileSync(A+'/sw.js','utf8'),n='stetig-'+h.digest('hex').slice(0,10);fs.writeFileSync(A+'/sw.js',s.replace(/N='stetig-\w+'/,`N='${n}'`));
  const liste=[...s.matchAll(/'([\w/.-]+\.\w+)'/g)].map(m=>m[1]).concat([...(/\.\.\.\[([^\]]+)\]/.exec(s)?.[1]||'').matchAll(/'(\w+)'/g)].map(m=>`bilder/${m[1]}.webp`)),fehlt=alle.filter(f=>!liste.includes(f)&&f!='lizenzen.txt'),zuviel=liste.filter(f=>!alle.includes(f));console.log(n,alle.length+' Dateien',fehlt.length||zuviel.length?`Liste passt nicht: fehlt ${fehlt}, zu viel ${zuviel}`:'Liste vollstaendig')}
