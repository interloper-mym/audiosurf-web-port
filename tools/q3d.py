import sys,os,struct,zlib,collections
def chunks(x,o=0):
    while o+8<=len(x):
        n=struct.unpack_from('<I',x,o+4)[0]
        if o+8+n>len(x): break
        yield x[o:o+4],x[o+8:o+8+n]; o+=8+n
def load(p):
    x=open(p,'rb').read(); info=[]
    for _ in range(6):
        if x[:4]!=b'ACTF': break
        d=dict(chunks(x))
        if b'ZICB' in d: x=zlib.decompress(d[b'ZICB']); info.append('z')
        elif b'NECB' in d:
            b=d[b'NECB']; k=b[0]^ord('Q')
            if b[:4]!=bytes(c^k for c in b'QVRS'): k2=b[0]^ord('A'); k=k2
            x=bytes(b).translate(bytes(i^k for i in range(256))); info.append('x%02x'%k)
        else: info.append('?'+repr(list(d)));break
    return x,info
if __name__=='__main__':
    root=sys.argv[1]; st=collections.Counter(); T=0
    for d,_,fs in os.walk(root):
        for f in fs:
            if f.lower().endswith('.cgr'):
                try: x,i=load(os.path.join(d,f)); st[(tuple(i),x[:4])]+=1; T+=len(x)
                except Exception as e: st[('ERR',f,str(e)[:60])]+=1
    print(T); [print(a,b) for a,b in st.most_common()]
    x,_=load(os.path.join(root,'load single group.cgr'))
    o=0
    for i in range(0,1400,16): 
        s=x[i:i+16]; print('%05x'%i,s.hex(' '),''.join(chr(c) if 32<=c<127 else '.' for c in s))
