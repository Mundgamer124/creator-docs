"""Etapa 1: testes reais de PySceneDetect, YuNet e MediaPipe."""
import os
from pathlib import Path
import cv2
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision
from scenedetect import detect, ContentDetector

ROOT = Path(os.environ.get("VIDEO_AI_HOME", "/home/user/video-ai"))
MEDIA, OUT, MODELS = ROOT / "tests/media", ROOT / "tests/out", ROOT / "models"
OUT.mkdir(parents=True, exist_ok=True)

# PySceneDetect
scenes = detect(str(MEDIA / "scenes.mp4"), ContentDetector())
print(f"[PySceneDetect] {len(scenes)} cenas:",
      [(s.get_timecode(), e.get_timecode()) for s, e in scenes])
assert len(scenes) == 3, "esperava 3 cenas"

# YuNet
img = cv2.imread(str(MEDIA / "portrait.jpg"))
h, w = img.shape[:2]
det = cv2.FaceDetectorYN.create(str(MODELS / "yunet/face_detection_yunet_2023mar.onnx"), "", (w, h), 0.8)
_, faces = det.detect(img)
n = 0 if faces is None else len(faces)
print(f"[YuNet] {n} rosto(s) em portrait.jpg", [] if faces is None else [f"{f[-1]:.2f}" for f in faces])
assert n >= 1
for f in faces:
    x, y, fw, fh = map(int, f[:4])
    cv2.rectangle(img, (x, y), (x + fw, y + fh), (0, 255, 0), 3)
cv2.imwrite(str(OUT / "yunet_portrait.jpg"), img)

# MediaPipe: mãos e rosto
mpimg = mp.Image.create_from_file(str(MEDIA / "woman_hands.jpg"))
hands = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODELS / "mediapipe/hand_landmarker.task")), num_hands=2))
hr = hands.detect(mpimg)
print(f"[MediaPipe] mãos detectadas: {len(hr.hand_landmarks)}",
      [h[0].category_name for h in hr.handedness])
assert len(hr.hand_landmarks) >= 1

face_img = mp.Image.create_from_file(str(MEDIA / "portrait.jpg"))
fl = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODELS / "mediapipe/face_landmarker.task")), num_faces=1))
fr = fl.detect(face_img)
print(f"[MediaPipe] rostos: {len(fr.face_landmarks)}, landmarks/rosto: "
      f"{len(fr.face_landmarks[0]) if fr.face_landmarks else 0}")
assert fr.face_landmarks

pose = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODELS / "mediapipe/pose_landmarker_lite.task"))))
pr = pose.detect(mp.Image.create_from_file(str(MEDIA / "business-person.png")))
print(f"[MediaPipe] corpos (pose): {len(pr.pose_landmarks)}")
for t in (hands, fl, pose): t.close()
print("ETAPA 1 OK")
