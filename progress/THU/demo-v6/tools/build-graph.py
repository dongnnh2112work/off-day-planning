# Builds path-graph.js for Hai's line-art map (coords traced on the 1024x576 preview, stored as % of map)
import json, math, base64
from PIL import Image, ImageDraw
SRC='/workspace/tcv-map-lineart/tcv-map-lineart-final.png'
W0,H0=1024,576
roads = {
 'oval_top':  [(355,185),(345,160),(320,125),(282,98),(225,88),(160,95),(122,120),(108,160),(118,190),(136,203)],
 'oval_bot':  [(136,203),(150,214),(192,224),(248,233),(300,234),(355,236)],
 'vert':      [(355,185),(355,236),(358,300),(360,360),(362,395),(360,450),(358,540)],
 'east_top':  [(355,185),(385,190),(420,205),(470,212),(540,205),(600,190),(656,184),(696,186),(722,198),(744,206),(770,194),(794,182),(816,190),(824,214),(834,238),(850,285),(875,330),(888,365),(884,385)],
 'return':    [(884,385),(840,387),(790,378),(735,360),(700,346),(650,350),(600,362),(550,372),(500,382),(440,390),(385,395),(362,395)],
 'right_oval':[(700,346),(675,362),(658,395),(655,440),(668,480),(695,503),(733,497),(758,468),(765,430),(752,392),(728,360),(700,346)],
 'left_loop': [(136,203),(132,225),(132,240),(138,260),(160,267),(195,268),(200,290),(198,350),(198,400),(215,408),(260,408),(320,405),(362,395)],
 'gate':      [(95,240),(132,240)],
}
STEP=14
nodes={}; idx={}; edges=set()
def nid(p):
    k=(round(p[0],1),round(p[1],1))
    if k not in idx:
        idx[k]='n%d'%len(idx); nodes[idx[k]]=k
    return idx[k]
def add_edge(a,b):
    if a!=b: edges.add(tuple(sorted((a,b))))
for name,pts in roads.items():
    for (a,b) in zip(pts,pts[1:]):
        d=math.hypot(b[0]-a[0],b[1]-a[1]); n=max(1,int(round(d/STEP)))
        prev=nid(a)
        for i in range(1,n+1):
            t=i/n; p=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t); cur=nid(p); add_edge(prev,cur); prev=cur
gate=nid((95,240))
import numpy as np
M=np.array(Image.open(SRC).convert('L')); mask=((M>=192)&(M<=208))
k=1280/W0
def snapc(p,r=16,it=8):
    x,y=p[0]*k,p[1]*k
    for _ in range(it):
        x0,x1=int(max(0,x-r)),int(min(1279,x+r)); y0,y1=int(max(0,y-r)),int(min(719,y+r))
        sub=mask[y0:y1+1,x0:x1+1]; ys,xs=np.nonzero(sub)
        if len(xs)<30: break
        d=((xs+x0-x)**2+(ys+y0-y)**2)<=r*r
        if d.sum()<30: break
        nx,ny=(xs[d]+x0).mean(),(ys[d]+y0).mean()
        if abs(nx-x)+abs(ny-y)<0.3: x,y=nx,ny; break
        x,y=nx,ny
    return (x/k,y/k)
for key in list(nodes):
    if key==gate: continue
    nodes[key]=snapc(nodes[key])

animals={ # id: (x,y) in 1024x576 preview coords -- picked in open (art-free) spots; tools/pick-open-spots notes in README
 'huoucaoco':(181,154),'voi':(594,293),'tegiac':(723,259),'nguavan':(416,346),'dadieu':(622,394),'hama':(296,533),
 'vuon':(445,427),'gaumeo':(229,350),'huou':(646,240),'linhduong':(795,418),'kyda':(152,336),'nhim':(531,413)}
def nearest(p):
    return min(nodes, key=lambda n:(nodes[n][0]-p[0])**2+(nodes[n][1]-p[1])**2)
