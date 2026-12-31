// Buehne: Licht, Boden, Kamerafahrt, Tempo-Ablauf, Muskelnamen.
import * as T from 'three';
import {ladeFigur,neuPacken} from './figur.js';
import {UEB,M} from './uebungen3d.js';
import * as K from './uebungen3d.js';
import {Gesicht,RUHE} from './gesicht.js';
export {UEB};
export const STANDARD=typeof STARTFORM!='undefined'?STARTFORM:{brust:45,schultern:45,ruecken:45,arme:45,unterarme:45,bauch:50,beine:45,kfa:12};
export const EIGEN=typeof STARTFORM!='undefined'; // Startform stammt aus eigenen Fotos
const ease=t=>t*t*(3-2*t), glatt=t=>t<0?0:t>1?1:t*t*t*(t*(6*t-15)+10), rad=Math.PI/180;
// Filmkurve: Mitte aus zwei bewaehrten Kurven, damit Haut weder orange noch blass wird
T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }','vec3 CustomToneMapping(vec3 color){return mix(ACESFilmicToneMapping(color),AgXToneMapping(color*1.30),.22);}');
// Wo die Figur ihrer Hand oder dem Gewicht nachschaut
// Griff, Seil oder Matte dicht am Kopf: hier dreht er ihn kaum
const ENG=new Set(['facepull','schulterdruecken','latzug','trizeps','trizepsKopf','deadbug','beinheben','sideplank','hueftheber','unterarmstuetz']);
const SIEHT={curls:'L',curls37:'L',hammercurls:'L',seitheben:'L',russiantwist:'L'};
const STUFEN=[3,2.6,2.25,2,1.75,1.5,1.3];
export const PHASEN={brustpresse:['Drücken','Halten','Zurück'],std:['Ziehen','Halten','Zurück']};
// Studio: Panorama als Hintergrund, Lichtkarte fuer Spiegelungen, gerechneter Boden (tools/studio.py, tools/licht.py)
async function studio(r,s,basis,boden){const l=u=>new T.TextureLoader().loadAsync(basis+u);const [raum,bo,li]=await Promise.all([l('raum.webp'),l('boden.webp'),fetch(basis+'licht.bin').then(x=>x.arrayBuffer())]);
  raum.colorSpace=bo.colorSpace=T.SRGBColorSpace;raum.mapping=T.EquirectangularReflectionMapping;bo.anisotropy=8;s.background=raum;
  umgebung(r,s,li);boden.material.map=bo;boden.material.needsUpdate=true}
function umgebung(r,s,li){const t=new T.DataTexture(new Uint16Array(li),64,32,T.RGBAFormat,T.HalfFloatType);t.mapping=T.EquirectangularReflectionMapping;t.magFilter=t.minFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.needsUpdate=true;
  const g=new T.PMREMGenerator(r);s.environment=g.fromEquirectangular(t).texture;g.dispose();t.dispose()}
