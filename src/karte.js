// Malt die Karte aus dem Kartenpaket auf ein Canvas. Kein Kartendienst, kein Netz: niemand erfaehrt, wo man laeuft.
const F={feld:'#f1ede4',ort:'#e4ddd1',wald:'#cbd6bb',gruen:'#dae2c9',see:'#b4cbd4',rand:'#cfc3b1',strasse:'#fffdf9',weg:'#b3946a',pfad:'#a5855c',schrift:'#5d554b',spur:'#ee6236',vorbei:'#a49a8d',sprint:'#1f1c19',ich:'#1f6fd6'};
const SCHRIFT='-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI",sans-serif';
const zahlen=(d,n=2)=>{const q=[];let x=0,y=0;for(let i=0;i+1<d.length;i+=n)q.push([(x+=d[i])/2,(y+=d[i+1])/2]);return q};
const ring=(p,q)=>{q.forEach((c,i)=>i?p.lineTo(c[0],-c[1]):p.moveTo(c[0],-c[1]))};
// Einmal je Karte: Flaechen als ganze Pfade, Wege in Kacheln, damit nur gemalt wird, was man sieht
const KACHEL=1200,vorrat=new WeakMap;
function bilder(k){if(vorrat.has(k))return vorrat.get(k);const b={flaechen:{},fluss:[new Path2D,new Path2D],kacheln:new Map,namen:[]};
  for(const[t,L]of Object.entries(k.p.flaechen)){const p=b.flaechen[t]=new Path2D;for(const g of L)for(const r of g){ring(p,zahlen(r));p.closePath()}}
  for(const d of k.p.fluss)ring(b.fluss[d.at(-1)],zahlen(d.slice(0,-1)));
  const lang=new Map;for(const e of k.E){const m=e.q[e.q.length>>1],key=Math.floor(m[0]/KACHEL)+','+Math.floor(m[1]/KACHEL),s=[10,9].includes(e.art)?'gross':e.art==8?'mittel':[4,5,7,12].includes(e.art)?'klein':e.art==6?'zufahrt':[0,3,13].includes(e.art)?'weg':'pfad';let z=b.kacheln.get(key);if(!z)b.kacheln.set(key,z={});ring(z[s]??=new Path2D,e.q);
    if(e.name){const v=lang.get(e.name);if(!v||v.len<e.len)lang.set(e.name,e)}}
  b.namen=[...lang.values()].sort((a,c)=>(c.art>7&&c.art<11)-(a.art>7&&a.art<11)||c.len-a.len);vorrat.set(k,b);return b}

