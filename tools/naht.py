"""Koerper und Kopf an einem gemeinsamen Ring verbinden: beide Netze werden auf derselben Hoehe geschnitten,
der Kopf bekommt am Rand genau die Punkte des Koerpers. So gibt es am Hals keine Stufe und keinen Spalt."""
import numpy as np

def mischen(a,i,j,t):
    """Alle Werte je Punkt zwischen i und j mischen."""
    o={}
    for k,v in a.items():
        if k=='PT': o[k]=v[i]; continue
        tt=t.reshape((-1,)+(1,)*(v.ndim-1)); q=v[i]*(1-tt)+v[j]*tt
        if k in('VN','V2'): q=q/np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9)
        o[k]=q
    return o

def schneiden(P,T,h,oben,n0):
    """Dreiecke an h=0 schneiden. Neue Punkte ab n0; gibt Dreiecke, Kanten (i,j,t) der neuen Punkte und Randstuecke zurueck."""
    s=1. if oben else -1.; neu={}; K=[]; out=[]; rand=[]
    def kante(a,b):
        k=(min(a,b),max(a,b))
        if k not in neu: t=h[k[0]]/(h[k[0]]-h[k[1]]); neu[k]=n0+len(K); K.append((k[0],k[1],t))
        return neu[k]
    for t in T.tolist():
        g=[s*h[i]>=0 for i in t]; c=sum(g)
        if c==3: out.append(t); continue
        if c==0: continue
        r=0
        while not((c==1 and g[r]) or (c==2 and not g[r])): r+=1
        a,b,d=t[r],t[(r+1)%3],t[(r+2)%3]; p,q=kante(a,b),kante(a,d)
        if c==1: out.append([a,p,q]); rand.append((p,q,len(out)-1))       # eine Ecke bleibt
        else: out+=[[p,b,d],[p,d,q]]; rand.append((q,p,len(out)-1))
    return np.array(out,np.int64),K,rand

def ring(P,rand):
    """Randstuecke zu einer geschlossenen Linie ordnen (Punkte an Texturnaehten liegen doppelt, zaehlen aber einmal)."""
    key=lambda i:tuple(np.round(P[i],6)); nach={}
    for p,q,f in rand:
        if key(p)!=key(q): nach[key(p)]=(p,q,f)
    start=k=next(iter(nach)); L=[]; E=[]
    while True:
        p,q,f=nach[k]; L.append(p); E.append((p,q,f)); k=key(q)
        if k==start: break
        assert k in nach,'Ring am Hals ist offen'; assert len(L)<=len(nach)
    assert len(L)==len(nach),('mehr als ein Ring',len(L),len(nach))
    return np.array(L),E

