// Schreibt docs/kalender/HHMM.ics: ein Kalender je Uhrzeit mit allen Trainingstagen und einer Erinnerung 30 Minuten vorher.
import fs from 'node:fs';import path from 'node:path';
const R=path.resolve(import.meta.dirname,'..'),{TAGE,KURZ}=await import(R+'/src/plan.js');
const Z=path.join(R,'docs/kalender'),BY=['SU','MO','TU','WE','TH','FR','SA'],zwei=n=>String(n).padStart(2,'0'),esc=s=>s.replace(/([\\;,])/g,'\\$1');
// Zeilen duerfen hoechstens 75 Byte lang sein
const falten=z=>{const o=[];let a='',n=0;for(const c of z){const l=Buffer.byteLength(c);if(n+l>73){o.push(a);a=' ';n=1}a+=c;n+=l}o.push(a);return o.join('\r\n')};
export const ZEITEN=[];for(let m=6*60;m<=21*60+30;m+=30)ZEITEN.push(m);
fs.rmSync(Z,{recursive:true,force:true});fs.mkdirSync(Z,{recursive:true});
for(const m of ZEITEN){const hm=zwei(m/60|0)+zwei(m%60),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Apex//Training//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Apex Training','NAME:Apex Training','X-APPLE-CALENDAR-COLOR:#FF6A45','REFRESH-INTERVAL;VALUE=DURATION:P7D','X-PUBLISHED-TTL:P7D'];
  for(const [t,p] of Object.entries(TAGE)){const d=new Date(Date.UTC(2026,11,20+ +t)),tag=`${d.getUTCFullYear()}${zwei(d.getUTCMonth()+1)}${zwei(d.getUTCDate())}`; // Woche ab Sonntag, 20. Dezember 2026
    L.push('BEGIN:VEVENT',`UID:apex-${t}-${hm}@apex-training`,'DTSTAMP:20261220T000000Z',`DTSTART:${tag}T${hm}00`,`DURATION:${p.typ.includes('Cardio')?'PT1H15M':'PT1H'}`,`RRULE:FREQ=WEEKLY;BYDAY=${BY[t]}`,
      `SUMMARY:${esc(`${p.typ}: ${p.info}`)}`,`DESCRIPTION:${esc(KURZ[t]?'Keine Zeit? Die kurze Version dauert rund 15 Minuten.':'')}`,'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT30M',`DESCRIPTION:${esc(`In 30 Minuten: ${p.typ}`)}`,'END:VALARM','END:VEVENT')}
  L.push('END:VCALENDAR');fs.writeFileSync(path.join(Z,hm+'.ics'),L.map(falten).join('\r\n')+'\r\n')}
console.log('Kalender',ZEITEN.length);
