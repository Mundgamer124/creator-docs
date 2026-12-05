"""Cortes automáticos: detecta cenas (PySceneDetect) e, opcionalmente, divide o vídeo.

Uso: python scripts/auto_cuts.py in.mp4 [--threshold 27] [--split] [--out projects/cortes]
Gera <nome>.scenes.csv (início, fim, duração) e, com --split, um MP4 por cena.
"""
import argparse, csv
from pathlib import Path

from scenedetect import ContentDetector, detect, split_video_ffmpeg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--threshold", type=float, default=27.0, help="menor = mais cortes")
    ap.add_argument("--min-len", type=int, default=15, help="duração mínima da cena em quadros")
    ap.add_argument("--split", action="store_true")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()

    out = Path(a.out or Path(a.video).parent); out.mkdir(parents=True, exist_ok=True)
    scenes = detect(a.video, ContentDetector(threshold=a.threshold, min_scene_len=a.min_len))
    csv_path = out / f"{Path(a.video).stem}.scenes.csv"
    with open(csv_path, "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["cena", "inicio", "fim", "duracao_s"])
        for i, (s, e) in enumerate(scenes, 1):
            wr.writerow([i, s.get_timecode(), e.get_timecode(), f"{(e - s).get_seconds():.2f}"])
            print(f"cena {i}: {s.get_timecode()} -> {e.get_timecode()}")
    print(f"{len(scenes)} cenas -> {csv_path}")
    if a.split and scenes:
        split_video_ffmpeg(a.video, scenes, output_dir=str(out), show_progress=False)
        print(f"clipes salvos em {out}")


if __name__ == "__main__":
    main()
