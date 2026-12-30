// Song analysis of the original game: BASS_ChannelGetData(FFT1024) followed by BASS_GetFFT256 and the "Intensity Sum" graph.
// One intensity per 1024 samples. The window and scale were measured from the original bass.dll with impulses (tools/oracle/bass.ps1).
const N=1024,H=512;
const win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
const cos=Float64Array.from({length:H},(_,i)=>Math.cos(2*Math.PI*i/N)),sin=Float64Array.from({length:H},(_,i)=>Math.sin(2*Math.PI*i/N));
const rev=Uint16Array.from({length:N},(_,i)=>{let r=0;for(let b=0;b<10;b++)r|=(i>>b&1)<<(9-b);return r});
const re=new Float64Array(N),im=new Float64Array(N);
// Magnitudes of the first 512 bins of 1024 mono samples (range -1..1).
export function spectrum(x,out=new Float32Array(H)){
  for(let i=0;i<N;i++){re[rev[i]]=x[i]*win[i];im[i]=0}
  for(let n=2;n<=N;n*=2){const h=n/2,s=N/n;for(let i=0;i<N;i+=n)for(let j=0,k=0;j<h;j++,k+=s){
    const a=i+j,b=a+h,c=cos[k],d=-sin[k],r=re[b]*c-im[b]*d,q=re[b]*d+im[b]*c;re[b]=re[a]-r;im[b]=im[a]-q;re[a]+=r;im[a]+=q}}
  for(let i=0;i<H;i++)out[i]=Math.hypot(re[i],im[i])*2/H;
  return out}
