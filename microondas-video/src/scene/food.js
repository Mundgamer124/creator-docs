// Prato de comida (arroz, frango, brócolis e cenoura) e vapor realista por partículas.
import * as THREE from 'three';
import { rng } from '../lib/anim.js';
import { softDot } from '../lib/textures.js';

export function buildFood() {
  const g = new THREE.Group(); g.name = 'comida';
  const R = rng(42);
  const plateM = new THREE.MeshPhysicalMaterial({ color: 0xfbfaf6, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0x2c6e9b, roughness: 0.3 });
  const prof = [[0, 0.0], [0.06, 0.0], [0.064, 0.006], [0.07, 0.012], [0.098, 0.022], [0.102, 0.026], [0.098, 0.027], [0.068, 0.016], [0.0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y));
  const plate = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), plateM); g.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.0018, 8, 64), rimM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.0262; g.add(rim);
  const food = new THREE.Group(); g.add(food);
  const hot = []; // materiais que ganham brilho quente
  // arroz: monte com grãos
  const riceM = new THREE.MeshPhysicalMaterial({ color: 0xfaf6ea, roughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color(0xffffff) });
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), riceM); mound.scale.set(1, 0.6, 0.9); mound.position.set(-0.025, 0.014, -0.012); food.add(mound);
  const grainG = new THREE.CapsuleGeometry(0.0022, 0.005, 3, 6);
  const grains = new THREE.InstancedMesh(grainG, riceM, 260); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 260; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.044, h = Math.sqrt(Math.max(0, 1 - (r / 0.046) ** 2)) * 0.027;
    e.set(R() * 3, R() * 3, R() * 3); q.setFromEuler(e);
    m.compose(new THREE.Vector3(-0.025 + Math.cos(a) * r, 0.014 + h, -0.012 + Math.sin(a) * r * 0.9), q, new THREE.Vector3(1, 1, 1)); grains.setMatrixAt(i, m);
  }
  food.add(grains); hot.push(riceM);
  // frango grelhado
  const chickM = new THREE.MeshPhysicalMaterial({ color: 0xb9682b, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const cg = new THREE.SphereGeometry(0.032, 32, 20); const p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.08 * Math.sin(x * 160) * Math.sin(z * 140) + 0.05 * Math.sin(y * 200); p.setXYZ(i, x * n, y * n, z * n); }
  cg.computeVertexNormals();
  const chick = new THREE.Mesh(cg, chickM); chick.scale.set(1.25, 0.55, 0.85); chick.position.set(0.035, 0.026, 0.018); chick.rotation.y = 0.5; food.add(chick); hot.push(chickM);
  const grillM = new THREE.MeshStandardMaterial({ color: 0x4a2410, roughness: 0.6 });
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.002, 0.004), grillM); s.position.set(0.035 + (i - 1.5) * 0.012, 0.0435, 0.018 + (i - 1.5) * 0.004); s.rotation.y = 0.5 + 0.7; food.add(s); }
  // brócolis
  const brocM = new THREE.MeshStandardMaterial({ color: 0x3f8f2f, roughness: 0.7 }); const stemM = new THREE.MeshStandardMaterial({ color: 0x9bc46a, roughness: 0.6 });
  for (const [x, z] of [[0.0, 0.055], [0.028, 0.06], [-0.06, 0.035]]) {
    const b = new THREE.Group(); b.position.set(x, 0.016, z);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.02, 10), stemM); st.position.y = 0.008; b.add(st);
    for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 8), brocM); f.position.set((R() - 0.5) * 0.016, 0.02 + R() * 0.006, (R() - 0.5) * 0.016); b.add(f); }
    b.rotation.set((R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5); food.add(b);
  }
  // cenoura
  const carM = new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.45 });
  for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 20), carM); c.position.set(0.05 + (R() - 0.5) * 0.03, 0.018, -0.045 + (R() - 0.5) * 0.03); c.rotation.set((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6); food.add(c); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const steam = new Steam(); steam.points.position.y = 0.03; g.add(steam.points);
  return { group: g, hot, steam, setHeat(h) { for (const mm of hot) { mm.emissive = mm.emissive || new THREE.Color(); mm.emissive.setRGB(0.35 * h, 0.09 * h, 0.0); } } };
}

/** Vapor: partículas cujo estado é função pura do tempo (determinístico). */
export class Steam {
  constructor(n = 220) {
    const R = rng(9), seed = new Float32Array(n * 4);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.07; pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); seed.set([R(), R(), R(), R()], i * 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 1);
    this.uniforms = { uTime: { value: 0 }, uAmount: { value: 0 }, uTex: { value: softDot() }, uScale: { value: 1 }, uWind: { value: new THREE.Vector3() } };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 seed; uniform float uTime; uniform float uAmount; uniform float uScale; uniform vec3 uWind;
        varying float vA; varying float vRot;
        void main(){
          float life = 1.6 + seed.x * 1.2;
          float age = mod(uTime + seed.y * 10.0, life);
          float k = age / life;
          vec3 p = position;
          float h = age * (0.09 + seed.z * 0.06);
          p.y += h * uScale;
          float sw = 0.012 + 0.03 * k;
          p.x += (sin(age * 2.3 + seed.w * 6.28) * sw + uWind.x * h) * uScale;
          p.z += (cos(age * 1.9 + seed.x * 6.28) * sw + uWind.z * h) * uScale;
          p.x *= 1.0 - 0.35 * k; p.z *= 1.0 - 0.35 * k;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = (0.03 + 0.09 * k) * uScale;
          gl_PointSize = size * projectionMatrix[1][1] * 960.0 / -mv.z;
          vA = smoothstep(0.0, 0.18, k) * (1.0 - smoothstep(0.45, 1.0, k)) * uAmount * (0.35 + 0.65 * seed.z);
          vRot = seed.w * 6.28 + age * 0.6;
        }`,
      fragmentShader: `
        uniform sampler2D uTex; varying float vA; varying float vRot;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float s = sin(vRot), co = cos(vRot); c = mat2(co,-s,s,co) * c; c.x *= 1.0 + 0.4*sin(vRot*3.0);
          float a = texture2D(uTex, c + 0.5).a; a *= smoothstep(0.5, 0.2, length(c));
          gl_FragColor = vec4(vec3(0.97,0.97,0.98), a * vA * 0.32);
        }`,
    }));
    this.points.renderOrder = 10;
  }
  set(t, amount, scale = 1) { this.uniforms.uTime.value = t; this.uniforms.uAmount.value = amount; this.uniforms.uScale.value = scale; this.points.visible = amount > 0.001; }
}
