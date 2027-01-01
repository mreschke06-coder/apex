// Alles bleibt auf dem Geraet.
import {PLAN,RAT,ratStellen,tagPlan} from './plan.js';
const K='stetig.v1';let d;
// STARTWERTE gibt es nur in der privaten Fassung
const START=typeof STARTWERTE!='undefined'?STARTWERTE:{};
const leer=()=>({v:1,sitzungen:[],laufend:null});
// Lesen: erst der normale Stand, bei einem Schaden die Kopie vom letzten Training. Unlesbares wird aufgehoben, nie ueberschrieben.
const KOPIE='stetig.kopie',ganz=t=>{try{const x=JSON.parse(t);return x?.v==1&&Array.isArray(x.sitzungen)&&x.sitzungen.every(s=>/^\d{4}-\d\d-\d\d$/.test(s?.tag)&&s.ueb&&typeof s.ueb=='object')?x:null}catch{return null}};
try{const roh=localStorage.getItem(K);d=ganz(roh);if(!d){if(roh&&roh!='null')localStorage.setItem('stetig.defekt',roh);d=ganz(localStorage.getItem(KOPIE))}}catch{}
d=d||leer();{const l=d.laufend;if(l&&!(/^\d{4}-\d\d-\d\d$/.test(l.tag)&&tagPlan(l.wt,l.ohne)&&l.ueb&&typeof l.ueb=='object'))d.laufend=null}
ratStellen(d.rat||{});
export let haelt=true;
export const daten=()=>d;
export function sichern(){try{localStorage.setItem(K,JSON.stringify(d));haelt=true}catch{haelt=false}}
export const tag=(x=new Date())=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
export const montag=(x=new Date())=>{const m=new Date(x.getFullYear(),x.getMonth(),x.getDate());m.setDate(m.getDate()-(m.getDay()+6)%7);return m};
export const ausTag=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
export function verlauf(id){return d.sitzungen.filter(s=>s.ueb[id]?.length).map(s=>({tag:s.tag,s:s.ueb[id],...(s.leicht?{leicht:1}:{})}))}
// Der Lauf waechst mit den eingetragenen Laeufen, nicht mit dem Kalender: erst laenger, dann schneller.
// Je Woche mit einem Lauf 3 Min mehr als der laengste der letzten 30 Tage. Ab der fuenften Woche wird das Ende zuegig. Nach 30 Tagen ohne Lauf geht es vorn los.
export function laufPlan(t=tag()){const mo=montag(ausTag(t)),vor=n=>{const x=new Date(mo);x.setDate(x.getDate()-n);return tag(x)},alle=verlauf('laufen').filter(x=>x.tag<tag(mo)&&x.s[0][1]>=600);
  let kette=[];for(const x of alle){const l=kette.at(-1);if(l&&ausTag(x.tag)-ausTag(l.tag)>31*864e5)kette=[];kette.push(x)}if(kette.length&&kette.at(-1).tag<vor(30))kette=[];
  const w=new Set(kette.map(x=>tag(montag(ausTag(x.tag))))).size,lang=Math.max(0,...kette.filter(x=>x.tag>=vor(30)).map(x=>Math.round(x.s[0][1]/60))),r=!!rat().laufen,ziel=r?[40,40,40,40,43,40,43,43][w]||45:w<8?40:w<9?42:45,mehr=lang>35?lang+4:lang?lang+3:0,min=Math.min(ziel,Math.max(30,mehr));
  return{woche:w+1,min,zuegig:r?(w<6||min<38?0:w<7?10:15):w<4||min<38?0:w<6?10:w<8?20:min-10}}
