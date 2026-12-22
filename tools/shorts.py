# Stoffsimulation der Shorts mit Blender. Aufruf: python shorts.py ein.npz aus.npz
import bpy,sys,numpy as np,time
d=np.load(sys.argv[1]); LANG=len(sys.argv)>3; bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context; sc=C.scene; z=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)
def obj(n,V,F):
    m=bpy.data.meshes.new(n); m.from_pydata(z(V).tolist(),[],F.tolist()); o=bpy.data.objects.new(n,m); C.collection.objects.link(o); return o
k=obj('koerper',d['kv'],d['kf']); k.modifiers.new('c','COLLISION'); k.collision.thickness_outer=.004; k.collision.cloth_friction=8
o=obj('shorts',d['sv'],d['sf']); s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=1
C.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='s')
ruhe=np.array([v.co[:] for v in o.data.vertices])
g=o.vertex_groups.new(name='bund')
for v in o.data.vertices: 
    w=min(1,max(0,(v.co.z-.150)/.03)); 
    if LANG: w=max(w,min(1,max(0,(-.565-v.co.z)/.03)))
    if w>0: g.add([v.index],w,'REPLACE')
c=o.modifiers.new('stoff','CLOTH'); q=c.settings; q.quality=7; q.mass=.22; q.tension_stiffness=q.compression_stiffness=12; q.shear_stiffness=4; q.bending_stiffness=.12; q.air_damping=1.5; q.vertex_group_mass='bund'; q.shrink_min=-.085 if LANG else -.07; q.time_scale=1
c.collision_settings.distance_min=.003; c.collision_settings.use_self_collision=False; c.collision_settings.collision_quality=3
t=time.time(); sc.frame_start=1; sc.frame_end=34; c.point_cache.frame_end=34
for f in range(1,35): sc.frame_set(f)
e=o.evaluated_get(C.evaluated_depsgraph_get()).data; V=np.array([v.co[:] for v in e.vertices]); F=[tuple(p.vertices) for p in e.polygons]
print('stoff',len(V),len(F),round(time.time()-t,1),V.min(0).round(3),V.max(0).round(3))
np.savez(sys.argv[2],v=np.stack([V[:,0],V[:,2],-V[:,1]],1),f=np.array(F),ry=ruhe[:,2])
