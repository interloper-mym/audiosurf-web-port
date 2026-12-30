// Writes the original shader texts and test settings for effects.ps1. usage: node tools/oracle/effects.mjs
import fs from 'fs';
const seen=new Set(),list=[];
for(const g of ['Render_IndustrialTunnel','XX_StartHere']){
  const m=new Map(JSON.parse(fs.readFileSync(`web/data/${g}.json`)).nodes.map(n=>[n.i,n]));
  for(const n of m.values())if(n.t==='HLSLObject'){
    const s=m.get(n.k[1]).p.STVA;if(seen.has(s))continue;seen.add(s);
    const px=/ViewportWidth/.test(s),paint=/GrabPix/.test(s),radial=/BlurStart/.test(s),tone=/scnColor/.test(s),cc=/technique Colorcorrection/.test(s);
    const V=px?[1/64,1/48,.92,1,-1,.05]:paint?[1,1/64,1/48]:radial?[1,-.12]:tone?[.5,.6]:cc?[1/64,1/48,0,1.3,.4,1.2]:/BlurWeights/.test(s)?[.01,.01,1.1,.9,0]:[1/64,1/48,/clipValue>value/.test(s)?26:1.1,.9,0];
    const C=px?[[.1,.2,.3],[.9,.8,.5]]:radial?[[.5,.4,0]]:tone?[[1,.9,.5],[.2,.05,0]]:cc?[[1,.8,.6]]:[];
    list.push({g,i:n.i,V,C});fs.writeFileSync(`re/fx/${list.length-1}.fx`,s,'latin1')}}
fs.writeFileSync('re/fx/cases.txt',list.map(c=>c.V.join(' ')+'|'+c.C.map(v=>v.join(' ')).join(';')).join('\n'));
fs.writeFileSync('web/test/effects.json',JSON.stringify(list));console.log(list.length,'shaders');
