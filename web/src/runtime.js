// Quest3D channel-graph runtime. Runs the original game's logic graphs unchanged.
import {compile} from './expr.js';
import {envelope} from './envelope.js';
import {msRand} from './tagtracker.js';
import * as M from './matrix.js';
const f32=Math.fround;
// The parts of the C strftime function that the game's formats use.
const strftime=(f,d)=>{const z=(v,n=2)=>String(v).padStart(n,'0'),h=d.getHours(),q={H:z(h),I:z(h%12||12),M:z(d.getMinutes()),S:z(d.getSeconds()),d:z(d.getDate()),m:z(d.getMonth()+1),y:z(d.getFullYear()%100),Y:d.getFullYear(),p:h<12?'AM':'PM',j:z(Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-new Date(d.getFullYear(),0,1))/864e5)+1,3),'%':'%'};q.X=`${q.H}:${q.M}:${q.S}`;q.x=`${q.m}/${q.d}/${q.y}`;q.c=`${q.x} ${q.X}`;return f.replace(/%(.)/g,(m,c)=>q[c]??m)};
const yes=v=>v>.9999; // the original If and IfElse accept 1 (with a small tolerance) or more
// Types that calculate once per frame unless the graph marks them "calculate on every use".
const ONCE=new Set(['Value','Expression Value','ValueOperator','Array Value','Array Vector','Array Text','Value Vector','VectorOperator','ChannelCaller','CallSelected','If','IfElse','Trigger','Array Matrix','MatrixOperator','Motion','Inertia','SysInfo','3D Object']);
export class Runtime{
  constructor(){this.pools=new Map();this.tables=new Map();this.tc=1;this.now=0;this.dt=0;this.frame=1;this.msRand=msRand(Date.now());this.random=()=>f32(this.msRand()*f32(1/32767));this.plugins={};this.missing=new Map();this.calls=0}
  add(json){
    const g={pool:json.pool,tree:0,caller:null,bin:json.data,nodes:new Map(),names:new Map()};
    for(const j of json.nodes){
      const p=j.p||{},n={id:j.i,type:j.t,name:j.n,g,p,x:j.x,kids:[],v:p.FLVA??0,every:!!j.c,seen:0,ci:j.ci,tm:j.tm??1};
      if(p.VECT)n.vec=p.VECT.slice(0,3);
      if(p.MATR)n.mat=p.MATR.slice();
      n.text=p.STWA||p.STVA||'';
      if(p.e!==undefined)n.fn=compile(p.e);
      g.nodes.set(n.id,n);
      if(!j.x&&j.pub)g.names.set(n.name,n); // names repeat; only the public one can be the target of an extern
      if(j.t==='Array Table'&&!j.x)this.tables.set(p.guid,{name:n.name,cols:new Map(p.cols.map(c=>[c.guid,{...c,rows:c.rows.slice()}]))});
    }
    for(const j of json.nodes)g.nodes.get(j.i).kids=(j.k||[]).map(k=>k<0?null:g.nodes.get(k)||null);
    this.pools.set(json.pool.toLowerCase(),g);return g}
  // An extern points at a named channel in another group. Follow it when that group is loaded.
  // Entering a group through an extern that passes children makes the whole group calculate again,
  // and the group's interface channels then stand for those children.
  r(n){
    if(!n)return n;
    if(n.ci!==undefined)return this.r(n.g.caller?.kids[n.ci])||null;
    if(!n.x)return n;
    const t=this.target(n);if(t===n)return n;
    const passes=n.kids.length>0;
    if(n.tm===2||(n.tm===1&&passes))t.g.tree++;
    t.g.caller=passes?n:null;
    return t.ci!==undefined||t.x?this.r(t):t}
  target(n){
    if(n.to&&n.toGen===this.pools.size)return n.to;
    const p=n.x[0].toLowerCase(),g=this.pools.get(p)||this.pools.get(p+'.cgr'),t=g&&g.names.get(n.x[1]);
    if(t){n.to=t;n.toGen=this.pools.size;return t}
    return n}
  find(pool,name){return this.pools.get(pool.toLowerCase())?.names.get(name)}
  miss(n,how){const k=`${how} ${n.type}`;this.missing.set(k,(this.missing.get(k)||0)+1)}
  // True when this channel must calculate now; false when this frame's result still stands.
  due(n){if(n.every)return true;const now=this.frame+n.g.tree;if(n.seen===now)return false;n.seen=now;return true}
  nextFrame(dt=0,tc=1){this.frame++;this.now+=dt;this.dt=dt;this.tc=Math.min(2,tc)}
  col(n){return this.tables.get(n.p.TIST)?.cols.get(n.p.TISC)}
  row(n){return Math.trunc(this.num(n.kids[0]))}

