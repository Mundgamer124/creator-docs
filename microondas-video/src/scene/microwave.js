// Micro-ondas modelado peça por peça, com posições "montado" e "explodido".
// Unidades em metros; origem no centro da base; frente voltada para +Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { perforated, pcb, DisplayTexture } from '../lib/textures.js';
import { lerp } from '../lib/anim.js';

export const MW = { W: 0.5, H: 0.29, D: 0.38 };
// cavidade (interior)
export const CAV = { x0: -0.235, x1: 0.095, y0: 0.035, y1: 0.255, z0: -0.165, z1: 0.165 };
export const TURN = { x: (CAV.x0 + CAV.x1) / 2, y: CAV.y0 + 0.012, z: 0 };
export const ANTENNA = new THREE.Vector3(0.122, 0.125, -0.05);           // ponta da antena (dentro do guia)
export const PORT = new THREE.Vector3(CAV.x1, 0.21, -0.05);              // abertura do guia na cavidade

const M = {
  body: new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.55, roughness: 0.32 }),
  bodyEdge: new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.9, roughness: 0.22 }),
  enamel: new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.35, roughness: 0.38, side: THREE.DoubleSide }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.92, roughness: 0.28 }),
  galv: new THREE.MeshStandardMaterial({ color: 0xa9b3ba, metalness: 0.85, roughness: 0.35, transparent: true, side: THREE.DoubleSide }),
  copper: new THREE.MeshStandardMaterial({ color: 0xd4834f, metalness: 0.95, roughness: 0.25, side: THREE.DoubleSide }),
  alu: new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.9, roughness: 0.2, side: THREE.DoubleSide }),
  magnet: new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.5, roughness: 0.55, side: THREE.DoubleSide }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xf3efe6, metalness: 0, roughness: 0.45 }),
  blackGloss: new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, metalness: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 }),
  plastic: new THREE.MeshStandardMaterial({ color: 0x1b1e22, metalness: 0.1, roughness: 0.5 }),
  button: new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.3, roughness: 0.4 }),
  start: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x0a3d1d, metalness: 0.2, roughness: 0.4 }),
  mica: new THREE.MeshStandardMaterial({ color: 0xc8a978, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xe8f4f2, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.35, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  motor: new THREE.MeshStandardMaterial({ color: 0xe2b33c, metalness: 0.3, roughness: 0.45 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0, roughness: 0.9 }),
  pcb: new THREE.MeshStandardMaterial({ map: pcb(), metalness: 0.2, roughness: 0.6 }),
  chip: new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.2, roughness: 0.5 }),
  cathode: new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff6a00, emissiveIntensity: 2.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xd32f2f, emissive: 0x400000, roughness: 0.4 }),
  green: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x0f5a2a, roughness: 0.4 }),
};

const box = (w, h, d, mat, r = 0.004) => new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
function shadowAll(o) { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }

