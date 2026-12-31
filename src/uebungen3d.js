// Bewegungen und Geraete. t = 0 (Start) bis 1 (Endposition). Figur schaut nach +z, Boden bei y = 0.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const l=(a,b,t)=>a+(b-a)*t, l3=(a,b,t)=>a.map((v,i)=>l(v,b[i],t)), v=(a)=>new T.Vector3(...a), sin=Math.sin,cos=Math.cos,rad=Math.PI/180;
export const M={
  stahl:new T.MeshStandardMaterial({color:'#4a4c54',roughness:.36,metalness:.7}),
  hell:new T.MeshStandardMaterial({color:'#8d9099',roughness:.28,metalness:.9}),
  polster:new T.MeshStandardMaterial({color:'#17181c',roughness:.72}),
  leder:new T.MeshStandardMaterial({color:'#1b1c20',roughness:.5}),
  griff:new T.MeshStandardMaterial({color:'#0c0c0e',roughness:.85}),
  platte:new T.MeshStandardMaterial({color:'#50535c',roughness:.42,metalness:.6}),
  aktiv:new T.MeshStandardMaterial({color:'#e9e6df',roughness:.4,metalness:.1}),
  seil:new T.MeshStandardMaterial({color:'#101113',roughness:.6}),
  matte:new T.MeshStandardMaterial({color:'#24262c',roughness:.9})};
// Kunstleder: feine Narbung, umlaufende Naht mit Stichen, leicht gewoelbtes Polster. aH = halbe Kantenlaengen (fehlt bei der Rolle: dann ohne Naht)
M.leder.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aH;varying vec3 vP,vH,vNo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vH=aH;vNo=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP,vH,vNo;
float lh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ln(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(lh(i),lh(i+vec3(1,0,0)),f.x),mix(lh(i+vec3(0,1,0)),lh(i+vec3(1,1,0)),f.x),f.y),mix(mix(lh(i+vec3(0,0,1)),lh(i+vec3(1,0,1)),f.x),mix(lh(i+vec3(0,1,1)),lh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float lNarbe,lNaht,lStich;
float leder(){float px=length(fwidth(vP));vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vP;q+=.0011*vec3(ln(q*210.),ln(q*190.+7.),0.);lNarbe=mix(.5,abs(ln(q*560.)-.5)*1.3+abs(ln(q.zxy*1090.)-.5)*.7,1.-smoothstep(.0006,.0016,px));float h=.00028*lNarbe;
  vec3 n=abs(vNo),k=vH-abs(vP);vec3 e=n.y>n.x&&n.y>n.z?vec3(k.xz,min(vH.x,vH.z)):n.x>n.z?vec3(k.yz,min(vH.y,vH.z)):vec3(k.xy,min(vH.x,vH.y));lNaht=lStich=0.;
  float f=smoothstep(.88,.985,max(n.x,max(n.y,n.z))/length(n));if(e.z>.09&&f>0.){const float R=.03;vec2 c=max(R-e.xy+.020,0.);float d=min(min(e.x,e.y)-.020,R-length(c));if(c.x<=0.||c.y<=0.)d=min(e.x,e.y)-.020;
    float w=max(.0009,px*.7);lNaht=1.-smoothstep(w*.4,w*1.6,abs(d));float l=e.x<e.y?vP.y+vP.z:vP.x+vP.z*step(n.z,.5);if(n.x>.9)l=e.x<e.y?vP.z:vP.y;else if(n.y>.9)l=e.x<e.y?vP.z:vP.x;else l=e.x<e.y?vP.y:vP.x;
    lStich=(1.-smoothstep(.0004,.0009+px*.6,abs(d-.0055)))*smoothstep(.0,.0008+px*.4,.0021-abs(fract(l/.0066)*.0066-.0033))*(1.-smoothstep(.0009,.0026,px));
    lNaht*=f;lStich*=f;h+=f*(.0005*lStich-.0042*exp(-abs(d)/.0085));}
  return h;}`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float h=leder();vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 a=cross(sy,normal),b=cross(normal,sx);float dt=dot(sx,a)*faceDirection;vec3 g=sign(dt)*(dFdx(h)*a+dFdy(h)*b);normal=normalize(abs(dt)*normal-g);}`)
  .replace('#include <lights_physical_fragment>',`diffuseColor.rgb*=(.86+.28*lNarbe)*(1.-.72*lNaht);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.077,.084),lStich*.8);roughnessFactor=clamp(roughnessFactor+.16*(.5-lNarbe)+.3*lStich,.2,1.);
#include <lights_physical_fragment>`)};
const cyl=new T.CylinderGeometry(1,1,1,40), GRIFF=.016; // Griffradius wie in tools/griff.py
export {Bau as Baukasten,cyl as cylGeo};
class Bau{ // kleiner Baukasten
  constructor(){this.g=new T.Group()}
  add(m){m.receiveShadow=true;m.castShadow=m.material==M.polster||m.material==M.leder||m.material==M.griff||m.material==M.matte;this.g.add(m);return m}
  box(s,p,mat,r=.012,rot){const m=this.add(new T.Mesh(new RoundedBoxGeometry(...s,3,Math.min(r,Math.min(...s)/2.01)),mat));if(mat==M.leder){const n=m.geometry.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([s[0]/2,s[1]/2,s[2]/2],i*3);m.geometry.setAttribute('aH',new T.BufferAttribute(a,3))}m.position.set(...p);if(rot)m.rotation.set(...rot);return m}
  rohr(a,b,r,mat){const m=this.add(new T.Mesh(cyl,mat));m.r=r;if(a)this.leg(m,a,b);return m}
  leg(m,a,b){a=Array.isArray(a)?v(a):a;b=Array.isArray(b)?v(b):b;const d=b.clone().sub(a),L=d.length()||1e-4;m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.divideScalar(L));m.scale.set(m.r,L,m.r)}
  kugel(r,mat,p=[0,0,0]){const m=this.add(new T.Mesh(new T.SphereGeometry(r,20,14),mat));m.position.set(...p);return m}
  // Gewichtsblock: n Platten, die gewaehlten heben sich mit
  stapel(x,z,n,wahl,rotY=0){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rotY;const h=.042,pl=[];
    for(let i=0;i<n;i++){const m=new T.Mesh(new RoundedBoxGeometry(.30,h-.006,.13,2,.006),i==wahl-1?M.aktiv:M.platte);m.receiveShadow=true;m.position.y=.10+(n-1-i)*h+h/2;m.y0=m.position.y;g.add(m);pl.push(m)}
    for(const s of[-.09,.09]){const r=new T.Mesh(cyl,M.hell);r.scale.set(.008,1.75,.008);r.position.set(s,.95,0);g.add(r)}
    for(const [y,h2]of[[.05,.07],[1.85,.07]]){const b=new T.Mesh(new RoundedBoxGeometry(.38,h2,.18,2,.012),M.stahl);b.position.y=y;g.add(b)}
    this.g.add(g);return(hub)=>pl.forEach((m,i)=>m.position.y=m.y0+(i<wahl?hub:0))}
}
const LIEGT={hips:{p:[0,.066,0],r:[-98.5,0,0]},spine:[0,0,0],wirbel:[6,2.5,-2],neck:[-16.5,0,0]};
// Der ruhende Arm haengt locker neben der Hose
const LOCKER={welt:1,p:[-.272,.826,.016],bar:[-.20,-.10,1],pol:[0,0,-1],offen:.6};
const STEH={p:[0,.942,-.054]},FUSS={p:[.15,.089,.0],pol:[.18,0,1],fuss:[.18,0,1]};