export function kartenbild(cv,k,{fest=false,beruehrt}={}){const g=cv.getContext('2d'),B=bilder(k),z={x:0,y:0,m:.1,W:0,H:0,d:1};let r=null,wo=null,weit=0,angefragt=0,spur=null;
  const groesse=()=>{const c=cv.getBoundingClientRect();z.d=Math.min(3,window.devicePixelRatio||1);z.W=c.width;z.H=c.height;const w=Math.round(c.width*z.d),h=Math.round(c.height*z.d);if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}};
  const px=(x,y)=>[z.W/2+(x-z.x)*z.m,z.H/2-(y-z.y)*z.m];
  const male=()=>{angefragt=0;groesse();if(!z.W)return;const m=z.m,strich=(p,f,w,dash)=>{g.strokeStyle=f;g.lineWidth=w/m;g.setLineDash(dash?dash.map(x=>x/m):[]);g.stroke(p)};
    g.setTransform(z.d,0,0,z.d,0,0);g.fillStyle=F.feld;g.fillRect(0,0,z.W,z.H);g.setTransform(z.d*m,0,0,z.d*m,z.d*(z.W/2-z.x*m),z.d*(z.H/2+z.y*m));g.lineJoin=g.lineCap='round';
    for(const t of['ort','gruen','wald','see']){g.fillStyle=F[t];g.fill(B.flaechen[t],'evenodd')}
    if(m>.12)strich(B.fluss[0],F.see,1.2);strich(B.fluss[1],F.see,Math.max(2,9*m));
    const x0=Math.floor((z.x-z.W/2/m)/KACHEL)-1,x1=Math.floor((z.x+z.W/2/m)/KACHEL)+1,y0=Math.floor((z.y-z.H/2/m)/KACHEL)-1,y1=Math.floor((z.y+z.H/2/m)/KACHEL)+1,K=[];for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){const c=B.kacheln.get(i+','+j);if(c)K.push(c)}
    const w=Math.max(.55,Math.min(3.2,m*7)),L=(s,f,b,d)=>{for(const c of K)if(c[s])strich(c[s],f,b,d)};
    if(m>.2)L('zufahrt',F.strasse,w*1.1);if(m>.09)L('pfad',F.pfad,Math.max(.6,w*.5),[w*1.1,w*1.3]);L('weg',F.weg,Math.max(.6,w*.62));
    if(m>.13)L('klein',F.rand,w*2.3+1.2);L('mittel',F.rand,w*2.6+1.4);L('gross',F.rand,w*3.2+1.6);L('klein',F.strasse,w*2.1);L('mittel',F.strasse,w*2.5);L('gross',F.strasse,w*3.1);
    g.setTransform(z.d,0,0,z.d,0,0);g.setLineDash([]);
    const belegt=[],frei=(x,y,b,h)=>{const q=[x-b/2-4,y-h,x+b/2+4,y+h];if(belegt.some(o=>q[0]<o[2]&&q[2]>o[0]&&q[1]<o[3]&&q[3]>o[1]))return false;belegt.push(q);return true};
    const text=(t,x,y,s,dick=600,f=F.schrift)=>{if(x<0||y<0||x>z.W||y>z.H)return;g.font=`${dick} ${s}px ${SCHRIFT}`;if(!frei(x,y,g.measureText(t).width,s*.7))return;g.textAlign='center';g.textBaseline='middle';g.lineWidth=3;g.strokeStyle='rgba(246,243,236,.92)';g.strokeText(t,x,y);g.fillStyle=f;g.fillText(t,x,y)};
    if(r){const zeichne=(a,b,f,br)=>{g.beginPath();let an=0;for(let i=0;i<r.q.length;i++){if(r.S[i]<a||r.S[i]>b)continue;const[x,y]=px(r.q[i][0],r.q[i][1]);an++?g.lineTo(x,y):g.moveTo(x,y)}if(!an)return;g.strokeStyle=f;g.lineWidth=br;g.stroke()},s=Math.max(3.4,Math.min(6.5,3+m*9));
      zeichne(0,r.len,'rgba(255,255,255,.95)',s+4);zeichne(0,r.len,F.spur,s);if(r.sprint){zeichne(r.sprint[0]-1,r.sprint[1]+1,F.sprint,s+1);const t=r.sprint,q=r.gerade;zeichne(t[0],t[1],F.sprint,s+1);const mi=q.q[q.q.length>>1];text('Sprints',...px(mi[0],mi[1]).map((v,i)=>i?v-17:v),13,700,F.sprint)}
      if(weit>5)zeichne(0,weit,F.vorbei,s);
      // Pfeile in Laufrichtung
      const ab=Math.max(90,84/m);g.strokeStyle='#fff';g.lineWidth=1.7;for(let a=ab*.6,i=1;a<r.len-ab*.3;a+=ab){if(r.sprint&&a>r.sprint[0]&&a<r.sprint[1]&&r.wie!='am Stück')continue;while(i<r.S.length-1&&r.S[i]<a)i++;const[p,q]=[r.q[i-1],r.q[i]],t=(a-r.S[i-1])/((r.S[i]-r.S[i-1])||1),[x,y]=px(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t),w=Math.atan2(-(q[1]-p[1]),q[0]-p[0]);g.save();g.translate(x,y);g.rotate(w);g.beginPath();g.moveTo(-1.6,-2.6);g.lineTo(1.5,0);g.lineTo(-1.6,2.6);g.stroke();g.restore()}
      const[sx,sy]=px(r.q[0][0],r.q[0][1]);g.beginPath();g.arc(sx,sy,7,0,7);g.fillStyle='#fff';g.fill();g.beginPath();g.arc(sx,sy,4.2,0,7);g.fillStyle=F.sprint;g.fill()}
    if(spur?.length>1){g.beginPath();spur.forEach((p,i)=>{const[x,y]=px(p[0],p[1]);i?g.lineTo(x,y):g.moveTo(x,y)});g.strokeStyle=F.ich;g.lineWidth=3;g.stroke()}
    for(const[x,y,t,n]of k.p.orte)if(t<2||m>.09){const p=px(x,y);text(n,...p,t==0?16:t==1?14:12.5,t<2?700:600)}
    if(m>.1&&!fest)for(const[x,y,n]of k.p.gipfel)text('▲ '+n,...px(x,y),12,600,'#7a6243');
    if(m>.24)for(const e of B.namen){if(e.len*m<46)continue;const c=e.q[e.q.length>>1];text(e.name,...px(c[0],c[1]),12,500);if(belegt.length>46)break}
    if(wo){const[x,y]=px(wo.x,wo.y);if(wo.genau*m>12){g.beginPath();g.arc(x,y,wo.genau*m,0,7);g.fillStyle='rgba(31,111,214,.13)';g.fill()}
      if(wo.kurs!=null){g.save();g.translate(x,y);g.rotate(wo.kurs);const v=g.createLinearGradient(0,-34,0,0);v.addColorStop(0,'rgba(31,111,214,0)');v.addColorStop(1,'rgba(31,111,214,.5)');g.fillStyle=v;g.beginPath();g.moveTo(0,0);g.lineTo(-17,-34);g.lineTo(17,-34);g.fill();g.restore()}
      g.beginPath();g.arc(x,y,11,0,7);g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=7;g.fill();g.shadowBlur=0;g.beginPath();g.arc(x,y,7.6,0,7);g.fillStyle=F.ich;g.fill()}};
  const neu=()=>{angefragt||=requestAnimationFrame(male)};
  const api={neu,z,px,strecke(x,passend=1){r=x;weit=0;if(passend&&r)api.passend();neu()},passend(rand=26,oben=0,unten=0){groesse();if(!z.W||!r)return;const X=r.q.map(p=>p[0]),Y=r.q.map(p=>p[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y);z.m=Math.min(1,(z.W-2*rand)/(b-a||1),(z.H-2*rand-oben-unten)/(d-c||1));z.x=(a+b)/2;z.y=(c+d)/2+(oben-unten)/2/z.m;neu()},
    ort(p,folgen){wo=p;if(folgen&&p){z.x=p.x;z.y=p.y;if(folgen!==true)z.m=folgen}neu()},weit(s){weit=s;neu()},spur(s){spur=s;neu()}};
  if(!fest){const P=new Map;let alt=null,tipp=0;const mitte=()=>{const a=[...P.values()];return{x:a.reduce((s,p)=>s+p[0],0)/a.length,y:a.reduce((s,p)=>s+p[1],0)/a.length,w:a.length>1?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):0}};
    const zoom=(f,x,y)=>{const c=cv.getBoundingClientRect(),dx=x-c.left-z.W/2,dy=z.H/2-(y-c.top),m=Math.max(.045,Math.min(1.6,z.m*f));z.x+=dx/z.m-dx/m;z.y+=dy/z.m-dy/m;z.m=m};
    const weg=e=>{P.delete(e.pointerId);alt=P.size?mitte():null};
    cv.style.touchAction='none';cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);alt=mitte();if(P.size==1){if(e.timeStamp-tipp<300){zoom(1.8,e.clientX,e.clientY);beruehrt?.();neu();tipp=0}else tipp=e.timeStamp}};
    cv.onpointermove=e=>{if(!P.has(e.pointerId))return;P.set(e.pointerId,[e.clientX,e.clientY]);const n=mitte();z.x-=(n.x-alt.x)/z.m;z.y+=(n.y-alt.y)/z.m;if(alt.w&&n.w)zoom(n.w/alt.w,n.x,n.y);if(Math.hypot(n.x-alt.x,n.y-alt.y)>1.5)beruehrt?.();const R=k.p.r;z.x=Math.max(-R,Math.min(R,z.x));z.y=Math.max(-R,Math.min(R,z.y));alt=n;neu()};
    cv.onpointerup=cv.onpointercancel=weg;cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.clientX,e.clientY);beruehrt?.();neu()}}
  return api}

