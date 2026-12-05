# video-ai — kit de produção audiovisual com IA

Kit para produzir vídeos do YouTube (horizontais e Shorts) com transcrição palavra por palavra, legendas animadas, motion graphics, rastreamento, remoção de fundo, profundidade 3D, cortes automáticos e separação de áudio.

Esta pasta guarda o **código** (versionado). A parte pesada fica **fora do Git**, em `$VIDEO_AI_HOME` (padrão `/home/user/video-ai`):

```
/home/user/video-ai/
├── .venv/            Python 3.12 + PyTorch CPU (~3,5 GB)
├── tools/motion/     Remotion + HyperFrames (node_modules, ~0,5 GB)
├── models/           yunet/, mediapipe/, nltk_data/, huggingface/ (~3 GB)
├── scripts -> creator-docs/video-ai/scripts
├── projects/  assets/  audio/  subtitles/  renders/
└── tests/media, tests/out
```

## Instalar / reinstalar (idempotente)

```bash
bash video-ai/setup.sh          # só instala o que falta (verifica antes)
bash video-ai/tests/run_all.sh  # testes reais das 12 ferramentas + scripts (~4 min)
```

Requisitos: FFmpeg, `uv`, Node ≥ 22.19 e Chrome/Chromium. As bibliotecas `libegl1` e `espeak-ng` são instaladas pelo `apt` quando rodado como root.

Rede: além do PyPI e do npm, o kit acessa os seguintes hosts:

- `download.pytorch.org` e `download-r2.pytorch.org` (wheels de PyTorch CPU)
- `huggingface.co` (modelos)
- `storage.googleapis.com` (MediaPipe)
- `raw.githubusercontent.com` (YuNet e NLTK)

## Uso rápido

Ative o ambiente com `source /home/user/video-ai/.venv/bin/activate` e use os caminhos a partir de `/home/user/video-ai`.

| Tarefa | Comando |
|---|---|
| Transcrição + timestamps por palavra | `python scripts/transcribe.py video.mp4 --lang pt` → `subtitles/video.{words.json,srt,words.srt}` |
| Legenda karaokê queimada no vídeo | `python scripts/karaoke_subs.py subtitles/video.words.json --video video.mp4 --out renders/final.mp4` |
| Horizontal → Short 9:16 seguindo o rosto | `python scripts/make_short.py video.mp4 --out renders/short.mp4` |
| Cortes automáticos por cena | `python scripts/auto_cuts.py video.mp4 --split --out projects/cortes` |
| Separar voz / instrumental | `python scripts/separate_audio.py video.mp4 --stems 2` (ou `4`) |
| Remover fundo (imagem, BEN2) | `python scripts/remove_bg.py foto.jpg --out assets/foto.png` |
| Remover fundo (vídeo, MediaPipe, rápido) | `python scripts/remove_bg.py clipe.mp4 --out renders/clipe.mov` (`--bg "#00b140"` para fundo chroma) |
| Parallax 3D de uma foto | `python scripts/parallax.py foto.jpg --out renders/parallax.mp4 --move dolly\|orbit\|pan` |
| Motion graphics em HTML | `npx --prefix tools/motion hyperframes init projects/meu-video --example blank` e depois `hyperframes render` |
| Vídeo em React | ver `tests/fixtures/remotion/` e rodar `npx remotion render src/index.ts <Comp> out.mp4 --browser-executable=$(command -v google-chrome)` |

Fluxo típico de um Short:

1. `transcribe.py`
2. `make_short.py`
3. `karaoke_subs.py`
4. Opcional: `separate_audio.py` para limpar a voz e mixar a música com FFmpeg.

## Ferramentas, versões e desempenho em CPU

Ambiente: 4 vCPU, 15 GB de RAM, **sem GPU**.

| Ferramenta | Versão | Modelo | Tempo medido (CPU) |
|---|---|---|---|
| FFmpeg | 6.1.1 (sistema) | — | tempo real ou mais rápido |
| WhisperX | 3.8.6 | `small` int8 + wav2vec2 PT | ~15 s para 8,5 s de áudio |
| YuNet | OpenCV 5.1 | 2023mar | milissegundos |
| MediaPipe | 1.3.0 | mãos, rosto (478 pontos), pose lite, selfie seg. | ~0,2 s por quadro |
| BEN2 | commit 2c99a5d | Base | ~15 s por imagem, **~13 s por quadro de vídeo** |
| HyperFrames | 0.10.15 | — | 3 s de 1080×1920 em ~12 s |
| Remotion | 4.0.548 | — | 3 s de 1080p em ~20 s |
| Depth Anything V2 | transformers 4.57 | **Small** | ~6 s por imagem |
| CLAP | transformers (pesos LAION) | `clap-htsat-unfused` | ~10 s |
| SAM 2 | commit 2b90b9f | 2.1 hiera-tiny | ~5 s por imagem, ~2,4 s por quadro de vídeo |
| Demucs | 4.1.0 | htdemucs | ~0,5 s por segundo de áudio |
| PySceneDetect | 0.7.3 | ContentDetector | mais rápido que tempo real |

## Licenças e uso comercial

| Ferramenta | Licença | Uso comercial |
|---|---|---|
| WhisperX | BSD-2 | ✅ A diarização (pyannote) exige token do HF e aceite dos termos do modelo. |
| FFmpeg | GPL (build do Ubuntu) | ✅ para uso |
| YuNet | MIT | ✅ |
| MediaPipe | Apache-2.0 | ✅ |
| BEN2 Base | MIT | ✅ A versão completa é paga. |
| HyperFrames | Apache-2.0 | ✅ |
| Remotion | Licença própria | ⚠️ Grátis para pessoa física e empresas com até 3 pessoas. Acima disso, licença paga. |
| Depth Anything V2 | Small: Apache-2.0. Base/Large/Giant: **CC-BY-NC** | ⚠️ Use só o **Small** em canal monetizado. |
| CLAP | CC0 (código), Apache-2.0 (pesos) | ✅ |
| SAM 2 | Apache-2.0 / BSD-3 | ✅ |
| Demucs | MIT | ✅ |
| PySceneDetect | BSD-3 | ✅ |

## Decisões técnicas

- **Python 3.12 em venv próprio**: o 3.13 do sistema é novo demais para parte das ferramentas, e o ambiente isolado não mexe no Python do sistema.
- **PyTorch CPU**: economiza ~3 GB de bibliotecas CUDA, inúteis sem GPU.
- **CLAP via `transformers`**: o pacote `laion-clap` exige `numpy<2`, o que conflita com o WhisperX. Os pesos oficiais do LAION rodam pela `transformers`.
- **Um único `opencv-contrib-python`**: os pacotes `opencv-python` e `opencv-contrib-python` juntos sobrescrevem o mesmo módulo `cv2`.
- **Telemetria do pyannote desativada** (`PYANNOTE_METRICS_ENABLED=false`).
- **Remoção de fundo**: BEN2 para imagens (melhor qualidade). Para vídeo, o padrão é MediaPipe, porque o BEN2 em CPU é ~65× mais lento.

## Limitações sem GPU

- **BEN2 em vídeo**: inviável para clipes longos (1 min ≈ 6,5 h). Use `--engine mediapipe` (padrão) ou rode numa máquina com GPU NVIDIA.
- **SAM 2 em vídeo**: bom para clipes curtos (10 s ≈ 12 min). Para rastrear pessoas, use MediaPipe ou YuNet.
- **WhisperX `large-v3`**: não instalado. Em CPU leva ~1–2× a duração do áudio. Para usar: `--model large-v3` (+3 GB, baixa sozinho).
