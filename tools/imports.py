"""List channel types whose DLL imports a symbol. usage: imports.py ENGINE_DIR PLUGINS.txt SYMBOL..."""
import sys,struct,os
def imports(path):
    b=open(path,'rb').read();pe=struct.unpack_from('<I',b,60)[0];n=struct.unpack_from('<H',b,pe+6)[0];oh=pe+24;o=oh+struct.unpack_from('<H',b,pe+20)[0]
    S=[struct.unpack_from('<IIII',b,o+40*i+8) for i in range(n)]
    def off(r):
        for vs,va,rs,rp in S:
            if va<=r<va+max(vs,rs): return r-va+rp
    def s(r):
        p=off(r);return b[p:b.index(b'\0',p)].decode('latin1')
    p=off(struct.unpack_from('<I',b,oh+104)[0]);out=set()
    while True:
        ol,_,_,nm,ft=struct.unpack_from('<5I',b,p)
        if not nm: return out
        q=off(ol or ft)
        while (v:=struct.unpack_from('<I',b,q)[0]):
            if v<1<<31: out.add(s(nm).upper()+'!'+s(v+2))
            q+=4
        p+=20
if __name__=='__main__':
    rows=[l.rstrip('\n').split('\t') for l in open(sys.argv[2])]
    I={}
    for t,d in rows:
        try: I[t]=imports(os.path.join(sys.argv[1],'channels',d))
        except Exception as e: print('ERR',t,d,repr(e))
    for sym in sys.argv[3:]:
        hit={}
        for t,x in I.items():
            for k in x:
                if sym in k and k.split('!')[1].strip('?').startswith(sym): hit.setdefault(k.split('!')[0],[]).append(t)
        print('==',sym,{k:sorted(v) for k,v in hit.items()})
