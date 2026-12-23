# Falten der Shorts: kleiner Stoffloeser (XPBD). Der Oberschenkel hebt sich unter dem Stoff an, gespeichert wird der Unterschied zur einfachen Knochenbewegung.
# Aufruf: python falten.py ein.npz aus.npz winkel_grad abspreizen_grad
import sys,time,numpy as np,numba as nb
from scipy.spatial import cKDTree
def rot(ax,g): a=np.radians(g); c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]]) if ax=='x' else np.array([[c,-s,0],[s,c,0],[0,0,1]])
class Bein:
    """Knochenbewegung wie in src/figur.js: 13/25 Huefte zu 72 Prozent, 14/26 Oberschenkel ganz."""
    def __init__(s,d,WI,AB): s.d,s.WI,s.AB=d,WI,AB
    def mats(s,t):
        M={}
        for b,h,g in((13,s.d['hipL'],1),(25,s.d['hipR'],-1)):
            for i,f in((b,.72),(b+1,1.),(b+2,1.),(b+3,1.),(b+4,1.)): M[i]=(rot('z',g*s.AB*f*t)@rot('x',-s.WI*f*t),h)
        return M
    def lbs(s,P,W,t):
        o=np.zeros_like(P); r=np.ones(len(P)); W=W/W.sum(1,keepdims=True)
        for i,(R,h) in s.mats(t).items(): o+=W[:,[i]]*((P-h)@R.T+h); r-=W[:,i]
        return o+r[:,None]*P
    def blend(s,W,t):
        A=np.zeros((len(W),3,3)); r=np.ones(len(W)); W=W/W.sum(1,keepdims=True)
        for i,(R,h) in s.mats(t).items(): A+=W[:,i][:,None,None]*R; r-=W[:,i]
        return A+r[:,None,None]*np.eye(3)
def kanten(f):
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,3]],f[:,[3,0]]]); return np.unique(np.sort(e,1),axis=0)
def federn(f,ruhe,ry):
    """Kette und Schuss steif, Diagonalen weicher, Biegung ueber je zwei Felder."""
    e=kanten(f); q=np.sort(np.concatenate([f[:,[0,2]],f[:,[1,3]]]),1); n=len(ruhe); nb_=[[] for _ in range(n)]; fl=[set() for _ in range(n)]
    for a,b in e: nb_[a].append(b); nb_[b].append(a)
    for k,x in enumerate(f):
        for a in x: fl[a].add(k)
    bi=[]
    for a in range(n):
        N=nb_[a]
        for i in range(len(N)):
            for j in range(i+1,len(N)):
                if not(fl[N[i]]&fl[N[j]]&fl[a]) : bi.append((N[i],N[j]))
    bi=np.unique(np.sort(np.array(bi),1),axis=0)
    # weite Biegung: vier Felder in gerader Linie, damit die Falten breit und weich werden
    ge={}
    for a,b in bi: ge.setdefault(a,[]).append(b); ge.setdefault(b,[]).append(a)
    w4=[]
    for a in range(n):
        N=ge.get(a,[])
        for i in range(len(N)):
            for j in range(i+1,len(N)):
                u,w=ruhe[N[i]]-ruhe[a],ruhe[N[j]]-ruhe[a]
                if u@w<-.80*np.linalg.norm(u)*np.linalg.norm(w): w4.append((N[i],N[j]))
    w4=np.unique(np.sort(np.array(w4),1),axis=0); L=lambda p:np.linalg.norm(ruhe[p[:,0]]-ruhe[p[:,1]],axis=1); hs=((ry<-.143)|(ry>.150)).astype(float)
    S=[(e,L(e),np.full(len(e),STEIF)),(q,L(q),np.full(len(q),SCHER)),(bi,L(bi),BIEG*(1-.85*hs[bi].min(1))),(w4,L(w4),WEIT*(1-.6*hs[w4].min(1)))]
    I=np.concatenate([x[0] for x in S]); R=np.concatenate([x[1] for x in S]); K=np.concatenate([x[2] for x in S]); o=np.random.default_rng(1).permutation(len(I)); return I[o].astype(np.int64),R[o],K[o]
