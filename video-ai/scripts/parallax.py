"""Efeito parallax 3D (2.5D) a partir de uma foto, usando o mapa de profundidade do Depth Anything V2 Small.

Uso: python scripts/parallax.py foto.jpg --out renders/parallax.mp4 [--size 1920x1080] [--dur 6] [--strength 0.04]
Movimentos: --move orbit (padrão), dolly (zoom em direção ao objeto) ou pan.
Modelo Small = Apache-2.0 (uso comercial OK). Não troque por Base/Large em vídeo monetizado (CC-BY-NC).
"""
import argparse, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common  # noqa: E402,F401

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
from transformers import pipeline  # noqa: E402


def cover(img, w, h):
    ih, iw = img.shape[:2]
    s = max(w / iw, h / ih)
    img = cv2.resize(img, (int(np.ceil(iw * s)), int(np.ceil(ih * s))), interpolation=cv2.INTER_CUBIC)
    y, x = (img.shape[0] - h) // 2, (img.shape[1] - w) // 2
    return img[y:y + h, x:x + w]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", default="1920x1080")
    ap.add_argument("--dur", type=float, default=6)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--strength", type=float, default=0.04, help="deslocamento máximo (fração da largura)")
    ap.add_argument("--move", choices=["orbit", "dolly", "pan"], default="orbit")
    ap.add_argument("--save-depth", help="salva o mapa de profundidade neste PNG")
    a = ap.parse_args()

    W, H = map(int, a.size.split("x"))
    pil = Image.open(a.image).convert("RGB")
    depth = np.asarray(pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf",
                                device="cpu")(pil)["depth"], dtype=np.float32)
    if a.save_depth:
        Image.fromarray(depth.astype(np.uint8)).save(a.save_depth)
    # margem extra para não aparecer borda ao deslocar
    pad = 1 + 2.2 * a.strength
    img = cover(cv2.cvtColor(np.asarray(pil), cv2.COLOR_RGB2BGR), int(W * pad), int(H * pad))
    d = cover(depth, img.shape[1], img.shape[0])
    d = cv2.GaussianBlur((d - d.min()) / (np.ptp(d) + 1e-6), (0, 0), 3)  # 1 = perto, 0 = longe
    hh, ww = img.shape[:2]
    gx, gy = np.meshgrid(np.arange(ww, dtype=np.float32), np.arange(hh, dtype=np.float32))
    ox, oy = (ww - W) // 2, (hh - H) // 2

    enc = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
                            "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(a.fps), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", a.out],
                           stdin=subprocess.PIPE)
    n = int(a.dur * a.fps)
    for i in range(n):
        t = i / max(1, n - 1)
        ease = 0.5 - 0.5 * np.cos(np.pi * t)
        if a.move == "orbit":
            dx, dy, z = np.sin(2 * np.pi * t), 0.35 * np.cos(2 * np.pi * t), 0.0
        elif a.move == "pan":
            dx, dy, z = 2 * ease - 1, 0.0, 0.0
        else:
            dx, dy, z = 0.0, 0.0, ease
        sx = dx * a.strength * W * d
        sy = dy * a.strength * W * d
        zoom = 1 + z * a.strength * 2.5 * d  # objetos próximos crescem mais
        mx = (gx - ww / 2) / zoom + ww / 2 - sx
        my = (gy - hh / 2) / zoom + hh / 2 - sy
        frame = cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        enc.stdin.write(np.ascontiguousarray(frame[oy:oy + H, ox:ox + W]).tobytes())
    enc.stdin.close()
    enc.wait()
    print(f"{n} quadros -> {a.out}")


if __name__ == "__main__":
    main()
