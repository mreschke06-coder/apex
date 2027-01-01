// Trainingsplan. stand = Werte aus deinen Notizen (Gewicht, Wiederholungen je Satz).
const S=(n,g,w)=>Array.from({length:n},()=>[g,w]);
export const PLAN={
 brustpresse:{name:'Brustpresse',saetze:3,von:6,bis:10,tempo:[2,1,3],pause:150,art:'platte',stand:[[9,10],[9,10],[8,7]],weg:'Drücken',tipp:'Schulterblätter an die Lehne, Ellenbogen leicht unter Schulterhöhe.'},
 brustpresseEinarm:{name:'Brustpresse einarmig',saetze:2,von:10,bis:10,tempo:[2,0,3],pause:60,art:'platte',stand:S(2,2,10),weg:'Drücken',zusatz:'je Seite',tipp:'Rumpf bleibt gerade, nicht zur Seite mitdrehen.'},
 schulterdruecken:{name:'Schulterdrücken',saetze:2,von:6,bis:10,pause:120,art:'platte',stand:S(2,2,7),weg:'Drücken',tipp:'Bauch fest, nicht ins Hohlkreuz gehen.'},
 trizeps:{name:'Trizeps Pushdown',saetze:3,von:12,bis:12,tempo:[1,0,3],pause:75,art:'platte',stand:S(3,2,12),weg:'Drücken',tipp:'Oberarme bleiben am Körper, unten das Seil auseinanderziehen.'},
 trizepsKopf:{name:'Trizeps über Kopf',saetze:3,von:12,bis:15,tempo:[1,0,3],pause:75,art:'platte',stand:S(3,1,12),weg:'Strecken',tipp:'Rücken zum Gerät. Oberarme neben die Ohren, nur die Unterarme bewegen sich.'},
 seitheben:{name:'Seitheben am Kabel',saetze:4,von:12,bis:15,tempo:[2,1,3],pause:30,art:'platte',stand:S(4,1,15),weg:'Heben',zusatz:'je Seite',tipp:'Mit dem Ellenbogen führen, höchstens bis Schulterhöhe.'},
 latzug:{name:'Latzug breit',saetze:3,von:8,bis:12,tempo:[1,1,3],pause:120,art:'platte',stand:S(3,8,12),weg:'Ziehen',tipp:'Erst die Schultern nach unten, dann die Ellenbogen ziehen.'},
 rudern:{name:'Reverse-Rücken',saetze:3,von:10,bis:12,tempo:[1,1,3],pause:120,art:'platte',stand:S(3,8,12),weg:'Ziehen',tipp:'Brust bleibt an der Lehne, hinten die Schulterblätter zusammen.'},
 facepull:{name:'Face Pull',saetze:3,von:12,bis:15,tempo:[1,1,3],pause:75,art:'platte',stand:S(3,3,15),weg:'Ziehen',tipp:'Zurücklehnen, zur Stirn ziehen, Hände am Ende neben die Ohren.'},
 curls:{name:'Bizeps Curls',auch:'curls37',saetze:2,von:10,bis:12,tempo:[2,1,3],pause:30,art:'kg',stand:S(2,9,12),weg:'Heben',zusatz:'je Seite',tipp:'Eine Hantel: erst der schwächere Arm, dann gleich viele mit dem anderen. Kein Schwung.'},
 hammercurls:{name:'Hammer Curls',saetze:2,von:10,bis:12,tempo:[2,1,3],pause:30,art:'kg',stand:S(2,10,10),weg:'Heben',zusatz:'je Seite',tipp:'Eine Hantel: erst der schwächere Arm, dann der andere. Daumen zeigt nach oben, Handgelenk gerade.'},
 deadbug:{name:'Dead Bug',saetze:3,von:12,bis:12,pause:30,art:'koerper',stand:S(3,0,12),tipp:'Ausatmen, unteren Rücken fest in den Boden drücken. Hebt er ab, streck das Bein höher in die Luft.'},
 beinheben:{name:'Leg Raises',saetze:3,von:15,bis:15,pause:60,art:'koerper',extra:1,stand:S(3,0,15),tipp:'Rücken fest in den Boden drücken und nur so tief absenken, wie er unten bleibt, am Anfang etwa 45 Grad. Zu schwer? Kein Gewicht, Knie anwinkeln.'},
 russiantwist:{name:'Russian Twists',saetze:3,von:20,bis:20,pause:45,art:'koerper',extra:1,stand:S(3,0,20),tipp:'Hantel mit beiden Händen halten und aus dem Oberkörper drehen.'},
 sideplank:{name:'Side Plank',saetze:2,von:60,bis:60,pause:30,art:'zeit',stand:S(2,0,60),zusatz:'je Seite',tipp:'Ellenbogen unter die Schulter, Hüfte oben halten. Po anspannen und die Hüfte nach vorn schieben.'},
 // Die naechsten drei stehen nur im Plan, wenn die Empfehlung uebernommen ist, siehe RAT
 unterarmstuetz:{name:'Langer Unterarmstütz',saetze:2,von:20,bis:20,auf:5,max:40,pause:90,art:'zeit',stand:S(2,0,20),tipp:'Ellenbogen ein Stück vor die Schultern, Po anspannen, Becken nach hinten kippen.'},
 hueftheber:{name:'Side Plank Hüftheber',saetze:2,von:10,bis:15,max:15,pause:45,art:'koerper',stand:S(2,0,10),zusatz:'je Seite',tipp:'Hüfte langsam fast bis zur Matte senken, dann hoch, bis der Körper gerade ist.'},
 // folge = Wiederholungen je Stufe: erst alle Stufen mit dem einen Arm, dann mit dem anderen. auch = dieselbe Uebung in anderer Form. zaehlt = Anteil eines Satzes fuer die Wochenziele: eine Runde ersetzt 2 Saetze.
 curls37:{name:'Bizeps Curls 3-7',folge:[3,4,5,6,7],auch:'curls',zaehlt:.4,saetze:5,von:3,bis:7,tempo:[2,1,3],pause:15,art:'kg',stand:[[8,3],[8,4],[8,5],[8,6],[8,7]],weg:'Heben',zusatz:'je Seite',tipp:'Erst alle 5 Sätze mit dem schwächeren Arm, dann alle mit dem anderen. Das Gewicht bleibt gleich. Kein Schwung.'},
 // Dauer, Tempo und Runden setzt speicher.js jede Woche neu, siehe laufPlan
 laufen:{name:'Lockerer Lauf',art:'lauf',minuten:30,zuegig:0,phasen(){const z=this.zuegig;return z?[['Locker',(this.minuten-z)*60],['Zügig',z*60]]:[['Laufen',this.minuten*60]]},get kurz(){return this.zuegig?`${this.minuten} Min · die letzten ${this.zuegig} zügig, Puls 165 bis 170`:`${this.minuten} Min · Puls 150 bis 160, ganze Sätze gehen`}},
 intervalle:{name:'Intervallsprints',art:'lauf',runden:6,get minuten(){return Math.round(this.phasen(this.runden).reduce((a,x)=>a+x[1],0)/60)},
  // teile = [Anzahl, 1 fuer 4-Minuten-Teile] aus der Empfehlung, sonst Sprints
  phasen(r){const[n,vier]=this.teile||[r],je=i=>{if(!this.teile)return[['Schnell',25,`Runde ${i} von ${n}`],['Gehen',150,`Runde ${i} von ${n}`]];const w=`${vier?'Teil':'Block'} ${i} von ${n}`;return[...vier?[['Schnell',240,w]]:Array.from({length:5},()=>[['Locker',30,w],['Mittel',20,w],['Schnell',10,w]]).flat(),...i<n?[['Gehen',vier?180:120]]:[]]};return[['Einlaufen',600],...Array.from({length:n},(_,i)=>je(i+1)).flat(),['Auslaufen',600]]},
  get kurz(){const t=this.teile;return!t?'6 bis 10 Runden · 25 s schnell, 2:30 Min gehen':t[1]?`${t[0]} × 4 Min · Stufe 7 bis 8 von 10`:`${t[0]} Blöcke 10-20-30 · Stufe 7 von 10`}}
};
// Russian Twists sind seit Dezember 2026 raus. Der Eintrag oben bleibt, damit alte Trainings im Tagebuch lesbar sind.
const core=['deadbug','beinheben','sideplank'];
export const TAGE={
 1:{typ:'Push',info:'Brust, Schultern, Trizeps',ueb:['brustpresse','brustpresseEinarm','schulterdruecken','trizeps','seitheben']},
 2:{typ:'Pull',info:'Rücken, hintere Schulter, Bizeps',ueb:['latzug','rudern','facepull','curls']},
 3:{typ:'Core + Cardio',info:'Bauch und lockerer Lauf',ueb:[...core,'laufen']},
 5:{typ:'Pull',info:'Rücken, hintere Schulter, Bizeps',ueb:['latzug','rudern','facepull','hammercurls']},
 6:{typ:'Core + Cardio',info:'Bauch und Intervallsprints',ueb:[...core,'intervalle']}};
