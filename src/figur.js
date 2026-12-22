// Figur: Skelett, Greifen, Muskelfarben. Alle Knochen werden direkt als Ruhe->Pose-Matrix gesetzt.
import * as T from 'three';
const V=(a)=>new T.Vector3(...a), X=new T.Vector3(1,0,0), Y=new T.Vector3(0,1,0), Z=new T.Vector3(0,0,1);
const frame=(x,n)=>{const a=x.clone().normalize(),c=n.clone().addScaledVector(a,-n.dot(a)).normalize(),b=c.clone().cross(a);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,b,c))};
const between=(x0,n0,x1,n1)=>frame(x1,n1).multiply(frame(x0,n0).invert());
const eul=(p=0,y=0,r=0)=>new T.Quaternion().setFromEuler(new T.Euler(p*Math.PI/180,y*Math.PI/180,r*Math.PI/180,'YXZ'));
const twistOf=(q,ax)=>{const d=q.x*ax.x+q.y*ax.y+q.z*ax.z;const t=new T.Quaternion(ax.x*d,ax.y*d,ax.z*d,q.w);return t.lengthSq()<1e-9?t.identity():t.normalize()};
const part=(q,f)=>new T.Quaternion().slerp(q.w<0?new T.Quaternion(-q.x,-q.y,-q.z,-q.w):q,f);

