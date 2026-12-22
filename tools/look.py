import sys; import numpy as np; from body import *; from uvmap import *; from PIL import Image,ImageDraw
F=[f for f in G['body']]; T=[];U=[]
for f in F:
    for k in range(1,len(f)-1): T.append([f[0][0],f[k][0],f[k+1][0]]); U.append([VT[f[0][1]],VT[f[k][1]],VT[f[k+1][1]]])
T=np.array(T);U=np.array(U); n=normals(V[:13380],T)
(p,nn),m=raster(U,T,[V[T],n[T]],2048)
np.savez(sys.argv[2],p=p,n=nn,m=m)
P=p[m];Nn=nn[m]
S=1000
def view(ax,sg,flip,box,name,step=.05):
    x0,x1,y0,y1=box; im=np.zeros((int((y1-y0)*S),int((x1-x0)*S),3),np.uint8); d=P[:,ax]*sg; o=np.argsort(d)
    X=(P[o,flip[0]]*flip[1]-x0)*S; Y=(y1-P[o,1])*S; ok=(X>1)&(X<im.shape[1]-2)&(Y>1)&(Y<im.shape[0]-2)&((Nn[o,ax]*sg)>-0.1)
    sh=np.clip(60+150*np.clip(Nn[o]@(np.array([.3,.5,0.])+np.eye(3)[ax]*sg*.8),0,1),0,255)[ok]
    X=X[ok].astype(int);Y=Y[ok].astype(int)
    for dx in(0,1):
        for dy in(0,1): im[Y+dy,X+dx]=sh[:,None]
    I=Image.fromarray(im); D=ImageDraw.Draw(I)
    g=np.ceil(x0/step)*step
    while g<x1: D.line([((g-x0)*S,0),((g-x0)*S,im.shape[0])],fill=(90,90,160) if abs(g)>1e-6 else (200,80,80)); D.text(((g-x0)*S+2,2),f'{g*flip[1]:.2f}',fill=(255,255,0)); g+=step
    g=np.ceil(y0/step)*step
    while g<y1: D.line([(0,(y1-g)*S),(im.shape[1],(y1-g)*S)],fill=(90,90,160)); D.text((2,(y1-g)*S+1),f'{g:.2f}',fill=(255,255,0)); g+=step
    I.save(name)
o=sys.argv[3]
view(2,1,(0,1),(-.1,.6,-.0,.95),o+'/front.png'); view(2,-1,(0,-1),(-.6,.1,-.0,.95),o+'/back.png')
view(2,1,(0,1),(-.05,.35,-.83,.2),o+'/legf.png'); view(2,-1,(0,-1),(-.35,.05,-.83,.2),o+'/legb.png')
view(0,1,(2,1),(-.2,.45,-.1,.95),o+'/side.png')
a=Image.open(o+'/front.png');b=Image.open(o+'/back.png');c=Image.open(o+'/side.png')
w=Image.new('RGB',(a.width+b.width+c.width,a.height));w.paste(a,(0,0));w.paste(b,(a.width,0));w.paste(c,(a.width+b.width,0));w.save(o+'/torso.png')
Image.fromarray((np.dstack([m,m,m])*nn*127+128*m[...,None]).astype(np.uint8)).resize((900,900)).save(o+'/uv.png')