// Sprints: nach der Pause mit 6 Runden anfangen, alle drei Wochen eine mehr
const sprintWochen=(t,ab='')=>{const mo=tag(montag(ausTag(t)));return new Set(verlauf('intervalle').filter(x=>x.tag<mo&&x.tag>=ab).map(x=>tag(montag(ausTag(x.tag))))).size};
export const sprintPlan=(t=tag())=>Math.min(8,6+Math.floor(sprintWochen(t)/3));
// Empfehlung: ab dem Uebernehmen 1 Woche 2 Bloecke, 2 Wochen 3 Bloecke, 2 Wochen 3 x 4 Min, dann 4 x 4 Min
const teile=t=>[[2,0],[3,0],[3,0],[3,1],[3,1]][sprintWochen(t,rat().intervalle)]||[4,1];
export function laufStellen(t){const l=laufPlan(t);PLAN.laufen.minuten=l.min;PLAN.laufen.zuegig=l.zuegig;PLAN.intervalle.teile=rat().intervalle?teile(t):null;PLAN.intervalle.runden=PLAN.intervalle.teile?0:sprintPlan(t)}
// Uebernommene Empfehlungen: Schluessel aus RAT mit dem Tag
export const rat=()=>d.rat||{};
export function ratSetzen(k,an){d.rat={...d.rat};if(an)d.rat[k]=tag();else delete d.rat[k];sichern();ratStellen(d.rat)}
const ratOk=r=>Object.fromEntries(Object.entries(r).filter(([k,t])=>RAT[k]&&/^\d{4}-\d\d-\d\d$/.test(t)));
// Einheiten, die zur jetzigen Form der Uebung passen
export const passend=id=>verlauf(id).filter(x=>!(x.tag<PLAN[id].seit));
// Stufen wie 3-7 starten 1 kg leichter als die normale Form
export const letzter=id=>{const p=PLAN[id];return passend(id).at(-1)?.s||(p.folge?p.folge.map(w=>[Math.max(1,letzter(p.auch)[0][0]-1),w]):p.start||p.stand)};
const voll=(p,s)=>s.every((x,i)=>x[1]>=(p.folge?.[i]??p.bis));
// Letztes Training der Uebung, egal in welcher Form
const zuletzt=id=>[id,PLAN[id].auch].map(x=>verlauf(x).at(-1)?.tag||'').sort().at(-1);
// Leichte Woche: gleiches Gewicht, je Uebung ein Satz weniger. Fuer den Fortschritt zaehlt sie nicht mit.
export const leicht=(mo=montag())=>(d.leicht||[]).includes(tag(mo));
export function leichtSetzen(an,mo=montag()){const m=tag(mo);d.leicht=(d.leicht||[]).filter(x=>x!=m).concat(an?[m]:[]).sort();sichern()}
// Ohne Studio: ein Zeitraum, in dem der Plan aus Laufen und Bauch gilt. Danach laeuft der normale Plan von selbst weiter.
export const ohne=(t=tag())=>!!d.ohne&&t>=d.ohne.von&&t<=d.ohne.bis;
export const ohneBis=()=>ohne()?d.ohne.bis:null;
export function ohneSetzen(bis){const h=tag(),an=ohne();if(bis&&bis>=h)d.ohne={von:an?d.ohne.von:h,bis};else if(an){const g=ausTag(h);g.setDate(g.getDate()-1);if(tag(g)>=d.ohne.von)d.ohne.bis=tag(g);else delete d.ohne}sichern()}
// Tage, an denen der Lauf getauscht ist: locker statt Sprints oder umgekehrt
export const tausch=t=>!!d.tausch?.[t];
export function tauschen(t){d.tausch={...d.tausch};if(d.tausch[t])delete d.tausch[t];else d.tausch[t]=1;sichern()}
const ohneOk=o=>o&&typeof o=='object'&&/^\d{4}-\d\d-\d\d$/.test(o.von)&&/^\d{4}-\d\d-\d\d$/.test(o.bis);
export const saetze=(id,mo)=>Math.max(1,PLAN[id].saetze-(leicht(mo)?1:0));
// Werte fuer heute. Fehlt beim letzten Mal ein Satz, gilt der letzte vorhandene weiter.
export function vorlage(id,n=PLAN[id].saetze){const f=PLAN[id].folge;if(f)return f.slice(0,n).map(w=>[letzter(id).at(-1)[0],w]);const s=letzter(id).slice(0,n);while(s.length<n)s.push(s.at(-1));return s.map(x=>[...x])}
export const gewicht=(p,g)=>p.art=='platte'?`Platte ${g}`:p.art=='kg'||p.extra&&g&&g!=='0'?`${g} kg`:'';
// Einheiten bleiben nach Datum sortiert, auch wenn eine spaeter nachgetragen wird
export function eintragen(s){d.sitzungen.push(s);d.sitzungen.sort((a,b)=>a.tag<b.tag?-1:a.tag>b.tag?1:0);sichern();try{localStorage.setItem(KOPIE,JSON.stringify({...d,laufend:null}))}catch{}}
export function austragen(s){d.sitzungen=d.sitzungen.filter(x=>x!==s);sichern()}
// Eigene Notiz je Uebung, zum Beispiel die Sitzhoehe
export const notiz=id=>d.notiz?.[id]||'';
export function notizSetzen(id,t){t=t.trim().slice(0,300);d.notiz={...d.notiz};if(t)d.notiz[id]=t;else delete d.notiz[id];sichern()}
// Lauf: [Puls, Sekunden, Kilometer]
export const laufText=x=>[`${Math.round(x[1]/60)} Min`,x[2]?`${x[2].toLocaleString('de-DE',{minimumFractionDigits:1})} km`:'',x[0]?`Puls ${x[0]}`:''].filter(Boolean).join(' · ');
export const kurz=(p,s)=>{if(!s?.length)return'';if(p.art=='lauf')return laufText(s[0]);if(p.folge)return s.map(x=>x[1]).join('-');const w=s.map(x=>x[1]),u=p.art=='zeit'?' s':'';return w.every(x=>x==w[0])?`${s.length} × ${w[0]}${u}`:w.join(' · ')+u};
// Naechster Schritt: erst Wiederholungen voll, dann Gewicht. Bei leichten Platten zuerst mehr Wiederholungen.
const kleinerSprung=g=>g>=3; // von 2 auf 1 waere gleich die Haelfte
const zielWdh=(p,g,w,n)=>Math.max(p.von,Math.min(p.bis,Math.round(30*(g*(1+w/30)/n-1))-1)); // Epley, eine Wiederholung Reserve
const grenze=p=>p.von==p.bis?p.von-3:p.von;
// Nach einem Satz: lohnt sich fuer die naechsten Saetze weniger Gewicht?
export function leichter(p,g,w){if(p.art!='platte'&&p.art!='kg'||p.folge||w>grenze(p))return null;if(!kleinerSprung(g))return{g,w:Math.max(1,w),pause:30,text:'30 s länger Pause',grund:`${w} Wdh. waren schwer. ${gewicht(p,g-1||1)} wäre aber zu leicht, darum ruhst du etwas länger.`};
  return{g:g-1,w:zielWdh(p,g,w,g-1),text:`Weiter mit ${gewicht(p,g-1)}`,grund:w<p.von?`${w} Wdh. liegen unter deinem Bereich. Mit weniger Gewicht trainierst du jetzt besser.`:`${w} Wdh. waren schon die Grenze. So bleibst du im nächsten Satz im Bereich.`}}
