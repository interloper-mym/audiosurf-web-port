// Lists the cases for motion.ps1: every keyframe track of the scenery at a few moments. usage: node tools/oracle/motion.mjs
import fs from 'node:fs';
const root=new URL('../../',import.meta.url),cases=[],blends=[],lines=[];
const sets=[['SetPiecesBlack',143],['SetPiecesBlack',452],['SetPiecesBlack2',144],['SetPiecesBlack2',527],['Squid_Black',465],['Squid_Black',5]];
for(const [g,i] of sets){
  const n=JSON.parse(fs.readFileSync(new URL(`web/data/${g}.json`,root))).nodes.find(n=>n.i===i),{start,end,tracks}=n.p;
  tracks.forEach((t,j)=>{if(!t.c)return;for(const x of [start,.5,7.3,end/3,end-1.5,end-1,end-.6,end-.01,end+5.7,-3.2]){cases.push([g,i,j,x]);lines.push([g,t.o,t.c,start,end,x].join(' '))}})}
// The squid mixes its two animations.
const at=(i,j,x)=>cases.findIndex(c=>c[0]==='Squid_Black'&&c[1]===i&&c[2]===j&&c[3]===x);
for(let j=1;j<69;j+=5)for(const x of [7.3,200/3])for(const w of [0,.25,.8,1]){const a=at(465,j,x),b=at(5,j,x);if(a<0||b<0)continue;blends.push([a,b,w]);lines.push(['blend',a,b,w].join(' '))}
fs.mkdirSync(new URL('re/motion/',root),{recursive:true});fs.writeFileSync(new URL('re/motion/cases.txt',root),lines.join('\n'));
fs.writeFileSync(new URL('web/test/motion.json',root),JSON.stringify({cases,blends}));console.log(cases.length,'moments',blends.length,'blends');
