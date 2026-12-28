// Routenplaner: rechnet nur, malt nichts. Laeuft im Handy und in den Tests gleich.
// Alle Orte in Metern um die Mitte der Karte, Hoehen in Metern. "Muehe" ist die Strecke in flachen Metern: bergauf zaehlt mehr.
const ART={track:0,path:1,footway:2,cycleway:3,residential:4,living:5,service:6,klein:7,tertiary:8,secondary:9,primary:10,steps:11,pedestrian:12,bridle:13,rest:14};
//          Feld Pfad Fussw Rad  Wohn Spiel Zuf  klein Kreis Land Bund Trep Fuzo Reit unbek.
const HELL=[1,   1,   1.15, 1.1, 1.9, 1.9,  2,   1.7,  3.5,  6,   9,   4,   3,   1.2, 1.8];
const DUNKEL=[4, 4,   3.5,  3,   1,   1,    1.6, 3,    6,    8,   9,   5,   1.6, 6,   3];   // ausserhalb vom Ort
const DUNKELORT=[2.2,2.2,1.4,1.3,1,   1,    1.5, 1.1,  1.5,  2,   2.6, 4,   1.4, 3,   1.6];
const ORT=1,WALD=2,LAUT=4,STADT=8;
export const muehe=g=>{const x=Math.max(-.22,Math.min(.22,g));return 1+3*x+15*x*x};

const kurs=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]),dreh=(a,b)=>{let d=((b-a)*180/Math.PI)%360;if(d>180)d-=360;else if(d<=-180)d+=360;return d};
// In welche Richtung ein Weg losgeht, ueber die ersten 14 Meter
const richtung=q=>{let j=1;while(j<q.length-1&&Math.hypot(q[j][0]-q[0][0],q[j][1]-q[0][1])<14)j++;return kurs(q[0],q[j])};
export function karte(p){
  if(p?.apexKarte!=1||!Array.isArray(p.wege)||!p.wege.length)throw Error('Das ist keine Apex-Karte');
  const n=p.kreuz.length,X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n),E=[],nb=Array.from({length:n},()=>[]);
  for(const[a,b,art,fest,lage,name,d]of p.wege){const q=[];let x=0,y=0,z=0;for(let i=0;i<d.length;i+=3)q.push([(x+=d[i])/2,(y+=d[i+1])/2,(z+=d[i+2])/2]);
    let len=0,vor=0,rueck=0,hoch=0,runter=0;for(let i=1;i<q.length;i++){const l=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);len+=l}
    // Steigung ueber mindestens 40 Meter mitteln, sonst zaehlen Messfehler als Huegel
    for(let i=0;i<q.length-1;){let j=i+1,l=Math.hypot(q[j][0]-q[i][0],q[j][1]-q[i][1]);while(l<40&&j<q.length-1){j++;l+=Math.hypot(q[j][0]-q[j-1][0],q[j][1]-q[j-1][1])}const h=q[j][2]-q[i][2],g=h/Math.max(l,40);vor+=l*muehe(g);rueck+=l*muehe(-g);h>0?hoch+=h:runter-=h;i=j}
    const e={i:E.length,w:[richtung(q),richtung(q.slice().reverse())+Math.PI],a,b,art,fest,lage,name:p.namen[name]||'',q,len:Math.max(len,.5),m:[Math.max(vor,.5),Math.max(rueck,.5)],hoch:[hoch,runter]};E.push(e);nb[a].push(e);nb[b].push(e);
    [X[a],Y[a],Z[a]]=q[0];[X[b],Y[b],Z[b]]=q.at(-1)}
  return{p,id:p.id,name:p.name,n,X,Y,Z,E,nb,kreuz:p.kreuz,start:[0,0]}}

export const nachXY=(k,lat,lon)=>[(lon-k.p.lon)*k.p.kx,(lat-k.p.lat)*k.p.ky];
export function naechster(k,[x,y],max=400,ok=()=>true){let b=-1,d=max;for(let i=0;i<k.n;i++){const h=Math.hypot(k.X[i]-x,k.Y[i]-y);if(h<d&&k.nb[i].length&&ok(i)){d=h;b=i}}return b}

