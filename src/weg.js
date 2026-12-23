// Motivation vor dem Training: Fragen und echte Zahlen, nichts Erfundenes.
import {PLAN} from './plan.js';
import * as D from './speicher.js';
import {frage,zitat} from './fragen.js';
const abstand=(a,b)=>Math.round((D.ausTag(b)-D.ausTag(a))/864e5),de=(x,n=0)=>x.toLocaleString('de-DE',{minimumFractionDigits:n,maximumFractionDigits:n});
const MARKEN=[10,25,50,75,100,150,200,250,300,400,500];
export const seit=t=>D.ausTag(t).toLocaleDateString('de-DE',{day:'numeric',month:'long',...(t.slice(0,4)==D.tag().slice(0,4)?{}:{year:'numeric'})});
// Bewegtes Gewicht: Platte zaehlt 5 kg, je Seite zaehlt doppelt
export const bewegt=ueb=>Object.entries(ueb).reduce((a,[id,s])=>{const p=PLAN[id],f=(p?.art=='platte'?5:p?.art=='kg'?1:0)*(p?.zusatz=='je Seite'?2:1);return a+s.reduce((q,x)=>q+x[0]*x[1]*f,0)},0);
// Leistung eines Satzes als eine Zahl: Gewicht und Wiederholungen (Epley), sonst Wiederholungen oder Sekunden
export const wert=(p,s)=>s.reduce((a,x)=>a+(p.art=='platte'||p.art=='kg'?x[0]*(1+x[1]/30):p.extra?x[1]*(1+x[0]/20):x[1]),0)/s.length;
export const masse=kg=>kg<1000?`${de(Math.round(kg/10)*10)} kg`:`${de(kg/1000,kg<1e5?1:0)} Tonnen`;
// Vom Anfang bis heute je Uebung: erst Gewicht, sonst Wiederholungen
export function verbessert(id){const p=PLAN[id],v=D.verlauf(id);if(!v.length||p.art=='lauf')return null;const a=p.stand,b=v.at(-1).s,m=x=>x.reduce((q,y)=>q+y[1],0)/x.length;
  if(b[0][0]>a[0][0])return{id,von:D.gewicht(p,a[0][0])||'ohne Gewicht',auf:D.gewicht(p,b[0][0]),z:(b[0][0]-a[0][0])/Math.max(1,a[0][0])};
  if(b[0][0]==a[0][0]&&m(b)>m(a)+.2)return{id,von:D.kurz(p,a),auf:D.kurz(p,b),z:(m(b)-m(a))/m(a)/2};return null}
// Ein Satz fuer die Startseite: eine Frage als Text oder ein Zitat als [Text, Name]. Koerperwerte stehen dort nie: im Studio schaut mal jemand mit.
export function moment(plan,{fertig=false,wochen=0,min=45,h=new Date(),ohne=false}={}){const S=D.daten().sitzungen,heut=D.tag(),n=S.length;if(fertig)return'';
  if(!plan){const mo=D.tag(D.montag()),wo=S.filter(s=>s.tag>=mo),k=wo.reduce((a,s)=>a+bewegt(s.ueb),0);return wo.length?`Diese Woche: ${wo.length} ${wo.length==1?'Einheit':'Einheiten'}${k?`, ${masse(k)} bewegt`:''}.`:''}
  const allgemein=()=>frage({h,min,ohne,lauf:PLAN[plan.ueb[0]].art=='lauf',kraft:plan.ueb.some(i=>PLAN[i].art=='platte')});if(!n)return zitat(h)||allgemein();
  const m=MARKEN.indexOf(n+1);if(m>=0)return`Das wird deine ${n+1}. Einheit. ${MARKEN[m+1]?`Machst du die ${MARKEN[m+1]} auch voll?`:'Wie weit gehst du noch?'}`;
  const z=zitat(h);if(z)return z;
  const pause=abstand(S.reduce((a,s)=>s.tag>a?s.tag:a,''),heut);if(pause>=6)return`${pause} Tage Pause. Die kurze Version bringt dich wieder rein. Gehst du heute?`;
  // Im Wechsel eine Frage aus den eigenen Werten und eine allgemeine
  const satz=[],kg=S.reduce((a,s)=>a+bewegt(s.ueb),0),erst=S.reduce((a,s)=>s.tag<a?s.tag:a,heut),d=abstand('2026-01-01',heut);
  for(const id of plan.ueb){const v=verbessert(id);if(v&&satz.length<3)satz.push(`${PLAN[id].name}: am Anfang ${v.von}, jetzt ${v.auf}. Wo stehst du in drei Monaten?`)}
  const id=plan.ueb.find(i=>PLAN[i].art!='lauf'),l=D.verlauf(id).at(-1);if(l&&!D.schritt(id))satz.push(`Letztes Mal ${PLAN[id].name}: ${D.kurz(PLAN[id],l.s)}. Schaffst du heute eine mehr?`);
  if(kg>2e4)satz.push(`${masse(kg)} hast du seit dem ${seit(erst)} bewegt. Wie viele legst du heute drauf?`);if(wochen>1)satz.push(`${wochen} Wochen in Folge dabei. Lässt du das jetzt reißen?`);
  return satz.length&&d>>1&1?satz[(d>>2)%satz.length]:allgemein()}
