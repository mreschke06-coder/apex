# Muskelkarten: Umrisse in Koerperkoordinaten, gebacken in eine Textur.
import numpy as np
NAMES=['','brustOben','brustUnten','schulterVorn','schulterSeite','schulterHinten','bizeps','brachialis','trizeps','unterarm',
 'latissimus','trapezOben','trapezMitte','trapezUnten','rotatoren','bauch','schraege','saege','ruecken','gesaess','quadrizeps','beinbeuger','waden','schienbein']
I={n:i for i,n in enumerate(NAMES)}
A0=np.array([.188,.581,.022]);A1=np.array([.355,.39,.019]);A2=np.array([.488,.263,.207])
L0=np.array([.108,.115,-.002]);L1=np.array([.15,-.313,.031]);L2=np.array([.196,-.746,.019])
R={'arm':.047,'fore':.040,'trunk':.135,'thigh':.075,'shin':.05}
# (Muskel, Raum, Umriss, Faserziel)
M=[
('brustOben','front',[(.006,.612),(.06,.621),(.115,.628),(.150,.618),(.178,.592),(.190,.566),(.13,.566),(.06,.560),(.006,.552)],(.215,.560)),
('brustUnten','front',[(.006,.548),(.06,.556),(.13,.562),(.190,.562),(.184,.535),(.166,.496),(.140,.462),(.105,.444),(.065,.443),(.025,.455),(.006,.475)],(.215,.550)),
('bauch','front',[(.005,.452),(.020,.450),(.058,.436),(.064,.415),(.060,.402),(.005,.404)],None),
('bauch','front',[(.005,.399),(.060,.397),(.063,.375),(.060,.352),(.005,.352)],None),
('bauch','front',[(.005,.347),(.060,.347),(.062,.32),(.058,.295),(.005,.293)],None),
('bauch','front',[(.005,.288),(.058,.290),(.058,.23),(.046,.17),(.022,.115),(.005,.105)],None),
('schraege','trunk',[(33,.405),(52,.385),(75,.350),(98,.318),(112,.275),(112,.235),(92,.218),(66,.205),(44,.165),(34,.150),(32,.21),(31,.30)],'x'),
('saege','trunk',[(100,.500),(74,.492),(60,.478),(62,.466),(80,.468),(102,.470)],None),
('saege','trunk',[(102,.464),(78,.460),(56,.444),(57,.432),(78,.434),(104,.436)],None),
('saege','trunk',[(105,.430),(78,.427),(52,.411),(53,.399),(76,.400),(106,.402)],None),
('saege','trunk',[(107,.396),(80,.393),(60,.380),(70,.368),(108,.350)],None),
('trapezOben','back',[(.002,.752),(.030,.748),(.046,.712),(.080,.676),(.130,.660),(.180,.648),(.150,.628),(.075,.618),(.002,.628)],(.19,.64)),
('trapezMitte','back',[(.002,.622),(.075,.612),(.145,.622),(.135,.602),(.080,.582),(.002,.560)],(.17,.62)),
('trapezUnten','back',[(.002,.554),(.078,.576),(.092,.566),(.060,.500),(.030,.430),(.002,.385)],(.12,.60)),
('rotatoren','back',[(.098,.570),(.140,.592),(.180,.576),(.200,.545),(.178,.520),(.130,.494),(.084,.492),(.082,.530)],(.215,.575)),
('latissimus','back',[(.190,.522),(.172,.470),(.158,.42),(.146,.37),(.128,.325),(.098,.275),(.066,.235),(.052,.27),(.036,.33),(.022,.38),(.038,.43),(.068,.482),(.128,.486),(.172,.512)],(.215,.55)),
('ruecken','back',[(.005,.372),(.018,.366),(.034,.318),(.048,.262),(.056,.215),(.034,.165),(.005,.150)],None),
('gesaess','back',[(.008,.150),(.045,.180),(.100,.185),(.145,.140),(.160,.07),(.130,.01),(.075,-.01),(.022,.01),(.010,.06)],(.17,.0)),
('schulterVorn','arm',[(52,-.26),(22,-.20),(-6,-.05),(-14,.10),(6,.27),(56,.50),(80,.52),(60,.12)],(85,.60)),
('schulterSeite','arm',[(56,-.27),(64,.12),(83,.52),(99,.52),(116,.12),(124,-.27)],(90,.62)),
('schulterHinten','arm',[(128,-.24),(120,.12),(102,.52),(122,.49),(170,.27),(186,.10),(176,-.08)],(95,.60)),
('bizeps','arm',[(-4,.17),(-34,.32),(-46,.55),(-34,.80),(-8,.97),(12,.95),(34,.78),(42,.55),(36,.40),(16,.26)],'y'),
('brachialis','arm',[(48,.52),(47,.62),(38,.82),(24,.95),(48,.97),(68,.80),(72,.58)],'y'),
('trizeps','arm',[(84,.56),(80,.70),(100,.86),(130,.90),(158,.80),(165,.50),(150,.32),(126,.40),(104,.52)],'y'),
('trizeps','arm',[(188,.16),(172,.30),(172,.55),(166,.80),(190,.93),(222,.86),(248,.60),(252,.34),(230,.16)],'y'),
('unterarm','fore',[(62,-.12),(34,.06),(26,.30),(34,.56),(52,.70),(66,.50),(76,.20),(78,-.06)],'y'),
('unterarm','fore',[(82,-.02),(80,.22),(70,.52),(72,.80),(110,.84),(150,.60),(172,.30),(168,.06),(130,.02)],'y'),
('unterarm','fore',[(22,.10),(20,.34),(26,.60),(20,.84),(-40,.86),(-90,.70),(-150,.50),(-178,.26),(-170,.05),(-90,.02),(-20,.08)],'y'),
('quadrizeps','thigh',[(8,.10),(-20,.34),(-22,.60),(-6,.90),(12,.90),(26,.62),(28,.30)],'y'),
('quadrizeps','thigh',[(34,.18),(31,.62),(18,.88),(34,.95),(66,.82),(92,.50),(84,.20)],'y'),
('quadrizeps','thigh',[(-27,.50),(-12,.92),(-32,1.0),(-62,.92),(-72,.72),(-54,.50)],'y'),
('beinbeuger','thigh',[(182,.24),(180,.60),(150,1.0),(128,.95),(112,.55),(130,.24)],'y'),
('beinbeuger','thigh',[(187,.24),(186,.60),(206,1.0),(232,.95),(246,.55),(230,.24)],'y'),
('waden','shin',[(178,.02),(178,.50),(150,.56),(118,.42),(108,.20),(140,.02)],'y'),
('waden','shin',[(183,.02),(183,.54),(214,.60),(246,.44),(254,.20),(220,.02)],'y'),
('schienbein','shin',[(8,.06),(10,.40),(20,.80),(38,.70),(56,.34),(46,.08)],'y'),
]
def ax(P,a,b):
    d=b-a;L=np.linalg.norm(d);d=d/L; q=P-a; s=q@d; q=q-s[:,None]*d
    f=np.array([0,0,1.])-d[2]*d; f/=np.linalg.norm(f); o=np.cross(d,f); o=o if o[0]>0 else -o
    return np.degrees(np.arctan2(q@o,q@f)),s/L,L
