# Augen, Wimpern, Haare und Schuhe (MakeHuman, CC0) an den Koerper anpassen und als ein Teil mit einer Textur ausgeben.
import numpy as np, json, schuh as SH
from PIL import Image, ImageFilter
def mhclo(p):
    sc=[1,1,1];R=[];on=False
    for l in open(p):
        t=l.split()
        if not t: continue
        if t[0] in('x_scale','y_scale','z_scale'): sc['xyz'.index(t[0][0])]=(int(t[1]),int(t[2]),float(t[3]))
        elif t[0]=='verts': on=True
        elif on:
            try: v=[float(x) for x in t]
            except ValueError:
                if t[0] in('weights','delete_verts','name'): on=False
                continue
            if len(v)==1: R.append([v[0],0,0,1,0,0,0,0,0])
            else: R.append(v[:9])
    return np.array(R),sc
def anpassen(p,V):   # V in Metern
    R,sc=mhclo(p+'.mhclo'); i=R[:,:3].astype(int); w=R[:,3:6]; U=V*10
    s=np.array([abs(U[c[0],k]-U[c[1],k])/c[2] if c!=1 else 1 for k,c in enumerate(sc)])
    P=(U[i]*w[:,:,None]).sum(1)+R[:,6:9]*s; d=np.load(p+'.npz',allow_pickle=False); nf=d['fvert']; 
    return P/10,i,w,d['fvert'].astype(int),d['fuvs'].astype(int),d['texco'].astype(float)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def kugel(p): A=np.c_[2*p,np.ones(len(p))]; x=np.linalg.lstsq(A,(p**2).sum(1),rcond=None)[0]; return x[:3],float(np.sqrt(x[3]+x[:3]@x[:3]))
def nah(KG,X,k=4):
    from scipy.spatial import cKDTree
    t=KG.setdefault('baum',cKDTree(KG['P'][:11248])); d,j=t.query(X,k=k); w=1/(d+1e-5)**2; w/=w.sum(1,keepdims=True); return lambda A:(A[j]*w[...,None]).sum(1)
def strahlen(KG,rg):
    """Einzelne Haare als Linien mit 4 Punkten: Brauen und Wimpern. Liefert Punkte, Lidschlag, Miene, Hautnormale, Dicke, Art, Brauenheben."""
    W,F,U,T,bl,an,mu=[KG[q] for q in('W','F','U','T','bl','an','mu')]; out=[]
    # Wimpern entlang der gescannten Wimpernflaechen
    mitte={}
    for q in range(12):
        f=F[25304+q*90:25304+(q+1)*90].ravel(); u=U[25304+q*90:25304+(q+1)*90].ravel(); _,e=np.unique(u,return_index=True); f=f[e]; t=T[u[e]]; r=np.argsort(np.round((t[:,1].max()-t[:,1])/(np.ptp(t[:,1])/5)).astype(int)*1000+(t[:,0]-t[:,0].min())*900/np.ptp(t[:,0])); G=f[r].reshape(6,19); oben=(q%6)<3; n=46 if oben else 22
        c=KG['augen'][0 if W[G,0].mean()>0 else 1][0]
        for _ in range(n):
            a=rg.uniform(.2,17.8); L=(rg.uniform(.62,.98) if oben else rg.uniform(.55,1.))*(.72+.28*np.sin(a/18*np.pi)); dr=rg.normal(0,.55); lin=lambda A:np.stack([(lambda v,h:(lambda i,g,j,b:(A[G[i,j]]*(1-b)+A[G[i,j+1]]*b)*(1-g)+(A[G[i+1,j]]*(1-b)+A[G[i+1,j+1]]*b)*g)(min(int(v),4),v-min(int(v),4),min(int(h),17),h-min(int(h),17)))(z*5*L,np.clip(a+dr*z*L,0,17.99)) for z in(0,.3,.65,1.)])
            p=lin(W); no=p[1]-c; out.append((p,lin(bl),lin(an),no/np.linalg.norm(no),(.000058 if oben else .000038)*rg.uniform(.75,1.2),1,lin(mu)))
    # Brauen dort, wo im Scan Brauenhaar liegt
    K=KG['K']; D=KG['dunkelA']*K['m']; D=np.where(D>.10,D,0)**.7; c=np.cumsum(D.ravel()); n=1500; i=np.searchsorted(c,rg.random(n)*c[-1]); y,x=np.unravel_index(i,D.shape); P=K['P'][y,x]; N=K['N'][y,x]; s=np.sign(P[:,0]); t=np.clip((np.abs(P[:,0])-.012)/.042,0,1)
    d=np.stack([s*(.35+.75*t),1.0-1.35*t**.8,-.15*t],1)+rg.normal(0,.16,(n,3)); d-=N*(d*N).sum(1,keepdims=True); d/=np.linalg.norm(d,axis=1,keepdims=True); L=rg.uniform(.0045,.0088,n)*(1-.25*t); h=rg.uniform(.10,.55,n)*1e-3; pts=[P-N*.0001]
    for z in(.33,.67,1.): q=P+d*(L*z)[:,None]+np.stack([s*0,-.0018*z*z*(1-t*.4),0*s],1); pts.append(q)
    from scipy.spatial import cKDTree
    kt=KG['fein']; pts=np.stack(pts,1)
    for z in range(1,4): _,j=kt[0].query(pts[:,z]); e=((pts[:,z]-kt[1][j])*kt[2][j]).sum(1); pts[:,z]+=kt[2][j]*(np.array([0,1.,1.35,1.1])[z]*h-e)[:,None]
    g=nah(KG,P); b,a_,m_=g(bl[:11248]),g(an[:11248]),g(mu[:11248])
    for q in range(n): out.append((pts[q],np.repeat(b[[q]],4,0),np.repeat(a_[[q]],4,0),N[q],rg.uniform(.000026,.000042),0,np.repeat(m_[[q]],4,0)))
    return out
