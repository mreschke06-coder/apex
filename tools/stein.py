# Hintergrund "Roher Stein": nahtlose Kachel als Hoehenbild, von links oben beleuchtet. Aufruf: python3 tools/stein.py
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
N=900
def r(s,sig):
    n=G(np.random.default_rng(s).standard_normal((N,N)),sig,mode='wrap');return n/n.std()
h=1.5*r(30,1.8)+2.6*r(31,4)+5.5*r(32,9)+9*r(33,24)-5*np.clip(r(34,2.6)-1.75,0,1.4)
g=lambda a:(np.roll(h,-1,a)-np.roll(h,1,a))/2
s=-(g(1)*.7+g(0));s=np.tanh(s/s.std()/2.6)*2.6*4.1-2*np.clip(.5+.6*r(90,100),0,1.4)
o=np.array((247,246,244.))+s[...,None]*np.array((1,1,1.03))
Image.fromarray(np.clip(o+.5,0,255).astype('uint8')).save(__file__.rsplit('/',2)[0]+'/docs/studio/stein.webp',quality=93,method=6)
