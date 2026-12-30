"""Everything a node can reach across groups. usage: reach.py DATA_DIR GROUP NODE_ID [skip-name,...]"""
import json,glob,sys,collections,os
G={}
for f in glob.glob(sys.argv[1]+'/*.json'):
    j=json.load(open(f));G[j['pool'].lower()]=({n['i']:n for n in j['nodes']},{})
    for n in j['nodes']:
        if not n.get('x') and n['n']: G[j['pool'].lower()][1].setdefault(n['n'],n)
def res(p,i):
    n=G[p][0].get(i)
    if n and n.get('x'):
        q=n['x'][0].lower();q=q if q in G else q+'.cgr'
        if q in G and n['x'][1] in G[q][1]: return q,G[q][1][n['x'][1]]
        return p,n
    return p,n
if __name__=='__main__':
    start=res(sys.argv[2].lower(),int(sys.argv[3]));skip=set((sys.argv[4] if len(sys.argv)>4 else '').split(','))
    seen={};st=[start];C=collections.Counter();un=collections.Counter()
    while st:
        p,n=st.pop()
        if not n or (p,n['i']) in seen or n['n'] in skip: continue
        seen[p,n['i']]=n
        if n.get('x'): un[tuple(n['x'])]+=1
        else: C[n['t'],p if '-v' in sys.argv else '']+=1
        for k in n.get('k',[]):
            if k>=0: st.append(res(p,k))
    print(len(seen),'nodes');print(', '.join(f'{t}:{c}' for (t,_),c in C.most_common()));print('pools',collections.Counter(p for p,_ in seen).most_common(40));print('unresolved',un.most_common(20))
