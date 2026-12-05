"""Monta a linha do tempo mestre (build/timeline.json) a partir das durações das falas.
Tudo — animação, efeitos sonoros, legendas e música — lê este arquivo, então a
sincronia vem de uma única fonte."""
import json, os, re
import numpy as np
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, "config/script.json"), encoding="utf-8"))
D = json.load(open(os.path.join(ROOT, "build/durations.json")))
lines = {l["id"]: l for l in cfg["lines"]}

scenes, voice, events = [], [], {}
t = 0.0

def scene(n, name, length):
    global t
    scenes.append({"n": n, "name": name, "start": round(t, 3), "end": round(t + length, 3)})
    s = t; t += length; return s

def say(lid, at):
    voice.append({"id": lid, "start": round(at, 3), "end": round(at + D[lid], 3)})
    return at + D[lid]

def ev(name, at): events[name] = round(at, 3)

# 1 — a grande pergunta
s = t; ev("s1_walk_end", s + 1.6); ev("s1_door_open", s + 2.4)
e = say("c1", s + 0.5); ev("s1_title", s + 0.5 + D["c1"] * 0.55); ev("s1_door_close", e - 0.6)
scene(1, "A GRANDE PERGUNTA", e + 0.55 - s)
# 2 — desmontagem
s = t; ev("s2_explode", s + 0.25); e = say("c2", s + 0.35)
scene(2, "DESMONTANDO", e + 0.3 - s)
# 3 — magnetron
s = t; ev("s3_on", s + 0.9); e = say("c3", s + 0.2); ev("s3_guide", s + 0.2 + D["c3"] * 0.62)
ev("s3_text", s + 0.2 + D["c3"] * 0.18)
scene(3, "MAGNETRON", e + 0.35 - s)
# 4 — ondas se espalham
s = t; e = say("c4", s + 0.2); ev("s4_reflect", s + 0.2 + D["c4"] * 0.40)
scene(4, "AS ONDAS SE ESPALHAM", e + 0.35 - s)
# 5 — aquecimento
s = t; e = say("c5", s + 0.2); ev("s5_micro", s + 0.2 + D["c5"] * 0.20)
ev("s5_heat", s + 0.2 + D["c5"] * 0.62); ev("s5_text", s + 0.2 + D["c5"] * 0.66)
scene(5, "COMO A COMIDA ESQUENTA", e + 0.45 - s)
# 6 — prato giratório
s = t; e = say("c6", s + 0.2); ev("s6_inside", s + 0.2 + D["c6"] * 0.38); ev("s6_text", s + 0.2 + D["c6"] * 0.55)
scene(6, "POR QUE O PRATO GIRA", e + 0.35 - s)
# 7 — tela da porta
s = t; e = say("c7", s + 0.2); ev("s7_safety", s + 0.2 + D["c7"] * 0.62)
ev("s7_open", s + 0.2 + D["c7"] * 0.80); ev("s7_close", e + 0.05)
scene(7, "TELA DA PORTA", e + 0.35 - s)
# 8 — montagem
s = t; ev("s8_assemble", s + 0.1); e = say("c8", s + 0.3)
scene(8, "MONTANDO TUDO", max(e + 0.3, s + 7.0) - s)
# 9 — pega a comida
s = t; ev("s9_beep", s + 0.15); ev("s9_door", s + 1.75); ev("s9_mitt", s + 2.7)
ev("s9_lift", s + 3.5); ev("s9_out", s + 4.6); ev("s9_smell", s + 5.4)
say("c9", s + 0.7)
ev("s9_face", s + 7.1); e = say("c9b", s + 7.35)
scene(9, "HORA DE COMER", e + 0.25 - s)
# 10 — comentários
s = t; e = say("c10", s + 0.15); ev("s10_point", s + 0.15 + D["c10"] * 0.30)
ev("s10_text", s + 0.15 + D["c10"] * 0.38)
scene(10, "COMENTE", e + 2.2 - s)

total = round(t, 3)

