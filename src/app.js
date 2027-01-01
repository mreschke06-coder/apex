import {Buehne,NAMEN,UEB,STANDARD} from './buehne.js';
import {PLAN,TAGE,OHNE,RAT,TAGNAME,tagPlan,kurzPlan} from './plan.js';
import * as W from './weg.js';
import * as D from './speicher.js';
import {koerperSeite} from './koerper.js';
import {unterwegs} from './unterwegs.js';
import {tagebuch,wochenSaetze,wochenPlan,farbkarte} from './tagebuch.js';
const $=(s,e=document)=>e.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mm=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const I={vor:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.500l6.500 6.500L9 18.500" class="l"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 4.6v14.8c0 .9 1 1.4 1.7.9l11-7.4c.6-.4.6-1.4 0-1.8l-11-7.4C8 3.200 7 3.700 7 4.600z"/></svg>',zu:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" class="l"/></svg>',ok:'<svg viewBox="0 0 24 24"><path d="M5 12.500l4.600 4.600L19 7.500" class="l"/></svg>',minus:'<svg viewBox="0 0 24 24"><path d="M6 12h12" class="l"/></svg>',plus:'<svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12" class="l"/></svg>',hoch:'<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.500L12 5.500l6 6" class="l"/></svg>'};
const heuteTag=()=>new Date().getDay();
let wahl=null,wo=0; // anderer Tag, in welcher Woche (0 = diese)
const jetztTag=()=>wahl??heuteTag();
const ohne=t=>D.ohne(tagDerWoche(t)),plan=t=>tagPlan(t,ohne(t),D.tausch(tagDerWoche(t)));
// Das naechste Training ab morgen: Plan, ohne Studio?, Wochentag, wie viele Tage bis dahin
const naechstes=()=>{const d=new Date();for(let n=1;;n++){d.setDate(d.getDate()+1);const o=D.ohne(D.tag(d)),p=tagPlan(d.getDay(),o,D.tausch(D.tag(d)));if(p)return[p,o,d.getDay(),n]}};
const dannText=()=>{const[m,o,w,n]=naechstes();return`${n>1?TAGNAME[w]:'Morgen'}: ${m.typ}${o?'':`, ${m.info}`}.`};
const dauer=(t,u=plan(t).ueb)=>{const mo=D.ausTag(tagDerWoche(1));return Math.round(u.reduce((s,id)=>{const p=PLAN[id];if(p.art=='lauf')return s+p.minuten*60;const w=satzZeit(p);return s+D.saetze(id,mo)*(w+p.pause)+50},0)/300)*5};

/* ---------- Buehne ---------- */
const canvas=$('#buehne'),lay=$('#linien'),halter=$('#halter');let B,bereit;
// Stellt das Geraet gerade kein 3D bereit, laeuft alles andere normal weiter: Bilder statt Animation
try{B=new Buehne(canvas,'modell/')}catch(e){const nix=()=>{};B={koerper(k){this.form={...STANDARD,...k}},lade:()=>Promise.reject(e)};for(const k of['griff','groesse','los','halt','zeige','karte','ansichtZurueck'])B[k]=nix}
B.lay=lay;B.ruhig=ruhig;B.form={...STANDARD,...D.figur()};
bereit=B.lade();
let figurAn=false;
function groesse(){const r=halter.getBoundingClientRect();if(!r.width)return;canvas.style.width=r.width+'px';canvas.style.height=r.height+'px';const T=!!lauf||figurAn;B.kugel=T;B.griff();B.mitteX=!T&&r.width>r.height*1.3?-.17:0;B.zoom=T?1.12:1.05;let o=T?96:110,u=r.height*(T?.80:.60);B.frei=null;const m=halter.parentElement,kopf=m.querySelector('header'),blatt=m.querySelector('.blatt');if(T&&kopf&&blatt){const k=kopf.getBoundingClientRect(),y=blatt.getBoundingClientRect().top-r.top;o=k.bottom-r.top+8;const e=y>r.height*.4?Math.min(y,r.height)-(lauf?14:26):r.height*.94;B.frei=[o,e];u=Math.min(u,e-6)}B.rand={oben:o,unten:u};B.groesse(r.width,r.height,figurAn?.01:T?.045:.075)}
addEventListener('resize',groesse);
// Schiebt sich der Stein unter die Uhr des iPhones, kommt die dunkle Leiste darueber
addEventListener('scroll',()=>{const b=[$('.bogen'),$('.blatt')].find(e=>e.offsetParent);document.body.classList.toggle('oben',!!b&&b.getBoundingClientRect().top<=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))},{passive:true});
B.ansicht=an=>{$('#ansicht').hidden=!an;if(an)gesteWeg()};$('#ansicht').onclick=()=>B.ansichtZurueck();
// Kurzer Hinweis, bis die Figur einmal gedreht oder gezoomt wurde
function geste(){let n=3;try{n=+localStorage.getItem('stetig-kugel')||0}catch{}if(n>2)return;const g=$('#geste');g.hidden=false;setTimeout(()=>g.hidden=true,5600);try{localStorage.setItem('stetig-kugel',n+1)}catch{}}
function gesteWeg(){$('#geste').hidden=true;try{localStorage.setItem('stetig-kugel',9)}catch{}}
setInterval(()=>{if(!B.fps||document.hidden)return;const e=$('#takt');e.hidden=false;e.textContent=`3D läuft gerade mit ${Math.round(B.fps)} Bildern pro Sekunde`+(B.fps>24&&B.fps<36?'. Ist der Stromsparmodus an? Er begrenzt auf 30.':'.')},2000);
function zeige(id){document.documentElement.style.setProperty('--vorab',`url(bilder/${id}.webp)`);bereit.then(()=>{const p=PLAN[id];groesse();B.zoom*={curls:1.14,curls37:1.14,hammercurls:1.14,laufen:1.2,intervalle:1.2,...(lauf?{}:{deadbug:1.05})}[id]||1;B.linienAn=!!lauf;B.zeige(id,{tempo:p.tempo||[2,1,3],platte:p.art=='platte'?Math.round(D.letzter(id)[0][0]):undefined,dauer:ruhig?0:2600});B.los();document.body.classList.add('da')})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)B.halt();else{B.los();wach();if(B.verloren)setTimeout(retten,4000)}});
canvas.addEventListener('webglcontextlost',()=>setTimeout(retten,6000));
// Kommt die Grafik nicht von selbst zurueck, einmal neu laden. Ein laufendes Training geht danach weiter.
function retten(){if(!B.verloren||document.hidden)return;try{const k='apex.neu';if(Date.now()-(+sessionStorage.getItem(k)||0)<12e4)return;sessionStorage.setItem(k,Date.now());location.reload()}catch{}}

