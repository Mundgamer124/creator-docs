"""Efeitos sonoros sintetizados (sem amostras externas). Cada função devolve um array mono
float32 a 48 kHz. Usado por mix.py, que os posiciona segundo build/timeline.json."""
import numpy as np
from scipy import signal

SR = 48000
rng = np.random.default_rng(3)


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, r=0.2, shape=3.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4) * 1.0)
    return e ** (shape / 3.0)


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(hi / (SR / 2), 0.99)], btype="band")
    return signal.lfilter(b, a, x)


def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), btype="low")
    return signal.lfilter(b, a, x)


def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), btype="high")
    return signal.lfilter(b, a, x)


def noise(d):
    return rng.standard_normal(int(d * SR))


def norm(x, peak=0.9):
    m = np.abs(x).max()
    return (x / m * peak).astype(np.float32) if m > 0 else x.astype(np.float32)


def sweep_noise(d, f0, f1, q=3.0):
    """Ruído filtrado com frequência central variando (whoosh)."""
    n = noise(d); out = np.zeros_like(n); hop = 512
    fc = np.geomspace(f0, f1, len(n) // hop + 2)
    zi = None
    for i in range(0, len(n), hop):
        c = fc[i // hop]; lo, hi = c / (1 + 1 / q), c * (1 + 1 / q)
        b, a = signal.butter(2, [lo / (SR / 2), min(hi / (SR / 2), 0.99)], btype="band")
        if zi is None: zi = signal.lfilter_zi(b, a) * 0
        out[i:i + hop], zi = signal.lfilter(b, a, n[i:i + hop], zi=zi)
    return out


def whoosh(d=0.8, up=True):
    x = sweep_noise(d, 300 if up else 3000, 3000 if up else 300, q=2.5)
    t = t_(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    return norm(x * e, 0.7)


def click(f=2500, d=0.03, amp=1.0):
    t = t_(d); x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) + bp(noise(d), 1500, 7000) * np.exp(-t / 0.003) * 0.6
    return norm(x, amp)


def clank(f=420, d=0.35, amp=0.8):
    t = t_(d); x = np.zeros_like(t)
    for k, (m, dec) in enumerate([(1, 0.12), (2.76, 0.07), (5.4, 0.04), (8.9, 0.025)]):
        x += np.sin(2 * np.pi * f * m * t + k) * np.exp(-t / dec) / (k + 1)
    x += bp(noise(d), 800, 6000) * np.exp(-t / 0.01) * 0.5
    return norm(x, amp)


def beep(n=3, f=2350, on=0.18, off=0.14):
    t = t_(on); tone = signal.square(2 * np.pi * f * t, 0.5) * 0.35 + np.sin(2 * np.pi * f * t) * 0.65
    tone = lp(tone, 6000) * np.minimum(1, np.minimum(t / 0.004, (on - t) / 0.006))
    seq = np.concatenate([np.concatenate([tone, np.zeros(int(off * SR))]) for _ in range(n)])
    return norm(seq, 0.55)


def door_open():
    a = click(1800, 0.04, 0.9)
    t = t_(0.5); spring = np.sin(2 * np.pi * (180 + 60 * t) * t) * np.exp(-t / 0.15) * 0.25
    swish = lp(noise(0.5), 1200) * np.sin(np.pi * t / 0.5) * 0.15
    x = np.zeros(int(0.55 * SR)); x[:len(a)] += a; x[int(0.03 * SR):int(0.03 * SR) + len(t)] += spring + swish
    return norm(x, 0.75)


def door_close():
    t = t_(0.45); thud = np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.06) + lp(noise(0.45), 500) * np.exp(-t / 0.05) * 0.6
    c = click(2200, 0.04, 0.6); x = thud.copy(); s0 = int(0.01 * SR); x[s0:s0 + len(c)] += c
    return norm(x, 0.8)


def hum(d, f=120.0, amp=0.25):
    """Zumbido do magnetron/transformador (harmônicos de 60 Hz)."""
    t = t_(d); x = sum(np.sin(2 * np.pi * f * k * t + k) / k ** 1.2 for k in range(1, 9))
    x += bp(noise(d), 200, 2000) * 0.15
    e = np.minimum(1, np.minimum(t / 0.15, (d - t) / 0.3))
    return (norm(x, amp) * e).astype(np.float32)


def magnetron_on(d=2.5):
    t = t_(d)
    zap = np.sin(2 * np.pi * np.cumsum(np.geomspace(80, 900, len(t))) / SR) * np.exp(-t / 0.35) * 0.5
    sh = bp(noise(d), 2000, 9000) * np.exp(-t / 0.2) * 0.25
    return norm(zap + sh + hum(d, amp=0.5), 0.8)


def energy(d=1.6):
    t = t_(d)
    car = np.sin(2 * np.pi * 440 * t + 3 * np.sin(2 * np.pi * 7 * t)) * 0.4 + np.sin(2 * np.pi * 880 * t + 2 * np.sin(2 * np.pi * 11 * t)) * 0.25
    shim = bp(noise(d), 4000, 12000) * 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t))
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8
    return norm((car + shim) * e, 0.55)


def pop(f0=300, f1=900, d=0.18):
    t = t_(d); fr = np.geomspace(f0, f1, len(t)); x = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.06)
    return norm(x, 0.6)


def sparkle(d=1.2):
    t = t_(d); x = np.zeros_like(t)
    r = np.random.default_rng(11)
    for i in range(14):
        st = int(r.uniform(0, d * 0.7) * SR); f = r.uniform(2500, 6000); n = len(t) - st
        tt = np.arange(n) / SR; x[st:] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.12) * r.uniform(0.3, 1)
    return norm(x, 0.35)


