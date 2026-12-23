// Figur: Skelett, Greifen, Muskelfarben. Alle Knochen werden direkt als Ruhe->Pose-Matrix gesetzt.
import * as T from 'three';import {Weich,KOR} from './weich.js';
const V=(a)=>new T.Vector3(...a), X=new T.Vector3(1,0,0), Y=new T.Vector3(0,1,0), Z=new T.Vector3(0,0,1);
const frame=(x,n)=>{const a=x.clone().normalize(),c=n.clone().addScaledVector(a,-n.dot(a)).normalize(),b=c.clone().cross(a);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,b,c))};
const between=(x0,n0,x1,n1)=>frame(x1,n1).multiply(frame(x0,n0).invert());
const eul=(p=0,y=0,r=0)=>new T.Quaternion().setFromEuler(new T.Euler(p*Math.PI/180,y*Math.PI/180,r*Math.PI/180,'YXZ'));
const twistOf=(q,ax)=>{const d=q.x*ax.x+q.y*ax.y+q.z*ax.z;const t=new T.Quaternion(ax.x*d,ax.y*d,ax.z*d,q.w);return t.lengthSq()<1e-9?t.identity():t.normalize()};
const part=(q,f)=>new T.Quaternion().slerp(q.w<0?new T.Quaternion(-q.x,-q.y,-q.z,-q.w):q,f);