/* ---------- Start ---------- */
let lauf=null,reihe=null,stehtAm; // lauf = laufendes Training, stehtAm = Tag, an dem die Startseite aufgebaut wurde
const heim=()=>{wahl=null;wo=0;start()},ruht=()=>!lauf&&!$('#start').hidden&&!$('#start details[open]')&&$('#tb').hidden;
// Lag die App ueber Nacht offen, zeigt sie sonst noch gestern
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&stehtAm!=D.tag()&&ruht())heim()});
function start(){
  if(D.daten().laufend&&Date.now()-zuletzt(D.daten().laufend)>5*36e5)offenSichern();const t=jetztTag();stehtAm=D.tag();D.laufStellen(tagDerWoche(t,Math.min(wo,1)));const p=plan(t),off=D.daten().laufend,[mp,mo0,mw,mn]=naechstes();$('#start').hidden=false;$('#training').hidden=true;$('#figur').hidden=$('#muskeln').hidden=true;figurAn=false;$('#fertig').hidden=true;$('#start .held').prepend(halter);lauf=null;document.body.className=document.body.className.replace(/\btrain\b/,'');wachAus();
  const erledigt=p&&D.daten().sitzungen.some(s=>s.tag==tagDerWoche(t)&&s.wt==t);
  $('#wann').textContent=(wo?`${TAGNAME[t]}, ${datum(tagDerWoche(t))}`:t==heuteTag()?`Heute, ${TAGNAME[t]}`:TAGNAME[t])+(erledigt?' · geschafft':'');
  if(p){$('#titel').textContent=p.typ;$('#info').textContent=`${p.info}\n${p.ueb.length>1?`${p.ueb.length} Übungen · `:''}ca. ${dauer(t)} Min${ohne(t)?' · ohne Studio':D.leicht(D.ausTag(tagDerWoche(1)))?' · leichte Woche':''}`}
  else{$('#titel').textContent=t==heuteTag()?'Heute frei':'Frei';$('#info').textContent=`${ohne(t)?'Lust auf mehr? Eine Stunde spazieren ist ideal.':'Erholung gehört dazu.'} ${dannText()}`}
  const k=$('#los');k.hidden=!p||wo>0;const mitten=!!(off&&off.wt==t&&off.tag==tagDerWoche(t)&&!!off.ohne==ohne(t)),fertig=erledigt&&!mitten;k.innerHTML=mitten?I.play+'Weiter trainieren':fertig?'Muskeln dieser Woche':I.play+'Training starten';k.onclick=()=>fertig?TB.woche():training(t,0);
  const kz=$('#kurz');kz.hidden=mitten||!p&&!D.daten().sitzungen.length;kz.textContent=!p?'Muskeln dieser Woche ansehen':fertig?'Noch einmal trainieren':`${ohne(t)&&PLAN[p.ueb[0]].art=='lauf'?'Kein Laufwetter? Core':'Wenig Zeit oder Lust? Kurz'} in ${dauer(t,kurzPlan(t,ohne(t)))} Min`;kz.onclick=()=>!p?TB.woche():training(t,0,fertig?0:1);if(wo){kz.hidden=false;kz.textContent='Zurück zu heute';kz.onclick=heim}
  {const e=$('#art'),r=p?.ueb.find(i=>PLAN[i].art=='lauf');e.hidden=!r||wo>0||mitten||erledigt;if(!e.hidden)artWahl(e,r,()=>{D.tauschen(tagDerWoche(t));start()})}
  const mo=wo?null:W.moment(p,{fertig:erledigt||t!=heuteTag(),wochen:wochen(),min:p?dauer(t):0,ohne:ohne(t)});{const e=$('#moment');e.hidden=!mo;if(Array.isArray(mo)){const q=document.createElement('span'),w=document.createElement('small');q.lang='en';q.textContent=mo[1]?`„${mo[0]}“`:mo[0];w.textContent=mo[1]||'';e.replaceChildren(...mo[1]?[q,w]:[q])}else e.textContent=mo}
  const ids=(p||mp).ueb;$('#ueb-titel').textContent=p?'Übungen':mn>1?TAGNAME[mw]:'Morgen';
  $('#regal').innerHTML=ids.map((id,i)=>{const q=PLAN[id];return`<button class="karte" data-i="${i}"><span class="bild"><img src="bilder/${id}.webp" alt="" loading="lazy" width="640" height="400"></span><b>${esc(q.name)}</b><small>${esc(q.kurz||zeile(id))}</small></button>`}).join('');
  $('#regal').onclick=e=>{const b=e.target.closest('.karte');if(b&&wo){zeige(ids[+b.dataset.i]);scrollTo({top:0,behavior:ruhig?'auto':'smooth'})}else if(b){if(D.daten().laufend)D.daten().laufend.kurz=0;p?training(t,+b.dataset.i):training(mw,+b.dataset.i,0,mo0,vorziehTag(mw,mo0,mn))}};
  woche();schritte();stand();sicherungStand();ohneStand();KS.karte();
  // Am freien Tag steht die Figur da und zeigt, was diese Woche trainiert wurde
  if(!p&&D.daten().sitzungen.length)wocheHeld();else zeige((p?ohne(t):mo0)?ids[0]:ids.find(i=>PLAN[i].art!='lauf')||ids[0]);scrollTo(0,0)}
// An freien Tagen vorziehen: zaehlt fuer den geplanten Tag dieser Woche. Liegt er erst in der naechsten, wird ein verpasster Montag nachgeholt, sonst gilt heute.
const vorziehTag=(w,o,n)=>{const h=heuteTag()||7,x=tagDerWoche(w);return h+n<7||!o&&w==1&&!D.daten().sitzungen.some(s=>s.tag==x)?x:D.tag()};
function wocheHeld(){bereit.then(()=>{groesse();B.linienAn=false;B.zeige('stand',{dauer:ruhig?0:2600});B.karte({karte:farbkarte(wochenSaetze(D)),von:[150,6,2.7],bis:[196,7,2.35],ziel:[0,1.27,0],dauer:ruhig?0:2600});B.los();document.body.classList.add('da')})}
const zeile=id=>{const p=PLAN[id],s=D.letzter(id);if(p.art=='lauf')return D.kurz(p,s);const g=D.gewicht(p,[...new Set(s.map(x=>x[0]))].join(' / '));return[D.kurz(p,s),g].filter(Boolean).join(' · ')};
const tagDerWoche=(t,w=wo)=>{const m=D.montag();m.setDate(m.getDate()+(t+6)%7+7*w);return D.tag(m)};
const datum=t=>D.ausTag(t).toLocaleDateString('de-DE',{day:'numeric',month:'long'});
// Wochenbalken zum Wischen, je Woche eine Seite: zurueck bis zum ersten Eintrag, ein halbes Jahr voraus
let sicht=0; // Woche, die gerade im Balken zu sehen ist
function woche(zeig=wo){const h=heuteTag(),S=D.daten().sitzungen,E=$('#woche'),zur=S.length?Math.max(0,Math.round((D.montag()-D.montag(D.ausTag(S[0].tag)))/6048e5)):0;
  const feld=(k,t)=>{const d=tagDerWoche(t,k),p=tagPlan(t,D.ohne(d),D.tausch(d)),e=S.find(s=>s.tag==d&&(s.wt==t||!p)),heut=!k&&t==h,typ=(e?tagPlan(e.wt,e.ohne,D.tausch(d)):p)?.typ;return`<button class="tag${e?' ok':''}${heut?' heute':''}${k==wo&&t==jetztTag()?' an':''}${p||e?'':' frei'}"${heut||e||p&&k>=0?'':' disabled'} data-t="${t}" aria-label="${TAGNAME[t]}, ${datum(d)}, ${esc(typ||'frei')}${e?', erledigt':''}"><i></i><span>${TAGNAME[t].slice(0,2)}</span><time datetime="${d}">${+d.slice(8)}.${+d.slice(5,7)}.</time><em>${esc((typ||'Frei').replace(/ \+ .*/,''))}</em></button>`};
  E.innerHTML=Array.from({length:zur+27},(_,i)=>`<div data-k="${i-zur}">${[1,2,3,4,5,6,0].map(t=>feld(i-zur,t)).join('')}</div>`).join('');
  const kopf=k=>{sicht=k;[...E.children].forEach((x,i)=>x.ariaHidden=i-zur!=k);const n=E.children[k+zur].querySelectorAll('.ok').length,soll=Math.max(n,wochenPlan(D,D.ausTag(tagDerWoche(1,k))).length),wf=k?0:wochen(),folge=wf>1?`${wf} Wochen in Folge dabei`:'';
    $('#woche-titel').textContent=!k?'Diese Woche':k==1?'Nächste Woche':k==-1?'Letzte Woche':k>0?`In ${k} Wochen`:`Vor ${-k} Wochen`;$('#woche-heute').hidden=!k&&!wo;
    $('#woche-info').textContent=k>0?`${soll} Trainings geplant`:n||k?`${n} von ${soll} geschafft${folge&&' · '+folge}`:folge||'Jedes Training legt eine Platte auf.'};
  zeig=Math.max(zeig,-zur);E.scrollLeft=(zeig+zur)*E.clientWidth;kopf(zeig);
  E.onscroll=()=>{const k=Math.round(E.scrollLeft/E.clientWidth)-zur;if(k!=sicht&&E.children[k+zur])kopf(k)};
  $('#woche-heute').onclick=()=>wo?heim():E.scrollTo({left:zur*E.clientWidth,behavior:ruhig?'auto':'smooth'});
  E.onclick=e=>{const b=e.target.closest('.tag');if(!b)return;const k=+b.parentNode.dataset.k,t=+b.dataset.t;if(k<0){const d=tagDerWoche(t,k);return TB.eintrag(S.find(s=>s.tag==d))}wo=k;wahl=!k&&t==h?null:t;start()};
  {const w=wochenSaetze(D),f=w.g.filter(x=>x.ist>=x.soll*.9).length,N=S.length;$('#zur-woche small').textContent=f?`${f} von ${w.g.length} Muskelgruppen sind für diese Woche fertig`:w.g.some(x=>x.ist)?'Was schon dran war und was noch fehlt':'Füllt sich mit jedem Training';$('#zum-buch small').textContent=N?`${N} ${N==1?'Einheit':'Einheiten'}, zum Ansehen und Ändern`:'Noch leer';
    const g=D.kilos().at(-1),vor=g&&Math.round((D.ausTag(D.tag())-D.ausTag(g.tag))/864e5);$('#zur-waage small').textContent=!g?'Zeigt dir, ob du genug isst, um Muskeln aufzubauen':vor<1?'Heute eingetragen':vor==1?'Gestern eingetragen':`Zuletzt vor ${vor} Tagen`}}
