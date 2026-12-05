// Personagem 3D estilizado ("Léo"): esqueleto hierárquico, IK de braços, mãos com dedos,
// olhos com íris/pálpebras, sobrancelhas, boca dinâmica (expressões + sincronização labial).
// Frente do personagem = +Z local. Unidades em metros.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp } from '../lib/anim.js';
import { quilted } from '../lib/textures.js';

const SKIN = new THREE.MeshPhysicalMaterial({ color: 0xf2b58e, roughness: 0.5, metalness: 0, sheen: 0.4, sheenColor: new THREE.Color(0xff9a7a), sheenRoughness: 0.5 });
const HAIR = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.48, metalness: 0.05 });
const HOODIE = new THREE.MeshStandardMaterial({ color: 0xf0a030, roughness: 0.82 });
const HOODIE_DARK = new THREE.MeshStandardMaterial({ color: 0xc97f1c, roughness: 0.85 });
const TEE = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.85 });
const JEANS = new THREE.MeshStandardMaterial({ color: 0x2f4a73, roughness: 0.8 });
const SHOE = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.6 });
const SOLE = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.7 });
const SHOE_ACCENT = new THREE.MeshStandardMaterial({ color: 0x1f8a8a, roughness: 0.6 });
const EYE_WHITE = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
const BROW = new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.7 });
const MOUTH_IN = new THREE.MeshStandardMaterial({ color: 0x4a1218, roughness: 0.7, side: THREE.DoubleSide });
const LIP = new THREE.MeshStandardMaterial({ color: 0xc8766a, roughness: 0.5, side: THREE.DoubleSide });
const TEETH = new THREE.MeshStandardMaterial({ color: 0xfbfaf5, roughness: 0.3, side: THREE.DoubleSide });
const TONGUE = new THREE.MeshStandardMaterial({ color: 0xd9646a, roughness: 0.5, side: THREE.DoubleSide });
const BLUSH = new THREE.MeshBasicMaterial({ color: 0xff7f7f, transparent: true, opacity: 0.0, depthWrite: false });
const MITT = new THREE.MeshStandardMaterial({ map: quilted('#c62828'), roughness: 0.9 });

function irisTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  // eixo vertical da textura = do centro (topo) para a borda da íris (base)
  g.fillStyle = '#050505'; g.fillRect(0, 0, 64, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0.0, '#050505'); grd.addColorStop(0.36, '#050505'); grd.addColorStop(0.4, '#3a2210');
  grd.addColorStop(0.6, '#7a4a20'); grd.addColorStop(0.82, '#9a6a35'); grd.addColorStop(0.92, '#4a2a12'); grd.addColorStop(1, '#1a0e06');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 64; i += 3) { g.fillStyle = `rgba(${200 + (i % 7) * 5},${150},${80},0.12)`; g.fillRect(i, 100, 1, 130); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const IRIS = new THREE.MeshPhysicalMaterial({ map: irisTexture(), roughness: 0.1, clearcoat: 1 });

const HEAD = { a: 0.122, b: 0.138, c: 0.124, cy: 0.13 };      // semi-eixos do crânio e altura do centro
const chinK = (y) => 1 - 0.22 * clamp(-y / HEAD.b) ** 1.4;     // estreitamento do queixo
function headSurfZ(x, y) {
  const k = chinK(y); const q = 1 - (x / (HEAD.a * k)) ** 2 - (y / HEAD.b) ** 2;
  return HEAD.c * Math.sqrt(Math.max(0, q));
}
const cap = (r, len, mat, seg = 16) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, seg), mat);
function taper(r0, r1, len, mat, seg = 24) {
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg), mat); cyl.position.y = -len / 2; g.add(cyl);
  const s0 = new THREE.Mesh(new THREE.SphereGeometry(r0, seg, 12), mat); g.add(s0);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(r1, seg, 12), mat); s1.position.y = -len; g.add(s1);
  return g;
}
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export class Character {
  constructor() {
    this.root = new THREE.Group(); this.root.name = 'personagem';
    this.hips = new THREE.Group(); this.hips.position.y = 0.93; this.root.add(this.hips);
    this._legs(); this._torso(); this._head(); this._arms();
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    [this.mouthIn, this.mouthLip, this.teeth, this.tongue, ...this.blush].forEach((m) => { m.castShadow = false; });
    this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this.fkRest = {};
  }

  // ------------------------------------------------------------------ construção
  _legs() {
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 16), JEANS);
    pelvis.scale.set(1, 0.62, 0.72); pelvis.position.y = 0.0; this.hips.add(pelvis);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.025, 32), new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.6 }));
    belt.scale.z = 0.72; belt.position.y = 0.06;
    this.legs = {};
    for (const side of [1, -1]) {
      const thigh = new THREE.Group(); thigh.position.set(0.085 * side, -0.02, 0); this.hips.add(thigh);
      thigh.add(taper(0.078, 0.058, 0.43, JEANS));
      const knee = new THREE.Group(); knee.position.y = -0.43; thigh.add(knee);
      knee.add(taper(0.058, 0.05, 0.41, JEANS));
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 24), JEANS); cuff.position.y = -0.4; knee.add(cuff);
      const ankle = new THREE.Group(); ankle.position.y = -0.43; knee.add(ankle);
      const shoe = new THREE.Group(); ankle.add(shoe);
      const upper = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.075, 0.25, 4, 0.035), SHOE); upper.position.set(0, -0.012, 0.045); shoe.add(upper);
      const sole = new THREE.Mesh(new RoundedBoxGeometry(0.106, 0.022, 0.262, 3, 0.01), SOLE); sole.position.set(0, -0.05, 0.045); shoe.add(sole);
      const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.104, 0.018, 0.1, 2, 0.008), SHOE_ACCENT); stripe.position.set(0, -0.005, 0.03); shoe.add(stripe);
      this.legs[side] = { thigh, knee, ankle };
    }
  }

  _torso() {
    this.spine = new THREE.Group(); this.spine.position.y = 0.05; this.hips.add(this.spine);
    const prof = [[0.0, -0.06], [0.15, -0.06], [0.158, 0.0], [0.15, 0.1], [0.158, 0.2], [0.172, 0.3], [0.17, 0.37], [0.14, 0.415], [0.075, 0.44], [0.0, 0.445]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), HOODIE); body.scale.z = 0.66; this.spine.add(body);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.016, 10, 40), HOODIE_DARK); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.66; hem.position.y = -0.05; this.spine.add(hem);
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.1, 0.03, 3, 0.012), HOODIE_DARK); pocket.position.set(0, 0.07, 0.093); pocket.rotation.x = -0.05; this.spine.add(pocket);
    this.chest = new THREE.Group(); this.chest.position.y = 0.3; this.spine.add(this.chest);
    // gola / capuz e cordões
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.035, 12, 32), HOODIE_DARK); hood.rotation.x = Math.PI / 2 - 0.25; hood.position.set(0, 0.135, -0.025); hood.scale.set(1.05, 1, 0.9); this.chest.add(hood);
    const teeV = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), TEE); teeV.position.set(0, 0.125, 0.075); teeV.rotation.x = -0.3; this.chest.add(teeV);
    for (const s of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 8), TEE); cord.position.set(0.035 * s, 0.06, 0.105); cord.rotation.x = -0.12; this.chest.add(cord);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 8), SOLE); tip.position.set(0.035 * s, 0.0, 0.112); this.chest.add(tip);
    }
    this.neck = new THREE.Group(); this.neck.position.y = 0.125; this.chest.add(this.neck);
    const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.1, 20), SKIN); neckM.position.y = 0.04; this.neck.add(neckM);
  }

  _head() {
    this.head = new THREE.Group(); this.head.position.y = 0.05; this.head.scale.setScalar(1.2); this.neck.add(this.head);
    const H = this.head;
    // crânio com queixo mais estreito
    const g = new THREE.SphereGeometry(1, 64, 48); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) * HEAD.b, k = chinK(y);
      p.setXYZ(i, p.getX(i) * HEAD.a * k, y, p.getZ(i) * HEAD.c * (y < 0 ? 1 - 0.08 * clamp(-y / HEAD.b) : 1));
    }
    g.computeVertexNormals();
    const skull = new THREE.Mesh(g, SKIN); skull.position.y = HEAD.cy; H.add(skull);
    this.face = new THREE.Group(); this.face.position.y = HEAD.cy; H.add(this.face);
    const F = this.face;
    // orelhas
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), SKIN); ear.scale.set(0.45, 1, 0.75); ear.position.set(0.118 * s, -0.005, -0.01); F.add(ear);
    }
    // nariz
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 24, 16), SKIN); nose.scale.set(0.95, 0.85, 1.05); nose.position.set(0, -0.022, headSurfZ(0, -0.022) - 0.004); F.add(nose);
    // olhos
    this.eyes = []; const R = 0.03;
    for (const s of [-1, 1]) {
      const ex = 0.047 * s, ey = 0.012, ez = headSurfZ(ex, ey) - 0.016;
      const eye = new THREE.Group(); eye.position.set(ex, ey, ez); F.add(eye);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), EYE_WHITE); eye.add(ball);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 32, 12, 0, Math.PI * 2, 0, 0.62), IRIS); iris.rotation.x = Math.PI / 2; eye.add(iris);
      // brilhos (fixos em relação à cabeça)
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      hl.position.set(ex - 0.008, ey + 0.009, ez + R * 0.93); F.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 10, 6), hl.material); hl2.position.set(ex + 0.007, ey - 0.006, ez + R * 0.97); F.add(hl2);
      // pálpebras
      const lidU = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), SKIN); lidU.position.copy(eye.position); F.add(lidU);
      const lidL = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), SKIN); lidL.position.copy(eye.position); F.add(lidL);
      const lash = new THREE.Mesh(new THREE.TorusGeometry(R * 1.07, 0.0016, 6, 32, Math.PI), BROW); lidU.add(lash); lash.rotation.x = Math.PI / 2;
      // sobrancelha
      const curve = new THREE.QuadraticBezierCurve3(v3(-0.022, -0.002, 0), v3(0, 0.007, 0.004), v3(0.022, -0.003, -0.002));
      const brow = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0045, 8), BROW); brow.scale.set(1, 1, 1);
      const browG = new THREE.Group(); browG.position.set(ex, ey + 0.047, headSurfZ(ex, ey + 0.047) + 0.002); browG.add(brow); F.add(browG);
      this.eyes.push({ s, eye, lidU, lidL, browG, base: eye.position.clone() });
    }
    // bochechas (rubor)
    this.blush = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.02, 24), BLUSH.clone()); const bx = 0.072 * s, by = -0.03;
      b.position.set(bx, by, headSurfZ(bx, by) + 0.0015); b.lookAt(b.position.clone().add(v3(bx * 2.5, 0.0, 1))); F.add(b); this.blush.push(b);
    }
    // boca (geometria refeita a cada quadro)
    this.mouthY = -0.064;
    this.mouthLip = new THREE.Mesh(new THREE.BufferGeometry(), LIP); this.mouthIn = new THREE.Mesh(new THREE.BufferGeometry(), MOUTH_IN);
    this.teeth = new THREE.Mesh(new THREE.BufferGeometry(), TEETH); this.tongue = new THREE.Mesh(new THREE.BufferGeometry(), TONGUE);
    [this.mouthLip, this.mouthIn, this.teeth, this.tongue].forEach((m) => F.add(m));
    this._hair();
  }

  _hair() {
    const F = this.face;
    // calota: esfera um pouco maior que o crânio, com a parte abaixo da linha do cabelo escondida para dentro
    const g = new THREE.SphereGeometry(1, 120, 80); const p = g.attributes.position;
    const hairline = (x, y, z) => {
      const phi = Math.atan2(x, z);                         // 0 = frente
      const f = Math.abs(phi) / Math.PI;                     // 0 frente … 1 nuca
      let line = f < 0.5 ? lerp(0.075, 0.02, (f / 0.5) ** 0.6) : lerp(0.02, -0.085, (f - 0.5) / 0.5);
      if (f > 0.36 && f < 0.56) line += 0.03 * Math.sin(((f - 0.36) / 0.2) * Math.PI);   // contorno da orelha
      return line;
    };
    const A = HEAD.a * 1.07, B = HEAD.b * 1.055, C = HEAD.c * 1.065;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) * A, y = p.getY(i) * B + 0.006, z = p.getZ(i) * C;
      const phi = Math.atan2(x, z);
      const line = hairline(x, y, z);
      if (y < line) {                                   // encaixa a borda exatamente na linha do cabelo (contorno liso)
        y = line; const r = Math.sqrt(Math.max(0, 1 - ((y - 0.006) / B) ** 2)) * 0.985;
        x = Math.sin(phi) * A * r; z = Math.cos(phi) * C * r;
      } else {
        const n = 0.0022 * Math.sin(phi * 38 + y * 30) * clamp((y - line) / 0.02);   // mechas
        x += x * n * 8; z += z * n * 8;
      }
      if (y > 0.05) { y += 0.018 * clamp((y - 0.05) / 0.08); }
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    F.add(new THREE.Mesh(g, HAIR));
    // topete moderno: mechas varrendo para cima e para o lado
    const locks = [
      [-0.05, 0.105, 0.085, 0.05, 0.9, -0.6, 0.3], [-0.015, 0.12, 0.09, 0.055, 1.0, -0.5, 0.15], [0.02, 0.122, 0.085, 0.052, 1.0, -0.45, -0.1],
      [0.055, 0.112, 0.07, 0.045, 0.9, -0.4, -0.35], [-0.03, 0.14, 0.04, 0.06, 1.1, -0.2, 0.2], [0.03, 0.142, 0.035, 0.058, 1.1, -0.2, -0.2],
      [0.0, 0.15, -0.01, 0.06, 1.1, 0.1, 0.0], [-0.075, 0.085, 0.07, 0.04, 0.8, -0.7, 0.6],
    ];
    for (const [x, y, z, r, l, rx, rz] of locks) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), HAIR);
      m.scale.set(0.75, 0.55, l * 1.25); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); F.add(m);
    }
  }

  _arms() {
    this.arms = {};
    for (const side of [1, -1]) {
      const shoulder = new THREE.Group(); shoulder.position.set(0.168 * side, 0.075, -0.01); this.chest.add(shoulder);
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.058, 24, 16), HOODIE); shoulder.add(sb);
      const upper = new THREE.Group(); shoulder.add(upper);
      upper.add(taper(0.052, 0.045, 0.27, HOODIE));
      const elbow = new THREE.Group(); elbow.position.y = -0.27; upper.add(elbow);
      elbow.add(taper(0.045, 0.04, 0.22, HOODIE));
      const cuffM = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.038, 0.035, 20), HOODIE_DARK); cuffM.position.y = -0.225; elbow.add(cuffM);
      const wrist = new THREE.Group(); wrist.position.y = -0.245; elbow.add(wrist);
      const wristM = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.04, 16), SKIN); wristM.position.y = 0.0; wrist.add(wristM);
      const hand = this._hand(side); wrist.add(hand.group);
      const mitt = this._mitt(side); mitt.visible = false; wrist.add(mitt);
      this.arms[side] = { side, shoulder, upper, elbow, wrist, hand, mitt, upperLen: 0.27, lowerLen: 0.245 };
    }
  }

  _hand(side) {
    const group = new THREE.Group();
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.085, 0.078, 4, 0.013), SKIN); palm.position.y = -0.05; group.add(palm);
    const fingers = [];
    const lens = [[0.036, 0.03], [0.04, 0.032], [0.038, 0.03], [0.03, 0.026]];
    for (let i = 0; i < 4; i++) {
      const base = new THREE.Group(); base.position.set(0, -0.09, 0.028 - i * 0.0185); group.add(base);
      const [l1, l2] = lens[i];
      const s1 = cap(0.0088, l1, SKIN, 10); s1.position.y = -l1 / 2; base.add(s1);
      const mid = new THREE.Group(); mid.position.y = -l1; base.add(mid);
      const s2 = cap(0.0082, l2, SKIN, 10); s2.position.y = -l2 / 2; mid.add(s2);
      fingers.push({ base, mid });
    }
    const thumb = new THREE.Group(); thumb.position.set(-0.004 * side, -0.035, 0.038); group.add(thumb);
    const t1 = cap(0.0105, 0.03, SKIN, 10); t1.position.y = -0.016; thumb.add(t1);
    const tmid = new THREE.Group(); tmid.position.y = -0.033; thumb.add(tmid);
    const t2 = cap(0.0095, 0.024, SKIN, 10); t2.position.y = -0.013; tmid.add(t2);
    return { group, fingers, thumb, tmid };
  }

  _mitt(side) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 8, 20), MITT); body.scale.set(0.62, 1, 1); body.position.y = -0.08; g.add(body);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.045, 6, 12), MITT); thumb.position.set(0, -0.06, 0.05); thumb.rotation.x = 0.6; g.add(thumb);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.9 })); cuff.scale.x = 0.7; cuff.position.y = 0.0; g.add(cuff);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // ------------------------------------------------------------------ pose
  /** Aplica o estado completo do personagem. Ver director.js para o formato. */
  apply(st, t) {
    const R = this.root;
    R.position.set(st.x, 0, st.z); R.rotation.y = st.yaw;
    // caminhada / respiração
    const w = st.walk || 0, ph = st.phase || 0;
    const breath = Math.sin(t * 2.1) * 0.5 + 0.5;
    this.hips.position.y = 0.93 - (st.crouch || 0) * 0.08 + w * 0.012 * Math.abs(Math.cos(ph)) - w * 0.01;
    this.hips.rotation.set(0, w * 0.12 * Math.sin(ph) + (st.hipTwist || 0), w * 0.03 * Math.cos(ph) + 0.012 * Math.sin(t * 0.7));
    for (const side of [1, -1]) {
      const L = this.legs[side], s = side * (st.mirrorWalk ? -1 : 1);
      const sw = w * 0.42 * Math.sin(ph) * s;
      const crouch = st.crouch || 0;
      L.thigh.rotation.set(-sw - crouch * 0.45 + (st.stance || 0) * 0.0, 0, side * (0.03 + (st.stance || 0) * 0.06));
      const kneeB = w * 0.7 * clamp(Math.sin(ph * s + Math.PI * 0.55) * 1.0, 0, 1) + crouch * 0.85;
      L.knee.rotation.x = kneeB;
      L.ankle.rotation.x = -(L.thigh.rotation.x + kneeB) * 0.9 + w * 0.15 * Math.sin(ph * s);
      L.ankle.rotation.z = -L.thigh.rotation.z;
    }
    this.spine.rotation.set((st.lean || 0) + 0.02 * breath, (st.twist || 0) - w * 0.1 * Math.sin(ph), st.side || 0);
    this.chest.rotation.set((st.chestLean || 0) + 0.015 * breath, (st.chestTwist || 0), 0);
    this.chest.scale.set(1 + 0.008 * breath, 1, 1 + 0.012 * breath);
    // braços: FK base + IK opcional
    for (const side of [1, -1]) this._arm(this.arms[side], st.arms?.[side] || {}, w, ph, t);
    // olhar
    this._look(st.look, st.headTilt || 0, st.headNod || 0, t);
    this._faceApply(st.face || {}, t);
  }

  _arm(A, a, w, ph, t) {
    const side = A.side;
    // FK de repouso / caminhada
    const swing = w * 0.35 * Math.sin(ph) * side;
    A.upper.rotation.set((a.fx ?? 0.05) + swing, a.fy ?? 0, side * (a.fz ?? 0.1) + 0.01 * Math.sin(t * 1.3 + side));
    A.elbow.rotation.set(-(a.elbow ?? 0.25) - w * 0.15, 0, 0);
    A.wrist.rotation.set(a.wx ?? 0, a.wy ?? 0, a.wz ?? 0);
    const ik = a.ik || 0;
    if (ik > 0.001 && a.target) {
      this.root.updateMatrixWorld(true);
      const fkU = A.upper.quaternion.clone(), fkE = A.elbow.quaternion.clone();
      this._solveIK(A, a.target, a.pole || v3(0, -0.4, -1));
      const ikU = A.upper.quaternion.clone(), ikE = A.elbow.quaternion.clone();
      A.upper.quaternion.slerpQuaternions(fkU, ikU, ik);
      A.elbow.quaternion.slerpQuaternions(fkE, ikE, ik);
    }
    // dedos
    const H = A.hand, curl = a.curl ?? 0.25, point = a.point || 0, spread = a.spread || 0;
    H.fingers.forEach((f, i) => {
      const c = i === 0 ? lerp(curl, 0.02, point) : lerp(curl, 1.35, point);
      f.base.rotation.set(spread * (i - 1.5) * 0.12, 0, -side * c * 0.85);
      f.mid.rotation.set(0, 0, -side * c * 0.9);
    });
    const tc = a.thumb ?? 0.2;
    H.thumb.rotation.set(0.5 + tc * 0.4, 0, -side * (0.3 + tc * 0.6));
    H.tmid.rotation.set(0, 0, -side * tc * 0.6);
    A.mitt.visible = !!a.mitt; H.group.visible = !a.mitt;
  }

  _solveIK(A, target, poleDir) {
    const S = new THREE.Vector3(); A.upper.getWorldPosition(S);
    const a = A.upperLen, b = A.lowerLen + 0.0;
    const d = target.clone().sub(S); let dist = d.length();
    dist = clamp(dist, Math.abs(a - b) + 0.02, (a + b) * 0.995);
    const dir = d.normalize();
    const cosA = (a * a + dist * dist - b * b) / (2 * a * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const p = poleDir.clone().sub(dir.clone().multiplyScalar(poleDir.dot(dir))).normalize();
    const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(p, a * sinA);
    const T = S.clone().addScaledVector(dir, dist);
    const qU = aimQuat(E.clone().sub(S), p);
    const parentQ = new THREE.Quaternion(); A.upper.parent.getWorldQuaternion(parentQ);
    A.upper.quaternion.copy(parentQ.invert().multiply(qU));
    A.upper.updateMatrixWorld(true);
    const qE = aimQuat(T.clone().sub(E), p);
    const uq = new THREE.Quaternion(); A.upper.getWorldQuaternion(uq);
    A.elbow.quaternion.copy(uq.invert().multiply(qE));
  }

  _look(target, tilt, nod, t) {
    this.root.updateMatrixWorld(true);
    let yaw = 0, pitch = 0;
    if (target) {
      const local = this.chest.worldToLocal(target.clone());
      local.y -= 0.21 + HEAD.cy;
      yaw = Math.atan2(local.x, local.z); pitch = -Math.atan2(local.y, Math.hypot(local.x, local.z));
      yaw = clamp(yaw, -1.2, 1.2); pitch = clamp(pitch, -0.7, 0.6);
    }
    const nx = 0.02 * Math.sin(t * 0.9), ny = 0.025 * Math.sin(t * 0.6 + 1);
    this.neck.rotation.set(pitch * 0.4 + nod * 0.5, yaw * 0.4, tilt * 0.4);
    this.head.rotation.set(pitch * 0.6 + nx + nod * 0.5, yaw * 0.6 + ny, tilt * 0.6);
    // olhos convergem no alvo
    this.root.updateMatrixWorld(true);
    for (const E of this.eyes) {
      let ex = 0, ey = 0;
      if (target) {
        const l = this.face.worldToLocal(target.clone()).sub(E.base);
        ex = clamp(Math.atan2(l.x, l.z), -0.5, 0.5); ey = clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.4, 0.4);
      }
      E.eye.rotation.set(ey, ex, 0);
      E.gaze = ey;
    }
  }

  _faceApply(f, t) {
    // piscadas automáticas determinísticas
    const bt = [0.4, 3.1, 5.9, 8.2, 11.6, 14.3, 17.8, 20.5, 24.1, 27.0, 30.2, 33.9, 36.4, 40.0, 42.7, 46.1, 49.5, 52.0, 55.8, 58.6, 61.9, 65.2, 68.0, 71.3, 74.4, 77.7, 80.6, 83.2, 86.5, 89.0];
    let blink = 0; for (const b of bt) { const d = Math.abs(t - b); if (d < 0.09) blink = Math.max(blink, 1 - d / 0.09); }
    const closed = clamp(Math.max(blink * (1 - (f.noBlink || 0)), f.closed || 0));
    const smile = f.smile || 0, wide = f.eyesWide || 0, squint = clamp((f.squint || 0) + smile * 0.35);
    for (const E of this.eyes) {
      const openU = lerp(-1.05 - wide * 0.35 + E.gaze * 0.4, 0.28, closed);
      E.lidU.rotation.x = openU;
      E.lidL.rotation.x = lerp(0.55 + wide * 0.2 - squint * 0.45, 0.05, closed * 0.6);
      const up = (f.browUp || 0) * 0.014 + wide * 0.006 - (f.frown || 0) * 0.006;
      const inner = (f.browIn || 0);                          // >0 = interno levantado (preocupação/encanto)
      E.browG.position.y = 0.012 + 0.047 + up;
      E.browG.rotation.z = E.s * (-inner * 0.25 + (f.frown || 0) * 0.2) + E.s * 0.05;
    }
    this.blush.forEach((b) => { b.material.opacity = 0.12 + smile * 0.22; });
    this._mouth(f);
  }

  _mouth(f) {
    const smile = clamp(f.smile || 0), oh = clamp(f.oh || 0), open = clamp(f.open || 0), talk = clamp(f.talk || 0), wideT = f.talkWide || 0;
    const o = clamp(open + talk);
    const W = 0.046 * (1 + 0.28 * smile - 0.42 * oh + 0.12 * wideT - 0.15 * talk * (1 - wideT));
    const cy = 0.008 * smile - 0.0015;
    const h = 0.0012 + 0.028 * o + 0.012 * oh;
    const upC = cy + 0.003 - smile * 0.012 + o * 0.004 + oh * 0.006;
    const loC = cy - h * 1.7 - smile * 0.014 - oh * 0.008;
    const my = this.mouthY;
    const outline = (pad) => {
      const s = new THREE.Shape();
      s.moveTo(-W / 2 - pad, cy); s.quadraticCurveTo(0, upC + pad * 1.6, W / 2 + pad, cy); s.quadraticCurveTo(0, loC - pad * 1.8, -W / 2 - pad, cy);
      return s;
    };
    const proj = (geo, dz) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + my; p.setXYZ(i, x, y, headSurfZ(x, y) + dz); }
      p.needsUpdate = true; geo.computeVertexNormals(); return geo;
    };
    const rep = (mesh, geo) => { mesh.geometry.dispose(); mesh.geometry = geo; };
    rep(this.mouthLip, proj(new THREE.ShapeGeometry(outline(0.0028), 24), 0.0006));
    rep(this.mouthIn, proj(new THREE.ShapeGeometry(outline(0), 24), 0.0013));
    // dentes superiores
    const tH = Math.min(0.0065, h * 0.42);
    if (h > 0.005) {
      const k = 0.78, s = new THREE.Shape();
      const yAt = (x) => { const u = (x / (W / 2) + 1) / 2; return (1 - u) * (1 - u) * cy + 2 * u * (1 - u) * upC + u * u * cy; };
      s.moveTo(-W / 2 * k, yAt(-W / 2 * k) - 0.0006);
      for (let i = 1; i <= 12; i++) { const x = -W / 2 * k + (i / 12) * W * k; s.lineTo(x, yAt(x) - 0.0006); }
      for (let i = 12; i >= 0; i--) { const x = -W / 2 * k + (i / 12) * W * k; s.lineTo(x, yAt(x) - tH); }
      rep(this.teeth, proj(new THREE.ShapeGeometry(s, 4), 0.0017)); this.teeth.visible = true;
    } else this.teeth.visible = false;
    if (h > 0.012) {
      const s = new THREE.Shape(); const tw = W * 0.32, ty = loC * 0.62 + cy * 0.38;
      s.absellipse(0, ty + 0.002, tw, Math.min(0.006, h * 0.25), 0, Math.PI * 2, false, 0);
      rep(this.tongue, proj(new THREE.ShapeGeometry(s, 16), 0.0016)); this.tongue.visible = true;
    } else this.tongue.visible = false;
  }

  /** Pontos de mundo úteis (ombros, cabeça, mão). */
  headWorld() { const v = new THREE.Vector3(0, HEAD.cy, 0.05); this.head.updateMatrixWorld(true); return this.head.localToWorld(v); }
  handWorld(side) { const v = new THREE.Vector3(0, -0.055, 0); this.arms[side].wrist.updateMatrixWorld(true); return this.arms[side].wrist.localToWorld(v); }
  shoulderWorld(side) { const v = new THREE.Vector3(); this.arms[side].upper.getWorldPosition(v); return v; }
}

/** Quaternion de mundo que alinha o -Y local do osso com dir e o -Z local com o polo (cotovelo para trás). */
function aimQuat(dir, pole) {
  const y = dir.clone().normalize().negate();
  let z = pole.clone().negate(); z.sub(y.clone().multiplyScalar(z.dot(y))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}