def polyd(u,v,poly):
    p=np.array(poly,float); q=np.roll(p,-1,0); ins=np.zeros(len(u),bool); d=np.full(len(u),9.)
    for (x0,y0),(x1,y1) in zip(p,q):
        c=((y0>v)!=(y1>v)); 
        with np.errstate(all='ignore'): ins^=c&(u<(x1-x0)*(v-y0)/(y1-y0)+x0)
        ex,ey=x1-x0,y1-y0; t=np.clip(((u-x0)*ex+(v-y0)*ey)/(ex*ex+ey*ey+1e-12),0,1)
        d=np.minimum(d,np.hypot(u-x0-t*ex,v-y0-t*ey))
    return np.where(ins,d,-d)
def curve(poly,n=5):
    p=np.array(poly,float); out=[]
    for i in range(len(p)):
        a,b,c,d=p[i-1],p[i],p[(i+1)%len(p)],p[(i+2)%len(p)]
        for t in np.linspace(0,1,n,endpoint=False):
            out.append(.5*(2*b+(c-a)*t*.8+(2*a-5*b+4*c-d)*t*t*.8+(3*b-a-3*c+d)*t**3*.8)+.0*b if False else b+(c-b)*t+.35*((c-a)*(t-2*t*t+t**3)*.5+(d-b)*(t**3-t*t)*.5-(c-b)*(t-3*t*t+2*t**3)))
    return out
