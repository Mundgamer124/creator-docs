"""Converte vídeo horizontal em Short vertical 9:16 com enquadramento que segue o rosto (YuNet).

Uso: python scripts/make_short.py in.mp4 --out renders/short.mp4 [--size 1080x1920] [--smooth 0.85]
Sem rosto detectado, mantém a última posição (ou o centro).
"""
import argparse, subprocess, sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import MODELS  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--smooth", type=float, default=0.85, help="0=segue instantâneo, 0.95=câmera bem suave")
    ap.add_argument("--detect-every", type=int, default=3, help="detectar rosto a cada N quadros")
    a = ap.parse_args()

    ow, oh = map(int, a.size.split("x"))
    cap = cv2.VideoCapture(a.video)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    crop_w = min(W, int(round(H * ow / oh)))
    crop_h = int(round(crop_w * oh / ow))
    det = cv2.FaceDetectorYN.create(str(MODELS / "yunet/face_detection_yunet_2023mar.onnx"), "", (W, H), 0.7)

    enc = subprocess.Popen(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
         "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{ow}x{oh}", "-r", str(fps), "-i", "-",
         "-i", a.video, "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", a.out],
        stdin=subprocess.PIPE)
    cx, i, found = W / 2, 0, 0
    target = cx
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if i % a.detect_every == 0:
            _, faces = det.detect(frame)
            if faces is not None and len(faces):
                f = max(faces, key=lambda f: f[2] * f[3])  # maior rosto
                target = f[0] + f[2] / 2
                found += 1
        cx = a.smooth * cx + (1 - a.smooth) * target
        x0 = int(np.clip(cx - crop_w / 2, 0, W - crop_w))
        y0 = (H - crop_h) // 2
        crop = frame[y0:y0 + crop_h, x0:x0 + crop_w]
        enc.stdin.write(cv2.resize(crop, (ow, oh), interpolation=cv2.INTER_LANCZOS4).tobytes())
        i += 1
    enc.stdin.close()
    enc.wait()
    print(f"{i} quadros, rosto encontrado em {found} detecções -> {a.out}")
    if enc.returncode:
        sys.exit(enc.returncode)


if __name__ == "__main__":
    main()
