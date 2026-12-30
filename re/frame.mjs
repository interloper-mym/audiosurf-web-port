// Dry run in Node: build the track from the cached song, reset and step the original traffic, print what happens.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';
const D='web/data/',rt=new Runtime(),files=new Map();install(rt,{files});installInput(rt);for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(D+f)));
const N=(p,i)=>rt.r((rt.pools.get(p.toLowerCase())||rt.pools.get(p.toLowerCase()+'.cgr')).nodes.get(i)),H=i=>N('Highway',i);
const b=fs.readFileSync('web/test/song.ash'),ash=new Float32Array(b.buffer,b.byteOffset,b.length/4);files.set(rt.str(H(838)),ash);
H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
const st=[...rt.tables.values()];const rows=(nm,t='Stats Table')=>{for(const x of st)if(x.name===t)for(const c of x.cols.values())if(c.name===nm||c.n===nm)return c.rows};
const S=i=>rt.col(N('StatCollector',i))?.rows;
console.log('state',H(931).v,'rings',H(65).v,'pattern rows',S(57)?.length,'count',N('StatCollector',60).v,'mode',N('StartGroup',354).v,'vehicle',N('StartGroup',2868).v,rt.missing);
console.log(JSON.stringify(S(57)?.slice(0,12)),JSON.stringify(S(57)?.slice(-3)));
N('StartGroup',855).v=N('StartGroup',352).v;rt.missing.clear();
const T=i=>rt.col(N('TrafficCommander',i))?.rows;
rt.nextFrame(1/60,25/60);rt.call(N('TrafficCommander',53));console.log('after reset',[...rt.missing]);
console.log('ring',T(217)?.slice(0,25).join(' '));console.log('lane',T(385)?.join(' '));console.log('type',T(187)?.join(' '),'state',T(32)?.join(' '));
console.log("lanes in pattern",S(57).reduce((a,r)=>(a[r[2]]=(a[r[2]]||0)+1,a),{}),"kinds",S(57).reduce((a,r)=>(a[r[0].toFixed(1)]=(a[r[0].toFixed(1)]||0)+1,a),{}));
