// Replacements for the game's compiled channel plugins.
import {load} from './lua.js';
import * as tagtracker from './tagtracker.js';
export function wrap(rt,n){return n&&{node:n,GetValue:()=>rt.num(n),SetValue:v=>rt.setNum(n,Number(v)||0),GetText:()=>rt.str(n),SetText:s=>rt.setStr(n,String(s)),CallChannel:()=>rt.call(n)}}
// LoadTextureDQ replaces a button picture with the one from the language folder. It keeps the built-in picture when there is no such file.
const picture=rt=>(file,t)=>{const f=String(file).split('\\').pop(),l=rt.langFiles?.get(f.toLowerCase());if(l&&t?.node)t.node.p.tex='../lang/'+l};
const script=(rt,n)=>n.lua||=load(n.p.lua,{channel:{GetChild:i=>wrap(rt,rt.r(n.kids[i]))},q:{LoadTextureDQ:picture(rt)}});
export function install(rt,{files=new Map()}={}){
  rt.files=files;
  // A lookup table from text to number. A missing text gives 0; an empty one keeps the last result.
  rt.plugins['AssociativeArray_Value']={call(rt,n){this.num(rt,n)},num:(rt,n)=>{const s=n.kids[0]?rt.str(n.kids[0]):'';if(s)n.v=n.map?.get(s)??0;return n.v},
    setNum:(rt,n,v)=>{const s=n.kids[0]?rt.str(n.kids[0]):'';if(s){(n.map||=new Map()).set(s,v);n.v=v}}};
  rt.plugins['AssociativeArray_Value_Clear']={call:(rt,n)=>{rt.r(n.kids[0])?.map?.clear()}};
  rt.plugins['WriteError']={call:(rt,n)=>{(rt.log||=[]).push(n.kids[0]?rt.str(n.kids[0]):'')}};
  rt.plugins['FetchUnixTime']={str:()=>String(Math.floor(Date.now()/1000))}; // seconds since 1970
  rt.plugins['Unicode_Merge']={str:(rt,n)=>{if(rt.due(n))n.text=n.kids.map(c=>c?rt.str(c):'').join('');return n.text}};
  rt.plugins['SetText_Unicode']={call:(rt,n)=>{if(n.kids[0]&&n.kids[1])rt.setStr(n.kids[1],rt.str(n.kids[0]))}};
  // The original writes the whole channel group back to its file. The page decides what to keep.
  rt.plugins['GroupSelfSave']={call:(rt,n)=>{rt.save?.(n.g)}};
  // Online, Steam and window-message parts stay off: nothing leaves this computer.
  for(const t of ['Win32 ShowMouseCursor','Remove Group','HTTP_Fetch','HTTP_Fetch_Unicode','SteamUserData','SteamStatData','SendWM_COPYDATA','Crypt','XML_SetRootNode','XML_SetChildNode','XML_NodeText','XML_NumChildNodes'])rt.plugins[t]={call(){},num:()=>0,str:()=>''};
  // Children: width, height, fullscreen or window. The picture keeps its size: the page scales it.
  rt.plugins['GoFullScreen']={call:(rt,n)=>{rt.setFullscreen?.(n.kids[2]?rt.num(n.kids[2])>=.5:true)}};
  // The page holds the mouse during a ride, so there is no window border to keep it in.
  rt.plugins['ClipCursorToWindow']={call(){}};
  // A page cannot move or resize its window. For the game's Minimise button it leaves fullscreen.
  rt.plugins['Win32 SetWindow']={call:(rt,n)=>{if(n.p.SWMI)rt.setFullscreen?.(false)}};
  rt.plugins['Texter_Unicode_Command']={call(){}}; // makes the fonts again after a change of the display mode
  // Operation 1 closes the program. The others, a wait and moving the mouse pointer, are not possible on a page.
  rt.plugins['System Command']={call:(rt,n)=>{if(n.p.SCOT===1)rt.quit?.();else rt.miss(n,'op'+n.p.SCOT)}};
  rt.plugins['NotInEditor']={call(){},num:()=>1};
  rt.lang={};rt.plugins['LanguagePack']={call(){}};
  rt.plugins['LanguagePack_Translate']={str:(rt,n)=>{const s=n.kids[0]&&n.kids[1]?rt.str(n.kids[1]):'';return s?rt.lang[s]??s:'LangPack Error'}};
  rt.plugins['tagtracker']={call:tagtracker.call};
  rt.plugins['Lua Script']={call:(rt,n)=>{script(rt,n).CallChannel?.()},num:(rt,n)=>Number(script(rt,n).GetValue?.()??0),str:(rt,n)=>String(script(rt,n).GetText?.()??'')};
  // Loads or saves the cached song analysis (.ash): one 32-bit float per sample.
  // Children: path, load?, sample count, sample index, sample array, max intensity, id of max.
  rt.plugins['HighwayFileDo']={call:(rt,n)=>{
    const k=n.kids,path=rt.str(k[0]);
    if(rt.num(k[1])===0){const c=Math.trunc(rt.num(k[2])),o=new Float32Array(c);for(let i=0;i<c;i++){rt.setNum(k[3],i);o[i]=rt.num(k[4])}files.set(path,o);return}
    const d=files.get(path);if(!d)return;
    let max=0,id=0;
    for(let i=0;i<d.length;i++){rt.setNum(k[3],i);rt.setNum(k[4],d[i]);if(i>5&&i<d.length-5&&d[i]>max){max=d[i];id=i}}
    rt.setNum(k[2],d.length);rt.setNum(k[5],max);rt.setNum(k[6],id)}};
}