def bake(P,N,arm,leg,fore,hand):
    """P,N: Punkte links gespiegelt (x>=0). Liefert ID, Tiefe im Muskel und Faserkoordinate."""
    n=len(P); idm=np.zeros(n,np.uint8); D=np.zeros(n); F=np.zeros(n)
    spaces={}
    t,s,L=ax(P,A0,A1); spaces['arm']=(t,s*L,np.radians(1)*R['arm'],L,(arm>.02)&(hand<.5)&(P[:,0]>.12))
    t,s,L=ax(P,A1,A2); spaces['fore']=(t,s*L,np.radians(1)*R['fore'],L,(fore>.3)&(hand<.5))
    t,s,L=ax(P,L0,L1); spaces['thigh']=(t,s*L,np.radians(1)*R['thigh'],L,(leg>.4)&(P[:,1]>-.33)&(P[:,0]<.3))
    t,s,L=ax(P,L1,L2); spaces['shin']=(t,s*L,np.radians(1)*R['shin'],L,(leg>.4)&(P[:,1]<-.31)&(P[:,1]>-.72))
    ph=np.degrees(np.arctan2(P[:,0],P[:,2]-.03)); body=(P[:,0]<.24)&(arm<.75)
    spaces['trunk']=(ph,P[:,1],np.radians(1)*R['trunk'],1,body)
    spaces['front']=(P[:,0],P[:,1],1,1,body&(N[:,2]>-.15)&(P[:,2]>.02))
    spaces['back']=(P[:,0],P[:,1],1,1,body&(P[:,1]>-.05)&((N[:,2]<.32)&(P[:,2]<.09)))
    for name,sp,poly,fib in M:
        u,v,su,sv,ok=spaces[sp]
        for wrap in ((0,360,-360) if sp in('arm','fore','thigh','shin') else (0,)):
            U=(u+wrap)*su; pp=[(a*su,b*(sv if sp not in('front','back','trunk') else 1)) for a,b in curve(poly)]
            lo=np.min(pp,0);hi=np.max(pp,0)
            j=np.where(ok&(U>=lo[0])&(U<=hi[0])&(v>=lo[1])&(v<=hi[1]))[0]
            if not len(j): continue
            uu=U[j];vv=v[j]; d=polyd(uu,vv,pp)
            if name=='trizeps': d=d*np.clip((arm[j]-.5)/.35,0,1) # nur auf dem Arm, nicht ueber die Achsel auf den Brustkorb
            m=d>D[j]; j=j[m];uu=uu[m];vv=vv[m]
            idm[j]=I[name]; D[j]=d[m]
            if fib=='y': f=uu
            elif fib=='x': f=(uu*.6+vv)
            elif fib is None: f=vv*0
            else: f=np.arctan2(vv-fib[1]*(sv if sp=='arm' else 1),uu-fib[0]*su)*.10
            F[j]=f
    return idm,D,F
