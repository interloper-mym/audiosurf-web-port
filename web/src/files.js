// Files for the original song menu. The browser cannot show the real disk, so the game sees a small virtual one:
// the songs that the user has added, and the music that came with the game.
export const INSTALL='C:\\Audiosurf\\',MUSIC='C:\\Music',HOME={'my music':MUSIC,desktop:'C:\\Desktop',personal:'C:\\Documents'};
// The game lists the first seven. The others are formats that browsers can read too.
const KNOWN=['mp3','ogg','flac','wav','m4a','wma','m3u'],MORE=['aac','mp4','m4b','oga','opus','webm','weba','mka'];
export const TYPES=new RegExp(`\\.(${[...KNOWN,...MORE].filter(e=>e!=='m3u').join('|')})$`,'i'),LISTED=','+MORE.join(',');
// The game writes some paths with double backslashes, some relative to its own folder.
export const plain=p=>{let s=p.replace(/[\\/]+/g,'\\').replace(/\\$/,'');if(!/^[a-z]:/i.test(s))s=INSTALL+s;return s};
const key=p=>plain(p).toLowerCase();
// Files from online folders can come without an extension. The type then tells what they are, and the game needs an extension to list them.
const KINDS={'audio/mpeg':'mp3','audio/mp3':'mp3','audio/ogg':'ogg','audio/flac':'flac','audio/x-flac':'flac','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/x-ms-wma':'wma','audio/webm':'weba','audio/opus':'opus'};
export const songName=f=>{const n=f.webkitRelativePath||f.name,k=KINDS[(f.type||'').split(';')[0].toLowerCase()];return TYPES.test(n)?n:k?`${n}.${k}`:null};
export class Drive{
  constructor(){this.files=new Map();this.texts=new Map();for(const f of Object.values(HOME))this.folder(f)}
  // get: returns the bytes of the file, now or later.
  add(path,size,get){this.files.set(key(path),{path:plain(path),size,get})}
  // Two songs from different folders can have the same name: the second gets a number, unless it is the same file again.
  free(path,size){let p=path;for(let i=2;this.files.has(key(p))&&this.files.get(key(p)).size!==size;i++)p=path.replace(/(\.[^.\\]*)?$/,` (${i})$1`);return p}
  addText(path,text){this.texts.set(key(path),text)}
  folder(path){this.files.set(key(path),{path:plain(path),folder:true})}
  file(path){const f=this.files.get(key(path));return f&&!f.folder?f:null}
  list(folder){
    const at=key(folder)+'\\',folders=new Map(),files=[];
    for(const [k,f] of this.files){if(!k.startsWith(at))continue;const rest=f.path.slice(at.length),cut=rest.indexOf('\\');if(cut<0&&!f.folder)files.push(rest);else{const n=cut<0?rest:rest.slice(0,cut);folders.set(n.toLowerCase(),n)}}
    const sort=l=>l.sort((a,b)=>{a=a.toLowerCase();b=b.toLowerCase();return a<b?-1:a>b?1:0});return {folders:sort([...folders.values()]),files:sort(files)}}
}
export function installFiles(rt,drive=new Drive()){
  rt.drive=drive;const P=rt.plugins;
  // Children: path with *, on folder, folder index (out), folder name (out), on file, file index (out), file name (out), file types.
  P['FolderExploder']={call(rt,n){
    const k=n.kids;if([0,1,2,3,4,5,6].some(i=>!k[i]))return;const l=drive.list(rt.str(k[0]).replace(/\*$/,'')),ends=k[7]?rt.str(k[7]).toLowerCase().split(','):[''];
    // The original skips names that start with $ or a dot.
    l.folders.filter(f=>!/^[$.]/.test(f)).forEach((f,i)=>{rt.setNum(k[2],i);rt.setStr(k[3],f);rt.call(k[1])});
    l.files.filter(f=>ends.some(e=>f.toLowerCase().endsWith(e))).forEach((f,i)=>{rt.setNum(k[5],i);rt.setStr(k[6],f);rt.call(k[4])})}};
  // Text files: the player's version, else the one that came with the game.
  const FILE='audiosurf.full.file.',text=p=>rt.store?.getItem(FILE+key(p))??drive.texts.get(key(p));
  // Children: path, size (out), age test (out). 0 bytes and -1 when there is no such file.
  P['GetFileAttributes']={call(rt,n){const k=n.kids;if(!k[0])return;const p=rt.str(k[0]),t=text(p),size=t?.length??drive.file(p)?.size;if(k[1])rt.setNum(k[1],size||0);if(k[2])rt.setNum(k[2],size===undefined?-1:0)}};
  // Children: path, text, write? A missing file leaves the text as it is. Only the game's own options file is ever written.
  P['ReadFileUnicode']={call(rt,n){
    const k=n.kids;if(!k[0]||!k[1])return;const name=FILE+key(rt.str(k[0]));
    if(k[2]&&rt.num(k[2])>0){try{rt.store?.setItem(name,rt.str(k[1]))}catch(e){console.error('Could not save the options',e)}return}
    const s=text(rt.str(k[0]));if(typeof s==='string')rt.setStr(k[1],s)}};
  // The game asks Windows for the music, document and desktop folders. Everything else is absent; nothing is written.
  P['RegistryDo']={call(rt,n){const k=n.kids;if(!k[0]||!k[3]||!k[4]||rt.num(k[0])>0)return;const v=/Shell Folders$/.test(rt.str(k[2]))&&HOME[rt.str(k[3]).toLowerCase()];if(v)rt.setStr(k[4],v)}};
  // No drive letters: the folders above hold everything.
  P['GetLogicalDrives']={call(){}};P['Win32 DirectoryCommand']={call(){}};
  // The page shows the browser's own file chooser. Its result arrives later through the drive.
  P['FileDialog']={call(rt,n){if(rt.due(n))rt.pickFiles?.()},str:()=>'',num:()=>0};
  // A table cell that holds a text channel.
  P['Array Channel']={str:(rt,n)=>{const v=rt.col(n)?.rows[rt.row(n)];return typeof v==='string'?v:''},setStr:(rt,n,s)=>{const c=rt.col(n);if(c)rt.put(c,rt.row(n),s,'')},call(){}};
  return drive}
