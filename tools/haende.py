# Haende: Knoechel und Gelenke formen, Sehnen, Adern, Falten und Naegel malen. Laengen in Millimetern, gerechnet wird an der linken Hand (rechts gespiegelt).
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.interpolate import CubicSpline
from body import head,tail
s_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); e_=lambda v:v/np.linalg.norm(v)
# Mitte des Nagels im letzten Glied (mm ab Gelenk), Richtung nach aussen, halbe Laenge, halbe Breite
NAGEL={1:(23.1,(-.21,.79,.58),6.6,6.2),2:(18.9,(.65,.46,.61),5.7,5.0),3:(18.5,(.72,.40,.57),6.0,5.2),4:(20.0,(.80,.34,.47),5.7,4.9),5:(17.0,(.81,.30,.50),4.6,3.9)}
Q={f:np.array([head(f'finger{f}-{j}.L') for j in(1,2,3)]+[tail(f'finger{f}-3.L')])*1e3 for f in range(1,6)}
W0=head('wrist.L')*1e3; LA=e_(Q[3][0]-W0); QU=Q[2][0]-Q[5][0]; QU=e_(QU-LA*(QU@LA)); RU=np.cross(LA,QU); RU*=-np.sign((tail('finger1-3.L')*1e3-W0)@RU)
def finger(P):
    """Naechster Finger je Punkt mit Lage darin: Glied, mm ab jedem Gelenk, quer, nach aussen."""
    n=len(P); best=np.full(n,1e9); F=np.zeros(n,int); G=np.zeros(n,int); S=np.zeros(n); X=np.zeros(n); Y=np.zeros(n)
    for f,q in Q.items():
        D=np.array(NAGEL[f][1])
        for j in range(3):
            d=q[j+1]-q[j]; L=np.linalg.norm(d); d=d/L; r=P-q[j]; s=r@d; t=np.clip(s,-6 if j==0 else 0,L); a=np.linalg.norm(r-t[:,None]*d,axis=1); m=a<best-1e-9
            y=e_(D-d*(D@d)); x=np.cross(d,y); best[m]=a[m]; F[m]=f; G[m]=j; S[m]=s[m]; X[m]=(r@x)[m]; Y[m]=(r@y)[m]
    L=np.array([[0]*4]*6,float)
    for f,q in Q.items(): L[f,1:]=np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))
    u=S+L[F,G]; return dict(f=F,g=G,u=u,L=L,x=X,y=Y,r=np.hypot(X,Y),phi=np.degrees(np.arctan2(X,Y)),ab=best)
def flach(P): r=P-W0; return r@QU,r@LA,r@RU
def naegel_glaetten(P,T,hand,runden=10):
    """Das Grundnetz hat kantige Nagelplatten. Hier werden sie rund, die feine Form malt spaeter die Textur."""
    import scipy.sparse as sp
    M=np.abs(P*[1,0,0])*1e3+P*[0,1,1]*1e3; k=finger(M); w=np.zeros(len(P))
    for f in range(1,6): w+=(k['f']==f)*np.exp(-((k['u']-k['L'][f][2]-NAGEL[f][0]+1)/8.5)**4)
    w*=s_(-.35,.25,np.cos(np.radians(k['phi'])))*s_(.4,.9,hand)*(k['ab']<14); e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); A=sp.csr_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(P),len(P))); A.data[:]=1; A=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    Q_=P.copy()
    for i in range(runden*2): Q_=Q_+(.55 if i%2==0 else -.57)*w[:,None]*(A@Q_-Q_)
    print('Naegel geglaettet',int((w>.1).sum()),'bis mm',round(float(np.linalg.norm(Q_-P,axis=1).max()*1e3),2)); return Q_