# ---------- legendas: alinha frases ao áudio usando as pausas reais ----------
def chunks_for(lid, start):
    sr, a = wavfile.read(os.path.join(ROOT, "build/voice", lid + ".wav"))
    a = np.abs(a.astype(np.float32) / 32768)
    hop = int(sr * 0.01); env = np.array([a[i:i + hop].max() for i in range(0, len(a), hop)])
    silent = env < 0.02
    gaps, i = [], 0                                   # pausas >= 90 ms
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            if j - i >= 9 and i > 5 and j < len(silent) - 5: gaps.append(((i + j) / 2) * 0.01)
            i = j
        else: i += 1
    text = lines[lid]["text"]
    phrases = [p.strip() for p in re.findall(r"[^.,!?:]+(?:\.\.\.|[.,!?:])?", text) if p.strip()]
    w = np.array([len(p) + 6 for p in phrases], float)
    dur = len(a) / sr
    cum = np.concatenate([[0], np.cumsum(w) / w.sum() * dur])
    bounds = [0.0]
    for k in range(1, len(phrases)):                  # encaixa cada fronteira na pausa mais próxima
        guess = cum[k]
        near = [g for g in gaps if abs(g - guess) < 0.9 and g > bounds[-1] + 0.3]
        bounds.append(min(near, key=lambda g: abs(g - guess)) if near else guess)
    bounds.append(dur)
    out = []
    for k, p in enumerate(phrases):                   # quebra frases longas em blocos de até 4 palavras
        words = p.split(); n = max(1, round(len(words) / 4))
        per = int(np.ceil(len(words) / n)); t0, t1 = bounds[k], bounds[k + 1]
        groups = [words[i:i + per] for i in range(0, len(words), per)]
        gw = np.array([sum(len(x) + 1 for x in g) for g in groups], float); gc = np.concatenate([[0], np.cumsum(gw) / gw.sum()])
        for gi, g in enumerate(groups):
            out.append({"text": " ".join(g), "start": round(start + t0 + (t1 - t0) * gc[gi], 3),
                        "end": round(start + t0 + (t1 - t0) * gc[gi + 1], 3), "voice": lines[lid]["voice"]})
    return out

subs = []
for v in voice: subs += chunks_for(v["id"], v["start"])

# ---------- cues de efeitos sonoros ----------
sfx = [
    ("ambience", 0.0), ("steps", 0.15), ("door_open", events["s1_door_open"]), ("title_whoosh", events["s1_title"] - 0.25),
    ("door_close", events["s1_door_close"]), ("transition", scenes[1]["start"] - 0.35),
    ("disassemble", events["s2_explode"]), ("magnetron_on", events["s3_on"]), ("text_pop", events["s3_text"]),
    ("energy_flow", events["s3_guide"]), ("transition", scenes[3]["start"] - 0.35), ("reflect", events["s4_reflect"]),
    ("transition", scenes[4]["start"] - 0.3), ("zoom_micro", events["s5_micro"] - 0.4), ("heat", events["s5_heat"]),
    ("text_pop", events["s5_text"]), ("motor", scenes[5]["start"] + 0.3), ("text_pop", events["s6_text"]),
    ("transition", scenes[6]["start"] - 0.3), ("shield", scenes[6]["start"] + 1.2), ("door_open", events["s7_open"]),
    ("power_off", events["s7_open"] + 0.08), ("door_close", events["s7_close"]),
    ("assemble", events["s8_assemble"]), ("beep", events["s9_beep"]), ("door_open", events["s9_door"]),
    ("steam", events["s9_door"] + 0.15), ("mitt", events["s9_mitt"]), ("plate", events["s9_lift"]),
    ("sniff", events["s9_smell"] + 0.3), ("text_pop_big", events["s10_text"]), ("sparkle", events["s10_text"] + 0.25),
]
json.dump({"fps": 30, "width": 1080, "height": 1920, "duration": total, "scenes": scenes, "voice": voice,
           "events": events, "subs": subs, "sfx": [{"name": n, "t": round(x, 3)} for n, x in sfx]},
          open(os.path.join(ROOT, "build/timeline.json"), "w"), ensure_ascii=False, indent=1)
for sc in scenes: print(f'cena {sc["n"]:2d} {sc["start"]:6.2f} → {sc["end"]:6.2f}  {sc["name"]}')
print("duração total:", total, "s | legendas:", len(subs))