// --- Hebelstation: Brustpresse, Schulterdruecken und Rudern an derselben Maschine
const HP={y:2.08,z:-.12,r:1.15};
function station(b,o){const G=b.g,S=new T.Group();G.add(S);const alt=b.g;b.g=S;
  const pw=(o.lehne??-10)*rad;
  b.box([.12,.06,1.25],[0,.04,-.08],M.stahl);b.box([.78,.06,.12],[0,.04,-.62],M.stahl);b.box([.62,.06,.10],[0,.04,.50],M.stahl);
  b.box([.10,2.1,.10],[0,1.08,-.62],M.stahl);b.box([.10,.09,.56],[0,HP.y,-.36],M.stahl);b.rohr([-.40,HP.y,HP.z],[.40,HP.y,HP.z],.028,M.hell);
  b.box([.07,.40,.07],[0,.24,.12],M.stahl);b.box([.34,.075,.42],[0,.435,.13],M.leder,.03);
  b.box([.07,.07,.42],[0,.62,-.36],M.stahl);
  const[pl,pm]=o.polster||[.72,.955];b.box([.27,pl,.075],[0,pm+(o.polster?0:.36*(cos(pw)-1)),-.095+.36*sin(pw)],M.leder,.032,[pw,0,0]);
  const hub=b.stapel(0,-.86,15,o.platte||9);
  const L={};for(const s of[1,-1]){const h=new T.Group();h.position.set(0,HP.y,HP.z);S.add(h);const k=b.g;b.g=h;
    b.rohr([s*.33,.0,0],[s*.33,-HP.r+.02,0],.024,M.stahl);b.rohr([s*.33,-HP.r,0],[s*.165,-HP.r,0],GRIFF,M.griff);b.kugel(.026,M.hell,[s*.33,-HP.r,0]);b.box([.07,.12,.12],[s*.33,0,0],M.hell,.02);b.g=k;L[s]=h}
  if(o.gedreht!=null){S.rotation.y=Math.PI;S.position.z=o.gedreht}
  b.g=alt;return{setz(pL,pR=pL,h=0){L[1].rotation.x=-pL;L[-1].rotation.x=-pR;if(o.gedreht!=null){L[1].rotation.x=-pR;L[-1].rotation.x=-pL}hub(h)}}}
const griffH=(phi,zo)=>{const y=HP.y-HP.r*cos(phi),z=HP.z+HP.r*sin(phi);return zo==null?[y,z]:[y,zo-z]};
const SITZ={p:[.21,.089,.40],pol:[.12,.4,1],fuss:[.22,0,1]};
const brust=(phiL,phiR,tL,tR)=>{const A=(phi,t)=>{const[y,z]=griffH(phi);return{p:[.245,y,z],bar:[-1,0,0],pol:[.85,-.62,-.25],knick:28}};
  return{hips:{p:[0,.578,0],r:[-10,0,0]},spine:[-4,0,0],neck:[8,0,0],clav:{L:[-2,l(-9,7,tL)],R:[-2,l(-9,7,tR)]},arm:{L:A(phiL,tL),R:A(phiR,tR)},bein:SITZ}};

