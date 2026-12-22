# Bildhauerei auf dem fein unterteilten Koerper: Muskelbaeuche, Sehnen, Knochenkanten, Gesichtsfalten. Hoehen in Metern entlang der Normale.
import numpy as np, scipy.sparse as sp
from numba import njit, prange
from form import cc, lin, tri, normalen
import muscles as MU
@njit(parallel=True,cache=True)
def pdist(u,v,p):
    n=len(u);k=len(p);out=np.empty(n)
    for i in prange(n):
        ins=False;d=9.
        for a in range(k):
            x0,y0=p[a];x1,y1=p[(a+1)%k]
            if (y0>v[i])!=(y1>v[i]) and u[i]<(x1-x0)*(v[i]-y0)/(y1-y0)+x0: ins=not ins
            ex=x1-x0;ey=y1-y0;t=min(1.,max(0.,((u[i]-x0)*ex+(v[i]-y0)*ey)/(ex*ex+ey*ey+1e-12)));d=min(d,np.hypot(u[i]-x0-t*ex,v[i]-y0-t*ey))
        out[i]=d if ins else -d
    return out
@njit(parallel=True,cache=True)
def linie3(P,q,a):
    """Abstand zu einem 3D-Linienzug und Staerke am naechsten Punkt."""
    n=len(P);k=len(q)-1;D=np.empty(n);A=np.empty(n)
    for i in prange(n):
        b=9.;s=0.
        for j in range(k):
            e=q[j+1]-q[j];w=P[i]-q[j];t=min(1.,max(0.,(w@e)/(e@e+1e-12)));r=w-t*e;d=np.sqrt(r@r)
            if d<b: b=d;s=a[j]*(1-t)+a[j+1]*t
        D[i]=b;A[i]=s
    return D,A
def nachbarn(F,n):
    e=np.concatenate([F,np.roll(F,-1,1)]).reshape(2,-1); e=np.stack([F.ravel(),np.roll(F,-1,1).ravel()]); A=sp.csr_matrix((np.ones(e.shape[1]*2),(np.r_[e[0],e[1]],np.r_[e[1],e[0]])),(n,n)); A.data[:]=1
    return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def weich(h,A,it,l=.6):
    for _ in range(it): h=h+l*(A@h-h)
    return h
s_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# Muskelbaeuche: (Hoehe mm, Rundung mm, Nachglaetten)
BAUCH={'brust':(6.5,27),'schulterVorn':(4.2,20),'schulterSeite':(4.2,20),'schulterHinten':(4.2,20),'bizeps':(4.6,15),'brachialis':(3.,10),'trizeps':(5.,17),'unterarm':(3.2,13),'latissimus':(4.6,30),'trapezOben':(3.,20),'trapezMitte':(3.4,24),'trapezUnten':(3.6,22),'rotatoren':(4.2,20),'bauch':(6.2,15),'schraege':(3.4,22),'saege':(5.2,9),'ruecken':(6.,17),'quadrizeps':(5.,24),'beinbeuger':(4.,22),'waden':(5.,22),'schienbein':(2.6,12)}
BRUST=[(.009,.603),(.035,.617),(.075,.625),(.115,.630),(.152,.620),(.180,.594),(.193,.566),(.188,.535),(.168,.496),(.142,.462),(.107,.444),(.066,.443),(.030,.455),(.012,.476),(.009,.54)]
# Striche: ([(x,y)...], mm Hoehe, mm Breite) von vorn; 's' = von der Seite mit (y,z)
RUMPF=[([(0,.500),(0,.44),(0,.36),(0,.27),(0,.215)],-2.6,7),([(0,.185),(0,.13)],-1.2,5),([(0,.60),(0,.54),(0,.49)],-.8,14),
 ([(.068,.435),(.069,.37),(.067,.30),(.060,.235),(.050,.18)],-3.8,7),([(.012,.470),(.036,.455),(.062,.430),(.084,.392),(.098,.352)],2.6,6),
 ([(.128,.222),(.104,.172),(.074,.128),(.046,.092)],-4.6,7),([(.138,.236),(.122,.205),(.098,.178)],2.6,9),
 ([(.020,.636),(.045,.637),(.075,.643),(.105,.652),(.135,.660),(.162,.658)],3.9,9.5),([(.045,.660),(.080,.672),(.110,.680)],-3.4,17),([(.050,.617),(.085,.625),(.118,.632)],-1.3,12),([(0,.640)],-4.,11),
 ([(.049,.712),(.040,.695),(.030,.675),(.020,.657),(.013,.643)],4.2,7),([(.024,.690),(.016,.672),(.010,.658)],-2.2,6),([(.056,.700),(.048,.682),(.040,.667)],-2.0,7),([(0,.697)],3.4,6),([(0,.685),(0,.655)],1.4,7),
 ([(0,.678),(.020,.677),(.038,.682)],-.4,1.3)]
