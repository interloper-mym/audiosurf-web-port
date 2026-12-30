# Asks the ORIGINAL d3dx9_25.dll for the shapes the game's Primitive channels use, and prints them as JSON.
# usage (32-bit PowerShell): shapes.ps1 ENGINE_DIR OUT.json
param($Engine,$Out)
$src=@'
using System;using System.IO;using System.Text;using System.Globalization;using System.Runtime.InteropServices;
public static class S{
 [DllImport("kernel32",CharSet=CharSet.Unicode)]static extern IntPtr LoadLibraryW(string f);
 [DllImport("kernel32")]static extern IntPtr GetProcAddress(IntPtr h,string n);
 [DllImport("d3d9")]static extern IntPtr Direct3DCreate9(uint v);
 [DllImport("user32")]static extern IntPtr GetDesktopWindow();
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate int CreateDevice(IntPtr t,uint a,int type,IntPtr w,uint fl,int[] pp,out IntPtr dev);
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate int Box(IntPtr d,float w,float h,float z,out IntPtr m,IntPtr adj);
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate int Sphere(IntPtr d,float r,uint sl,uint st,out IntPtr m,IntPtr adj);
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate int Cyl(IntPtr d,float r1,float r2,float l,uint sl,uint st,out IntPtr m,IntPtr adj);
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate uint Get(IntPtr t);
 [UnmanagedFunctionPointer(CallingConvention.StdCall)]delegate int Lock(IntPtr t,uint fl,out IntPtr p);
 static T V<T>(IntPtr o,int off)where T:class{return Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(Marshal.ReadIntPtr(o),off),typeof(T)) as T;}
 static string Dump(IntPtr m){
  int nf=(int)V<Get>(m,0x10)(m),nv=(int)V<Get>(m,0x14)(m),fvf=(int)V<Get>(m,0x18)(m);IntPtr p;V<Lock>(m,0x3c)(m,0x10,out p);float[] f=new float[nv*6];Marshal.Copy(p,f,0,f.Length);V<Get>(m,0x40)(m);
  V<Lock>(m,0x44)(m,0x10,out p);short[] x=new short[nf*3];Marshal.Copy(p,x,0,x.Length);V<Get>(m,0x48)(m);
  var s=new StringBuilder("{\"fvf\":"+fvf+",\"v\":[");for(int i=0;i<f.Length;i++)s.Append(i>0?",":"").Append(f[i].ToString("R",CultureInfo.InvariantCulture));s.Append("],\"i\":[");for(int i=0;i<x.Length;i++)s.Append(i>0?",":"").Append(x[i]);return s+"]}";}
 public static string Go(string eng,string o){
  IntPtr h=LoadLibraryW(Path.Combine(eng,"d3dx9_25.dll"));if(h==IntPtr.Zero)return "load failed";
  IntPtr d=Direct3DCreate9(32),dev;int[] pp=new int[14];pp[0]=pp[1]=16;pp[3]=1;pp[6]=1;pp[7]=(int)GetDesktopWindow();pp[8]=1;
  int r=V<CreateDevice>(d,0x40)(d,0,4,GetDesktopWindow(),0x20,pp,out dev);if(r!=0)return "device error "+r.ToString("x");
  IntPtr m;var s=new StringBuilder("{");
  (Marshal.GetDelegateForFunctionPointer(GetProcAddress(h,"D3DXCreateBox"),typeof(Box)) as Box)(dev,1,1,1,out m,IntPtr.Zero);s.Append("\"box\":"+Dump(m));
  (Marshal.GetDelegateForFunctionPointer(GetProcAddress(h,"D3DXCreateSphere"),typeof(Sphere)) as Sphere)(dev,1,8,4,out m,IntPtr.Zero);s.Append(",\"sphere4\":"+Dump(m));
  File.WriteAllText(o,s+"}");return "ok";}
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';Add-Type -TypeDefinition $src -CompilerParameters $p
[S]::Go($Engine,$Out)
