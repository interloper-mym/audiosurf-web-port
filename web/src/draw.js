// Replacements for the drawing plugins. They feed the original scene graph to the WebGL2 device.
import * as M from './matrix.js';
import {letters,screenText} from './text.js';
import {wall} from './tunewall.js';
import {thruster} from './thruster.js';
import {effect} from './effects.js';
import * as motion from './scenery.js';
const VALUE='f7f75bdf',VEC='096e62dd';
// A switch or call-and-return channel stands for its result, so its declared result type decides what it is.
function kind(rt,c){const n=rt.r(c);if(!n)return '';if(n.type==='ChannelSwitch'){const g=n.p.CWGU||'';if(g.startsWith(VALUE))return 'num';return kind(rt,n.kids.slice(1).find(x=>x))}
  if(n.type==='CallOnGetChild')return kind(rt,n.kids[1]);
  if(/Texture/.test(n.type)&&n.type!=='CustomTexture_Update'&&n.type!=='3DTextFromTexture')return 'tex';
  if(/Surface$/.test(n.type))return 'surface';if(/^(Motion|Matrix|MatrixOperator|Array Matrix|InterpolateRotationQuaternions)$/.test(n.type))return 'mat';
  if(/^(Value|Expression Value|ValueOperator|Array Value|Array InfoValue|Envelope|Inertia|SysInfo|Trigger)$/.test(n.type))return 'num';return 'other'}
const real=(rt,c)=>{let n=rt.r(c);while(n&&(n.type==='ChannelSwitch'||n.type==='CallOnGetChild')){if(n.type==='CallOnGetChild')rt.call(n.kids[0]);n=rt.r(n.type==='ChannelSwitch'?rt.pick(n):n.kids[1])}return n};
const shown=(rt,kids)=>{for(const c of kids)if(c&&kind(rt,c)==='num'&&rt.num(c)<Math.fround(.9999))return false;return true};
function objectMat(rt,n){const k=n.kids;if(!k[0])return M.identity();const m=rt.mat(k[0]);return k[1]?M.mul(m,rt.mat(k[1])):m}
function object(rt,n){
  const d=rt.gfx,m=rt.mat(n),rest=n.kids.slice(2);if(!shown(rt,rest))return;
  const s=rest.map(c=>c&&real(rt,c)).filter(c=>c&&/Surface$/.test(c.type));
  // Opaque surfaces draw before transparent ones.
  for(const pass of [0,1])for(const c of s)if((c.p.SUTR||0)===pass){d.world=m;surface(rt,c)}}
// ImportObject: a model whose surfaces hang on a tree of frames, moved by the animation in the last child.
function model(rt,n){
  const d=rt.gfx,{parents,rest,of}=n.p,set=n.kids.length>2&&real(rt,n.kids[n.kids.length-1]),anim=set&&/^MotionSet/.test(set.type)?set:null;
  const base=objectMat(rt,n);n.mat=base;
  if(rt.due(n)||!n.frames){const f=n.frames=[],place=i=>f[i]||=M.mul(anim&&motion.valid(rt,anim,i)?motion.matrix(rt,anim,i):rest[i],parents[i]<0?base:place(parents[i]));parents.forEach((_,i)=>place(i))}
  const s=n.kids.slice(2).map((c,i)=>[c&&real(rt,c),i]).filter(([c])=>c&&/Surface$/.test(c.type));
  for(const pass of [0,1])for(const [c,i] of s)if((c.p.SUTR||0)===pass){d.world=i in of?of[i]<0?base:n.frames[of[i]]:M.identity();surface(rt,c)}}
function texture(rt,n){
  if(!n||rt.gfx.skip)return null;if(n.type==='Texture')return n.p.tex?rt.gfx.image(n.p.tex):rt.gfx.white;
  if(n.type==='RenderTexture')return target(rt,n);if(n.type==='CustomTexture')return n.made||rt.gfx.white;if(n.type==='MediaTexture'&&rt.film)return rt.film(n);rt.miss(n,'texture');return rt.gfx.white}
