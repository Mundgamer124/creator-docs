// Mundo microscópico: moléculas de água (polares) num campo elétrico alternado.
// Os dipolos tentam se alinhar ao campo que inverte de sentido; a agitação e as colisões
// convertem a energia da onda em calor (aquecimento dielétrico).
import * as THREE from 'three';
import { rng, clamp, lerp } from '../lib/anim.js';
import { arrow3D } from './effects.js';
import { labelTexture } from '../lib/textures.js';

export const MICRO_ORIGIN = new THREE.Vector3(0, -60, 0);

export function buildMicro(scene) {
  const g = new THREE.Group(); g.position.copy(MICRO_ORIGIN); scene.add(g);
  // fundo em degradê (esfera invertida)
  const bgU = { uHeat: { value: 0 } };
  const bg = new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), new THREE.ShaderMaterial({
    uniforms: bgU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uHeat; varying vec3 vP;
      void main(){ float y = vP.y*0.5+0.5;
        vec3 cool = mix(vec3(0.01,0.03,0.09), vec3(0.03,0.16,0.3), y);
        vec3 warm = mix(vec3(0.12,0.02,0.01), vec3(0.45,0.16,0.04), y);
        vec3 c = mix(cool, warm, uHeat);
        float spots = pow(max(0.0, sin(vP.x*23.0)*sin(vP.y*19.0)*sin(vP.z*17.0)), 8.0);
        gl_FragColor = vec4(c + spots*vec3(0.15,0.3,0.4)*(1.0-uHeat), 1.); }`,
  }));
  bg.renderOrder = -10; g.add(bg);
  const key = new THREE.PointLight(0xffffff, 6, 8, 1.2); key.position.set(-1.2, 1.5, 2.5); g.add(key);
  // moléculas de água (InstancedMesh: O e H)
  const N = 46, R = rng(5);
  const oMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1 });
  const hMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1 });
  const O = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 32, 20), oMat, N);
  const Hm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 24, 16), hMat, N * 2);
  g.add(O, Hm);
  const mol = [];
  for (let i = 0; i < N; i++) {
    const p = i === 0 ? new THREE.Vector3(0.12, -0.05, 1.25) : new THREE.Vector3((R() - 0.5) * 4.2, (R() - 0.5) * 6.0, -R() * 3.5 + 0.6);
    mol.push({ p, axis: new THREE.Vector3(R() - 0.5, 0, R() - 0.5).normalize(), base: R() * Math.PI * 2, lag: 0.2 + R() * 0.5, seed: R() * 100, spin: R() * Math.PI * 2 });
  }
  // setas do campo elétrico
  const arrows = [];
  for (let i = 0; i < 5; i++) {
    const a = arrow3D(0.9, 0.025, 0x7fdcff); a.position.set(-1.6 + i * 0.8, 0, -2.2); g.add(a); arrows.push(a);
  }
  const fieldLabel = sprite('Campo elétrico alternado', 0.13, '#7fdcff'); fieldLabel.position.set(0.1, 0.62, 0.2); g.add(fieldLabel);
  const slowLabel = sprite('Câmera lenta: o campo inverte 2,45 bilhões de vezes por segundo', 0.075, '#fbbf24', 44); slowLabel.position.set(0.1, -0.5, 0.4); g.add(slowLabel);
  const molLabel = sprite('Molécula de água (polar)', 0.09, '#ffffff', 52); g.add(molLabel);
  const dMinus = sprite('δ−', 0.07, '#ff6b6b', 64); const dPlus = sprite('δ+', 0.07, '#9be7ff', 64); g.add(dMinus, dPlus);
  // termômetro
  const thermo = new THREE.Group(); thermo.position.set(0.42, 0.05, 1.0); thermo.scale.setScalar(0.45); g.add(thermo);
  const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.9, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05, clearcoat: 1, depthWrite: false })); thermo.add(glass);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x7a0a05, roughness: 0.3 })); bulb.position.y = -0.5; thermo.add(bulb);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 16), bulb.material); thermo.add(liquid);
  for (let i = 0; i < 6; i++) { const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), new THREE.MeshBasicMaterial({ color: 0xffffff })); tick.position.set(-0.08, -0.35 + i * 0.15, 0.03); thermo.add(tick); }
  const tLabelCanvas = document.createElement('canvas'); tLabelCanvas.width = 256; tLabelCanvas.height = 128;
  const tTex = new THREE.CanvasTexture(tLabelCanvas); tTex.colorSpace = THREE.SRGBColorSpace;
  const tSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tTex, depthWrite: false, toneMapped: false })); tSprite.scale.set(0.36, 0.18, 1); tSprite.position.set(0, 0.62, 0); thermo.add(tSprite);
  let lastT = -1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const colO = new THREE.Color(), colH = new THREE.Color();
  const HOFF = [new THREE.Vector3(Math.sin(0.912), Math.cos(0.912), 0).multiplyScalar(0.135), new THREE.Vector3(-Math.sin(0.912), Math.cos(0.912), 0).multiplyScalar(0.135)];

  return {
    group: g,
    /** t: tempo local; field: 0..1 (campo ligado); heat: 0..1; labels: 0..1 */
    update(t, { field = 0, heat = 0, labels = 0, temp = 20 }) {
      g.visible = true;
      bgU.uHeat.value = heat * 0.8;
      const w = 2 * Math.PI * 0.75, E = Math.sin(w * t);           // campo (câmera lenta)
      arrows.forEach((a, i) => { const s = E * field; a.scale.set(1, Math.abs(s) < 0.02 ? 0.02 : Math.abs(s), 1); a.rotation.z = s >= 0 ? 0 : Math.PI; a.position.y = s >= 0 ? -0.45 * Math.abs(s) : 0.45 * Math.abs(s); a.userData.mat.opacity = 0.25 + 0.55 * field; a.visible = field > 0.01; });
      fieldLabel.material.opacity = field * (1 - heat * 0.6); slowLabel.material.opacity = field * clamp(1 - heat * 1.5);
      for (let i = 0; i < N; i++) {
        const m = mol[i];
        const align = field * (i === 0 ? 0.92 : 0.78);
        // ângulo do dipolo: tenta seguir o campo (com atraso) + agitação térmica
        const target = (Math.PI / 2) * (1 - Math.sin(w * t - m.lag));
        const jit = heat * 0.9 * Math.sin(t * (9 + (i % 5)) + m.seed) + 0.15 * Math.sin(t * 1.7 + m.seed);
        const ang = lerp(m.base + t * 0.3, target, align) + jit;
        const pos = m.p.clone();
        const amp = 0.02 + heat * 0.09;
        pos.x += Math.sin(t * (7 + (i % 3)) + m.seed) * amp; pos.y += Math.sin(t * (8.3 + (i % 4)) + m.seed * 2) * amp + Math.sin(t * 0.5 + m.seed) * 0.05; pos.z += Math.cos(t * (6.1 + (i % 5)) + m.seed) * amp;
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang);                 // dipolo no plano vertical
        q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.spin + (i === 0 ? 0.0 : t * 0.2)); q.premultiply(q2);
        // H para o lado positivo (+Y local = sentido do dipolo)
        m4.compose(pos, q, one); O.setMatrixAt(i, m4);
        for (let k = 0; k < 2; k++) { const hp = HOFF[k].clone().applyQuaternion(q).add(pos); m4.compose(hp, q, one); Hm.setMatrixAt(i * 2 + k, m4); }
        colO.setRGB(0.9, 0.16, 0.14).lerp(new THREE.Color(1.0, 0.45, 0.1), heat * 0.8); O.setColorAt(i, colO);
        colH.setRGB(0.95, 0.96, 1.0).lerp(new THREE.Color(1.0, 0.82, 0.6), heat * 0.7); Hm.setColorAt(i * 2, colH); Hm.setColorAt(i * 2 + 1, colH);
        if (i === 0) {
          molLabel.position.copy(pos).add(new THREE.Vector3(0, 0.25, 0)); molLabel.material.opacity = labels;
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
          dMinus.position.copy(pos).addScaledVector(up, -0.2).add(new THREE.Vector3(0, 0, 0.12)); dPlus.position.copy(pos).addScaledVector(up, 0.27).add(new THREE.Vector3(0, 0, 0.12));
          dMinus.material.opacity = dPlus.material.opacity = labels;
        }
      }
      O.instanceMatrix.needsUpdate = Hm.instanceMatrix.needsUpdate = true; O.instanceColor.needsUpdate = Hm.instanceColor.needsUpdate = true;
      oMat.emissive.setRGB(0.25 * heat, 0.06 * heat, 0); hMat.emissive.setRGB(0.15 * heat, 0.05 * heat, 0);
      // termômetro
      const level = clamp((temp - 10) / 90);
      liquid.scale.y = 0.05 + level * 0.85; liquid.position.y = -0.47 + liquid.scale.y / 2;
      const T = Math.round(temp);
      if (T !== lastT) {
        lastT = T; const c = tLabelCanvas.getContext('2d'); c.clearRect(0, 0, 256, 128);
        c.font = '900 88px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = '#000'; c.strokeText(`${T}°C`, 128, 66);
        c.fillStyle = T > 50 ? '#ffb347' : '#ffffff'; c.fillText(`${T}°C`, 128, 66); tTex.needsUpdate = true;
      }
    },
    hide() { g.visible = false; },
  };
}

function sprite(text, height, accent, size = 60) {
  const { tex, aspect } = labelTexture(text, { accent, size });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  s.scale.set(height * aspect, height, 1); s.renderOrder = 50; return s;
}
