# Transit Rattle

[**Open the interactive lab**](https://yonidavidson.github.io/transit-rattle/) · [Watch the 2:42 film](https://yonidavidson.github.io/transit-rattle/#film) · [Validation report](validation/REPORT.md) · [CI](https://github.com/yonidavidson/transit-rattle/actions)

A small, independent [Box Least Squares](https://doi.org/10.1051/0004-6361:20020802) transit search written in [Rattle](https://github.com/anthropics/rattle). Recover two known planets from one noisy Kepler light curve. Then add noise, hide a transit, or run the engine on your own measurements.

[![One star. Two shadows. Watch the narrated film.](docs/poster.jpg)](https://yonidavidson.github.io/transit-rattle/#film)

## Why Rattle?

A dip can straddle the end and start of an orbit. In an eight-slot grid, the search must move from slot 7 to slot 0. A jump to slot 1 would stay in bounds while skipping part of the dip. We put the exact wraparound rule in [the source](engine/src/bls.rt) and checked it with Rattle. In a separate copy, we made that mistake on purpose. The checker flagged the broken rule. [Reproduce the test](film/README.md#the-wraparound-test) or [watch the example at 0:39](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2#t=39.417).

On the second Kepler-69 search, our native build took **3.59 seconds** versus **6.32 seconds** for Astropy, a 43% reduction in median search time on this machine. Both picked 242.47 days. The timing used a separate build with proof checking off. The two methods use different binning, so this comparison cannot isolate the effect of the language. The browser build matched all six native outputs on 29,003 trials in our tests.

## Try the experiment

1. Tap **Scan Kepler-69**. The lab tests 10,001 orbital periods against 58,938 observations. The strongest box repeats every **13.722 days**.
2. Choose **Mask b and find c**. After excluding 1,477 observations near that first crossing, a second search finds **242.47 days**. Only 133 remaining measurements fall in this box.
3. Switch between the original light curve, the search scores and the folded view. Export every trial as CSV. Try HAT-P-7, or raise the noise to see when a peak stops winning.

Select **Search your own light curve** underneath the plot to fit local data. Use a sorted CSV of time in days and detrended residual brightness in ppm, with an optional `time_days,flux_ppm` header. You can adjust the grid and box durations. The web form accepts up to 100,000 rows or 8 MiB. The CLI accepts up to a million samples. For a quick check, [download the HAT-P-7 example](docs/data/hat7.csv) and run it with the form defaults.

All browser calculations run on the device. The website includes prepared light curves and a worker that runs a WebAssembly build of the numerical source. The star is an illustration. The plotted measurements come from NASA Kepler.

## What is implemented

- [Rattle engine](engine/src/bls.rt) with input validation, phase folding, a circular sliding window, multiple transit widths, best-fit selection and periodic masking.
- [Rattle CLI](engine/src/main.rt) for Linux x86-64 with CSV input and output. [Python interface](python/transit_rattle) using the standard library to run that executable.
- [Browser build](tools/web.sh) using the same numerical statements. This source uses Rattle's Rust dialect. The build removes dialect and proof annotations and compiles the result with Rust to Wasm. [Bindings](tools/browser.rs) expose buffers to the worker. No Python or server computation is needed on the phone.
- [Benchmarks](validation/benchmark.json), [injection tests](validation/injection.json), [data provenance](validation/sources.json), [film source and narration](film/README.md).

This is a research preview of equal-weight, binned, downward boxes. It does not implement weighted observations, a physical transit model, automatic vetting or the full Lightkurve or Astropy API. The targeted grids revisit known signals. No planet discovery or confirmation is claimed.

## Download a build

Each successful [test workflow](https://github.com/yonidavidson/transit-rattle/actions/workflows/ci.yml) produces a Linux x86-64 archive with the fast, unproved native CLI, Python wheel and SHA-256 checksums. To use a build, open a successful run and download its artifact while signed in to GitHub. Unzip the download and extract the tarball. Run `sha256sum -c SHA256SUMS` inside the extracted directory. The wheel can use the executable from that directory by setting `export TRANSIT_BIN="$PWD/transit-rattle"`. The steps below build from source.

## Native quick start

Use Linux x86-64 with Bash, curl, tar and sha256sum. The optional convenience script downloads a [community build](https://github.com/oh-meh/rattle-unofficial-build/releases/tag/3237c14-1) pinned to Rattle revision [3237c14](https://github.com/anthropics/rattle/tree/3237c1496bb7566637d2bacf51c67d8c984d4e56). It checks the archive and executable digests. Review the source and toolchain before use. For your own matching installation, skip the download and set RATTLE_HOME to the directory containing bin/rattle and lib/*.rti.

```sh
git clone https://github.com/yonidavidson/transit-rattle.git
cd transit-rattle
tools/toolchain.sh
tools/native.sh
(echo '8 18 10001 1024 0 .09 .12 .15 .18 .22' && cat docs/data/k69.csv) | build/transit
```

The [full Rattle build passed its theorem and verdict checks](https://github.com/yonidavidson/transit-rattle/actions/runs/50521779665/job/155888539567). That executable matched the browser results across 29,003 trial periods. A [separate mathematical model](model/src/Lib.antt) checks discrete properties including the earliest maximum on a finite grid.

The quick build uses `--unproved -O3`. The binary used for timings has **no proof verdict**. The separate Bazel build in [tools/prove.sh](tools/prove.sh) runs the proof pipeline, including the standard library. It requires Bazelisk and substantial memory. Run `tools/math.sh` to check just the discrete model. See the [scope of verification](validation/REPORT.md#verification).

The first input line gives the low and high periods in days, number of trials, phase bins, output mode (0 for best or 1 for all), then one or more durations in days. Follow it with sorted time and flux pairs, optionally headed `time_bkjd,flux_ppm`. The time origin carries through to the fitted epoch. Flux units carry through to the depth. The CLI writes six columns to stdout and the zero-based winner, internal seconds and input count to stderr. An invalid request exits with code 2. A score of zero means there was no admissible dimming box at that trial.

## Python

Use Python 3.10 or later. The interface needs the native binary from the previous step.

```sh
PYTHONPATH=python python3 examples/two_planets.py
```

For use outside the checkout, run `python3 -m pip install .` in your virtual environment and set `TRANSIT_BIN` to the absolute path of the executable. Alternatively put the executable on PATH as `transit-rattle`. The Python distribution contains the wrapper only.

```python
from transit_rattle import search

scan = search(time, flux, 8, 18, 10001, [.09, .12, .15, .18, .22], bins=1024)
print(scan.best.period, scan.best.depth, scan.best.score)
keep = scan.best.outside(time)  # Boolean list for the second search
```

See [the complete example](examples/two_planets.py) for loading data and applying the mask. Set `full=False` to return just the winner in `scan.rows`.

## Measurements

Median seconds over five paired warm runs on one Linux machine. The native column measures the scan and peak selection. Python wrapper times include a subprocess, CSV and result construction. Astropy uses its fast SNR objective. The methods have different phase and duration discretizations.

| Signal | Winning period in both searches | Native Rattle | With Python wrapper | Astropy |
|---|---:|---:|---:|---:|
| Kepler-69 b | 13.722 d | 2.78 s | 2.87 s | 3.58 s |
| Kepler-69 c | 242.47 d | 3.59 s | 3.69 s | 6.32 s |
| HAT-P-7 b | 2.20475 d | 0.52 s | 0.58 s | 0.58 s |

Read [the report](validation/REPORT.md) for depth differences, runtime variability, memory, negative controls and limits on interpreting these results.

## Run the checks

After the native build, run the following at the repository root with Node.js 20+, Python 3.12 and a virtual environment.

```sh
export PYTHONPATH=python
python3 -m pip install numpy scipy astropy playwright
python3 -m playwright install chromium
python3 tests/check.py
node tests/parity.cjs
python3 tests/site.py
BENCH_OUT=build/benchmark.json python3 tools/benchmark.py
python3 tools/memory.py
```

The included web build is ready to serve with `python3 -m http.server 8000 --directory docs`. To rebuild, install Rust, run `rustup target add wasm32-unknown-unknown`, then `tools/web.sh && node tests/parity.cjs`. GitHub Pages serves the docs directory, including [captions](docs/captions.vtt) and the [MP4](https://yonidavidson.github.io/transit-rattle/transit.mp4).

## Credits

NASA Kepler data were obtained from [MAST](https://archive.stsci.edu/missions/kepler/lightcurves/). Funding for the Kepler mission was provided by NASA's Science Mission Directorate. The [MAST tutorial on Kepler-69](https://spacetelescope.github.io/mast_notebooks/notebooks/Kepler/identifying_transiting_planet_signals/identifying_transiting_planet_signals.html) inspired the two-pass experiment. The scientific method follows Kovács, Zucker & Mazeh (2002). The reference implementation is [Astropy BLS](https://docs.astropy.org/en/stable/timeseries/bls.html). The bundled fonts have [individual SIL Open Font Licenses](docs/fonts). This independent project has no affiliation with NASA, STScI, Anthropic or Astropy.
