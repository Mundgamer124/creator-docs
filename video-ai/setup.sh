#!/usr/bin/env bash
# Instala o kit video-ai de forma idempotente: verifica cada componente e só instala o que falta.
# Uso: bash video-ai/setup.sh            (runtime em $VIDEO_AI_HOME, padrão /home/user/video-ai)
#      SKIP_APT=1 bash video-ai/setup.sh (não tenta instalar pacotes do sistema)
set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOME_AI="${VIDEO_AI_HOME:-/home/user/video-ai}"
PY="$HOME_AI/.venv/bin/python"
log() { printf '\n== %s\n' "$*"; }

log "Pré-requisitos"
command -v ffmpeg >/dev/null || { echo "FFmpeg ausente: instale com 'apt-get install -y ffmpeg'"; exit 1; }
command -v uv >/dev/null || { echo "uv ausente: https://docs.astral.sh/uv/"; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a==22&&b>=19)?0:1)' \
  || { echo "Node >= 22.19 necessário (HyperFrames)"; exit 1; }
echo "ffmpeg $(ffmpeg -version | head -1 | cut -d' ' -f3), node $(node -v), $(uv --version)"

missing=()
ldconfig -p | grep -q 'libEGL.so.1' || missing+=(libegl1 libgles2)   # MediaPipe >= 1.x
command -v espeak-ng >/dev/null || missing+=(espeak-ng)              # voz sintética para testes
if ((${#missing[@]})); then
  if [[ "${SKIP_APT:-0}" == 1 || $(id -u) != 0 ]]; then
    echo "AVISO: faltam pacotes do sistema: ${missing[*]} (rode como root ou instale manualmente)"
  else
    log "apt: ${missing[*]}"
    apt-get install -y --no-install-recommends "${missing[@]}" >/dev/null 2>&1 \
      || { apt-get update -qq >/dev/null && apt-get install -y --no-install-recommends "${missing[@]}" >/dev/null; }
  fi
fi

log "Pastas em $HOME_AI"
mkdir -p "$HOME_AI"/{tools/motion,models/{yunet,mediapipe,nltk_data/tokenizers},projects,assets,audio,subtitles,renders,tests/{media,out}}
[[ -e "$HOME_AI/scripts" ]] || ln -s "$KIT/scripts" "$HOME_AI/scripts"

log "Ambiente Python (3.12, PyTorch CPU)"
check_py='import whisperx, demucs, scenedetect, cv2, mediapipe, ben2, sam2, transformers, librosa, torch; assert not torch.cuda.is_available() or True'
if [[ -x "$PY" ]] && "$PY" -c "$check_py" 2>/dev/null; then
  echo "já instalado e importável: nada a fazer"
else
  [[ -x "$PY" ]] || uv venv --python 3.12 "$HOME_AI/.venv"
  VIRTUAL_ENV="$HOME_AI/.venv" uv pip install -r "$KIT/requirements.lock.txt" --torch-backend=cpu
  "$PY" -c "$check_py"
fi

log "Node: Remotion + HyperFrames"
cp -n "$KIT/tools/motion/package.json" "$KIT/tools/motion/package-lock.json" "$HOME_AI/tools/motion/" 2>/dev/null || true
if (cd "$HOME_AI/tools/motion" && npx --no-install hyperframes --version && npx --no-install remotion versions) >/dev/null 2>&1; then
  echo "já instalado: nada a fazer"
else
  (cd "$HOME_AI/tools/motion" && npm ci --no-fund --no-audit)
fi

log "Modelos pequenos (os grandes do Hugging Face baixam no primeiro uso)"
dl() { [[ -s "$2" ]] && echo "ok  $(basename "$2")" || { curl -sSfL -o "$2.part" "$1" && mv "$2.part" "$2" && echo "baixado $(basename "$2")"; }; }
dl https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx \
   "$HOME_AI/models/yunet/face_detection_yunet_2023mar.onnx"
MP=https://storage.googleapis.com/mediapipe-models
for p in hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task \
         face_landmarker/face_landmarker/float16/1/face_landmarker.task \
         face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite \
         pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task \
         image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite; do
  dl "$MP/$p" "$HOME_AI/models/mediapipe/$(basename "$p")"
done
if [[ ! -d "$HOME_AI/models/nltk_data/tokenizers/punkt_tab/portuguese" ]]; then
  tmp=$(mktemp -d)
  curl -sSfL -o "$tmp/punkt_tab.zip" https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/tokenizers/punkt_tab.zip
  python3 -m zipfile -e "$tmp/punkt_tab.zip" "$HOME_AI/models/nltk_data/tokenizers/" && rm -rf "$tmp"
  echo "baixado punkt_tab"
else
  echo "ok  punkt_tab"
fi

log "Pronto. Teste tudo com: bash $KIT/tests/run_all.sh"
