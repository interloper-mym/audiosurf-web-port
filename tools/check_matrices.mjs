// Compare the ported matrix plugins with the matrices the original game cached in its files. usage: node tools/check_matrices.mjs
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import '../web/src/draw.js';import '../web/src/device.js';
const D=new URL('../web/data/',import.meta.url),rt=new Runtime();
for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(new URL(f,D))));
let ok=0,bad=[],skipped=0,turned=0;
const fixed=x=>{if(!x)return true;if(x.x||x.type!=='Value Vector')return false;return x.kids.every((k,i)=>!k||(k.type==='Value'&&!k.x&&!k.kids[0]&&Math.abs(k.v-(x.p.VECT?.[i]??0))<1e-4))};
for(const g of rt.pools.values())for(const n of g.nodes.values())if(n.type==='Motion'&&!n.x&&n.p.MATR){
  const c=n.p.MATR;if(!n.kids.slice(0,3).every(fixed)||n.kids[3]||n.kids[4]){skipped++;continue}
  const m=rt.mat(n),e=Math.max(...m.map((v,i)=>[1,2,3,4,6,7].includes(i)&&(Math.abs(c[i])>1e6||c[i]===1)?0:Math.abs(v-c[i])/(1+Math.abs(v))));
  if(n.kids[1]&&rt.vec(n.kids[1]).some(v=>Math.abs(v)>1e-3))turned++;
  if(e<2e-3)ok++;else bad.push([g.pool,n.id,e.toFixed(3),n.kids[1]&&rt.vec(n.kids[1]).map(v=>+v.toFixed(2)).join(),n.name].join(' '))}
console.log({equal:ok,withRotation:turned,different:bad.length,notComparable:skipped});console.log(bad.slice(0,14).join('\n'));
const q=rt.pools.get('player.cgr').nodes.get(88);console.log(rt.mat(q).map(v=>+v.toFixed(4)).join(' '));console.log(q.p.MATR.join(' '));
