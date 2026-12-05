"""Separa voz e música/instrumentos com Demucs (htdemucs).

Uso:
  python scripts/separate_audio.py musica_ou_video.mp4 [--stems 2|4] [--out audio/separado]
  --stems 2 -> vocals.wav + no_vocals.wav (limpar narração, tirar música de fundo)
  --stems 4 -> vocals, drums, bass, other
Aceita vídeo: o áudio é extraído antes com FFmpeg.
"""
import argparse, subprocess, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import ROOT, ffmpeg  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--stems", type=int, choices=[2, 4], default=2)
    ap.add_argument("--model", default="htdemucs")
    ap.add_argument("--out", default=str(ROOT / "audio/separado"))
    a = ap.parse_args()

    with tempfile.TemporaryDirectory() as tmp:
        src = Path(a.input)
        wav = Path(tmp) / f"{src.stem}.wav"
        ffmpeg("-i", src, "-vn", "-ac", "2", "-ar", "44100", wav)
        cmd = [sys.executable, "-m", "demucs", "-n", a.model, "-o", a.out, str(wav)]
        if a.stems == 2:
            cmd[3:3] = ["--two-stems=vocals"]
        subprocess.run(cmd, check=True)
    print(f"-> {Path(a.out) / a.model / src.stem}/")


if __name__ == "__main__":
    main()
