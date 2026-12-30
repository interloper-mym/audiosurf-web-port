// List channel types and operators reachable from a node. usage: node re/types.mjs GROUP ID
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';
const D=new URL('../web/data/',import.meta.url),rt=new Runtime(),[,,g,id]=process.argv;
for(const f of fs.readdirSync(D))if(f.endsWith('.json'))rt.add(JSON.parse(fs.readFileSync(new URL(f,D))));
const seen=new Set(),c=new Map();const go=n=>{const t=rt.r(n);if(!t||seen.has(t))return;seen.add(t);const op=t.p.VEOT??t.p.STOT??t.p.MAOT??t.p.ACCS??t.p.SIOT??t.p.COVA??(t.type==='UserInput'?`${t.p.DIIT}/${t.p.DIIV}`:'');const k=t.type+' '+op;(c.get(k)||c.set(k,[]).get(k)).push(t.g.pool+'#'+t.id);t.kids.forEach(k=>k&&go(k))};
go(rt.pools.get(g.toLowerCase()).nodes.get(+id));for(const [k,l] of [...c].sort())console.log(l.length,k,l.slice(0,3).join(' '));