// Volle Wochen am Stueck bis letzte Woche. Ab sechs lohnt sich eine leichtere, angeboten wird sie nur am Wochenanfang.
export function leichtDran(){const z={},o=new Set();for(const s of D.daten().sitzungen){const w=D.tag(D.montag(D.ausTag(s.tag)));(z[w]??=new Set()).add(s.tag);if(s.ohne)o.add(w)}const m=D.montag();if((z[D.tag(m)]?.size||0)>1)return 0;let n=0;for(;;){m.setDate(m.getDate()-7);if((z[D.tag(m)]?.size||0)<4||D.leicht(m)||o.has(D.tag(m)))break;n++}return n>=6?n:0}
// Nach dem Training: was heute passiert ist
export function bilanz(s){const S=D.daten().sitzungen,n=S.length,kg=bewegt(s.ueb),r=[];if(kg)r.push(`${masse(kg)} bewegt.`);if(n==1)r.push('Der Anfang ist gemacht.');else if(MARKEN.includes(n))r.push(`Das war deine ${n}. Einheit.`);if(s.kurz)r.push('Die kurze Version zählt genauso.');return r.join(' ')}
// Vergleich eines Satzes mit dem gleichen Satz vom letzten Mal
export function mehr(id,k,g,w){const a=D.verlauf(id).at(-1)?.s[k]||PLAN[id].stand?.[k];if(!a)return null;if(g>a[0])return{kurz:'↑',lang:'mehr Gewicht als letztes Mal'};if(g==a[0]&&w>a[1])return{kurz:`+${w-a[1]}`,lang:`${w-a[1]} mehr als letztes Mal`};return null}
// Figur vom Anfang gegen heute, groesste Veraenderungen zuerst. Auch Rueckschritte stehen da.
export function koerperWeg(a,b,namen){const r=Object.keys(namen).filter(k=>a[k]!=null&&b[k]!=null).map(k=>[k,b[k]-a[k]]).filter(x=>Math.abs(x[1])>=(x[0]=='kfa'?.5:2)).sort((x,y)=>Math.abs(y[1])*(y[0]=='kfa'?4:1)-Math.abs(x[1])*(x[0]=='kfa'?4:1)).slice(0,3);
  return r.map(([k,d])=>`${namen[k]} ${d>0?'+':'−'}${de(Math.abs(d),k=='kfa'?1:0)}${k=='kfa'?' %':''}`).join(' · ')}
// Wohin geht das Koerpergewicht, und passt das zum Muskelaufbau? Wer sein Essen nicht aendern will, bekommt keinen Rat dazu.
export function kiloSatz(D,kfa){const t=D.kiloTrend(),fest=D.fest();if(!t)return'';const e=x=>Math.abs(x).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1}),p=t.proWoche;
  if(p<-1)return`Du nimmst gerade schnell ab, etwa ${e(t.kg)} kg pro Woche. ${fest?'Das bremst den Muskelaufbau deutlich.':'Iss etwas mehr, sonst gehen auch Muskeln verloren.'}`;
  if(p<-.15)return`Du nimmst langsam ab, etwa ${e(t.kg)} kg pro Woche. ${fest?'Muskeln wachsen so langsamer.':'Für mehr Muskeln sollte dein Gewicht gleich bleiben oder leicht steigen.'}`;
  if(p<=.15)return'Dein Gewicht bleibt gleich. Gerade nach einer Trainingspause baust du auch so Muskeln auf.';
  if(p<=.5||kfa<=10)return`Du nimmst langsam zu, etwa ${e(t.kg)} kg pro Woche. Das passt zum Muskelaufbau.`;
  return`Dein Gewicht steigt recht schnell, etwa ${e(t.kg)} kg pro Woche. Ein Teil davon wird Fett sein.${fest?'':' Schau, was du nebenbei isst und trinkst.'}`}
