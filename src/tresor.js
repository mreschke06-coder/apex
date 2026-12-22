// Verschluesselte Ablage der Fotos auf diesem Geraet.
// Jedes Bild: AES-GCM mit einem zufaelligen Hauptschluessel. Der liegt doppelt verpackt: mit dem Code (PBKDF2)
// und mit einem Geraeteschluessel, der den Browser nie verlassen kann. Ohne Code ist nichts lesbar.
const RUNDEN=600000,te=new TextEncoder(),td=new TextDecoder(),C=()=>crypto.subtle,zufall=n=>crypto.getRandomValues(new Uint8Array(n));
let db,haupt=null,index=null,falsch=0;
const auf=()=>db??=new Promise((ok,no)=>{const r=indexedDB.open('stetig-tresor',1);r.onupgradeneeded=()=>{r.result.createObjectStore('k');r.result.createObjectStore('b')};r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error)}});
const tx=async(s,m,f)=>{const d=await auf();return new Promise((ok,no)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error||Error('Speicher'))})};
const hol=(s,k)=>tx(s,'readonly',o=>o.get(k)),leg=(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)),weg=(s,k)=>tx(s,'readwrite',o=>o.delete(k));
const zuW=async(key,d,ad)=>{const iv=zufall(12);return{iv,d:await C().encrypt({name:'AES-GCM',iv,additionalData:te.encode(ad)},key,d)}};
const aufW=(key,p,ad)=>C().decrypt({name:'AES-GCM',iv:p.iv,additionalData:te.encode(ad)},key,p.d);
const ausCode=async(code,salz)=>C().deriveKey({name:'PBKDF2',hash:'SHA-256',salt:salz,iterations:RUNDEN},await C().importKey('raw',te.encode(code),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const alsKey=roh=>C().importKey('raw',roh,'AES-GCM',false,['encrypt','decrypt']);
export const geht=async()=>{try{if(!globalThis.crypto?.subtle||!globalThis.indexedDB)return false;await auf();return true}catch{return false}};
export const angelegt=async()=>!!(await hol('k','schloss'));
export const offen=()=>!!haupt;
export async function anlegen(code){const roh=zufall(32),salz=zufall(16),g=await C().generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const innen=await zuW(await ausCode(code,salz),roh,'code'),aussen=await zuW(g,innen.d,'geraet');
  await leg('k','geraet',g);await leg('k','schloss',{salz,iv:innen.iv,aussen});haupt=await alsKey(roh);roh.fill(0);index={saetze:[],ziele:[]};await sichern();try{await navigator.storage?.persist?.()}catch{}}
export async function oeffnen(code){const s=await hol('k','schloss'),g=await hol('k','geraet');if(falsch>3)await new Promise(r=>setTimeout(r,Math.min(30000,1000*2**(falsch-4))));
  const innen=await aufW(g,s.aussen,'geraet');let roh;try{roh=await aufW(await ausCode(code,s.salz),{iv:s.iv,d:innen},'code')}catch{falsch++;return false}
  falsch=0;haupt=await alsKey(roh);const p=await hol('b','index');index=p?JSON.parse(td.decode(await aufW(haupt,p,'index'))):{saetze:[],ziele:[]};return true}
export function zu(){haupt=null;index=null}
export const daten=()=>index;
export async function sichern(){await leg('b','index',await zuW(haupt,te.encode(JSON.stringify(index)),'index'))}
export const neueId=()=>[...zufall(8)].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function bildSichern(id,blob){await leg('b','f'+id,await zuW(haupt,await blob.arrayBuffer(),id))}
export async function bild(id){const p=await hol('b','f'+id);return p?new Blob([await aufW(haupt,p,id)],{type:'image/jpeg'}):null}
export const bildWeg=id=>weg('b','f'+id);
export async function allesWeg(){zu();falsch=0;await tx('b','readwrite',o=>o.clear());await tx('k','readwrite',o=>o.clear())}
