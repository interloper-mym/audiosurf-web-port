"""Decompile Quest3D channel groups to readable text. usage: dump_graphs.py ENGINE_DIR OUT_DIR"""
import sys,os,struct,collections,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from q3d import load
TAG=re.compile(rb'[A-Z][A-Z0-9_]{3}')
HDR={b'CHIX',b'CHID',b'CHIC',b'CHNA',b'CHIT',b'CHLC',b'CHLI',b'CHUL',b'CHRP',b'CHUP'}
BIG={'ATRD','ATRS'}
def types(engine):
    b=open(os.path.join(engine,'channels.lst'),'rb').read(); r={}
    for m in re.finditer(rb'CHTY\x84\0\0\0',b):
        d=b[m.end():m.end()+132]; r[d[80:96].hex()]=d[:80].split(b'\0')[0].decode('latin1')
    return r
def parse(x):
    """-> nodes, number of unparseable gaps. Bare tags (no length) are container markers."""
    nodes=[];cur=None;o=0;bad=0
    while o+8<=len(x):
        t=x[o:o+4]
        if not TAG.fullmatch(t):
            j=x.find(b'CHIX\4\0\0\0',o+1); bad+=1
            if cur is not None: cur['data'].append((b'!RAW',x[o:j if j>0 else len(x)]))
            if j<0: break
            o=j; continue
        n=struct.unpack_from('<I',x,o+4)[0]
        if o+8+n>len(x):
            o+=4; continue          # marker
        d=x[o+8:o+8+n]; o+=8+n
        if t==b'CHIX': cur=dict(ix=struct.unpack('<I',d)[0],name='',guid='',kids=[],data=[]); nodes.append(cur)
        elif cur is None: continue
        elif t==b'CHID' and not cur['guid']: cur['guid']=d.hex()
        elif t==b'CHNA' and not cur['name']: cur['name']=d.split(b'\0')[0].decode('latin1')
        elif t==b'CHLI': cur['kids'].append(struct.unpack('<i',d[:4])[0])
        elif t==b'CHES': cur['ext']=d
        elif t==b'CHIC' and d: cur['every']=d[0]
        elif t==b'CHIT' and d: cur.setdefault('kind',d[0])  # 0 private, 1 and 5 public: only a public channel can be the target of an extern
        elif t not in HDR: cur['data'].append((t,d))
    return nodes,bad
def fmt(t,d):
    if t in(b'STVA',b'LUSC',b'ATCN',b'ATTN',b'CINA') : return repr(d.rstrip(b'\0').decode('latin1'))
    if t==b'STWA': return repr(d.decode('utf-16le','replace').rstrip('\0'))
    if 0<len(d)<=64 and len(d)%4==0:
        return '('+','.join(f'{f:.6g}' if f==0 or 1e-5<abs(f)<1e8 else str(i) for f,i in zip(struct.unpack(f'<{len(d)//4}f',d),struct.unpack(f'<{len(d)//4}i',d)))+')'
    if len(d)==1: return str(d[0])
    return f'<{len(d)}b>'
if __name__=='__main__':
    eng,out=sys.argv[1:3]; T=types(eng); tot=bad=ref=0; used=collections.Counter()
    for dd,_,fs in os.walk(eng):
        for f in fs:
            if not f.lower().endswith('.cgr'): continue
            p=os.path.join(dd,f); ns,b=parse(load(p)[0]); tot+=len(ns); bad+=b
            rel=os.path.relpath(p,eng).replace(os.sep,'__')[:-4]
            nm={n['ix']:n['name'] for n in ns}
            with open(os.path.join(out,rel+'.txt'),'w',encoding='utf8') as w:
                for n in ns:
                    ty=T.get(n['guid'],n['guid'][:8] or 'EMPTY'); used[ty]+=1
                    s=f"#{n['ix']} {ty} \"{n['name']}\""
                    if 'ext' in n: ref+=1; s+=' EXTERN'
                    if n['guid'].startswith('f0baf64d'):
                        e=dict(n['data']).get(b'FLVA',b'').rstrip(b'\0').decode('latin1'); s+=f' EXPR[{e}]'
                    else:
                        ps=[f'{t.decode()}={fmt(t,d)}' for t,d in n['data']]
                        s+=' '+' '.join(ps[:14 if ty!='Array Table' else 4000])
                    if n['kids']: s+=' -> '+', '.join('-' if k<0 else f'#{k}:{nm.get(k,"?")}' for k in n['kids'])
                    w.write(s+'\n')
    print('nodes',tot,'gaps',bad,'externs',ref); print(used.most_common(60)); print([k for k in used if re.fullmatch('[0-9a-f]{8}',k)])