export const GRUPPEN=['brust','schultern','ruecken','arme','unterarme','bauch','beine'];
export const lade=(u)=>new T.TextureLoader().loadAsync(u), roh=async u=>{const a=await fetch(u);return new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
// Drei Graubilder untereinander (Neigung x, Neigung y, Licht in Falten) auf der Grafikkarte zu einer Karte packen
function packen(r,t,vier=0){t.colorSpace=T.NoColorSpace;t.format=T.RedFormat;t.generateMipmaps=false;t.minFilter=t.magFilter=T.NearestFilter;const w=t.image.width,h=t.image.height/(3+vier),z=new T.WebGLRenderTarget(w,h,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:8});
  const m=new T.ShaderMaterial({uniforms:{t:{value:t},f:{value:3+vier}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D t;uniform float f;void main(){float v=u.y/f,e=1./f;gl_FragColor=vec4(texture2D(t,vec2(u.x,v+(f-1.)*e)).r,texture2D(t,vec2(u.x,v+(f-2.)*e)).r,texture2D(t,vec2(u.x,v+(f-3.)*e)).r,f>3.5?texture2D(t,vec2(u.x,v)).r:1.);}',depthTest:false,depthWrite:false,toneMapped:false}),q=new T.Mesh(new T.PlaneGeometry(2,2),m),s=new T.Scene();s.add(q);const alt=r.getRenderTarget();r.setRenderTarget(z);r.render(s,new T.OrthographicCamera(-1,1,1,-1,0,1));r.setRenderTarget(alt);t.dispose();m.dispose();q.geometry.dispose();return z.texture}
// Nimmt das iPhone der App im Hintergrund den Grafikspeicher weg, sind die gepackten Karten leer: neu laden und neu packen
export async function neuPacken(r,basis,uni){const k=['form','kopfform'],t=await Promise.all(k.map(n=>lade(basis+n+'.webp')));k.forEach((n,i)=>{uni[n].value.dispose();uni[n].value=packen(r,t[i])})}
export async function ladeFigur(r,basis){
  const [meta,buf,ids,haut,kopf,fo,kf,zb,zt,faser]=await Promise.all([fetch(basis+'figur.json').then(r=>r.json()),roh(basis+'figur.bin'),bildDaten(basis+'muskeln.png'),lade(basis+'haut.webp'),lade(basis+'kopf.webp'),lade(basis+'form.webp'),lade(basis+'kopfform.webp'),roh(basis+'zubehoer.bin'),lade(basis+'zubehoer.webp'),lade(basis+'faser.webp')]);
  for(const x of[haut,kopf,zt]){x.colorSpace=T.SRGBColorSpace;x.anisotropy=8}
  const n=meta.v;let o=0;const take=(C,k,l=n)=>{const a=new C(buf,o,k*l),z=new C(k*l);o+=a.byteLength;for(let i=0;i<l;i++)for(let j=0;j<k;j++)z[i*k+j]=a[j*l+i];return z};
  const p=take(Int16Array,4),g=take(Int16Array,3),o1=take(Int16Array,2),o2=take(Int16Array,2),de=take(Int16Array,1),dm=take(Int16Array,3),df=take(Int16Array,3),bl=take(Int16Array,3),an=take(Int16Array,3),mu=take(Int16Array,3),la=take(Int16Array,3),uv=take(Uint16Array,2),ix=take(Uint16Array,3,meta.t),si=take(Uint8Array,4),sw=take(Uint8Array,4),gr7=take(Uint8Array,7),pt=take(Uint8Array,1);
  const okt=a=>{const z=new Float32Array(n*3);for(let i=0;i<n;i++){let x=a[i*2]/32767,y=a[i*2+1]/32767,c=1-Math.abs(x)-Math.abs(y);if(c<0){const q=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(q))*(y<0?-1:1)}const l=Math.hypot(x,y,c);z[i*3]=x/l;z[i*3+1]=y/l;z[i*3+2]=c/l}return z};
  const n0=okt(o1),n1=okt(o2),p0=new Float32Array(n*3),gl=new Float32Array(n*3),gr=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){p0[i*3+k]=p[i*4+k]/32767;const d=g[i*3+k]/32767*.25;(p[i*4]>0?gl:gr)[i*3+k]=d}
  const pos=p0.slice(),nor=n1.slice(),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2,true));geo.setAttribute('skinIndex',new T.BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));
  const te=new Float32Array(n*4);for(let i=0;i<n;i++){te[i*4]=pt[i];te[i*4+1]=p[i*4+3]/32767;te[i*4+2]=1}geo.setAttribute('teil',new T.BufferAttribute(te,4));geo.setIndex(new T.BufferAttribute(ix,1));
  const nah=naehte(pos,pt,n);
  const nrm=(d)=>{const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(pos.map((v,i)=>v+d[i]),3));q.setIndex(geo.index);q.computeVertexNormals();const a=q.attributes.normal.array;return new T.BufferAttribute(a.map((v,i)=>Math.hypot(d[i-i%3],d[i-i%3+1],d[i-i%3+2])>.002?v-nor[i]:0),3)};
  geo.morphTargetsRelative=true;geo.morphAttributes.position=[new T.BufferAttribute(gl,3),new T.BufferAttribute(gr,3)];geo.morphAttributes.normal=[nrm(gl),nrm(gr)];
  // Lidschlag, Anstrengung, Kiefer/Brauen und Laecheln: Verschiebung je Punkt, dazu die Drehung der Hautnormalen
  const rich=D=>{const{zu,z}=nah,a=new Float32Array(z*3),r=new Int16Array(n*3),f=.03/32767,P=(i,c)=>p0[i*3+c]+(D?D[i*3+c]*f:0);for(let t=meta.stoff*3;t<ix.length;t+=3){const i=ix[t],j=ix[t+1],l=ix[t+2],ax=P(j,0)-P(i,0),ay=P(j,1)-P(i,1),az=P(j,2)-P(i,2),bx=P(l,0)-P(i,0),by=P(l,1)-P(i,1),bz=P(l,2)-P(i,2),x=ay*bz-az*by,y=az*bx-ax*bz,c=ax*by-ay*bx;for(const q of[i,j,l]){const u=zu[q]*3;a[u]+=x;a[u+1]+=y;a[u+2]+=c}}for(let i=0;i<z;i++){const l=Math.hypot(a[i*3],a[i*3+1],a[i*3+2])||1;for(let c=0;c<3;c++)a[i*3+c]/=l}return a};
  const stoffFalten=(D,o)=>{const nn=d=>{const a=new Float64Array(n*3),P=(i,c)=>p0[i*3+c]+(d?D[i*3+c]*.08/32767:0);for(let t=meta.skin*3;t<meta.stoff*3;t+=3){const i=ix[t],j=ix[t+1],l=ix[t+2],ax=P(j,0)-P(i,0),ay=P(j,1)-P(i,1),az=P(j,2)-P(i,2),bx=P(l,0)-P(i,0),by=P(l,1)-P(i,1),bz=P(l,2)-P(i,2),x=ay*bz-az*by,y=az*bx-ax*bz,c=ax*by-ay*bx;for(const q of[i,j,l]){a[q*3]+=x;a[q*3+1]+=y;a[q*3+2]+=c}}for(let i=0;i<n;i++){const l=Math.hypot(a[i*3],a[i*3+1],a[i*3+2])||1;for(let c=0;c<3;c++)a[i*3+c]/=l}return a},a=nn(0),b=nn(1);for(let i=0;i<n;i++)if(pt[i]==1)for(let c=0;c<3;c++)o[i*3+c]=(b[i*3+c]-a[i*3+c])*16383};
  {const r0=rich(),k=(D,name)=>{const r=rich(D),o=new Int16Array(n*3);for(let i=0;i<n;i++)if(pt[i]==2)for(let c=0;c<3;c++)o[i*3+c]=(r[nah.zu[i]*3+c]-r0[nah.zu[i]*3+c])*16383;if(name=='mu')stoffFalten(D,o);geo.setAttribute(name,new T.BufferAttribute(D,3,true));geo.setAttribute(name+'N',new T.BufferAttribute(o,3,true))};k(bl,'bl');k(an,'an');k(mu,'mu');k(la,'la')}
  const heat=new T.DataTexture(new Uint8Array(1024*1024*4),1024,1024);heat.magFilter=T.LinearFilter;heat.minFilter=T.LinearMipmapLinearFilter;heat.generateMipmaps=true;heat.anisotropy=4;
  const uni={heat:{value:heat},puls:{value:0},poren:{value:poren()},haut:{value:haut},kopf:{value:kopf},form:{value:packen(r,fo)},kopfform:{value:packen(r,kf)},naht:{value:meta.naht},faser:{value:faser},lidzu:{value:0},kraft:{value:0},mund:{value:new T.Vector3()},falten:{value:new T.Vector2()},kap:{value:[]},kapR:{value:[]},pup:{value:1},augeL:{value:new T.Vector4(...meta.auge[0])},augeR:{value:new T.Vector4(...meta.auge[1])},blickL:{value:new T.Vector2()},blickR:{value:new T.Vector2()},kopfM:{value:new T.Matrix3()}};
  const mat=new T.MeshPhysicalMaterial({color:'#ffffff',roughness:.5,metalness:0,specularIntensity:1,clearcoat:.3,clearcoatRoughness:.30});
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 teil;uniform float puls;uniform vec2 falten;'+LID+'// Falten der Hose: je Bein so stark, wie der Oberschenkel gehoben ist\nfloat faltig(){return mix(falten.y,falten.x,smoothstep(-.035,.035,position.x));}\n'+KOR+'varying float vTeil;varying float vRy;varying float vDefi;varying vec2 vU;varying vec3 vR;'+NAH).replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\nvec4 korV=vec4(0.);if(wk>-.5&&korP.w>0.){korV=korrig(0);objectNormal+=korR*korrig(1).xyz;}vAuf=korV.w;').replace('#include <skinning_vertex>','#include <skinning_vertex>\ntransformed+=korR*korV.xyz;vNah=nahe(transformed,normalize(objectNormal));').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*teil.w*puls;if(teil.x>1.5)lider(transformed);else{transformed+=mu*(.08*faltig());if(teil.x<.5)transformed-=normal*(.009*faltig()*smoothstep(-.158,-.128,teil.y)*smoothstep(.178,.150,teil.y));}vR=position;vTeil=teil.x;vRy=teil.y;vDefi=teil.z*(1.+.22*puls*step(.0004,teil.w));vU=uv;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(objectNormal+(blN*lidzu+anN*kraft+muN*(teil.x>1.5?(position.y>.815?mund.y:mund.x):faltig())+laN*mund.z)*2.);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying float vNah;varying float vAuf;varying float vTeil;varying float vRy;varying float vDefi;varying vec2 vU;varying vec3 vR;uniform sampler2D heat;uniform float puls;uniform sampler2D haut;uniform sampler2D kopf;uniform sampler2D form;uniform sampler2D kopfform;uniform float naht;uniform sampler2D faser;uniform sampler2D poren;vec4 hm;float am=0.;float schw;float kb=0.;float hautM=1.;float falte=1.;float gegen=1.;float nase=1.;float schatt=1.;vec3 nGlatt;vec3 kippe=vec3(0.,0.,1.);
      const vec3 BRAUN=vec3(.90,.79,.70);
      mat3 rahmen(vec3 e,vec3 N,vec2 u){vec3 q0=dFdx(e),q1=dFdy(e);vec2 s0=dFdx(u),s1=dFdy(u);vec3 a=cross(q1,N),b=cross(N,q0),t=a*s0.x+b*s1.x,c=a*s0.y+b*s1.y;float d=max(dot(t,t),dot(c,c)),k=d==0.?0.:inversesqrt(d);return mat3(t*k,c*k,N);}`)
     .replace('#include <color_fragment>',`float hoehe=vR.y+.31*(vR.z-.03)-naht;kb=step(1.5,vTeil);hautM=1.-step(.5,vTeil)+kb;if(vTeil<.5){if((vRy<.176&&vRy>-.110)||vRy<-.606||(vR.y>.55&&hoehe>.0025))discard;}else if(kb<.5){}else if(hoehe<-.0025)discard;
       vec3 kl;am=smoothstep(.022,.0,abs(hoehe));schw=.45;float d0=clamp(vDefi,0.,1.35);
       if(kb>.5){vec3 f1=texture2D(kopfform,vU).rgb;d0=mix(d0,1.,smoothstep(0.,.05,hoehe));vec2 ka=(f1.rg-.5)*2.*d0;kippe=vec3(ka,sqrt(max(.04,1.-dot(ka,ka))));falte=mix(1.,f1.b,min(1.,.25+.75*d0));kl=texture2D(kopf,vU,2.*smoothstep(.022,.0,hoehe)).rgb*BRAUN;hm=vec4(0.);if(vRy>.01){float d=smoothstep(.02,.30,vRy);kl=mix(kl,vec3(.16,.040,.034),d);kippe=mix(kippe,vec3(0.,0.,1.),d);falte*=1.-.93*smoothstep(.0,.55,vRy);}gegen=mix(1.,mix(.03,1.,smoothstep(.020,.052,abs(vR.x))),smoothstep(.085,.115,vR.z))*smoothstep(.12,.55,falte);nase=1.-.62*smoothstep(.083,.100,vR.z)*smoothstep(.007,.014,abs(vR.x))*smoothstep(.036,.022,abs(vR.x))*smoothstep(.775,.785,vR.y)*smoothstep(.850,.835,vR.y);}
       else if(vTeil<.5){vec3 f0=texture2D(form,vU).rgb;vec2 ka=(f0.rg-.5)*2.*d0;kippe=vec3(ka,sqrt(max(.04,1.-dot(ka,ka))));falte=mix(1.,f0.b,min(1.,.25+.75*d0));falte*=mix(1.,falte,.55);falte=vAuf>0.?mix(falte,1.,vAuf*.92):falte*(1.+.45*vAuf);am=smoothstep(-.050,-.004,hoehe)*step(.55,vR.y);
         // Kontakt: direkt ueber dem Bund, unter dem Saum und am Sockenrand kommt kaum Licht hin
         {float bu=mix(.42,1.,smoothstep(.186,.214,vRy)+step(vRy,.1));falte=mix(min(falte,bu),falte*bu,.3);}falte*=mix(.30,1.,smoothstep(-.155,-.232,vRy)+step(-.11,vRy))*mix(.45,1.,smoothstep(-.608,-.592,vRy));
         kl=texture2D(haut,vU,3.*am).rgb*BRAUN;hm=texture2D(heat,vU);hm.rg*=1.-smoothstep(naht-.032,naht-.004,vR.y);float hl=dot(kl,vec3(.3,.55,.15));float li=clamp(hl*2.2,.45,1.25);vec3 rf=texture2D(faser,vU).rgb;schw=rf.b;li*=.72+.56*rf.g;hm.rg*=smoothstep(.04,.80,rf.r);
         kl=mix(kl,vec3(.95,.30,.03)*li,hm.g*.80);kl=mix(kl,vec3(.74,.030,.022)*li,hm.r*.88);}
       else{ // Stoff: feines Gewebe, Bund, Buendchen, Naht, Kordel
         float win=atan(vR.x,vR.z+.02);kl=vec3(.026,.027,.030)*(.88+.12*sin(vR.y*2300.)*sin((vR.x+vR.z)*2300.));
         if(vRy>.160)kl*=.72+.40*smoothstep(-.6,.8,sin(win*150.));kl*=1.-.35*smoothstep(.0022,.0,abs(vRy-.160));
         {float sn=abs(vRy+.150);kl*=1.+.9*smoothstep(.0011,.0004,sn)*step(.35,fract(win*24.+vR.y*90.));kl*=1.-.28*smoothstep(.0032,.0,abs(vRy+.1535));}
         float ko=abs(abs(vR.x)-(.011+.010*smoothstep(.17,.09,vRy)));if(vR.z>0.&&vRy<.166&&vRy>.085&&ko<.0021)kl=vec3(.16,.16,.17)*(1.-ko*260.);}
       diffuseColor.rgb=kl;
       // Stirn, Nase und Kinn glaenzen etwas mehr als Wangen und Hals
       float fett=kb*smoothstep(.125,.150,vR.z)*(1.-smoothstep(.020,.050,abs(vR.x))*smoothstep(.87,.83,vR.y));`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=hautM>.5?mix(mix(.60,.42,schw),.56-.12*fett,kb)+.22*(1.-smoothstep(.03,.14,diffuseColor.r))+.12*(1.-falte):.86;')
     .replace('#include <normal_fragment_maps>','nGlatt=normal;if(hautM>.5){vec3 nK=normalize(rahmen(-vViewPosition,normal,vU)*kippe);normal=normalize(mix(nGlatt,nK,smoothstep(.0,.30,dot(nGlatt,normalize(vViewPosition)))));normal=normalize(normal+(texture2D(poren,vU*mix(24.,58.,kb)).rgb-.5)*mix(.16,.05,kb)*(1.-.75*am));if(!(dot(normal,normal)>.5))normal=nGlatt;}')
     .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\nif(hautM>.5)clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.9));')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=(vec3(1.,.05,.03)*hm.r*(.03+.20*puls)+vec3(1.,.36,.02)*hm.g*(.015+.07*puls))*falte*falte;')
     .replace('#include <lights_physical_pars_fragment>',HAUTLICHT).replace('#include <lights_fragment_begin>',LICHTER).replace('#include <shadowmap_pars_fragment>',SCHATTEN).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nif(hautM>.5){material.clearcoat*=mix(.16+1.2*schw*schw,.30+.55*fett,kb)*falte*falte;material.specularColor*=.75;}else{material.clearcoat=0.;material.specularColor*=.35;}').replace('#include <aomap_fragment>','#include <aomap_fragment>\n{float n2=vNah*vNah;reflectedLight.indirectDiffuse*=hautM>.5?pow(vec3(vNah),vec3(.85,1.15,1.25)):vec3(vNah);reflectedLight.indirectSpecular*=n2;clearcoatSpecularIndirect*=n2;}if(hautM>.5){float f2=falte*falte*nase;reflectedLight.indirectDiffuse*=pow(vec3(falte),vec3(1.05,1.55,1.75))*vec3(1.10,.965,.90)*mix(vec3(1.17,.95,.80),vec3(1.),schatt);reflectedLight.indirectSpecular*=f2;clearcoatSpecularIndirect*=f2;}float rand_=smoothstep(.02,.34,saturate(dot(normal,normalize(vViewPosition))));if(hautM<.5){float fl=1.+2.6*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5);reflectedLight.directDiffuse*=fl;reflectedLight.indirectDiffuse*=fl;}reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.85))*rand_;clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.1))*rand_;reflectedLight.indirectSpecular=min(reflectedLight.indirectSpecular,vec3(.7));clearcoatSpecularIndirect=min(clearcoatSpecularIndirect,vec3(.9))*(.35+.65*rand_);')};
  const bones=Array.from({length:30},()=>{const b=new T.Bone();b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});
  const mesh=new T.SkinnedMesh(geo,mat);
  // Auch der Schatten kennt die Falten der Hose
  {const m=mesh.customDepthMaterial=new T.MeshDepthMaterial();m.onBeforeCompile=s=>{Object.assign(s.uniforms,{falten:uni.falten,kor:uni.kor,korP:uni.korP,korR:uni.korR});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 teil;attribute vec3 mu;uniform vec2 falten;'+KOR).replace('#include <skinning_vertex>','#include <skinning_vertex>\nvAuf=0.;if(wk>-.5&&korP.w>0.)transformed+=korR*korrig(0).xyz;').replace('#include <begin_vertex>','#include <begin_vertex>\nif(teil.x>.5&&teil.x<1.5)transformed+=mu*(.08*mix(falten.y,falten.x,smoothstep(-.035,.035,position.x)));')}}mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  mesh.bindMode='detached';mesh.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4());
  {const z=zubehoer(meta.zubehoer,zb,zt,mesh.skeleton,uni,{n,pt,p0,n0,ix,si,sw,uv,stoff:meta.stoff});mesh.add(...z);uni.haare=z[1]}
  const fi=new Figur(meta,mesh,uni,ids,{pos,si,sw,nor,uv,pt,ix,te,p0,n0,n1,de,dm,df,gr7,...nah});const we=fi.weich=new Weich(fi);Object.assign(uni,we.uni);geo.setAttribute('wk',new T.BufferAttribute(we.slot,1));return fi;
}
// Feine Hautporen als kachelbares Rauschen
function poren(){const N=256,a=new Float32Array(N*N*3),d=new Uint8Array(N*N*4);let q=11;const z=()=>(q=(q*16807)%2147483647)/2147483647-.5;for(let i=0;i<a.length;i++)a[i]=z();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){for(let k=0;k<3;k++){let s=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)s+=a[(((y+j+N)%N)*N+(x+i+N)%N)*3+k]*(i||j?.11:.24);d[(y*N+x)*4+k]=127.5+Math.max(-1,Math.min(1,s*2.6))*127}d[(y*N+x)*4+3]=255}
  const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
// Punkte an Texturnaehten zusammenfassen, damit sich die Haut dort nicht oeffnet
function naehte(pos,pt,n){const k=new Map(),zu=new Uint32Array(n);let z=0;for(let i=0;i<n;i++){const s=pt[i]+':'+Math.round(pos[i*3]*8192)+':'+Math.round(pos[i*3+1]*8192)+':'+Math.round(pos[i*3+2]*8192);let q=k.get(s);if(q==null)k.set(s,q=z++);zu[i]=q}return{zu,z}}
// Licht dringt ein Stueck in die Haut ein: Schattengrenzen werden weich und roetlich
const HAUTLICHT=T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`vec3 irradiance = dotNL * directLight.color;
	if(hautM>.5){vec3 ld=directLight.direction;vec3 nl=vec3(dot(normalize(mix(nGlatt,geometryNormal,.42)),ld),dot(normalize(mix(nGlatt,geometryNormal,.75)),ld),dot(geometryNormal,ld));
		vec3 wr=vec3(.22,.105,.070);nl=clamp((nl+wr)/(1.+wr),0.,1.);irradiance=mix(nl,nl*nl*(3.-2.*nl),.22)*directLight.color;float mk=clamp(abs(dot(geometryNormal,ld))+2.*falte*falte-1.,0.,1.);irradiance*=mix(vec3(mk),sqrt(vec3(mk)),vec3(.85,.25,.12));}`);
// Schattenkante auf Haut: rotes Licht dringt weiter ein als blaues
const LICHTER=T.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+);/,'{float sh_=$1;schatt=sh_;directLight.color*=mix(vec3(.30+.70*sh_),pow(vec3(sh_),vec3(.66,.90,1.)),hautM);}')
  // Das Gegenlicht hat keinen eigenen Schatten: Wange und Jochbein halten es von Nase und Mund fern
  .replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX > 0\ndirectLight.color*=mix(1.,vNah,.85);\n#endif\n#if UNROLLED_LOOP_INDEX == 1\ndirectLight.color*=gegen;\n#endif');
// Ruhiger, weicher Schatten ohne Bildrauschen: 5x5 Zelte statt zufaelliger Punkte
const SCHATTEN=T.ShaderChunk.shadowmap_pars_fragment+`
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF )
float weicherSchatten(sampler2DShadow m,vec2 g,float st,float bias,float rad,vec4 c){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;float R=floor(rad/100.);rad-=R*100.;
	// Wie bei einer echten Studiolampe: Ist der Schattenwerfer einige Zentimeter entfernt, wird der Rand breit und weich (R), sonst bleibt er scharf (rad)
	vec2 q=R/g,t=rad/g;float s=0.,w=0.,a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*1.2;vec2 v=vec2(cos(a),sin(a));const mat2 D=mat2(-.5,.866,-.866,-.5),G=mat2(-.7374,.6755,-.6755,-.7374);
	for(int i=0;i<3;i++){w+=2.-texture(m,vec3(c.xy+q*v*1.7,c.z-.0030))-texture(m,vec3(c.xy-q*v.yx*.8,c.z-.0075));v=D*v;}
	if(w>0.){w=min(1.,w*.27);t=mix(t,q,w)*2.3;c.z-=.0011*w;
		for(int i=0;i<14;i++){s+=texture(m,vec3(c.xy+t*v*sqrt((float(i)+.5)/14.),c.z));v=G*v;}return mix(1.,s/14.,st);}
	s+=texture(m,c.xyz)*4.;s+=(texture(m,vec3(c.xy+t*vec2(1.,.33),c.z))+texture(m,vec3(c.xy+t*vec2(-.33,1.),c.z))+texture(m,vec3(c.xy+t*vec2(-1.,-.33),c.z))+texture(m,vec3(c.xy+t*vec2(.33,-1.),c.z)))*3.;
	s+=(texture(m,vec3(c.xy+t*vec2(1.4,1.7),c.z))+texture(m,vec3(c.xy+t*vec2(-1.7,1.4),c.z))+texture(m,vec3(c.xy+t*vec2(-1.4,-1.7),c.z))+texture(m,vec3(c.xy+t*vec2(1.7,-1.4),c.z)))*2.;return mix(1.,s/24.,st);}