def form(P,hand,links=None):
    """Hoehe entlang der Normale fuer das Grundnetz, in Metern."""
    P=np.abs(P*[1,0,0])*1e3+P*[0,1,1]*1e3; k=finger(P); h=np.zeros(len(P)); au=np.cos(np.radians(k['phi'])); se=np.abs(np.sin(np.radians(k['phi']))); a,b,c=flach(P)
    for f in range(1,6):
        m=k['f']==f; u=k['u']; L=k['L'][f]; i=L[2]; g=L[1]
        if f>1:
            h+=m*(.95*np.exp(-((u-g)/4.6)**2)*np.clip(.35+.65*au+.25*se,0,1.1)+.45*np.exp(-((u-i)/3.8)**2)*np.clip(.4+.6*au,0,1)-.45*np.exp(-((u-(g*.55))/6)**2)*se*s_(8,14,u)-.35*np.exp(-((u-(g+i)/2)/4.5)**2)*se)
            K=Q[f][0]; ka,kb,_=flach(K[None]); d=np.hypot(a-ka[0],b-kb[0]-1); h+=1.9*np.exp(-(d/6.5)**2)*s_(.0,6.,c-(flach(K[None])[2][0]))*(1 if f<5 else .8)
        else: h+=m*(.8*np.exp(-((u-i)/5)**2)*np.clip(.4+.6*au,0,1)+.7*np.exp(-((u-g)/6)**2)*np.clip(au,0,1))
        h+=m*.35*np.exp(-((u-(L[3]-11))/5)**2)*np.clip(-au,0,1)
    ruck=s_(0,6,c)
    for f in(2,3,4):  # Taeler zwischen den Knoecheln
        M=(Q[f][0]+Q[f+1][0])/2; ma,mb,_=flach(M[None]); h-=1.1*np.exp(-((a-ma[0])/3.6)**2-((b-mb[0]+3)/9)**2)*ruck
    h+=1.6*np.exp(-((a-25)/8)**2-((b-42)/13)**2)*ruck   # Muskel zwischen Daumen und Zeigefinger
    return h*1e-3*s_(.3,.9,hand)
# Linien auf Handruecken (Adern) und Handflaeche (Furchen): quer (+ zum Zeigefinger) und laengs ab Handgelenk
ADERN=[([(-25,80),(-22,64),(-13,47),(-7,28),(-3,8),(-7,-14)],.62,2.1),([(-8,86),(-10,70),(-13,47)],.46,1.7),([(9,87),(12,70),(6,53),(-7,28)],.52,1.8),([(31,70),(27,54),(18,36),(13,14),(16,-12)],.58,2.0),([(12,70),(19,62),(27,54)],.34,1.6)]
FLAECHE=[([(-38,58),(-20,60),(0,66),(13,78)],.27,.65),([(36,60),(16,57),(-8,47),(-28,36)],.25,.65),([(37,62),(25,50),(16,32),(13,10)],.36,.75),([(-3,64),(-2,40),(1,16)],.12,.6),([(8,60),(-6,30)],.10,.5),([(20,40),(2,28)],.10,.5),([(-24,3),(0,0),(22,3)],.40,.9),([(-24,-4),(0,-6),(22,-4)],.25,.8)]
def linien(a,b,L,rg,wackel=.8):
    h=np.zeros(len(a),np.float32)
    for q,mm,br in L:
        q=np.array(q,float); t=np.arange(len(q)); C=CubicSpline(t,q)(np.linspace(0,t[-1],len(q)*9)); C[1:-1]+=np.cumsum(rg.normal(0,wackel*.25,C.shape),0)[1:-1]*np.minimum(1,np.minimum(np.arange(1,len(C)-1),np.arange(len(C)-2,0,-1))/6)[:,None]*.6; e=np.linspace(0,1,len(C)); st=np.minimum(1,np.minimum(e,1-e)/.16+.15)*mm; D=np.full(len(a),99.); A=np.zeros(len(a))
        for i in range(len(C)-1):
            d=C[i+1]-C[i]; w=np.clip(((a-C[i,0])*d[0]+(b-C[i,1])*d[1])/(d@d+1e-9),0,1); r=np.hypot(a-C[i,0]-w*d[0],b-C[i,1]-w*d[1]); m=r<D; D[m]=r[m]; A[m]=st[i]
        h=np.maximum(h,A*np.exp(-(D/br)**2))
    return h