// Vor dem Training: nach langer Pause, bei zwei zu schweren Einheiten oder bei Stillstand eine Stufe runter
export function runter(id,heute=tag()){const p=PLAN[id],alle=verlauf(id),v=alle.filter(x=>!x.leicht);if(p.art!='platte'&&p.art!='kg'||!v.length||leicht(montag(ausTag(heute))))return null;const l=v.at(-1).s,g=l[0][0];if(!kleinerSprung(g))return null;
  const W=Math.round((ausTag(heute)-ausTag(zuletzt(id)))/6048e5),da=(w,grund)=>({g:g-1,w,runter:1,text:`Heute ${gewicht(p,g-1)}`,grund});
  if(W>=3)return da(zielWdh(p,g,l[0][1],g-1),`Letztes Mal ist ${W} Wochen her. Leichter einsteigen, dann bist du schnell wieder da.`);
  const gl=v.slice(-4).filter(x=>x.s[0][0]==g),sum=x=>x.s.reduce((a,y)=>a+y[0]*(30+y[1]),0);
  if(v.length>1&&v.slice(-2).every(x=>x.s[0][0]==g&&x.s[0][1]<p.von-(p.von==p.bis?2:0)))return da(zielWdh(p,g,l[0][1],g-1),`Zweimal unter ${p.von} Wdh. mit ${gewicht(p,g)}. Eine Stufe leichter bringt dir gerade mehr.`);
  if(gl.length==4&&v.length>=4&&!voll(p,l)&&gl.slice(1).every(x=>sum(x)<=sum(gl[0])))return da(p.bis,`Seit 4 Einheiten kein Fortschritt mit ${gewicht(p,g)}. Einmal leichter und sauber, dann baust du neu auf.`);return null}