// --- Kabelturm
function turm(b,x,z,h,o={}){const d=o.dreh||0,g=new T.Group();g.position.set(x,0,z);g.rotation.y=d;b.g.add(g);const k=b.g;b.g=g;
  b.box([.52,.06,.42],[0,.03,.06],M.stahl);b.box([.07,2.2,.07],[-.22,1.1,.10],M.stahl);b.box([.07,2.2,.07],[.22,1.1,.10],M.stahl);b.box([.52,.08,.30],[0,2.2,.02],M.stahl);
  b.rohr([0,.1,-.12],[0,2.16,-.12],.02,M.hell);b.box([.09,.13,.09],[0,h,-.12],M.stahl,.02);const r=b.rohr([-.014,h,-.19],[.014,h,-.19],.042,M.hell);
  const hub=b.stapel(0,.10,15,o.platte||3);b.g=k;const p=new T.Vector3(0,h,-.19-.04).applyAxisAngle(new T.Vector3(0,1,0),d).add(new T.Vector3(x,0,z));return{hub,p}}

// Face Pull an der festen oberen Rolle: Hoehe und Abstand der Rolle, Neigung des Koerpers nach hinten
const OBEN=[2.02,1.19],LEHN=17,kipp=([x,y,z])=>{const c=cos(LEHN*rad),d=sin(LEHN*rad);return[x,y*c+z*d,z*c-y*d]};
export const TW=[44,.50,.70,.13,-.15,.50,.056]; // Russian Twist: Winkel, Breite, Hoehe, Absenkung, Mitte, Tiefe, halber Handabstand
export const UEB={
 brustpresse:{haupt:['brustUnten','brustOben'],neben:['schulterVorn','trizeps','saege'],kam:{von:[-62,8,3.0],bis:[28,9,2.75],ziel:[0,.98,.12]},linien:['brustOben','brustUnten','schulterVorn','trizeps'],
  bau(b,o){const s=station(b,o);return t=>s.setz(l(.28,.60,t),undefined,.26*t)},pose:t=>{const p=l(.28,.60,t);return brust(p,p,t,t)}},
 brustpresseEinarm:{haupt:['brustUnten','brustOben'],neben:['schulterVorn','trizeps','saege','schraege'],seite:'L',kam:{von:[-55,8,3.0],bis:[34,10,2.75],ziel:[0,.98,.12]},linien:['brustOben','brustUnten','schulterVorn','trizeps'],
  bau(b,o){const s=station(b,o);return t=>s.setz(l(.28,.60,t),.28,.26*t)},pose:t=>({...brust(l(.28,.60,t),.28,t,0),spine:[-4,l(0,-3,t),0]})},
 schulterdruecken:{haupt:['schulterVorn','schulterSeite'],neben:['trizeps','brustOben','trapezOben','saege'],kam:{von:[-150,8,3.3],bis:[-62,6,3.1],ziel:[0,1.28,.22]},linien:['schulterVorn','schulterSeite','trizeps','trapezOben'],
  bau(b,o){const s=station(b,{...o,gedreht:1.13});return t=>s.setz(l(1.02,1.42,t),undefined,.3*t)},
  pose:t=>{const[y,z]=griffH(l(1.02,1.42,t),1.13);return{hips:{p:[0,.942,-.075],r:[-3,0,0]},spine:[-3,0,0],neck:[-4,0,0],clav:[l(3,20,t),0],arm:{p:[.245,y,z],bar:[-1,0,0],pol:[.75,-.75,-.05],knick:24},bein:{...FUSS,p:[.16,.089,-.03]}}}},
 trizeps:{haupt:['trizeps'],neben:['unterarm'],kam:{von:[-15,6,3.0],bis:[62,7,2.7],ziel:[0,1.12,.12]},linien:['trizeps','unterarm'],
  bau(b,o){const w=turm(b,0,.74,2.02,o),c=b.rohr(null,null,.005,M.seil),R=[1,-1].map(()=>[b.rohr(null,null,.0155,M.seil),b.kugel(.026,M.griff)]),kn=b.kugel(.02,M.hell);
   return(t,P)=>{const h=P.H.L,k=UEB.trizeps.knoten(t);kn.position.copy(k);b.leg(c,w.p,k);[P.H.L,P.H.R].forEach((q,i)=>{const e=q.clone().add(q.clone().sub(k).setLength(.085));b.leg(R[i][0],k,e);R[i][1].position.copy(e)});w.hub(.34*t)}},
  hand:t=>[l(.07,.235,t),l(1.21,.845,t),l(.345,.135,t)],knoten(t){const h=UEB.trizeps.hand(t);const z=l(h[2],.40,.35);return new T.Vector3(0,h[1]+Math.sqrt(Math.max(.075-h[0]**2-(z-h[2])**2,.004)),z)},
  pose(t){const h=UEB.trizeps.hand(t),k=UEB.trizeps.knoten(t);return{hips:{p:[0,.938,-.10],r:[9,0,0]},spine:[4,0,0],neck:[-6,0,0],clav:[-4,2],arm:{p:h,bar:[k.x-h[0],k.y-h[1],k.z-h[2]],pol:l3([1,-.35,-.9],[.45,0,-1],t)},bein:{...FUSS,p:[.14,.089,-.06]}}}},
 // Mit dem Ruecken zum Turm: das Seil laeuft von hinten oben ueber den Kopf. Die Oberarme stehen still, nur die Unterarme strecken sich.
 trizepsKopf:{haupt:['trizeps'],neben:['unterarm','bauch'],kam:{von:[128,8,3.2],bis:[66,7,2.95],ziel:[0,1.24,.42]},linien:['trizeps','unterarm'],
  bau(b,o){const w=turm(b,0,-1.30,OBEN[0],{...o,dreh:Math.PI}),c=b.rohr(null,null,.005,M.seil),N=9,R=[1,-1].map(()=>[b.kugel(.026,M.griff),b.rohr(null,null,.0155,M.seil),...Array.from({length:N},()=>[b.rohr(null,null,.0135,M.seil),b.kugel(.0138,M.seil)])]),kn=b.kugel(.02,M.hell);
   return(t,P)=>{const m=P.H.L.clone().add(P.H.R).multiplyScalar(.5),x=P.H.L.distanceTo(P.H.R)/2,k=w.p.clone().sub(m).setLength(Math.sqrt(Math.max(.088-x*x,.002))).add(m);kn.position.copy(k);b.leg(c,w.p,k);
    [['L',0],['R',1]].forEach(([s,i])=>{const q=P.H[s],n=P.B[s],u=q.clone().addScaledVector(n,.056),e=q.clone().addScaledVector(n,-.078);b.leg(R[i][1],u,e);R[i][0].position.copy(e);const L=u.distanceTo(k),c1=u.clone().addScaledVector(n,L*.3),c2=k.clone().lerp(u,.25);let v0=u;for(let j=1;j<=N;j++){const f=j/N,g=1-f,p=u.clone().multiplyScalar(g*g*g).addScaledVector(c1,3*g*g*f).addScaledVector(c2,3*g*f*f).addScaledVector(k,f*f*f);b.leg(R[i][1+j][0],v0,p);R[i][1+j][1].position.copy(v0);v0=p}});w.hub(.34*t)}},
  pose(t){return{hips:{p:[0,.908,.01],r:[17,0,0]},spine:[7,0,0],neck:[-15,0,0],clav:[0,2],arm:{frei:{vor:150,ab:-7,ein:l(30,40,t)-11*sin(Math.PI*t),beuge:l(133,9,t),dreh:0,hand:0,kipp:l(28,8,t)}},bein:{L:{p:[.12,.089,.36],pol:[.10,0,1],fuss:[.08,0,1]},R:{p:[.14,.105,-.30],pol:[.12,0,1],fuss:[.16,0,1]}}}}},
 seitheben:{haupt:['schulterSeite'],neben:['schulterVorn','schulterHinten','trapezOben'],seite:'L',kam:{von:[-52,8,3.1],bis:[24,8,2.85],ziel:[.05,1.18,.05]},linien:['schulterSeite','schulterVorn','trapezOben'],
  bau(b,o){const w=turm(b,-1.18,.27,1.20,{...o,dreh:-Math.PI/2}),c=b.rohr(null,null,.005,M.seil),g=b.rohr(null,null,GRIFF,M.griff),a=[b.rohr(null,null,.004,M.hell),b.rohr(null,null,.004,M.hell)];
   return(t,P)=>{const q=P.H.L,A=UEB.seitheben.bar(t),ax=v(A).normalize(),d=w.p.clone().sub(q).setLength(.15).add(q);const e1=q.clone().addScaledVector(ax,.066),e2=q.clone().addScaledVector(ax,-.066);b.leg(g,e1,e2);b.leg(a[0],e1,d);b.leg(a[1],e2,d);b.leg(c,w.p,d);w.hub(.36*t)}},
  bar:t=>l3([.15,.72,.55],[-.12,.10,1],t),
  pose(t){const w=l(-14,84,t)*rad,S=[.19,1.41,.03],r=.535;return{hips:{p:[0,.942,-.054],r:[1,0,l(1,-2,t)]},spine:[2,0,0],neck:[0,0,0],clav:{L:[l(-3,9,t),2],R:[-4,0]},arm:{L:{welt:1,p:[S[0]+sin(w)*r,S[1]-cos(w)*r,l(.28,.26,t)],bar:UEB.seitheben.bar(t),pol:[l(.8,-.1,t),l(0,-.35,t),-1]},R:LOCKER},bein:FUSS}}},
 latzug:{haupt:['latissimus','trapezUnten'],neben:['bizeps','trapezMitte','rotatoren','schulterHinten','unterarm'],kam:{von:[96,6,3.3],bis:[166,9,2.95],ziel:[0,1.12,.05]},linien:['latissimus','trapezUnten','rotatoren','bizeps'],
  bau(b,o){b.box([.36,.075,.36],[0,.435,.02],M.leder,.03);b.box([.08,.40,.08],[0,.22,.04],M.stahl);b.box([.10,.06,1.0],[0,.03,.36],M.stahl);b.box([.6,.06,.1],[0,.03,-.12],M.stahl);
   b.rohr([-.24,.714,.27],[.24,.714,.27],.055,M.leder);b.box([.07,.66,.07],[0,.36,.42],M.stahl);b.box([.07,.07,.2],[0,.67,.36],M.stahl);
   b.box([.10,2.3,.10],[0,1.15,.92],M.stahl);b.box([.09,.10,.86],[0,2.30,.53],M.stahl);b.rohr([-.016,2.22,.17],[.016,2.22,.17],.055,M.hell);
   const hub=b.stapel(0,1.13,15,o.platte||8),c=b.rohr(null,null,.005,M.seil),B=new T.Group();b.g.add(B);const k=b.g;b.g=B;const W=20*rad;
   b.rohr([-.36,0,0],[.36,0,0],.014,M.hell);for(const s of[1,-1]){b.rohr([s*.36,0,0],[s*(.36+.24*cos(W)),-.24*sin(W),0],.014,M.hell);b.rohr([s*(.36+.02*cos(W)),-.02*sin(W),0],[s*(.36+.24*cos(W)),-.24*sin(W),0],GRIFF,M.griff);b.kugel(.014,M.hell,[s*.36,0,0])}b.rohr([0,0,0],[0,.06,0],.01,M.hell);b.g=k;
   return(t,P)=>{const h=P.H.L;B.position.set(0,h.y+.11*sin(W),h.z);b.leg(c,[0,h.y+.09,h.z],[0,2.2,.22]);hub(.44*t)}},
  pose:t=>({hips:{p:[0,.578,-.02],r:[l(-7,-15,t),0,0]},spine:[l(-2,-9,t),0,0],neck:[l(-6,4,t),0,0],clav:[l(19,-7,t),l(2,-9,t)],arm:{p:[.36+.11*cos(20*rad),l(1.565,1.115,t),l(.10,.115,t)],bar:[-.94,.34,0],pol:[.45,-1,l(.1,-.12,t)]},bein:{p:[.17,.089,.36],pol:[.05,.5,1],fuss:[.12,0,1]}})},
 rudern:{haupt:['trapezMitte','schulterHinten','rotatoren','trapezUnten'],neben:['latissimus','bizeps','unterarm'],kam:{von:[82,7,3.2],bis:[156,12,2.9],ziel:[0,1.02,.12]},linien:['trapezMitte','schulterHinten','rotatoren','latissimus'],
  bau(b,o){const s=station(b,{...o,gedreht:.17,lehne:-2,polster:[.40,.955]});return t=>s.setz(l(-.27,.03,t),undefined,.26*t)},
  pose:t=>{const[y,z]=griffH(l(-.27,.03,t),.17);return{hips:{p:[0,.588,-.02],r:[3,0,0]},spine:[l(4,-5,t),0,0],neck:[-3,0,0],clav:[0,l(12,-15,t)],arm:{p:[.245,y,z],bar:[-1,0,0],pol:[1,-.28,-.35]},bein:{p:[.30,.098,.10],pol:[.7,.4,1],fuss:[.45,0,1]}}}},
 facepull:{haupt:['schulterHinten','trapezMitte','rotatoren'],neben:['trapezUnten','bizeps','schulterSeite'],kam:{von:[72,8,3.1],bis:[138,10,2.7],ziel:[0,1.34,.10]},linien:['schulterHinten','trapezMitte','rotatoren'],
  bau(b,o){const w=turm(b,0,OBEN[1]+.23,OBEN[0],o),c=b.rohr(null,null,.005,M.seil),N=9,R=[1,-1].map(()=>[b.kugel(.026,M.griff),b.rohr(null,null,.0155,M.seil),...Array.from({length:N},()=>[b.rohr(null,null,.0135,M.seil),b.kugel(.0138,M.seil)])]),kn=b.kugel(.02,M.hell);
   return(t,P)=>{const k=UEB.facepull.knoten(t);kn.position.copy(k);b.leg(c,w.p,k);const a=v(UEB.facepull.bar(t)).normalize();[P.H.L,P.H.R].forEach((q,i)=>{const n=a.clone();if(i)n.x*=-1;const u=q.clone().addScaledVector(n,-.056),e=q.clone().addScaledVector(n,.078);b.leg(R[i][1],u,e);R[i][0].position.copy(e);const L=u.distanceTo(k),c1=u.clone().addScaledVector(n,-L*.26),c2=k.clone().lerp(u,.25);let v0=u;for(let j=1;j<=N;j++){const s=j/N,m=1-s,p=u.clone().multiplyScalar(m*m*m).addScaledVector(c1,3*m*m*s).addScaledVector(c2,3*m*s*s).addScaledVector(k,s*s*s);b.leg(R[i][1+j][0],v0,p);R[i][1+j][1].position.copy(v0);v0=p}});w.hub(.36*t)}},
  // Rolle fest oben: der ganze Koerper lehnt sich zurueck, bis der Oberkoerper quer zum schraegen Kabel steht
  bar:t=>kipp(l3([.16,.68,-.71],[.50,.50,-.70],t)),
  hand:t=>[l(.05,.255,t),l(1.628,1.632,t),l(.364,-.112,t)],knoten(t){const h=UEB.facepull.hand(t),m=new T.Vector3(0,h[1],h[2]);return m.add(new T.Vector3(0,OBEN[0],OBEN[1]).sub(m).setLength(Math.sqrt(Math.max(.095-h[0]**2,.002))))},
  pose(t){const h=UEB.facepull.hand(t),k=UEB.facepull.knoten(t);return{hips:{p:[0,.918,-.09],r:[-4-LEHN,0,0]},spine:[l(2,-6,t),0,0],neck:[5,0,0],clav:[l(2,4,t),l(12,-13,t)],arm:{p:h,bar:UEB.facepull.bar(t),pol:kipp([1,l(-.5,-.12,t),-.15])},bein:{L:{p:[.13,.089,.21],pol:[.15,0,1],fuss:[.12,0,1]},R:{p:[.15,.089,-.06],pol:[.2,0,1],fuss:[.25,0,1]}}}}},
 curls:curl(false),hammercurls:curl(true),
 // Rueckenlage: Gesaess, Schulterblaetter und Hinterkopf liegen auf der Matte, die Lende ist angedrueckt
 deadbug:{haupt:['bauch'],neben:['schraege','quadrizeps'],wechsel:1,kam:{von:[38,22,3.5],bis:[112,17,3.7],ziel:[0,.26,-.39]},linien:['bauch','schraege'],bau:matte,
  pose(t,n=0){const a=n%2,u=t*88*rad,armU=.12,hk=(s)=>{const m=(s==a)?u:0;return{rel:1,p:[.012+.03*sin(m),.612*cos(m)+.035*sin(m),-.612*sin(m)],bar:[0,-sin(m),-cos(m)],pol:[1,0,.4],offen:1,hand:[0,cos(m),-sin(m)]}},fu=(s)=>{const m=(s!=a)?t:0;return{p:l3([.11,.53,.42],[.11,.15,.83],m),pol:[0,1,l(-.25,.1,m)],locker:1}};
   return{...LIEGT,arm:{L:hk(0),R:hk(1)},bein:{L:fu(0),R:fu(1)}}}},
 beinheben:{haupt:['bauch'],neben:['quadrizeps','schraege'],kam:{von:[40,20,3.3],bis:[104,14,3.75],ziel:[0,.46,-.02]},linien:['bauch','quadrizeps'],bau:matte,
  pose(t){const a=l(9,84,t)*rad;return{...LIEGT,arm:{rel:1,p:[.085,-.068,.600],bar:[-1,0,0],pol:[1,-.3,0],offen:1,hand:[.05,0,1]},bein:{p:[.075,.105+.855*sin(a),.853*cos(a)],pol:[.02,cos(a),-sin(a)],locker:1}}}},
 russiantwist:{haupt:['schraege','bauch'],neben:['quadrizeps','saege'],pendel:1,kam:{von:[-58,12,2.9],bis:[30,12,2.6],ziel:[0,.42,.10]},linien:['schraege','bauch'],
  bau(b){matte(b);const H=new T.Group();b.g.add(H);const k=b.g;b.g=H;b.rohr([0,-.115,0],[0,.115,0],GRIFF,M.hell);for(const s of[1,-1]){b.rohr([0,s*.108,0],[0,s*.140,0],.064,M.polster);b.rohr([0,s*.140,0],[0,s*.152,0],.050,M.polster);b.rohr([0,s*.152,0],[0,s*.170,0],.020,M.hell)}b.g=k;
   return(t,P)=>{H.position.copy(P.H.L).add(P.H.R).multiplyScalar(.5);H.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),P.H.L.clone().sub(P.H.R).normalize())}},
  pose(t){const y=l(-1,1,t),K=TW,w=y*K[0]*rad,A=s=>({welt:1,p:[sin(w)*K[1]+s*TW[6]*cos(w),K[2]-.030-Math.sqrt(y*y+.06)*K[3],K[4]+cos(w)*K[5]-s*TW[6]*sin(w)],bar:[-s*cos(w),0,s*sin(w)],pol:[s*.9*cos(w)+.1*sin(w),-.75,-s*.9*sin(w)+.1*cos(w)]});
   return{hips:{p:[0,.069,0],r:[-33,y*5,0]},spine:[15,y*36,0],neck:[14,y*8,0],clav:[0,6],arm:{L:A(1),R:A(-1)},bein:{p:[.088,.132,.650],pol:[.05,1,.3],locker:1}}}},
 sideplank:{haupt:['schraege'],neben:['bauch','schulterSeite','gesaess'],seite:'R',halten:1,kam:{von:[-42,10,3.4],bis:[26,9,3.85],ziel:[.04,.625,.02]},linien:['schraege','bauch'],bau(b){b.box([2.0,.022,.72],[0,.011,.10],M.matte,.01);return()=>{}},
  pose(t){const h=l(.379,.384,t),w=l(73.5,73.2,t)*rad,ax=[-sin(w),cos(w)],S=[ax[0]*.474-cos(w)*.188,h+ax[1]*.474-sin(w)*.188],F=[-ax[0]*.853,h-ax[1]*.853];
   return{hips:{p:[0,h,-.03],r:[0,0,w/rad]},spine:[0,0,l(3,0,t)],neck:[0,0,l(-2,-4,t)],clav:{L:[4,0],R:[4,0]},arm:{L:{welt:1,rel:1,p:[-.03,.613,.03],bar:[1,0,.1],pol:[-.6,0,-1],offen:1},R:{welt:1,p:[S[0]+.01,.080,.375],bar:[.5,1,0],pol:[0,-1,-.6]}},
    bein:{L:{welt:1,p:[F[0],Math.max(F[1]+.045,.13),-.01],pol:[0,0,1],fuss:[0,0,1],oben:[ax[0],ax[1],0]},R:{welt:1,p:[F[0],Math.max(F[1]-.045,.055),.0],pol:[0,0,1],fuss:[0,0,1],oben:[ax[0],ax[1],0]}}}}},
 // Side Plank mit Huefte senken und heben: Fuesse und Ellenbogen bleiben stehen, der Koerper knickt in der Huefte
 hueftheber:{haupt:['schraege'],neben:['bauch','schulterSeite','gesaess'],seite:'R',kam:{von:[-42,10,3.4],bis:[26,9,3.85],ziel:[.04,.60,.02]},linien:['schraege','bauch'],bau(b){return UEB.sideplank.bau(b)},
  pose(t){const O=UEB.sideplank.pose(1),w0=73.2*rad,F=[sin(w0)*.853,.384-cos(w0)*.853],h=l(.225,.384,t),dx=.05*(1-t)**2,x=F[0]-Math.sqrt(.853**2-(h-F[1])**2),sy=.384+cos(w0)*.474-dx*.35,wO=Math.acos((sy-h)/.474),wU=Math.atan2(F[0]-x,h-F[1]),w=(wO+wU)/2;
   return{...O,hips:{p:[x,h,-.03],r:[0,0,w/rad]},spine:[0,0,(wO-w)/rad],neck:[0,0,l(-12,-4,t)]}}},
 // Unterarmstuetz mit den Ellenbogen ein Stueck vor den Schultern, Becken leicht nach hinten gekippt
 unterarmstuetz:{haupt:['bauch'],neben:['schraege','gesaess','saege'],halten:1,hoch:64,kam:{von:[38,16,3.5],bis:[108,11,3.8],ziel:[0,.25,.0]},linien:['bauch','schraege'],bau(b){b.box([.72,.022,2.12],[0,.011,.01],M.matte,.01);return()=>{}},
  pose(t){const h=l(.296,.302,t);return{hips:{p:[0,h,-.06],r:[81.2,0,0]},spine:[l(1,2,t),0,0],neck:[-5,0,0],clav:[4,6],arm:{p:[.155,.079,.955],bar:[0,1,0],pol:[.15,-1,0]},bein:{p:[.10,.165,-.90],pol:[.05,-1,.1],fuss:[.05,-1,-.30],oben:[0,-.30,1]}}}},
 laufen:lauf(1),intervalle:lauf(1.35)
};
// Ruhiger Stand fuer die Ansicht des eigenen Koerpers
export const STAND={haupt:[],neben:[],halten:1,kam:{von:[-34,5,2.7],bis:[16,5,2.35],ziel:[0,1.29,0]},linien:[],bau:()=>()=>{},
 pose:()=>({hips:{p:[-.014,.938,-.054],r:[1,3,1.6]},spine:[-1,-4,-2.2],neck:[1,1,.6],clav:{L:[-6,-2],R:[-5,-3]},arm:{L:{welt:1,p:[.262,.818,.040],bar:[.22,-.12,1],pol:[-.05,0,-1],offen:.62},R:{welt:1,p:[-.270,.822,.024],bar:[-.20,-.10,1],pol:[.0,0,-1],offen:.55}},bein:{L:{p:[.125,.089,-.005],pol:[.22,0,1],fuss:[.26,0,1]},R:{p:[.100,.089,-.055],pol:[.12,0,1],fuss:[.14,0,1]}}})};
