// Tutorial videos: the game's MediaTexture parts on a browser video element. The files are MP4 copies of its WMV videos.
export function installVideo(rt,{url,volume=()=>1}){
  const P=rt.plugins,film=n=>rt.r(n.kids[0]);
  // 0 playing, 1 paused, 2 stopped, ended or no file.
  const status=m=>{const v=m?.video;return !v||v.error||v.ended||m.stopped?2:v.paused?1:0};
  const drop=m=>{if(m.video){m.video.pause();m.video.removeAttribute('src');m.video.load();m.video=null}m.stopped=true};
  const play=m=>{const v=m.video;if(!v)return;m.stopped=false;v.volume=volume();v.play().catch(e=>{if(m.video===v&&e.name!=='AbortError')m.stopped=true})};
  const run={
    'Play Media From File':(m,n)=>{drop(m);const v=m.video=document.createElement('video');v.preload='auto';v.playsInline=true;v.src=url(rt.str(n.kids[1]).split('\\').pop().replace(/\.wmv$/i,'.mp4'));play(m)},
    Play:play,Pause:m=>m.video?.pause(),
    Stop:m=>{if(m.video){m.stopped=true;m.video.pause();if(m.video.readyState)m.video.currentTime=0}}};
  // The export keeps the kind of command in the name of the channel.
  P['MediaTexture Command']={call(rt,n){const m=film(n),f=run[n.name.replace(/ \(.*$/,'')];if(!f)return rt.miss(n,n.name);if(m)f(m,n)}};
  P['MediaTexture Info Value']={call(){},num:(rt,n)=>status(film(n))};
  P['MediaTexture']={call(){}};
  // The picture now showing, as a texture.
  rt.film=n=>{const v=n.video;if(v?.readyState>=2&&v.currentTime!==n.shown){n.shown=v.currentTime;n.made=rt.gfx.canvasTexture(v,n.made)}return n.made||rt.gfx.white}}