// Eine Woche zaehlt ab 4 Einheiten, ohne Studio ab 2: ein verpasster Tag kostet nichts.
function wochen(){const z={},o=new Set();D.daten().sitzungen.forEach(s=>{const k=D.tag(D.montag(D.ausTag(s.tag)));(z[k]??=new Set()).add(s.tag);if(s.ohne)o.add(k)});const m=D.montag(),voll=k=>(z[k]?.size||0)>=(o.has(k)?2:4);let n=voll(D.tag(m))?1:0;for(;;){m.setDate(m.getDate()-7);if(voll(D.tag(m)))n++;else return n}}
function schritte(){const ids=[...new Set([...(plan(jetztTag())?.ueb||[]),...Object.values(D.ohne()?OHNE:TAGE).flatMap(t=>t.ueb)])],r=ids.map(id=>[id,D.schritt(id)]).filter(x=>x[1]),an=D.leicht(),n=an?0:W.leichtDran();$('#s-schritte').hidden=!r.length&&!an&&!n;
  const karte=an?['Leichte Woche läuft','Ein Satz weniger je Übung, gleiches Gewicht. Nächste Woche geht es normal weiter.','Ausschalten']:n?['Diese Woche leichter?',`${n} volle Wochen am Stück. Mit einem Satz weniger erholen sich Gelenke und Sehnen, das Gewicht bleibt gleich.`,'Einschalten']:null;
  $('#schritte').onclick=e=>{if(e.target.closest('#leicht')){D.leichtSetzen(!an);start()}};
  $('#schritte').innerHTML=(karte?`<div class="schritt leicht"><div><p>${karte[0]}</p><small>${esc(karte[1])}</small><button class="klein" id="leicht">${karte[2]}</button></div></div>`:'')+r.map(([id,s])=>`<div class="schritt"><img src="bilder/${id}.webp" alt="" loading="lazy" width="640" height="400"><div><b>${esc(PLAN[id].name)}</b><p>${esc(s.text)}</p><small>${esc(s.grund)}</small></div></div>`).join('')}
function stand(){const ids=[...new Set(Object.values(TAGE).flatMap(t=>t.ueb))].filter(i=>PLAN[i].art!='lauf'||D.verlauf(i).length).sort((a,b)=>(PLAN[a].art=='lauf')-(PLAN[b].art=='lauf'));
  $('#stand').innerHTML=ids.map(id=>{const p=PLAN[id],v=D.verlauf(id),w=p.art=='lauf'?v.filter(x=>x.s[0][2]).map(x=>x.s[0][2]/x.s[0][1]):[wert(p,p.stand),...v.map(x=>wert(p,x.s))];return`<li><button data-id="${id}"><span><b>${esc(p.name)}</b><small>${esc(zeile(id))}</small></span>${w.length>1?linie(w):''}${I.vor}</button></li>`}).join('');$('#stand').onclick=e=>{const b=e.target.closest('button');if(b)TB.verlauf(b.dataset.id)}}
const wert=W.wert;
function linie(w){const W=64,H=20,a=Math.min(...w),b=Math.max(...w),r=b-a||1,k=w.slice(-12);const q=k.map((v,i)=>[2+i*(W-4)/(k.length-1),b==a?H/2:H-3-(v-a)/r*(H-6)]);return`<svg class="spur" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${q.map(x=>x.map(y=>y.toFixed(1)).join(' ')).join('L')}"/><circle cx="${q.at(-1)[0]}" cy="${q.at(-1)[1]}" r="2.400"/></svg>`}

/* ---------- Training ---------- */
function training(t,i,kurz=0,o=ohne(t),tg=tagDerWoche(t)){const d=D.daten();if(d.laufend&&(d.laufend.wt!=t||d.laufend.tag!=tg||!!d.laufend.ohne!=!!o))offenSichern();d.laufend||={wt:t,tag:tg,beginn:Date.now(),ueb:{},i,kurz,...(o?{ohne:1}:{})};lauf=d.laufend;D.laufStellen(tg);delete lauf.zu;lauf.i=i||naechste(lauf)||0;D.sichern();
  document.body.classList.add('train');$('#start').hidden=true;$('#training').hidden=false;$('#training').prepend(halter);scrollTo(0,0);ton(true);wach();uebung(lauf.i);geste()}
const liste=l=>l.kurz?kurzPlan(l.wt,l.ohne):tagPlan(l.wt,l.ohne,D.tausch(l.tag)).ueb,ids=()=>liste(lauf);
const zustand=id=>{const p=PLAN[id];if(!lauf.ueb[id]){const r=D.runter(id,lauf.tag);if(r)lauf.ueb[id]={s:Array.from({length:D.saetze(id)},(_,k)=>({g:r.g,w:p.folge?.[k]??r.w,ok:0})),a:0,hin:{text:r.text,grund:r.grund,alt:D.vorlage(id,D.saetze(id))}}}return lauf.ueb[id]??={s:D.vorlage(id,D.saetze(id)).map(x=>({g:x[0],w:x[1],ok:0})),a:0,runden:p.runden}};
const komplett=id=>{const z=lauf.ueb[id];return!!z&&(PLAN[id].art=='lauf'?!!z.ok:z.s.every(x=>x.ok))};
const naechste=l=>{const u=liste(l),k=u.findIndex(id=>{const z=l.ueb[id];return!z||(PLAN[id].art=='lauf'?!z.ok:!z.s.every(x=>x.ok))});return k<0?0:k};
function uebung(i){lauf.i=i;const id=ids()[i],p=PLAN[id];if(p.art!='lauf'||!lauf.uhr)timerAus();if(p.art!='lauf')zustand(id);else lauf.ueb[id]??={runden:p.runden};D.sichern();zeige(id);
  $('#seg').innerHTML=ids().map((x,k)=>`<button data-i="${k}" class="${k==i?'an':''}${komplett(x)?' ok':''}" aria-label="${esc(PLAN[x].name)}"><i></i></button>`).join('');
  $('#seg').onclick=e=>{const b=e.target.closest('button');if(b)uebung(+b.dataset.i)};
  $('#u-name').textContent=p.name;$('#u-tipp').textContent=p.tipp||'';notiz();$('#u-verlauf').onclick=()=>TB.verlauf(id);
  $('#u-ziel').textContent=p.art=='lauf'?p.kurz:`${p.folge?p.folge.slice(0,zustand(id).s.length).join(' · '):`${zustand(id).s.length} × ${stufe(p,id)||(p.von==p.bis?p.bis:p.von+'–'+p.bis)}`}${p.art=='zeit'?' s':''}${p.zusatz?' '+p.zusatz:''} · ${p.pause<90?p.pause+' s':(p.pause%60?Math.floor(p.pause/60)+':'+String(p.pause%60).padStart(2,'0'):p.pause/60)+' Min'} Pause`;
  const T=p.tempo;$('#tempo').hidden=!T;if(T)$('#tempo').innerHTML=[p.weg,'Halten','Zurück'].map((n,k)=>`<span style="flex:${Math.max(T[k],.9)}"${T[k]?'':' class="null"'}><i></i>${n} ${T[k]} s</span>`).join('');
  rest();male()}
