// Differences between two exports of the game. usage: node re/gdiff.mjs DATA_A DATA_B [GROUP]
import fs from 'fs';const [,,A,B,only]=process.argv,L=(d,f)=>new Map(JSON.parse(fs.readFileSync(d+'/'+f)).nodes.map(n=>[n.i,n]));
for(const f of fs.readdirSync(A)){if(!f.endsWith('.json')||(only&&f!==only+'.json')||!fs.existsSync(B+'/'+f))continue;const a=L(A,f),b=L(B,f);let add=0,del=0,ch=[],st=0;
  for(const [i,n] of b){const o=a.get(i);if(!o){add++;if(only)console.log('+',JSON.stringify(n).slice(0,300));continue}if(JSON.stringify(o)===JSON.stringify(n))continue;
    if(o.t!==n.t||o.n!==n.n||JSON.stringify(o.k)!==JSON.stringify(n.k)||o.p?.e!==n.p?.e||JSON.stringify(o.x)!==JSON.stringify(n.x)){ch.push(i);if(only)console.log('~',JSON.stringify(o).slice(0,300),'\n >',JSON.stringify(n).slice(0,300))}else{st++;if(only)console.log('v',i,n.t,n.n,JSON.stringify(o.p||{}).slice(0,110),'=>',JSON.stringify(n.p||{}).slice(0,110))}}
  for(const i of a.keys())if(!b.has(i)){del++;if(only)console.log('-',JSON.stringify(a.get(i)).slice(0,300))}
  if(!only&&(add||del||ch.length||st))console.log(f,'new',add,'gone',del,'wiring',ch.length,'values',st)}
