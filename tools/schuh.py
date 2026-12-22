# Laufschuh: Farbe und Hoehe werden aus der 3D-Form gemalt (Abstand zum Boden, Lage zwischen Ferse und Spitze). Keine Marke.
import numpy as np
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt, maximum_filter as mxf
from PIL import Image, ImageDraw
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def achse(P):  # Ferse 0, Spitze 1, dazu seitlich in Metern
    c=P[:,[0,2]].mean(0); u,_,v=np.linalg.svd(P[:,[0,2]]-c,full_matrices=False); a=v[0]*np.sign(v[0][1]); b=np.array([a[1],-a[0]]); s=(P[:,[0,2]]-c)@a
    return lambda Q:(((Q[...,[0,2]]-c)@a-s.min())/(s.max()-s.min()),(Q[...,[0,2]]-c)@b)
kante=lambda s:.0245+.011*(1-s)**1.6+.007*ss(.86,1.,s)          # Oberkante der Zwischensohle ueber dem Boden
def sohle(P,N,floor):  # Zwischensohle steht ein wenig ueber
    s,_=achse(P)(P); r=N*[1,0,1]; r/=np.maximum(np.linalg.norm(r,axis=1,keepdims=True),.35); return P+r*(ss(kante(s)+.006,kante(s)-.003,P[:,1]-floor)*.0024)[:,None]
