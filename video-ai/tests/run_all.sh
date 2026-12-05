#!/usr/bin/env bash
# Executa os testes reais de todas as 12 ferramentas + scripts. Saída: PASSOU/FALHOU por item.
# Uso: bash video-ai/tests/run_all.sh   (FULL=1 inclui BEN2 em vídeo, ~7 min em CPU)
set -uo pipefail
KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export VIDEO_AI_HOME="${VIDEO_AI_HOME:-/home/user/video-ai}"
H=$VIDEO_AI_HOME; PY="$H/.venv/bin/python"; S="$H/scripts"; M="$H/tests/media"; O="$H/tests/out/run_all"
NPX="npx --prefix $H/tools/motion"
rm -rf "$O"; mkdir -p "$O"; LOG="$O/log.txt"; : > "$LOG"
pass=0; fail=0
run() { local name=$1; shift; local t=$SECONDS
  if "$@" >>"$LOG" 2>&1; then printf '  PASSOU  %-28s %4ss\n' "$name" $((SECONDS-t)); ((pass++))
  else printf '  FALHOU  %-28s (veja %s)\n' "$name" "$LOG"; ((fail++)); fi; }

bash "$KIT/tests/make_test_media.sh" >>"$LOG" 2>&1
echo "Ferramentas:"
run "FFmpeg (ler/converter/9:16)" bash -c "ffmpeg -hide_banner -loglevel error -y -i $M/scenes.mp4 -vf scale=360:640 -c:v libx264 $O/ff.mp4 && [ \$(ffprobe -v error -show_entries stream=height -of csv=p=0 $O/ff.mp4 | head -1) = 640 ]"
run "PySceneDetect+YuNet+MediaPipe" "$PY" "$KIT/tests/test_stage1.py"
run "WhisperX (palavra a palavra)" bash -c "'$PY' $S/transcribe.py $M/fala_pt.wav --out $O && grep -q inteligência $O/fala_pt.words.json"
run "Demucs (voz/instrumental)" "$PY" "$S/separate_audio.py" "$M/mix_voz_musica.wav" --out "$H/tests/out/demucs"
run "CLAP (análise de áudio)" "$PY" "$KIT/tests/test_stage4.py"
run "DepthAnythingV2+BEN2+SAM2" "$PY" "$KIT/tests/test_stage5.py"
run "HyperFrames (animação)" bash -c "rm -rf $O/hf && mkdir -p $O/hf && cp $KIT/tests/fixtures/hyperframes/index.html $O/hf/ && cd $O/hf && $NPX hyperframes render -o $O/hyperframes.mp4 --quiet && [ \$(ffprobe -v error -show_entries format=duration -of csv=p=0 $O/hyperframes.mp4 | cut -d. -f1) = 3 ]"
run "Remotion (React -> MP4)" bash -c "rm -rf $O/rm && mkdir -p $O/rm && cp -r $KIT/tests/fixtures/remotion/src $O/rm/ && ln -s $H/tools/motion/node_modules $O/rm/node_modules && cd $O/rm && npx remotion render src/index.ts Teste $O/remotion.mp4 --browser-executable=\$(command -v google-chrome || command -v chromium) --log=error && [ -s $O/remotion.mp4 ]"
echo "Scripts de produção:"
run "make_short (rosto -> 9:16)" "$PY" "$S/make_short.py" "$M/demo_horizontal.mp4" --out "$O/short.mp4"
run "transcribe + karaoke_subs" bash -c "'$PY' $S/transcribe.py $O/short.mp4 --out $O && '$PY' $S/karaoke_subs.py $O/short.words.json --video $O/short.mp4 --out $O/short_legendado.mp4"
run "auto_cuts (3 cenas + split)" bash -c "'$PY' $S/auto_cuts.py $M/scenes.mp4 --split --out $O/cortes | grep -q '^3 cenas'"
run "parallax (profundidade 3D)" "$PY" "$S/parallax.py" "$M/car.jpg" --out "$O/parallax.mp4" --dur 2 --move dolly
run "remove_bg imagem (BEN2)" "$PY" "$S/remove_bg.py" "$M/woman_hands.jpg" --out "$O/sem_fundo.png"
run "remove_bg vídeo (MediaPipe)" bash -c "ffmpeg -loglevel error -y -t 1 -i $O/short.mp4 -vf scale=540:960 $O/clip.mp4 && '$PY' $S/remove_bg.py $O/clip.mp4 --out $O/clip_alpha.mov"
[[ "${FULL:-0}" == 1 ]] && run "remove_bg vídeo (BEN2)" "$PY" "$S/remove_bg.py" "$O/clip.mp4" --out "$O/clip_ben2.mov" --engine ben2
echo; echo "Resultado: $pass passaram, $fail falharam. Saídas em $O"
exit $((fail > 0))
