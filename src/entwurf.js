globalThis.__foto=1;import {Buehne,UEB} from './buehne.js';
const b=new Buehne(document.getElementById('c'),'/modell/');b.ruhig=true;b.dauer=0;
window.fertig=b.lade().then(()=>{window.b=b;window.ids=Object.keys(UEB)});
window.foto=(id,t,az,w=460,h=560)=>{b.zeige(id,{dauer:0});b.dauer=0;b.fest=t;if(az!=null)b.dreh=az;b.groesse(w,h,0);b.c.style.width=w+'px';b.c.style.height=h+'px';b.bild(performance.now());}

import {TW} from './uebungen3d.js';window.TW=TW;
