// Windows Media Audio 1 and 2, which browsers cannot read. A JavaScript version of the decoder in FFmpeg 7.1 (libavcodec/wmadec.c, wma.c).
// Copyright (c) 2002 The FFmpeg Project. Changed for this port in December 2026. Licence: GNU LGPL 2.1 or later, see LICENSE-wma.txt.
import {WMA_TABLES as T} from './wmadata.js';
const FREQS=[100,200,300,400,510,630,770,920,1080,1270,1480,1720,2000,2320,2700,3150,3700,4400,5300,6400,7700,9500,12000,15500,24500];
// Differences between exponents use the scale factor code of MPEG-4 AAC (ISO/IEC 14496-3, table 4.A.1).
const SCALE_BITS=[18,18,18,18,19,19,19,19,19,19,19,19,19,19,19,19,19,19,19,18,19,18,17,17,16,17,16,16,16,16,15,15,14,14,14,14,14,14,13,13,12,12,12,11,12,11,10,10,10,9,9,8,8,8,7,6,6,5,4,3,1,4,4,5,6,6,7,7,8,8,9,9,10,10,10,11,11,11,11,12,12,13,13,13,14,14,16,15,16,15,18,...Array(30).fill(19)];
const SCALE_CODES=[0x3ffe8,0x3ffe6,0x3ffe7,0x3ffe5,0x7fff5,0x7fff1,0x7ffed,0x7fff6,0x7ffee,0x7ffef,0x7fff0,0x7fffc,0x7fffd,0x7ffff,0x7fffe,0x7fff7,0x7fff8,0x7fffb,0x7fff9,0x3ffe4,0x7fffa,0x3ffe3,0x1ffef,0x1fff0,0xfff5,0x1ffee,0xfff2,0xfff3,0xfff4,0xfff1,0x7ff6,0x7ff7,0x3ff9,0x3ff5,0x3ff7,0x3ff3,0x3ff6,0x3ff2,0x1ff7,0x1ff5,0xff9,0xff7,0xff6,0x7f9,0xff4,0x7f8,0x3f9,0x3f7,0x3f5,0x1f8,0x1f7,0xfa,0xf8,0xf6,0x79,0x3a,0x38,0x1a,0xb,4,0,0xa,0xc,0x1b,0x39,0x3b,0x78,0x7a,0xf7,0xf9,0x1f6,0x1f9,0x3f4,0x3f6,0x3f8,0x7f5,0x7f4,0x7f6,0x7f7,0xff5,0xff8,0x1ff4,0x1ff6,0x1ff8,0x3ff8,0x3ff4,0xfff0,0x7ff4,0xfff6,0x7ff5,0x3ffe2,0x7ffd9,0x7ffda,0x7ffdb,0x7ffdc,0x7ffdd,0x7ffde,0x7ffd8,0x7ffd2,0x7ffd3,0x7ffd4,0x7ffd5,0x7ffd6,0x7fff2,0x7ffdf,0x7ffe7,0x7ffe8,0x7ffe9,0x7ffea,0x7ffeb,0x7ffe6,0x7ffe0,0x7ffe1,0x7ffe2,0x7ffe3,0x7ffe4,0x7ffe5,0x7ffd7,0x7ffec,0x7fff4,0x7fff3];
const FAST=10,log2=n=>31-Math.clz32(n);
// Prefix codes as a binary tree, with a table for the first bits. Entries: child index, or ~symbol for an end.
class Codes{
  constructor(codes,bits){
    const t=[0,0];for(let i=0;i<bits.length;i++){let at=0;for(let b=bits[i]-1;b>=0;b--){const k=at+(codes[i]>>>b&1);if(b===0){if(t[k])throw Error('bad code table');t[k]=~i}else{if(t[k]<0)throw Error('bad code table');if(!t[k]){t[k]=t.length;t.push(0,0)}at=t[k]}}}
    this.full=t.every(x=>x!==0);this.tree=Int32Array.from(t);this.fast=new Int32Array(1<<FAST);this.size=new Uint8Array(1<<FAST);
    for(let v=0;v<1<<FAST;v++){let at=0,n=0;do at=this.tree[at+(v>>FAST-1-n&1)];while(++n<FAST&&at>0);this.fast[v]=at;this.size[v]=n}}
  read(b){const v=b.peek(FAST);let at=this.fast[v];b.pos+=this.size[v];while(at>0)at=this.tree[at+b.get(1)];if(at===0)throw Error('bad code');return ~at}
}
class Bits{
  constructor(buf,pos=0,end=buf.length*8){this.buf=buf;this.pos=pos;this.end=end}
  peek(n){const b=this.buf,i=this.pos>>3,s=this.pos&7;return ((b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])<<s|(b[i+4]|0)>>8-s)>>>32-n}
  get(n){if(n===0)return 0;const v=this.peek(n);this.pos+=n;return v}
}
// Inverse MDCT: n coefficients to 2n samples.
class Imdct{
  constructor(n,scale){
    const h=this.h=n/2;this.n=n;this.c=new Float64Array(h);this.s=new Float64Array(h);const k=Math.sqrt(scale);for(let i=0;i<h;i++){const a=2*Math.PI*(i+1/8)/(2*n);this.c[i]=-Math.cos(a)*k;this.s[i]=-Math.sin(a)*k}
    const b=log2(h);this.rev=Uint16Array.from({length:h},(_,i)=>{let r=0;for(let q=0;q<b;q++)r|=(i>>q&1)<<b-1-q;return r});
    this.wc=Float64Array.from({length:h/2},(_,i)=>Math.cos(2*Math.PI*i/h));this.ws=Float64Array.from({length:h/2},(_,i)=>Math.sin(2*Math.PI*i/h));this.re=new Float64Array(h);this.im=new Float64Array(h)}
  run(x,out){
    const {n,h,c,s,re,im,rev,wc,ws}=this;
    for(let k=0;k<h;k++){const a=x[n-1-2*k],b=x[2*k],j=rev[k];re[j]=a*c[k]-b*s[k];im[j]=a*s[k]+b*c[k]}
    for(let m=2;m<=h;m*=2){const q=m/2,st=h/m;for(let j=0,w=0;j<q;j++,w+=st){const cr=wc[w],ci=ws[w];for(let i=j;i<h;i+=m){const p=i+q,r=re[p]*cr-im[p]*ci,t=re[p]*ci+im[p]*cr;re[p]=re[i]-r;im[p]=im[i]-t;re[i]+=r;im[i]+=t}}}
    // The middle half; the outer quarters mirror it.
    for(let k=0;k<h;k++){const a=im[k],b=re[k];out[h+2*k]=a*s[k]-b*c[k];out[h+2*(h-1-k)+1]=a*c[k]+b*s[k]}
    for(let k=0;k<h;k++){out[k]=-out[n-1-k];out[2*n-1-k]=out[n+k]}}
}
const cache=[];const coefCodes=i=>cache[i]||=(()=>{ // coefficient codes stand for a run of zeros and a level
  const t=T.coefs[i],n=t.bits.length,run=new Uint16Array(n),level=new Uint16Array(n);let at=2;t.levels.forEach((l,k)=>{for(let j=0;j<l;j++,at++){run[at]=j;level[at]=k+1}});return {codes:new Codes(t.codes,t.bits),run,level}})();
