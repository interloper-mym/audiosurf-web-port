# Evaluates every formula with the ORIGINAL kFORMULA code. Writes one line per formula: valid, results for each input set, children read.
# usage (32-bit PowerShell): expression.ps1 ENGINE_DIR FORMULAS.lst OUT.txt CTOR SETFORMULA EVALUATE IAT_GETCHILD (hex offsets)
param($Engine,$In,$Out,$Ctor,$Set,$Eval,$Iat)
$src=@'
using System;using System.IO;using System.Text;using System.Collections.Generic;using System.Globalization;using System.Runtime.InteropServices;
public static class ExprOracle{
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryExW(string f,IntPtr h,uint fl);
 [DllImport("kernel32",CharSet=CharSet.Unicode)]static extern bool SetDllDirectoryW(string d);
 [DllImport("kernel32")]static extern bool VirtualProtect(IntPtr a,UIntPtr n,uint p,out uint o);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr GetChild(IntPtr t,int i);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate float GetF(IntPtr t);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate IntPtr Ctor(IntPtr t);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate byte SetFormula(IntPtr t,IntPtr s);
 [UnmanagedFunctionPointer(CallingConvention.ThisCall)]delegate float Evaluate(IntPtr t,IntPtr c);
 static List<Delegate> keep=new List<Delegate>();static int set;static int mask;
 static readonly float[] pick={0f,1f,-1f,.5f,2.5f,-3.75f,7f,100.25f};
 public static float Val(int s,int i){return pick[(s*5+i*3+(s*i)%7)%8];}
 public static string Go(string eng,string inp,string o,int ct,int sf,int ev,int iat){
  SetDllDirectoryW(eng);LoadLibraryExW(Path.Combine(eng,"channels\\BE69CCC4-CFC1-4362-AC81-767D199BBFC3.dll"),IntPtr.Zero,0);IntPtr m=LoadLibraryExW(Path.Combine(eng,"channels\\4DF6BAF0-3AED-407A-926F-35B2BBB62D0C.dll"),IntPtr.Zero,0);
  if(m==IntPtr.Zero)return "load failed "+Marshal.GetLastWin32Error();int b=m.ToInt32();
  IntPtr vt=Marshal.AllocHGlobal(0x100);for(int i=0;i<64;i++)Marshal.WriteIntPtr(vt,i*4,IntPtr.Zero);
  GetF g=t=>{int i=Marshal.ReadInt32(t,4);mask|=1<<i;return Val(set,i);};IntPtr[] obj=new IntPtr[27];
  GetChild gc=(t,i)=>i>=0&&i<26?obj[i]:IntPtr.Zero;keep.Add(g);keep.Add(gc);Marshal.WriteIntPtr(vt,0x44,Marshal.GetFunctionPointerForDelegate(g));
  for(int i=0;i<27;i++){obj[i]=Marshal.AllocHGlobal(0x6000);for(int k=0;k<0x6000;k+=4)Marshal.WriteInt32(obj[i],k,0);Marshal.WriteIntPtr(obj[i],vt);Marshal.WriteInt32(obj[i],4,i);}
  uint old;IntPtr slot=new IntPtr(b+iat);VirtualProtect(slot,(UIntPtr)4,4,out old);Marshal.WriteIntPtr(slot,Marshal.GetFunctionPointerForDelegate(gc));
  Ctor c=(Ctor)Marshal.GetDelegateForFunctionPointer(new IntPtr(b+ct),typeof(Ctor));SetFormula s=(SetFormula)Marshal.GetDelegateForFunctionPointer(new IntPtr(b+sf),typeof(SetFormula));Evaluate e=(Evaluate)Marshal.GetDelegateForFunctionPointer(new IntPtr(b+ev),typeof(Evaluate));
  IntPtr f=Marshal.AllocHGlobal(0x7000);for(int k=0;k<0x7000;k+=4)Marshal.WriteInt32(f,k,0);c(f);int n=0;
  using(StreamWriter w=new StreamWriter(o))foreach(string line in File.ReadAllText(inp,Encoding.GetEncoding(28591)).Split('\n')){n++;
   string u=line.ToUpperInvariant();if(System.Text.RegularExpressions.Regex.IsMatch(u,"TC|OLD|RAND|TICK")){w.Write("skip\n");continue;}
   IntPtr z=Marshal.StringToHGlobalAnsi(line);byte ok=s(f,z);StringBuilder r=new StringBuilder(ok.ToString());int all=0;
   for(set=0;set<8;set++){mask=0;float v=e(f,obj[26]);all|=mask;r.Append(' ').Append(v.ToString("R",CultureInfo.InvariantCulture));}
   w.Write(r.Append(' ').Append(all).Append('\n').ToString());Marshal.FreeHGlobal(z);}
  return n+" formulas";}
}
'@
$p=New-Object System.CodeDom.Compiler.CompilerParameters;$p.GenerateInMemory=$true;$p.CompilerOptions='/platform:x86';$p.ReferencedAssemblies.Add('System.dll')|Out-Null;Add-Type -TypeDefinition $src -CompilerParameters $p
[ExprOracle]::Go($Engine,$In,$Out,[Convert]::ToInt32($Ctor,16),[Convert]::ToInt32($Set,16),[Convert]::ToInt32($Eval,16),[Convert]::ToInt32($Iat,16))