function matte(b){b.box([.72,.022,2.0],[0,.011,0],M.matte,.01);return()=>{}}
function curl(hammer){const E=[.246,1.166,-.012],w=t=>l(10,hammer?125:130,t)*rad,d=t=>[l(hammer?.10:.23,.02,hammer?t:t**1.6),-cos(w(t)),sin(w(t))],bar=t=>hammer?[0,sin(w(t)),cos(w(t))]:[l(.78,1,t),l(0,.12,t),l(.62,0,t)];
 const p=t=>{const q=d(t);return[E[0]+q[0]*.335,E[1]+q[1]*.335,E[2]+q[2]*.335]};
 return{haupt:hammer?['brachialis','bizeps']:['bizeps'],neben:hammer?['unterarm']:['brachialis','unterarm'],seite:'L',kam:{von:[-86,6,2.8],bis:[-20,8,2.35],ziel:[.04,1.16,.08]},linien:hammer?['brachialis','bizeps','unterarm']:['bizeps','brachialis','unterarm'],
  bau(b){// Eine Hantel, der andere Arm haengt locker
   const g=new T.Group();b.g.add(g);{const k=b.g;b.g=g;b.rohr([0,-.07,0],[0,.07,0],GRIFF,M.hell);for(const s of[1,-1]){b.rohr([0,s*.065,0],[0,s*.105,0],.058,M.polster);b.rohr([0,s*.105,0],[0,s*.118,0],.047,M.hell)}b.g=k}
   return(t,P)=>{g.position.copy(P.H.L);g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v(bar(t)).normalize())}},
  pose:t=>({hips:{p:[0,.942,-.054],r:[1,0,0]},spine:[l(2,-2,t),0,0],neck:[3,0,0],clav:{L:[-4,l(0,-3,t)],R:[-4,0]},arm:{L:{p:p(t),bar:bar(t),pol:l3([.2,-.1,-1],[.10,-1,-.25],1-(1-t)**2)},R:LOCKER},bein:FUSS})}}
