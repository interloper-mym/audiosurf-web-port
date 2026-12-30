"""Which node types must a web runtime implement? usage: coverage.py ENGINE_DIR"""
import sys,os,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dump_graphs import types,parse,load
eng=sys.argv[1];T=types(eng);c=collections.Counter();byg=collections.defaultdict(set);ext=set()
for dd,_,fs in os.walk(eng):
    for f in fs:
        if f.endswith('.cgr'):
            for n in parse(load(os.path.join(dd,f))[0])[0]:
                if not n['guid'] or 'ext' in n: continue
                t=T[n['guid']];c[t]+=1;byg[f].add(t)
tot=sum(c.values());a=0;print('total',tot,'types',len(c))
for i,(t,n) in enumerate(c.most_common(),1):
    a+=n
    if i in(10,25,40,60,80,100,130): print(i,'types cover',round(100*a/tot,2),'%')
core=['Highway.cgr','Puzzle.cgr','XX_StartHere.cgr','RenderCommon.cgr','Render_IndustrialTunnel.cgr','TrafficCommander.cgr','XX_Camera.cgr','CombatOverlord.cgr','StatCollector.cgr','XX_MouseState.cgr','XX_WindowState.cgr','XX_Timer.cgr','PlayerCar_Boomer.cgr']
u=set().union(*(byg[g] for g in core));print('core gameplay types',len(u),sorted(u))
