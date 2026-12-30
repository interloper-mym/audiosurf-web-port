// List the parents of a node (direct and through externs), up to a depth. usage: node tools/xref.mjs GROUP ID [DEPTH]
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';
const D=new URL('../web/data/',import.meta.url),rt=new Runtime(),[,,g,id,dep=1]=process.argv;
for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(new URL(f,D))));
const up=new Map(),add=(c,n,i)=>{let l=up.get(c);if(!l)up.set(c,l=[]);l.push([n,i])};
for(const p of rt.pools.values())for(const n of p.nodes.values()){if(n.x&&n.ci===undefined){const t=rt.target(n);if(t!==n)add(t,n,'x')}n.kids.forEach((k,i)=>k&&add(k,n,i))}
const P=rt.pools.get(g.toLowerCase())||rt.pools.get(g.toLowerCase()+'.cgr'),seen=new Set();
const show=(n,d,i)=>{const p={...n.p};for(const k of ['cols','MATR','x','y','t','c','b','lua'])delete p[k];
  console.log('  '.repeat(d)+`${i===undefined?'':'['+i+'] '}${n.g.pool.replace('.cgr','')}#${n.id} ${n.type} "${n.name}" ${JSON.stringify(p).slice(0,90)}`);
  if(seen.has(n)||d>=+dep)return;seen.add(n);for(const [q,j] of up.get(n)||[])show(q,d+1,j)};
show(P.nodes.get(+id),0);
