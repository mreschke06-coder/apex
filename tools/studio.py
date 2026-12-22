# Gym-Studio am Abend, berechnet mit Blender Cycles. Aufruf: python studio.py <ziel> <pano|boden> <breite> <samples>
import bpy, sys, math, random
OUT,ART,BR,SP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.context; sc=C.scene
def P(x,y,z): return (x,-z,y)   # App-Koordinaten (y oben, z nach vorn) -> Blender
def mat(n,col=(.5,.5,.5),rough=.5,metal=0,em=None,st=0,noise=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=st
    if noise:
        art,sca,c2=noise; t=N.new('ShaderNodeTexNoise' if art!='chips' else 'ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value=sca; r=N.new('ShaderNodeValToRGB'); g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping')
        L.new(g.outputs['Position'],mp.inputs[0]); L.new(mp.outputs[0],t.inputs['Vector'])
        if art=='holz': mp.inputs['Scale'].default_value=(9,9,.55); t.inputs['Detail'].default_value=8
        if art=='chips':
            L.new(t.outputs['Color'],r.inputs[0]); e=r.color_ramp.elements; e[0].position=.80; e[0].color=(*col,1); e[1].position=.82; e[1].color=(*c2,1); r.color_ramp.interpolation='CONSTANT'
        else:
            L.new(t.outputs[0],r.inputs[0]); e=r.color_ramp.elements; e[0].position=.35; e[0].color=(*col,1); e[1].position=.68; e[1].color=(*c2,1)
        L.new(r.outputs[0],b.inputs['Base Color'])
    return m
from mathutils import Vector, Matrix, Euler
import time; T0=time.time()
def netz(art):
    import bmesh
    bm=bmesh.new()
    if art=='box': bmesh.ops.create_cube(bm,size=1)
    elif art=='zyl': bmesh.ops.create_cone(bm,cap_ends=True,segments=28,radius1=1,radius2=1,depth=1)
    else: bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=8,radius=1)
    me=bpy.data.meshes.new(art); bm.to_mesh(me); bm.free()
    if art!='box':
        for p in me.polygons: p.use_smooth=abs(p.normal.z)<.99 or art=='kugel'
    me.materials.append(None); return me
NETZ={k:netz(k) for k in('box','zyl','kugel')}
def stell(art,M,m):
    o=bpy.data.objects.new(art,NETZ[art]); C.collection.objects.link(o); o.matrix_world=M; o.material_slots[0].link='OBJECT'; o.material_slots[0].material=m; return o