function surface(rt,n){
  const p=n.p,d=rt.gfx,k=n.kids;if(!p.SUVI||!k[0]&&!k[1])return;
  const tex=[];for(const c of k.slice(2))if(c&&kind(rt,c)==='tex')tex.push(real(rt,c));
  if(!shown(rt,k.slice(2)))return;
  if(n.type==='ShaderSurface')rt.miss(n,'shader');
  d.stages=[];for(let i=0;i<tex.length&&i<7;i++){if(p.SUTC[i]===1)break;d.stages.push({c:p.SUTC[i],c1:p.SUC1[i],c2:p.SUC2[i],a:p.SUAC[i],a1:p.SUA1[i],a2:p.SUA2[i],tci:p.SUTI[i],wrap:p.SUTM[i],tex:texture(rt,tex[i])})}
  Object.assign(d.state,{blend:p.SUTR?[p.SUSB,p.SUDB]:null,z:!p.ZBUF,zw:!!p.ZBWR,bias:p.ZBI2||0,colorUnlit:!!p.ALPL,atest:!!(p.SUTR&&p.ALPR),ref:p.ALRF});
  if(k[1])rt.call(k[1]);
  const g=real(rt,k[0]);if(g)rt.call(g)}
function material(rt,n){
  const k=n.kids,d=rt.gfx,q=n.p.MATV||Array(17).fill(0),c=o=>q.slice(o,o+4);
  if(rt.due(n)||!n.m){const m=n.m={d:c(0),a:c(4),s:c(8),e:c(12),p:q[16]||0};
    if(k[0])m.d=[...rt.vec(k[0]),m.d[3]];m.d[3]=k[4]?rt.num(k[4]):n.p.MADA;if(k[1])m.e=[...rt.vec(k[1]),0];if(k[2])m.s=[...rt.vec(k[2]),0]}
  if(k[3])n.m.p=rt.num(k[3]);
  d.material=n.m;d.state.spec=n.m.s[0]>0||n.m.s[1]>0||n.m.s[2]>0;d.state.factor=k[5]?rt.num(k[5]):n.p.MATF}
// Texture coordinate transforms come from matrix children 0 and 1 of the geometry channel.
const SPHERE=[.5,0,0,0,0,-.5,0,0,0,0,0,0,.5,.5,0,1];
function draw(rt,n,mesh){
  const d=rt.gfx;d.stages.forEach((s,i)=>{const c=i<2&&n.kids[i],mode=n.p.POTT?.[i]||0;
    if(c&&kind(rt,c)==='mat')s.mat=rt.mat(c),s.proj=mode===2;else if(mode)rt.miss(n,'texmode'+mode);else if(s.tci>>16)s.mat=SPHERE});
  d.draw(mesh)}
function stored(rt,n){
  if(n.mesh)return n.mesh;const b=n.g.bin,p=n.p;if(!b||!(p.vc>0))return n.mesh={};
  const f=(o,c)=>o<0?null:new Float32Array(b,o,c);
  return n.mesh={rev:0,pos:f(p.pos,p.vc*3),nrm:f(p.nrm,p.vc*3),col:p.col<0?null:new Uint8Array(b,p.col,p.vc*4),uv:p.uv.map(o=>f(o,p.vc*2)),idx:p.idx<0?null:new Uint16Array(b,p.idx,p.ic)}}
// CustomGeometry: the graph gives every vertex and every index. Inputs: 0 vertex count, 1 vertex number, 2 position, 3 texture
// place, 4 colour (0 to 255), 5 alpha, 6 index count, 7 index number, 8 index, 9 update, 11 lines (not used by the game).
function custom(rt,n,update=true){
  const k=n.kids,m=n.mesh||={dynamic:true,rev:0};if([0,1,2,6,7,8].some(i=>!k[i]))return m;if(!update&&m.pos)return m;
  if(k[11]&&rt.num(k[11])>=1)rt.miss(n,'lines');
  const c=Math.max(0,Math.trunc(rt.num(k[0]))),q=Math.max(0,Math.trunc(rt.num(k[6]))),uv=!!k[3],col=!!(k[4]||k[5]);
  const indices=()=>{for(let i=0;i<q;i++){rt.setNum(k[7],i);m.idx[i]=Math.trunc(rt.num(k[8]))}};
  const fresh=m.c!==c||m.q!==q||!!m.col!==col||!!m.uv?.length!==uv;
  if(fresh){Object.assign(m,{c,q,pos:new Float32Array(c*3),nrm:col?null:new Float32Array(c*3),col:col?new Uint8Array(c*4):null,uv:uv?[new Float32Array(c*2)]:[],idx:new Uint16Array(q)});indices();m.rev++}
  if(k[9]&&!(rt.num(k[9])>0))return m;
  for(let i=0;i<c;i++){
    rt.setNum(k[1],i);const p=rt.vec(k[2]);m.pos.set(p.slice(0,3),i*3);if(uv){const t=rt.vec(k[3]);m.uv[0][i*2]=t[0];m.uv[0][i*2+1]=t[1]}
    if(col){const a=k[5]?Math.trunc(rt.num(k[5])):255,v=k[4]?rt.vec(k[4]):[255,255,255];for(let j=0;j<3;j++)m.col[i*4+2-j]=Math.trunc(v[j])&255;m.col[i*4+3]=a&255}}
  // Without colours each vertex gets the average direction of its triangles, from the indices of the update before.
  if(!col){
    const P=m.pos,N=m.nrm,I=m.idx;N.fill(0);
    for(let i=0;i+2<q;i+=3){
      const [a,b,d]=[I[i]*3,I[i+1]*3,I[i+2]*3],x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],r=P[d]-P[a],s=P[d+1]-P[a+1],t=P[d+2]-P[a+2],e=[y*t-z*s,z*r-x*t,x*s-y*r],l=Math.hypot(...e)||1;
      for(const o of [a,b,d])for(let j=0;j<3;j++)N[o+j]+=e[j]/l}
    for(let i=0;i<c*3;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;for(let j=0;j<3;j++)N[i+j]/=l}}
  if(k[9])indices();m.rev++;return m}
