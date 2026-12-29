// Prueft im echten Browser, dass die Figur beim Start und im Training wirklich gezeichnet wird und sich bewegt.
// Aufruf: NODE_PATH=<Ordner mit playwright> node tools/start.test.mjs [Ordner der App]
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert';
const {chromium}=createRequire(import.meta.url)('playwright'),A=path.resolve(process.argv[2]||import.meta.dirname+'/../docs'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const s=http.createServer((q,r)=>{const p=path.join(A,q.url.split('?')[0]=='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(p)){r.statusCode=404;return r.end()}r.setHeader('content-type',T[path.extname(p)]||'application/octet-stream');r.end(fs.readFileSync(p))});await new Promise(r=>s.listen(0,r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const p=await(await b.newContext({viewport:{width:393,height:760},timezoneId:'Europe/Berlin',serviceWorkers:'block'})).newPage(),fehler=[];p.on('pageerror',e=>fehler.push(e.message));
  await p.addInitScript(()=>{window.bilder=0;const o=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>o(t=>{f(t);const c=document.querySelector('#buehne');if(!c?.width)return;window.bilder++;if(window.bilder%5)return;const d=document.createElement('canvas');d.width=d.height=40;const x=d.getContext('2d');x.drawImage(c,0,0,40,40);window.hell=x.getImageData(0,0,40,40).data.reduce((a,v,i)=>i%4==3?a:Math.max(a,v),0)})});
  const lebt=async wo=>{const n=await p.evaluate(()=>{window.hell=0;return window.bilder});await p.waitForFunction(n=>window.bilder>n+6&&window.hell>120,n,{timeout:25000}).catch(async()=>assert.fail(`${wo}: Figur steht oder fehlt, ${JSON.stringify(await p.evaluate(()=>({bilder,hell:window.hell})))}`));console.log('ok',wo)};
  await p.clock.setSystemTime(new Date('2027-01-14T17:00:00+01:00'));await p.goto(`http://localhost:${s.address().port}/`);await p.waitForFunction(()=>document.body.classList.contains('da'),null,{timeout:30000});
  await lebt('Startseite');await p.getByRole('button',{name:'Training starten'}).first().click();await lebt('Training');assert.deepEqual(fehler,[])}
finally{await b.close();s.close()}
