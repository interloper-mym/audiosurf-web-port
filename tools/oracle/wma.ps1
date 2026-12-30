# Decodes a WMA file with the ORIGINAL basswma.dll (32-bit) to 16-bit samples.
# usage (32-bit PowerShell): wma.ps1 ENGINE_DIR LIST_FILE OUT_DIR SECONDS   (one song path per line; writes 0.pcm, 1.pcm, ...)
param($Engine,$List,$Out,[int]$Sec)
$src=@'
using System;using System.IO;using System.Runtime.InteropServices;
public static class W{
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryW(string f);
 [DllImport("kernel32")]static extern IntPtr GetProcAddress(IntPtr h,string n);
 delegate int Init(int dev,int freq,int fl,IntPtr w,IntPtr g);
 [UnmanagedFunctionPointer(CallingConvention.StdCall,CharSet=CharSet.Unicode)]delegate int Create(int mem,string f,long o,long l,uint fl);
 delegate int Data(int h,IntPtr b,uint len);delegate int Free(int h);delegate long Len(int h,int mode);delegate int Info(int h,int[] i);delegate int Err();
 static IntPtr m,w;static T F<T>(IntPtr l,string n)where T:class{return Marshal.GetDelegateForFunctionPointer(GetProcAddress(l,n),typeof(T)) as T;}
 public static void Go(string eng,string[] songs,string o,int sec){
  Directory.SetCurrentDirectory(eng);m=LoadLibraryW(Path.Combine(eng,"bass.dll"));w=LoadLibraryW(Path.Combine(eng,"basswma.dll"));if(m==IntPtr.Zero||w==IntPtr.Zero){Console.WriteLine("load failed");return;}
  Err err=F<Err>(m,"BASS_ErrorGetCode");if(F<Init>(m,"BASS_Init")(0,44100,0,IntPtr.Zero,IntPtr.Zero)==0){Console.WriteLine("init error "+err());return;}
  Create cr=F<Create>(w,"BASS_WMA_StreamCreateFile");Data data=F<Data>(m,"BASS_ChannelGetData");byte[] a=new byte[65536];IntPtr p=Marshal.AllocHGlobal(65536);
  for(int i=0;i<songs.Length;i++){int h=cr(0,songs[i],0,0,0x80200000);if(h==0){Console.WriteLine(i+" open error "+err());continue;}
   int[] inf=new int[8];F<Info>(m,"BASS_ChannelGetInfo")(h,inf);long want=(long)sec*inf[0]*inf[1]*2,got=0;using(var f=File.Create(Path.Combine(o,i+".pcm")))while(got<want){int n=data(h,p,65536);if(n<=0)break;Marshal.Copy(p,a,0,n);f.Write(a,0,n);got+=n;}
   Console.WriteLine(i+" rate "+inf[0]+" channels "+inf[1]+" length "+F<Len>(m,"BASS_ChannelGetLength")(h,0)+" got "+got);F<Free>(m,"BASS_StreamFree")(h);}
 }
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';Add-Type -TypeDefinition $src -CompilerParameters $p
[W]::Go($Engine,[IO.File]::ReadAllLines($List),$Out,$Sec)