// Laufzyklus: Stuetzpunkte (Phase, vor/zurueck, Knoechelhoehe, Fusswinkel) als Summe weicher Wellen
const welle=(K,j,H=5)=>{const N=64,y=[],n=K.length;for(let i=0;i<N;i++){const u=i/N;let a=n-1;for(let q=0;q<n;q++)if(K[q][0]<=u)a=q;const P=o=>{const q=((a+o)%n+n)%n;return[K[q][0]+Math.floor((a+o)/n),K[q][j]]},[p0,p1,p2,p3]=[P(-1),P(0),P(1),P(2)],h=p2[0]-p1[0],s=(u-p1[0])/h,m1=(p2[1]-p0[1])/(p2[0]-p0[0])*h,m2=(p3[1]-p1[1])/(p3[0]-p1[0])*h,s2=s*s,s3=s2*s;y.push((2*s3-3*s2+1)*p1[1]+(s3-2*s2+s)*m1+(3*s2-2*s3)*p2[1]+(s3-s2)*m2)}
 const A=[];for(let h=0;h<=H;h++){let c=0,d=0;y.forEach((v,i)=>{const w=i/N*h*Math.PI*2;c+=v*cos(w);d+=v*sin(w)});const f=(h?2:1)/N*(h>3?.6:1);A.push([c*f,d*f])}return u=>A.reduce((q,[c,d],h)=>q+c*cos(u*h*Math.PI*2)+d*sin(u*h*Math.PI*2),0)};
