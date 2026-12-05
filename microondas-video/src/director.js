// Diretor: transforma o tempo t (s) no estado completo da cena — câmera, personagem,
// micro-ondas, ondas, comida, vapor, títulos e rótulos. Tudo derivado de build/timeline.json.
import * as THREE from 'three';
import { track, ramp, window01, clamp, lerp, smooth, smoother, noise1, easeOutBack, easeInOutCubic } from './lib/anim.js';
import { TURN, CAV, MW as MWD } from './scene/microwave.js';
import { WaveRibbon, bouncePath, standingWaveMap } from './scene/effects.js';
import { PartLabel } from './scene/overlay.js';
import { MICRO_ORIGIN } from './scene/micro.js';
import { COUNTER_Y } from './scene/kitchen.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COUNTER = { p: V(0, COUNTER_Y, -0.04), s: 1 };
const LAB = { p: V(-0.06, 1.13, 0.05), s: 1.6 };

export function makeDirector(ctx) {
  const { TL, mw, ch, food, micro, overlay, camera, lip, scene, mittProp, fx } = ctx;
  const E = TL.events, S = Object.fromEntries(TL.scenes.map((s) => [s.n, s]));
  const T9 = S[9].start;

  // ------------------------------------------------------------------ ondas (no espaço local do micro-ondas)
  const guidePath = [V(0.119, 0.112, -0.05), V(0.119, 0.214, -0.05), V(0.09, 0.214, -0.05), V(0.03, 0.2, -0.05)];
  const guideWave = new WaveRibbon(guidePath, { amp: 0.012, wavelength: 0.04, width: 0.007, speed: 0.2 });
  const emit = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; emit.push(new WaveRibbon([V(0.105, 0.125, -0.05), V(0.105 + 0.0, 0.125 + Math.cos(a) * 0.035, -0.05 + Math.sin(a) * 0.035)], { amp: 0.004, wavelength: 0.015, width: 0.002, speed: 0.08, up: V(1, 0, 0), samples: 60 })); }
  const box = new THREE.Box3(V(CAV.x0 + 0.008, CAV.y0 + 0.008, CAV.z0 + 0.008), V(CAV.x1 - 0.008, CAV.y1 - 0.008, CAV.z1 + 0.005));
  const port = V(CAV.x1 - 0.004, 0.212, -0.05);
  const dirs = [V(-1, -0.32, 0.28), V(-1, -0.62, -0.25), V(-0.75, -0.15, 0.62), V(-1, 0.12, -0.55), V(-0.55, -0.85, 0.35), V(-0.9, -0.45, 0.05)];
  const rays = dirs.map((d, i) => new WaveRibbon(bouncePath(port, d, box, 7, 1.6), { amp: 0.011, wavelength: 0.045, width: 0.006, speed: 0.22, up: i % 2 ? V(0, 0, 1) : V(0, 1, 0), samples: 320 }));
  // onda que bate na porta e volta (cena 7)
  const doorRay = new WaveRibbon([V(-0.12, 0.17, -0.1), V(-0.08, 0.15, CAV.z1 + 0.012), V(-0.03, 0.12, -0.12)], { amp: 0.008, wavelength: 0.045, width: 0.006, speed: 0.22, up: V(0, 1, 0), samples: 200 });
  const doorRay2 = new WaveRibbon([V(-0.18, 0.1, -0.12), V(-0.14, 0.12, CAV.z1 + 0.012), V(-0.1, 0.2, -0.13)], { amp: 0.008, wavelength: 0.045, width: 0.006, speed: 0.22, up: V(1, 0, 0), samples: 200 });
  const allWaves = [guideWave, ...emit, ...rays, doorRay, doorRay2];
  allWaves.forEach((w) => mw.group.add(w.group));
  const heat = standingWaveMap(CAV.x1 - CAV.x0 - 0.01, CAV.z1 - CAV.z0 - 0.01);
  heat.mesh.position.set((CAV.x0 + CAV.x1) / 2, TURN.y + 0.03, 0); mw.group.add(heat.mesh);
  // luz visível atravessando a tela da porta (cena 7)
  const lightRays = new THREE.Group(); mw.group.add(lightRays);
  const lrMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.22, 6), lrMat); m.rotation.x = Math.PI / 2; m.position.set(-0.17 + i * 0.033, 0.09 + (i % 3) * 0.045, CAV.z1 + 0.06); lightRays.add(m); }
  // rótulos explicativos
  const L = {
    magnetron: new PartLabel('Magnetron', '#fbbf24'), waveguide: new PartLabel('Guia de ondas', '#38bdf8'), cavity: new PartLabel('Cavidade metálica', '#38bdf8'),
    plate: new PartLabel('Prato giratório', '#38bdf8'), motor: new PartLabel('Motor do prato', '#38bdf8'), panel: new PartLabel('Painel eletrônico', '#38bdf8'),
    door: new PartLabel('Porta com tela metálica', '#38bdf8'),
    holes: new PartLabel('Furos de ~1 mm', '#fbbf24'), wave: new PartLabel('Micro-onda: ~12 cm', '#38bdf8'), light: new PartLabel('Luz passa: você vê a comida', '#fde68a'),
    latch: new PartLabel('Trava de segurança', '#22c55e'), off: new PartLabel('Porta aberta = desligado', '#ef4444'),
    antenna: new PartLabel('Antena', '#38bdf8'), electrons: new PartLabel('Elétrons girando', '#7dd3fc'),
  };
  Object.values(L).forEach((l) => scene.add(l.group));
  PartLabel.camera = camera;

  // ------------------------------------------------------------------ micro-ondas
  const partsOrder = ['housing', 'door', 'panel', 'magnetron', 'waveguide', 'cavity', 'plate', 'ring', 'motor'];
  const inner = ['magnetron', 'waveguide', 'cavity', 'plate', 'ring', 'motor'];
  const runIntervals = [[E.s3_on, E.s7_open], [E.s7_close + 0.3, E.s9_beep]];
  const runTime = (t) => runIntervals.reduce((a, [x, y]) => a + clamp(t - x, 0, y - x), 0);
  const running = (t) => runIntervals.some(([x, y]) => t >= x && t < y);

  function mwState(t) {
    const st = { explode: {}, hide: {}, t };
    // transformação global: bancada → laboratório (ampliado e flutuando) → bancada
    const up = ramp(t, E.s2_explode, E.s2_explode + 2.4, easeInOutCubic) * (1 - ramp(t, S[8].start + 4.3, S[8].start + 6.0, easeInOutCubic));
    mw.group.position.lerpVectors(COUNTER.p, LAB.p, up);
    const labScale = lerp(1.22, LAB.s, ramp(t, S[3].start - 0.2, S[3].start + 0.9, easeInOutCubic));
    mw.group.scale.setScalar(lerp(COUNTER.s, labScale, up));
    mw.group.rotation.y = 0.0;
    // explosão (cena 2) com leve escalonamento
    partsOrder.forEach((k, i) => { st.explode[k] = ramp(t, E.s2_explode + 0.25 + i * 0.07, E.s2_explode + 2.1 + i * 0.07, easeInOutCubic); });
    // cena 3: peças internas voltam ao lugar; carcaça, porta e painel somem
    const back3 = ramp(t, S[3].start - 0.1, S[3].start + 0.8);
    for (const k of inner) st.explode[k] *= 1 - back3;
    for (const k of ['housing', 'door', 'panel']) st.hide[k] = ramp(t, S[3].start - 0.1, S[3].start + 0.5);
    // cena 7: porta e painel voltam
    const ret7 = ramp(t, S[7].start, S[7].start + 1.0, easeInOutCubic);
    for (const k of ['door', 'panel']) { st.explode[k] *= 1 - ret7; st.hide[k] *= 1 - ramp(t, S[7].start, S[7].start + 0.3); }
    // cena 8: montagem em sequência
    const t8 = S[8].start;
    if (t >= t8 - 0.01) {
      const seq = [['magnetron', 0.15], ['waveguide', 0.7], ['cavity', 1.15], ['motor', 1.55], ['ring', 1.95], ['plate', 2.2], ['panel', 2.6], ['door', 3.0], ['housing', 3.4]];
      for (const [k, d] of seq) {
        const out = k === 'housing' ? 1 : 0.38;
        const e = out * (1 - ramp(t, t8 + d, t8 + d + 0.55, easeInOutCubic)) * ramp(t, t8 - 0.01, t8 + 0.12);
        st.explode[k] = Math.max(e, 0);
        if (k === 'housing') { st.hide[k] = 1 - ramp(t, t8, t8 + 0.4); st.explode[k] = 1 - ramp(t, t8 + d, t8 + d + 0.7, easeInOutCubic); }
      }
    }
    // porta
    st.door = track(t, [[0, 0], [E.s1_door_open, 0], [E.s1_door_open + 0.75, 1.75, 'o'], [E.s1_door_close, 1.75], [E.s1_door_close + 0.45, 0, 'i'],
      [E.s7_open, 0], [E.s7_open + 0.6, 1.1, 'o'], [E.s7_close - 0.2, 1.1], [E.s7_close + 0.3, 0, 'i'], [E.s9_door, 0], [E.s9_door + 0.8, 1.85, 'o']]);
    st.plate = runTime(t) * (Math.PI * 2 / 9);
    st.running = running(t) && st.door < 0.05 && st.hide.housing < 0.5;
    // display: contagem regressiva até o bipe
    const left = E.s9_beep - t;
    st.display = t < S[8].start + 5 ? '0:30' : left > 0 ? `0:${String(Math.ceil(left)).padStart(2, '0')}` : '0:00';
    st.cut = t > S[3].start + 0.75 && t < S[4].start + 0.2 ? 1 : 0;
    st.glow = running(t) ? 1 : 0;
    st.guideAlpha = 1 - 0.75 * window01(t, S[3].start + 0.5, S[5].start + 0.5, 0.6, 0.5);
    mw.base.visible = !(t > S[3].start + 0.3 && t < S[8].start + 1.0);
    mw.apply(st);
    return st;
  }

  // ------------------------------------------------------------------ comida
  const foodHold = (t) => {     // posição do prato nas mãos (cenas 9–10), em mundo
    const base = V(0.33, 1.24, 0.72);
    const smell = window01(t, E.s9_smell - 0.3, E.s9_face - 0.1, 0.6, 0.6);
    const toCam = ramp(t, E.s9_face - 0.2, E.s9_face + 0.6);
    return base.clone().add(V(-0.03 * smell, 0.09 * smell, 0.0)).add(V(0.0, 0.0, 0.05 * toCam));
  };
  const plateMat = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  function foodState(t, ms) {
    const g = food.group; g.matrixAutoUpdate = false;
    mw.group.updateMatrixWorld(true);
    plateMat.copy(mw.parts.plate.obj.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0.004, 0));
    plateMat.decompose(tmpP, tmpQ, tmpS);
    // cenas 3–4: o prato sai de cena; cena 5: entra deslizando
    const away = window01(t, S[3].start - 0.05, S[5].start + 1.4, 0.6, 1.2);
    const offset = V(0, 0.25, 0.9).multiplyScalar(away * ms.scale);
    tmpP.add(offset);
    // retirada (cena 9)
    const out = ramp(t, E.s9_lift + 0.2, E.s9_out, easeInOutCubic);
    if (out > 0) {
      const hold = foodHold(t);
      const mid = tmpP.clone().lerp(hold, out); mid.y += Math.sin(out * Math.PI) * 0.06;
      tmpP.copy(mid); tmpQ.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.6, 0)), out); tmpS.setScalar(1);
    }
    g.matrix.compose(tmpP, tmpQ, tmpS); g.matrixWorldNeedsUpdate = true;
    g.visible = away < 0.98;
    // calor e vapor
    const hot = Math.max(ramp(t, E.s5_heat + 1.5, S[5].end, smooth) * (1 - ramp(t, S[5].end, S[5].end + 0.4)), ramp(t, E.s9_beep, E.s9_door));
    food.setHeat(hot * 0.5 * (t > T9 ? 0.35 : 1));
    const steamAmt = Math.max(window01(t, S[5].end - 2.0, S[5].end + 0.05, 0.8, 0.05) * 0.8, ramp(t, E.s9_door - 0.05, E.s9_door + 0.7) * (1 - 0.35 * ramp(t, E.s9_face + 1, S[10].end)));
    food.steam.set(t, steamAmt * (t > T9 ? 1.25 : 1), 1);
    return { pos: tmpP.clone() };
  }

  // ------------------------------------------------------------------ personagem
  const posKeys = {
    x: [[0, 1.55], [1.6, 0.47, 'o'], [E.s2_explode + 0.2, 0.47], [E.s2_explode + 0.75, 1.0, 'o'], [S[3].start, 1.0], [S[3].start + 0.8, 0.78],
      [S[4].start + 3.8, 0.78], [S[4].start + 4.6, 0.52], [S[5].start + 0.4, 0.52], [S[5].start + 1.2, 0.8], [S[6].start + 2.2, 0.8], [S[6].start + 3.0, 0.72],
      [E.s7_open - 0.9, 0.72], [E.s7_open - 0.3, 0.55], [E.s7_close + 0.2, 0.55], [S[8].start + 0.8, 0.85], [S[8].start + 5.2, 0.85], [S[8].start + 6.4, 0.62],
      [E.s9_beep + 0.5, 0.62], [E.s9_door - 0.45, 0.47], [S[10].end, 0.47]],
    z: [[0, 0.8], [1.6, 0.58, 'o'], [E.s2_explode + 0.2, 0.58], [E.s2_explode + 0.75, 0.85, 'o'], [S[3].start, 0.85], [S[3].start + 0.8, 0.75], [S[4].start + 3.8, 0.75], [S[4].start + 4.6, 0.95],
      [S[5].start + 0.4, 0.95], [S[5].start + 1.2, 0.75], [E.s7_open - 0.9, 0.75], [E.s7_open - 0.3, 0.8], [E.s7_close + 0.2, 0.8], [S[8].start + 0.8, 0.8],
      [S[8].start + 5.2, 0.8], [S[8].start + 6.4, 0.6], [E.s9_door - 0.45, 0.58], [S[10].end, 0.58]],
  };
  // comprimento de caminho → fase da caminhada
  const pathLen = []; { let acc = 0, px = track(0, posKeys.x), pz = track(0, posKeys.z); for (let i = 0; i <= Math.ceil(TL.duration * 120); i++) { const tt = i / 120, x = track(tt, posKeys.x), z = track(tt, posKeys.z); acc += Math.hypot(x - px, z - pz); px = x; pz = z; pathLen.push(acc); } }
  const lenAt = (t) => pathLen[clamp(Math.round(t * 120), 0, pathLen.length - 1)];

  const mwFront = () => mw.world(V(-0.07, 0.15, 0.19));
  const camTarget = () => camera.position.clone();

  function charState(t, ms, fs) {
    const st = { arms: { 1: {}, [-1]: {} }, face: {} };
    st.x = track(t, posKeys.x); st.z = track(t, posKeys.z);
    const speed = (lenAt(t + 0.05) - lenAt(t - 0.05)) / 0.1;
    st.walk = clamp(speed / 0.9); st.phase = lenAt(t) / 0.36 * Math.PI;
    // orientação
    st.yaw = track(t, [[0, -1.5], [1.5, -1.5], [2.0, -1.95], [E.s2_explode + 0.2, -1.95], [E.s2_explode + 0.8, -1.75], [S[3].start + 0.8, -1.55], [S[4].start + 3.8, -1.55], [S[4].start + 4.6, -2.2],
      [S[5].start + 0.4, -2.2], [S[5].start + 1.2, -1.6], [E.s7_open - 0.9, -1.6], [E.s7_open - 0.3, -2.05], [E.s7_close + 0.2, -2.05], [S[8].start + 0.8, -1.35],
      [S[8].start + 5.2, -1.35], [S[8].start + 6.4, -1.9], [E.s9_door - 0.45, -2.1], [E.s9_out, -2.1], [E.s9_out + 0.7, -0.75], [E.s9_face - 0.2, -0.7], [E.s9_face + 0.5, -0.45], [S[10].end, -0.45]]);
    // postura
    st.lean = track(t, [[0, 0], [E.s1_door_open + 0.6, 0], [E.s1_door_open + 1.2, 0.16], [E.s1_door_close - 0.4, 0.16], [E.s1_door_close + 0.2, 0.02], [E.s2_explode + 0.2, 0.02], [E.s2_explode + 0.7, -0.1], [E.s2_explode + 2.0, -0.05],
      [S[3].start + 0.5, 0.0], [S[3].start + 1.2, 0.12], [S[4].start + 4.6, 0.12], [S[4].start + 5.2, 0.2], [S[5].start + 0.4, 0.05], [E.s9_door, 0.05], [E.s9_door + 0.5, 0.14], [E.s9_out, 0.08], [E.s9_smell, 0.06], [E.s9_smell + 0.6, 0.12], [E.s9_face - 0.2, 0.1], [E.s9_face + 0.4, 0.02]]);
    st.crouch = track(t, [[0, 0], [E.s9_door + 0.6, 0], [E.s9_lift - 0.2, 0.18], [E.s9_out, 0.05], [E.s9_out + 0.4, 0]]);
    st.stance = 0.4;
    // olhar
    const look = lookAt(t, ms, fs);
    st.look = look; st.headTilt = track(t, [[0, 0], [E.s1_door_open + 0.8, 0], [E.s1_door_open + 1.3, 0.18], [E.s1_title - 0.4, 0.18], [E.s1_title + 0.2, -0.05], [S[2].start, 0], [S[9].start, 0], [E.s9_smell + 0.4, 0], [E.s9_smell + 0.8, 0.12], [E.s9_face, 0.08], [E.s9_face + 0.5, 0.05]]) + 0.06 * noise1(t * 0.7, 3) * clamp((t - 1) / 2);
    st.headNod = talkNod(t);
    // ---------------- braços
    armActions(t, st, ms, fs);
    // ---------------- rosto
    faceState(t, st);
    return st;
  }

  function lookAt(t, ms, fs) {
    const mwC = mw.world(V(-0.07, 0.14, 0.05));
    const mag = mw.partWorld('magnetron'); const plate = fs.pos.clone();
    const cam = camTarget();
    const choose = [
      [0, V(-1.0, 1.55, 1.2)], [1.4, mwC], [E.s1_door_open + 0.7, mw.world(V(-0.07, 0.1, 0.0))], [E.s1_title - 0.3, cam], [E.s1_title + 1.2, cam], [E.s1_title + 1.6, mwC],
      [E.s2_explode + 0.2, mw.world(V(0, 0.3, 0.1))], [E.s2_explode + 3.2, mw.world(V(-0.2, 0.0, 0.3))], [E.s2_explode + 5.0, mag], [S[3].start, mag],
      [E.s3_guide, mw.world(V(0.12, 0.2, -0.05))], [S[4].start, mw.world(V(-0.07, 0.15, 0))], [S[4].start + 3.8, mw.world(V(-0.07, 0.15, 0))],
      [S[5].start, plate], [E.s5_micro + 0.5, plate], [S[6].start, mw.partWorld('motor')], [E.s6_inside, plate], [S[7].start, mw.world(V(-0.07, 0.15, 0.2))],
      [E.s7_safety, mw.world(V(0.11, 0.15, 0.19))], [E.s7_close + 0.3, mw.world(V(0, 0.3, 0))], [S[8].start + 3.5, mw.world(V(0, 0.5, 0))], [S[8].start + 6.0, mwC],
      [S[8].end - 0.8, cam], [E.s9_beep, mwC], [E.s9_door + 0.3, mw.world(V(-0.07, 0.1, 0.0))], [E.s9_mitt - 0.5, mittProp.position.clone()],
      [E.s9_mitt + 0.2, plate], [E.s9_face - 0.1, plate], [E.s9_face + 0.3, cam],
    ];
    // segue alvos móveis (prato) quando aplicável
    let i = choose.length - 1; while (i > 0 && choose[i][0] > t) i--;
    const [t0, a] = choose[i], nx = choose[i + 1];
    let tgt = a.clone();
    if (t >= S[6].start + 0.5 && t < S[7].start) tgt = plate.clone();
    if (t >= E.s9_mitt + 0.2 && t < E.s9_face) tgt = plate.clone().add(V(0, 0.02, 0));
    if (t >= E.s9_face + 0.3) tgt = cam;
    const reaction = [[E.s2_explode + 3.0, E.s2_explode + 4.4], [E.s5_text + 0.9, S[5].end - 1.6], [S[7].start + 3.4, S[7].start + 5.6]];
    for (const [a, b] of reaction) if (t >= a && t < b) tgt = cam.clone().add(V(-0.3, -0.05, -0.15));
    if (nx) { const f = smoother((t - (nx[0] - 0.45)) / 0.45); if (f > 0) tgt.lerp(nx[1], f); }
    return tgt;
  }

  function talkNod(t) {
    const L = lipAt(t);
    return L ? 0.05 * L.open * Math.sin(t * 7) + 0.03 * Math.sin(t * 2.5) * (L.active ? 1 : 0) : 0;
  }

  // ação de braço: janela [a,b], parâmetros e alvo (função do tempo)
  function armActions(t, st, ms, fs) {
    const acts = { 1: [], [-1]: [] };
    const add = (side, a, b, p, fadeIn = 0.35, fadeOut = 0.35) => acts[side].push({ w: window01(t, a, b, fadeIn, fadeOut), p });
    const handle = mw.handleWorld();
    const pointAt = (side, target, reach = 0.5) => {
      const sh = ch.shoulderWorld(side); return sh.clone().add(target.clone().sub(sh).normalize().multiplyScalar(reach));
    };
    // cena 1: abre e fecha a porta com a mão esquerda (+1)
    add(1, E.s1_door_open - 0.55, E.s1_door_open + 0.85, { ik: 1, target: handle.clone().add(V(0.0, 0.0, 0.03)), pole: V(0.3, -1, -0.5), curl: 0.9, thumb: 0.8, wy: 0.0 }, 0.5, 0.35);
    add(1, E.s1_door_close - 0.5, E.s1_door_close + 0.5, { ik: 1, target: handle.clone().add(V(-0.02, 0, 0.04)), pole: V(0.3, -1, -0.5), curl: 0.2, thumb: 0.2 }, 0.4, 0.4);
    // cena 1: gesto curioso para a câmera quando o título aparece
    add(-1, E.s1_title - 0.2, E.s1_title + 1.6, { fx: -0.5, fz: 0.35, elbow: 1.6, curl: 0.4, point: 1, wx: 0.0 }, 0.4, 0.5);
    // cena 2: susto + apontar para as peças (mão esquerda)
    add(1, E.s2_explode + 0.1, E.s2_explode + 1.3, { fx: -0.35, fz: 0.45, elbow: 1.4, curl: 0.05, spread: 1, wx: -0.4 }, 0.25, 0.4);
    add(-1, E.s2_explode + 0.1, E.s2_explode + 1.3, { fx: -0.35, fz: 0.45, elbow: 1.4, curl: 0.05, spread: 1, wx: -0.4 }, 0.25, 0.4);
    add(1, E.s2_explode + 2.6, S[2].end - 0.1, { ik: 1, target: pointAt(1, pointSweep(t)), pole: V(0.4, -1, -0.6), point: 1, thumb: 0.6 }, 0.5, 0.4);
    // cena 3: aponta para o magnetron
    add(1, S[3].start + 0.6, S[3].start + 5.2, { ik: 1, target: pointAt(1, mw.partWorld('magnetron'), 0.47), pole: V(0.4, -1, -0.6), point: 1, thumb: 0.6 }, 0.5, 0.5);
    add(-1, S[3].start + 0.2, S[4].start, { fx: -0.2, fz: 0.2, elbow: 1.5, curl: 0.7, wx: 0.2, wz: 0.0 }, 0.6, 0.6);
    // cena 4: espia segurando-se (mão no queixo)
    add(-1, S[4].start + 0.2, S[5].start, { fx: -0.6, fz: 0.15, elbow: 2.3, curl: 0.7, thumb: 0.5, wx: 0.4 }, 0.6, 0.6);
    // cena 6: acompanha e aponta para o prato
    add(1, E.s6_inside + 0.2, S[7].start - 0.2, { ik: 1, target: pointAt(1, fs.pos, 0.47), pole: V(0.4, -1, -0.6), point: 1, thumb: 0.6 }, 0.5, 0.5);
    // cena 7: "descoberta" — dedo para cima
    add(-1, S[7].start + 3.4, S[7].start + 5.6, { fx: -0.25, fz: 0.25, elbow: 2.2, point: 1, thumb: 0.8, wx: 0.0, wy: 0.0 }, 0.35, 0.4);
    add(1, E.s7_open - 0.5, E.s7_close + 0.4, { ik: 1, target: mw.handleWorld().add(V(0.0, 0, 0.04)), pole: V(0.3, -1, -0.5), curl: 0.9, thumb: 0.8 }, 0.45, 0.35);
    // cena 8: mãos na cintura, satisfeito
    for (const s of [1, -1]) add(s, S[8].start + 1.0, S[8].end - 1.0, { fx: 0.2, fz: 0.75, elbow: 1.7, curl: 0.6, wx: 0.0, wz: s * 0.6 }, 0.6, 0.7);
    // cena 9: pega a luva (direita, -1), abre a porta (esquerda, +1), tira o prato
    add(1, E.s9_door - 0.5, E.s9_door + 0.9, { ik: 1, target: handle.clone().add(V(0, 0, 0.03)), pole: V(0.3, -1, -0.5), curl: 0.9, thumb: 0.8 }, 0.45, 0.4);
    add(-1, E.s9_mitt - 0.6, E.s9_mitt + 0.1, { ik: 1, target: mittProp.position.clone().add(V(0, 0.06, 0)), pole: V(-0.3, -1, -0.3), curl: 0.6 }, 0.45, 0.2);
    const rimL = fs.pos.clone().add(V(0.0, 0.03, 0.1)), under = fs.pos.clone().add(V(0.05, -0.035, 0.0));
    add(-1, E.s9_mitt + 0.1, S[10].end + 1, { ik: 1, target: under, pole: V(-0.2, -1, -0.4), curl: 0.35, thumb: 0.3, wx: 0.0, wz: 1.2, mitt: 1 }, 0.5, 0.1);
    add(1, E.s9_lift - 0.3, E.s9_smell + 0.1, { ik: 1, target: rimL, pole: V(0.3, -1, -0.4), curl: 0.75, thumb: 0.9 }, 0.4, 0.5);
    // cena 9/10: falando para a câmera — mão livre gesticula; depois aponta para baixo (comentários)
    add(1, E.s9_face + 0.3, E.s10_point - 0.1, { fx: -0.45, fz: 0.35, elbow: 1.5 + 0.25 * Math.sin(t * 3.1), curl: 0.15, spread: 0.6, wx: -0.3, wy: -0.4 }, 0.45, 0.4);
    add(1, E.s10_point, E.s10_point + 2.6, { fx: -0.55, fz: 0.25, elbow: 0.5, point: 1, thumb: 0.8, wx: 0.9, wy: 0.0 }, 0.35, 0.45);
    add(1, E.s10_point + 2.6, S[10].end + 1, { fx: -0.3, fz: 0.4, elbow: 1.4, curl: 1.3, thumb: 0.0, wx: -0.2, wy: -0.8, wz: 0.3 }, 0.45, 0.1);   // joinha
    // mistura das ações sobre o repouso
    for (const side of [1, -1]) {
      const a = { fx: 0.05, fz: 0.1, elbow: 0.25, curl: 0.3, thumb: 0.2, point: 0, spread: 0, wx: 0, wy: 0, wz: 0, ik: 0, mitt: 0 };
      for (const { w, p } of acts[side]) {
        if (w <= 0) continue;
        for (const k of Object.keys(p)) { if (k === 'target' || k === 'pole') continue; a[k] = lerp(a[k] ?? 0, p[k], w); }
        if (p.target) { a.target = p.target; a.pole = p.pole; a.ik = lerp(a.ik, p.ik ?? 1, w); }
        if (p.mitt) a.mitt = w > 0.5 ? 1 : 0;
      }
      if (t >= E.s9_mitt) a.mitt = side === -1 ? 1 : a.mitt;
      st.arms[side] = a;
    }
    function pointSweep(t) {
      const pts = [[E.s2_explode + 2.6, mw.partWorld('door', V(0.18, 0.15, 0.05))], [E.s2_explode + 3.9, mw.partWorld('housing', V(0, 0.29, 0))], [E.s2_explode + 5.2, mw.partWorld('magnetron')]];
      let i = 0; while (i < pts.length - 1 && t > pts[i + 1][0]) i++;
      if (i >= pts.length - 1) return pts[i][1];
      return pts[i][1].clone().lerp(pts[i + 1][1], smoother((t - pts[i][0]) / (pts[i + 1][0] - pts[i][0])));
    }
  }

  function lipAt(t) {
    if (!lip) return null;
    for (const L of lip.lines) {
      if (t >= L.start - 0.05 && t <= L.end + 0.1) {
        const f = Math.floor((t - L.start) * lip.fps);
        const v = L.frames[clamp(f, 0, L.frames.length - 1)] || [0, 0];
        return { open: t < L.start || t > L.end ? 0 : v[0], wide: v[1], active: true };
      }
    }
    return null;
  }

  function faceState(t, st) {
    const F = st.face;
    const K = (keys) => track(t, keys);
    F.smile = K([[0, 0.25], [1.6, 0.2], [E.s1_door_open + 0.9, 0.35], [E.s1_title - 0.3, 0.55], [E.s1_title + 1.5, 0.6], [S[2].start, 0.3], [E.s2_explode + 0.1, 0.0], [E.s2_explode + 3.0, 0.15], [E.s2_explode + 5.0, 0.45],
      [S[3].start + 1.5, 0.35], [S[4].start, 0.15], [S[4].start + 5.0, 0.25], [S[5].start, 0.3], [S[6].start, 0.4], [S[7].start + 3.3, 0.4], [S[7].start + 3.8, 0.85], [S[7].start + 5.8, 0.5],
      [S[8].start + 1.0, 0.75], [S[8].end, 0.7], [E.s9_beep, 0.6], [E.s9_beep + 0.5, 0.9], [E.s9_door + 0.6, 0.95], [E.s9_smell, 0.7], [E.s9_smell + 0.7, 1.0], [E.s9_face, 0.95], [S[10].end, 1.0]]);
    F.eyesWide = K([[0, 0.1], [E.s1_door_open + 0.6, 0.1], [E.s1_door_open + 1.0, 0.4], [E.s1_door_close, 0.2], [E.s2_explode, 0.1], [E.s2_explode + 0.4, 1.0], [E.s2_explode + 3.0, 0.8], [S[3].start, 0.55],
      [E.s3_on + 0.2, 0.85], [S[4].start, 0.7], [S[4].start + 4.6, 1.0], [S[5].start, 0.6], [S[6].start, 0.5], [S[7].start + 3.3, 0.5], [S[7].start + 3.7, 0.9], [S[8].start, 0.4], [E.s9_door + 0.5, 0.7], [E.s9_smell, 0.3], [S[10].start, 0.35]]);
    F.oh = K([[0, 0], [E.s2_explode + 0.15, 0], [E.s2_explode + 0.45, 0.85], [E.s2_explode + 1.8, 0.7], [E.s2_explode + 2.6, 0], [E.s3_on, 0], [E.s3_on + 0.4, 0.5], [E.s3_on + 1.6, 0],
      [S[4].start + 4.6, 0], [S[4].start + 5.0, 0.75], [S[4].start + 6.8, 0], [E.s5_text - 0.6, 0], [E.s5_text - 0.3, 0.6], [E.s5_text + 1.0, 0.0], [E.s9_door + 0.2, 0], [E.s9_door + 0.5, 0.45], [E.s9_door + 1.1, 0]]);
    F.browUp = K([[0, 0.2], [E.s1_door_open + 0.8, 0.6], [E.s1_title, 0.9], [E.s1_title + 1.4, 0.4], [E.s2_explode + 0.3, 1.0], [S[3].start, 0.6], [S[4].start + 4.6, 1.0], [S[5].start, 0.5], [S[7].start + 3.5, 1.0], [S[8].start, 0.3], [E.s9_beep + 0.4, 0.8], [E.s9_smell + 0.5, 0.9], [E.s9_face, 0.5]]);
    F.browIn = K([[0, 0], [E.s1_door_open + 0.8, 0.5], [E.s1_title + 1.4, 0.2], [E.s9_smell + 0.3, 0.2], [E.s9_smell + 0.7, 0.8], [E.s9_face, 0.2]]);
    F.closed = K([[0, 0], [E.s9_smell + 0.2, 0], [E.s9_smell + 0.5, 1], [E.s9_face - 0.6, 1], [E.s9_face - 0.3, 0]]);
    F.noBlink = F.closed;
    const L = lipAt(t);
    if (L) { F.talk = L.open; F.talkWide = L.wide; F.smile = F.smile * (1 - 0.5 * L.open); }
    // "hmmm" ao sentir o cheiro: boca fechada sorrindo; "mmm" suave
    const c10End = TL.voice.find((v) => v.id === 'c10').end;
    F.open = K([[0, 0], [E.s9_beep + 0.4, 0], [E.s9_beep + 0.6, 0.18], [E.s9_beep + 1.1, 0.0], [c10End + 0.2, 0], [c10End + 0.6, 0.14]]);
  }

  // ------------------------------------------------------------------ câmera
  // cada plano: [início, fim, de{p,l,fov}, para{p,l,fov}, ease]; entre planos = corte seco
  const cam = (p, l, fov = 38) => ({ p: V(...p), l: V(...l), fov });
  // câmera diante do rosto do personagem: distância, ângulo lateral (rad, + = para a esquerda dele), fov, altura extra
  const faceCam = (dist, ang, fov = 30, dy = 0) => ({ dyn: true, fov, get() {
    const h = ch.headWorld(); const yaw = ch.root.rotation.y + ang;
    return { p: h.clone().add(V(Math.sin(yaw) * dist, dy, Math.cos(yaw) * dist)), l: h.clone().add(V(0, -0.02, 0)) };
  } });
  const shots = [
    [0, 2.2, cam([-0.25, 1.55, 3.4], [0.25, 1.15, 0], 36), cam([-0.2, 1.48, 2.85], [0.2, 1.13, 0], 36)],
    [2.2, E.s1_title - 0.3, cam([-0.45, 1.36, 1.55], [0.1, 1.12, 0.12], 40), cam([-0.4, 1.33, 1.38], [0.08, 1.1, 0.1], 40)],
    [E.s1_title - 0.3, S[1].end - 1.1, cam([-0.25, 1.58, 2.45], [0.18, 1.52, 0.35], 38), cam([-0.22, 1.58, 2.3], [0.18, 1.52, 0.35], 38)],
    [S[1].end - 1.1, S[1].end, cam([-0.05, 1.12, 1.4], [-0.04, 1.06, 0.1], 40), cam([-0.05, 1.08, 0.45], [-0.05, 1.06, 0.0], 50), 'i'],
    // cena 2
    [S[2].start, E.s2_explode + 3.0, cam([-0.4, 1.5, 3.3], [0.15, 1.36, 0.15], 40), cam([-0.3, 1.52, 3.1], [0.15, 1.38, 0.15], 40)],
    [E.s2_explode + 3.0, E.s2_explode + 4.4, cam([0.12, 1.64, 1.78], [0.92, 1.52, 0.85], 30), cam([0.16, 1.64, 1.72], [0.92, 1.52, 0.85], 30)],
    [E.s2_explode + 4.4, S[2].end, cam([-0.05, 1.52, 2.5], [0.12, 1.4, 0.15], 40), cam([0.12, 1.52, 2.3], [0.18, 1.42, 0.15], 40)],
    // cena 3
    [S[3].start, E.s3_guide - 0.2, cam([0.35, 1.5, 0.95], [0.25, 1.33, 0.0], 36), cam([0.3, 1.46, 0.75], [0.24, 1.33, 0.0], 36)],
    [E.s3_guide - 0.2, S[3].end, cam([0.3, 1.5, 1.3], [0.05, 1.4, 0.0], 40), cam([0.25, 1.52, 1.4], [0.0, 1.4, 0.0], 40)],
    // cena 4
    [S[4].start, S[4].start + 4.4, cam([-0.16, 1.37, 1.6], [-0.17, 1.36, 0.05], 42), cam([-0.15, 1.38, 0.72], [-0.17, 1.36, 0.0], 52)],
    [S[4].start + 4.4, S[4].end, cam([-0.33, 1.3, -0.1], [0.42, 1.5, 0.95], 44), cam([-0.31, 1.31, -0.06], [0.42, 1.5, 0.95], 44)],
    // cena 5
    [S[5].start, E.s5_micro - 0.4, cam([-0.16, 1.45, 1.25], [-0.17, 1.33, 0.06], 40), cam([-0.16, 1.43, 0.95], [-0.17, 1.3, 0.06], 40)],
    [E.s5_micro - 0.4, E.s5_micro + 0.25, cam([-0.16, 1.42, 0.9], [-0.17, 1.22, 0.06], 40), cam([-0.17, 1.24, 0.12], [-0.17, 1.2, 0.06], 50), 'i'],
    [E.s5_micro + 0.25, E.s5_text + 0.9, cam([0, 0.1, 3.2], [0, 0, 0], 40, 1), cam([0.15, 0.05, 2.2], [0.1, 0, 0.6], 40, 1)],
    [E.s5_text + 0.9, S[5].end - 1.6, cam([-0.08, 1.64, 1.6], [0.68, 1.52, 0.72], 30), cam([-0.05, 1.64, 1.55], [0.68, 1.52, 0.72], 30)],
    [S[5].end - 1.6, S[5].end, cam([-0.05, 1.42, 0.7], [-0.17, 1.27, 0.06], 34), cam([-0.07, 1.4, 0.62], [-0.17, 1.27, 0.06], 34)],
    // cena 6
    [S[6].start, E.s6_inside, cam([-0.02, 1.06, 0.72], [-0.17, 1.17, 0.08], 34), cam([-0.05, 1.05, 0.62], [-0.17, 1.17, 0.08], 34)],
    [E.s6_inside, E.s6_text + 1.6, cam([-0.16, 1.62, 0.95], [-0.17, 1.27, 0.05], 42), cam([-0.12, 1.66, 0.9], [-0.17, 1.27, 0.05], 42)],
    [E.s6_text + 1.6, S[6].end, cam([-0.75, 1.55, 1.75], [0.2, 1.35, 0.3], 40), cam([-0.7, 1.55, 1.65], [0.2, 1.35, 0.3], 40)],
    // cena 7
    [S[7].start, S[7].start + 3.4, cam([-0.05, 1.42, 1.45], [-0.14, 1.36, 0.4], 36), cam([-0.08, 1.4, 1.2], [-0.15, 1.36, 0.4], 36)],
    [S[7].start + 3.4, S[7].start + 5.6, cam([-0.15, 1.64, 1.6], [0.6, 1.52, 0.72], 30), cam([-0.12, 1.64, 1.55], [0.6, 1.52, 0.72], 30)],
    [S[7].start + 5.6, E.s7_open - 0.9, cam([0.32, 2.05, 0.85], [0.13, 1.45, 0.3], 34), cam([0.3, 2.0, 0.8], [0.13, 1.45, 0.3], 34)],
    [E.s7_open - 0.9, S[7].end, cam([-0.2, 1.62, 1.7], [0.1, 1.38, 0.3], 40), cam([-0.15, 1.6, 1.6], [0.1, 1.38, 0.3], 40)],
    // cena 8
    [S[8].start, S[8].start + 4.2, cam([-0.5, 1.55, 2.4], [0.05, 1.4, 0.1], 40), cam([-0.4, 1.52, 2.3], [0.05, 1.38, 0.1], 40)],
    [S[8].start + 4.2, S[8].end, cam([-0.3, 1.5, 2.2], [0.1, 1.3, 0.1], 40), cam([0.0, 1.5, 2.75], [0.35, 1.3, 0.35], 38)],
    // cena 9
    [S[9].start, E.s9_mitt - 0.7, cam([0.0, 1.45, 2.05], [0.3, 1.3, 0.35], 38), cam([-0.05, 1.42, 1.85], [0.25, 1.28, 0.3], 38)],
    [E.s9_mitt - 0.7, E.s9_out + 0.3, cam([-0.2, 1.3, 1.25], [0.15, 1.1, 0.2], 40), cam([-0.18, 1.32, 1.18], [0.2, 1.12, 0.25], 40)],
    [E.s9_out + 0.3, E.s9_smell + 0.4, cam([0.2, 1.33, 1.0], [0.34, 1.22, 0.62], 34), cam([0.23, 1.34, 0.93], [0.34, 1.23, 0.62], 34)],
    [E.s9_smell + 0.4, E.s9_face, cam([0.02, 1.52, 1.75], [0.36, 1.42, 0.65], 30), cam([0.04, 1.52, 1.66], [0.36, 1.42, 0.65], 30)],
    [E.s9_face, S[9].end, cam([0.05, 1.5, 2.1], [0.4, 1.42, 0.55], 34), cam([0.06, 1.5, 1.95], [0.4, 1.42, 0.55], 34)],
    // cena 10
    [S[10].start, S[10].end + 1, cam([0.08, 1.5, 1.95], [0.4, 1.42, 0.55], 38), cam([0.06, 1.5, 2.25], [0.38, 1.4, 0.5], 38)],
  ];
  // quais planos são no mundo microscópico
  const microShot = (sh) => !sh[2].dyn && sh[2].p.y < 0.5 && sh[2].l.y < 0.5;

  function cameraAt(t) {
    let sh = shots[shots.length - 1];
    for (const s of shots) if (t >= s[0] && t < s[1]) { sh = s; break; }
    const k = (t - sh[0]) / (sh[1] - sh[0]);
    const f = sh[4] === 'i' ? Math.pow(clamp(k), 2.2) : smooth(clamp(k));
    const A = sh[2].dyn ? sh[2].get() : sh[2], B = sh[3].dyn ? sh[3].get() : sh[3];
    const p = A.p.clone().lerp(B.p, f), l = A.l.clone().lerp(B.l, f);
    const isMicro = microShot(sh);
    if (isMicro) { p.add(MICRO_ORIGIN); l.add(MICRO_ORIGIN); }
    // leve câmera na mão
    const n = 0.004;
    p.x += noise1(t * 0.8, 1) * n; p.y += noise1(t * 0.7, 2) * n;
    camera.position.copy(p); camera.lookAt(l); camera.fov = lerp(sh[2].fov, sh[3].fov, f); camera.updateProjectionMatrix();
    return { isMicro, cutIn: t - sh[0], cutOut: sh[1] - t };
  }

  // ------------------------------------------------------------------ atualização por quadro
  return function update(t) {
    const camInfo = cameraAt(t);
    const ms = mwState(t);
    ms.scale = mw.group.scale.x;
    const fs = foodState(t, ms);
    // luva na bancada até ser pega
    mittProp.visible = t < E.s9_mitt;
    const cs = charState(t, ms, fs);
    ch.apply(cs, t);
    // micro mundo
    if (camInfo.isMicro) {
      const lt = t - E.s5_micro;
      const field = ramp(t, E.s5_micro + 0.6, E.s5_micro + 1.4);
      const heatK = ramp(t, E.s5_heat - 1.6, E.s5_heat + 1.2);
      micro.update(lt, { field, heat: heatK, labels: window01(t, E.s5_micro + 0.5, E.s5_heat - 0.5, 0.4, 0.4), temp: lerp(20, 78, heatK) });
    } else micro.hide();
    // ondas
    mw.group.updateMatrixWorld(true);
    const on = running(t) ? 1 : 0;
    const vis = (a, b, fi = 0.3, fo = 0.3) => window01(t, a, b, fi, fo);
    const lab = t > S[3].start && t < S[8].start + 0.5;
    const doorOff = ramp(t, E.s7_open + 0.02, E.s7_open + 0.2);
    emit.forEach((w) => w.update(t, 0.02 + (t - E.s3_on) * 0.15, vis(E.s3_on, S[4].start, 0.2, 0.4)));
    guideWave.update(t, (t - E.s3_guide) * 0.18, lab ? on * (1 - doorOff) * (t > S[7].start ? 0.0 : 1) * ramp(t, E.s3_guide, E.s3_guide + 0.2) : 0);
    rays.forEach((w, i) => {
      const t0 = E.s4_reflect - 1.6 + i * 0.25;
      const head = (t - t0) * 0.25;
      const op = lab ? on * (1 - doorOff) * ramp(t, t0, t0 + 0.2) * (t > S[5].start ? 0.55 : 1) * (t > S[7].start + 3.4 ? 0.0 : 1) * (t > S[6].start && t < E.s6_inside ? 0 : 1) : 0;
      w.update(t, head, op * (t < S[4].start - 0.3 ? 0 : 1));
    });
    const dop = lab ? on * (1 - doorOff) * vis(S[7].start + 0.8, S[7].start + 5.6, 0.4, 0.3) : 0;
    doorRay.update(t, (t - S[7].start - 0.8) * 0.25, dop); doorRay2.update(t, (t - S[7].start - 1.2) * 0.25, dop);
    heat.set(lab ? on * (1 - doorOff) * Math.max(vis(E.s4_reflect + 1.0, S[5].start + 1.0, 0.8, 0.6), vis(E.s6_inside + 0.2, S[7].start, 0.6, 0.4)) * 0.9 : 0, t);
    lrMat.opacity = 0.55 * vis(S[7].start + 2.0, S[7].start + 3.6, 0.4, 0.4);
    // rótulos
    labelsUpdate(t);
    // títulos 3D
    overlay.updateTitle('t1', t, E.s1_title, S[1].end - 0.3);
    overlay.updateTitle('t3', t, E.s3_text, E.s3_guide - 0.3);
    overlay.updateTitle('t5', t, E.s5_text, S[5].end - 0.15);
    overlay.updateTitle('t6', t, E.s6_text, S[6].end - 0.1);
    overlay.updateTitle('t10', t, E.s10_text, TL.duration + 1, { spin: 0.1 });
    return camInfo;
  };

  function labelsUpdate(t) {
    const P = (name, local) => mw.partWorld(name, local);
    const a0 = E.s2_explode + 1.9, show = (i, end = S[2].end - 0.9) => window01(t, a0 + i * 0.32, end, 0.3, 0.35);
    const G = mw.group.position, at = (x, y, z) => G.clone().add(V(x, y, z));
    const sc = 1.0;
    L.cavity.update(P('cavity', V(-0.2, 0.25, -0.1)), at(-0.1, 0.68, 0.3), show(0), sc);
    L.plate.update(P('plate', V(-0.08, 0.012, 0.0)), at(-0.1, 0.5, 0.45), show(1), sc);
    L.door.update(P('door', V(0.18, 0.12, 0.05)), at(-0.1, 0.02, 0.62), show(2), sc);
    L.motor.update(P('motor'), at(0.05, -0.16, 0.55), show(3), sc);
    L.panel.update(P('panel', V(0.18, 0.08, 0.2)), at(0.55, 0.0, 0.5), show(4), sc);
    L.waveguide.update(P('waveguide', V(0.12, 0.2, -0.05)), at(0.55, 0.33, 0.4), show(5), sc);
    L.magnetron.update(P('magnetron'), at(0.55, 0.62, 0.35), Math.max(show(6, S[2].end + 0.1), 0), sc * (1 + 0.2 * window01(t, S[2].end - 1.6, S[2].end, 0.3, 0.3)));
    // cena 3: detalhes do magnetron
    const mag = mw.parts.magnetron.obj; mag.updateMatrixWorld(true);
    const antW = mw.magCore.localToWorld(V(0, 0.07, 0));
    L.antenna.update(antW, antW.clone().add(V(-0.04, 0.09, 0.08)), window01(t, S[3].start + 2.5, E.s3_guide - 0.3, 0.3, 0.3), 0.9);
    const coreW = mw.magCore.localToWorld(V(0, 0.0, 0));
    L.electrons.update(coreW, coreW.clone().add(V(0.02, -0.11, 0.1)), window01(t, S[3].start + 1.6, E.s3_guide - 0.3, 0.3, 0.3), 0.9);
    // cena 7: tela da porta e trava
    const doorW = mw.world(V(-0.12, 0.2, CAV.z1 + 0.045));
    L.holes.update(doorW, doorW.clone().add(V(0.06, 0.09, 0.1)), window01(t, S[7].start + 0.7, S[7].start + 3.4, 0.3, 0.3), 0.9);
    L.wave.update(mw.world(V(-0.1, 0.12, 0.0)), mw.world(V(-0.1, 0.12, 0.0)).add(V(0.06, -0.14, 0.3)), window01(t, S[7].start + 1.2, S[7].start + 3.4, 0.3, 0.3), 0.9);
    L.light.update(mw.world(V(-0.1, 0.13, CAV.z1 + 0.12)), mw.world(V(-0.1, 0.13, CAV.z1 + 0.12)).add(V(0.02, 0.24, 0.05)), window01(t, S[7].start + 2.0, S[7].start + 3.4, 0.3, 0.3), 0.9);
    const sw = mw.switches[1]; sw.updateMatrixWorld(true); const swW = sw.getWorldPosition(V(0, 0, 0));
    L.latch.update(swW, swW.clone().add(V(0.2, 0.15, 0.05)), window01(t, S[7].start + 5.8, E.s7_open + 0.1, 0.3, 0.2), 1.0);
    L.off.update(swW, swW.clone().add(V(0.22, 0.12, 0.06)), window01(t, E.s7_open + 0.15, E.s7_close - 0.1, 0.2, 0.3), 1.0);
  }
}
