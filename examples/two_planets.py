"""Run from the repository root with PYTHONPATH=python python3 examples/two_planets.py."""
import csv
from pathlib import Path
from transit_rattle import search

with Path('docs/data/k69.csv').open() as f:
    rows = csv.reader(f)
    next(rows)
    time, flux = zip(*((float(t), float(y)) for t, y in rows))

b = search(time, flux, 8, 18, 10001, [.09, .12, .15, .18, .22], bins=1024)
print('First scan', b.best)
keep = b.best.outside(time, scale=1.6)
t2, y2 = zip(*((t, y) for t, y, ok in zip(time, flux, keep) if ok))
c = search(t2, y2, 200, 270, 7001, [.2, .3, .4, .5, .6], bins=8192)
print('Masked', len(time)-len(t2), 'points')
print('Second scan', c.best)