GESICHT=[([(.0172,.8248),(.0225,.8283),(.031,.8302),(.040,.8290),(.0478,.8243)],-1.35,1.2),([(.020,.8322),(.032,.8350),(.046,.8325)],.8,2.8),
 ([(.018,.8142),(.025,.8112),(.035,.8110),(.043,.8142)],-.42,1.0),([(.0165,.8150),(.0205,.8095),(.027,.8052)],-.75,2.5),([(.022,.8110),(.032,.8082),(.040,.8102)],.35,2.2),
 ([(.0485,.8212),(.0555,.8232)],-.20,.7),([(.0485,.8180),(.0560,.8165)],-.20,.7),([(.0052,.8345),(.0060,.8430)],-.42,1.2),([(.004,.8545),(.018,.8570),(.034,.8555),(.045,.8530)],-.17,1.1),([(.002,.8650),(.016,.8668),(.036,.8660)],-.17,1.1),
 ([(.0180,.7840),(.0235,.7760),(.0285,.7670)],-.95,1.8),([(.0285,.7670),(.0322,.7580)],-.35,2.2),([(.0275,.7850),(.0340,.7760)],.5,5),
 ([(.0140,.7880),(.0185,.7835),(.0192,.7780),(.0165,.7738)],-1.1,1.1),([(.0145,.7825),(.0150,.7785)],.6,2.6),([(0,.7845)],.7,4.5),([(.0085,.7905),(.0108,.7835),(.0098,.7785)],-.65,1.7),([(.0042,.8120),(.0048,.8020),(.0042,.7930)],.5,1.8),
 ([(.0040,.7705),(.0058,.7580)],.7,1.2),([(0,.7715),(0,.7590)],-.9,1.7),([(0,.7553),(.0055,.7577),(.0135,.7553),(.0235,.7506)],.5,.9),([(0,.7408),(.0100,.7412),(.0200,.7450)],.4,1.0),([(0,.7362),(.0110,.7370),(.0195,.7400)],-1.35,2.8),
 ([(.0275,.7495)],-.9,2.0),([(0,.7130),(0,.7235)],-.6,1.9),([(.0085,.7200)],.9,5.5),([(.034,.8045),(.047,.8015),(.060,.8035)],1.0,7),([(.046,.7800),(.052,.7690)],-1.2,10)]
SEITE=[([(.752,.066),(.768,.074)],1.4,11),([(.803,.118),(.807,.095),(.811,.072)],.8,6.),([(.846,.098)],-1.2,11),([(.8620,.1080),(.8500,.0930),(.8420,.0900),(.8330,.0830)],.22,1.0)]
def raeume(P,N,arm,leg,fore,hand):
    R=MU.R; sp_={}; ax=MU.ax
    t,s,L=ax(P,MU.A0,MU.A1); sp_['arm']=(t,s*L,np.radians(1)*R['arm'],L,(arm>.02)&(hand<.5)&(P[:,0]>.12))
    t,s,L=ax(P,MU.A1,MU.A2); sp_['fore']=(t,s*L,np.radians(1)*R['fore'],L,(fore>.3)&(hand<.5))
    t,s,L=ax(P,MU.L0,MU.L1); sp_['thigh']=(t,s*L,np.radians(1)*R['thigh'],L,(leg>.4)&(P[:,1]>-.33)&(P[:,0]<.3))
    t,s,L=ax(P,MU.L1,MU.L2); sp_['shin']=(t,s*L,np.radians(1)*R['shin'],L,(leg>.4)&(P[:,1]<-.31)&(P[:,1]>-.72))
    ph=np.degrees(np.arctan2(P[:,0],P[:,2]-.03)); body=(P[:,0]<.24)&(arm<.75)
    sp_['trunk']=(ph,P[:,1],np.radians(1)*R['trunk'],1,body); sp_['front']=(P[:,0],P[:,1],1,1,body&(N[:,2]>-.15)&(P[:,2]>.02)); sp_['back']=(P[:,0],P[:,1],1,1,body&(P[:,1]>-.05)&((N[:,2]<.32)&(P[:,2]<.09)))
    return sp_
def versatz(P,links):
    """Kein Bauch ist spiegelgleich: linke Haelfte sitzt ein paar Millimeter hoeher."""
    Q=P.copy(); f=np.exp(-(P[:,0]/.085)**2)*s_(.10,.18,P[:,1])*s_(.47,.43,P[:,1]); Q[:,1]-=np.where(links,.0042,-.0022)*f; return Q