  num(n){
    n=this.r(n);if(!n)return 0;
    if(ONCE.has(n.type)&&!this.due(n))return n.type==='Trigger'?n.fired||0:n.v;
    switch(n.type){
      case 'Value':return n.kids[0]?n.v=this.num(n.kids[0]):n.v;
      case 'Expression Value':return n.v=f32(n.fn(i=>this.num(n.kids[i]),this.tc,n.v,this.random));
      case 'Envelope':return n.p.x?envelope(n.p,this.num(n.kids[0])):0;
      case 'Array Value':{const c=this.col(n);return c?n.v=c.rows[this.row(n)]??0:n.v}
      case 'Array InfoValue':{const c=this.r(n.kids[0]);if(c?.type==='Array Table')return Math.max(0,...[...this.tables.get(c.p.guid).cols.values()].map(q=>q.rows.length));return c?this.col(c)?.rows.length??0:0}
      case 'ValueOperator':return n.v=f32(this.valueOp(n));
      case 'Trigger':return n.fired||0;
      case 'ChannelSwitch':return this.num(this.pick(n));
      case 'CallOnGetChild':this.call(n.kids[0]);return this.num(n.kids[1]);
      case 'TickCount':return this.tc; // frame time in 25ths of a second, at most 2
      case 'Inertia':return n.v=this.inertia(n);
      case 'SysInfo':return n.v=this.sysInfo(n);
      case '':return n.v;
    }
    const pl=this.plugins[n.type];if(pl?.num)return pl.num(this,n);
    if(n.x)return n.v;
    this.miss(n,'num');return 0}
  setNum(n,v){
    n=this.r(n);if(!n)return;v=f32(v);
    switch(n.type){
      case 'Value':case 'Expression Value':case 'ValueOperator':n.v=v;return; // not passed on to the child
      case 'Array Value':{const c=this.col(n);if(c)this.put(c,this.row(n),v,0);n.v=v;return}
      // Sets the key at the current input, or adds a linear one there.
      case 'Envelope':{const p=n.p;if(!p.x)return;const t=this.num(n.kids[0]);let i=p.x.indexOf(t);if(i<0){i=p.x.findIndex(x=>x>t);if(i<0)i=p.x.length;p.x.splice(i,0,t);for(const c of ['y','t','c','b'])p[c]?.splice(i,0,0)}p.y[i]=v;return}
      case 'ChannelSwitch':return this.setNum(this.pick(n),v);
      case 'Set Value':n.p.FLVA=v;return; // the constant it uses without a source
      case 'CallOnGetChild':return this.setNum(n.kids[1],v);
    }
    const pl=this.plugins[n.type];if(pl?.setNum)return pl.setNum(this,n,v);
    if(n.x){n.v=v;return}
    this.miss(n,'setNum')}
  put(c,i,v,fill){if(i<0||i>1e7)return;while(c.rows.length<i)c.rows.push(fill);c.rows[i]=v}
  pick(n){return this.r(n.kids[1+Math.max(0,Math.trunc(this.num(n.kids[0])))])} // the original takes a negative number as 0
  // CallSelected: input 1 is for numbers out of range, and the choices start at input 2.
  selected(n){const v=n.kids[0]?this.num(n.kids[0]):n.v,c=n.kids.length-2;n.v=v;return this.r(n.kids[c<1||v<0||v>c-1?1:2+Math.trunc(v)])}

  vec(n){
    n=this.r(n);if(!n)return [0,0,0];
    if(ONCE.has(n.type)&&!this.due(n))return (n.vec||[0,0,0]).slice();
    switch(n.type){
      case 'Value Vector':{const o=n.vec||=[0,0,0];return [0,1,2].map(i=>n.kids[i]?o[i]=this.num(n.kids[i]):o[i])}
      case 'Array Vector':return (n.vec=(this.col(n)?.rows[this.row(n)]||[0,0,0]).slice()).slice();
      case 'VectorOperator':return (n.vec=this.vectorOp(n)).slice();
      case 'ChannelSwitch':return this.vec(this.pick(n));
      case 'CallOnGetChild':this.call(n.kids[0]);return this.vec(n.kids[1]);
    }
    const pl=this.plugins[n.type];if(pl?.vec)return pl.vec(this,n);
    if(n.x)return n.vec||[0,0,0];
    this.miss(n,'vec');return [0,0,0]}
  setVec(n,v){
    n=this.r(n);if(!n)return;v=v.map(f32);
    switch(n.type){
      case 'Value Vector':n.vec=v.slice();for(let i=0;i<3;i++)if(n.kids[i])this.setNum(n.kids[i],v[i]);return;
      case 'Array Vector':{const c=this.col(n);if(c)this.put(c,this.row(n),v.slice(),[0,0,0]);n.vec=v.slice();return}
      case 'ChannelSwitch':return this.setVec(this.pick(n),v);
      case 'CallOnGetChild':return this.setVec(n.kids[1],v);
    }
    if(n.x){n.vec=v.slice();return}
    this.miss(n,'setVec')}

