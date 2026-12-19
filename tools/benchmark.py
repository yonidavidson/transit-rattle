"""From the repo root: PYTHONPATH=python OMP_NUM_THREADS=1 python tools/benchmark.py"""
import os
os.environ['OMP_NUM_THREADS']='1'
import json, platform, statistics, time, hashlib, dataclasses
from pathlib import Path
import numpy as np
from astropy import __version__ as av
from astropy.timeseries import BoxLeastSquares
from transit_rattle import search
from scipy.stats import spearmanr

runs=int(os.environ.get('RUNS','5'))
out=Path(os.environ.get('BENCH_OUT','validation/benchmark.json'))
data=Path('docs/data')
grids=json.loads((data/'grids.json').read_text())
binary=Path(os.environ.get('TRANSIT_BIN','build/transit'))
report=dict(runs=runs,platform=platform.platform(),processor=next((l.split(':')[1].strip()
 for l in Path('/proc/cpuinfo').read_text().splitlines() if 'model name' in l),'unknown'),
 python=platform.python_version(),numpy=np.__version__,astropy=av,
 binary_sha256=hashlib.sha256(binary.read_bytes()).hexdigest(),cases={})
for key,g in grids.items():
    if key=='k69c':
        keep=previous.outside(t)
        t,y=t[keep],y[keep]
    else:
        t,y=np.loadtxt(data/(key+'.csv'),delimiter=',',skiprows=1).T.copy()
    grid=np.linspace(g['lo'],g['hi'],g['trials'])
    model=BoxLeastSquares(t,y,dy=float(y.std(ddof=1)))
    times={'rattle':[],'astropy':[],'wrapper':[]}
    def native():
        start=time.perf_counter()
        r=search(t,y,g['lo'],g['hi'],g['trials'],g['durations'],g['bins'],exe=binary)
        total=time.perf_counter()-start
        if i>=0:
            times['rattle'].append(r.seconds)
            times['wrapper'].append(total)
        return r
    def ref():
        start=time.perf_counter()
        a=model.power(grid,g['durations'],objective='snr',method='fast',oversample=8)
        if i>=0: times['astropy'].append(time.perf_counter()-start)
        return a
    for i in range(-1,runs):
        if i%2: a,r=ref(),native()
        else: r,a=native(),ref()
        print(key,i,r.best,flush=True)
        if i<0: first=r.best
        assert first==r.best
    if key=='k69': previous=r.best
    j=int(a.power.argmax())
    astropy={k:float(a[k][j]) for k in ['period','transit_time','duration','depth','power']}
    tol={'k69':0.003,'k69c':0.2,'hat7':0.001}[key]
    assert abs(astropy['period']-r.best.period)<tol
    corr=float(spearmanr([v.score for v in r.rows],a.power).statistic)
    report['cases'][key]=dict(grid=g,n=len(t),best=dataclasses.asdict(r.best),astropy=astropy,
        spearman=corr,seconds=times,median_seconds={k:statistics.median(v) for k,v in times.items()})
    print(report['cases'][key]['median_seconds'],astropy,corr,flush=True)
    out.write_text(json.dumps(report,indent=2)+'\n')