export const letzterVoll=id=>passend(id).filter(x=>!x.leicht).at(-1)?.s||letzter(id);
export function schritt(id){const p=PLAN[id];if(leicht())return null;
  // Bauch mit eigenem Gewicht: alle Saetze voll, dann ein Kilo mehr
  if(p.extra){const s=letzterVoll(id),g=s[0][0];return g&&s.length>=p.saetze&&s.every(x=>x[0]==g&&x[1]>=p.bis)&&verlauf(id).length?{g:g+1,w:Math.max(8,p.bis-3),neu:1,text:`${g+1} kg probieren`,grund:`${kurz(p,s)} mit ${g} kg geschafft.`}:null}
  // Halten und Dead Bug: in kleinen Stufen laenger, bis zur Obergrenze
  if(p.art=='zeit'||p.art=='koerper'){const s=letzterVoll(id),w=Math.min(...s.map(x=>x[1])),auf=p.auf||(p.art=='zeit'?10:2),max=p.max||(p.art=='zeit'?90:20),n=Math.min(max,w+auf);return verlauf(id).length&&s.length>=p.saetze&&w>=p.bis&&w<max?{g:s[0][0],w:n,neu:1,text:`${p.saetze} × ${n}${p.art=='zeit'?' s':''} probieren`,grund:`${kurz(p,s)} geschafft.`}:null}
  if(p.art!='platte'&&p.art!='kg'||!verlauf(id).length)return null;const r=runter(id);if(r)return r;const s=letzterVoll(id),g=s[0][0];if(s.length<p.saetze||!s.every(x=>x[0]==g)||!voll(p,s))return null;
  if(ausTag(tag())-ausTag(zuletzt(id))>13.5*864e5)return{g,w:s[0][1],halt:1,text:`Heute wieder ${gewicht(p,g)}`,grund:'Nach der Pause erst reinkommen. Hör auf, wenn noch 2 bis 3 gehen würden. Passt es sauber, kommt danach die nächste Stufe.'};
  const sprung=1/g,mehr=p.bis+3;if(p.art=='platte'&&sprung>.34&&!s.every(x=>x[1]>=mehr))return{g,w:mehr,text:`${p.saetze} × ${mehr} probieren`,grund:`Platte ${g+1} wäre noch ein großer Sprung.`};
  return{g:g+1,w:p.von,neu:1,text:`${gewicht(p,g+1)} probieren`,grund:`${kurz(p,s)} mit ${gewicht(p,g)} geschafft.`}}
