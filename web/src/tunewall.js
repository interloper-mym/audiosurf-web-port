// Port of the original Tune_Wall plugin: extrudes a cross-section along the track's rings.
import {quatYPR,slerp,fromQuat,mul,invert} from './matrix.js';
const K={rings:0,ring:1,pos:2,rot:3,player:4,rows:5,spacing:6,points:7,point:8,shape:9,segment:10,alternate:11,offset:12,color:13,alphaStart:14,alphaEnd:15,update:16,matrix:17,scale:18,ringAlpha:19,vPattern:20,ringColor:21,stroke:22,pointColor:23,pointAlpha:24,absoluteY:25,evenSpacing:26,taper:27};
const byte=v=>{v=Math.trunc(v);return v&255};
export function wall(rt,n){
  const k=i=>n.kids[K[i]],N=i=>rt.num(k(i));
  const m=n.mesh||={dynamic:true,rev:0,uv:[]};
  const rows=Math.trunc(N('rows')),skip=k('alternate')&&N('alternate')>0;
  if(m.rows!==rows||skip&&!m.skip||!m.idx){m.rows=rows;m.skip=!!skip;build(rt,n,m,rows,k,N);update(rt,n,m,rows,k,N)}
  else if(!k('update')||N('update')>0)update(rt,n,m,rows,k,N);
  return m}
function build(rt,n,m,rows,k,N){
  const pts=m.pts=Math.trunc(N('points')),c=Math.max(0,rows*pts);
  m.pos=new Float32Array(c*3);m.nrm=new Float32Array(c*3);m.uv=[new Float32Array(c*2)];m.col=k('color')||k('ringColor')||k('pointColor')||k('alphaStart')&&k('alphaEnd')||k('ringAlpha')||k('pointAlpha')?new Uint8Array(c*4):null;
  const idx=c>65535?new Uint32Array(Math.max(0,(rows-1)*(pts-1)*6)):new Uint16Array(Math.max(0,(rows-1)*(pts-1)*6));let j=0;
  // The far rows come first so that transparent parts blend from back to front.
  for(let r=0;r<rows-1;r++)for(let p=0;p<pts-1;p++){const a=(rows-r-2)*pts+p,q=[a,a+pts,a+pts+1,a,a+pts+1,a+1];for(const v of q)idx[j++]=m.skip&&r%2===0?0:v}
  m.idx=idx;if(k('stroke')&&N('stroke')>0)rt.miss(n,'stroke')}
function update(rt,n,m,rows,k,N){
  const pts=m.pts,count=Math.trunc(N('rings')),player=N('player'),spacing=N('spacing'),even=k('evenSpacing')?N('evenSpacing'):null,off=k('offset')?N('offset'):-2;
  if(!(count>2)||!(pts>0))return;
  const shape=[];for(let p=0;p<pts;p++){rt.setNum(k('point'),p);shape.push(rt.vec(k('shape')))}
  const seg=k('segment')&&N('segment')>0,vp=k('vPattern')?N('vPattern'):0,taper=k('taper')?N('taper'):null;
  const aS=k('alphaStart')&&k('alphaEnd')?N('alphaStart'):null,aE=aS===null?0:N('alphaEnd'),base=k('color')?rt.vec(k('color')):[1,1,1],absY=k('absoluteY')&&N('absoluteY')>0;
  let past=false,o=0,last=-1,p0,p1,q0,q1,scale=1,rc,ra,M0,M1;
  for(let r=0;r<rows;r++){
    const s=r*(even!==null&&r%2===0?even:spacing)+player+off;let i=Math.trunc(s),t=s-i;
    if(i>=count-2){past=true;i=count-2;t=0}
    if(i!==last){
      last=i;const at=(j,f)=>{rt.setNum(k('ring'),j);return f()};
      if(k('matrix')){[M0]=at(i,()=>[rt.mat(k('matrix'))]);[M1]=at(i+1,()=>[rt.mat(k('matrix'))])}
      else{const g=()=>{const p=rt.vec(k('pos')),a=rt.vec(k('rot'));return [p,quatYPR(-a[0],-a[1],-a[2])]};
        at(i,()=>{[p0,q0]=g();if(k('ringColor'))rc=rt.vec(k('ringColor'));if(k('ringAlpha'))ra=rt.num(k('ringAlpha'))});at(i+1,()=>{[p1,q1]=g();if(k('scale'))scale=rt.num(k('scale'))})}
    }
    let R,P;
    if(M0){R=M0.map((v,j)=>v+(M1[j]-v)*t);P=null}
    else{R=fromQuat(slerp(q0,q1,t));P=[0,1,2].map(a=>p0[a]+(p1[a]-p0[a])*t)}
    const tp=taper===null?1:s<100?(s+1)/100:count<s+200?(count-s)/200:1;
    let al=255;if(aS!==null){if(r>aS)al=Math.max(0,Math.min(255,255-Math.trunc((r-aS)/(aE-aS)*255)))}else if(ra!==undefined)al=Math.trunc(ra*255);
    for(let p=0;p<pts;p++,o++){
      const sh=shape[p];let x=sh[0],y=sh[1]*scale,z=sh[2];
      if(taper!==null)y=Math.min(taper,y*tp);
      if(past)x=y=z=0;if(i<3)x=0;
      const q=o*3;for(let a=0;a<3;a++)m.pos[q+a]=x*R[a]+y*R[4+a]+z*R[8+a]+(P?P[a]:R[12+a]);
      if(absY)m.pos[q+1]=sh[1];
      m.uv[0][o*2]=seg?p&1:pts>1?p/(pts-1):0;m.uv[0][o*2+1]=vp>0?r/vp:r&1;
      if(m.col){
        let c=base;if(k('pointAlpha')){rt.setNum(k('point'),p);al=Math.trunc(rt.num(k('pointAlpha'))*255)}
        if(rc)c=rc;if(k('pointColor')){rt.setNum(k('point'),p);const pc=rt.vec(k('pointColor'));c=rc?rc.map((v,j)=>v*pc[j]):pc}
        m.col[o*4]=byte(c[2]*255);m.col[o*4+1]=byte(c[1]*255);m.col[o*4+2]=byte(c[0]*255);m.col[o*4+3]=byte(al)}
    }
  }
  normals(m);m.rev++}
function normals(m){
  const {pos,nrm,idx}=m;nrm.fill(0);
  for(let i=0;i+2<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;if(a===b)continue;
    const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
    let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z);if(!l)continue;x/=l;y/=l;z/=l;
    for(const q of [a,b,c]){nrm[q]+=x;nrm[q+1]+=y;nrm[q+2]+=z}}
  for(let i=0;i<nrm.length;i+=3){const l=Math.hypot(nrm[i],nrm[i+1],nrm[i+2]);if(l){nrm[i]/=l;nrm[i+1]/=l;nrm[i+2]/=l}}}
