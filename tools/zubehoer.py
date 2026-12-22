# Augen, Wimpern, Haare und Schuhe (MakeHuman, CC0) an den Koerper anpassen und als ein Teil mit einer Textur ausgeben.
import numpy as np, json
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
def bauen(D,V,WBA,normals,floor,out,fell,lid):
    AT=Image.new('RGBA',(2048,1024),(60,45,34,0)); teile=[]
    def teil(p,bild,box,art,fix=None,bx=None):
        P,i,w,F,FU,T=anpassen(D+p,V)
        if fix: P=fix(P)
        W=(WBA[i]*np.clip(w,0,None)[:,:,None]).sum(1); W/=W.sum(1,keepdims=True)
        if bx is not None: W=np.tile(np.eye(30)[bx],(len(P),1))
        x,y,b,h=box; bild=bild.convert('RGBA').resize((b,h),Image.LANCZOS); AT.paste(bild,(x,y))
        U=np.stack([(x+1.5+(b-3)*np.clip(T[:,0],0,1))/2048,1-(y+1.5+(h-3)*(1-np.clip(T[:,1],0,1)))/1024],1)
        teile.append((P,W,F,FU,U,art))
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    teil('eyes/high-poly/high-poly',Image.open(D+'eyes/materials/brown_eye.png').convert('RGB'),(1024,768,256,256),1,bx=5)
    teil('eyelashes/eyelashes01/eyelashes01',Image.open(D+'eyelashes/eyelashes01/eyelashes01.png'),(1280,768,256,256),-1,bx=5)
    sh=np.array(Image.open(D+'clothes/shoes02/shoes02_diffuse.png').convert('RGB')).astype(float); L=sh.mean(2); L=(L-L.min())/(np.percentile(L,99)-L.min())
    # eigene Farben, keine Marke: helles Grau, dunkle Partien graphit
    from scipy.ndimage import gaussian_filter as gf
    fein=L-gf(L,14); col=np.array([226,224,218])*(1+1.05*np.clip(fein,-.5,.10))[:,:,None]; col[:300]=np.array([206,203,196])*(1+.30*np.clip(fein[:300],-.5,.1))[:,:,None]; col[int(.84*1024):,int(.76*1024):]=(205,203,198)
    def sohle(P):
        m=P[:,1].min(); y=P[:,1]; k=y<-.79; P=P.copy(); P[k,1]=-.79+(y[k]+.79)*((floor+.79)/(m+.79)); return P
    teil('clothes/shoes02/shoes02',Image.fromarray(np.clip(col,0,255).astype(np.uint8)),(1024,0,768,768),2,fix=sohle)
    VP=[];VN=[];VU=[];VW=[];PT=[];TR=[]
    for P,W,F,FU,U,art in teile:
        tri=[]
        for f in F:
            q=[f[0],f[1],f[2]]; tri.append(q)
            if f[3]!=f[2] and f[3]!=f[0]: tri.append([f[0],f[2],f[3]])
        N=normals(P,np.array(tri)); mp={}
        for f,u in zip(F,FU):
            if art==1 and U[u][:,0].min()>(1024+.86*256)/2048 and U[u][:,1].max()<1-(768+.86*256)/1024: continue  # Hornhaut weglassen
            ix=[]
            for a,b in zip(f,u):
                if (a,b) not in mp: mp[(a,b)]=len(VP); VP.append(P[a]);VN.append(N[a]);VU.append(U[b]);VW.append(W[a]);PT.append(art)
                if mp[(a,b)] not in ix: ix.append(mp[(a,b)])
            for i in range(1,len(ix)-1): TR.append([ix[0],ix[i],ix[i+1]])
    # Kurzhaar als Fell: Schichten ueber der Haut, art = 1000+Schicht*100+Dichte
    q=fell; tri=q['T'][(q['m'][q['T']]>.04).all(1)]; ks=np.unique(tri); mp={a:i for i,a in enumerate(ks)}; LAG=4
    for k in range(LAG):
        o_=len(VP); h=(k+1)/LAG
        for a in ks: n=q['N'][a]; VP.append(q['P'][a]+n*q['l'][a]*h); VN.append(n); VU.append(q['U'][a]); VW.append(q['W'][a]); PT.append(1000+k*100+int(min(.99,q['m'][a])*99))
        TR.extend([[mp[a]+o_ for a in t] for t in tri])
    klar=lambda p:p<=0 or p>=1000
    TR.sort(key=lambda t:(klar(PT[t[0]]),PT[t[0]]<=0,PT[t[0]]//100 if PT[t[0]]>=1000 else 0)); VP=np.array(VP);VN=np.array(VN);VU=np.clip(np.array(VU),0,1);VW=np.array(VW);PT=np.array(PT);TR=np.array(TR)
    LI=np.zeros((len(VP),2)); k_=np.where(PT==-1)[0]; lb=np.where(lid[1].max(1)>.25)[0]
    for i in k_: d=((lid[0][lb]-VP[i])**2).sum(1); q_=np.argsort(d)[:4]; w_=1/(d[q_]+1e-7); LI[i]=(lid[1][lb[q_]]*w_[:,None]).sum(0)/w_.sum()
    # durchsichtige Pixel mit Haarfarbe fuellen, sonst helle Raender
    AT.save(out+'/zubehoer.webp',quality=86,method=6)
    o=np.argsort(-VW,1)[:,:4]; w=np.take_along_axis(VW,o,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1)
    b=np.concatenate([np.round(np.clip(VP,-1,1)*32767).astype('<i2'),PT[:,None].astype('<i2')],1).tobytes()+np.concatenate([np.round(VN*127).astype(np.int8),np.zeros((len(VN),1),np.int8)],1).tobytes()+np.round(VU*65535).astype('<u2').tobytes()+o.astype(np.uint8).tobytes()+wi.astype(np.uint8).tobytes()+np.round(np.clip(LI,0,1)*255).astype(np.uint8).tobytes()+TR.astype('<u2').tobytes()
    import gzip; open(out+'/zubehoer.bin','wb').write(gzip.compress(b,9,mtime=0)); print('zubehoer',len(VP),len(TR),[ (t[5],t[0].min(0).round(3).tolist(),t[0].max(0).round(3).tolist()) for t in teile])
    return dict(v=len(VP),t=len(TR),haar=int(((PT[TR[:,0]]<=0)|(PT[TR[:,0]]>=1000)).sum()))
