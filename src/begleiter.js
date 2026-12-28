// Begleitet einen Lauf: verfolgt den Ort auf der Strecke, sagt an und plant bei Bedarf um.
// Rechnet nur. Das Handy (Ort, Stimme, Bild) steckt in unterwegs.js, damit man Laeufe auch simulieren kann.
import {strecke,bei,abzweige,umplanen,stelle,zurGeraden,packe,entpacke} from './strecke.js';
const klemm=(x,a,b)=>Math.max(a,Math.min(b,x)),komma=x=>x.toFixed(1).replace('.',','),runde10=x=>Math.max(10,Math.round(x/10)*10);
// Meter je Sekunde, um zu wissen, wie weit die naechste Runde reicht
const FLOTT={Schnell:4.4,Mittel:3.1,Locker:2.4,Gehen:1.6};
const meter=x=>x[1]*(x[0]=='Schnell'&&x[1]>90?3.3:FLOTT[x[0]]||2);
// Wie viele Meter man zwischen Einlaufen und Auslaufen ungefaehr braucht
export const sprintMeter=ph=>ph.slice(1,-1).reduce((a,x)=>a+meter(x),0);
export const zeitText=s=>{s=Math.round(s);const m=Math.floor(s/60),r=s%60;return[m?`${m} Minute${m>1?'n':''}`:'',r?`${r} Sekunde${r>1?'n':''}`:''].filter(Boolean).join(' ')||'0 Sekunden'};
export const ansage=a=>a.wo=='geradeaus'?'geradeaus weiter':a.wo;