// Was ein Meter "kostet": schoene Wege wenig, Strassen und Innenstadt viel
function preis(k,dunkel){const c=new Float32Array(k.E.length);for(const e of k.E){let v;if(dunkel){v=(e.lage&ORT?DUNKELORT:DUNKEL)[e.art];if(e.lage&WALD)v+=2;if(e.lage&STADT)v+=.8}
    else{v=HELL[e.art];if(e.lage&ORT&&e.art<4)v*=1.3;if(e.lage&LAUT)v+=1;if(e.lage&STADT)v+=2.2;if(e.fest==3)v*=1.08}c[e.i]=v}return c}
const QUER=[0,30,140]; // Strasse ueberqueren, in Metern Umweg
// Gabelungen und vor allem Abbiegen kosten: lieber lange durchgehende Wege, das spart Ansagen
const los=(e,vor)=>vor?e.w[0]:e.w[1]+Math.PI,an=(e,vor)=>vor?e.w[1]:e.w[0]+Math.PI;
const ecke=(k,u,e,v,f,w)=>{if(k.nb[u].length<3)return 0;const g=Math.abs(dreh(an(e,v),los(f,w)));return 5+(g>38?g>120?95:55:0)};

/* ---------- Wegsuche ---------- */
class Halde{constructor(){this.k=[];this.w=[]}get leer(){return!this.k.length}
  rein(k,w){const K=this.k,W=this.w;let i=K.length;K.push(k);W.push(w);while(i){const p=i-1>>1;if(W[p]<=w)break;K[i]=K[p];W[i]=W[p];i=p}K[i]=k;W[i]=w}
  raus(){const K=this.k,W=this.w,r=K[0],k=K.pop(),w=W.pop(),n=K.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&W[c+1]<W[c])c++;if(W[c]>=w)break;K[i]=K[c];W[i]=W[c];i=c}K[i]=k;W[i]=w}return r}}
// Von s nach z der angenehmste Weg. Schon benutzte Wege (Set) kosten mehr. Ohne z: Baum zu allen Punkten bis zur Grenze.
// Ein Zustand ist ein Weg samt Richtung (2*i, 2*i+1), damit Abbiegen etwas kosten kann.
function suche(k,c,s,z=-1,benutzt=null,grenze=1/0){const D=new Float64Array(k.E.length*2).fill(1/0),V=new Int32Array(k.E.length*2).fill(-1),zu=new Uint8Array(k.E.length*2),P=new Int32Array(k.n).fill(-1),G=new Float64Array(k.n).fill(1/0),h=new Halde,zx=k.X[z],zy=k.Y[z],r=z<0?()=>0:i=>Math.hypot(k.X[i]-zx,k.Y[i]-zy);G[s]=0;
  const weiter=(u,d,vonE,vonV,von)=>{for(const e of k.nb[u]){if(e==vonE)continue;const vor=e.a==u,q=e.i*2+(vor?0:1);if(zu[q])continue;const v=vor?e.b:e.a,w=d+e.len*c[e.i]*(benutzt?.has(e.i)?3.2:1)+QUER[k.kreuz[v]]+(vonE?ecke(k,u,vonE,vonV,e,vor):0);if(w<D[q]){D[q]=w;V[q]=von;h.rein(q,w+r(v))}}};
  weiter(s,0,null,true,-1);while(!h.leer){const q=h.raus();if(zu[q])continue;zu[q]=1;const e=k.E[q>>1],vor=!(q&1),u=vor?e.b:e.a;if(P[u]<0&&u!=s){P[u]=q;G[u]=D[q]}if(u==z||D[q]>grenze)break;weiter(u,D[q],e,vor,q)}
  return{D:G,P,V,s,k}}
