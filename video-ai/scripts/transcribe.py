"""Transcrição com timestamps por palavra (WhisperX, CPU).

Uso: python scripts/transcribe.py <audio_ou_video> [--lang pt] [--model small] [--out subtitles/]
Gera: <nome>.words.json (palavra + início/fim), <nome>.srt (frases) e <nome>.words.srt (1 palavra por legenda).
"""
import argparse, json, os
from pathlib import Path

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import ROOT  # noqa: E402  (define caches/env)

import whisperx  # noqa: E402


def ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("media")
    ap.add_argument("--lang", default="pt")
    ap.add_argument("--model", default="small")
    ap.add_argument("--out", default=str(ROOT / "subtitles"))
    a = ap.parse_args()

    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    stem = Path(a.media).stem
    audio = whisperx.load_audio(a.media)
    model = whisperx.load_model(a.model, "cpu", compute_type="int8", language=a.lang,
                                download_root=str(ROOT / "models/whisper"))
    result = model.transcribe(audio, batch_size=8, language=a.lang)
    align_model, meta = whisperx.load_align_model(language_code=a.lang, device="cpu")
    result = whisperx.align(result["segments"], align_model, meta, audio, "cpu")

    words = [w for seg in result["segments"] for w in seg.get("words", []) if "start" in w]
    (out / f"{stem}.words.json").write_text(json.dumps(result["segments"], ensure_ascii=False, indent=2))
    with open(out / f"{stem}.srt", "w") as f:
        for i, seg in enumerate(result["segments"], 1):
            f.write(f"{i}\n{ts(seg['start'])} --> {ts(seg['end'])}\n{seg['text'].strip()}\n\n")
    with open(out / f"{stem}.words.srt", "w") as f:
        for i, w in enumerate(words, 1):
            f.write(f"{i}\n{ts(w['start'])} --> {ts(w['end'])}\n{w['word']}\n\n")
    for w in words:
        print(f"{w['start']:6.2f}-{w['end']:6.2f}  {w['word']}")
    print(f"OK: {len(words)} palavras -> {out}/{stem}.*")


if __name__ == "__main__":
    main()
