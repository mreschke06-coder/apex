// Weiche Haut an Schulter, Achsel, Nacken und Armen: Die einfache Knochenverformung knickt dort ein, sobald der Arm weit weg von der
// Ruhehaltung ist. Darum wird je Uebung an einigen Stellen der Bewegung die bessere Form gerechnet (Drehungen statt Mittelwerte, danach
// glatte Grundform plus feine Einzelheiten) und der Unterschied als kleine Verschiebung an die Grafikkarte gegeben.
import * as T from 'three';
const BR=512, ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const GLATT=[36,24]; // Durchgaenge: Grundform, und noch glatter fuer das Licht in Falten
export class Weich{
  constructor(f){this.f=f;const{p0,pt,si,sw,ix}=f.roh,n=pt.length,k=new Map(),slot=this.slot=new Float32Array(n).fill(-1),rep=[],mask=[];
    const mk=i=>{let hand=0,arm=0,kopf=0;for(let q=0;q<4;q++){const w=sw[i*4+q]/255,b=si[i*4+q];if(b==12||b==24)hand+=w;else if(b>=7&&b<=11||b>=19&&b<=23)arm+=w;else if(b==5)kopf+=w}return Math.max(ss(.25,.36,p0[i*3+1]),ss(.1,.6,arm))*(1-ss(.02,.45,hand))*(1-ss(.35,.92,kopf))};
    // Punkte an Texturnaehten und am Hals zusammenfassen
    for(let i=0;i<n;i++){if(pt[i]==1)continue;const s=Math.round(p0[i*3]*16384)+':'+Math.round(p0[i*3+1]*16384)+':'+Math.round(p0[i*3+2]*16384);let q=k.get(s);if(q==null){k.set(s,q=rep.length);rep.push(i);mask.push(mk(i))}slot[i]=q}
    // Nur der Bereich, der sich aendert, und ein Rand darum
    const nb=rep.map(()=>new Set()),A=[];for(let t=0;t<ix.length;t+=3){const a=slot[ix[t]],b=slot[ix[t+1]],c=slot[ix[t+2]];if(a<0||b<0||c<0||a==b||b==c||a==c)continue;if(!(mask[a]>0||mask[b]>0||mask[c]>0))continue;A.push(a,b,c);nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b)}
    const neu=new Int32Array(rep.length).fill(-1),li=[];for(let i=0;i<rep.length;i++)if(mask[i]>0&&nb[i].size)neu[i]=li.push(i)-1;const innen=this.innen=li.length;for(let i=0;i<rep.length;i++)if(neu[i]<0&&nb[i].size)neu[i]=li.push(i)-1;
    const m=this.m=li.length;this.rep=Int32Array.from(li,i=>rep[i]);this.mask=Float32Array.from(li,i=>mask[i]);for(let i=0;i<n;i++){const q=slot[i]<0?-1:neu[slot[i]];slot[i]=q<innen?q:-1}
    this.ab=new Int32Array(innen+1);const N=[];for(let i=0;i<innen;i++){for(const q of nb[li[i]])N.push(neu[q]);this.ab[i+1]=N.length}this.N=Int32Array.from(N);this.dr=Int32Array.from(A,a=>neu[a]);
    this.zeilen=Math.ceil(innen*2/BR);this.speicher=new Map();const F=()=>new Float32Array(m*3);Object.assign(this,{P:F(),L:F(),NL:F(),S:F(),Q:F(),Fa:new Float32Array(innen*9),d0:F(),n0:F(),kr:new Float32Array(innen)});
    this.uni={kor:{value:null},korP:{value:new T.Vector4()},korR:{value:new T.Matrix3()}};this.leer=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType);this.uni.kor.value=this.leer;this.stark=0;this.gueltig=false}
  glaetten(S,Q,n){const{innen,ab,N}=this;for(let d=0;d<n;d++){for(let i=0;i<innen;i++){let x=0,y=0,z=0;const a=ab[i],b=ab[i+1];for(let q=a;q<b;q++){const j=N[q]*3;x+=S[j];y+=S[j+1];z+=S[j+2]}const w=.7/(b-a),i3=i*3;Q[i3]=S[i3]*.3+x*w;Q[i3+1]=S[i3+1]*.3+y*w;Q[i3+2]=S[i3+2]*.3+z*w}for(let i=innen*3;i<S.length;i++)Q[i]=S[i];const t=S;S=Q;Q=t}return[S,Q]}
  // Begleitendes Dreibein je Punkt auf der glatten Form: Normale aus den Dreiecken, Richtung aus den Nachbarn mit festen Gewichten
  rahmen(S,F){const{innen,ab,N,dr,kw}=this,nn=this.nn||(this.nn=new Float32Array(this.m*3));nn.fill(0);for(let t=0;t<dr.length;t+=3){const a=dr[t]*3,b=dr[t+1]*3,c=dr[t+2]*3,ax=S[b]-S[a],ay=S[b+1]-S[a+1],az=S[b+2]-S[a+2],bx=S[c]-S[a],by=S[c+1]-S[a+1],bz=S[c+2]-S[a+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;for(const q of[a,b,c]){nn[q]+=x;nn[q+1]+=y;nn[q+2]+=z}}
    for(let i=0;i<innen;i++){const i3=i*3;let nx=nn[i3],ny=nn[i3+1],nz=nn[i3+2],l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;let x=0,y=0,z=0;for(let q=ab[i];q<ab[i+1];q++){const j=N[q]*3,w=kw[q];x+=S[j]*w;y+=S[j+1]*w;z+=S[j+2]*w}const e=x*nx+y*ny+z*nz;x-=e*nx;y-=e*ny;z-=e*nz;l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;const o=i*9;F[o]=x;F[o+1]=y;F[o+2]=z;F[o+3]=ny*z-nz*y;F[o+4]=nz*x-nx*z;F[o+5]=nx*y-ny*x;F[o+6]=nx;F[o+7]=ny;F[o+8]=nz}}
  kruemmung(S,F,z){let[A,B]=this.glaetten(Float32Array.from(S),this.Q2||(this.Q2=new Float32Array(S.length)),GLATT[1]);for(let i=0;i<this.innen;i++){const a=i*3,o=i*9;z[i]=(A[a]-S[a])*F[o+6]+(A[a+1]-S[a+1])*F[o+7]+(A[a+2]-S[a+2])*F[o+8]}this.Q2=B}
  // Ruhehaltung neu rechnen, nach jeder Aenderung der Koerperform
  ruhe(){const{pos,nor}=this.f.roh,{rep,m,innen,ab,N,d0,n0}=this;const P=new Float32Array(m*3);for(let i=0;i<m;i++)for(let c=0;c<3;c++)P[i*3+c]=pos[rep[i]*3+c];const[S]=this.glaetten(P.slice(),new Float32Array(m*3),GLATT[0]);
    // feste Gewichte: Winkel des Nachbarn in der Hautebene, Summe null
    const kw=this.kw=new Float32Array(N.length),nn=new Float32Array(m*3),dr=this.dr;for(let t=0;t<dr.length;t+=3){const a=dr[t]*3,b=dr[t+1]*3,c=dr[t+2]*3,ax=S[b]-S[a],ay=S[b+1]-S[a+1],az=S[b+2]-S[a+2],bx=S[c]-S[a],by=S[c+1]-S[a+1],bz=S[c+2]-S[a+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;for(const q of[a,b,c]){nn[q]+=x;nn[q+1]+=y;nn[q+2]+=z}}
    for(let i=0;i<innen;i++){const i3=i*3,l=Math.hypot(nn[i3],nn[i3+1],nn[i3+2])||1,nx=nn[i3]/l,ny=nn[i3+1]/l,nz=nn[i3+2]/l;let ax=Math.abs(ny)<.8?0:1,ay=ax?0:1,az=0,e=ax*nx+ay*ny;ax-=e*nx;ay-=e*ny;az-=e*nz;const la=Math.hypot(ax,ay,az);ax/=la;ay/=la;az/=la;let su=0;for(let q=ab[i];q<ab[i+1];q++){const j=N[q]*3,x=S[j]-S[i3],y=S[j+1]-S[i3+1],z=S[j+2]-S[i3+2],r=Math.hypot(x,y,z)||1;kw[q]=(x*ax+y*ay+z*az)/r;su+=kw[q]}su/=ab[i+1]-ab[i];for(let q=ab[i];q<ab[i+1];q++)kw[q]-=su}
    this.rahmen(S,this.Fa);const F=this.Fa;for(let i=0;i<innen;i++){const a=i*3,o=i*9,r=rep[i]*3;for(let k=0;k<3;k++){let d=0,q=0;for(let c=0;c<3;c++){d+=(P[a+c]-S[a+c])*F[o+k*3+c];q+=nor[r+c]*F[o+k*3+c]}d0[a+k]=d;n0[a+k]=q}}
    this.kruemmung(S,F,this.kr);for(const t of this.speicher.values())t.dispose();this.speicher.clear();this.gueltig=true}
  // Eine Stelle der Bewegung: schreibt Verschiebung, Licht und Normale in das Feld Z ab Platz o
  stelle(Z,o){const{pos,nor,si,sw}=this.f.roh,{rep,m,innen,mask,P,L,NL,d0,n0,Fa}=this,B=30,M=this.f.D.map(x=>x.elements),dq=this.dq||(this.dq=new Float32Array(B*8)),q=new T.Quaternion(),R=new T.Matrix4();
    for(let b=0;b<B;b++){const e=M[b];q.setFromRotationMatrix(this.f.D[b]);const x=q.x,y=q.y,z=q.z,w=q.w,tx=e[12],ty=e[13],tz=e[14];dq.set([x,y,z,w,.5*(tx*w+ty*z-tz*y),.5*(ty*w+tz*x-tx*z),.5*(tz*w+tx*y-ty*x),-.5*(tx*x+ty*y+tz*z)],b*8)}
    for(let i=0;i<m;i++){const r=rep[i],x=pos[r*3],y=pos[r*3+1],z=pos[r*3+2],nx=nor[r*3],ny=nor[r*3+1],nz=nor[r*3+2];let X=0,Y=0,U=0,a=0,b=0,c=0,h=0,hw=-1;const Q=[0,0,0,0,0,0,0,0];for(let k=0;k<4;k++)if(sw[r*4+k]>hw){hw=sw[r*4+k];h=si[r*4+k]*8}
      for(let k=0;k<4;k++){const w=sw[r*4+k]/255;if(!w)continue;const bi=si[r*4+k],e=M[bi],j=bi*8;X+=w*(e[0]*x+e[4]*y+e[8]*z+e[12]);Y+=w*(e[1]*x+e[5]*y+e[9]*z+e[13]);U+=w*(e[2]*x+e[6]*y+e[10]*z+e[14]);a+=w*(e[0]*nx+e[4]*ny+e[8]*nz);b+=w*(e[1]*nx+e[5]*ny+e[9]*nz);c+=w*(e[2]*nx+e[6]*ny+e[10]*nz);const s=dq[j]*dq[h]+dq[j+1]*dq[h+1]+dq[j+2]*dq[h+2]+dq[j+3]*dq[h+3]<0?-w:w;for(let v=0;v<8;v++)Q[v]+=s*dq[j+v]}
      const i3=i*3;L[i3]=X;L[i3+1]=Y;L[i3+2]=U;NL[i3]=a;NL[i3+1]=b;NL[i3+2]=c;
      const l=1/Math.hypot(Q[0],Q[1],Q[2],Q[3]),qx=Q[0]*l,qy=Q[1]*l,qz=Q[2]*l,qw=Q[3]*l,ex=Q[4]*l,ey=Q[5]*l,ez=Q[6]*l,ew=Q[7]*l,cx=qy*z-qz*y+qw*x,cy=qz*x-qx*z+qw*y,cz=qx*y-qy*x+qw*z;
      P[i3]=x+2*(qy*cz-qz*cy)+2*(qw*ex-ew*qx+qy*ez-qz*ey);P[i3+1]=y+2*(qz*cx-qx*cz)+2*(qw*ey-ew*qy+qz*ex-qx*ez);P[i3+2]=z+2*(qx*cy-qy*cx)+2*(qw*ez-ew*qz+qx*ey-qy*ex)}
    for(let i=innen*3;i<m*3;i++)P[i]=L[i];
    const S=this.glaetten(P,this.Q,GLATT[0])[0];const k1=this.k1||(this.k1=new Float32Array(innen));this.rahmen(S,Fa);this.kruemmung(S,Fa,k1);const e=M[3];
    for(let i=0;i<innen;i++){const a=i*3,j=i*9,g=mask[i],p=o+i*8,v=[0,0,0],w=[0,0,0],nl=Math.hypot(NL[a],NL[a+1],NL[a+2]);for(let c=0;c<3;c++){v[c]=(S[a+c]+Fa[j+c]*d0[a]+Fa[j+3+c]*d0[a+1]+Fa[j+6+c]*d0[a+2]-L[a+c])*g;w[c]=((Fa[j+c]*n0[a]+Fa[j+3+c]*n0[a+1]+Fa[j+6+c]*n0[a+2])*nl-NL[a+c])*g}
      for(let k=0;k<3;k++){const y=k*4;Z[p+k]=v[0]*e[y]+v[1]*e[y+1]+v[2]*e[y+2];Z[p+4+k]=w[0]*e[y]+w[1]*e[y+1]+w[2]*e[y+2]}
      // Oeffnet sich eine Falte (Achsel), kommt wieder Licht hin; schliesst sich eine, wird sie dunkler
      Z[p+3]=Math.max(-1,Math.min(1,(this.kr[i]-k1[i])/.006))*g}}
  // Stellen je Uebung: Laufen als Kreis, Wechselseiten einzeln
  plan(id,u){const K=u.lauf?14:id=='stand'?1:u.halten?2:u.pendel?9:7,V=u.wechsel?2:1;return{K,V,kreis:!!u.lauf,t:i=>u.lauf?i/K:K<2?0:i/(K-1)}}
  start(id,u,sofort){if(!this.gueltig)this.ruhe();const p=this.pl=this.plan(id,u);this.u=u;this.id=id;const da=this.speicher.get(id);if(da){this.arbeit=null;this.uni.kor.value=da;if(sofort)this.stark=1;return}
    const g=BR*this.zeilen*4;this.eins=this.eins||new Float32Array(g);this.arbeit={i:0,g,n:p.K*p.V,Z:new Uint16Array(g*p.K*p.V)};this.stark=0;this.uni.korP.value.w=0;this.uni.kor.value=this.leer;if(sofort){while(this.arbeit)this.weiter();this.stark=1}}
  weiter(){const a=this.arbeit,p=this.pl;if(!a)return;this.f.pose(this.u.pose(p.t(a.i%p.K),Math.floor(a.i/p.K)));const e=this.eins,H=T.DataUtils.toHalfFloat,o=a.i*a.g;this.stelle(e,0);for(let i=0,n=this.innen*8;i<n;i++)a.Z[o+i]=H(e[i]);if(++a.i<a.n)return;
    const t=new T.DataTexture(a.Z,BR,this.zeilen*a.n,T.RGBAFormat,T.HalfFloatType);t.needsUpdate=true;
    // Hoechstens acht Uebungen behalten, die aelteste geht zuerst
    if(this.speicher.size>7){const[k,v]=this.speicher.entries().next().value;v.dispose();this.speicher.delete(k)}this.speicher.set(this.id,t);this.uni.kor.value=t;this.arbeit=null}
  // Vor jedem Bild: die beiden Nachbarstellen und die Drehung des Brustkorbs
  setz(t,n,dt,sofort){const p=this.pl,k=this.uni.korP.value;if(!p||this.arbeit){k.w=0;return}this.stark=sofort?1:Math.min(1,this.stark+dt*2.5);const v=(n||0)%p.V*p.K,x=p.kreis?((t%1)+1)%1*p.K:Math.max(0,Math.min(1,t))*(p.K-1),a=Math.min(Math.floor(x),p.kreis?p.K-1:Math.max(0,p.K-2)),b=p.kreis?(a+1)%p.K:Math.min(p.K-1,a+1);k.set((v+a)*this.zeilen,(v+b)*this.zeilen,x-a,this.stark*this.stark*(3-2*this.stark));this.uni.korR.value.setFromMatrix4(this.f.D[3])}
}
export const KOR=`attribute float wk;uniform highp sampler2D kor;uniform vec4 korP;uniform mat3 korR;varying float vAuf;vec4 korrig(int n){int s=int(wk+.5)*2+n;ivec2 q=ivec2(s%${BR},s/${BR});return mix(texelFetch(kor,q+ivec2(0,int(korP.x+.5)),0),texelFetch(kor,q+ivec2(0,int(korP.y+.5)),0),korP.z)*korP.w;}\n`;