// Empfehlungen zur Uebung. Sie stehen nur da, bis der erste Satz abgehakt ist: danach soll sich die Liste nicht mehr aendern.
const begonnen=id=>{const z=lauf.ueb[id];return!!z&&!!(z.ok||z.an||z.vor||z.s?.some(s=>s.ok||s.halb))};
function raete(id){const an=D.rat(),frei=!begonnen(id),R=Object.entries(RAT),
    neu=frei?R.filter(([k,r])=>!an[k]&&r.bei==id&&D.verlauf(id).length>=(r.ab||0)&&!(r.abTag>lauf.tag)):[],alt=frei?R.filter(([k,r])=>an[k]&&(r.zurueck||r.bei)==id&&!Object.values(r.wird||{}).flat().some(begonnen)):[];
  // Nur neu malen, wenn sich etwas aendert, sonst klappt ein offener Hinweis beim Tippen auf Plus und Minus wieder zu
  const male=(E,h)=>{if(E.stand!==h)E.innerHTML=E.stand=h;E.onclick=setze},setze=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const r=RAT[k];fuehl();D.ratSetzen(k,!an[k]);D.laufStellen(lauf.tag);for(const x of[r.bei,...Object.keys(r.wird||{})])if(!begonnen(x))delete lauf.ueb[x];const j=ids().indexOf(id);uebung(j<0?Math.min(lauf.i,ids().length-1):j)};
  male($('#u-rat'),neu.map(([k,r])=>`<details><summary>Empfehlung: ${esc(r.text)}</summary><p>${esc(r.grund)}</p><button class="neben" data-k="${k}">Übernehmen</button></details>`).join(''));
  male($('#u-zurueck'),alt.map(([k,r])=>`<button class="textknopf" data-k="${k}">${esc(r.weg||'Empfehlung übernommen')}. <u>Rückgängig</u></button>`).join(''))}
let phAlt=-2;B.nach=()=>{if(!lauf)return;const p=PLAN[ids()[lauf.i]];if(p.tempo&&B.phase!=phAlt){phAlt=B.phase;[...$('#tempo').children].forEach((e,k)=>e.classList.toggle('an',k==phAlt))}};
const NAM={min:'Minuten',w:'Wert',g:'Gewicht',runden:'Runden',puls:'Puls',km:'Strecke'};
const st=(was,wert,einheit,min)=>`<div class="stepper" data-was="${was}"><button data-d="-1" aria-label="${NAM[was]} weniger"${wert<=min?' disabled':''}>${I.minus}</button><div><b>${wert}</b><small>${einheit}</small></div><button data-d="1" aria-label="${NAM[was]} mehr">${I.plus}</button></div>`;
// Stufen wie 3-7: halb = mit dem ersten Arm geschafft, ok = mit beiden
const arm1=(p,z)=>!!p.folge&&z.s.some(s=>!s.halb&&!s.ok);
function male(){const id=ids()[lauf.i],p=PLAN[id],F=$('#feld');raete(id);if(p.art=='lauf')return maleLauf(id,p,F);const z=zustand(id),a=z.a,x=z.s[a],fertig=komplett(id),v0=D.schritt(id)||D.einstieg(id),vs=v0?.runter?null:v0,hin=!fertig&&z.hin,frisch=z.s.every(s=>!s.ok&&!s.halb),eins=arm1(p,z),offen=z.s.filter(s=>!s.ok).length;
  {const e=$('#u-warm'),t=warm(id,z);e.textContent=t;e.hidden=!t;const b=$('#u-belegt'),n=folge(),f=frisch&&p.art!='zeit'&&p.art!='koerper'&&n!=lauf.i;b.hidden=!f;if(f){b.textContent=`Gerät besetzt? Erst ${PLAN[ids()[n]].name}`;b.onclick=()=>uebung(n)}}
  const passt=vs&&z.s.every((s,k)=>s.g==vs.g&&s.w==(p.folge?.[k]??vs.w));
  F.innerHTML=`${hin?`<button class="vorschlag runter" id="bleib"${hin.alt?'':' disabled'}>${I.hoch}<span><b>${esc(hin.text)}</b><small>${esc(hin.grund)}</small></span>${hin.alt?'<em>Rückgängig</em>':''}</button>`:vs?.halt&&frisch?`<button class="vorschlag runter" disabled><span><b>${esc(vs.text)}</b><small>${esc(vs.grund)}</small></span></button>`:vs&&frisch&&!passt?`<button class="vorschlag${vs.g<x.g?' runter':''}" id="nimm">${I.hoch}<span><b>${esc(vs.text)}</b><small>${esc(vs.grund)}</small></span><em>Übernehmen</em></button>`:''}
  <div class="saetze">${z.s.map((s,k)=>{const da=s.ok||eins&&s.halb,m=s.ok&&W.mehr(id,k,s.g,s.w);return`<button data-k="${k}" class="satz${k==a&&!fertig?' an':''}${da?' ok':''}" aria-label="Satz ${k+1}: ${s.w} ${p.art=='zeit'?'Sekunden':'Wiederholungen'}${da?', erledigt':''}${m?', '+m.lang:''}"><small>${p.folge&&da?'':`Satz ${k+1}`}${da?I.ok:''}</small><b>${s.w}${m?`<sup>${m.kurz}</sup>`:''}</b><em>${p.art=='zeit'?'Sekunden':esc(D.gewicht(p,s.g))||'Wdh.'}</em></button>`}).join('')}</div>
  <div class="stell">${st('w',x.w,p.art=='zeit'?'Sek.':'Wdh.',0)}${p.art=='platte'?st('g',x.g,`≈ ${x.g*5} kg`,1):p.art=='kg'?st('g',x.g,'kg',1):p.extra?st('g',x.g,x.g?'kg extra':'ohne Gewicht',0):''}</div>
  <div class="tun">${fertig?`<button class="haupt" id="weiter">${ids().every(komplett)?'Training abschließen':'Weiter: '+esc(PLAN[ids()[folge()]].name)}</button>`:p.art=='zeit'?`<button class="haupt" id="satz">${I.play}${uhr?.wechsel?'Seite 2':`Satz ${a+1}`} starten</button>`:`<button class="haupt" id="satz">${x.ok?'Änderung übernehmen':`${p.folge?`Arm ${eins?1:2}: `:''}Satz ${a+1} geschafft`}</button>`}
  ${!fertig&&offen>1?`<button class="neben" id="alle">${offen==z.s.length?'Alle':'Restliche'} ${offen} Sätze so geschafft</button>`:''}</div>`;
  F.onclick=e=>{const k=e.target.closest('.satz'),s=e.target.closest('.stepper button');
    if(k){z.a=+k.dataset.k;male()}
    else if(s){const w=s.parentNode.dataset.was,dd=+s.dataset.d*(p.art=='zeit'?5:1);const neu=Math.max(w=='g'&&!p.extra?1:0,x[w]+dd);
      // Gewicht gilt auch fuer die folgenden offenen Saetze
      if(w=='g')z.s.forEach((q,j)=>{if(j>=a&&!q.ok)q.g=neu});x[w]=neu;D.sichern();male();$(`.stepper[data-was=${w}] button[data-d="${s.dataset.d}"]`)?.focus({preventScroll:true})}
    else if(e.target.closest('#nimm')){z.s.forEach((q,k)=>{q.g=vs.g;q.w=p.folge?.[k]??vs.w});D.sichern();male()}
    else if(e.target.closest('#bleib')){if(z.hin?.alt){z.s.forEach((q,j)=>{if(!q.ok&&z.hin.alt[j]){q.g=z.hin.alt[j][0];q.w=z.hin.alt[j][1]}});z.hin=null;D.sichern();male()}}
    else if(e.target.closest('#alle')){z.s.forEach(q=>{if(!q.ok){q.ok=1;q.t=Date.now()}});z.a=z.s.length-1;D.sichern();timerAus();seg();male()}
    else if(e.target.closest('#weiter'))ids().every(komplett)?abschluss():uebung(folge());
    else if(e.target.closest('#satz')){ton(true);if(p.art=='zeit')uhr?.wechsel?$('#t-weg').click():halten(z,p,x.w);else geschafft(z,p)}}}
// Planke: ein Satz sind beide Seiten, dazwischen die normale Pause der Uebung
function halten(z,p,w){const ab=(name,dann,sagt)=>timer(w,name,dann,{halten:1,sagt}),fertig=()=>geschafft(z,p);if(p.zusatz!='je Seite')return ab('Halten',fertig);
  ab('Erste Seite',()=>{timer(p.pause,'Pause vor Seite 2',()=>{ab('Zweite Seite',fertig);male()},{halten:1,wechsel:1,sagt:['Zweite Seite',`${w} Sekunden halten`]});male()},['Erste Seite geschafft',`${p.pause} Sekunden Pause, dann die andere Seite.`])}