def malen(K,q,h,saat=5):
    """Feines Relief (m) und Farbe fuer ein Fenster, das nur eine Hand zeigt."""
    m=K['m']; P0=K['P'][m]; links=P0[:,0].mean()>0; P=np.abs(P0*[1,0,0])*1e3+P0*[0,1,1]*1e3; rg=np.random.default_rng(saat+int(links)); H,W=m.shape
    N=K['N'][m]*([1,1,1] if links else [-1,1,1]); k=finger(P); a,b,c=flach(P); n_=N@RU; u,L,phi,x=k['u'],k['L'],k['phi'],k['x']; co=np.cos(np.radians(phi)); z=np.zeros(len(P)); rot=np.zeros(len(P)); r2=np.zeros((H,W),np.float32)
    ra=lambda s:(lambda t:(t-t.mean())/t.std())(gaussian_filter(rg.standard_normal((H,W)).astype(np.float32),s))[m]
    wx,wy=ra(5)*.35,ra(9)*.8; f=k['f']; nagel=np.zeros(len(P)); rille=np.zeros(len(P)); wall=np.zeros(len(P)); mond=np.zeros(len(P)); rand=np.zeros(len(P)); amF=(u>2)&(k['ab']<13)
    for i in range(1,6):
        mi=(f==i); g1,g2,g3=L[i,1:]; ob=s_(.25,.75,co)*mi; un=s_(.15,.65,-co)*mi; bog=(phi/62)**2
        P_=[(g1+1.6,[-4.6,-2.7,-1.,.7,2.4,4.2],.38),(g2+(4. if i in(1,4,5) else 3.),[-1.9,-.3,1.4],.30)] if i>1 else [(g2+3.5,[-4.,-2.2,-.6,1.,2.7],.30),(g1+1,[-3,-.8,1.6],.20)]
        for g,L_,mm in P_:
            for o in L_: v=(u-g-o*(1+.55*bog)+wx+wy*.4); z-=ob*mm*(1-.35*abs(o)/5)*np.exp(-(v/.60)**2)
            rot+=ob*np.exp(-((u-g)/5.)**2)
            z+=ob*.35*np.exp(-((u-g)/4.6)**2)
        for g,L_,mm in ([(g1,[-1.3,.9],.50),(g2,[0],.45),(3.5,[.4],.26)] if i>1 else [(g2,[-.8,1.1],.45),(g1,[0,2.],.35)]):
            for o in L_: z-=un*mm*np.exp(-((u-g-o+wx*.8+wy*.5)/(.80 if g>4 else 1.3))**2)*(1 if g>4 else s_(5.6,3.0,np.abs(x)))
        sn,D,hl,hw=NAGEL[i]; am=(u-g2-sn)/hl; bq=np.radians(phi)*np.clip(k['r'],3.2,9)/hw; ex=2.3+1.3*s_(-.3,.6,am); e=(np.abs(am)**ex+np.abs(bq)**(ex+.5))**(1/ex); da=mi*(co>-.1)*(u>g2+4)
        pl=da*s_(1.03,.95,e); nagel=np.maximum(nagel,pl); vorn=s_(.30,.85,am); rille+=da*np.exp(-((e-1.02)/.10)**2)*(1-vorn)*(.62+.38*s_(.2,-.5,am)); wall+=da*np.exp(-((e-1.28)/.17)**2)*(1-vorn); mond+=pl*s_(-.44,-.60,am+.35*bq**2)*(.9 if i==1 else .55); rand+=pl*s_(.72,.80,am+.18*bq**2)
    ruck=s_(.15,.55,n_)*(1-amF*s_(4,9,u)); innen=s_(.15,.55,-n_)*(1-amF*s_(4,9,u))
    ad=linien(a+wy*.5,b+wy*.5,ADERN,rg,.35)*ruck*(.72+.28*np.tanh(ra(16)+.6)); z+=ad
    for i in(2,3,4,5):  # Strecksehnen zum Knoechel
        ka,kb,_=flach(Q[i][0][None]); t=np.clip(b/kb[0],0,1.1); ax=ka[0]*(.18+.82*t); z+=ruck*(.80 if i<5 else .55)*np.exp(-((a-ax)/(2.4+.9*(1-t)))**2)*s_(.25,.80,t)*s_(1.12,.92,t); d=np.hypot(a-ka[0],b-kb[0]-1); rot+=.8*ruck*np.exp(-(d/7)**2)
        for o in(-3.4,-1.2,1.1,3.3): z-=ruck*.16*np.exp(-((b-kb[0]-1-o*(1+.02*(a-ka[0])**2)+wx)/.6)**2)*np.exp(-((a-ka[0])/6)**2)
    fu=linien(a+wx,b+wy*.4,FLAECHE,rg,.5)*innen; z-=fu
    # Feine Hautfelder: kreuzende Linien, auf dem Ruecken deutlicher
    fe=np.minimum(np.abs(ra((1.1,2.6))),np.abs(ra((2.6,1.1)))); z-=.045*np.exp(-(fe/.25)**2)*(1-nagel)*(.4+.6*np.maximum(ruck,s_(0,.5,co)*amF))
    z=z*(1-nagel)+nagel*(.34*np.cos(np.clip(np.radians(phi)*1.6,-1.5,1.5))); z-=.30*rille; z+=.24*wall*(1-nagel); z+=rand*.10
    h2=h.copy(); h2[m]=h[m]*.45*(1-nagel)+z*1e-3
    # Farbe: Knoechel und Kuppen roeter, Handflaeche heller, Adern kuehl, Naegel hellrosa mit Mond und Rand
    ton=q[m].mean(0); c_=q[m]; hell=c_.mean(1,keepdims=True)/c_.mean(); kup=np.zeros(len(P))
    for i in range(1,6): kup+=(f==i)*s_(L[i,3]-16,L[i,3]-5,u)*s_(.3,-.5,co)
    soll=ton*(.72+.28*hell); c_=c_*.5+soll*.5; pa=np.clip(np.maximum(innen,amF*s_(.1,.7,-co)),0,1)[:,None]
    c_=c_*(1+pa*np.array([.13,.10,.12])); c_=c_*(1+np.clip(rot,0,1)[:,None]*np.array([.03,-.13,-.15])); c_=c_*(1+kup[:,None]*np.array([.06,-.07,-.05])); c_=c_*(1-np.clip(ad,0,1)[:,None]*np.array([.13,.045,.02])); c_=c_*(1-np.clip(fu*1.8,0,.6)[:,None]*np.array([.20,.38,.38]))
    c_=c_*(1-np.clip(rille*.8+.3*wall,0,1)[:,None]*np.array([.12,.30,.30]))*(1+.05*ra(14)[:,None]*np.array([.4,-.6,-.7]))
    nf=ton*np.array([1.20,1.10,1.22]); nf=nf*(1+.03*ra((3,1.2))[:,None]); nf=nf*(1-mond[:,None])+ton*np.array([1.34,1.42,1.62])*mond[:,None]; nf=nf*(1-rand[:,None])+ton*np.array([1.42,1.62,1.95])*rand[:,None]
    gl=np.zeros((H,W),np.float32); gl[m]=np.clip(nagel*(1-.3*rand),0,1); q2=q.copy(); q2[m]=np.clip(c_*(1-nagel[:,None])+nf*nagel[:,None],.01,.95); return q2,h2,gl
