// The BASS sound library as the game uses it, on Web Audio: one stream at a time, either decoding (analysis) or playing.
import {spectrum} from './analyse.js';
import {plain} from './files.js';
import {isAsf,readAsf,decodeWma} from './wma.js';
const f32=Math.fround,BLOCK=1024,same=p=>plain(p).toLowerCase(); // one name for every way to write a path
// Sample rate stored in the file. The game analyses songs at their own rate, but browsers convert to the rate they are asked for.
export function nativeRate(buf){
  const d=new DataView(buf),n=d.byteLength,tag=(o,s)=>o+s.length<=n&&[...s].every((c,i)=>d.getUint8(o+i)===c.charCodeAt(0));
  if(tag(0,'RIFF')){for(let o=12;o+16<n;o+=8+d.getUint32(o+4,true)+(d.getUint32(o+4,true)&1))if(tag(o,'fmt '))return d.getUint32(o+12,true)}
  if(tag(0,'fLaC'))return d.getUint32(18)>>>12;
  if(tag(0,'OggS')){const o=27+d.getUint8(26);if(tag(o+1,'vorbis'))return d.getUint32(o+12,true);if(tag(o,'OpusHead'))return 48000}
  let o=0;while(tag(o,'ID3')&&o+10<n)o+=10+(d.getUint8(o+6)<<21|d.getUint8(o+7)<<14|d.getUint8(o+8)<<7|d.getUint8(o+9))+(d.getUint8(o+5)&16?10:0); // some files have more than one tag
  for(const end=Math.min(n-3,o+65536);o<end;o++){const h=d.getUint8(o)<<16|d.getUint8(o+1)<<8|d.getUint8(o+2),v=h>>11&3,r=(h&0xff)>>2&3;
    if(h>>13===0x7ff&&v!==1&&(h>>9&3)===1&&r!==3&&(h>>4&15)!==15)return [44100,48000,32000][r]/(v===3?1:v===2?2:4)}
  return 44100}
// Decode a music file to an AudioBuffer at its own rate.
export async function decode(buf){
  if(!buf.byteLength)throw Error('the file is empty. If it is in Dropbox or another online folder, download it to this computer first');
  if(isAsf(buf)){const w=await decodeWma(buf),b=new AudioBuffer({length:w.channels[0].length,numberOfChannels:w.channels.length,sampleRate:w.rate});w.channels.forEach((c,i)=>b.copyToChannel(c,i));return b} // browsers cannot read WMA
  const rate=nativeRate(buf),ok=rate>=8000&&rate<=96000?rate:44100;
  return new OfflineAudioContext(2,1,ok).decodeAudioData(buf.slice(0))}
// Artist and title from ID3v2, ID3v1 or Vorbis comments.
export function readTags(buf){
  if(isAsf(buf)){const {title,artist}=readAsf(buf);return {title,artist}}
  const b=new Uint8Array(buf),d=new DataView(buf),n=b.length,o={},at=(i,s)=>i>=0&&i+s.length<=n&&[...s].every((c,j)=>b[i+j]===c.charCodeAt(0)),txt=(i,e,enc)=>new TextDecoder(enc).decode(b.subarray(i,Math.min(n,e))).split('\0')[0].trim();
  if(at(0,'ID3')){
    const v=b[3],syn=i=>(b[i]&127)<<21|(b[i+1]&127)<<14|(b[i+2]&127)<<7|b[i+3]&127,end=Math.min(n,10+syn(6)),h=v===2?6:10;let i=10;if(b[5]&64&&v>2)i+=v===4?syn(10):4+d.getUint32(10);
    while(i+h<end&&b[i]){const id=String.fromCharCode(...b.subarray(i,i+(v===2?3:4))),z=v===2?b[i+3]<<16|b[i+4]<<8|b[i+5]:v===4?syn(i+4):d.getUint32(i+4),k={TIT2:'title',TT2:'title',TPE1:'artist',TP1:'artist'}[id];
      if(z<=0)break;if(k&&!o[k])o[k]=txt(i+h+1,i+h+z,['windows-1252','utf-16','utf-16be','utf-8'][b[i+h]]||'utf-8');i+=h+z}}
  else{
    let i=-1;if(at(0,'fLaC')){for(let p=4;p+4<n;){const t=b[p],z=b[p+1]<<16|b[p+2]<<8|b[p+3];if((t&127)===4){i=p+4;break}p+=4+z;if(t&128)break}}
    else if(at(0,'OggS'))for(let p=0;p<Math.min(n,65536);p++)if(at(p,'\x03vorbis')){i=p+7;break}else if(at(p,'OpusTags')){i=p+8;break}
    if(i>=0&&i+8<n){i+=4+d.getUint32(i,true);for(let c=i+4<n?d.getUint32(i,true):0,q=i+4;c-->0&&q+4<n;){const z=d.getUint32(q,true),m=txt(q+4,q+4+z,'utf-8').match(/^(artist|title)=([^]*)/i);if(m)o[m[1].toLowerCase()]||=m[2];q+=4+z}}}
  if(at(n-128,'TAG')){o.title||=txt(n-125,n-95,'windows-1252');o.artist||=txt(n-95,n-65,'windows-1252')}
  return o}
