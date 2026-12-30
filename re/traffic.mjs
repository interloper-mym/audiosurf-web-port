// Which pattern blocks reach the ship, and at which ring? Runs without drawing.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installDrawing} from '../web/src/draw.js';
const D='web/data/',rt=new Runtime(),files=new Map();install(rt,{files});installInput(rt);for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(D+f)));
const N=(p,i)=>rt.r((rt.pools.get(p.toLowerCase())||rt.pools.get(p.toLowerCase()+'.cgr')).nodes.get(i)),H=i=>N('Highway',i),T=i=>rt.col(N('TrafficCommander',i)).rows,V=(p,i)=>N(p,i).v;
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer,b.byteOffset,b.length/4);files.set(rt.str(H(838)),ash);
H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
N('XX_gui',12047).v=1;N('SavedConstants',19).v=2;N('StartGroup',855).v=N('StartGroup',352).v;rt.nextFrame(0,0);
for(const [p,i] of [['Player',600],['PlayerLevel',2],['Puzzle',781],['TrafficCommander',53],['StartGroup',4263],['StartGroup',4317],['StatCollector',1156]])rt.call(N(p,i));
const pat=rt.col(N('StatCollector',57)).rows.map(v=>v.slice()),used=new Map();let t=0,born=new Array(25).fill(-1),k=0,odd=0;const log=[];
for(let f=0;f<7200;f++){t+=1/60;rt.nextFrame(1/60,25/60);const s=ash[Math.trunc(t*43.06640625)]||0;N('VisMusic',11).v=N('VisMusic',305).v=s;N('VisMusic',149).v=t;
  const before=T(863).slice(),r0=T(217).slice(),ty=T(187).slice(),st=V('StatCollector',58);
  for(const [p,i] of [['Player',318],['XX_Timer',0],['Player',449],['StatCollector',0],['Highway',406],['Player',0],['TrafficCommander',0],['Puzzle',0]])rt.call(N(p,i));
  const at=V('Player',695)+V('Player',711)+V('Highway',759);
  T(863).forEach((v,s)=>{if(v===1&&before[s]!==1){const e=pat.map((p,i)=>[Math.abs(p[1]-at),i]).filter(x=>!used.has(x[1])).sort((a,b)=>a[0]-b[0])[0];used.set(e[1],e[0]);if(e[0]>1.5&&odd++<8)log.push([f,s,at.toFixed(1),e])}})}
const last=Math.max(...used.keys()),miss=[];for(let i=0;i<last;i++)if(!used.has(i))miss.push([i,pat[i][1],pat[i][0]]);
console.log('used',used.size,'last',last,'never tested',miss.length,JSON.stringify(miss.slice(0,20)),'odd',odd,JSON.stringify(log),'worst',Math.max(...used.values()));
