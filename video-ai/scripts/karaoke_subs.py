"""Legendas palavra por palavra (estilo karaokê/Shorts) a partir do JSON do transcribe.py.

Uso:
  python scripts/karaoke_subs.py subtitles/x.words.json --video in.mp4 --out renders/x_legendado.mp4
  python scripts/karaoke_subs.py subtitles/x.words.json --ass-only --res 1080x1920

Agrupa as palavras em blocos curtos (--max-words) e destaca a palavra falada no momento.
"""
import argparse, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import ffmpeg, probe  # noqa: E402


def ass_time(t: float) -> str:
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02}:{s:02}.{cs:02}"


def build_ass(segments, w, h, max_words=3, font="DejaVu Sans", highlight="&H0000D7FF&", upper=True):
    vertical = h > w
    size = int(h * (0.045 if vertical else 0.065))
    margin_v = int(h * (0.28 if vertical else 0.08))
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,{max(2, size // 12)},{max(1, size // 25)},2,40,40,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    groups = []  # blocos de até max_words, sem atravessar o fim de uma frase
    for seg in segments:
        words = [w_ for w_ in seg.get("words", []) if "start" in w_]
        groups += [words[i:i + max_words] for i in range(0, len(words), max_words)]
    lines = []
    for group in groups:
        for j, cur in enumerate(group):
            start = cur["start"]
            end = group[j + 1]["start"] if j + 1 < len(group) else cur["end"]
            parts = []
            for k, wd in enumerate(group):
                txt = wd["word"].upper() if upper else wd["word"]
                parts.append(r"{\c" + highlight + r"\fscx110\fscy110}" + txt + r"{\r}" if k == j else txt)
            lines.append(f"Dialogue: 0,{ass_time(start)},{ass_time(end)},Word,,0,0,0,,{' '.join(parts)}")
    return head + "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("words_json")
    ap.add_argument("--video")
    ap.add_argument("--out")
    ap.add_argument("--res", default="1920x1080", help="usado com --ass-only")
    ap.add_argument("--max-words", type=int, default=3)
    ap.add_argument("--no-upper", action="store_true")
    ap.add_argument("--ass-only", action="store_true")
    a = ap.parse_args()

    segments = json.loads(Path(a.words_json).read_text())
    if a.video:
        v = next(s for s in probe(a.video)["streams"] if s["codec_type"] == "video")
        w, h = v["width"], v["height"]
    else:
        w, h = map(int, a.res.split("x"))
    ass_path = Path(a.words_json).with_suffix("").with_suffix(".ass")
    ass_path.write_text(build_ass(segments, w, h, a.max_words, upper=not a.no_upper))
    print(f"ASS: {ass_path}")
    if a.ass_only or not a.video:
        return
    out = a.out or str(Path(a.video).with_name(Path(a.video).stem + "_legendado.mp4"))
    esc = str(ass_path).replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
    ffmpeg("-i", a.video, "-vf", f"ass='{esc}'", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
           "-pix_fmt", "yuv420p", "-c:a", "copy", out)
    print(f"Vídeo legendado: {out}")


if __name__ == "__main__":
    main()
