# Como funciona um micro-ondas? — animação 3D para YouTube Shorts

Vídeo vertical (1080×1920, 30 fps, cerca de 90 s), feito inteiramente com código.

- **3D:** Three.js, renderizado quadro a quadro no Chromium headless.
- **Narração:** voz neural em pt-BR (Piper TTS).
- **Música e efeitos sonoros:** sintetizados em Python.
- **Legendas:** formato ASS, gravadas no vídeo pelo ffmpeg.

Resultado: `saida/como-funciona-um-micro-ondas.mp4`.

## Como gerar o vídeo

```bash
npm install                                     # three + opentype.js
pip install piper-tts numpy scipy
# baixe as vozes: veja assets/voices/BAIXAR.md
python3 audio/tts.py                            # falas → build/voice/*.wav e build/durations.json
python3 audio/timeline.py                       # linha do tempo mestre → build/timeline.json
node tools/font2typeface.mjs assets/fonts/Inter-Black.otf build/font-titulo.json
python3 audio/music.py                          # trilha → build/music.wav
python3 audio/mix.py                            # mixagem, sincronização labial e legendas
N=3 render/render_all.sh                        # quadros (paralelo) + MP4 final
```

Para inspecionar alguns instantes sem renderizar tudo, use
`tools/sheet.sh saida.jpg 4.5 12 30`, que gera uma folha de contato.

## Estrutura

| Arquivo | Função |
|---|---|
| `config/script.json` | Roteiro: falas, cenas e vozes |
| `audio/tts.py` | Gera as falas, corta silêncios e acelera levemente |
| `audio/timeline.py` | **Fonte única da sincronia:** cenas, eventos, cues de efeitos e legendas alinhadas às pausas reais da fala |
| `audio/sfx.py` | Efeitos sintetizados (bipe, porta, magnetron, vapor, montagem…) |
| `audio/music.py` | Trilha procedural: intrigante → descoberta → leve e divertida |
| `audio/mix.py` | Mixagem com *ducking*, `lipsync.json` e `legendas.ass` |
| `src/scene/character.js` | Personagem: esqueleto, IK dos braços, dedos, olhos, pálpebras, sobrancelhas e boca dinâmica |
| `src/scene/microwave.js` | Micro-ondas peça por peça, com montado/explodido e corte do magnetron |
| `src/scene/effects.js` | Ondas (fitas senoidais com reflexão) e mapa da onda estacionária |
| `src/scene/micro.js` | Moléculas de água num campo elétrico alternado e termômetro |
| `src/scene/food.js` | Prato de comida e vapor por partículas |
| `src/scene/kitchen.js` | Cozinha e iluminação |
| `src/scene/overlay.js` | Títulos em letras 3D e rótulos das peças |
| `src/director.js` | Coreografia: câmera, personagem, peças, ondas e títulos em função do tempo |
| `render/` | Servidor local e renderização paralela quadro a quadro |

Toda a animação é uma função pura do tempo `t`. Por isso qualquer quadro pode ser
renderizado isoladamente e em paralelo.

## Ciência representada

- O magnetron é mostrado em corte: catodo aquecido, cavidades ressonantes do anodo e a nuvem de elétrons girando.
- As micro-ondas (cerca de 2,45 GHz, comprimento de onda de cerca de 12 cm) seguem pelo guia de ondas e refletem nas paredes metálicas.
- O mapa de intensidade mostra regiões quentes e frias da onda estacionária.
- As moléculas de água (polares) tentam se alinhar a um campo que inverte de sentido. O vídeo mostra isso em câmera lenta e avisa na tela que, na realidade, o campo inverte 2,45 bilhões de vezes por segundo.
- O prato giratório faz a comida passar pelas regiões quentes e frias.
- Os furos da tela da porta (cerca de 1 mm) são muito menores que a onda, então a onda não passa, mas a luz visível passa.
- As travas da porta desligam o aparelho quando ela é aberta.