def muskeln(P,N,arm,leg,fore,hand):
    """P gespiegelt (x>=0)."""
    SP=raeume(P,N,arm,leg,fore,hand); h=np.zeros(len(P)); L=[(n if not n.startswith('brust') else None,sp_,po,fi) for n,sp_,po,fi in MU.M]+[('brust','front',BRUST,None)]
    for name,sr,poly,_ in L:
        if name not in BAUCH: continue
        A,R=BAUCH[name]; u,v,su,sv,ok=SP[sr]
        for wrap in ((0,360,-360) if sr in('arm','fore','thigh','shin') else (0,)):
            U=(u+wrap)*su; pp=np.array([(a*su,b*(sv if sr not in('front','back','trunk') else 1)) for a,b in MU.curve(poly)],float); lo=pp.min(0);hi=pp.max(0)
            j=np.where(ok&(U>=lo[0])&(U<=hi[0])&(v>=lo[1])&(v<=hi[1]))[0]
            if not len(j): continue
            d=np.clip(pdist(U[j],v[j].astype(float),pp),0,None); x=np.clip(d/(R*1e-3),0,1); f=(1-(1-x)**2.3)*.82+.18*d/max(d.max(),1e-6); g=s_(-.006,.034,P[j,0]) if name.startswith('brust') else s_(-.004,.015,P[j,0]) if name=='bauch' else 1.; h[j]=np.maximum(h[j],A*1e-3*f*g)
    return h
def striche(P,N,links,L,seite=False,rng=None,streu=.4):
    """Striche links und rechts getrennt auf die Oberflaeche legen."""
    h=np.zeros(len(P)); S=np.where(links,1,-1); rng=rng or np.random.default_rng(4)
    for pts,mm,br in L:
        for s in(1,-1):
            q=np.array(pts,float); mitte=not seite and (np.abs(q[:,0])<1e-6).all()
            if mitte and s<0: continue
            if len(q)>1: q=q+rng.normal(0,streu*1e-3*min(1,br/2),q.shape)*(0 if mitte else 1)
            Q=[]
            sel=np.where((S==s)|mitte)[0] if not mitte else np.arange(len(P))
            for a,b in q:
                if seite: k=sel[(np.abs(P[sel,1]-a)<.004)&(np.abs(P[sel,2]-b)<.004)]; Q.append(P[k[np.argmax(P[k,0]*s)]] if len(k) else None)
                else: k=sel[(np.abs(P[sel,1]-b)<.004)&(np.abs(P[sel,0]*(1 if mitte else s)-a)<.004)]; Q.append(P[k[np.argmax(P[k,2])]] if len(k) else None)
            Q=[x for x in Q if x is not None]
            if not Q: continue
            if len(Q)==1: Q=[Q[0],Q[0]+1e-6]
            # glatte Kurve
            Q=np.array(Q); 
            if len(Q)>2: t=np.linspace(0,len(Q)-1,len(Q)*5); from_=__import__('scipy.interpolate',fromlist=['x']).CubicSpline(np.arange(len(Q)),Q)(t); Q=from_
            am=np.ones(len(Q))*mm*rng.uniform(.85,1.12)
            if len(Q)>2: e=np.linspace(0,1,len(Q)); am*=np.clip(np.minimum(e,1-e)/.22,0,1)**.6*.88+.12 if not mitte else 1
            w=br*1e-3; lo=Q.min(0)-3*w; hi=Q.max(0)+3*w; j=np.where(((P>lo)&(P<hi)).all(1))[0]
            D,A=linie3(P[j],Q,am); m=(N[j]@N[sel[np.argmin(((P[sel]-Q[len(Q)//2])**2).sum(1))]])>-.3; h[j]+=A*1e-3*np.exp(-(D/w)**2)*m
    return h
def formen(P3,F3,W3,stufen=3):
    """Liefert Hoehen: fest (Knochen, Gesicht) und defi (Muskelzeichnung)."""
    n=len(P3); A=nachbarn(F3,n); N=normalen(P3,F3); Ng=N.copy()
    for _ in range(12): Ng=A@Ng
    Ng/=np.linalg.norm(Ng,axis=1,keepdims=True)
    arm=W3[:,[8,9,10,11,12,20,21,22,23,24]].sum(1); leg=W3[:,[13,14,15,16,17,25,26,27,28,29]].sum(1); fore=W3[:,[9,10,11,12,21,22,23,24]].sum(1); hand=W3[:,[12,24]].sum(1); kopf=W3[:,5]+W3[:,4]
    li=P3[:,0]>0; Pm=versatz(P3*[1,1,1],li); Pm[:,0]=np.abs(Pm[:,0]); Nm=Ng.copy(); Nm[:,0]*=np.where(li,1,-1)
    m=muskeln(Pm,Nm,arm,leg,fore,hand)*(1-s_(.2,.6,kopf)); m=weich(m,A,10)
    rng=np.random.default_rng(4)
    r=striche(P3,Ng,li,RUMPF[:7],rng=rng,streu=1.2); r=weich(r,A,4)
    k=striche(P3,Ng,li,RUMPF[7:],rng=rng,streu=.8); g=striche(P3,N,li,GESICHT,rng=rng)+striche(P3,N,li,SEITE,True,rng=rng); g=weich(g,A,1)
    return dict(defi=m+r,fest=k+g,N=N,Ng=Ng,A=A,kopf=kopf)
