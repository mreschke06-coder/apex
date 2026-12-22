# Verfeinert den Grundkoerper (Catmull-Clark) und tastet ihn in Texturkoordinaten ab.
import numpy as np, scipy.sparse as sp
from numba import njit, prange
def cc(F,n):
    """Ein Schritt Catmull-Clark fuer Vierecke. Liefert Gewichtsmatrix und neue Flaechen."""
    F=np.asarray(F); m=len(F); E=np.sort(np.stack([F,np.roll(F,-1,1)],2).reshape(-1,2),1); eu,ei,ec=np.unique(E,axis=0,return_inverse=True,return_counts=True); ei=ei.reshape(m,4); ne=len(eu)
    fp=sp.csr_matrix((np.full(4*m,.25),(np.repeat(np.arange(m),4),F.ravel())),(m,n))
    ef=sp.csr_matrix((np.ones(4*m),(ei.ravel(),np.repeat(np.arange(m),4))),(ne,m)); mid=sp.csr_matrix((np.full(2*ne,.5),(np.repeat(np.arange(ne),2),eu.ravel())),(ne,n))
    inn=(ec==2).astype(float); ep=sp.diags(.5*inn+(1-inn))@mid+sp.diags(.25*inn)@(ef@fp)
    rand=np.zeros(n,bool); rand[eu[ec==1].ravel()]=True
    val=np.bincount(eu.ravel(),minlength=n).astype(float); nf=np.maximum(np.bincount(F.ravel(),minlength=n),1).astype(float); val=np.maximum(val,1)
    vf=sp.csr_matrix((np.ones(4*m),(F.ravel(),np.repeat(np.arange(m),4))),(n,m)); ve=sp.csr_matrix((np.ones(2*ne),(eu.ravel(),np.repeat(np.arange(ne),2))),(n,ne))
    I=sp.identity(n,format='csr'); innen=sp.diags(1/val)@(sp.diags(1/nf)@vf@fp+2*sp.diags(1/val)@ve@mid)+sp.diags((val-3)/val)@I
    b=eu[ec==1]; Rb=sp.csr_matrix((np.full(2*len(b),.125),(b.ravel(),b[:,::-1].ravel())),(n,n))+.75*I
    r=rand.astype(float); S=sp.vstack([sp.diags(1-r)@innen+sp.diags(r)@Rb,ep,fp]).tocsr()
    e=n+ei; f=np.arange(m)+n+ne; F2=np.stack([np.stack([F[:,i],e[:,i],f,e[:,i-1]],1) for i in range(4)],1).reshape(-1,4)
    return S,F2
def lin(F,n):
    """Gleiche Aufteilung, aber geradlinig (fuer Texturkoordinaten)."""
    F=np.asarray(F); m=len(F); E=np.sort(np.stack([F,np.roll(F,-1,1)],2).reshape(-1,2),1); eu,ei=np.unique(E,axis=0,return_inverse=True); ei=ei.reshape(m,4); ne=len(eu)
    S=sp.vstack([sp.identity(n),sp.csr_matrix((np.full(2*ne,.5),(np.repeat(np.arange(ne),2),eu.ravel())),(ne,n)),sp.csr_matrix((np.full(4*m,.25),(np.repeat(np.arange(m),4),F.ravel())),(m,n))]).tocsr()
    e=n+ei; f=np.arange(m)+n+ne; return S,np.stack([np.stack([F[:,i],e[:,i],f,e[:,i-1]],1) for i in range(4)],1).reshape(-1,4)
def tri(F): return np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]])
def normalen(P,F):
    T=tri(F); n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.stack([np.bincount(T.ravel(),np.repeat(n[:,k],3),len(P)) for k in range(3)],1); return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
