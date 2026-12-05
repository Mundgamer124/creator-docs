// Ponto de entrada: monta a cena, o pós-processamento e expõe window.renderAt(t) para o renderizador.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildKitchen, buildLights, COUNTER_Y } from './scene/kitchen.js';
import { Microwave } from './scene/microwave.js';
import { Character } from './scene/character.js';
import { buildFood } from './scene/food.js';
import { buildMicro } from './scene/micro.js';
import { Overlay } from './scene/overlay.js';
import { makeDirector } from './director.js';

const getJSON = async (u, fallback) => { const r = await fetch(u); return r.ok ? r.json() : fallback; };
const TL = await getJSON('/build/timeline.json');
const lip = await getJSON('/build/lipsync.json', null);
const fontJson = await getJSON('/build/font-titulo.json');
await document.fonts.load('900 64px Inter');

const W = TL.width, H = TL.height;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3ede4);
const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env; scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(38, W / H, 0.02, 60);

buildKitchen(scene); buildLights(scene);
const mw = new Microwave(); scene.add(mw.group);
const ch = new Character(); scene.add(ch.root);
const food = buildFood(); scene.add(food.group);
const micro = buildMicro(scene);
// luva térmica sobre a bancada (é pega na cena 9)
const mittProp = ch.arms[-1].mitt.clone(); mittProp.visible = true;
mittProp.position.set(0.38, COUNTER_Y + 0.025, 0.16); mittProp.rotation.set(Math.PI / 2, 0, 1.1); scene.add(mittProp);

const overlay = new Overlay(fontJson, env);
const Y = 0xffd23f, WH = 0xffffff, OR = 0xff7a1a, BL = 0x0f2c5c;
overlay.addTitle('t1', [{ text: 'COMO FUNCIONA UM', color: WH, side: BL, size: 0.12 }, { text: 'MICRO-ONDAS?', color: Y, side: 0xb85c00, size: 0.2 }], { y: 0.52, maxW: 0.82 });
overlay.addTitle('t3', [{ text: 'MAGNETRON', color: Y, side: 0xb85c00, size: 0.18 }, { text: '= GERA AS MICRO-ONDAS', color: WH, side: BL, size: 0.1 }], { y: 0.52, maxW: 0.82 });
overlay.addTitle('t5', [{ text: 'ENERGIA DAS MICRO-ONDAS', color: WH, side: BL, size: 0.1 }, { text: '→ CALOR', color: OR, side: 0x8a2a00, size: 0.2 }], { y: 0.52, maxW: 0.82 });
overlay.addTitle('t6', [{ text: 'PRATO GIRATÓRIO', color: Y, side: 0xb85c00, size: 0.14 }, { text: '= AJUDA A DISTRIBUIR', color: WH, side: BL, size: 0.095 }, { text: 'O AQUECIMENTO', color: WH, side: BL, size: 0.095 }], { y: 0.5, maxW: 0.82 });
overlay.addTitle('t10', [{ text: 'COMENTE:', color: WH, side: BL, size: 0.15 }, { text: 'MICRO-ONDAS!', color: Y, side: 0xb85c00, size: 0.22 }], { y: 0.47, maxW: 0.86 });

const director = makeDirector({ TL, mw, ch, food, micro, overlay, camera, lip, scene, mittProp });

// pós-processamento: cena → títulos → bloom → acabamento (vinheta, flash, grão) → saída
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.3, 0.35, 1.6); composer.addPass(bloom);
const ovPass = new RenderPass(overlay.scene, overlay.camera); ovPass.clear = false; ovPass.clearDepth = true; composer.addPass(ovPass);
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uFlash: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 }, uWarm: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uFlash, uFade, uTime, uWarm; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*13.1) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5; d.x *= 0.5625; float v = smoothstep(0.75, 0.25, length(d)*1.25);
      c.rgb *= mix(0.72, 1.0, v);
      c.rgb *= mix(vec3(1.0), vec3(1.06,1.0,0.92), uWarm);
      c.rgb += (h(vUv*1000.0) - 0.5) * 0.018;
      c.rgb = mix(c.rgb, vec3(1.0,0.98,0.95)*1.6, uFlash);
      c.rgb = mix(c.rgb, vec3(0.0), uFade);
      gl_FragColor = c; }`,
});
composer.addPass(finish);
composer.addPass(new OutputPass());

const E = TL.events, S = Object.fromEntries(TL.scenes.map((s) => [s.n, s]));
const flashes = [[S[2].start, 0.55], [E.s5_micro + 0.25, 0.85], [E.s5_text + 0.9, 0.55], [S[4].start, 0.25], [S[6].start, 0.25], [S[7].start, 0.25], [S[3].start, 0.25]];
window.renderAt = (t) => {
  const info = director(t);
  scene.background.set(info.isMicro ? 0x020812 : 0xf3ede4);
  let fl = 0; for (const [ft, a] of flashes) fl = Math.max(fl, a * Math.exp(-(((t - ft) / 0.1) ** 2)));
  finish.uniforms.uFlash.value = fl;
  finish.uniforms.uFade.value = Math.max(0, 1 - t / 0.35) + Math.max(0, (t - (TL.duration - 0.25)) / 0.25) * 0;
  finish.uniforms.uTime.value = t;
  finish.uniforms.uWarm.value = t > S[9].start - 0.5 ? 1 : 0.4;
  bloom.strength = info.isMicro ? 0.3 : 0.28;
  composer.render();
  return renderer.domElement.toDataURL('image/jpeg', 0.94);
};
window.TL = TL; window.dbg = { ch, camera, THREE };
window.ready = true;
