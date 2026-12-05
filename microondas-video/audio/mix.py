"""Mixagem final + dados derivados do áudio:
  build/mix.wav        — voz + efeitos + música (com ducking da música sob a voz)
  build/lipsync.json   — abertura/largura da boca por quadro (falas do personagem)
  build/legendas.ass   — legendas sincronizadas (estilo Shorts)"""
import json, os, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "audio"))
import sfx

SR = 48000
TL = json.load(open(os.path.join(ROOT, "build/timeline.json")))
cfg = json.load(open(os.path.join(ROOT, "config/script.json"), encoding="utf-8"))
voices = {l["id"]: l["voice"] for l in cfg["lines"]}
N = int((TL["duration"] + 0.5) * SR)

def load(p):
    sr, a = wavfile.read(p); a = a.astype(np.float32) / 32768
    if a.ndim > 1: a = a.mean(1)
    if sr != SR: a = signal.resample_poly(a, SR, sr)
    return a

voice = np.zeros(N); fxL = np.zeros(N); fxR = np.zeros(N)
def put(buf, x, t, g=1.0):
    s = int(t * SR); e = min(N, s + len(x))
    if s < N: buf[s:e] += x[: e - s] * g

# ---------------- voz
lip = {"fps": TL["fps"], "lines": []}
for v in TL["voice"]:
    a = load(os.path.join(ROOT, "build/voice", v["id"] + ".wav"))
    put(voice, a, v["start"])
    if voices[v["id"]] == "personagem":
        hop = SR // TL["fps"]; frames = []
        b, aa = signal.butter(2, [200 / (SR / 2), 4000 / (SR / 2)], btype="band"); band = signal.lfilter(b, aa, a)
        for i in range(0, len(a), hop):
            w = band[i:i + hop]; full = a[i:i + hop]
            rms = float(np.sqrt(np.mean(w ** 2))) if len(w) else 0.0
            zc = float(np.mean(np.abs(np.diff(np.sign(full))) > 0)) if len(full) > 1 else 0.0
            frames.append([rms, zc])
        r = np.array([f[0] for f in frames]); r = np.clip((r - 0.01) / (np.percentile(r, 95) - 0.01 + 1e-6), 0, 1) ** 0.7
        r = np.convolve(r, [0.25, 0.5, 0.25], mode="same")
        z = np.array([f[1] for f in frames]); z = np.clip((z - 0.05) / 0.25, 0, 1)
        lip["lines"].append({"id": v["id"], "start": v["start"], "end": v["end"], "frames": [[round(float(o), 3), round(float(w), 3)] for o, w in zip(r, z)]})
json.dump(lip, open(os.path.join(ROOT, "build/lipsync.json"), "w"))

# ---------------- efeitos
gains = {"ambience": 1.0, "steps": 0.5, "door_open": 0.7, "door_close": 0.6, "title_whoosh": 0.5, "transition": 0.4, "disassemble": 0.75,
         "magnetron_on": 0.6, "text_pop": 0.45, "energy_flow": 0.5, "reflect": 0.45, "zoom_micro": 0.6, "heat": 0.5, "motor": 0.5,
         "shield": 0.45, "power_off": 0.6, "assemble": 0.7, "beep": 0.6, "steam": 0.5, "mitt": 0.6, "plate": 0.6, "sniff": 0.7,
         "text_pop_big": 0.6, "sparkle": 0.5}
cache = {}
for i, c in enumerate(TL["sfx"]):
    n = c["name"]
    if n == "ambience": x = sfx.ambience(TL["duration"] + 0.5)
    else:
        if n not in cache: cache[n] = sfx.LIB[n]()
        x = cache[n]
    pan = 0.5 + 0.25 * np.sin(i * 1.7)
    put(fxL, x, c["t"], gains[n] * (1 - pan) * 1.4); put(fxR, x, c["t"], gains[n] * pan * 1.4)
# zumbido do micro-ondas ligado (cenas 3–7 e fim da 8)
E = TL["events"]
for a, b, g in [(E["s3_on"] + 0.6, E["s7_open"], 0.10), (E["s7_close"] + 0.3, E["s9_beep"], 0.07)]:
    h = sfx.hum(b - a, amp=1.0); put(fxL, h, a, g); put(fxR, h, a, g)

# ---------------- música com ducking
_, mus = wavfile.read(os.path.join(ROOT, "build/music.wav")); mus = mus.astype(np.float32) / 32768
mus = np.pad(mus, ((0, max(0, N - len(mus))), (0, 0)))[:N]
envv = np.abs(voice); win = int(0.05 * SR)
envv = np.convolve(envv, np.ones(win) / win, mode="same")
# liberação lenta
rel = np.exp(-1 / (0.35 * SR)); out = np.empty_like(envv); acc = 0.0
step = 64
for i in range(0, N, step):
    v = envv[i:i + step].max(); acc = v if v > acc else acc * rel ** step; out[i:i + step] = acc
duck = 1 - 0.62 * np.clip(out / 0.08, 0, 1)
musL = mus[:, 0] * duck * 0.55; musR = mus[:, 1] * duck * 0.55

L = voice * 0.95 + fxL * 0.55 + musL
R = voice * 0.95 + fxR * 0.55 + musR
mix = np.stack([L, R], 1)
peak = np.abs(mix).max(); mix = mix / peak * 0.89 if peak > 0.89 else mix
mix = np.tanh(mix * 1.05) / np.tanh(1.05)
wavfile.write(os.path.join(ROOT, "build/mix.wav"), SR, (mix * 32767).astype(np.int16))
print("mix ok", round(N / SR, 2), "s; pico", round(float(np.abs(mix).max()), 3))

# ---------------- legendas ASS
def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"
hdr = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Narrador,Inter Black,74,&H00FFFFFF,&H00FFFFFF,&H00140A05,&H96000000,-1,0,0,0,100,100,0,0,1,7,4,2,90,90,430,1
Style: Personagem,Inter Black,74,&H003FD2FF,&H003FD2FF,&H00140A05,&H96000000,-1,0,0,0,100,100,0,0,1,7,4,2,90,90,430,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
lines = []
for s in TL["subs"]:
    style = "Personagem" if s["voice"] == "personagem" else "Narrador"
    txt = s["text"].upper().replace("MICRO-ONDAS", r"{\c&H3FD2FF&}MICRO-ONDAS{\r}" if style == "Narrador" else "MICRO-ONDAS")
    pop = r"{\fscx85\fscy85\t(0,90,\fscx100\fscy100)}"
    lines.append(f"Dialogue: 0,{ts(s['start'])},{ts(s['end'] + 0.02)},{style},,0,0,0,,{pop}{txt}")
open(os.path.join(ROOT, "build/legendas.ass"), "w", encoding="utf-8").write(hdr + "\n".join(lines) + "\n")
print("legendas:", len(lines))
