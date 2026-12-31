// Prueft die 3-7-Methode: Startgewicht, naechster Schritt, Rueckweg. Aufruf: node tools/drei7.test.mjs
import assert from 'node:assert/strict';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const D=await import('../src/speicher.js'),{PLAN,TAGE}=await import('../src/plan.js');
const vor=n=>{const x=new Date();x.setDate(x.getDate()-n);return D.tag(x)},stufen=(g,l=7)=>[3,4,5,6,l].map(w=>[g,w]),dazu=(n,id,s)=>D.eintragen({tag:vor(n),wt:2,ueb:{[id]:s}});
assert.deepEqual(D.vorlage('curls37'),stufen(8));
dazu(70,'curls',[[10,12],[10,12]]);assert.deepEqual(D.vorlage('curls37'),stufen(9),'1 kg leichter als zuletzt normal');
D.ratSetzen('curls37',1);assert.ok(TAGE[2].ueb.includes('curls37')&&!TAGE[2].ueb.includes('curls')&&TAGE[5].ueb.includes('hammercurls'));
dazu(35,'curls37',stufen(9,5));assert.deepEqual(D.vorlage('curls37'),stufen(9),'Vorgabe bleibt 3 bis 7');
dazu(28,'curls37',stufen(9));dazu(21,'curls37',stufen(9));dazu(14,'curls37',stufen(9));dazu(7,'curls37',stufen(9));
assert.equal(D.schritt('curls37').text,'10 kg probieren','volle Runden sind kein Stillstand');assert.equal(D.schritt('curls37').grund,'3-4-5-6-7 mit 9 kg geschafft.');
dazu(1,'curls37',stufen(10,6));assert.equal(D.schritt('curls37'),null,'24 statt 25 reicht nicht');
assert.equal(D.leichter(PLAN.curls37,9,3),null);
D.ratSetzen('curls37',0);assert.ok(TAGE[2].ueb.includes('curls'));assert.equal(D.schritt('curls').text,'11 kg probieren','die Wochen mit 3-7 zaehlen nicht als Pause');
console.log('ok');