function notiz(){const t=D.notiz(ids()[lauf.i]),e=$('#u-notiz');e.hidden=!t;e.textContent=t}
// Aufwaermen steht nur vor dem ersten schweren Satz des Tages
function warm(id,z){const p=PLAN[id],g=z.s[0].g;if(p.art!='platte'||g<5||Object.values(lauf.ueb).some(x=>x.s?.some(s=>s.ok)))return'';return`Zum Aufwärmen: 10 × Platte ${Math.round(g*.5)}, 5 × Platte ${Math.round(g*.75)}`}
const folge=()=>{const n=ids().length;for(let k=1;k<=n;k++){const j=(lauf.i+k)%n;if(!komplett(ids()[j]))return j}return lauf.i};
const seg=()=>{[...$('#seg').children].forEach((b,k)=>b.classList.toggle('ok',komplett(ids()[k])));rest()};
// Wie lange es noch dauert, auf 5 Minuten gerundet
// Planke und Bauchuebungen steigern sich ueber den Plan hinaus: dann gilt, was zuletzt in jedem Satz geschafft wurde
const stufe=(p,id)=>{if(p.art!='zeit'&&p.art!='koerper'||!D.verlauf(id).length)return 0;const w=Math.min(...D.letzterVoll(id).map(x=>x[1]));return w>p.bis&&isFinite(w)?w:0};
const satzZeit=p=>{const T=p.tempo||[2,1,3];return p.art=='zeit'?p.zusatz=='je Seite'?p.bis*2+p.pause:p.bis:(p.folge?(p.von+p.bis)/2:p.bis)*(T[0]+T[1]+T[2]+.5)*(p.zusatz=='je Seite'?2:1)};
function rest(){const u=ids(),n=u.filter(id=>!komplett(id)).length,s=u.reduce((a,id)=>{const p=PLAN[id],z=lauf.ueb[id];if(komplett(id))return a;if(p.art=='lauf')return a+p.minuten*60-(z?.vor||0);const o=z?z.s.filter(x=>!x.ok).length:D.saetze(id);return a+o*(satzZeit(p)+p.pause)+(z?.s.some(x=>x.ok)?0:50)},0);$('#u-rest').textContent=n?`Übung ${lauf.i+1} von ${u.length} · noch ca. ${Math.max(5,Math.round(s/300)*5)} Min`:'Alles geschafft'}
function geschafft(z,p){fuehl();const x=z.s[z.a],war=x.ok;
  if(arm1(p,z)){x.halb=1;x.t=Date.now();const n=z.s.findIndex(s=>!s.halb&&!s.ok);z.a=Math.max(0,n);D.sichern();male();return timer(p.pause,n<0?'Gleich Arm 2':'Pause',null)}
  x.ok=1;x.t=Date.now();const n=z.s.findIndex(s=>!s.ok);if(n>=0)z.a=n;let mehr=0;
  if(!war){z.hin=null;const l=n>=0&&z.s[n].g>=x.g?D.leichter(p,x.g,x.w):null;if(l){if(l.pause){mehr=l.pause;z.hin={text:l.text,grund:l.grund}}else{z.hin={text:l.text,grund:l.grund,alt:z.s.map(q=>[q.g,q.w])};z.s.forEach(q=>{if(!q.ok){q.g=l.g;q.w=l.w}})}}}
  D.sichern();seg();male();if(!war&&(n>=0||!ids().every(komplett)))timer((n>=0?p.pause:Math.min(p.pause,90))+mehr,'Pause',null)}

/* ---------- Timer: rechnet mit Uhrzeit, laeuft also auch im Hintergrund richtig weiter ---------- */
let uhr=null,tick=0,vorbei=0;
function timer(sek,name,dann,o={}){clearTimeout(vorbei);$('#timer').classList.remove('vorbei');$('#timer').setAttribute('role','timer');uhr={ende:Date.now()+sek*1000,ges:sek,name,dann,...o};$('#timer').hidden=false;$('.blatt').classList.add('pause');$('#timer').classList.toggle('halten',!!o.halten);clearInterval(tick);tick=setInterval(zeit,200);merken();zeit();if(!dann&&sek>19)uhrApp(sek)}
// Die Pause steht auch im laufenden Training, damit sie einen Neustart der App uebersteht
function merken(){if(!lauf)return;if(uhr&&!uhr.dann)lauf.pause={ende:uhr.ende,ges:uhr.ges};else delete lauf.pause;D.sichern()}
function timerAus(){const p=uhr;uhr=null;if(p)merken();clearInterval(tick);clearTimeout(vorbei);$('#timer').hidden=true;$('#timer').classList.remove('vorbei');$('.blatt').classList.remove('pause')}
function zeit(){if(!uhr)return;const r=Math.max(0,(uhr.ende-Date.now())/1000);$('#t-zeit').textContent=mm(Math.ceil(r));$('#t-name').textContent=uhr.name;$('#t-ring').style.strokeDashoffset=113.1*(1-r/uhr.ges);{const k=Math.ceil(r);if(k!=uhr.k){uhr.k=k;if(k&&k<4&&(uhr.ges>=20||uhr.halten)&&ac)klang(ac.currentTime,784,.22,.1)}}
  // Kommt Apex erst spaeter wieder nach vorn, reicht der Hinweis ohne Alarm
  if(r<=0){const d=uhr.dann,g=uhr.sagt||['Zeit geschafft','Kurz durchatmen.'],frisch=Date.now()-uhr.ende<5e3;timerAus();if(d){if(frisch)alarm(...g)}else pauseVorbei(frisch);d?.()}}
function pauseVorbei(frisch){if(!lauf)return;const id=ids()[lauf.i],z=lauf.ueb[id],n=komplett(id)?PLAN[ids()[folge()]].name:PLAN[id].art=='lauf'?PLAN[id].name:`Satz ${(z?.a??0)+1}`,e=$('#timer');$('#t-name').textContent='Pause vorbei';$('#t-zeit').textContent=n;$('#t-ring').style.strokeDashoffset=0;e.setAttribute('role','alert');e.classList.add('vorbei');e.hidden=false;$('.blatt').classList.add('pause');vorbei=setTimeout(timerAus,1e4);if(frisch)alarm('Pause vorbei',n.startsWith('Satz')?`${PLAN[id].name}, ${n}`:`Weiter mit ${n}`)}
$('#t-plus').onclick=()=>{if(uhr){uhr.ende+=30000;uhr.ges+=30;merken();zeit()}else timer(30,'Pause',null)};$('#t-weg').onclick=()=>{const u=uhr;timerAus();if(u?.wechsel)u.dann();else if(u?.halten)male()};

