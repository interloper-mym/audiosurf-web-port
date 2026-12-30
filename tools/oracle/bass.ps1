# Runs the ORIGINAL bass.dll (32-bit) on a song and saves what the game's analysis saw.
# usage (32-bit PowerShell): bass.ps1 ENGINE_DIR SONG OUT_PREFIX PCM_SECONDS
# Writes OUT.pcm (16-bit samples, first PCM_SECONDS), OUT.fft (512 floats per step for those samples)
# and OUT.sum (intensity per step, whole song: 12 bands of 42 bins from bin 1, mean square root).
param($Engine,$Song,$Out,[int]$Sec)
$src=@'
using System;using System.IO;using System.Runtime.InteropServices;
public static class B{
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryW(string f);
 [DllImport("kernel32")]static extern IntPtr GetProcAddress(IntPtr h,string n);
 delegate int Init(int dev,int freq,int fl,IntPtr w,IntPtr g);
 [UnmanagedFunctionPointer(CallingConvention.StdCall,CharSet=CharSet.Unicode)]delegate int Create(int mem,string f,long o,long l,uint fl);
 delegate int Data(int h,IntPtr b,uint len);delegate int Free(int h);delegate long Len(int h,int mode);delegate double B2S(int h,long b);delegate int Info(int h,int[] i);delegate int Err();delegate int Ver();
 static IntPtr m;static T F<T>(string n)where T:class{return Marshal.GetDelegateForFunctionPointer(GetProcAddress(m,n),typeof(T)) as T;}
 public static string Go(string eng,string song,string o,int sec){
  m=LoadLibraryW(Path.Combine(eng,"bass.dll"));if(m==IntPtr.Zero)return "load failed";
  Init init=F<Init>("BASS_Init");Create cr=F<Create>("BASS_StreamCreateFile");Data data=F<Data>("BASS_ChannelGetData");Free free=F<Free>("BASS_StreamFree");Err err=F<Err>("BASS_ErrorGetCode");
  if(init(0,44100,0,IntPtr.Zero,IntPtr.Zero)==0)return "init error "+err();
  int h=cr(0,song,0,0,0x80200000);if(h==0)return "open error "+err();
  int[] inf=new int[8];F<Info>("BASS_ChannelGetInfo")(h,inf);double len=F<B2S>("BASS_ChannelBytes2Seconds")(h,F<Len>("BASS_ChannelGetLength")(h,0));
  int freq=inf[0],ch=inf[1],bytes=1024*ch*2,want=sec*freq/1024;IntPtr p=Marshal.AllocHGlobal(65536);byte[] a=new byte[65536];
  using(var f=File.Create(o+".pcm"))for(int i=0;i<want;i++){int n=data(h,p,(uint)bytes);if(n<=0)break;Marshal.Copy(p,a,0,n);f.Write(a,0,n);}
  free(h);h=cr(0,song,0,0,0x80200000);float[] v=new float[512];int steps=0,last=0,count=(int)Math.Floor((float)len*43.06640625f);
  using(var f=new BinaryWriter(File.Create(o+".fft")))using(var g=new BinaryWriter(File.Create(o+".sum")))while(steps<count){int n=data(h,p,0x80000002);if(n<=0)break;last=n;Marshal.Copy(p,v,0,512);
   if(steps<want)foreach(float x in v)f.Write(x);
   float sum=0;for(int k=0;k<12;k++){float s=0;for(int q=0;q<42;q++)s+=(float)Math.Sqrt(v[1+k*42+q]);s/=42f;if(!(s>5))sum+=s;}g.Write(sum);steps++;}
  return "version "+F<Ver>("BASS_GetVersion")().ToString("x")+" freq "+freq+" channels "+ch+" length "+len+" count "+count+" steps "+steps+" last read "+last;}
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';Add-Type -TypeDefinition $src -CompilerParameters $p
[B]::Go($Engine,$Song,$Out,$Sec)
