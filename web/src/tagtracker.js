// Port of the compiled "tagtracker" plugin: turns song samples into the ring path (the track).
// Every step rounds to 32-bit floats because Direct3D 9 runs the FPU in single precision.
const f=Math.fround;
// Microsoft C runtime rand(). The original never seeds it here, so the seed is a choice.
export function msRand(seed=1){let s=seed>>>0;return ()=>{s=(Math.imul(s,214013)+2531011)>>>0;return (s>>>16)&0x7fff}}
const clamp7=v=>{const m=f(.7);return v>m?m:v<-m?-m:v};
export function buildRings({samples,speed,minSpeed,secondsPerSample,sidewinder=0,legacyTraffic=1,legacyShape=1,tiltCurve,panCurve,rand=msRand()}){
  const n=samples.length;let avg=0,max=0;
  for(let i=0;i<n;i++){const v=Math.max(0,Math.min(10,samples[i]));avg=f(avg+v);if(v>max)max=v}
  avg=f(avg/n);const peak=max,twice=f(avg+avg);
  if(legacyShape<=0)max=peak>f(.6)?Math.min(twice,max):Math.max(twice,max);
  // 1. Walk the song. Loud samples travel further, so they produce more rings.
  const time=[],inten=[],peakInten=[];let travel=0,hold=0,holdPeak=0,best=0,bestRing=0;
  for(let i=0;i<n;i++){
    const v=Math.max(0,Math.min(10,samples[i]));
    const a=Math.min(1,Math.max(minSpeed,f(v/max))),b=Math.min(1,Math.max(minSpeed,f(v/peak)));
    travel=f(f(speed*a)+travel);
    if(travel<1){hold=Math.max(hold,a);holdPeak=Math.max(holdPeak,b);continue}
    for(;travel>=1;travel=f(travel-1)){
      const r=Math.max(a,hold);inten.push(r);peakInten.push(Math.max(b,holdPeak));time.push(f(i*secondsPerSample));
      if(r>best){best=r;bestRing=inten.length-1}}
    hold=0;holdPeak=0}
  const c=inten.length,pos=new Float32Array(c*3),rot=new Float32Array(c*3),height=new Float32Array(c),maxima=new Float32Array(c);
  // 2. Bend the path: intensity sets the tilt, jumps in intensity change the turn direction.
  let cur=0,since=0,dir=0,tilt=0,tiltPeak=0,pan=0,x=0,y=0,z=0;const roll=sidewinder>0?f(1.57):0,K=f(.04);
  const o={lowY:0,lowRing:0,highY:0,highRing:0,minX:0,maxX:0,minZ:0,maxZ:0};
  for(let i=0;i<c;i++){
    const prev=cur;cur=inten[i];since++;
    if((cur>f(.6)&&prev<=f(.6))||since>400){
      const d=f((Math.trunc(f(time[i]+.5))%10)/10),r=rand()>0x3fff;
      dir=f(d>.7?-1.5:d<.3?1.5:r?-.7:.7);since=0}
    tilt=clamp7(f(tilt+f(f(tiltCurve(cur)-tilt)*K)));
    tiltPeak=clamp7(f(tiltPeak+f(f(tiltCurve(peakInten[i])-tiltPeak)*K)));
    height[i]=legacyTraffic>0?tiltPeak:tilt;
    if(c-i>500)pan=f(f(panCurve(since)*dir)+pan);
    rot[i*3]=pan;rot[i*3+1]=tilt;rot[i*3+2]=roll;
    // Rings are 3 units apart. Same as D3DXMatrixRotationYawPitchRoll(-pan,-tilt,-roll) applied to (0,0,3).
    const cp=Math.cos(tilt);
    x=f(x+f(-3*cp*Math.sin(pan)));y=f(y+f(3*Math.sin(tilt)));z=f(z+f(3*cp*Math.cos(pan)));
    pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;
    if(y<o.lowY){o.lowY=y;o.lowRing=i}if(y>o.highY){o.highY=y;o.highRing=i}
    o.minX=Math.min(o.minX,x);o.maxX=Math.max(o.maxX,x);o.minZ=Math.min(o.minZ,z);o.maxZ=Math.max(o.maxZ,z)}
  // 3. Mark crests: rings that rise from behind and fall ahead, scored by how wide the crest is (42 rings each way).
  let count=0,top=0;
  for(let i=1;i<c-1;i++){
    const h=height[i];let a=0,b=0;
    while(a<42&&i-a-1>=0&&height[i-a-1]>h)a++;
    while(b<42&&i+b+1<c&&height[i+b+1]<h)b++;
    maxima[i]=a*b;if(a*b>0)count++;top=Math.max(top,a*b)}
  return {count:c,pos,rot,time:Float32Array.from(time),intensity:Float32Array.from(inten),maxima,maximaCount:count,maximaTop:top,bestRing,baseline:max,...o};
}
// Channel wrapper. Child order follows the original plugin.
export function call(rt,n){
  const k=n.kids,N=i=>rt.num(k[i]),c=Math.trunc(N(0)),samples=new Float32Array(c);
  for(let i=0;i<c;i++){rt.setNum(k[1],i);samples[i]=N(2)}
  const r=buildRings({samples,speed:N(3),minSpeed:N(4),secondsPerSample:N(5),sidewinder:N(6),legacyTraffic:N(26),legacyShape:N(27),
    tiltCurve:v=>{rt.setNum(k[24],v);return N(25)},panCurve:v=>{rt.setNum(k[29],v);return N(30)},rand:()=>rt.msRand()});
  for(let i=0;i<r.count;i++){
    rt.setNum(k[7],i);rt.setVec(k[8],[r.pos[i*3],r.pos[i*3+1],r.pos[i*3+2]]);rt.setVec(k[9],[r.rot[i*3],r.rot[i*3+1],r.rot[i*3+2]]);
    rt.setNum(k[10],r.time[i]);rt.setNum(k[11],r.intensity[i]);rt.setNum(k[12],r.maxima[i])}
  [r.maximaCount,r.maximaTop,r.lowY,r.lowRing,r.highY,r.highRing,r.minX,r.maxX,r.minZ,r.maxZ,r.bestRing].forEach((v,i)=>rt.setNum(k[13+i],v));
  rt.setNum(k[28],r.baseline);rt.rings=r}
