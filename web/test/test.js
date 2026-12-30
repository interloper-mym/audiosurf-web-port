import {Runtime} from '../src/runtime.js';import {install} from '../src/plugins.js';import {compile} from '../src/expr.js';import {transpile} from '../src/lua.js';import {envelope} from '../src/envelope.js';import {buildRings,msRand} from '../src/tagtracker.js';
const log=[];let fail=0;const say=s=>log.push(s),ok=(n,c,x='')=>{if(!c)fail++;say(`${c?'PASS':'FAIL'} ${n} ${x}`)};
const part=new URLSearchParams(location.search).get('part'),as=new URLSearchParams(location.search).get('as')||part;
// Tell the runner where a slow test is.
{const {Ride}=await import('../src/ride.js'),step=Ride.prototype.step,t0=performance.now();let n=0,last=t0;Ride.prototype.step=function(...a){const b=performance.now(),r=step.apply(this,a),e=performance.now();n++;if(e-last>300||e-b>800){last=e;navigator.sendBeacon(`/beat/${as}`,`${((e-t0)/1000).toFixed(1)} s: frame ${n}, this one ${(e-b).toFixed(0)} ms, context lost ${this.device.gl.isContextLost()}, tests done ${log.length}`)}return r}}
const get=async n=>(await fetch(`../data/${encodeURIComponent(n)}.json`)).json();
try{
// The saved game rides with Mono, whose track has fewer blocks and other colours. The full track is the harder test; input~thin takes Mono's own.
const thin=location.search.includes('thin')?1:0;
// Rides that start without the menus use the Eraser, in the Pro league (1) unless a test asks for Casual (0).
const eraser=(ride,league=1)=>{ride.node('StartGroup',2868).v=4;ride.node('StartGroup',4488).v=league};
// input~pro: in Pro an overfill destroys the ship, which then misses blocks for a while, and a pause halves the chain instead of ending it.
const pro=location.search.includes('pro')?1:0;
if(!part||part==='input'){
  const {Input,installInput,twister}=await import('../src/input.js');
  // Reference values of the standard generator for seed 5489.
  const r=twister(5489),seq=Array.from({length:10000},r);ok('random generator is the standard Mersenne Twister',seq[0]===3499211612&&seq[1]===581869302&&seq[9999]===4123659995,`${seq[0]} ${seq[9999]}`);
  // The original release test starts armed, so it reports one release in the first frame.
  {const t=new Runtime(),inp=installInput(t,new Input()),g=t.add({pool:'I',nodes:[{i:0,t:'UserInput',n:'',p:{DIIT:0,DIIV:203,DITV:1,DIFV:0}},{i:1,t:'UserInput',n:'',p:{DIIT:1,DIIV:2}},{i:2,t:'UserInput',n:'',p:{DIIT:1,DIIV:4,DITV:1,DIFV:0}},{i:3,t:'UserInput',n:'',p:{DIIT:1,DIIV:9,DITV:1,DIFV:0}}]}),f=()=>{t.nextFrame();inp.frame();return [0,1,2,3].map(i=>t.num(g.nodes.get(i))).join(' ')};
  const o=[f()];inp.key('ArrowLeft',true);inp.move(3,0);inp.move(4,0);inp.button(0,true);o.push(f(),f());inp.key('ArrowLeft',false);inp.button(0,false);o.push(f(),f());
  inp.key('ArrowLeft',true);inp.key('ArrowLeft',false);o.push(f(),f());
  ok('keys, mouse counts, press and release',o.join('|')==='0 0 0 1|1 7 1 0|1 0 0 0|0 0 0 1|0 0 0 0|1 0 0 0|0 0 0 0',o.join(' | '))}
  // Two minutes of traffic. An automatic driver uses the arrow keys to follow each coming block.
  const {Ride}=await import('../src/ride.js'),ash=new Float32Array(await(await fetch('song.ash')).arrayBuffer()),ride=new Ride(Object.assign(document.createElement('canvas'),{width:160,height:120}),{root:'../'});await ride.load();eraser(ride,pro);ride.node('SpecialPurpose.cgr',489).v=thin;ride.build(ash);ride.start({minimal:true});
  const V=(p,i)=>ride.node(p,i),T=i=>ride.rt.col(V('TrafficCommander.cgr',i)).rows,pat=ride.rt.col(V('StatCollector.cgr',57)).rows.map(v=>v.slice()),lat=()=>V('Player.cgr',50).v;
  const real=pat.filter(v=>v[1]>0); // a removed block stays in the list with ring 0
  ok('blocks of the song',real.length>500&&[0,1,2].every(l=>real.filter(v=>v[2]===l).length>real.length*.25)&&real.every((v,i)=>!i||v[1]>=real[i-1][1]),`${real.length} of ${pat.length} blocks, per lane ${[0,1,2].map(l=>real.filter(v=>v[2]===l).length)}`);
  const press=c=>{ride.input.key(c,true);ride.input.key(c,false)},reach=T(863).map(()=>0);let k=0,worst=0,sum=0,hits=0,near=0,wrong=0,lane=1,drew=0,done=0;const extra=new Set(),away=new Set();const used=new Set(),grid=()=>ride.rt.col(V('Puzzle.cgr',4)).rows.filter(v=>v>=0).length;
  // Points: an own match finder and the point rule (10 x colour value x match size x chain x powerup) predict every award.
  // The game collects on a timer (#112), and at once (#1006) when a block lands on a full column. A power-up block does not take the normal test.
  const calls=ride.rt.call,P=i=>V('Puzzle.cgr',i),remove=P(232),timed=P(112),overfill=P(1148),white=P(1346),launch=V('MoneyFloaterCommander.cgr',27),update=V('StatCollector.cgr',153),pts=()=>V('StatCollector.cgr',152).v,rows=(p,i)=>ride.rt.col(V(p,i)).rows;
  const SIZE={x:[0,3,12,21,24,28],y:[1,1,4.252695084,5,5.099999905,5.150000095]},CHAIN={x:[0,1,4,10,20,100],y:[0,.5,1.5,2,2.5,3]};for(const e of [SIZE,CHAIN])e.t=e.c=e.b=[0,0,0,0,0,0];
  const wild=v=>Math.floor(v)===6;let chain=0,longest=0,groups=0,expect=0,given=0,arrived=0,lost=0,wrongTotal=0,most=0,fromTimer=false,power=0,whites=0;const sounds={};ride.bass.onEffect=(f,v,q)=>{const m=f.split('\\').pop();sounds[m]=(sounds[m]||0)+1;if(/^powerup_/.test(m))power++;if(!(v>0&&v<=1&&q>=1&&q<=3))wrongTotal++};
  ride.rt.call=function(n){
    const r=this.r(n);if(r===timed)fromTimer=true;if(r===overfill)chain=0; // an overfill ends the chain
    if(r===remove){
      const size=V('Puzzle.cgr',1).v,b=rows('Puzzle.cgr',4).slice(0,size),seen=new Set(),gone=new Set(),count={};let any=0,first=-1,two=false;
      // Two colours at once give 0.3 more: any block that differs from the first one found, unless that one is wild.
      // A wild block (6 to 6.99) joins a match of every colour next to it. It gives no points itself.
      for(let a=0;a<size;a++){if(!(b[a]>=0&&b[a]<6)||seen.has(a))continue;const q=[a],c=new Set(q);while(q.length){const x=q.pop();for(const y of [x+3,x%3<2?x+1:-1,x-3,x%3?x-1:-1])if(y>=0&&y<size&&!c.has(y)&&(b[y]===b[a]||wild(b[y]))){c.add(y);q.push(y)}}
        const own=[...c].filter(x=>!wild(b[x]));for(const x of own)seen.add(x);if(c.size>=3){if(!any)first=b[[...c][1]];groups++;any=1;for(const x of c){gone.add(x);if(b[x]!==first)two=true}count[b[a]]=(count[b[a]]||0)+own.length;most=Math.max(most,c.size)}}
      // Some characters get double points for a match that empties the grid. Multipliers are added up.
      const clear=V('SpecialPurpose.cgr',174).v===1&&!b.some((v,x)=>v>=0&&!gone.has(x));
      const bonus=(1+(two&&!wild(first)?.3:0)+(chain?envelope(CHAIN,chain):0))*Math.max(1,(m=>(m>1?m:0)+(clear?2:0))(V('QuestionBoxOverlord.cgr',116).v));
      for(const c in count)expect+=count[c]*10*([1,2,3,5,8][c]||0)*bonus*envelope(SIZE,count[c]);
      if(any)chain=Math.min(100,chain+1);else if(fromTimer)chain=pro?Math.floor(chain/2):0;longest=Math.max(longest,chain)}
    // White blocks on the bottom row are collected every half second, for 2000 points each.
    if(r===white){whites++;expect+=2000*V('QuestionBoxOverlord.cgr',116).v+(V('Puzzle.cgr',1248).v<4&&V('Puzzle.cgr',1247).v>4?500:0)}
    if(r===launch)given+=V('MoneyFloaterCommander.cgr',205).v;
    const o=pts();calls.call(this,n);if(r===timed)fromTimer=false;
    if(r===update){const e=V('StatCollector.cgr',1799).v;if(e>0)arrived+=e;else lost-=e;if(Math.abs(pts()-Math.max(0,o+e))>.05)wrongTotal++}};
  let gap=0;const began=performance.now();press('Digit2');for(let i=0;i<7200;i++){
    const next=pat[done];if(next){const want=['Digit1','Digit2','Digit3'][done%4===3?(next[2]+1)%3:next[2]];if(V('Player.cgr',574).v>next[1]-9)press(want)}
    const before=T(863).slice(),ids=T(217).slice(),was=T(32).slice(),born=T(888).slice(),x=T(31).map(v=>v[0]);ride.step(1/60,i%6===0);
    // A block at the ship is marked as tested. A collected one also leaves the road (state 0).
    const at=V('Player.cgr',695).v+V('Player.cgr',711).v+V('Highway.cgr',759).v;
    for(let s=0;s<25;s++){if(before[s]===1||T(863)[s]!==1)continue;const gone=T(32)[s]!==1||T(888)[s]!==born[s]; // its place may already hold the next block
      const q=born[s];if(Math.abs(pat[q][1]-ids[s])>3){extra.add(q);continue} // a missed power-up returns further ahead, maybe more than once
      used.add(q);if(gap>0)continue;k++;const e=Math.abs(pat[q][1]-at);worst=Math.max(worst,e);sum+=e;
      const in_=Math.abs(x[s]-lat())<V('SpecialPurpose.cgr',452).v;if(in_)near++;if(gone)hits++;if(in_!==gone)wrong++}
    done=pat.findIndex((p,i)=>p[1]>V('Player.cgr',574).v&&!used.has(i));if(gap>0)pat.forEach((p,i)=>{if(Math.abs(p[1]-at)<8&&!used.has(i))away.add(i)});gap=V('Player.cgr',657).v<1?30:gap-1;drew+=ride.device.draws}
  const skipped=()=>pat.filter((p,i)=>!used.has(i)&&!away.has(i)&&p[1]>0&&p[1]<V('Player.cgr',574).v-3).length,flying=rows('MoneyFloaterCommander.cgr',2).reduce((a,v,i)=>a+(v>0?rows('MoneyFloaterCommander.cgr',8)[i]:0),0);
  say(`two minutes took ${((performance.now()-began)/1000).toFixed(1)} s`);ok('blocks reach the ship at their ring',k>300&&worst<1.6&&(pro?used.size>=k:used.size===k&&!away.size)&&skipped()<=power+extra.size+1,`${k} blocks, mean ${(sum/k).toFixed(2)} rings, worst ${worst.toFixed(2)}, ${skipped()} not tested, ${power} power-ups taken, ${extra.size} missed power-ups came back, ${away.size} passed while the ship was away`);
  ok('blocks in the ship\'s lane are collected',near>150&&hits===near&&wrong===0,`${hits} of ${near}, ${k-hits} avoided, ${wrong} wrong, grid holds ${grid()}`);
  ride.rt.call=calls;ok('points of a whole ride follow the point rule',groups>20&&Math.abs(given-expect)<Math.max(1,expect*1e-4)&&!wrongTotal,`${groups} matches, largest ${most}, longest chain ${longest}, ${whites} white blocks, awarded ${given.toFixed(1)}, expected ${expect.toFixed(1)}`);
  ok('awarded points reach the score',Math.abs(arrived+flying-given)<Math.max(1,given*1e-4),`${arrived.toFixed(1)} arrived, ${flying.toFixed(1)} on the way, ${lost.toFixed(1)} taken away, score ${pts().toFixed(1)}`);
  say('sounds '+JSON.stringify(sounds));
  ride.start({minimal:true});ok('a new ride starts at zero',pts()===0&&!ride.rt.col(V('Puzzle.cgr',4)).rows.some(v=>v>=0),`${pts()} points`);
  ride.seek(100);ride.step(1/60);const ring=V('Player.cgr',574).v,first=Math.min(...T(217).filter((v,i)=>T(863)[i]===0)),exp=pat.find(v=>v[1]>ring)[1];ok('seek places the coming blocks',first>=ring-1&&first<=exp,`ring ${ring}, first block at ${first}, due at ${exp}`);
  ride.input.move(1e5,0);ride.step(1/60);const hi=lat();ride.input.move(-1e5,0);ride.step(1/60);ok('mouse steers to both edges',Math.abs(hi-ride.rt.num(V('Player.cgr',159)))<.001&&hi>1.9&&Math.abs(lat()+hi)<.001,`${hi} ${lat()}`);
  say('missing: '+JSON.stringify([...ride.rt.missing]))}
if(!part||part==='core'){
  {const {shape}=await import('../src/draw.js'),ref=await(await fetch('shapes.json')).json();for(const [name,q] of [['box',shape.box()],['sphere4',shape.sphere(4)]]){const v=ref[name].v;let worst=0;for(let i=0;i<v.length/6;i++)for(let a=0;a<3;a++)worst=Math.max(worst,Math.abs(v[i*6+a]-q.pos[i*3+a]),Math.abs(v[i*6+3+a]-q.nrm[i*3+a]));
    ok(`${name} equals the original library`,q.pos.length===v.length/2&&worst<1e-6&&q.idx.join()===ref[name].i.join(),`${v.length/6} points, worst ${worst.toExponential(1)}`)}}
  const near=(a,b,e=1e-3)=>Math.abs(a-b)<e;
  const ev=(s,...a)=>compile(s)(i=>a[i]??0,1,5,()=>.5);
  ok('expr precedence',ev('A+B*C',1,2,3)===7&&ev('(A>5)&&(A<B-5)',6,12)===1&&ev('A&&B?2:(A?1:0)',1,0)===1&&ev('-0.4+0.8*A',1)===.4&&ev('!A',0)===1&&ev('OLD+TC')===6);
  ok('envelope cached value',near(envelope({x:[0,.4,.5,.6,1],y:[.7,.5,0,-.5,-.7],t:[1,0,0,0,1],c:[0,0,0,0,0],b:[0,0,0,0,0]},.1),.695,1e-4));
  {const page=await(await fetch('../index.html')).text(),code=page.match(/<script type="module">([^]*?)<\/script>/)[1].replace(/^import .*$/m,'');let e='';try{new (Object.getPrototypeOf(async()=>{}).constructor)(code)}catch(x){e=x.message}ok('page script is valid',!e,e)}
  const names=await(await fetch('../data/groups.txt')).text();
  let ne=0,nl=0;const be=new Set(),bl=new Set();
  await Promise.all(names.trim().split('\n').map(async f=>{const j=await get(f.trim());for(const n of j.nodes){const p=n.p||{};
    if(p.e!==undefined){ne++;try{compile(p.e)}catch(e){be.add(e.message)}}
    if(p.lua){nl++;try{new Function(transpile(p.lua))}catch(e){bl.add(`${f} ${n.n}: ${e.message}`)}}}}));
  ok('every expression compiles',!be.size,`${ne} total; ${[...be].slice(0,6).join(' | ')}`);ok('every Lua script compiles',!bl.size,`${nl} total; ${[...bl].slice(0,6).join(' | ')}`);

  // Original match finder against an independent flood fill.
  const rt=new Runtime();install(rt);const g=rt.add(await get('Puzzle'));
  const N=i=>g.nodes.get(i),set=(i,v)=>{const n=N(i);n.v=v},col=nm=>rt.col([...g.nodes.values()].find(n=>n.name===nm&&!n.x)).rows;
  set(37,3);set(749,3);
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  let bad=0,found=0;const COLS=3,CELLS=21;
  for(let t=0;t<300;t++){
    const b=Array.from({length:CELLS},()=>rnd()<.25?-1:Math.floor(rnd()*4));
    rt.tables.get(N(4).p.TIST).cols.get(N(4).p.TISC).rows=b.slice();
    rt.call(N(248));const got=col('Puzzle: MatchedIDs').slice().sort((a,b)=>a-b);
    const seen=new Set(),want=[];
    for(let s=0;s<CELLS;s++){if(b[s]<0||seen.has(s))continue;const q=[s],c=[];seen.add(s);while(q.length){const x=q.pop();c.push(x);for(const y of [x+COLS,x-COLS,x%COLS<COLS-1?x+1:-1,x%COLS?x-1:-1])if(y>=0&&y<CELLS&&!seen.has(y)&&b[y]===b[s]){seen.add(y);q.push(y)}}if(c.length>=3)want.push(...c)}
    want.sort((a,b)=>a-b);found+=want.length;if(got.join()!==want.join())bad++}
  ok('original match finder, 300 random grids',bad===0,`${found} matched blocks, ${bad} grids differ`);
  const rows=col('Puzzle: Blocks');rows.splice(0,rows.length,-1,0,-1,2,-1,3,...Array(15).fill(-1));rt.call(N(291));
  ok('original gravity step',rows.slice(0,6).join()==='2,0,3,-1,-1,-1',rows.slice(0,6).join());
  say('puzzle: not implemented yet '+JSON.stringify([...rt.missing]));

  // Original highway state machine loading a song the original game analysed.
  const h=new Runtime(),files=new Map();install(h,{files});const hg=h.add(await get('Highway'));
  const ash=new Float32Array(await(await fetch('song.ash')).arrayBuffer());
  const H=i=>hg.nodes.get(i);files.set(h.str(H(838)),ash);
  H(931).v=0;H(850).v=1;H(901).v=0;const t0=performance.now();h.call(H(934));
  const mean=ash.reduce((a,b)=>a+b,0)/ash.length;
  ok('highway loads cached analysis',H(319).v===ash.length&&h.col(H(537)).rows.length===ash.length,`${ash.length} samples, ${(ash.length/43.0664).toFixed(1)} s song`);
  ok('average intensity from graph',!H(1203)||near(H(508).v,mean) /* only later builds recalculate it for a stored song */,`${H(508).v} vs ${mean}`);
  ok('state advances to ring creation',H(931).v===2,`state ${H(931).v}`);
  say(`highway: ${h.calls} calls in ${(performance.now()-t0).toFixed(0)} ms, missing ${JSON.stringify([...h.missing])}`);

  // JavaScript port against rings produced by the original compiled plugin (tools/oracle).
  const T1=H(1162).p,T2=H(1160).p;
  for(const [name,side,leg] of [['01_24',0,1],['01_53',0,1],['00_24',0,0],['11_24',1,1]]){
    const o=new Float32Array(await(await fetch(`oracle_${name}.bin`)).arrayBuffer()),c=(o.length-31)/9;
    const r=buildRings({samples:ash,speed:Math.fround(3.25*25/43.06640625),minSpeed:Math.fround(.1),secondsPerSample:Math.fround(1/43.06640625),sidewinder:side,legacyTraffic:leg,legacyShape:leg,tiltCurve:v=>envelope(T1,v),panCurve:v=>envelope(T2,v),rand:msRand(1)});
    let dp=0,dr=0,dt=0,di=0,dm=0;for(let i=0;i<Math.min(c,r.count);i++){const q=31+i*9;for(let a=0;a<3;a++){dp=Math.max(dp,Math.abs(o[q+a]-r.pos[i*3+a]));dr=Math.max(dr,Math.abs(o[q+3+a]-r.rot[i*3+a]))}dt=Math.max(dt,Math.abs(o[q+6]-r.time[i]));di=Math.max(di,Math.abs(o[q+7]-r.intensity[i]));if(o[q+8]!==r.maxima[i])dm++}
    ok(`track equals original plugin [${name}]`,c===r.count&&dp<.5&&dr<1e-3&&dt<1e-3&&di<1e-6&&dm===0,`rings ${r.count}/${c}, max diff pos ${dp.toFixed(4)} rot ${dr.toExponential(1)} time ${dt} intensity ${di}, maxima differing ${dm}, best ring ${r.bestRing}/${o[23]}`)}

  // Every formula in the game against results from the original evaluator (tools/oracle/expression.ps1).
  {const src=await(await fetch('expr.json')).json(),out=(await(await fetch('expr.txt')).text()).split('\n'),pick=[0,1,-1,.5,2.5,-3.75,7,100.25];let good=0,bad=0,skip=0;
  src.forEach((e,q)=>{const o=out[q].split(' ');if(o[0]==='skip'){skip++;return}const fn=compile(e);let m=0,same=true;
    for(let s=0;s<8;s++){const r=Math.fround(fn(i=>(m|=1<<i,pick[(s*5+i*3+(s*i)%7)%8]),1,0,()=>0)),x=Number(o[1+s]);if(!(Object.is(r,x)||r===x||Math.abs(r-x)<=1e-5*Math.max(1,Math.abs(x))))same=false}
    same&&m===+o[9]?good++:bad++});
  ok('formulas equal original evaluator',bad===0&&good>1400,`${good} equal, ${bad} different, ${skip} use random/time/previous value and are not compared`)}

  // Whole original state machine, run to its finished state.
  let steps=0;const t1=performance.now();while(H(931).v<8&&steps++<200){h.nextFrame(1/60);h.call(H(934))}
  const P=h.col(H(182)).rows,mid=a=>(Math.min(...P.map(p=>p[a]))+Math.max(...P.map(p=>p[a])))/2;
  ok('state machine finishes the highway',H(931).v>=8,`state ${H(931).v} after ${steps} steps, ${(performance.now()-t1).toFixed(0)} ms, ${H(65).v} rings`);
  ok('track centred at origin',[0,1,2].every(a=>Math.abs(mid(a))<4),[0,1,2].map(a=>mid(a).toFixed(2)).join(' '));
  say('highway still missing: '+JSON.stringify([...h.missing]));

  // Group rules: an extern that passes children restarts the target group's calculations and supplies its interface channels.
  {const t=new Runtime();install(t,{files:new Map()});
  t.add({pool:'B.cgr',nodes:[{i:0,t:'Value',n:'In',ci:0},{i:1,t:'Expression Value',n:'Out',pub:1,k:[0],p:{e:'A+1'}},{i:2,t:'Value',n:'Out',p:{FLVA:77}}]});
  const a=t.add({pool:'A.cgr',nodes:[{i:0,t:'Value',n:'x',p:{FLVA:4}},{i:1,t:'Value',n:'Out',x:['B.cgr','Out'],k:[0]},{i:2,t:'Value',n:'y',p:{FLVA:9}},{i:3,t:'Value',n:'Out',x:['B.cgr','Out'],k:[2]}]});
  t.nextFrame();const v=[t.num(a.nodes.get(1)),t.num(a.nodes.get(3))];ok('extern passes children, twice in one frame',v[0]===5&&v[1]===10,v.join(' '))}

}
  if(!part||part==='ride'){const ash=new Float32Array(await(await fetch('song.ash')).arrayBuffer());
  // Ride the first two minutes at 60 frames per second (the error grows with frame length, not with time) through the original player, camera and drawing graphs.
  {const {Ride}=await import('../src/ride.js'),ride=new Ride(Object.assign(document.createElement('canvas'),{width:320,height:240}),{root:'../'});await ride.load();eraser(ride);ride.node('SpecialPurpose.cgr',489).v=thin;ride.build(ash);ride.start({minimal:true});
  const times=ride.rt.col(ride.node('Highway.cgr',320)).rows;let worst=0;for(let i=0;i<7200;i++){ride.step(1/60);worst=Math.max(worst,Math.abs(times[Math.floor(ride.ring)]-ride.time))}
  ok('player stays with the song',worst<.35,`worst ${worst.toFixed(3)} s in ${ride.time.toFixed(0)} s`);
  ride.start();ride.seek(150);for(let i=0;i<5;i++)ride.step(1/60);
  const d=ride.device,g=d.gl,px=new Uint8Array(320*240*4);d.resolve(d.back);g.bindFramebuffer(g.FRAMEBUFFER,d.back.fb);g.readPixels(0,0,320,240,g.RGBA,g.UNSIGNED_BYTE,px);let lit=0;for(let i=0;i<px.length;i+=4)if(px[i]+px[i+1]+px[i+2]>60)lit++;
  ok('full detail scene draws',d.draws>100&&lit>4000&&g.getError()===0&&!d.errors.length,`${d.draws} draws, ${lit} lit pixels`);
  say('ride still missing: '+JSON.stringify([...ride.rt.missing.keys()]))}

}
  if(!part||part==='audio'){
  // Song analysis against the original bass.dll (tools/oracle/bass.ps1).
  {const bin=async(u,T)=>new T(await(await fetch(u)).arrayBuffer()),{spectrum}=await import('../src/analyse.js'),{decode}=await import('../src/bass.js'),{Ride}=await import('../src/ride.js');
  const pcm=await bin('block.pcm',Int16Array),fft=await bin('block.fft',Float32Array),x=new Float32Array(1024);let e=0,a=0;
  for(let b=0;b<30;b++){for(let i=0;i<1024;i++)x[i]=(pcm[(b*1024+i)*2]+pcm[(b*1024+i)*2+1])/65536;const m=spectrum(x);for(let i=1;i<505;i++){e+=(m[i]-fft[b*512+i])**2;a+=fft[b*512+i]**2}}
  ok('FFT equals original library',Math.sqrt(e/a)<1e-6,`relative error ${Math.sqrt(e/a).toExponential(1)}`);
  const want=await bin('demo.sum',Float32Array),ride=new Ride(Object.assign(document.createElement('canvas'),{width:320,height:240}),{root:'../'});await ride.load();eraser(ride);
  const file=await(await fetch('../assets/demo.ogg')).arrayBuffer();await ride.open('demo.ogg',file);const got=ride.song;let mx=0,sm=0,wm=0;for(let i=0;i<Math.min(got.length,want.length);i++){const d=Math.abs(got[i]-want[i]);sm+=d;wm+=want[i];mx=Math.max(mx,d)}
  ok('song analysis equals original',got.length===want.length&&sm/wm<1e-3,`${got.length}/${want.length} samples, mean error ${(sm/wm).toExponential(1)}, max ${mx.toExponential(1)}, ${ride.rings} rings, ${ride.length.toFixed(2)} s`);
  ride.start();let wait=0;while(ride.waiting&&wait<900){ride.step(1/60);wait++}ok('song starts after the opening shot',Math.abs(wait/60-7.4)<.1&&ride.ring<7,`${(wait/60).toFixed(2)} s at ring ${ride.ring.toFixed(1)}`);
  {const b=ride.bass,N=(p,i)=>ride.node(p,i),fx=[...b.effects.values()].filter(e=>/\.wav$/i.test(e.path));await Promise.all(fx.map(e=>e.wait));const ready=fx.filter(e=>e.buffer).length,heard=[];b.onEffect=(...a)=>heard.push(a);
    ride.step(1/60);await new Promise(r=>setTimeout(r,200));const o=b.played||0;ride.rt.nextFrame(0,0);ride.rt.setStr(N('XX_Sounds.cgr',135),'overfill');ride.rt.setStr(N('XX_Sounds.cgr',24),'overfill');ride.rt.call(N('Puzzle.cgr',1148));b.onEffect=null;
    ok('game sound effects load and play',ready>20&&heard.length>0&&b.played===o+heard.filter(h=>b.effects.get(h[0]).buffer).length&&b.played>o,`${ready} of ${fx.length} files ready, ${heard.map(h=>h[0].split('\\').pop()+' at '+h[1].toFixed(2)).join()}, started ${(b.played||0)-o}`);say('sound files the game does not have: '+fx.filter(e=>!e.buffer).map(e=>e.path.split('\\').pop()).join())}
  for(let i=0;i<5;i++)ride.step(1/60);ok('song is audible in the ride',ride.bass.volume>0&&ride.bass.state()===1&&Math.abs(ride.bass.song.length-97)<.01,`game volume ${ride.bass.volume}, state ${ride.bass.state()}`);
  // The end of the ride: the original results screen, its buttons and the personal best.
  {const N=(p,i)=>ride.node(p,i),V=(p,i)=>N(p,i).v,S=i=>V('StatCollector.cgr',i),keep=new Map();ride.store={getItem:k=>keep.get(k)??null,setItem:(k,v)=>keep.set(k,v)};
  // The driver changes to the lane of the next block, or stays where it is.
  const toEnd=drive=>{ride.start({minimal:true});ride.sound=false;N('StartGroup',3294).v=1;N('XX_Camera.cgr',561).v=-1;if(!drive)ride.seek(80);const pat=ride.rt.col(N('StatCollector.cgr',57)).rows;let n=0;while(ride.state===5&&n++<7000){const at=V('Player.cgr',574),p=drive&&pat.find(v=>v[1]>at+1);if(p&&p[1]-at<9){const c='Digit'+(p[2]+1);ride.input.key(c,true);ride.input.key(c,false)}ride.step(1/60)}for(let i=0;i<900;i++)ride.step(1/60,i>895);return n};
  const n=toEnd(true),row=()=>ride.bests.map(c=>c.rows.at(-1));
  ok('ride ends on the results screen',ride.finished&&n<6500&&ride.device.draws>10&&!ride.device.errors.length,`state ${ride.state} after ${n} frames, ${ride.device.draws} draws, errors ${JSON.stringify(ride.device.errors)}`);
  ok('final score is points plus bonuses',S(152)>0&&S(795)>0&&S(151)===Math.round(S(152))+Math.round(S(795))+Math.round(S(1717)),`${S(152)} + ${S(795)} + ${S(1717)} = ${S(151)}`);
  const need=[404,405,406].map(i=>V('StartGroup',i));ok('medal follows the points needed',need[0]>0&&need[0]<need[1]&&need[1]<need[2]&&S(834)===need.filter(v=>S(151)>=v).length,`medal ${S(834)}, needs ${need.join()}`);
  const saved=JSON.parse(keep.get('audiosurf.personalBests')||'{}');ok('personal best is saved',row()[0]==='demo.ogg1'&&row()[1]===S(151)&&saved.score?.at(-1)===S(151),row().join('|'));
  // Click a button of the game: move there first, then press and release. The game ignores clicks for 4 ticks (0.16 s) after each one.
  const click=(x,y)=>{ride.input.point(x*320/1024,y*240/768);ride.step(1/60);ride.input.button(0,true);ride.step(1/60);ride.input.button(0,false);for(let i=0;i<20;i++)ride.step(1/60)};
  const first=S(151);click(600,600);const idle=ride.state;click(138,723);ok('Repeat Song button starts the ride again',idle===6&&ride.state===5,`state ${idle}, then ${ride.state}`);
  ok('next ride shows the personal best',ride.state===5&&V('StartGroup',5478)===first&&S(152)===0,`best ${V('StartGroup',5478)}, points ${S(152)}`);
  toEnd(false);const low=S(151);ok('a lower score keeps the best',low<first&&row()[1]===first,`${low} after ${first}, saved ${row()[1]}`);
  click(511,733);ok('Continue button leads to the menus',[2,3].includes(ride.state),`state ${ride.state}`);
  const other=ride.bests[1];other.rows=other.rows.slice(0,-1);ride.loadBests();ok('personal best is read back',row()[1]===Math.max(first,low),row().join('|'))}
  ride.bass.free();
  say('analysis still missing: '+JSON.stringify([...ride.rt.missing.keys()]))}
}
if(!part||part==='effects'){
  // Every shader of the game against the original text run by Direct3D 9 (tools/oracle/effects.ps1).
  const {Ride}=await import('../src/ride.js'),{Device}=await import('../src/device.js'),{effect}=await import('../src/effects.js'),{thruster}=await import('../src/thruster.js'),{Runtime}=await import('../src/runtime.js');
  {const bin=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),want=await bin('effects.bin'),src=await bin('effects.src'),list=await(await fetch('effects.json')).json();
  const d=new Device(Object.assign(document.createElement('canvas'),{width:64,height:48})),g=d.gl,rgb=new Uint8Array(64*48*4);for(let i=0;i<64*48;i++)for(let c=0;c<4;c++)rgb[i*4+c]=c<3?src[i*4+2-c]:255;
  const t=d.target(64,48,0,false);g.bindTexture(g.TEXTURE_2D,t.t);g.texSubImage2D(g.TEXTURE_2D,0,0,0,64,48,g.RGBA,g.UNSIGNED_BYTE,rgb);
  const groups={};for(const f of new Set(list.map(c=>c.g)))groups[f]=new Map((await get(f)).nodes.map(n=>[n.i,n]));
  const outs=[d.target(64,48),d.target(32,24)],far=[];let o=0;d.stages=[{wrap:3}];d.state.blend=null;
  for(const c of list){
    const m=groups[c.g],e=effect(m.get(m.get(c.i).k[1]).p.STVA);let worst=0,off=0;
    for(const r of outs){d.bind(r);d.pass(e,t,e.params.map(([,k,i])=>k==='VALUE'?c.V[i]??0:[...(c.C[i]||[0,0,0]),1]));const b=new Uint8Array(r.w*r.h*4);g.readPixels(0,0,r.w,r.h,g.RGBA,g.UNSIGNED_BYTE,b);
      for(let i=0;i<b.length;i+=4,o+=4)for(let k=0;k<4;k++){const q=Math.abs(b[i+k]-want[o+(k===3?3:2-k)]);worst=Math.max(worst,q);if(q>2)off++}}
    far.push([c.i,worst,off])}
  ok('shaders equal Direct3D 9',list.length===15&&far.every(f=>f[2]===0)&&g.getError()===0,'node, largest difference of 255, values more than 2 off: '+far.map(f=>f.join(' ')).join(', '))}
  // Tube plugin: 3 rings of 4 points with size 2 and spacing 5.
  {const v={0:3,3:5,4:4,9:.5,11:1},set={},rt={num:k=>k===2?set[1]+1:v[k]??1,vec:k=>k===6?[set[5],10,99]:k===8?[1,.5,.25]:[.5,1,1],setNum:(k,x)=>set[k]=x},m=thruster(rt,{kids:[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>i===0?'0':i)});
  ok('tube places its rings',m.pos.length===36&&[...m.pos.slice(9,12)].join()==='3,10,5'&&[...m.pos.slice(33)].join()==='9,30,15'&&[...m.col.slice(0,4)].join()==='63,127,127,127'&&m.idx.length===36&&[...m.idx.slice(0,18)].join()==='4,8,5,5,8,9,5,9,6,6,9,10,6,10,11,6,11,7'&&[...m.uv[0].filter((x,i)=>i%2)].join()==='0,0,0,0,0,0,0,0,0.5,0.5,0.5,0.5',[...m.idx.slice(0,18)].join()+' '+[...m.pos.slice(9,12)].join())}
  // A ride in full detail runs the bloom chain and shows flames.
  {const ash=new Float32Array(await(await fetch('song.ash')).arrayBuffer()),ride=new Ride(Object.assign(document.createElement('canvas'),{width:640,height:480}),{root:'../',store:null});await ride.load();eraser(ride);ride.build(ash);ride.start();
  const d=ride.device,g=d.gl,passes=new Map(),pass=d.pass;d.pass=function(e,...a){passes.set(e,(passes.get(e)||0)+1);return pass.call(this,e,...a)};
  const tubes=['RenderCommon.cgr 4720','RenderCommon.cgr 4932','TuneThruster.cgr 520','TuneThruster.cgr 676','Render_IndustrialTunnel.cgr 2550'];
  ride.seek(60);for(let i=0;i<240;i++)ride.step(1/60,i%8===7||i>235);for(let i=0;i<40&&d.pending;i++)await new Promise(r=>setTimeout(r,50));ride.step(1/60);
  const bloom=ride.node('Render_IndustrialTunnel.cgr',1796).rt,px=new Uint8Array(64*64*4);if(bloom){g.bindFramebuffer(g.FRAMEBUFFER,bloom.fb);g.readPixels(0,0,64,64,g.RGBA,g.UNSIGNED_BYTE,px)}let lit=0;for(let i=0;i<px.length;i+=4)if(px[i]+px[i+1]+px[i+2]>30)lit++;
  ok('bloom chain runs in a ride',passes.size>=5&&lit>40&&g.getError()===0&&!d.errors.length,`${passes.size} shaders, ${[...passes.values()].reduce((a,b)=>a+b,0)} passes, ${lit} of 4096 bloom points lit`);
  say('tubes drawn: '+tubes.filter(t=>ride.node(...t.split(' ').map((x,i)=>i?+x:x)).mesh?.rev).join(', '));
  say('ride still missing: '+JSON.stringify([...ride.rt.missing.keys()]))}
}
if(!part||part==='scenery'){
  // Keyframe animation against the original plugins (tools/oracle/motion.ps1), then the models in a ride.
  const S=await import('../src/scenery.js'),{Ride}=await import('../src/ride.js');
  {const j=await(await fetch('motion.json')).json(),want=new Float32Array(await(await fetch('motion.bin')).arrayBuffer()),bins={},data={},sets={},rt={num:n=>n.v,r:n=>n,miss(){}};
  for(const g of new Set(j.cases.map(c=>c[0]))){bins[g]=await(await fetch(`../assets/${g}.bin`)).arrayBuffer();data[g]=(await get(g)).nodes}
  const set=([g,i,,x])=>{const n=sets[g+i]||={type:'MotionSet',kids:[{}],g:{bin:bins[g]},p:data[g].find(n=>n.i===i).p};n.kids[0].v=x;return n};
  let worst=0,k=0;const check=m=>{const w=want.subarray(k*16,++k*16),s=Math.max(1,...w.map(Math.abs));for(let i=0;i<16;i++)worst=Math.max(worst,Math.abs(m[i]-w[i])/s||0);if(m.some(v=>v!==v))worst=Infinity};
  for(const c of j.cases)check(S.matrix(rt,set(c),c[2]));for(const [a,b,w] of j.blends)check(S.matrix(rt,{type:'MotionSetBlender',kids:[set(j.cases[a]),set(j.cases[b]),{v:w}]},j.cases[a][2]));
  ok('animation equals the original plugins',k*16===want.length&&k>1800&&worst<1e-3,`${k} matrices, largest relative difference ${worst.toExponential(1)}`)}
  {const ash=new Float32Array(await(await fetch('song.ash')).arrayBuffer()),ride=new Ride(Object.assign(document.createElement('canvas'),{width:320,height:240}),{root:'../',store:null});await ride.load();eraser(ride);ride.build(ash);ride.start();
  const d=ride.device,P=ride.rt.plugins.ImportObject,call=P.call,seen=new Map();P.call=(r,n)=>{const c=d.draws;call(r,n);seen.set(n.name,Math.max(seen.get(n.name)||0,d.draws-c))};
  const len=ride.rt.find('VisMusic.cgr','SongLength')||ride.node('VisMusic.cgr',5),real=len.v;
  // The length of the song picks one of three sets of scenery.
  for(const l of [0,1,2]){for(const t of [30,60,90]){ride.seek(t);for(let i=0;i<30;i++){len.v=l+.5;ride.step(1/60,i<27)}}}len.v=real;
  for(let i=0;i<60&&d.pending;i++)await new Promise(r=>setTimeout(r,50));
  say('models drawn: '+[...seen].map(([n,c])=>n+' '+c).join(', '));
  ok('scenery models draw in a ride',seen.size>=3&&[...seen.values()].some(c=>c>1)&&d.gl.getError()===0&&!d.errors.length);
  const all=[['SetPieces.cgr',103],['SetPiecesBlack.cgr',402],['SetPiecesBlack2.cgr',85],['SetPiecesBlack2.cgr',510],['SetPiecesWhite.cgr',103],['Squid_Black.cgr',0],['Squid_White.cgr',463]],out=[];
  for(const [g,i] of all){const n=ride.node(g,i);ride.rt.nextFrame(1/60,1);call(ride.rt,n);const f=n.frames.flat();out.push(n.frames.length===n.p.parents.length&&f.every(Number.isFinite)&&n.p.of.every(o=>o<n.frames.length))}
  ok('every model finds its frames',out.every(Boolean),out.join());
  ok('nothing missing in the ride',ride.rt.missing.size===0,JSON.stringify([...ride.rt.missing.keys()]))}
}
if(!part||part==='menu'){
  // From the first screen to a ride and back, with clicks on the original buttons.
  const {Ride}=await import('../src/ride.js'),{Drive}=await import('../src/files.js'),keep=new Map(),store={getItem:k=>keep.get(k)??null,setItem:(k,v)=>keep.set(k,v)};
  {const d=new Drive();d.add('C:\\Music\\b.mp3',5,0);d.add('C:\\Music\\A.ogg',5,0);d.add('c:\\\\music\\\\Rock\\x.mp3',5,0);const l=d.list('C:\\\\Music\\\\');
    ok('virtual drive lists folders and files',l.folders.join()==='Rock'&&l.files.join()==='A.ogg,b.mp3'&&d.file('C:\\\\MUSIC\\\\a.ogg').size===5&&!d.file('C:\\Music\\none.mp3')&&!d.file('C:\\Music'),JSON.stringify(l))}
  const ride=new Ride(Object.assign(document.createElement('canvas'),{width:1280,height:960}),{root:'../',store});await ride.load();
  const V=(p,i)=>ride.node(p,i).v,T=(p,i)=>ride.rt.str(ride.node(p,i)),run=async(n,until=()=>false)=>{for(let i=0;i<n&&!until();i++){ride.step(1/30,i%12===11||i===n-1);if(ride.reading)await ride.reading;if(i%20===19)await new Promise(r=>setTimeout(r))}};
  // Places as fractions of the screen: move, press, release.
  const click=async(x,y)=>{ride.input.point(x*1280,y*960);await run(2);ride.input.button(0,true);await run(1);ride.input.button(0,false);await run(25)};
  await run(30);const d0=ride.device.draws;ok('character screen draws with menu music',ride.state===2&&d0>40&&ride.bass.mode==='play'&&Math.abs(ride.bass.song.length-97)<1,`${d0} draws, ${ride.bass.mode} ${ride.bass.song?.length}`);
  const near=(a,b)=>Math.abs(a-b)<.005;ok('options of the original game are read',near(V('XX_gui.cgr',7767),1)&&near(V('XX_gui.cgr',7590),-.4+.8*.38),`menu volume ${V('XX_gui.cgr',7767)}, sound effects slider ${V('XX_gui.cgr',7590)}`);
  let full=[];ride.rt.setFullscreen=v=>full.push(v);await click(.93,.024);ok('Fullscreen button asks the page',full.join()==='true',full.join());
  // Tutorial: the video starts on a click, shows moving pictures and stops when the player goes back.
  await click(.293,.024);await click(.5,.32);const film=ride.node('CharacterTutorial.cgr',33);for(let i=0;i<60&&!(film.video?.currentTime>.3);i++){ride.step(1/30);await new Promise(r=>setTimeout(r,50))}
  ok('tutorial video plays',/StarterVideo\.mp4$/.test(film.video?.src)&&film.video.currentTime>.3&&film.made&&!ride.bass.playing,`${film.video?.src} at ${film.video?.currentTime}, error ${film.video?.error?.message}`);
  ride.step(1/30);{const g=ride.device.gl,w=300,h=200,b=new Uint8Array(w*h*4);g.readPixels(490,960-400,w,h,g.RGBA,g.UNSIGNED_BYTE,b);let green=0;for(let i=0;i<b.length;i+=4)if(b[i+1]>150&&b[i]>120&&b[i+2]<130)green++;ok('video covers the window behind it',green<w*h*.5,`${green} of ${w*h} points show the window`)}
  await click(.351,.947);ok('Skip Part 2 stops the video',film.video.paused&&ride.state===2,`state ${ride.state}, paused ${film.video.paused}`);
  await click(.347,.293);ok('click on a character opens the song menu',ride.state===3&&V('StartGroup',2868)===17&&V('StartGroup',4488)===0,`state ${ride.state}, character ${V('StartGroup',2868)}, league ${V('StartGroup',4488)}`);
  await click(.5,.834); // Continue in the help window that follows the tutorial
  await click(.236,.374);await click(.194,.449);ok('folders of the soundtrack open',/Portal/.test(T('FileBrowser.cgr',22))&&V('FileBrowser.cgr',169)===13,`${T('FileBrowser.cgr',22)} ${V('FileBrowser.cgr',169)} files`);
  {const {nativeRate}=await import('../src/bass.js'),tag=n=>[73,68,51,4,0,0,0,0,0,n,...Array(n).fill(0)],two=new Uint8Array([...tag(20),...tag(30).fill(0xff,20,22).fill(0xe3,21,22),0xff,0xfb,0x90,0x64,...Array(400).fill(0)]);
    ok('sample rate is found behind two ID3 tags',nativeRate(two.buffer)===44100,String(nativeRate(two.buffer)))}
  // Songs can also be added on the character screen, before the song menu was ever open, and again after going back to it.
  {const r=new Ride(document.createElement('canvas'),{root:'../',store:null});await r.load();const go=async n=>{for(let i=0;i<n;i++)r.step(1/30,false)},list=()=>r.rt.str(r.node('FileBrowser.cgr',1095));await go(30);const from=r.state;r.addSongs([new File(['x'],'First.mp3')]);await go(60);const a=list();
    r.node('StartGroup',855).v=2;await go(60);const back=r.state;r.addSongs([new File(['x'],'Next.wma')]);await go(60);
    ok('songs added on the character screen show in My Music',from===2&&back===2&&a==='First.mp3\r\n'&&list()==='First.mp3\r\nNext.wma\r\n',JSON.stringify([from,a,back,list()]));r.bass.free()}
  const demo=await(await fetch('../assets/demo.ogg')).blob(),n=ride.addSongs([new File([demo],'My Song.ogg'),new File(['x'],'notes.txt'),new File(['no music'],'Broken.mp3')]);await run(5);
  {const p='C:\\Music\\My Song.ogg',size=ride.drive.file(p).size;ok('a different song with the same name gets a number',ride.drive.free(p,size+1)==='C:\\Music\\My Song (2).ogg'&&ride.drive.free(p,size)===p)}
  ok('added songs show in My Music',n===2&&T('FileBrowser.cgr',1095)==='Broken.mp3\r\nMy Song.ogg\r\n',JSON.stringify(T('FileBrowser.cgr',1095)));
  {const {songName}=await import('../src/files.js'),l=[songName(new File(['x'],'Song',{type:'audio/mpeg'})),songName(new File(['x'],'Song.WMA')),songName(new File(['x'],'note',{type:'text/plain'}))];ok('a song without an extension is known by its type',l[0]==='Song.mp3'&&l[1]==='Song.WMA'&&l[2]===null,l.join())}
  let bad='';ride.onError=(e,name)=>{bad=name};await click(.236,.374);ok('an unreadable file returns to the song menu',bad==='Broken.mp3'&&ride.state===3,`${bad}, state ${ride.state}`);
  await click(.236,.399);await run(3000,()=>V('StartGroup',2010)>=36);await run(40);
  ok('original loading screen builds the track',ride.state===4&&V('Highway.cgr',931)===8&&V('Highway.cgr',65)>2000,`state ${ride.state}, ${V('Highway.cgr',65)} rings, stage ${V('StartGroup',2010)}, song ${ride.name}`);
  let begun=0;ride.onRide=()=>begun++;await click(.499,.939);ok('Play button starts the ride',ride.state===5&&begun===1&&ride.sound&&Math.abs(ride.length-97)<1&&V('Player.cgr',574)<20,`state ${ride.state}, ${ride.length} s, ring ${ride.ring}`);
  ok('chosen character rides',V('StartGroup',2868)===17,String(V('StartGroup',2868)));
  // As in the original, menu music returns on the results screen, not when a ride is given up.
  ride.seek(94);for(let t=performance.now(),l=t;ride.state===5&&l-t<12000;){await new Promise(r=>setTimeout(r,25));const now=performance.now();ride.step(Math.min(.08,(now-l)/1000),false);l=now} // the song plays in real time
  await run(60);const loop=ride.bass.song?.length;ok('results screen plays the menu loop',ride.state===6&&ride.bass.playing&&loop!==ride.length&&loop===ride.bass.songs.get('c:\\audiosurf\\laddermusic\\circuit_breakdown_alternate_loop.ogg').length,`state ${ride.state}, ${loop} s`);
  await click(.499,.954);ok('after the results the menus go on with music',[2,3].includes(ride.state)&&ride.bass.playing,`state ${ride.state}`);
  if(ride.state===2){await click(.247,.587);ok('another character can be chosen',V('StartGroup',2868)===11&&ride.state===3,String(V('StartGroup',2868)))}
  ride.addSongs([new File([demo],'Second.ogg')]);await run(5);await click(.236,.424);await run(3000,()=>V('StartGroup',2010)>=36);await run(40);await click(.499,.939);
  ok('a second song loads and starts',ride.state===5&&ride.name==='Second.ogg'&&V('Player.cgr',574)<20,`state ${ride.state}, ${ride.name}`);
  ride.leave();await run(40);ok('giving up a ride leads to the song menu',ride.state===3&&!ride.bass.playing,`state ${ride.state}`);
  const next=new Ride(document.createElement('canvas'),{root:'../',store});await next.load();const recent=next.rt.tables.get(next.node('QuickPicks.cgr',165).p.guid);
  ok('recent songs and progress are kept',[...recent.cols.values()].some(c=>c.rows.some(v=>v==='My Song.ogg')),JSON.stringify([...recent.cols.values()].map(c=>[c.name,c.rows])));
  ok('nothing missing in the menus',ride.rt.missing.size===0&&!ride.device.errors.length,JSON.stringify([...ride.rt.missing.keys(),...ride.device.errors]));ride.bass.free()}