  // Row-vector matrices. Drawing plugins and cameras read these.
  mat(n){
    n=this.r(n);if(!n)return M.identity();
    if(ONCE.has(n.type)&&!this.due(n))return (n.mat||M.identity()).slice();
    switch(n.type){
      case 'Matrix':return (n.mat||=M.identity()).slice();
      case 'Array Matrix':{const v=this.col(n)?.rows[this.row(n)];if(v)n.mat=v.slice();return (n.mat||=M.identity()).slice()}
      case 'Motion':{const k=n.kids;return (n.mat=M.motion(k[0]?this.vec(k[0]):[0,0,0],k[1]?this.vec(k[1]):[0,0,0],k[2]?this.vec(k[2]):[1,1,1],k[3]&&this.mat(k[3]),k[4]&&this.mat(k[4]))).slice()}
      case 'MatrixOperator':return (n.mat=this.matrixOp(n)).slice();
      case 'InterpolateRotationQuaternions':{
        const k=n.kids;if(!k[2]||!k[3]||!k[4])return (n.mat||=M.identity()).slice();
        const q=r=>M.quatYPR(-r[0],-r[1],-r[2]),t=this.num(k[4]),o=M.fromQuat(M.slerp(q(this.vec(k[2])),q(this.vec(k[3])),t));
        if(k[0]&&k[1]){const a=this.vec(k[0]),b=this.vec(k[1]);for(let i=0;i<3;i++)o[12+i]=a[i]+(b[i]-a[i])*t}
        return (n.mat=o).slice()}
      case 'ProjectionMatrix':{const k=n.kids;return M.projection(k[0]?this.num(k[0]):f32(.4),k[1]?this.num(k[1]):4000,k[2]?this.num(k[2]):1)}
      case 'ChannelSwitch':return this.mat(this.pick(n));
      case 'CallOnGetChild':this.call(n.kids[0]);return this.mat(n.kids[1]);
    }
    const pl=this.plugins[n.type];if(pl?.mat)return pl.mat(this,n);
    if(n.x)return (n.mat||M.identity()).slice();
    this.miss(n,'mat');return M.identity()}
  setMat(n,m){
    n=this.r(n);if(!n)return;
    switch(n.type){
      case 'Array Matrix':{const c=this.col(n);if(c)this.put(c,this.row(n),m.slice(),null);n.mat=m.slice();return}
      case 'ChannelSwitch':return this.setMat(this.pick(n),m);
      case 'CallOnGetChild':return this.setMat(n.kids[1],m);
    }
    n.mat=m.slice()}
  matrixOp(n){
    const k=n.kids,A=()=>this.mat(k[0]),old=n.mat||M.identity();
    switch(n.p.MAOT){
      case 1:return !k[0]?k[1]?this.mat(k[1]):old:k[1]?M.mul(A(),this.mat(k[1])):A();
      case 2:return M.invert(A());
      case 4:return k[0]?M.rotationOf(A()):old;
      case 5:case 30:return this.gfx?M.invert(this.gfx.view):old;
      case 11:return this.gfx?this.gfx.proj.slice():old;
      case 18:return k[0]?M.translation(this.vec(k[0])):old;
      case 24:{if(!k[0]||!k[1])return old;const to=A();if(!n.on){n.on=1;return to}return M.blend(old,to,this.num(k[1])*this.tc)}
      case 26:{if(!k[0]||!k[2])return old;if(!k[1])return A();return M.blend(A(),this.mat(k[1]),Math.max(0,Math.min(1,this.num(k[2]))))}
    }
    this.miss(n,'op'+n.p.MAOT);return old}