// BASS decodes to 16 bits and averages the channels before its FFT.
function mono(b){
  const L=b.getChannelData(0),R=b.numberOfChannels>1?b.getChannelData(1):L,o=new Float32Array(b.length),q=v=>Math.max(-32768,Math.min(32767,Math.round(v*32768)));
  for(let i=0;i<o.length;i++)o[i]=(q(L[i])+q(R[i]))/65536;return o}
export class Bass{
  constructor(){this.songs=new Map();this.effects=new Map();this.song=null;this.mode='none';this.pos=0;this.volume=1;this.master=1;this.buf=new Float32Array(BLOCK);this.bins=new Float32Array(512)}
  add(path,buffer,tags={}){this.songs.set(same(path),{buffer,tags,mono:mono(buffer),rate:buffer.sampleRate,length:f32(buffer.length/buffer.sampleRate)})}
  open(path,mode){this.free();const s=this.songs.get(same(path));if(!s)return 0;this.song=s;this.mode=mode;this.pos=0;if(mode==='play')this.begin();return s.length}
  begin(){
    const c=this.ctx||=new AudioContext();if(c.state==='suspended')c.resume();
    if(!this.gain){this.gain=c.createGain();this.gain.connect(c.destination)}
    this.gain.gain.value=this.volume*this.master;const n=this.node=c.createBufferSource();n.buffer=this.song.buffer;n.connect(this.gain);
    this.from=c.currentTime;n.start(0,this.pos);this.playing=true}
  has(path){return this.songs.has(same(path))}
  // Browsers keep sound off until the user clicks or presses a key.
  wake(){if(this.ctx?.state==='suspended')this.ctx.resume()}
  halt(){if(this.playing){this.pos=this.position();this.playing=false;this.node.stop();this.node.disconnect()}}
  pause(){this.halt()}
  resume(){if(this.song&&this.mode==='play'&&!this.playing)this.begin()}
  free(){this.halt();this.song=null;this.mode='none';this.pos=0}
  // Song time now being heard.
  position(){
    if(!this.song)return 0;if(!this.playing)return f32(this.pos);
    const c=this.ctx;return f32(Math.min(this.song.length,Math.max(this.pos,this.pos+c.currentTime-this.from-(c.outputLatency||0))))}
  seek(t){if(!this.song||t>this.song.length)return;const p=this.playing;this.halt();this.pos=Math.max(0,t);if(p)this.begin()}
  // 0 stopped, 1 playing, 3 paused
  state(){return !this.song?0:this.mode==='decode'?1:this.position()>=this.song.length?0:this.playing?1:3}
  // The game sets its own volume; master is the slider on the page.
  setVolume(v,master=this.master){this.volume=v;this.master=master;if(this.gain)this.gain.gain.value=v*master}
  // Next block of a decoding stream, or the block at the playing position.
  fft(){
    if(!this.song)return this.bins.fill(0);const s=this.song,at=Math.floor(this.position()*s.rate+.5);this.buf.fill(0);this.buf.set(s.mono.subarray(at,at+BLOCK));
    if(this.mode==='decode')this.pos=Math.min(at+BLOCK,s.mono.length)/s.rate;return spectrum(this.buf,this.bins)}
  // Sound effects play next to the song, each on its own. Files load when the game stores them; long speech files load when first played.
  store(path){let e=this.effects.get(path);if(!e)this.effects.set(path,e={path,buffer:null});if(/\.wav$/i.test(path))this.fetch(e);return e}
  fetch(e){return e.wait||=(async()=>{if(!this.load)return;const b=await this.load(e.path);if(b)e.buffer=await new OfflineAudioContext(2,1,44100).decodeAudioData(b)})().catch(x=>{e.error=x.message})}
  effect(e,volume,speed){
    this.onEffect?.(e.path,volume,speed);if(!e.buffer){if(!e.wait)this.fetch(e).then(()=>e.buffer&&this.sound(e,volume,speed));return}
    this.sound(e,volume,speed)}
  sound(e,volume,speed){
    const c=this.ctx||=new AudioContext();if(c.state!=='running'){c.resume();return}const n=c.createBufferSource(),g=c.createGain();n.buffer=e.buffer;n.playbackRate.value=speed;g.gain.value=volume*this.master;
    n.connect(g);g.connect(c.destination);n.onended=()=>g.disconnect();n.start();this.played=(this.played||0)+1}
}
// 512 bins in COUNT equal bands from bin 1, each the mean of the normalised values.
export function bands(bins,count,mode,out){
  const v=bands.v,size=Math.trunc(512/count),root=x=>f32(Math.sqrt(x));
  for(let i=0;i<512;i++){const x=bins[i];v[i]=i===0||mode===0?x:mode===1?root(x):mode===2?root(root(x)):mode===3?root(root(root(x))):x}
  for(let k=0,i=1;k<count;k++){let s=0;for(let q=0;q<size;q++){s=f32(s+v[i]);if(++i>511)i=511}out(k,f32(s/size))}}
