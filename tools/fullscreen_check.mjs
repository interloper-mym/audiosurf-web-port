// Real-page check of fullscreen, the mouse and the tutorial message, in a separate muted Edge with an empty profile.
// usage: node tools/fullscreen_check.mjs [PICTURE_FOLDER] [PAGE_ADDRESS]   (without an address it needs the server on port 8932)
// Headless Edge refuses fullscreen and mouse capture on every page, so the full check replaces these two browser functions.
import {spawn} from 'node:child_process';import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const out=process.argv[2],dir=mkdtempSync(join(tmpdir(),'audiosurf-fs-')),sleep=t=>new Promise(r=>setTimeout(r,t));
const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--mute-audio','--no-first-run','--window-size=1920,1080','--remote-debugging-port=0',`--user-data-dir=${dir}`,'--use-angle=d3d11','about:blank'],{stdio:'ignore'});
let fails=0;const ok=(name,yes,info='')=>{if(!yes)fails++;console.log(yes?'ok  ':'FAIL',name,info)};
try{
  let port;for(let i=0;i<100&&!port;i++){await sleep(100);try{port=readFileSync(join(dir,'DevToolsActivePort'),'utf8').split('\n')[0]}catch{}}
  const tab=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json(),ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const wait=new Map();ws.onclose=e=>{for(const f of wait.values())f({error:{message:'the browser connection closed '+e.code}});wait.clear()};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)(m);wait.delete(m.id)}};
  const send=(method,params={})=>new Promise((r,x)=>{wait.set(++id,m=>m.error?x(Error(method+': '+m.error.message)):r(m.result));ws.send(JSON.stringify({id,method,params}))});
  const js=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
  const pic=async n=>{if(out)writeFileSync(join(out,n+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
  const until=async(e,ms=15000)=>{for(const t=Date.now();Date.now()-t<ms;await sleep(100))if(await js('return '+e))return true;return false};
  // A real click at a fraction of the game picture.
  const mouse=async(type,x,y,more={})=>{const r=await js(`const r=document.getElementById('view').getBoundingClientRect();return [r.x,r.y,r.width,r.height]`);await send('Input.dispatchMouseEvent',{type,x:r[0]+x*r[2],y:r[1]+y*r[3],...more})};
  const click=async(x,y)=>{await mouse('mouseMoved',x,y);await sleep(150);await mouse('mousePressed',x,y,{button:'left',clickCount:1});await sleep(80);await mouse('mouseReleased',x,y,{button:'left',clickCount:1});await sleep(700)};
  const esc=async()=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(500)};
  const V=(p,i)=>`ride.node('${p}',${i}).v`,size=()=>js(`const c=document.getElementById('view'),r=c.getBoundingClientRect();return {full:!!document.fullscreenElement,canvas:[c.width,c.height],shown:[r.width,r.height],page:[innerWidth,innerHeight],lock:document.pointerLockElement===c,error:ride.device.gl.getError(),errors:ride.device.errors,missing:[...ride.rt.missing.keys()],tip:document.getElementById('tip').hidden?'':document.getElementById('tip').textContent}`);
  const STAND_INS=`let full=null,lock=null;const later=(t,f)=>new Promise(r=>setTimeout(()=>{f();document.dispatchEvent(new Event(t));r()},30));
    Object.defineProperty(document,'fullscreenElement',{get:()=>full});Object.defineProperty(document,'pointerLockElement',{get:()=>lock});
    const css=on=>{const s=document.querySelector('style');s.textContent=s.textContent.replaceAll(':fullscreen','.full');document.documentElement.classList.toggle('full',on)};
    Element.prototype.requestFullscreen=function(){return navigator.userActivation.isActive?later('fullscreenchange',()=>{full=this;css(true)}):Promise.reject(TypeError('no click'))};
    document.exitFullscreen=()=>later('fullscreenchange',()=>{full=null;css(false)});
    Element.prototype.requestPointerLock=function(){return navigator.userActivation.isActive?later('pointerlockchange',()=>{lock=this}):Promise.reject(Error('no click'))};
    document.exitPointerLock=()=>{later('pointerlockchange',()=>{lock=null})}`;
  await send('Page.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:STAND_INS});await send('Page.navigate',{url:process.argv[3]||'http://localhost:8932/'});await sleep(500);
  ok('page loads',await until(`document.getElementById('cover')?.hidden`,30000));await sleep(800);await pic('1-window');const mark=()=>js(`const p=document.getElementById('port'),i=p.querySelector('img');return !p.hidden&&i.naturalWidth>0&&/30 December 2026/.test(p.textContent)`);ok('the port notice shows on the opening screen',await mark());
  await click(.93,.024);let s=await size();ok('Fullscreen button fills the screen with its own pixels',s.full&&s.canvas.join()===s.page.join()&&s.shown.join()===s.page.join()&&!s.error,JSON.stringify(s));await pic('2-full-menu');
  await click(.03,.024);await sleep(500);ok('mouse meets the buttons in fullscreen: Back opens the title screen',await js('return ride.state')===0);await pic('3-full-title');
  await click(.5,.607);ok('Credits open in fullscreen',await js('return '+V('MainMenu.cgr',4774))===1);await pic('4-full-credits');
  await click(.957,.016);s=await size();ok('the restore button returns to the window',!s.full&&s.canvas.join()==='1280,960'&&!s.error,JSON.stringify(s));
  await click(.93,.024);await click(.932,.016);ok('the minimise button leaves fullscreen',!(await size()).full);
  await click(.93,.024);ok('fullscreen again',(await size()).full);await click(.03,.024);await click(.5,.555);await click(.293,.024);await click(.5,.32);await sleep(1500);await pic('5-full-video');ok('pictures and videos load',await js('return !ride.device.errors.length'),JSON.stringify(await js('return [ride.device.errors,window.absent||[]]')));
  await click(.637,.947);await click(.5,.834);ok('Play Part 2 opens the song menu',await js('return ride.state')===3);
  await click(.236,.374);await click(.194,.449);await click(.194,.399);ok('song is ready',await until(`ride.state===4&&${V('StartGroup',2010)}>=36`,40000));await sleep(1500);await pic('6-full-loading');
  await click(.499,.939);ok('ride holds the mouse',await until('document.pointerLockElement',4000));
  ok('welcome message stops the ride and frees the mouse',await until('ride.halted&&!document.pointerLockElement',15000));await sleep(600);await pic('7-full-message');
  s=await size();ok('still fullscreen, page not paused',s.full&&!s.error&&s.tip==='',JSON.stringify(s));
  await click(.722,.753);ok('OK resumes the ride with the mouse held',!(await js('return ride.halted'))&&await until('document.pointerLockElement',3000));const t=await js('return ride.time');await sleep(2500);ok('music goes on',await js('return ride.time')>t+1);await pic('8-full-ride');ok('no port notice in a ride',!(await mark()));
  await esc();s=await size();const t1=await js('return ride.time');await sleep(700);ok('Esc opens the pause screen and frees the mouse',await js('return ride.halted&&ride.time')===t1&&!s.lock&&s.tip==='',`fullscreen ${s.full}`);await pic('10-full-pause');
  await esc();ok('Esc closes it',!(await js('return ride.halted')));await sleep(700);await esc();await click(.499,.14);ok('Resume holds the mouse again',!(await js('return ride.halted'))&&await until('document.pointerLockElement',3000));
  await js('document.exitPointerLock()');await sleep(500);s=await size();ok('losing the mouse opens the pause screen',await js('return ride.halted')&&!s.lock);await click(.499,.14);
  await js(`dispatchEvent(new Event('blur'))`);await sleep(400);ok('switching away opens the pause screen',await js('return ride.halted&&!ride.bass.playing'));
  await js(`if(document.fullscreenElement)await document.exitFullscreen()`);await sleep(700);s=await size();ok('leaving fullscreen in a ride restores the window size',s.canvas.join()==='1280,960'&&!s.error,JSON.stringify(s));await pic('9-window-ride');
  await click(.498,.236);ok('Restart starts the ride again',await until('ride.state===5&&!ride.halted&&ride.time<2',30000));await sleep(1500);if(!await js('return ride.halted'))await js('ride.openPause()');await sleep(300);
  await js(`document.getElementById('other').click()`);await until('ride.state===3');await click(.03,.024);await click(.03,.024);await click(.5,.655);ok('Exit closes the game',await js(`return !document.getElementById('cover').hidden&&document.getElementById('msg').textContent`).then(v=>/closed/.test(v),()=>true));
  await send('Browser.close').catch(()=>{});
}catch(e){fails++;console.log('FAIL',e.stack)}finally{await sleep(500);edge.kill();await sleep(500);try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300})}catch{}}
console.log('failures='+fails);process.exit(fails?1:0);
