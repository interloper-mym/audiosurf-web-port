// Print resolved children of a node, following externs. usage: node tools/inspect.mjs GROUP ID [DEPTH]
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';
const D=new URL('../web/data/',import.meta.url),rt=new Runtime(),[,,g,id,dep=3]=process.argv;
for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(new URL(f,D))));
const P=rt.pools.get(g.toLowerCase())||rt.pools.get(g.toLowerCase()+'.cgr'),seen=new Set();
const show=(n,d)=>{const t=rt.r(n);if(!t)return;const p={...t.p};for(const k of ['cols','MATR','x','y','t','c','b','lua'])delete p[k];const key=t.g.pool+t.id;
  console.log('  '.repeat(d)+(n.x&&t===n?'?? ':'')+`${t.g.pool.replace('.cgr','')}#${t.id} ${t.type} "${t.name}" ${JSON.stringify(p).slice(0,110)}${n.x&&t===n?' '+n.x.join('/'):''}`);
  if(seen.has(key)||d>=+dep)return;seen.add(key);t.kids.forEach(k=>k&&show(k,d+1))};
show(P.nodes.get(+id),0);