function ablauf(b,z){const w=[];if(z==b.s)return w;let q=b.P[z];if(q<0)return null;for(;q>=0;q=b.V[q])w.push([b.k.E[q>>1],!(q&1)]);return w.reverse()} // [Weg, in Zeichenrichtung?]
const ende=([e,vor])=>vor?e.b:e.a,anfang=([e,vor])=>vor?e.a:e.b;
// Stichwege wieder herausnehmen: hin und auf demselben Stueck gleich zurueck
// und kleine Kringel abschneiden, die an einem Zwischenziel entstehen
function ohneStich(w,kringel=0){const r=[];for(const s of w){if(r.length&&r.at(-1)[0]==s[0]&&r.at(-1)[1]!=s[1])r.pop();else r.push(s);if(kringel&&r.length>1){const z=ende(r.at(-1));let l=0,i=r.length-1;for(;i>=0&&(l+=r[i][0].len)<kringel;i--)if(i&&anfang(r[i])==z){r.length=i;break}}}return r}

/* ---------- Eine Strecke beschreiben ---------- */
export function strecke(k,wege,mehr={}){const q=[],S=[],M=[];let s=0,m=0,hoch=0,runter=0;const an=[]; // an[i] = Meter, an denen Weg i beginnt
  for(const[e,vor]of wege){an.push(s);const p=vor?e.q:e.q.slice().reverse(),je=e.m[vor?0:1]/e.len;for(let i=0;i<p.length;i++){if(q.length&&!i)continue;if(q.length){const l=Math.hypot(p[i][0]-q.at(-1)[0],p[i][1]-q.at(-1)[1]);s+=l;m+=l*je}q.push(p[i]);S.push(s);M.push(m)}}
  if(q.length){let t=q[0][2],o=t;for(const[,,z]of q){if(z-t>3){hoch+=z-t;t=o=z}else if(o-z>3){runter+=o-z;t=o=z}else{if(z<t)t=z;if(z>o)o=z}}}
  return{k,wege,q,S,M,an,len:s,muehe:m,hoch,runter,...mehr}}
export function bei(r,s){if(s<=0)return[...r.q[0],0];if(s>=r.len)return[...r.q.at(-1),r.muehe];let a=0,b=r.S.length-1;while(b-a>1){const c=a+b>>1;r.S[c]<=s?a=c:b=c}const t=(s-r.S[a])/((r.S[b]-r.S[a])||1),m=(x,y)=>x+(y-x)*t;return[m(r.q[a][0],r.q[b][0]),m(r.q[a][1],r.q[b][1]),m(r.q[a][2],r.q[b][2]),m(r.M[a],r.M[b])]}
const wegname=e=>e.name||(e.art<2&&e.lage&WALD?'Waldweg':['Feldweg','Pfad','Fußweg','Radweg',,,,,,,,'Treppe',,'Reitweg'][e.art]||'');
// Abzweigungen, die man wirklich ansagen muss
export function abzweige(r){const k=r.k,A=[];for(let i=1;i<r.wege.length;i++){const s=r.an[i],u=anfang(r.wege[i]),p=bei(r,s),rein=kurs(bei(r,s-18),p),raus=kurs(p,bei(r,s+18)),d=dreh(rein,raus),g=Math.abs(d);
    const andere=k.nb[u].filter(e=>e!=r.wege[i][0]&&e!=r.wege[i-1][0]).map(e=>Math.abs(dreh(rein,los(e,e.a==u))));
    const um=r.wege[i][0]==r.wege[i-1][0];if(k.kreuz[u]==2&&!um)A.push({s,quer:1});
    if(!um&&(!andere.length||(g<32&&!andere.some(x=>x<g+18))))continue;
    const wo=um||g>155?'umdrehen':g<18?'geradeaus':(g<48?'leicht ':g>120?'scharf ':'')+(d<0?'links':'rechts');A.push({s,wo,d,name:wegname(r.wege[i][0])==wegname(r.wege[i-1][0])?'':wegname(r.wege[i][0])})}
  // Dicht hintereinander: zusammen ansagen
  const T=[];for(const a of A){const v=T.at(-1);if(!a.quer&&v&&!v.quer&&!v.dann&&a.s-v.s<22&&a.wo!='geradeaus'){if(v.wo=='geradeaus')T[T.length-1]=a;else{v.dann=a.wo;v.name=a.name||v.name}}else if(!(a.quer&&v?.quer&&a.s-v.s<40))T.push(a)}return T}

