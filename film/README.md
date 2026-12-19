# One star. Two shadows.

[Watch the film with captions](https://yonidavidson.github.io/transit-rattle/#film) · [Download the MP4](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2) · [Read the transcript](../docs/captions.vtt)

| Start | What to look for |
| --- | --- |
| [0:00](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2#t=0) | Stack observations from successive orbits to make faint dips line up. |
| [0:39](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2#t=39.417) | See how Rattle catches an indexing mistake that stays within bounds. |
| [1:49](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2#t=109.333) | Compare native search times and check that the browser gives the same results. |
| [2:20](https://yonidavidson.github.io/transit-rattle/transit.mp4?v=2#t=139.792) | See why a search can find a peak even in pure noise. |

## The wraparound test

Imagine the orbit divided into eight slots. A single dip can begin in slot 7 and end in slot 0. If the code jumps from 7 to 1, the index is perfectly legal, yet the search skips part of the dip.

The [next_bin function](../engine/src/bls.rt#L24-L31) has separate rules for staying in range and returning to the first slot. This is the rule that catches the mistake.

```rust
ensures { bins ≤ index + 1 → result ≡ 0 }
```

The checker considers all inputs covered by the contract, including grid sizes other than eight. To reproduce the experiment, use a Linux checkout with Bazelisk available as `bazel` and the pinned [Rattle workspace](../tools/prove.sh) prepared by `tools/prove.sh`. Run the following from the repository root. The subshell edits a temporary copy.

```bash
(
  set -eu
  rattle="${RATTLE_WORKSPACE:-$PWD/build/rattle-3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle}"
  rattle="$(realpath "$rattle")"
  work="$(mktemp -d)"
  cp -r .bazelversion MODULE.bazel engine "$work/"
  cd "$work"
  trial() {
    bazel run --jobs=1 --override_module=rattle="$rattle" //engine:transit.dev
  }
  trial
  python3 - <<'PY'
from pathlib import Path
path = Path("engine/src/bls.rt")
src = path.read_text()
good = "if bins == 0 || index >= bins - 1 { 0 } else { index + 1 }"
bad = "if bins < 2 { 0 } else if index >= bins - 1 { 1 } else { index + 1 }"
assert src.count(good) == 1
path.write_text(src.replace(good, bad))
PY
  if trial > changed.log 2>&1; then
    echo "Unexpected success for the changed function"
    exit 1
  fi
  grep -F 'bins ≤ index + 1 → result ≡ 0' changed.log
  echo "Full log in $work/changed.log"
)
```

The original passed its development trial. The change preserved the range rule for every nonempty grid, including the one-slot case. Rattle reported one failed goal, the requirement to return zero. This development trial is a quick way to see the failure. The [full build](https://github.com/yonidavidson/transit-rattle/actions/runs/50521779665/job/155888539567) checks the original program and produces the proof verdict. See [verification scope](../validation/REPORT.md#verification) for the properties covered.

## What the plots measure

The star and orbit are illustrations. The two searches use NASA Kepler observations. The plotted scores, observation counts and folded curves come from the native fits. The solid traces show binned averages. The final control uses the first zero-depth case from [the injection test](../tests/check.py), with seed 0 and 601 periods. Its highest score occurs at 2.185 days even though the data contain no injected planet.

The [benchmark](../validation/benchmark.json) reports medians of five warm runs on one machine. For Kepler-69 c, native Rattle took 3.59 s and Astropy took 6.32 s. Both selected 242.47 days. The native timing used an optimized build with proof checks off. The implementations differ in binning and duration handling, so the 43% saving applies to this comparison. [Browser parity](../tests/parity.cjs) compares all six outputs across 29,003 trials independently of that timing.

## Rebuild the visuals using the included soundtrack

The film has 3,883 frames at 24 fps (2:41.79), 1920 × 1080 H.264 video, a stereo AAC soundtrack and an English subtitle track. The player also loads the same 49 cues as WebVTT. A matching [timing file](timing.json) drives the animation.

Start at the repository root after the [native quick start](../README.md#native-quick-start). Install Node.js, npm, Python with NumPy and FFmpeg with libx264. This rewrites the local poster and movie. Re-encoding the saved soundtrack is lossy.

```sh
npm ci --prefix film
FILM=1 node tests/parity.cjs
PYTHONPATH=python python3 film/noise.py
cp film/timing.json build/timing.json
ffmpeg -y -i docs/transit.mp4 -map 0:a:0 -ar 48000 -ac 2 -af volume=0.8dB build/score.wav
STILLS=1 node film/render.cjs
film/render.sh
```

The procedural star illustration is shared with the site. Rebuild it separately with `node film/star.cjs`. [Fonts and licenses](../docs/fonts) are included.

## Regenerate the narration and music

We used Kokoro v1.0 with the synthetic English voice `af_heart`. Each scene in the [script](script.json) is spoken as a continuous take. [voice.py](voice.py) reads phoneme durations from the model to time the captions. [sound.py](sound.py) levels the takes and lowers the original score under speech.

Download both files from [Kokoro ONNX model files v1.0](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) into a local directory. Set `VOICE_DIR` to that directory. The weights are external. The SHA-256 digests used for this cut are below.

```text
7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5  kokoro-v1.0.onnx
bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d  voices-v1.0.bin
```

On Linux with `libseccomp.so.2` installed, replace the timing copy and audio extraction above with the following steps. The speech process disables network access before loading the voice runtime. Start with a fresh `build/voice` directory when changing models.

```sh
python3 -m pip install numpy scipy onnx==1.24.0 onnxruntime==1.32.0 kokoro-onnx==0.6.1
python3 film/voice.py "$VOICE_DIR/kokoro-v1.0.onnx" "$VOICE_DIR/voices-v1.0.bin"
python3 film/sound.py
cp build/timing.json film/timing.json
```

Review the takes and new timings before rendering. If speech durations change, update the chapter offsets in [the player](../docs/index.html) and check the film links and [site tests](../tests/site.py).