const gainCodes=()=>{let c=0;const codes=[],bits=[],sym=[];for(const [s,l] of T.gain){codes.push(c>>>32-l);bits.push(l);sym.push(s-18);c=(c+2**(32-l))>>>0}return {codes:new Codes(codes,bits),sym}};
export class Wma{
  // version 1 or 2, sample rate, channels, bytes per second, bytes per packet, flags from the file
  constructor({version,rate,channels,bytes,align,flags,extra=0}){
    if(rate<=0||rate>50000||channels<1||channels>2||bytes<=0||align<=0)throw Error('this kind of WMA is not supported');
    const bitRate=bytes*8;this.version=version;this.channels=channels;this.align=align;this.expVlc=flags&1;this.reservoir=flags&2;this.variable=flags&4&&!(version===2&&extra>=8&&flags===13);
    const F=this.frameBits=rate<=16000?9:rate<=22050||rate<=32000&&version===1?10:11,L=this.frameLen=1<<F;this.prev=this.next=this.cur=F;
    this.sizes=this.variable?Math.min((flags>>3&3)+1+(bitRate/channels>=32000?2:0),F-7)+1:1;
    let high=rate*.5,noise=1;const norm=version===2?[44100,22050,16000,11025,8000].find(r=>rate>=r)??rate:rate,bps=bitRate/(channels*rate),bps1=channels===2?bps*1.6:bps;
    this.offsetBits=log2(Math.trunc(bps*L/8+.5))+2;
    if(norm===44100){if(bps1>=.61)noise=0;else high*=.4}else if(norm===22050){if(bps1>=1.16)noise=0;else high*=bps1>=.72?.7:.6}else if(norm===16000)high*=bps>.5?.5:.3;else if(norm===11025)high*=.7;
    else if(norm===8000){if(bps<=.625)high*=.5;else if(bps>.75)noise=0;else high*=.65}else high*=bps>=.8?.75:bps>=.6?.6:.5;
    this.noise=noise;this.start=version===1?3:0;this.bands=[];this.highStart=[];this.end=[];this.highBands=[];this.windows=[];this.mdct=[];
    for(let k=0;k<this.sizes;k++){
      const len=L>>k,a=F-7-k,own=version===2&&a<3&&T.bands[rate>=44100?44100:rate>=32000?32000:rate>=22050?22050:0]?.[a];let b=[];
      if(own)b=own.slice(1,1+own[0]);else for(let i=0,last=0;i<25;i++){
        const f=FREQS[i];let p=version===1?Math.trunc((len*2*f+(rate>>1))/rate):Math.trunc((len*2*f+rate*2)/(4*rate))*4;p=Math.min(p,len);if(version===1||p>last)b.push(p-last);if(p>=len)break;last=p}
      this.bands.push(b);const end=L-Math.trunc(L*9/100)>>k,hs=Math.trunc(len*2*high/rate+.5),hb=[];this.end.push(end);this.highStart.push(hs);
      let p=0;for(const n of b){const s=Math.max(p,hs);p+=n;const e=Math.min(p,end);if(e>s)hb.push(e-s)}this.highBands.push(hb);
      this.windows.push(Float32Array.from({length:len},(_,i)=>Math.sin((i+.5)*Math.PI/(2*len))));this.mdct.push(new Imdct(len,1/32768))}
    this.reset=true;this.noiseMult=this.expVlc?.02:.04;this.noiseAt=0;
    if(noise){let seed=1;const m=Math.sqrt(3)*this.noiseMult/2**31;this.noiseTable=Float32Array.from({length:8192},()=>{seed=Math.imul(seed,314159)+1|0;return seed*m});this.gain=gainCodes()}
    const t=rate>=32000?bps1<.72?0:bps1<1.16?1:2:2;this.coef=[coefCodes(t*2),coefCodes(t*2+1)];
    if(this.expVlc)this.scale=new Codes(SCALE_CODES,SCALE_BITS);else this.cos=Float32Array.from({length:L},(_,i)=>2*Math.cos(Math.PI/L*i));
    const two=f=>[f(),f()];this.exps=two(()=>new Float32Array(L));this.maxExp=[1,1];this.expSize=[0,0];this.haveExp=[false,false];this.raw=two(()=>new Float32Array(L));this.spec=two(()=>new Float32Array(L));this.out=two(()=>new Float32Array(L*2));
    this.coded=[0,0];this.highCoded=[[],[]];this.highVal=[[],[]];this.tmp=new Float32Array(L*2);this.last=new Uint8Array(65544);this.lastLen=0;this.lastBit=0;this.pow=Float32Array.from({length:156},(_,i)=>10**((i-60)/16))}
  readExponents(ch,len,bsize){
    const g=this.gb,q=this.exps[ch];
    if(!this.expVlc){
      const lsp=T.lsp.map((t,i)=>t[g.get(i===0||i>=8?3:4)]);let max=0;
      for(let i=0;i<len;i++){let p=.5,r=.5;const w=this.cos[i];for(let j=1;j<10;j+=2){r*=w-lsp[j-1];p*=w-lsp[j]}const v=(p*p*(2-w)+r*r*(2+w))**-.25;if(v>max)max=v;q[i]=v}
      this.maxExp[ch]=max;return}
    const bands=this.bands[bsize];let at=0,b=0,e=36,max=0;const put=()=>{const v=this.pow[e+60];if(v===undefined)throw Error('bad exponent');if(v>max)max=v;q.fill(v,at,at+=bands[b++])};
    if(this.version===1){e=g.get(5)+10;put()}while(at<len){e+=this.scale.read(g)-60;put()}this.maxExp[ch]=max}
  readCoefs(ch,count,len,escBits){
    const g=this.gb,{codes,run,level}=this.coef[ch===1&&this.ms?1:0],o=this.raw[ch];o.fill(0,0,len);let at=0;
    for(;at<count;at++){const c=codes.read(g);if(c===1)break;let v;if(c>1){at+=run[c];v=level[c]}else{v=g.get(escBits);at+=g.get(this.frameBits)}o[at&len-1]=g.get(1)?v:-v}
    if(at>count)throw Error('bad coefficients')}
  block(){
    const g=this.gb,N=this.channels,F=this.frameBits;
    if(this.variable){const n=log2(this.sizes-1)+1,size=()=>{const v=g.get(n);if(v>=this.sizes)throw Error('bad block size');return F-v};if(this.reset){this.reset=false;this.prev=size();this.cur=size()}else{this.prev=this.cur;this.cur=this.next}this.next=size()}
    const len=1<<this.cur,bsize=F-this.cur;if(this.at+len>this.frameLen||g.pos>g.end)throw Error('bad frame');
    this.ms=N===2?g.get(1):0;let any=0;for(let c=0;c<N;c++)any|=this.coded[c]=g.get(1);
    if(any){
      let total=1,a;do{if(g.end-g.pos<7)throw Error('bad gain');total+=a=g.get(7)}while(a===127);
      const esc=total<15?13:total<32?12:total<40?11:total<45?10:9,count=[0,0].fill(this.end[bsize]-this.start),hb=this.highBands[bsize];
      if(this.noise){
        for(let c=0;c<N;c++)if(this.coded[c])hb.forEach((n,i)=>{if(this.highCoded[c][i]=g.get(1))count[c]-=n});
        for(let c=0;c<N;c++)if(this.coded[c]){let v=null;hb.forEach((n,i)=>{if(this.highCoded[c][i])this.highVal[c][i]=v=v===null?g.get(7)-19:v+this.gain.sym[this.gain.codes.read(g)]})}}
      if(bsize===0||g.get(1))for(let c=0;c<N;c++)if(this.coded[c]){this.readExponents(c,len,bsize);this.expSize[c]=bsize;this.haveExp[c]=true}
      for(let c=0;c<N;c++){if(this.coded[c]){if(!this.haveExp[c])throw Error('no exponents yet');this.readCoefs(c,count[c],len,esc)}if(this.version===1&&N>1)g.pos=g.pos+7&~7}
      const norm=this.version===1?1/Math.sqrt(len/2):2/len;
      for(let c=0;c<N;c++)if(this.coded[c]){
        const x=this.exps[c],raw=this.raw[c],o=this.spec[c],es=this.expSize[c],mult=10**(total*.05)/this.maxExp[c]*norm;
        if(!this.noise){const n=count[c],s=this.start;o.fill(0,0,len);for(let i=0;i<n;i++)o[s+i]=raw[i]*x[i<<bsize>>es]*mult;continue}
        const nt=this.noiseTable;let at=0,r=0,k=this.noiseAt,ex=0;const idx=i=>ex+(i<<bsize>>es);
        for(;at<this.start;at++,k=k+1&8191)o[at]=nt[k]*x[idx(at)]*mult;
        const power=[];let last=0;ex=this.highStart[bsize]<<bsize>>es;hb.forEach((n,j)=>{if(this.highCoded[c][j]){let e=0;for(let i=0;i<n;i++){const v=x[idx(i)];e+=v*v}power[j]=e/n;last=j}ex+=n<<bsize>>es});
        ex=this.start<<bsize>>es;
        for(let j=-1;j<hb.length;j++){
          const n=j<0?this.highStart[bsize]-this.start:hb[j];
          if(j>=0&&this.highCoded[c][j]){const m=Math.sqrt(power[j]/power[last])*10**(this.highVal[c][j]*.05)/(this.maxExp[c]*this.noiseMult)*norm;for(let i=0;i<n;i++,k=k+1&8191)o[at++]=nt[k]*x[idx(i)]*m}
          else for(let i=0;i<n;i++,k=k+1&8191)o[at++]=(raw[r++]+nt[k])*x[idx(i)]*mult;
          ex+=n<<bsize>>es}
        const m=mult*x[ex+(-(1<<bsize)>>es)];for(;at<len;at++,k=k+1&8191)o[at]=nt[k]*m;this.noiseAt=k}
      if(this.ms&&this.coded[1]){const [l,r]=this.spec;if(!this.coded[0]){l.fill(0,0,len);this.coded[0]=1}for(let i=0;i<len;i++){const a=l[i],b=r[i];l[i]=a+b;r[i]=a-b}}}
    for(let c=0;c<N;c++){if(this.coded[c])this.mdct[bsize].run(this.spec[c],this.tmp);else if(!(this.ms&&c===1))this.tmp.fill(0);this.overlap(this.out[c],(this.frameLen>>1)+this.at-(len>>1),len)}
    this.at+=len}
  // Add a block to the output through sine windows that fit the blocks before and after it.
  overlap(o,at,len){
    const x=this.tmp,F=this.frameBits;let w,n,p;
    if(this.cur<=this.prev){n=len;p=0}else{n=1<<this.prev;p=len-n>>1}w=this.windows[log2(this.frameLen/n)];
    for(let i=p,j=0;j<n;i++,j++)o[at+i]+=x[i]*w[j];if(p)for(let i=p+n;i<len;i++)o[at+i]=x[i];
    at+=len;if(this.cur<=this.next){n=len;p=0}else{n=1<<this.next;p=len-n>>1}w=this.windows[log2(this.frameLen/n)];
    for(let i=0;i<p;i++)o[at+i]=x[len+i];for(let i=p,j=n-1;j>=0;i++,j--)o[at+i]=x[len+i]*w[j];o.fill(0,at+p+n,at+len)}
  frame(emit){
    this.at=0;while(this.at<this.frameLen)this.block();const L=this.frameLen;emit(this.out.slice(0,this.channels).map(o=>o.slice(0,L)));for(let c=0;c<this.channels;c++){this.out[c].copyWithin(0,L);this.out[c].fill(0,L)}}
  // One packet of the file. Frames can begin in one packet and end in the next.
  packet(buf,emit){
    if(!this.reservoir){this.gb=new Bits(buf);this.frame(emit);return}
    try{
      const g=this.gb=new Bits(buf);g.get(4);let n=g.get(4)-(this.lastLen<=0?1:0);
      if(n<0)throw Error('bad packet');
      if(n===0){if(this.lastLen+buf.length-1>32768||this.lastLen<=0)throw Error('bad packet');this.last.set(buf.subarray(1),this.lastLen);this.lastLen+=buf.length-1;return}
      const off=g.get(this.offsetBits+3),head=8+this.offsetBits+3;if(off>g.end-g.pos)throw Error('bad packet');
      if(this.lastLen>0){
        let q=this.lastLen,l=off;if(q+(off+7>>3)>32768)throw Error('bad packet');for(;l>7;l-=8)this.last[q++]=g.get(8);if(l>0)this.last[q++]=g.get(l)<<8-l;this.last.fill(0,q,q+8);
        this.gb=new Bits(this.last,this.lastBit,this.lastLen*8+off);this.frame(emit);n--}
      this.gb=new Bits(buf,off+head);this.reset=true;for(let i=0;i<n;i++)this.frame(emit);
      const p=this.gb.pos,from=p>>3;if(from>buf.length)throw Error('bad packet');this.lastBit=p&7;this.lastLen=buf.length-from;this.last.set(buf.subarray(from),0)
    }catch(e){this.lastLen=0;throw e}}
}
// The ASF container.
const id=(d,o)=>[...new Uint8Array(d.buffer,d.byteOffset+o,16)].map(x=>x.toString(16).padStart(2,'0')).join('');
const HEAD='3026b2758e66cf11a6d900aa0062ce6c',DATA='3626b2758e66cf11a6d900aa0062ce6c',FILE='a1dcab8c47a9cf118ee400c00c205365',STREAM='9107dcb7b7a9cf118ee600c00c205365',AUDIO='409e69f84d5bcf11a8fd00805f5c442b',TEXT='3326b2758e66cf11a6d900aa0062ce6c',LOCK='fbb3112223bdd211b4b700a0c955fc6e',SPREAD='50cdc3bf8f61cf118bb200aa00b4e220';
export const isAsf=buf=>buf.byteLength>30&&id(new DataView(buf),0)===HEAD;
export function readAsf(buf){
  const d=new DataView(buf),n=buf.byteLength,size=o=>d.getUint32(o,true)+d.getUint32(o+4,true)*2**32,o={title:'',artist:'',locked:false},end=Math.min(n,size(16));let p=30;
  for(let z;p+24<=end;p+=z){
    z=size(p+16);if(z<24||p+z>end)break;const k=id(d,p),b=p+24;
    if(k===FILE){o.packetSize=d.getUint32(b+68,true);o.preroll=size(b+56);o.play=size(b+40)/1e7}
    else if(k===LOCK)o.locked=true;
    else if(k===TEXT){let q=b+10;const t=i=>{const l=d.getUint16(b+i*2,true),s=new TextDecoder('utf-16le').decode(new Uint8Array(buf,q,l)).split('\0')[0].trim();q+=l;return s};o.title=t(0);o.artist=t(1)}
    else if(k===STREAM&&id(d,b)===AUDIO&&!o.audio){
      const f=b+54,l=d.getUint32(b+40,true),x=l>=18?d.getUint16(f+16,true):0,u=i=>d.getUint16(f+i,true),e=f+l;
      o.audio={stream:d.getUint16(b+48,true)&127,format:u(0),channels:u(2),rate:d.getUint32(f+4,true),bytes:d.getUint32(f+8,true),align:u(12),extra:x,flags:u(0)===0x160&&x>=4?u(20):x>=6?u(22):0};
      if(id(d,b+16)===SPREAD&&d.getUint32(b+44,true)>=8)o.audio.spread={span:d.getUint8(e),packet:d.getUint16(e+1,true),chunk:d.getUint16(e+3,true)}}}
  p=size(16);while(p+50<=n&&id(d,p)!==DATA){const z=size(p+16);if(z<24)break;p+=z}
  if(p+50<=n)o.data=p+50;return o}
