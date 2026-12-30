# Runs the ORIGINAL MotionSet and MotionSetBlender code (32-bit) on the cases of motion.mjs and saves the matrices.
# usage (from 32-bit PowerShell): motion.ps1 WEBPORT_DIR
param([string]$Root)
$src=@'
using System;using System.IO;using System.Text;using System.Globalization;using System.Collections.Generic;using System.Runtime.InteropServices;
public static class Mo{
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryExW(string f,IntPtr h,uint fl);
  [DllImport("kernel32",CharSet=CharSet.Unicode)]static extern bool SetDllDirectoryW(string d);
  [DllImport("kernel32")]static extern bool VirtualProtect(IntPtr a,UIntPtr n,uint p,out uint o);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr Get(IntPtr t,int i);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate float GetF(IntPtr t);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate int Zero(IntPtr t);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate int Zero1(IntPtr t,int i);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr Init(IntPtr t);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate void Keys(IntPtr t,IntPtr k,int n);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate void Ends(IntPtr t,float a,float b);
  [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr Mat(IntPtr t,IntPtr r,int i);
  static List<Delegate> keep=new List<Delegate>();static float time;static IntPtr item,valueObj;static IntPtr[] kid=new IntPtr[4];
  static IntPtr FP(Delegate d){keep.Add(d);return Marshal.GetFunctionPointerForDelegate(d);}
  static IntPtr Mem(int n){IntPtr p=Marshal.AllocHGlobal(n);for(int i=0;i<n;i+=4)Marshal.WriteInt32(p,i,0);return p;}
  static T Fn<T>(IntPtr m,int o){return (T)(object)Marshal.GetDelegateForFunctionPointer(new IntPtr(m.ToInt32()+o),typeof(T));}
  static void Patch(IntPtr m,int o,Delegate d){IntPtr a=new IntPtr(m.ToInt32()+o);uint old;VirtualProtect(a,(UIntPtr)4,4,out old);Marshal.WriteIntPtr(a,FP(d));}
  static void F(IntPtr p,int o,float v){Marshal.WriteInt32(p,o,BitConverter.ToInt32(BitConverter.GetBytes(v),0));}
  public static string Run(string root){
    string eng=Path.GetFullPath(Path.Combine(root,"../Audiosurf full/engine"));SetDllDirectoryW(eng);
    IntPtr m=LoadLibraryExW(Path.Combine(eng,"channels\\4DD461D0-7C4E-45EF-91AB-F211F9B920F2.dll"),IntPtr.Zero,0),b=LoadLibraryExW(Path.Combine(eng,"channels\\8360311B-789B-4C30-896E-D3B77775044A.dll"),IntPtr.Zero,0);
    if(m==IntPtr.Zero||b==IntPtr.Zero)return "load failed "+Marshal.GetLastWin32Error();
    Get list=(t,i)=>item,child=(t,i)=>valueObj,blendChild=(t,i)=>kid[i];Patch(m,0x5060,list);Patch(m,0x5090,child);Patch(b,0x20d4,blendChild);
    GetF g=t=>time;Zero z=t=>0;Zero1 z1=(t,i)=>0;IntPtr vt=Mem(0x100);Marshal.WriteIntPtr(vt,0x44,FP(g));Marshal.WriteIntPtr(vt,0xb8,FP(z));Marshal.WriteIntPtr(vt,0xd0,FP(z));valueObj=Mem(16);Marshal.WriteIntPtr(valueObj,vt);
    // Stand-ins for the two animations of the blender: they return stored matrices and rotations.
    float[][] A=new float[2][],Q=new float[2][];Mat gm=(t,r,i)=>{Marshal.Copy(A[Marshal.ReadInt32(t,4)],0,r,16);return r;},gq=(t,r,i)=>{Marshal.Copy(Q[Marshal.ReadInt32(t,4)],0,r,4);return r;};
    IntPtr vs=Mem(0x100);Marshal.WriteIntPtr(vs,0x44,FP(gm));Marshal.WriteIntPtr(vs,0x8c,FP(z1));Marshal.WriteIntPtr(vs,0x98,FP(gq));
    for(int i=0;i<2;i++){kid[i]=Mem(16);Marshal.WriteIntPtr(kid[i],vs);Marshal.WriteInt32(kid[i],4,i);}kid[2]=valueObj;kid[3]=IntPtr.Zero;
    IntPtr set=Mem(0x200),mix=Mem(0x200),res=Mem(64);for(int i=0;i<16;i+=5){F(set,0x7c+i*4,1);F(mix,0x7c+i*4,1);}F(set,0xe0,1);Marshal.WriteByte(set,0xf8,1);
    var init=Fn<Init>(m,0x2ee0);var keys=Fn<Keys>(m,0x3db0);var ends=Fn<Ends>(m,0x3a50);var get=Fn<Mat>(m,0x21c0);var blend=Fn<Mat>(b,0x1770);
    var bins=new Dictionary<string,byte[]>();var ms=new List<float[]>();var qs=new List<float[]>();var o=new MemoryStream();string was="";CultureInfo I=CultureInfo.InvariantCulture;int nb=0;
    foreach(string line in File.ReadAllLines(root+"/re/motion/cases.txt")){
      string[] c=line.Split(' ');float[] r=new float[16];
      if(c[0]=="blend"){for(int i=0;i<2;i++){int k=int.Parse(c[1+i]);A[i]=ms[k];Q[i]=qs[k];}time=float.Parse(c[3],I);blend(mix,res,0);nb++;Marshal.Copy(res,r,0,16);}
      else{
        float s=float.Parse(c[3],I),e=float.Parse(c[4],I);string id=c[0]+c[1];
        if(id!=was){was=id;if(!bins.ContainsKey(c[0]))bins[c[0]]=File.ReadAllBytes(root+"/web/assets/"+c[0]+".bin");int n=int.Parse(c[2]);IntPtr k=Mem(n*44);Marshal.Copy(bins[c[0]],int.Parse(c[1]),k,n*44);
          item=Mem(0x180);init(item);Marshal.WriteByte(item,0x175,0);Marshal.WriteIntPtr(item,0x168,valueObj);keys(item,k,n);Marshal.FreeHGlobal(k);F(set,0xe4,s);F(set,0xe8,e);ends(item,s,e-1);}
        time=float.Parse(c[5],I);get(set,res,0);Marshal.Copy(res,r,0,16);float[] q=new float[4];Marshal.Copy(new IntPtr(item.ToInt32()+0x154),q,0,4);ms.Add(r);qs.Add(q);}
      byte[] w=new byte[64];Buffer.BlockCopy(r,0,w,0,64);o.Write(w,0,64);}
    File.WriteAllBytes(root+"/web/test/motion.bin",o.ToArray());return ms.Count+" moments, "+nb+" blends";}
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';Add-Type -TypeDefinition $src -CompilerParameters $p
[Mo]::Run($Root)
