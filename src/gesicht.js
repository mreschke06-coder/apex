// Gesicht: Die Figur schaut wirklich etwas an (dich, die Hantel, geradeaus), der Kopf folgt, Lider, Brauen und Mund gehen mit.
import {Vector3,Matrix4} from 'three';
const z=(a,b)=>a+Math.random()*(b-a),klemm=(v,a,b)=>Math.min(b,Math.max(a,v)),weich=t=>t*t*(3-2*t),nahe=(dt,k)=>1-Math.exp(-dt*k),G=180/Math.PI;
// Ein kurzer Ausschlag: auf in a Sekunden, halten, zurueck in c Sekunden
const bogen=(t,a,b,c)=>t<0||t>a+b+c?0:t<a?weich(t/a):t<a+b?1:1-weich((t-a-b)/c);
const AUGE=new Vector3(0,.822,.131);
export class Gesicht{
  constructor(){Object.assign(this,{art:'du',bis:1.6,fix:[0,0],mikro:[0,0],mt:.4,weg:[0,-.05],ziel:[0,-.03],aus:0,kopf:[0,0],lid:1.8,lt:9,schluck:z(6,11),st:9,lippe:z(3,6),pt:9,brt:9,brs:0,laecheln:0,kiefer:-.068,brauen:0,lid0:.14,pup:1,uhr:z(0,50),t:0});this.inv=new Matrix4();this.p=new Vector3()}
  // Richtung eines Weltpunkts, gesehen vom Kopf: [seitlich, hoch] im Bogenmass, dazu die Entfernung
  sicht(M,p){const v=this.p.copy(p).applyMatrix4(this.inv.copy(M).invert()).sub(AUGE),l=v.length()||1;return[Math.atan2(v.x,v.z),Math.asin(v.y/l),l]}
  // Naechstes Blickziel. Beim Stehen gilt der Blick meist dir, beim Training meist der Bewegung.
  waehle(o){const r=Math.random(),vor=this.art;let art;
    if(o.stand)art=vor=='du'?(r<.30?'du':'um'):(r<.86?'du':'um');
    else if(o.last>.55)art=r<.75?'vorn':'um';
    else art=r<.30?'du':r<.46&&o.hand?'hand':r<.80?'vorn':'um';
    this.art=art;this.bis=art=='du'?(o.stand?z(2.2,5):z(.9,2)):art=='um'?z(.45,1.3):art=='hand'?z(.7,1.5):z(1.2,3);
    if(art=='um')this.weg=[(Math.random()<.5?-1:1)*z(.16,.42),z(-.20,.09)];
    if(art=='vorn')this.weg=[z(-.05,.05),z(-.09,-.01)];
    if(art=='du'&&vor!='du'&&o.stand&&Math.random()<.55){this.brt=0;this.brs=z(.25,.6)}}
  schritt(dt,o){const s=this;s.uhr+=dt;const u=s.uhr;
    // Blickziel
    const du=s.sicht(o.kopfM,o.kamera),ges=[du[0]+s.kopf[0],du[1]+s.kopf[1]],weit=Math.abs(ges[0])>(o.stand?1.05:.50)||Math.abs(ges[1])>.62;
    s.bis-=dt;if(s.art=='du'&&weit){s.aus+=dt;if(s.aus>.35){s.waehle(o);if(s.art=='du'){s.art='vorn';s.weg=[Math.sign(ges[0])*z(.05,.2),-.04]}}}else s.aus=0;
    if(s.bis<0){s.waehle(o);if(s.art=='du'&&weit)s.art='vorn'}
    let q,fern=3;if(s.art=='du'){q=[du[0],du[1]];fern=du[2]}else if(s.art=='hand'&&o.hand){const h=s.sicht(o.kopfM,o.hand);q=[h[0],h[1]];fern=h[2]}else q=[s.weg[0]-s.kopf[0]*.85,s.weg[1]-s.kopf[1]*.85];
    // Auch ein ruhiger Blick zittert: alle paar Zehntel ein winziger Sprung, beim Anschauen zwischen deinen Augen
    s.mt-=dt;if(s.mt<0){s.mt=z(.22,.95);const w=s.art=='du'?.017:.012;s.mikro=[z(-w,w),z(-w*.6,w*.6)]}
    const a=klemm(q[0]+s.mikro[0],-.56,.56),b=klemm(q[1]+s.mikro[1],-.42,.30),sprung=Math.hypot(a-s.fix[0],b-s.fix[1]);
    if(sprung>.17&&s.lt>.9&&Math.random()<.5)s.lt=0;
    const k=nahe(dt,sprung>.10?46:60);s.fix[0]+=(a-s.fix[0])*k;s.fix[1]+=(b-s.fix[1])*k;
    // Der Kopf folgt spaeter und nur zum Teil, beim Training kaum
    const f=o.stand?.66:o.eng?.12:.38,m=o.stand?.62:o.eng?.07:.20,kz=[klemm((q[0]+s.kopf[0])*f,-m,m),klemm((q[1]+s.kopf[1])*f*.7,-m*.4,m*.4)],kk=nahe(dt,o.stand?3.4:2.6);
    for(const i of[0,1]){s.kz??=[0,0];s.kz[i]+=(kz[i]-s.kz[i])*kk;s.kopf[i]+=(s.kz[i]-s.kopf[i])*nahe(dt,7)}
    // Lidschlag, manchmal doppelt; das Oberlid geht mit dem Blick auf und ab
    s.lid-=dt;s.lt+=dt;if(s.lid<0){s.lt=0;s.lid=Math.random()<.14?z(.32,.42):z(2.1,5.6)}
    const t=s.lt,zu=t<.075?weich(t/.075):t<.10?1:t<.27?1-weich((t-.10)/.17):0;s.lid0+=(klemm(.13-s.fix[1]*.62-.05*s.brauen+.16*s.laecheln,-.03,.42)-s.lid0)*nahe(dt,30);
    // Mund: atmet mit, schluckt ab und zu, die Lippen loesen sich kurz
    s.schluck-=dt;s.st+=dt;if(s.schluck<0){s.schluck=z(13,26);s.st=0}
    s.lippe-=dt;s.pt+=dt;if(s.lippe<0){s.lippe=z(5,10);s.pt=0;s.pd=z(.25,.9)}
    const ein=klemm(o.atem,0,1),raus=klemm(-o.atem*1.4,0,1);
    let kf=o.lauf?.20+.075*Math.sin(u*5.2):o.stand?-.068+.022*(.5+.5*Math.sin(u*2.1))+.085*bogen(s.pt,.22,s.pd||.4,.45):-.045+.105*ein+.27*raus*(1-.35*o.last);
    kf-=.075*bogen(s.st,.18,.32,.35);s.kiefer+=(kf-s.kiefer)*nahe(dt,9);
    const freu=o.stand?(s.art=='du'?.27:.09)+.05*Math.sin(u*.31):o.last<.15&&s.art=='du'?.08:0;s.laecheln+=(freu+.03*bogen(s.st,.18,.32,.35)-s.laecheln)*nahe(dt,1.6);
    s.brt+=dt;s.brauen+=(s.brs*bogen(s.brt,.16,.35,.7)+klemm(s.fix[1],0,.3)*.9+.05*Math.sin(u*.47+1)-s.brauen)*nahe(dt,14);
    s.pup+=(1+.045*Math.sin(u*.9)+.03*Math.sin(u*2.3+1)+.07*o.last+(s.art=='du'?.05:-.02)-s.pup)*nahe(dt,2.2);
    return s.werte(fern,Math.max(zu,s.lid0))}
  // Beide Augen treffen denselben Punkt; die Sehachse liegt etwas innen, deshalb stehen sie minimal nach aussen
  werte(fern,lid){const s=this,v=Math.atan(.0286/Math.max(.35,fern))-.030;return{L:[s.fix[0]-v,s.fix[1]+.003],R:[s.fix[0]+v+.004,s.fix[1]-.003],lid,mund:[s.kiefer,s.brauen,s.laecheln],pup:s.pup,nick:[-s.kopf[1]*G,s.kopf[0]*G]}}
}
export const RUHE={L:[.012,.0],R:[-.008,-.003],lid:.12,mund:[-.068,0,.10],pup:1};
