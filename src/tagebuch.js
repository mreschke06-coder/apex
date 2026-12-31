// Verlauf je Uebung, Trainingstagebuch und die trainierten Muskeln der Woche an der Figur.
import {PLAN,TAGE,TAGNAME,tagPlan} from './plan.js';
import {UEB} from './buehne.js';
import * as W from './weg.js';
import {TECHNIK,BILDER} from './technik.js';
const $=(s,e=document)=>e.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const de=(x,n=0)=>x.toLocaleString('de-DE',{maximumFractionDigits:n}),I=(d)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" class="l"/></svg>`;
const PFEIL='M9 5.500l6.500 6.500L9 18.500',ZURUECK='M15 5.500L8.500 12 15 18.500',ZU='M6 6l12 12M18 6L6 18',MINUS='M6 12h12',PLUS='M6 12h12M12 6v12',HAKEN='M5 12.500l4.600 4.600L19 7.500';
// Muskelgruppen fuer die Wochenansicht: Name, Muskeln, Blickrichtung der Kamera [Drehung, Hoehe, Abstand], Ziel
export const GRUPPE=[['Brust',['brustUnten','brustOben'],[22,5,1.75],[0,1.34,.05]],['Rücken',['latissimus','trapezMitte','trapezUnten','rotatoren'],[196,8,1.95],[0,1.27,-.02]],['Vordere Schulter',['schulterVorn'],[34,6,1.6],[.06,1.40,.02]],['Seitliche Schulter',['schulterSeite'],[74,6,1.6],[.08,1.38,0]],['Hintere Schulter',['schulterHinten'],[150,9,1.6],[.06,1.40,-.03]],['Bizeps',['bizeps','brachialis'],[30,5,1.7],[.10,1.22,.02]],['Trizeps',['trizeps'],[128,6,1.7],[.10,1.24,0]],['Bauch',['bauch','schraege'],[16,3,1.7],[0,1.10,.05]]];
const anteil=(id,m)=>(UEB[id].haupt.some(x=>m.includes(x))?1:UEB[id].neben.some(x=>m.includes(x))?.5:0)*(PLAN[id].zaehlt||1);
// Alle Trainingstage einer Woche, ohne die freien
export const wochenPlan=(D,mo=D.montag())=>[1,2,3,4,5,6].map(t=>{const x=new Date(mo);x.setDate(x.getDate()+t-1);return tagPlan(t,D.ohne(D.tag(x)))}).filter(Boolean);
// Saetze je Gruppe: Hauptmuskel zaehlt ganz, mithelfender Muskel halb
export function wochenSaetze(D,mo=D.montag()){const bis=new Date(mo);bis.setDate(bis.getDate()+6);const a=D.tag(mo),b=D.tag(bis),S=D.daten().sitzungen.filter(s=>s.tag>=a&&s.tag<=b);
  const kraft=[...new Set(Object.values(TAGE).flatMap(t=>t.ueb))].filter(i=>PLAN[i].art!='lauf'),tage=wochenPlan(D,mo),plan=id=>tage.filter(t=>t.ueb.includes(id)).length*D.saetze(id,mo);
  const g=GRUPPE.map(([n,m])=>({n,m,ist:S.reduce((q,s)=>q+Object.entries(s.ueb).reduce((r,[id,x])=>r+(PLAN[id]&&PLAN[id].art!='lauf'?x.length*anteil(id,m):0),0),0),soll:kraft.reduce((q,id)=>q+plan(id)*anteil(id,m),0)})).filter(x=>x.soll||x.ist);
  const min=S.reduce((q,s)=>q+Object.entries(s.ueb).reduce((r,[id,x])=>r+(PLAN[id]?.art=='lauf'?x[0][1]/60:0),0),0);return{S,g,min,soll:tage.length,sollMin:tage.flatMap(t=>t.ueb).reduce((q,id)=>q+(id=='laufen'?D.laufPlan(a).min:PLAN[id].minuten||0),0),mo,bis}}