export class Microwave {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'microondas';
    this.parts = {};
    this.mats = M;
    this.display = new DisplayTexture(); this.display.set('0:30');
    this._housing(); this._cavity(); this._door(); this._panel(); this._turntable(); this._motor();
    this._magnetron(); this._waveguide();
    for (const p of Object.values(this.parts)) { this.group.add(p.obj); shadowAll(p.obj); p.home = p.obj.position.clone(); p.homeRot = p.obj.rotation.clone(); }
    // luz interna da cavidade
    this.lamp = new THREE.PointLight(0xffd89a, 0, 0.9, 1.6); this.lamp.position.set(-0.05, 0.22, 0.02);
    this.parts.cavity.obj.add(this.lamp);
    // posições explodidas (deslocamento relativo, metros no espaço local)
    const ex = {
      housing: [0, 0.27, -0.05], door: [-0.2, 0.0, 0.2], panel: [0.19, -0.01, 0.2], magnetron: [0.12, 0.24, 0.12],
      waveguide: [0.04, 0.14, 0.13], cavity: [-0.02, 0.0, -0.03], plate: [0.0, 0.17, 0.24], ring: [0.0, 0.085, 0.21],
      motor: [0.0, -0.1, 0.24],
    };
    for (const [k, v] of Object.entries(ex)) this.parts[k].ex = new THREE.Vector3(...v);
    this.parts.door.exRot = new THREE.Euler(0, 0.75, 0.0); this.parts.panel.exRot = new THREE.Euler(0, -0.55, 0);
    this.parts.magnetron.exRot = new THREE.Euler(0.25, -0.6, 0.1); this.parts.housing.exRot = new THREE.Euler(0.1, 0, 0);
    this.parts.motor.exRot = new THREE.Euler(0.3, 0, 0);
  }

  _housing() {
    const { W, H, D } = MW, g = new THREE.Group(), t = 0.008;
    g.add(at(box(W, t, D, M.body, 0.003), 0, H - t / 2, 0));
    g.add(at(box(t, H, D, M.body, 0.003), -W / 2 + t / 2, H / 2, 0));
    g.add(at(box(t, H, D, M.body, 0.003), W / 2 - t / 2, H / 2, 0));
    g.add(at(box(W, H, t, M.body, 0.003), 0, H / 2, -D / 2 + t / 2));
    // frisos metálicos frontais
    g.add(at(box(W, 0.006, 0.006, M.bodyEdge, 0.002), 0, H - 0.003, D / 2 - 0.003));
    // ventilação lateral direita
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++)
      g.add(at(box(0.002, 0.008, 0.026, M.plastic, 0), W / 2 + 0.0005, 0.07 + r * 0.03, -0.12 + c * 0.04));
    this.parts.housing = { obj: g, label: 'Carcaça' };
    // base (fica com a cavidade)
    this.base = at(box(W - 0.004, 0.01, D - 0.004, M.body, 0.002), 0, 0.005, 0);
    for (const [x, z] of [[-0.21, -0.15], [0.21, -0.15], [-0.21, 0.15], [0.21, 0.15]]) this.base.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 16), M.rubber), x, -0.009, z));
  }

  _cavity() {
    const g = new THREE.Group(), t = 0.004, c = CAV;
    const w = c.x1 - c.x0, h = c.y1 - c.y0, d = c.z1 - c.z0, cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
    this.cavWalls = {
      floor: at(box(w, t, d, M.enamel, 0), cx, c.y0 - t / 2, 0), ceil: at(box(w, t, d, M.enamel, 0), cx, c.y1 + t / 2, 0),
      left: at(box(t, h, d, M.enamel, 0), c.x0 - t / 2, cy, 0), right: at(box(t, h, d, M.enamel, 0), c.x1 + t / 2, cy, 0),
      back: at(box(w, h, t, M.enamel, 0), cx, cy, c.z0 - t / 2),
    };
    Object.values(this.cavWalls).forEach((m) => g.add(m));
    // moldura frontal
    const fr = new THREE.Group();
    fr.add(at(box(w + 0.05, 0.02, 0.012, M.steel, 0.002), cx, c.y1 + 0.012, c.z1 + 0.006));
    fr.add(at(box(w + 0.05, 0.03, 0.012, M.steel, 0.002), cx, c.y0 - 0.012, c.z1 + 0.006));
    fr.add(at(box(0.012, h + 0.04, 0.012, M.steel, 0.002), c.x0 - 0.008, cy, c.z1 + 0.006));
    fr.add(at(box(0.016, h + 0.04, 0.012, M.steel, 0.002), c.x1 + 0.01, cy, c.z1 + 0.006));
    // fendas das travas de segurança
    for (const y of [0.07, 0.22]) fr.add(at(box(0.008, 0.016, 0.004, M.plastic, 0), c.x1 + 0.01, y, c.z1 + 0.0125));
    g.add(fr);
    // tampa de mica (saída do guia de ondas)
    this.mica = at(new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.05), M.mica), c.x1 - 0.001, PORT.y, PORT.z);
    this.mica.rotation.y = -Math.PI / 2; g.add(this.mica);
    // acoplador do prato (no piso)
    this.coupler = at(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.012, 3), M.plastic), TURN.x, c.y0 + 0.004, 0);
    g.add(this.coupler);
    g.add(this.base);
    this.parts.cavity = { obj: g, label: 'Cavidade metálica' };
  }

  _door() {
    const pivot = new THREE.Group();              // dobradiça no canto esquerdo
    const g = new THREE.Group(); pivot.add(g);
    const dw = 0.365, dh = MW.H - 0.004, th = 0.032;
    pivot.position.set(-MW.W / 2, 0, MW.D / 2 + 0.004);
    const frame = new THREE.Shape();
    frame.moveTo(0, 0); frame.lineTo(dw, 0); frame.lineTo(dw, dh); frame.lineTo(0, dh); frame.lineTo(0, 0);
    const hole = new THREE.Path(); const wx0 = 0.035, wx1 = dw - 0.05, wy0 = 0.045, wy1 = dh - 0.035;
    hole.moveTo(wx0, wy0); hole.lineTo(wx0, wy1); hole.lineTo(wx1, wy1); hole.lineTo(wx1, wy0); hole.lineTo(wx0, wy0);
    frame.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(frame, { depth: th, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3 });
    g.add(new THREE.Mesh(fg, M.blackGloss));
    // tela metálica perfurada + vidro
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), new THREE.MeshStandardMaterial({
      map: perforated(46), alphaTest: 0.5, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide, transparent: false }));
    at(mesh, (wx0 + wx1) / 2, (wy0 + wy1) / 2, th * 0.45); g.add(mesh); this.doorMesh = mesh;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0 + 0.01, wy1 - wy0 + 0.01), new THREE.MeshPhysicalMaterial({
      color: 0x0d1418, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }));
    at(glass, (wx0 + wx1) / 2, (wy0 + wy1) / 2, th + 0.0035); g.add(glass);
    // puxador vertical
    const hx = dw - 0.024;
    const bar = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.17, 6, 16), M.bodyEdge), hx, dh / 2, th + 0.03);
    g.add(bar);
    for (const y of [dh / 2 - 0.08, dh / 2 + 0.08]) g.add(at(box(0.012, 0.012, 0.03, M.bodyEdge, 0.003), hx, y, th + 0.016));
    // ganchos da trava (atrás da porta)
    this.hooks = [];
    for (const y of [0.07, 0.22]) {
      const hk = at(box(0.006, 0.012, 0.03, M.steel, 0.001), dw - 0.0, y, -0.012);
      g.add(hk); this.hooks.push(hk);
    }
    this.doorHandleLocal = new THREE.Vector3(hx, dh / 2, th + 0.03);
    this.doorPivot = pivot; this.doorInner = g;
    this.parts.door = { obj: pivot, label: 'Porta com tela metálica' };
  }

  _panel() {
    const g = new THREE.Group(), x0 = 0.115, x1 = MW.W / 2, w = x1 - x0, cx = (x0 + x1) / 2, z = MW.D / 2;
    g.add(at(box(w, MW.H - 0.004, 0.012, M.blackGloss, 0.003), cx, MW.H / 2, z + 0.004));
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.0375), new THREE.MeshBasicMaterial({ map: this.display.tex, toneMapped: false }));
    at(disp, cx, 0.245, z + 0.0105); g.add(disp);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
      g.add(at(box(0.026, 0.017, 0.006, M.button, 0.003), cx - 0.033 + c * 0.033, 0.195 - r * 0.028, z + 0.011));
    g.add(at(box(0.092, 0.022, 0.006, M.start, 0.004), cx, 0.06, z + 0.011));
    // placa eletrônica atrás do painel
    const board = at(box(0.11, 0.2, 0.004, M.pcb, 0.001), cx, 0.15, z - 0.012); g.add(board);
    for (let i = 0; i < 6; i++) board.add(at(box(0.018, 0.012, 0.004, M.chip, 0.001), -0.03 + (i % 2) * 0.05, -0.07 + Math.floor(i / 2) * 0.05, -0.004));
    // interruptores de segurança (micro-chaves) atrás das fendas
    this.switches = [];
    for (const y of [0.07, 0.22]) {
      const sw = new THREE.Group(); at(sw, CAV.x1 + 0.03, y, z - 0.02);
      sw.add(box(0.02, 0.018, 0.026, M.plastic, 0.002));
      const plunger = at(new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.012, 12), M.red), -0.012, 0, 0.012);
      plunger.rotation.z = Math.PI / 2; sw.add(plunger);
      const led = at(new THREE.Mesh(new THREE.SphereGeometry(0.004, 12, 8), M.green.clone()), 0.0, 0.012, 0.01); sw.add(led);
      sw.userData = { plunger, led }; g.add(sw); this.switches.push(sw);
    }
    this.parts.panel = { obj: g, label: 'Painel eletrônico' };
  }

  _turntable() {
    const prof = [[0, 0], [0.11, 0], [0.125, 0.004], [0.132, 0.012], [0.134, 0.013], [0.128, 0.006], [0.11, 0.003], [0, 0.003]].map(([x, y]) => new THREE.Vector2(x, y));
    const plate = at(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), M.glass), TURN.x, TURN.y + 0.01, 0);
    plate.renderOrder = 2;
    this.parts.plate = { obj: plate, label: 'Prato giratório' };
    const ring = new THREE.Group(); at(ring, TURN.x, TURN.y, 0);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.003, 8, 64), M.plastic); tor.rotation.x = Math.PI / 2; ring.add(tor);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, wh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), M.plastic);
      wh.rotation.z = Math.PI / 2; wh.rotation.y = a; at(wh, Math.cos(a) * 0.085, 0.002, Math.sin(a) * 0.085); ring.add(wh);
    }
    this.parts.ring = { obj: ring, label: 'Anel de rolagem' };
  }

  _motor() {
    const g = new THREE.Group(); at(g, TURN.x, 0.02, 0);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 32), M.motor));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.003, 32), M.steel), 0, 0.0115, 0));
    const ears = box(0.075, 0.003, 0.016, M.steel, 0.001); at(ears, 0, 0.0115, 0); g.add(ears);
    const shaft = at(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 12), M.steel), 0, 0.024, 0); g.add(shaft);
    const key = at(box(0.012, 0.006, 0.004, M.plastic, 0), 0, 0.034, 0); g.add(key);
    const wires = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.02, -0.004, 0.01), new THREE.Vector3(0.05, -0.006, 0.03), new THREE.Vector3(0.09, -0.004, 0.02)]), 16, 0.0018, 6), M.red);
    g.add(wires);
    this.motorShaft = shaft; this.motorKey = key;
    this.parts.motor = { obj: g, label: 'Motor do prato' };
  }

  _magnetron() {
    // eixo local +Y = antena. Depois rotacionado para a antena apontar para -X (para dentro do guia).
    const outer = new THREE.Group(), g = new THREE.Group(); outer.add(g);
    this.magClip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);   // corte (desativado por padrão)
    const clipMat = (m) => { const c = m.clone(); c.clippingPlanes = [this.magClip]; c.clipShadows = true; c.side = THREE.DoubleSide; return c; };
    const steel = clipMat(M.steel), alu = clipMat(M.alu), magnet = clipMat(M.magnet), copper = clipMat(M.copper);
    // anodo (cilindro de cobre) atravessando tudo
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 40, 1, true), copper));
    // aletas de refrigeração
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Shape(); s.moveTo(-0.044, -0.044); s.lineTo(0.044, -0.044); s.lineTo(0.044, 0.044); s.lineTo(-0.044, 0.044);
      const h = new THREE.Path(); h.absarc(0, 0, 0.02, 0, Math.PI * 2, true); s.holes.push(h);
      const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false, curveSegments: 24 }), alu);
      fin.rotation.x = -Math.PI / 2; fin.position.y = -0.022 + i * 0.0055; g.add(fin);
    }
    // ímãs anelares
    for (const y of [-0.031, 0.031]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 40), magnet); m.position.y = y; g.add(m);
    }
    // jugo (estrutura de aço)
    for (const y of [-0.04, 0.04]) g.add(at(box(0.09, 0.004, 0.09, steel, 0.001), 0, y, 0));
    for (const x of [-0.044, 0.044]) g.add(at(box(0.004, 0.084, 0.06, steel, 0.001), x, 0, 0));
    // flange de montagem + antena (isolador cerâmico e cúpula)
    g.add(at(box(0.1, 0.003, 0.1, steel, 0.001), 0, 0.0435, 0));
    const ins = at(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.016, 24), M.ceramic), 0, 0.053, 0); g.add(ins);
    const ant = at(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.014, 20), M.steel), 0, 0.066, 0); g.add(ant);
    const cap = at(new THREE.Mesh(new THREE.SphereGeometry(0.0085, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.steel), 0, 0.072, 0); g.add(cap);
    // caixa de filtro com terminais
    const fbox = at(box(0.06, 0.026, 0.05, steel, 0.002), 0, -0.057, 0); g.add(fbox);
    for (const x of [-0.012, 0.012]) g.add(at(box(0.006, 0.012, 0.002, M.bodyEdge, 0), x, -0.075, 0.02));
    // ---- interior (aparece no corte): cavidades ressonantes, catodo e nuvem de elétrons ----
    const inner = new THREE.Group(); this.magInner = inner; inner.visible = false; g.add(inner);
    const vaneMat = M.copper;
    const ringIn = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.02, 40, 1, true), vaneMat); inner.add(ringIn);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, v = box(0.011, 0.02, 0.0025, vaneMat, 0);
      v.position.set(Math.cos(a) * 0.0135, 0, Math.sin(a) * 0.0135); v.rotation.y = -a; inner.add(v);
    }
    const helix = []; for (let i = 0; i <= 80; i++) { const a = i * 0.6; helix.push(new THREE.Vector3(Math.cos(a) * 0.0022, -0.012 + i * 0.0003, Math.sin(a) * 0.0022)); }
    const cath = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 160, 0.0007, 6), M.cathode); inner.add(cath);
    this.cathode = cath;
    // "raios" da nuvem de elétrons (4 braços girando)
    const spokeMat = new THREE.MeshBasicMaterial({ color: 0x5ad1ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const spokes = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Shape(); s.moveTo(0.002, -0.0012); s.quadraticCurveTo(0.006, 0.002, 0.0085, 0.0035); s.lineTo(0.0085, -0.0005); s.quadraticCurveTo(0.006, -0.002, 0.002, -0.0012);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: false }), spokeMat);
      m.rotation.x = -Math.PI / 2; m.position.y = -0.008; const holder = new THREE.Group(); holder.rotation.y = (i / 4) * Math.PI * 2; holder.add(m); spokes.add(holder);
    }
    inner.add(spokes); this.spokes = spokes; this.spokeMat = spokeMat;
    // brilho geral quando ligado
    this.magGlow = new THREE.PointLight(0x4cc9ff, 0, 0.5, 2); this.magGlow.position.set(0, 0.07, 0); g.add(this.magGlow);
    g.rotation.z = Math.PI / 2;          // antena (+Y) → -X
    at(outer, 0.185, ANTENNA.y, ANTENNA.z);
    this.magCore = g;
    this.magMats = [steel, alu, magnet, copper];
    this.parts.magnetron = { obj: outer, label: 'Magnetron' };
  }

  _waveguide() {
    const g = new THREE.Group(), x0 = CAV.x1 + 0.004, x1 = 0.14, y0 = 0.085, y1 = 0.25, z0 = -0.09, z1 = -0.01;
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, t = 0.002, m = M.galv;
    g.add(at(box(t, h, d, m, 0), x1, (y0 + y1) / 2, (z0 + z1) / 2));                 // face externa
    g.add(at(box(w, h, t, m, 0), (x0 + x1) / 2, (y0 + y1) / 2, z0));
    g.add(at(box(w, h, t, m, 0), (x0 + x1) / 2, (y0 + y1) / 2, z1));
    g.add(at(box(w, t, d, m, 0), (x0 + x1) / 2, y1, (z0 + z1) / 2));
    g.add(at(box(w, t, d, m, 0), (x0 + x1) / 2, y0, (z0 + z1) / 2));
    // flange de encaixe na cavidade
    g.add(at(box(0.003, h + 0.02, d + 0.02, M.steel, 0.001), x0, (y0 + y1) / 2, (z0 + z1) / 2));
    this.parts.waveguide = { obj: g, label: 'Guia de ondas' };
  }

  /**
   * Aplica o estado do micro-ondas num instante.
   * s = { explode: {parte: 0..1}, hide: {parte: 0..1 (1 = invisível)}, door: rad, plate: rad,
   *       running, cut (0..1 corte do magnetron), glow (0..1), guideAlpha, display, t }
   */
  apply(s) {
    for (const [k, p] of Object.entries(this.parts)) {
      const e = s.explode?.[k] ?? 0;
      p.obj.position.copy(p.home).addScaledVector(p.ex, e);
      const r = p.exRot;
      p.obj.rotation.set(p.homeRot.x + (r ? r.x * e : 0), p.homeRot.y + (r ? r.y * e : 0), p.homeRot.z + (r ? r.z * e : 0));
      const hidden = s.hide?.[k] ?? 0;
      p.obj.visible = hidden < 0.999;
      p.obj.scale.setScalar(1 - 0.0 * hidden);
      setOpacity(p.obj, 1 - hidden);
    }
    // porta
    this.doorInner.rotation.y = 0;
    this.doorPivot.rotation.y = this.parts.door.obj.rotation.y - (s.door || 0);
    // prato giratório + motor
    const a = s.plate || 0;
    this.parts.plate.obj.rotation.y = a; this.parts.ring.obj.rotation.y = a * 0.5;
    this.motorShaft.rotation.y = a; this.motorKey.rotation.y = a; this.coupler.rotation.y = a;
    // luz interna
    this.lamp.intensity = s.running ? 0.35 : 0;
    this.display.set(s.display ?? '0:30', true);
    // magnetron: corte e funcionamento
    const cut = s.cut || 0;
    this.magClip.constant = lerp(10, 0.0005, cut > 0 ? 1 : 0);
    this.magInner.visible = cut > 0.01;
    const glow = s.glow || 0;
    this.spokes.rotation.y = -(s.t || 0) * 5.0;
    this.spokeMat.opacity = 0.75 * glow;
    this.spokes.visible = glow > 0.01;
    this.cathode.material.emissiveIntensity = 0.4 + 2.5 * glow;
    this.magGlow.intensity = 0.12 * glow;
    M.galv.opacity = s.guideAlpha ?? 1; M.galv.depthWrite = (s.guideAlpha ?? 1) > 0.95;
    // travas de segurança
    const closed = (s.door || 0) < 0.05;
    for (const sw of this.switches) {
      sw.userData.plunger.position.x = closed ? -0.006 : -0.012;
      sw.userData.led.material.color.set(closed ? 0x22c55e : 0xef4444);
      sw.userData.led.material.emissive.set(closed ? 0x15803d : 0x991b1b);
    }
  }

  /** Posição de mundo de um ponto no espaço local do micro-ondas. */
  world(v) { this.group.updateMatrixWorld(true); return v.clone().applyMatrix4(this.group.matrixWorld); }
  partWorld(name, v = new THREE.Vector3()) { this.group.updateMatrixWorld(true); return v.clone().applyMatrix4(this.parts[name].obj.matrixWorld); }
  handleWorld() { this.group.updateMatrixWorld(true); return this.doorHandleLocal.clone().applyMatrix4(this.doorInner.matrixWorld); }
}

const _opCache = new WeakMap();
function setOpacity(obj, o) {
  obj.traverse((c) => {
    if (!c.isMesh) return;
    let base = _opCache.get(c);
    if (!base) {
      base = { mat: c.material, clone: null };
      _opCache.set(c, base);
    }
    if (o >= 0.999) { c.material = base.mat; return; }
    if (!base.clone) { base.clone = base.mat.clone(); base.clone.transparent = true; base.clone.depthWrite = false; base.baseOpacity = base.mat.opacity ?? 1; }
    base.clone.opacity = (base.baseOpacity) * o;
    c.material = base.clone;
  });
}
