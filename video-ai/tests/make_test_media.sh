#!/usr/bin/env bash
# Gera/baixa as mídias de teste em $VIDEO_AI_HOME/tests/media (idempotente).
set -euo pipefail
M="${VIDEO_AI_HOME:-/home/user/video-ai}/tests/media"; mkdir -p "$M"; cd "$M"
ff() { ffmpeg -hide_banner -loglevel error -y "$@"; }
get() { [[ -s "$2" ]] || curl -sSfL -o "$2" "$1"; }

get https://storage.googleapis.com/mediapipe-tasks/hand_landmarker/woman_hands.jpg woman_hands.jpg
get https://storage.googleapis.com/mediapipe-assets/business-person.png business-person.png
get https://storage.googleapis.com/mediapipe-assets/portrait.jpg portrait.jpg
HF=https://huggingface.co/datasets/huggingface/documentation-images/resolve/main/transformers/tasks
get $HF/car.jpg car.jpg
get $HF/segmentation_input.jpg segmentation_input.jpg

[[ -s fala_pt.wav ]] || espeak-ng -v pt-br -s 150 -w fala_pt.wav \
  "Olá, pessoal! Bem-vindos ao canal. Hoje vamos aprender a editar vídeos com inteligência artificial."

# 3 cenas reais com zoom lento (PySceneDetect / SAM 2 vídeo)
if [[ ! -s scenes.mp4 ]]; then
  z="scale=640:360:force_original_aspect_ratio=increase,crop=640:360,zoompan=z='zoom+0.001':d=90:s=640x360:fps=30,setsar=1"
  ff -loop 1 -t 3 -i portrait.jpg -loop 1 -t 3 -i car.jpg -loop 1 -t 3 -i segmentation_input.jpg -f lavfi -i "sine=f=440:d=9" \
     -filter_complex "[0:v]$z[a];[1:v]$z[b];[2:v]$z[c];[a][b][c]concat=n=3:v=1:a=0[v]" \
     -map "[v]" -map 3:a -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest scenes.mp4
fi

# voz + "música" (acorde + batida) para Demucs/CLAP
[[ -s mix_voz_musica.wav ]] || ff -i fala_pt.wav \
  -f lavfi -i "aevalsrc='0.15*sin(2*PI*220*t)+0.12*sin(2*PI*277*t)+0.1*sin(2*PI*330*t)+0.5*exp(-30*mod(t,0.5))*sin(2*PI*60*t)':s=44100:d=8.5" \
  -filter_complex "[0:a]aresample=44100,pan=stereo|c0=c0|c1=c0[v];[1:a]pan=stereo|c0=c0|c1=c0[m];[v][m]amix=inputs=2:normalize=0[o]" \
  -map "[o]" -ac 2 -ar 44100 mix_voz_musica.wav

# vídeo horizontal com rosto se movendo + narração (Shorts com rastreamento)
[[ -s demo_horizontal.mp4 ]] || ff -loop 1 -i portrait.jpg -i fala_pt.wav -filter_complex \
  "[0:v]split[a][b];[a]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,boxblur=20[bg];[b]scale=-1:600[fg];[bg][fg]overlay=x='100+(W-w-200)*t/8.5':y=60:shortest=1,fps=30,format=yuv420p[v]" \
  -map "[v]" -map 1:a -t 8.5 -c:v libx264 -c:a aac demo_horizontal.mp4
echo "mídias de teste prontas em $M"