// Call each(object bytes) for every complete audio object.
function objects(buf,asf,each){
  const d=new DataView(buf),{stream}=asf.audio,Z=asf.packetSize;let part=null;
  const field=(t,o)=>t===0?0:t===1?d.getUint8(o):t===2?d.getUint16(o,true):d.getUint32(o,true),width=[0,1,2,4];
  const add=(num,off,total,from,len)=>{
    if(!part||part.num!==num||off===0&&part.got)part={num,got:0,data:new Uint8Array(total)};if(off+len>total||part.data.length!==total)return;part.data.set(new Uint8Array(buf,from,len),off);part.got+=len;if(part.got>=total){each(part.data);part=null}};
  for(let at=asf.data;at+Z<=buf.byteLength;at+=Z)try{
    let p=at;const stop=at+Z,b0=d.getUint8(p);if(b0&128)p+=1+(b0&15);const fl=d.getUint8(p++),pr=d.getUint8(p++),lt=fl>>5&3,st=fl>>1&3,pt=fl>>3&3;
    const plen=lt?field(lt,p):Z;p+=width[lt]+width[st];const pad=field(pt,p);p+=width[pt]+6;const last=at+Math.min(plen,Z)-pad-(lt?0:0);
    let count=1,llt=0;if(fl&1){const c=d.getUint8(p++);count=c&63;llt=c>>6}
    for(let i=0;i<count&&p<stop;i++){
      const s=d.getUint8(p++)&127,rt=pr&3,ot=pr>>2&3,nt=pr>>4&3,num=field(nt,p);p+=width[nt];const off=field(ot,p);p+=width[ot];const rl=field(rt,p);p+=width[rt];const total=rl>=8?d.getUint32(p,true):0;p+=rl;
      let len;if(fl&1){len=field(llt,p);p+=width[llt]}else len=last-p;if(len<0||p+len>stop)break;
      if(s===stream){if(rl===1){let q=p+1;const e=p+1+len-1;q=p;for(let k=0;q<e;k++){const l=d.getUint8(q++);add(num+k&255,0,l,q,l);q+=l}}else if(total)add(num,off,total,p,len)}
      p+=len}}catch(e){if(!(e instanceof RangeError))throw e}}
