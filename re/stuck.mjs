// Which pattern blocks reach the ship, and at which ring? Runs without drawing.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installBass} from '../web/src/bass.js';import {msRand} from '../web/src/tagtracker.js';import {installDrawing} from '../web/src/draw.js';
const D='web/data/',rt=new Runtime(),files=new Map();install(rt,{files});installInput(rt);for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(D+f)));
const N=(p,i)=>rt.r((rt.pools.get(p.toLowerCase())||rt.pools.get(p.toLowerCase()+'.cgr')).nodes.get(i)),H=i=>N('Highway',i),T=i=>rt.col(N('TrafficCommander',i)).rows,V=(p,i)=>N(p,i).v;
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer,b.byteOffset,b.length/4);files.set(rt.str(H(838)),ash);
H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
const RESET=[['XX_Camera',182],['PlayerLevel',2],['StartGroup',382],['MileMarkers',9],['Rocket',58],['Puzzle',781],['CollectionGates',37],['TrafficCommander',53],['RenderCommon',3291],['StartGroup',4263],['SpecialP_Overlord',183],['QuestionBoxOverlord',122],['CombatOverlord',196],['StartGroup',4317],['EraserEffect',46],['MoneyFloaterCommander',208],['GrenadeManager',44],['StatCollector',1156],['Player',971],['SpecialPurpose',12]];
// Every frame, in the order of StartGroup #2771.
const BEFORE=[['Player',318],['XX_Timer',0],['Player',449],['HintBrackets',0],['StatCollector',0]]; // mouse, timer, steering
const RIDE=[['PlayerLevel',1],['Highway',406],['Player',0],['IrrelevanceTest',1],['TrafficCommander',0],['Puzzle',0],['SpecialPurpose',1],['GrenadeManager',2]];
const EFFECTS=[['StartGroup',359],['StartGroup',3584],['LaserShot',1],['TrafficHusks',23],['XX_Camera',527],['HitCrosses',1],['MatchBlurs',1]];

installBass(rt);installDrawing(rt,new Proxy({view:null,proj:null,lights:new Set(),width:640,height:480,state:{},stages:[]},{get:(o,k)=>k in o?o[k]:k==='target'?()=>({}):()=>({}),set:(o,k,v)=>(o[k]=v,true)}));
import * as M from '../web/src/matrix.js';rt.gfx.view=M.identity();rt.gfx.proj=M.identity();
const oc=rt.call.bind(rt);let depth=0,stack=[],since=0;rt.call=n=>{const m=rt.r(n);stack.push(m?`${m.g.pool}#${m.id} ${m.type} ${m.name}`:'-');if(++since>3e6){throw Error('STUCK '+stack.slice(-14).join(' > '))}oc(n);stack.pop()};
const on=rt.num.bind(rt);rt.num=n=>{if(++since>3e7)throw Error('STUCK num '+stack.slice(-14).join(' > '));return on(n)};
const run=l=>{for(const [p,i] of l)rt.call(N(p,i))},S0=+process.argv[2];let T0=performance.now(),rides=0,bad=0;
for(let seed=S0;performance.now()-T0<42000;seed++){rt.msRand=msRand(seed*7919);rides++;let f=0;try{
  const min=seed%3?1:0;N('XX_gui',12047).v=min;N('SavedConstants',19).v=2;N('StartGroup',855).v=N('StartGroup',352).v;since=0;rt.nextFrame(0,0);rt.call(N('Player',600));run(RESET);rt.call(N('Render_IndustrialTunnel',6632));rt.nextFrame(0,0);rt.call(N('StartGroup',3295));
  if(seed&1)N('XX_Camera',561).v=-1;let t=0;for(;f<7200;f++){t+=1/60;since=0;stack=[];rt.nextFrame(1/60,25/60);rt.input.frame();const s=ash[Math.trunc(t*43.06640625)]||0;N('VisMusic',11).v=N('VisMusic',305).v=s;N('VisMusic',149).v=t;if(f%9===0){const c=['Digit1','Digit2','Digit3'][Math.floor(rt.random()*3)];rt.input.key(c,true);rt.input.key(c,false)}run(BEFORE);run(RIDE);run(EFFECTS);if(f%200===0){rt.call(N('RenderCommon',17));rt.call(N('Render_IndustrialTunnel',1))}}
}catch(e){bad++;if(bad<4)console.log('seed',seed,'frame',f,e.message.slice(0,900),e.message.startsWith('STUCK')?'':e.stack.split('\n').slice(1,4).join('|'));if(bad>3)break}}
console.log('rides',rides,'stuck',bad);