/* ---------- Laufen ---------- */
// Strecke, Karte und Ansagen stehen in unterwegs.js. laufRuf = was der laufende Lauf gerade kann.
let laufRuf=null;const WEG=unterwegs({D,fuehl,tonAn:()=>ton(true),toene:t=>ac&&t.forEach(([d,f])=>klang(ac.currentTime+.02+d,f,.6,.32)),ruhe(an){B.taschenmodus=an;an?B.halt():B.los()},neu:()=>lauf&&male(),zustand:()=>lauf.ueb[ids()[lauf.i]],zeit:()=>laufRuf.verg(),pause:()=>laufRuf.pause(),beenden:()=>laufRuf.ende(laufRuf.verg()),fertig:v=>laufRuf.ende(v),takt:()=>laufRuf.schau()});
// Bis zum Start frei waehlbar, gilt nur fuer diesen Tag
function artWahl(e,id,dann){e.innerHTML=['laufen','intervalle'].map(x=>`<button data-art="${x}" aria-pressed="${x==id}">${esc(PLAN[x].name)}</button>`).join('');e.onclick=v=>{const x=v.target.closest('button')?.dataset.art;if(!x||x==id)return;fuehl();dann(x)}}
function maleLauf(id,p,F){$('#u-warm').hidden=$('#u-belegt').hidden=true;const z=lauf.ueb[id]??={runden:p.runden},ph=p.phasen(z.runden),soll=ph[0][1],summe=()=>ph.reduce((a,x)=>a+x[1],0),neu=!z.an&&!z.vor;if(z.ein)ph[0][1]=z.ein;
  const verg=()=>(z.vor||0)+(z.an?(Date.now()-z.an)/1000:0);
  F.innerHTML=z.ok?`<p class="lauf-ok">${mm(z.sek||0)} Min eingetragen. ${z.weg&&z.km?'Den Puls zeigt deine Uhr.':'Puls und Strecke stehen auf deiner Uhr.'}</p><div class="stell">${st('min',Math.round((z.sek||60)/60),'Minuten',1)}</div><div class="stell">${st('puls',z.puls||'–','Ø Puls',60)}${st('km',z.km?z.km.toLocaleString('de-DE',{minimumFractionDigits:1}):'–','km',0)}</div><div id="l-weg"></div><div class="tun"><button class="haupt" id="weiter">${ids().every(komplett)?'Training abschließen':'Weiter: '+esc(PLAN[ids()[folge()]].name)}</button></div>`
  :`${neu?'<div class="wahl" id="l-art" role="group" aria-label="Art des Laufs"></div>':''}<div class="laufzeit"><small id="l-ph"></small><b id="l-zeit"></b><div class="balken">${ph.map(x=>`<i style="flex:${x[1]}" class="${/^(Schnell|Zügig)$/.test(x[0])?'s':''}"><u></u></i>`).join('')}</div><small id="l-rest"></small></div>
  ${p.runden&&neu?`<div class="stell">${st('runden',z.runden,'Runden',6)}</div>`:''}${neu?'<div id="l-weg"></div>':z.weg?'<button class="neben breit" id="lkarte">Karte zeigen</button>':''}<div class="tun"><button class="haupt" id="lstart">${z.an?'Pause':I.play+(z.vor?'Weiter':'Start')}</button><button class="neben" id="lfertig">${z.vor||z.an?'Lauf beenden':'Schon gelaufen, eintragen'}</button></div>`;
  let alt=-1;const schau=()=>{if(!lauf||ids()[lauf.i]!=id||z.ok||!$('#l-zeit'))return clearInterval(reihe);const v=verg(),mit=!!z.weg&&WEG.laeuft();if(mit&&!z.ein&&ph.length>2){ph[0][1]=WEG.einlaufen(v,soll);if(v>=ph[0][1])z.ein=ph[0][1]}const ges=summe();
    let s=v,k=0;while(k<ph.length-1&&s>=ph[k][1])s-=ph[k++][1];$('#l-ph').textContent=ph[k][0]+(ph[k][2]?` · ${ph[k][2]}`:id=='laufen'?k?' · Puls 165 bis 170':' · Puls 150 bis 160':'');$('#l-zeit').textContent=mm(Math.ceil(Math.max(0,ph[k][1]-s)));$('#l-rest').textContent=ph.length>1||v>1?`${mm(v)} von ${mm(ges)}`:'\u00a0';
    [...F.querySelectorAll('.balken u')].forEach((u,j)=>u.style.width=(j<k?100:j>k?0:Math.min(100,s/ph[k][1]*100))+'%');if(alt>=0&&k!=alt){if(!mit||WEG.phase(ph,k,v))piep(/^(Schnell|Zügig)$/.test(ph[k][0])?3:1);melde(ph[k][0],`${mm(ph[k][1])} Minuten`)}alt=k;
    // Mit Strecke ist der Lauf zu Ende, wenn man zu Hause ist, sonst nach der Zeit
    const nachZeit=!mit||WEG.takt(v,ph,k,s);if(v>=ges&&z.an&&nachZeit)ende(ges)};
  const ende=s=>{if(z.ok)return;z.sek=Math.round(s);z.ok=1;z.an=0;const km=WEG.schluss(s);if(km)z.km=km;D.sichern();alarm('Geschafft',p.name);seg();male()},pause=()=>{if(z.an){z.vor=verg();z.an=0;WEG.pause(true)}else{z.an=Date.now();if(!z.vor){if(!WEG.start(z))uhrApp(summe())}else if(z.weg){WEG.weiter(z);WEG.pause(false)}}D.sichern();male()};
  laufRuf={verg,ende,pause,schau};clearInterval(reihe);if(!z.ok){schau();reihe=setInterval(schau,250)}
  if(neu&&!z.ok)artWahl($('#l-art'),id,x=>{delete lauf.ueb[id];D.tauschen(lauf.tag);uebung(ids().indexOf(x))});
  if(neu&&!z.ok)WEG.vorher($('#l-weg'),id,Math.round(summe()/60),ph,z);else if(z.ok&&z.weg)WEG.nachher($('#l-weg'),z);else if(z.an&&z.weg&&!WEG.laeuft())WEG.weiter(z);
  F.onclick=e=>{const s=e.target.closest('.stepper button');if(s){const w=s.parentNode.dataset.was;const vor=D.verlauf(id).at(-1)?.s[0]||[];if(w=='min')z.sek=Math.max(60,Math.min(10800,(Math.round(z.sek/60)+ +s.dataset.d)*60));else if(w=='km')z.km=z.km?Math.round(Math.min(30,Math.max(.5,z.km+.1*s.dataset.d))*10)/10:vor[2]||6;else z[w]=w=='runden'?Math.min(10,Math.max(6,z[w]+ +s.dataset.d)):z[w]?Math.min(210,Math.max(60,z[w]+ +s.dataset.d)):vor[0]||140;D.sichern();male()}
    else if(e.target.closest('#lstart')){ton(true);pause()}else if(e.target.closest('#lkarte')){ton(true);WEG.weiter(z);if(!z.an)WEG.pause(true)}
    else if(e.target.closest('#lfertig'))ende(verg()>30?verg():summe());else if(e.target.closest('#weiter'))ids().every(komplett)?abschluss():uebung(folge())}}

/* ---------- Abschluss ---------- */
// Aus einem laufenden Training eine Einheit machen: nur was abgehakt ist, zaehlt
function einheitAus(l,ende){const U={},neu=[];
  for(const id of liste(l)){const p=PLAN[id],z=l.ueb[id];if(!z)continue;if(p.art=='lauf'){if(z.ok)U[id]=[[z.puls||0,z.sek,...(z.km?[z.km]:[])]];continue}const s=z.s.filter(x=>x.ok).map(x=>[x.g,x.w]);if(!s.length)continue;const alt=D.letzter(id),A=wert(p,alt),N=wert(p,s);
    if(s[0][0]>alt[0][0])neu.push([id,`${D.gewicht(p,alt[0][0])||'ohne Gewicht'} → ${D.gewicht(p,s[0][0])}`]);else if(N>A+.01)neu.push([id,`${D.kurz(p,alt)} → ${D.kurz(p,s)}`]);U[id]=s}
  return{U,neu,s:{tag:l.tag,wt:l.wt,beginn:l.beginn,ende,ueb:U,...(l.kurz?{kurz:1}:{}),...(l.ohne?{ohne:1}:{}),...(D.leicht(D.montag(D.ausTag(l.tag)))?{leicht:1}:{})}}}
const zuletzt=l=>Math.max(l.beginn,...Object.values(l.ueb).flatMap(z=>[z.an||0,...(z.s||[]).map(x=>x.t||0)]));
// Vergessen zu beenden: die geschafften Saetze landen trotzdem im Tagebuch
function offenSichern(){const d=D.daten(),l=d.laufend;if(!l)return;const{U,s}=einheitAus(l,zuletzt(l));d.laufend=null;if(Object.keys(U).length)D.eintragen(s);D.sichern()}
function abschluss(){WEG.aus();const l=lauf,d=D.daten(),ganz=liste(l).every(komplett);timerAus();const{U,neu,s:neuS}=einheitAus(l,Date.now());d.laufend=null;D.sichern();if(!Object.keys(U).length){clearInterval(reihe);return start()}D.eintragen(neuS);navigator.storage?.persist?.().catch(()=>{});
  const n=new Set(d.sitzungen.filter(s=>s.tag>=tagDerWoche(1,0)).map(s=>s.wt)).size;lauf=null;wachAus();B.halt();clearInterval(reihe);
  $('#training').hidden=true;$('#fertig').hidden=false;document.body.classList.remove('train');scrollTo(0,0);
  const N=Math.max(n,wochenPlan(D).length);$('#stapel').innerHTML=Array.from({length:N},(_,i)=>`<i class="${N-i<n?'da':N-i==n?'da neu':''}"></i>`).join('');
  $('#f-titel').textContent=`${tagPlan(l.wt,l.ohne,D.tausch(l.tag)).typ} ist drin.`;$('#f-text').textContent=`Einheit ${n} von ${N} diese Woche.`;$('#f-weg').textContent=W.bilanz(neuS);
  $('#f-neu').innerHTML=neu.map(([id,t])=>`<li><span>${esc(PLAN[id].name)}</span><b>${esc(t)}</b></li>`).join('');$('#f-neu').previousElementSibling.hidden=!neu.length;
  $('#f-morgen').textContent=dannText();
  // Zu frueh beendet? Ein Tipp holt das Training zurueck.
  const w=$('#f-doch');w.hidden=ganz;w.onclick=()=>{D.austragen(neuS);D.daten().laufend=l;training(l.wt,l.i,l.kurz,!!l.ohne,l.tag)}}
