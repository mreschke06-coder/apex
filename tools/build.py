import sys,os,json,struct; import numpy as np; from body import *; from uvmap import *; import muscles as MU; from PIL import Image
OUT=sys.argv[2]; NB=13380
sd=lambda s:[s+'.L',s+'.R']
BM={0:['root','pelvis.L','pelvis.R'],1:['spine05','spine04'],2:['spine03'],3:['spine02','spine01','breast.L','breast.R'],4:['neck01','neck02','neck03']}
side=[['clavicle'],['shoulder01'],['upperarm01'],['upperarm02'],['lowerarm01'],['lowerarm02'],['wrist','metacarpal','finger'],['upperleg01'],['upperleg02'],['lowerleg01'],['lowerleg02'],['foot','toe']]
def bone(n):
    for k,v in BM.items():
        if n in v: return k
    if n[-2:] in('.L','.R') and n[:-2]:
        b=n[:-2]
        for i,ns in enumerate(side):
            if any(b==x or (x in('metacarpal','finger','toe') and b.startswith(x)) for x in ns): return 6+i+(12 if n[-1]=='R' else 0)
    return 5
WB=np.zeros((len(V),30))
for n,l in W.items():
    for i,w in l: WB[int(i),bone(n)]+=w
WB/=np.maximum(WB.sum(1,keepdims=True),1e-9); WB_ALL=WB.copy(); WB_ALL[WB_ALL.sum(1)<.5]=np.eye(30)[5]; WB=WB[:NB]
B=V[:NB].copy(); faces=[[c[0] for c in f] for f in G['body']]; fuv=[[c[1] for c in f] for f in G['body']]
nb=[set() for _ in range(NB)]
for f in faces:
    for a,b in zip(f,f[1:]+f[:1]): nb[a].add(b);nb[b].add(a)
