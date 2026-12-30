// Which pattern blocks reach the ship, and at which ring? Runs without drawing.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installDrawing} from '../web/src/draw.js';
const D='web/data/',rt=new Runtime(),files=new Map();install(rt,{files});installInput(rt);for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(D+f)));
const N=(p,i)=>rt.r((rt.pools.get(p.toLowerCase())||rt.pools.get(p.toLowerCase()+'.cgr')).nodes.get(i)),H=i=>N('Highway',i),T=i=>rt.col(N('TrafficCommander',i)).rows,V=(p,i)=>N(p,i).v;
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer,b.byteOffset,b.length/4);files.set(rt.str(H(838)),ash);
H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
N('XX_gui',12047).v=1;N('SavedConstants',19).v=2;N('StartGroup',855).v=N('StartGroup',352).v;rt.nextFrame(0,0);
for(const [p,i] of [['Player',600],['PlayerLevel',2],['Puzzle',781],['TrafficCommander',53],['StartGroup',4263],['StartGroup',4317],['StatCollector',1156]])rt.call(N(p,i));

installDrawing(rt,new Proxy({view:null,proj:null,lights:new Set(),width:640,height:480},{get:(o,k)=>k in o?o[k]:()=>({}),set:(o,k,v)=>(o[k]=v,true)}));
let t=0;const pat=rt.col(N('StatCollector',57)).rows.map(v=>v.slice());let k=0,T0=performance.now(),worst=0;const inp=rt.input;
for(let f=0;f<7200;f++){t+=1/60;rt.nextFrame(1/60,25/60);inp.frame();const s=ash[Math.trunc(t*43.06640625)]||0;N('VisMusic',11).v=N('VisMusic',305).v=s;N('VisMusic',149).v=t;
  while(pat[k]&&pat[k][1]<V('Player',574))k++;const nx=pat[k];if(nx&&f%4===0){const c=['Digit1','Digit2','Digit3'][nx[2]];inp.key(c,true);inp.key(c,false)}
  const a=performance.now(),c0=rt.calls;for(const [p,i] of [['Player',318],['XX_Timer',0],['Player',449],['StatCollector',0],['PlayerLevel',1],['Highway',406],['Player',0],['TrafficCommander',0],['Puzzle',0],['SpecialPurpose',1]]){const z=performance.now();rt.call(N(p,i));if(performance.now()-z>60)console.log('slow',f,p,i,(performance.now()-z).toFixed(0),'calls',rt.calls-c0)}
  worst=Math.max(worst,performance.now()-a);if(performance.now()-T0>40000){console.log('stopped at frame',f);break}}
const G=rt.col(N('Puzzle',4)).rows;console.log('ms',performance.now()-T0,'worst',worst,'grid',G.filter(v=>v>=0).length,G.length);
