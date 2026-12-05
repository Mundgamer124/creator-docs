"""Etapa 5: Depth Anything V2 (Small), BEN2 (Base) e SAM 2.1 (tiny), tudo em CPU."""
import os, subprocess, time
from pathlib import Path

ROOT = Path(os.environ.get("VIDEO_AI_HOME", "/home/user/video-ai"))
os.environ.setdefault("HF_HOME", str(ROOT / "models/huggingface"))

import numpy as np
import torch
from PIL import Image

MEDIA, OUT = ROOT / "tests/media", ROOT / "tests/out"
torch.set_num_threads(os.cpu_count())

# --- Depth Anything V2 Small (Apache-2.0; NÃO use Base/Large comercialmente: CC-BY-NC)
from transformers import pipeline
t = time.time()
depth = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
img = Image.open(MEDIA / "portrait.jpg").convert("RGB")
d = depth(img)["depth"]
d.save(OUT / "depth_portrait.png")
arr = np.asarray(d, dtype=np.float32)
h, w = arr.shape
center, border = arr[h//3:2*h//3, w//3:2*w//3].mean(), np.r_[arr[:20].ravel(), arr[:, :20].ravel()].mean()
print(f"[DepthAnythingV2] mapa {w}x{h}, centro(rosto)={center:.0f} > borda(fundo)={border:.0f} em {time.time()-t:.1f}s")
assert center > border, "o rosto deveria estar mais perto que o fundo"

# --- BEN2 Base (MIT)
from ben2 import AutoModel
t = time.time()
ben = AutoModel.from_pretrained("PramaLLC/BEN2").to("cpu").eval()
fg = ben.inference(Image.open(MEDIA / "business-person.png").convert("RGB"))
fg.save(OUT / "ben2_business-person.png")
alpha = np.asarray(fg.split()[-1])
transp, opaque = (alpha < 10).mean(), (alpha > 245).mean()
print(f"[BEN2] {fg.mode} {fg.size}: {transp:.0%} fundo removido, {opaque:.0%} pessoa mantida em {time.time()-t:.1f}s")
assert fg.mode == "RGBA" and transp > 0.2 and opaque > 0.1

# --- SAM 2.1 tiny: imagem (clique no carro)
from sam2.sam2_image_predictor import SAM2ImagePredictor
from sam2.sam2_video_predictor import SAM2VideoPredictor
t = time.time()
pred = SAM2ImagePredictor.from_pretrained("facebook/sam2.1-hiera-tiny", device="cpu")
car = np.array(Image.open(MEDIA / "car.jpg").convert("RGB"))
pred.set_image(car)
pt = np.array([[car.shape[1] // 2, car.shape[0] // 2]])
masks, scores, _ = pred.predict(point_coords=pt, point_labels=np.array([1]), multimask_output=False)
m = masks[0].astype(bool)
Image.fromarray((m * 255).astype(np.uint8)).save(OUT / "sam2_car_mask.png")
print(f"[SAM2 imagem] máscara cobre {m.mean():.0%} da imagem, score={scores[0]:.2f} em {time.time()-t:.1f}s")
assert 0.05 < m.mean() < 0.95 and scores[0] > 0.5

# --- SAM 2.1 tiny: vídeo (rastreia o carro por 15 quadros da cena 2 de scenes.mp4)
frames = OUT / "sam2_frames"; frames.mkdir(exist_ok=True)
for f in frames.glob("*.jpg"): f.unlink()
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "3.1", "-i", str(MEDIA / "scenes.mp4"),
                "-frames:v", "15", "-q:v", "2", str(frames / "%05d.jpg")], check=True)
t = time.time()
vp = SAM2VideoPredictor.from_pretrained("facebook/sam2.1-hiera-tiny", device="cpu")
with torch.inference_mode():
    state = vp.init_state(video_path=str(frames))
    vp.add_new_points_or_box(state, frame_idx=0, obj_id=1, points=np.array([[320, 180]], np.float32),
                             labels=np.array([1], np.int32))
    areas = [float((logits[0] > 0).float().mean()) for _, _, logits in vp.propagate_in_video(state)]
print(f"[SAM2 vídeo] {len(areas)} quadros rastreados, área {min(areas):.0%}–{max(areas):.0%} "
      f"em {time.time()-t:.1f}s ({(time.time()-t)/len(areas):.2f}s/quadro)")
assert len(areas) == 15 and min(areas) > 0.02
print("ETAPA 5 OK")
