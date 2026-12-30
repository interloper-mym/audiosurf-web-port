// Kochanek-Bartels (TCB) curve with non-uniform key spacing, as stored in Envelope channels.
export function envelope({x:xs,y:ys,t,c,b},x){
  const k=xs.length;
  if(!k)return 0;if(k===1||x<=xs[0])return ys[0];if(x>=xs[k-1])return ys[k-1];
  let i=k-2;while(i>0&&xs[i]>x)i--;
  const h=xs[i+1]-xs[i],s=(x-xs[i])/h;
  const tan=(j,out)=>{
    if(j===0)return (ys[1]-ys[0])*(1-t[0]);
    if(j===k-1)return (ys[j]-ys[j-1])*(1-t[j]);
    const d0=ys[j]-ys[j-1],d1=ys[j+1]-ys[j],hp=xs[j]-xs[j-1],hn=xs[j+1]-xs[j],q=.5*(1-t[j]);
    return out?q*((1+b[j])*(1+c[j])*d0+(1-b[j])*(1-c[j])*d1)*2*hn/(hp+hn)
              :q*((1+b[j])*(1-c[j])*d0+(1-b[j])*(1+c[j])*d1)*2*hp/(hp+hn)};
  const s2=s*s,s3=s2*s;
  return Math.fround((2*s3-3*s2+1)*ys[i]+(s3-2*s2+s)*tan(i,true)+(3*s2-2*s3)*ys[i+1]+(s3-s2)*tan(i+1,false));
}
