# Kopf aus echten Scandaten. Form: ICT-FaceKit (USC, MIT). Haut: "Infinite, 3D Head Scan" von Lee Perry-Smith (CC BY 3.0).
# Das Gesicht selbst ist eine eigene Mischung aus der Scan-Statistik und zeigt keine echte Person.
import numpy as np, scipy.sparse as sp, form as FO
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, binary_dilation, zoom
from PIL import Image, ImageDraw
AW,AH=2304,1536; NV=13294; NH=11248            # Atlas; Gesicht+Kopf+Mundhoehle, davon Haut
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
H0,H1,HC=.6745,.722,.6755                       # Halsnaht: Hoehe laeuft schraeg nach hinten hoch
hoehe=lambda P:P[...,1]+.31*(P[...,2]-.03)
# Anstrengung: Brauen runter, Augen schmal, Nase kraus, Lippen fest
MIENE=dict(browDown=.62,eyeSquint=.42,cheekSquint=.45,noseSneer=.30,mouthPress=.45,mouthStretch=.22)
def laden(D):
    z=np.load(D+'ict.npz'); k=np.load(D+'kopflage.npz'); R=k['R']; s=float(k['s']); nam=[str(x) for x in z['namen']]; dr=lambda E:s*E.astype(float)@R.T
    bl=dr(z['E'][nam.index('eyeBlink_L')]+z['E'][nam.index('eyeBlink_R')]); an=sum(w*dr(z['E'][nam.index(n+q)]) for n,w in MIENE.items() for q in('_L','_R'))
    # Bewegung im Alltag: unten der Kiefer, oben die Brauen (ein Wert je Punkt reicht, die Zonen beruehren sich nicht), dazu ein leichtes Laecheln
    e=lambda n:dr(z['E'][nam.index(n)]); W=k['W'].astype(float); y=W[:,1:2]; mu=.5*e('jawOpen')*(1-ss(.797,.812,y))+(.75*(e('browInnerUp_L')+e('browInnerUp_R'))-.30*(e('browDown_L')+e('browDown_R')))*ss(.818,.834,y)
    la=e('mouthSmile_L')+.82*e('mouthSmile_R')+.32*(e('cheekSquint_L')+e('cheekSquint_R'))
    return dict(W=W,F=z['F'],U=z['U'],T=z['T'].astype(float),bl=bl,an=an,mu=mu,la=la)
def gewichte(baum,X,A,k=4):
    d,j=baum.query(X,k=k,workers=4); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); return (A[j]*w.reshape(w.shape+(1,)*(A.ndim-1))).sum(1)
def nachbar(F,n):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); A=sp.csr_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)); A.data[:]=1; return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def geometrie(D,Pf,nV,dfi,F3,W1,P1,dM1,dF1,GR1):
    """Pf,nV: feiner Koerper; dfi: Muskelhoehe dort; *1: Werte je Punkt der ersten Stufe."""
    k=laden(D); W=k['W'][:NV].copy(); F=k['F'][:13226]; A=nachbar(F,NV); sel=np.where((Pf[:,1]>.55)&(Pf[:,1]<.86)&(np.abs(Pf[:,0])<.25))[0]; bt=cKDTree(Pf[sel])
    h=hoehe(W); w=1-ss(H0+.006,H1,h); w[NH:]=0
    for it in range(4):
        _,j=bt.query(W,workers=4); j=sel[j]; n=nV[j]; off=((W-Pf[j])*n).sum(1); D_=-n*(off*w)[:,None]
        for _ in range(3): D_=np.where((w<1)[:,None],.5*D_+.5*(A@D_),D_)
        W=W+D_*(w>0)[:,None]*(1. if it else .9)
    _,j=bt.query(W,workers=4); j=sel[j]
    tief=np.zeros(NV); tief[:]=dfi[j]*w
    t1=cKDTree(P1); q=ss(H1+.05,H1-.01,h)[:,None] if False else (1-ss(H1-.01,H1+.05,h))[:,None]
    k.update(P=W,Fk=F,A=A,w=w,h=h,n0=nV[j],tief=tief,WG=gewichte(t1,W,W1),dM=gewichte(t1,W,dM1)*q,dF=gewichte(t1,W,dF1)*q,GR=gewichte(t1,W,GR1)*q)
    # Kopf und Hals weich gewichten
    for _ in range(6): k['WG']=.5*k['WG']+.5*(A@k['WG'])
    k['WG']/=k['WG'].sum(1,keepdims=True)
    # Am Hals laeuft die Bewegung aus, damit die Naht zum Koerper zu bleibt; im Mund wird es nach hinten dunkel
    for q in('mu','la'): k[q][:NV]*=(1-w)[:,None]
    k['mund']=np.zeros(NV); k['mund'][NH:]=np.clip(.30+(.150-W[NH:,2])/.012,.30,1)
    # Atlas: Gesicht links, Hinterkopf rechts oben
    T=k['T']; U=T.copy(); f=T[:,0]<1; U[f]=np.stack([T[f,0]*1536/AW,T[f,1]],1); b=(T[:,0]>=1)&(T[:,0]<2); U[b]=np.stack([(1536+(T[b,0]-1)*768)/AW,1-(1-T[b,1])*768/AH],1); k['UA']=U; k['UF']=k['U'][:13226]
    return k