export const voll=x=>x.ist>=x.soll*.9;
// Farben fuer die Figur: rot = Wochenziel geschafft, orange = angefangen
export const farbkarte=w=>Object.fromEntries(w.g.flatMap(x=>x.ist?x.m.map(m=>[m,voll(x)?[1,0]:[0,.55+.45*Math.min(1,x.ist/x.soll)]]):[]));
export function tagebuch({B,D,ruhig,bereit,zeige,zurStart,neuMalen}){
  const box=$('#tb'),innen=$('#tb-innen'),stapel=[];
  const kurzTag=t=>D.ausTag(t).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'short'}).replace(/\.(?=,)/,''),langTag=t=>D.ausTag(t).toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
  let vorher=null;
  function auf(titel,mach){if(box.hidden){vorher=document.activeElement;box.hidden=false;B.halt();document.documentElement.classList.add('fest')}stapel.push([titel,mach,0]);malen(0)}
  function malen(oben){const[t,m]=stapel.at(-1);$('#tb-titel').textContent=t;const z=$('#tb-zu');z.innerHTML=I(stapel.length>1?ZURUECK:ZU);z.setAttribute('aria-label',stapel.length>1?'Zurück':'Schließen');innen.onclick=innen.onchange=innen.oninput=null;m();if(oben!=null)box.scrollTop=oben}
  const nochmal=()=>malen(null);
  function zu(){stapel.pop();if(stapel.length)return malen(stapel.at(-1)[2]);box.hidden=true;document.documentElement.classList.remove('fest');innen.replaceChildren();B.los();neuMalen();const v=vorher?.isConnected?vorher:$(`#stand [data-id="${vorher?.dataset?.id}"]`);v?.focus?.({preventScroll:true})}
  $('#tb-zu').onclick=zu;box.addEventListener('keydown',e=>{if(e.key=='Escape')zu()});
  const weiter=(t,m)=>{stapel.at(-1)[2]=box.scrollTop;auf(t,m)};

  /* ---------- Verlauf einer Uebung ---------- */
  const text=(p,s)=>[D.kurz(p,s),D.gewicht(p,[...new Set(s.map(x=>x[0]))].join(' / '))].filter(Boolean).join(' · ');
  const technik=(id,T=PLAN[id].technik||TECHNIK[id])=>T?`<h2>So geht es sauber</h2><dl class="technik">${['Start','Bewegung','Häufigster Fehler'].map((n,i)=>`<dt>${n}</dt><dd>${esc(T[i])}</dd>`).join('')}</dl>${(BILDER[id]||[]).map(([f,n,t,z])=>`<figure class="lage"><img src="bilder/${f}.webp" alt="" width="1059" loading="lazy"><figcaption><b${z==null?'':` class="${z?'ja':'nein'}"`}>${esc(n)}</b>${esc(t)}</figcaption></figure>`).join('')}`:'';
  function verlauf(id){if(PLAN[id].art=='lauf')return laufVerlauf(id);const p=PLAN[id],alle=D.verlauf(id),v=D.passend(id).length?D.passend(id):alle,basis=W.wert(p,v[0]?.s||p.stand),q=v.map(x=>({tag:x.tag,s:x.s,p:Math.round((W.wert(p,x.s)/basis-1)*100)})),l=q.at(-1);
    const best=v.flatMap(x=>x.s.map(y=>({tag:x.tag,y,w:W.wert(p,[y])}))).reduce((a,b)=>!a||b.w>a.w?b:a,null),was=p.art=='zeit'?'Haltezeit':p.art=='koerper'?'Leistung':'Kraft';
    const g=best&&D.gewicht(p,best.y[0]),bt=best&&(p.art=='zeit'?`${best.y[1]} s`:g?`${g} × ${best.y[1]}`:`${best.y[1]} Wdh.`);
    innen.innerHTML=`<img class="tb-bild" src="bilder/${id}.webp" alt="" width="640" height="400"><h1>${esc(p.name)}</h1>
     ${l?`<div class="werte">${q.length<2?'':`<div><b>${l.p>0?'+':l.p<0?'−':'±'}${Math.abs(l.p)}&nbsp;%</b><small>${was} seit dem ${esc(W.seit(q[0].tag))}</small></div>`}<div><b>${esc(bt)}</b><small>Bester Satz, ${esc(W.seit(best.tag))}</small></div></div>`:''}
     ${q.length>1?`<div id="kurve" class="kurve" role="img" aria-label="${was} im Vergleich zur ersten Einheit, von ${q[0].p} auf ${l.p} Prozent in ${q.length} Einheiten"></div><p class="leise">${was} im Vergleich zur ersten Einheit${p.art=='platte'||p.art=='kg'||p.extra?', aus Gewicht und Wiederholungen gerechnet':''}. Tippe auf die Kurve für einzelne Tage.</p>`:`<p class="unter">${q.length?'Ab der zweiten Einheit siehst du hier deine Kurve.':`Noch keine Einheit eingetragen. Du startest mit ${esc(text(p,p.stand))}.`}</p>`}
     <label class="notiz"><b>Deine Notiz</b><textarea id="n-feld" rows="2" maxlength="300" placeholder="Zum Beispiel Sitzhöhe, Griff oder worauf du achten willst">${esc(D.notiz(id))}</textarea></label><p class="leise">Die Notiz siehst du beim Training direkt bei der Übung.</p>
     ${technik(id)}
     ${q.length?`<h2>Einheiten</h2><ul class="liste" id="v-liste">${alle.slice().reverse().map(x=>`<li><span>${esc(kurzTag(x.tag))}</span><b>${esc(text(p,x.s))}</b></li>`).join('')}</ul>`:''}`;
    $('#n-feld').oninput=e=>D.notizSetzen(id,e.target.value);if(q.length>1)kurve($('#kurve'),q,x=>text(p,x.s))}
  // Laeufe: wie weit in der vorgesehenen Zeit. Ohne Strecke zeigt die Kurve den Puls.
  function laufVerlauf(id){const p=PLAN[id],v=D.verlauf(id).map(x=>({tag:x.tag,s:x.s,x:x.s[0]})),km=v.filter(x=>x.x[2]),pu=v.filter(x=>x.x[0]),mitKm=km.length>1,min=id=='laufen'?40:43,z1=x=>x.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
    const q=mitKm?km.map(x=>({...x,p:Math.round(x.x[2]/x.x[1]*min*600)/10})):pu.map(x=>({...x,p:x.x[0]})),best=km.reduce((a,b)=>!a||b.x[2]>a.x[2]?b:a,null),l=v.at(-1);
    innen.innerHTML=`<img class="tb-bild" src="bilder/${id}.webp" alt="" width="640" height="400"><h1>${esc(p.name)}</h1>
     ${l?`<div class="werte">${best?`<div><b>${z1(best.x[2])}&nbsp;km</b><small>Weitester Lauf, ${esc(W.seit(best.tag))}</small></div>`:''}<div><b>${v.length}</b><small>${v.length==1?'Lauf':'Läufe'} seit dem ${esc(W.seit(v[0].tag))}</small></div></div>`:''}
     ${q.length>1?`<div id="kurve" class="kurve" role="img" aria-label="${mitKm?`Strecke in ${min} Minuten`:'Puls'}, von ${z1(q[0].p)} auf ${z1(q.at(-1).p)}"></div><p class="leise">${mitKm?`Kilometer in ${min} Minuten. Kommst du beim gleichen Puls weiter, wird deine Ausdauer besser.`:'Durchschnittlicher Puls. Trägst du nach dem Lauf auch die Strecke ein, siehst du hier, wie weit du kommst.'}</p>`:`<p class="unter">${v.length?'Trag nach dem Lauf Strecke und Puls von deiner Uhr ein. Ab dem zweiten Mal siehst du hier deine Kurve.':'Noch kein Lauf eingetragen.'}</p>`}
     <label class="notiz"><b>Deine Notiz</b><textarea id="n-feld" rows="2" maxlength="300" placeholder="Zum Beispiel deine Strecke oder das Tempo am Laufband">${esc(D.notiz(id))}</textarea></label><p class="leise">Die Notiz siehst du beim Training direkt bei der Übung.</p>
     ${technik(id)}
     ${v.length?`<h2>Läufe</h2><ul class="liste" id="v-liste">${v.slice().reverse().map(x=>`<li><span>${esc(kurzTag(x.tag))}</span><b>${esc(D.laufText(x.x))}</b></li>`).join('')}</ul>`:''}`;
    $('#n-feld').oninput=e=>D.notizSetzen(id,e.target.value);if(q.length>1)kurve($('#kurve'),q,x=>D.laufText(x.x),{frei:1,e:mitKm?' km':'',n:mitKm?1:0})}
  // Eine Linie, eine Achse. Beim Beruehren zeigt ein Fadenkreuz den naechsten Tag.
  function kurve(e,q,sag,o={}){const zahl=v=>o.frei?v.toLocaleString('de-DE',{minimumFractionDigits:o.n,maximumFractionDigits:o.n})+o.e:`${v>0?'+':v<0?'−':''}${Math.abs(v)} %`;const W0=e.clientWidth||340,H=190,li=6,re=54,ob=14,un=26,T=q.map(x=>+D.ausTag(x.tag)),t0=T[0],t1=Math.max(T.at(-1),t0+864e5),X=i=>li+4+(T[i]-t0)/(t1-t0)*(W0-li-re-12);
    let a=Math.min(...(o.frei?[]:[0]),...q.map(x=>x.p)),b=Math.max(...(o.frei?[]:[0]),...q.map(x=>x.p));const eng=o.n?.8:8;if(b-a<eng){b+=eng/2;a-=eng/2}const st=[...(o.n?[.2,.5,1]:[]),2,5,10,20,25,50,100,200].find(s=>(b-a)/s<=3.6)||500;a=Math.floor(a/st)*st;b=Math.ceil(b/st)*st;const Y=v=>H-un-(v-a)/(b-a)*(H-un-ob);
    const R=[];for(let v=a;v<=b+st/10;v+=st)R.push(Math.round(v*10)/10);const mon=[];{const d=new Date(t0);d.setDate(1);d.setMonth(d.getMonth()+1);let alt=-99;for(;d<=t1;d.setMonth(d.getMonth()+1)){const x=li+4+(d-t0)/(t1-t0)*(W0-li-re-12);if(x-alt>44&&x<W0-re-14){mon.push([x,d.toLocaleDateString('de-DE',{month:'short'}).replace('.','')]);alt=x}}}
    const P=q.map((x,i)=>[X(i),Y(x.p)]),n=P.at(-1),pf='M'+P.map(z=>z.map(y=>y.toFixed(1)).join(' ')).join('L');
    e.innerHTML=`<svg viewBox="0 0 ${W0} ${H}" width="${W0}" height="${H}" aria-hidden="true">${R.map(v=>`<path class="gitter${v==0&&!o.frei?' null':''}" d="M${li} ${Y(v).toFixed(1)}H${W0-re}"/><text x="${W0-re+8}" y="${(Y(v)+4.500).toFixed(1)}">${zahl(v)}</text>`).join('')}${mon.map(([x,t])=>`<text x="${x.toFixed(1)}" y="${H-6}">${esc(t)}</text>`).join('')}
      ${o.frei?'':`<path class="flaeche" d="${pf}L${n[0].toFixed(1)} ${Y(Math.max(a,0)).toFixed(1)}L${P[0][0].toFixed(1)} ${Y(Math.max(a,0)).toFixed(1)}Z"/>`}<path class="linie" d="${pf}"/><path class="faden" d="M0 ${ob}V${H-un}" hidden/><circle class="punkt" cx="${n[0].toFixed(1)}" cy="${n[1].toFixed(1)}" r="5"/></svg><div class="zettel" hidden><b></b><span></span></div>`;
    const f=$('.faden',e),c=$('.punkt',e),z=$('.zettel',e),hin=ev=>{const r=e.getBoundingClientRect(),x=ev.clientX-r.left;let i=0;P.forEach((y,k)=>{if(Math.abs(y[0]-x)<Math.abs(P[i][0]-x))i=k});f.toggleAttribute('hidden',false);f.setAttribute('transform',`translate(${P[i][0].toFixed(1)} 0)`);c.setAttribute('cx',P[i][0]);c.setAttribute('cy',P[i][1]);const v=q[i].p;z.hidden=false;$('b',z).textContent=zahl(v);$('span',z).textContent=`${kurzTag(q[i].tag)}: ${sag(q[i])}`;const b=z.offsetWidth;z.style.transform=`translate(${Math.max(0,Math.min(W0-b,P[i][0]-b/2)).toFixed(0)}px,0)`};
    e.onpointerdown=ev=>{try{e.setPointerCapture(ev.pointerId)}catch{}hin(ev)};e.onpointermove=ev=>{if(ev.pointerType=='mouse'||ev.buttons)hin(ev)}}

  /* ---------- Koerpergewicht ---------- */
  const kg1=x=>x.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});let wahl=null;
  function waage(){const k=D.kilos(),l=k.at(-1),heut=D.tag(),da=l?.tag==heut,q=k.map(e=>({tag:e.tag,p:e.kg})),t=D.kiloTrend(),x=wahl??l?.kg??null;
    innen.innerHTML=`<h1>Gewicht</h1><p class="unter">Einmal pro Woche reicht: morgens, vor dem Essen. Von Tag zu Tag ist bis zu 1 kg Unterschied normal.</p>
     <form id="w-form" class="waage"><div class="stepper"><button type="button" data-d="-1" aria-label="0,1 kg weniger"${x==null?' disabled':''}>${I(MINUS)}</button><label><input id="w-kg" inputmode="decimal" autocomplete="off" aria-label="Gewicht in Kilo" placeholder="70,0" value="${x==null?'':kg1(x)}"><small>kg</small></label><button type="button" data-d="1" aria-label="0,1 kg mehr"${x==null?' disabled':''}>${I(PLUS)}</button></div><button class="haupt" id="w-ok">${da?'Heute ändern':'Für heute eintragen'}</button></form><p class="leise" id="w-info" role="status"></p>
     ${q.length>1?`<div id="kurve" class="kurve" role="img" aria-label="Gewicht von ${kg1(q[0].p)} auf ${kg1(l.kg)} Kilo in ${q.length} Einträgen"></div>`:''}
     <p class="unter">${t?esc(W.kiloSatz(D,D.figur()?.kfa)):l?'Sobald zwischen zwei Einträgen zwei Wochen liegen, siehst du hier, wohin es geht.':'Dein Gewicht zeigt dir, ob du genug isst, um Muskeln aufzubauen.'}</p>
     ${k.length?`<h2>Einträge</h2><ul class="liste knoepfe">${k.slice().reverse().map(e=>`<li><button data-weg="${e.tag}"><span><b>${kg1(e.kg)} kg</b><small>${esc(kurzTag(e.tag))}</small></span><em></em></button></li>`).join('')}</ul><p class="leise">Vertippt? Tippe auf einen Eintrag, um ihn zu löschen.</p>`:''}`;
    if(q.length>1)kurve($('#kurve'),q,()=>'gewogen',{frei:1,e:' kg',n:1});
    const f=$('#w-kg'),lies=()=>{const v=+f.value.trim().replace(',','.');return v>=30&&v<=250?Math.round(v*10)/10:null};
    $('#w-form').onsubmit=e=>{e.preventDefault();const v=lies();if(v==null)return $('#w-info').textContent='Bitte ein Gewicht in Kilo eintragen, zum Beispiel 72,5.';wahl=null;D.kiloSetzen(v);f.blur();nochmal();$('#w-info').textContent='Gespeichert. Bleibt nur auf deinem Gerät.'};
    innen.onclick=e=>{const b=e.target.closest('.stepper button'),w=e.target.closest('[data-weg]');if(b){const v=lies();if(v!=null){wahl=Math.round((v+.1*b.dataset.d)*10)/10;f.value=kg1(wahl)}}
      else if(w){if(w.dataset.ja){D.kiloSetzen(null,w.dataset.weg);nochmal()}else{w.dataset.ja=1;$('em',w).textContent='Löschen?'}}}}

  /* ---------- Tagebuch ---------- */
  const dauer=s=>{const m=Math.round((s.ende-s.beginn)/6e4);return m>4&&m<240?`${m} Min`:''},saetze=s=>Object.entries(s.ueb).reduce((a,[id,x])=>a+(PLAN[id]?.art=='lauf'?0:x.length),0);
  function buch(){const S=D.daten().sitzungen,n=S.length,heut=D.tag(),W0=Math.max(8,Math.min(26,Math.floor((innen.clientWidth-40+4)/19))),mo=D.montag(),von=new Date(mo);von.setDate(von.getDate()-7*(W0-1));const da=new Map();S.forEach(s=>da.set(s.tag,s));
    const erst=S.reduce((a,s)=>s.tag<a?s.tag:a,heut);let z='',mt='',altM=-1,letzt=-9;for(let w=0;w<W0;w++){const d0=new Date(von);d0.setDate(d0.getDate()+w*7);if(d0.getMonth()!=altM){const nx=new Date(d0);nx.setDate(nx.getDate()+14);if(w-letzt>2&&w<W0-1&&(w||nx.getMonth()==d0.getMonth())){mt+=`<span style="grid-column:${w+1}">${d0.toLocaleDateString('de-DE',{month:'short'}).replace('.','')}</span>`;letzt=w}altM=d0.getMonth()}
      for(let k=0;k<6;k++){const d=new Date(d0);d.setDate(d.getDate()+k);const t=D.tag(d),s=da.get(t);z+=`<i class="${s?'da':t>heut||t<erst?'spaeter':''}${t==heut?' heute':''}"></i>`}}
    const kg=S.reduce((a,s)=>a+W.bewegt(s.ueb),0);let monat='';
    innen.innerHTML=`<h1>Tagebuch</h1><p class="unter">${n?`${n} ${n==1?'Einheit':'Einheiten'} seit dem ${esc(W.seit(erst))}${kg?`, ${W.masse(kg)} bewegt`:''}.`:'Hier sammelt sich jedes Training. Das erste fehlt noch.'}</p>
     <div class="raster" role="img" aria-label="${S.filter(s=>s.tag>=D.tag(von)).length} Trainingstage in den letzten ${W0} Wochen"><div class="monate" style="grid-template-columns:repeat(${W0},1fr)">${mt}</div><div class="felder" style="grid-template-columns:repeat(${W0},1fr)">${z}</div></div><p class="leise">Jede Spalte ist eine Woche, Montag oben, Samstag unten.</p>
     <ul class="liste knoepfe">${S.map((s,i)=>[s,i]).reverse().map(([s,i])=>{const m=D.ausTag(s.tag).toLocaleDateString('de-DE',{month:'long',year:'numeric'}),k=m!=monat?`<li class="monat">${esc(m)}</li>`:'';monat=m;return`${k}<li><button data-i="${i}"><span><b>${esc(tagPlan(s.wt,s.ohne)?.typ||'Training')}</b><small>${esc([kurzTag(s.tag),dauer(s),saetze(s)?`${saetze(s)} Sätze`:'',s.kurz?'kurz':''].filter(Boolean).join(' · '))}</small></span>${I(PFEIL)}</button></li>`}).join('')}</ul>
     <details><summary>Training nachtragen</summary><p>Handy vergessen? Wähl den Tag. Eingetragen werden deine letzten Werte, danach kannst du sie anpassen.</p><label class="datum">Tag<input type="date" id="n-tag" max="${heut}" value="${heut}"></label><button class="neben breit" id="n-ok">Eintragen</button><p class="leise" id="n-info" role="status"></p></details>`;
    innen.onclick=e=>{const b=e.target.closest('button[data-i]');if(b){const s=S[+b.dataset.i];an=null;weiter(langTag(s.tag),()=>einheit(s))}
      else if(e.target.closest('#n-ok')){const t=$('#n-tag').value,i=$('#n-info');if(!t||t>heut)return i.textContent='Bitte einen Tag wählen, der nicht in der Zukunft liegt.';const wt=D.ausTag(t).getDay();if(!tagPlan(wt,D.ohne(t)))return i.textContent=`Am ${TAGNAME[wt]} steht nichts im Plan. Nimm den Tag, dessen Training du gemacht hast.`;
        let s=D.daten().sitzungen.find(x=>x.tag==t);if(!s){const u=D.ausTag(t).getTime()+18*36e5;s={tag:t,wt,beginn:u,ende:u,nach:1,...(D.ohne(t)?{ohne:1}:{}),ueb:Object.fromEntries(tagPlan(wt,D.ohne(t)).ueb.map(id=>[id,PLAN[id].art=='lauf'?[[0,(id=='laufen'?D.laufPlan(t).min:PLAN[id].minuten)*60]]:D.vorlage(id)]))};D.eintragen(s)}an=null;weiter(langTag(t),()=>einheit(s))}}}
  let an=null; // gewaehlter Satz [Uebung, Nummer]
  function einheit(s){const st=(was,w,e)=>`<div class="stepper"><button data-w="${was}" data-d="-1" aria-label="weniger">${I(MINUS)}</button><div><b>${w}</b><small>${e}</small></div><button data-w="${was}" data-d="1" aria-label="mehr">${I(PLUS)}</button></div>`;
    innen.innerHTML=`<h1>${esc(tagPlan(s.wt,s.ohne)?.typ||'Training')}</h1><p class="unter">${esc([dauer(s),W.bewegt(s.ueb)?`${W.masse(W.bewegt(s.ueb))} bewegt`:'',s.nach?'nachgetragen':''].filter(Boolean).join(' · ')||langTag(s.tag))}</p><p class="leise">Tippe auf einen Satz, um ihn zu ändern. Die App rechnet danach mit den neuen Werten weiter.</p>
     ${Object.entries(s.ueb).map(([id,x])=>{const p=PLAN[id];if(!p)return'';const lauf=p.art=='lauf',k=an?.[0]==id?an[1]:-1,y=x[k];return`<div class="tb-ueb"><h3>${esc(p.name)}</h3><div class="chips">${x.map((z,i)=>`<button data-u="${id}" data-k="${i}" aria-pressed="${i==k}">${lauf?D.laufText(z):`${z[1]}${p.art=='zeit'?' s':''}${D.gewicht(p,z[0])?`<small>${D.gewicht(p,z[0])}</small>`:''}`}</button>`).join('')}</div>${y?`<div class="stell">${lauf?st('w',Math.round(y[1]/60),'Minuten')+st('g',y[0]||'–','Ø Puls')+st('km',y[2]?y[2].toLocaleString('de-DE',{minimumFractionDigits:1}):'–','km'):st('w',y[1],p.art=='zeit'?'Sek.':'Wdh.')+(p.art=='platte'||p.art=='kg'||p.extra?st('g',y[0],p.art=='platte'?`≈ ${y[0]*5} kg`:'kg'):'')}</div><button class="textknopf" data-weg="1">${lauf?'Lauf':'Diesen Satz'} entfernen</button>`:''}</div>`}).join('')}
     <button class="neben breit" id="e-weg">Einheit löschen</button>`;
    innen.onclick=e=>{const c=e.target.closest('.chips button'),b=e.target.closest('.stepper button');if(c){an=an?.[0]==c.dataset.u&&an[1]==+c.dataset.k?null:[c.dataset.u,+c.dataset.k];nochmal()}
      else if(b){const p=PLAN[an[0]],x=s.ueb[an[0]][an[1]],d=+b.dataset.d;if(b.dataset.w=='km')x[2]=x[2]?Math.round(Math.min(30,Math.max(.5,x[2]+d*.1))*10)/10:6;else if(b.dataset.w=='g')x[0]=p.art=='lauf'?(x[0]?Math.min(210,Math.max(60,x[0]+d)):140):Math.max(p.extra?0:1,x[0]+d);else x[1]=p.art=='lauf'?Math.max(60,(Math.round(x[1]/60)+d)*60):Math.max(1,x[1]+d*(p.art=='zeit'?5:1));D.sichern();const w=b.dataset.w;nochmal();$(`.stepper button[data-w=${w}][data-d="${d}"]`,innen)?.focus({preventScroll:true})}
      else if(e.target.closest('[data-weg]')){const x=s.ueb[an[0]];x.splice(an[1],1);if(!x.length)delete s.ueb[an[0]];an=null;if(!Object.keys(s.ueb).length){D.austragen(s);return zu()}D.sichern();nochmal()}
      else{const w=e.target.closest('#e-weg');if(w){if(w.dataset.ja){D.austragen(s);an=null;zu()}else{w.dataset.ja=1;w.classList.add('warn');w.textContent='Wirklich löschen? Noch einmal tippen'}}}}}

  /* ---------- Die Woche an der Figur ---------- */
  let gew=-1,rueck=0;const seite=$('#muskeln');
  function woche(){gew=-1;rueck=0;$('#start').hidden=true;seite.hidden=false;seite.prepend($('#halter'));scrollTo(0,0);zeige();$('#m-blatt').scrollTop=0;wocheMalen(true)}
  const kam={von:[-30,5,2.7],bis:[14,5,2.35],ziel:[0,1.24,0]};let lage=kam.bis,ziel0=kam.ziel;
  function wocheMalen(neu){const mo=D.montag();mo.setDate(mo.getDate()-7*rueck);const w=wochenSaetze(D,mo),f=farbkarte(w),d=x=>x.toLocaleDateString('de-DE',{day:'numeric',month:'long'}),k=w.S.reduce((a,s)=>a+W.bewegt(s.ueb),0),fertig=w.g.filter(voll).length;
    $('#m-titel').textContent=rueck?rueck==1?'Letzte Woche':`Vor ${rueck} Wochen`:'Deine Woche';$('#m-info').textContent=`${w.mo.getMonth()==w.bis.getMonth()?w.mo.getDate()+'.':d(w.mo)} bis ${d(w.bis)}`;
    $('#m-werte').innerHTML=`<div><b>${(n=>`${n} von ${Math.max(n,w.soll)}`)(new Set(w.S.map(s=>s.wt)).size)}</b><small>Einheiten</small></div><div><b>${w.S.reduce((a,s)=>a+saetze(s),0)}</b><small>Sätze</small></div><div><b>${k?W.masse(k).replace(' Tonnen','&nbsp;t'):'0&nbsp;kg'}</b><small>bewegt</small></div>`;
    $('#m-liste').innerHTML=w.g.map((x,i)=>{const p=Math.min(100,x.ist/x.soll*100),v=voll(x);return`<button data-i="${i}" aria-pressed="${i==gew}" aria-label="${x.n}: ${Math.round(x.ist)} von ${Math.round(x.soll)} Sätzen${v?', geschafft':''}"><span>${x.n}</span><i><u class="${v?'voll':''}" style="width:${p.toFixed(0)}%"></u></i><b>${v?I(HAKEN):''}${Math.round(x.ist)}${x.soll?`<small>/${Math.round(x.soll)}</small>`:''}</b></button>`}).join('')+`<div class="nur"><span>Ausdauer</span><i><u class="${w.min>=w.sollMin*.9?'voll':''}" style="width:${Math.min(100,w.min/w.sollMin*100).toFixed(0)}%"></u></i><b>${Math.round(w.min)}<small>/${w.sollMin} Min</small></b></div>`;
    $('#m-vor').disabled=!D.daten().sitzungen.some(s=>s.tag<D.tag(mo));$('#m-nach').disabled=!rueck;
    const g=GRUPPE[gew],z=g?g[2]:kam.bis,zi=g?g[3]:kam.ziel,alt=lage,altZ=ziel0,karte=g?Object.fromEntries(g[1].filter(m=>f[m]).map(m=>[m,f[m]])):f;
    bereit.then(()=>B.karte({karte,von:neu?kam.von:alt,bis:z,ziel:zi,ziel0:neu?zi:altZ,linien:g?g[1].slice(0,3):[],haupt:g&&voll(w.g[gew])?g[1]:[],dauer:ruhig?0:neu?2200:1100}));lage=z;ziel0=zi}
  $('#m-liste').onclick=e=>{const b=e.target.closest('button');if(!b)return;gew=gew==+b.dataset.i?-1:+b.dataset.i;wocheMalen()};
  $('#m-vor').onclick=()=>{rueck++;wocheMalen()};$('#m-nach').onclick=()=>{rueck--;wocheMalen()};$('#m-zu').onclick=()=>{seite.hidden=true;zurStart()};
  return{verlauf:id=>auf(PLAN[id].name,()=>verlauf(id)),buch:()=>auf('Tagebuch',buch),eintrag:s=>{an=null;auf(langTag(s.tag),()=>einheit(s))},waage:()=>{wahl=null;auf('Gewicht',waage)},woche,offen:()=>!box.hidden}}
