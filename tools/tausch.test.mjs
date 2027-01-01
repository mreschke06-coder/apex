// Prueft den Tausch am Lauftag: locker statt Sprints und umgekehrt. Aufruf: node tools/tausch.test.mjs
import assert from 'node:assert/strict';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const D=await import('../src/speicher.js'),{tagPlan}=await import('../src/plan.js');
const lauf=(t,o,x)=>tagPlan(t,o,x)?.ueb.find(i=>/^(laufen|intervalle)$/.test(i));
for(const o of[0,1])for(const t of o?[1,3,5]:[3,6]){const a=lauf(t,o),b=lauf(t,o,1);assert.ok(a&&b&&a!=b,`Tag ${t}`);assert.deepEqual([...tagPlan(t,o,1).ueb].sort(),[...tagPlan(t,o).ueb.filter(i=>i!=a),b].sort(),'nur der Lauf ist anders')}
for(const[t,o]of[[1,0],[2,0],[4,0],[5,0],[0,0],[2,1],[0,1]])assert.equal(tagPlan(t,o,1),tagPlan(t,o),'Tage ohne Lauf bleiben');
D.ratSetzen('intervalle',1);assert.equal(lauf(6,0,1),'laufen');assert.equal(lauf(3,0,1),'intervalle','auch mit Empfehlung');D.ratSetzen('intervalle',0);
D.tauschen('2027-01-01');assert.ok(D.tausch('2027-01-01')&&!D.tausch('2027-01-08'),'gilt nur fuer den einen Tag');
D.einlesen(D.sicherung());assert.ok(D.tausch('2027-01-01'),'steht in der Sicherung');
D.einlesen('{"v":1,"sitzungen":[],"tausch":{"quatsch":1,"2027-01-01":{"x":1}}}');assert.deepEqual(D.daten().tausch,{'2027-01-01':1});
D.tauschen('2027-01-01');assert.ok(!D.tausch('2027-01-01'));
console.log('ok');