#define getShadow weicherSchatten
#endif
`;
T.ShaderChunk.shadowmap_pars_fragment=SCHATTEN;
// Lider gleiten auf der Kugel des Auges, statt gerade hindurchzufahren
const LID=`attribute vec3 bl;attribute vec3 blN;attribute vec3 an;attribute vec3 anN;attribute vec3 mu;attribute vec3 muN;attribute vec3 la;attribute vec3 laN;uniform float lidzu;uniform float kraft;uniform vec3 mund;uniform vec4 augeL;uniform vec4 augeR;void lider(inout vec3 p){vec3 b=bl*.03,m=(an*kraft+mu*(position.y>.815?mund.y:mund.x)+la*mund.z)*.03;p+=m+b*lidzu;if(dot(b,b)>1e-8){vec4 a=position.x>0.?augeL:augeR;vec3 q=position+m-a.xyz,v=p-a.xyz;float z=mix(length(q),length(q+b),lidzu),l=length(v);if(z<a.w*1.3&&q.z>0.)p=a.xyz+v/l*max(l,z);}}\n`;
// Kommen sich Koerperteile nahe, nehmen sie sich gegenseitig Licht: Arm am Rumpf, Unterarm am Oberarm, Oberschenkel am Bauch.
// Gezaehlt wird nur, was gegenueber der Ruhehaltung dazukommt, der Rest steckt schon in der Hautkarte.
const NAH=`uniform vec4 kap[32];uniform vec4 kapR[32];varying float vNah;float deckt(vec3 p,vec3 n,vec4 a,vec4 b){vec3 s=b.xyz-a.xyz,q=p-a.xyz,d=s*clamp(dot(q,s)/max(dot(s,s),1e-6),0.,1.)-q;float l=max(dot(d,d),1e-6),c=clamp((dot(n,d)/sqrt(l)+.30)/1.30,0.,1.);return c*c*(3.-2.*c)*min(1.,a.w*a.w*1.25/l);}
float nahe(vec3 p,vec3 n){float o=1.;for(int i=0;i<16;i++)o*=1.-.90*max(0.,deckt(p,n,kap[i*2],kap[i*2+1])-deckt(position,normal,kapR[i*2],kapR[i*2+1]));return o;}\n`;
const IRIS=`uniform float pup;uniform vec3 mund;uniform vec2 blickL;uniform vec2 blickR;uniform mat3 kopfM;uniform float lidzu;uniform vec4 augeL;uniform vec4 augeR;vec3 aN;float aNass;float aHorn=0.;
      float rs(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      vec3 auge(vec3 po,vec3 sicht,vec2 ver){float s=sign(po.x),id=s*.5+.5;vec4 ag=s>0.?augeL:augeR;float R=ag.w;vec3 p=po-ag.xyz,d=normalize(p);vec2 g=s>0.?blickL:blickR;vec3 f=vec3(sin(g.x)*cos(g.y),sin(g.y),cos(g.x)*cos(g.y)),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);
        vec3 q=vec3(dot(d,r),dot(d,u),dot(d,f)),v=vec3(dot(sicht,r),dot(sicht,u),dot(sicht,f));float Ri=mix(.00585,.00594,id),ra=length(q.xy)*R,horn=1.-smoothstep(Ri*.86,Ri*1.24,ra);if(q.z<0.)horn=0.;aHorn=horn;
        vec3 nl=normalize(q+vec3(q.xy*1.05*horn,0.));vec3 rd=refract(-v,nl,.745);float zi=sqrt(R*R-Ri*Ri)-.0004,ho=q.z*R+.0026*max(0.,1.-ra*ra/(Ri*Ri))-zi,t=ho/max(.25,-rd.z);vec2 h=q.xy*R+rd.xy*t;float ri=length(h)/Ri,w=atan(h.y,h.x)+id*2.1;
        vec2 za=vec2(cos(w),sin(w));float fa=rs(za*(9.+ri*2.)+id*31.)*.40+rs(za*(23.)+vec2(ri*1.6,id*17.))*.34+rs(za*52.+vec2(id*9.,ri*3.))*.26;float kr=rs(za*3.2+id*5.);
        float pu=mix(.315,.328,id)*pup,kra=smoothstep(.09,.0,abs(ri-pu-.17-.06*kr));vec3 au=mix(vec3(.062,.066,.040),vec3(.080,.074,.040),id),mi=mix(vec3(.21,.125,.050),vec3(.19,.130,.056),id);vec3 ir=mix(mi,au,smoothstep(pu+.08,.90,ri+.24*(kr-.5)))*(.36+1.55*fa*fa*1.5);ir+=vec3(.12,.072,.022)*kra*fa;
        ir*=1.-smoothstep(.74,1.0,ri)*.86;ir*=smoothstep(pu-.02,pu+.035+.02*fa,ri);
        // Licht sammelt sich in der Hornhaut auf der Gegenseite
        ir*=.62+.95*smoothstep(-.7,1.,-h.y/Ri+.30*h.x/Ri);
        float ecke=smoothstep(.40,.95,abs(d.x+.12*s));vec2 vz=vec2(atan(d.y,abs(d.x))*8.,abs(d.x)*6.+id*13.);float ad=smoothstep(.045,.0,abs(rs(vz+rs(vz*2.3)*1.5)-.5))*smoothstep(.34,.80,abs(d.x))*(.3+.7*rs(vz*.7+3.));
        vec3 we=mix(vec3(.60,.565,.53),vec3(.55,.40,.34),ecke*.7);we=mix(we,vec3(.52,.19,.15),ad*.34);we*=.96+.06*rs(d.xy*30.);
        vec3 k=mix(ir,we,smoothstep(Ri*.90,Ri*1.12,ra));float o=mix(ver.x,ver.y,clamp(lidzu*2.,0.,1.));o=clamp(o*1.25,0.,1.);
        aN=normalize(nl.x*r+nl.y*u+nl.z*f);aNass=o;return k*mix(vec3(.30,.16,.12),vec3(1.),o);}`;
const AUGENFORM=`uniform vec2 blickL;uniform vec2 blickR;void hornhaut(inout vec3 p){vec4 a=position.x>0.?augeL:augeR;vec2 g=position.x>0.?blickL:blickR;vec3 d=(position-a.xyz)/a.w,f=vec3(sin(g.x)*cos(g.y),sin(g.y),cos(g.x)*cos(g.y));float c=dot(d,f),q=max(0.,1.-(1.-c*c)*a.w*a.w/4.2e-5);if(c>0.)p+=d*.0016*q*(2.-q);}\n`;
function zubehoer(m,buf,tex,sk,uni,F){const n=m.v,ns=m.haare;let o=0;const take=(C,l)=>{const a=new C(buf,o,l);o+=a.byteLength;return a};const pos=take(Int16Array,n*3),nor=take(Int16Array,n*3),bl=take(Int16Array,n*3),mu=take(Int16Array,n*3),uv=take(Uint16Array,n*2),ix=take(Uint16Array,m.t*3),sp=take(Int16Array,ns*12),sb=take(Int16Array,ns*12),sa=take(Int16Array,ns*12),sm=take(Int16Array,ns*3),sn=take(Int16Array,ns*3),art=take(Uint8Array,n),si=take(Uint8Array,n*4),sw=take(Uint8Array,n*4),dick=take(Uint8Array,ns),sart=take(Uint8Array,ns);
  const at=(g,o)=>{for(const k in o)g.setAttribute(k,o[k]);return g},A=(a,k,nn=true)=>new T.BufferAttribute(a,k,nn);
  const g=at(new T.BufferGeometry(),{position:A(new Float32Array(pos).map(v=>v/32767),3,false),normal:A(nor,3),bl:A(bl,3),mu:A(mu,3),uv:A(uv,2),skinIndex:A(si,4,false),skinWeight:A(sw,4),art:A(new Float32Array(art),1,false)});g.setIndex(A(ix,1,false));g.addGroup(0,m.fest*3,0);g.addGroup(m.fest*3,(m.t-m.fest)*3,1);
  const lidA='attribute vec3 bl;attribute vec3 mu;uniform vec3 mund;uniform float lidzu;uniform vec4 augeL;uniform vec4 augeR;\n';
  const hart=new T.MeshPhysicalMaterial({map:tex}),nass=new T.MeshStandardMaterial({color:'#e9cfc4',roughness:.09,transparent:true,depthWrite:false});
  for(const mat of[hart,nass])mat.onBeforeCompile=s=>{for(const k of['lidzu','mund','pup','blickL','blickR','kopfM','augeL','augeR'])s.uniforms[k]=uni[k];s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+lidA+AUGENFORM+'attribute float art;varying float vArt;varying vec2 vUu;varying vec3 vPo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvArt=art;vUu=uv;vPo=position;transformed+=bl*(.03*lidzu)+mu*(.03*mund.x);if(art>.5&&art<1.5)hornhaut(transformed);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vArt;varying vec2 vUu;varying vec3 vPo;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+(mat===hart?IRIS:''));
    if(mat===hart)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      diffuseColor.a=1.;aNass=1.;if(vArt>2.5){float li=vUu.x*vUu.x*mix(.05,1.,smoothstep(.03,.32,mund.x));diffuseColor.rgb=(vArt>3.5?mix(vec3(.60,.52,.42),vec3(.66,.62,.55),vUu.y):vec3(.42,.12,.10))*li;aNass=li;}else if(vArt<1.5)diffuseColor.rgb=auge(vPo,transpose(kopfM)*inverseTransformDirection(normalize(vViewPosition),viewMatrix),vUu);else if(vUu.x>.76&&vUu.y<.58){float w=atan(vPo.z+.01,abs(vPo.x)-.19);float st=max(smoothstep(.0032,.0024,abs(vPo.y+.622)),smoothstep(.0032,.0024,abs(vPo.y+.634)));diffuseColor.rgb=mix(vec3(.72,.71,.68)*(.90+.10*sin(w*64.)),vec3(.040,.045,.055),st);}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=vArt<1.5?.08:vArt>3.5?.22:vArt>2.5?.30:.58;').replace('#include <normal_fragment_maps>',`if(vArt<1.5)normal=normalize((viewMatrix*vec4(kopfM*aN,0.)).xyz);else if(vArt<2.5&&!(vUu.x>.76&&vUu.y<.58)){vec2 hu=vUu-vec2(0.,.5),dx=dFdx(vUu),dy=dFdy(vUu);float h0=texture2D(map,hu).r;vec2 dh=vec2(texture2D(map,hu+dx).r-h0,texture2D(map,hu+dy).r-h0)*.004;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float de=dot(sx,r1)*faceDirection;normal=normalize(abs(de)*normal-sign(de)*(dh.x*r1+dh.y*r2));}`).replace('#include <emissivemap_fragment>',`if(vArt<1.5){ // Lichtpunkt im Auge: ein weiches Fenster schraeg oben, ein schwacher Schein gegenueber
      vec3 rv=reflect(-normalize(vViewPosition),normal);vec2 w=fwidth(rv.xy)*.75+.012,h=vec2(.105,.135),a=abs(rv.xy-vec2(-.33,.27));vec2 e=1.-smoothstep(h-w,h+w,a);vec2 a2=abs(rv.xy-vec2(.46,-.34));vec2 e2=1.-smoothstep(vec2(.10)-w,vec2(.10)+w*2.,a2);totalEmissiveRadiance+=(vec3(1.,.96,.90)*1.7*e.x*e.y+vec3(1.,.80,.62)*.16*e2.x*e2.y)*step(0.,rv.z)*smoothstep(.25,.70,aNass)*mix(.15,1.,aHorn);}`).replace('#include <aomap_fragment>','if(vArt>2.5){reflectedLight.indirectSpecular*=aNass*aNass;reflectedLight.directSpecular*=aNass*aNass;}if(vArt<1.5){reflectedLight.indirectSpecular*=aNass*aNass*1.4;reflectedLight.directSpecular*=smoothstep(.45,.85,aNass);reflectedLight.indirectDiffuse*=.35+.65*aNass;}');
    else s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a=clamp(.16+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.5)),0.,.9);\n#include <opaque_fragment>')};
  const me=new T.SkinnedMesh(g,[hart,nass]);me.receiveShadow=true;me.castShadow=true;
  // Einzelne Haare: Brauen und Wimpern, nie duenner als ein Bildpunkt, dafuer durchscheinender
  const N=ns,q=Array.from({length:4},()=>new Int16Array(N*3)),b0=new Int16Array(N*3),b1=new Int16Array(N*3),an=new Int16Array(N*3),mh=new Int16Array(N*3),hn=new Int16Array(N*4),ha=new Uint8Array(N*4);let sd=7;const zf=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let i=0;i<ns;i++){for(let k=0;k<4;k++)for(let c=0;c<3;c++)q[k][i*3+c]=sp[i*12+k*3+c];for(let c=0;c<3;c++){b0[i*3+c]=sb[i*12+c];b1[i*3+c]=sb[i*12+9+c];an[i*3+c]=sa[i*12+c];mh[i*3+c]=sm[i*3+c];hn[i*4+c]=sn[i*3+c]}ha[i*4]=dick[i];ha[i*4+1]=sart[i];ha[i*4+2]=zf()*255}
  const hg=new T.InstancedBufferGeometry(),I=(a,k)=>new T.InstancedBufferAttribute(a,k,true),vo=[],hx=[];for(let k=0;k<4;k++)vo.push(k,-1,0,k,1,0);for(let k=0;k<3;k++)hx.push(k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2);
  at(hg,{position:A(new Float32Array(vo),3,false),q0:I(q[0],3),q1:I(q[1],3),q2:I(q[2],3),q3:I(q[3],3),b0:I(b0,3),b1:I(b1,3),an:I(an,3),mu:I(mh,3),hn:I(hn,4),ha:I(ha,4)});hg.setIndex(hx);hg.instanceCount=N;
  const hm=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...T.UniformsUtils.clone({l1:{value:new T.Vector3(0,1,0)},c1:{value:new T.Color()},l2:{value:new T.Vector3(0,1,0)},c2:{value:new T.Color()},um:{value:new T.Color(.5,.45,.4)},bild:{value:new T.Vector2(800,800)}}),lidzu:uni.lidzu,kraft:uni.kraft,mund:uni.mund},
    vertexShader:`attribute vec3 q0;attribute vec3 q1;attribute vec3 q2;attribute vec3 q3;attribute vec3 b0;attribute vec3 b1;attribute vec3 an;attribute vec3 mu;attribute vec4 hn;attribute vec4 ha;uniform vec3 mund;uniform float lidzu;uniform float kraft;uniform vec2 bild;varying vec3 vT;varying vec3 vN;varying vec3 vE;varying float vZ;varying float vA;varying vec2 vH;
      void main(){float k=position.x,z=k/3.;vec3 p=k<.5?q0:k<1.5?q1:k<2.5?q2:q3,v=k<.5?q1-q0:k<1.5?q2-q0:k<2.5?q3-q1:q3-q2;p+=mix(b0,b1,z)*(.03*lidzu)+(an*kraft+mu*mund.y)*.03;v+=(b1-b0)*(.01*lidzu);vec4 w=modelMatrix*vec4(p,1.);vT=normalize(mat3(modelMatrix)*v);vN=normalize(mat3(modelMatrix)*hn.xyz);vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
        vec4 g=projectionMatrix*viewMatrix*vec4(w.xyz+vT*.001,1.);vec2 s=(g.xy/g.w-gl_Position.xy/gl_Position.w)*bild;float l=length(s);s=l>1e-6?s/l:vec2(1.,0.);vH=vec2(ha.y*255.,ha.z);float br=ha.x*.0001*mix(1.,.22,z*z)*projectionMatrix[1][1]*bild.y/gl_Position.w,b=max(br,1.15);vA=min(1.,br/b)*smoothstep(.0,.2,l*30.);vZ=z;gl_Position.xy+=vec2(-s.y,s.x)*position.y*b*.5*2./bild*gl_Position.w;}`,
    fragmentShader:`uniform vec3 l1;uniform vec3 c1;uniform vec3 l2;uniform vec3 c2;uniform vec3 um;varying vec3 vT;varying vec3 vN;varying vec3 vE;varying float vZ;varying float vA;varying vec2 vH;
      void main(){vec3 t=normalize(vT),n=normalize(vN),e=normalize(vE);vec3 al=vH.x>1.5?mix(vec3(.026,.017,.012),vec3(.088,.057,.038),vH.y*.65+vZ*.35):vH.x>.5?vec3(.016,.011,.009):mix(vec3(.030,.018,.012),vec3(.070,.043,.029),vH.y);
        vec3 k=um*al*1.2;float s1=sqrt(max(0.,1.-pow(dot(t,l1),2.))),s2=sqrt(max(0.,1.-pow(dot(t,l2),2.))),w1=smoothstep(-.15,.55,dot(n,l1)),w2=smoothstep(-.15,.55,dot(n,l2))*(vH.x>1.5?.45:1.);k+=al*(c1*s1*w1+c2*s2*w2)*.55;
        vec3 h1=normalize(l1+e),h2=normalize(l2+e);float gl=vH.x>1.5?.017:vH.x>.5?.006:.026;k+=gl*(c1*w1*pow(max(0.,1.-pow(dot(t,h1),2.)),28.)+c2*w2*pow(max(0.,1.-pow(dot(t,h2),2.)),28.))*(.4+vH.y);
        gl_FragColor=vec4(k,vA*(vH.x>1.5?.80:.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const hh=new T.Mesh(hg,hm);hh.matrixAutoUpdate=false;hh.matrixWorldAutoUpdate=false;hh.renderOrder=2;hh.userData={feste:ns,alle:N};
  for(const x of[me,hh])x.frustumCulled=false;for(const x of[me]){x.bindMode='detached';x.bind(sk,new T.Matrix4())}return[me,hh]}
async function bildDaten(u){const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=c.height=i.width;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.width).data,n=i.width,o=new Uint8Array(1024*1024),s=n/1024;for(let y=0;y<1024;y++)for(let a=0;a<1024;a++)o[(1023-y)*1024+a]=d[(Math.floor((y+.5)*s)*n+Math.floor((a+.5)*s))*4];return o}

const EINS=new T.Vector3(1,1,1);
class Figur{
  constructor(meta,mesh,uni,ids,roh){Object.assign(this,{meta,mesh,uni,ids,roh});this.D=mesh.skeleton.bones.map(b=>b.matrixWorld);
    const J=meta.joints,r=this.r={mid:{}};for(const k in J.mid)r.mid[k]=V(J.mid[k]);
    for(const s of 'LR'){const j=J[s],q=r[s]={};for(const k in j)if(k!='hand')q[k]=V(j[k]);q.hand={};for(const k in j.hand)q.hand[k]=V(j.hand[k]);
      q.la=q.ua.distanceTo(q.el);q.lb=q.el.distanceTo(q.wr);q.lu=q.hip.distanceTo(q.kn);q.ll=q.kn.distanceTo(q.an);
      q.nA=q.el.clone().sub(q.ua).cross(q.wr.clone().sub(q.el)).normalize();q.nL=Z.clone().cross(q.an.clone().sub(q.hip)).normalize();}
    this.gelenk={};const m=r.mid,K=this.kapseln=[[0,m.hips,m.spine1,.125],[2,m.spine2,m.chest,.12],[3,m.chest,m.neck,.12],[5,m.head,m.head.clone().add(V([0,.10,.02])),.088]];
    for(const s of 'LR'){const b=s=='L'?6:18,j=r[s];K.push([b+3,j.ua,j.el,.047],[b+5,j.el,j.wr,.036],[b+6,j.hand.wrist,j.hand.grip,.034],[b+8,j.hip,j.kn,.078],[b+9,j.kn,j.an,.050],[b+11,j.an,j.toe,.040])}
    this.kap=uni.kap;uni.kap.value=K.flatMap(k=>[new T.Vector4(0,0,0,k[3]),new T.Vector4()]);uni.kapR.value=K.flatMap(k=>[new T.Vector4(k[1].x,k[1].y,k[1].z,k[3]),new T.Vector4(k[2].x,k[2].y,k[2].z,0)])}
  kapselnSetzen(){const v=new T.Vector3();this.kapseln.forEach((k,i)=>{for(let n=0;n<2;n++){v.copy(k[1+n]).applyMatrix4(this.D[k[0]]);const w=this.kap.value[i*2+n];w.x=v.x;w.y=v.y;w.z=v.z}})}
  // Wochenkarte: je Muskel Anteil [rot, orange] von 0 bis 1, beide Seiten gleich
  karte(k={}){const id=this.meta.muskeln,h=this.uni.heat.value,d=h.image.data,r=new Uint8Array(256),g=new Uint8Array(256);for(const m in k){const i=id.indexOf(m);if(i>0){r[i]=r[i+32]=k[m][0]*255;g[i]=g[i+32]=k[m][1]*255}}
    for(let i=0;i<this.ids.length;i++){const v=this.ids[i];d[i*4]=r[v];d[i*4+1]=g[v];d[i*4+3]=255}h.needsUpdate=true}
  farben(haupt=[],neben=[],seite){const id=this.meta.muskeln,h=this.uni.heat.value,d=h.image.data,lut=new Uint8Array(256);
    haupt.forEach(m=>{const i=id.indexOf(m);if(seite!='R')lut[i+32]=1;if(seite!='L')lut[i]=1});neben.forEach(m=>{const i=id.indexOf(m);if(seite!='R')lut[i+32]=2;if(seite!='L')lut[i]=2});lut[0]=lut[32]=0;
    for(let i=0;i<this.ids.length;i++){const v=lut[this.ids[i]];d[i*4]=v==1?255:0;d[i*4+1]=v==2?255:0;d[i*4+3]=255}h.needsUpdate=true;
    // Woelbung der arbeitenden Muskeln, weich auslaufend (Meter)
    const {zu,z,uv,pt,ix}=this.roh,n=zu.length;let a=new Float32Array(z),c=new Float32Array(z);for(let i=0;i<n;i++){if(pt[i])continue;const x=Math.min(1023,uv[i*2]/65535*1024|0),y=Math.min(1023,uv[i*2+1]/65535*1024|0),q=lut[this.ids[y*1024+x]];a[zu[i]]+=q==1?1:q==2?.42:0;c[zu[i]]++}
    for(let i=0;i<z;i++)a[i]/=c[i]||1;for(let k=0;k<5;k++){const b=new Float32Array(z),m=new Float32Array(z);for(let t=0;t<ix.length;t+=3){const p=zu[ix[t]],q=zu[ix[t+1]],r=zu[ix[t+2]];b[p]+=a[q]+a[r];b[q]+=a[p]+a[r];b[r]+=a[p]+a[q];m[p]+=2;m[q]+=2;m[r]+=2}for(let i=0;i<z;i++)a[i]=m[i]?a[i]*.4+b[i]/m[i]*.6:a[i]}
    const K=this.mesh.geometry.attributes.teil;for(let i=0;i<n;i++){const h=Math.max(0,Math.min(1,(this.meta.naht-.004-this.roh.p0[i*3+1])/.045));K.array[i*4+3]=pt[i]?0:a[zu[i]]*.0055*h*h*(3-2*h)}K.needsUpdate=true} // zum Hals hin auslaufend, sonst klafft die Naht zum Kopf
  // Koerperform: je Gruppe 0..100 (100 = voll austrainiert), kfa in Prozent.
  // Zeichnung faellt zwischen 11 und 17 Prozent steil ab, am Bauch zuerst, wie auf echten Fotos
  koerper(k){const R=this.roh,{pos,nor,p0,n0,n1,de,dm,df,gr7,te,pt,ix,zu,z}=R,n=zu.length,st=GRUPPEN.map(g=>Math.max(0,Math.min(100,k[g]??60))/100),w=st.map(s=>s<.5?1-s:.5-(s-.5)*1.6),kfa=k.kfa??12,fett=Math.max(-.35,Math.min(1.5,(kfa-12)/9)),zeichne=m=>.08+1/(1+Math.exp((kfa-m)/1.7)),zeich=zeichne(13.6),bz=zeichne(12.6)/zeich,bi=GRUPPEN.indexOf('bauch'),mm=.08/32767;
    const fl=P=>{const a=new Float32Array(z*3);for(let t=0;t<ix.length;t+=3){const i=ix[t]*3,j=ix[t+1]*3,l=ix[t+2]*3,ax=P[j]-P[i],ay=P[j+1]-P[i+1],az=P[j+2]-P[i+2],bx=P[l]-P[i],by=P[l+1]-P[i+1],bz=P[l+2]-P[i+2],x=ay*bz-az*by,y=az*bx-ax*bz,c=ax*by-ay*bx;for(const q of[ix[t],ix[t+1],ix[t+2]]){const u=zu[q]*3;a[u]+=x;a[u+1]+=y;a[u+2]+=c}}for(let i=0;i<z;i++){const l=Math.hypot(a[i*3],a[i*3+1],a[i*3+2])||1;a[i*3]/=l;a[i*3+1]/=l;a[i*3+2]/=l}return a};
    const ref=this.ref||(this.ref=fl(p0)),q=new Float32Array(n*3);let d;for(let i=0;i<n;i++){let m=0,s=0,g=0;const b=gr7[i*7+bi]/255;for(let j=0;j<7;j++){const v=gr7[i*7+j]/255;m+=v*w[j];s+=v*st[j];g+=v}d=pt[i]==1?1:g>.02?1+(zeich*(1+(bz-1)*Math.min(1,b/g))*(.62+.38*Math.min(1,s/g*1.25))-1)*Math.min(1,g*1.5):1;te[i*4+2]=d;for(let c=0;c<3;c++)q[i*3+c]=p0[i*3+c]+(m*dm[i*3+c]+fett*df[i*3+c])*mm}
    const neu=fl(q);for(let i=0;i<n;i++){const u=zu[i]*3,d=te[i*4+2],e=pt[i]==1?0:Math.min(1.1,d);let x=[0,0,0],l=0;for(let c=0;c<3;c++){pos[i*3+c]=q[i*3+c]+n0[i*3+c]*de[i]/32767*.02*e;x[c]=n0[i*3+c]*(1-e)+n1[i*3+c]*e+neu[u+c]-ref[u+c];l+=x[c]*x[c]}l=Math.sqrt(l)||1;for(let c=0;c<3;c++)nor[i*3+c]=x[c]/l}
    // Naht zwischen Kopf und Koerper: gleiche Stelle, gleiche Normale
    if(!this.paare){const m=new Map(),o=i=>[0,1,2].map(c=>Math.round(p0[i*3+c]*16384)).join();this.paare=[];for(let i=0;i<n;i++)if(pt[i]==0&&Math.abs(p0[i*3+1]-this.meta.naht)<.08)m.set(o(i),i);for(let i=0;i<n;i++)if(pt[i]==2&&m.has(o(i)))this.paare.push(m.get(o(i)),i)}
    for(let k=0;k<this.paare.length;k+=2){const a=this.paare[k]*3,b=this.paare[k+1]*3,s=[0,1,2].map(c=>nor[a+c]+nor[b+c]),l=Math.hypot(...s)||1;for(let c=0;c<3;c++){pos[b+c]=pos[a+c];nor[a+c]=nor[b+c]=s[c]/l}}
    const g=this.mesh.geometry.attributes;g.position.needsUpdate=g.normal.needsUpdate=g.teil.needsUpdate=true;this.form=k;this.weich.gueltig=false}
  setz(i,o0,o1,q,g=EINS){this.D[i].compose(o1,q,g).multiply(new T.Matrix4().makeTranslation(-o0.x,-o0.y,-o0.z))}
  pose(P){const r=this.r,m=r.mid,G=this.gelenk,at=(i,v)=>v.clone().applyMatrix4(this.D[i]);
    const Q0=P.hips.q||eul(...(P.hips.r||[]));this.setz(0,m.hips,V(P.hips.p),Q0);
    const sp=P.spine||[0,0,0],f=[.36,.28,.36];let q=Q0,par=0;
    [['spine1',1],['spine2',2],['chest',3]].forEach(([n,i],k)=>{const o=at(par,m[n]);q=q.clone().multiply(eul(P.wirbel?P.wirbel[k]:sp[0]*f[k],sp[1]*f[k],sp[2]*f[k]));this.setz(i,m[n],o,q,i==3&&P.atem?new T.Vector3(1+.010*P.atem,1+.004*P.atem,1+.026*P.atem):EINS);par=i});
    const Qc=q,nk=P.neck||[0,0,0];const qn=Qc.clone().multiply(eul(nk[0]*.5,nk[1]*.5,nk[2]*.5));this.setz(4,m.neck,at(3,m.neck),qn);this.setz(5,m.head,at(4,m.head),qn.clone().multiply(eul(nk[0]*.5,nk[1]*.5,nk[2]*.5)));
    for(const s of 'LR'){const g=s=='L'?1:-1,b=s=='L'?6:18,j=r[s],M=v=>s=='L'?V(v):new T.Vector3(-v[0],v[1],v[2]);
      // Schulterguertel: [heben, vor, ]
      const cl=(P.clav&&(P.clav[s]||P.clav))||[0,0],A=P.arm[s]||P.arm.b||P.arm;const own=P.arm[s]&&P.arm[s].welt;const MM=own?V:M;
      const bar=MM(A.bar||[0,1,0]).normalize(),pol=MM(A.pol||[0,0,-1]),kn=(A.knick||0)*Math.PI/180;let Qk,S,ziel,Qh,W,E,heb=cl[0]||0;
      // Zwei Durchgaenge: erst der Arm, dann geht das Schulterblatt mit. Ab etwa 35 Grad hebt sich die Schulter, ganz oben um rund 30 Grad.
      for(let dg=0;dg<2;dg++){if(dg){const h=E.clone().sub(S).normalize().dot(Y.clone().applyQuaternion(Qc)),w=Math.acos(Math.max(-1,Math.min(1,-h)))*180/Math.PI,x=Math.max(0,(w-35)/145),a=31*x*x*(1.7-.7*x),p=(heb+Math.sqrt(heb*heb+4))/2;heb+=a**3/(a*a+p*p)}
      Qk=Qc.clone().multiply(eul(0,-(cl[1]||0)*g,heb*g));this.setz(b,j.clav,at(3,j.clav),Qk);S=at(b,j.ua);
      // Frei schwingender Arm: Winkel zum Brustkorb statt Handziel. vor = Oberarm nach vorn, ab = vom Koerper weg, ein = Unterarm nach innen, beuge = Ellenbogen, dreh = Handflaeche nach unten, kipp = Daumen Richtung Finger
      if(A.frei){const F=A.frei,c=Math.PI/180,m=(x,y,z)=>new T.Vector3(x*g,y,z).applyQuaternion(Qc),sv=Math.sin(F.vor*c),cv=Math.cos(F.vor*c),sa=Math.sin(F.ab*c),ca=Math.cos(F.ab*c),u=m(sa*cv,-ca*cv,sv),p0=m(-sa*sv,ca*sv,cv),in_=m(-ca,-sa,0),pl=p0.multiplyScalar(Math.cos(F.ein*c)).addScaledVector(in_,Math.sin(F.ein*c)),be=F.beuge*c,f=u.clone().multiplyScalar(Math.cos(be)).addScaledVector(pl,Math.sin(be)),d=u.clone().addScaledVector(f,-u.dot(f)).normalize().negate();
        d.applyAxisAngle(f,-(F.dreh||0)*c*g);bar.copy(d);pol.copy(pl).negate();E=S.clone().addScaledVector(u,j.la);W=E.clone().addScaledVector(f,j.lb);const fd=f.clone().applyAxisAngle(d,(F.hand||0)*c*g);if(F.kipp){const k=F.kipp*c,x=d.clone();bar.multiplyScalar(Math.cos(k)).addScaledVector(fd,Math.sin(k));fd.multiplyScalar(Math.cos(k)).addScaledVector(x,-Math.sin(k))}Qh=frame(bar,fd).multiply(frame(j.hand.bar,j.hand.dir).invert());ziel=W.clone().add(j.hand.grip.clone().sub(j.hand.wrist).applyQuaternion(Qh));continue}
      ziel=MM(A.p);if(A.rel)ziel.add(S);W=ziel.clone();let hint=A.hand?MM(A.hand):ziel.clone().sub(S);
      for(let it=0;it<7;it++){const fd=hint.clone().addScaledVector(bar,-hint.dot(bar)).normalize();if(kn)fd.applyAxisAngle(bar,-kn*g);
        // Hand: dir->fd, bar->bar
        Qh=frame(bar,fd).multiply(frame(j.hand.bar,j.hand.dir).invert());
        W=ziel.clone().sub(j.hand.grip.clone().sub(j.hand.wrist).applyQuaternion(Qh));
        E=this.ik(S,W,j.la,j.lb,pol);if(!A.hand)hint=W.clone().sub(E)}}
      const n=pol.clone().cross(W.clone().sub(S)).normalize();
      const Ro=between(j.el.clone().sub(j.ua),j.nA,E.clone().sub(S),n),Ru=between(j.wr.clone().sub(j.el),j.nA,W.clone().sub(E),n);
      const ax=j.el.clone().sub(j.ua).normalize(),rel=Qk.clone().invert().multiply(Ro),tw=twistOf(rel,ax),sw=rel.clone().multiply(tw.clone().invert());
      this.setz(b+1,j.ua,S,Qk.clone().multiply(part(sw,.38)));
      this.setz(b+2,j.ua,S,Qk.clone().multiply(sw).multiply(part(tw,.45)));this.setz(b+3,j.ua,S,Ro);
      const fx=j.wr.clone().sub(j.el).normalize(),th=twistOf(Ru.clone().invert().multiply(Qh),fx);
      this.setz(b+4,j.el,E,Ru.clone().multiply(part(th,.28)));this.setz(b+5,j.el,E,Ru.clone().multiply(part(th,.72)));this.setz(b+6,j.wr,W,Qh);
      G[s]={S,E,W,H:ziel,Qh,B:bar};
      // Bein
      const L=(P.bein&&(P.bein[s]||P.bein))||{p:[.17,.09,0],pol:[.1,0,1]};const ML=P.bein&&P.bein[s]&&P.bein[s].welt?V:M;const H=at(0,j.hip),F=ML(L.p),pl=ML(L.pol||[.15,0,1]),K=this.ik(H,F,j.lu,j.ll,pl),nl=pl.clone().cross(F.clone().sub(H)).normalize();
      const Rl=between(j.kn.clone().sub(j.hip),j.nL,K.clone().sub(H),nl),Rs=between(j.an.clone().sub(j.kn),j.nL,F.clone().sub(K),nl);
      const rl=Q0.clone().invert().multiply(Rl);this.setz(b+7,j.hip,H,Q0.clone().multiply(part(rl,.72)));this.setz(b+8,j.hip,H,Rl);this.setz(b+9,j.kn,K,Rs);this.setz(b+10,j.kn,K,Rs);{const o=K.clone().sub(H).applyQuaternion(Q0.clone().invert());this.uni.falten.value[s=='L'?'x':'y']=Math.max(0,Math.min(1.15,(Math.atan2(o.z,-o.y)-.12)/1.03))}
      const ft=L.fuss?ML(L.fuss):M([.12,0,1]),up=L.oben?ML(L.oben):Y.clone();const Rf=between(new T.Vector3(.02*g,0,1),Y,ft,up);this.setz(b+11,j.an,F,L.locker?Rs:Rf);
      this.mesh.morphTargetInfluences[s=='L'?0:1]=A.faust??(A.offen?(A.offen<1?.34:.12):1);G['b'+s]={H,K,F}}
  }
  ik(a,c,la,lb,pol){const d=c.clone().sub(a);let L=d.length();const mx=(la+lb)*.9985,ds=(la+lb)*.014;if(L>mx-ds){const N=mx-ds*Math.exp(-(L-mx+ds)/ds);c.copy(a).addScaledVector(d,N/L);L=N}d.normalize();const x=(la*la-lb*lb+L*L)/(2*L),h=Math.sqrt(Math.max(la*la-x*x,1e-6)),p=pol.clone().addScaledVector(d,-pol.dot(d)).normalize();return a.clone().addScaledVector(d,x).addScaledVector(p,h)}
  gesicht(g){const u=this.uni;u.blickL.value.set(...g.L);u.blickR.value.set(...g.R);u.lidzu.value=g.lid;u.mund.value.set(...g.mund);u.pup.value=g.pup;u.kopfM.value.setFromMatrix4(this.D[5]);u.haare.matrix.copy(this.D[5]);u.haare.matrixWorld.copy(this.D[5])}
  punkt(m,s){const i=this.meta.anker[m]?.[s];if(i==null)return null;const {pos,si,sw,nor}=this.roh,v=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3(pos[i*3],pos[i*3+1],pos[i*3+2]),q=new T.Vector3(nor[i*3],nor[i*3+1],nor[i*3+2]);
    for(let k=0;k<4;k++){const w=sw[i*4+k]/255;if(!w)continue;const M=this.D[si[i*4+k]];v.addScaledVector(p.clone().applyMatrix4(M),w);n.addScaledVector(q.clone().transformDirection(M),w)}return{p:v,n:n.normalize()}}
}
export {eul};
