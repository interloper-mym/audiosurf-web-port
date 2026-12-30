"""Check recovered formats against values cached in the original files. usage: check_formats.py ENGINE_DIR"""
import sys,struct,os,collections;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from dump_graphs import *
eng=sys.argv[1];T=types(eng);G={}
for dd,_,fs in os.walk(eng):
    for f in fs:
        if f.endswith('.cgr'): G[os.path.relpath(os.path.join(dd,f),eng)]=parse(load(os.path.join(dd,f))[0])[0]
by=collections.defaultdict(list);res=collections.Counter();miss=collections.Counter();stem=lambda g:'startgroup' if g=='XX_StartHere.cgr' else os.path.basename(g).lower();stems={stem(g) for g in G}
for g,ns in G.items():
    for n in ns:
        if 'ext' not in n and n['name']: by[(stem(g),n['name'],n['guid'])].append(n)
for g,ns in G.items():
    for n in ns:
        if 'ext' in n:
            e=n['ext'];nm=e.split(b'\0')[0].decode('latin1');pool=e[80:].split(b'\0')[0].decode('latin1')
            c=by[(pool.lower(),nm,n['guid'])];res[min(len(c),2)]+=1
            if not c: miss[(pool,pool.lower() in stems,nm)]+=1
print('extern -> 0/1/2+ targets',dict(res));print(miss.most_common(25))
def env(xs,ys,t,c,b,x):
    k=len(xs)
    if x<=xs[0]: return ys[0]
    if x>=xs[-1]: return ys[-1]
    i=max(j for j in range(k-1) if xs[j]<=x);h=xs[i+1]-xs[i];s=(x-xs[i])/h
    def tan(j,out):
        if j==0: return (ys[1]-ys[0])*(1-t[0])
        if j==k-1: return (ys[j]-ys[j-1])*(1-t[j])
        d0=ys[j]-ys[j-1];d1=ys[j+1]-ys[j];hp=xs[j]-xs[j-1];hn=xs[j+1]-xs[j];q=.5*(1-t[j])
        if out: return q*((1+b[j])*(1+c[j])*d0+(1-b[j])*(1-c[j])*d1)*2*hn/(hp+hn)
        return q*((1+b[j])*(1-c[j])*d0+(1-b[j])*(1+c[j])*d1)*2*hp/(hp+hn)
    return (2*s**3-3*s*s+1)*ys[i]+(s**3-2*s*s+s)*tan(i,1)+(3*s*s-2*s**3)*ys[i+1]+(s**3-s*s)*tan(i+1,0)
st=collections.Counter();bad=[]
for g,ns in G.items():
    ix={n['ix']:n for n in ns}
    for n in ns:
        d=dict(n['data'])
        if T.get(n['guid'])!='Envelope' or b'ENV1' not in d: continue
        e=d[b'ENV1'];k=len(e)//9
        if len(e)!=9*k or len(d.get(b'TCBS',b''))!=12*k or k<2: st[('odd size',len(e),len(d.get(b'TCBS',b'')))]+=1;continue
        v=struct.unpack(f'<{2*k}f',e[:8*k]);xs,ys,ty=v[:k],v[k:],e[8*k:];a=struct.unpack(f'<{3*k}f',d[b'TCBS'])
        ch=ix.get(n['kids'][0]) if n['kids'] else None
        if not ch or T.get(ch['guid'])!='Value' or 'ext' in ch or ch['kids'][:1] not in([],[-1]) or b'FLVA' not in dict(ch['data']): st['no constant input']+=1;continue
        x=struct.unpack('<f',dict(ch['data'])[b'FLVA'])[0];want=struct.unpack('<f',d[b'TCCF'])[0]
        got=env(xs,ys,a[:k],a[k:2*k],a[2*k:],x);r=abs(got-want)<2e-3*max(1,abs(want));w='inside' if xs[0]<x<xs[-1] else 'outside'
        st[(w,'keytypes',str(sorted(set(ty))),'k=%d'%min(k,4),r)]+=1
        if not r and w=='inside' and len(bad)<9: bad.append((g,n['ix'],k,list(ty[:5]),x,want,got,xs[:4],ys[:4]))
for a,b in st.most_common(22): print(b,a)
for b in bad: print(b)
