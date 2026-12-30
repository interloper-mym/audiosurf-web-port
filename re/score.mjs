// A whole ride without drawing: which pattern blocks are missed, and where do points come from? Args: extra resets as POOL:ID
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installDrawing} from '../web/src/draw.js';import {installBass} from '../web/src/bass.js';import {Ride} from '../web/src/ride.js';
const D='web/data/',ride=Object.create(Ride.prototype),rt=ride.rt=new Runtime();ride.files=new Map();ride.device={draws:0,bind(){},base:'',back:{w:1024,h:768},now:{w:1024,h:768},lights:new Set(),state:{},stages:[],clear(){},view(){}};install(rt,{files:ride.files});installDrawing(rt,ride.device);ride.bass=installBass(rt);ride.input=installInput(rt);
for(const f of fs.readdirSync(D))if(f.endsWith('.json')){const j=JSON.parse(fs.readFileSync(D+f)),b='web/assets/'+f.replace('.json','.bin');if(j.bin&&fs.existsSync(b)){const q=fs.readFileSync(b);j.data=q.buffer.slice(q.byteOffset,q.byteOffset+q.length)}rt.add(j)}
rt.lang=JSON.parse(fs.readFileSync('web/assets/lang_en.json'));
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));ride.build(ash);
const V=(p,i)=>ride.node(p==='StartGroup'?p:p+'.cgr',i);
ride.start({minimal:true});for(const a of process.argv.slice(2)){const [p,i]=a.split(':');rt.nextFrame(0,0);rt.call(V(p,+i))}
const T=i=>rt.col(V('TrafficCommander',i)).rows,pat=rt.col(V('StatCollector',57)).rows.map(v=>v.slice());
const press=c=>{ride.input.key(c,true);ride.input.key(c,false)};let stack=[];const pn=V('StatCollector',153),src={},names={},call=rt.call;
rt.call=function(n){const r=this.r(n);if(!r)return;stack.push(r);if(r===pn){const v=V('StatCollector',168),key=stack.slice(-6,-1).map(x=>x.g.pool.replace('.cgr','')+'#'+x.id+(x.name===x.type?'':x.name)).join('>');const b=V('StatCollector',152).v;call.call(this,n);const e=V('StatCollector',1799).v;(src[key]||=[0,0]);src[key][0]++;src[key][1]+=e}else call.call(this,n);stack.pop()};

import {envelope} from '../web/src/envelope.js';let i=0;const diffs=[];
  // Points: an own match finder and the point rule (10 x colour value x match size x chain x powerup) predict every award.
  // The game collects on a timer (#112), and at once (#1006) when a block lands on a full column. A power-up block does not take the normal test.
  const calls=ride.rt.call,P=i=>V('Puzzle',i),remove=P(232),timed=P(112),overfill=P(1148),launch=V('MoneyFloaterCommander',27),update=V('StatCollector',153),pts=()=>V('StatCollector',152).v,rows=(p,i)=>ride.rt.col(V(p,i)).rows;
  const SIZE={x:[0,3,12,21,24,28],y:[1,1,4.252695084,5,5.099999905,5.150000095]},CHAIN={x:[0,1,4,10,20,100],y:[0,.5,1.5,2,2.5,3]};for(const e of [SIZE,CHAIN])e.t=e.c=e.b=[0,0,0,0,0,0];
  let ex0=0;const queue=[],grids=[],wild=v=>Math.floor(v)===6;let chain=0,longest=0,groups=0,expect=0,given=0,arrived=0,lost=0,wrongTotal=0,most=0,fromTimer=false,power=0;const sounds={};ride.bass.onEffect=(f,v,q)=>{const m=f.split('\\').pop();sounds[m]=(sounds[m]||0)+1;if(/^powerup_/.test(m))power++;if(!(v>0&&v<=1&&q>=1&&q<=3))wrongTotal++};
  ride.rt.call=function(n){
    const r=this.r(n);if(r===timed)fromTimer=true;if(r===overfill)chain=0;
    if(r===remove){
      const b=rows('Puzzle',4).slice(0,21),seen=new Set(),count={};let any=0,first=-1,two=false;
      // Two colours at once give 0.3 more: any block that differs from the first one found, unless that one is wild.
      // A wild block (6 to 6.99) joins a match of every colour next to it. It gives no points itself.
      for(let a=0;a<21;a++){if(!(b[a]>=0&&b[a]<6)||seen.has(a))continue;const q=[a],c=new Set(q);while(q.length){const x=q.pop();for(const y of [x+3,x%3<2?x+1:-1,x-3,x%3?x-1:-1])if(y>=0&&y<21&&!c.has(y)&&(b[y]===b[a]||wild(b[y]))){c.add(y);q.push(y)}}
        const own=[...c].filter(x=>!wild(b[x]));for(const x of own)seen.add(x);if(c.size>=3){if(!any)first=b[[...c][1]];groups++;any=1;for(const x of c)if(b[x]!==first)two=true;count[b[a]]=(count[b[a]]||0)+own.length;most=Math.max(most,c.size)}}
      const bonus=(1+(two&&!wild(first)?.3:0)+(chain?envelope(CHAIN,chain):0))*Math.max(1,V('QuestionBoxOverlord',116).v);
      for(const c in count)expect+=count[c]*10*([1,2,3,5,8][c]||0)*bonus*envelope(SIZE,count[c]);
      if(any)chain=Math.min(100,chain+1);else if(fromTimer)chain=0;longest=Math.max(longest,chain)}
    if(r===launch)given+=V('MoneyFloaterCommander',205).v;
    if(r===remove){const g0=given,e0=ex0,c0=chain;ex0=expect;grids.push(rows('Puzzle',4).slice(0,21).join(' '));queue.push([i,fromTimer,expect-e0,chain,V('Puzzle',468).v,V('QuestionBoxOverlord',116).v,g0])}
    const o=pts();calls.call(this,n);if(r===timed)fromTimer=false;
    if(r===update){const e=V('StatCollector',1799).v;if(e>0)arrived+=e;else lost-=e;if(Math.abs(pts()-Math.max(0,o+e))>.05)wrongTotal++}};

for(;i<7200;i++){const at=V('Player',574).v,j=pat.findIndex(v=>v[1]>at+1),p=pat[j];if(p&&p[1]-at<9)press('Digit'+(((j%4===3?p[2]+1:p[2])%3)+1));const Q=[863,217,187,32,888],b=Q.map(q=>T(q).slice()),pw0=power;ride.step(1/60,false);const a=Q.map(q=>T(q));if(power>pw0)console.log('power-up at frame',i);for(let s=0;s<25;s++)if(a[0][s]===1&&b[0][s]!==1&&Math.abs(pat[b[4][s]][1]-at)>4)console.log('jump',i,at,s,'pattern has it:',pat.findIndex(v=>v[1]===a[1][s]||v[1]===b[1][s]),b.map(q=>q[s]).join('/'),a.map(q=>q[s]).join('/'))}
let n=0;for(let q=0;q<queue.length;q++){const [f,tm,e,c,real,mul,g]=queue[q],got=(queue[q+1]?.[6]??given)-g;if(Math.abs(got-e)>.1&&n++<14)console.log('frame',f,tm?'timer':'full','expected',e.toFixed(1),'got',got.toFixed(1),'ratio',(got/e).toFixed(3),'my chain after',c,'real chain before',real,'mult',mul,'grid',grids[q])}
console.log(JSON.stringify(sounds),n,'of',queue.length,given,expect);