function bewerte(k,c,r,ziel,dunkel){const mal=new Map;let geld=0,doppelt=0,natur=0,quer=0,treppe=0;const orte=new Set;let selbst=0;r.wege.forEach(([e],i)=>{const u=anfang(r.wege[i]);if(orte.has(u))selbst++;orte.add(u);const x=mal.get(e.i)||0;mal.set(e.i,x+1);if(x)doppelt+=e.len;geld+=e.len*c[e.i];if(!(e.lage&ORT)&&e.art!=8&&e.art!=9&&e.art!=10)natur+=e.len;if(e.art==11)treppe+=e.len;if(i&&k.kreuz[anfang(r.wege[i])]==2)quer++});
  r.doppelt=doppelt/r.len;r.natur=natur/r.len;r.quer=quer;r.guete=geld/r.len;r.fehler=r.muehe/ziel-1;r.ecken=abzweige(r).filter(a=>a.wo&&a.wo!='geradeaus').length;
  return r.guete+selbst*.14+2.4*r.doppelt+quer*.05+Math.max(0,r.ecken/(r.len/1000)-2)*.09+Math.max(0,Math.abs(r.fehler)-.012)*22+(1-r.natur)*(dunkel?0:.9)+treppe/r.len*4}

/* ---------- Runden ---------- */
// ziel = Muehe in flachen Metern. Probiert Runden in alle Richtungen und gibt die besten drei zurueck, die sich wirklich unterscheiden.
export function*runden(k,s,ziel,{dunkel=false,meiden=null}={}){const c=preis(k,dunkel),K=[],nett=i=>k.nb[i].reduce((a,e)=>a+c[e.i],0)/k.nb[i].length,RI=16;let t=0;
  const punkt=(w,r)=>{const x=k.X[s]+Math.sin(w)*r,y=k.Y[s]+Math.cos(w)*r;let b=-1,g=1/0;for(let i=0;i<k.n;i++){const d=Math.hypot(k.X[i]-x,k.Y[i]-y);if(d<420&&k.nb[i].length>1){const v=d/420+nett(i)*.8;if(v<g){g=v;b=i}}}return b};
  for(let n=0;n<RI;n++)for(const oeff of[.45,.85]){const w=n/RI*2*Math.PI;let r=ziel/(oeff<.6?2.9:3.4),bester=null;
      for(let v=0;v<5;v++){const A=punkt(w-oeff,r),B=punkt(w+oeff,r);if(A<0||B<0||A==B||A==s||B==s)break;const be=new Set,W=[];let u=s,ok=1;
        for(const z of[A,B,s]){const l=ablauf(suche(k,c,u,z,be),z);if(!l){ok=0;break}for(const[e]of l)be.add(e.i);W.push(...l);u=z}
        if(!ok)break;const R=strecke(k,ohneStich(W,450),{w,r});if(R.len<400)break;R.note=bewerte(k,c,R,ziel,dunkel);if(!bester||R.note<bester.note)bester=R;if(Math.abs(R.fehler)<.012)break;r*=Math.max(.6,Math.min(1.5,(1/(1+R.fehler))**.9))}
      if(bester&&Math.abs(bester.fehler)<.045)K.push(bester);yield++t/(RI*2)}
  return auswahl(K,meiden)}
