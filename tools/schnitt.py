# Schnittmuster der Shorts: sauberes Netz aus Ringen um Huefte und Oberschenkel, passend zum Koerper.
import numpy as np
N,M=36,8                       # Punkte je halbem Hueftring, Punkte im Schritt
BUND,SCHRITT,SAUM=.193,.030,-.166
HINTEN,CZ=.024,.027             # hinten ist der Bund hoeher geschnitten, damit er auch im Sitzen deckt
_ss=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
def hinten(x,z): return HINTEN*_ss((-(z-CZ)/np.maximum(np.hypot(x,z-CZ),1e-6)-.25)/.65)
def rampe(y): return _ss((y-SCHRITT-.028)/(BUND-SCHRITT-.028))*(1-_ss((y-.225)/.095))
def nenn(P):
    """Hoehe im Schnittmuster: ueberall dort gleich, wo der Bund gleich weit weg ist."""
    h=hinten(P[:,0],P[:,2]); r=P[:,1].copy()
    for _ in range(25): r=P[:,1]-h*rampe(r)
    return r
def ring(P,y,c,W,weit,halb=None):
    """Aeussere Huelle eines Querschnitts als Abstand je Winkel (0 = vorn, 90 Grad = aussen)."""
    k=np.abs(P[:,1]-y)<.006; q=P[k][:,[0,2]]-c; r=np.linalg.norm(q,axis=1); a=np.arctan2(q[:,0],q[:,1]); g=np.linspace(-np.pi,np.pi,181); s=np.zeros(181)
    for i,b in enumerate(g): d=np.cos(a-b); s[i]=np.max(r*d)      # Stuetzfunktion: Stoff liegt nur aussen auf
    s=np.convolve(np.r_[s[-13:-1],s,s[1:13]],np.hanning(15)/np.hanning(15).sum(),'same')[12:-12]; ds=np.gradient(s,g); x=s*np.cos(g)-ds*np.sin(g); z=s*np.sin(g)+ds*np.cos(g); R=np.hypot(x,z); A=np.unwrap(np.arctan2(z,x)); return np.interp(np.angle(np.exp(1j*W)),A,R)+weit
def hose(P,links):
    """P: Koerperpunkte ohne Arme. Liefert Punkte, Vierecke, Ruhehoehe."""
    V=[];F=[]; yt=np.linspace(BUND,SCHRITT+.028,9); wt=np.arange(2*N)*np.pi/N; cz=CZ
    for y in yt:
        yy=y+hinten(np.sin(wt),cz+np.cos(wt))*rampe(y); we=np.interp(y,[.05,.10,.16,.193],[.014,.012,.0075,.0060]); r=ring(P,y,np.array([0,cz]),wt,we)
        for j in np.where(yy>y+1e-5)[0]: r[j]=ring(P,yy[j],np.array([0,cz]),wt[j:j+1],we)[0]
        V.append(np.stack([np.sin(wt)*r,yy,cz+np.cos(wt)*r],1))
    for k in range(len(yt)-1): F+=[[k*2*N+j,(k+1)*2*N+j,(k+1)*2*N+(j+1)%(2*N),k*2*N+(j+1)%(2*N)] for j in range(2*N)]
    V=np.concatenate(V); o=(len(yt)-1)*2*N; vo,hi=V[o],V[o+N]; t=np.arange(1,M)/M; st=np.stack([0*t,SCHRITT+.028-.030*np.sin(np.pi*t)**.8,vo[2]*(1-t)*1.+hi[2]*t],1); s0=len(V); V=np.concatenate([V,st])
    yl=np.linspace(SCHRITT+.012,SAUM,13)
    for s in(1,-1):
        kopf=[(o+j)%(o+2*N) if s>0 else o+(2*N-j)%(2*N) for j in range(N+1)]+[s0+i for i in range(M-2,-1,-1)]; n=len(kopf); w=np.r_[np.linspace(-62,242,N+1),np.linspace(242,298,M+1)[1:-1]]*np.pi/180; alt=kopf; A0=V[kopf]; Q=P[P[:,0]*s>0]*[s,1,1]
        for i,y in enumerate(yl):
            q=Q[(np.abs(Q[:,1]-y)<.006)&(Q[:,0]>.002)]; c=np.array([(q[:,0].min()+q[:,0].max())/2,(q[:,2].min()+q[:,2].max())/2]) if y<.0 else None
            if c is None: q=Q[np.abs(Q[:,1]+.004)<.006]; q=q[q[:,0]>.002]; c=np.array([(q[:,0].min()+q[:,0].max())/2,(q[:,2].min()+q[:,2].max())/2])
            r=ring(Q[Q[:,0]>.001],min(y,-.004) if y>-.004 else y,c,w,np.interp(y,[-.166,-.06,.04],[.0215,.0175,.013])); R=np.stack([c[0]+np.sin(w)*r,np.full(n,y),c[1]+np.cos(w)*r],1); R[:,0]=np.maximum(R[:,0],.0045+.006*np.clip((.03-y)/.12,0,1))
            g=np.clip((i+1)/5.,0,1); g=g*g*(3-2*g); T=A0*[s,1,1]; R=np.where(True,R*g+(T+[0,y-(SCHRITT+.028),0])*(1-g),R); R[:,1]=np.where(i<5,R[:,1],y); R=R*[s,1,1]
            b=len(V); V=np.concatenate([V,R]); neu=[b+j for j in range(n)]
            for j in range(n): f=[alt[j],neu[j],neu[(j+1)%n],alt[(j+1)%n]]; F.append(f if s>0 else f[::-1])
            alt=neu
    F=np.array(F); fest=(np.arange(len(V))<2*N)|(V[:,1]<SAUM+1e-4); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]])
    for _ in range(6):
        q=np.zeros_like(V); c=np.zeros(len(V)); np.add.at(q,e[:,0],V[e[:,1]]); np.add.at(q,e[:,1],V[e[:,0]]); np.add.at(c,e.ravel(),1); m=q/c[:,None]; V=np.where(fest[:,None],V,.6*V+.4*m)
    return V,F
def innen(v,f,ry,n):
    """Umgeschlagener Stoff: Innenseite an Bund und Hosenbein, damit der Stoff eine Dicke hat."""
    F=np.array(f); k=(ry[F]<-.035).all(1)|(ry[F]>.150).all(1); G=F[k]; u=np.unique(G); mp=np.full(len(v),-1); mp[u]=np.arange(len(u))+len(v); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); s=np.sort(e,1); q,ix,c=np.unique(s,axis=0,return_index=True,return_counts=True); r=e[ix[c==1]]
    return u,np.concatenate([mp[G][:,::-1],np.stack([r[:,1],r[:,0],mp[r[:,0]],mp[r[:,1]]],1)])
