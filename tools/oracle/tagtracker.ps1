# Runs the ORIGINAL tagtracker code (32-bit) on a cached song and saves its rings.
# usage (32-bit PowerShell): tagtracker.ps1 ENGINE_DIR SONG.ash OUT.bin SPEED MINSPEED SIDEWINDER LEGACY PRECISION(24|53)
param($Engine,$Ash,$Out,[single]$Speed,[single]$Min,[single]$Side,[single]$Legacy,[int]$Prec)
$src=@'
using System;using System.IO;using System.Collections.Generic;using System.Runtime.InteropServices;
public static class Oracle{
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryExW(string f,IntPtr h,uint fl);
 [DllImport("kernel32",CharSet=CharSet.Unicode)]static extern bool SetDllDirectoryW(string d);
 [DllImport("kernel32")]static extern bool VirtualProtect(IntPtr a,UIntPtr n,uint p,out uint o);
 [DllImport("msvcr71",CallingConvention=CallingConvention.Cdecl)]static extern uint _controlfp(uint n,uint m);
 [DllImport("msvcr71",CallingConvention=CallingConvention.Cdecl)]static extern void srand(uint s);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr GetChild(IntPtr t,int i);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate float GetF(IntPtr t);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate void SetF(IntPtr t,float v);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate void SetV(IntPtr t,float x,float y,float z);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate void Run(IntPtr t);
 static List<Delegate> keep=new List<Delegate>();static float[] val=new float[31];static IntPtr[] obj=new IntPtr[31];static float[] song;
 static float[] ring=new float[0];static int R(){return (int)val[7];}
 static void Put(int c,float v){int i=R()*9+c;if(i>=ring.Length)Array.Resize(ref ring,Math.Max(i+9,ring.Length*2));ring[i]=v;}
 static float Env(float[] X,float[] Y,float[] T,float x){int k=X.Length;if(x<=X[0])return Y[0];if(x>=X[k-1])return Y[k-1];int i=k-2;while(i>0&&X[i]>x)i--;
  double h=(double)X[i+1]-X[i],s=(x-(double)X[i])/h,s2=s*s,s3=s2*s;return (float)((2*s3-3*s2+1)*Y[i]+(s3-2*s2+s)*Tan(X,Y,T,i,true)+(3*s2-2*s3)*Y[i+1]+(s3-s2)*Tan(X,Y,T,i+1,false));}
 static double Tan(float[] X,float[] Y,float[] T,int j,bool o){int k=X.Length;if(j==0)return ((double)Y[1]-Y[0])*(1-T[0]);if(j==k-1)return ((double)Y[j]-Y[j-1])*(1-T[j]);
  double d0=(double)Y[j]-Y[j-1],d1=(double)Y[j+1]-Y[j],hp=(double)X[j]-X[j-1],hn=(double)X[j+1]-X[j],q=.5*(1-T[j]);return q*(d0+d1)*2*(o?hn:hp)/(hp+hn);}
 public static string Go(string eng,string ash,string o,float speed,float min,float side,float legacy,int prec){
  byte[] b=File.ReadAllBytes(ash);song=new float[b.Length/4];Buffer.BlockCopy(b,0,song,0,song.Length*4);
  SetDllDirectoryW(eng);IntPtr m=LoadLibraryExW(Path.Combine(eng,"channels\\18616469-E3A9-4AD7-AF1B-C3FABC25E831.dll"),IntPtr.Zero,0);
  if(m==IntPtr.Zero)return "load failed "+Marshal.GetLastWin32Error();
  IntPtr vt=Marshal.AllocHGlobal(0x80);for(int i=0;i<32;i++)Marshal.WriteIntPtr(vt,i*4,IntPtr.Zero);
  GetF g=t=>{int i=Marshal.ReadInt32(t,4);if(i==2){int s=(int)val[1];return s<song.Length?song[s]:0;}
   if(i==25)return Env(new float[]{0f,.400000006f,.5f,.600000024f,1f},new float[]{.699999988f,.5f,0f,-.5f,-.699999988f},new float[]{1,0,0,0,1},val[24]);
   if(i==30)return Env(new float[]{0f,60f},new float[]{0f,BitConverter.ToSingle(new byte[]{0xf0,0,0xaa,0x3b},0)},new float[]{0,0},val[29]);return val[i];};
  SetF sf=(t,v)=>{int i=Marshal.ReadInt32(t,4);if(i==10)Put(6,v);else if(i==11)Put(7,v);else if(i==12)Put(8,v);else val[i]=v;};
  SetV sv=(t,x,y,z)=>{int i=Marshal.ReadInt32(t,4);int c=i==8?0:3;Put(c,x);Put(c+1,y);Put(c+2,z);};
  GetChild gc=(t,i)=>obj[i];keep.AddRange(new Delegate[]{g,sf,sv,gc});
  Marshal.WriteIntPtr(vt,0x44,Marshal.GetFunctionPointerForDelegate(g));Marshal.WriteIntPtr(vt,0x48,Marshal.GetFunctionPointerForDelegate(sv));Marshal.WriteIntPtr(vt,0x4c,Marshal.GetFunctionPointerForDelegate(sf));
  for(int i=0;i<31;i++){obj[i]=Marshal.AllocHGlobal(16);Marshal.WriteIntPtr(obj[i],vt);Marshal.WriteInt32(obj[i],4,i);}
  val[0]=song.Length;val[3]=speed;val[4]=min;val[5]=1f/43.06640625f;val[6]=side;val[26]=legacy;val[27]=legacy;
  IntPtr iat=new IntPtr(m.ToInt32()+0xd2b0);uint old;VirtualProtect(iat,(UIntPtr)4,4,out old);Marshal.WriteIntPtr(iat,Marshal.GetFunctionPointerForDelegate(gc));
  Run r=(Run)Marshal.GetDelegateForFunctionPointer(new IntPtr(m.ToInt32()+0x2790),typeof(Run));
  srand(1);_controlfp(prec==24?0x20000u:0x10000u,0x30000u);r(obj[0]);_controlfp(0x10000u,0x30000u);
  int n=R()+1;byte[] w=new byte[4*(31+n*9)];Buffer.BlockCopy(val,0,w,0,124);Buffer.BlockCopy(ring,0,w,124,n*36);File.WriteAllBytes(o,w);
  return "rings "+n+" maxima "+val[13]+" bestMax "+val[14]+" y "+val[15]+".."+val[17]+" x "+val[19]+".."+val[20]+" z "+val[21]+".."+val[22]+" baseline "+val[28];}
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';Add-Type -TypeDefinition $src -CompilerParameters $p
[Oracle]::Go($Engine,$Ash,$Out,$Speed,$Min,$Side,$Legacy,$Prec)
