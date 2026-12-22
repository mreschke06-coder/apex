# Hand schliesst sich um einen runden Griff: jedes Glied beugt sich, bis die Haut den Griff beruehrt. Der Daumen legt sich gegenueber.
import numpy as np
from scipy.optimize import minimize
from scipy.spatial import cKDTree
R=.016   # Griffradius, gleich fuer Hanteln, Stangen, Seil und Maschinengriffe (src/uebungen3d.js: GRIFF)
def rot(a,w):
    x,y,z=a/np.linalg.norm(a);c,s=np.cos(w),np.sin(w);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
def greifen(B,W,head,tail,N):
    NB=len(B); fist=B.copy(); hands={}; dreh={}
    for S in 'LR':
        k=head('finger2-1.'+S)-head('finger5-1.'+S); k/=np.linalg.norm(k); kn=head('finger3-1.'+S)-head('wrist.'+S); kn/=np.linalg.norm(kn)
        k-=kn*(k@kn); k/=np.linalg.norm(k); p=np.cross(kn,k); p*=np.sign((tail('finger1-3.'+S)-head('wrist.'+S))@p)
        G={}
        for f in range(1,6):
            for j in range(1,4): w=np.zeros(NB); [w.__setitem__(int(i),g) for i,g in W[f'finger{f}-{j}.{S}'] if i<NB]; G[f,j]=w
        fing=sum(G.values()); arm=np.zeros(NB)
        for n in W:
            if n.endswith('.'+S) and (n.startswith('metacarpal') or n.startswith('wrist')): 
                for i,g in W[n]:
                    if i<NB: arm[int(i)]+=g
        mcp=(head('finger3-1.'+S)+head('finger4-1.'+S))/2
        ab=lambda q,c:(lambda d:np.linalg.norm(d-np.outer(d@k,k),axis=1))(q-c)
        # Griff liegt am Fingeransatz in der Handflaeche
        hf=np.where((arm>.5)&(np.abs((B-mcp)@k)<.05)&((B-mcp)@p>0)&((B-mcp)@kn>-.045))[0]; h=.0
        lo,hi=.012,.06
        for _ in range(30): h=(lo+hi)/2; lo,hi=(h,hi) if ab(B[hf],mcp-kn*.010+p*h).min()<R else (lo,h)
        c=mcp-kn*.010+p*hi
        def finger(f,Ms):
            """Ms: drei Drehungen (lokal je Gelenk). Liefert Lage der Glieder."""
            M=np.eye(3); t=None; L=[]
            for j in range(1,4):
                h_=head(f'finger{f}-{j}.{S}'); t=h_.copy() if t is None else M@(h_-h0)+t; M=M@Ms[j-1]; h0=h_; L.append((M,h_,t))
            return L
        def lage(f,L):
            w=sum(G[f,j] for j in(1,2,3)); i=np.where(w>.02)[0]; q=np.zeros((len(i),3))
            for j,(M,h_,t) in enumerate(L,1): q+=G[f,j][i,None]*((B[i]-h_)@M.T+t)
            return i,q+(1-w[i])[:,None]*B[i]
        fertig=[]; alle={}
        for f in range(2,6):
            fd=tail(f'finger{f}-1.{S}')-head(f'finger{f}-1.{S}'); fd/=np.linalg.norm(fd); ax=np.cross(fd,p); ax/=np.linalg.norm(ax); wi=[0.,0.,0.]
            for j in range(3):
                for a in np.arange(0,[86,102,72][j],1.5):
                    wi[j]=np.radians(a); L=finger(f,[rot(ax,x) for x in wi]); i,q=lage(f,L); u_=head(f'finger{f}-{j+1}.{S}'); v_=tail(f'finger{f}-{j+1}.{S}')-u_; s=(G[f,j+1][i]>.5)&((B[i]-u_)@v_/(v_@v_)>.42)
                    if ab(q[s],c).min()<R+.0004 and a>[12,20,20][j]: break
            fertig.append(lage(f,L)); alle[f]=L; dreh[S,f]=np.degrees(wi).round()
        fi=np.concatenate([q for _,q in fertig]); baum=cKDTree(fi)
        # Daumen
        d1=tail(f'finger1-1.{S}')-head(f'finger1-1.{S}'); d1/=np.linalg.norm(d1); beug=np.cross(d1,p); beug/=np.linalg.norm(beug); s3=None
        def dau(x): return finger(1,[rot(kn,x[0])@rot(p,x[1])@rot(d1,x[2]),rot(beug,x[3]),rot(beug,x[4])])
        pol=N[np.where(G[1,3]>.6)[0]]; g3=np.where(G[1,3]>.6)[0]
        ziel=c+k*.022+(kn*.10-0*p+p*.99)*(R+.012)-kn*.004   # ueber dem Zeigefinger, gegenueber der Handflaeche
        def kost(x):
            i,q=lage(1,dau(x)); d=ab(q,c); e=np.maximum(R+.0006-d,0); b,_=baum.query(q); g=np.maximum(.0045-b,0); m=G[1,3][i]>.6
            return 40*(e**2).sum()/len(q)*1e3+60*(g**2).sum()/len(q)*1e3+((q[m].mean(0)-ziel)**2).sum()*220+.012*(x[2]**2+x[1]**2)+.02*sum(max(0,-v)**2+max(0,v-1.1)**2 for v in x[3:])+.01*(x[3]-x[4])**2
        best=None
        for sx in(-1,1):
            for x3 in(.3,.8):
                r=minimize(kost,[sx*.6,0,0,x3,x3],method='Nelder-Mead',options=dict(maxiter=260,xatol=1e-3,fatol=1e-7)); best=r if best is None or r.fun<best.fun else best
        alle[1]=dau(best.x); dreh[S,1]=(best.x.round(2),round(best.fun,4))
        tot=sum(G.values()); i=np.where(tot>.005)[0]; q=np.zeros((len(i),3))
        for f,L in alle.items():
            for j,(M,h_,t) in enumerate(L,1): q+=G[f,j][i,None]*((B[i]-h_)@M.T+t)
        fist[i]=q+(1-np.minimum(tot[i],1))[:,None]*B[i]
        w=head('wrist.'+S); hands[S]=dict(wrist=w.tolist(),grip=c.tolist(),dir=kn.tolist(),bar=k.tolist(),palm=p.tolist())
    print('Beugung',dreh); return fist,hands
def freihalten(P,maske,H):
    """Nichts darf in den Griff ragen: Haut auf die Griffflaeche schieben."""
    P=P.copy(); n=0
    for S,sg in(('L',1),('R',-1)):
        c,k=np.array(H[S]['grip']),np.array(H[S]['bar']); i=np.where(maske&(P[:,0]*sg>0))[0]; d=P[i]-c; a=d@k; r=d-np.outer(a,k); l=np.linalg.norm(r,axis=1); m=(l<R+.0005)&(np.abs(a)<.075); n+=m.sum(); P[i[m]]+=r[m]/np.maximum(l[m],1e-5)[:,None]*(R+.0005-l[m])[:,None]
    print('an den Griff geschoben',n); return P