def box(x,y,z,w,h,d,m,rot=0): return stell('box',Matrix.Translation(P(x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Diagonal((w,d,h,1)),m)
def zyl(a,b,r,m):
    a,b=Vector(P(*a)),Vector(P(*b)); d=b-a; return stell('zyl',Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Diagonal((r,r,d.length,1)),m)
def kugel(p,s_,rot,m): return stell('kugel',Matrix.Translation(P(*p))@Euler(rot).to_matrix().to_4x4()@Matrix.Diagonal((*s_,1)),m)
def flaeche(x,y,z,w,h,col,st,ziel):
    l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.color=col; l.energy=st; o=bpy.data.objects.new('l',l); C.collection.objects.link(o); o.location=P(x,y,z); o.rotation_euler=(Vector(P(*ziel))-o.location).to_track_quat('-Z','Y').to_euler(); return o
boden=mat('boden',(.020,.021,.024),.46,noise=('chips',70,(.075,.085,.10)))
holz=mat('holz',(.26,.125,.052),.45,noise=('holz',3.2,(.42,.225,.105))); schwarz=mat('schwarz',(.012,.012,.014),.5); putz=mat('putz',(.07,.066,.064),.85,noise=('n',1.6,(.125,.117,.112)))
stahl=mat('stahl',(.55,.56,.58),.28,1); gummi=mat('gummi',(.015,.015,.017),.62); warm=(1,.62,.30); led=mat('led',em=warm,st=17); ledw=mat('ledw',em=(1,.80,.58),st=15); rahmen=mat('rahmen',(.02,.02,.023),.4,.6)
decke=mat('decke',(.030,.029,.030),.9); gruen=mat('gruen',(.035,.085,.03),.55); topf=mat('topf',(.35,.32,.29),.8); bunt=[mat('b%d'%i,c,.5) for i,c in enumerate([(.42,.05,.035),(.04,.10,.30),(.50,.30,.03),(.02,.02,.022),(.02,.02,.022)])]
X,Zb,Zf,H=6.2,-5.4,5.6,3.9
box(0,-.05,0,2*X+2,.1,13,boden)
if ART=='pano': box(0,H+.05,0,2*X+2,.1,13,decke)
# Rueckwand: Holzlamellen mit warmem Lichtband
box(0,H/2,Zb-.12,2*X,H,.1,schwarz)
n=int(2*X/.105)
for i in range(n):
    x=-X+.05+i*.105
    if -1.0<x<1.0+0: pass
    box(x,H/2-.1,Zb,.062,H-.35,.07,holz)
box(0,H-.14,Zb+.16,2*X,.035,.035,led); box(0,.05,Zb+.12,2*X,.025,.025,led)
# Fensterfront rechts mit Stadt im Abendlicht
himmel=bpy.data.materials.new('himmel'); himmel.use_nodes=True; N=himmel.node_tree.nodes; L=himmel.node_tree.links; N.clear(); o_=N.new('ShaderNodeOutputMaterial'); e_=N.new('ShaderNodeEmission'); tc=N.new('ShaderNodeTexCoord'); se=N.new('ShaderNodeSeparateXYZ'); ra=N.new('ShaderNodeValToRGB')
L.new(tc.outputs['Generated'],se.inputs[0]); L.new(se.outputs['Z'],ra.inputs[0]); L.new(ra.outputs[0],e_.inputs[0]); L.new(e_.outputs[0],o_.inputs[0]); e_.inputs[1].default_value=1.25
E_=ra.color_ramp.elements; E_[0].position=.30; E_[0].color=(1.,.33,.10,1); E_[1].position=.95; E_[1].color=(.018,.045,.15,1); q=ra.color_ramp.elements.new(.42); q.color=(.72,.26,.22,1); q=ra.color_ramp.elements.new(.58); q.color=(.15,.15,.34,1)
box(X+26,6,0,.1,34,90,himmel)
haus=mat('haus',(.012,.016,.028),.8)
fen=[mat('f%d'%i,em=c,st=s) for i,(c,s) in enumerate([((1,.62,.28),7),((1,.80,.55),6),((.55,.72,1),4)])]
for i in range(46):
    z=random.uniform(-32,32); d=random.uniform(10,22); w=random.uniform(1.6,4); h=random.uniform(2,8.5) if abs(z)>6 else random.uniform(1.5,5.5); box(X+d,h/2-3,z,w,h+4,w,haus)
    for k in range(int(h*4)):
        if random.random()<.62: box(X+d-w/2-.03,random.uniform(-1,h-1.4),z+random.uniform(-w*.42,w*.42),.03,.16,.22,random.choice(fen))
glas=[(-5.2,5.4)]
for z in [Zb+.1+i*1.80 for i in range(7)]: box(X,H/2,z,.10,H,.07,rahmen)
for y in (.05,1.05,H-.45): box(X,y,0,.09,.06,11,rahmen)
box(X,H-.2,0,.2,.45,11,schwarz)
# Linke Wand: Putz, Rack, Scheiben, senkrechte Lichtlinien
box(-X-.05,H/2,0,.1,H,12,putz)
for z in (-3.9,-1.35,1.35,3.9): box(-X+.03,H/2,z,.03,H-.7,.035,ledw)
for z0 in (-2.6,2.55):
    for dz in(-.6,.6):
        for dx in (0,.95): box(-X+.7+dx,1.25,z0+dz,.075,2.5,.075,rahmen)
        box(-X+1.17,2.46,z0+dz,1.0,.075,.075,rahmen)
    for dx in(0,.95): box(-X+.7+dx,2.46,z0,.075,.075,1.2,rahmen)
    zyl((-X+1.75,1.32,z0-1.05),(-X+1.75,1.32,z0+1.05),.015,stahl)
    for sg in(-1,1):
        for k in range(3): zyl((-X+1.75,1.32,z0+sg*(.74+k*.075)),(-X+1.75,1.32,z0+sg*(.80+k*.075)),.225-.02*k,bunt[k])
# Vorderwand: Hantelbank mit Kurzhanteln, Lichtband, Pflanzen
box(0,H/2,Zf+.1,2*X,H,.1,putz); box(0,2.62,Zf-.02,8.4,.03,.03,led)
for r,y in enumerate((.42,.86,1.30)):
    box(0,y-.07,Zf-.62+.1*r,7.4,.035,.42,rahmen)
    for i in range(17):
        x=-3.4+i*.425; ra_=.062+.0032*i-.006*r; z=Zf-.62+.1*r
        zyl((x,y+ra_*.6,z-.15),(x,y+ra_*.6,z-.05),ra_,gummi);zyl((x,y+ra_*.6,z+.05),(x,y+ra_*.6,z+.15),ra_,gummi);zyl((x,y+ra_*.6,z-.17),(x,y+ra_*.6,z+.17),.016,stahl);zyl((x,y+ra_*.6,z-.156),(x,y+ra_*.6,z-.149),ra_*.55,stahl)
for x in(-3.75,3.75): box(x,.72,Zf-.5,.06,1.44,.5,rahmen)
box(2.9,1.95,Zf+.03,2.0,1.1,.03,mat('spiegel',(.8,.8,.82),.05,1)); box(-2.9,1.95,Zf+.03,2.0,1.1,.03,mat('spiegel2',(.8,.8,.82),.05,1))
def pflanze(x,z,h):
    zyl((x,0,z),(x,.45,z),.22,topf)
    for i in range(38):
        a=random.uniform(0,6.28); t=random.uniform(.25,1.05); y=.45+random.uniform(.15,1)*h; r=.16+.42*random.random()
        kugel((x+math.cos(a)*r,y,z+math.sin(a)*r),(.20,.065,.008),(random.uniform(-.9,.9),random.uniform(-.9,.9),a),gruen)
pflanze(X-.7,Zb+.8,1.35); pflanze(-X+.7,Zf-.7,1.2); pflanze(X-.7,Zf-.8,1.0)
# Bank, Kettlebells
box(4.0,.42,-2.9,.34,.09,1.25,gummi,.5); box(4.0,.2,-2.9,.07,.4,1.0,rahmen,.5)
for i in range(5):
    kugel((-4.4+.36*i,.115,Zb+.55),(.105+.008*i,)*3,(0,0,0),gummi)
for i in range(15):
    if ART=='pano': box(-5.6+i*.8,H-.16,0,.05,.30,10.6,schwarz)
for z in(-2.6,2.6): box(-X+.25,H/2,z*2.05,.5,H,.35,putz)
# Pendelleuchten
if ART=='pano':
    for z in(-3.1,0.,3.1): box(0,H-.62,z,6.4,.05,.09,ledw); box(0,H-.58,z,6.5,.06,.12,schwarz)
flaeche(0,H-.7,-3.1,6,.2,(1,.80,.6),60,(0,0,-3.1)); flaeche(0,H-.7,0,6,.2,(1,.82,.64),70,(0,0,0)); flaeche(0,H-.7,3.1,6,.2,(1,.80,.6),60,(0,0,3.1)); flaeche(0,H-.25,Zb+.4,11,.2,warm,85,(0,.3,Zb)); flaeche(X-.1,2.2,0,8,2.6,(.42,.52,1),55,(0,.8,0))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.025,.04,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.collection.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=SP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=6; cy.diffuse_bounces=4; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=4; sc.render.threads_mode='AUTO'
if ART=='pano':
    cam.type='PANO'; 
    try: cam.panorama_type='EQUIRECTANGULAR'
    except Exception: cam.cycles.panorama_type='EQUIRECTANGULAR'
    co.location=P(0,1.15,0); co.rotation_euler=(math.pi/2,0,-math.pi/2); sc.render.resolution_x=BR; sc.render.resolution_y=BR//2
else:
    cam.type='ORTHO'; cam.ortho_scale=6; co.location=P(0,2.4,0); co.rotation_euler=(0,0,0); sc.render.resolution_x=sc.render.resolution_y=BR
sc.render.resolution_percentage=100; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.filepath=OUT; print('AUFBAU',round(time.time()-T0,1),flush=True); T1=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',round(time.time()-T1,1),flush=True)