const GANG=[[0,.185,.098,11],[.10,.02,.091,0],[.22,-.20,.098,-4],[.31,-.355,.138,-24],[.39,-.46,.235,-50],[.48,-.49,.375,-66],[.58,-.395,.430,-55],[.68,-.095,.420,-33],[.78,.18,.350,-12],[.87,.295,.230,6],[.94,.275,.140,13]],GZ=welle(GANG,1),GY=welle(GANG,2),GF=welle(GANG,3);
let bandBild;function band(){if(bandBild)return bandBild;const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');x.fillStyle='#141416';x.fillRect(0,0,256,128);let q=7;for(let i=0;i<900;i++){q=(q*16807)%2147483647;const g=20+q%22;x.fillStyle=`rgb(${g},${g},${g+2})`;x.fillRect(q%256,(q>>8)%128,2,2)}x.fillStyle='#2b2c30';x.fillRect(0,0,256,3);bandBild=new T.CanvasTexture(c);bandBild.colorSpace=T.SRGBColorSpace;bandBild.wrapS=bandBild.wrapT=T.RepeatWrapping;bandBild.anisotropy=8;return bandBild}
function lauf(k){const gz=k>1?1.16:.94,gy=k>1?.95:.92,schritt=1.95*gz;
 return{haupt:['quadrizeps','beinbeuger','waden'],neben:['gesaess','bauch','schienbein'],lauf:k,kam:{von:[-20,6,3.7],bis:[58,7,3.4],ziel:[0,.92,.05]},linien:['quadrizeps','beinbeuger','waden'],
  bau(b){b.box([.74,.13,1.75],[0,-.075,.05],M.stahl,.04);const bd=b.box([.52,.02,1.62],[0,-.004,.02],M.griff,.005);for(const s of[1,-1]){b.box([.07,.035,1.7],[s*.33,.0,.05],M.hell,.012);b.rohr([s*.35,-.02,.72],[s*.35,1.12,.94],.024,M.stahl);b.rohr([s*.35,.98,.91],[s*.35,.96,.55],.018,M.griff)}b.box([.74,.30,.05],[0,1.16,.95],M.stahl,.03,[-.35,0,0]);b.box([.44,.20,.01],[0,1.165,.918],M.aktiv,.01,[-.35,0,0]).material=M.polster;
   const kach=1.62/(schritt/8),tx=band();tx.repeat.set(1,kach);const lb=new T.Mesh(new T.PlaneGeometry(.52,1.62),new T.MeshStandardMaterial({map:tx,roughness:.85}));lb.rotation.x=-Math.PI/2;lb.position.set(0,.0065,.02);lb.receiveShadow=true;b.g.add(lb);return t=>{tx.offset.y=t*8%1}},
  pose(ph){const f=(o)=>{const u=ph+o,wi=GF(u)*rad;return{p:[.072,.089+Math.max(-.004,(GY(u)-.089)*gy),GZ(u)*gz],pol:[.03,0,1],fuss:[.05,sin(wi),Math.max(.08,cos(wi))]}},
    // Arme schwingen aus der Schulter gegengleich zu den Beinen: Ellenbogen weit nach hinten, Hand von der Huefte bis vor die Brust, nie ueber die Mitte.
    // Vorn schliesst sich der Ellenbogen etwas, im Vorbeischwingen oeffnet er sich.
    z=ph*Math.PI*2,s=cos(z-2.64),vs=sin(z-2.64),spr=k>1,arm=(q,v)=>({faust:.72,frei:spr?{vor:-13+49*q,ab:14-3*q,ein:11+9*q,beuge:88+17*q-13*(1-q*q)-4*v,dreh:14,hand:4}:{vor:-19+28*q,ab:15-2*q,ein:15+8*q,beuge:92+9*q-6*(1-q*q)-3*v,dreh:20,hand:5}}),B=spr?9:7,C=spr?11:9;
   // Becken und Brustkorb drehen gegeneinander, der Kopf bleibt ruhig nach vorn gerichtet. Auf dem Standbein sinkt die freie Beckenseite leicht ab.
   return{hips:{p:[.008*cos((ph-.14)*Math.PI*2),(spr?.868:.888)+.024*cos((ph-.43)*Math.PI*4),-.06],r:[(spr?8:5)+1.5*cos((ph-.05)*Math.PI*4),s*B,-2.6*vs]},spine:[spr?4:3,-s*(B+C),3.4*vs],neck:[spr?-9:-6,s*C*.96,-.8*vs],clav:{L:[-2,s*5],R:[-2,-s*5]},arm:{L:arm(s,vs),R:arm(-s,-vs)},bein:{L:f(0),R:f(.5)}}}}}
// Platzbedarf im Bild ueber die ganze Bewegung: hoechster Punkt, unterster wichtiger Punkt (Meter), halbe Breite. Damit passt die App jede Uebung in den freien Raum ein.
STAND.raum=[1.80,.80,.36];
for(const[id,r]of Object.entries({latzug:[1.73,.57,.58],schulterdruecken:[2.07,.93,.47],facepull:[1.86,.86,.55],trizeps:[1.76,.76,.42],trizepsKopf:[2.03,.80,.57],seitheben:[1.79,.76,.74],rudern:[1.43,.43,.48],brustpresse:[1.43,.42,.57],brustpresseEinarm:[1.43,.42,.57],curls:[1.80,.80,.45],hammercurls:[1.80,.80,.45],russiantwist:[.92,.02,.50],sideplank:[1.45,.0,.75],hueftheber:[1.45,.0,.75],unterarmstuetz:[.72,-.14,1.16],deadbug:[.85,-.14,.95],beinheben:[.86,-.12,.84],laufen:[1.75,.18,.56],intervalle:[1.75,.18,.56]}))if(UEB[id])UEB[id].raum=r;
UEB.curls37=UEB.curls;
