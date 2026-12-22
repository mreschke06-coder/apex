import sys,numpy as np; from PIL import Image
z=np.load(sys.argv[1]);m=z['m'];P=z['p'][m];N=z['n'][m];I=z['id'][m]&31;H=z['h'][m];S=1000
rng=np.random.default_rng(5);C=rng.uniform(70,255,(32,3));C[0]=(150,150,155)
def v(ax,sg,fx,box):
    x0,x1,y0,y1=box;im=np.zeros((int((y1-y0)*S),int((x1-x0)*S),3),np.uint8);o=np.argsort(P[:,ax]*sg)
    X=(P[o,fx[0]]*fx[1]-x0)*S;Y=(y1-P[o,1])*S;ok=(X>1)&(X<im.shape[1]-2)&(Y>1)&(Y<im.shape[0]-2)&(N[o,ax]*sg>-.1)
    c=(C[I[o]]*(np.clip(N[o,ax]*sg,0,1)*.6+.4)[:,None]*(.4+.65*H[o])[:,None])[ok].clip(0,255);X=X[ok].astype(int);Y=Y[ok].astype(int)
    for a in(0,1):
        for b in(0,1):im[Y+a,X+b]=c
    return im
b=(-.42,.42,-.05,.80)
Image.fromarray(np.hstack([v(2,1,(0,1),b),v(2,-1,(0,-1),b),v(0,1,(2,1),(-.2,.3,-.05,.80))])).save(sys.argv[2])
