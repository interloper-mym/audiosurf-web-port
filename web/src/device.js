// Direct3D 9 fixed-function pipeline on WebGL2: the subset the original Surface, Material, Camera and Command plugins use.
import * as M from './matrix.js';
const BLEND=g=>[0,g.ZERO,g.ONE,g.SRC_COLOR,g.ONE_MINUS_SRC_COLOR,g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.DST_ALPHA,g.ONE_MINUS_DST_ALPHA,g.DST_COLOR,g.ONE_MINUS_DST_COLOR,g.SRC_ALPHA_SATURATE];
const VS=k=>`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNrm;layout(location=2) in vec4 aCol;layout(location=3) in vec2 aT0;layout(location=4) in vec2 aT1;layout(location=5) in vec2 aT2;
uniform mat4 uWorld,uView,uProj,uNormal;uniform mat4 uTex[${Math.max(1,k.stages.length)}];
uniform vec4 uDiffuse,uAmbient,uSpecular,uEmissive;uniform float uPower;
struct Light{int type;vec4 dif,spc,amb;vec3 pos,dir;float range,falloff,theta,phi;vec3 att;};
${k.lights?`uniform Light uL[${k.lights}];`:''}
out vec4 vDif;out vec4 vSpc;out float vFog;out vec2 vT[${Math.max(1,k.stages.length)}];
void main(){
  vec4 e=uView*(uWorld*vec4(aPos,1.));vec4 p=uProj*e;vFog=e.z;
  gl_Position=vec4(p.x,-p.y,2.*p.z-p.w,p.w); // D3D depth is 0..1; targets are stored top row first
  vec3 n=mat3(uNormal)*aNrm;n=dot(n,n)>0.?normalize(n):n;vSpc=vec4(0.);
  ${k.unlit?(k.col?'vDif=aCol.bgra;':'vDif=vec4(1.);'):`
  vec4 md=${k.col?'aCol.bgra':'uDiffuse'};vec3 c=uEmissive.rgb,s=vec3(0.);
  ${k.lights?`for(int i=0;i<${k.lights};i++){
    vec3 l;float a=1.;
    if(uL[i].type==3)l=normalize(-mat3(uView)*uL[i].dir);
    else{l=(uView*vec4(uL[i].pos,1.)).xyz-e.xyz;float d=length(l);l/=max(d,1e-6);a=d>uL[i].range?0.:1./max(dot(uL[i].att,vec3(1.,d,d*d)),1e-6);
      if(uL[i].type==2){float r=dot(-l,normalize(mat3(uView)*uL[i].dir)),ct=cos(uL[i].theta*.5),cp=cos(uL[i].phi*.5);a*=r>ct?1.:r<=cp?0.:pow((r-cp)/(ct-cp),uL[i].falloff);}}
    float q=max(dot(n,l),0.);c+=a*(uAmbient.rgb*uL[i].amb.rgb+q*md.rgb*uL[i].dif.rgb);
    if(q>0.&&uPower>0.){vec3 h=normalize(normalize(-e.xyz)+l);s+=a*pow(max(dot(n,h),0.),uPower)*uL[i].spc.rgb*uSpecular.rgb;}
  }`:''}
  vDif=clamp(vec4(c,md.a),0.,1.);${k.spec?'vSpc=vec4(clamp(s,0.,1.),0.);':''}`}
  ${k.stages.map((s,i)=>{
    const gen=s.tci>>16,uv=`aT${Math.min(2,s.tci&65535)}`;
    const src=gen===1?'vec4(n,1.)':gen===2?'vec4(e.xyz,1.)':gen===3?'vec4(reflect(normalize(e.xyz),n),1.)':`vec4(${uv},1.,0.)`;
    return s.mat?`{vec4 t=uTex[${i}]*${src};vT[${i}]=${s.proj?'t.xy/t.z':'t.xy'};}`:`vT[${i}]=(${src}).xy;`}).join('\n  ')}
}`;
const OPS={2:'a',3:'b',4:'a*b',5:'a*b*2.',6:'a*b*4.',7:'a+b',8:'a+b-.5',9:'(a+b-.5)*2.',10:'a-b',11:'a+b-a*b',12:'mix(b,a,vDif.a)',13:'mix(b,a,t.a)',14:'mix(b,a,uFactor.a)',16:'mix(b,a,cur.a)'};
const FS=k=>`#version 300 es
precision highp float;
in vec4 vDif;in vec4 vSpc;in float vFog;in vec2 vT[${Math.max(1,k.stages.length)}];out vec4 o;
uniform sampler2D uS[${Math.max(1,k.stages.length)}];uniform vec4 uFactor;uniform vec3 uFogColor;uniform vec3 uFog;uniform float uRef;
void main(){
  vec4 cur=vDif,t;
  ${k.stages.map((s,i)=>{
    const arg=v=>{let e=['vDif','cur','t','uFactor','vSpc'][v&15]||'vec4(1.)';if(v&16)e=`(1.-${e})`;if(v&32)e=`${e}.aaaa`;return e};
    const f=(op,x,y)=>(OPS[op]||'a').replace(/\ba\b(?!\w)/g,'A_').replace(/\bb\b/g,'B_').replace(/\.A_\b/g,'.a').replace(/A_/g,arg(x)).replace(/B_/g,arg(y));
    return `{t=texture(uS[${i}],vT[${i}]);vec4 c=${f(s.c,s.c1,s.c2)};float al=${s.a===1?'cur.a':`(${f(s.a,s.a1,s.a2)}).a`};cur=clamp(vec4(c.rgb,al),0.,1.);}`}).join('\n  ')}
  ${k.atest?'if(cur.a*255.<uRef)discard;':''}
  ${k.spec?'cur.rgb=min(cur.rgb+vSpc.rgb,1.);':''}
  ${k.fog?`float f=${k.fog===3?'(uFog.y-vFog)/(uFog.y-uFog.x)':k.fog===1?'exp(-vFog*uFog.z)':'exp(-pow(vFog*uFog.z,2.))'};cur.rgb=mix(uFogColor,cur.rgb,clamp(f,0.,1.));`:''}
  o=cur;
}`;
export class Device{
  constructor(canvas,{base='assets/',samples=4}={}){
    const g=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});if(!g)throw Error('WebGL2 is not available');
    this.canvas=canvas;this.base=base;this.samples=Math.min(samples,g.getParameter(g.MAX_SAMPLES));this.width=canvas.width;this.height=canvas.height;
    this.view=M.identity();this.proj=M.projection(Math.fround(.4),4000,1);this.world=M.identity();this.lights=new Set();this.programs=new Map();this.images=new Map();this.pending=0;
    this.fog=null;this.wire=false;this.cull=3;this.draws=0;this.triangles=0;this.errors=[];
    this.state={blend:null,z:true,zw:true,bias:0,ref:0,atest:false,spec:false,factor:1};this.stages=[];
    this.material={d:[1,1,1,1],a:[1,1,1,1],s:[0,0,0,0],e:[0,0,0,0],p:0};
    this.white=this.solid([255,255,255,255]);this.back=this.target(this.width,this.height,this.samples);this.now=this.back;this.bind(this.back);
    g.frontFace(g.CW)}
  solid(c){const g=this.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(c));g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);return {t,mip:false}}
  target(w,h,samples=0,alpha=true){
    const g=this.gl,o={w,h,t:g.createTexture(),fb:g.createFramebuffer(),mip:false,opaque:!alpha};
    g.bindTexture(g.TEXTURE_2D,o.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.bindFramebuffer(g.FRAMEBUFFER,o.fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,o.t,0);
    const z=()=>{const r=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,r);if(samples)g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,g.DEPTH24_STENCIL8,w,h);else g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH24_STENCIL8,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_STENCIL_ATTACHMENT,g.RENDERBUFFER,r)};
    if(samples){o.ms=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,o.ms);const c=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,c);g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,g.RGBA8,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,c)}
    z();if(o.opaque)this.fill(o);return o}
  // Free a target.
  drop(o){const g=this.gl;g.deleteTexture(o.t);for(const f of [o.fb,o.ms])if(f){g.bindFramebuffer(g.FRAMEBUFFER,f);for(const a of [g.COLOR_ATTACHMENT0,g.DEPTH_STENCIL_ATTACHMENT])if(g.getFramebufferAttachmentParameter(g.FRAMEBUFFER,a,g.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)===g.RENDERBUFFER)g.deleteRenderbuffer(g.getFramebufferAttachmentParameter(g.FRAMEBUFFER,a,g.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME));g.deleteFramebuffer(f)}}
  // Another screen size, as when the original changes its display mode.
  resize(w,h){this.canvas.width=this.width=w;this.canvas.height=this.height=h;this.drop(this.back);this.back=this.target(w,h,this.samples);this.bind(this.back)}
  // A target without alpha (X8R8G8B8) always reads alpha 1. RGB8 is no help: browsers copy the screen's alpha into it.
  fill(o){const g=this.gl;g.bindFramebuffer(g.FRAMEBUFFER,o.fb);g.colorMask(false,false,false,true);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT);g.colorMask(true,true,true,true)}
  bind(o){this.now=o;const g=this.gl;g.bindFramebuffer(g.FRAMEBUFFER,o.ms||o.fb);g.viewport(0,0,o.w,o.h);g.colorMask(true,true,true,!o.opaque)}
  resolve(o){if(!o.ms)return;const g=this.gl;g.bindFramebuffer(g.READ_FRAMEBUFFER,o.ms);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,o.fb);g.blitFramebuffer(0,0,o.w,o.h,0,0,o.w,o.h,g.COLOR_BUFFER_BIT,g.NEAREST);this.bind(this.now)}
  copyTo(dst){const g=this.gl,s=this.now;this.resolve(s);g.bindFramebuffer(g.READ_FRAMEBUFFER,s.fb);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,dst.fb);g.blitFramebuffer(0,0,s.w,s.h,0,0,dst.w,dst.h,g.COLOR_BUFFER_BIT,g.LINEAR);if(dst.opaque)this.fill(dst);this.bind(s)}
  present(){const g=this.gl,b=this.back;this.resolve(b);g.bindFramebuffer(g.READ_FRAMEBUFFER,b.fb);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);g.blitFramebuffer(0,0,b.w,b.h,0,this.canvas.height,this.canvas.width,0,g.COLOR_BUFFER_BIT,g.LINEAR);this.bind(b)}
  clear(color,z=true){const g=this.gl;let m=0;if(color){g.clearColor(color[0],color[1],color[2],0);m|=g.COLOR_BUFFER_BIT}if(z){g.depthMask(true);g.clearDepth(1);m|=g.DEPTH_BUFFER_BIT}g.clear(m)}
  image(name){
    let o=this.images.get(name);if(o)return o;
    o={t:null,mip:true};this.images.set(name,o);this.pending++;
    const get=(tries=3)=>fetch(this.base+'tex/'+name).catch(e=>{if(tries<2)throw e;return new Promise(r=>setTimeout(r,300)).then(()=>get(tries-1))}); // try again when the connection fails
    get().then(r=>{if(!r.ok)throw Error(`${name}: HTTP ${r.status}`);return r.blob()}).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(im=>{
      const g=this.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,im);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);o.t=t;o.w=im.width;o.h=im.height;
    }).catch(e=>{this.errors.push(e.message);o.t=this.white.t;o.mip=false}).finally(()=>this.pending--);
    return o}
  pixels(data,w,h,o){
    const g=this.gl;o||={t:g.createTexture(),mip:true};g.bindTexture(g.TEXTURE_2D,o.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,data);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);return o}
  // A picture drawn on a 2D canvas, as a texture. Pass the old one to reuse it.
  canvasTexture(cv,o){
    const g=this.gl;o||={t:g.createTexture(),mip:false};g.bindTexture(g.TEXTURE_2D,o.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,cv);
    for(const [a,b] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,b);return o}
  // Draw a texture at a pixel rectangle on top of everything.
  sprite(tex,x,y,w,h,clip,color=[1,1,1,1],src=[0,0,1,1]){
    const g=this.gl,o=this.now;
    if(!this.flat){
      const p=this.flat=g.createProgram();for(const [ty,src] of [[g.VERTEX_SHADER,`#version 300 es
uniform vec4 uR,uP;out vec2 v;void main(){v=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(uR.xy+v*uR.zw,0.,1.);v=uP.xy+v*uP.zw;}`],[g.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec2 v;uniform sampler2D uS;uniform vec4 uC;out vec4 o;void main(){o=texture(uS,v)*uC;}`]]){const s=g.createShader(ty);g.shaderSource(s,src);g.compileShader(s);g.attachShader(p,s)}
      g.linkProgram(p);[this.flatR,this.flatC,this.flatP]=['uR','uC','uP'].map(u=>g.getUniformLocation(p,u));this.empty=g.createVertexArray()}
    g.useProgram(this.flat);g.bindVertexArray(this.empty);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex.t);
    g.uniform4f(this.flatR,Math.round(x)/o.w*2-1,Math.round(y)/o.h*2-1,w/o.w*2,h/o.h*2);g.uniform4fv(this.flatC,color);g.uniform4fv(this.flatP,src); // targets are stored top row first
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.disable(g.POLYGON_OFFSET_FILL);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
    if(clip){g.enable(g.SCISSOR_TEST);g.scissor(clip[0],clip[1],Math.max(0,clip[2]-clip[0]),Math.max(0,clip[3]-clip[1]))}
    g.drawArrays(g.TRIANGLE_STRIP,0,4);if(clip)g.disable(g.SCISSOR_TEST);this.draws++}
  // One full-screen pass of an original shader (effects.js) into the current target, with the blending of the current surface.
  // values: one number or list of 4 numbers for each parameter.
  pass(e,tex,values){
    if(this.cull===2||!tex?.t)return;const g=this.gl,s=this.state,o=this.now;
    this.passes||=new Map();let c=this.passes.get(e);
    if(!c){
      const p=g.createProgram();for(const [ty,src] of [[g.VERTEX_SHADER,`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`],[g.FRAGMENT_SHADER,e.fs]]){const h=g.createShader(ty);g.shaderSource(h,src);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h)+'\n'+src);g.attachShader(p,h)}
      g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
      c={p,at:e.params.map(([n])=>g.getUniformLocation(p,n)),size:g.getUniformLocation(p,'uSize')};this.passes.set(e,c)}
    this.empty||=g.createVertexArray();
    g.useProgram(c.p);g.bindVertexArray(this.empty);g.uniform2f(c.size,o.w,o.h);values.forEach((v,i)=>{if(c.at[i])Array.isArray(v)?g.uniform4fv(c.at[i],v):g.uniform1f(c.at[i],v)});
    // The shader sets its own filters; the surface sets how the texture repeats.
    const w=this.wrap(this.stages[0]?.wrap),key=(e.near?1:0)+w*2;this.samplers||=new Map();let q=this.samplers.get(key);
    if(!q){q=g.createSampler();this.samplers.set(key,q);for(const [a,b] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,e.near?g.NEAREST:g.LINEAR],[g.TEXTURE_WRAP_S,w],[g.TEXTURE_WRAP_T,w]])g.samplerParameteri(q,a,b)}
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex.t);g.bindSampler(0,q);
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.disable(g.POLYGON_OFFSET_FILL);
    if(s.blend){g.enable(g.BLEND);const b=BLEND(g);g.blendFunc(b[s.blend[0]]??g.ONE,b[s.blend[1]]??g.ZERO)}else g.disable(g.BLEND);
    g.drawArrays(g.TRIANGLES,0,3);g.bindSampler(0,null);this.draws++}
  wrap(m){const g=this.gl;return [0,g.REPEAT,g.MIRRORED_REPEAT,g.CLAMP_TO_EDGE,g.CLAMP_TO_EDGE,g.MIRRORED_REPEAT][m]||g.REPEAT}
  program(k){
    const id=JSON.stringify(k);let p=this.programs.get(id);if(p)return p;
    const g=this.gl,pr=g.createProgram();
    for(const [ty,src] of [[g.VERTEX_SHADER,VS(k)],[g.FRAGMENT_SHADER,FS(k)]]){const s=g.createShader(ty);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s)+'\n'+src);g.attachShader(pr,s)}
    g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))throw Error(g.getProgramInfoLog(pr));
    const c=new Map();p={pr,u:n=>{if(!c.has(n))c.set(n,g.getUniformLocation(pr,n));return c.get(n)}};this.programs.set(id,p);return p}
  // mesh: {pos,nrm,col,uv:[..],idx,rev}. Raise rev after changing the arrays.
  upload(m){
    const g=this.gl,make=!m.vao||m.gl!==g; // built-in shapes are shared by every device
    if(make){m.vao=g.createVertexArray();m.buf=new Map();m.gl=g;m.lines=null}
    g.bindVertexArray(m.vao);
    const put=(key,data,loc,n,type,nm)=>{if(!data)return;let b=m.buf.get(key);if(!b){b=g.createBuffer();m.buf.set(key,b);g.bindBuffer(g.ARRAY_BUFFER,b);g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,n,type,nm,0,0)}else g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,data,m.dynamic?g.DYNAMIC_DRAW:g.STATIC_DRAW)};
    put('p',m.pos,0,3,g.FLOAT,false);put('n',m.nrm,1,3,g.FLOAT,false);put('c',m.col,2,4,g.UNSIGNED_BYTE,true);(m.uv||[]).forEach((u,i)=>put('u'+i,u,3+i,2,g.FLOAT,false));
    const ib=(key,d)=>{let b=m.buf.get(key);if(!b)m.buf.set(key,b=g.createBuffer());g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,b);g.bufferData(g.ELEMENT_ARRAY_BUFFER,d,g.STATIC_DRAW)};
    if(m.idxRev!==m.idx){m.lines=null;m.idxRev=m.idx}
    ib('i',m.idx);m.up=m.rev}
  draw(m){
    if(!m||!m.idx?.length||!m.pos?.length)return;
    const g=this.gl,s=this.state,st=this.stages;
    if(!m.vao||m.gl!==g||m.up!==m.rev)this.upload(m);else g.bindVertexArray(m.vao);
    const unlit=!!(m.col&&s.colorUnlit),L=unlit?[]:[...this.lights].slice(0,8);
    const k={col:!!m.col,unlit,lights:L.length,spec:!unlit&&s.spec,fog:this.fog?.mode||0,atest:s.atest,stages:st.map(x=>({c:x.c,c1:x.c1,c2:x.c2,a:x.a,a1:x.a1,a2:x.a2,tci:x.tci,mat:!!x.mat,proj:!!x.proj}))};
    const p=this.program(k),u=p.u;g.useProgram(p.pr);
    g.uniformMatrix4fv(u('uWorld'),false,this.world);g.uniformMatrix4fv(u('uView'),false,this.view);g.uniformMatrix4fv(u('uProj'),false,this.proj);
    if(!unlit||st.some(x=>x.tci>>16)){const wv=M.mul(this.world,this.view);wv[12]=wv[13]=wv[14]=0;const iv=M.invert(wv);g.uniformMatrix4fv(u('uNormal'),true,iv)}
    if(!unlit){const a=this.material;g.uniform4fv(u('uDiffuse'),a.d);g.uniform4fv(u('uAmbient'),a.a);g.uniform4fv(u('uSpecular'),a.s);g.uniform4fv(u('uEmissive'),a.e);g.uniform1f(u('uPower'),k.spec?a.p:0);
      L.forEach((l,i)=>{const q=n=>u(`uL[${i}].${n}`);g.uniform1i(q('type'),l.type);g.uniform4f(q('dif'),...l.dif,1);g.uniform4f(q('spc'),...l.spc,1);g.uniform4f(q('amb'),...l.amb,1);g.uniform3fv(q('pos'),l.pos);g.uniform3fv(q('dir'),l.dir);g.uniform1f(q('range'),l.range);g.uniform1f(q('falloff'),l.falloff);g.uniform1f(q('theta'),l.theta);g.uniform1f(q('phi'),l.phi);g.uniform3fv(q('att'),l.att)})}
    st.forEach((x,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x.tex?.t||this.white.t);const w=this.wrap(x.wrap);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,w);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,w);g.uniform1i(u(`uS[${i}]`),i);if(x.mat)g.uniformMatrix4fv(u(`uTex[${i}]`),false,x.mat)});
    g.uniform4f(u('uFactor'),0,0,0,s.factor);g.uniform1f(u('uRef'),s.ref);
    if(k.fog){g.uniform3fv(u('uFogColor'),this.fog.color);g.uniform3f(u('uFog'),this.fog.start,this.fog.end,this.fog.density)}
    if(!m.col)g.vertexAttrib4f(2,1,1,1,1);
    if(s.blend){g.enable(g.BLEND);const b=BLEND(g);g.blendFunc(b[s.blend[0]]??g.ONE,b[s.blend[1]]??g.ZERO)}else g.disable(g.BLEND);
    if(s.z){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(s.zw)}else g.disable(g.DEPTH_TEST);
    if(s.bias){g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(0,s.bias*16777216)}else g.disable(g.POLYGON_OFFSET_FILL);
    if(this.cull===1)g.disable(g.CULL_FACE);else{g.enable(g.CULL_FACE);g.cullFace(this.cull===3?g.BACK:g.FRONT)}
    // Targets are stored upside down, which reverses triangle winding.
    g.frontFace(g.CCW);
    if(this.wire){
      if(!m.lines){const a=m.idx,l=new Uint32Array(a.length*2);for(let i=0,j=0;i+2<a.length;i+=3){l[j++]=a[i];l[j++]=a[i+1];l[j++]=a[i+1];l[j++]=a[i+2];l[j++]=a[i+2];l[j++]=a[i]}m.lines=l;let b=m.buf.get('l');if(!b)m.buf.set('l',b=g.createBuffer());g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,b);g.bufferData(g.ELEMENT_ARRAY_BUFFER,l,g.STATIC_DRAW)}
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,m.buf.get('l'));g.drawElements(g.LINES,m.lines.length,g.UNSIGNED_INT,0);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,m.buf.get('i'))
    }else g.drawElements(g.TRIANGLES,m.idx.length,m.idx instanceof Uint32Array?g.UNSIGNED_INT:g.UNSIGNED_SHORT,0);
    this.draws++;this.triangles+=m.idx.length/3}
}