const QUAD={pos:[-.5,.5,0,.5,.5,0,.5,-.5,0,-.5,-.5,0],nrm:[0,0,-1,0,0,-1,0,0,-1,0,0,-1],uv:[0,0,1,0,1,1,0,1],idx:[0,2,3,0,1,2]};
const shapes=new Map();
// D3DXCreateBox with size 1. Texture: each side shows the whole picture.
function box(){
  const q={pos:[],nrm:[],uv:[],idx:[]},side=(a,s,...c)=>{const b=q.pos.length/3;for(let i=0;i<12;i+=3){const p=c.slice(i,i+3).map(x=>x/2),n=[0,0,0];n[a]=s;q.pos.push(...p);q.nrm.push(...n);q.uv.push(p[a===0?2:0]+.5,.5-p[a===1?2:1])}q.idx.push(b,b+1,b+2,b+2,b+3,b)};
  side(0,-1,-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1);side(1,1,-1,1,-1,-1,1,1,1,1,1,1,1,-1);side(0,1,1,1,-1,1,1,1,1,-1,1,1,-1,-1);
  side(1,-1,-1,-1,1,-1,-1,-1,1,-1,-1,1,-1,1);side(2,1,-1,-1,1,1,-1,1,1,1,1,-1,1,1);side(2,-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1,-1);return q}
// D3DXCreateSphere with radius 1, twice as many slices as stacks. Texture: the angle around the Y axis and the angle from its top.
function sphere(c){
  const q={pos:[],nrm:[],uv:[],idx:[]},s=c*2,at=(i,j)=>i===0?0:i===c?1+(c-1)*s:1+(i-1)*s+j%s;
  const add=(x,y,z)=>{q.pos.push(x,y,z);q.nrm.push(x,y,z);const l=Math.hypot(x,z),e=l?x/l:0;q.uv.push((z>0?Math.acos(e):Math.acos(-e)+Math.PI)/(2*Math.PI),Math.acos(Math.max(-1,Math.min(1,y)))/Math.PI)};
  add(0,0,1);for(let i=1;i<c;i++)for(let j=0;j<s;j++){const a=Math.PI*i/c,b=2*Math.PI*j/s;add(Math.sin(a)*Math.sin(b),Math.sin(a)*Math.cos(b),Math.cos(a))}add(0,0,-1);
  for(let i=0;i<c;i++)for(let j=0;j<s;j++){if(i<c-1)i?q.idx.push(at(i,j),at(i,j+1),at(i+1,j)):q.idx.push(0,at(1,j+1),at(1,j));if(i===c-1)q.idx.push(at(i,j),at(i,j+1),at(c,0));else if(i)q.idx.push(at(i,j+1),at(i+1,j+1),at(i+1,j))}return q}
