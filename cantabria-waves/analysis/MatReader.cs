using System; using System.IO; using System.IO.Compression; using System.Collections.Generic; using System.Text;
public class MV { public string Name; public int Cls; public int[] Dims; public double[] D; public string Str; public SortedDictionary<string,MV> F; }
public static class Mat {
 public static Dictionary<string,MV> Load(string p){ var b=File.ReadAllBytes(p); var r=new Dictionary<string,MV>();
  if(Encoding.ASCII.GetString(b,0,10)!="MATLAB 5.0") throw new Exception("not v5: "+Encoding.ASCII.GetString(b,0,20));
  int o=128; while(o+8<=b.Length){ int t=BitConverter.ToInt32(b,o), n=BitConverter.ToInt32(b,o+4); byte[] e; int s;
   if(t==15){ var ms=new MemoryStream(b,o+10,n-2); var d=new DeflateStream(ms,CompressionMode.Decompress); var outp=new MemoryStream(); d.CopyTo(outp); e=outp.ToArray(); s=0; o+=8+n; }
   else { e=b; s=o; o+=8+n; }
   int q=s; int ty,len,da; Tag(e,ref q,out ty,out len,out da); if(ty==14){ var v=Matrix(e,da,len); if(v!=null&&!string.IsNullOrEmpty(v.Name)) r[v.Name]=v; } }
  return r; }
 static void Tag(byte[] b,ref int p,out int ty,out int n,out int da){ uint w=BitConverter.ToUInt32(b,p); if((w>>16)!=0){ ty=(int)(w&0xffff); n=(int)(w>>16); da=p+4; p+=8; } else { ty=(int)w; n=BitConverter.ToInt32(b,p+4); da=p+8; p=da+((n+7)/8)*8; } }
 static double[] Num(byte[] b,int ty,int n,int a){ int z=ty==1||ty==2||ty==16?1:ty==3||ty==4||ty==17?2:ty==5||ty==6||ty==7?4:8; int c=n/z; var r=new double[c];
  for(int i=0;i<c;i++){ int q=a+i*z; switch(ty){ case 1:r[i]=(sbyte)b[q];break; case 2:case 16:r[i]=b[q];break; case 3:r[i]=BitConverter.ToInt16(b,q);break; case 4:case 17:r[i]=BitConverter.ToUInt16(b,q);break; case 5:r[i]=BitConverter.ToInt32(b,q);break; case 6:r[i]=BitConverter.ToUInt32(b,q);break; case 7:r[i]=BitConverter.ToSingle(b,q);break; case 9:r[i]=BitConverter.ToDouble(b,q);break; case 12:r[i]=BitConverter.ToInt64(b,q);break; default:r[i]=BitConverter.ToDouble(b,q);break; } } return r; }
 static MV Matrix(byte[] b,int p,int len){ if(len==0) return null; int end=p+len; int ty,n,a; var v=new MV(); Tag(b,ref p,out ty,out n,out a); v.Cls=b[a];
  Tag(b,ref p,out ty,out n,out a); if(ty!=5) return v; var dd=Num(b,ty,n,a); v.Dims=Array.ConvertAll(dd,x=>(int)x);
  Tag(b,ref p,out ty,out n,out a); v.Name=Encoding.ASCII.GetString(b,a,n);
  if(v.Cls==2){ Tag(b,ref p,out ty,out n,out a); int fl=BitConverter.ToInt32(b,a); Tag(b,ref p,out ty,out n,out a); int nf=n/fl; v.F=new SortedDictionary<string,MV>(); var nm=new string[nf];
   for(int i=0;i<nf;i++) nm[i]=Encoding.ASCII.GetString(b,a+i*fl,fl).Split('\0')[0];
   int ne=1; foreach(var x in v.Dims) ne*=x;
   for(int k=0;k<ne;k++) for(int i=0;i<nf;i++){ Tag(b,ref p,out ty,out n,out a); var m=Matrix(b,a,n); if(k==0) v.F[nm[i]]=m; } }
  else if(v.Cls>=4&&v.Cls<=15){ if(p<end){ Tag(b,ref p,out ty,out n,out a); v.D=Num(b,ty,n,a); if(v.Cls==4){ var sb=new StringBuilder(); foreach(var x in v.D) sb.Append((char)x); v.Str=sb.ToString(); } } }
  return v; }
 public static string Show(Dictionary<string,MV> d){ var s=new StringBuilder(); foreach(var k in d) S(s,k.Key,k.Value,"  "); return s.ToString(); }
 static void S(StringBuilder s,string k,MV v,string ind){ if(v==null){ s.AppendLine(ind+k+" []"); return; }
  s.Append(ind+k+" ["+(v.Dims==null?"?":string.Join("x",v.Dims))+"] c"+v.Cls);
  if(v.F!=null){ s.AppendLine(); foreach(var f in v.F) S(s,f.Key,f.Value,ind+"   "); return; }
  if(v.Str!=null) s.Append(" '"+v.Str+"'"); else if(v.D!=null&&v.D.Length>0){ double mn=1e300,mx=-1e300,su=0; int c=0; foreach(var x in v.D) if(!double.IsNaN(x)){ mn=Math.Min(mn,x);mx=Math.Max(mx,x);su+=x;c++; }
   if(k.StartsWith("time")&&mn>367&&mn<800000) s.Append(" "+DT(mn)+" .. "+DT(mx)); else s.Append(string.Format(" min {0:g5} mean {1:g5} max {2:g5} nan {3}",mn,su/Math.Max(c,1),mx,v.D.Length-c)); }
  s.AppendLine(); }
 public static string DT(double x){ return new DateTime(1,1,1).AddDays(x-367).AddSeconds(1).ToString("yyyy-MM-dd HH:mm"); }
}
