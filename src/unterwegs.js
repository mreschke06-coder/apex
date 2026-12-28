// Strecke zum Lauf: Vorschlag waehlen, unterwegs Karte, Ansagen und Taschenmodus. Karten liegen nur auf diesem Geraet.
import * as R from './strecke.js';
import {kartenbild,profil} from './karte.js';
import {Begleiter,sprintMeter,ansage} from './begleiter.js';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),komma=(x,n=1)=>x.toLocaleString('de-DE',{minimumFractionDigits:n,maximumFractionDigits:n}),mm=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const uhrzeit=ms=>new Date(ms).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}),runde10=x=>x<15?10:x<200?Math.round(x/10)*10:Math.round(x/50)*50,strecke=m=>m<950?`${runde10(m)} m`:`${komma(m/1000)} km`;

/* ---------- Kartenlager ---------- */
let db;const auf=()=>db??=new Promise((ok,no)=>{const r=indexedDB.open('apex-karte',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error)}});
const lager=async(art,f)=>{const s=(await auf()).transaction('k',art).objectStore('k');return new Promise((ok,no)=>{const r=f(s);s.transaction.oncomplete=()=>ok(r.result);s.transaction.onerror=s.transaction.onabort=()=>no(s.transaction.error)})};
const geladen={};let da=null; // da = [[id, Name, lat, lon, r]]
const verzeichnis=async()=>da??=await lager('readonly',s=>s.get('liste')).then(x=>x||[]).catch(()=>[]);
const holeKarte=async id=>geladen[id]??=R.karte(await lager('readonly',s=>s.get(id)));
export async function einlesen(text){let x;try{x=JSON.parse(text)}catch{throw Error('Das ist keine Kartendatei.')}const L=Array.isArray(x)?x:[x];if(!L.length||L.length>9)throw Error('Das ist keine Kartendatei.');for(const p of L){let k;try{if(!/^\w{1,20}$/.test(p.id)||![p.lat,p.lon,p.kx,p.ky,p.r].every(Number.isFinite))throw 0;k=R.karte(p)}catch{throw Error('Das ist keine Kartendatei.')}geladen[p.id]=k}
  da=[...(await verzeichnis()).filter(d=>!L.some(p=>p.id==d[0])),...L.map(p=>[p.id,String(p.name),p.lat,p.lon,p.r])];await lager('readwrite',s=>{for(const p of L)s.put(p,p.id);return s.put(da,'liste')});navigator.storage?.persist?.().catch(()=>{});return L.map(p=>p.name)}

/* ---------- Was die App ueber dich gelernt hat: Tempo und letzte Strecken ---------- */
const G='apex.weg',merkzettel=()=>{try{return JSON.parse(localStorage.getItem(G))||{}}catch{return{}}},merke=x=>{try{localStorage.setItem(G,JSON.stringify({...merkzettel(),...x}))}catch{}};

/* ---------- Bilder ---------- */
const PF={gerade:'M12 20V5M6 11l6-6 6 6',links:'M18 20v-6a5 5 0 0 0-5-5H5M9 5L5 9l4 4',rechts:'M6 20v-6a5 5 0 0 1 5-5h8M15 5l4 4-4 4',um:'M7 20V9a5 5 0 0 1 10 0v7M13 12l4 4 4-4',ziel:'M7 21V4M7 5h11l-3 4 3 4H7'};
const pfeil=a=>{const w=a?.wo||'',d=w=='umdrehen'?PF.um:w=='links'||w=='scharf links'?PF.links:w=='rechts'||w=='scharf rechts'?PF.rechts:w=='ziel'?PF.ziel:PF.gerade,g=w=='leicht links'?-42:w=='leicht rechts'?42:w=='scharf links'?-32:w=='scharf rechts'?32:0;return`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" class="l"${g?` transform="rotate(${g} 12 12)"`:''}/></svg>`};