const gleich=(a,b)=>{const A=new Set(a.wege.map(w=>w[0].i));let l=0;for(const[e]of b.wege)if(A.has(e.i))l+=e.len;return l/b.len};
function auswahl(K,meiden){for(const r of K)if(meiden?.length)r.note+=.35*Math.max(...meiden.map(m=>{const A=new Set(m);let l=0;for(const[e]of r.wege)if(A.has(e.i))l+=e.len;return l/r.len}));
  K.sort((a,b)=>a.note-b.note);const W=[];for(const r of K){if(W.length&&r.note>W[0].note+1.6)break;if(W.every(x=>gleich(x,r)<.55))W.push(r);if(W.length==3)break}
  // Der dritte Vorschlag geht mehr bergauf, wenn die Gegend das hergibt
  const h1=r=>r.hoch/r.len*1000;if(W.length>1){const m=Math.max(...W.slice(0,2).map(h1)),b=K.find(r=>r.note<W[0].note+1.5&&h1(r)>Math.max(m*1.3,m+5)&&W.slice(0,2).every(x=>gleich(x,r)<.6));if(b)W[2]=b}
  const h=W.map(h1),a=Math.min(...h),b=Math.max(...h);W.forEach((r,i)=>r.typ=h[i]<8?'flach':b-a>6&&h[i]==b?'mit Bergen':h[i]>22?'hügelig':'leicht wellig');return W}

/* ---------- Sprints ---------- */
// Lange gerade Wege ohne Strassen, ohne grosse Steigung
export function geraden(k,dunkel=false){const c=preis(k,dunkel),gut=e=>(dunkel?e.lage&ORT&&c[e.i]<1.7:c[e.i]<=(e.art==7?1.7:1.6)&&!(e.lage&STADT))&&e.art!=11&&e.fest!=3&&Math.abs(e.q.at(-1)[2]-e.q[0][2])/Math.max(e.len,60)<.032;
  const L=[],da=new Set;for(const e0 of k.E){if(da.has(e0.i)||e0.len<60||!gut(e0))continue;let w=[[e0,true]];const drin=new Set([e0.i]);
    for(const seite of[0,1]){for(;;){const[e,vor]=seite?w[0]:w.at(-1),u=seite?(vor?e.a:e.b):(vor?e.b:e.a);if(k.kreuz[u])break;const q=(seite?!vor:vor)?e.q:e.q.slice().reverse(),R=kurs(q[Math.max(0,q.length-3)],q.at(-1));let b=null,g=28;
        for(const f of k.nb[u]){if(drin.has(f.i)||!gut(f))continue;const p=f.a==u?f.q:f.q.slice().reverse(),d=Math.abs(dreh(R,kurs(p[0],p[Math.min(2,p.length-1)])));if(d<g){g=d;b=f}}
        if(!b)break;drin.add(b.i);const v=b.a==u;seite?w.unshift([b,!v]):w.push([b,v]);if(w.reduce((a,x)=>a+x[0].len,0)>3200)break}}
    for(const i of drin)da.add(i);const r=strecke(k,w);if(r.len<420)continue;let krumm=0;for(let s=50;s<r.len-50;s+=50)krumm+=Math.abs(dreh(kurs(bei(r,s-50),bei(r,s)),kurs(bei(r,s),bei(r,s+50))));r.krumm=krumm/(r.len/1000);r.steil=Math.abs(r.muehe/r.len-1);if(r.krumm<230)L.push(r)}
  return L}
// Ein Stueck eines Weges als eigener Weg, damit man mitten auf der Geraden umdrehen kann
function stueck([e,vor],l){const q=vor?e.q:e.q.slice().reverse(),p=[q[0]];let s=0;for(let i=1;i<q.length;i++){const d=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);if(s+d>=l){const t=(l-s)/d;p.push(q[i].map((x,j)=>q[i-1][j]+(x-q[i-1][j])*t));break}p.push(q[i]);s+=d}
  const a=l/e.len;return[{...e,q:vor?p:p.slice().reverse(),len:l,m:e.m.map(x=>x*a),teil:[l,vor]},vor]}