NBR=np.array([(list(s)*12)[:max(len(s)*(12//max(len(s),1)),1)]+[list(s)[0] if s else 0]*0 if False else (list(s)*12)[:12] if s else [i]*12 for i,s in enumerate(nb)])
def smooth(P,w,it,l=.6):
    idx=np.where(w>0)[0]
    for _ in range(it):
        Q=P.copy(); Q[idx]=P[idx]+(P[NBR[idx]].mean(1)-P[idx])*l*w[idx,None]; P=Q
    return P
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
T0=np.array([[f[0],f[i],f[i+1]] for f in faces for i in range(1,len(f)-1)]); N00=normals(B,T0)
FW=np.zeros(NB); FN=np.zeros((NB,3))
WALL=WB_ALL
# Knoechel und Gelenke der Haende (tools/haende.py)
import haende as HD
B=HD.naegel_glaetten(B,T0,WB[:,[12,24]].sum(1)); N00=normals(B,T0)
B=B+N00*HD.form(B,WB[:,[12,24]].sum(1))[:,None]; N00=normals(B,T0)
# Hand um den Griff schliessen (tools/griff.py)
import griff as GF
fist,hands=GF.greifen(B,W,head,tail,N00)
# Socken (die Schuhe kommen als eigenes Teil dazu)
sw=((B[:,1]<-.60)&(np.abs(B[:,0])<.4)).astype(float); shoe=B+N00*(.0034+.0014*ss(-.632,-.622,B[:,1]))[:,None]; floor=-.835
# Shorts
tl=(B[:,1]-(-.313))/(.115+.313)  # 1 Huefte, 0 Knie
inS=(B[:,1]<.235)&(B[:,1]>-.20)&(np.abs(B[:,0])<.30)&(WB[:,[12,24]].sum(1)<.1)&(WB[:,[10,11,22,23]].sum(1)<.1)
keep=(B[:,1]<.25)&(B[:,1]>-.235)&(np.abs(B[:,0])<.30)&(WB[:,[10,11,12,22,23,24]].sum(1)<.1)
hz=ss(.19,.12,B[:,1])*ss(-.15,-.07,B[:,1]); sh=smooth(B,keep*hz,14,.6); T0=np.array([[f[0],f[i],f[i+1]] for f in faces for i in range(1,len(f)-1)])
shN=normals(sh,T0); fl=ss(.10,-.18,B[:,1]); sh=np.where(keep[:,None],sh+shN*(.008+.0045*fl)[:,None],sh)
sh=smooth(sh,(keep&inS)*hz,4,.5)
# Stoff fallen lassen (tools/shorts.py), Ergebnis wird mitgeliefert
import subprocess, form as FO
sfa=[f for f in faces if all(inS[a] for a in f)]; ks=sorted({a for f in sfa for a in f}); mpS={a:i for i,a in enumerate(ks)}
kfa=[f for f in faces if all(B[a,1]<.30 and B[a,1]>-.42 and abs(B[a,0])<.30 and WB[a,[10,11,12,22,23,24]].sum()<.1 for a in f)]
ks=sorted({a for f in sfa for a in f}); import schnitt as SC,hashlib
rm=(WB[:,[8,9,10,11,12,20,21,22,23,24]].sum(1)<.1)&(B[:,1]<.30)&(B[:,1]>-.42); M9,F9=FO.cc(np.array(faces),len(B)); M8,F8=FO.cc(F9,M9.shape[0]); P9=M8@(M9@B); r9=M8@(M9@rm.astype(float))>.95
sv0,sf0=SC.hose(P9[r9],None); kq=F8[r9[F8].all(1)]; hier=os.path.dirname(os.path.abspath(__file__)); ST1=sys.argv[3].replace('.npz','_shorts_'+hashlib.md5(b''.join(open(hier+'/'+x,'rb').read() for x in('body.py','schnitt.py','shorts.py'))).hexdigest()[:10]+'.npz')
p1=None if os.path.exists(ST1) else (np.savez(ST1+'.ein.npz',sv=sv0,sf=sf0,kv=P9,kf=kq),subprocess.Popen([sys.argv[5],hier+'/shorts.py',ST1+'.ein.npz',ST1]))[1]
for p_ in(p1,):
    if p_: assert p_.wait()==0
# Fein unterteilen und modellieren (tools/form.py, tools/skulptur.py)
import skulptur as SK, haut as HT, kopf as KO, gzip, time; t0_=time.time()
F_=np.array(faces);U_=np.array(fuv);P_=B;W_=WB;Q_=VT;Mk=[];FS=[];US=[];UQ=[]
for k_ in range(3):
    M_,F_=FO.cc(F_,len(P_)); L_,U_=FO.lin(U_,len(Q_)); P_=M_@P_; W_=M_@W_; Q_=L_@Q_; Mk.append(M_); FS.append(F_); US.append(U_); UQ.append(Q_)
P3,F3,W3=P_,F_,W_; n1,n2=Mk[0].shape[0],Mk[1].shape[0]; F1=FS[0]
ck=sys.argv[3].replace('.npz','_form_'+hashlib.md5(b''.join(open(hier+'/'+x,'rb').read() for x in('body.py','skulptur.py','form.py','muscles.py','haende.py'))).hexdigest()[:10]+'.npz'); da_=os.path.exists(ck)
R_=dict(np.load(ck)) if da_ else SK.formen(P3,F3,W3)
Pf=P3+R_['N']*R_['fest'][:,None]; Pv=Pf+R_['Ng']*R_['defi'][:,None]; nF=FO.normalen(Pf,F3); nV=FO.normalen(Pv,F3); W1=Mk[0]@WB; fa1=GF.freihalten(Mk[0]@fist,(Mk[0]@WB)[:,[12,24]].sum(1)>.3,hands)-Mk[0]@B; print('modelliert',round(time.time()-t0_,1))
cov=(B[:,1]<.12)&(B[:,1]>-.06)&(np.abs(B[:,0])<.30)&inS
da=~(KO.hoehe(B[np.array(faces)])>KO.HC+.010).all(1)&~cov[np.array(faces)].all(1)&~(B[np.array(faces)][:,:,1]<-.66).all(1); s1=np.repeat(da,4); s2=np.repeat(da,16); s3=np.repeat(da,64)
se=np.unique(FS[1][s2])
if da_: ao2=R_['ao2']
else: ao2=np.ones(n2); ao2[se]=FO.verdeckung(Pv[se],nV[se],Pv,F3,.075); np.savez(ck,ao2=ao2,**{k:R_[k] for k in('defi','fest','N','Ng')})
ao3=Mk[2]@ao2; print('schatten',round(time.time()-t0_,1))
# Koerperform: Weg vom austrainierten zum schlanken Koerper, Gelenke bleiben stehen
def gel(U): return {k:U[v_].mean(0) for k,v_ in sk['joints'].items()}
JB,JS,JF=gel(V),gel(VS),gel(V+VF); GR0=np.zeros((NB,7)); x_,y_,z_=np.abs(B[:,0]),B[:,1],B[:,2]
wa=WB[:,[8,9,20,21]].sum(1); wu=WB[:,[10,11,22,23]].sum(1); wb=WB[:,[13,14,15,16,25,26,27,28]].sum(1); wh=WB[:,[12,24]].sum(1); wk=WB[:,[5]].sum(1); wf=WB[:,[17,29]].sum(1); ws=WB[:,[7,19]].sum(1); wt=np.clip(1-wa-wu-wb-wh-wk-wf-ws,0,1)
hin=ss(.10,-.25,N00[:,2]); obn=ss(.40,.46,y_)
GR0[:,0]=wt*(1-hin)*obn; GR0[:,1]=ws+wa*ss(.42,.50,y_); GR0[:,2]=wt*hin*ss(.20,.30,y_); GR0[:,3]=wa*(1-ss(.42,.50,y_)); GR0[:,4]=wu; GR0[:,5]=wt*(1-obn)*(1-hin*ss(.20,.30,y_)); GR0[:,6]=wb
for _ in range(10): GR0=.5*GR0+.5*GR0[NBR].mean(1)
def rein(D,J2):
    d=lambda b_,e_='____head':J2[b_+e_]-JB[b_+e_]; o_=np.zeros((NB,3)); my=np.array([JB[b_+'____head'][1] for b_ in('root','spine05','spine03','spine02','neck01','head')]); md=np.array([d(b_) for b_ in('root','spine05','spine03','spine02','neck01','head')]); so=np.argsort(my)
    mitte=np.stack([np.interp(y_,my[so],md[so][:,k]) for k in range(3)],1); o_+=WB[:,:6].sum(1)[:,None]*mitte
    for i,S_ in enumerate('LR'):
        g_=lambda b_:JB[b_+'.'+S_+'____head']; ds=lambda b_:d(b_+'.'+S_)
        for bs,p,q in(((0,1),'clavicle','upperarm01'),((2,3),'upperarm01','lowerarm01'),((4,5),'lowerarm01','wrist'),((6,),'wrist','wrist'),((7,8),'upperleg01','lowerleg01'),((9,10),'lowerleg01','foot'),((11,),'foot','foot')):
            e_=g_(q)-g_(p); t_=np.clip(((B-g_(p))@e_)/max(e_@e_,1e-9),0,1)[:,None]; o_+=WB[:,[6+b_+12*i for b_ in bs]].sum(1)[:,None]*(ds(p)*(1-t_)+ds(q)*t_)
    fr=(1-np.clip(wh+wf+wk,0,1))[:,None]; q_=(D-o_)*fr
    for _ in range(3): q_=.5*q_+.5*q_[NBR].mean(1)
    return q_
dM0=rein(VS[:NB]-B,JS); dF0=rein(VF[:NB],JF); print('schlank mm',np.abs(dM0).max(0)*1e3,'fett mm',np.abs(dF0).max(0)*1e3)
# Haende bekommen in der Koerpertextur einen groesseren, bisher leeren Platz: (x0,y0,x1,y1) alt -> (x,y) neu, in Bildpunkten bei 2048
HF=700/404; HP=[((1163,1640,1567,2030),(1344,500)),((736,1640,1140,2030),(1344,1190))]
def uv_hand(U,P): # nur Punkte der Hand, der Rand des linken Beins liegt im selben Kasten
    U=U.copy(); x_,y__=U[:,0]*2048,(1-U[:,1])*2048; w_=np.abs(P[:,0])>.4
    for (a_,b_,c_,d_),(e_,f_) in HP: i_=w_&(x_>a_)&(x_<c_)&(y__>b_)&(y__<d_); U[i_]=np.stack([(x_[i_]-a_)*HF+e_,2048-((y__[i_]-b_)*HF+f_)],1)/2048
    return U
# Teile zusammensetzen
F1s,U1s=F1[s1],US[0][s1]; uq,inv=np.unique(F1s.ravel()*len(UQ[0])+U1s.ravel(),return_inverse=True); av,bv=uq//len(UQ[0]),uq%len(UQ[0]); Fq=inv.reshape(-1,4)
VP=list(Pf[av]);VG=list(fa1[av]);VUV=list(UQ[0][bv]);VW=list(W1[av]);PT=[0]*len(av);VN=list(nF[av]);V2=list(nV[av]);RY=list(np.where(np.abs(P3[av,0])<.31,SC.nenn(P3[av]),9.)); T=Fq[:,[0,1,2,0,2,3]].reshape(-1,3).tolist()
dfi=((Pv-Pf)*nF).sum(1); DE=list(dfi[av]); DM=list((Mk[0]@dM0)[av]); DF=list((Mk[0]@dF0)[av]); GRP=list((Mk[0]@GR0)[av]); BL=[np.zeros((len(av),3))];AN=[np.zeros((len(av),3))]
nskin=len(T); nhaut=len(VP)
for ST_,k_,Q_,teil_ in((ST1,ks,sh,1),):
    stf=np.load(ST_); n0=len(VP); sv,sf=stf['v'],stf['f']; import falten as FA; kr_=np.unique(kq); koe=dict(f=sf,ry=stf['ry'],kv=P9[kr_],kf=np.searchsorted(kr_,kq),kW=(M8@(M9@WB))[kr_],hipL=head('upperleg01.L'),hipR=head('upperleg01.R'))
    fh_=lambda *x:ST1[:-4]+'_falten_'+hashlib.md5(open(hier+'/falten.py','rb').read()+b''.join(a.tobytes() for a in x)).hexdigest()[:10]+'.npz'
    f0_=fh_(sv); os.path.exists(f0_) or np.savez(f0_,v=FA.stehen(dict(koe,v=sv,W=np.eye(30)[np.zeros(len(sv),int)]))['sim']); sv=np.load(f0_)['v']
    sT=np.array([[f[0],f[i],f[i+1]] for f in sf for i in range(1,3)]); sn=normals(sv,sT)
    nn4=[];d4=[]
    for i in range(0,len(sv),800): dd=((sv[i:i+800,None]-Q_[k_][None])**2).sum(2); q_=np.argpartition(dd,4,1)[:,:4]; nn4.append(q_); d4.append(np.take_along_axis(dd,q_,1))
    nn4=np.concatenate(nn4); w4=1/(np.concatenate(d4)+2e-5); w4/=w4.sum(1,keepdims=True); sW=(WB[k_][nn4]*w4[:,:,None]).sum(1); yo=(B[k_][nn4][:,:,1]*w4).sum(1)
    ka=np.unique(np.sort(np.concatenate([sT[:,[0,1]],sT[:,[1,2]],sT[:,[0,2]]]),1),axis=0); gr_=np.bincount(ka.ravel(),minlength=len(sv))[:,None]
    for _ in range(14): # Gewichte glaetten, damit der Stoff beim Beugen keine Zipfel wirft
        q_=np.zeros_like(sW); np.add.at(q_,ka[:,0],sW[ka[:,1]]); np.add.at(q_,ka[:,1],sW[ka[:,0]]); sW=.4*sW+.6*q_/np.maximum(gr_,1)
    # Hosenbein haengt am Oberschenkel, nicht am Becken
    f_=ss(.06,-.06,stf['ry']); rest_=[c_ for c_ in range(30) if c_ not in(13,14,15,16,17,25,26,27,28,29)]; me_=sW[:,rest_].sum(1)*f_; sW[:,rest_]*=(1-f_)[:,None]; sW[np.arange(len(sv)),np.where(sv[:,0]>0,14,26)]+=me_
    # Falten beim Sitzen (tools/falten.py): Verschiebung je Stoffpunkt, im Netz unter 'mu' abgelegt (dort sonst nur der Mund)
    fd_=fh_(sv,sW); os.path.exists(fd_) or np.savez(fd_,d=FA.rechne(dict(koe,v=sv,W=sW),66.,4.)['d'])
    FALT=np.load(fd_)['d']
    for i in range(len(sv)): VP.append(sv[i]);VG.append(np.zeros(3));VUV.append(np.zeros(2));VW.append(sW[i]);PT.append(teil_);VN.append(sn[i]);V2.append(sn[i]);RY.append(stf['ry'][i])
    iu,iF=SC.innen(sv,sf,np.full(len(sv),-1.),len(sv)); # Innenseite ueberall, sonst schaut man an Bund und Hosenbein hindurch
    VP.extend(sv[iu]-sn[iu]*.0022);VG.extend(np.zeros((len(iu),3)));VUV.extend(np.zeros((len(iu),2)));VW.extend(sW[iu]);PT.extend([teil_]*len(iu));VN.extend(-sn[iu]);V2.extend(-sn[iu]);RY.extend(stf['ry'][iu]); w4=np.concatenate([w4,w4[iu]]);nn4=np.concatenate([nn4,nn4[iu]]); sT=np.concatenate([sT,iF[:,[0,1,2]],iF[:,[0,2,3]]]); sv=np.concatenate([sv,sv[iu]]); FALT=np.concatenate([FALT,FALT[iu]])
    T.extend((sT+n0).tolist()); DE.extend(np.zeros(len(sv))); DM.extend((dM0[k_][nn4]*w4[:,:,None]).sum(1)); DF.extend((dF0[k_][nn4]*w4[:,:,None]).sum(1)); GRP.extend((GR0[k_][nn4]*w4[:,:,None]).sum(1)); BL.append(np.zeros((len(sv),3)));AN.append(np.zeros((len(sv),3)))
KD=sys.argv[6]; import multiprocessing as mp_; pool=mp_.get_context('fork').Pool(1); scan=pool.apply_async(KO.scanhaut,(KD,HT.TON)); KG=KO.geometrie(KD,Pf,nV,dfi,F3,W1,Mk[0]@B,Mk[0]@dM0,Mk[0]@dF0,Mk[0]@GR0); KT=KO.teil(KG); n0=len(VP); nk=len(KT['P']); nstoff=len(T)
VP.extend(KT['P']);VG.extend(np.zeros((nk,3)));VUV.extend(KT['UV']);VW.extend(KT['W']);PT.extend([2]*nk);VN.extend(KT['N']);V2.extend(KT['N']);RY.extend(KT['RY']);T.extend((KT['T']+n0).tolist());DE.extend(KT['DE']);DM.extend(KT['DM']);DF.extend(KT['DF']);GRP.extend(KT['GR']);BL.append(KT['BL']);AN.append(KT['AN']); BL=np.concatenate(BL);AN=np.concatenate(AN);MU_,LA_=[np.concatenate([np.zeros((n0,3)),KT[q_]]) for q_ in('MU','LA')]; MU_[n0-len(FALT):n0]=FALT*(.03/.08); print('kopf',nk,len(KT['T']),round(time.time()-t0_,1))
VP=np.array(VP);VG=np.array(VG);VUV=np.array(VUV);VW=np.array(VW);PT=np.array(PT,np.uint8);T=np.array(T,np.int64);VN=np.array(VN);V2=np.array(V2);DE=np.array(DE);DM=np.array(DM);DF=np.array(DF);GRP=np.clip(np.array(GRP),0,1)
# Fuer die App werden Koerper und Kopf am Hals geschnitten und Punkt fuer Punkt verbunden, zum Malen bleibt das ganze Netz
import naht as NA; GANZ=(VP,VG,VUV,VW,PT,VN,V2,DE,DM,DF,GRP,RY,BL,AN,MU_,LA_,T,nskin,nstoff)
q_,T,nskin,nstoff=NA.verbinden(dict(VP=VP,VG=VG,VUV=VUV,VW=VW,PT=PT,VN=VN,V2=V2,DE=DE,DM=DM,DF=DF,GRP=GRP,RY=np.array(RY,float),BL=BL,AN=AN,MU=MU_,LA=LA_),T,nskin,nstoff,KO.hoehe,KO.HC); NEUNR=q_.pop('NR'); VP,VG,VUV,VW,PT,VN,V2,DE,DM,DF,GRP,RY,BL,AN,MU_,LA_=[q_[k] for k in('VP','VG','VUV','VW','PT','VN','V2','DE','DM','DF','GRP','RY','BL','AN','MU','LA')]
print('verts',len(VP),'tris',len(T)); assert len(VP)<65536
o=np.argsort(-VW,1)[:,:4]; w=np.take_along_axis(VW,o,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1)
q=lambda a,s:np.round(np.clip(a/s,-1,1)*32767).astype('<i2')
def okt(n): n=n/np.abs(n).sum(1,keepdims=True); u=n[:,:2]; f_=(1-np.abs(u[:,::-1]))*np.where(u>=0,1,-1); return q(np.where(n[:,[2]]>=0,u,f_),1.)
bufs=[np.concatenate([q(VP,1.),q(np.array(RY),1.)[:,None]],1),q(VG,.25),okt(VN),okt(V2),q(DE,.02),q(DM,.08),q(DF,.08),q(BL,.03),q(AN,.03),q(MU_,.03),q(LA_,.03),np.round(np.where(PT[:,None]==0,uv_hand(VUV,VP),VUV)*65535).astype('<u2'),T.astype('<u2')]
bufs=b''.join(x.T.tobytes() if x.ndim>1 else x.tobytes() for x in bufs)+b''.join(x.T.astype(np.uint8).tobytes() for x in(o,wi,np.round(GRP*255)))+PT.tobytes()
j={n:{} for n in 'LR'}
for S in 'LR':
    g=lambda b:head(b+'.'+S).round(5).tolist()
    j[S]=dict(clav=g('clavicle'),sh=g('shoulder01'),ua=g('upperarm01'),el=g('lowerarm01'),wr=g('wrist'),hip=g('upperleg01'),kn=g('lowerleg01'),an=g('foot'),toe=tail('foot.'+S).round(5).tolist(),hand={k:[round(x,5) for x in v] for k,v in hands[S].items()})
j['mid']={n:head(b).round(5).tolist() for n,b in dict(hips='root',spine1='spine05',spine2='spine03',chest='spine02',neck='neck01',head='head').items()}
json.dump(dict(v=len(VP),t=len(T),skin=nskin,stoff=nstoff,naht=KO.HC,floor=floor,joints=j,muskeln=MU.NAMES),open(OUT+'/figur.json','w'),separators=(',',':'))
open(OUT+'/figur.bin','wb').write(gzip.compress(bufs,9,mtime=0))
VP,VG,VUV,VW,PT,VN,V2,DE,DM,DF,GRP,RY,BL,AN,MU_,LA_,T,nskin,nstoff=GANZ
# Texturen backen
N=2048; Ts=T[:nskin]; FLIP=False
WA=VW; arm=WA[:,[7,8,9,10,11,12,19,20,21,22,23,24]].sum(1); leg=WA[:,[13,14,15,16,17,25,26,27,28,29]].sum(1); fore=WA[:,[9,10,11,12,21,22,23,24]].sum(1); hand=WA[:,[12,24]].sum(1)
hdw=WA[:,5]; cl=WA[:,[6,18]].sum(1); arm2=WA[:,[8,9,10,11,12,20,21,22,23,24]].sum(1)
at=np.stack([arm2,leg,fore,hand,hdw],1)
VS_=VP[:nhaut]+VN[:nhaut]*DE[:nhaut,None]
def karten(W_,H_,fen):
    """Tiefe und Schatten aus dem feinen Modell in die Textur uebertragen."""
    A3,m3=FO.rastern(UQ[2],US[2][s3],np.concatenate([nV,ao3[:,None]],1),F3[s3],W_,H_,fen)
    A1,m1=FO.rastern_t(VUV,Ts,np.concatenate([VS_,V2[:nhaut],at[:nhaut]],1),Ts,W_,H_,fen)
    e1,e2=VS_[Ts[:,1]]-VS_[Ts[:,0]],VS_[Ts[:,2]]-VS_[Ts[:,0]]; d1,d2=VUV[Ts[:,1]]-VUV[Ts[:,0]],VUV[Ts[:,2]]-VUV[Ts[:,0]]; nn=np.cross(e1,e2); q2=np.maximum((nn**2).sum(1,keepdims=True),1e-20)
    gu,gv=[(d1[:,[k]]*np.cross(e2,nn)+d2[:,[k]]*np.cross(nn,e1))/q2 for k in(0,1)]; g3=np.repeat(np.concatenate([gu,gv],1),3,0); Gk,_=FO.rastern_t(VUV,Ts,g3,np.arange(len(g3)).reshape(-1,3),W_,H_,fen)
    m_=m1&m3; un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
    return dict(W=W_,H=H_,fen=fen,m=m_,P=A1[...,:3],N=un(A1[...,3:6]),a=A1[...,6:],nh=un(A3[...,:3]),ao=A3[...,3],gu=Gk[...,:3],gv=Gk[...,3:])
def karte_bild(K,h):
    m_=K['m']; hf=HT.fuellen(h,m_); u0,v0,u1,v1=K['fen']; du=(np.roll(hf,-1,1)-np.roll(hf,1,1))*.5*K['W']/(u1-u0); dv=-(np.roll(hf,-1,0)-np.roll(hf,1,0))*.5*K['H']/(v1-v0)
    n=K['nh'][m_]-du[m_][:,None]*K['gu'][m_]-dv[m_][:,None]*K['gv'][m_]; n/=np.linalg.norm(n,axis=1,keepdims=True); N_=K['N'][m_]; pr=lambda g:g-N_*(g*N_).sum(1,keepdims=True); a,b=pr(K['gu'][m_]),pr(K['gv'][m_]); k=1/np.maximum(np.maximum(np.linalg.norm(a,axis=1),np.linalg.norm(b,axis=1)),1e-6); a*=k[:,None]; b*=k[:,None]
    nz=(n*N_).sum(1); aa,bb,ab=(a*a).sum(1),(b*b).sum(1),(a*b).sum(1); na,nb=(n*a).sum(1),(n*b).sum(1); de=np.maximum(aa*bb-ab*ab,1e-6); x,y=(na*bb-nb*ab)/de,(nb*aa-na*ab)/de; z=np.maximum(nz,.12); l=np.sqrt(x*x+y*y+z*z); xy=np.zeros((*m_.shape,2),np.float32); xy[m_]=np.clip(np.stack([x/l,y/l],1),-.97,.97)
    xy=HT.fuellen(xy,m_); ao=np.clip(HT.fuellen(K['ao'],m_),0,1); return [np.round(x_*255).astype(np.uint8) for x_ in(xy[...,0]*.5+.5,xy[...,1]*.5+.5,ao)]
def karte_speichern(K,h,name,extra=()):
    L_=karte_bild(K,h)
    for (x_,y_),B_ in extra:
        for k_ in range(3): L_[k_][y_:y_+B_[k_].shape[0],x_:x_+B_[k_].shape[1]]=B_[k_]
    Image.fromarray(np.concatenate(L_,0)).save(OUT+'/'+name,quality=90,method=4)
def farbbild(q_,ao,m_): q_=q_*np.clip(ao[...,None],.05,1)**np.array([.30,.55,.62]); q_=HT.fuellen(q_,m_); return np.round(np.clip(q_,0,1)**(1/2.2)*255).astype(np.uint8)
def farbe(q_,ao,m_,name,quali,extra=()):
    A_=farbbild(q_,ao,m_)
    for (x_,y_),B_ in extra: A_[y_:y_+B_.shape[0],x_:x_+B_.shape[1]]=B_
    Image.fromarray(A_).save(OUT+'/'+name+'.webp',quality=quali,method=4)
def kopf(K1,q_):
    K,c_,h_=KO.malen(KG,KT,Pf,nV,F3,K1,q_,HT.TON,KD,scan.get()); farbe(c_,K['ao'],K['m'],'kopf',90); karte_speichern(K,h_,'kopfform.webp'); print('kopf gemalt',round(time.time()-t0_,1))
def anbau():
    import zubehoer; z=zubehoer.bauen(sys.argv[4]+'/',V,WB_ALL,normals,floor,OUT,KG); M=json.load(open(OUT+'/figur.json')); M['auge']=z.pop('auge'); M['zubehoer']=z; json.dump(M,open(OUT+'/figur.json','w'),separators=(',',':'))
NUR=os.environ.get('NURKOPF') # Schnellbau nur fuer den Kopf, Koerperfarbe aus dem Zwischenspeicher
if NUR: z_=np.load(NUR); kopf(dict(P=z_['P'],m=z_['m']),z_['q']); anbau(); sys.exit()
K1=karten(N,N,(0,0,1,1)); p,n,a,m=K1['P'],K1['N'],K1['a'],K1['m']; print('karten',round(time.time()-t0_,1))
P=p[m];Nn=n[m];a=a[m]; left=P[:,0]>0; Pm=P.copy(); Pm[:,0]=np.abs(P[:,0]); Nm=Nn.copy(); Nm[:,0]*=np.where(left,1,-1)
Pm=SK.versatz(Pm,left)
idm,D,F=MU.bake(Pm,Nm,a[:,0],a[:,1],a[:,2],a[:,3]); bad=(a[:,4]>.5)|((Pm[:,1]>.69)&(Pm[:,2]>.03)); idm[bad]=0; D[bad]=0
ank={}
skv=np.unique(Ts)
for i in range(1,len(MU.NAMES)):
    for sd_,flag in(('L',left),('R',~left)):
        q_=np.where((idm==i)&flag&((MU.NAMES[i] not in('quadrizeps','beinbeuger'))|(P[:,1]<-.20)))[0]
        if len(q_):
            if MU.NAMES[i] in('trizeps','unterarm','bizeps','brachialis'): # Punkt aussen am Arm waehlen, damit die Linie sichtbar bleibt
                q2=q_[D[q_]>.30*D[q_].max()]; q3=q2[Nm[q2,0]>.45]; q_=q3 if len(q3)>60 else q_
            c=P[q_[np.argsort(-D[q_])[:400]]]; c=c[np.argmin(np.linalg.norm(c-c.mean(0),axis=1))]
            ank.setdefault(MU.NAMES[i],{})[sd_]=int(NEUNR[skv[np.argmin(np.linalg.norm(VP[skv]-c,axis=1)+9.*(NEUNR[skv]<0))]])
rng=np.random.default_rng(3)
from scipy.ndimage import gaussian_filter, distance_transform_edt
IDT=np.zeros((N,N),np.uint8); IDT[m]=idm; DU=np.zeros((N,N),np.float32); aussen=~m
GR=[[1,2],[3,4,5],[6,7],[8],[9],[10],[11,12,13],[14],[15],[16],[17],[18],[19],[20],[21],[22],[23]]
for g_ in GR:
    k=np.isin(IDT,g_)
    if k.any():
        e_=distance_transform_edt(k|aussen); DU=np.where(k,e_,DU)
sk_=np.median((D[idm>0]/np.maximum(DU[m][idm>0],1))[DU[m][idm>0]<6]); print('Massstab',sk_)
DG=np.minimum(DU[m]*sk_,.05); bauchig=.70*(1-np.exp(-DG/.017))+.30*(1-np.exp(-D/.012))
fib=(np.sin(F*2*np.pi/.0062)*.5+np.sin(F*2*np.pi/.0037+1.3)*.3+np.sin(F*2*np.pi/.0021+.4)*.2)
h=np.where(idm>0,.34+.46*bauchig,.54)
FA=np.full((N,N),.5,np.float32); FA[m]=np.where(idm>0,.5+.42*fib*np.clip(D/.008,0,1),.5); RA=np.zeros((N,N),np.float32); SW=np.zeros((N,N),np.float32); RA[m]=np.where(idm>0,np.clip(D/.011,0,1),0); SE=np.zeros((N,N),np.float32); SE[m]=np.where(idm>0,np.exp(-D/.0045),0)
H=np.full((N,N),np.nan); H[m]=h; IDM=np.zeros((N,N),np.uint8); IDM[m]=np.where(idm>0,idm+np.where(left,32,0),0)
# Raender auffuellen und weichzeichnen
def dil(A,msk,it):
    A=A.copy();msk=msk.copy()
    for _ in range(it):
        s=np.zeros_like(A);c=np.zeros(A.shape)
        for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):
            r=np.roll(msk,(dy,dx),(0,1)); s+=np.where(r,np.roll(A,(dy,dx),(0,1)),0); c+=r
        nw=~msk&(c>0); A[nw]=s[nw]/c[nw]; msk|=nw
    return A,msk
H=np.where(m,H,0.); H,m2=dil(H,m,14); H=np.where(m2,H,.5)
H=.85*gaussian_filter(H,6.)+.15*gaussian_filter(H,2.)
for _ in range(1):
    H=(H*2+np.roll(H,1,0)+np.roll(H,-1,0)+np.roll(H,1,1)+np.roll(H,-1,1))/6
rs=np.random.default_rng(5).standard_normal((2,N,N)).astype(np.float32); n1,n2=[(lambda q:(q-q.mean())/q.std())(gaussian_filter(rs[i],v_)) for i,v_ in enumerate((34,7))]
Ym=np.zeros((N,N),np.float32); Ym[m]=P[:,1]; SW=np.clip(.40+.20*n1+.10*n2,0,1)*np.clip((Ym-.05)/.25,.25,1)*np.where(Ym>.72,.62,1)
elb=np.array(j['L']['el']); RU=np.ones((N,N),np.float32); RU[m]=np.where(idm==MU.NAMES.index('unterarm'),np.clip((np.linalg.norm(Pm-elb,axis=1)-.045)/.075,0,1),1); RA*=RU
MA=HT.Farben(sys.argv[4])
MA.vorbereiten(K1)
q_,h_=MA.malen(K1,1); h_[m]+=(FA[m]-.5)*RA[m]*.00010
def hand(i_):
    (a_,b_,c_,d_),ort=HP[i_]; w__,h__=int((c_-a_)*HF),int((d_-b_)*HF); K_=karten(w__,h__,(a_/2048,b_/2048,(a_+w__/HF)/2048,(b_+h__/HF)/2048)); qh,hh=MA.malen(K_,7+i_)
    # Ton am Handgelenk wie im uebrigen Koerper
    al=np.array([np.array(Image.fromarray(q_[b_:d_,a_:c_,k_]).resize((w__,h__),Image.BICUBIC)) for k_ in range(3)]).transpose(1,2,0); mh=K_['m'].astype(np.float32); g_=lambda x_:gaussian_filter(x_*mh,30)/np.maximum(gaussian_filter(mh,30),1e-3)
    for k_ in range(3): qh[...,k_]*=g_(al[...,k_])/np.maximum(g_(qh[...,k_]),1e-3)
    qh,hh,gl=HD.malen(K_,qh,hh); return ort,farbbild(qh,K_['ao'],K_['m']),karte_bild(K_,hh),gl
HB=[hand(0),hand(1)]; print('haende gemalt',round(time.time()-t0_,1))
farbe(q_,K1['ao'],m,'haut',88,[(o_,f_) for o_,f_,_,_ in HB]); karte_speichern(K1,h_,'form.webp',[(o_,b_) for o_,_,b_,_ in HB]); print('koerper gemalt',round(time.time()-t0_,1))
for (a_,b_,c_,d_),(o_,_,_,gl) in zip([q_[0] for q_ in HP],HB):  # Glanz der Haende, Naegel glaenzen am staerksten
    (e_,f_),(h__,w__)=o_,gl.shape; SW[f_:f_+h__,e_:e_+w__]=np.maximum(np.array(Image.fromarray(SW[b_:d_,a_:c_].astype(np.float32)).resize((w__,h__),Image.BICUBIC))*.8,gl*.95); RA[f_:f_+h__,e_:e_+w__]=0; FA[f_:f_+h__,e_:e_+w__]=.5
Image.fromarray(np.round(np.clip(np.stack([gaussian_filter(RA,1.2),gaussian_filter(FA,.8),gaussian_filter(SW,2)],2),0,1)*255).astype(np.uint8)).resize((1024,1024),Image.LANCZOS).save(OUT+'/faser.webp',quality=80,method=6)
np.savez(sys.argv[3].replace('.npz','_haut.npz'),P=K1['P'].astype(np.float32),m=m,q=q_.astype(np.float32)); kopf(K1,q_); anbau()
meta=json.load(open(OUT+'/figur.json')); meta['anker']=ank; json.dump(meta,open(OUT+'/figur.json','w'),separators=(',',':'))
ID2=IDM.copy();mk=m.copy()
for _ in range(6):
    for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):
        r=np.roll(mk,(dy,dx),(0,1));nw=~mk&r; ID2[nw]=np.roll(ID2,(dy,dx),(0,1))[nw]; mk|=nw
for (a_,b_,c_,d_),(e_,f_) in HP: w__,h__=int((c_-a_)*HF),int((d_-b_)*HF); ID2[f_:f_+h__,e_:e_+w__]=np.array(Image.fromarray(ID2[b_:d_,a_:c_]).resize((w__,h__),Image.NEAREST))
Image.fromarray(ID2).save(OUT+'/muskeln.png')
import os; print({f:os.path.getsize(OUT+'/'+f) for f in os.listdir(OUT)})
print('zeit',round(time.time()-t0_,1))
