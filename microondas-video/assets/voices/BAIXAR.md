# Vozes (Piper TTS, pt-BR)

Os modelos têm cerca de 60 MB cada e ficam fora do git. Para baixá-los:

```bash
cd assets/voices
for v in faber cadu; do
  for ext in onnx onnx.json; do
    curl -L -o pt_BR-$v-medium.$ext "https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/$v/medium/pt_BR-$v-medium.$ext"
  done
done
```

- `faber`: narrador
- `cadu`: personagem