// Alles in Muehe-Metern. Einlaufen fuehrt an den Anfang der Geraden, dort die Sprints am Stueck oder hin und zurueck, Auslaufen heim.
export function sprintrunden(k,s,{ein,einMax,sprint,aus},{dunkel=false,meiden=null}={}){const c=preis(k,dunkel),K=[],heim=suche(k,c,s,-1,null,16000),um=w=>w.slice().reverse().map(([e,v])=>[e,!v]);
  const teil=(W,l)=>{const w=[];let x=0;for(const y of W){const r=l-x;if(r<y[0].len-15){if(r>15)w.push(stueck(y,r));return w}w.push(y);x+=y[0].len}return w};
  // Einsteigen darf man an jeder Stelle der Geraden, von der aus noch genug uebrig ist. Erst grob ordnen, dann nur die besten ausrechnen.
  const grob=[];for(const g of geraden(k,dunkel))for(const R of[g.wege,um(g.wege)])for(let i=0,rest=g.len;i<R.length&&rest>=sprint/4;rest-=R[i++][0].len){const hin=ablauf(heim,anfang(R[i]));if(!hin)continue;const H=strecke(k,hin);if(H.muehe<ein*.75||H.muehe>einMax*1.15||hin.at(-1)?.[0]==R[i][0])continue;
    const W=R.slice(i),n=rest>=sprint/2-20?1:2,malus=n>1?.7:.12;grob.push({g,W,hin,H,rest,n,v:malus+Math.max(0,ein-H.muehe,H.muehe-einMax)/ein*2.2+g.krumm/260+g.steil*7+heim.D[anfang(R[i])]/H.len})}
  grob.sort((a,b)=>a.v-b.v);const je=new Map;
  for(const{g,W,hin,H,rest,n}of grob){const x=je.get(g)||0;if(x>3||K.length>44)continue;je.set(g,x+1);const h=teil(W,sprint/2/n),plan=[[Array.from({length:n},()=>[...h,...um(h)]).flat(),n>1?'zweimal hin und zurück':'hin und zurück',n>1?.7:.12]];
      if(rest>=sprint*.97){const w=[];let x=0;for(const y of W){if(x>=sprint)break;w.push(y);x+=y[0].len}plan.push([w,'am Stück',0])}
      for(const[S,wie,malus]of plan){const z=ende(S.at(-1)),zurueck=ablauf(suche(k,c,z,s,new Set(hin.map(x=>x[0].i))),s);if(!zurueck)continue;
        const r=strecke(k,[...hin,...S,...zurueck],{sprint:[H.len,H.len+sprint],gerade:g,wie,linie:W});r.einlaufen=H.muehe;r.auslaufen=r.muehe-H.muehe-sprint;
        r.guete=r.wege.reduce((a,[e])=>a+e.len*c[e.i],0)/r.len;r.natur=r.wege.reduce((a,[e])=>a+(e.lage&ORT?0:e.len),0)/r.len;r.ecken=abzweige(r).filter(a=>a.wo&&a.wo!='geradeaus').length;
        r.note=r.guete+(1-r.natur)*(dunkel?0:.9)+malus+(Math.max(0,ein-H.muehe,H.muehe-einMax)/ein+Math.max(0,Math.abs(r.auslaufen-aus)/aus-.15)*.6)*2.2+g.krumm/260+g.steil*7+(g.wege.some(([e])=>!e.fest)?.1:0)+r.ecken*.02;K.push(r)}}
  const W=auswahl(K,meiden);W.forEach(r=>r.typ=r.gerade.steil<.025?'Gerade, flach':'Gerade, fast flach');return W}

/* ---------- Unterwegs neu planen ---------- */
// Die Stelle auf dem naechsten Weg, samt Rest dieses Weges in Laufrichtung (blick = Kurs oder null) als Anfang einer neuen Strecke
export function stelle(k,[x,y],blick=null,max=160){let b=null,g=max;for(const e of k.E){const q=e.q;for(let i=1;i<q.length;i++){const ax=q[i-1][0],ay=q[i-1][1],dx=q[i][0]-ax,dy=q[i][1]-ay;if(Math.abs(ax-x)>max+Math.abs(dx)||Math.abs(ay-y)>max+Math.abs(dy))continue;const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(ax+dx*t-x,ay+dy*t-y);if(d<g){g=d;b={e,i,p:q[i-1].map((v,j)=>v+(q[i][j]-v)*t),k:Math.atan2(dx,dy)}}}}
  if(!b)return null;const vor=blick==null||Math.abs(dreh(b.k,blick))<=90,rest=vor?b.e.q.slice(b.i):b.e.q.slice(0,b.i).reverse(),knoten=vor?b.e.b:b.e.a;return{knoten,d:g,weg:anfahrt([b.p,...rest],knoten,b.e.i)}}