def bauen(D,V,WBA,normals,floor,out,KG):
    from scipy.ndimage import gaussian_filter as gf
    import form as FO, gzip
    AT=Image.new('RGB',(768,768)); W_=KG['W']; F,U=KG['F'],KG['U']; VP=[];VN=[];VU=[];VW=[];PT=[];TR=[]; kn=np.eye(30)[5]
    # Augen: glatte Kugeln an der Stelle der gescannten Augen, Schatten der Lider je Punkt
    KG['augen']=[kugel((lambda p:p[p[:,2]<np.percentile(p[:,2],60)])(W_[a:b])) for a,b in((21451,22221),(23021,23791))]; P1,F1=KG['P'],KG['Fk'][:13226]; zu=P1.copy(); r=np.linalg.norm
    for c,R in KG['augen']:
        th=np.concatenate([np.linspace(0,62,24),np.linspace(66,115,10)])*np.pi/180; ph=np.arange(48)/48*2*np.pi; d=np.array([[0,0,1.]]+[[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)] for a in th[1:] for b in ph]); P=c+d*R; o=len(VP)
        ao=FO.verdeckung(P+d*.0002,d,P1,F1,.012,96)*.5+FO.verdeckung(P+d*.0002,d,P1,F1,.0045,64,3)*.5; b2=KG['bl'][:len(P1)]*.5; ah=FO.verdeckung(P+d*.0002,d,P1+b2,F1,.008,64)
        VP.extend(P);VN.extend(d);VU.extend(np.stack([ao,ah],1));VW.extend([kn]*len(P));PT.extend([1]*len(P)); q=lambda i,j:o+1+(i-1)*48+j%48
        TR.extend([[o,q(1,j),q(1,j+1)] for j in range(48)]); TR.extend([t for i in range(1,len(th)-1) for j in range(48) for t in([q(i,j),q(i+1,j),q(i+1,j+1)],[q(i,j),q(i+1,j+1),q(i,j+1)])])
    # Schuhe
    P,i,w,F_,FU,T_=anpassen(D+'clothes/shoes02/shoes02',V); m=P[:,1].min(); y=P[:,1]; k=y<-.79; P=P.copy(); P[k,1]=-.79+(y[k]+.79)*((floor+.79)/(m+.79)); kr=np.sort(np.concatenate([F_[:,[0,1]],F_[:,[1,2]],F_[:,[2,3]],F_[:,[3,0]]]),1); kr=kr[kr[:,0]!=kr[:,1]]; kq,kc=np.unique(kr,axis=0,return_counts=True); rd=np.unique(kq[kc==1]); rd=rd[P[rd,1]>-.66]; print('Sockenrand',len(rd),P[rd,1].min().round(4),P[rd,1].max().round(4)); P[rd,1]=-.6035; W=(WBA[i]*np.clip(w,0,None)[:,:,None]).sum(1); W/=W.sum(1,keepdims=True)
    tri=[];[tri.extend([[f[0],f[1],f[2]]]+([[f[0],f[2],f[3]]] if f[3]!=f[2] and f[3]!=f[0] else [])) for f in F_]; N=normals(P,np.array(tri))
    li=(P[F_][:,:,0].min(1)>0)&~((T_[FU][:,:,0]>.76).all(1)&(T_[FU][:,:,1]<.16).all(1)); kl=np.unique(F_[li]); mq=np.zeros(len(P),int); mq[kl]=np.arange(len(kl)); AT=SH.atlas(*SH.malen(P[kl],mq[F_[li]],FU[li],T_,floor))
    kr=np.unique(F_[(P[F_][:,:,0].max(1)<0)&~((T_[FU][:,:,0]>.76).all(1)&(T_[FU][:,:,1]<.16).all(1))])
    for q_ in(kl,kr): P[q_]=SH.sohle(P[q_],N[q_],floor)
    # Sockenrand: etwas Abstand zur Haut und ein runder Umschlag nach innen
    so=np.unique(F_[(T_[FU][:,:,0]>.76).all(1)&(T_[FU][:,:,1]<.16).all(1)]); r_=N[so]*[1,0,1]; r_/=np.maximum(np.linalg.norm(r_,axis=1,keepdims=True),.5); P[so]+=r_*(.0026*ss(-.70,-.612,P[so,1]))[:,None]
    N=normals(P,np.array(tri)); mp={}
    for f,u in zip(F_,FU):
        ix=[]
        for a,b in zip(f,u):
            if (a,b) not in mp: mp[(a,b)]=len(VP); VP.append(P[a]);VN.append(N[a]);VU.append((np.clip(T_[b],0,1)*1020+2)/1024*[1,.5]+[0,.5]);VW.append(W[a]);PT.append(2)
            if mp[(a,b)] not in ix: ix.append(mp[(a,b)])
        for i in range(1,len(ix)-1): TR.append([ix[0],ix[i],ix[i+1]])
    rs=set(rd.tolist()); ed={(f[i],f[(i+1)%4]) for f in F_ for i in range(4) if f[i]!=f[(i+1)%4]}; uvs={a:VU[j] for (a,_),j in mp.items()}; um={}
    for a in rs:
        h=N[a]*[1,0,1]; h=h/max(np.linalg.norm(h),1e-6); um[a]=[len(VP)+k for k in range(4)]
        for r,y_,n_ in((0,0,h),(-.0009,.0013,h*.5+[0,.85,0]),(-.0022,.0011,h*-.5+[0,.85,0]),(-.0052,-.0055,-h)): VP.append(P[a]+h*r+[0,y_,0]);VN.append(n_/np.linalg.norm(n_));VU.append(uvs[a]);VW.append(W[a]);PT.append(2)
    for a,b in ed:
        if a in rs and b in rs and (b,a) not in ed:
            for k in range(3): i,j,l,m_=um[b][k],um[a][k],um[a][k+1],um[b][k+1]; TR.extend([[i,j,l],[i,l,m_]])
    # Mund: Zaehne, Zahnfleisch und Zunge aus dem Scan. Nur was bei leicht offenem Mund zu sehen ist.
    kM=[]; k2=[]
    for art,(a,b),(c,d) in((3,(14034,17006),(14062,17039)),(4,(17006,21496),(17039,21451))):
        f=F[a:b]; n=FO.normalen(W_,f); m=W_[f].mean(1); nm=n[f].mean(1); ob=(np.abs(nm[:,1])>.35)&(art==3); f=f[((nm[:,2]>-.12)|ob)&(m[:,2]>(.1255 if art==4 else .118))&(np.abs(m[:,0])<.029)]
        ks=np.unique(f); o=len(VP); mp=np.zeros(len(W_),int); mp[ks]=np.arange(len(ks))+o; P=W_[ks]; tief=.18+.82*ss(.1290,.1535,P[:,2]); seit=1-.55*ss(.010,.026,np.abs(P[:,0]))
        VP.extend(P);VN.extend(n[ks]);VU.extend(np.stack([tief*seit,ss(.0,.0035,np.abs(P[:,1]-.7575)-.0045)],1));VW.extend([kn]*len(ks));PT.extend([art]*len(ks)); TR.extend(mp[FO.tri(f)].tolist()); kM.append(ks); k2.append(o); print('Mund',art,len(ks),len(f)*2)
    fest=len(TR)
    # Traenenfilm am Lidrand und im Augenwinkel
    tf=F[24692:24692+326]; tf=tf[(tf>=24591).all(1)&(tf<24999).all(1)]; ks=np.unique(tf); o=len(VP); n=FO.normalen(W_,tf); mp=np.zeros(len(W_),int); mp[ks]=np.arange(len(ks))+o; VP.extend(W_[ks]);VN.extend(n[ks]);VU.extend(np.zeros((len(ks),2)));VW.extend([kn]*len(ks));PT.extend([0]*len(ks)); TR.extend(mp[FO.tri(tf)].tolist())
    BL=np.zeros((len(VP),3)); BL[o:]=KG['bl'][ks]; MU=np.zeros((len(VP),3)); [MU.__setitem__(slice(o_,o_+len(k_)),KG['mu'][k_]) for o_,k_ in zip(k2,kM)]
    VP=np.array(VP);VN=np.array(VN);VU=np.clip(np.array(VU),0,1);VW=np.array(VW);PT=np.array(PT);TR=np.array(TR); AT.save(out+'/zubehoer.webp',quality=86,method=6); ST=strahlen(KG,np.random.default_rng(4))
    o=np.argsort(-VW,1)[:,:4]; w=np.take_along_axis(VW,o,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); i2=lambda x,s=1.:np.round(np.clip(x/s,-1,1)*32767).astype('<i2').tobytes(); u1=lambda x:np.round(np.clip(x,0,1)*255).astype(np.uint8).tobytes()
    sp=np.array([q[0] for q in ST]).reshape(-1,3); sb=np.array([q[1] for q in ST]).reshape(-1,3); sa=np.array([q[2] for q in ST]).reshape(-1,3); sm=np.array([q[6] for q in ST])[:,0]; sn=np.array([q[3] for q in ST]); sw=np.array([q[4] for q in ST]); sk=np.array([q[5] for q in ST])
    b=i2(VP)+i2(VN)+i2(BL,.03)+i2(MU,.03)+np.round(VU*65535).astype('<u2').tobytes()+TR.astype('<u2').tobytes()+i2(sp)+i2(sb,.03)+i2(sa,.03)+i2(sm,.03)+i2(sn)+PT.astype(np.uint8).tobytes()+o.astype(np.uint8).tobytes()+wi.astype(np.uint8).tobytes()+u1(sw/.0001)+sk.astype(np.uint8).tobytes()
    open(out+'/zubehoer.bin','wb').write(gzip.compress(b,9,mtime=0)); print('zubehoer',len(VP),len(TR),'Haare',len(ST),'Augen',[(c.round(5).tolist(),round(R,5)) for c,R in KG['augen']])
    return dict(v=len(VP),t=len(TR),fest=fest,haare=len(ST),auge=[[*c.round(6).tolist(),round(R,6)] for c,R in KG['augen']])