snap={}
roadnodes=list(nodes)
def ink_between(p,q):
    n=int(math.hypot(q[0]-p[0],q[1]-p[1])*1.25/2)+1
    for i in range(n+1):
        t=i/n; x=int((p[0]+(q[0]-p[0])*t)*1.25); y=int((p[1]+(q[1]-p[1])*t)*1.25)
        if M[y,x]<190: return True
    return False
for k,p in animals.items():
    cand=sorted(roadnodes,key=lambda n:(nodes[n][0]-p[0])**2+(nodes[n][1]-p[1])**2)[:60]
    if k=='huoucaoco': cand=sorted(roadnodes,key=lambda n:(nodes[n][0]-192)**2+(nodes[n][1]-224)**2)[:3]+cand
    best=next((n for n in cand if not ink_between(nodes[n],p)),cand[0])
    a=nodes[best]; d=math.hypot(p[0]-a[0],p[1]-a[1]); n=max(1,int(round(d/STEP))); prev=best
    for i in range(1,n+1):
        t=i/n; q=(a[0]+(p[0]-a[0])*t,a[1]+(p[1]-a[1])*t)
        cid='s_%s_%d'%(k,i) if i<n else 'a_'+k
        nodes[cid]=q; add_edge(prev,cid); prev=cid
    snap[k]={'mapX':round(p[0]/W0*100,2),'mapY':round(p[1]/H0*100,2),'attach':'a_'+k}
snap['cong-a']={'mapX':round(95/W0*100,2),'mapY':round(240/H0*100,2),'attach':gate}
lm={'tuong-ech':(270,330),'ho-sen':(555,490),'bao-tang':(300,232),'cong-a':(95,240)}
for k,p in lm.items():
    if k!='cong-a': snap[k]={'mapX':round(p[0]/W0*100,2),'mapY':round(p[1]/H0*100,2),'attach':nearest({'huoucaoco':(248,233)}.get(k,p))}
S=1280/W0*0.5  # meters per preview-px
E=[[a,b,round(math.hypot(nodes[a][0]-nodes[b][0],nodes[a][1]-nodes[b][1])*S,1)] for a,b in sorted(edges)]
N={k:{'x':round(v[0]/W0*100,3),'y':round(v[1]/H0*100,3)} for k,v in nodes.items()}
open('path-graph.js','w').write('/* Off Day v6: road graph traced on Hai\'s line-art map (tools/build-graph.py) */\nwindow.OFFDAY_PATH_GRAPH='+json.dumps({'nodes':N,'edges':E,'animalSnap':snap},separators=(',',':'))+';\n')
# connectivity
adj={}
for a,b,w in E: adj.setdefault(a,[]).append(b); adj.setdefault(b,[]).append(a)
seen={gate}; st=[gate]
while st:
    u=st.pop()
    for v in adj.get(u,[]):
        if v not in seen: seen.add(v); st.append(v)
print('nodes',len(nodes),'edges',len(E),'connected',len(seen)==len(nodes))
print({k:v['attach'] in seen for k,v in snap.items()})
# map data uri
im=Image.open(SRC).convert('L'); im.save('/tmp/hai-map.png',optimize=True)
b=open('/tmp/hai-map.png','rb').read()
open('map-data.js','w').write('/* Hai line-art map (source: /workspace/tcv-map-lineart/tcv-map-lineart-final.png) */\nwindow.OFFDAY_MAP_URI="data:image/png;base64,'+base64.b64encode(b).decode()+'";\n')
im.save('assets/map/tcv-map-lineart-final.png')
# overlay debug
big=Image.open(SRC).convert('RGB').resize((W0,H0)); d=ImageDraw.Draw(big)
for a,b,w in E: d.line([nodes[a],nodes[b]],fill=(220,0,0),width=2)
for k,p in animals.items():
    d.ellipse([p[0]-5,p[1]-5,p[0]+5,p[1]+5],fill=(0,0,255)); d.text((p[0]+7,p[1]-5),k,fill=(0,0,255)); a=nodes[snap[k]['attach']]; d.line([p,a],fill=(0,160,0),width=1)
big.save('/tmp/graph-debug.png')
