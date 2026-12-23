// Die Frage vor dem Training. Alle Zahlen sind echt: aus Studien oder aus dem Kalender gerechnet.
// 17 von 100: Kraft- und Ausdauerempfehlung erfuellt, 32 Laender (Br J Sports Med 2023). Rund die Haelfte: 40 bis 65 % Abbruch im ersten
// halben Jahr (J Sports Sci Med 2023). 10 Wochen Pause, 5 zurueck: Halonen 2024. Doppelt so schnell nach 24 Stunden: MacDougall 1995.
// Drei Monate: Gewohnheit bei Sport im Mittel 91 Tage (Lally 2010).
const wt=d=>d.getDay(),plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
export function bisSommer(h){const m=h.getMonth()+1;if(m>5&&m<9)return null;let z=new Date(h.getFullYear()+(m>8?1:0),5,1),t=0,e=0;for(let d=plus(h,0);d<z;d=plus(d,1)){t++;if(wt(d))e++}return{tage:t,einheiten:e}}
export function fragen({h,min,kraft}){const s=bisSommer(h);return[
  'Willst du nicht einen Sommer in deinem Leben deinen Traumkörper haben?',
  s&&`Noch ${s.einheiten} Trainings bis zum Sommer. Wie viele davon machst du wirklich?`,
  'Rund die Hälfte hört im ersten halben Jahr wieder auf. Gehörst du dazu?',
  `Heute sind es ${min} Minuten. Das sind ${Math.round(min/14.4)}\u00a0% deines Tages. Zu viel verlangt?`,
  'Plan, Studio, Zeit: alles da. Was fehlt noch außer dir?',
  'Nur 17 von 100 Erwachsenen trainieren Kraft und Ausdauer genug. Und du?',
  s&&'Wie sieht dein Körper im Sommer aus, wenn du heute gehst? Und wenn nicht?',
  kraft&&'Einen Tag nach dem Training baut der Muskel doppelt so schnell auf. Startest du das heute?',
  'Und wenn das der letzte Neuanfang war, den du je brauchst?',
  s&&`Noch ${s.tage} Tage. Dieser Sommer oder wieder erst der nächste?`,
  'Muskeln erinnern sich: 10 Wochen Pause sind in 5 wieder drin. Worauf wartest du?',
  'Die Hälfte hört zu früh auf und sieht nie, was möglich war. Willst du es sehen?',
  'Ein Training mehr pro Woche sind 52 im Jahr. Fängt das heute an?',
  'Wann stehst du so vor dem Spiegel, wie du es dir vorstellst?',
  'Nach rund drei Monaten geht Training fast von selbst. Hältst du so lange durch?',
  'In einem Jahr schaust du auf heute zurück. Was willst du dann sehen?',
  s&&'Drei Monate Sommer, neun Monate Vorbereitung. Nutzt du den Tag heute?'].filter(Boolean)}
const tagNr=h=>Math.round(Date.UTC(h.getFullYear(),h.getMonth(),h.getDate())/864e5);
// Ohne Studio, je Lauftag und Bauchtag
const DAHEIM=[['Schuhe an und raus. Was spricht heute dagegen?','Alle anderen machen gerade Pause. Machst du jetzt den Unterschied?','Vierzig ruhige Minuten für dich allein. Gehst du raus?'],
  ['Für Core reicht ein Teppich. Hast du heute eine halbe Stunde?','Wie willst du ins Studio zurückkommen?','Zwei Wochen ohne Studio kosten kaum Muskeln. Holst du Ausdauer raus?']];
export const frage=o=>{if(o.ohne){const f=DAHEIM[o.lauf?0:1];return f[(tagNr(o.h)>>1)%f.length]}const f=fragen(o);return f[(tagNr(o.h)*2+(o.h.getHours()>=14?1:0))%f.length]};
// Zitate von Lieblingskuenstlern, im Original. Interviews: Kanye BBC Radio 1 2015 (zwei), TIME 2015 (zwei), dazu je eine Songzeile aus Stronger und Homecoming. Frank Ocean GQ 2012,
// New York Times 2016 (zwei). Kendrick Vanity Fair 2018 (zwei), Hot Press 2013.
const K='Kanye',F='Frank Ocean',L='Kendrick';
// Ohne Namen: gute Saetze, bei denen nicht belegt ist, wer sie so gesagt hat. Ungerade Anzahl, damit jeder Satz mal morgens und mal nachmittags kommt.
export const ZITATE=[
  ["That that don't kill me can only make me stronger.",K],
  ['Work hard in silence. Let your success be your noise.'],
  ['All you have is 100 percent. Period.',F],
  ['Discipline gives me all my unvarnished strength and makes me curious about how disciplined I can be.',L],
  ["I didn't come here to be liked, I came here to make a difference.",K],
  ['From day one, I wanted to be the best at what I do.'],
  ["I believe that I'm one of the best in the world at what I do, and that's all I've ever wanted to be.",F],
  ['Reach for the stars, so if you fall, you land on a cloud.',K],
  ['Execution is my favorite word.',L],
  ['Too busy writing history to read it.'],
  ["It's fun to work hard.",K],
  ["It's more interesting for me to figure out how to be superior in areas where I'm naïve, where I'm a novice.",F],
  ['A dream is only a dream if no work follows it.'],
  ['I take things people look at as a negative as an inspiration to do something better.',K],
  ['It was hard work. A lot of hard work.',L],
  ['Believe in your flyness. Conquer your shyness.'],
  ["I'm not in a competition with anyone.",K]];
// Jeden Tag ist eine Tageshaelfte ein Zitat dran, die andere gehoert den Fragen. Am naechsten Tag umgekehrt.
export const zitat=h=>(tagNr(h)+(h.getHours()>=14?1:0))%2?null:ZITATE[tagNr(h)%ZITATE.length];