// app: Haken in die uebrige App (Toene, Buehne, Neumalen)
export function unterwegs(app){const {D}=app;let W=null,L=null,karte=null,auftrag=0,watch=null,gps='aus'; // W = Auswahl vor dem Lauf, L = laufender Lauf
  const box=$('#weg'),dunkelbox=$('#w-dunkel'),cv=$('#w-karte');
  const tempo=()=>{const m=merkzettel().T;if(m)return m;const l=D.verlauf('laufen').map(x=>x.s[0]).filter(x=>x[2]>1).at(-1);return l?Math.max(.24,Math.min(.65,l[1]/(l[2]*1030))):.4};
  const heimat=()=>D.ohne(D.tag())?'zuhause':'uni';

  /* ---------- Stimme ---------- */
  // Verweis behalten: Safari vergisst sonst Ansagen mitten im Satz
  const reden=[],stimme=()=>{try{const v=speechSynthesis.getVoices().filter(x=>/^de/i.test(x.lang));return v.find(x=>/premium|enhanced|erweitert/i.test(x.name+x.voiceURI))||v.find(x=>x.default)||v.find(x=>/Anna|Helena|Markus|Petra/.test(x.name))||v[0]||null}catch{return null}};
  const TON={links:[[0,784],[.17,523]],rechts:[[0,523],[.17,784]],um:[[0,784],[.15,523],[.3,784]],quer:[[0,988],[.13,988]],neu:[[0,440],[.17,587]],vor:[[0,659]],schnell:[[0,1047],[.12,1047],[.24,1319]],fertig:[[0,523],[.15,659],[.3,784],[.45,1047]]};
  // Eins nach dem anderen: erst der Ton, dann der Satz
  let kette=Promise.resolve();function sprich({text,art='info',weg,mehr='',test}){const w=test?0:wahl();if(w==2||w&&weg)return;if(!w)text+=mehr;kette=kette.then(async()=>{const t=TON[art];if(t){app.toene(t);await new Promise(r=>setTimeout(r,t.at(-1)[0]*1000+240))}try{const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.voice=stimme();u.rate=1.02;reden.push(u);if(reden.length>8)reden.shift();speechSynthesis.speak(u)}catch{}})}
  // Safari spricht erst, wenn das erste Wort direkt beim Tippen kam
  let frei=false;const loesen=()=>{if(frei)return;frei=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch{}};
  const still=()=>{try{speechSynthesis.cancel()}catch{}};

  // Welche Ansagen kommen: 0 alle, 1 ohne Abbiegen, 2 keine. Bleibt gemerkt.
  const wahl=()=>merkzettel().ton||0,ansagen=()=>`<div class="w-ton"><small id="w-ton">Ansagen</small><div class="w-orte" role="group" aria-labelledby="w-ton">${['Alle','Ohne Abbiegen','Aus'].map((x,i)=>`<button data-ton="${i}" aria-pressed="${i==wahl()}">${x}</button>`).join('')}</div></div>`;
  const stelle=b=>{merke({ton:+b.dataset.ton});if(wahl()==2)still();for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x==b)};

  /* ---------- Vor dem Lauf ---------- */
  const atmen=()=>new Promise(r=>setTimeout(r));
  // Karte holen und drei Vorschlaege rechnen. von = eigener Standort oder null fuer den festen Startpunkt
  async function planen(id,min,ph,{ort=null,von=null}={}){const nr=++auftrag,V=await verzeichnis();if(!V.length)return null;ort??=(V.find(v=>v[0]==heimat())||V[0])[0];const k=await holeKarte(ort);if(nr!=auftrag)return;
    const T=tempo(),s=R.naechster(k,von||[0,0]);if(s<0)throw Error('Hier kenne ich keine Wege.');const jetzt=Date.now(),li=R.licht(k.p.lat,k.p.lon,jetzt),dunkel=jetzt+min*6e4>li.unter||jetzt<li.auf,meiden=(merkzettel().letzte||[]).filter(x=>x[0]==ort).map(x=>x[1]);let w=[];
    await atmen();if(id=='intervalle')w=R.sprintrunden(k,s,{ein:ph[0][1]/T,einMax:ph[0][1]*1.3/T,sprint:sprintMeter(ph),aus:ph.at(-1)[1]/T},{dunkel,meiden});
    if(!w.length){const g=R.runden(k,s,min*60/T,{dunkel,meiden});let x,t=performance.now();while(!(x=g.next()).done)if(performance.now()-t>28){await atmen();if(nr!=auftrag)return;t=performance.now()}w=x.value}
    if(nr!=auftrag)return;if(!w.length)throw Error('Von hier finde ich keine passende Runde.');return{id,min,ph,k,s,T,w,i:0,dunkel,li,von,zeit:jetzt}}
  const satz=(r,V)=>`${komma(r.len/1000)} km`,zusatz=r=>`${Math.round(r.hoch)} m hoch · ${r.typ}`,passt=(V,id,min)=>V&&V.id==id&&V.min==min&&Date.now()-V.zeit<9e5&&(Date.now()+min*6e4>V.li.unter||Date.now()<V.li.auf)==V.dunkel;

  // Die Karte im Trainingsbildschirm, vor dem Start
  async function vorher(el,id,min,ph,z){const V=await verzeichnis();if(!el.isConnected)return;
    if(!V.length){el.innerHTML=`<button class="neben breit" id="w-laden">Strecke planen: Karte laden</button><p class="leise">Mit deiner Kartendatei plant Apex eine Runde, die zur Zeit passt, und führt dich unterwegs.</p>`;$('#w-laden').onclick=()=>$('#w-wahl').click();$('#w-wahl').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const p=el.querySelector('p');p.textContent='Lade die Karte …';try{const n=await einlesen(await f.text());p.textContent=`Geladen: ${n.join(' und ')}.`;app.neu()}catch(x){p.textContent=x.message}};return}
    if(z.ohneWeg){el.innerHTML=`<button class="neben breit" id="w-mit">Mit Strecke laufen</button>`;$('#w-mit').onclick=()=>{delete z.ohneWeg;D.sichern();app.neu()};return}
    if(!passt(W,id,min)){W=null;el.innerHTML='<div class="w-vor warten"><p>Ich suche dir eine Strecke …</p></div>';const los=$('#lstart');los.disabled=true;try{const x=await planen(id,min,ph,{ort:z.ort});if(!x)return;W=x}catch(x){el.innerHTML=`<p class="leise">${esc(x.message)}</p>`;return}finally{los.disabled=false}if(!el.isConnected)return app.neu()}
    vorschau(el)}
  function vorschau(el){const r=W.w[W.i];el.innerHTML=`<button class="w-vor" id="w-auf" aria-label="Strecke ansehen und ändern"><canvas></canvas><span><b>${satz(r)}</b><small>${esc(zusatz(r))}</small></span><em>Ändern</em></button>`;{const b=kartenbild(el.querySelector('canvas'),W.k,{fest:true});b.strecke(r,0);b.passend(16,4,68)}$('#w-auf').onclick=oeffnen}
  const huelle=(modus)=>{box.hidden=false;box.dataset.modus=modus;document.documentElement.classList.add('fest');app.ruhe(true)},zu=()=>{box.hidden=true;dunkelbox.hidden=true;document.documentElement.classList.remove('fest');app.ruhe(false)};
  const neueKarte=k=>{karte=kartenbild(cv,k,{beruehrt(){if(L){L.folgen=false;$('#w-mitte').hidden=false}}});return karte};
  async function oeffnen(){huelle('wahl');const V=await verzeichnis(),u=$('#w-unten');$('#w-oben').innerHTML='';$('#w-mitte').hidden=true;
    const malen=()=>{if(box.hidden||L)return;const r=W.w[W.i];u.innerHTML=`<div class="w-orte" role="group" aria-label="Start">${V.map(v=>`<button data-o="${v[0]}" aria-pressed="${!W.von&&v[0]==W.k.id}">${esc(v[1])}</button>`).join('')}<button data-o="" aria-pressed="${!!W.von}">Von hier</button></div>
      <div class="w-arten">${W.w.map((x,i)=>`<button data-i="${i}" aria-pressed="${i==W.i}"><b>${satz(x)}</b><small>${Math.round(x.hoch)} m hoch</small><small>${esc(x.typ)}</small></button>`).join('')}</div><canvas id="w-profil" role="img" aria-label="Höhenprofil, ${Math.round(r.hoch)} Meter bergauf"></canvas>
      <p class="leise">${r.sprint?`Etwa ${Math.round(r.einlaufen*W.T/60)} Min einlaufen bis zur Geraden, dort die Sprints ${r.wie}, dann heim.`:`Etwa ${Math.round(r.muehe*W.T/60)} Min in deinem Tempo.`} ${W.dunkel?`Es ist dunkel oder wird es unterwegs (ab ${uhrzeit(W.li.unter)}). Deshalb bleibt die Strecke im Ort.`:`Hell bis ${uhrzeit(W.li.unter)}.`}</p><p id="w-info" class="leise" role="status"></p>${ansagen()}
      <button class="haupt" id="w-nimm">Diese Strecke nehmen</button><div class="zwei"><button class="neben" id="w-test">Ansage testen</button><button class="neben" id="w-ohne">Ohne Strecke</button></div>`;
      const h=u.offsetHeight;box.style.setProperty('--u',h+'px');karte.strecke(r,0);karte.passend(34,56,h-6);if(W.von)karte.ort({x:W.von[0],y:W.von[1],genau:0});profil($('#w-profil'),r)};
    neueKarte(W.k);malen();
    u.onclick=async e=>{const b=e.target.closest('button');if(!b||!W)return;if(b.dataset.ton)stelle(b);else if(b.dataset.i){W.i=+b.dataset.i;malen()}else if(b.id=='w-nimm'){zu();app.neu()}else if(b.id=='w-ohne'){app.zustand().ohneWeg=1;D.sichern();zu();app.neu()}
      else if(b.id=='w-test'){app.tonAn();loesen();sprich({text:'In 70 Metern links, Feldweg.',art:'links',test:1});$('#w-info').textContent='Nichts gehört? Stell den Lautlos-Modus aus und die Lautstärke hoch.'}
      else if(b.dataset.o!=null){const alt=W,i=$('#w-info');[...u.querySelectorAll('.w-orte button')].forEach(x=>x.setAttribute('aria-pressed',x==b));let ort=b.dataset.o||null,von=null;try{if(!ort){i.textContent='Ich suche deinen Standort …';const p=await standort(),o=orteBei(p,V);if(!o)throw Error('Du bist außerhalb deiner Karten.');ort=o[0];von=R.nachXY(await holeKarte(ort),p.latitude,p.longitude)}i.textContent='Ich suche dir eine Strecke …';const x=await planen(alt.id,alt.min,alt.ph,{ort,von});if(!x||box.hidden||L)return;W=x;app.zustand().ort=ort;neueKarte(W.k);malen()}catch(x){if(box.hidden)return;W=alt;malen();$('#w-info').textContent=x.message}}}}
  $('#w-zu').onclick=()=>{zu();app.neu()};
  const orteBei=(p,V)=>V.find(v=>Math.hypot((p.latitude-v[2])*110574,(p.longitude-v[3])*111320*Math.cos(v[2]*Math.PI/180))<v[4]-600);
  const fehlertext=e=>e?.code==1?'Apex darf deinen Standort nicht sehen. Erlaube ihn in den iPhone-Einstellungen unter Datenschutz, Ortungsdienste, Safari-Websites.':'Dein Standort ist gerade nicht zu finden.';
  const standort=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok(p.coords),e=>no(Error(fehlertext(e))),{enableHighAccuracy:true,timeout:12e3,maximumAge:15e3}):no(Error(fehlertext())));

  /* ---------- Unterwegs ---------- */
  // Start: z.weg haelt den Stand, damit ein Neustart der App nichts verliert
  function start(z,ph){loesen();if(!W||z.ohneWeg)return false;const r=W.w[W.i],b=new Begleiter(W.k,r,{T:W.T,ziel:r.sprint?null:W.min*60,heim:W.s,dunkel:W.dunkel,uhrzeit:s=>uhrzeit(Date.now()+s*1000)});z.weg=b.stand();L={z,b,k:W.k,folgen:true,erster:true,seit:Date.now()};zeigen();return true}
  async function weiter(z){if(L?.z==z){L.pause=false;L.b.roh=null;return zeigen()}try{const k=await holeKarte(z.weg.k);if(L)return;L={z,b:Begleiter.aus(k,z.weg,s=>uhrzeit(Date.now()+s*1000)),k,folgen:true};zeigen()}catch{delete z.weg;D.sichern();app.neu()}}
  function zeigen(){huelle('lauf');neueKarte(L.k);L.nr=-1;L.beruehrt=Date.now();$('#w-mitte').hidden=true;const u=$('#w-unten');u.innerHTML=`<div id="w-phase" hidden></div><div class="w-zahlen"><div><b id="w-zeit"></b><small>Zeit</small></div><div><b id="w-km"></b><small>km</small></div><div><b id="w-tempo"></b><small>min/km</small></div></div><p id="w-rest"></p><button class="haupt" id="w-tasche">In die Tasche</button><div class="zwei"><button class="neben" id="w-pause">Pause</button><button class="neben" id="w-mehr" aria-expanded="false">Mehr</button></div><div id="w-extra" hidden><div class="zwei"><button class="neben" data-m="-5">5 Min kürzer</button><button class="neben" data-m="5">5 Min länger</button></div><div class="zwei"><button class="neben" data-m="heim">Nach Hause</button><button class="neben" id="w-ende">Lauf beenden</button></div>${ansagen()}</div>`;
    const hoehe=()=>{box.style.setProperty('--u',u.offsetHeight+'px')};[...u.querySelectorAll('[data-m]')].forEach(x=>{if(L.b.modus!='runde'&&x.dataset.m!='heim')x.closest('.zwei').hidden=true});hoehe();
    u.onclick=e=>{const b=e.target.closest('button');if(!b||!L)return;app.tonAn();loesen();if(b.id=='w-tasche')tasche();else if(b.id=='w-pause')app.pause();else if(b.id=='w-mehr'){const x=$('#w-extra');x.hidden=!x.hidden;b.setAttribute('aria-expanded',!x.hidden);hoehe();mitte()}else if(b.dataset.ton)stelle(b);else if(b.id=='w-ende')app.beenden();else if(b.dataset.m){const n=b.dataset.m;if(n!='heim'||L.b.modus!='hin'&&L.b.modus!='sprint')L.b.aendern(n=='heim'?null:+n,app.zeit());else{L.b.modus='heim';const w=L.b.roh&&L.b.vonHier(1);if(w)L.b.sag('info','Direkt nach Hause.',1,0,L.b.zuerst(w.um))}$('#w-extra').hidden=true;$('#w-mehr').setAttribute('aria-expanded',false);hoehe();male()}};
    lauschen();L.b.hole().forEach(sprich);app.takt()}
  let horch=0;function lauschen(){if(watch!=null||!navigator.geolocation)return;gps='sucht';horch=Date.now();watch=navigator.geolocation.watchPosition(p=>{gps='da';L&&(L.fix=Date.now(),neuerOrt(p.coords))},e=>{gps=e.code==1?'verboten':gps=='da'?'da':'sucht'},{enableHighAccuracy:true,maximumAge:0,timeout:2e4})}
  const taub=()=>{if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;gps='aus'};
  // Nach einem Ausflug in andere Apps meldet Safari manchmal keinen Ort mehr: neu anmelden
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&L&&watch!=null&&(gps=='verboten'||Date.now()-(L.fix||0)>5e3)){taub();lauschen()}});
  async function neuerOrt(c){if(L.pause||L.umzug)return;const p=R.nachXY(L.k,c.latitude,c.longitude),v=app.zeit();
    // Beim Losgehen ganz woanders als geplant, oder es ist inzwischen dunkel: von hier aus neu planen
    if(L.erster&&c.accuracy<60){L.erster=false;const weg=Math.hypot(p[0]-L.k.X[L.b.heim],p[1]-L.k.Y[L.b.heim])>170;if((weg||!passt({...W,zeit:Date.now()},W.id,W.min))&&v<120){L.umzug=1;try{const o=orteBei(c,await verzeichnis());if(!o)throw 0;const k=await holeKarte(o[0]),x=await planen(W.id,W.min,W.ph,{ort:o[0],von:R.nachXY(k,c.latitude,c.longitude)});if(x&&L){W=x;const z=L.z,r=x.w[0];still();L={z,k,b:new Begleiter(k,r,{T:x.T,ziel:r.sprint?null:x.min*60,heim:x.s,dunkel:x.dunkel,uhrzeit:s=>uhrzeit(Date.now()+s*1000)}),folgen:true};zeigen()}}catch{if(L&&weg){L.fern=true;sprich({text:'Du bist außerhalb deiner Karte. Ich zähle nur die Zeit.'})}}if(L)L.umzug=0;return}}
    if(L.fern)return;L.b.ort(p,c.accuracy,Date.now()/1000,v);if(L.b.da){sagen();app.fertig(v)}}
  const sagen=()=>L.b.hole().forEach(sprich);
  // Alle Viertelsekunde von der App: v = Laufzeit, ph = Phasen, i = aktuelle, s = Sekunden in dieser Phase
  function takt(v,ph,i,s){if(!L)return;const b=L.b;if(!L.pause){b.takt(Date.now()/1000,v);sagen();if(watch!=null&&gps!='verboten'&&Date.now()-Math.max(L.fix||0,horch)>3e4){taub();lauschen()}}if(Date.now()-(L.gemerkt||0)>8e3){L.gemerkt=Date.now();L.z.weg=b.stand();D.sichern()}
    L.anzeige={v,ph,i,s};if(!box.hidden)male();if(!box.hidden&&dunkelbox.hidden&&!L.pause&&Date.now()-L.beruehrt>45e3)tasche();return L.fern||gps=='verboten'} // true = es zaehlt nur die Zeit
  const mitte=()=>{if(!L||!karte)return;const b=L.b,p=b.roh?.g,u=box.style.getPropertyValue('--u');if(p){const h=(parseFloat(u)||250)/2-40,m=Math.max(.34,karte.z.m>.3?karte.z.m:.42);karte.ort({x:p[0],y:p[1],genau:b.genau||10,kurs:b.blick},false);karte.z.m=m;karte.z.x=p[0];karte.z.y=p[1]-h/m;karte.neu()}else karte.passend(34,110,parseFloat(u)||250)};
  $('#w-mitte').onclick=()=>{if(L){L.folgen=true;karte.z.m=.42;$('#w-mitte').hidden=true;mitte()}};
  // Was oben und im Taschenmodus steht: [Pfeil, gross, klein]
  function anweisung(){const b=L.b,{ph,i,s}=L.anzeige||{},n=b.naechste();if(L.pause)return[null,'Pause','Der Lauf wartet auf dich.'];if(gps=='verboten')return[null,'Kein Standort',fehlertext({code:1})];if(L.fern)return[null,'Ohne Karte','Hier zählt Apex nur die Zeit.'];if(!b.roh||Date.now()-L.fix>15e3)return[null,'Suche GPS …','Draußen dauert das ein paar Sekunden.'];
    if(b.modus=='sprint'&&ph){const u=mm(Math.ceil(Math.max(0,ph[i][1]-s)));return[b.soll?{wo:'umdrehen'}:null,b.soll?'Umdrehen':`${ph[i][0]} ${u}`,`${b.soll?`${ph[i][0]} ${u} · `:''}${ph[i][2]||''}`]}if(!b.dabei&&b.neben>35)return[{},'Zur Strecke',`Der orange Weg ist ${runde10(b.neben)} m entfernt.`];
    if(!n||b.rest<n.d||n.d>1e4)return[{wo:'ziel'},strecke(b.rest),'bis zum Ziel'];if(n.quer)return[{},`${runde10(Math.max(5,n.d))} m`,'dann über die Straße'];return[n,n.d<18?'Jetzt':strecke(n.d),`${ansage(n)}${n.name?`, ${n.name}`:''}${n.dann?`, dann ${n.dann}`:''}`]}
  function male(){if(!L?.anzeige)return;const b=L.b,{v,ph,i,s}=L.anzeige,a=anweisung(),o=a.map((x,j)=>j?x:pfeil(x)+!!x).join('|');
    if(L.oben!=o){L.oben=o;const h=`${a[0]?pfeil(a[0]):''}<div><b>${esc(a[1])}</b><span>${esc(a[2])}</span></div>`;$('#w-oben').innerHTML=h;$('#wd-weg').innerHTML=h;box.style.setProperty('--o',$('#w-oben').offsetHeight+'px')}
    const km=komma(b.weit/1000,2),t=b.tempo>.7&&b.roh?1000/b.tempo:0,rest=L.fern||gps=='verboten'?' ':b.modus=='sprint'?'':b.modus=='hin'?`Noch ${strecke(Math.max(0,b.r.sprint[0]-b.s))} bis zur Geraden`:`Noch ${strecke(b.rest)}, um ${uhrzeit(Date.now()+b.restZeit*1000)} zurück`;
    $('#w-zeit').textContent=$('#wd-zeit').textContent=mm(v);$('#w-km').textContent=km;$('#wd-km').textContent=`${km} km`;$('#w-tempo').textContent=t?mm(t):'–';$('#w-rest').textContent=$('#wd-rest').textContent=rest||`Gerade für die Sprints, ${b.wie}`;$('#w-pause').textContent=L.pause?'Weiter':'Pause';
    const f=$('#w-phase'),z=ph.length>1&&!L.pause&&b.modus!='hin'&&b.modus!='sprint';f.hidden=$('#wd-phase').hidden=!z;if(z){const x=`${ph[i][0]} ${ph[i][0]=='Auslaufen'&&ph.length>2?'':mm(Math.ceil(Math.max(0,ph[i][1]-s)))}`;f.textContent=$('#wd-phase').textContent=x;f.classList.toggle('s',/^(Schnell|Zügig)$/.test(ph[i][0]))}
    if(!dunkelbox.hidden)return;if(L.nr!=b.neuNr){L.nr=b.neuNr;karte.strecke(b.r,0);L.folgen?mitte():0}karte.weit(b.modus=='sprint'?b.r.sprint[0]:b.s);if(b.roh){L.folgen?mitte():karte.ort({x:b.roh.g[0],y:b.roh.g[1],genau:b.genau||10,kurs:b.blick})}else if(L.folgen&&!L.ganz){L.ganz=1;mitte()}}

  /* ---------- Taschenmodus: schwarz, Tippen tut nichts, zwei Sekunden halten oeffnet ---------- */
  let halt=0;const tasche=()=>{if(!L)return;dunkelbox.hidden=false;L.anzeige&&male()},wach=()=>{dunkelbox.hidden=true;if(L){L.beruehrt=Date.now();L.nr=-1;male()}};
  const knopf=$('#wd-auf'),los=()=>{clearTimeout(halt);knopf.classList.remove('an')};knopf.onpointerdown=e=>{e.preventDefault();knopf.classList.add('an');halt=setTimeout(()=>{los();app.fuehl();wach()},1500)};for(const x of['pointerup','pointercancel','pointerleave'])knopf.addEventListener(x,los);knopf.onclick=e=>{if(!e.detail)wach()};dunkelbox.oncontextmenu=e=>e.preventDefault();
  box.addEventListener('pointerdown',()=>{if(L)L.beruehrt=Date.now()});

  return{vorher,start,weiter,takt,offen:()=>!box.hidden,laeuft:()=>!!L,
    // Einlaufen dauert, bis man an der Geraden ist: fruehestens nach drei Vierteln der Zeit, spaetestens nach dem Doppelten
    einlaufen(v,soll){const b=L?.b;if(!b||b.modus!='hin')return soll;if(L.fern||gps=='verboten')return soll;if(b.angekommen&&v>=soll*.75||v>=soll*2)return v;return Math.max(v+5,b.angekommen?soll*.75:v+Math.max(0,b.r.sprint[0]-b.s)/b.r.sprint[0]*soll)},
    // true = es kam keine Ansage, die App soll piepen
    phase(ph,i,v){if(L&&!L.fern){L.b.phase(ph,i,v);sagen()}return!L||!!L.fern||wahl()==2},
    pause(an){if(!L)return;L.pause=an;if(an){L.z.weg=L.b.stand();still()}else L.b.roh=null;male()},
    schluss(v){if(!L)return null;const b=L.b,z=L.z,k=L.k;taub();z.weg=b.stand();if(b.weit>1500&&z.sek>600){const e=[...new Set(b.r.wege.filter(([x])=>x.i>=0).map(([x])=>x.i))];merke({letzte:[[k.id,e],...(merkzettel().letzte||[])].slice(0,4),...(b.modus=='runde'&&b.getan>2500?{T:Math.round((tempo()*.4+b.T*.6)*1000)/1000}:{})})}L=null;W=null;zu();return b.weit>200?Math.round(b.weit/100)/10:0},
    aus(){if(L)L.z.weg=L.b.stand();taub();still();L=null;if(!box.hidden)zu()},
    // Nach dem Lauf: gelaufene Runde und Kilometerzeiten
    async nachher(el,z){try{const k=await holeKarte(z.weg.k);if(!el.isConnected)return;const o=z.weg,q=(o.spur||[]).map(p=>[p[0],p[1],0]);if(q.length<8)return;const r={q,S:[0],len:0};for(let i=1;i<q.length;i++)r.S.push(r.len+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));const km=o.kms||[];
      el.innerHTML=`<div class="w-vor"><canvas role="img" aria-label="Deine gelaufene Runde"></canvas></div>${km.length?`<ol class="w-kms">${km.map((x,i)=>`<li><span>Kilometer ${i+1}</span><b>${mm(x-(km[i-1]||0))}</b></li>`).join('')}</ol>`:''}`;kartenbild(el.querySelector('canvas'),k,{fest:true}).strecke(r)}catch{}}}}
