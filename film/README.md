# One star. Two shadows.

[Watch with captions](https://yonidavidson.github.io/transit-rattle/#film) · [MP4](https://yonidavidson.github.io/transit-rattle/transit.mp4) · [Transcript and cue times](../docs/captions.vtt)

The film runs for 119.8 seconds at 24 fps, with 2,875 frames at 1920 × 1080, H.264 video, AAC narration and English subtitles. The player uses a matching WebVTT file. Each of the twelve scenes is rendered in [render.cjs](render.cjs). The star texture is procedural. Its colors, the orbit and the planet sizes are illustrative. The measured periodograms, observation counts and folded curves use the native fits from the two Kepler-69 searches. The visible trace is a binned guide to the eye.

## Rebuild the visuals using the included soundtrack

Run these commands at the repository root with the native engine built, Node.js, npm and FFmpeg (including libx264) installed. This rewrites the local poster and movie. Work in a clean checkout if you want to compare the result. Re-encoding audio is lossy.

```sh
npm ci --prefix film
FILM=1 node tests/parity.cjs
cp film/timing.json build/timing.json
ffmpeg -y -i docs/transit.mp4 -map 0:a:0 -ar 48000 -ac 1 build/score.wav
STILLS=1 node film/render.cjs
film/render.sh
```

To regenerate the star illustration separately, run `node film/star.cjs`. The same image appears on the site and in the movie. The fonts and their licenses are in [docs/fonts](../docs/fonts).

## Sound

The English voice is synthetic, created with Piper (piper-tts 1.9.2, en_US-lessac-medium). [Script](script.json) includes pronunciation cues. [sound.py](sound.py) mixes speech with a quiet original synthesized score and computes scene lengths and caption timings. The model is external. See the [voice card](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/lessac/medium/MODEL_CARD) and the [dataset terms](https://www.cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html) for provenance. No voice weights are redistributed.

The supplied audio can be reused locally without running a speech model. The sound script accepts the path to an ONNX voice with its adjacent JSON configuration. If editing narration, review the output for timing and pronunciation before rendering. Synthesis may produce different durations. The model used had SHA-256 `5efe09e69902187827af646e1a6e9d269dee769f9877d17b16b1b46eeaaf019f`.
