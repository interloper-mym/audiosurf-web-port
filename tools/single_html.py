"""Pack the whole port into one HTML file that opens without a server.
usage: python tools/single_html.py [OUT.html] [--no-soundtrack]   (--no-soundtrack leaves out the songs of other companies)"""
import base64,gzip,json,os,re,sys
from concurrent.futures import ThreadPoolExecutor
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');web=os.path.join(root,'web')
args=[a for a in sys.argv[1:] if not a.startswith('--')];out=args[0] if args else os.path.join(root,'Audiosurf.html');lite='--no-soundtrack' in sys.argv
read=lambda p:open(os.path.join(web,p),encoding='utf-8').read()
# --- code: every module becomes a function that returns its exports. The sources use only these forms of import and export.
src={};wants={};order=[]
IMP=re.compile(r"import\s*(\{[^}]*\}|\*\s*as\s+\w+)\s*from\s*'\./(?:src/)?([\w.]+)';?")
def names(spec): return [x.strip().split(' as ')[0].strip() for x in spec.strip('{}').split(',') if x.strip()]
def visit(name,path=()):
    if name in path: raise SystemExit('circular import: '+' > '.join(path+(name,)))
    if name in order: return
    src[name]=read('src/'+name)
    for spec,dep in IMP.findall(src[name]):
        visit(dep,path+(name,))
        if spec[0]=='{': wants.setdefault(dep,set()).update(names(spec))
    order.append(name)
def link(code):
    def one(m):
        spec,dep=m.groups();return f"const {re.sub(r' as ',':',spec) if spec[0]=='{' else spec.split()[-1]}=MODULES['{dep}'];"
    return IMP.sub(one,code)
html=read('index.html');main=re.search(r'<script type="module">(.*?)</script>',html,re.S)
for spec,dep in IMP.findall(main[1]):
    visit(dep);wants.setdefault(dep,set()).update(names(spec))
js='const MODULES={};\n'
for n in order:
    ex=set(re.findall(r'^export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+(\w+)',src[n],re.M))|wants.get(n,set())
    body=link(re.sub(r'^export\s+','',src[n],flags=re.M))
    if re.search(r'^\s*(import|export)\b',body,re.M): raise SystemExit(n+': an import or export of an unknown form')
    js+=f"MODULES['{n}']=(()=>{{{body}\nreturn {{{','.join(sorted(ex))}}}}})();\n"
js+=link(main[1])
if '</script' in js.lower() or '<!--' in js: raise SystemExit('the code contains text that would end the script')
# --- files: base64, with gzip where it helps. Each one becomes a Blob as soon as the browser has read it, and its text is dropped.
files=[]
other=lambda p:p.lower().startswith('orange box') or 'victims_of_science' in p.lower()
# The game files hold old server logins, mail addresses and folder names of real people. The port never uses them.
CLEAN=[(r'(://)[^/\s"\'@:]+:[^/\s"\'@]+@',r'\1'),(r'(?i)\b((?:pass|pwd|password|email|uid)=)[^&"\s]+',r'\1'),
    (r'(?i)\b(?!you@youremail)[\w.+-]{2,}@[\w-]+\.[a-z]{2,4}\b','player@example.com'),(r'(?i)((?:users|documents and settings)\\+)[^\\"/\r\n]+',r'\1Player')]
# Loose copies of the same passwords: one per line in a file that stays out of the repository.
words=os.path.join(root,'re','private_words.txt')
if os.path.exists(words): CLEAN+=[('(?i)'+re.escape(w),'') for w in open(words,encoding='utf-8').read().split()]
def clean(x):
    if isinstance(x,str):
        for a,c in CLEAN: x=re.sub(a,c,x)
    elif isinstance(x,list): x=[clean(v) for v in x]
    elif isinstance(x,dict): x={k:clean(v) for k,v in x.items()}
    return x
for d in ('data','assets'):
    for p,_,fs in os.walk(os.path.join(web,d)):
        for f in fs:
            r=os.path.relpath(os.path.join(p,f),web).replace('\\','/')
            if lite and other(r[7:]): continue
            files.append(r)
files.sort()
MIME={'.mp4':'video/mp4','.png':'image/png','.jpg':'image/jpeg','.bmp':'image/bmp'}
def pack(r):
    b=open(os.path.join(web,r),'rb').read();e=os.path.splitext(r)[1].lower();z=0
    if lite and r=='assets/music.json':
        b=json.dumps([m for m in json.loads(b) if not other(m[0])]).encode()
    if e=='.json': b=json.dumps(clean(json.loads(b)),ensure_ascii=False,separators=(',',':')).encode()
    if e in('.txt','.ini'): b=clean(b.decode('latin1')).encode('latin1')
    if e in('.json','.bin','.wav','.bmp','.txt','.ini'):
        c=gzip.compress(b,9,mtime=0)
        if len(c)<len(b)*.95: b=c;z=1
    name=r.lower().replace('&','&amp;').replace('"','&quot;')
    return f'<script type="text/plain" data-f="{name}" data-z="{z}" data-t="{MIME.get(e,"")}">{base64.b64encode(b).decode()}</script><script>PACK()</script>\n'
shim='''<script>
// The files of the game are inside this page. fetch reads them from here, so no server is needed.
{const files=new Map(),total=TOTAL,msg=document.getElementById('msg'),key=u=>{u=new URL(u,'http://page/').pathname.slice(1);try{u=decodeURIComponent(u)}catch{}return u.toLowerCase()};
const bytes=t=>{if(Uint8Array.fromBase64)return Uint8Array.fromBase64(t);const s=atob(t),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b};
window.PACK=()=>{const me=document.currentScript,e=me.previousElementSibling,d=e.dataset;files.set(d.f,{blob:new Blob([bytes(e.textContent)],{type:d.t}),z:d.z==='1'});e.remove();me.remove();msg.textContent=`Unpacking ${Math.round(files.size/total*100)}%`};
window.fetch=async u=>{const f=files.get(key(String(u)));if(!f){(window.absent||=[]).push(String(u));return new Response(null,{status:404})}return new Response(f.z?f.blob.stream().pipeThrough(new DecompressionStream('gzip')):f.blob)};
window.packedURL=u=>{const f=files.get(key(u));return f&&(f.url||=URL.createObjectURL(f.blob))}}
</script>
'''.replace('TOTAL',str(len(files)))
with open(out,'w',encoding='utf-8',newline='\n') as o,ThreadPoolExecutor(8) as ex:
    o.write(html[:main.start()]+shim)
    for i in range(0,len(files),64): o.writelines(ex.map(pack,files[i:i+64]))
    o.write('<script type="module">'+js+'</script>'+html[main.end():])
print(f'{os.path.abspath(out)}: {len(files)} files, {os.path.getsize(out)/1e6:.0f} MB')
