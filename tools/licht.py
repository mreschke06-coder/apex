# Panorama mit Kameraunschaerfe (Lichtkreise), Lichtkarte und Boden fuer die App. Aufruf: python licht.py pano.exr boden.exr ziel
import bpy,sys,numpy as np
from PIL import Image
def lade(p): i=bpy.data.images.load(p);w,h=i.size;return np.array(i.pixels[:],dtype=np.float32).reshape(h,w,4)[::-1,:,:3].copy()
ton=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)**(1/2.2)
a=np.minimum(lade(sys.argv[1]),14.); h,w,_=a.shape
def scheibe(a,r):
    y,x=np.mgrid[-h//2:h-h//2,-w//2:w-w//2]; k=np.clip(r+.5-np.hypot(x,y),0,1); k/=k.sum(); K=np.fft.rfft2(np.fft.ifftshift(k)); return np.stack([np.fft.irfft2(np.fft.rfft2(a[:,:,c])*K,(h,w)) for c in range(3)],2)
b=np.clip(scheibe(a,5.5),0,None); q=ton(b*.78).astype(np.float32); q=np.stack([np.array(Image.fromarray(q[:,:,c]).resize((w*2,h*2),Image.BICUBIC)) for c in range(3)],2); q=np.clip(q*255+np.random.default_rng(1).uniform(-.5,.5,(h*2,w*2,1)),0,255); Image.fromarray(np.round(q).astype(np.uint8)).save(sys.argv[3]+'/raum.webp',quality=93,method=4)
g=a.reshape(h//25,25,w//25,25,3)[:, :, :, :].mean((1,3)); print('licht',g.shape,g.max(),g.mean())
q=np.concatenate([g[::-1],np.ones((*g.shape[:2],1))],2).astype('<f2'); open(sys.argv[3]+'/licht.bin','wb').write(q.tobytes())
if sys.argv[2]!='-':
    f=lade(sys.argv[2]); Image.fromarray((ton(f*.78)*255).astype(np.uint8)).save(sys.argv[3]+'/boden.webp',quality=80,method=6); print('boden',f.shape,f.mean())