// Ein Weg, den es in der Karte so nicht gibt: vom jetzigen Ort bis zum naechsten Knoten
const anfahrt=(q,b,von)=>{let len=.5,m=.5;for(let i=1;i<q.length;i++){const l=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);len+=l;m+=l*muehe((q[i][2]-q[i-1][2])/Math.max(l,40))}const w=richtung(q);return[{i:-1,von,a:-1,b,art:14,fest:0,lage:0,name:'',q,len,m:[m,m],hoch:[0,0],w:[w,richtung(q.slice().reverse())+Math.PI]},true]};
// So heim, dass die uebrige Muehe passt. Mit alt/ab: man ist noch auf der alten Strecke und bleibt ihr so weit wie moeglich treu.
// Mit weg (aus stelle): man ist daneben, alte Strecke wieder aufnehmen oder neue Schleife.
export function umplanen(k,heim,rest,{dunkel=false,alt=null,ab=0,weg=null}={}){const c=preis(k,dunkel),H=suche(k,c,heim),W=[],probe=(w,malus)=>{const r=strecke(k,ohneStich(w));if(r.len<5||!r.wege.length)return;const da=new Set;let geld=0,dop=0;for(const[e]of r.wege){geld+=e.len*(e.i<0?1:c[e.i]);if(da.has(e.i))dop+=e.len;da.add(e.i)}r.note=Math.abs(r.muehe-rest)/60+(geld+2.4*dop)/r.len+malus;W.push(r);return r};
  const rueck=i=>{const w=i==heim?[]:ablauf(H,i);return w&&w.reverse().map(([e,v])=>[e,!v])},i0=alt?alt.an.findIndex(s=>s>ab+5):-1;let p,vorn=[];
  if(weg){p=weg[0].b;vorn=[weg]}else if(i0>=0){p=anfang(alt.wege[i0]);const q=[];for(let s=ab;s<alt.an[i0];s+=12)q.push(bei(alt,s).slice(0,3));q.push(bei(alt,alt.an[i0]).slice(0,3));vorn=[anfahrt(q.length>1?q:[q[0],q[0]],p,alt.wege[i0-1]?.[0].i)];for(let j=i0;j<=alt.wege.length;j++){const h=rueck(j<alt.wege.length?anfang(alt.wege[j]):heim);if(h)probe([...vorn,...alt.wege.slice(i0,j),...h],0)}}else return null;
  const A=suche(k,c,p,-1,weg?null:new Set([vorn[0][0].von]),rest*4+2000);
  if(weg&&i0>=0)for(let j=i0;j<alt.wege.length;j++){const a=ablauf(A,anfang(alt.wege[j]));if(a){const l=a.reduce((s,[e])=>s+e.len,0);if(l<900)probe([...vorn,...a,...alt.wege.slice(j)],l/700)}}
  // Grob vorsortieren: Luftlinie hin und zurueck in der Naehe des Ziels
  const luft=i=>Math.hypot(k.X[i]-k.X[p],k.Y[i]-k.Y[p])+Math.hypot(k.X[i]-k.X[heim],k.Y[i]-k.Y[heim]),F=[];for(let i=0;i<k.n;i++)if(isFinite(A.D[i])&&isFinite(H.D[i])&&k.nb[i].length>2&&luft(i)<rest)F.push([Math.abs(luft(i)*1.3-rest),i]);
  F.sort((a,b)=>a[0]-b[0]);for(const[,i]of F.slice(0,240)){const a=ablauf(A,i),h=rueck(i);if(a&&h)probe([...vorn,...a,...h],.8)}const d=rueck(p);if(d)probe([...vorn,...d],.4);W.sort((a,b)=>a.note-b.note);
  // Passt nichts gut: in jede Richtung eine Schleife, zurueck auf anderen Wegen
  if(!W.length||Math.abs(W[0].muehe-rest)>150){for(let n=0;n<12;n++){const S=F.filter(([,i])=>Math.floor((Math.atan2(k.X[i]-k.X[p],k.Y[i]-k.Y[p])/Math.PI+1)*5.999)==n);for(let v=0,f=1.3;v<3&&S.length;v++){let i=-1,g=1/0;for(const[,j]of S){const x=Math.abs(luft(j)*f-rest);if(x<g){g=x;i=j}}
      const a=ablauf(A,i),h=a&&ablauf(suche(k,c,i,heim,new Set([...vorn,...a].map(([e])=>e.i))),heim),r=h&&probe([...vorn,...a,...h],.4);if(!r||Math.abs(r.muehe-rest)<90)break;f*=r.muehe/rest}}
    W.sort((a,b)=>a.note-b.note)}
  return W[0]||null}
