"""Sample Linux peak resident memory of complete fresh processes, separate from timings."""
import csv
import json
import math
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path('docs/data')
GRIDS = json.loads((ROOT/'grids.json').read_text())
OUT = Path('validation/memory.json')


def sample(args, source):
    peak = 0
    source.seek(0)
    with subprocess.Popen(args, stdin=source, stdout=subprocess.DEVNULL,
                          stderr=subprocess.PIPE) as proc:
        status = Path(f'/proc/{proc.pid}/status')
        while proc.poll() is None:
            try:
                for line in status.read_text().splitlines():
                    if line.startswith('VmHWM:'):
                        peak = max(peak, int(line.split()[1]))
            except (FileNotFoundError, ProcessLookupError):
                break
            time.sleep(.002)
        _, errors = proc.communicate()
        if proc.returncode or not peak:
            raise RuntimeError(errors.decode())
    return peak


def run():
    result = {}
    reference = json.loads(Path('validation/benchmark.json').read_text())
    for key, g in GRIDS.items():
        star = 'k69' if key == 'k69c' else key
        previous = reference['cases']['k69']['best']
        with (ROOT/(star+'.csv')).open() as data, tempfile.TemporaryFile('w+') as source:
            print(g['lo'], g['hi'], g['trials'], g['bins'], 1, *g['durations'], file=source)
            next(data)
            n = 0
            for t, y in csv.reader(data):
                if key == 'k69c' and abs(math.remainder(float(t)-previous['epoch'], previous['period'])) <= .8*previous['duration']:
                    continue
                print(t, y, sep=',', file=source)
                n += 1
            assert n == reference['cases'][key]['n']
            result[key] = dict(n=n, native_cli_kib=sample([os.getenv('TRANSIT_BIN','build/transit')], source),
                               python_astropy_kib=sample([sys.executable, __file__, key], source))
            print(key, result[key], flush=True)
    OUT.write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    if len(sys.argv) == 1:
        run()
    else:
        os.environ['OMP_NUM_THREADS'] = '1'
        import numpy as np
        from astropy.timeseries import BoxLeastSquares
        g = GRIDS[sys.argv[1]]
        t, y = np.loadtxt(sys.stdin, skiprows=1, delimiter=',').T.copy()
        model = BoxLeastSquares(t, y, dy=float(y.std(ddof=1)))
        power = model.power(np.linspace(g['lo'],g['hi'],g['trials']), g['durations'],
                            objective='snr', method='fast', oversample=8)
        print(power.period[power.power.argmax()])