// Erstes Mal in der App: Die Werte kommen aus den Notizen, vielleicht von vor einer Pause
export function einstieg(id){const p=PLAN[id],g=p.stand?.[0][0];return(p.art=='platte'||p.art=='kg')&&!p.folge&&!verlauf(id).length&&kleinerSprung(g)?{g:g-1,w:p.bis,text:`Lieber ${gewicht(p,g-1)}?`,grund:'Nach einer Pause leichter einsteigen.'}:null}
const notizOk=n=>n&&typeof n=='object'&&!Array.isArray(n)&&Object.entries(n).every(([k,v])=>PLAN[k]&&typeof v=='string'&&v.length<=300);
export function einlesen(t){const n=JSON.parse(t);if(n?.v!=1||!Array.isArray(n.sitzungen)||!n.sitzungen.every(s=>/^\d{4}-\d\d-\d\d$/.test(s.tag)&&s.ueb&&typeof s.ueb=='object'))throw 0;d={v:1,sitzungen:n.sitzungen,laufend:null,...(figurOk(n.figur)?{figur:n.figur}:{}),...(zielOk(n.zielform)?{zielform:n.zielform}:{}),...(kiloOk(n.kilo)?{kilo:n.kilo}:{}),...(typeof n.essen=='string'?{essen:n.essen.slice(0,3000)}:{}),...(n.essenFest!=null?{essenFest:n.essenFest?1:0}:{}),...(cmOk(n.cm)?{cm:n.cm}:{}),...(notizOk(n.notiz)?{notiz:n.notiz}:{}),...(Array.isArray(n.leicht)&&n.leicht.every(x=>/^\d{4}-\d\d-\d\d$/.test(x))?{leicht:n.leicht}:{}),...(ohneOk(n.ohne)?{ohne:{von:n.ohne.von,bis:n.ohne.bis}}:{}),...(n.tausch&&typeof n.tausch=='object'?{tausch:Object.fromEntries(Object.keys(n.tausch).filter(t=>/^\d{4}-\d\d-\d\d$/.test(t)).map(t=>[t,1]))}:{}),...(n.rat&&typeof n.rat=='object'?{rat:ratOk(n.rat)}:{}),gesichert:tag()};sichern();ratStellen(rat())}
// Koerperform der 3D-Figur: je Gruppe 0..100 und Koerperfett in Prozent, mit Verlauf je Tag
const zahl=x=>typeof x=='number'&&x>=0&&x<=100;
const figurOk=f=>f&&Array.isArray(f)&&f.every(e=>/^\d{4}-\d\d-\d\d$/.test(e.tag)&&e.w&&typeof e.w=='object'&&Object.values(e.w).every(zahl));
export const figurVerlauf=()=>d.figur||START.figur||[];
export const figur=()=>figurVerlauf().at(-1)?.w||null;
// Zielform: null heisst bewusst keine
export const ziel=()=>(d.zielform===undefined?START.ziel:d.zielform)||null;
const zielOk=z=>z&&typeof z=='object'&&z.w&&typeof z.w=='object'&&Object.values(z.w).every(zahl);
// Essen grob in eigenen Worten, Gewicht freiwillig. Bleibt auf diesem Geraet.
const kiloOk=k=>Array.isArray(k)&&k.every(e=>/^\d{4}-\d\d-\d\d$/.test(e.tag)&&typeof e.kg=='number'&&e.kg>=30&&e.kg<=250);
const cmOk=x=>typeof x=='number'&&x>=120&&x<=230;
export const essen=()=>d.essen??START.essen??'',cm=()=>d.cm||START.cm||null,kilos=()=>d.kilo||(START.kg?[{tag:START.tag,kg:START.kg}]:[]);
// Wer sein Essen nicht aendern will, bekommt nur gesagt, was es ausmacht
export const fest=()=>!!(d.essenFest??START.fest);
export function festSetzen(x){d.essenFest=x?1:0;sichern()}
// Sicherung samt Startwerten, damit beim Umzug nichts fehlt
export const sicherung=()=>JSON.stringify({...d,...(essen()?{essen:essen()}:{}),...(fest()?{essenFest:1}:{}),...(cm()?{cm:cm()}:{}),...(kilos().length?{kilo:kilos()}:{}),...(figurVerlauf().length?{figur:figurVerlauf()}:{}),...(ziel()?{zielform:ziel()}:{})});
export function cmSetzen(x){if(cmOk(x))d.cm=x;sichern()}
export function essenSetzen(t){d.essen=t.trim().slice(0,3000);sichern()}
export function kiloSetzen(kg,t=tag()){const v=kilos().filter(e=>e.tag!=t);d.kilo=(kg==null?v:[...v,{tag:t,kg}]).sort((a,b)=>a.tag<b.tag?-1:1);sichern()}
// Verlauf der letzten Wochen: Steigung in Prozent pro Woche, erst ab zwei Wochen Abstand aussagekraeftig
export function kiloTrend(k=kilos()){const l=k.at(-1);if(!l)return null;const T=e=>(new Date(e.tag)-new Date(l.tag))/6048e5,v=k.filter(e=>T(e)>=-6);if(v.length<2||T(v[0])>-2)return null;
  const n=v.length,mx=v.reduce((a,e)=>a+T(e),0)/n,my=v.reduce((a,e)=>a+e.kg,0)/n,s=v.reduce((a,e)=>a+(T(e)-mx)*(e.kg-my),0)/v.reduce((a,e)=>a+(T(e)-mx)**2,0);return{proWoche:s/my*100,kg:s,wochen:Math.round(-T(v[0]))}}
export function figurSetzen(w,t=tag(),q='hand'){const v=figurVerlauf().filter(e=>e.tag!=t);d.figur=w?[...v,{tag:t,w:{...w},q}].sort((a,b)=>a.tag<b.tag?-1:1):[];sichern()}
