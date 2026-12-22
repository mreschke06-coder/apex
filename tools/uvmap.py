import numpy as np
def normals(V,T):
    n=np.zeros_like(V); f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def raster(uv,T,attrs,N):
    """uv je Dreiecksecke (T x 3 x 2); attrs: Liste (T x 3 x k). Gibt Karten + Maske zurueck."""
    out=[np.zeros((N,N,a.shape[2]),np.float32) for a in attrs]; mask=np.zeros((N,N),bool)
    P=uv*[N,-N]+[0,N]-0.5
    for t in range(len(T)):
        a,b,c=P[t]; x0,y0=np.floor(P[t].min(0)-.6).astype(int); x1,y1=np.ceil(P[t].max(0)+.6).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,N-1);y1=min(y1,N-1)
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-12 or x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
        u=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; v=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d
        e=0.02; m=(u>=-e)&(v>=-e)&(u+v<=1+e)
        if not m.any(): continue
        X=X[m];Y=Y[m];w=np.stack([1-u-v,u,v],-1)[m]
        for o,at in zip(out,attrs): o[Y,X]=w@at[t]
        mask[Y,X]=True
    return out,mask