def karte(P,F,FU,T,n):
    X=np.full((n,n,3),np.nan)
    for f,u in zip(F,FU):
        for t in((0,1,2),(0,2,3)):
            i=f[list(t)]; k=u[list(t)]
            if len(set(i))<3: continue
            a=np.stack([T[k,0]*n,(1-T[k,1])*n],1); M=np.c_[a[1]-a[0],a[2]-a[0]]
            if abs(np.linalg.det(M))<1e-9: continue
            x0,y0=np.maximum(np.floor(a.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(a.max(0)).astype(int)+1,n-1); yy,xx=np.mgrid[y0:y1+1,x0:x1+1]
            q=np.stack([xx-a[0,0],yy-a[0,1]],-1)@np.linalg.inv(M).T; ok=(q.min(-1)>=-.03)&(q.sum(-1)<=1.03); v=P[i[0]]+q[...,:1]*(P[i[1]]-P[i[0]])+q[...,1:]*(P[i[2]]-P[i[0]]); X[yy[ok],xx[ok]]=v[ok]
    leer=np.isnan(X[...,0]); j=edt(leer,return_distances=False,return_indices=True); return X[j[0],j[1]],leer
def malen(P,F,FU,T,floor,n=1024):
    X,leer=karte(P,F,FU,T,n); X=gf(X,(1.2,1.2,0)); s,q=achse(P)(X); h=X[...,1]-floor; Y,Xb=np.mgrid[0:n,0:n]*900./n; unten=Y<250; unten&=~((Xb<232)|((Y>205+.18*(Xb-230))&(Xb<560)&(Y>252)))
    # Sohleninsel liegt oben im Bild: alles, was dort nicht zum Oberteil gehoert
    L=Image.new('L',(n,n)); d=ImageDraw.Draw(L); k=n/900
    d.polygon([(x*k,y*k) for x,y in((225,60),(420,8),(900,30),(900,196),(860,200),(640,192),(560,205),(400,258),(262,246),(222,190))],fill=255); boden=np.array(L)>0
    zone=lambda pts:gf((lambda i:(ImageDraw.Draw(i).polygon([(x*k,y*k) for x,y in pts],fill=255),np.array(i))[1])(Image.new('L',(n,n))).astype(float)/255,1.)
    innen=zone(((255,200),(258,372),(330,446),(570,446),(640,366),(640,190),(560,212),(400,262)))*(~boden)
    c=lambda *a:np.array(a,float); col=np.ones((n,n,3))*c(196,197,196); H=np.zeros((n,n))+.35
    def ueber(m,f,ho=None):
        nonlocal col,H; m=np.clip(m,0,1); col=col*(1-m[...,None])+c(*f)*m[...,None]
        if ho is not None: H=H*(1-m)+ho*m
    # Gestrick
    st=.5+.5*np.sin((Xb+Y)*1.25)*np.sin((Xb-Y)*1.25); H+=.16*(st-.5); col*=(.93+.10*st)[...,None]
    ks=kante(s); dk=(h-ks)*1000   # mm ueber der Sohlenkante
    naht=lambda dist,b=.9:np.exp(-(dist/b)**2)
    def auflage(dist,f,ho=.75):  # dist in Bildpunkten, positiv innen: weicher Rand, Naht 5 Punkte innen
        m=ss(-1.2,1.2,dist); ueber(m,f); h_=gf(m,.8); globals_H(h_,ho); return dist
    def globals_H(m,ho):
        nonlocal H; H=H*(1-m)+ho*m
    def stich(dist,lauf):
        nonlocal col,H; g=naht(dist-5.5,1.1)*(.35+.65*(np.sin(lauf*1.05)>-.35)); col*=(1-.17*g)[...,None]; H-=.22*g; r=naht(dist+1.4,1.5); col*=(1-.20*r)[...,None]
    px=lambda m:edt(m)-edt(~m)
    schutz=dk<20*ss(.60,.86,s)+7*ss(.50,.62,s)                      # Kappe vorn
    ferse=(s<.215-.0016*np.abs(h*1000-45))&(h<.082)                 # Kappe hinten
    for m in(schutz&~boden,ferse&~boden): dd=px(m); auflage(dd,(174,175,177)); stich(dd,(Xb*.8+Y))
    # Seitenteil: schraeges Band von der Schnuerung zur Sohle
    band=(np.abs(s-.50-.0042*(h*1000-52))<.040)&(np.abs(Xb-445)>88)&~boden; dd=px(band); auflage(dd,(180,181,183)); stich(dd,Y)
    # Zunge, Oesenleiste, Schnuersenkel
    y0,y1=452,668; tt=np.clip((Y-y0)/(y1-y0),0,1); w=56-17*tt; ein=(np.hypot((Xb-445)/w,np.clip(Y-(y1-30),0,None)/34)<1)&(Y>y0-30)
    leiste=(np.hypot((Xb-445)/(w+27),np.clip(Y-(y1-30),0,None)/58)<1)&(Y>y0-8); dd=px(leiste&(innen<.5)); auflage(dd,(178,179,181),.95); stich(dd,Y)
    dz=px(ein&(innen<.5)); m=ss(-1.2,1.2,dz); ueber(m,(150,151,154)); globals_H(gf(m,1.5),.30); col*=(1-.42*np.exp(-np.clip(dz,0,None)/7)*m)[...,None]; H+=.12*m*(np.sin(Y*.9)*.5)
    for i in range(6):
        yy=y0+16+i*33; hw=56-17*(yy-y0)/(y1-y0)+13; bog=yy+5*(1-((Xb-445)/hw)**2); dy=(Y-bog)/6.2; inn=np.abs(Xb-445)<hw; m=ss(1.06,.86,np.abs(dy))*inn
        sch=np.exp(-((Y-bog-7.5)/5.5)**2)*inn*(1-m); col*=(1-.45*sch)[...,None]; ueber(m,(236,235,231)); H=np.where(inn,np.maximum(H,m*(1.15+1.05*np.sqrt(np.clip(1-dy**2,0,1)))),H); col*=(1-.10*m*(.5+.5*np.sin((Xb+dy*7)*1.5)))[...,None]
        for v in(-1,1):
            r=np.hypot(Xb-445-v*hw,Y-yy)
            m=ss(8.6,7.2,r); ueber(m,(150,151,153),1.5); m=ss(5.2,4.0,r); ueber(m,(44,45,48),.55)
    # Einstieg: gepolsterter Rand, dunkles Futter
    di=px(innen>.5); m=np.exp(-((di+9)/8.)**2)*(~boden); H+=.75*m; col*=(1+.02*m)[...,None]; ueber(ss(-1,1.5,di)*(~boden),(74,75,79),.4); col*=(1-.35*np.exp(-np.clip(di,0,None)/16)*(di>0)*(~boden))[...,None]
    # Zuglasche hinten in der Farbe der App
    la=(s<.060)&(h>.066)&(di<-2)&~boden; ld=px(la); auflage(ld,(233,98,56),1.25); stich(ld,h*4000)
    # Zwischensohle mit Rille, darunter dunkler Gummi
    zs=ss(.6,-.6,dk)*(~boden); schl=np.exp(-np.clip(dk,0,None)/2.6)*(1-zs)*(~boden); col*=(1-.40*schl)[...,None]; ueber(zs,(236,234,228)); H=H*(1-zs)+zs*(1.0+2.4*ss(.1,-3.0,dk))
    ri=np.exp(-((h-ks*.52-.0025*np.sin(s*7))/.0011)**2)*zs*ss(.02,.10,s)*ss(.99,.90,s); col*=(1-.24*ri)[...,None]; H-=1.0*ri
    r2=np.exp(-((h-ks*.76)/.0007)**2)*zs*ss(.42,.20,s); col*=(1-.16*r2)[...,None]; H-=.6*r2
    gu=ss(.0098,.0088,h+.0008*np.sign(np.sin(s*150)))*(~boden); ueber(gu,(45,46,49),2.6)
    tr=.5+.5*np.sign(np.sin(s*105+np.abs(q)*220)); ueber(boden.astype(float),(45,46,49)); col=np.where(boden[...,None],col*(.8+.35*tr[...,None]),col); H=np.where(boden,1.6+1.2*gf(tr,1.),H)
    # Socke (rechts unten) malt der Shader, hier nur Hintergrund
    col+=np.random.default_rng(4).normal(0,1.6,(n,n))[...,None]; j=edt(leer,return_distances=False,return_indices=True); col=col[j[0],j[1]]; H=gf(H[j[0],j[1]],.7)
    return np.clip(col,0,255).astype(np.uint8),np.clip(H/4.,0,1)
def atlas(col,H):  # oben Farbe, unten Hoehe (so abgelegt, dass die Grafikkarte sie linear liest)
    g=np.where(H<.0031308,H*12.92,1.055*np.maximum(H,1e-9)**(1/2.4)-.055); g=np.repeat((g*255).round().astype(np.uint8)[...,None],3,2); return Image.fromarray(np.concatenate([col,g]))
