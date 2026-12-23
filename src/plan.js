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
 curls:{name:'Bizeps Curls',saetze:2,von:10,bis:12,tempo:[2,1,3],pause:30,art:'kg',stand:S(2,9,12),weg:'Heben',zusatz:'je Seite',tipp:'Eine Hantel: erst der schwächere Arm, dann gleich viele mit dem anderen. Kein Schwung.'},
 hammercurls:{name:'Hammer Curls',saetze:2,von:10,bis:12,tempo:[2,1,3],pause:30,art:'kg',stand:S(2,10,10),weg:'Heben',zusatz:'je Seite',tipp:'Eine Hantel: erst der schwächere Arm, dann der andere. Daumen zeigt nach oben, Handgelenk gerade.'},
 deadbug:{name:'Dead Bug',saetze:3,von:12,bis:12,pause:30,art:'koerper',stand:S(3,0,12),tipp:'Unterer Rücken bleibt die ganze Zeit am Boden.'},
 beinheben:{name:'Leg Raises',saetze:3,von:15,bis:15,pause:60,art:'koerper',extra:1,stand:S(3,0,15),tipp:'Nur so tief absenken, wie der Rücken am Boden bleibt. Gewicht zwischen die Füße klemmen.'},
 russiantwist:{name:'Russian Twists',saetze:3,von:20,bis:20,pause:45,art:'koerper',extra:1,stand:S(3,0,20),tipp:'Hantel mit beiden Händen halten und aus dem Oberkörper drehen.'},
 sideplank:{name:'Side Plank',saetze:2,von:60,bis:60,pause:30,art:'zeit',stand:S(2,0,60),zusatz:'je Seite',tipp:'Ellenbogen unter die Schulter, Hüfte oben halten.'},
 // Dauer, Tempo und Runden setzt speicher.js jede Woche neu, siehe laufPlan
 laufen:{name:'Lockerer Lauf',art:'lauf',minuten:30,zuegig:0,phasen(){const z=this.zuegig;return z?[['Locker',(this.minuten-z)*60],['Zügig',z*60]]:[['Laufen',this.minuten*60]]},get kurz(){return this.zuegig?`${this.minuten} Min · die letzten ${this.zuegig} zügig, Puls um 160`:`${this.minuten} Min · Puls um 140, ganze Sätze gehen`}},
 intervalle:{name:'Intervallsprints',art:'lauf',runden:6,get minuten(){return Math.round(20+this.runden*175/60)},phasen:r=>[['Einlaufen',600],...Array.from({length:r},(_,i)=>[['Schnell',25,i+1],['Gehen',150,i+1]]).flat(),['Auslaufen',600]],kurz:'6 bis 10 Runden · 25 s schnell, 2:30 Min gehen'}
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
export const tagPlan=(t,ohne)=>(ohne?OHNE:TAGE)[t]||null;
export const TAGNAME=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
// Kurze Version fuer Tage ohne Zeit oder Lust: das Wichtigste, der Rest darf ausfallen
export const KURZ={1:['brustpresse','seitheben'],2:['latzug','curls'],3:['beinheben','sideplank'],4:['brustpresse','seitheben'],5:['rudern','hammercurls'],6:['beinheben','sideplank']};
export const kurzPlan=(t,ohne)=>ohne?KURZ[3]:KURZ[t];