def teil(k):
    """Netz fuer die App: Punkte an Texturnaehten geteilt, alles unter der Halsnaht faellt weg."""
    F,U=k['Fk'],k['UF']; da=(k['h'][F]>HC-.012).any(1); F,U=F[da],U[da]; n=FO.normalen(k['P'],k['Fk']); w=k['w'][:,None]; n=n*(1-w)+k['n0']*w; n/=np.linalg.norm(n,axis=1,keepdims=True); k['N']=n
    uq,inv=np.unique(F.ravel()*100000+U.ravel(),return_inverse=True); a,b=uq//100000,uq%100000; Q=inv.reshape(-1,4)
    k['teil_a']=a; return dict(a=a,P=k['P'][a],N=n[a],UV=k['UA'][b],W=k['WG'][a],T=Q[:,[0,1,2,0,2,3]].reshape(-1,3),DE=k['tief'][a],DM=k['dM'][a],DF=k['dF'][a],GR=k['GR'][a],BL=k['bl'][a],AN=k['an'][a],MU=k['mu'][a],LA=k['la'][a],RY=k['mund'][a])
# ---- Haut
g3=lambda C,s:np.stack([gaussian_filter(C[...,i],s) for i in range(C.shape[2])],-1)
def zufall(P,H,W,saat):
    """Neue, gleich beschaffene Haut aus einem echten Stueck: gleiche Schwingungen, zufaellig verschoben."""
    h,w=P.shape[:2]; f=np.sin(np.linspace(0,np.pi,h))[:,None]*np.sin(np.linspace(0,np.pi,w))[None]; Q=np.zeros((512,512,P.shape[2])); p=(P-P.mean((0,1)))*np.sqrt(f)[...,None]; Q[:min(h,512),:min(w,512)]=p[:512,:512]
    ph=np.random.default_rng(saat).random((512,512)); ph=np.exp(2j*np.pi*ph); R=np.stack([np.fft.ifft2(np.fft.fft2(Q[...,i])*ph).real for i in range(P.shape[2])],-1); R*=P.std((0,1))/np.maximum(R.std((0,1)),1e-9); return np.tile(R,(H//512+1,W//512+1,1))[:H,:W]
def scanhaut(D,ziel):
    """Aus dem Scan: Bart, Flecken und fremde Augenbrauenreste entfernen, Ton angleichen."""
    z=np.load(D+'scan_uv.npz'); C=z['C0'].astype(np.float32); Hh=z['H0'].astype(np.float32); S=2048; m=z['m0']; far=z['d0']; X,Y=np.meshgrid(np.arange(S)/S*900,np.arange(S)/S*900)
    def viel(p,r):
        i=Image.new('L',(S,S)); ImageDraw.Draw(i).polygon([(x/900*S,y/900*S) for x,y in p],fill=255); return gaussian_filter(np.array(i).astype(np.float32)/255,r)
    lippe=np.exp(-(((X-452)/98)**2+((Y-503)/72)**2)**3)
    bart=viel([(80,395),(118,335),(178,345),(250,395),(316,432),(338,425),(372,404),(452,398),(532,404),(562,425),(584,432),(650,395),(722,345),(782,335),(822,395),(828,620),(770,760),(620,812),(450,822),(280,812),(130,760),(74,620)],16); bart*=1-np.clip(lippe*1.6,0,1)
    braue=viel([(196,262),(200,200),(250,168),(330,172),(455,205),(580,172),(660,168),(706,205),(704,262),(660,238),(560,222),(455,228),(350,222),(250,236)],5)
    # Grobe Farbe ohne Bart
    aus=1-np.clip(bart*1.5+lippe*1.5+braue*1.3+(far>.09)*1.,0,1); lid=viel([(232,232),(330,214),(392,236),(388,274),(330,300),(260,298)],6)+viel([(670,232),(572,214),(510,236),(514,274),(572,300),(642,298)],6); rot=viel([(300,236),(382,236),(382,272),(300,272)],6)+viel([(600,236),(520,236),(520,272),(600,272)],6); aus*=1-.8*rot
    k=4; Ck,ak=C[::k,::k],aus[::k,::k]; L=np.zeros_like(Ck); G=np.zeros_like(ak)
    for s_,g_ in((10,1.),(24,.12),(60,.01),(120,.001)): L+=g_*g3(Ck*ak[...,None],s_); G+=g_*gaussian_filter(ak,s_)
    L=zoom(L/np.maximum(G,1e-6)[...,None],(k,k,1),order=1)[:S,:S]
    stirn=C[150:345,690:1360]; fein=stirn/g3(stirn,14)-1; neu=1+zufall(fein[15:-15,15:-15],S,S,3)
    hp=C/np.maximum(g3(C,9),1e-3); q=C.copy(); sch=gaussian_filter(np.clip(1-hp.mean(2),0,1),6)
    glatt=L*neu*(1-.030*np.clip(bart,0,1)[...,None]*np.array([1.25,.85,.55])); q=q*(1-bart[...,None])+glatt*bart[...,None]; q*=1-bart[...,None]*np.clip(1-hp.mean(2),0,.5)[...,None]*.10
    weg=np.clip(rot*1.2+(far>.10)*(1-lippe),0,1); weg=gaussian_filter(weg.astype(np.float32),3)[...,None]; q=q*(1-weg)+L*neu*weg
    # Pickel und Leberflecken: dunkle oder rote Ausreisser ausserhalb von Brauen und Lippen
    t=q/np.maximum(g3(q,22),1e-3); aus2=(np.clip((.80-t[...,1])/.10,0,1)*(1-np.clip(braue*3+lippe*2,0,1))*m).astype(np.float32); aus2=np.clip(gaussian_filter((aus2>.35).astype(np.float32),4)*3,0,1)[...,None]; q=q*(1-aus2)+g3(q,26)*neu*aus2
    # Rosa und gelbe Flaechen beruhigen, Lippen weniger rot
    lf=g3(q,40); lum=lf.mean(2,keepdims=True); mittel=(lf/lum)[aus>.8].mean(0); ruh=(mittel*lum/lf); q=q*(1+(ruh-1)*.58*(1-lippe[...,None])); haut=q[aus>.8].mean(0); q=q*(1-lippe[...,None]*.42)+q.mean(2,keepdims=True)*mittel*np.array([1.02,.90,.90])*lippe[...,None]*.42
    H1_=Hh-gaussian_filter(Hh,30); fl=gaussian_filter(H1_,5); th=2.2*np.median(np.abs(fl[m>0]))/.67; H1_-=gaussian_filter(np.where(np.abs(fl)>th,fl-np.sign(fl)*th,0)*(1-np.clip(lippe*2+braue,0,1)),2)*(1-np.exp(-(((X-450)/120)**2+((Y-330)/110)**2)**2)); pf=H1_[190:318,960:1088]; pf=(pf-gaussian_filter(pf,7))[...,None]; bw=gaussian_filter(np.clip(bart,0,1),2); H1_=H1_*(1-bw)+(zufall(pf,S,S,6)[...,0]+zufall(pf,S,S,7)[...,0].T)*bw*.70; H1_*=1-.5*braue
    # Hinterkopf und Hals
    B=z['C1'].astype(np.float32); d1=z['d1']; t=B/np.maximum(g3(B,22),1e-3); o=np.clip(gaussian_filter((np.abs(t[...,1]-1)>.10).astype(np.float32),5)*3,0,1)[...,None]; fn=B[1300:1400,900:1200]; fn=fn/g3(fn,14)-1; nb=1+zufall(fn,S,S,5); B=B*(1-o)+g3(B,26)*nb*o; o=gaussian_filter((d1>.12).astype(np.float32),6)[...,None]; B=B*(1-o)+g3(B,40)*nb*o; HB=z['H1'].astype(np.float32); HB=(HB-gaussian_filter(HB,30))*(1-o[...,0]); fl=gaussian_filter(HB,5); th=1.8*np.median(np.abs(fl[z['m1']>0]))/.67; HB-=gaussian_filter(np.where(np.abs(fl)>th,fl-np.sign(fl)*th,0),2)
    ton=np.asarray(ziel)/haut; print('Scanhaut',haut.round(3),'-> Ziel',np.round(ziel,3)); return dict(q0=q*ton,h0=H1_,q1=B*ton,h1=HB,braue=braue,dunkel=np.clip(1-hp.mean(2),0,1)*braue,lippe=lippe,bart=bart,rand0=m,rand1=z['m1'])
def atlas(a,b):
    """Zwei quadratische Karten in den gemeinsamen Atlas setzen."""
    c=a.ndim>2; f=lambda A,n:np.stack([np.array(Image.fromarray(A[...,i].astype(np.float32)).resize((n,n),Image.LANCZOS)) for i in range(A.shape[2])],-1) if A.ndim>2 else np.array(Image.fromarray(A.astype(np.float32)).resize((n,n),Image.LANCZOS))
    o=np.zeros((AH,AW)+((a.shape[2],) if c else ()),np.float32); o[:]=f(a,1536).mean((0,1)) if c else 0; o[:1536,:1536]=f(a,1536); o[:768,1536:]=f(b,768); return o

def malen(k,t,Pf,nV,F3,K1,q1,ziel,D,S=None):
    """Farbe, Neigung und Schatten des Kopfes in den Atlas backen."""
    P,F,U=k['P'],k['Fk'],k['UF']; Q=k['UA']; Mg=sp.identity(len(P),format='csr')
    for _ in range(2): M_,F=FO.cc(F,Mg.shape[0]); L_,U=FO.lin(U,len(Q)); Mg=M_@Mg; Q=L_@Q
    P2=Mg@P; w=Mg@k['w']; h=hoehe(P2); n=FO.normalen(P2,F); sel=np.where((Pf[:,1]>.58)&(Pf[:,1]<.80)&(np.abs(Pf[:,0])<.25))[0]; bt=cKDTree(Pf[sel]); _,j=bt.query(P2,workers=4); n=n*(1-w[:,None])+nV[sel[j]]*w[:,None]; n/=np.linalg.norm(n,axis=1,keepdims=True)
    P1_,F1_=(lambda M_,F_:(M_@P,F_))(*FO.cc(k['Fk'],len(P))); au=k['F'][21496:22296]; au2=k['F'][23094:23894]; fk=F3[(hoehe(Pf[F3])<HC-.014).all(1)&(Pf[F3][:,:,1]>.45).any(1)]
    Vg=np.concatenate([P1_,k['W'],Pf]); Fg=np.concatenate([F1_,au+len(P1_),au2+len(P1_),fk+len(P1_)+len(k['W'])]); z=np.where(h>HC-.02)[0]; ao=np.ones(len(P2)); a1=FO.verdeckung(P2[z],n[z],Vg,Fg,.055,40); a2=FO.verdeckung(P2[z],n[z],Vg,Fg,.010,24,2); ao[z]=np.clip(a1,0,1)*(.45+.55*np.clip(a2*1.05,0,1)); ao[P2[:,2]<-9]=1
    A3,m3=FO.rastern(Q,U,np.concatenate([n,ao[:,None],P2,h[:,None]],1),F,AW,AH); T=t['T']; uv=t['UV']; A1,m1=FO.rastern_t(uv,T,np.concatenate([t['P'],t['N']],1),T,AW,AH)
    V_=t['P']; e1,e2=V_[T[:,1]]-V_[T[:,0]],V_[T[:,2]]-V_[T[:,0]]; d1,d2=uv[T[:,1]]-uv[T[:,0]],uv[T[:,2]]-uv[T[:,0]]; nn=np.cross(e1,e2); q2=np.maximum((nn**2).sum(1,keepdims=True),1e-20); gu,gv=[(d1[:,[c]]*np.cross(e2,nn)+d2[:,[c]]*np.cross(nn,e1))/q2 for c in(0,1)]
    Gk,_=FO.rastern_t(uv,T,np.repeat(np.concatenate([gu,gv],1),3,0),np.arange(len(T)*3).reshape(-1,3),AW,AH); un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9); m=m1&m3
    K=dict(W=AW,H=AH,fen=(0,0,1,1),m=m,P=A3[...,4:7],N=un(A1[...,3:6]),nh=un(A3[...,:3]),ao=A3[...,3],gu=Gk[...,:3],gv=Gk[...,3:]); hh=A3[...,7]
    S=S or scanhaut(D,ziel); q=atlas(S['q0'],S['q1']); hf=atlas(S['h0'],S['h1'])*.0050; mund=np.zeros((AH,AW),bool)
    # Hals: grobe Farbe an den Koerper angleichen
    km=K1['m']&(K1['P'][...,1]>.60)&(K1['P'][...,1]<.80)&(np.abs(K1['P'][...,0])<.20); yy,xx=np.where(km); yy,xx=yy[::7],xx[::7]; kt=cKDTree(K1['P'][yy,xx]); zz=np.where(m&(hh<HC+.075)&(hh>HC-.02)); _,j=kt.query(K['P'][zz],k=24,workers=4); kf=q1[yy,xx][j].mean(1); gr=np.maximum(gaussian_filter(m.astype(np.float32),16),1e-3); lf=np.stack([gaussian_filter(q[...,c]*m,16)/gr for c in range(3)],-1); wt=(1-ss(HC,HC+.07,hh[zz]))[:,None]; q[zz]*=1+(kf/np.maximum(lf[zz],1e-3)-1)*wt
    # Hinterkopf (rechter Teil der Karte) an die Farbe der Stirn anschliessen: am Rand genau, dahinter im Mittel
    HX=AW*2//3; vo,hi=m.copy(),m.copy(); vo[:,HX:]=0; hi[:,:HX]=0; vo&=hh>HC+.05; hi&=hh>HC+.05; gl=lambda M:np.stack([gaussian_filter(q[...,c]*M,9)/np.maximum(gaussian_filter(M.astype(np.float32),9),1e-3) for c in range(3)],-1); lv,lh=gl(vo),gl(hi)
    vy,vx=[a_[::5] for a_ in np.where(vo)]; hy,hx=[a_[::3] for a_ in np.where(hi)]; d,j=cKDTree(K['P'][vy,vx]).query(K['P'][hy,hx],workers=4); k_=d<.0035; ru=np.clip(lv[vy[j[k_]],vx[j[k_]]]/np.maximum(lh[hy[k_],hx[k_]],1e-3),.5,2); rp=K['P'][hy[k_],hx[k_]]; zh=np.where(hi); mi=np.median(ru,0); print('Hinterkopf Farbe',len(ru),mi.round(3))
    d,j=cKDTree(rp).query(K['P'][zh],k=60,workers=4); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); f=ss(.0,.045,d[:,:1]); q[zh]*=(ru[j]*w[...,None]).sum(1)*(1-f)+mi*f
    # Glatze: glatte Kopfhaut. Brauen nur als Schatten unter den echten Haaren
    # Frisch rasiert: hauchfeiner kuehler Schimmer, winzige Haarwurzeln und etwas lebendigere Haut statt Politur
    X_,Y_,Z_=[K['P'][...,c] for c in range(3)]; aX=np.abs(X_); rn=np.random.default_rng(11); ra=lambda s:(lambda v:(v-v.mean())/v.std())(gaussian_filter(rn.standard_normal((AH,AW)).astype(np.float32),s))
    zf=np.interp(Y_,[.788,.800,.826,.842,.856,.868,.877,.884,.890,.896],[.058,.062,.068,.077,.090,.105,.123,.143,.160,.180]); un_=np.interp(Z_,[-.08,-.02,.02,.045,.060],[.722,.745,.782,.800,.805])
    ha=ss(-.010,.016,zf-Z_+.003*ra(9))*ss(-.010,.014,Y_-un_+.003*ra(12))*(1-ss(.078,.083,aX)*ss(.756,.768,Y_)*(1-ss(.838,.850,Y_))*ss(-.030,-.012,Z_))*m; k['kopfhaut']=ha
    wu=np.clip((ra(1.0)-1.25)/1.3,0,1); wo=.6*ra(26)+.4*ra(11); oben_=ss(.80,.86,Y_)[...,None]*m[...,None]
    q=q*(1-ha[...,None]*np.array([.105,.075,.050]))*(1-(ha*wu)[...,None]*np.array([.20,.19,.16]))*(1+.020*wo[...,None]*np.array([.7,1.25,1.4])*oben_); hf=hf-ha*wu*.00004
    du=atlas(S['dunkel'],S['dunkel']*0); k['dunkelA']=gaussian_filter(du,1.)
    k.update(K=K,hh=hh,S=S,fein=(cKDTree(P2[h>HC]),P2[h>HC],n[h>HC])); return K,q,hf