if(!part||part==='tutorial'){
  // Title screen, credits, the interactive part of the tutorial, and another screen size, with clicks as a player does.
  const {Ride}=await import('../src/ride.js'),store={getItem:()=>null,setItem(){}},ride=new Ride(Object.assign(document.createElement('canvas'),{width:1280,height:960}),{root:'../',store});await ride.load();
  const V=(p,i)=>ride.node(p,i).v,run=async(n,until=()=>false)=>{for(let i=0;i<n&&!until();i++){ride.step(1/30,i%12===11||i===n-1);if(ride.reading)await ride.reading;if(i%20===19)await new Promise(r=>setTimeout(r))}};
  const click=async(x,y)=>{ride.input.point(x*ride.device.width,y*ride.device.height);await run(2);ride.input.button(0,true);await run(1);ride.input.button(0,false);await run(25)};
  const real=async(ms,until=()=>false)=>{for(let t=performance.now(),l=t;!until()&&l-t<ms;){await new Promise(r=>setTimeout(r,20));const n=performance.now();ride.step(Math.min(.08,(n-l)/1000),false);l=n}}; // the song plays in real time
  // Green points of a message box in the picture. Text and buttons lie on it.
  const green=()=>{ride.step(1/60,true);const g=ride.device.gl,w=ride.device.width,h=ride.device.height,b=new Uint8Array(w*h*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,b);ride.device.bind(ride.device.now);let n=0;for(let i=0;i<b.length;i+=4)if(b[i+1]>180&&b[i]>120&&b[i]<230&&b[i+2]<150)n++;return n/(w*h)};
  const key=async k=>{ride.input.key(k,true);await run(1);ride.input.key(k,false);await real(300)};
  let closed=0;ride.rt.quit=()=>closed++;await run(30);
  await click(.03,.024);ok('Back leads to the title screen',ride.state===0,`state ${ride.state}`);
  await click(.488,.607);ok('Credits open',V('MainMenu.cgr',4774)===1);await click(.03,.024);ok('Back closes the credits',V('MainMenu.cgr',4774)===0&&ride.state===0);
  await click(.488,.655);ok('Exit asks the page to close',closed===1,String(closed));
  await click(.488,.555);ok('Play leads to the characters',ride.state===2,`state ${ride.state}`);
  await click(.293,.024);await click(.5,.32);await click(.637,.947);ok('Play Part 2 leads to the songs',ride.state===3&&V('SavedConstants.cgr',210)===1&&V('StartGroup',2868)===5,`state ${ride.state}, vehicle ${V('StartGroup',2868)}`);
  await click(.5,.834);ride.addSongs([new File([await(await fetch('../assets/demo.ogg')).blob()],'My Song.ogg')]);await run(5);await click(.236,.374);await run(3000,()=>V('StartGroup',2010)>=36);await run(40);await click(.499,.939);
  const box=[green()];ok('a song under 2.5 minutes is refused',ride.state===4&&box[0]>.08);await click(.499,.36);await run(20);ok('and the tutorial starts again',ride.state===2,`state ${ride.state}`);
  const long=JSON.parse(await(await fetch('../assets/music.json')).text()).map(m=>m[0]).find(m=>/Taste of Blood/.test(m)),u='../assets/'+long.split('\\').map(encodeURIComponent).join('/');
  await click(.637,.947);await click(.5,.834);ride.addSongs([new File([await(await fetch(u)).blob()],'Long.mp3')]);await run(5);await click(.236,.374);await run(3000,()=>V('StartGroup',2010)>=36);await run(40);await click(.499,.939);
  const stage=()=>V('StartGroup',4843);
  await real(300);const early=ride.waiting;ride.openPause();await real(500);const shown=ride.halted;await key('Escape');ok('a pause before the song starts',early&&shown&&!ride.halted&&ride.waiting,`waiting ${early}, shown ${shown}, halted ${ride.halted}`);
  await real(12000,()=>ride.halted);ok('the welcome message stops the ride and the music',ride.halted&&!ride.bass.playing&&stage()===0&&ride.time<3,`stage ${stage()} at ${ride.time}`);box.push(green());
  const still=ride.time;await run(30);ok('nothing moves behind the message',ride.time===still);
  await click(.722,.753);await real(700);ok('OK goes on',!ride.halted&&ride.bass.playing&&ride.time>still,`halted ${ride.halted}, ${ride.time}`);
  ride.seek(29);await real(4000,()=>ride.halted);ok('red blocks are announced after 30 seconds',ride.halted&&stage()===1,`stage ${stage()} at ${ride.time}`);
  await click(.722,.753);ok('the second message stays for a moment',ride.halted);await run(80);box.push(green());await click(.722,.753);ok('then OK goes on',!ride.halted);
  // Put three touching blocks in the puzzle: the game finds the cluster itself.
  {const b=ride.rt.col(ride.node('Puzzle.cgr',4)).rows;b[0]=b[1]=b[2]=2}
  let made=false;await real(7000,()=>made=ride.halted&&V('TutorialOverlord.cgr',748)>0);ok('the first cluster is explained',made,`at ${ride.time}, stage ${stage()}`);
  if(made){box.push(green());await click(.499,.475);ok('OK goes on after the cluster',!ride.halted)}
  // The pause screen of the game itself, in the middle of a song.
  await key('F10');const at=ride.time;await real(500);ok('F10 opens the pause screen',ride.halted&&!ride.bass.playing&&ride.time===at,`halted ${ride.halted}, playing ${ride.bass.playing}`);
  await key('Escape');await real(900);ok('Esc closes it and the song goes on',!ride.halted&&ride.bass.playing&&ride.time>at+.3&&ride.time<at+3,`halted ${ride.halted}, playing ${ride.bass.playing}, ${at} to ${ride.time}`);
  ride.openPause();const twice=ride.time;ride.openPause();await real(400);ok('the page opens the pause screen once',ride.halted&&!ride.bass.playing&&ride.time===twice);
  await click(.498,.14);await real(700);ok('Resume goes on',!ride.halted&&ride.bass.playing&&ride.time>twice,`halted ${ride.halted}, ${twice} to ${ride.time}`);
  ride.seek(59);await real(4000,()=>ride.halted&&stage()===2);if(V('TutorialOverlord.cgr',748)>0&&stage()!==2){await click(.499,.475);await real(3000,()=>stage()===2)}ok('blue blocks are announced after 60 seconds',ride.halted&&stage()===2,`stage ${stage()} at ${ride.time}`);
  ok('messages have their green box',box.every(b=>b>.08),box.map(b=>b.toFixed(3)).join());
  // Another screen size during a message, as when the player goes to fullscreen.
  ride.resize(1920,1080);await run(3);const wide=green();ok('the message fits a wide screen',ride.device.gl.canvas.width===1920&&wide>.08&&ride.device.gl.getError()===0,wide.toFixed(3));await click(.722,.753);ok('and its button still works',!ride.halted);ride.resize(1280,960);
  // Every message has its own place for OK.
  const answer=()=>V('TutorialOverlord.cgr',748)>0?click(.499,.475):click(.722,.753);
  ride.seek(120);await real(4000,()=>ride.halted);ok('the other colours are announced after two minutes',ride.halted&&stage()===3,`stage ${stage()} at ${ride.time}`);await answer();
  ride.seek(ride.length-6);for(let i=0;i<4&&ride.state===5&&V('TutorialOverlord.cgr',601)===0;i++){await real(7000,()=>ride.halted);if(V('TutorialOverlord.cgr',601)===0)await answer()}
  ok('the end of the song has its message',ride.halted&&V('TutorialOverlord.cgr',601)===1,`state ${ride.state} at ${ride.time}`);await click(.722,.753);await real(6000,()=>ride.state!==5);
  ok('the tutorial ends on the results screen',ride.state===6,`state ${ride.state}`);
  ok('nothing missing in the tutorial',ride.rt.missing.size===0&&!ride.device.errors.length,JSON.stringify([...ride.rt.missing.keys(),...ride.device.errors]));ride.bass.free()}