def verbinden(a,T,nskin,nstoff,hoehe,HC):
    """a: Werte je Punkt; T: Haut, Stoff, Kopf hintereinander."""
    n=len(a['VP']); h=hoehe(a['VP'])-HC; P=a['VP']
    Th,Ts,Tk=T[:nskin],T[nskin:nstoff],T[nstoff:]; hals=(np.abs(P[Th][:,:,0])<.13).all(1)&(P[Th][:,:,1]>.55).all(1)
    # Koerper: unten behalten
    Tn,K,R=schneiden(P,Th[hals],h,False,n); i,j,t=[np.array(x) for x in zip(*K)]; neu=mischen(a,i,j,t); a={k:np.concatenate([a[k],neu[k]]) for k in a}
    L,E=ring(a['VP'],R); X=a['VP'][L]; S=np.r_[0,np.cumsum(np.linalg.norm(np.roll(X,-1,0)-X,axis=1))]; U=S[-1]
    # Kopf: oben behalten, Schnittpunkte auf den Ring des Koerpers legen
    n1=len(a['VP']); h=np.r_[h,np.zeros(n1-n)]; Tk2,K,R2=schneiden(a['VP'],Tk,h,True,n1); i,j,t=[np.array(x) for x in zip(*K)]; kn=mischen(a,i,j,t)
    A_,B_=X,np.roll(X,-1,0); D=B_-A_; u=np.clip(((kn['VP'][:,None]-A_)*D).sum(2)/np.maximum((D*D).sum(1),1e-12),0,1); d=np.linalg.norm(kn['VP'][:,None]-(A_+D*u[...,None]),axis=2); e=d.argmin(1); r=np.arange(len(e)); u=u[r,e]; s=S[e]+u*(S[e+1]-S[e]); weit=d[r,e].max()
    vom=[k for k in a if k not in('VUV','PT','VG','BL','AN','MU','LA','RY')]
    auf=mischen({k:a[k] for k in vom},L[e],np.roll(L,-1)[e],u)
    for k in vom: kn[k]=auf[k]
    for k in('BL','AN','MU','LA','RY'): kn[k][:]=0
    kn['PT'][:]=2; a={k:np.concatenate([a[k],kn[k]]) for k in a}
    # Zwischen zwei Kopfpunkten fehlende Ringpunkte einfuegen und das Randdreieck auffaechern
    zus={k:[] for k in a}; n2=len(a['VP']); m=n2; Tk2=Tk2.tolist(); Lu=S[:-1]; gegen=0; mehr=0; richt=sum(((s[q-n1]-s[p-n1]+U/2)%U-U/2) for p,q,_ in R2)>0
    for p,q,f in R2:
        sp,sq=s[p-n1],s[q-n1]; dl=(sq-sp+U/2)%U-U/2; vor=dl>0; gegen+=abs(dl) if vor!=richt else 0
        w=((Lu-sp)*(1 if vor else -1))%U; z=np.where((w>1e-6)&(w<abs(dl)-1e-6))[0]; z=z[np.argsort(w[z])]
        if not len(z): continue
        kette=[p]
        for c in z.tolist():
            f_=w[c]/abs(dl); o=L[c]
            for k in a: zus[k].append(a[k][o] if k in vom else a['VUV'][p]*(1-f_)+a['VUV'][q]*f_ if k=='VUV' else np.uint8(2) if k=='PT' else np.zeros_like(a[k][o]))
            kette.append(m); m+=1
        kette.append(q); t3=Tk2[f]; e3=[x for x in t3 if x not in(p,q)][0]; ip=t3.index(p); rechts=t3[(ip+1)%3]==q
        neu=[[e3,x,y] if rechts else [e3,y,x] for x,y in zip(kette,kette[1:])]; Tk2[f]=neu[0]; Tk2+=neu[1:]; mehr+=len(neu)-1
    # Umgekehrt bekommt auch der Koerper die Punkte des Kopfes, dann liegt Ecke auf Ecke und es bleibt kein Haarriss
    Tn=Tn.tolist()
    for c,(p,q,f) in enumerate(E):
        z=np.where((e==c)&(u>1e-4)&(u<1-1e-4))[0]; z=z[np.argsort(u[z])]; z=[x for x,y in zip(z,np.r_[-1,u[z][:-1]]) if u[x]-y>1e-6]
        if not z: continue
        kette=[p]
        for x in z:
            for k in a: zus[k].append(kn[k][x] if k in vom else np.uint8(0) if k=='PT' else a[k][p]*(1-u[x])+a[k][q]*u[x])
            kette.append(m); m+=1
        kette.append(q); t3=Tn[f]; e3=[x for x in t3 if x not in(p,q)][0]; ip=t3.index(p); rechts=t3[(ip+1)%3]==q
        neu=[[e3,x,y] if rechts else [e3,y,x] for x,y in zip(kette,kette[1:])]; Tn[f]=neu[0]; Tn+=neu[1:]; mehr+=len(neu)-1
    Tn=np.array(Tn,np.int64)
    a={k:np.concatenate([a[k],np.array(zus[k],a[k].dtype).reshape((-1,)+a[k].shape[1:])]) if zus[k] else a[k] for k in a}
    Th=np.concatenate([Th[~hals],Tn]); T=np.concatenate([Th,Ts,np.array(Tk2,np.int64)])
    # Unbenutzte Punkte entfernen
    be=np.zeros(len(a['VP']),bool); be[T]=True; um=np.where(be,np.cumsum(be)-1,-1); a={k:v[be] for k,v in a.items()}; T=um[T]; a['NR']=um[:n]
    print('Hals: Ring',len(L),'Kopfpunkte',len(kn['VP']),'groesster Weg mm',round(weit*1e3,2),'eingefuegt',mehr,'gegenlaeufig mm',round(gegen*1e3,3),'Punkte',len(a['VP']),'Dreiecke',len(T))
    return a,T,len(Th),len(Th)+len(Ts)

