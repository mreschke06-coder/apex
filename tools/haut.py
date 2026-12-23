# Hautfarbe und feinstes Relief malen, fuer den ganzen Koerper und noch einmal viermal feiner fuers Gesicht.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from form import haare
from skulptur import linie3
def st(q,lo,hi): t=np.clip((q-lo)/(hi-lo),0,1); return t*t*(3-2*t)
def norm(q): return (q-q.mean())/q.std()
HAAR=np.array([.036,.022,.014]); TON=np.array([.490,.290,.202])  # Zielton der Haut (linear), gleich fuer Kopf und Koerper
class Farben:
    def __init__(s,data):
        s.lad=lambda n:(np.array(Image.open(data+'/skins/textures/'+n+'.png').convert('RGB')).astype(np.float32)/255)**2.2
        s.alt,s.jung=s.lad('old_lightskinned_male_diffuse2'),s.lad('young_lightskinned_male_diffuse2'); r=np.random.default_rng(11); s.rausch=[norm(gaussian_filter(r.standard_normal((2048,2048)).astype(np.float32),k)) for k in(26,9,4)]
        yy,xx=np.mgrid[0:2048,0:2048]; k=(np.abs(yy-1057)<200)&(xx>1640)&(xx<1990); s.jung=s.jung*(s.alt[k].mean(0)/s.jung[k].mean(0)); s.kopfmittel=s.alt[k].mean(); s.lum=gaussian_filter(s.alt.mean(2)/s.kopfmittel,7); s.mass=None
    def vorbereiten(s,K):
        m=K['m']; r=m.copy(); r[1500:]=0; r[:,1300:]=0; ge=0; s.mass=TON/s.alt[r].mean(0)
    def malen(s,K,saat=1):
        W,H,m,P,N,gu,gv,a=[K[k] for k in('W','H','m','P','N','gu','gv','a')]; u0,v0,u1,v1=K['fen']; f=W/((u1-u0)*2048); xx=((np.arange(W)+.5)/W*(u1-u0)+u0)*2048-.5; yy=((np.arange(H)+.5)/H*(v1-v0)+v0)*2048-.5; XX,YY=np.meshgrid(xx.astype(np.float32),yy.astype(np.float32))
        gross=f>1.5; fein=gross and bool((m&(K['a'][...,3]<.5)&(K['a'][...,4]>.5)).any()); hol=lambda A:map_coordinates(A,[YY,XX],order=3 if gross else 1,mode='nearest').astype(np.float32); G=lambda q,r:gaussian_filter(q.astype(np.float32),r*f); rg=np.random.default_rng(saat); roh=lambda r:norm(gaussian_filter(rg.standard_normal((H,W)).astype(np.float32),r))
        X,Y,Z=P[...,0],P[...,1],P[...,2]; aX=np.abs(X); wq=np.abs(YY-1057); kopf=m&(XX>1290)&(YY>360)&(YY<1750)&(a[...,3]<.5); arm,leg,fore=a[...,0],a[...,1],a[...,2]
        ge=G(((XX>1640)&(wq<235)&(XX<1995))|((XX>1600)&(wq<130)&(XX<1995)),14)[...,None]
        if fein: ge=st(XX,1600,1650)[...,None]*st(wq,262,205)[...,None]+ge*0
        q=np.stack([hol(s.alt[...,k])*(1-ge[...,0])+hol(s.jung[...,k])*ge[...,0] for k in range(3)],-1)
        q=q*s.mass
        if fein: # aufgemalte Haare und Augen der Vorlage heraus, nur die weiche Hautfarbe behalten
            au=np.exp(-(((aX-.031)/.026)**2+((Y-.822)/.014)**2)**2)*(Z>.09)*kopf
            w=np.stack([G(q[...,k]*m,5)/np.maximum(G(m,5),1e-3) for k in range(3)],-1); wange=np.median(q[m&(np.abs(aX-.045)<.012)&(np.abs(Y-.797)<.008)],0); q=w+(q-w)*.35
            q=q*(1-au[...,None]*.85)+wange*np.array([.93,.86,.84])*au[...,None]*.85
        # Grundton ueberall gleich: Beine nicht roeter als der Oberkoerper
        gl=np.maximum(G(m,60),1e-3); tf=np.stack([G(q[...,k]*m,60)/gl for k in range(3)],-1); q=q*(1+(TON/np.maximum(tf,1e-3)-1)*(.62*np.clip(gl*1.2,0,1))[...,None])
        l3=q.mean(2,keepdims=True); gb=np.maximum(G(m,16),1e-3); vr=np.stack([G(q[...,k]/np.maximum(l3[...,0],1e-3)*m,16)/gb for k in range(3)],-1); q=q*(TON/TON.mean()/np.maximum(vr,1e-3))**(.88*np.clip(leg+.4*arm,0,1)[...,None]); hl=G(l3[...,0]*m,20)/np.maximum(G(m,20),1e-3); q=q*(TON.mean()/np.maximum(hl,1e-3))[...,None]**(.45*np.clip(leg,0,1)[...,None])
        # Fleckige Fotohaut beruhigen: an Beinen und Armen am meisten, Poren und Haare kommen spaeter dazu
        if not fein: gw=np.maximum(G(m,8),1e-3); w_=np.stack([G(q[...,k]*m,8)/gw for k in range(3)],-1); q=w_+(q-w_)*(1-np.clip(.62*leg+.35*arm+.18,0,.72))[...,None]
        # Masken
        lum=hol(s.lum); gm=np.maximum(G(m,14),.02); hM=G(kopf&(XX<1720)&(lum<.80)&((Z<.10)|(Y>.86)),14)/gm; hM=st(hM,.18,.90)
        # Haaransatz frei geformt: Stirn, leichte Geheimratsecken, Schlaefe, Kotelette
        zf=np.interp(Y,[.788,.800,.826,.842,.856,.868,.877,.884,.890,.896],[.058,.062,.068,.077,.090,.105,.123,.143,.160,.180])+.0022*hol(s.rausch[1])+.0012*hol(s.rausch[2]); vo=st(zf-Z,-.0035,.0085)*st(Y,.788,.803)
        hM=np.where(Z>.036,vo,hM)*kopf*(1-st(XX,1672,1690)*st(wq,232,246)*(Z<.036))*(1-st(aX,.0800,.0845)*st(Y,.775,.785)*(1-st(Y,.830,.838)))*(1-st(Z,.030,.036)*st(.050-Z,0,.004)*st(.836-Y,0,.006)); hM=np.where(m,G(hM*m,1.6)/np.maximum(G(m,1.6),.05),0)
        ob=np.interp(wq,[0,38,56,64,95,130,170,205,226,262],[1899,1893,1868,1826,1852,1848,1816,1766,1702,1690]); un=np.interp(wq,[0,100,160,210,245,262],[1990,1976,1950,1900,1840,1780]); ba=((XX>ob)&(XX<un)&(wq<262)).astype(np.float32); ba[(XX>1810)&(XX<1842-.0045*wq**1.6*.3)&(wq>5)&(wq<64)]=1; ba[(XX>1880)&(XX<1900)&(wq<13)]=1
        ba=st(G(ba,15),.16,1.0)*(1-.7*st(XX,1925,1985))*(1-.35*st(wq,120,225))*np.clip(.86+.16*hol(s.rausch[1])+.12*hol(s.rausch[2]),.4,1.1)*m; ba=np.clip(ba,0,1)*0  # glatt rasiert
        by=np.interp(aX,[.010,.018,.030,.042,.051,.057],[.8322,.8342,.8378,.8396,.8372,.8338]); bd=np.interp(aX,[.008,.013,.024,.040,.050,.057],[.0010,.0040,.0042,.0032,.0018,.0005]); br=np.exp(-np.abs((Y-by)/bd)**2.4)*st(aX,.0085,.015)*(1-st(aX,.050,.057))*(Z>.08)*kopf
        s.letzt=dict(hM=hM,ba=ba,br=br); h=np.zeros((H,W),np.float32)
        # Durchblutung, Braeune, Flecken
        fl=hol(s.rausch[0])*.6+hol(s.rausch[1])*.4; nase=np.exp(-((aX/.017)**2+((Y-.784)/.012)**2))*kopf*(Z>.14); wa=np.exp(-(((aX-.047)/.020)**2+((Y-.797)/.017)**2))*kopf*(Z>.07); ohr=st(aX,.076,.083)*kopf*(Y<.87)*(Y>.76); rot=.5+.22*fl-.20*kopf+.55*nase+.38*wa+.45*ohr+.50*np.exp(-((Y-.60)/.07)**2)*(N[...,2]<.3)*(aX<.30)+.18*(fore>.5)
        rot=np.clip(rot,0,1.3)[...,None]*(1-.8*hM[...,None]); q=q*(1+(rot-.45)*np.array([.12,-.13,-.19]))
        if kopf.any():
            un_=np.exp(-(((aX-.030)/.016)**2+((Y-.8085)/.0055)**2))*(Z>.09)*kopf; q=q*(1-un_[...,None]*np.array([.12,.20,.13])); lid=np.exp(-(((aX-.032)/.018)**2+((Y-.8270)/.0045)**2))*(Z>.09)*kopf; q=q*(1-lid[...,None]*np.array([.16,.23,.20]))
            if fein: # Lippen: klare Kante, feine senkrechte Linien
                oU=np.interp(aX,[0,.0055,.0135,.0235,.0275],[.7556,.7580,.7556,.7508,.7494]); uU=np.interp(aX,[0,.010,.020,.0255,.0275],[.7410,.7415,.7452,.7484,.7494]); li=st(Y-uU,-.0007,.0007)*st(oU-Y,-.0005,.0006)*(aX<.0278)*(Z>.10)*kopf; li=G(li,.35); fa=roh((9,1.6)) if False else norm(gaussian_filter(rg.standard_normal((H,W)).astype(np.float32),(1.5,7)))
                lf=wange*np.array([.86,.62,.62]); q=q*(1-li[...,None]*.72)+lf*(1+.07*fa[...,None])*(1-.22*st(Y,.7500,.7520)[...,None])*li[...,None]*.72; h-=li*(.00010*np.abs(fa)); s.lippe=li
        # Poren und feine Hautlinien
        if fein:
            k1=roh(1.15); po=st(k1,1.15,2.5); wo=np.clip(.30+.9*nase+.65*wa+.35*np.exp(-((Y-.858)/.018)**2),0,1)*kopf*(1-hM); h-=po*wo*.00016; q=q*(1-(po*wo)[...,None]*np.array([.18,.26,.30])); li2=(roh((.9,2.6))+roh((2.6,.9)))*.5; h+=li2*.000020*kopf; q=q*(1+.022*roh(1.6)[...,None]+.020*roh(5)[...,None])
        else: h+=roh(1.)*.000035
        sp=st(roh(1.5*f if not fein else 2.6),2.45,3.2)*(.30+.70*np.exp(-((Y-.60)/.10)**2)+.30*(nase+wa)); q=q*(1-np.clip(sp,0,1)[...,None]*np.array([.20,.30,.35]))
        # Bartschatten und Kopfhaut unter dem Kurzhaar, dann einzelne Haare
        q=q*(1-ba[...,None]*np.array([.30,.27,.20])); q=q*(1-hM[...,None]*.80)+HAAR*1.15*hM[...,None]*.80; q=q*(1-br[...,None]*.42)+HAAR*1.2*br[...,None]*.42
        fl_=np.linalg.norm(np.cross(gu,gv),axis=-1); fl_=np.where(m&(fl_>1e-6),1/np.maximum(fl_,1e-6),0); sx,sy=W/(u1-u0),H/(v1-v0); al=np.zeros((H,W),np.float32); fl_/=sx*sy   # Flaeche je Bildpunkt (m2)
        vorn=st(N[...,2],.05,.5)*(arm<.3)*(leg<.3); brh=np.exp(-((aX-.030)/.062)**2)*np.exp(-((Y-.525)/.060)**2)*vorn; lin=np.exp(-(X/.011)**2)*st(Y,.12,.20)*(1-st(Y,.40,.47))*vorn
        def ruf(dens,je_cm2,lang,kraft,richt,streu,breit):
            w=(dens*fl_).ravel(); su=w.sum()
            if su<=0: return
            n=int(rg.poisson(su*1e4*je_cm2)); c=np.cumsum(w); i=np.searchsorted(c,rg.random(n)*c[-1]); y,x=np.unravel_index(np.minimum(i,H*W-1),(H,W)); p=P[y,x]; d=richt(p,np.sign(p[:,0]))+rg.normal(0,streu,(n,3)); haare(al,x+rg.random(n),y+rg.random(n),d[:,0],d[:,1],d[:,2],lang*rg.uniform(.55,1.25,n),np.clip(kraft*rg.uniform(.6,1.2,n),0,1),gu.astype(np.float64),gv.astype(np.float64),W,H,sx,sy,breit)
        v=lambda *c:np.stack(np.broadcast_arrays(*c),-1).astype(float); hb=.62 if fein else .60
        ruf(br,430,.0072,.95,lambda p,s_:v(s_,np.interp(np.abs(p[:,0]),[.010,.020,.040,.058],[1.5,.55,.05,-.55]),0*s_),.16,hb*1.05)
        ruf(ba**1.4,120,.0042,.95,lambda p,s_:np.where((p[:,[1]]>.752)&(np.abs(p[:,[0]])<.03),v(s_*.8,-.7*np.ones_like(s_),0*s_),v(s_*.10,-1*np.ones_like(s_),.15*np.ones_like(s_))),.28,hb*.95)
        ruf(hM**1.3,190 if fein else 75,.0050,.88,lambda p,s_:np.where(p[:,[1]]>.885,v(0*s_,-.15*np.ones_like(s_),np.ones_like(s_)),v(0*s_,-.8*np.ones_like(s_),.55*np.ones_like(s_))),.22,hb)
        if not fein:
            ruf(lin*(1-st(Y,.145,.185)),9,.009,.22,lambda p,s_:v(-s_*.4,-np.ones_like(s_),0*s_),.35,.55); ruf((fore>.5)*(a[...,3]<.5)*1.,7,.012,.30,lambda p,s_:v(s_*.7,-.6*np.ones_like(s_),-.4*np.ones_like(s_)),.4,.55); ruf((leg>.4)*(st(Y,-.10,-.35)*.9+.1),9,.013,.34,lambda p,s_:v(0*s_,-np.ones_like(s_),0*s_),.4,.55)
        s.haar=al; q=q*(1-al[...,None]*.92)+HAAR*(1.0+.25*roh(3)[...,None])*al[...,None]*.92; h+=gaussian_filter(al*np.where(br+ba>.05,1,0),.6)*.00010
        return q,h
def fuellen(A,m):
    i=distance_transform_edt(~m,return_distances=False,return_indices=True); return A[i[0],i[1]]
def adern(P,m,Q,L):
    """Adern als weiche Schlaeuche: Liste aus (3D-Punkte, mm Hoehe, mm Breite)."""
    h=np.zeros(m.shape,np.float32); p=P[m]
    for q,mm,b in L: d,a=linie3(p,q,np.minimum(np.linspace(0,1,len(q)),np.linspace(1,0,len(q)))**.4*mm); x=np.zeros(m.shape,np.float32); x[m]=a*1e-3*np.exp(-(d/(b*1e-3))**2); h=np.maximum(h,x)
    return h
