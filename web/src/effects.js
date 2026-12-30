// The original full-screen shaders (HLSL texts inside the game files) as GLSL. Tables, parameters and filters are read from the original text;
// the arithmetic of each shader is translated by hand. The vertex shaders are not needed: Direct3D skips them for the original's pre-transformed quad.
const HEAD=`#version 300 es
precision highp float;
uniform sampler2D S;uniform vec2 uSize;out vec4 o;
float gray(vec3 c){return dot(c,vec3(.33333));}
vec4 T(vec2 p){return texture(S,p);}
vec4 power(vec4 c,float g){return clamp(pow(abs(c),vec4(g)),0.,1.);}
`;
const float=v=>{const s=String(+v);return /[.e]/.test(s)?s:s+'.'};
const table=(text,name)=>{const m=new RegExp(name+'\\s*\\[\\w+\\]\\s*=\\s*\\{([\\s\\S]*?)\\};').exec(text);return m?m[1].match(/-?\d*\.?\d+/g).map(float):null};
const EDGE=`vec2 ox=vec2(NPixels*ViewportWidth,0.),oy=vec2(0.,NPixels*ViewportHeight);
  #define G(p) gray(T(clamp(p,0.,1.)).rgb)
  float g00=G(uv-ox-oy),g01=G(uv-oy),g02=G(uv+ox-oy),g10=G(uv-ox),g12=G(uv+ox),g20=G(uv-ox+oy),g21=G(uv+oy),g22=G(uv+ox+oy);
  float sx=-g00-g01*2.-g02+g20+g21*2.+g22,sy=-g00+g02-g10*2.+g12*2.-g20+g22;
  o=mix(Color1,Color2,clamp((sx*sx+sy*sy)/scale+offset,0.,1.));`;
// The original repeats the fourth row as the fifth and adds the lower differences to the upper sums. Both are kept.
const PAINT=`vec2 ox=vec2(NPixels*NPixelWidth,0.),oy=vec2(0.,NPixels*NPixelHeight);vec3 c[25];
  for(int r=0;r<5;r++)for(int q=0;q<5;q++)c[r*5+q]=T(uv+oy*float(min(r,3)-2)+ox*float(q-2)).xyz;
  vec3 m00=(c[0]+c[1]+c[2]+c[5]+c[6]+c[7]+c[10]+c[11]+c[12])/9.,m01=(c[2]+c[3]+c[4]+c[7]+c[8]+c[9]+c[12]+c[13]+c[14])/9.;
  vec3 m10=(c[10]+c[11]+c[12]+c[15]+c[16]+c[17]+c[20]+c[21]+c[22])/9.,m11=(c[12]+c[13]+c[14]+c[17]+c[18]+c[19]+c[22]+c[23]+c[24])/9.;
  #define D(i,m) dot(c[i]-m,c[i]-m)
  float v00=D(0,m00)+D(1,m00)+D(2,m00)+D(5,m00)+D(6,m00)+D(7,m00)+D(10,m00)+D(11,m00)+D(7,m00);
  float v01=D(2,m01)+D(3,m01)+D(4,m01)+D(7,m01)+D(8,m01)+D(9,m01)+D(12,m01)+D(13,m01)+D(9,m01);
  float v10=D(10,m00),v11=D(12,m01);
  v00+=D(11,m00)+D(12,m00)+D(15,m00)+D(16,m00)+D(17,m00)+D(20,m00)+D(21,m00)+D(22,m00);
  v01+=D(13,m01)+D(14,m01)+D(17,m01)+D(18,m01)+D(19,m01)+D(22,m01)+D(23,m01)+D(24,m01);
  vec3 q=m00;float rv=v00;if(v01<rv){q=m01;rv=v01;}if(v10<rv){q=m10;rv=v10;}if(v11<rv)q=m11;
  o=vec4(q,1.);`;
const TONE=`vec3 c=LightColor.rgb*T(uv).xyz;float g=dot(vec3(.3,.59,.11),c);
  o=vec4(mix(mix(c,vec3(g),Desat),mix(DarkColor.rgb,LightColor.rgb,g),Toned),1.);`;
const CORRECT=`vec4 c=T(uv)*intensity;c=mix(c,vec4(vec3(gray(c.rgb)),1.),saturation)*colorize;o=power(c,gamma);`;
function body(t){
  const at=table(t,'TexelCoordsDownFilter')||table(t,'PixelKernel'),w=table(t,'BlurWeights');
  if(/scale\*0\.5/.test(t)&&at){
    const n=at.length/2,k=`const vec2 K[${n}]=vec2[${n}](${Array.from({length:n},(_,i)=>`vec2(${at[i*2]},${at[i*2+1]})`)});${w?`const float W[${n}]=float[${n}](${w});`:''}`;
    const end=/clipValue>value/.test(t)?`if(clipValue>c.r+c.g+c.b)o=vec4(0.,0.,0.,1.);else o=c/${n}.;`:!w?`o=c/${n}.;`:/pow\(Color,gamma\)/.test(t)?'o=power(c,gamma);':'o=c;';
    return [k,`vec4 c=vec4(0.);vec2 s=vec2(scalex,scaley);for(int i=0;i<${n};i++)c+=T(uv+K[i]*s+s*.5)${w?'*W[i]':''}${/\*brightness/.test(t)?'*brightness':''};${end}`]}
  if(/BlurStart\+BlurWidth/.test(t))return ['','vec4 c=vec4(0.);for(int i=0;i<8;i++)c+=T((uv-Center.xy)*(BlurStart+BlurWidth*(float(i)/7.))+Center.xy);o=c/8.;'];
  if(/technique EdgeDetect/.test(t))return ['',EDGE];
  if(/GrabPix/.test(t))return ['',PAINT];
  if(/technique Colorcorrection/.test(t))return ['',CORRECT];
  if(/scnColor/.test(t))return ['',TONE];
  if(/1\.0f - tex2D/.test(t))return ['','o=1.-T(uv);'];
  return null}
const cache=new Map();
// -> {fs, params: [[name, 'VALUE' or 'VECTOR', slot]], near}, or null for an unknown shader.
export function effect(text){
  if(cache.has(text))return cache.get(text);
  const t=text.replace(/\/\/.*/g,'').replace(/\/\*[\s\S]*?\*\//g,''),params=[...t.matchAll(/^\s*(?:float|half)\d?\s+(\w+)\s*:\s*CHANNEL(VALUE|VECTOR)(\d+)/gm)].map(m=>[m[1],m[2],+m[3]]),b=body(t);
  const e=b&&{fs:HEAD+params.map(([n,k])=>`uniform ${k==='VALUE'?'float':'vec4'} ${n};`).join('')+b[0]+'\nvoid main(){\n  vec2 uv=gl_FragCoord.xy/uSize;\n  '+b[1]+'\n}',params,near:/MagFilter\s*=\s*point/i.test(t)};
  cache.set(text,e);return e}
