// Keyboard, mouse and gamepad for the original input plugins, plus the original random-number generator.
const f32=Math.fround;
// DirectInput scan codes by KeyboardEvent.code (a physical key, as in the original).
const SCAN={Escape:1,Minus:12,Equal:13,Backspace:14,Tab:15,BracketLeft:26,BracketRight:27,Enter:28,ControlLeft:29,Semicolon:39,Quote:40,Backquote:41,ShiftLeft:42,Backslash:43,Comma:51,Period:52,Slash:53,ShiftRight:54,NumpadMultiply:55,AltLeft:56,Space:57,CapsLock:58,NumLock:69,ScrollLock:70,NumpadSubtract:74,NumpadAdd:78,NumpadDecimal:83,F11:87,F12:88,NumpadEnter:156,ControlRight:157,NumpadDivide:181,PrintScreen:183,AltRight:184,Pause:197,Home:199,ArrowUp:200,PageUp:201,ArrowLeft:203,ArrowRight:205,End:207,ArrowDown:208,PageDown:209,Insert:210,Delete:211};
[...'1234567890'].forEach((c,i)=>SCAN['Digit'+c]=2+i);[...'QWERTYUIOP'].forEach((c,i)=>SCAN['Key'+c]=16+i);[...'ASDFGHJKL'].forEach((c,i)=>SCAN['Key'+c]=30+i);[...'ZXCVBNM'].forEach((c,i)=>SCAN['Key'+c]=44+i);
for(let i=1;i<=10;i++)SCAN['F'+i]=58+i;[7,8,9].forEach((d,i)=>SCAN['Numpad'+d]=71+i);[4,5,6].forEach((d,i)=>SCAN['Numpad'+d]=75+i);[1,2,3].forEach((d,i)=>SCAN['Numpad'+d]=79+i);SCAN.Numpad0=82;
export class Input{
  constructor(){this.now={keys:new Set(),buttons:[0,0,0,0],dx:0,dy:0,wheel:0,x:0,y:0};this.reset()}
  reset(){this.down=new Set();this.tapped=new Set();this.buttons=[0,0,0,0];this.clicked=[0,0,0,0];this.dx=this.dy=this.wheel=0;this.x??=-1;this.y??=-1}
  key(code,on){const s=SCAN[code];if(!s)return false;if(on){this.down.add(s);this.tapped.add(s)}else this.down.delete(s);return true}
  move(dx,dy){this.dx+=dx;this.dy+=dy}
  // Cursor position in canvas pixels, for menu buttons.
  point(x,y){this.x=x;this.y=y}
  // DOM button numbers: 0 left, 1 middle, 2 right, 3 fourth. DirectInput: left, right, middle, fourth.
  button(b,on){const i=[0,2,1,3][b];if(i===undefined)return;this.buttons[i]=on?1:0;if(on)this.clicked[i]=1}
  // Fixes the state that every channel reads during this frame. A press shorter than one frame still counts for one.
  frame(){const n=this.now;n.keys=new Set([...this.down,...this.tapped]);n.buttons=this.buttons.map((b,i)=>b||this.clicked[i]);n.dx=this.dx;n.dy=this.dy;n.wheel=this.wheel;n.x=this.x;n.y=this.y;this.tapped.clear();this.clicked.fill(0);this.dx=this.dy=this.wheel=0}
  pad(i){return (typeof navigator!=='undefined'&&navigator.getGamepads?.()||[])[i]}
}
export function twister(seed){
  const s=new Uint32Array(624);let at=624;s[0]=seed;for(let i=1;i<624;i++)s[i]=Math.imul(s[i-1]>>>30^s[i-1],1812433253)+i;
  const mix=(a,b)=>(a&0x80000000|b&0x7fffffff)>>>1^(b&1?0x9908b0df:0);
  return()=>{if(at===624){for(let i=0;i<624;i++)s[i]=mix(s[i],s[(i+1)%624])^s[(i+397)%624];at=0}
    let y=s[at++];y^=y>>>11;y^=y<<7&0x9d2c5680;y^=y<<15&0xefc60000;return (y^y>>>18)>>>0}}
export function installInput(rt,input=new Input()){
  rt.input=input;const P=rt.plugins;
  P['UserInput']={num(rt,n){
    if(!rt.due(n))return n.v;const p=n.p,s=input.now,on=p.DITV??1,off=p.DIFV??0,yes=c=>c?on:off;
    // armed starts true: a press counts at once, a release only after a press.
    const edge=(ready,fire)=>{if(ready){n.armed=true;return off}if(fire&&(n.armed??true)){n.armed=false;return on}return off};
    if((p.DIIT??1)===0)return n.v=yes(s.keys.has(p.DIIV??0));
    if(p.DIIT===5)return n.v=yes(s.keys.size);
    if((p.DIIT??1)!==1){rt.miss(n,'device'+p.DIIT);return n.v=off}
    const b=s.buttons;
    switch(p.DIIV??0){
      case 0:return n.v=yes(b[0]);case 1:return n.v=yes(b[1]);case 7:return n.v=yes(b[2]);case 8:return n.v=yes(b[3]);
      case 2:return n.v=s.dx;case 3:return n.v=s.dy;case 6:return n.v=s.wheel;
      case 4:return n.v=edge(!b[0],b[0]);case 5:return n.v=edge(!b[1],b[1]);      // on press
      case 9:return n.v=edge(b[0],!b[0]);case 10:return n.v=edge(b[1],!b[1]);     // on release
      case 11:case 15:return n.v=s.x;case 12:case 16:return n.v=s.y;
    }
    rt.miss(n,'mouse'+p.DIIV);return n.v=0}};
  P['UserInput'].setNum=(rt,n,v)=>{n.v=v};
  P['Mersenne_Twister']={num(rt,n){
    const k=n.kids[0];if(!k)return n.v;const seed=rt.num(k);
    if(seed>0){n.next=twister(Math.trunc(rt.num(k)));return n.v=0}
    return n.v=n.next?f32((f32(n.next())+.5)*2.3283064365386963e-10):n.v},call:(rt,n)=>{P['Mersenne_Twister'].num(rt,n)}};
  // Children: pad number, two rumble strengths, connected (out), 14 buttons (out), two triggers, then stick axes left Y, left X, right Y, right X.
  const BUTTONS=[0,1,2,3,4,5,10,11,12,14,13,15,8,9]; // browser button numbers in the plugin's child order
  P['XInput_Poll']={call(rt,n){
    const k=n.kids;if(!k[0])return;const g=input.pad(Math.max(0,Math.min(3,Math.trunc(rt.num(k[0])))));const set=(i,v)=>{if(k[i])rt.setNum(k[i],v)};
    if(!g?.connected||g.mapping!=='standard')return set(3,0);
    set(3,1);BUTTONS.forEach((b,i)=>set(4+i,g.buttons[b]?.pressed?1:0));set(18,g.buttons[6]?.value||0);set(19,g.buttons[7]?.value||0);
    const axis=v=>Math.trunc(v<0?v*32768:v*32767);set(20,axis(-g.axes[1]));set(21,axis(g.axes[0]));set(22,axis(-g.axes[3]));set(23,axis(g.axes[2]));
    const power=i=>k[i]?Math.max(0,Math.min(65535,rt.num(k[i])))/65535:0,strong=power(1),weak=power(2);
    if(strong||weak||n.shaking){n.shaking=!!(strong||weak);g.vibrationActuator?.playEffect?.('dual-rumble',{duration:100,strongMagnitude:strong,weakMagnitude:weak})?.catch?.(()=>{})}}};
  return input}