// Donnerstag wie Montag, nur der Trizeps wird in der Dehnung trainiert
TAGE[4]={...TAGE[1],ueb:TAGE[1].ueb.map(u=>u=='trizeps'?'trizepsKopf':u)};
// Ohne Studio (Ferien, Reise): erst laufen, dann Bauch, damit der Rumpf beim Laufen frisch ist. Nach jedem Lauf ein freier Tag.
const LAUFTAG={typ:'Laufen + Core',info:'Erst locker laufen, dann Bauch',ueb:['laufen',...core]};
export const OHNE={1:LAUFTAG,3:LAUFTAG,5:{typ:'Sprints + Core',info:'Sprints mit Gehpausen, dann Bauch',ueb:['intervalle',...core]}};
// tausch: locker statt Sprints oder umgekehrt. Dafuer gilt der Plan des anderen Lauftags, sonst unterscheiden sich die beiden nicht.
const ANDERS=[{3:6,6:3},{1:5,3:5,5:1}];
export const tagPlan=(t,ohne,tausch)=>(ohne?OHNE:TAGE)[tausch&&ANDERS[+!!ohne][t]||t]||null;
export const TAGNAME=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
// Kurze Version fuer Tage ohne Zeit oder Lust: das Wichtigste, der Rest darf ausfallen
export const KURZ={1:['brustpresse','seitheben'],2:['latzug','curls'],3:['beinheben','sideplank'],4:['brustpresse','seitheben'],5:['rudern','hammercurls'],6:['beinheben','sideplank']};
export const kurzPlan=(t,ohne)=>ohne?KURZ[3]:KURZ[t];
// Empfehlungen aus dem Abgleich mit den Studien. Der Plan bleibt, wie er ist, bis eine in der Uebung uebernommen wird.
// Schluessel = Uebung mit der Karte (sonst bei), neu = andere Werte, wird = andere Uebungen an dieser Stelle, zurueck = wo man sie zuruecknimmt, ab = erst nach so vielen Einheiten, abTag = erst ab diesem Tag
const mehr='Mehr Platz, bis die nächste Platte passt.';
export const RAT={
 brustpresse:{text:'6 bis 12 Wiederholungen',grund:mehr,neu:{bis:12}},
 brustpresse4:{bei:'brustpresse',ab:8,text:'ein 4. Satz',grund:'Deine Brust verträgt jetzt etwas mehr. Nur, wenn deine Zahlen zuletzt nicht gefallen sind.',neu:{saetze:4},weg:'4. Satz dazu'},
 brustpresseEinarm:{text:'diese Übung weglassen',grund:'Vermutlich zu leicht, damit die Sätze zählen. Teste es: Schaffst du in einem Satz 15 oder mehr, dann raus damit.',wird:{brustpresseEinarm:[]},zurueck:'brustpresse',weg:'Einarmige Brustpresse weggelassen'},
 schulterdruecken:{text:'6 bis 12 Wiederholungen',grund:mehr,neu:{bis:12}},
 trizeps:{text:'10 bis 15 Wiederholungen',grund:'Erst mehr Wiederholungen, dann mehr Gewicht. Genau 12 bremst dich dabei.',neu:{von:10,bis:15}},
 trizepsKopf:{text:'10 bis 15 Wiederholungen',grund:'Mit der nächsten Platte sind 12 am Anfang oft zu viel.',neu:{von:10}},
 seitheben:{text:'12 bis 20 Wiederholungen',grund:'Die nächste Platte ist hier ein großer Sprung. Mehr Wiederholungen bringen dich hin.',neu:{bis:20}},
 rudern:{text:'8 bis 12 Wiederholungen',grund:'10 bis 12 ist zu eng, wenn du eine Platte mehr nimmst.',neu:{von:8}},
 facepull:{text:'12 bis 20 Wiederholungen',grund:'Die nächste Platte ist hier ein großer Sprung. Mehr Wiederholungen bringen dich hin.',neu:{bis:20}},
 curls:{text:'8 bis 12 Wiederholungen',grund:'So hast du Platz, wenn du 1 kg mehr nimmst.',neu:{von:8}},
 curls37:{bei:'curls',abTag:'2027-02-01',text:'3-7-Methode probieren',grund:'Statt 2 Sätzen eine Runde je Arm: 3, 4, 5, 6 und 7 Wiederholungen mit demselben Gewicht, dazwischen nur 15 Sekunden. Das ist kurz und hart, darum startest du 1 kg leichter. Nach 6 bis 8 Wochen vergleichst du. Zieht es im Ellenbogen, geh zurück zu den normalen Sätzen.',wird:{curls:['curls37']},zurueck:'curls37',weg:'3-7-Methode übernommen'},
 hammercurls:{text:'8 bis 12 Wiederholungen',grund:'So hast du Platz, wenn du 1 kg mehr nimmst.',neu:{von:8}},
 deadbug:{text:'nur noch zum Aufwärmen',grund:'1 × 8 reicht, denn Dead Bug ist zu leicht, um Muskeln aufzubauen. Dafür kommt der lange Unterarmstütz dazu, der trifft den Bauch härter.',neu:{saetze:1,von:8,bis:8,max:8,zusatz:'je Seite',start:S(1,0,8),tipp:'Ganz langsam, zum Aufwärmen. Hebt der untere Rücken ab, streck das Bein höher in die Luft.'},wird:{beinheben:['beinheben','unterarmstuetz']}},
 beinheben:{text:'8 bis 12 mit mehr Pause',grund:'Lieber weniger, dafür sauber und schwer. Mit 2 Min Pause hältst du auch im 2. und 3. Satz durch.',neu:{von:8,bis:12,pause:120,start:S(3,0,10),tipp:'Oben das Becken einrollen. Nur so tief absenken, wie der Rücken am Boden bleibt, am Anfang etwa 45 Grad. Zu schwer? Knie anwinkeln. Zu leicht? Tiefer, später Gewicht.'}},
 sideplank:{text:'Hüfte heben statt halten',grund:'2 × 10 bis 15 je Seite. Das lässt sich besser steigern als immer länger halten. Bleib dabei ohne Zusatzgewicht.',wird:{sideplank:['hueftheber']},zurueck:'hueftheber'},
 laufen:{text:'erst bei 40 Min bleiben',grund:'Danach langsam bis 45 Min. Nie länger und schneller zugleich. Der zügige Schluss kommt später dazu, mit 10 und dann 15 Min.',neu:{tipp:'Im Studio-Plan passt montags nach dem Krafttraining freiwillig noch ein kurzer Lauf: 20 Min ganz locker.'}},
 intervalle:{text:'Blöcke statt Sprints',grund:'Mit Stufe 7 von 10, da gehen noch ein paar Wörter. Nach drei Wochen werden 4-Minuten-Teile daraus. Der Bauch kommt danach.',neu:{name:'Schneller Lauf',tipp:'Starte erst wieder, wenn ein ganzer Satz geht. Zieht es hinten im Oberschenkel, ist für heute Schluss.',technik:['10 Minuten so langsam einlaufen, dass ganze Sätze gehen.','Ein Block sind fünfmal 30 Sekunden locker, 20 mittel und 10 schnell. Später sind es 4-Minuten-Teile in einem Tempo, das du bis zum Schluss hältst. Dazwischen gehst du.','Zu schnell anfangen. Stufe 7 von 10 reicht: Ein paar Wörter gehen noch.']}}
};
const LISTEN=[...Object.values(TAGE),...Object.values(OHNE)].map(t=>[t,t.ueb]),KURZ0={...KURZ};
for(const[k,r]of Object.entries(RAT)){r.bei??=k;r.alt=Object.fromEntries(['seit',...Object.keys(r.neu||{})].map(x=>[x,PLAN[r.bei][x]]))}
// an = {Schluessel: Tag}. Mit start zaehlen fuer die Vorgabe nur Einheiten ab diesem Tag, alte passen nicht mehr dazu.
export function ratStellen(an){for(const[k,r]of Object.entries(RAT))Object.assign(PLAN[r.bei],an[k]?{...r.neu,...(r.neu?.start?{seit:an[k]}:{})}:r.alt);
  const wird=id=>{for(const k in RAT)if(an[k]&&RAT[k].wird?.[id])return RAT[k].wird[id];return[id]};
  for(const[t,u]of LISTEN){t.ueb=u.flatMap(wird);if(an.intervalle&&u.includes('intervalle'))t.ueb=['intervalle',...t.ueb.filter(x=>x!='intervalle')]}
  for(const t in KURZ)KURZ[t]=KURZ0[t].map(id=>wird(id)[0]||id)}