// Children: texture, width, height, update?, row (out), column (out), red, green, blue, alpha. Runs once per frame.
function customTexture(rt,n){
  const k=n.kids;if(!rt.due(n)||[0,1,2,3,4,5,6,7,8,9].some(i=>!k[i]))return;const w=Math.trunc(rt.num(k[1])),h=Math.trunc(rt.num(k[2])),t=rt.r(k[0]);if(!(rt.num(k[3])>0)||w<1||h<1)return;
  const o=new Uint8Array(w*h*4);for(let y=0,i=0;y<h;y++){rt.setNum(k[4],y);for(let x=0;x<w;x++){rt.setNum(k[5],x);for(const c of [6,7,8,9])o[i++]=Math.trunc(rt.num(k[c])*255)}}
  t.made=rt.gfx.pixels(o,w,h,t.made)}
function primitive(rt,n){
  const t=n.p.PRST,parts=t===2?Math.max(2,Math.trunc(n.kids[0]?rt.num(n.kids[0]):16)):0,flip=n.p.PRFP&&t!==1,id=t+parts*16+(flip?.5:0);if(shapes.has(id))return shapes.get(id);let q;
  if(t===1)q=QUAD;
  else if(t===0)q=box();
  else if(t===2)q=sphere(parts);
  else{rt.miss(n,'shape'+t);q=null}
  if(q&&flip){q.idx.reverse();q.nrm=q.nrm.map(v=>-v)} // seen from inside
  const m=q?{rev:0,pos:new Float32Array(q.pos),nrm:new Float32Array(q.nrm),uv:[0,1,2].map(()=>new Float32Array(q.uv)),idx:new Uint16Array(q.idx)}:{};shapes.set(id,m);return m}
// Port of Tune_Forest: camera-facing quads, farthest first.
function forest(rt,n){
  const k=n.kids,m=n.mesh||={dynamic:true,rev:0};if(!k[0])return m;const c=Math.max(0,Math.trunc(rt.num(k[0]))),fresh=m.c!==c||!!m.col!==!!k[8];
  if(fresh){m.c=c;m.pos=new Float32Array(c*12);m.uv=[new Float32Array(c*8)];m.col=k[8]?new Uint8Array(c*16):null;m.idx=new Uint16Array(c*6);for(let i=0;i<c;i++)m.idx.set([0,1,2,2,3,0].map(v=>v+i*4),i*6)}
  if(!fresh&&!(k[6]&&rt.num(k[6])>0))return m;
  if([1,2,3,4,5].some(i=>!k[i]))return m;
  const cam=rt.vec(k[4]),q=[];for(let i=0;i<c;i++){rt.setNum(k[1],i);const p=rt.vec(k[2]);q.push([Math.hypot(...p.map((v,a)=>v-cam[a])),i])}
  q.sort((a,b)=>b[0]-a[0]);
  q.forEach(([,i],o)=>{
    rt.setNum(k[1],i);const p=rt.vec(k[2]),s=rt.vec(k[3]),f=Math.trunc(rt.num(k[5])),z=M.norm(k[10]?rt.vec(k[10]):cam.map((v,a)=>v-p[a])),A=z.map(Math.abs);let r,u;
    if(A[1]<=A[0]+A[2]){r=M.norm(M.cross([0,1,0],z));u=M.cross(z,r)}else{u=M.norm(M.cross(z,[1,0,0]));r=M.cross(u,z)}
    const quad=!k[7]||rt.num(k[7])>0,a=f===0||f===2?0:.5,b=f===0||f===1?0:.5;
    [[1,1],[-1,1],[-1,-1],[1,-1]].forEach(([x,y],j)=>{const w=o*4+j;for(let e=0;e<3;e++)m.pos[w*3+e]=p[e]+r[e]*x*s[0]/2+u[e]*y*s[1]/2;
      const U=x<0?1:0,V=y<0?1:0;m.uv[0][w*2]=quad?a+U/2:U;m.uv[0][w*2+1]=quad?b+V/2:V});
    if(m.col){const cl=rt.vec(k[8]),al=k[9]?rt.num(k[9]):1;for(let j=0;j<4;j++)m.col.set([cl[2]*255&255,cl[1]*255&255,cl[0]*255&255,al*255&255],(o*4+j)*4)}});
  m.rev++;return m}
function camera(rt,n){
  const d=rt.gfx,k=n.kids,C=i=>k[i]?rt.num(k[i]):n.p.CASE?.[i]??0;
  d.fog=C(1)>=1?{mode:[3,1,2][Math.trunc(C(2))]||0,start:C(3),end:C(4),density:C(5),color:[C(6),C(7),C(8)]}:null;
  d.proj=k[10]?rt.mat(k[10]):M.projection(Math.fround(.4),4000,C(9));
  d.view=M.invert(k[0]?rt.mat(k[0]):M.identity())}