  str(n){
    n=this.r(n);if(!n)return '';
    if(ONCE.has(n.type)&&!this.due(n))return n.text;
    switch(n.type){
      case 'Text':return n.text;
      case 'Array Text':return n.text=this.col(n)?.rows[this.row(n)]??'';
      case 'TextOperator':return this.textOp(n);
      case 'ChannelSwitch':return this.str(this.pick(n));
      case 'CallOnGetChild':this.call(n.kids[0]);return this.str(n.kids[1]);
    }
    const pl=this.plugins[n.type];if(pl?.str)return pl.str(this,n);
    if(n.x)return n.text;
    this.miss(n,'str');return ''}
  setStr(n,s){
    n=this.r(n);if(!n)return;
    if(n.type==='Array Text'){const c=this.col(n);if(c)this.put(c,this.row(n),s,'');n.text=s;return}
    if(n.type==='ChannelSwitch')return this.setStr(this.pick(n),s);
    const pl=this.plugins[n.type];if(pl?.setStr)return pl.setStr(this,n,s);
    n.text=s}

  call(n){
    n=this.r(n);if(!n)return;this.calls++;const k=n.kids;
    switch(n.type){
      case 'ChannelCaller':if(this.due(n))for(const c of k)if(c)this.call(c);return;
      case 'Set Value':{const v=k[0]?this.num(k[0]):n.p.FLVA||0;for(let i=1;i<k.length;i++)this.setNum(k[i],v);return}
      case 'Set Vector':{const v=this.vec(k[0]);for(let i=1;i<k.length;i++)this.setVec(k[i],v);return}
      case 'Set Matrix':if(k[0]&&k[1])this.setMat(k[1],this.mat(k[0]));return;
      case 'Set Text':{const s=this.str(k[0]);for(let i=1;i<k.length;i++)this.setStr(k[i],s);return}
      case 'If':if(this.due(n)&&yes(this.num(k[0])))for(let i=1;i<k.length;i++)this.call(k[i]);return;
      case 'IfElse':if(this.due(n)&&k[0])this.call(yes(this.num(k[0]))?k[1]:k[2]);return;
      case 'Trigger':return this.trigger(n);
      case 'ForLoop':{const c=Math.trunc(this.num(k[0]));for(let i=0;i<c;i++){this.setNum(k[1],i);for(let j=2;j<k.length;j++)this.call(k[j]);if(k[1])i=Math.trunc(this.num(k[1]))}return} // the body may move the index
      case 'ChannelSwitch':this.call(this.pick(n));return;
      case 'CallSelected':if(this.due(n))this.call(this.selected(n));return;
      case 'CallOnGetChild':this.call(k[0]);this.call(k[1]);return;
      case 'OneTime':if(!n.done){n.done=true;for(const c of k)this.call(c)}return;
      case 'OneTimeReset':for(const c of k){const t=this.r(c);if(t)t.done=false}return;
      case 'Array Command':return this.arrayCommand(n);
      // Calling a plain data channel evaluates it and has no other effect.
      case 'Value':case 'Expression Value':case 'Envelope':case 'ValueOperator':case 'Array Value':this.num(n);return;
      case 'Value Vector':case 'VectorOperator':this.vec(n);return;
      case 'Matrix':case 'Motion':case 'MatrixOperator':case 'Array Matrix':case 'InterpolateRotationQuaternions':this.mat(n);return;
      case 'Inertia':case 'SysInfo':this.num(n);return;
      case 'Text':case 'TextOperator':case 'Array Table':return;
    }
    const pl=this.plugins[n.type];if(pl?.call)return pl.call(this,n);
    this.miss(n,'call')}

  // Runs its children when a watched value crosses the threshold (TRIG). DIRT: 1 rising, 2 falling, 0 both.
  trigger(n){
    const k=n.kids,p=n.p,at=p.TRIG;if(!k[0]){n.began=false;return}
    const was=n.began?n.was:p.TRIF??0,v=this.num(k[0]);
    if(this.due(n)){
      let go=false;
      switch(p.TRTT){
        case 0:go=v!==was;break;case 1:go=v>was;break;case 2:go=v<was;break;
        case 3:go=(p.DIRT!==2&&was<at&&v>=at)||(p.DIRT!==1&&was>at&&v<=at);break;
        // Every so many milliseconds.
        case 4:if(n.wait===undefined){n.wait=0;go=true}else{n.wait+=this.dt*1000;if(n.wait>v){n.wait=0;go=true}}break;
        default:this.miss(n,'mode'+p.TRTT);
      }
      if(go)for(let i=1;i<k.length;i++)this.call(k[i]);
      n.fired=go?1:0}
    n.began=true;n.was=v}