bands.v=new Float32Array(512);
export function installBass(rt,bass=new Bass()){
  const P=rt.plugins,k=(n,i)=>n.kids[i];rt.bass=bass;
  P['BASS']={call(){}};
  // Children: BASS, CD?, drive, track, path, file type, song length (out)
  P['BASS_PreCalcSong']={call:(rt,n)=>{const len=rt.num(k(n,1))>0?0:bass.open(rt.str(k(n,4)),'decode');if(k(n,6))rt.setNum(k(n,6),len)}};
  // Children: BASS, path, file type, song length (out), loop?
  P['BASS_PlayFile']={call:(rt,n)=>{const len=bass.open(rt.str(k(n,1)),'play');if(k(n,3))rt.setNum(k(n,3),len)}};
  // Children: BASS, band count, normalisation, band index (out), band value (out)
  P['BASS_GetFFT256']={call:(rt,n)=>{
    if(![0,1,2,3,4].every(i=>k(n,i)))return;const c=Math.trunc(rt.num(k(n,1)));if(c<=0)return;const mode=rt.num(k(n,2));
    if(mode===4)rt.miss(n,'log mode');bands(bass.fft(),c,mode,(i,v)=>{rt.setNum(k(n,3),i);rt.setNum(k(n,4),v)})}};
  // Children: BASS, artist and title together (out), artist (out), title (out)
  // Title and artist of the file at a path. The original can also give album and comment; no graph asks for them.
  P['TagReader']={call:(rt,n)=>{if(!k(n,0))return;const t=(bass.songs.get(same(rt.str(k(n,0))))||bass.song)?.tags||{};if(k(n,1))rt.setStr(k(n,1),t.title||'');if(k(n,2))rt.setStr(k(n,2),t.artist||'')}};
  P['Bass_GetTags']={call:(rt,n)=>{if(!k(n,0)||!k(n,1))return;const t=bass.song?.tags||{},a=t.artist||'unknown',b=t.title||'unknown';if(k(n,2))rt.setStr(k(n,2),a);if(k(n,3))rt.setStr(k(n,3),b);rt.setStr(k(n,1),`${a}  -- -  ${b}`)}};
  // A buffer vault holds one file: a channel of its own, or a cell of a table.
  const cell=n=>{n=rt.r(n);return n?.p.TIST?{get:()=>rt.col(n)?.rows[rt.row(n)],set:v=>rt.put(rt.col(n),rt.row(n),v,null)}:n&&{get:()=>n.file,set:v=>{n.file=v}}};
  P['BufferVault']={call(){}};
  P['BufferVault_StoreFile']={call:(rt,n)=>{const c=k(n,0)&&k(n,1)&&cell(k(n,0));if(c)c.set(bass.store(rt.str(k(n,1))))}};
  // Children: BASS, vault, file type, song length (out), loop?, sound effect?, volume, speed. Playing songs from a vault is not ported.
  P['BASS_PlayBuffer']={call:(rt,n)=>{
    if(!k(n,5)||rt.num(k(n,5))<=0)return rt.miss(n,'song');const e=k(n,1)&&k(n,0)&&cell(k(n,1)).get();
    if(e)bass.effect(e,k(n,6)?rt.num(k(n,6)):.5,k(n,7)?rt.num(k(n,7)):1)}};
  P['BASS_GetSongPosition']={num:()=>bass.position()};
  P['BASS_SetPosition']={call:(rt,n)=>bass.seek(rt.num(k(n,1)))};
  P['BASS_GetState']={call:(rt,n)=>{if(k(n,1))rt.setNum(k(n,1),bass.state())}};
  P['BASS_ResumePause']={call:(rt,n)=>{if(k(n,1))rt.num(k(n,1))>0?bass.pause():bass.resume()}};
  P['BASS_StopFree']={call:()=>bass.free()};
  P['BASS_SetGlobalVolume']={call:(rt,n)=>{if(k(n,1))bass.setVolume(rt.num(k(n,1)))}};
  return bass}
