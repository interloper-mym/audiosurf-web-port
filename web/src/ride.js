// Loads the original graphs, builds the track for a song, and runs the original player, camera and render graphs each frame.
import {Runtime} from './runtime.js';import {installVideo} from './video.js';import {install} from './plugins.js';import {installDrawing} from './draw.js';import {Device} from './device.js';import {installBass,decode,readTags} from './bass.js';import {installInput} from './input.js';import {installFiles,plain,INSTALL,MUSIC,LISTED,songName} from './files.js';
const SAMPLES=43.06640625; // analysis samples per second
// Start-of-song resets, in the order of the original Do_Gameplay (StartGroup #19). Menus, replays and online parts are left out.
const RESET=[['StartGroup',5654],['StatCollector',345],['TutorialOverlord',1389],['XX_Camera',182],['PlayerLevel',2],['StartGroup',382],['StartGroup',397],['MileMarkers',9],['Rocket',58],['Puzzle',781],['CollectionGates',37],['TrafficCommander',53],['XX_gui',2911],['RenderCommon',3291],['StartGroup',4263],['SpecialP_Overlord',183],['QuestionBoxOverlord',122],['CombatOverlord',196],['StartGroup',4317],['EraserEffect',46],['MoneyFloaterCommander',208],['GrenadeManager',44],['XX_gui',4294],['XX_Sounds',191],['StatCollector',1156],['Player',971],['SpecialPurpose',12]];
// Every frame, in the order of StartGroup #2771.
const BEFORE=[['StartGroup',5654],['Player',318],['XX_Timer',0],['Player',449],['HintBrackets',0],['StatCollector',0]]; // white or black background, mouse, timer, steering
const RIDE=[['PlayerLevel',1],['Highway',406],['Player',0],['IrrelevanceTest',1],['TrafficCommander',0],['Puzzle',0],['SpecialPurpose',1],['GrenadeManager',2]];
const EFFECTS=[['StartGroup',359],['StartGroup',3584],['LaserShot',1],['TrafficHusks',23],['XX_Camera',527],['HitCrosses',1],['MatchBlurs',1]];
// Tutorial messages, bonuses, messages about a character's power, question blocks.
const LAST=[['TutorialOverlord',1],['CombatOverlord',1],['SpecialP_Overlord',1],['QuestionBoxOverlord',1],['StartGroup',4291],['StartGroup',5620]];
// Personal bests: the original keeps them in a table inside the LocalScores group and saves that group to disk.
const BESTS='audiosurf.personalBests',SAVES='audiosurf.full.saved.',MENU=2,SONGS=3,LOADING=4,RIDING=5,RESULTS=6;
// Other groups that the original saves the same way: the player's progress and choices, and the list of recent songs.
const KEEP=['SavedConstants.cgr','QuickPicks.cgr'];
const MENU_MUSIC=['Circuit_Breakdown.ogg','Circuit_Breakdown_alternate_loop.ogg'];
// A page inside a preview, such as the one on the Dropbox website, may not store anything.
const storage=()=>{try{return globalThis.localStorage}catch(e){console.error('Nothing can be saved here',e);return null}};
export class Ride{
  constructor(canvas,{root='./',samples,store=storage()}={}){this.root=root;this.store=store;this.canvas=canvas;this.device=new Device(canvas,{base:root+'assets/',samples});this.files=new Map();this.rt=new Runtime();install(this.rt,{files:this.files});installDrawing(this.rt,this.device);this.bass=installBass(this.rt);this.input=installInput(this.rt);this.drive=installFiles(this.rt);installVideo(this.rt,{url:f=>{const u=`${root}assets/video/${f}`;return globalThis.packedURL?.(u)??u},volume:()=>this.bass.master});this.time=0}
  node(pool,id){return this.rt.r(this.rt.pools.get(pool.toLowerCase()).nodes.get(id))}
  async load(progress=()=>{}){
    this.rt.store=this.store;
    const get=async(u,kind)=>{const r=await fetch(this.root+u);if(!r.ok)throw Error(`${u}: HTTP ${r.status}`);return r[kind]()};
    const names=(await get('data/groups.txt','text')).trim().split('\n').map(s=>s.trim());let done=0;
    const all=await Promise.all(names.map(async f=>{const e=encodeURIComponent(f),j=await get(`data/${e}.json`,'json');if(j.bin)j.data=await get(`assets/${e}.bin`,'arrayBuffer');progress(++done/names.length);return j}));
    for(const j of all)this.rt.add(j);
    this.rt.lang=await get('assets/lang_en.json','json');
    this.rt.langFiles=new Map((await get('assets/lang/files.json','json')).map(f=>[f.toLowerCase(),f]));
    this.bass.load=async p=>{const r=await fetch(this.root+'assets/'+p.split('\\').map(encodeURIComponent).join('/'));return r.ok?r.arrayBuffer():null}; // the game asks for a few files that it does not have
    this.loadBests();this.node('SavedConstants.cgr',19).v=2;this.loadSaves(); // full detail, unless the player chose otherwise
    const S=i=>this.node('StartGroup',i);S(6259).kids=[];S(6259).v=0;S(3226).v=0; // no online scoreboard, no login: the game's own offline mode
    this.rt.setStr(S(4665),INSTALL);{const n=this.node('FileBrowser.cgr',1295);this.rt.setStr(n,this.rt.str(n)+LISTED)} // file types in the song menu
    this.drive.addText(INSTALL+'options.ini',await get('assets/options.ini','text'));
    for(const [path,size] of await get('assets/music.json','json')){const u=this.root+'assets/'+path.split('\\').map(encodeURIComponent).join('/');this.drive.add(path,size,async()=>{const r=await fetch(u);if(!r.ok)throw Error(`${path}: HTTP ${r.status}`);return r.arrayBuffer()})}
    await Promise.all(MENU_MUSIC.map(async f=>{const p='laddermusic\\'+f;this.bass.add(p,await decode(await this.drive.file(p).get()))}));
    this.rt.nextFrame(0,0);this.rt.call(this.node('XX_Sounds.cgr',110))}                 // load the chosen sound scheme
  get bests(){return [...this.rt.tables.get(this.node('LocalScores.cgr',1).p.guid).cols.values()]}
  loadBests(){
    try{const s=JSON.parse(this.store?.getItem(BESTS)||'null');if(s)for(const c of this.bests)if(Array.isArray(s[c.name]))c.rows=s[c.name]}catch(e){console.error('Could not read the saved personal bests',e)}
    this.rt.save=g=>{const own=KEEP.find(k=>k.toLowerCase()===g.pool.toLowerCase());if(own)return this.put(SAVES+own,this.snapshot(own));if(g.pool.toLowerCase()!=='localscores.cgr')return;
      this.put(BESTS,Object.fromEntries(this.bests.map(c=>[c.name,c.rows])))}}
  put(name,data){try{this.store?.setItem(name,JSON.stringify(data))}catch(e){console.error(`Could not save ${name}`,e)}}
  // The parts of a group that can change: plain values, plain texts and tables.
  parts(group){
    const l=[...this.rt.pools.get(group.toLowerCase()).nodes.values()].filter(n=>!n.x&&n.ci===undefined);
    return {values:l.filter(n=>n.type==='Value'&&!n.kids[0]),texts:l.filter(n=>n.type==='Text'),tables:l.filter(n=>n.type==='Array Table').map(n=>[n.id,this.rt.tables.get(n.p.guid)])}}
  snapshot(group){const p=this.parts(group);return {v:Object.fromEntries(p.values.map(n=>[n.id,n.v])),s:Object.fromEntries(p.texts.map(n=>[n.id,n.text])),t:Object.fromEntries(p.tables.map(([i,t])=>[i,Object.fromEntries([...t.cols].map(([g,c])=>[g,c.rows]))]))}}
  loadSaves(){for(const group of KEEP)try{
    const d=JSON.parse(this.store?.getItem(SAVES+group)||'null'),p=this.parts(group);if(!d)continue;
    for(const n of p.values)if(Number.isFinite(d.v?.[n.id]))n.v=d.v[n.id];for(const n of p.texts)if(typeof d.s?.[n.id]==='string')n.text=d.s[n.id];
    for(const [i,t] of p.tables)for(const [g,c] of t.cols)if(Array.isArray(d.t?.[i]?.[g]))c.rows=d.t[i][g]}catch(e){console.error(`Could not read the saved ${group}`,e)}}
  // samples: one intensity value per 1/43 second, as stored by the original game (.ash).
  build(samples){
    const rt=this.rt,H=i=>this.node('Highway.cgr',i);this.song=samples;this.files.set(rt.str(H(838)),samples);
    H(931).v=0;H(850).v=1;H(901).v=0;let n=0;do{rt.nextFrame(1/60,25/60);rt.call(H(934))}while(H(931).v<8&&++n<200);
    if(H(931).v<8)throw Error(`The track did not finish: state ${H(931).v}`);
    this.length=samples.length/SAMPLES;this.rings=H(65).v;for(const i of [5,45])this.node('VisMusic.cgr',i).v=this.length} // song length and what is left of it: no player measures them here
  // Analyse a music file with the original graphs and build its track.
  async open(name,file,progress=()=>{}){
    const rt=this.rt,H=i=>this.node('Highway.cgr',i),V=i=>this.node('VisMusic.cgr',i),S=i=>this.node('StartGroup',i);
    this.bass.free();this.bass.songs.clear();this.bass.add(name,await decode(file),readTags(file));
    rt.nextFrame(1/60,25/60);rt.setStr(V(23),name);V(13).v=1;
    rt.setStr(this.node('FileBrowser.cgr',561),name); // the key of the personal best
    // The file browser is not ported: give the original player the chosen song as a full path.
    this.node('FileBrowser.cgr',723).v=1;rt.setStr(this.node('FileBrowser.cgr',720),name);
    rt.call(S(1996));                                // Do_SongFile: open for analysis and read the length
    rt.call(H(327));                                 // Do_InitHighwayBuilder
    H(850).v=0;H(901).v=0;let n=0,shown=performance.now();
    while(H(931).v<8&&++n<400){rt.nextFrame(1/60,25/60);rt.call(H(934));
      if(performance.now()-shown>50){progress(H(318).v/H(319).v);await new Promise(r=>setTimeout(r));shown=performance.now()}}
    if(H(931).v<8)throw Error(`The track did not finish: state ${H(931).v}`);
    rt.nextFrame(0,0);rt.call(V(265));               // Do_FindSongName: artist and title from the file's tags
    this.song=this.files.get(rt.str(H(838)));this.length=this.bass.song.length;this.rings=H(65).v;this.sound=true}
  start({minimal=false}={}){
    const rt=this.rt,N=(p,i)=>this.node(p,i);
    N('XX_gui.cgr',12047).v=minimal?1:0;
    N('StartGroup',855).v=N('StartGroup',352).v;      // StartupState = State_Gameplay
    rt.nextFrame(0,0);
    rt.call(N('Player.cgr',600));                    // Do_ResetPlayerRingPosition
    for(const [p,i] of RESET)rt.call(N(p+(p==='StartGroup'?'':'.cgr'),i));
    rt.call(N('MedalRequirements.cgr',220));          // points for bronze, silver and gold, from the number of blocks
    rt.call(N('StartGroup',5847));                   // look up the personal best of this song
    for(const i of [2889,6324,983])N('StartGroup',i).done=false; // the results screen starts afresh
    N('XX_gui.cgr',104).done=false;                  // Do_ResetGUI runs again in the first frame
    rt.call(N('Render_IndustrialTunnel.cgr',6632));  // Do_ForceUpdateAllExtrudedShapes
    // The original starts the song after its opening shot of the track (Do_LoadCounter, Do_MusicPlayCounter).
    this.time=0;rt.nextFrame(0,0);rt.call(N('StartGroup',3295));if(!this.sound){N('StartGroup',3294).v=1;N('XX_Camera.cgr',561).v=-1}}
  get state(){return this.node('StartGroup',855).v}
  // The game itself has stopped the ride to show a message, and waits for a click.
  get halted(){return this.state===RIDING&&this.node('XX_PauseScreen.cgr',28).v>0}
  get finished(){return this.state===RESULTS}
  get waiting(){return !!this.sound&&!this.node('StartGroup',3294).v}
  // Open the pause screen of the game, as the original does when the player switches to another window (XX_PauseScreen #720).
  openPause(){if(this.state!==RIDING||this.halted)return;this.rt.nextFrame(0,0);this.rt.call(this.node('XX_PauseScreen.cgr',631))}
  // The original loses its render targets when the screen size changes, and then draws the road and the minimap again.
  resize(w,h){
    const d=this.device,rt=this.rt;if(w===d.width&&h===d.height)return;d.resize(w,h);d.stages=[];
    for(const g of rt.pools.values())for(const n of g.nodes.values())if(n.rt){d.drop(n.rt);n.rt=null}d.bind(d.back);
    rt.nextFrame(0,0);rt.call(this.node('Render_IndustrialTunnel.cgr',6632));if(this.state===RIDING)rt.call(this.node('XX_gui.cgr',5438))}
  get ring(){return this.node('Player.cgr',574).v+this.node('Player.cgr',571).v}
  // Jump to a song position: the track stores the song time of every ring.
  seek(t){
    const col=this.rt.col(this.node('Highway.cgr',320)).rows;let i=col.findIndex(v=>v>=t);if(i<0||i>this.rings-3)i=this.rings-3;if(i<4)i=4;
    if(t>0)this.node('XX_Camera.cgr',561).v=-1; // skip the opening shot of the whole track
    if(this.waiting){this.rt.nextFrame(0,0);this.rt.call(this.node('StartGroup',3305))}
    this.time=t;if(this.sound)this.bass.seek(t);this.node('Player.cgr',574).v=i;this.node('Player.cgr',571).v=0;this.rt.call(this.node('Render_IndustrialTunnel.cgr',6632));this.traffic(i)}
  // Place the blocks again so that the first one is ahead of the given ring.
  traffic(ring){
    const rt=this.rt,T=i=>this.node('TrafficCommander.cgr',i),all=rt.col(this.node('StatCollector.cgr',57)).rows;let first=all.findIndex(v=>v[1]>ring);if(first<0)first=all.length;
    rt.nextFrame(0,0);rt.call(T(53));rt.nextFrame(0,0);T(1297).v=first;rt.call(T(208))}
  step(dt,draw=true){
    const rt=this.rt,N=(p,i)=>this.node(p,i),run=l=>{for(const [p,i] of l)rt.call(N(p+(p==='StartGroup'?'':'.cgr'),i))},d=this.device;d.draws=d.triangles=0;this.time+=dt;
    rt.nextFrame(dt,dt*25);this.input.frame();
    if(this.state!==N('StartGroup',352).v)return this.menus(draw);
    run(BEFORE);
    if(this.sound){rt.call(N('StartGroup',3298));this.time=this.waiting?0:N('VisMusic.cgr',149).v} // spectrum and time of the playing song
    else{const s=this.song[Math.min(this.song.length-1,Math.trunc(this.time*SAMPLES))]||0;for(const i of [11,305])N('VisMusic.cgr',i).v=s;N('VisMusic.cgr',149).v=this.time}
    run(RIDE);
    d.bind(d.back);run(EFFECTS);if(draw)rt.call(N('RenderCommon.cgr',17));
    d.stages=[];if(draw)rt.call(N('Render_IndustrialTunnel.cgr',1));d.skip=!draw;rt.call(N('StartGroup',3569));rt.call(N('StartGroup',2));d.skip=false;rt.call(N('Player.cgr',302));if(this.sound)rt.call(N('StartGroup',3300));d.skip=!draw;run(LAST);rt.call(N('StartGroup',4783));if(this.halted)rt.call(N('XX_WindowStateButtons.cgr',0));rt.call(N('StartGroup',356));d.skip=false;if(draw)d.present()}
  // Every state except the ride itself, in the order of the original frame (StartGroup #39 and #1044):
  // vehicle choice, song menu, loading screen, results, and the reset between them.
  menus(draw){
    const rt=this.rt,N=(p,i)=>this.node(p,i),S=i=>N('StartGroup',i),d=this.device;
    if(this.reading||this.state===LOADING&&!S(1743).done&&this.fetchSong())return;
    d.bind(d.back);d.stages=[];d.skip=!draw;rt.call(N('Player.cgr',318));
    rt.call(S(5611));rt.call(S(4823));rt.call(N('XX_Sounds.cgr',0));rt.call(N('FadeOverlay.cgr',0));rt.call(S(4783));rt.call(N('XX_WindowStateButtons.cgr',0));rt.call(S(356));
    d.skip=false;if(draw)d.present();
    if(this.state===RIDING){
      const H=i=>N('Highway.cgr',i);this.sound=true;this.song=this.files.get(rt.str(H(838)));this.length=this.bass.song?.length??N('VisMusic.cgr',5).v;this.rings=H(65).v;this.start(this.options);this.onRide?.()}}
  // The loading screen reads the song at once, so it must be decoded before that screen starts. True while that takes place.
  fetchSong(){
    const rt=this.rt,V=i=>this.node('VisMusic.cgr',i);rt.call(V(205));const path=rt.str(V(23)),f=this.drive.file(path);this.name=plain(path).split('\\').pop();if(this.bass.has(path))return false;
    this.reading=(async()=>{
      try{if(!f)throw Error('the file is not here any more');const data=await f.get(),b=await decode(data);
        this.bass.songs.delete(this.last);this.bass.add(path,b,readTags(data));this.last=[...this.bass.songs.keys()].pop()}
      catch(e){this.node('StartGroup',855).v=SONGS;this.onError?.(e,this.name)}
      this.reading=null})();
    return true}
  // Put the user's songs in the game's My Music folder and show that folder.
  addSongs(files){
    const l=[...files].filter(songName);for(const f of l)this.drive.add(this.drive.free(`${MUSIC}\\${songName(f).replaceAll('/','\\')}`,f.size),f.size,()=>f.arrayBuffer());
    if(l.length&&[MENU,SONGS].includes(this.state))this.showMusic();return l.length}
  showMusic(){
    const rt=this.rt,F=i=>this.node('FileBrowser.cgr',i);rt.nextFrame(0,0);this.node('StartGroup',855).v=SONGS;this.node('SongSelector.cgr',7).v=1;
    rt.call(F(241)); // on its first opening the menu goes to its top level: do that now, or it would leave the folder again
    F(747).v=0;F(813).v=0;F(662).v=0;F(383).v=1;rt.setStr(F(22),MUSIC.replaceAll('\\','\\\\')+'\\\\');rt.call(F(472))}
  get emptyFolder(){const F=i=>this.node('FileBrowser.cgr',i).v;return this.state===SONGS&&F(383)>0&&!F(168)&&!F(169)&&!F(813)}
  // Leave the ride for the song menu, as the original does from its results screen.
  leave(){const S=i=>this.node('StartGroup',i);this.bass.free();S(374).v=SONGS;S(855).v=7;this.rt.nextFrame(0,0);this.rt.call(this.node('XX_gui.cgr',62))}
}
