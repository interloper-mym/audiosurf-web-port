// Row-vector 4x4 matrices with Direct3D conventions (v' = v*M, translation in elements 12-14).
export const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function mul(a,b){const o=new Array(16);for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r*4+c]=a[r*4]*b[c]+a[r*4+1]*b[4+c]+a[r*4+2]*b[8+c]+a[r*4+3]*b[12+c];return o}
export function invert(m){
  const o=new Array(16),[a,b,c,d,e,f,g,h,i,j,k,l,x,y,z,w]=m;
  const q=a*f-b*e,r=a*g-c*e,s=a*h-d*e,t=b*g-c*f,u=b*h-d*f,v=c*h-d*g,A=i*y-j*x,B=i*z-k*x,C=i*w-l*x,D=j*z-k*y,E=j*w-l*y,F=k*w-l*z;
  let n=q*F-r*E+s*D+t*C-u*B+v*A;if(!n)return identity();n=1/n;
  o[0]=(f*F-g*E+h*D)*n;o[1]=(c*E-b*F-d*D)*n;o[2]=(y*v-z*u+w*t)*n;o[3]=(k*u-j*v-l*t)*n;
  o[4]=(g*C-e*F-h*B)*n;o[5]=(a*F-c*C+d*B)*n;o[6]=(z*s-x*v-w*r)*n;o[7]=(i*v-k*s+l*r)*n;
  o[8]=(e*E-f*C+h*A)*n;o[9]=(b*C-a*E-d*A)*n;o[10]=(x*u-y*s+w*q)*n;o[11]=(j*s-i*u-l*q)*n;
  o[12]=(f*B-e*D-g*A)*n;o[13]=(a*D-b*B+c*A)*n;o[14]=(y*r-x*t-z*q)*n;o[15]=(i*t-j*r+k*q)*n;return o}
export const translation=v=>[1,0,0,0,0,1,0,0,0,0,1,0,v[0],v[1],v[2],1];
export const transform=(v,m)=>{const [x,y,z]=v,w=x*m[3]+y*m[7]+z*m[11]+m[15];return [0,1,2].map(i=>(x*m[i]+y*m[4+i]+z*m[8+i]+m[12+i])/w)};
export const norm=v=>{const l=Math.hypot(v[0],v[1],v[2]);return l?[v[0]/l,v[1]/l,v[2]/l]:[0,0,0]};
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// D3DXQuaternionRotationYawPitchRoll.
export function quatYPR(y,p,r){const sy=Math.sin(y/2),cy=Math.cos(y/2),sp=Math.sin(p/2),cp=Math.cos(p/2),sr=Math.sin(r/2),cr=Math.cos(r/2);
  return [cy*sp*cr+sy*cp*sr,sy*cp*cr-cy*sp*sr,cy*cp*sr-sy*sp*cr,cy*cp*cr+sy*sp*sr]}
export function slerp(a,b,t){
  let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],s=1,p=1-t,q=t;if(d<0){d=-d;s=-1}
  if(1-d>.001){const o=Math.acos(d),n=Math.sin(o);p=Math.sin(p*o)/n;q=Math.sin(q*o)/n}
  return a.map((v,i)=>p*v+s*q*b[i])}
export function fromQuat([x,y,z,w]){return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,0,0,0,1]}
export function toQuat(m){
  const t=m[0]+m[5]+m[10];
  if(t>0){const s=2*Math.sqrt(t+1);return [(m[6]-m[9])/s,(m[8]-m[2])/s,(m[1]-m[4])/s,s/4]}
  if(m[0]>m[5]&&m[0]>m[10]){const s=2*Math.sqrt(1+m[0]-m[5]-m[10]);return [s/4,(m[1]+m[4])/s,(m[8]+m[2])/s,(m[6]-m[9])/s]}
  if(m[5]>m[10]){const s=2*Math.sqrt(1+m[5]-m[0]-m[10]);return [(m[1]+m[4])/s,s/4,(m[6]+m[9])/s,(m[8]-m[2])/s]}
  const s=2*Math.sqrt(1+m[10]-m[0]-m[5]);return [(m[8]+m[2])/s,(m[6]+m[9])/s,s/4,(m[1]-m[4])/s]}
export function rotationOf(m){const o=identity();for(let r=0;r<3;r++){const v=norm([m[r*4],m[r*4+1],m[r*4+2]]);o[r*4]=v[0];o[r*4+1]=v[1];o[r*4+2]=v[2]}return o}
const scaled=(s,m)=>{const o=m.slice();for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*4+c]*=s[r];return o};
// Interpolates size, rotation and position separately, like the original MatrixOperator.
export function blend(a,b,t){
  const L=m=>[0,4,8].map(r=>Math.hypot(m[r],m[r+1],m[r+2])),sa=L(a),sb=L(b);
  const o=scaled(sa.map((v,i)=>v+(sb[i]-v)*t),fromQuat(slerp(toQuat(rotationOf(a)),toQuat(rotationOf(b)),t)));
  for(let i=12;i<15;i++)o[i]=a[i]+(b[i]-a[i])*t;return o}
export const rotYPR=r=>fromQuat(quatYPR(-r[0],-r[1],-r[2]));
export function lookAt(eye,at,roll,size){
  const z=norm(at.map((v,i)=>v-eye[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);
  const m=[...x,0,...y,0,...z,0,...eye,1],r=fromQuat(quatYPR(0,0,-roll));return scaled(size,mul(r,m))}
export function motion(pos,rot,size,target,parent){
  if(target){const eye=parent?transform(pos,parent):pos;return lookAt(eye,[target[12],target[13],target[14]],rot[2],size)}
  const m=scaled(size,rotYPR(rot));m[12]=pos[0];m[13]=pos[1];m[14]=pos[2];return parent?mul(m,parent):m}
// Quest3D projection: the view window has a fixed 4:3 shape and is measured at distance `near`.
export function projection(near,far,zoom){const z=zoom?1/zoom:0,q=far/(far-near);
  return [near*2/(z*2*.21543332934379578),0,0,0,0,near*2/(z*2*.16110000014305115),0,0,0,0,q,1,0,0,-q*near,0]}
