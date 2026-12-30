# Runs the original shader texts with Direct3D 9 and the game's own d3dx9_25.dll. Needs 32-bit PowerShell. Writes web/test/effects.bin:
# for each shader a 64x48 picture and a 32x24 picture (BGRA rows) drawn from the same 64x48 test picture.
param([string]$Root)
$ErrorActionPreference='Stop'
Add-Type -ReferencedAssemblies System.Windows.Forms @'
using System;using System.IO;using System.Text;using System.Globalization;using System.Runtime.InteropServices;
public static class Fx{
  [DllImport("d3d9.dll")]static extern IntPtr Direct3DCreate9(uint v);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr LoadLibrary(string s);
  [DllImport("d3dx9_25.dll")]static extern int D3DXCreateEffect(IntPtr dev,byte[] src,int len,IntPtr def,IntPtr inc,uint flags,IntPtr pool,out IntPtr fx,out IntPtr err);
  [StructLayout(LayoutKind.Sequential)]struct PP{public int w,h,fmt,count,ms,msq,swap;public IntPtr wnd;public int windowed,ads,adsf,flags,hz,interval;}
  delegate int D0(IntPtr t);delegate int DI(IntPtr t,int a);delegate int DII(IntPtr t,int a,int b);delegate int DIII(IntPtr t,int a,int b,int c);delegate int DIP(IntPtr t,int a,IntPtr b);delegate int DPP(IntPtr t,IntPtr a,IntPtr b);delegate int DP(IntPtr t,IntPtr a);
  delegate IntPtr GI(IntPtr t,int a);delegate IntPtr GS(IntPtr t,IntPtr parent,[MarshalAs(UnmanagedType.LPStr)]string s);delegate int DB(IntPtr t,out int n,int f);delegate int DF(IntPtr t,IntPtr h,float f);delegate int DV(IntPtr t,IntPtr h,float[] v);
  delegate int CD(IntPtr t,int ad,int ty,IntPtr wnd,int fl,ref PP pp,out IntPtr dev);delegate int CT(IntPtr t,int w,int h,int lv,int us,int f,int pool,out IntPtr o,IntPtr s);delegate int CR(IntPtr t,int w,int h,int f,int ms,int q,int lk,out IntPtr o,IntPtr s);delegate int CO(IntPtr t,int w,int h,int f,int pool,out IntPtr o,IntPtr s);
  delegate int LT(IntPtr t,int lv,int[] r,IntPtr rc,int fl);delegate int LS(IntPtr t,int[] r,IntPtr rc,int fl);delegate int CL(IntPtr t,int n,IntPtr r,int fl,int c,float z,int s);delegate int DU(IntPtr t,int p,int n,float[] v,int st);
  static T M<T>(IntPtr o,int i){return (T)(object)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(Marshal.ReadIntPtr(o),i*4),typeof(T));}
  static void Ok(int r,string s){if(r!=0)throw new Exception(s+" 0x"+r.ToString("x8"));}
  static float F(string s){return float.Parse(s,CultureInfo.InvariantCulture);}
  public static byte[] Picture(int w,int h){var p=new byte[w*h*4];uint s=12345;for(int y=0;y<h;y++)for(int x=0;x<w;x++)for(int c=0;c<4;c++){s=s*1103515245+12345;int n=(int)(s>>16&63);int b=c==0?x*3:c==1?y*4:c==2?((x/8+y/8)%2)*150:0;p[(y*w+x)*4+c]=(byte)Math.Min(255,b+n);}return p;}
  public static string Run(string root,string dll){
    if(LoadLibrary(dll)==IntPtr.Zero)throw new Exception("d3dx9_25.dll");var log=new StringBuilder();const int W=64,H=48;
    var form=new System.Windows.Forms.Form();var d3d=Direct3DCreate9(32);var pp=new PP{w=W,h=H,fmt=0,count=1,swap=1,wnd=form.Handle,windowed=1};IntPtr dev;Ok(M<CD>(d3d,16)(d3d,0,1,form.Handle,0x40,ref pp,out dev),"CreateDevice");
    IntPtr tex;Ok(M<CT>(dev,23)(dev,W,H,1,0,22,1,out tex,IntPtr.Zero),"CreateTexture");var pic=Picture(W,H);var lr=new int[2];Ok(M<LT>(tex,19)(tex,0,lr,IntPtr.Zero,0),"Lock");for(int y=0;y<H;y++)Marshal.Copy(pic,y*W*4,new IntPtr(lr[1]+y*lr[0]),W*4);M<DI>(tex,20)(tex,0);
    var cases=File.ReadAllLines(root+"/re/fx/cases.txt");var all=new MemoryStream();
    for(int c=0;c<cases.Length;c++){
      var src=File.ReadAllBytes(root+"/re/fx/"+c+".fx");IntPtr fx,err;int r=D3DXCreateEffect(dev,src,src.Length,IntPtr.Zero,IntPtr.Zero,0,IntPtr.Zero,out fx,out err);
      if(r!=0){log.AppendLine(c+": "+(err!=IntPtr.Zero?Marshal.PtrToStringAnsi(M<GI2>(err,3)(err)):r.ToString("x8")));all.Write(new byte[(W*H+W*H/4)*4],0,(W*H+W*H/4)*4);continue;}
      var half=cases[c].Split('|');var v=half[0].Split(' ');
      for(int i=0;i<v.Length;i++){var h=M<GS>(fx,10)(fx,IntPtr.Zero,"CHANNELVALUE"+i);if(h!=IntPtr.Zero)Ok(M<DF>(fx,30)(fx,h,F(v[i])),"SetFloat");}
      if(half[1]!=""){var q=half[1].Split(';');for(int i=0;i<q.Length;i++){var h=M<GS>(fx,10)(fx,IntPtr.Zero,"CHANNELVECTOR"+i);var a=q[i].Split(' ');if(h!=IntPtr.Zero)Ok(M<DV>(fx,34)(fx,h,new float[]{F(a[0]),F(a[1]),F(a[2]),1}),"SetVector");}}
      Ok(M<DPP>(fx,52)(fx,M<GS>(fx,10)(fx,IntPtr.Zero,"COLORMAP0"),tex),"SetTexture");Ok(M<DP>(fx,58)(fx,M<GI>(fx,12)(fx,0)),"SetTechnique");
      for(int k=1;k<=2;k++){int w=W/k,hh=H/k;IntPtr rt,sy;Ok(M<CR>(dev,28)(dev,w,hh,21,0,0,0,out rt,IntPtr.Zero),"CreateRenderTarget");Ok(M<CO>(dev,36)(dev,w,hh,21,2,out sy,IntPtr.Zero),"Offscreen");
        Ok(M<DIP>(dev,37)(dev,0,rt),"SetRenderTarget");M<CL>(dev,43)(dev,0,IntPtr.Zero,1,0,1,0);Ok(M<D0>(dev,41)(dev),"BeginScene");
        M<DII>(dev,57)(dev,7,0);M<DII>(dev,57)(dev,27,0);foreach(int a in new[]{1,2})M<DIII>(dev,69)(dev,0,a,3);
        int n;Ok(M<DB>(fx,63)(fx,out n,0),"Begin");Ok(M<DI>(fx,64)(fx,0),"BeginPass");M<DI>(dev,89)(dev,0x144);
        float A=-.5f,X=w-.5f,Y=hh-.5f;float o=BitConverter.ToSingle(new byte[]{255,255,255,0},0);
        Ok(M<DU>(dev,83)(dev,5,2,new float[]{A,A,.5f,1,o,0,0, X,A,.5f,1,o,1,0, A,Y,.5f,1,o,0,1, X,Y,.5f,1,o,1,1},28),"Draw "+c);
        M<D0>(fx,66)(fx);M<D0>(fx,67)(fx);Ok(M<D0>(dev,42)(dev),"EndScene");Ok(M<DPP>(dev,32)(dev,rt,sy),"GetRenderTargetData");
        Ok(M<LS>(sy,13)(sy,lr,IntPtr.Zero,0x10),"LockRect");var row=new byte[w*4];for(int y=0;y<hh;y++){Marshal.Copy(new IntPtr(lr[1]+y*lr[0]),row,0,w*4);all.Write(row,0,w*4);}M<D0>(sy,14)(sy);M<D0>(rt,2)(rt);M<D0>(sy,2)(sy);}
      M<D0>(fx,2)(fx);}
    File.WriteAllBytes(root+"/web/test/effects.bin",all.ToArray());File.WriteAllBytes(root+"/web/test/effects.src",pic);log.AppendLine(cases.Length+" shaders, "+all.Length+" bytes");return log.ToString();}
  delegate IntPtr GI2(IntPtr t);
}
'@
[Fx]::Run($Root,(Join-Path $Root '../Audiosurf full/engine/d3dx9_25.dll'))
