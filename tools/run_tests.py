"""Run the browser tests in headless Edge, one browser per part, all at once. usage: run_tests.py [PART...]. PART~2 runs a part a second time."""
import http.server,subprocess,sys,threading,tempfile,shutil,os,functools
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web');parts=sys.argv[1:] or['core','input','input~thin','input~pro','ride','audio','menu','effects','scenery','skins','tutorial'];got={};beats={};asked={};done=threading.Event()
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1' # reuse connections: one per file uses up the free ports of Windows after a few runs
    def log_message(s,*a):pass
    def do_GET(s):
        part=(s.headers.get('Referer') or s.path).split('as=')[-1];a=asked.setdefault(part,[]);a.append([s.path,'started']);e=a[-1]
        super().do_GET();e[1]='sent'
    def do_POST(s):
        if s.path.startswith('/beat/'):
            beats[s.path[6:]]=beats.get(s.path[6:],[])[-3:]+[s.rfile.read(int(s.headers['Content-Length'])).decode()];s.send_response(204);s.end_headers();return
        got[s.path[1:]]=s.rfile.read(int(s.headers['Content-Length'])).decode();s.send_response(204);s.end_headers()
        if len(got)==len(parts): done.set()
class S(http.server.ThreadingHTTPServer): request_queue_size=256
srv=S(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
run=[]
for p in parts:
    d=tempfile.mkdtemp(prefix='as-edge-');run.append((d,subprocess.Popen([r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe','--headless','--mute-audio','--no-first-run','--autoplay-policy=no-user-gesture-required','--disk-cache-size=1','--user-data-dir='+d,f'http://127.0.0.1:{srv.server_port}/test/index.html?part={p.split("~")[0]}&as={p}'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)))
done.wait(50)
for d,p in run: subprocess.run(['taskkill','/T','/F','/PID',str(p.pid)],capture_output=True)
for d,p in run:
    p.wait();shutil.rmtree(d,ignore_errors=True)
bad=0
for p in parts:
    print(f'== {p}\n'+got.get(p,f'ERROR no result within 50 s; beats {beats.get(p)}; {len(asked.get(p,[]))} requests, unfinished {[a for a in asked.get(p,[]) if a[1]!="sent"][:3]}, last {asked.get(p,[])[-2:]}'));bad+=p not in got or not got[p].endswith('failures=0')
sys.exit(bad>0)
