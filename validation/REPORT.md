# How well does the search work?

[Open the lab](https://yonidavidson.github.io/transit-rattle/#lab) · [Full timings](benchmark.json) · [Memory](memory.json) · [Synthetic experiments](injection.json) · [Input provenance](sources.json)

**Transit Rattle and Astropy chose the same trial periods in three targeted searches.** The largest depth difference was about 39 ppm on Kepler-69 b, or 7.9% of Astropy's fitted depth. These are recoveries of known planets on selected grids. Neither the scores nor three successful examples establish a discovery threshold.

## Search results

| Target | Observations | Trials | Winning period, days | In transit | Rattle depth, ppm | Astropy depth, ppm | Score rank correlation |
|---|---:|---:|---:|---:|---:|---:|---:|
| Kepler-69 b | 58,938 | 10,001 | 13.722 | 934 | 458.31 | 497.58 | 0.9623 |
| Kepler-69 c | 57,461 | 7,001 | 242.47 | 133 | 275.37 | 277.14 | 0.9803 |
| HAT-P-7 b | 6,770 | 12,001 | 2.20475 | 444 | 6,067.96 | 6,161.24 | 0.9848 |

The last column is Spearman correlation between the full two score arrays for that grid. The displayed precision reflects grid spacing. Scientific uncertainties require a separate fit. The first pass used 8–18 days and 1,024 bins. From its winning epoch and duration, we masked all readings at circular distances up to 0.8 fitted durations from each transit center. Both implementations received the same masked data. The second pass used 200–270 days and 8,192 bins. The HAT-P-7 search used 1–4 days and 512 bins. See [exact duration lists](../docs/data/grids.json).

## Data and preprocessing

[tools/data.py](../tools/data.py) reads 21 long-cadence FITS files from the NASA Kepler archive at MAST. The two inputs are KIC 8692861, quarters 1–17, and KIC 10666592, quarters 0–3. The [manifest](sources.json) identifies each file by URL and SHA-256, and records counts before and after selection. The loader checks each raw HDU's ones-complement checksum, target and quarter.

We keep finite times and positive, finite PDCSAP flux with SAP_QUALITY equal to zero. Within each quarter we divide by a centered 151-sample running median with reflected boundaries, subtract unity and scale to parts per million (ppm). We drop absolute residuals of 2,000 ppm or more on Kepler-69 and 12,000 ppm or more on HAT-P-7. Times are stored as BKJD (BJD minus 2,454,833) to seven decimal places and flux to 0.01 ppm. All tests use those same rounded CSV values.

These choices are specific to the examples. The filter spans a number of retained samples and can bridge gaps. Detrending and clipping can suppress deep or long signals, and real stellar noise is correlated. Both factors affect scores. [Regenerate](../tools/data.py) with `python3 tools/data.py` and inspect the resulting diff. Set FITS_DIR to reuse a local cache.

## Algorithm

For each trial period P, fold times relative to the first sample. Place each reading into one of B equal bins by the fractional part of (time − origin) / P. Accumulate counts and mean-centered sums. For each requested duration D, round B × D / P to the nearest integer with half steps rounded up and clamp to 1 through B − 1. Evaluate all B circular starts, including windows crossing phase zero. Subtract one outgoing bin and add one incoming bin at each step.

Let a and b count the samples inside and outside. Require at least three in each group. Let Δ be mean outside minus mean inside, and s the sample standard deviation of the input flux. Only positive dips compete. The reduction in residual sum of squares compared with a constant is Δ²ab/(a+b). The score is its square root divided by s, equivalently

$$
S = \frac{\Delta}{s\sqrt{1/a + 1/b}}.
$$

A zero score denotes no valid dip. Exact ties retain the first requested duration, then earliest starting bin within it, then the first period across rows. The epoch is the box midpoint in the first cycle relative to the first observation. Input times must be nondecreasing and span a positive range. For T periods, N samples, W durations and B bins, native time scales as O(T(N + WB)) and storage as O(N + B + T).

The sample scatter includes the signal. The score is a ranking statistic. It makes no correction for the number of periods searched, correlated noise, unequal flux errors or the look-elsewhere effect. Eclipsing binaries, stellar activity, harmonics and systematics can all produce peaks.

## Benchmark design

[tools/benchmark.py](../tools/benchmark.py) uses Python 3.12.16, Astropy 8.0.3, NumPy 2.3.5 and Linux x86-64 on an AMD EPYC 9V74. It sets OMP_NUM_THREADS=1, warms each method once per case, alternates call order and records five timed calls each. Astropy uses BoxLeastSquares.power with method fast, objective snr, oversample 8 and a constant error equal to the light curve's sample standard deviation. Each method gets the same trial periods, data and requested durations. Astropy chooses its own binning. For example, its fitted duration on Kepler-69 b is 0.1800 d and ours is 0.2144 d. This helps explain why the depths differ even when the winning period agrees.

| Search | Native seconds, median [range] | Python wrapper, median | Astropy seconds, median [range] |
|---|---:|---:|---:|
| Kepler-69 b | 2.783 [2.676–2.906] | 2.867 | 3.575 [3.424–3.899] |
| Kepler-69 c | 3.587 [3.519–4.061] | 3.685 | 6.319 [6.116–6.554] |
| HAT-P-7 b | 0.519 [0.463–0.613] | 0.576 | 0.577 [0.466–0.591] |

Native timing starts after parsing and output allocation, and includes the scan and peak selection. Wrapper time includes subprocess startup and CSV conversion in both directions. Astropy timing covers power on a constructed model. FITS preparation, mask construction, import time and plotting are excluded. The lab times its own Wasm computation on the visitor's device. Resource contention on a shared machine and differences in grid work limit generalization. In particular the HAT-P-7 wrapper and Astropy timings are essentially tied.

[tools/memory.py](../tools/memory.py) separately samples Linux VmHWM every 2 ms until each fresh process exits, once per case. The memory footprint includes input parsing and runtime libraries. The Astropy process includes Python and NumPy. The native process excludes the Python driver. Sampling can miss a late peak. This compares two deployment footprints and cannot isolate algorithm allocations.

| Search | CLI peak KiB | Python + Astropy peak KiB |
|---|---:|---:|
| Kepler-69 b | 4,240 | 57,320 |
| Kepler-69 c | 4,036 | 57,228 |
| HAT-P-7 b | 1,480 | 55,416 |

## Blind injections and a negative control

Each of 20 seeds per depth defines a 60-day time series sampled every 0.02043 d with 15% random dropout, a random period between 2.2 and 4.8 days, random epoch, a 0.13 d box and 200 ppm independent Gaussian noise. The same seeds pair the depths. We search 601 periods from 2 to 5 days and widths of 0.10, 0.13 and 0.16 d with 128 phase bins. Recovery means the global winner lies within 0.01 d of the injected period.

| Injected depth | Recovered | Median winning score |
|---|---:|---:|
| 0 ppm | 0/20 | 4.46 |
| 100 ppm | 12/20 | 5.00 |
| 200 ppm | 20/20 | 8.66 |
| 400 ppm | 20/20 | 16.31 |
| 800 ppm | 20/20 | 27.80 |

Noise alone still produces a winning period. The zero-depth row counts accidental agreement with an unused random period. It does **not** measure the false-positive rate. These tests only measure this small synthetic design. Run `RECORD=1 PYTHONPATH=python python3 tests/check.py` to refresh them.

## Verification

- [Direct enumeration](../tests/check.py) independently constructs masks for every candidate on 45 small series, 315 trial periods total. It checks counts, depth, score and the fit implied by epoch and duration, allowing equivalent windows where bins are empty. It also checks seven invalid requests.
- [Cross-build comparison](../tests/parity.cjs) checks period, epoch, duration, depth, score and count for all **29,003** rows, plus the winner index. The observed maximum absolute difference was **0** in this run. The regression limit is below 1e-8 per field. Shared source means these builds can share a bug.
- [Browser tests](../tests/site.py) exercise widths of 320, 390, 768 and 1,440 CSS pixels in Chromium. They include the masked search, noise, rejection of an unsorted file, recovery from a locally loaded HAT-P-7 CSV, scan export, video playback and reset at 390 and 1,440. This is emulation. Native Safari and physical phones remain untested.
- The [Rattle proof job](https://github.com/yonidavidson/transit-rattle/actions/runs/50521779665/job/155888539567) at commit [6e3b097](https://github.com/yonidavidson/transit-rattle/commit/6e3b097fb83736d01340961f9d87e5d4345485cb) passed the application theorem and verdict stages, then executed the resulting binary against all three browser grids with zero observed difference. The local machine ran out of memory while checking the upstream core library. The successful build ran on GitHub's Ubuntu 24.04 runner.
- The [Rattle code](../engine/src/bls.rt) declares contracts on bin clamping, width clamping and circular advancement. The [benchmark build](../tools/native.sh) used --unproved. The [full build](../tools/prove.sh) separately requests a Rattle verdict. No end-to-end proof of floating-point BLS, code generation, browser parity or astrophysical interpretation is claimed.

## References

- [Kovács, Zucker & Mazeh, 2002, A box-fitting algorithm in the search for periodic transits](https://doi.org/10.1051/0004-6361:20020802)
- [MAST Kepler-69 worked example](https://spacetelescope.github.io/mast_notebooks/notebooks/Kepler/identifying_transiting_planet_signals/identifying_transiting_planet_signals.html)
- [Astropy Box Least Squares](https://docs.astropy.org/en/stable/timeseries/bls.html)
- [NASA Exoplanet Archive, HAT-P-7](https://exoplanetarchive.ipac.caltech.edu/overview/HAT-P-7)

## Discrete reference model

[Search](../model/src/Lib.antt) is an independent AnTT model checked by the Rattle logic step. To reproduce the check on Linux with Bazelisk installed, run `tools/math.sh`. This reuses the pinned upstream logic and compiler. The model adds no axioms.

| Results | Meaning |
|---|---|
| bucket_bound, advance_bound | The ideal integer-tick phase maps inside a positive bin count. Circular succession preserves that range. |
| valid_bin, valid_width, preserve_width | Saturation keeps bins in range and widths strictly inside a cycle, preserving already valid widths. |
| update_count | If departing measurements are inside and arrivals outside, the new count is bounded by the sample size. |
| covers, disjoint, row_offset | Each trial index falls into exactly one side of any split. The six result columns fit the corresponding chunk. |
| selected, dominates, earliest | Induction on the inclusive last index proves that the selected index is in the grid, its score dominates every trial and ties retain the earliest index. |

Scores here are ordinal ranks. Times and indices are unbounded natural numbers. These theorems do not establish the equivalence of the discrete model to the floating-point implementation. In particular, bucket boundaries may be affected by rounding and the model does not bound score error. The small-grid reference test and cross-build comparisons exercise those implementations empirically.
