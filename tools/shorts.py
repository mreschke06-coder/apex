# Stoffsimulation der Shorts mit Blender. Aufruf: python shorts.py ein.npz aus.npz
import bpy,sys,os,numpy as np,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import schnitt as SC
d=np.load(sys.argv[1]); bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context; sc=C.scene; z=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)
def obj(n,V,F):
    m=bpy.data.meshes.new(n); m.from_pydata(z(V).tolist(),[],F.tolist()); o=bpy.data.objects.new(n,m); C.collection.objects.link(o); return o
k=obj('koerper',d['kv'],d['kf']); k.modifiers.new('c','COLLISION'); k.collision.thickness_outer=.004; k.collision.cloth_friction=5
o=obj('shorts',d['sv'],d['sf']); s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=1
C.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='s')
ruhe=np.array([v.co[:] for v in o.data.vertices])
nenn=SC.nenn(np.stack([ruhe[:,0],ruhe[:,2],-ruhe[:,1]],1)); hoehe=nenn; oben,unten=hoehe.max(),hoehe.min(); weich=lambda x:min(1,max(0,x))**2*(3-2*min(1,max(0,x)))
g=o.vertex_groups.new(name='bund'); h=o.vertex_groups.new(name='saum')
for v in o.data.vertices:
    w=weich((nenn[v.index]-(oben-.045))/.030)
    if w>0: g.add([v.index],w,'REPLACE')
    w=weich((unten+.022-nenn[v.index])/.010)
    if w>0: h.add([v.index],w,'REPLACE')
c=o.modifiers.new('stoff','CLOTH'); q=c.settings; q.quality=8; q.mass=.26; q.tension_stiffness=q.compression_stiffness=18; q.shear_stiffness=7; q.bending_stiffness=.45; q.bending_stiffness_max=6.; q.vertex_group_bending='saum'; q.air_damping=2.; q.vertex_group_mass='bund'; q.shrink_min=-.045; q.time_scale=1
c.collision_settings.distance_min=.004; c.collision_settings.collision_quality=3; c.collision_settings.use_self_collision=True; c.collision_settings.self_distance_min=.003; c.collision_settings.self_friction=2
t=time.time(); sc.frame_start=1; sc.frame_end=30; c.point_cache.frame_end=30
for f in range(1,31): sc.frame_set(f)
e=o.evaluated_get(C.evaluated_depsgraph_get()).data; V=np.array([v.co[:] for v in e.vertices]); F=np.array([tuple(p.vertices) for p in e.polygons])
# Zittern aus der Simulation glaetten, ohne die Falten zu verlieren
k=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); r=np.sort(k,1); u,z_=np.unique(r,axis=0,return_counts=True); rd=u[z_==1]; am=np.zeros(len(V),bool); am[rd.ravel()]=True
def glatt(A,f,rand):
    q=np.zeros_like(A); n=np.zeros((len(A),1)); K=rd if rand else np.concatenate([k,k[:,::-1]]); K=np.concatenate([K,K[:,::-1]]) if rand else K; np.add.at(q,K[:,0],A[K[:,1]]); np.add.at(n,K[:,0],1); m=am if rand else ~am; B=A.copy(); B[m]=A[m]+f*(q[m]/n[m]-A[m]); return B
for i in range(7): V=glatt(V,.5,False); V=glatt(V,-.52,False) if i<5 else V
for i in range(30): V=glatt(V,.5,True); V=glatt(V,-.51,True)
print('stoff',len(V),len(F),round(time.time()-t,1),V.min(0).round(3),V.max(0).round(3))
np.savez(sys.argv[2],v=np.stack([V[:,0],V[:,2],-V[:,1]],1),f=F,ry=nenn)
