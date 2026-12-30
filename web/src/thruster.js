// Port of the original Tune_Thruster plugin: a tube of rings along z. Used for engine flames, the tube car and the station's beat rings.
const K={rings:0,ring:1,scale:2,spacing:3,points:4,point:5,shape:6,update:7,color:8,alpha:9,pointColor:10,usePointColor:11};
const byte=v=>Math.trunc(v)&255,V=[0,0,.5]; // texture v of the first rings; every later ring has 1
export function thruster(rt,n){
  const k=i=>n.kids[K[i]],m=n.mesh||={dynamic:true,rev:0};
  if(!k('rings')||!k('points'))return m;
  if(!m.idx)build(m,Math.trunc(rt.num(k('rings'))),Math.trunc(rt.num(k('points')))); // the original reads both sizes only once
  if(!k('update')||rt.num(k('update'))>0)update(rt,m,k);
  return m}
function build(m,rings,pts){
  m.rings=rings;m.pts=pts;const c=Math.max(0,rings*pts);m.pos=new Float32Array(c*3);m.uv=[new Float32Array(c*2)];m.col=new Uint8Array(c*4);
  const l=[];
  // The far rings come first. The diagonal of each quad changes half way around the ring.
  for(let r=0;r<rings-1;r++)for(let p=0;p<pts-1;p++){const a=(rings-r-2)*pts+p,b=a+pts;l.push(...(p<Math.trunc(pts/2)?[a,b,a+1,a+1,b,b+1]:[a,b,b+1,a,b+1,a+1]))}
  m.idx=new Uint16Array(l)}
function update(rt,m,k){
  if(['ring','scale','spacing','point','shape'].some(i=>!k(i)))return;
  const {rings,pts}=m,shape=[];for(let p=0;p<pts;p++){rt.setNum(k('point'),p);shape.push(rt.vec(k('shape')).slice(0,2))}
  let z=0,o=0,own=true;
  for(let r=0;r<rings;r++){
    rt.setNum(k('ring'),r);const s=rt.num(k('scale'));z+=rt.num(k('spacing'));
    if(k('usePointColor'))own=rt.num(k('usePointColor'))>0;
    const al=k('alpha')?byte(rt.num(k('alpha'))*255):255,base=k('color')?rt.vec(k('color')).slice():[1,1,1];
    for(let p=0;p<pts;p++,o++){
      m.pos[o*3]=shape[p][0]*s;m.pos[o*3+1]=shape[p][1]*s;m.pos[o*3+2]=z;m.uv[0][o*2]=p<28?0:1;m.uv[0][o*2+1]=V[r]??1;
      let c=base;if(own&&k('pointColor')){rt.setNum(k('point'),p);const q=rt.vec(k('pointColor'));c=base.map((v,i)=>v*q[i])}
      m.col[o*4]=byte(c[2]*255);m.col[o*4+1]=byte(c[1]*255);m.col[o*4+2]=byte(c[0]*255);m.col[o*4+3]=al}}
  m.rev++}
