#!/bin/bash
# Renderiza todos os quadros em paralelo (N processos intercalados) e monta o MP4 final.
set -e
cd "$(dirname "$0")/.."
N=${N:-3}
for i in $(seq 0 $((N-1))); do node render/render.mjs $i 999999 $N > build/render_$i.log 2>&1 & done
wait
FPS=$(python3 -c "import json;print(json.load(open('build/timeline.json'))['fps'])")
mkdir -p saida
ffmpeg -y -v error -framerate $FPS -i build/frames/%05d.jpg -i build/mix.wav \
  -vf "subtitles=build/legendas.ass:fontsdir=assets/fonts,format=yuv420p" \
  -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart \
  -c:a aac -b:a 192k -shortest saida/como-funciona-um-micro-ondas.mp4
echo "vídeo: saida/como-funciona-um-micro-ondas.mp4"
