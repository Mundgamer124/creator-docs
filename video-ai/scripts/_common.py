"""Configuração comum: caminhos do kit e caches de modelos dentro de video-ai/models."""
import os
from pathlib import Path

ROOT = Path(os.environ.get("VIDEO_AI_HOME", "/home/user/video-ai"))
MODELS = ROOT / "models"
os.environ.setdefault("HF_HOME", str(MODELS / "huggingface"))
os.environ.setdefault("TORCH_HOME", str(MODELS / "torch"))
os.environ.setdefault("NLTK_DATA", str(MODELS / "nltk_data"))
os.environ.setdefault("PYANNOTE_METRICS_ENABLED", "false")  # sem telemetria do pyannote


def ffmpeg(*args: str) -> None:
    import subprocess
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


def probe(path) -> dict:
    import json, subprocess
    out = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams",
                          "-show_format", str(path)], capture_output=True, text=True, check=True).stdout
    return json.loads(out)
