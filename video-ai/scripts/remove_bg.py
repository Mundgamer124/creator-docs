"""Remoção de fundo. Imagem -> PNG transparente; vídeo -> MOV ProRes 4444 com alfa (ou MP4 com --bg).

Motores (--engine):
  ben2      BEN2 Base (MIT): melhor qualidade (cabelo, objetos). CPU: ~15 s/imagem, ~13 s/quadro de vídeo.
  mediapipe Selfie Segmenter (Apache-2.0): só pessoas, rápido em CPU. Padrão para vídeo.
Uso:
  python scripts/remove_bg.py foto.jpg --out assets/foto_sem_fundo.png
  python scripts/remove_bg.py clipe.mp4 --out renders/clipe_alpha.mov [--bg "#00b140"] [--engine ben2]
"""
import argparse, subprocess, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common  # noqa: E402,F401

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

VIDEO_EXT = {".mp4", ".mov", ".mkv", ".webm", ".avi"}


def make_ben2(refine):
    from ben2 import AutoModel
    model = AutoModel.from_pretrained("PramaLLC/BEN2").to("cpu").eval()
    return lambda img: model.inference(img, refine_foreground=refine)


def make_mediapipe():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
        base_options=BaseOptions(model_asset_path=str(_common.MODELS / "mediapipe/selfie_segmenter.tflite")),
        output_confidence_masks=True))
    import atexit
    atexit.register(seg.close)

    def cut(img):
        rgb = np.ascontiguousarray(np.asarray(img))
        res = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        alpha = (np.clip(res.confidence_masks[0].numpy_view().squeeze(), 0, 1) * 255).astype(np.uint8)
        return Image.fromarray(np.dstack([rgb, alpha]), "RGBA")
    return cut


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--out", required=True)
    ap.add_argument("--refine", action="store_true", help="refina bordas (mais lento)")
    ap.add_argument("--bg", help="cor de fundo para vídeo, ex. #00b140")
    ap.add_argument("--engine", choices=["ben2", "mediapipe"])
    a = ap.parse_args()

    src = Path(a.input)
    is_video = src.suffix.lower() in VIDEO_EXT
    engine = a.engine or ("mediapipe" if is_video else "ben2")
    cut = make_ben2(a.refine) if engine == "ben2" else make_mediapipe()
    if not is_video:
        cut(Image.open(src).convert("RGB")).save(a.out)
        print(f"-> {a.out}")
        return

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        fps = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "stream=r_frame_rate", "-of", "csv=p=0", str(src)],
                             capture_output=True, text=True).stdout.strip()
        subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(src), str(tmp / "f_%06d.png")], check=True)
        frames = sorted(tmp.glob("f_*.png"))
        for n, f in enumerate(frames, 1):
            fg = cut(Image.open(f).convert("RGB"))
            if a.bg:
                bg = Image.new("RGBA", fg.size, a.bg); bg.alpha_composite(fg); fg = bg.convert("RGB")
            fg.save(tmp / f"o_{n:06d}.png")
            print(f"\rquadro {n}/{len(frames)}", end="", flush=True)
        print()
        codec = (["-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p"] if a.bg else
                 ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le"])
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", fps, "-i", str(tmp / "o_%06d.png"),
                        "-i", str(src), "-map", "0:v", "-map", "1:a?", *codec, "-c:a", "aac", "-shortest", a.out],
                       check=True)
    print(f"-> {a.out}")


if __name__ == "__main__":
    main()
