# Baut aus dem gemeinfreien (CC0) MakeHuman-Grundkoerper eine athletische Figur.
import json, sys, os, numpy as np
SRC=sys.argv[1]
def load():
    V=[];VT=[];groups={};g=None
    for l in open(SRC+'/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]; groups.setdefault(g,[])
        elif p[0]=='f': groups[g].append([tuple(int(i or 0)-1 for i in (q.split('/')+['0'])[:2]) for q in p[1:]])
    return np.array(V),np.array(VT),groups
def target(V,name,w):
    p=f'{SRC}/{name}.target'
    for l in open(p if os.path.exists(p) else f'{SRC}x/{name}.target'):
        if l[0]=='#' or not l.strip(): continue
        i,x,y,z=l.split(); V[int(i)]+=w*np.array([float(x),float(y),float(z)])
V,VT,G=load()
GES=[('head-square',.06),('head-rectangular',.10),('head-oval',.10),('chin-width-incr',.20),('chin-prominent-incr',.20),('chin-bones-incr',.45),('chin-jaw-drop-decr',.35),('chin-cleft-incr',.25),('head-fat-decr',.20),
    ('eyebrows-trans-forward',.40),('eyebrows-trans-down',.38),('eyebrows-angle-up',.45),('forehead-temple-decr',.15),('nose-hump-incr',.18),('nose-width1-incr',.22),('nose-flaring-incr',.15),('nose-point-down',.05),
    ('mouth-philtrum-volume-incr',.25),('mouth-cupidsbow-incr',.25),('mouth-scale-horiz-incr',.12),('mouth-lowerlip-volume-incr',.22),
    *[(f'{q}-{n}',g) for q in 'lr' for n,g in(('cheek-bones-incr',.50),('cheek-volume-decr',.22),('cheek-inner-decr',.10),('eye-eyefold-down',.30),('eye-eyefold-convex',.25),('eye-height2-decr',.14),('eye-corner2-up',.30),('ear-wing-decr',.30))]]
KRAFT=[('torso-muscle-pectoral-incr',.75),('torso-muscle-dorsi-incr',.75),('stomach-tone-incr',.8),('torso-vshape-incr',.65),('neck-scale-horiz-incr',.45),('neck-back-scale-depth-incr',.4),
    *[(f'{q}-{n}',g) for q in 'lr' for n,g in(('upperarm-shoulder-muscle-incr',.8),('upperarm-muscle-incr',.75),('lowerarm-muscle-incr',.6))]]
def form_(aufbau,kraft):
    U=V0.copy()
    for n_,w_ in aufbau: target(U,'universal-male-young-'+n_,w_)
    for n_,w_ in GES: target(U,n_,w_)
    for n_,w_ in KRAFT: target(U,n_,w_*kraft)
    return U*.1
V0=V.copy(); target(V0,'caucasian-male-young',1.0)
V=form_([('maxmuscle-averageweight',.66),('maxmuscle-minweight',.34)],1.)          # Bezugskoerper: voll austrainiert
VS=form_([('averagemuscle-averageweight',.62),('averagemuscle-minweight',.38)],.22) # schlank, kaum trainiert
VF=form_([('averagemuscle-maxweight',.45),('averagemuscle-averageweight',.55)],.0)-form_([('averagemuscle-averageweight',.62),('averagemuscle-minweight',.38)],.0) # Fett
sk=json.load(open(SRC+'/default.mhskel')); W=json.load(open(SRC+'/default_weights.mhw'))['weights']
J={k:V[v].mean(0) for k,v in sk['joints'].items()}
head=lambda b:J[b+'____head']; tail=lambda b:J[b+'____tail']
if __name__=='__main__':
    print({k:len(v) for k,v in G.items() if not k.startswith('joint')})
    ids=np.unique([c[0] for f in G['body'] for c in f]); print(len(ids),ids.max(),V[ids].min(0),V[ids].max(0))
    for b in 'root spine05 spine04 spine03 spine02 spine01 neck01 neck02 neck03 head clavicle.L shoulder01.L upperarm01.L upperarm02.L lowerarm01.L lowerarm02.L wrist.L finger3-1.L finger3-3.L pelvis.L upperleg01.L upperleg02.L lowerleg01.L lowerleg02.L foot.L'.split(): print(b,head(b).round(3),tail(b).round(3))
    uv=np.array([VT[c[1]] for f in G['body'] for c in f]); print(uv.min(0),uv.max(0))
