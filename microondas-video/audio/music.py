"""Trilha sonora procedural (sintetizada): começa intrigante, cresce nas descobertas e fica
leve e divertida na cena da comida. Lê a estrutura das cenas de build/timeline.json."""
import json, os
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
TL = json.load(open(os.path.join(ROOT, "build/timeline.json")))
S = {s["n"]: s for s in TL["scenes"]}
DUR = TL["duration"] + 0.5
N = int(DUR * SR)
BPM = 104.0
BEAT = 60 / BPM
rng = np.random.default_rng(1)

def midi(n): return 440.0 * 2 ** ((n - 69) / 12)

def lp(x, f, order=2):
    b, a = signal.butter(order, min(f / (SR / 2), 0.99), btype="low"); return signal.lfilter(b, a, x)

def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), btype="high"); return signal.lfilter(b, a, x)

def saw(f, t, ph=0.0): return 2 * ((f * t + ph) % 1.0) - 1

L = np.zeros(N); R = np.zeros(N)

def put(x, t0, gl=1.0, gr=1.0):
    s = int(t0 * SR)
    if s >= N or s + len(x) <= 0: return
    a, b = max(0, s), min(N, s + len(x))
    L[a:b] += x[a - s:b - s] * gl; R[a:b] += x[a - s:b - s] * gr

# ---------------------------------------------------------------- instrumentos
def pad(notes, d, bright=900.0, amp=0.08):
    t = np.arange(int(d * SR)) / SR; x = np.zeros_like(t)
    for n in notes:
        for det in (-0.12, 0.0, 0.11):
            x += saw(midi(n + det), t, rng.random())
    x = lp(x, bright, 2) / (len(notes) * 3)
    e = np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.5)
    return x * e * amp * 3

def pluck(n, d=0.35, amp=0.12, cutoff=3500.0, kind="saw"):
    t = np.arange(int(d * SR)) / SR; f = midi(n)
    x = saw(f, t) if kind == "saw" else signal.square(2 * np.pi * f * t, 0.3)
    x = lp(x, cutoff) * np.exp(-t / (d * 0.35))
    return x * amp

def marimba(n, d=0.5, amp=0.16):
    t = np.arange(int(d * SR)) / SR; f = midi(n)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22) + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.04)
    return x * amp

def bass(n, d, amp=0.2):
    t = np.arange(int(d * SR)) / SR; f = midi(n)
    x = np.sin(2 * np.pi * f * t) + 0.3 * lp(saw(f, t), 400)
    e = np.minimum(1, t / 0.01) * np.exp(-t / (d * 0.8))
    return x * e * amp

def kick(amp=0.45):
    t = np.arange(int(0.35 * SR)) / SR; f = 45 + 90 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) * amp

def hat(amp=0.05, d=0.06):
    t = np.arange(int(d * SR)) / SR; return hp(rng.standard_normal(len(t)), 7000) * np.exp(-t / 0.015) * amp

def clap(amp=0.12):
    t = np.arange(int(0.2 * SR)) / SR; n = rng.standard_normal(len(t))
    b, a = signal.butter(2, [900 / (SR / 2), 3000 / (SR / 2)], btype="band"); n = signal.lfilter(b, a, n)
    e = sum(np.exp(-np.clip(t - o, 0, None) / 0.012) * (t >= o) for o in (0, 0.012, 0.024)) * np.exp(-t / 0.08)
    return n * e * amp

def riser(d, amp=0.08):
    t = np.arange(int(d * SR)) / SR; f = np.geomspace(200, 2400, len(t))
    x = saw(1, np.cumsum(f) / SR) * 0.3 + hp(rng.standard_normal(len(t)), 2000) * 0.5
    return lp(x, 4000) * (t / d) ** 2 * amp

# ---------------------------------------------------------------- arranjo
minor = [[57, 60, 64, 71], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 67]]      # Am9 F C G
major = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]]      # C G Am F
bass_min = [45, 41, 36, 43]; bass_maj = [36, 43, 45, 41]
bar = BEAT * 4

