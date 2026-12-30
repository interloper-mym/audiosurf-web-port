// Walk through the original menus without drawing: vehicle choice, song menu, loading screen, ride.
import fs from 'fs';import {Runtime} from '../web/src/runtime.js';import {install} from '../web/src/plugins.js';import {installInput} from '../web/src/input.js';import {installDrawing} from '../web/src/draw.js';import {installBass} from '../web/src/bass.js';import {installFiles,INSTALL} from '../web/src/files.js';import {Ride} from '../web/src/ride.js';import * as M from '../web/src/matrix.js';
const D='web/data/',ride=Object.create(Ride.prototype),rt=ride.rt=new Runtime();ride.files=new Map();const keep=new Map();ride.store={getItem:k=>keep.get(k)??null,setItem:(k,v)=>keep.set(k,v)};
const buffer=sec=>{const a=new Float32Array(44100*sec);for(let i=0;i<a.length;i++)a[i]=Math.sin(i*.05)*(.3+.3*Math.sin(i/9000))*(i%22050<4000?1:.4);return {length:a.length,sampleRate:44100,numberOfChannels:1,getChannelData:()=>a}};
globalThis.OfflineAudioContext=class{async decodeAudioData(){return buffer(45)}};globalThis.AudioContext=class{constructor(){this.state='suspended'}get currentTime(){return ride.clock||0}resume(){}createGain(){return{gain:{},connect(){}}}createBufferSource(){return{connect(){},start(){},stop(){},disconnect(){},playbackRate:{}}}};
ride.device={draws:0,width:1280,height:960,bind(){},present(){},base:'',back:{w:1280,h:960},now:{w:1280,h:960},lights:new Set(),state:{},stages:[],clear(){},target:(w,h)=>({w,h}),view:M.identity(),proj:M.projection(.4,4000,1)};install(rt,{files:ride.files});installDrawing(rt,ride.device);ride.bass=installBass(rt);ride.input=installInput(rt);ride.drive=installFiles(rt);
for(const f of fs.readdirSync(D))if(f.endsWith('.json')){const j=JSON.parse(fs.readFileSync(D+f)),b='web/assets/'+f.replace('.json','.bin');if(j.bin&&fs.existsSync(b)){const q=fs.readFileSync(b);j.data=q.buffer.slice(q.byteOffset,q.byteOffset+q.length)}rt.add(j)}
rt.lang=JSON.parse(fs.readFileSync('web/assets/lang_en.json'));rt.langFiles=new Map(JSON.parse(fs.readFileSync('web/assets/lang/files.json')).map(f=>[f.toLowerCase(),f]));ride.loadBests();ride.loadSaves();
const V=(p,i)=>ride.node(p==='StartGroup'?p:p+'.cgr',i);V('StartGroup',7153).v=0;V('StartGroup',3226).v=0;rt.setStr(V('StartGroup',4665),INSTALL);
for(const [p,z] of JSON.parse(fs.readFileSync('web/assets/music.json')))ride.drive.add(p,z,async()=>new ArrayBuffer(16));
ride.bass.add('laddermusic\\Circuit_Breakdown.ogg',buffer(5));ride.bass.add('laddermusic\\Circuit_Breakdown_alternate_loop.ogg',buffer(5));
const frames=async(n,until=()=>false)=>{for(let i=0;i<n&&!until();i++){ride.clock=(ride.clock||0)+1/30;ride.step(1/30,false);if(ride.reading)await ride.reading}};
const say=(t)=>console.log(t,'| state',ride.state,'| files',V('FileBrowser',169).v,'folders',V('FileBrowser',168).v,'path',rt.str(V('FileBrowser',22)),'| tab',V('SongSelector',7).v,'| list',JSON.stringify(rt.str(V('FileBrowser',1095)).slice(0,120)),'| music',ride.bass.mode,ride.bass.playing);
const log=console.error;console.error=(...a)=>log(...a.map(x=>x?.stack||x));
try{await frames(30);say('start');
  V('StartGroup',855).v=3;await frames(30);say('songs');
  V('SongSelector',7).v=1;await frames(30);say('my files');
  ride.onError=(e,n)=>console.log('ERROR',n,e.stack);ride.addSongs([{name:'Test Song.mp3',size:999,arrayBuffer:async()=>new ArrayBuffer(64)}]);await frames(20);say('added');
  rt.setStr(V('FileBrowser',561),'Test Song.mp3');V('FileBrowser',723).v=0;rt.nextFrame(0,0);rt.call(V('SongSelector',616));say('picked');
  await frames(3000,()=>ride.state===5||V('StartGroup',2010).v>=99);say('loading');console.log('stage',V('StartGroup',2010).v,ride.name);await frames(200,()=>ride.state===5);say('ready')}catch(e){console.log(e.stack)}
console.log('missing',[...rt.missing.keys()].join(', '));