$('#f-ok').onclick=()=>heim();
$('#zu').onclick=()=>{timerAus();WEG.aus();clearInterval(reihe);const l=lauf;if(l&&!Object.keys(l.ueb).some(id=>l.ueb[id].ok||l.ueb[id].an||l.ueb[id].vor||l.ueb[id].s?.some(x=>x.ok))){D.daten().laufend=null;D.sichern()}else if(l){l.zu=1;D.sichern()}start()};
$('#beenden').onclick=()=>lauf&&abschluss();

/* ---------- Deine Figur (src/koerper.js) ---------- */
const KS=koerperSeite({B,D,ruhig,zumStart:()=>start(),zeigeFigur(){figurAn=true;$('#start').hidden=true;$('#figur').hidden=false;$('#figur').prepend(halter);scrollTo(0,0);geste();
  bereit.then(()=>{groesse();B.zoom=1.06;B.linienAn=false;B.zeige('stand',{dauer:ruhig?0:2200});B.los()})}});

const TB=tagebuch({B,D,ruhig,bereit,zurStart:()=>start(),neuMalen(){woche(sicht);schritte();stand();if(lauf)notiz();},zeige(){figurAn=true;bereit.then(()=>{groesse();B.zoom=1.06;B.linienAn=true;B.los()})}});
$('#zur-woche').onclick=()=>TB.woche();$('#zum-buch').onclick=()=>TB.buch();$('#zur-waage').onclick=()=>TB.waage();

/* ---------- Ton, Bildschirm wach halten, Sichern ---------- */
// 'ambient': der Timer-Ton mischt sich unter laufende Musik und haelt sie nie an
// Kurzes Tippgefuehl: Android ueber die Vibration, iPhone ueber den Schalter-Trick, sonst passiert nichts
function fuehl(){try{if(navigator.vibrate)return navigator.vibrate(12);const l=document.createElement('label'),i=document.createElement('input');l.style.display='none';i.type='checkbox';i.setAttribute('switch','');l.append(i);document.body.append(l);l.click();l.remove()}catch{}}
let ac;function ton(auf){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}try{ac??=new(window.AudioContext||window.webkitAudioContext)();if(auf)ac.resume()}catch{}}
// Glockenton mit Obertoenen, damit er auch ueber Musik zu hoeren ist
function klang(t,f,v,l){const g=ac.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+l);g.connect(ac.destination);for(const[m,a]of[[1,.68],[2,.24],[3,.08]]){const o=ac.createOscillator(),h=ac.createGain();h.gain.value=a;o.frequency.value=f*m;o.connect(h).connect(g);o.start(t);o.stop(t+l)}}
function piep(n){if(ac)for(let i=0;i<n;i++)klang(ac.currentTime+i*.22,880,.7,.2)}
/* ---------- Alarm: Ton, Leuchten, Mitteilung ---------- */
// Ein stummes iPhone spielt keine Toene von Web-Apps. Die Mitteilung vibriert auch dann, deshalb gibt es beide Wege.
const MIT='apex.mitteilung';let sw=null,mitUhr=0;
const kannMit=()=>!!sw&&'Notification'in window,mitWahl=v=>{try{if(v!=null)localStorage.setItem(MIT,v);return localStorage.getItem(MIT)=='1'}catch{return false}},mitAn=()=>kannMit()&&Notification.permission=='granted'&&mitWahl();
async function meldeWeg(){clearTimeout(mitUhr);if(!mitAn())return;try{for(const n of await sw.getNotifications({tag:'pause'}))n.close()}catch{}}
async function melde(t,b){if(!mitAn())return;await meldeWeg();try{await sw.showNotification(t,{body:b,tag:'pause',icon:'icon/180.png',vibrate:[250,120,250]});mitUhr=setTimeout(meldeWeg,1e4)}catch{}}
function alarm(t,b){if(ac){const t0=ac.currentTime+.02;[0,.16,.32,.95,1.11,1.27].forEach((x,i)=>klang(t0+x,i%3==2?1318.5:1046.5,.95,i%3==2?.7:.22))}try{navigator.vibrate?.([250,120,250])}catch{}
  const e=$('#alarm');e.className='';void e.offsetWidth;e.className='an';e.onanimationend=()=>{e.className=''};melde(t,b)}
function alarmStand(){const k=kannMit(),zu=k&&Notification.permission=='denied',an=mitAn();$('#a-stand').textContent=an?'Ton, Leuchten und Mitteilung':'Ton und Leuchten';$('#a-an').hidden=!k||zu;$('#a-an').textContent=an?'Mitteilung ausschalten':'Mitteilung einschalten';$('#a-info').textContent=zu?'Mitteilungen sind gesperrt. Erlaube sie in den iPhone-Einstellungen unter Mitteilungen, Apex.':''}
$('#a-an').onclick=async()=>{ton(true);if(mitAn())mitWahl(0);else{let p='denied';try{p=await Notification.requestPermission()}catch{}if(p=='granted'){mitWahl(1);alarm('Pause vorbei','So meldet sich Apex ab jetzt.')}}alarmStand()};
// Sperrbildschirm: das darf nur die Uhr-App. Ein Kurzbefehl, den man selbst anlegt, startet dort den Timer. Geht nur vom Home-Bildschirm eines iPhones aus.
const UHR='apex.uhr',uhrLink=s=>`shortcuts://run-shortcut?name=${encodeURIComponent('Apex Pause')}&input=text&text=${s}`;
function uhrStand(){let an=false;try{an=localStorage.getItem(UHR)=='1'}catch{}const da=navigator.standalone===true;$('#a-uhr').hidden=!da;$('#t-uhr').hidden=!(da&&an);$('#a-uhr-an').textContent=an?'Ausschalten':'Einschalten';return da&&an}
// Von selbst nur direkt nach einem Tippen: sonst laesst das iPhone keinen App-Wechsel zu, dann bleibt der Uhr-Knopf
function uhrApp(s){if(uhrStand()&&navigator.userActivation?.isActive)location.href=uhrLink(Math.round(s))}
$('#a-uhr-test').href=uhrLink(30);$('#a-uhr-an').onclick=()=>{try{localStorage.setItem(UHR,uhrStand()?0:1)}catch{}uhrStand()};uhrStand();
$('#t-uhr').onclick=e=>{if(uhr)e.currentTarget.href=uhrLink(Math.max(1,Math.ceil((uhr.ende-Date.now())/1000)));else e.preventDefault()};
$('#a-test').onclick=()=>{ton(true);alarm('Pause vorbei','Nur ein Test.')};alarmStand();
// Nach Anruf, Sperren oder App-Wechsel haelt das iPhone den Ton an
const tonWeiter=()=>{if(lauf&&ac&&ac.state!='running'&&!document.hidden)ac.resume().catch(()=>{})};document.addEventListener('visibilitychange',tonWeiter);document.addEventListener('pointerdown',tonWeiter);
let lock;async function wach(){if(!lauf)return;try{lock=await navigator.wakeLock?.request('screen')}catch{}}function wachAus(){try{lock?.release()}catch{}lock=null}
// Erinnerung: Kalender-Abos (tools/kalender.mjs), damit iPhone und Uhr von selbst Bescheid geben. Eine Zeit gilt, bis ein spaeterer Tag eine eigene hat.
{const K='apex.zeiten',ok=x=>/^\d{4}$/.test(x);let z={};try{z=JSON.parse(localStorage.getItem(K))||{1:localStorage.getItem('apex.zeit')}}catch{}for(const t in z)if(!ok(z[t]))delete z[t];
  const um=t=>{while(t>1&&!z[t])t--;return z[t]||'1700'},uhrzeit=x=>`${x.slice(0,2)}:${x.slice(2)}`,K2=t=>TAGNAME[t].slice(0,2),adr=g=>new URL(`kalender/${g[0]==1&&g[1]==6?'':`${g[0]}${g[1]}-`}${g[2]}.ics`,/\.github\.io$/.test(location.hostname)?location.href:'https://mreschke06-coder.github.io/apex/').href;
  const auswahl=Array.from({length:32},(_,i)=>{const m=360+i*30,x=String(m/60|0).padStart(2,'0')+String(m%60).padStart(2,'0');return`<option value="${x}">${uhrzeit(x)} Uhr</option>`}).join('');
  $('#e-tage').innerHTML=[1,2,3,4,5,6].map(t=>`<label class="datum">${TAGNAME[t]}<select data-t="${t}">${auswahl}</select></label>`).join('');
  const male=()=>{const g=[];for(let t=1;t<7;t++){$(`#e-tage [data-t="${t}"]`).value=um(t);const l=g.at(-1);if(l&&l[2]==um(t))l[1]=t;else g.push([t,t,um(t)])}
    const wer=x=>x[0]==x[1]?TAGNAME[x[0]]:x[1]==x[0]+1?`${K2(x[0])} und ${K2(x[1])}`:`${K2(x[0])} bis ${K2(x[1])}`;
    $('#e-abos').innerHTML=g.map(x=>`<a class="neben" role="button" href="${adr(x).replace(/^https?/,'webcal')}">${g.length>1?`${wer(x)} um ${uhrzeit(x[2])} abonnieren`:'Im Kalender abonnieren'}</a>`).join('');
    $('#e-kopie').innerHTML=g.map((x,i)=>`<button class="link" data-i="${i}">${g.length>1?wer(x):'Adresse kopieren'}</button>`).join(', ');$('#e-kopie').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const a=adr(g[b.dataset.i]),alt=b.textContent;try{await navigator.clipboard.writeText(a);b.textContent='Kopiert'}catch{b.textContent=a}setTimeout(()=>{b.textContent=alt},6e3)};
    $('#e-mehr').textContent=g.length>1?`Tippe die ${g.length} Knöpfe nacheinander an und jeweils auf Abonnieren.`:'Tippe im Fenster auf Abonnieren.'};
  $('#e-tage').onchange=e=>{z[e.target.dataset.t]=e.target.value;try{localStorage.setItem(K,JSON.stringify(z))}catch{}male()};male()}