# 1) intro intrigante: pad + arpejo esparso + pulso grave
t = 0.0; end1 = S[2]["start"]
while t < end1:
    ci = int(t / bar) % 4
    put(pad(minor[ci], bar + 0.4, 700, 0.06), t, 0.9, 1.0)
    for k in range(4):
        put(pluck(minor[ci][k % 4] + 12, 0.5, 0.05, 2500), t + k * BEAT + BEAT * 0.5, 0.6 + 0.2 * (k % 2), 1.0 - 0.2 * (k % 2))
    put(bass(bass_min[ci], BEAT * 1.8, 0.12), t)
    t += bar
# 2) descobertas: groove tecnológico, intensidade crescente
start2, end2 = S[2]["start"], S[9]["start"]
t = start2
while t < end2:
    ci = int((t - start2) / bar) % 4
    inten = 0.6 + 0.4 * min(1, (t - start2) / 30)
    if S[5]["start"] <= t < S[6]["start"]: inten = 1.0
    put(pad(minor[ci], bar + 0.4, 900 + 600 * inten, 0.055), t, 0.95, 1.0)
    for k in range(16):                                  # arpejo em semicolcheias
        n = minor[ci][[0, 1, 2, 3, 2, 1, 3, 2][k % 8]] + 12
        put(pluck(n, 0.22, 0.04 * inten, 1800 + 2500 * inten), t + k * BEAT / 4, 0.7 if k % 2 else 1.0, 1.0 if k % 2 else 0.7)
    for k in range(4):
        put(kick(0.32 * inten), t + k * BEAT) if k in (0, 2) or inten > 0.85 else None
        put(hat(0.035 * inten), t + k * BEAT + BEAT / 2, 0.8, 1.0)
        put(bass(bass_min[ci], BEAT * 0.9, 0.13), t + k * BEAT)
    t += bar
put(riser(2.2, 0.06), S[8]["start"] + 3.0)
put(riser(1.2, 0.05), S[5]["start"] + 1.6)
# 3) hora de comer: leve, divertida, maior
t = S[9]["start"]
while t < DUR - 0.5:
    ci = int((t - S[9]["start"]) / bar) % 4
    put(pad(major[ci], bar + 0.3, 1200, 0.04), t)
    pat = [0, 2, 1, 3, 2, 1, 0, 3]
    for k in range(8):
        put(marimba(major[ci][pat[k]] + 12, 0.45, 0.11), t + k * BEAT / 2, 1.0 if k % 2 else 0.75, 0.75 if k % 2 else 1.0)
    for k in range(4):
        put(bass(bass_maj[ci], BEAT * 0.6, 0.14), t + k * BEAT)
        if k in (1, 3): put(clap(0.08), t + k * BEAT)
        put(hat(0.025), t + k * BEAT + BEAT / 2)
    t += bar
# acorde final brilhante
put(pad([60, 64, 67, 72, 76], 3.0, 2000, 0.07), DUR - 3.2)
put(marimba(84, 1.5, 0.12), DUR - 3.2)

# fades nas fronteiras das seções
def fade(t0, d, up):
    s, e = int(t0 * SR), int((t0 + d) * SR); r = np.linspace(0, 1, max(1, e - s)) if up else np.linspace(1, 0, max(1, e - s))
    return s, e, r
m = np.ones(N)
s, e, r = fade(S[9]["start"] - 0.6, 0.6, False); m[s:e] *= r ** 2; m[e:int(S[9]["start"] * SR)] *= 0.0
m[:int(0.4 * SR)] *= np.linspace(0, 1, int(0.4 * SR))
m[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
# a seção 3 começa depois do corte (não aplicar o corte de volume nela)
s9 = int(S[9]["start"] * SR); m[s9:] = 1; m[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
L *= m; R *= m
out = np.stack([L, R], 1); out /= max(1e-6, np.abs(out).max()); out *= 0.8
wavfile.write(os.path.join(ROOT, "build/music.wav"), SR, (out * 32767).astype(np.int16))
print("música:", round(DUR, 2), "s")
