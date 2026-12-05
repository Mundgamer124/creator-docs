"""Etapa 4: valida a separação do Demucs e testa o CLAP (classificação zero-shot de áudio)."""
import os
from pathlib import Path

ROOT = Path(os.environ.get("VIDEO_AI_HOME", "/home/user/video-ai"))
os.environ.setdefault("HF_HOME", str(ROOT / "models/huggingface"))

import librosa
import numpy as np
import torch
from transformers import ClapModel, ClapProcessor

MEDIA, OUT = ROOT / "tests/media", ROOT / "tests/out"
SR = 44100

# --- Demucs: correlação de cada stem com as fontes originais
voice, _ = librosa.load(MEDIA / "fala_pt.wav", sr=SR)
mix, _ = librosa.load(MEDIA / "mix_voz_musica.wav", sr=SR)
music = mix[: len(voice)] - voice  # música = mistura - voz
stems = OUT / "demucs/htdemucs/mix_voz_musica"
voc, _ = librosa.load(stems / "vocals.wav", sr=SR)
nov, _ = librosa.load(stems / "no_vocals.wav", sr=SR)
n = min(len(voice), len(voc))
corr = lambda a, b: float(np.corrcoef(a[:n], b[:n])[0, 1])
print(f"[Demucs] vocals~voz={corr(voc, voice):.2f}  vocals~música={corr(voc, music):.2f}  "
      f"no_vocals~música={corr(nov, music):.2f}  no_vocals~voz={corr(nov, voice):.2f}")
assert corr(voc, voice) > 0.8 and corr(nov, music) > 0.8

# --- CLAP: qual descrição combina com cada áudio?
model = ClapModel.from_pretrained("laion/clap-htsat-unfused").eval()
proc = ClapProcessor.from_pretrained("laion/clap-htsat-unfused")
labels = ["a person speaking", "music with drums", "a dog barking", "silence"]
for name, path in [("fala_pt.wav", MEDIA / "fala_pt.wav"), ("no_vocals.wav", stems / "no_vocals.wav")]:
    audio, _ = librosa.load(path, sr=48000)
    inp = proc(text=labels, audios=[audio], sampling_rate=48000, return_tensors="pt", padding=True)
    with torch.no_grad():
        probs = model(**inp).logits_per_audio.softmax(-1)[0]
    ranking = sorted(zip(labels, probs.tolist()), key=lambda x: -x[1])
    print(f"[CLAP] {name}: " + ", ".join(f"{l}={p:.2f}" for l, p in ranking))
print("ETAPA 4 OK")