  arrayCommand(n){
    const op=n.p.ACCS,k=n.kids;
    if(op===1)for(const c of k){const t=this.r(c),col=t&&this.col(t);if(col)col.rows.length=0}
    else if(op===7){for(const c of k){const t=this.r(c);if(t?.type==='Array Table')for(const col of this.tables.get(t.p.guid).cols.values())col.rows.length=0}}
    else if(op===3){const t=this.r(k[0]);const tb=t&&this.tables.get(t.p.TIST);if(tb)for(const col of tb.cols.values())col.rows.length=0}
    else if(op===6){const i=Math.trunc(this.num(k[0])),t=this.r(k[1]);if(t)for(const col of this.tables.get(t.p.guid).cols.values())col.rows.splice(i,1)}
    else if(op===0){const i=Math.trunc(this.num(k[0]));for(const c of k.slice(1)){const t=this.r(c),col=t&&this.col(t);if(col)col.rows.splice(i,1)}}
    else if(op===9||op===10){
      const t=this.r(k[0]),tb=t&&this.tables.get(t.p.TIST),key=t&&this.col(t);if(!tb||!key)return;
      const s=op===9?1:-1,ord=key.rows.map((_,i)=>i).sort((a,b)=>s*(key.rows[a]<key.rows[b]?-1:key.rows[a]>key.rows[b]?1:0)||a-b);
      for(const col of tb.cols.values())col.rows=ord.map(i=>col.rows[i])}
    else this.miss(n,'op'+op)}