// Sizes as in the original: 128 when none is stored, half of the screen when larger than it, or always the size of the screen.
function target(rt,n){
  if(n.rt)return n.rt;const p=n.p,g=rt.gfx,size=(v,s)=>p.screen?s:Math.max(16,(v=v<0?128:v)>s?s>>1:v);
  if(p.shared)rt.miss(n,'shared'); // draws in the back buffer and copies from there; no graph in use needs it
  n.rt=g.target(size(p.w,g.width),size(p.h,g.height),0,!!p.alpha);g.bind(g.now);return n.rt}
function renderTexture(rt,n){
  if(!rt.due(n))return;const d=rt.gfx,o=target(rt,n),was=d.now,v=d.view,p=d.proj;if(was===o)return;
  d.bind(o);if(n.p.clear)d.clear([0,0,0]);for(const c of n.kids)if(c)rt.call(c);d.bind(was);d.view=v;d.proj=p}
// Children: geometry, HLSL text, technique (-1: no shader), the CHANNELVALUE slots, an empty place, the CHANNELVECTOR slots.
function hlsl(rt,n){
  const k=n.kids,d=rt.gfx;if(!k[0]||!k[1]||d.skip)return;
  if(k[2]&&Math.trunc(rt.num(k[2]))===-1)return rt.call(k[0]);
  const e=effect(rt.str(k[1]));if(!e||real(rt,k[0])?.p.PRST!==8)return rt.miss(n,'shader');
  if(!n.slots){const l=k.slice(3),q=l.findIndex(c=>!c||kind(rt,c)!=='num'),c=q<0?l.length:q;n.slots={VALUE:l.slice(0,c),VECTOR:l.slice(c).filter(x=>x)}}
  d.pass(e,d.stages[0]?.tex,e.params.map(([,t,i])=>{const c=n.slots[t][i];return t==='VALUE'?c?rt.num(c):0:[...(c?rt.vec(c):[0,0,0]),1]}))}
function command(rt,n){
  if(!rt.due(n))return;const d=rt.gfx;
  switch(n.p.COVA){
    case 0:case 1:case 13:case 14:case 24:return; // begin scene, end scene, antialiasing and freeing video memory: always handled here
    case 3:d.wire=true;return;case 4:d.wire=false;return;
    case 12:d.clear(null);return;
    case 16:d.cull=2;return;case 17:d.cull=3;return;case 15:d.cull=1;return;
    case 33:case 34:{const t=n.kids.map(c=>c&&real(rt,c)).find(c=>c?.type==='RenderTexture');if(t)d.copyTo(target(rt,t));return}
  }
  rt.miss(n,'op'+n.p.COVA)}
function light(rt,n){
  const d=rt.gfx,k=n.kids;if(d.lights.has(n.light)){d.lights.delete(n.light);return}
  const e=n.p.LIVE||[],i=n.p.LIVI||[],V=(c,o)=>k[c]?rt.vec(k[c]):e.slice(o,o+3),F=(c)=>k[c]?rt.num(k[c]):i[c]??0,m=k[0]?(kind(rt,k[0])==='mat'?rt.mat(k[0]):M.identity()):M.identity();
  const pos=M.transform([0,0,0],m);
  n.light={type:[3,2,1][Math.trunc(F(7))]||3,dif:V(1,0),att:V(2,3),spc:V(8,6),amb:V(9,9),range:F(3),falloff:F(4),theta:F(5),phi:F(6),pos,dir:M.transform([0,0,1],m).map((v,a)=>v-pos[a])};
  d.lights.add(n.light);if(k[10])rt.setNum(k[10],1)}
