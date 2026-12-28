// Selbsttest fuer Planer und Begleiter auf einer erfundenen Karte (Gitter mit Huegel). Aufruf: node tools/strecke.test.mjs
import assert from 'node:assert/strict';
import * as R from '../src/strecke.js';import {Begleiter,sprintMeter} from '../src/begleiter.js';
const N=31,A=180,wege=[],kreuz=Array(N*N).fill(0),id=(i,j)=>i*N+j,hoehe=(x,y)=>40*Math.exp(-((x-1200)**2+(y-900)**2)/8e5);
const ort=(i,j)=>[(i-15)*A,(j-15)*A];
for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(const[a,b]of[[1,0],[0,1]]){if(i+a>=N||j+b>=N)continue;const p=ort(i,j),q=ort(i+a,j+b),z=x=>Math.round(hoehe(...x)*2),stadt=Math.abs(i-15)<4&&Math.abs(j-15)<4;
  wege.push([id(i,j),id(i+a,j+b),stadt?4:0,1,stadt?1:0,b?i:N+j,[p[0]*2,p[1]*2,z(p),(q[0]-p[0])*2,(q[1]-p[1])*2,z(q)-z(p)]])}
const k=R.karte({apexKarte:1,id:'test',name:'Test',lat:0,lon:0,kx:111320,ky:110574,r:2700,namen:Array.from({length:2*N},(_,i)=>`Weg ${i}`),kreuz,wege}),s=R.naechster(k,[0,0]),T=.4;
const planen=(min,o={})=>{const g=R.runden(k,s,min*60/T,o);let x;while(!(x=g.next()).done);return x.value};
for(const min of[20,40]){const W=planen(min);assert(W.length,'Vorschlaege');for(const r of W){assert(Math.abs(r.muehe*T/60-min)<2,`${min} Min: ${(r.muehe*T/60).toFixed(1)}`);assert.equal(r.wege[0][1]?r.wege[0][0].a:r.wege[0][0].b,s);assert(Math.hypot(r.q.at(-1)[0],r.q.at(-1)[1])<1,'endet zu Hause')}}
// Lauf: jede Sekunde ein Ort. knick = Sekunde, ab der man an der naechsten Kreuzung falsch laeuft
function lauf(r,{knick=0,neustart=0,min=40}={}){let b=new Begleiter(k,r,{T,ziel:min*60,heim:s}),d=0,irr=null,t=0,plan=b.neuNr;const sagt=[];for(;t<6000&&!b.da;t++){const m=1/T;let p;
    if(irr){irr.d+=m;p=R.bei(irr.r,irr.d)}else{const v=d;d+=m;p=R.bei(b.r,d);if(knick&&t>knick){const i=b.r.an.findIndex(x=>x>v&&x<=d);if(i>0){const[e0,w0]=b.r.wege[i-1],u=w0?e0.b:e0.a,f=k.nb[u].find(e=>e!=e0&&e!=b.r.wege[i][0]);irr={r:R.strecke(k,[[f,f.a==u]]),d:0};knick=0}}}
    b.ort([p[0]+(t%3-1)*2,p[1]+(t%5-2)],6,t,t);b.takt(t,t);sagt.push(...b.hole().map(x=>x.text));
    if(b.neuNr!=plan){plan=b.neuNr;irr=null;let g=1e9;for(let x=0;x<300;x+=2){const q=R.bei(b.r,x),l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<g){g=l;d=x}}}
    if(t==neustart){b=Begleiter.aus(k,JSON.parse(JSON.stringify(b.stand())),()=>'');plan=b.neuNr}}
  return{b,t,sagt}}
const r=planen(40)[0];
for(const o of[{},{knick:500},{neustart:900}]){const x=lauf(r,o);assert(x.b.da,'kommt an '+JSON.stringify(o));assert(Math.abs(x.t/60-40)<4,`Zeit ${x.t/60}`);const da=x.sagt.join('|');assert.match(da,/Jetzt (links|rechts)/);assert.match(da,/Geschafft/);assert.equal(/Neue Strecke/.test(da),!!o.knick)}
// Kuerzer, laenger, heim
{const b=new Begleiter(k,r,{T,ziel:2400,heim:s});b.s=b.weit=b.getan=1500;const L=b.rest;assert(b.aendern(5,600)&&b.rest>L+300);const M=b.rest;assert(b.aendern(-5,600)&&b.rest<M-300);assert(b.aendern(null,600)&&b.rest<M)}
// Sprints: genug gerade Meter, Einlaufen passt
{const ph=[['Einlaufen',600],...Array.from({length:6},(_,i)=>[['Schnell',25,`Runde ${i+1} von 6`],['Gehen',150,'']]).flat(),['Auslaufen',300]],W=R.sprintrunden(k,s,{ein:600/T,einMax:780/T,sprint:sprintMeter(ph),aus:300/T});assert(W.length);for(const r of W){assert(r.einlaufen*T/60>7&&r.einlaufen*T/60<15);assert(r.sprint[1]-r.sprint[0]>=sprintMeter(ph)*.95)}}
assert.throws(()=>R.karte({}));console.log('Strecke ok');