export const GRUPPEN=['brust','schultern','ruecken','arme','unterarme','bauch','beine'];
const lade=(u)=>new T.TextureLoader().loadAsync(u), roh=async u=>{const a=await fetch(u);return new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
// Drei Graubilder untereinander (Neigung x, Neigung y, Licht in Falten) auf der Grafikkarte zu einer Karte packen
function packen(r,t){t.colorSpace=T.NoColorSpace;t.format=T.RedFormat;t.generateMipmaps=false;t.minFilter=t.magFilter=T.NearestFilter;const w=t.image.width,h=t.image.height/3,z=new T.WebGLRenderTarget(w,h,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:8});
  const m=new T.ShaderMaterial({uniforms:{t:{value:t}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D t;void main(){float v=u.y/3.;gl_FragColor=vec4(texture2D(t,vec2(u.x,v+2./3.)).r,texture2D(t,vec2(u.x,v+1./3.)).r,texture2D(t,vec2(u.x,v)).r,1.);}',depthTest:false,depthWrite:false,toneMapped:false}),q=new T.Mesh(new T.PlaneGeometry(2,2),m),s=new T.Scene();s.add(q);const alt=r.getRenderTarget();r.setRenderTarget(z);r.render(s,new T.OrthographicCamera(-1,1,1,-1,0,1));r.setRenderTarget(alt);t.dispose();m.dispose();q.geometry.dispose();return z.texture}
export async function ladeFigur(r,basis){
  const [meta,buf,ids,haut,kopf,fo,kf,zb,zt,faser]=await Promise.all([fetch(basis+'figur.json').then(r=>r.json()),roh(basis+'figur.bin'),bildDaten(basis+'muskeln.png'),lade(basis+'haut.webp'),lade(basis+'kopf.webp'),lade(basis+'form.webp'),lade(basis+'kopfform.webp'),roh(basis+'zubehoer.bin'),lade(basis+'zubehoer.webp'),lade(basis+'faser.webp')]);
  for(const x of[haut,kopf,zt]){x.colorSpace=T.SRGBColorSpace;x.anisotropy=8}
  const n=meta.v;let o=0;const take=(C,k,l=n)=>{const a=new C(buf,o,k*l),z=new C(k*l);o+=a.byteLength;for(let i=0;i<l;i++)for(let j=0;j<k;j++)z[i*k+j]=a[j*l+i];return z};
  const p=take(Int16Array,4),g=take(Int16Array,3),o1=take(Int16Array,2),o2=take(Int16Array,2),de=take(Int16Array,1),dm=take(Int16Array,3),df=take(Int16Array,3),uv=take(Uint16Array,2),ix=take(Uint16Array,3,meta.t),si=take(Uint8Array,4),sw=take(Uint8Array,4),gr7=take(Uint8Array,7),li2=take(Uint8Array,2),pt=take(Uint8Array,1);
  const okt=a=>{const z=new Float32Array(n*3);for(let i=0;i<n;i++){let x=a[i*2]/32767,y=a[i*2+1]/32767,c=1-Math.abs(x)-Math.abs(y);if(c<0){const q=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(q))*(y<0?-1:1)}const l=Math.hypot(x,y,c);z[i*3]=x/l;z[i*3+1]=y/l;z[i*3+2]=c/l}return z};
  const n0=okt(o1),n1=okt(o2),p0=new Float32Array(n*3),gl=new Float32Array(n*3),gr=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){p0[i*3+k]=p[i*4+k]/32767;const d=g[i*3+k]/32767*.25;(p[i*4]>0?gl:gr)[i*3+k]=d}
  const pos=p0.slice(),nor=n1.slice(),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2,true));geo.setAttribute('skinIndex',new T.BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));
  const te=new Float32Array(n*4);for(let i=0;i<n;i++){te[i*4]=pt[i];te[i*4+1]=p[i*4+3]/32767;te[i*4+2]=1}geo.setAttribute('teil',new T.BufferAttribute(te,4));geo.setIndex(new T.BufferAttribute(ix,1));geo.setAttribute('lid',new T.BufferAttribute(li2,2,true));
  const nah=naehte(pos,pt,n);
  const nrm=(d)=>{const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(pos.map((v,i)=>v+d[i]),3));q.setIndex(geo.index);q.computeVertexNormals();const a=q.attributes.normal.array;return new T.BufferAttribute(a.map((v,i)=>Math.hypot(d[i-i%3],d[i-i%3+1],d[i-i%3+2])>.002?v-nor[i]:0),3)};
  geo.morphTargetsRelative=true;geo.morphAttributes.position=[new T.BufferAttribute(gl,3),new T.BufferAttribute(gr,3)];geo.morphAttributes.normal=[nrm(gl),nrm(gr)];
  const heat=new T.DataTexture(new Uint8Array(1024*1024*4),1024,1024);heat.magFilter=T.LinearFilter;heat.minFilter=T.LinearMipmapLinearFilter;heat.generateMipmaps=true;heat.anisotropy=4;
  const uni={heat:{value:heat},puls:{value:0},poren:{value:poren()},haut:{value:haut},kopf:{value:kopf},form:{value:packen(r,fo)},kopfform:{value:packen(r,kf)},fen:{value:new T.Vector4(...meta.fenster)},faser:{value:faser},lidzu:{value:0},blickL:{value:new T.Vector2()},blickR:{value:new T.Vector2()},kopfM:{value:new T.Matrix3()}};
  const mat=new T.MeshPhysicalMaterial({color:'#ffffff',roughness:.44,metalness:0,specularIntensity:1,clearcoat:.38,clearcoatRoughness:.27});
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 teil;uniform float puls;'+LID+'varying float vTeil;varying float vRy;varying float vDefi;varying vec2 vU;varying vec3 vR;').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*teil.w*puls;lider(transformed);vR=position;vTeil=teil.x;vRy=teil.y;vDefi=teil.z*(1.+.22*puls*step(.0004,teil.w));vU=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying float vTeil;varying float vRy;varying float vDefi;varying vec2 vU;varying vec3 vR;uniform sampler2D heat;uniform float puls;uniform sampler2D haut;uniform sampler2D kopf;uniform sampler2D form;uniform sampler2D kopfform;uniform vec4 fen;uniform sampler2D faser;uniform sampler2D poren;vec4 hm;float schw;float kb=0.;float falte=1.;vec3 kippe=vec3(0.,0.,1.);
      mat3 rahmen(vec3 e,vec3 N,vec2 u){vec3 q0=dFdx(e),q1=dFdy(e);vec2 s0=dFdx(u),s1=dFdy(u);vec3 a=cross(q1,N),b=cross(N,q0),t=a*s0.x+b*s1.x,c=a*s0.y+b*s1.y;float d=max(dot(t,t),dot(c,c)),k=d==0.?0.:inversesqrt(d);return mat3(t*k,c*k,N);}`)
     .replace('#include <color_fragment>',`if(vTeil<.5){if((vRy<.186&&vRy>-.141)||vRy<-.606)discard;}else if(vTeil<1.5){if(vRy>.192||vRy<-.148)discard;}
       hm=vTeil<.5?texture2D(heat,vU):vec4(0.);
       vec3 kl;
       if(vTeil<.5){vec2 kU=vec2((vU.x-fen.x)/(fen.z-fen.x),1.-((1.-vU.y)-fen.y)/(fen.w-fen.y));vec2 kr=min(kU,1.-kU);kb=smoothstep(0.,.05,min(kr.x,kr.y));
         vec3 f0=texture2D(form,vU).rgb,f1=texture2D(kopfform,kU).rgb;float d0=clamp(vDefi,0.,1.35);vec2 ka=mix((f0.rg-.5)*2.*d0,(f1.rg-.5)*2.,kb);kippe=vec3(ka,sqrt(max(.04,1.-dot(ka,ka))));falte=mix(mix(1.,f0.b,min(1.,.25+.75*d0)),f1.b,kb);
         kl=mix(texture2D(haut,vU).rgb,texture2D(kopf,kU).rgb,kb);float hl=dot(kl,vec3(.3,.55,.15));float li=clamp(hl*2.2,.45,1.25);vec3 rf=texture2D(faser,vU).rgb;schw=rf.b;li*=.72+.56*rf.g;hm.rg*=smoothstep(.04,.80,rf.r);
         kl=mix(kl,vec3(.95,.30,.03)*li,hm.g*.80);kl=mix(kl,vec3(.74,.030,.022)*li,hm.r*.88);}
       else{ // Stoff: feines Gewebe, Bund, Buendchen, Naht, Kordel
         float win=atan(vR.x,vR.z+.02);kl=vec3(.027,.028,.031)*(.88+.12*sin(vR.y*2300.)*sin((vR.x+vR.z)*2300.));
         if(vRy>.163)kl*=.70+.42*smoothstep(-.6,.8,sin(win*150.));
         if(abs(vRy+.136)<.0010)kl*=2.2;
         float ko=abs(abs(vR.x)-(.011+.010*smoothstep(.17,.09,vRy)));if(vR.z>0.&&vRy<.166&&vRy>.085&&ko<.0021)kl=vec3(.16,.16,.17)*(1.-ko*260.);}
       diffuseColor.rgb=kl;`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=vTeil<.5?mix(mix(.58,.36,schw),.47-.07*smoothstep(.13,.16,vR.z),kb)+.24*(1.-smoothstep(.03,.14,diffuseColor.r))+.10*(1.-falte):.86;')
     .replace('#include <normal_fragment_maps>','if(vTeil<.5){vec3 nG=normal;vec3 nK=normalize(rahmen(-vViewPosition,normal,vU)*kippe);normal=normalize(mix(nG,nK,smoothstep(.0,.30,dot(nG,normalize(vViewPosition)))));normal=normalize(normal+(texture2D(poren,vU*24.).rgb-.5)*mix(.20,.10,kb));if(!(dot(normal,normal)>.5))normal=nG;}')
     .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\nif(vTeil<.5)clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.85));')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=(vec3(1.,.05,.03)*hm.r*(.03+.20*puls)+vec3(1.,.36,.02)*hm.g*(.015+.07*puls))*falte*falte;')
     .replace('#include <lights_physical_pars_fragment>',HAUTLICHT).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif(vTeil<.5){material.clearcoat*=mix(.18+1.9*schw*schw,.36,kb)*falte;}else{material.clearcoat=0.;material.specularColor*=.35;}').replace('#include <aomap_fragment>','#include <aomap_fragment>\nif(vTeil<.5){float f2=falte*falte;reflectedLight.indirectDiffuse*=pow(vec3(falte),vec3(1.15,1.75,1.95));reflectedLight.indirectSpecular*=f2;clearcoatSpecularIndirect*=f2;}float rand_=smoothstep(.02,.34,saturate(dot(normal,normalize(vViewPosition))));reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.85))*rand_;clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.1))*rand_;reflectedLight.indirectSpecular=min(reflectedLight.indirectSpecular,vec3(.7));clearcoatSpecularIndirect=min(clearcoatSpecularIndirect,vec3(.9))*(.35+.65*rand_);')};
  const bones=Array.from({length:30},()=>{const b=new T.Bone();b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});
  const mesh=new T.SkinnedMesh(geo,mat);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  mesh.bindMode='detached';mesh.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4());
  mesh.add(zubehoer(meta.zubehoer,zb,zt,mesh.skeleton,uni));
  return new Figur(meta,mesh,uni,ids,{pos,si,sw,nor,uv,pt,ix,te,p0,n0,n1,de,dm,df,gr7,...nah});
}
// Feine Hautporen als kachelbares Rauschen
function poren(){const N=256,a=new Float32Array(N*N*3),d=new Uint8Array(N*N*4);let q=11;const z=()=>(q=(q*16807)%2147483647)/2147483647-.5;for(let i=0;i<a.length;i++)a[i]=z();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){for(let k=0;k<3;k++){let s=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)s+=a[(((y+j+N)%N)*N+(x+i+N)%N)*3+k]*(i||j?.11:.24);d[(y*N+x)*4+k]=127.5+Math.max(-1,Math.min(1,s*2.6))*127}d[(y*N+x)*4+3]=255}
  const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
// Punkte an Texturnaehten zusammenfassen, damit sich die Haut dort nicht oeffnet
function naehte(pos,pt,n){const k=new Map(),zu=new Uint32Array(n);let z=0;for(let i=0;i<n;i++){const s=pt[i]+':'+Math.round(pos[i*3]*8192)+':'+Math.round(pos[i*3+1]*8192)+':'+Math.round(pos[i*3+2]*8192);let q=k.get(s);if(q==null)k.set(s,q=z++);zu[i]=q}return{zu,z}}
// Licht dringt ein Stueck in die Haut ein: Schattengrenzen werden weich und roetlich
const HAUTLICHT=T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`vec3 irradiance = dotNL * directLight.color;
	if(vTeil<.5){vec3 wr=vec3(.34,.13,.08);irradiance=clamp((vec3(dot(geometryNormal,directLight.direction))+wr)/(1.+wr),0.,1.);irradiance=mix(irradiance,irradiance*irradiance*(3.-2.*irradiance),.25)*directLight.color;float mk=clamp(abs(dot(geometryNormal,directLight.direction))+2.*falte*falte-1.,0.,1.);irradiance*=mix(vec3(mk),sqrt(vec3(mk)),vec3(.85,.25,.12));}`);
// Augenlider drehen sich um den Augapfel
const AUGE='vec3(.02932,.82216,.13058)',LID=`attribute vec2 lid;uniform float lidzu;void lider(inout vec3 p){if(lid.x+lid.y>.01){vec3 c=${AUGE};c.x*=sign(position.x);float a=lidzu*(.70*lid.x-.10*lid.y),s=sin(a),k=cos(a);vec3 q=p-c;p=c+vec3(q.x,q.y*k-q.z*s,q.y*s+q.z*k);}}\n`;
const IRIS=`uniform vec2 blickL;uniform vec2 blickR;uniform mat3 kopfM;uniform float lidzu;vec3 aN;float aNass;
      float rs(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      vec3 auge(vec3 po,vec3 sicht){float s=sign(po.x),id=s*.5+.5;vec3 c=${AUGE};c.x*=s;const float R=.01536;vec3 p=po-c,d=normalize(p);vec2 g=s>0.?blickL:blickR;vec3 f=vec3(sin(g.x)*cos(g.y),sin(g.y),cos(g.x)*cos(g.y)),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);
        vec3 q=vec3(dot(d,r),dot(d,u),dot(d,f)),v=vec3(dot(sicht,r),dot(sicht,u),dot(sicht,f));float Ri=mix(.00578,.00588,id),ra=length(q.xy)*R,horn=1.-smoothstep(Ri*.90,Ri*1.22,ra);if(q.z<0.)horn=0.;
        vec3 nl=normalize(q+vec3(q.xy*1.15*horn,0.));vec3 rd=refract(-v,nl,.745);float zi=sqrt(R*R-Ri*Ri)-.0006,ho=q.z*R+.0024*max(0.,1.-ra*ra/(Ri*Ri))-zi,t=ho/max(.25,-rd.z);vec2 h=q.xy*R+rd.xy*t;float ri=length(h)/Ri,w=atan(h.y,h.x)+id*2.1;
        vec2 za=vec2(cos(w),sin(w));float fa=rs(za*(9.+ri*2.)+id*31.)*.45+rs(za*(23.)+vec2(ri*1.6,id*17.))*.35+rs(za*47.+vec2(id*9.,ri*3.))*.30;float kr=rs(za*3.2+id*5.);
        float pu=mix(.335,.348,id),kra=smoothstep(.10,.0,abs(ri-pu-.17-.05*kr));vec3 au=mix(vec3(.075,.085,.050),vec3(.105,.100,.052),id),mi=mix(vec3(.26,.165,.062),vec3(.235,.17,.070),id);vec3 ir=mix(mi,au,smoothstep(pu+.10,.92,ri+.22*(kr-.5)))*(.45+1.35*fa);ir+=vec3(.10,.060,.018)*kra*fa;
        ir*=1.-smoothstep(.78,1.02,ri)*.82;ir*=smoothstep(pu-.02,pu+.03+.02*fa,ri);ir*=.62+.62*smoothstep(-.9,.9,-h.y/Ri*sign(1.)+.35*h.x/Ri);
        float ecke=smoothstep(.45,.95,abs(d.x));vec2 vz=vec2(atan(d.y,abs(d.x))*9.,abs(d.x)*7.+id*13.);float ad=smoothstep(.055,.0,abs(rs(vz+rs(vz*2.3)*1.4)-.5))*smoothstep(.30,.75,abs(d.x))*(.4+.6*rs(vz*.7+3.));
        vec3 we=mix(vec3(.53,.50,.47),vec3(.50,.33,.28),ecke*.75);we=mix(we,vec3(.50,.17,.13),ad*.42);we*=.95+.08*rs(d.xy*30.);
        vec3 k=mix(ir,we,smoothstep(Ri*.93,Ri*1.10,ra));float dy=p.y-lidzu*-.011;float o=mix(.22,1.,smoothstep(.0062,.0004,p.y+lidzu*.011))*mix(.62,1.,smoothstep(-.0095,-.0052,p.y))*mix(.55,1.,smoothstep(.0168,.0105,abs(p.x-s*.0006)));
        vec3 nn=q.x*0.*r+nl.x*r+nl.y*u+nl.z*f;aN=normalize(nn);aNass=o;return k*o;}`;
function zubehoer(m,buf,tex,sk,uni){const n=m.v;let o=0;const take=(C,l)=>{const a=new C(buf,o,l);o+=a.byteLength;return a};const p=take(Int16Array,n*4),nn=take(Int8Array,n*4),uv=take(Uint16Array,n*2),si=take(Uint8Array,n*4),sw=take(Uint8Array,n*4),li2=take(Uint8Array,n*2),ix=new Uint16Array(buf.slice(o,o+m.t*6));
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),art=new Float32Array(n);for(let i=0;i<n;i++){const v=p[i*4+3];art[i]=v>=1000?3+Math.floor((v-1000)/100)+(v-1000)%100/99*.9:v;for(let k=0;k<3;k++){pos[i*3+k]=p[i*4+k]/32767;nor[i*3+k]=nn[i*4+k]/127}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2,true));g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));g.setAttribute('art',new T.BufferAttribute(art,1));g.setAttribute('lid',new T.BufferAttribute(li2,2,true));g.setIndex(new T.BufferAttribute(ix,1));const fest=(m.t-m.haar)*3;g.addGroup(0,fest,0);g.addGroup(fest,m.haar*3,1);
  const hart=new T.MeshPhysicalMaterial({map:tex}),fein=new T.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide});
  for(const mat of[hart,fein])mat.onBeforeCompile=s=>{for(const k of['lidzu','blickL','blickR','kopfM'])s.uniforms[k]=uni[k];s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+LID+'attribute float art;varying float vArt;varying vec2 vUu;varying vec3 vPo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvArt=art;vUu=uv;vPo=position;lider(transformed);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vArt;varying vec2 vUu;varying vec3 vPo;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+(mat===hart?IRIS:'')).replace('#include <map_fragment>',mat===hart?`#include <map_fragment>
      diffuseColor.a=1.;aNass=1.;if(vArt>.5&&vArt<1.5)diffuseColor.rgb=auge(vPo,transpose(kopfM)*inverseTransformDirection(normalize(vViewPosition),viewMatrix));if(vArt>1.5&&vUu.x>.785&&vUu.x<.878&&vUu.y<.37){float w=atan(vPo.z+.01,abs(vPo.x)-.19);float st=max(smoothstep(.0032,.0024,abs(vPo.y+.622)),smoothstep(.0032,.0024,abs(vPo.y+.634)));diffuseColor.rgb=mix(vec3(.72,.71,.68)*(.90+.10*sin(w*64.)),vec3(.040,.045,.055),st);}`:`#include <map_fragment>
      if(vArt>2.5){float q=vArt-3.,k=floor(q+.0005),mk=clamp((q-k)/.9,0.,1.),h=(k+1.)/6.;vec2 z=vUu*2300.;vec2 fw=fwidth(z);float weit=smoothstep(.22,.75,max(fw.x,fw.y));vec2 c=floor(z);float n=hs(c),r=length(fract(z)-.5-.3*(vec2(hs(c+7.),hs(c+3.))-.5));
        float halm=smoothstep(h-.12,h+.12,n)*smoothstep(.62-.30*h,.30-.22*h,r);diffuseColor=vec4(mix(vec3(.026,.016,.011),vec3(.075,.047,.031),h*(.6+.8*n)),smoothstep(.05,.7,mk)*mix(halm*.75,(1.-h*.82)*.13,weit)*.80);}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=vArt>2.5?.72:vArt<.5?.6:vArt<1.5?.07:.58;');
    if(mat===hart)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','if(vArt>.5&&vArt<1.5)normal=normalize((viewMatrix*vec4(kopfM*aN,0.)).xyz);').replace('#include <aomap_fragment>','if(vArt>.5&&vArt<1.5){reflectedLight.indirectSpecular*=aNass*aNass*1.5;reflectedLight.directSpecular*=smoothstep(.35,.8,aNass);}')};
  const me=new T.SkinnedMesh(g,[hart,fein]);me.frustumCulled=false;me.castShadow=me.receiveShadow=true;me.bindMode='detached';me.bind(sk,new T.Matrix4());return me}
