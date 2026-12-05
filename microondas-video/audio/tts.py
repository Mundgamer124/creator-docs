"""Gera as falas (Piper TTS, pt-BR), corta o silêncio das pontas, acelera levemente
(sem mudar o tom) e grava as durações em build/durations.json."""
import json, subprocess, sys, os
import numpy as np
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, "config/script.json"), encoding="utf-8"))
out = os.path.join(ROOT, "build/voice"); os.makedirs(out, exist_ok=True)
TEMPO = cfg.get("tempo", 1.0)
durs = {}
for ln in cfg["lines"]:
    v = cfg["voices"][ln["voice"]]
    raw = os.path.join(out, ln["id"] + ".raw.wav")
    wav = os.path.join(out, ln["id"] + ".wav")
    text = ln.get("say", ln["text"]).replace("MICRO-ONDAS", "micro-ondas")
    subprocess.run([sys.executable, "-m", "piper", "-m", os.path.join(ROOT, v["model"]), "-f", raw,
                    "--length-scale", str(v["length_scale"]), "--sentence-silence", "0.18"],
                   input=text.encode("utf-8"), check=True, capture_output=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af",
                    f"atempo={TEMPO},aresample=48000", "-ac", "1", wav], check=True)
    sr, a = wavfile.read(wav)
    a = a.astype(np.float32) / 32768
    idx = np.where(np.abs(a) > 0.012)[0]
    pad = int(0.04 * sr)
    a = a[max(0, idx[0] - pad): idx[-1] + pad]
    a *= 0.89 / max(1e-6, np.abs(a).max())          # normaliza o pico
    wavfile.write(wav, sr, (a * 32767).astype(np.int16))
    os.remove(raw)
    durs[ln["id"]] = len(a) / sr
    print(f'{ln["id"]:4s} {durs[ln["id"]]:6.2f}s')
json.dump(durs, open(os.path.join(ROOT, "build/durations.json"), "w"), indent=1)
print("total fala:", round(sum(durs.values()), 2))