// Hoehenprofil als kleine Flaeche
export function profil(cv,r,weit=null){const g=cv.getContext('2d'),c=cv.getBoundingClientRect(),d=Math.min(3,window.devicePixelRatio||1);if(!c.width)return;cv.width=c.width*d;cv.height=c.height*d;g.scale(d,d);const H=r.q.map(q=>q[2]);let lo=Math.min(...H),hi=Math.max(...H);const sp=Math.max(30,hi-lo);const x=s=>s/r.len*c.width,y=h=>c.height-3-(h-lo)/sp*(c.height-8);
  g.beginPath();r.q.forEach((q,i)=>i?g.lineTo(x(r.S[i]),y(q[2])):g.moveTo(0,y(q[2])));g.strokeStyle='#9b7a52';g.lineWidth=1.6;g.lineJoin='round';g.stroke();g.lineTo(c.width,c.height);g.lineTo(0,c.height);g.fillStyle='rgba(155,122,82,.2)';g.fill();
  if(r.sprint){g.fillStyle='rgba(31,28,25,.14)';g.fillRect(x(r.sprint[0]),0,x(r.sprint[1]-r.sprint[0]),c.height)}if(weit!=null){g.fillStyle=F.ich;g.fillRect(x(Math.min(weit,r.len))-1,0,2,c.height)}}