@nb.njit(fastmath=True,cache=True)
def lauf(x,v,I,R,K,fest,zug,z0,z1,bp0,bp1,bn,ix,sitz,sx,seite,m,dt,daempf,dick,reib,T):
    n=len(x); p=x.copy()
    for s in range(m):
        a=(s+1.)/m; ab=s/m
        for i in range(n):
            for c in range(3): p[i,c]=x[i,c]
            if fest[i]<1.:
                v[i,1]-=9.81*dt
                for c in range(3): x[i,c]+=v[i,c]*dt
        for k in range(len(I)):
            i=I[k,0];j=I[k,1];dx=x[i,0]-x[j,0];dy=x[i,1]-x[j,1];dz=x[i,2]-x[j,2];l=np.sqrt(dx*dx+dy*dy+dz*dz)+1e-12;wi=1.-fest[i];wj=1.-fest[j];g=wi+wj
            if g<=0.: continue
            f=(l-R[k])/(l*(g+K[k])); x[i,0]-=wi*f*dx;x[i,1]-=wi*f*dy;x[i,2]-=wi*f*dz;x[j,0]+=wj*f*dx;x[j,1]+=wj*f*dy;x[j,2]+=wj*f*dz
        for i in range(n):
            # Koerper
            for h in range(3):
                b=ix[i,h];px=bp0[b,0]*(1-a)+bp1[b,0]*a;py=bp0[b,1]*(1-a)+bp1[b,1]*a;pz=bp0[b,2]*(1-a)+bp1[b,2]*a
                d=(x[i,0]-px)*bn[b,0]+(x[i,1]-py)*bn[b,1]+(x[i,2]-pz)*bn[b,2]
                if d<dick and d>-.04:
                    q=dick-d; x[i,0]+=q*bn[b,0];x[i,1]+=q*bn[b,1];x[i,2]+=q*bn[b,2]
                    ux=(bp1[b,0]-bp0[b,0])/m;uy=(bp1[b,1]-bp0[b,1])/m;uz=(bp1[b,2]-bp0[b,2])/m
                    rx=x[i,0]-p[i,0]-ux;ry=x[i,1]-p[i,1]-uy;rz=x[i,2]-p[i,2]-uz;nn=rx*bn[b,0]+ry*bn[b,1]+rz*bn[b,2];rx-=nn*bn[b,0];ry-=nn*bn[b,1];rz-=nn*bn[b,2];l=np.sqrt(rx*rx+ry*ry+rz*rz)+1e-12;w=min(1.,reib*q/l)
                    x[i,0]-=w*rx;x[i,1]-=w*ry;x[i,2]-=w*rz
            si=sitz-max(0.,x[i,2]-.03)*sx # Sitzflaeche, vorn dem Oberschenkel nach geneigt
            if x[i,1]<si:
                q=si-x[i,1]; x[i,1]=si; rx=x[i,0]-p[i,0];rz=x[i,2]-p[i,2];l=np.sqrt(rx*rx+rz*rz)+1e-12;w=min(1.,.5*q/l);x[i,0]-=w*rx;x[i,2]-=w*rz
            if seite[i]!=0. and x[i,0]*seite[i]<.0022: x[i,0]=.0022*seite[i]
            if zug[i]>0.:
                for c in range(3):
                    q=z0[i,c]*(1-a)+z1[i,c]*a
                    if c==1: q=max(q,sitz-max(0.,x[i,2]-.03)*sx)
                    x[i,c]+=(q-x[i,c])*zug[i]
            for c in range(3): v[i,c]=(x[i,c]-p[i,c])/dt*daempf
STEIF,SCHER,BIEG,WEIT=.1,2.,2.,8.
FUEHR,SAUMZ,UEBER,GLATT=.0015,.012,.6,6
VORN=.2   # Sitz faellt vorn etwas schneller ab als der Oberschenkel, sonst knuellt sich der Saum
def normalen(V,F):
    n=np.zeros_like(V); a=np.cross(V[F[:,2]]-V[F[:,0]],V[F[:,3]]-V[F[:,1]])
    for c in range(4): np.add.at(n,F[:,c],a)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def glatt(A,f,runden):
    e=kanten(f); e=np.concatenate([e,e[:,::-1]]); gr=np.bincount(e[:,0],minlength=len(A))[:,None]
    def g(A,s): m=np.zeros_like(A); np.add.at(m,e[:,0],A[e[:,1]]); return A+s*(m/gr-A)
    for _ in range(runden): A=g(g(A,.5),-.52)
    return A
def entklappen(L,D,f,E,kf,dehn=5,weich=14):
    """Wo der Stoff an der Leiste umschlaegt, saehe man seine Innenseite. Dort geht er weich in die einfache Form ueber."""
    e=kanten(f); ee=np.concatenate([e,e[:,::-1]]); gr=np.bincount(ee[:,0],minlength=len(L)); bn=normalen(E,kf); T=cKDTree(E)
    def um(x): n=np.cross(x[f[:,2]]-x[f[:,0]],x[f[:,3]]-x[f[:,1]]); return (n*bn[T.query(x[f].mean(1))[1]]).sum(1)<-.1*np.linalg.norm(n,axis=1)
    alt=um(L); w=np.zeros(len(L))
    for _ in range(4):
        u=um(L+D*(1-w)[:,None])&~alt
        if not u.any(): break
        m=np.zeros(len(L)); m[f[u]]=1
        for _ in range(dehn): q=m.copy(); np.maximum.at(q,ee[:,0],m[ee[:,1]]); m=q
        for _ in range(weich): q=np.zeros(len(L)); np.add.at(q,ee[:,0],m[ee[:,1]]); m=.4*m+.6*q/gr
        w=np.maximum(w,np.clip(m*1.6,0,1))
    return D*(1-w)[:,None]
