#!/bin/bash
set -euo pipefail
node film/render.cjs | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s 1920x1080 -framerate 24 -i - -i build/score.wav -i docs/captions.vtt -map 0:v -map 1:a -map 2:s -c:v libx264 -pix_fmt yuv420p -crf 22 -threads 4 -preset veryfast -c:a aac -b:a 112k -af loudnorm=I=-16:TP=-1.5:LRA=8 -ar 48000 -c:s mov_text -metadata:s:s:0 language=eng -movflags +faststart -metadata title="One star. Two shadows." docs/transit.mp4