// Vor den Sprints vom Weg abgekommen: neu zur Geraden, der Rest bleibt
export function zurGeraden(k,r,weg,dunkel){const i=r.an.findIndex(s=>s>=r.sprint[0]-1);if(i<0)return null;const a=ablauf(suche(k,preis(k,dunkel),weg[0].b,anfang(r.wege[i])),anfang(r.wege[i]));if(!a)return null;const v=[weg,...a],l=strecke(k,v).len;return strecke(k,[...v,...r.wege.slice(i)],{sprint:[l,l+r.sprint[1]-r.sprint[0]],wie:r.wie,linie:r.linie,gerade:r.gerade})}

/* ---------- Merken ---------- */
// Kurz genug fuer den Speicher: je Weg die Nummer, die Richtung und bei Teilstuecken die Laenge
export const packe=w=>w.map(([e,v])=>e.i<0?[-1,e.b,e.von,...e.q.flatMap(p=>p.map(x=>Math.round(x*2)))]:e.teil?[e.i,+v,Math.round(e.teil[0]*10),+e.teil[1]]:[e.i,+v]);
export function entpacke(k,L){const da=new Map;return L.map(x=>{if(x[0]<0){const q=[];for(let i=3;i<x.length;i+=3)q.push(x.slice(i,i+3).map(v=>v/2));return anfahrt(q,x[1],x[2])}const e=k.E[x[0]];if(!e)throw Error('Strecke passt nicht zur Karte');if(x.length<3)return[e,!!x[1]];const s=x[0]+','+x[2]+','+x[3];if(!da.has(s))da.set(s,stueck([e,!!x[3]],x[2]/10)[0]);return[da.get(s),!!x[1]]})}

/* ---------- Tageslicht ---------- */
// Ende der hellen Daemmerung (Sonne 4 Grad unter dem Horizont) in ms, auf ein paar Minuten genau
export function licht(lat,lon,t=Date.now()){const r=Math.PI/180,d=Math.floor(t/864e5-lon/360)+.5,n=d-10957.5+.0008-lon/360,M=(357.5291+.98560028*n)%360*r,C=1.9148*Math.sin(M)+.02*Math.sin(2*M),l=(M/r+C+282.9372)*r,T=n+.0053*Math.sin(M)-.0069*Math.sin(2*l),dk=Math.asin(Math.sin(l)*Math.sin(23.44*r)),w=h=>{const x=(Math.sin(h*r)-Math.sin(lat*r)*Math.sin(dk))/(Math.cos(lat*r)*Math.cos(dk));return x>=1?0:x<=-1?180:Math.acos(x)/r};const ms=j=>(j+10957.5)*864e5;return{auf:ms(T-w(-4)/360),unter:ms(T+w(-4)/360)}}