@njit(cache=True)
def _ras(P,A,TU,TA,W,H,k):
    out=np.zeros((H,W,k),np.float32); ma=np.zeros((H,W),np.bool_)
    for t in range(len(TU)):
        a,b,c=P[TU[t,0]],P[TU[t,1]],P[TU[t,2]]; d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-14: continue
        x0=max(int(np.floor(min(a[0],b[0],c[0])-.1)),0);x1=min(int(np.ceil(max(a[0],b[0],c[0])+.1)),W-1);y0=max(int(np.floor(min(a[1],b[1],c[1])-.1)),0);y1=min(int(np.ceil(max(a[1],b[1],c[1])+.1)),H-1)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/d; v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/d
                if u>=-.02 and v>=-.02 and u+v<=1.02:
                    ma[y,x]=True
                    for q in range(k): out[y,x,q]=(1-u-v)*A[TA[t,0],q]+u*A[TA[t,1],q]+v*A[TA[t,2],q]
    return out,ma
def rastern(uv,Fu,A,Fa,W,H,fenster=(0,0,1,1)):
    """fenster: u0,v0(oben),u1,v1 in Bildkoordinaten 0..1 (v nach unten)."""
    u0,v0,u1,v1=fenster; P=np.stack([(uv[:,0]-u0)/(u1-u0)*W-.5,((1-uv[:,1])-v0)/(v1-v0)*H-.5],1)
    A=np.asarray(A,np.float64); return _ras(P,A,tri(Fu).astype(np.int64),tri(Fa).astype(np.int64),W,H,A.shape[1])
def rastern_t(uv,TU,A,TA,W,H,fenster=(0,0,1,1)):
    u0,v0,u1,v1=fenster; P=np.stack([(uv[:,0]-u0)/(u1-u0)*W-.5,((1-uv[:,1])-v0)/(v1-v0)*H-.5],1)
    return _ras(P,np.asarray(A,np.float64),TU.astype(np.int64),TA.astype(np.int64),W,H,A.shape[1])
@njit(cache=True)
def haare(al,x,y,dx,dy,dz,L,st,gu,gv,W,H,sx,sy,br):
    """Einzelne Haare als weiche Striche. sx,sy: Bildpunkte je Textureinheit."""
    for i in range(len(x)):
        px,py=x[i],y[i];r=0.;d0,d1,d2=dx[i],dy[i],dz[i]
        for _ in range(400):
            a,b=int(px),int(py)
            if a<1 or b<1 or a>=W-2 or b>=H-2: break
            g=gu[b,a];h=gv[b,a];ux=(g[0]*d0+g[1]*d1+g[2]*d2)*sx;uy=-(h[0]*d0+h[1]*d1+h[2]*d2)*sy;q=np.hypot(ux,uy)
            if q<1e-6: break
            s=min(.6/q,L[i]*.2);t=r/L[i];w=st[i]*(1-.75*t);b2=br*(1-.45*t)
            for yy in range(b-1,b+3):
                for xx in range(a-1,a+3):
                    e=((xx-px)**2+(yy-py)**2)/(b2*b2);v=w*np.exp(-e)
                    if v>al[yy,xx]: al[yy,xx]=v
            px+=ux*s;py+=uy*s;r+=s
            if r>L[i]: break
def verdeckung(Po,No,Pg,Fg,r,strahlen=48,saat=1):
    """Wie viel Umgebungslicht kommt an? 1 = frei, 0 = tief in einer Falte."""
    from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    sc=rs.EmbreeScene(); TriangleMesh(sc,Pg[tri(Fg)].astype(np.float32)); rg=np.random.default_rng(saat); n=len(Po); s=np.zeros(n); f=np.where(np.abs(No[:,[0]])<.9,[[1.,0,0]],[[0,1.,0]]); t=np.cross(No,f); t/=np.linalg.norm(t,axis=1,keepdims=True); b=np.cross(No,t); o=(Po+No*.0004).astype(np.float32)
    dreh=rg.random(n)*2*np.pi
    for k in range(strahlen):
        z=np.sqrt(1-(k+.5)/strahlen); q=np.sqrt(1-z*z); a=dreh+k*2.399963; d=t*(q*np.cos(a))[:,None]+b*(q*np.sin(a))[:,None]+No*z
        e=sc.run(o,d.astype(np.float32),query='DISTANCE'); s+=np.where(e<r,(1-np.clip(e/r,0,1))**1.0,0)
    return 1-s/strahlen