// Weicher Schatten, wo der Koerper den Boden beruehrt: jede Kapsel (Arm, Bein, Rumpf) nimmt dem Punkt Licht weg
const NK=16,naehe=(mat,kap,ersatz)=>{mat.onBeforeCompile=q=>{q.uniforms.kap=kap;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vKw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvKw=(modelMatrix*vec4(transformed,1.)).xyz;');
  q.fragmentShader=q.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vKw;uniform vec4 kap[${NK*2}];float naehe(){float o=1.;for(int i=0;i<${NK};i++){vec3 a=kap[i*2].xyz,b=kap[i*2+1].xyz-a,p=vKw-a;vec3 d=b*clamp(dot(p,b)/max(dot(b,b),1e-6),0.,1.)-p;float r=kap[i*2].w,l=max(dot(d,d),1e-6);o*=1.-.86*clamp(d.y/sqrt(l),0.,1.)*min(1.,r*r/l);}return o;}`);q.fragmentShader=ersatz(q.fragmentShader)};mat.needsUpdate=true};
export class Buehne{
  constructor(canvas,basis){this.c=canvas;this.basis=basis;const r=this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:!!globalThis.__foto});
    r.toneMapping=T.CustomToneMapping;r.toneMappingExposure=1.14;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
    const s=this.s=new T.Scene();s.environmentIntensity=.86;s.backgroundIntensity=.74;
    const k=this.key=new T.DirectionalLight('#fff0e0',3.05);k.castShadow=true;k.shadow.mapSize.set(2048,2048);Object.assign(k.shadow.camera,{left:-1.35,right:1.35,top:1.45,bottom:-1.35,near:.5,far:9});k.shadow.bias=-.0004;k.shadow.normalBias=.0035;k.shadow.radius=702.2;s.add(k,k.target);
    this.rim=new T.DirectionalLight('#b9ccff',2.6);s.add(this.rim,this.rim.target);this.fill=new T.DirectionalLight('#ffd9b4',.45);s.add(this.fill,this.fill.target);
    const bo=this.boden=new T.Group(),fl=new T.Mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}));
    fl.material.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n{float e=length(vMapUv-.5)*2.;diffuseColor.a=1.-smoothstep(.34,.92,e);}')};
    const sch=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShadowMaterial({opacity:.62,transparent:true,depthWrite:false}));sch.position.z=.002;sch.receiveShadow=true;fl.renderOrder=-2;sch.renderOrder=-1;bo.add(fl,sch);bo.rotation.x=-Math.PI/2;s.add(bo);this.fl=fl;this.sch=sch;
    this.cam=new T.PerspectiveCamera(30,1,.1,30);this.dreh=0;this.dv=0;this.laeuft=false;this.links=null;this.versatz=[0,0];this.tempo=[2,1,3];this.uhr=0;this.fahrt=1;this.linienAn=true;this.zoom=1;
    this.zieh();}
  // Grafikspeicher verloren (iPhone im Hintergrund): Figur und Licht neu aufbauen, sonst bleibt sie schwarz
  async neuAufbau(){if(this.veraltet?.())return;const lief=this.laeuft;this.halt();try{const li=await fetch(this.basis.replace('modell/','studio/')+'licht.bin').then(x=>x.arrayBuffer());await neuPacken(this.r,this.basis,this.f.uni);umgebung(this.r,this.s,li)}finally{if(lief&&!document.hidden)this.los();else this.bild(performance.now())}}
  async lade(){[this.f]=await Promise.all([ladeFigur(this.r,this.basis),studio(this.r,this.s,this.basis.replace('modell/','studio/'),this.fl)]);this.f.koerper(this.form||STANDARD);this.s.add(this.f.mesh);naehe(this.sch.material,this.f.kap,f=>f.replace('opacity * ( 1.0 - getShadowMask() )','1.0 - naehe() * ( 1.0 - opacity * ( 1.0 - getShadowMask() ) )'));this.w=this.h=2;this.schaerfe=1;this.r.setSize(2,2,false);this.abstand=1;this.zeige('latzug',{dauer:0});await this.r.compileAsync(this.s,this.cam);const l=this.lay;this.lay=null;this.bild(performance.now());this.lay=l;this.w=0;
    this.c.addEventListener('webglcontextlost',()=>{this.verloren=true});this.c.addEventListener('webglcontextrestored',()=>{this.verloren=false;this.neuAufbau().catch(()=>{})})}
  // Ansicht von Hand wie auf einer Kugel: ein Finger dreht in alle Richtungen, auch ueber den Kopf und unter den Boden,
  // zwei Finger zoomen und verschieben, zweimal tippen holt nah heran. kugel=false (Startseite): senkrecht wischen scrollt die Seite.
  zieh(){const c=this.c,pt=new Map();let tip=0,weg=0,ab=0,mitte=null;this.nzoom=this.vzoom=1;this.neig=this.vneig=0;this.pan=[0,0,0];this.vpan=[0,0,0];this.az=this.el=this.dn=0;this.sinn=1;this.haelt=false;const schieb=(x,y)=>{const a=this.az,e=this.el;this.pan[0]+=x*Math.cos(a)-y*Math.sin(e)*Math.sin(a);this.pan[1]+=y*Math.cos(e);this.pan[2]-=x*Math.sin(a)+y*Math.sin(e)*Math.cos(a)};
    const frei=()=>this.nzoom>1.12,ganz=()=>this.kugel||frei(),ta=this.griff=()=>{c.style.touchAction=ganz()?'none':'pan-y'};ta();
    const ort=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width-.5,.5-(e.clientY-r.top)/r.height-(this.mitteY||0)]};
    const auf=(z,p)=>{const a=this.nzoom,n=Math.max(1,Math.min(5,z)),f=(1/a-1/n)*this.sichtH;this.nzoom=n;if(n<=1.02){this.nzoom=1;this.pan=[0,0,0]}else schieb(p[0]*f*this.cam.aspect,p[1]*f);this.grenze();ta();this.melde()};
    const lage=()=>{const[a,b]=[...pt.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
    c.addEventListener('pointerdown',e=>{pt.set(e.pointerId,{x:e.clientX,y:e.clientY});this.dv=this.dn=0;this.haelt=true;this.sinn=Math.cos(this.el)<0?-1:1;try{c.setPointerCapture(e.pointerId)}catch{}if(pt.size==1){weg=0;ab=e.timeStamp}else if(pt.size==2){mitte=lage();tip=0;weg=99}});
    c.addEventListener('pointermove',e=>{const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;weg+=Math.abs(dx)+Math.abs(dy);
      if(pt.size==1){const k=.6/Math.sqrt(this.nzoom),x=-dx*k*this.sinn,y=dy*k,g=q=>Math.max(-5,Math.min(5,q*.7));this.dreh+=x;this.neig+=y;this.dv=g(x);this.dn=g(y*.6)*.45;this.heim=false;if(weg>30)this.melde()}
      else if(pt.size==2&&mitte){const n=lage(),r=c.getBoundingClientRect(),m=this.sichtH/this.nzoom/r.height;schieb(-(n.x-mitte.x)*m,(n.y-mitte.y)*m);auf(this.nzoom*n.d/mitte.d,ort({clientX:n.x,clientY:n.y}));mitte=n}});
    const u=e=>{if(!pt.delete(e.pointerId))return;mitte=null;this.haelt=pt.size>0;if(e.type=='pointerup'&&!pt.size&&weg<9&&e.timeStamp-ab<280){if(e.timeStamp-tip<330){tip=0;frei()?this.ansichtZurueck():auf(2.4,ort(e))}else tip=e.timeStamp}};
    c.addEventListener('pointerup',u);c.addEventListener('pointercancel',u);
    // iPhone: zwei Finger gehoeren der Figur, nicht der Seite
    c.addEventListener('touchmove',e=>{if(e.touches.length>1||ganz())e.preventDefault()},{passive:false});c.addEventListener('gesturestart',e=>e.preventDefault());
    c.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();auf(this.nzoom*Math.exp(-e.deltaY*.01),ort(e))},{passive:false})}
  grenze(){const k=this.u?.kam?.ziel?.[1]??1;for(const i of[0,2])this.pan[i]=Math.max(-1,Math.min(1,this.pan[i]));this.pan[1]=Math.max(.05-k,Math.min(1.95-k,this.pan[1]))}
  melde(){const a=this.nzoom>1.03||Math.abs(this.neig)>2||Math.abs(this.dreh)>25;if(a!==this.gemeldet){this.gemeldet=a;this.ansicht?.(a)}}
  ansichtZurueck(){this.nzoom=1;this.neig=0;this.pan=[0,0,0];this.dv=this.dn=0;const n=x=>((x+180)%360+360)%360-180;this.dreh=n(this.dreh);this.vneig=n(this.vneig);this.heim=true;this.griff();this.gemeldet=false;this.ansicht?.(false)}
  zeige(id,o={}){const u=id=='stand'?K.STAND:UEB[id];if(!u||!this.f)return;this.id=id;this.u=u;if(this.w>2)this.passe();if(this.g){this.s.remove(this.g);this.g.traverse(m=>m.geometry&&m.geometry!==K.cylGeo&&m.geometry.type!='CylinderGeometry'&&m.geometry.dispose())}
    const b=new K.Baukasten();this.b=b;this.setzGeraet=u.bau(b,{platte:o.platte});this.g=b.g;this.s.add(this.g);this.f.farben(u.haupt,u.neben,u.seite);
    this.tempo=o.tempo||[2,1,3];this.uhr=-.8;{const zi={drueck:-20,zieh:-60,core:-42}[u.haupt.some(m=>/brust|schulterV|trizeps/.test(m))?'drueck':u.haupt.some(m=>/lat|trapez|bizeps|schulterH|schulterS/.test(m))?'zieh':'core'],w=(u.kam.bis[0]-zi)*rad;this.s.backgroundRotation.y=this.s.environmentRotation.y=w;this.fl.rotation.z=w;}this.dreh=0;this.dv=this.dn=0;this.heim=false;if(this.nzoom!=1||this.neig||this.gemeldet)this.ansichtZurueck();this.heim=false;this.vzoom=1;this.vneig=0;this.vpan=[0,0,0];this.fahrtT=0;this.dauer=o.dauer??2600;this.start=performance.now();this.boden.position.y=u.lauf?-.14:0;this.erst=true;
    this.unten=[];{const bx=new T.Box3(),gr=new T.Vector3();this.g.updateMatrixWorld(true);this.g.traverse(m=>{if(!m.isMesh)return;bx.setFromObject(m);bx.getSize(gr);if(bx.max.y<this.boden.position.y+.22&&gr.x*gr.z>.12){m.material=m.material.clone();m.material.transparent=true;naehe(m.material,this.f.kap,f=>f.replace('#include <aomap_fragment>','#include <aomap_fragment>\n{float k=naehe();reflectedLight.indirectDiffuse*=k;reflectedLight.indirectSpecular*=k;reflectedLight.directDiffuse*=mix(1.,k,.6);reflectedLight.directSpecular*=k;}'));this.unten.push({m,y:bx.min.y,o:1})}})}
    this.linien(u);this.f.weich.start(id,u,this.fest!=null||!this.dauer||globalThis.__foto)}
  // Stehende Figur mit eigener Muskelkarte und Kamerafahrt von der jetzigen zur neuen Ansicht
  karte(o){if(!this.f)return;if(this.id!='stand')this.zeige('stand',{dauer:0});const von=[o.von[0]+this.dreh,...o.von.slice(1)];this.dreh=this.dv=this.dn=0;if(this.nzoom!=1||this.neig||this.gemeldet)this.ansichtZurueck();this.u={...K.STAND,haupt:o.haupt||[],linien:o.linien||[],kam:{von,bis:o.bis,ziel:o.ziel,ziel0:o.ziel0}};this.passe();this.f.karte(o.karte);this.dauer=o.dauer??1100;this.start=performance.now();this.linien(this.u)}
  koerper(k){this.form={...STANDARD,...k};this.f?.koerper(this.form)}
  linien(u){const L=this.lay;if(!L)return;L.replaceChildren();this.marken=u.linien.map(m=>{const e=document.createElement('div');e.className='marke'+(u.haupt.includes(m)?'':' halb');e.textContent=NAMEN[m];const s=document.createElementNS('http://www.w3.org/2000/svg','svg');const li=document.createElementNS('http://www.w3.org/2000/svg','path'),pu=document.createElementNS('http://www.w3.org/2000/svg','circle');pu.setAttribute('r','2.6');s.append(li,pu);s.classList.add('strich');if(!u.haupt.includes(m))s.classList.add('halb');L.append(s,e);return{m,e,s,li,pu,y:null}})}
  ablauf(dt){const u=this.u;if(u.lauf){this.uhr+=dt*u.lauf*1.28;return{t:((this.uhr%1)+1)%1,ph:-1,puls:.55}}
    const[a,h,z]=this.tempo,p=.55,G=a+h+z+p;this.uhr+=dt;let q=this.uhr;if(q<0)return{t:0,ph:-1,puls:0,n:0};const n=Math.floor(q/G);q-=n*G;
    if(u.halten)return{t:.5+.5*Math.sin(this.uhr*1.1),ph:-1,puls:.7,n};
    let t,ph;if(q<a){t=glatt(q/a);ph=0}else if(q<a+h){t=1;ph=1}else if(q<a+h+z){t=1-glatt((q-a-h)/z);ph=2}else{t=0;ph=-1}
    if(u.pendel){const w=(q/G);t=.5+.5*Math.sin(w*Math.PI*2);return{t,ph:-1,puls:Math.abs(t-.5)*1.6,n}}
    return{t,ph,puls:t,n}}
  bild(jetzt,dt=1/60){if(!this.f||!this.u)return;const u=this.u,we=this.f.weich;if(!we.gueltig)we.start(this.id,u,this.fest!=null||globalThis.__foto);if(we.arbeit)we.weiter();const A=this.fest!=null?{t:this.fest,ph:-1,puls:this.fest,n:0}:this.ablauf(dt);const P=this.leben(u.pose(A.t,A.n),A,dt);this.f.pose(P);we.setz(A.t,A.n,dt,this.fest!=null);this.gesichtSetzen(dt,A);this.f.mesh.updateMatrixWorld();const g=this.f.gelenk;
    this.setzGeraet(A.t,{H:{L:g.L.H,R:g.R.H},B:{L:g.L.B,R:g.R.B}});this.f.uni.puls.value+=((A.puls||0)-this.f.uni.puls.value)*(this.fest!=null?1:1-Math.exp(-dt*11));this.phase=A.ph;{const z=this.id=='stand'||u.lauf?0:u.halten?.4:u.pendel||u.wechsel?.3:.72*(A.puls||0),k=this.f.uni.kraft;k.value+=(z-k.value)*(this.fest!=null?1:1-Math.exp(-dt*5))}
    // Kamerafahrt von links nach rechts
    const k=u.kam,fr=this.dauer?glatt(Math.min(1,(jetzt-this.start)/this.dauer)):1;{const n=dt*60;if(!this.haelt){this.dreh+=this.dv*n;this.neig+=this.dn*n}this.dv*=.93**n;this.dn*=.93**n;const e=1-Math.exp(-dt*(this.ruhig?60:14)),h=1-Math.exp(-dt*(this.ruhig?60:7));this.vneig+=(this.neig-this.vneig)*(this.heim?h:this.ruhig?1:1-Math.exp(-dt*30));if(this.heim){this.dreh*=1-h;if(Math.abs(this.dreh)<.05&&Math.abs(this.vneig)<.05){this.dreh=0;this.heim=false}}this.vzoom+=(this.nzoom-this.vzoom)*e;this.still=(this.still??1)+((this.gemeldet?0:1)-(this.still??1))*(1-Math.exp(-dt*3));for(const i of[0,1,2])this.vpan[i]+=(this.pan[i]-this.vpan[i])*e}const schweb=this.ruhig?0:Math.sin((jetzt-this.start)/5200)*4*fr*this.still;
    const az=(k.von[0]+(k.bis[0]-k.von[0])*fr+this.dreh+schweb)*rad,d0=(k.von[2]+(k.bis[2]-k.von[2])*fr)*this.zoom*this.abstand*(this.passung||1),d=d0/this.vzoom,z0=this.ziel=new T.Vector3(...(k.ziel0||k.ziel)).lerp(new T.Vector3(...k.ziel),fr),z=z0.clone();this.sichtH=2*Math.tan(this.cam.fov*rad/2)*d0;this.az=az;z.x+=this.vpan[0];z.y+=this.vpan[1];z.z+=this.vpan[2];
    // Aufwaertsrichtung laeuft mit: so geht es ohne Sprung ueber die Pole
    const el=this.el=(k.von[1]+(k.bis[1]-k.von[1])*fr+this.vneig)*rad,sa=Math.sin(az),ca=Math.cos(az),se=Math.sin(el),ce=Math.cos(el);
    this.cam.position.set(z.x+sa*ce*d,z.y+se*d,z.z+ca*ce*d);this.cam.up.set(-se*sa,ce,-se*ca);this.cam.lookAt(z);
    // Von unten: Matte und Laufband werden durchsichtig, ein weiches Licht kommt mit
    for(const o of this.unten||[]){const zi=this.cam.position.y<o.y+.03?0:1;o.o+=(zi-o.o)*(this.fest!=null?1:1-Math.exp(-dt*12));o.m.material.opacity=o.o;o.m.visible=o.o>.02}
    const li=(l,a,h,r)=>{l.position.set(z0.x+Math.sin(az+a*rad)*r,h,z0.z+Math.cos(az+a*rad)*r);l.target.position.copy(z0)};li(this.key,-52,4.3,2.6);li(this.rim,152,2.6,3.4);li(this.fill,60,1.4,3);this.schattenfeld(z,d);{const h=this.f.uni.haare.material.uniforms;h.l1.value.copy(this.key.position).sub(z0).normalize();h.c1.value.copy(this.key.color).multiplyScalar(this.key.intensity);h.l2.value.copy(this.rim.position).sub(z0).normalize();h.c2.value.copy(this.rim.color).multiplyScalar(this.rim.intensity);h.bild.value.set(this.c.width,this.c.height)}{const t=Math.max(0,-se);this.fill.intensity=.45+2.3*t;if(t>0)this.fill.position.lerp(this.cam.position,Math.min(1,t*1.6))}
    this.r.render(this.s,this.cam);if(this.marken&&this.lay)this.setzLinien(fr,dt)}
  // Beim Heranzoomen gehoert der ganze Schatten dem sichtbaren Ausschnitt: feine Kanten statt Treppen
  schattenfeld(z,d){const k=this.key.shadow,c=k.camera,g=Math.min(1.4,Math.max(.16,Math.tan(this.cam.fov*rad/2)*d*1.45*Math.max(1,this.cam.aspect))),eng=g<1.05,h=eng?g:1.4;if(eng)this.key.target.position.copy(z),this.key.position.add(z).sub(this.ziel);if(Math.abs(c.right-h)>.001){c.left=-h;c.right=h;c.top=h*1.04;c.bottom=-h;c.updateProjectionMatrix()}k.radius=2.2*Math.min(1.8,Math.max(1,Math.sqrt(1.35/h)))+100*Math.round(Math.min(30,10.2/h));k.normalBias=.0035*Math.max(.35,h/1.4)}
  setzLinien(fr,dt=1/60){const zieht=1-Math.exp(-dt*7.5),ruhig=1-Math.exp(-dt*.9);const w=this.w,h=this.h,li=[],re=[];const sicht=fr>.9&&this.linienAn&&Math.abs(this.dv)<.6&&Math.abs(this.dn)<.6&&this.vzoom<1.3;
    for(const m of this.marken){let best=null;for(const s of(this.u.seite?[this.u.seite]:'LR')){const q=this.f.punkt(m.m,s);if(!q)continue;const r=this.cam.position.clone().sub(q.p),fern=r.length(),zu=r.normalize().dot(q.n),wert=zu-fern*2.2+(m.s==s?.15:0);if(!best||wert>best.wert)best={...q,zu,s,wert}}
      if(!best)continue;m.s=best.s;const p=best.p.clone().project(this.cam);m.px=(p.x*.5+.5)*w;m.py=(-p.y*.5+.5)*h;m.ok=best.zu>(this.gemeldet?.02:-.35);
      // Seite und Reihenfolge folgen dem Mittel, sonst springen die Namen beim Laufen mit jedem Schritt
      if(!sicht)m.re=null;const f=m.mx==null||!sicht?1:ruhig;m.mx=f==1?m.px:m.mx+(m.px-m.mx)*f;m.my=f==1?m.py:m.my+(m.py-m.my)*f;(m.mx<w*(m.re==null?.5:m.re?.47:.53)?li:re).push(m)}
    // Ausgleichen, damit nie alle auf einer Seite stehen
    const ver=(A,B)=>{while(A.length>B.length+1){const nah=m=>Math.abs(m.mx-w/2)-(m.re==(B==re)?w*.03:0);A.sort((a,b)=>nah(a)-nah(b));B.push(A.shift())}};ver(li,re);ver(re,li);
    const o=this.rand||{oben:90,unten:h*.55};for(const[S,seite]of[[li,0],[re,1]]){const ho=m=>m.my*.7+(m.y??m.my)*.3;S.sort((a,b)=>ho(a)-ho(b));let y=o.oben;const n=S.length;S.forEach((m,i)=>{if(m.re!==seite){m.re=seite;m.y=null}let zy=Math.max(y,Math.min(m.my-(this.u.hoch||14),o.unten-(n-i)*30));y=zy+30;m.y=m.y==null?zy:m.y+(zy-m.y)*zieht;const bw=m.bw||(m.bw=m.e.offsetWidth),x=seite?w-16-bw:16,xe=seite?x-6:x+bw+6;
      m.e.style.transform=`translate3d(${x}px,${(m.y-10).toFixed(2)}px,0)`;m.li.setAttribute('d',`M${xe} ${m.y.toFixed(2)} L${xe+(seite?-10:10)} ${m.y.toFixed(2)} L${m.px.toFixed(1)} ${m.py.toFixed(1)}`);m.pu.setAttribute('cx',m.px);m.pu.setAttribute('cy',m.py);const op=sicht&&m.ok?1:0;if(op!==m.s2){m.s2=op;m.e.style.opacity=op;m.li.parentNode.style.opacity=op}})}}
  // Leben: Atmung gegen die Last (ausatmen beim Druecken/Ziehen), Blick bleibt ruhig, kleinste Ausgleichsbewegungen
  leben(P,A,dt){if(this.fest!=null||this.ruhig)return P;const u=this.u,z=this.lz=(this.lz||0)+dt,sn=Math.sin,lauf=!!u.lauf,frei=u.pendel||u.halten||lauf||u.wechsel;
    const soll=frei?sn(z*(lauf?5.2:2.1)):1-1.7*A.t+.25*sn(z*1.7),k=1-Math.exp(-dt*(lauf?9:4.5));this.atem=(this.atem||0)+(soll-(this.atem||0))*k;P.atem=this.atem;
    const a=this.atem,sp=P.spine||[0,0,0],nk=P.neck||[0,0,0],h=P.hips;P.spine=[sp[0]-a*.8+.35*sn(z*.83),sp[1]+.45*sn(z*.61+1),sp[2]+.3*sn(z*.47+2)];
    const ni=this.mienen?.nick||[0,0];P.neck=[nk[0]+a*.7+.4*sn(z*.53+.6)+ni[0],nk[1]+.6*sn(z*.37)+.3*sn(z*.91+2)+ni[1],nk[2]+.5*sn(z*.44+1.3)-ni[1]*.10];
    if(h.p[1]>.8&&!lauf)P.hips={...h,p:[h.p[0]+.0022*sn(z*.71),h.p[1],h.p[2]+.0026*sn(z*.57+.8)]};
    const c=P.clav,li=v=>[(v?.[0]||0)+a*.9,(v?.[1]||0)];P.clav=c&&!Array.isArray(c)?{L:li(c.L),R:li(c.R)}:li(c);return P}
  // Blick, Lider und Mund, siehe gesicht.js. Der Kopf folgt ein Bild spaeter ueber leben().
  gesichtSetzen(dt,A){this.f.kapselnSetzen();if(this.fest!=null||this.ruhig){this.f.gesicht({...RUHE,...this.mimik});return}
    const u=this.u,g=this.f.gelenk,stand=this.id=='stand',ein=SIEHT[this.id];this.f.gesicht(this.mienen=(this.ges||(this.ges=new Gesicht())).schritt(dt,{kopfM:this.f.D[5],kamera:this.cam.position,hand:ein&&g[ein]?.H,stand,lauf:!!u.lauf,eng:ENG.has(this.id),last:stand||u.lauf?0:A.puls||0,atem:this.atem||0}))}
  stufe(i){this.st=i;this.schaerfe=STUFEN[i];this.r.setPixelRatio(Math.min(this.schaerfeFest||devicePixelRatio||1,this.schaerfe));this.r.setSize(this.w,this.h,false)}
  // Misst laufend die echten Bildabstaende und tauscht notfalls Schaerfe gegen fluessige Bewegung
  messen(roh){const m=this.mess||(this.mess={n:0,s:0,lang:0});if(roh>250)return;m.n++;m.s+=roh;if(roh>21)m.lang++;if(m.n<50)return;const schnitt=m.s/m.n,anteil=m.lang/m.n;this.mess=null;this.fps=1000/schnitt;
    if(this.fertigGemessen||performance.now()-this.start<1200)return;
    if(anteil>.12){if(this.probe&&schnitt>this.probe.vor*.93){this.probe.ohne++;if(this.probe.ohne>1){this.fertigGemessen=true;this.stufe(this.probe.von);return}}else this.probe={von:this.st||0,vor:schnitt,ohne:0};if((this.st||0)<STUFEN.length-1)this.stufe(Math.min(STUFEN.length-1,(this.st||0)+(schnitt>26?2:1)));else this.fertigGemessen=true}
    else if(this.probe)this.probe=null}
  groesse(w,h,mitteY=.5){this.mitteY=mitteY;if(w!==this.w||h!==this.h||!this.schaerfe){this.w=w;this.h=h;this.stufe(this.st||0);this.marken?.forEach(m=>m.bw=0)}this.cam.aspect=w/h;const a=w/h;this.abstand=a<.7?1.24:a<1?1.12:.86;
    this.mitteFest=mitteY;this.passe()}
  // Freier Raum zwischen Knoepfen und Text (frei=[oben,unten] in Punkten): Abstand und Hoehe so waehlen, dass die ganze Bewegung hineinpasst
  passe(){const u=this.u,R=u?.raum,o=this.frei,w=this.w,h=this.h;this.passung=1;this.mitteY=this.mitteFest??0;if(R&&o&&o[1]-o[0]>80){const zy=u.kam.ziel[1],f=h/2/Math.tan(this.cam.fov*rad/2)/(u.kam.bis[2]*this.zoom*this.abstand),pl=o[1]-o[0],P=this.passung=Math.max(.86,(R[0]-R[1])*f/pl,R[2]*f/(w/2-4));this.mitteY=(h/2-o[0]-(pl-(R[0]-R[1])*f/P)/2-(R[0]-zy)*f/P)/h}
    // Startseite: grosse Ansicht, aber nie breiter als der Bildschirm
    else if(R&&!o&&h>w)this.passung=Math.max(1,R[2]*h/2/Math.tan(this.cam.fov*rad/2)/(u.kam.bis[2]*this.zoom*this.abstand)/(w/2-4))
    this.cam.setViewOffset(w,h,(this.mitteX||0)*w,this.mitteY*h,w,h);this.cam.updateProjectionMatrix()}
  // Bildtakt: Zeitschritte rasten auf den Takt des Displays ein, damit nichts zittert
  los(){if(this.laeuft||this.taschenmodus)return;this.laeuft=true;const nr=this.nr=(this.nr||0)+1;let v=0,takt=1000/60,rest=0;const f=j=>{if(!this.laeuft||nr!==this.nr)return;const roh=v?j-v:takt;v=j;
      if(roh<60&&roh>5){const n=Math.max(1,Math.round(roh/takt)),e=roh/n;if(Math.abs(e-takt)<takt*.35)takt+=(e-takt)*.05;else if(n==1)takt+=(roh-takt)*.05}
      const n=Math.max(1,Math.round((roh+rest)/takt));let dt=n*takt;rest=Math.max(-takt,Math.min(takt,rest+roh-dt));dt=Math.min(50,dt)/1000;
      this.bild(j,dt);this.messen(roh);this.nach?.(j);requestAnimationFrame(f)};requestAnimationFrame(f)}
  halt(){this.laeuft=false}
}
export const NAMEN={brustOben:'Obere Brust',brustUnten:'Mittlere Brust',schulterVorn:'Vordere Schulter',schulterSeite:'Seitliche Schulter',schulterHinten:'Hintere Schulter',bizeps:'Bizeps',brachialis:'Brachialis',trizeps:'Trizeps',unterarm:'Unterarm',latissimus:'Latissimus',trapezOben:'Oberer Trapez',trapezMitte:'Mittlerer Trapez',trapezUnten:'Unterer Trapez',rotatoren:'Rotatoren',bauch:'Gerader Bauch',schraege:'Schräger Bauch',saege:'Sägemuskel',ruecken:'Rückenstrecker',gesaess:'Gesäß',quadrizeps:'Quadrizeps',beinbeuger:'Beinbeuger',waden:'Waden',schienbein:'Schienbein'};
