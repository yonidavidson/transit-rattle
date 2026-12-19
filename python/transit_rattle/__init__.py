"""Small subprocess interface. All fitting is done in the native executable."""
import os
import math
from dataclasses import dataclass
from pathlib import Path
import shutil
import subprocess

@dataclass(frozen=True)
class Fit:
    period: float
    epoch: float
    duration: float
    depth: float
    score: float
    n_in: int

    def outside(self, times, scale=1.6):
        """Keep observations outside the periodic exclusion window."""
        if self.score <= 0 or not (0 < scale < self.period/self.duration):
            raise ValueError("Need a nonempty fit and a sensible scale")
        return [abs(math.remainder(t-self.epoch,self.period))>scale*self.duration/2 for t in times]

@dataclass(frozen=True)
class Scan:
    best: Fit
    rows: list[Fit]
    seconds: float
    observations: int

def search(time, flux, low, high, trials, durations, bins=1024, *, full=True, exe=None):
    """Fit an equal-weight downward box. Times and durations use days, flux uses ppm."""
    root=Path(__file__).resolve().parents[2]
    binary=exe or os.getenv('TRANSIT_BIN') or shutil.which('transit-rattle') or root/'build/transit'
    args=[low, high, trials, bins, int(full), *durations]
    rows=''.join(f'{float(t)},{float(y)}\n' for t,y in zip(time,flux,strict=True))
    command=' '.join(map(str,args))+'\n'+rows
    proc=subprocess.run([str(binary)],input=command,text=True,capture_output=True,timeout=600)
    if proc.returncode:
        raise ValueError(proc.stderr.strip() or f'Native engine exited {proc.returncode}')
    winner,elapsed,n=proc.stderr.strip().splitlines()[-1].split()
    output=[]
    for line in proc.stdout.splitlines()[1:]:
        *params,inside=line.split(',')
        output.append(Fit(*map(float,params),int(inside)))
    if len(output)!=(trials if full else 1): raise RuntimeError('Incomplete output')
    return Scan(output[int(winner) if full else 0],output,float(elapsed),int(n))
