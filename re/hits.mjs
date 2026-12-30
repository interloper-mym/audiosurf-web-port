// Which pattern blocks reach the ship, and at which ring? Runs without drawing.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installDrawing} from '../web/src/draw.js';
const D='web/data/',rt=new Runtime(),files=new Map();install(rt,{files});installInput(rt);for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(D+f)));
const N=(p,i)=>rt.r((rt.pools.get(p.toLowerCase())||rt.pools.get(p.toLowerCase()+'.cgr')).nodes.get(i)),H=i=>N('Highway',i),T=i=>rt.col(N('TrafficCommander',i)).rows,V=(p,i)=>N(p,i).v;
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer,b.byteOffset,b.length/4);files.set(rt.str(H(838)),ash);
H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
N('XX_gui',12047).v=1;N('SavedConstants',19).v=2;N('StartGroup',855).v=N('StartGroup',352).v;rt.nextFrame(0,0);
for(const [p,i] of [['Player',600],['PlayerLevel',2],['Puzzle',781],['TrafficCommander',53],['StartGroup',4263],['StartGroup',4317],['StatCollector',1156]])rt.call(N(p,i));

let t=0;const lat=()=>V('Player',50);
for(let f=0,shown=0;f<3000&&shown<24;f++){t+=1/60;rt.nextFrame(1/60,25/60);const s=ash[Math.trunc(t*43.06640625)]||0;N('VisMusic',11).v=N('VisMusic',305).v=s;N('VisMusic',149).v=t;
  const g=i=>T(i).slice(),b=[863,217,187,32,888].map(g),x=T(31).map(v=>v[0]);
  for(const [p,i] of [['Player',318],['XX_Timer',0],['Player',449],['StatCollector',0],['PlayerLevel',1],['Highway',406],['Player',0],['TrafficCommander',0],['Puzzle',0],['SpecialPurpose',1]])rt.call(N(p,i));
  const at=V('Player',695)+V('Player',711)+V('Highway',759),a=[863,217,187,32,888].map(g);
  for(let s=0;s<25;s++)if(a[0][s]!==b[0][s]||a[2][s]!==b[2][s]||a[3][s]!==b[3][s]||Math.abs(a[1][s]-b[1][s])>3){shown++;console.log(f,'slot',s,'at',at.toFixed(1),'dx',(x[s]-lat()).toFixed(2),'tested/ring/type/state/born',b.map(v=>+v[s].toFixed(1)).join(' '),'->',a.map(v=>+v[s].toFixed(1)).join(' '))}}
console.log('shoulder',V('SpecialPurpose',302),'miss',[...rt.missing.keys()].join())