// Ohne Studio: Ferien oder Reise, bis zu einem Tag
function ohneStand(){const b=D.ohneBis(),f=x=>D.ausTag(x).toLocaleDateString('de-DE',{day:'numeric',month:'long'}),e=$('#o-bis');$('#o-stand').textContent=b?`Eingeschaltet bis ${f(b)}`:'Laufen und Core für Ferien und Reisen';e.min=D.tag();if(b)e.value=b;else if(!e.value||e.value<e.min){const x=new Date();x.setDate(x.getDate()+7);e.value=D.tag(x)}$('#o-an').textContent=b?(e.value==b?'Ausschalten':'Datum übernehmen'):'Einschalten'}
$('#o-bis').onchange=()=>{const b=D.ohneBis();$('#o-an').textContent=b?($('#o-bis').value==b?'Ausschalten':'Datum übernehmen'):'Einschalten'};
$('#o-an').onclick=()=>{const v=$('#o-bis').value,b=D.ohneBis();if(!v||v<D.tag())return $('#o-info').textContent='Bitte einen Tag ab heute wählen.';D.ohneSetzen(b==v?null:v);$('#o-info').textContent='';$('#o-teil').open=false;heim()};
$('#b-kopie').onclick=async e=>{const t=D.sicherung();$('#b-text').value=t;try{await navigator.clipboard.writeText(t);gesichert();$('#b-info').textContent='Kopiert. Leg den Text zum Beispiel in deine Notizen.'}catch{$('#b-text').select();$('#b-info').textContent='Bitte den markierten Text kopieren.'}};
// Laden ersetzt alles: erst zeigen, was kommt und was geht, dann ein zweites Mal tippen
let bereitText=null;const ladeKnopf=$('#b-laden'),ladeAus=()=>{bereitText=null;ladeKnopf.textContent='Datei laden';ladeKnopf.classList.remove('warn')};
function pruefen(t){ladeAus();try{const n=JSON.parse(t);if(n?.v!=1||!Array.isArray(n.sitzungen))throw 0;const a=D.daten().sitzungen.length,b=n.sitzungen.length,z=x=>`${x} ${x==1?'Einheit':'Einheiten'}`;if(!a)return laden(t);bereitText=t;ladeKnopf.textContent='Ja, ersetzen';ladeKnopf.classList.add('warn');$('#b-info').textContent=`In der Sicherung: ${z(b)}. Hier auf dem Gerät: ${z(a)}. Die Werte hier werden ersetzt.`}catch{$('#b-info').textContent='Das ist keine gültige Sicherung. Es wurde nichts geändert.'}}
function laden(t){ladeAus();try{D.einlesen(t);B.koerper(D.figur()||{});$('#b-info').textContent='Sicherung geladen.';const y=scrollY;start();scrollTo(0,y)}catch{$('#b-info').textContent='Das ist keine gültige Sicherung. Es wurde nichts geändert.'}}
$('#b-lesen').onclick=()=>pruefen($('#b-text').value);ladeKnopf.onclick=()=>bereitText?laden(bereitText):$('#b-wahl').click();$('#b-wahl').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)pruefen(await f.text())};
const gesichert=()=>{D.daten().gesichert=D.tag();D.sichern();sicherungStand()};
$('#b-datei').onclick=async()=>{const t=D.sicherung(),n=`Apex Sicherung ${D.tag()}.json`,i=$('#b-info'),f=new File([t],n,{type:'application/json'});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});i.textContent='Gesichert.'}else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e4);i.textContent='Gespeichert. Die Datei liegt bei deinen Downloads.'}gesichert()}catch(e){if(e?.name!='AbortError')i.textContent='Das hat nicht geklappt. Nimm bitte „Als Text kopieren“.'}};
function sicherungStand(){const d=D.daten(),n=d.sitzungen.length,neu=d.gesichert?d.sitzungen.filter(s=>s.tag>d.gesichert).length:n;$('#b-stand').textContent=!n?'':!neu?'Alles gesichert':d.gesichert?`${neu} ${neu==1?'Einheit':'Einheiten'} seit der letzten Sicherung`:'Noch keine Sicherung';$('#b-teil').classList.toggle('faellig',neu>=12)}
if('serviceWorker'in navigator&&/github\.io$|^localhost$/.test(location.hostname)){
  // Neue Fassung: beim Oeffnen und bei jeder Rueckkehr nachsehen, im Hintergrund laden, nur auf der Startseite wechseln
  const alt=!!navigator.serviceWorker.controller;let neu=false;const wechsel=()=>{if(neu&&ruht())location.reload()};
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden){wechsel();r.update().catch(()=>{})}})).catch(()=>{});
  navigator.serviceWorker.ready.then(r=>{sw=r;alarmStand()});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(alt)neu=true;wechsel()});
  B.veraltet=()=>neu&&(location.reload(),true)} // neue Dateien passen nicht zur alten Seite: dann ganz neu laden
globalThis.__stetig={B,D,start,TB,PLAN};
start();
// Hat das iPhone die App mitten im Training geschlossen, geht es genau dort weiter
{const l=D.daten().laufend;if(l&&!l.zu&&Date.now()-zuletzt(l)<36e5){const p=l.pause;training(l.wt,l.i,l.kurz,!!l.ohne,l.tag);const r=p?(p.ende-Date.now())/1000:0;if(r>1){timer(r,'Pause',null);uhr.ges=Math.max(p.ges,r);zeit()}}}
bereit.catch(()=>{document.body.classList.add('ohne3d');const t=$('#takt');t.hidden=false;t.textContent='3D geht gerade nicht, darum siehst du Bilder. Alles andere läuft normal.';
  // Bei der naechsten Rueckkehr einmal neu versuchen
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;try{if(sessionStorage.getItem('apex.o3'))return;sessionStorage.setItem('apex.o3',1);location.reload()}catch{}})});