def rechne(d,WI,AB,heben=1.1,ruhen=1.2,m=10,dt=1/1500,dick=.0036,reib=.35,weite=1.,sitzen=True,log=False):
    t0=time.time(); B=Bein(d,WI,AB); v0,f,ry,W=d['v'],d['f'],d['ry'],d['W']; kf=d['kf']; kv=d['kv']; k=(kv[kf][:,:,1]>-.33).all(1); u=np.unique(kf[k]); mp=np.full(len(kv),-1); mp[u]=np.arange(len(u)); kf=mp[kf[k]]; kW=d['kW'][u]; kv=kv[u]
    I,R,K=federn(f,v0,ry); R=R*weite; ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1)); fest=ss((ry-.158)/.014)
    # Zug zur einfachen Form: Bund ganz, Saum etwas, dazwischen kaum. So sitzt die Hose ordentlich und wirft trotzdem Falten.
    zug=np.maximum(np.where(fest>.995,1.,fest*.25),FUEHR+(SAUMZ-FUEHR)*ss((-.120-ry)/.030)); fest=np.where(fest>.995,1.,0.); seite=np.where(ry<.0,np.sign(v0[:,0]),0.); x=v0.copy(); v=np.zeros_like(x); E=B.lbs(kv,kW,1.); tief=E[np.abs(E[:,2])<.10][:,1].min()-.007; neig=max(0.,(tief+.007-E[np.abs(E[:,2]-.21)<.012][:,1].min())/.18+VORN) if sitzen else 0.
    H=int(heben/dt/m); G=int(ruhen/dt/m); an=lambda j:ss(np.array(j/H)).item(); b0,z0=kv,v0
    def laenge(z): l=np.linalg.norm(z[I[:,0]]-z[I[:,1]],axis=1); return l+UEBER*np.maximum(R-l,0) # wo Stoff uebrig ist, bleibt ein Teil davon als Falte
    for j in range(-40,H+G):
        if j<0: # erst zur Ruhe kommen lassen
            bn=normalen(kv,kf); lauf(x,v,I,R,K,fest,zug,v0,v0,kv,kv,bn,cKDTree(kv).query(x,k=3)[1],-9.,0.,seite,m,dt,.6,dick*min(1,(j+41)/30),reib,0.); v*=.5; continue
        t1=an(j+1); b1=B.lbs(kv,kW,t1); z1=B.lbs(v0,W,t1); bn=normalen(b1,kf); ix=cKDTree(b1).query(x,k=3)[1]
        s=(tief-.12*(1-an(j-H*.1))) if sitzen else -9.
        lauf(x,v,I,laenge(z1),K,fest,zug,z0,z1,b0,b1,bn,ix,s,neig,seite,m,dt,.997 if j<H+G*.4 else .985,dick,reib,t1); b0,z0=b1,z1
        if log and j%40==0: print(j,round(t1,2),'v',round(float(np.abs(v).max()),3))
    if log: print('Sitz',round(tief,3),'Neigung',round(neig,3))
    L=B.lbs(v0,W,1.); D=entklappen(L,glatt(x-L,f,GLATT),f,E,kf); x=L+D
    for _ in range(3): # nach dem Glaetten wieder ueber die Haut heben, weich verteilt
        w=np.zeros(len(x)); T=cKDTree(E); bn=normalen(E,kf); ix=T.query(x,k=3)[1]
        for h in range(3): e=((x-E[ix[:,h]])*bn[ix[:,h]]).sum(1); w=np.maximum(w,np.where(e>-.03,np.clip(dick+.0008-e,0,.012),0))
        D=D+glatt(w[:,None]*bn[ix[:,0]],f,1); x=L+D
    Bd=np.linalg.solve(B.blend(W,1.),D[:,:,None])[:,:,0]; l=np.linalg.norm(Bd,axis=1)*1000
    print('falten',round(time.time()-t0,1),'s  Verschiebung mm max',round(l.max(),1),'mittel',round(l.mean(),1),'Tempo am Ende',round(float(np.abs(v).max()),3))
    return dict(d=Bd,sim=x,lbs=L,koerper=E,kf=kf,f=f)
def stehen(d):
    """Hose faellt im Stand: etwas mehr Stoff als noetig, damit sie locker haengt."""
    global FUEHR,SAUMZ,UEBER
    alt=FUEHR,SAUMZ,UEBER; FUEHR,SAUMZ,UEBER=.0004,.002,1.; r=rechne(d,0.,0.,heben=.3,ruhen=1.6,weite=1.045,sitzen=False); FUEHR,SAUMZ,UEBER=alt; return r
if __name__=='__main__':
    import os; exec(os.environ.get('PAR',''))
    np.savez(sys.argv[2],**rechne(dict(np.load(sys.argv[1])),float(sys.argv[3]),float(sys.argv[4]),log=len(sys.argv)>5))