async function bildDaten(u){const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=c.height=i.width;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.width).data,n=i.width,o=new Uint8Array(1024*1024),s=n/1024;for(let y=0;y<1024;y++)for(let a=0;a<1024;a++)o[(1023-y)*1024+a]=d[(Math.floor((y+.5)*s)*n+Math.floor((a+.5)*s))*4];return o}

const EINS=new T.Vector3(1,1,1);
class Figur{
  constructor(meta,mesh,uni,ids,roh){Object.assign(this,{meta,mesh,uni,ids,roh});this.D=mesh.skeleton.bones.map(b=>b.matrixWorld);
    const J=meta.joints,r=this.r={mid:{}};for(const k in J.mid)r.mid[k]=V(J.mid[k]);
    for(const s of 'LR'){const j=J[s],q=r[s]={};for(const k in j)if(k!='hand')q[k]=V(j[k]);q.hand={};for(const k in j.hand)q.hand[k]=V(j.hand[k]);
      q.la=q.ua.distanceTo(q.el);q.lb=q.el.distanceTo(q.wr);q.lu=q.hip.distanceTo(q.kn);q.ll=q.kn.distanceTo(q.an);
      q.nA=q.el.clone().sub(q.ua).cross(q.wr.clone().sub(q.el)).normalize();q.nL=Z.clone().cross(q.an.clone().sub(q.hip)).normalize();}
    this.gelenk={}}
  farben(haupt=[],neben=[],seite){const id=this.meta.muskeln,h=this.uni.heat.value,d=h.image.data,lut=new Uint8Array(256);
    haupt.forEach(m=>{const i=id.indexOf(m);if(seite!='R')lut[i+32]=1;if(seite!='L')lut[i]=1});neben.forEach(m=>{const i=id.indexOf(m);if(seite!='R')lut[i+32]=2;if(seite!='L')lut[i]=2});lut[0]=lut[32]=0;
    for(let i=0;i<this.ids.length;i++){const v=lut[this.ids[i]];d[i*4]=v==1?255:0;d[i*4+1]=v==2?255:0;d[i*4+3]=255}h.needsUpdate=true;
    // Woelbung der arbeitenden Muskeln, weich auslaufend (Meter)
    const {zu,z,uv,pt,ix}=this.roh,n=zu.length;let a=new Float32Array(z),c=new Float32Array(z);for(let i=0;i<n;i++){if(pt[i])continue;const x=Math.min(1023,uv[i*2]/65535*1024|0),y=Math.min(1023,uv[i*2+1]/65535*1024|0),q=lut[this.ids[y*1024+x]];a[zu[i]]+=q==1?1:q==2?.42:0;c[zu[i]]++}
    for(let i=0;i<z;i++)a[i]/=c[i]||1;for(let k=0;k<5;k++){const b=new Float32Array(z),m=new Float32Array(z);for(let t=0;t<ix.length;t+=3){const p=zu[ix[t]],q=zu[ix[t+1]],r=zu[ix[t+2]];b[p]+=a[q]+a[r];b[q]+=a[p]+a[r];b[r]+=a[p]+a[q];m[p]+=2;m[q]+=2;m[r]+=2}for(let i=0;i<z;i++)a[i]=m[i]?a[i]*.4+b[i]/m[i]*.6:a[i]}
    const K=this.mesh.geometry.attributes.teil;for(let i=0;i<n;i++)K.array[i*4+3]=pt[i]?0:a[zu[i]]*.0055;K.needsUpdate=true}
  // Koerperform: je Gruppe 0..100 (100 = voll austrainiert), kfa in Prozent.
  // Zeichnung faellt zwischen 11 und 17 Prozent steil ab, am Bauch zuerst, wie auf echten Fotos
  koerper(k){const R=this.roh,{pos,nor,p0,n0,n1,de,dm,df,gr7,te,pt,ix,zu,z}=R,n=zu.length,st=GRUPPEN.map(g=>Math.max(0,Math.min(100,k[g]??60))/100),w=st.map(s=>s<.5?1-s:.5-(s-.5)*1.6),kfa=k.kfa??12,fett=Math.max(-.35,Math.min(1.5,(kfa-12)/9)),zeichne=m=>.08+1/(1+Math.exp((kfa-m)/1.7)),zeich=zeichne(13.6),bz=zeichne(12.6)/zeich,bi=GRUPPEN.indexOf('bauch'),mm=.08/32767;
    const fl=P=>{const a=new Float32Array(z*3);for(let t=0;t<ix.length;t+=3){const i=ix[t]*3,j=ix[t+1]*3,l=ix[t+2]*3,ax=P[j]-P[i],ay=P[j+1]-P[i+1],az=P[j+2]-P[i+2],bx=P[l]-P[i],by=P[l+1]-P[i+1],bz=P[l+2]-P[i+2],x=ay*bz-az*by,y=az*bx-ax*bz,c=ax*by-ay*bx;for(const q of[ix[t],ix[t+1],ix[t+2]]){const u=zu[q]*3;a[u]+=x;a[u+1]+=y;a[u+2]+=c}}for(let i=0;i<z;i++){const l=Math.hypot(a[i*3],a[i*3+1],a[i*3+2])||1;a[i*3]/=l;a[i*3+1]/=l;a[i*3+2]/=l}return a};
    const ref=this.ref||(this.ref=fl(p0)),q=new Float32Array(n*3);let d;for(let i=0;i<n;i++){let m=0,s=0,g=0;const b=gr7[i*7+bi]/255;for(let j=0;j<7;j++){const v=gr7[i*7+j]/255;m+=v*w[j];s+=v*st[j];g+=v}d=pt[i]?1:g>.02?1+(zeich*(1+(bz-1)*Math.min(1,b/g))*(.62+.38*Math.min(1,s/g*1.25))-1)*Math.min(1,g*1.5):1;te[i*4+2]=d;for(let c=0;c<3;c++)q[i*3+c]=p0[i*3+c]+(m*dm[i*3+c]+fett*df[i*3+c])*mm}
    const neu=fl(q);for(let i=0;i<n;i++){const u=zu[i]*3,d=te[i*4+2],e=pt[i]?0:Math.min(1.1,d);let x=[0,0,0],l=0;for(let c=0;c<3;c++){pos[i*3+c]=q[i*3+c]+n0[i*3+c]*de[i]/32767*.02*e;x[c]=n0[i*3+c]*(1-e)+n1[i*3+c]*e+neu[u+c]-ref[u+c];l+=x[c]*x[c]}l=Math.sqrt(l)||1;for(let c=0;c<3;c++)nor[i*3+c]=x[c]/l}
    const g=this.mesh.geometry.attributes;g.position.needsUpdate=g.normal.needsUpdate=g.teil.needsUpdate=true;this.form=k}
  setz(i,o0,o1,q,g=EINS){this.D[i].compose(o1,q,g).multiply(new T.Matrix4().makeTranslation(-o0.x,-o0.y,-o0.z))}
  pose(P){const r=this.r,m=r.mid,G=this.gelenk,at=(i,v)=>v.clone().applyMatrix4(this.D[i]);
    const Q0=P.hips.q||eul(...(P.hips.r||[]));this.setz(0,m.hips,V(P.hips.p),Q0);
    const sp=P.spine||[0,0,0],f=[.36,.28,.36];let q=Q0,par=0;
    [['spine1',1],['spine2',2],['chest',3]].forEach(([n,i],k)=>{const o=at(par,m[n]);q=q.clone().multiply(eul(sp[0]*f[k],sp[1]*f[k],sp[2]*f[k]));this.setz(i,m[n],o,q,i==3&&P.atem?new T.Vector3(1+.010*P.atem,1+.004*P.atem,1+.026*P.atem):EINS);par=i});
    const Qc=q,nk=P.neck||[0,0,0];const qn=Qc.clone().multiply(eul(nk[0]*.5,nk[1]*.5,nk[2]*.5));this.setz(4,m.neck,at(3,m.neck),qn);this.setz(5,m.head,at(4,m.head),qn.clone().multiply(eul(nk[0]*.5,nk[1]*.5,nk[2]*.5)));
    for(const s of 'LR'){const g=s=='L'?1:-1,b=s=='L'?6:18,j=r[s],M=v=>s=='L'?V(v):new T.Vector3(-v[0],v[1],v[2]);
      // Schulterguertel: [heben, vor, ]
      const cl=(P.clav&&(P.clav[s]||P.clav))||[0,0];const Qk=Qc.clone().multiply(eul(0,-(cl[1]||0)*g,(cl[0]||0)*g));this.setz(b,j.clav,at(3,j.clav),Qk);
      const S=at(b,j.ua),A=P.arm[s]||P.arm.b||P.arm;const own=P.arm[s]&&P.arm[s].welt;const MM=own?V:M;
      const ziel=MM(A.p),bar=MM(A.bar).normalize(),pol=MM(A.pol);let Qh,W=ziel.clone(),E,hint=A.hand?MM(A.hand):ziel.clone().sub(S);const kn=(A.knick||0)*Math.PI/180;
      for(let it=0;it<7;it++){const fd=hint.clone().addScaledVector(bar,-hint.dot(bar)).normalize();if(kn)fd.applyAxisAngle(bar,-kn*g);
        // Hand: dir->fd, bar->bar
        Qh=frame(bar,fd).multiply(frame(j.hand.bar,j.hand.dir).invert());
        W=ziel.clone().sub(j.hand.grip.clone().sub(j.hand.wrist).applyQuaternion(Qh));
        E=this.ik(S,W,j.la,j.lb,pol);if(!A.hand)hint=W.clone().sub(E)}
      const n=pol.clone().cross(W.clone().sub(S)).normalize();
      const Ro=between(j.el.clone().sub(j.ua),j.nA,E.clone().sub(S),n),Ru=between(j.wr.clone().sub(j.el),j.nA,W.clone().sub(E),n);
      const ax=j.el.clone().sub(j.ua).normalize(),rel=Qk.clone().invert().multiply(Ro),tw=twistOf(rel,ax),sw=rel.clone().multiply(tw.clone().invert());
      this.setz(b+1,j.ua,S,Qk.clone().multiply(part(sw,.38)));
      this.setz(b+2,j.ua,S,Qk.clone().multiply(sw).multiply(part(tw,.45)));this.setz(b+3,j.ua,S,Ro);
      const fx=j.wr.clone().sub(j.el).normalize(),th=twistOf(Ru.clone().invert().multiply(Qh),fx);
      this.setz(b+4,j.el,E,Ru.clone().multiply(part(th,.28)));this.setz(b+5,j.el,E,Ru.clone().multiply(part(th,.72)));this.setz(b+6,j.wr,W,Qh);
      G[s]={S,E,W,H:ziel,Qh};
      // Bein
      const L=(P.bein&&(P.bein[s]||P.bein))||{p:[.17,.09,0],pol:[.1,0,1]};const ML=P.bein&&P.bein[s]&&P.bein[s].welt?V:M;const H=at(0,j.hip),F=ML(L.p),pl=ML(L.pol||[.15,0,1]),K=this.ik(H,F,j.lu,j.ll,pl),nl=pl.clone().cross(F.clone().sub(H)).normalize();
      const Rl=between(j.kn.clone().sub(j.hip),j.nL,K.clone().sub(H),nl),Rs=between(j.an.clone().sub(j.kn),j.nL,F.clone().sub(K),nl);
      const rl=Q0.clone().invert().multiply(Rl);this.setz(b+7,j.hip,H,Q0.clone().multiply(part(rl,.72)));this.setz(b+8,j.hip,H,Rl);this.setz(b+9,j.kn,K,Rs);this.setz(b+10,j.kn,K,Rs);
      const ft=L.fuss?ML(L.fuss):M([.12,0,1]),up=L.oben?ML(L.oben):Y.clone();const Rf=between(new T.Vector3(.02*g,0,1),Y,ft,up);this.setz(b+11,j.an,F,L.locker?Rs:Rf);
      this.mesh.morphTargetInfluences[s=='L'?0:1]=A.offen?(A.offen<1?.34:.12):1;G['b'+s]={H,K,F}}
  }
  ik(a,c,la,lb,pol){const d=c.clone().sub(a);let L=d.length();const mx=(la+lb)*.9985,ds=(la+lb)*.014;if(L>mx-ds){const N=mx-ds*Math.exp(-(L-mx+ds)/ds);c.copy(a).addScaledVector(d,N/L);L=N}d.normalize();const x=(la*la-lb*lb+L*L)/(2*L),h=Math.sqrt(Math.max(la*la-x*x,1e-6)),p=pol.clone().addScaledVector(d,-pol.dot(d)).normalize();return a.clone().addScaledVector(d,x).addScaledVector(p,h)}
  blick(a,b,zu){const u=this.uni;u.blickL.value.set(a-.021,b+.004);u.blickR.value.set(a+.024,b-.003);u.lidzu.value=zu;u.kopfM.value.setFromMatrix4(this.D[5])}
  punkt(m,s){const i=this.meta.anker[m]?.[s];if(i==null)return null;const {pos,si,sw,nor}=this.roh,v=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3(pos[i*3],pos[i*3+1],pos[i*3+2]),q=new T.Vector3(nor[i*3],nor[i*3+1],nor[i*3+2]);
    for(let k=0;k<4;k++){const w=sw[i*4+k]/255;if(!w)continue;const M=this.D[si[i*4+k]];v.addScaledVector(p.clone().applyMatrix4(M),w);n.addScaledVector(q.clone().transformDirection(M),w)}return{p:v,n:n.normalize()}}
}
export {eul};