export class Begleiter{
  // T = Sekunden je flachem Meter, ziel = Laufzeit in Sekunden (bei Sprints null), uhrzeit(s) = Uhrzeit in s Sekunden als Text
  constructor(k,r,{T,ziel=null,heim,dunkel=false,uhrzeit=()=>'',neu=true}){Object.assign(this,{k,T,T0:T,ziel,heim,dunkel,uhrzeit});
    Object.assign(this,{weit:0,getan:0,hoch:0,tempo:0,sagt:[],info:[],kms:[],spur:[],roh:null,da:false,dabei:false,seit:null,geprueft:0,halb:false,gerade:null,neben:0,nebenSeit:null,sprung:0,neuNr:0,z:null});
    this.nimm(r);if(r.sprint){this.modus='hin';this.wie=r.wie;this.linie=strecke(k,r.linie)}else this.modus='runde';
    if(neu)this.start()}
  start(){const r=this.r,n=r.wege.find(([e])=>e.i>=0&&e.name)?.[0].name,p=bei(r,0),q=bei(r,60),w=['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'][Math.round(((Math.atan2(q[0]-p[0],q[1]-p[1])*180/Math.PI+360)%360)/45)%8];
    this.sag('info',`Los geht's. ${this.modus=='runde'?`${komma(r.len/1000)} Kilometer`:'Erst einlaufen, dann Sprints'}. Lauf Richtung ${w}${n?`, ${n}`:''}.`,1)}
  nimm(r){this.r=r;this.s=0;this.A=abzweige(r).filter(a=>!r.sprint||a.s<=r.sprint[0]+2||a.s>=r.sprint[1]-2);this.rueck=0;this.neben=0;this.nebenSeit=null;this.neuNr++}
  // weg = reine Wegansage, mehr = Wegansage am Ende des Satzes: beides kann man abstellen
  sag(art,text,wichtig=0,weg=0,mehr=''){(wichtig?this.sagt:this.info).push({art,text,weg,mehr})}
  // Was jetzt gesprochen werden soll. Nebensachen warten, bis keine Abzweigung ansteht.
  hole(){const n=this.naechste();if(this.info.length&&!this.sagt.length&&!(n&&n.d<75&&n.d>-12))this.sagt.push(this.info.shift());return this.sagt.splice(0)}
  get rest(){return Math.max(0,this.r.len-this.s)}
  get restZeit(){return Math.max(0,this.r.muehe-bei(this.r,this.s)[3])*this.T}
  naechste(){for(const a of this.A)if(!a.weg&&a.s>this.s-12)return{...a,d:a.s-this.s,a};return null}
  // Wo auf q liegt p? Bevorzugt die Stelle, an der man nach der Zeit sein muesste, und die richtige Laufrichtung
  auf(r,p,von,bis,soll,blick,eng=.12){let b=null,g=1/0;const x=p[0],y=p[1];for(let i=1;i<r.S.length;i++){if(r.S[i]<von)continue;if(r.S[i-1]>bis)break;const a=r.q[i-1],e=r.q[i],dx=e[0]-a[0],dy=e[1]-a[1],l=r.S[i]-r.S[i-1]||1e-6,t=klemm(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1),s=klemm(r.S[i-1]+l*t,von,bis),d=Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y);
      const falsch=blick!=null&&Math.cos(Math.atan2(dx,dy)-blick)<-.3?18:0,v=d+eng*Math.abs(s-soll)+falsch;if(v<g){g=v;b={s,d}}}return b}
  // Neuer Ort: p=[x,y] in Metern, genau = Unsicherheit in Metern, t = Uhr in Sekunden, v = Laufzeit in Sekunden
  ort(p,genau,t,v){if(this.da)return;const alt=this.roh;this.genau=genau;if(!(genau<=50)){return}
    if(alt){const dt=t-alt.t;if(dt<=0)return;const d=Math.hypot(p[0]-alt.p[0],p[1]-alt.p[1]);if(d>dt*8+genau+alt.genau&&this.sprung++<3)return;this.sprung=0}
    // Glaetten: je ungenauer, desto traeger
    const dt=alt?t-alt.t:1,w=alt?klemm(dt*3.2/(genau*.55+1.2),.25,1):1,g=alt?[alt.g[0]+(p[0]-alt.g[0])*w,alt.g[1]+(p[1]-alt.g[1])*w]:p;this.roh={p,g,t,genau,v};
    const l=this.spur.at(-1);if(!l||Math.hypot(g[0]-l[0],g[1]-l[1])>=8){this.spur.push([g[0],g[1],t]);const m=this.spur.length,h=this.spur[Math.max(0,m-3)];if(m>1)this.blick=Math.atan2(g[0]-h[0],g[1]-h[1])}
    if(this.modus=='sprint')return this.aufGerader(g,dt);
    const r=this.r,weiter=Math.max(60,dt*6+2*genau),soll=this.s+(this.tempo||2.4)*dt,m=this.auf(r,g,this.s-60,this.s+weiter,soll,this.blick),nah=Math.max(32,genau*1.5);
    if(m&&m.d<=nah){this.dabei=true;this.neben=m.d;this.nebenSeit=null;const ds=m.s-this.s;if(ds>0){this.weiterUm(ds,dt,v);this.rueck=Math.max(0,this.rueck-ds)}else if(ds<-12){this.weit-=ds;this.rueck-=ds;this.s=m.s;for(const a of this.A)if(a.s>this.s+20)a.vor=a.da=0;if(this.rueck>45)this.neu('zurueck',v)}
      this.ziele(v);return}
    this.neben=m?m.d:999;if(!this.dabei){if(v<150&&this.neben<260)return;this.dabei=true}
    this.nebenSeit??={t,p:g,n:0};this.nebenSeit.n++;if(this.nebenSeit.n>=4&&t-this.nebenSeit.t>=6){const d=Math.hypot(g[0]-this.nebenSeit.p[0],g[1]-this.nebenSeit.p[1]);if(d>12||t-this.nebenSeit.t>25){this.weit+=d;this.neu('neben',v)}}}
  weiterUm(ds,dt,v){const a=bei(this.r,this.s),b=bei(this.r,this.s+ds);this.s+=ds;this.weit+=ds;this.getan+=b[3]-a[3];if(b[2]>a[2])this.hoch+=b[2]-a[2];this.tempo+=(ds/dt-this.tempo)*klemm(dt/12,.05,1);this.kmPruefen(v)}
  kmPruefen(v){const n=Math.floor(this.weit/1000);while(this.kms.length<n){const l=v-(this.kms.at(-1)??0),i=this.kms.push(v);if(this.modus=='runde')this.sag('info',`${i} Kilometer in ${zeitText(v)}.${i>1?` Der letzte in ${zeitText(l)}.`:''}`)}}
  // Tempo lernen, Zeit pruefen, Ankunft erkennen
  ziele(v){if(this.getan>150&&this.modus!='heim')this.T=klemm((this.T0*700+v)/(700+this.getan),.2,1);
    if(this.modus=='hin'&&this.s>=this.r.sprint[0]-10)this.angekommen=true;
    if(this.modus=='hin'&&!this.gleich&&this.r.sprint[0]-this.s<130){this.gleich=1;this.sag('info','Gleich kommt die Gerade für die Sprints.',1)}
    const e=Math.hypot(this.roh.g[0]-this.r.q.at(-1)[0],this.roh.g[1]-this.r.q.at(-1)[1]);if(this.modus!='hin'&&(this.rest<22||e<30&&this.rest<90)){this.da=true;return this.sag('fertig',`Geschafft. ${komma(this.weit/1000)} Kilometer in ${zeitText(v)}.`,1)}
    if(this.ziel&&this.modus=='runde'){const x=v/this.ziel;if(!this.halb&&x>=.5){this.halb=true;const u=this.zeitPassend(v,1);if(!u)this.sag('info',`Halbzeit. Noch ${komma(this.rest/1000)} Kilometer, um ${this.uhrzeit(this.restZeit)} bist du zurück.`)}
      else for(const g of[.7,.85])if(x>=g&&this.geprueft<g){this.geprueft=g;this.zeitPassend(v,1)}}}
  // Passt die Strecke noch zur Zeit? Sonst abkuerzen oder verlaengern
  zeitPassend(v,sagen,grenze=120){const f=v+this.restZeit-this.ziel;if(Math.abs(f)<=grenze)return false;const n=umplanen(this.k,this.heim,(this.ziel-v)/this.T,{dunkel:this.dunkel,alt:this.r,ab:this.s});if(!n)return false;const g=v+n.muehe*this.T-this.ziel;if(Math.abs(g)>Math.abs(f)-45)return false;
    this.nimm(n);if(sagen)this.sag('info',`${f>0?'Ich kürze die Runde ab':'Du bist schnell, ich hänge ein Stück dran'}. Noch ${komma(n.len/1000)} Kilometer, um ${this.uhrzeit(this.restZeit)} bist du zurück.`,1);return true}
  // Vom jetzigen Ort aus neu planen, in Laufrichtung oder zurueck, was besser passt. Meldet, ob man umdrehen muss.
  vonHier(rest,alt){const g=this.roh?.g,a=g&&stelle(this.k,g,this.blick??null);if(!a)return null;const plan=w=>this.modus=='hin'?zurGeraden(this.k,this.r,w.weg,this.dunkel):umplanen(this.k,this.heim,rest,{dunkel:this.dunkel,alt:alt?this.r:null,ab:this.s,weg:w.weg});
    const v=plan(a),b=this.blick==null?null:stelle(this.k,g,this.blick+Math.PI),z=b&&b.knoten!=a.knoten?plan(b):null,note=x=>this.modus=='hin'?x.sprint[0]/400:x.note;const kehrt=v&&v.wege[1]?.[0].i==v.wege[0][0].von,um=!!z&&(!v||kehrt||note(z)+.5<note(v)),n=um?z:v;if(!n)return null;this.nimm(n);if(um)this.blick=null;return{um}}
  // Erste Anweisung nach dem Umplanen
  zuerst(um){const a=this.naechste(),nah=a&&a.wo&&a.d<160;if(nah)a.a.vor=1;return`${um?' Dreh um.':''}${nah?` In ${runde10(a.d)} Metern ${ansage(a)}${a.name?`, ${a.name}`:''}.`:um?'':' Erst mal geradeaus weiter.'}`}
  // Vom Weg abgekommen (oder umgedreht): von hier aus neu
  neu(grund,v){this.nebenSeit=null;const w=this.vonHier(Math.max(200,((this.modus=='heim'?this.heimBis:this.ziel)-v)/this.T),grund!='zurueck');if(!w){this.neben=999;return false}this.sag('neu',`Neue Strecke.${this.zuerst(w.um)}`,1,1);return true}
  // Knoepfe unterwegs: min mehr oder weniger, null = direkt heim
  aendern(min,v){if(this.modus!='runde'&&min!=null)return false;const z=min==null?v:Math.max(v+60,this.ziel+min*60),n=umplanen(this.k,this.heim,min==null?0:(z-v)/this.T,{dunkel:this.dunkel,alt:this.r,ab:this.s});if(!n)return false;
    if(min==null){this.modus='heim';this.heimBis=v+n.muehe*this.T}else{this.ziel=z;this.halb=this.halb||v/z>.5}this.nimm(n);this.sag('info',`${min==null?'Direkt nach Hause':'Neue Runde'}. Noch ${komma(n.len/1000)} Kilometer, um ${this.uhrzeit(this.restZeit)} bist du zurück.`,1);return true}

  /* ---------- Sprints ---------- */
  aufGerader(g,dt){const L=this.linie,m=this.auf(L,g,0,L.len,this.g??0,null,.08);if(!m)return;this.neben=m.d;const a=this.anker??=m.s;this.g=m.s;if(Math.abs(m.s-a)>=9){const d=m.s-a;this.weit+=Math.abs(d);this.getan+=Math.abs(d);this.ri=Math.sign(d);this.anker=m.s;if(this.soll==this.ri)this.soll=0;const n=Math.floor(this.weit/1000);while(this.kms.length<n)this.kms.push(this.roh.v)}
    this.tempo+=((this.gAlt==null?0:Math.abs(m.s-this.gAlt)/dt)-this.tempo)*klemm(dt/5,.05,1);this.gAlt=m.s;
    const vorn=(this.soll||this.ri)>0?L.len-m.s:m.s;if(vorn<14&&!this.soll)this.umdrehen('Die Gerade ist zu Ende. Jetzt umdrehen.')}
  umdrehen(t){this.soll=-(this.ri||1);this.sag('um',t,1)}
  // Die App meldet jede neue Phase (Schnell, Gehen ...). ph = alle Phasen, i = die neue
  phase(ph,i,v){const[n,sek,info]=ph[i],slow=n=='Gehen'||n=='Locker';
    // Nach dem letzten Sprint geht es heim, die letzte Gehpause ist schon der Anfang davon
    if(this.modus=='sprint'&&n!='Schnell'&&n!='Mittel'&&!ph.slice(i).some(x=>x[0]=='Schnell')){this.modus='heim';const m=ph.slice(i).reduce((a,x)=>a+(x[0]=='Auslaufen'?x[1]/this.T:meter(x)),0);this.heimBis=v+m*this.T;const w=this.vonHier(m);if(!w)this.s=this.r.sprint[1];return this.sag('info',`Das war der letzte Sprint. ${n=='Gehen'?'Erst gehen, dann':'Jetzt'} locker nach Hause.`,1,0,this.zuerst(w?.um))}
    if(n=='Auslaufen')return this.sag('info','Jetzt locker auslaufen.',1);
    if(this.modus=='hin'&&n!='Einlaufen'){this.modus='sprint';this.g=this.anker=null;this.ri=1;this.soll=0}
    if(n=='Zügig')return this.sag('schnell',`Jetzt zügig, die letzten ${Math.round(sek/60)} Minuten.`,1);
    if(ph.length<3||i==0)return;let um='';
    if(this.modus=='sprint'&&slow&&this.g!=null&&!this.soll){let need=0,rest=0;for(let j=i,k=0;j<ph.length&&ph[j][0]!='Auslaufen';j++){const m=meter(ph[j]);rest+=m;if(j>i&&(ph[j][0]=='Gehen'||ph[j][0]=='Locker'))k=1;if(!k)need+=m}
      const vorn=this.ri>0?this.linie.len-this.g:this.g;if(vorn<need*.95&&this.linie.len-vorn>vorn||this.wie=='hin und zurück'&&this.ri>0&&rest<=this.g+40)um=1}
    const kurz=sek<60,runde=/^(Runde|Block|Teil) \d/.test(info||'')&&(n=='Schnell'&&!kurz||n=='Schnell'&&sek>15)?` ${info}.`:'';
    if(um){this.umdrehen(`${n}. Dreh jetzt um.`)}else this.sag(n=='Schnell'?'schnell':'vor',n=='Schnell'?`Los, schnell!${runde}`:n=='Gehen'?`Gehen, ${zeitText(sek)}.`:`${n}.`,1)}

  /* ---------- Ansagen ---------- */
  // Mehrmals je Sekunde aufrufen. t = Uhr in Sekunden
  takt(t,v){if(this.da||this.modus=='sprint'||!this.roh)return;const s=this.s+(this.nebenSeit?0:klemm((t-this.roh.t)*this.tempo,0,25)),V=this.tempo||2.5;this.sJetzt=Math.min(s,this.r.len);
    for(let i=0;i<this.A.length;i++){const a=this.A[i],d=a.s-s;if(a.weg)continue;if(d>130)break;if(d<-12){a.weg=1;continue}
      if(a.quer){if(!a.da&&d<48&&d>4){a.da=1;this.sag('quer','Achtung, gleich über die Straße.',1)}continue}
      const nah=Math.max(15,V*5.5)+Math.min(this.roh.genau,16)*.35,fern=klemm(V*25,45,105),v0=this.A.slice(0,i).reverse().find(x=>!x.quer),n=this.A.slice(i+1).find(x=>!x.quer&&x.wo!='geradeaus');
      if(d<=nah){if(!a.da){a.da=1;const nn=n&&n.s-a.s<55?`, dann in ${runde10(n.s-a.s)} Metern ${ansage(n)}`:'';if(n&&nn)n.vor=1;this.sag(a.wo=='umdrehen'?'um':/links/.test(a.wo)?'links':/rechts/.test(a.wo)?'rechts':'info',a.wo=='geradeaus'?'Geradeaus weiter.':`Jetzt ${ansage(a)}${a.name?`, ${a.name}`:''}${a.dann?`, gleich danach ${a.dann}`:nn}.`,1,1)}}
      else if(!a.vor&&d<=fern&&d>nah+18&&a.wo!='geradeaus'&&!(v0&&!v0.weg&&v0.s>s)){a.vor=1;this.sag('vor',`In ${runde10(d)} Metern ${ansage(a)}${a.name?`, ${a.name}`:''}.`,1,1)}}}

  /* ---------- Merken ---------- */
  stand(){const r=this.r;return{k:this.k.id,w:packe(r.wege),...(r.sprint?{sp:r.sprint.map(Math.round),l:packe(r.linie),wie:r.wie}:{}),m:this.modus,s:Math.round(this.s),weit:Math.round(this.weit),getan:Math.round(this.getan),hoch:Math.round(this.hoch),T:this.T,T0:this.T0,ziel:this.ziel,heim:this.heim,d:+this.dunkel,kms:this.kms.map(Math.round),hb:this.heimBis,ha:+this.halb,gp:this.geprueft,g:this.g,da:+this.da,spur:this.spur.filter((_,i)=>i%3==0).map(p=>[Math.round(p[0]),Math.round(p[1])])}}
  static aus(k,o,uhrzeit){const mehr=o.sp?{sprint:o.sp,linie:entpacke(k,o.l),wie:o.wie}:{},b=new Begleiter(k,strecke(k,entpacke(k,o.w),mehr),{T:o.T,ziel:o.ziel,heim:o.heim,dunkel:!!o.d,uhrzeit,neu:false});
    Object.assign(b,{modus:o.m,T0:o.T0,s:o.s,weit:o.weit,getan:o.getan,hoch:o.hoch,kms:o.kms,heimBis:o.hb,halb:!!o.ha,geprueft:o.gp,g:o.g??null,ri:1,da:!!o.da,dabei:o.s>0,spur:(o.spur||[]).map(p=>[...p,0])});for(const a of b.A)if(a.s<b.s)a.weg=a.da=a.vor=1;return b}
}
