"""Use the first zero-depth control from tests/check.py for the last plot."""
import json
from pathlib import Path

import numpy as np
from transit_rattle import search

gen = np.random.default_rng(0)
time = np.arange(0, 60, .02043)
time = time[gen.random(len(time)) > .15]
period = gen.uniform(2.2, 4.8)
gen.uniform(0, period)  # epoch draw in the paired injection test
flux = gen.normal(0, 200, len(time))
scan = search(time, flux, 2, 5, 601, [.1, .13, .16], 128)
Path("build/noise.json").write_text(json.dumps({
    "fit": [scan.best.period, scan.best.epoch, scan.best.duration, scan.best.depth,
            scan.best.score, scan.best.n_in],
    "scores": [row.score for row in scan.rows],
}))
