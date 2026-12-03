# python autoseg.py BLOCK [số dòng lệch] [MAT|GLJ|GLM|CPL|CPR|CROSS|OUT|DBG]; SKIP=BW02 để bỏ file. Đọc g_<BLOCK>.json trong thư mục hiện tại.
# python autoseg.py BLOCK  -> tự suy dải + hướng, gán, so với segment trong file
import json, collections, re, sys, statistics
blk=sys.argv[1]; R=json.load(open(f'g_{blk}.json',encoding='utf-8'))
import os
if os.environ.get('SKIP'): R=[r for r in R if r['f'] not in os.environ['SKIP'].split(',')]
for r in R:
  m=re.match(r'Segmente (\d+)$', r['ot'] or ''); r['s']=int(m.group(1)) if m else None
art=lambda r: r['p'].get('ArticleNumber','')
bars=[g for r in R if r['t']=='bar' for g in r['g']]
al=sum(1 for g in bars if max(g[1]-g[0],g[3]-g[2])>3*min(g[1]-g[0],g[3]-g[2]) and max(g[1]-g[0],g[3]-g[2])>0.1)
best=None
for ax in (0,2):
  o=2-ax; lo=collections.Counter(); hi=collections.Counter()
  for g in bars:
    L=g[ax+1]-g[ax]
    if L>0.1 and L>3*(g[o+1]-g[o]): hi[round(g[ax]*100)]+=1; lo[round(g[ax+1]*100)]+=1   # thanh bắt đầu (phía trên) / kết thúc (phía dưới)
  cand=[]
  for b in set(lo)|set(hi):
    nl=sum(lo[b+d] for d in (-2,-1,0,1,2)); nh=sum(hi[b+d] for d in (-2,-1,0,1,2)); cand.append((min(nl,nh),b))
  if not cand: continue
  mx=max(c[0] for c in cand); thr=max(10,0.15*mx)
  peaks=[]
  for sc,b in sorted(cand,reverse=True):
    if sc<thr: break
    if all(abs(b-p)>20 for _,p in peaks): peaks.append((sc,b))
  tot=sum(s for s,_ in peaks)
  if "DBG" in sys.argv: print("ax",ax,"peaks",sorted((b/100,s) for s,b in peaks))
  if best is None or tot>best[0]: best=(tot,ax,sorted(b/100 for _,b in peaks))
_,AX,J=best; O=2-AX
# dải mép gần như không có thanh dọc dải (chỉ là đoạn nối/neo ra ngoài) -> gộp vào dải kề
def crossCount(J):
  Jx=[-1e18]+J+[1e18]; c=[0]*(len(J)+1)
  for g in bars:
    L=g[O+1]-g[O]
    if L>0.3 and L>3*(g[AX+1]-g[AX]):
      x=(g[AX]+g[AX+1])/2
      for i in range(len(J)+1):
        if Jx[i]<x<Jx[i+1]: c[i]+=1
  return c
dropped=[]
while len(J)>1:
  c=crossCount(J)
  if c[0]<0.4*c[1]: dropped.append(('thấp',c[0],c[1])); J=J[1:]
  elif c[-1]<0.4*c[-2]: dropped.append(('cao',c[-1],c[-2])); J=J[:-1]
  else: break
lo_e=min(g[AX] for g in bars); hi_e=max(g[AX+1] for g in bars)
n=len(J)
def nearj(x,t):
  d=[abs(j-x) for j in J]; i=min(range(n),key=lambda k:d[k]); return i if d[i]<t else None
# hướng: GL lệch về phía lắp sau so với TTS
votes=collections.Counter()
for i in range(n):
  gl=[]; ts=[]
  for r in R:
    if r['t']!='proxy': continue
    a=art(r)
    if not (a.endswith('GL') or a.startswith('TTS')): continue
    c=sum((g[AX]+g[AX+1])/2 for g in r['g'])/len(r['g'])
    if abs(c-J[i])<0.05: (gl if a.endswith('GL') else ts).append(c)
  if gl and ts: votes['+' if statistics.mean(gl)>statistics.mean(ts) else '-']+=1
laterHigh=votes['+']>=votes['-']
segOf=lambda idx: idx+1 if laterHigh else n+1-idx   # idx 0..n từ phía thấp
# ranh giới cục bộ theo hàng
RV=0.02; ends=collections.defaultdict(list)
for g in bars:
  if g[AX+1]-g[AX]>0.1 and g[AX+1]-g[AX]>3*(g[O+1]-g[O]):
    for u in (g[AX],g[AX+1]):
      i=nearj(u,0.06)
      if i is not None: ends[(i,round((g[O]+g[O+1])/2/RV))].append(u)
cache={}
def localJ(v):
  k=round(v/RV)
  if k not in cache:
    out=[]
    for i in range(n):
      x=J[i]
      for d in (0,1,-1,2,-2):
        L=ends.get((i,k+d))
        if L: x=statistics.median(L); break
      out.append(x)
    cache[k]=out
  return cache[k]
def strips(r,tol):
  t=set()
  for g in r['g']:
    Jl=localJ((g[O]+g[O+1])/2); a,b=g[AX],g[AX+1]
    for idx in range(n+1):
      lo=Jl[idx-1] if idx>0 else -1e18; hi=Jl[idx] if idx<n else 1e18
      if min(b,hi)-max(a,lo)>tol or (b-a<=tol and lo<(a+b)/2<hi): t.add(segOf(idx))
  return t