// 1 while the cursor is on the first surface of the object: a ray from the camera of this moment against its triangles.
function underMouse(rt,n){
  const d=rt.gfx,o=rt.r(n.kids[0]),m=rt.input?.now;if(!o||!m||!rt.due(n))return n.v;n.v=0;
  if(m.x<0||m.y<0||m.x>d.width||m.y>d.height)return 0;
  const world=rt.mat(o),s=o.kids.slice(2).map(c=>c&&real(rt,c)).find(c=>c&&/Surface$/.test(c.type)),g=s&&s.kids[0]&&d.mesh(rt,s.kids[0]);if(!g?.idx?.length)return 0;
  const back=M.invert(M.mul(world,d.view)),x=(m.x*2/d.width-1)/d.proj[0],y=-(m.y*2/d.height-1)/d.proj[5],a=M.transform([0,0,0],back),b=M.transform([x,y,1],back),r=b.map((v,i)=>v-a[i]);
  const P=i=>[0,1,2].map(j=>g.pos[g.idx[i]*3+j]),sub=(p,q)=>p.map((v,i)=>v-q[i]),dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
  for(let i=0;i+2<g.idx.length;i+=3){const p=P(i),e=sub(P(i+1),p),f=sub(P(i+2),p),h=M.cross(r,f),q=dot(e,h);if(Math.abs(q)<1e-12)continue;const t=sub(a,p),u=dot(t,h)/q,w=M.cross(t,e),v=dot(r,w)/q;if(u>=0&&v>=0&&u+v<=1&&dot(f,w)/q>=0)return n.v=1}
  return 0}
// Children: texture, source x, y, width, height, target x, y, width, height, colour, opacity.
function copyImage(rt,n){
  const k=n.kids,d=rt.gfx;if(d.skip||!k[0])return;const t=texture(rt,real(rt,k[0]));if(!t?.t)return;const N=i=>rt.num(k[i]),I=i=>Math.trunc(N(i)),src=k[1]&&k[2]&&k[3]&&k[4]?[I(1),I(2),I(3),I(4)]:[0,0,t.w,t.h];
  const w=k[7]&&k[8]&&k[3]&&k[4]?[N(7),N(8)]:[src[2],src[3]],c=k[9]?rt.vec(k[9]):[1,1,1];d.sprite(t,k[5]&&k[6]?I(5):0,k[5]&&k[6]?I(6):0,w[0],w[1],null,[...c,k[10]?N(10):1],src.map((v,i)=>v/(i%2?t.h:t.w)))}
export const shape={box,sphere};
export function installDrawing(rt,device){
  rt.gfx=device;const P=rt.plugins,geo=f=>({call:(r,n)=>{if(!device.skip)draw(r,n,f(r,n))}}); // skip: run the graphs without drawing
  P['3D Object']={call:object,mat:(r,n)=>n.mat=objectMat(r,n)};
  P['ImportObject']={call:model,mat:(r,n)=>n.mat=objectMat(r,n)};P['MotionSet']=P['MotionSetBlender']={call(){}};
  P['Surface']=P['ShaderSurface']={call:surface};P['Material']={call:material};
  P['3D ObjectData']=geo(stored);P['CustomGeometry']=geo(custom);P['Primitive']=geo(primitive);P['Tune_Wall']=geo(wall);P['Tune_Thruster']=geo(thruster);P['HLSLObject']={call:hlsl};P['Tune_Forest']=geo(forest);P['CustomTexture']={call(){}};P['CustomTexture_Update']={call:customTexture};P['CustomTexture_GetValidationStatus']={call:(r,n)=>{if(n.kids[0]&&n.kids[1])r.setNum(n.kids[1],r.r(n.kids[0]).made?1:0)}};
  device.mesh=(r,c)=>{const n=real(r,c),f={'3DTextFromTexture':letters,'3D ObjectData':stored,CustomGeometry:(r,n)=>custom(r,n,false),Primitive:primitive}[n?.type];return f&&f(r,n)};
  P['3DTextFromTexture']=geo(letters);P['Texter_Unicode']={call(){}};P['Texter_Unicode_Draw']={call:(r,n)=>{if(!device.skip)screenText(r,n)}};
  P['Copy Image']={call:copyImage};
  // Children: camera, then the objects. Every object draws its own opaque and transparent parts.
  P['3D Render']={call:(r,n)=>{for(const c of n.kids)if(c)r.call(c)}};
  P['DetectMouseCollision']={num:underMouse,setNum:(r,n,v)=>{n.v=v}};
  P['Camera']={call:camera};P['RenderTexture']={call:renderTexture};P['Texture']={call(){}};P['Command']={call:command};P['Light']={call:light};
  P['ClearScreen']={call:(r,n)=>{if(!r.due(n))return;const c=[0,1,2].map(i=>n.kids[i]?r.num(n.kids[i]):0);r.gfx.clear(n.p.color?c:null,!!n.p.z)}};
}
