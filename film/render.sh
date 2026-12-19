#!/bin/bash
set -euo pipefail
node film/render.cjs | ffmpeg -loglevel error -y \
  -f rawvideo -pix_fmt rgba -s 1920x1080 -framerate 24 -i - \
  -i build/score.wav -i docs/captions.vtt \
  -map 0:v -map 1:a -map 2:s \
  -c:v libx264 -pix_fmt yuv420p -crf 21 -threads 5 -preset fast -g 96 \
  -c:a aac -b:a 144k -ar 48000 -af volume=-0.8dB \
  -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng \
  -movflags +faststart -metadata title="One star. Two shadows. | Transit Rattle" build/film.mp4
mv build/film.mp4 docs/transit.mp4
