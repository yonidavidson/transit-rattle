"""Compare every box in small, irregular series against direct enumeration."""
from transit_rattle import search
import numpy as np
import json, os
from pathlib import Path

rng=np.random.default_rng(8702)
for i in range(45):
    bins=8+i%15
    t=np.sort(rng.random(65)*10)
    y=rng.normal(0,50,len(t))
    if i==0: y[:]=0
    ds=[.15,.3,.65]
    r=search(t,y,1,2,7,ds,bins)
    for row in r.rows:
        phase=(t-t[0])*(1/row.period)
        k=((phase-np.floor(phase))*bins).astype(int)
        win=(0,0,0,0,0)
        for d in ds:
            w=max(1,min(bins-1,int(d*bins/row.period+.5)))
            for j in range(bins):
                m=(k-j)%bins<w
                ni=m.sum()
                if min(ni,len(t)-ni)<3: continue
                depth=y[~m].mean()-y[m].mean()
                if depth<=0: continue
                score=depth/y.std(ddof=1)/np.sqrt(1/ni+1/(len(t)-ni))
                if score>win[0]:
                    win=(score,ni,depth,w*row.period/bins,t[0]+((j+w/2)/bins%1)*row.period)
        np.testing.assert_allclose([row.score,row.n_in,row.depth],win[:3],rtol=1e-10,atol=1e-8)
        # Bins without samples can give multiple equally good boxes.
        if row.score:
            indices=((k-round((row.epoch-t[0]-row.duration/2)*bins/row.period))%bins)<round(row.duration*bins/row.period)
            assert indices.sum()==row.n_in
            np.testing.assert_allclose(y[~indices].mean()-y[indices].mean(),row.depth,atol=1e-8)
for t,y,l,h,n,ds,b in [
    (range(6),[1]*6,0,2,9,[.1],16), (range(6),[1]*6,1,2,1,[.1],16),
    ([2,1,3,4,5,6],[1]*6,1,2,9,[.1],16),(range(6),[np.nan]*6,1,2,9,[.1],16),
    (range(6),[1]*6,1,2,9,[2],16),(range(6),[1]*6,1,2,9,[.1],0),
    (range(6),[1]*5,1,2,9,[.1],16)]:
    try: search(t,y,l,h,n,ds,b)
    except ValueError: continue
    raise AssertionError('expected invalid input')
print('315 trial periods vs enumeration and 7 invalid inputs passed')
report={}
for depth in [0,100,200,400,800]:
    successes=0
    scores=[]
    for seed in range(20):
        gen=np.random.default_rng(seed)
        t=np.arange(0,60,.02043)
        t=t[gen.random(len(t))>.15]
        p=gen.uniform(2.2,4.8)
        epoch=gen.uniform(0,p)
        y=gen.normal(0,200,len(t))-depth*(abs((t-epoch+p/2)%p-p/2)<.065)
        fit=search(t,y,2,5,601,[.10,.13,.16],128,full=False).best
        successes+=int(abs(fit.period-p)<.01)
        scores.append(fit.score)
    report[depth]=dict(recovered=successes,total=20,median_score=float(np.median(scores)))
print(report)
if os.getenv('RECORD'):
    Path('validation/injection.json').write_text(json.dumps(report,indent=2)+'\n')
assert report[800]['recovered']>=19