// Decode a whole file: {rate, channels: [Float32Array...]}. It lets the page run now and then.
export async function decodeWma(buf,rest=()=>new Promise(r=>setTimeout(r))){
  const asf=readAsf(buf),a=asf.audio;if(!a||!asf.data||!asf.packetSize)throw Error('the file is damaged');
  if(asf.locked)throw Error('this song is copy-protected (DRM)');if(a.format!==0x160&&a.format!==0x161)throw Error('only normal WMA is supported, not WMA Pro, Lossless or Voice');
  const w=new Wma({...a,version:a.format-0x15f}),out=[],packets=[],sp=a.spread;
  objects(buf,asf,o=>{
    if(sp?.span>1&&sp.chunk&&sp.packet>sp.chunk&&o.length===sp.packet*sp.span){const x=new Uint8Array(o.length),cols=sp.packet/sp.chunk;for(let i=0;i<o.length/sp.chunk;i++){const f=(Math.trunc(i/sp.span)+i%sp.span*cols)*sp.chunk;x.set(o.subarray(f,f+sp.chunk),i*sp.chunk)}o=x}
    for(let i=0;i+a.align<=o.length;i+=a.align)packets.push(o.subarray(i,i+a.align))});
  let bad=0,t=performance.now();for(const p of packets){try{w.packet(p,f=>out.push(f))}catch(e){bad++}if(performance.now()-t>60){await rest();t=performance.now()}}
  if(!out.length)throw Error('the file is damaged');out.push(w.out.slice(0,a.channels).map(o=>o.slice(0,w.frameLen)));
  // The first two frames only fill the decoder.
  const L=w.frameLen,skip=2*L,n=Math.max(0,out.length*L-skip),channels=Array.from({length:a.channels},(_,c)=>{const x=new Float32Array(n);out.forEach((f,i)=>{if(i>1)x.set(f[c],i*L-skip)});return x});
  return {rate:a.rate,channels,bad,packets:packets.length}}
