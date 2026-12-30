"""Print the call tree below a node. usage: tree.py GRAPH.txt NODE_ID [DEPTH]"""
import sys,re
L={}
for l in open(sys.argv[1],encoding='utf8'):
    m=re.match(r'#(\d+) ',l)
    if m: L[int(m[1])]=l.rstrip()
seen=set()
def go(i,d,mx):
    l=L.get(i,'?'); print('  '*d+l[:330] if i not in seen else '  '*d+f'^#{i}')
    if i in seen or d>=mx: return
    seen.add(i)
    for k in re.findall(r'#(\d+):',l.split(' -> ',1)[1] if ' -> ' in l else ''): go(int(k),d+1,mx)
go(int(sys.argv[2]),0,int(sys.argv[3]) if len(sys.argv)>3 else 6)