def motor(d=3.0):
    t = t_(d); x = sum(np.sin(2 * np.pi * 50 * k * t) / k for k in range(1, 6)) * 0.5 + bp(noise(d), 300, 1500) * 0.3
    x *= 0.8 + 0.2 * np.sin(2 * np.pi * 2.5 * t)
    e = np.minimum(1, np.minimum(t / 0.3, (d - t) / 0.4))
    return norm(x * e, 0.3)


def disassemble():
    out = np.zeros(int(2.6 * SR))
    out[: int(1.4 * SR)] += whoosh(1.4, True) * 0.7
    for i, (dt, f) in enumerate([(0.15, 380), (0.35, 520), (0.5, 300), (0.7, 640), (0.85, 450), (1.0, 700), (1.2, 350)]):
        c = clank(f, 0.35, 0.45); s = int(dt * SR); out[s:s + len(c)] += c[: len(out) - s]
    return norm(out, 0.8)


def assemble():
    out = np.zeros(int(4.6 * SR))
    for dt in [0.15, 0.7, 1.15, 1.55, 1.95, 2.2, 2.6, 3.0]:
        s = int((dt + 0.5) * SR); c = click(2000, 0.04, 0.7) + 0; out[s:s + len(c)] += c
        k = clank(500, 0.2, 0.25); out[s:s + len(k)] += k
        w = whoosh(0.5, False) * 0.25; s0 = max(0, s - int(0.45 * SR)); out[s0:s0 + len(w)] += w[: len(out) - s0]
    s = int(4.0 * SR); c = door_close(); out[s:s + len(c)] += c[: len(out) - s]
    return norm(out, 0.8)


def steam(d=2.5):
    t = t_(d); x = hp(noise(d), 3000) * 0.4 + bp(noise(d), 600, 2500) * 0.2
    e = np.minimum(1, t / 0.15) * np.exp(-t / 1.2)
    return norm(x * e, 0.35)


def sniff():
    out = np.zeros(int(1.4 * SR))
    for st, d in [(0.0, 0.22), (0.3, 0.25), (0.62, 0.45)]:
        t = t_(d); x = bp(noise(d), 1500, 6000) * np.sin(np.pi * t / d)
        s = int(st * SR); out[s:s + len(x)] += x
    return norm(out, 0.35)


def mitt():
    t = t_(0.35); x = bp(noise(0.35), 400, 3000) * np.sin(np.pi * t / 0.35) ** 2
    return norm(x, 0.35)


def plate():
    t = t_(0.5); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / dd) for f, dd in [(1900, 0.18), (3100, 0.1), (4700, 0.06)]) * 0.5
    return norm(x, 0.3)


def ambience(d):
    """Ambiente de cozinha bem sutil (ruído rosa filtrado)."""
    n = noise(d); x = lp(n, 900) * 0.6 + bp(n, 2000, 5000) * 0.05
    return norm(x, 0.04)


def reflect(d=2.0):
    out = np.zeros(int(d * SR))
    for i in range(7):
        p = pop(900 + i * 150, 500 + i * 80, 0.15) * 0.35; s = int(i * 0.22 * SR); out[s:s + len(p)] += p
    return norm(out + energy(d)[: len(out)] * 0.5, 0.5)


def heat(d=3.0):
    t = t_(d); x = bp(noise(d), 200, 1200) * (t / d) + hp(noise(d), 5000) * 0.2 * (t / d) ** 2
    crack = np.zeros_like(t); r = np.random.default_rng(4)
    for _ in range(40):
        s = int(r.uniform(0.3, d) * SR); n = min(400, len(t) - s); crack[s:s + n] += r.uniform(-1, 1) * np.exp(-np.arange(n) / 60)
    return norm(x + crack * 0.6 * (t / d), 0.4)


def shield(d=1.5):
    t = t_(d); x = np.sin(2 * np.pi * 330 * t) * 0.3 + np.sin(2 * np.pi * 495 * t) * 0.2
    return norm(x * np.exp(-t / 0.5) + energy(d) * 0.4, 0.45)


def power_off():
    t = t_(0.8); f = np.geomspace(900, 60, len(t)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3)
    c = click(1500, 0.04, 0.5); x[:len(c)] += c
    return norm(x, 0.55)


def zoom_micro():
    return norm(whoosh(0.9, True) + np.pad(sparkle(0.9), (0, 0))[: int(0.9 * SR)] * 0.5, 0.7)


LIB = {
    "steps": lambda: _steps(), "door_open": door_open, "door_close": door_close, "title_whoosh": lambda: whoosh(0.9, True),
    "transition": lambda: whoosh(0.6, False), "disassemble": disassemble, "magnetron_on": lambda: magnetron_on(2.5),
    "text_pop": lambda: pop(), "energy_flow": lambda: energy(2.2),
    "reflect": lambda: reflect(2.2), "zoom_micro": zoom_micro, "heat": lambda: heat(3.0), "motor": lambda: motor(3.5),
    "shield": lambda: shield(1.6), "power_off": power_off, "assemble": assemble, "beep": lambda: beep(3),
    "steam": lambda: steam(2.5), "mitt": mitt, "plate": plate, "sniff": sniff, "text_pop_big": lambda: norm(pop(200, 1200, 0.3) + whoosh(0.3, True) * 0.4, 0.75),
    "sparkle": lambda: sparkle(1.4),
}


def _steps():
    out = np.zeros(int(1.6 * SR))
    for i in range(4):
        t = t_(0.12); x = lp(noise(0.12), 700) * np.exp(-t / 0.03) + np.sin(2 * np.pi * 90 * t) * np.exp(-t / 0.04)
        s = int((0.05 + i * 0.38) * SR); out[s:s + len(x)] += x * (0.6 + 0.1 * i)
    return norm(out, 0.4)