  // Moves towards a target by a time-corrected fraction each frame. INED 1 and 2 snap when the target falls or rises.
  inertia(n){
    const k=n.kids;let to=this.num(k[0]),d=k[1]?this.num(k[1]):1;if(to!==to)to=0;if(d!==d)d=1;
    if(!n.on){n.on=1;return f32(to)}
    const cur=n.v;let step=(to-cur)*this.tc;
    if(n.p.INED===1&&to<cur||n.p.INED===2&&cur<to||Math.abs(d*step)>Math.abs(to-cur))return f32(to);
    return f32(cur+d*step)}
  sysInfo(n){
    const g=this.gfx;
    switch(n.p.SIOT){
      case 1:case 27:return g?g.width:800;
      case 2:case 28:return g?g.height:600;
      case 21:return Math.round(1/(this.dt||1/60)); // frames per second
      case 3:return this.isFullscreen?.()?0:1; // in a window
      case 26:return 3; // shader model
      case 29:return f32(this.dt*1000);
    }
    this.miss(n,'op'+n.p.SIOT);return 0}
  valueOp(n){
    const k=n.kids,V=i=>this.vec(k[i]),N=i=>this.num(k[i]),S=i=>this.str(k[i]);
    switch(n.p.VEOT){
      case 0:{const a=V(0),b=V(1);return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
      case 1:return V(0)[0];case 2:return V(0)[1];case 3:return V(0)[2];
      case 4:return f32(Math.hypot(...V(0)));
      case 5:case 6:{const a=V(0),b=V(1),q=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;return f32(n.p.VEOT===5?Math.sqrt(q):q)}
      case 12:return S(0).length;
      // Adds a step each time and wraps (9, 26) or clamps (10) inside a range.
      case 9:case 26:{
        const lo=N(0),hi=N(1),range=hi-lo;if(!(range>0))return 0;
        let s=N(2);if(Math.abs(s)>range){const t=Math.trunc(s),w=Math.trunc(range);s=w?s-t+t%w:0}
        let v=f32(s+n.v);if(n.p.VEOT===9?v>hi:v>=hi)v=f32(v-hi+lo);if(v<lo)v=f32(v-lo+hi);return v}
      case 10:return Math.max(N(0),Math.min(N(1),f32(N(2)+n.v)));
      case 11:return Math.max(N(0),Math.min(N(1),N(2)));
      case 13:return Math.max(0,S(1).indexOf(S(0))); // the original gives 0 when the text is absent
      case 14:return Math.max(0,S(1).lastIndexOf(S(0)));
      case 17:return 1; // object visibility: this port does not cull objects
      case 18:if(n.kids[0]&&N(0)>=1)n.on=n.on?0:1;return n.on||0;
      case 25:{const v=N(0);if(v>=1&&(n.was||0)<1)n.on=n.on?0:1;n.was=v;return n.on||0}
      case 15:return parseInt(S(0),10)||0;
      case 16:return f32(parseFloat(S(0))||0);
      case 19:{const a=S(0),b=S(1);return (a[0]||'')===(b[0]||'')&&a.toLowerCase()===b.toLowerCase()?1:0} // ignores case after the first letter
      case 23:this.msRand=msRand(k[0]?Math.trunc(N(0)):Date.now());return 0;
      case 24:{const a=S(0),b=S(1);let c=0;if(a)for(let i=b.indexOf(a);i>=0;i=b.indexOf(a,i+1))c++;return c}
      case 1701672291:return 0; // damaged operator id in the game file; the original falls through to 0
    }
    this.miss(n,'op'+n.p.VEOT);return 0}
  vectorOp(n){
    const k=n.kids,V=i=>this.vec(k[i]);
    switch(n.p.VEOT){
      case 1:{const a=V(0),b=V(1);return a.map((v,i)=>f32(v+b[i]))}
      case 3:{const a=V(0),l=Math.hypot(...a);return l?a.map(v=>f32(v/l)):[0,0,0]}
      case 4:{const a=V(0),b=V(1);return a.map((v,i)=>f32(v*b[i]))}
      case 5:{const a=V(0),s=this.num(k[1]);return a.map(v=>f32(v*s))}
      case 8:{const a=V(0),b=V(1);return a.map((v,i)=>f32(v-b[i]))}
      case 13:{const a=V(0),b=V(1),s=this.num(k[2]);return a.map((v,i)=>f32(v+(b[i]-v)*s))}
      case 15:{if(!k[0]||!this.gfx)return n.vec||[0,0,0];return M.transform(V(0),M.mul(this.gfx.view,this.gfx.proj)).map(f32)}
      // Where the cursor's ray meets the XY plane of a matrix.
      case 19:{
        const g=this.gfx,p=this.input?.now;if(!g||!p)return n.vec||[0,0,0];const plane=k[0]?this.mat(k[0]):M.identity(),back=M.invert(M.mul(plane,g.view));
        const a=M.transform([0,0,0],back),b=M.transform([(p.x*2/g.width-1)/g.proj[0],-(p.y*2/g.height-1)/g.proj[5],1],back),t=a[2]/(a[2]-b[2]);
        return Number.isFinite(t)?M.transform(a.map((v,i)=>v+(b[i]-v)*t),plane).map(f32):n.vec||[0,0,0]}
      case 20:case 21:case 22:case 23:{const m=this.mat(k[0]),o=[12,0,4,8][n.p.VEOT-20];return [m[o],m[o+1],m[o+2]].map(f32)}
      case 11:{const a=V(0);if(!k[0]||!k[1])return n.vec||[0,0,0];if(!n.on){n.on=1;n.vec=a.slice()}const o=n.vec||a,s=this.num(k[1]);return a.map((v,i)=>f32(o[i]+(v-o[i])*s))} // like 26, but without time correction
      case 26:{const a=V(0);if(!n.on){n.on=1;n.vec=a.slice()}const o=n.vec||a,s=this.num(k[1]);return a.map((v,i)=>f32(o[i]+(v-o[i])*this.tc*s))}
      case 25:{const m=k[0]&&this.gfx?.mesh?.(this,k[0]),o=[0,0,0];if(m?.pos?.length){o.fill(-Infinity);for(let i=0;i<m.pos.length;i++)if(m.pos[i]>o[i%3])o[i%3]=m.pos[i]}return o} // largest corner of a shape
      case 14:{const a=V(0),l=Math.hypot(...a),s=this.num(k[1]);return l?a.map(v=>f32(v/l*s)):[0,0,0]}
    }
    this.miss(n,'op'+n.p.VEOT);return [0,0,0]}
  textOp(n){
    const k=n.kids,S=i=>this.str(k[i]),N=i=>this.num(k[i]);
    switch(n.p.STOT){
      case 0:return S(0);
      case 1:return String(+N(0).toPrecision(6));
      case 2:return String(Math.trunc(N(0)));
      case 3:return k.map(c=>c?this.str(c):'').join('');
      case 6:{const t=S(0),from=Math.max(0,Math.trunc(N(1))),n=Math.trunc(N(2));return n<1?t.slice(from):t.substr(from,n)} // without a length: the rest of the text
      case 8:return S(0).toLowerCase();case 9:return S(0).toUpperCase();
      case 11:return strftime(k[0]&&S(0)||'%c',new Date());
      case 12:{const a=S(1);return a?S(0).split(a).join(S(2)):S(0)}
    }
    this.miss(n,'op'+n.p.STOT);return ''}
}