MIS=[]
st=collections.Counter(); bad=collections.Counter(); fileSegs=collections.Counter(r['s'] for r in R)
norm=lambda s: re.sub(r'\d+','N',s)[:38]
for r in R:
  t=strips(r,0.005 if r['t']=='proxy' else 0.05) or strips(r,0)
  pred=max(t) if art(r).endswith('GL') else min(t)
  if r['s'] is None or not 1<=r['s']<=n+1: st['file trống/ngoài dãy']+=1; continue
  if pred==r['s']: st['khớp']+=1
  else:
    st['lệch']+=1; a=art(r); grp='GL' if a.endswith('GL') else 'TTS' if a.startswith('TTS') else r['t']
    bad[(r['f'],grp,norm(r['name']),'file%+d'%(r['s']-pred))]+=1
    known=(grp=='TTS' and len(t)>1 and r['s']==max(t)) or (r['name']=='U Profile' and len(t)>1 and r['s']==max(t))
    MIS.append({'f':r['f'],'eid':r['eid'],'grp':grp,'name':r['name'],'file':r['s'],'rule':pred,'strips':sorted(t),'known':known})
ok=st['khớp']; cmp_=ok+st['lệch']
print(f"== {blk}: {len(R)} cấu kiện, căn trục {al}/{len(bars)}; dải theo {'U' if AX==0 else 'V'}, {n} ranh giới -> {n+1} dải; bề rộng mép {round(J[0]-lo_e,3)} | {[round(J[i+1]-J[i],3) for i in range(n-1)]} | {round(hi_e-J[-1],3)}; bỏ mẩu mép {dropped}")
print(f"   hướng: phiếu GL>TTS {dict(votes)} -> số tăng về phía {'cao' if laterHigh else 'thấp'}; segment trong file {sorted((k,v) for k,v in fileSegs.items() if k)} trống {fileSegs[None]}")
print(f"   KHỚP {ok}/{cmp_} = {100*ok/max(cmp_,1):.1f}%   (bỏ qua {st['file trống/ngoài dãy']} trống/ngoài dãy)")
for k,v in bad.most_common(int(sys.argv[2]) if len(sys.argv)>2 else 6): print('     ',v,k)
if 'MAT' in sys.argv:
  M=collections.Counter()
  for r in R:
    t=strips(r,0.005 if r['t']=='proxy' else 0.05) or strips(r,0); pred=max(t) if art(r).endswith('GL') else min(t)
    M[(pred,r['s'])]+=1
  ps=sorted({k[0] for k in M}); fs=sorted({k[1] for k in M}, key=lambda x:(x is None, x or 0))
  print('pred\file', fs)
  for p in ps: print(p, [M[(p,f)] for f in fs])
if 'GLJ' in sys.argv:
  M=collections.Counter()
  for r in R:
    a=art(r)
    if r['t']!='proxy' or not (a.endswith('GL') or a.startswith('TTS')) or r['s'] is None: continue
    t=strips(r,0.005)
    if len(t)<2: continue
    M[(r['f'],'GL' if a.endswith('GL') else 'TTS', tuple(sorted(t)), 'file=sau' if r['s']==max(t) else 'file=trước' if r['s']==min(t) else 'khác')]+=1
  for k,v in sorted(M.items()): print(v,k)
if 'GLM' in sys.argv:
  M=collections.Counter()
  for r in R:
    if r['t']!='proxy' or not art(r).endswith('GL') or r['s'] is None: continue
    t=strips(r,0.005) or strips(r,0); c=sum((g[AX]+g[AX+1])/2 for g in r['g'])/len(r['g'])
    i=nearj(c,0.08); off=round((c-J[i])*100) if i is not None else None
    M[(r['f'],max(t),r['s'],off)]+=1
  for k,v in sorted(M.items(), key=lambda x:(x[0][0],x[0][1],x[0][2],x[0][3] if x[0][3] is not None else 99)): print(v,k)
if 'CPL' in sys.argv:
  for i in range(n):
    c=collections.Counter()
    for r in R:
      if r['t']!='proxy': continue
      a=art(r); k='GL' if a.endswith('GL') else 'TTS' if a.startswith('TTS') else None
      if not k: continue
      x=sum((g[AX]+g[AX+1])/2 for g in r['g'])/len(r['g'])
      if abs(x-J[i])<0.05: c[k]+=1
    print('  joint',round(J[i],3),dict(c))
if 'CPR' in sys.argv:
  cnt=[]
  for i in range(n):
    k=0
    for r in R:
      if r['t']=='proxy' and art(r).startswith('TTS'):
        x=sum((g[AX]+g[AX+1])/2 for g in r['g'])/len(r['g'])
        if abs(x-J[i])<0.05: k+=1
    cnt.append(k)
  med=statistics.median(cnt); print('  TTS/ranh giới (tỉ lệ so trung vị):',[f'{c}({c/med:.2f})' for c in cnt])
if 'CROSS' in sys.argv:
  Jx=[-1e18]+J+[1e18]; c=[0]*(n+1)
  for g in bars:
    L=g[O+1]-g[O]
    if L>0.3 and L>3*(g[AX+1]-g[AX]):
      x=(g[AX]+g[AX+1])/2
      for idx in range(n+1):
        if Jx[idx]<x<Jx[idx+1]: c[idx]+=1
  print('  thanh ngang dải theo dải (từ phía thấp):',c)

if 'OUT' in sys.argv: json.dump(MIS,open(f'mis_{blk}.json','w',encoding='utf-8'),ensure_ascii=False)
