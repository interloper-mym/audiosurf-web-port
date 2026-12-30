// Port of the original MotionSet and MotionSetBlender plugins: one keyframe track per frame of an animated model.
import * as M from './matrix.js';
const f32=Math.fround,TICKS=f32(4800),STEP=f32(.04),IDENTITY=M.identity();
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const place=(m,p)=>{m[12]=p[0];m[13]=p[1];m[14]=p[2];return m};
// Every key is 44 bytes: time, rotation quaternion, position and size.
function track(bin,start,end,{o,c,neg}){
  const u=new Uint32Array(bin,o,c*11),f=new Float32Array(bin,o,c*11),t={c,neg,time:i=>u[i*11],pos:i=>[...f.subarray(i*11+5,i*11+8)],rot:i=>[...f.subarray(i*11+1,i*11+5)],size:i=>[...f.subarray(i*11+8,i*11+11)]};
  // The first and last moment of a loop, for the step from the end back to the start.
  [t.from,t.to]=[end-1,start].map(x=>{const m=at(t,x);return {pos:m.slice(12,15),rot:M.toQuat(M.rotationOf(m))}});
  return t}
function find(t,x){
  const n=t.c;if(n<2)return [0,0,0];
  const T=Math.max(0,Math.min(f32(f32(f32(x)*STEP)*TICKS),t.time(n-1)));let a=0,b=0;
  if(n<6){for(let i=0;i<n;i++)if(t.time(i)>T){b=i;a=Math.max(0,i-1);break}} // at the very last key this finds nothing and shows the first
  else{let lo=0,hi=n-1;while(hi-lo>1){const m=lo+((hi-lo)>>1);if(t.time(m)>T)hi=m;else lo=m}b=t.time(lo)>T?lo:hi;a=Math.max(0,b-1)}
  const d=t.time(b)-t.time(a);return [d>0?(T-t.time(a))/d:0,a,b]}
function at(t,x){
  const [p,a,b]=find(t,x),q=t.q=p===0&&!a&&!b?t.rot(0):M.slerp(t.rot(a),t.rot(b),p);if(t.neg)q[3]=-q[3];
  const m=M.fromQuat(q),s=lerp(t.size(a),t.size(b),p);for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[r*4+c]*=s[r];
  return place(m,lerp(t.pos(a),t.pos(b),p))}
const tracks=n=>n.tracks||=n.p.tracks.map(k=>k.c&&track(n.g.bin,n.p.start,n.p.end,k));
export function valid(rt,n,i){
  if(!n)return false;if(n.type==='MotionSetBlender'){const a=rt.r(n.kids[0]);return !a||valid(rt,a,i)}
  return !!n.p.tracks&&!!n.g.bin&&tracks(n)[i]?.c>0}
export const rotation=(rt,n,i)=>tracks(n)[i]?.q||[0,0,0,1];
export function matrix(rt,n,i){
  if(n.type==='MotionSetBlender')return blended(rt,n,i);
  const t=tracks(n)[i],{start,end,scale,shift,loop}=n.p;if(!t)return IDENTITY.slice();
  let x=f32(rt.num(n.kids[0])*scale+shift);
  if(loop){const q=Math.abs((x-start)/(end-start));x=f32((q-Math.trunc(q))*(end-start)+start)}
  x=Math.max(x,start);
  // The last step of a loop moves back to the start. The original leaves out the size there.
  if(loop&&x>=end-1){const p=Math.min(1,x-(end-1));t.q=M.slerp(t.from.rot,t.to.rot,p);return place(M.fromQuat(t.q),lerp(t.from.pos,t.to.pos,p))}
  return at(t,x)}
// Children: first animation, second animation, share of the second one. Sizes are left out here too.
function blended(rt,n,i){
  const [a,b,w]=n.kids.map(c=>rt.r(c));if(!a)return IDENTITY.slice();
  const A=matrix(rt,a,i),B=b&&matrix(rt,b,i);if(!B||!w)return A;if(n.kids[3])rt.miss(n,'position');
  const p=rt.num(w);return place(M.fromQuat(M.slerp(rotation(rt,a,i),rotation(rt,b,i),p)),lerp(A.slice(12,15),B.slice(12,15),p))}
