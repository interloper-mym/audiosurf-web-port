// Text drawing: Quest3D's 3DTextFromTexture (letters cut from a font texture) and the game's Texter_Unicode_Draw (Arial on the screen).
const f32=Math.fround;
// Font record: 4 corner coordinates for each of 256 characters, then widths, heights, height offsets, letter spacing and line height.
const CORNER=[[-1,1],[1,1],[1,-1],[-1,-1]],INDEX=[0,1,3,1,2,3];
export function letters(rt,n){
  const k=n.kids,m=n.mesh||={dynamic:true,rev:0,pos:[],idx:[]};if(!k[0]||n.p.care===undefined||!n.g.bin)return m;
  const f=n.font||=new Float32Array(n.g.bin,n.p.care,0xb02);let s=rt.str(k[0]);if(n.p.up)s=s.toUpperCase();
  const gap=k[1]?f32(rt.num(k[1])):f[0xb00],line=k[2]?f32(rt.num(k[2])):f[0xb01],key=s+'\0'+gap+'\0'+line;if(m.key===key)return m;
  m.key=key;m.rev++;const b=Uint8Array.from(s,c=>c.charCodeAt(0)<256?c.charCodeAt(0):63),wide=c=>2*(f[c*8+2]-f[c*8])*10*f[0x800+c];
  // A line ends at a line feed, or before the word that would pass the wrap size.
  const size=(from,to)=>{let w=0;for(let i=from;i<to&&b[i]!==13&&b[i]!==10;i++)if(i!==to-1||b[i]!==32)w+=wide(b[i])+gap;return w};
  const word=at=>{for(let i=at;i<b.length;i++){if(b[i]===13)return Math.min(b.length,i+2);if(b[i]===10||b[i]===32)return i+1}return b.length};
  const lines=[];for(let at=0;at<b.length;){
    let to=at;
    if(!n.p.wrap){while(to<b.length&&b[to]!==10)to++;if(to<b.length)to++}
    else for(let w=0;to<b.length;){const e=word(to);w+=size(to,e);if(w>=n.p.wrap){if(to===at){to=e;while(to>at+1&&size(at,to)>=n.p.wrap)to--}break}to=e;if(b[to-1]===10)break}
    lines.push([at,to]);at=to}
  m.pos=new Float32Array(b.length*12);m.nrm=new Float32Array(b.length*12);const uv=new Float32Array(b.length*8);m.uv=[uv,uv,uv];m.idx=new Uint16Array(b.length*6);
  let y=0;for(const [at,to] of lines){
    let x=0;const left=n.p.align===1?-size(at,to)*.5:n.p.align===2?-size(at,to):0;
    for(let i=at;i<to;i++){
      const c=b[i],w=wide(c);
      if(c!==13&&c!==10&&c!==32)for(let j=0;j<4;j++){const v=i*4+j;
        m.pos[v*3]=x+left+(j===1||j===2?w-1:-1);m.pos[v*3+1]=1-y-(j>1?2*f[0x900+c]:0)-f[0xa00+c];m.nrm[v*3+2]=-1;uv[v*2]=f[c*8+j*2];uv[v*2+1]=f[c*8+j*2+1]}
      if(c!==13&&c!==10)x+=w+gap;m.idx.set(INDEX.map(v=>v+i*4),i*6)}
    y+=2*(line+1)}
  return m}

const CELL=(1854+434)/2048; // Arial: line height for a letter size of 1
const font=(c,h)=>{c.font=`${h/CELL}px Arial, "Liberation Sans", sans-serif`};
let measure;
// Children: font, height, text, length, top left, bottom right, colour, horizontal, vertical, wrap?, clip?, auto size?
export function screenText(rt,n){
  const k=n.kids,d=rt.gfx,N=i=>Math.trunc(rt.num(k[i]));if(!k[0]||!k[1]||!k[2]||!k[4]||!k[5]||typeof OffscreenCanvas==='undefined')return;
  let s=rt.str(k[2]);if(!s)return;const count=k[3]?N(3):-1;if(count>=0)s=s.slice(0,count);
  const q=k[6]?rt.vec(k[6]).map(v=>Math.trunc(v*255)&255):[0,0,0],hor=k[7]?N(7):0,ver=k[8]?N(8):0,wrap=!!k[9]&&rt.num(k[9])>0,clip=!k[10]||N(10)!==0;
  const a=rt.vec(k[4]).map(Math.trunc),b=rt.vec(k[5]).map(Math.trunc),W=b[0]-a[0],H=b[1]-a[1];let h=N(1);
  const c=measure||=new OffscreenCanvas(1,1).getContext('2d'),wide=t=>c.measureText(t).width;
  if(k[11]&&rt.num(k[11])>0){ // start at the full height of the box and shrink until the text fits its width
    const box=[a[0],a[1],b[0],b[1]].join();
    if(n.box!==box){n.box=box;h=H;for(let i=0;i<500;i++){font(c,h);const w=Math.max(...s.split('\n').map(wide));if(w<=W)break;const next=Math.min(h-1,Math.trunc(h*W/w));if(next<5){h=4;break}h=next}n.size=h}
    h=n.size}
  if(h<1)return;font(c,h);
  const key=[s,h,q,W,wrap,hor].join('\0');
  if(n.key!==key){
    n.key=key;const out=[];
    for(const part of s.split(/\r?\n/)){let l='';for(const w of wrap?part.split(/(?<= )/):[part]){if(l&&wide((l+w).trimEnd())>W){out.push(l);l=''}l+=w}out.push(l)}
    const w=Math.ceil(Math.max(1,...out.map(wide)))+4,cv=new OffscreenCanvas(w,Math.ceil(h*out.length)),x=cv.getContext('2d');font(x,h);x.textBaseline='alphabetic';x.fillStyle=`rgb(${q})`;
    out.forEach((t,i)=>x.fillText(t,hor?(w-wide(t))/2:2,h*i+h*1854/2288));n.tex=d.canvasTexture(cv,n.tex);n.w=w;n.h=cv.height}
  d.sprite(n.tex,hor?a[0]+(W-n.w)/2:a[0]-2,ver===1?a[1]+(H-n.h)/2:ver===2?b[1]-n.h:a[1],n.w,n.h,clip?[a[0],a[1],b[0],b[1]]:null)}