if(!part||part==='skins'){
  // Backgrounds and Freeride, chosen with clicks as a player does.
  const {Ride}=await import('../src/ride.js'),store={getItem:()=>null,setItem(){}},ride=new Ride(Object.assign(document.createElement('canvas'),{width:1280,height:960}),{root:'../',store});await ride.load();
  const V=(p,i)=>ride.node(p,i).v,run=async(n,until=()=>false)=>{for(let i=0;i<n&&!until();i++){ride.step(1/30,i%12===11||i===n-1);if(ride.reading)await ride.reading;if(i%20===19)await new Promise(r=>setTimeout(r))}};
  const click=async(x,y)=>{ride.input.point(x*1280,y*960);await run(2);ride.input.button(0,true);await run(1);ride.input.button(0,false);await run(25)};
  const demo=await(await fetch('../assets/demo.ogg')).blob();let first=true;await run(30);
  const play=async()=>{if(first){first=false;ride.addSongs([new File([demo],'A Song.ogg'),new File([demo],'B Song.ogg')])}else ride.showMusic();await run(5);await click(.236,.374);await run(3000,()=>V('StartGroup',2010)>=36);await run(40);await click(.499,.939);return ride.state===5};
  const freeride=async y=>{ride.input.point(.397*1280,.024*960);await run(20);await click(.399,y)};
  // The upper part of the picture, as an average from 0 to 255.
  const sky=()=>{ride.step(1/60,true);const c=document.createElement('canvas');c.width=1280;c.height=200;const x=c.getContext('2d');x.drawImage(ride.device.gl.canvas,0,60,1280,200,0,0,1280,200);const b=x.getImageData(0,0,1280,200).data;let a=0;for(let i=0;i<b.length;i+=4)a+=b[i]+b[i+1]+b[i+2];return Math.round(a/(1280*200*3))};
  const map=()=>{ride.rt.nextFrame(0,0);const t=ride.node('XX_gui.cgr',4851).made,g=ride.device.gl,f=g.createFramebuffer(),b=new Uint8Array(4*512*256);g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t.t,0);g.readPixels(0,0,512,256,g.RGBA,g.UNSIGNED_BYTE,b);g.deleteFramebuffer(f);let w=0;for(let i=0;i<b.length;i+=4)if(b[i]>127)w++;return w/(512*256)};
  const back=async()=>{ride.leave();await run(40);await click(.03,.024);await run(20)};
  await click(.347,.293);let on=await play();ride.seek(35);for(let i=0;i<30;i++)ride.step(1/60,i>25);for(let i=0;i<100&&ride.device.pending;i++)await new Promise(r=>setTimeout(r,50));
  const light=sky(),lightMap=map();ok('Mono of the Casual league rides on white',on&&V('StartGroup',4483)===1&&light>120&&lightMap>.9,`sky ${light}, minimap ${lightMap.toFixed(3)}`);
  ok('Mono has its own abilities',V('SpecialPurpose.cgr',269)===1&&V('SpecialPurpose.cgr',676)===0,`ninja ${V('SpecialPurpose.cgr',269)}, eraser ${V('SpecialPurpose.cgr',676)}`);
  for(const [name,y,type] of [['classic',.172,0],['visualizer',.225,1]]){
    await back();await freeride(y);ok(`Freeride ${name} opens the song menu`,ride.state===3&&V('StartGroup',2868)===8&&V('StartGroup',5262)===type,`state ${ride.state}, vehicle ${V('StartGroup',2868)}, type ${V('StartGroup',5262)}`);
    on=await play();ride.seek(35);for(let i=0;i<120;i++)ride.step(1/60,i>115);for(let i=0;i<100&&ride.device.pending;i++)await new Promise(r=>setTimeout(r,50));
    const dark=sky(),darkMap=map();ok(`Freeride ${name} rides on black`,on&&V('SpecialPurpose.cgr',1036)===1&&V('StartGroup',4483)===0&&dark>2&&dark<light-40&&darkMap<.1,`flag ${V('SpecialPurpose.cgr',1036)}, sky ${dark}, minimap ${darkMap.toFixed(3)}`)}
  // The Visualizer shows the road four times, mirrored left to right.
  {const c=document.createElement('canvas');c.width=1280;c.height=960;const x=c.getContext('2d',{willReadFrequently:true});ride.step(1/60,true);x.drawImage(ride.device.gl.canvas,0,0);const b=x.getImageData(0,300,1280,360).data;let same=0,lit=0;
    for(let y=0;y<360;y+=4)for(let i=60;i<600;i+=4){const p=(y*1280+i)*4,q=(y*1280+1279-i)*4;if(b[p]+b[p+1]+b[p+2]<60)continue;lit++;if(Math.abs(b[p]-b[q])+Math.abs(b[p+1]-b[q+1])+Math.abs(b[p+2]-b[q+2])<90)same++}
    ok('the Visualizer mirrors the picture',lit>1000&&same>lit*.9,`${same} of ${lit} lit points`);
    const m=ride.node('Render_IndustrialTunnel.cgr',7784).mesh;ok('the mirror has its 16 points and 24 indices',m.c===16&&m.q===24&&Math.max(...m.idx)===15&&Math.max(...m.pos)===.5,`${m.c}, ${m.q}`)}
  ride.seek(94);for(let t=performance.now(),l=t;ride.state===5&&l-t<12000;){await new Promise(r=>setTimeout(r,25));const now=performance.now();ride.step(Math.min(.08,(now-l)/1000),false);l=now}
  await run(3000,()=>ride.state===5||ride.state===2);await run(30);ok('Freeride goes on with the next song',ride.state===5&&ride.name==='B Song.ogg'&&ride.time<30&&V('SpecialPurpose.cgr',1036)===1,`state ${ride.state}, ${ride.name}, ${ride.time.toFixed(1)} s`);
  ok('nothing missing with skins and Freeride',ride.rt.missing.size===0&&!ride.device.errors.length,JSON.stringify([...ride.rt.missing.keys(),...ride.device.errors]));ride.bass.free()}
}catch(e){fail++;say('ERROR '+e.stack)}
document.getElementById('out').textContent=log.join('\n')+`\nDONE failures=${fail}`;
if(part)navigator.sendBeacon(`/beat/${as}`,`finished, ${log.length} tests`);
// A result can get lost when several browsers finish together, so send it until the runner confirms it.
if(part)for(let i=0;i<20;i++){try{if((await fetch('/'+as,{method:'POST',body:document.getElementById('out').textContent,signal:AbortSignal.timeout(1500)})).ok)break}catch(e){navigator.sendBeacon(`/beat/${as}`,`sending again: ${e}`)}}
