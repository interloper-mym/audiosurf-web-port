"""Convert channel groups to JSON for the web runtime. usage: export_json.py ENGINE_DIR OUT_DIR [NAME.cgr ...]
Meshes go to OUT_DIR/../assets/GROUP.bin and textures to OUT_DIR/../assets/tex/HASH.EXT."""
import sys,os,re,json,struct,hashlib,zlib,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dump_graphs import types,parse,load
F=lambda d:[round(v,9) if v==v and abs(v)<1e30 else 0 for v in struct.unpack(f'<{len(d)//4}f',d[:len(d)//4*4])]
I=lambda d:struct.unpack('<i',d[:4])[0] if len(d)>=4 else 0
S=lambda d:d.split(b'\0')[0].decode('latin1')
def table(data):
    cols=[];t={'guid':'','cols':cols};d=0
    for k,v in data:
        if k==b'ATTG': t['guid']=v.hex()
        elif k==b'ATCN': cols.append({'name':S(v),'guid':'','type':'','rows':[]})
        elif not cols: continue
        elif k==b'ATUI': cols[-1]['guid']=v.hex()
        elif k==b'ATCT' and not cols[-1]['type']: cols[-1]['type']=v.hex()
        elif k==b'ATRD': cols[-1]['rows'].append(v)
    for c in cols:
        ty=c.pop('type'); kind='text' if ty.startswith('12ead6be') else 'vec' if ty.startswith('096e62dd') else 'num' if ty.startswith('f7f75bdf') else 'other'
        c['kind']=kind; r=c['rows']
        c['rows']=[S(x) for x in r] if kind=='text' else [F(x)[:3] for x in r] if kind=='vec' else [(F(x) or [0])[0] for x in r] if kind=='num' else [None]*len(r)
    return t
def tga_png(b):
    """Convert a TGA image to PNG, because browsers cannot decode TGA."""
    idl,cm,kind=b[0],b[1],b[2];w,h,bpp,desc=struct.unpack('<HHBB',b[12:18]);n=bpp//8
    cml,cmb=struct.unpack('<HB',b[5:8]);o=18+idl;pal=None
    if cm: pn=cmb//8;pal=[b[o+i*pn:o+i*pn+pn] for i in range(cml)];o+=cml*pn
    size=w*h*n
    if kind&8:
        out=bytearray()
        while len(out)<size:
            c=b[o];o+=1;k=(c&127)+1
            if c&128: out+=b[o:o+n]*k;o+=n
            else: out+=b[o:o+k*n];o+=k*n
        d=bytes(out[:size])
    else: d=b[o:o+size]
    if pal: d=b''.join(pal[i] for i in d);n=len(pal[0])
    if n==2:
        q=bytearray()
        for (v,) in struct.iter_unpack('<H',d): q+=bytes(((v>>10&31)*255//31,(v>>5&31)*255//31,(v&31)*255//31))
        px=bytes(q);n=3
    elif n==1: px=d
    else:
        q=bytearray(d);q[0::n],q[2::n]=d[2::n],d[0::n];px=bytes(q)
    st=w*n;rows=[px[y*st:y*st+st] for y in range(h)]
    if not desc&32: rows.reverse()
    ch=lambda t,x:struct.pack('>I',len(x))+t+x+struct.pack('>I',zlib.crc32(t+x))
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,{1:0,3:2,4:6}[n],0,0,0))+ch(b'IDAT',zlib.compress(b''.join(b'\0'+r for r in rows),6))+ch(b'IEND',b'')
class Blob(bytearray):
    def __init__(s): super().__init__();s.fonts={}
U=lambda d:list(struct.unpack(f'<{len(d)//4}I',d[:len(d)//4*4]))
def asset(ty,data,blob,texdir):
    """Properties of drawing channels. Mesh arrays are appended to blob as offsets."""
    d=dict(data);p={}
    def put(k):
        v=d.get(k,b'')
        if not v: return -1
        while len(blob)%4: blob.append(0)
        o=len(blob);blob.extend(v);return o
    if ty in('3D ObjectData','CustomGeometry'):
        p={'vc':I(d.get(b'VRCO',b'')),'ic':I(d.get(b'POCO',b'')),'pos':put(b'VPPI'),'nrm':put(b'VNNI'),'col':put(b'VCNC'),'idx':put(b'PODA'),'uv':[put(k) for k in(b'VTD0',b'VTD1',b'VTD2') if k in d],'prim':I(d.get(b'POTY',b''))}
    elif ty in('Texture','RenderTexture'):
        p={'w':I(d.get(b'TEXW',b'')),'h':I(d.get(b'TEXH',b''))};t=d.get(b'TEXT',b'')
        if ty=='RenderTexture': p.update({a:1 for a,k in(('clear',b'RHCS'),('screen',b'RTBS'),('shared',b'RHBB'),('alpha',b'RHXB')) if d.get(k,b'\0')[0]})
        if ty=='Texture' and t:
            ext='png' if t[:4]==b'\x89PNG' else 'jpg' if t[:2]==b'\xff\xd8' else 'bmp' if t[:2]==b'BM' else 'tga'
            nm=hashlib.sha1(t).hexdigest()[:16]+'.'+('png' if ext=='tga' else ext);f=os.path.join(texdir,nm);p['tex']=nm
            if not os.path.exists(f):
                out=tga_png(t) if ext=='tga' else t
                with open(f,'wb') as h: h.write(out)
    elif ty in('Surface','ShaderSurface'):
        p={k.decode():U(v) if len(v)==32 else v[0] if len(v)==1 else F(v)[0] if k==b'ZBI2' else I(v) for k,v in d.items() if k in(b'SUTR',b'SUVI',b'SUSB',b'SUDB',b'SUTC',b'SUTI',b'SURS',b'SUTM',b'ZBUF',b'ZBWR',b'SUAC',b'SUC1',b'SUC2',b'SUA1',b'SUA2',b'ZBI2',b'ALPR',b'ALRF',b'ALPL')}
    elif ty=='Material': p={'MATV':F(d.get(b'MATV',b'')),'MATF':(F(d.get(b'MATF',b'')) or [0])[0],'MADA':(F(d.get(b'MADA',b'')) or [0])[0]}
    elif ty=='MotionSet': p=motion(d,data,put)
    elif ty=='ImportObject':  # frames of the model: parent, resting place; and the frame of every surface
        L=lambda t:[v for k,v in data if k==t]
        if any(v[0] for v in L(b'BFUP')) or L(b'IMEF') or L(b'IMSE') or [I(v) for v in L(b'BFID')]!=list(range(len(L(b'BFID')))): raise ValueError('model feature that is not ported')
        p={'parents':[I(v) for v in L(b'BFPF')],'rest':[F(v) for v in L(b'BFOM')],'of':[-1 if s[0] else I(v) for v,s in zip(L(b'IMSF'),L(b'IMSS'))]}
    elif ty=='Camera': p={'CASE':F(d.get(b'CASE',b''))}
    elif ty=='Light': p={'LIVE':F(d.get(b'LIVE',b'')),'LIVI':F(d.get(b'LIVI',b''))}
    elif ty=='3DTextFromTexture':
        c=d.get(b'CARE',b'')
        if len(c)==0x2c08:  # 256 characters: 4 corner coordinates each, then widths, heights, offsets, letter spacing, line height
            h=hashlib.sha1(c).digest()
            if h not in blob.fonts: blob.fonts[h]=put(b'CARE')
            p={'care':blob.fonts[h],'up':d.get(b'UPPR',b'\1')[0],'wrap':(F(d.get(b'UPTW',b'')) or [0])[0],'align':I(d.get(b'UPOM',b''))}
    elif ty=='Primitive': p={'PRST':I(d.get(b'PRST',b'')),'PRFP':d.get(b'PRFP',b'\0')[0]}
    elif ty=='ClearScreen': p={'color':d.get(b'CLCO',b'\1')[0],'z':d.get(b'CLZB',b'\1')[0]}
    if b'POTT' in d and (ty.startswith('Tune_') or ty in('3D ObjectData','CustomGeometry','Primitive','HLSLObject')) and any(d[b'POTT']): p['POTT']=[I(d[b'POTT'][i:i+4]) for i in(0,4,8)]
    return p
def motion(d,data,put):
    """Keyframe tracks. The graph parser keeps everything after the first key count as one raw block."""
    p={'scale':F(d[b'MSSS'])[0],'shift':F(d[b'MSFT'])[0],'loop':d[b'MSUL'][0],'start':F(d[b'MSSF'])[0],'end':F(d[b'MSEF'])[0],'tracks':[]}
    if not d[b'MSCH'][0]: p['wrap']=1
    b=d[b'!RAW'];o=0;c=[I(v) for k,v in data if k==b'MQKN'][-1];tr=[{'o':-1,'c':0,'neg':0} for k,v in data if k==b'MQKN'][:-1]
    while True:
        keys=bytearray()
        for _ in range(c):
            if struct.unpack_from('<I',b,o)[0]!=44: raise ValueError('key size')
            keys+=b[o+4:o+48];o+=48
        t={'o':0,'c':c,'neg':0};d[b'KEYS']=bytes(keys);t['o']=put(b'KEYS');tr.append(t);c=None
        while o+8<=len(b):
            k=b[o:o+4];z=struct.unpack_from('<I',b,o+4)[0];v=b[o+8:o+8+z];o+=8+z
            if k==b'MQKN':
                c=I(v)
                if c: break
                tr.append({'o':-1,'c':0,'neg':0})
            elif k==b'MQQK': tr[-1]['neg']=v[0]
            elif k==b'MQMR' and I(v)!=-1 or k==b'MQNM' and v[0]: raise ValueError('animation feature that is not ported')
            elif k not in(b'MQDK',b'MQMR',b'MQNM',b'MQMN'): raise ValueError(k)
        if not c: break
    n=I(d[b'MSQC']) # one unused animation ends with an empty place
    if not n-1<=len(tr)<=n: raise ValueError(f'{len(tr)} tracks instead of {n}')
    p['tracks']=tr;return p
def props(ty,data):
    d=dict(data);p={}
    if ty=='Array Table': return table(data)
    if ty=='Expression Value': return {'e':S(d.get(b'FLVA',b'0'))}  # 'No Func' means empty: the runtime returns 0
    if ty=='Envelope' and b'ENV1' in d:
        e=d[b'ENV1'];k=len(e)//9;v=F(e[:8*k]);a=F(d.get(b'TCBS',b''));a=a if len(a)==3*k else [0]*3*k
        return {'x':v[:k],'y':v[k:],'t':a[:k],'c':a[k:2*k],'b':a[2*k:]}
    if ty=='Lua Script': return {'lua':S(d.get(b'LUSC',b''))}
    for k,v in d.items():
        k=k.decode()
        if k in('FLVA','FLDF','TRIG','TRIF','TCBS','TCCF'): p[k]=F(v)[0] if len(v)>=4 else 0
        elif k in('VECT','MATR'): p[k]=F(v)
        elif k=='STVA': p[k]=S(v)
        elif k=='STWA': p[k]=v.decode('utf-16le','replace').split('\0')[0]
        elif k in('DITV','DIFV'): p[k]=F(v)[0]
        elif k in('VEOT','MAOT','ACCS','AIVS','STOT','TRTT','INED','SIOT','DIIT','DIIV','DIKC','COVA','SCOT'): p[k]=I(v)
        elif k=='SWMI': p[k]=v[0] if v else 0
        elif k=='DIRT': p[k]=v[0] if v else 0
        elif k in('TIST','TISC','CWGU','ACGU'): p[k]=v.hex()
    return p
PRIVATE=re.compile(r'(?i)PrevLogin(Name|Password)|MD5[_ ]Password|Keyboard_\w+_Login|LoginCodeOrig|Audioscrobbler(User\w*|Password)|Steam User(id|name)|steamid64')
def extras(eng,out):
    """Copy the sound effects and turn the English language pack into JSON."""
    import re,shutil,html
    a=os.path.join(out,'..','assets');src=os.path.join(eng,'soundeffects')
    for dd,_,fs in os.walk(src):
        for f in fs:
            if f.lower().endswith(('.wav','.ogg')) and os.path.getsize(os.path.join(dd,f)):
                t=os.path.join(a,'soundeffects',os.path.relpath(dd,src));os.makedirs(t,exist_ok=True);shutil.copyfile(os.path.join(dd,f),os.path.join(t,f))
    x=open(os.path.join(eng,'LanguagePacks','aslang_EN.xml'),encoding='utf-8-sig').read()
    q={html.unescape(m[2]):html.unescape(m[3]) for m in re.finditer(r"<S EN=(['\"])(.*?)\1>(.*?)</S>",x,re.S)}
    json.dump(q,open(os.path.join(a,'lang_en.json'),'w'));print(len(q),'texts')
    # The game's own music. Hard links where possible, because it is large.
    l=[]
    old=os.path.join(eng,'..','..','engine') # the soundtrack came with the other copy of the game only
    for d in('laddermusic','Orange Box Soundtrack'):
        eng2=eng if os.path.isdir(os.path.join(eng,d)) else old
        for dd,_,fs in os.walk(os.path.join(eng2,d)):
            for f in sorted(fs):
                if not f.lower().endswith(('.mp3','.ogg')): continue
                s=os.path.join(dd,f);r=os.path.relpath(s,eng2);t=os.path.join(a,r);os.makedirs(os.path.dirname(t),exist_ok=True)
                if not os.path.exists(t):
                    try: os.link(s,t)
                    except OSError: shutil.copyfile(s,t)
                l.append([r.replace('/','\\'),os.path.getsize(s)])
    json.dump(l,open(os.path.join(a,'music.json'),'w'));print(len(l),'songs')
    shutil.copyfile(os.path.join(eng,'options.ini'),os.path.join(a,'options.ini')) # the game's options as they were last saved
    # Tutorial videos as MP4 copies, made by the converter that comes with Windows.
    v=os.path.join(a,'video');os.makedirs(v,exist_ok=True)
    if not all(os.path.exists(os.path.join(v,f[:-4]+'.mp4')) for f in os.listdir(os.path.join(eng,'video')) if f.endswith('.wmv')):
        subprocess.run(['powershell','-NoProfile','-ExecutionPolicy','Bypass','-File',os.path.join(os.path.dirname(os.path.abspath(__file__)),'convert_videos.ps1'),os.path.abspath(os.path.join(eng,'video')),os.path.abspath(v)],check=True)
    # Button pictures of the English language folder.
    src=os.path.join(eng,'LanguagePacks','Textures','EN');t=os.path.join(a,'lang');os.makedirs(t,exist_ok=True);l=sorted(f for f in os.listdir(src) if f.lower().endswith('.png'))
    for f in l: shutil.copyfile(os.path.join(src,f),os.path.join(t,f))
    json.dump(l,open(os.path.join(t,'files.json'),'w'));print(len(l),'language pictures')
if __name__=='__main__':
    eng,out=sys.argv[1:3];adir=os.path.join(out,'..','assets');texdir=os.path.join(adir,'tex');os.makedirs(texdir,exist_ok=True);want=set(sys.argv[3:]);T=types(eng);idx={}
    for dd,_,fs in os.walk(eng):
        for f in fs:
            if not f.endswith('.cgr') or(want and f not in want): continue
            ns=[];blob=Blob()
            for n in parse(load(os.path.join(dd,f))[0])[0]:
                ty=T.get(n['guid'],'');o={'i':n['ix'],'t':ty,'n':n['name']}
                k=n['kids']
                while k and k[-1]<0: k=k[:-1]
                if k: o['k']=k
                if n.get('kind') in(1,5): o['pub']=1
                if n.get('every'): o['c']=1  # recalculate on every use instead of once per frame
                D=dict(n['data'])
                if b'CEXI' in D: o['ci']=struct.unpack('<i',D[b'CEXI'][:4])[0]  # stands for this child of the extern that entered the group
                if 'ext' in n:
                    o['x']=[S(n['ext'][80:]),S(n['ext'])]
                    if D.get(b'CHTM',b'\1')[0]!=1: o['tm']=D[b'CHTM'][0]       # recalculation mode: 0 never, 1 when it passes children, 2 always
                else:
                    q=asset(ty,n['data'],blob,texdir) or props(ty,n['data'])
                    # Accounts that were saved inside the game files stay out of the web copy.
                    if q and PRIVATE.fullmatch(n['name']): q={a:b for a,b in q.items() if a not in('STVA','STWA')}
                    if q and n['name']=='SteamFriends Table': q={**q,'cols':[{**c,'rows':[]} for c in q['cols']]}
                    if q: o['p']=q
                ns.append(o)
            pool='StartGroup' if f=='XX_StartHere.cgr' else f
            if blob:
                with open(os.path.join(adir,f[:-4]+'.bin'),'wb') as h: h.write(blob)
            json.dump({'pool':pool,'nodes':ns,**({'bin':len(blob)} if blob else {})},open(os.path.join(out,f[:-4]+'.json'),'w'),separators=(',',':'));idx[pool]=len(ns)
    print(len(idx),'groups')
    if not want: extras(eng,out)
