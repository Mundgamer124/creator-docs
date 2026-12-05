// Visualização didática das micro-ondas: fitas de onda senoidais que se propagam por um
// caminho (com reflexões), mapa de intensidade da onda estacionária e cone de luz visível.
import * as THREE from 'three';
import { clamp } from '../lib/anim.js';

const ribbonMat = (color, opacity) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'attribute float alpha; varying float vA; varying float vV; void main(){ vA = alpha; vV = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vA; varying float vV; void main(){ float e = 1.0 - pow(abs(vV*2.0-1.0), 2.0); gl_FragColor = vec4(uColor * (0.6 + 0.8*e), vA * uOpacity * (0.25 + 0.75*e)); }',
});

/** Fita de onda ao longo de um caminho poligonal. */
export class WaveRibbon {
  constructor(points, { amp = 0.012, wavelength = 0.06, width = 0.004, color = 0x45c8ff, speed = 0.25, up = new THREE.Vector3(0, 1, 0), samples = 260, glow = true } = {}) {
    this.pts = points.map((p) => p.clone());
    this.len = [0]; for (let i = 1; i < this.pts.length; i++) this.len.push(this.len[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.L = this.len[this.len.length - 1];
    Object.assign(this, { amp, k: (2 * Math.PI) / wavelength, width, speed, up, samples });
    this.group = new THREE.Group();
    this.core = this._mesh(ribbonMat(color, 1.0)); this.group.add(this.core);
    if (glow) { this.halo = this._mesh(ribbonMat(color, 0.32)); this.group.add(this.halo); }
  }
  _mesh(mat) {
    const n = this.samples, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
    const uv = new Float32Array(n * 2 * 2); for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20; return m;
  }
  at(s) {
    s = clamp(s, 0, this.L);
    let i = 1; while (i < this.len.length - 1 && this.len[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], f = (s - this.len[i - 1]) / Math.max(1e-6, this.len[i] - this.len[i - 1]);
    return { p: a.clone().lerp(b, f), t: b.clone().sub(a).normalize() };
  }
  /** head: frente da onda (m percorridos); tail: comprimento visível; opacity global. */
  update(time, head, opacity = 1, tail = 1e9) {
    const s1 = clamp(head, 0, this.L), s0 = clamp(head - tail, 0, s1);
    this.group.visible = opacity > 0.001 && s1 - s0 > 1e-4;
    if (!this.group.visible) return;
    for (const [mesh, wmul, amul] of [[this.core, 1, 1], [this.halo, 3.5, 1]]) {
      if (!mesh) continue;
      const P = mesh.geometry.attributes.position, A = mesh.geometry.attributes.alpha, n = this.samples;
      for (let i = 0; i < n; i++) {
        const s = s0 + (s1 - s0) * (i / (n - 1));
        const { p, t } = this.at(s);
        let nrm = this.up.clone().sub(t.clone().multiplyScalar(this.up.dot(t)));
        if (nrm.lengthSq() < 1e-6) nrm = new THREE.Vector3(1, 0, 0).sub(t.clone().multiplyScalar(t.x));
        nrm.normalize();
        const bin = new THREE.Vector3().crossVectors(t, nrm).normalize();
        const disp = Math.sin(this.k * (s - time * this.speed)) * this.amp * amul;
        const c = p.addScaledVector(nrm, disp);
        const w = this.width * wmul;
        // a fita fica "de pé" no plano da oscilação, com espessura no binormal
        const e1 = c.clone().addScaledVector(nrm, w * 0.5).addScaledVector(bin, w * 0.15), e2 = c.clone().addScaledVector(nrm, -w * 0.5).addScaledVector(bin, -w * 0.15);
        P.setXYZ(i * 2, e1.x, e1.y, e1.z); P.setXYZ(i * 2 + 1, e2.x, e2.y, e2.z);
        const fadeHead = clamp((s1 - s) / 0.04), fadeTail = clamp((s - s0) / 0.06) * (s0 > 0 ? 1 : 1);
        const a = opacity * Math.min(fadeHead + 0.25, 1) * fadeTail;
        A.setX(i * 2, a); A.setX(i * 2 + 1, a);
      }
      P.needsUpdate = true; A.needsUpdate = true;
    }
  }
}

/** Raio que reflete especularmente dentro de uma caixa (paredes metálicas da cavidade). */
export function bouncePath(start, dir, box, bounces = 5, maxLen = 3) {
  const pts = [start.clone()]; let p = start.clone(), d = dir.clone().normalize(), total = 0;
  for (let b = 0; b <= bounces && total < maxLen; b++) {
    let tMin = Infinity, axis = -1;
    for (const [ax, lo, hi] of [['x', box.min.x, box.max.x], ['y', box.min.y, box.max.y], ['z', box.min.z, box.max.z]]) {
      const v = d[ax]; if (Math.abs(v) < 1e-6) continue;
      const tt = ((v > 0 ? hi : lo) - p[ax]) / v; if (tt > 1e-5 && tt < tMin) { tMin = tt; axis = ax; }
    }
    if (!isFinite(tMin)) break;
    if (box.openZ && axis === 'z' && d.z > 0) { p = p.clone().addScaledVector(d, tMin); pts.push(p.clone()); break; }
    p = p.clone().addScaledVector(d, tMin); pts.push(p.clone()); total += tMin;
    d[axis] = -d[axis];
  }
  return pts;
}

/** Mapa de intensidade da onda estacionária (regiões quentes e frias) num plano da cavidade. */
export function standingWaveMap(w, d) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform float uAmt; uniform float uTime; varying vec2 vUv;
      void main(){
        float pi = 3.14159;
        float a = sin(3.0*pi*vUv.x) * sin(2.0*pi*vUv.y);
        float b = sin(2.0*pi*vUv.x + 0.6) * sin(3.0*pi*vUv.y + 0.3);
        float I = 0.6*a*a + 0.4*b*b;
        I *= 0.85 + 0.15 * sin(uTime*6.0);
        vec3 cold = vec3(0.02,0.05,0.25), hot = vec3(0.35,0.85,1.0);
        vec3 c = mix(cold, hot, smoothstep(0.15, 0.85, I));
        float edge = smoothstep(0.0,0.05,vUv.x)*smoothstep(1.0,0.95,vUv.x)*smoothstep(0.0,0.05,vUv.y)*smoothstep(1.0,0.95,vUv.y);
        gl_FragColor = vec4(c * (0.4 + 1.2*I), uAmt * edge * (0.25 + 0.75*I));
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 15;
  return { mesh: m, set(amt, t) { mat.uniforms.uAmt.value = amt; mat.uniforms.uTime.value = t; m.visible = amt > 0.001; } };
}

/** Seta 3D simples (corpo + ponta). */
export function arrow3D(len, radius, color, { emissive = true } = {}) {
  const g = new THREE.Group();
  const mat = emissive ? new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false })
    : new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.1, transparent: true });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len * 0.72, 16), mat); body.position.y = len * 0.36; g.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.4, len * 0.28, 20), mat); head.position.y = len * 0.86; g.add(head);
  g.userData.mat = mat; return g;
}
