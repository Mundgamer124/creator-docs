import * as THREE from 'three';

// ================= helpers =================
const QS = new URLSearchParams(location.search);
const W = +(QS.get('w') || 1920), H = Math.round(W * 9 / 16);
const PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = u => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eo = u => { u = clamp(u); return 1 - (1 - u) * (1 - u); };
const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoiseP(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = a => ((a % p) + p) % p; const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
  return lerp(lerp(hash2(x0, y0, s), hash2(x1, y0, s), u), lerp(hash2(x0, y1, s), hash2(x1, y1, s), u), v);
}
function fbmP(x, y, p, o, s) { let t = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * vnoiseP(x * f, y * f, p * f, s + i * 7); n += a; a *= .5; f *= 2; } return t / n; }
const hex = c => new THREE.Color(c);

// ================= renderer =================
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 4000);
scene.fog = new THREE.Fog(0xbcd0e0, 150, 900);

// ================= textures =================
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, rep = [1, 1], srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function noiseTex(size, cells, seed, fn, rep, post) {
  const c = canvas(size, size), g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = fbmP(x / size * cells, y / size * cells, cells, 5, seed);
    const n2 = fbmP(x / size * cells * 4, y / size * cells * 4, cells * 4, 3, seed + 50);
    const r = hash2(x, y, seed + 9);
    const col = fn(n, n2, r, x, y); const i = (y * size + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); if (post) post(g, size);
  return texFrom(c, rep);
}
const mixc = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dirtTex = noiseTex(512, 6, 1, (n, n2, r) => { let c = mixc([118, 86, 56], [170, 134, 94], n); c = mulc(c, .82 + .3 * n2); if (r > .985) c = mulc(c, 1.35); if (r < .012) c = mulc(c, .6); return c; }, [14, 10], (g, s) => {
  const R = rng(5); for (let i = 0; i < 70; i++) { const x = R() * s, y = R() * s, r = 1.5 + R() * 4; g.fillStyle = `rgb(${120 + R() * 60 | 0},${115 + R() * 50 | 0},${105 + R() * 40 | 0})`; g.beginPath(); g.ellipse(x, y, r, r * .7, R() * 3, 0, 7); g.fill(); }
});
const mudTex = noiseTex(512, 5, 2, (n, n2, r) => { let c = mixc([88, 62, 40], [132, 98, 66], n); c = mulc(c, .8 + .35 * n2); if (r > .99) c = mulc(c, 1.5); return c; }, [14, 10]);
const grassTex = noiseTex(512, 6, 3, (n, n2, r) => { let c = mixc([44, 98, 30], [96, 150, 58], n); c = mulc(c, .78 + .38 * n2); if (r > .97) c = mulc(c, 1.25); if (r < .03) c = mulc(c, .7); return c; }, [17.5, 12.5], (g, s) => {
  const R = rng(9); for (let i = 0; i < 5000; i++) { const x = R() * s, y = R() * s; g.strokeStyle = `rgba(${40 + R() * 70 | 0},${100 + R() * 80 | 0},${25 + R() * 40 | 0},.6)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 4, y - 3 - R() * 5); g.stroke(); }
});
const turfTex = noiseTex(512, 8, 4, (n, n2, r, x) => { const light = x < 256; let c = light ? [78, 160, 70] : [60, 136, 58]; c = mulc(c, .92 + .1 * n + .08 * n2); if (r > .96) c = mulc(c, 1.15); if (r < .02) c = mulc(c, .75); return c; }, [6, 5]);
const gravelTex = noiseTex(512, 10, 5, (n, n2, r) => { let c = mixc([112, 106, 96], [168, 160, 146], n2); c = mulc(c, .8 + .25 * n + (r - .5) * .35); return c; }, [17, 12]);
const meadowTex = noiseTex(512, 5, 6, (n, n2, r) => { let c = mixc([62, 104, 38], [126, 146, 66], n); c = mulc(c, .8 + .35 * n2); if (r > .98) c = mulc(c, 1.2); return c; }, [200, 200]);
function softTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') { const c = canvas(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return texFrom(c); }
const puffTex = softTex();
const cloudTex = (() => { const c = canvas(256, 128), g = c.getContext('2d'); const R = rng(77); for (let i = 0; i < 26; i++) { const x = 40 + R() * 176, y = 50 + R() * 40, r = 18 + R() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); } return texFrom(c); })();

// ================= sky & lights =================
const skyU = { top: { value: hex('#3f7fd0') }, hor: { value: hex('#cfe2f2') }, bot: { value: hex('#8a9a8a') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: hex('#fff2d0') }, sunAmt: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform vec3 top,hor,bot,sunCol,sunDir;uniform float sunAmt;varying vec3 vD;
  void main(){float y=vD.y;vec3 c=y>0.?mix(hor,top,pow(clamp(y,0.,1.),.5)):mix(hor,bot,clamp(-y*6.,0.,1.));
  float s=max(dot(normalize(vD),normalize(sunDir)),0.);c+=sunCol*sunAmt*(pow(s,900.)*6.+pow(s,10.)*.3);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
}));
sky.renderOrder = -10; scene.add(sky);
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6a5238, .8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.camera.near = 1; sun.shadow.camera.far = 600;
scene.add(sun, sun.target);
// env map from neutral sky
{
  const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene();
  const s2 = sky.clone(); s2.material = sky.material.clone(); s2.material.uniforms = THREE.UniformsUtils.clone(skyU); s2.material.uniforms.sunAmt.value = 0; es.add(s2);
  scene.environment = pm.fromScene(es, 0, 0.1, 3000).texture; scene.environmentIntensity = .35;
}
// clouds
const clouds = []; { const R = rng(31); for (let i = 0; i < 46; i++) { const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: .9 }); const s = new THREE.Sprite(m); const a = R() * PI * 2, r = 380 + R() * 700; s.userData = { a, r, h: 110 + R() * 160, sc: 160 + R() * 260, sp: .002 + R() * .004 }; s.scale.set(s.userData.sc, s.userData.sc * .45, 1); scene.add(s); clouds.push(s); } }

// ================= materials =================
const M = (c, r = .8, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o));
const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1000);
const CLIP = [cutPlane];

// ================= terrain =================
const LW = 70, LD = 50;
const lotGeo = new THREE.PlaneGeometry(LW, LD, 140, 100); lotGeo.rotateX(-PI / 2);
const lotPos = lotGeo.attributes.position;
let bumpKey = '';
function hNoise(x, z) { return .5 * Math.sin(.45 * x + .3) * Math.sin(.38 * z + 1.1) + .3 * Math.sin(1.1 * x + 2.3 * z) + .2 * Math.sin(2.3 * x - 1.7 * z + .5) + .25 * Math.sin(3.7 * x + .4) * Math.sin(3.1 * z); }
function setBump(amp, frontX, amp2) {
  const key = amp.toFixed(3) + '|' + frontX.toFixed(2) + '|' + amp2.toFixed(3); if (key === bumpKey) return; bumpKey = key;
  for (let i = 0; i < lotPos.count; i++) {
    const x = lotPos.getX(i), z = lotPos.getZ(i);
    const edge = ss(35, 33, Math.abs(x)) * ss(25, 23, Math.abs(z));
    const lv = amp2 * ss(frontX - .5, frontX + 1.5, x);
    lotPos.setY(i, (amp + lv) * hNoise(x, z) * edge);
  }
  lotPos.needsUpdate = true; lotGeo.computeVertexNormals();
}
function overlay(mat, order) { mat.transparent = true; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -order; mat.polygonOffsetUnits = -order * 2; mat.clippingPlanes = CLIP; const m = new THREE.Mesh(lotGeo, mat); m.receiveShadow = true; m.renderOrder = order; scene.add(m); return m; }
const dirtMat = M(0xffffff, 1, 0, { map: dirtTex, clippingPlanes: CLIP });
const dirt = new THREE.Mesh(lotGeo, dirtMat); dirt.receiveShadow = true; scene.add(dirt);
const mud = overlay(M(0xffffff, .42, 0, { map: mudTex, opacity: 0, envMapIntensity: .6 }), 1);
// alpha canvases
const AW = 280, AH = 200;
function alphaCanvas() { const c = canvas(AW, AH); const g = c.getContext('2d'); const img = g.createImageData(AW, AH); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return { c, g, img, t, key: '' }; }
const gA = alphaCanvas(), tA = alphaCanvas();
const grass = overlay(M(0xffffff, .9, 0, { map: grassTex, alphaMap: gA.t }), 2);
const baseL = overlay(M(0xffffff, .95, 0, { map: gravelTex, opacity: 1 }), 3);
const turf = overlay(M(0xffffff, .75, 0, { map: turfTex, alphaMap: tA.t }), 4);
// precomputed noise fields for alpha
const N1 = new Float32Array(AW * AH), N2 = new Float32Array(AW * AH);
for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { N1[y * AW + x] = fbmP(x / AW * 10, y / AH * 7, 10, 4, 21); N2[y * AW + x] = fbmP(x / AW * 14, y / AH * 10, 14, 4, 22); }
const pxX = c => -35 + 70 * (c + .5) / AW, pxZ = r => -25 + 50 * (r + .5) / AH;
function wearField(x, z, n) {
  const g1 = Math.exp(-((x - 26) ** 2 + z * z) / 40), g2 = Math.exp(-((x + 26) ** 2 + z * z) / 40), g3 = Math.exp(-(x * x + z * z) / 30);
  const lane = Math.exp(-(z * z) / 60) * .45;
  return clamp(Math.max(g1, g2, g3 * .9, lane) * (.55 + .7 * n));
}
function grassAlpha(x, z, t, n1, n2) {
  if (t < 18.7 || t > 32.6) return 0;
  const rp = 4.5 * ss(18.75, 19.5, t); const d = Math.hypot(x + 30, z - 10);
  let g = clamp((rp - d + (n1 - .5) * 2) / 1.2);
  const fx = lerp(-42, 42, ease((t - 19.45) / 1.25));
  g = Math.max(g, clamp((fx - x + (n1 - .5) * 10) / 4));
  const dens = ss(19.0, 20.6, t) * .5 + .5; g *= lerp(.75, 1, dens) * (n2 > .35 || t > 20.3 ? 1 : .8);
  const w = ss(25.4, 30.2, t); const W = wearField(x, z, n2);
  g *= 1 - clamp((w * .92 - (1 - W)) * 3.2);
  if (t > 31.05) { const rx = lerp(-40, 40, (t - 31.05) / 1.3); g *= clamp((x - rx) / 1.5); }
  return clamp(g);
}
// turf strips
const NS = 12, SW = LW / NS;
const stripX = k => -35 + SW * (k + .5);
function stripProg(k, t) {
  if (t < 32.3) return 0;
  if (t < 50.9) {
    if (t < 34.2) { // close-up period
      if (k === 6) return (12 + (t - 32.3) * 2 + 25) / 50;
      if (k === 5 || k < 5) return 1;
      if (k === 7) return (-2 + (t - 32.3) * 2 + 25) / 50;
      return clamp(((t - 32.3) / 4.3) * 1.2 - (k - 8) * .1);
    }
    const p = clamp((t - 33.4) / 3.4); return Math.max(k <= 5 ? 1 : 0, clamp(p * 1.5 - (k / 11) * .5), k === 6 ? (16 + 25) / 50 : 0, k === 7 ? (2 + 25) / 50 : 0);
  }
  if (t < 54.7) return 0;
  const p = clamp((t - 54.7) / 2.2); return clamp(p * 1.5 - (k / 11) * .5);
}
function turfAlpha(x, z, t, sp) { const k = clamp(Math.floor((x + 35) / SW), 0, NS - 1); const p = sp[k]; const fz = -25 + p * 50; return p >= 1 ? 1 : (p <= 0 ? 0 : clamp((fz - z) / .15)); }
function updateAlpha(A, key, fn) {
  if (A.key === key) return; A.key = key; const d = A.img.data;
  for (let r = 0; r < AH; r++) { const z = pxZ(r); for (let c = 0; c < AW; c++) { const i = r * AW + c; const v = fn(pxX(c), z, N1[i], N2[i]) * 255; const j = i * 4; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; } }
  A.g.putImageData(A.img, 0, 0); A.t.needsUpdate = true;
}
// lines
const LC = canvas(2480, 1680); const LCg = LC.getContext('2d'); const linesTex = texFrom(LC, [1, 1]);
const linesMat = new THREE.MeshStandardMaterial({ map: linesTex, transparent: true, depthWrite: false, roughness: .7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, clippingPlanes: CLIP });
const linesMesh = new THREE.Mesh(new THREE.PlaneGeometry(62, 42), linesMat); linesMesh.rotation.x = -PI / 2; linesMesh.position.y = .012; linesMesh.renderOrder = 6; linesMesh.receiveShadow = true; scene.add(linesMesh);
const segs = [];
{
  const P = (pts) => { for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]); };
  P([[0, 20], [0, -20]]);
  P([[-30, -20], [30, -20], [30, 20], [-30, 20], [-30, -20]]);
  const circ = (cx, cz, r, a0, a1, n) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } P(p); };
  circ(0, 0, 5, 0, PI * 2, 48);
  for (const s of [1, -1]) { P([[30 * s, -10], [21 * s, -10], [21 * s, 10], [30 * s, 10]]); P([[30 * s, -4.5], [27 * s, -4.5], [27 * s, 4.5], [30 * s, 4.5]]); circ(s * 24, 0, 5, s > 0 ? PI - .93 : -.93, s > 0 ? PI + .93 : .93, 16); circ(24 * s, 0, .15, 0, 7, 8); }
  circ(0, 0, .2, 0, 7, 8);
}
const segLen = segs.map(s => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1])); const L0 = segLen[0]; const LT = segLen.reduce((a, b) => a + b, 0);
let linesKey = -1;
function drawLines(len) {
  const k = Math.round(len * 10); if (k === linesKey) return; linesKey = k;
  const g = LCg; g.clearRect(0, 0, 2480, 1680); g.strokeStyle = '#f4f6f2'; g.lineWidth = 5.2; g.lineCap = 'round';
  const tx = x => (x + 31) * 40, tz = z => (z + 21) * 40; let rem = len; g.beginPath();
  for (let i = 0; i < segs.length && rem > 0; i++) { const [a, b] = segs[i]; const u = Math.min(1, rem / segLen[i]); rem -= segLen[i]; g.moveTo(tx(a[0]), tz(a[1])); g.lineTo(tx(lerp(a[0], b[0], u)), tz(lerp(a[1], b[1], u))); }
  g.stroke(); linesTex.needsUpdate = true;
}
function linesTip(len) { let rem = len; for (let i = 0; i < segs.length; i++) { if (rem <= segLen[i]) { const u = rem / segLen[i]; const [a, b] = segs[i]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[0] - a[0], b[1] - a[1])]; } rem -= segLen[i]; } return null; }
// meadow
{
  const sh = new THREE.Shape([new THREE.Vector2(-3000, -3000), new THREE.Vector2(3000, -3000), new THREE.Vector2(3000, 3000), new THREE.Vector2(-3000, 3000)]);
  sh.holes.push(new THREE.Path([new THREE.Vector2(-35, -25), new THREE.Vector2(-35, 25), new THREE.Vector2(35, 25), new THREE.Vector2(35, -25)]));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-PI / 2);
  meadowTex.repeat.set(1 / 8, 1 / 8);
  const m = new THREE.Mesh(g, M(0xffffff, 1, 0, { map: meadowTex })); m.position.y = -.01; m.receiveShadow = true; scene.add(m);
}
// hills
{ const R = rng(44); for (let i = 0; i < 26; i++) { const a = R() * PI * 2; const r = 520 + R() * 600; const s = 120 + R() * 220; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), M(new THREE.Color().setHSL(.26 + R() * .06, .35, .22 + R() * .1), 1)); h.position.set(Math.cos(a) * r, -s * .05, Math.sin(a) * r); h.scale.set(s * 1.6, s * (.22 + R() * .2), s); scene.add(h); } }
// trees (instanced)
const treeGroup = new THREE.Group(); scene.add(treeGroup);
function addTree(x, z, s, col) {
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(.25 * s, .4 * s, 4 * s, 8), M('#5a4128', 1)); tr.position.set(x, 2 * s, z); tr.castShadow = true; treeGroup.add(tr);
  const R = rng((x * 13 + z * 7) | 0);
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), M(col || new THREE.Color().setHSL(.25 + R() * .07, .45, .22 + R() * .08), .95, 0, { flatShading: true })); const r = (1.8 + R() * 1.3) * s; f.scale.setScalar(r); f.position.set(x + (R() - .5) * 2.6 * s, (4.4 + R() * 2.2) * s, z + (R() - .5) * 2.6 * s); f.castShadow = true; treeGroup.add(f); }
}
{
  const R = rng(12); let n = 0;
  while (n < 90) { const x = (R() - .5) * 420, z = (R() - .5) * 420; if (Math.abs(x) < 62 && Math.abs(z) < 50) continue; if (Math.hypot(x, z) < 70) continue; addTree(x, z, .8 + R() * .7); n++; }
  addTree(-66, -56, 2.1, '#3d6e27'); // landmark big tree
}
// landmark house + water tower
{
  const h = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 8), M('#efe4cf', .9)); body.position.y = 2.5; body.castShadow = true; h.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 7.6, 3.6, 4, 1), M('#b03a26', .8)); roof.rotation.y = PI / 4; roof.scale.set(1, 1, .8); roof.position.y = 6.8; roof.castShadow = true; h.add(roof);
  for (const x of [-2.5, 2.5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, .1), M('#38506a', .3)); w.position.set(x, 2.8, 4.02); h.add(w); }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, .1), M('#6b4026')); door.position.set(0, 1.1, 4.02); h.add(door);
  h.position.set(58, 0, -60); h.rotation.y = -.4; scene.add(h);
  const wt = new THREE.Group(); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 18, 6), M('#8d949b', .6, .4)); l.position.set(x, 9, z); wt.add(l); }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 6, 20), M('#dfe7ee', .5, .3)); tank.position.y = 21; tank.castShadow = true; wt.add(tank); const cap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 20), M('#2f6fae', .6)); cap.position.y = 25.2; wt.add(cap);
  wt.position.set(-30, 0, -95); scene.add(wt);
  // distant village
  const R = rng(3); for (let i = 0; i < 14; i++) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 6), M(['#e9dcc4', '#d9c7a4', '#f1ede3', '#cfd7d8'][i % 4])); b.position.y = 2; g.add(b); const r = new THREE.Mesh(new THREE.CylinderGeometry(0, 5.2, 2.8, 4, 1), M(['#a5432b', '#8c3a26', '#6d6a64'][i % 3])); r.rotation.y = PI / 4; r.position.y = 5.4; g.add(r); const a = -.3 - R() * 2.6; const rr = 140 + R() * 60; g.position.set(Math.cos(a) * rr * 1.2, 0, Math.sin(a) * rr); g.rotation.y = R() * 3; scene.add(g); }
}
// rocks on dirt
const rocks = new THREE.Group(); scene.add(rocks);
{ const R = rng(8); for (let i = 0; i < 70; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.08 + R() * .18, 0), M(new THREE.Color().setHSL(.08, .1, .35 + R() * .2), 1, 0, { flatShading: true })); r.position.set((R() - .5) * 66, .03, (R() - .5) * 46); r.rotation.set(R() * 3, R() * 3, 0); r.scale.y = .6; r.castShadow = true; rocks.add(r); } }

// puddles
function puddleSet(seed, n, colr, area, clip) {
  const R = rng(seed); const arr = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Shape(); const k = 10, r0 = .8 + R() * 2.2; const ph = R() * 6;
    for (let j = 0; j <= k; j++) { const a = j / k * PI * 2; const r = r0 * (1 + .25 * Math.sin(a * 2 + ph) + .15 * Math.sin(a * 3 + ph * 2)); j ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ShapeGeometry(s, 4); g.rotateX(-PI / 2);
    const m = new THREE.Mesh(g, M(colr, .04, .5, { transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16, clippingPlanes: clip ? CLIP : null, envMapIntensity: 1.6 }));
    m.position.set(area[0] + R() * area[1], .14, area[2] + R() * area[3]); m.renderOrder = 7; m.userData.s = .6 + R() * .4; scene.add(m); arr.push(m);
  }
  return arr;
}
const mudPud = puddleSet(14, 16, '#4b3a2c', [-30, 60, -20, 40], true);
const turfPud = puddleSet(15, 12, '#56707f', [-28, 56, -20, 23], true);
turfPud.push(...puddleSet(16, 1, '#56707f', [-4.5, .1, -1.8, .1], true)); turfPud[turfPud.length - 1].scale.setScalar(1.4);
// ripples
const ripG = new THREE.RingGeometry(.85, 1, 24); ripG.rotateX(-PI / 2);
const ripples = new THREE.InstancedMesh(ripG, new THREE.MeshBasicMaterial({ color: 0xdde8f0, transparent: true, opacity: .35, depthWrite: false, clippingPlanes: CLIP }), 260); ripples.renderOrder = 8; scene.add(ripples);
const ripData = []; { const R = rng(17); for (let i = 0; i < 260; i++) ripData.push({ x: R(), z: R(), ph: R(), sp: .8 + R() * .6 }); }
// rain
const RAIN = 6000; const rainGeo = new THREE.BufferGeometry(); const rainArr = new Float32Array(RAIN * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: .45, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
const rainSeed = []; { const R = rng(55); for (let i = 0; i < RAIN; i++) rainSeed.push([R() * 2 - 1, R() * 2 - 1, R(), .8 + R() * .4]); }

// ================= characters =================
const GEO = {
  pelvis: (() => { const g = new THREE.CapsuleGeometry(.14, .12, 4, 12); g.rotateZ(PI / 2); return g; })(),
  torso: new THREE.CapsuleGeometry(.18, .3, 6, 16), neck: new THREE.CylinderGeometry(.055, .06, .14, 10),
  skull: new THREE.SphereGeometry(.125, 24, 18), hair: new THREE.SphereGeometry(.133, 24, 12, 0, PI * 2, 0, PI * .55),
  afro: new THREE.SphereGeometry(.16, 18, 12), eye: new THREE.SphereGeometry(.024, 12, 8), pupil: new THREE.SphereGeometry(.0125, 8, 6),
  brow: new THREE.BoxGeometry(.05, .011, .012), nose: new THREE.SphereGeometry(.02, 8, 6), ear: new THREE.SphereGeometry(.026, 8, 6),
  smile: new THREE.TorusGeometry(.032, .0075, 6, 14, PI), mouthO: new THREE.SphereGeometry(.021, 10, 8),
  uarm: new THREE.CapsuleGeometry(.05, .2, 4, 10), sleeve: new THREE.CapsuleGeometry(.066, .09, 4, 10), farm: new THREE.CapsuleGeometry(.045, .18, 4, 10),
  hand: new THREE.SphereGeometry(.05, 10, 8), thigh: new THREE.CapsuleGeometry(.075, .26, 4, 10), shortleg: new THREE.CapsuleGeometry(.093, .12, 4, 10),
  shin: new THREE.CapsuleGeometry(.058, .28, 4, 10), shoe: new THREE.BoxGeometry(.11, .085, .27), helmet: new THREE.SphereGeometry(.15, 20, 10, 0, PI * 2, 0, PI * .5),
  brim: new THREE.CylinderGeometry(.175, .175, .012, 20), band: new THREE.CylinderGeometry(.215, .215, .045, 20, 1, true), pony: new THREE.SphereGeometry(.06, 10, 8),
};
const MUD = hex('#4e3524');
const eyeM = M('#f8f8f4', .3), pupilM = M('#1c1612', .2), mouthM = M('#5a1f1f', .6), reflM = M('#e8e86a', .4, 0, { emissive: '#666620' });
class Person {
  constructor(o) {
    this.o = o; const g = this.root = new THREE.Group(); scene.add(g);
    const skin = M(o.skin, .62), skinD = M(new THREE.Color(o.skin).multiplyScalar(.85), .7);
    this.jer = M(o.jersey, .85); this.sh = M(o.shorts, .85); this.so = M(o.socks, .85); const shoe = M(o.shoe, .45); const hairM = M(o.hair, .9);
    this.cols = { jer: hex(o.jersey), sh: hex(o.shorts), so: hex(o.socks) };
    const add = (p, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.scale.set(sx, sy, sz); e.castShadow = true; p.add(e); return e; };
    const worker = o.kind === 'worker';
    const legM = worker ? this.sh : skin, armM = worker ? M(o.shirt || '#8f8f86', .85) : skin;
    const hips = this.hips = new THREE.Group(); hips.position.y = .95; g.add(hips);
    add(hips, GEO.pelvis, this.sh, 0, .02, 0, 1, 1, .8);
    const spine = this.spine = new THREE.Group(); spine.position.y = .06; hips.add(spine);
    add(spine, GEO.torso, this.jer, 0, .27, 0, 1.15, 1, .72);
    if (worker) { add(spine, GEO.band, reflM, 0, .2, 0, 1.12, 1, .78); add(spine, GEO.band, reflM, 0, .34, 0, 1.12, 1, .78); }
    add(spine, GEO.neck, skin, 0, .6, 0);
    const head = this.head = new THREE.Group(); head.position.y = .62; spine.add(head);
    add(head, GEO.skull, skin, 0, .13, 0, .92, 1.08, 1);
    if (worker) { add(head, GEO.helmet, M(o.helmet || '#f4c20d', .4), 0, .15, 0, 1, 1.05, 1.05); add(head, GEO.brim, M(o.helmet || '#f4c20d', .4), 0, .155, .02); }
    else if (o.hairStyle === 'afro') add(head, GEO.afro, hairM, 0, .18, -.02, 1, .85, 1);
    else if (o.hairStyle !== 'bald') { add(head, GEO.hair, hairM, 0, .145, -.012, .96, 1.05, 1.02); if (o.hairStyle === 'pony') add(head, GEO.pony, hairM, 0, .13, -.15); }
    for (const s of [1, -1]) { add(head, GEO.ear, skinD, s * .115, .125, 0, .5, 1, .8); }
    this.eyes = []; for (const s of [1, -1]) { const e = new THREE.Group(); e.position.set(s * .042, .14, .108); head.add(e); add(e, GEO.eye, eyeM); add(e, GEO.pupil, pupilM, 0, 0, .017); this.eyes.push(e); }
    this.brows = []; for (const s of [1, -1]) { this.brows.push(add(head, GEO.brow, hairM, s * .043, .178, .118)); }
    add(head, GEO.nose, skinD, 0, .115, .128, 1, 1.2, 1);
    this.smile = add(head, GEO.smile, mouthM, 0, .07, .113); this.smile.rotation.z = PI;
    this.mouthO = add(head, GEO.mouthO, M('#3a1414', .7), 0, .066, .112, 1.1, 1, .45);
    this.sh_ = []; this.el = []; this.hand = [];
    for (const s of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(s * .22, .5, 0); spine.add(sh); this.sh_.push(sh);
      add(sh, GEO.uarm, armM, 0, -.15, 0); add(sh, GEO.sleeve, this.jer, 0, -.07, 0);
      const el = new THREE.Group(); el.position.y = -.3; sh.add(el); this.el.push(el);
      add(el, GEO.farm, armM, 0, -.13, 0); const hd = new THREE.Group(); hd.position.y = -.27; el.add(hd); add(hd, GEO.hand, worker ? M('#c9a227', .8) : skin, 0, 0, 0, .8, 1, .65); this.hand.push(hd);
    }
    this.th = []; this.kn = [];
    for (const s of [1, -1]) {
      const hp = new THREE.Group(); hp.position.set(s * .1, 0, 0); hips.add(hp); this.th.push(hp);
      add(hp, GEO.thigh, legM, 0, -.21, 0); add(hp, GEO.shortleg, this.sh, 0, -.08, 0);
      const kn = new THREE.Group(); kn.position.y = -.42; hp.add(kn); this.kn.push(kn);
      add(kn, GEO.shin, worker ? this.sh : this.so, 0, -.2, 0);
      const ft = new THREE.Group(); ft.position.y = -.42; kn.add(ft); add(ft, GEO.shoe, shoe, 0, -.06, .05);
    }
    this.blinkOff = (o.seed || 0) * 1.37;
    if (o.prop === 'rake') { const r = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.7, 6), M('#a7834f')); st.position.y = -.2; r.add(st); const hd = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .08), M('#555b60', .5, .6)); hd.position.y = -1.05; r.add(hd); r.rotation.x = 1.0; this.hand[1].add(r); }
  }
  set(s) {
    const g = this.root; g.visible = s.vis !== false; if (!g.visible) return;
    g.position.set(s.x || 0, s.y || 0, s.z || 0); g.rotation.set(0, s.ry || 0, 0);
    const a = s.run || 0, ph = s.ph || 0;
    let tL = -Math.sin(ph) * .8 * a, tR = Math.sin(ph) * .8 * a;
    let kL = (Math.max(0, Math.cos(ph)) * 1.25 + .1) * a, kR = (Math.max(0, -Math.cos(ph)) * 1.25 + .1) * a;
    let sLx = Math.sin(ph) * .65 * a, sRx = -Math.sin(ph) * .65 * a, sLz = .1, sRz = -.1, eL = -.15 - .9 * a, eR = -.15 - .9 * a;
    let lean = .14 * a, hy = .95 - .05 * a + Math.abs(Math.cos(ph)) * .06 * a, hipRx = 0, hipRz = 0, headX = s.headX || 0, headY = s.headY || 0;
    if (s.kick != null && s.kick >= 0 && s.kick <= 1) {
      const k = s.kick; let t, kn;
      if (k < .45) { const u = ss(0, .45, k); t = lerp(tR, .95, u); kn = lerp(kR, 1.45, u); }
      else if (k < .62) { const u = ss(.45, .62, k); t = lerp(.95, -1.25, u); kn = lerp(1.45, .1, u); }
      else { const u = ss(.62, 1, k); t = lerp(-1.25, tR, u); kn = lerp(.15, kR, u); }
      tR = t; kR = kn; const ar = Math.sin(k * PI); sLz += .8 * ar; sRz -= .5 * ar; tL = lerp(tL, .1, ar); lean += .1 * ar;
    }
    const kn = s.kneel || 0, wk = s.work || 0;
    if (kn > 0) {
      tL = lerp(tL, -1.45, kn); kL = lerp(kL, 1.5, kn); tR = lerp(tR, .05, kn); kR = lerp(kR, 1.55, kn); hy = lerp(hy, .52, kn); lean = lerp(lean, .55, kn);
      sLx = lerp(sLx, -.95 + .35 * Math.sin(wk), kn); sRx = lerp(sRx, -.95 + .35 * Math.sin(wk + 1.7), kn); eL = lerp(eL, -.5, kn); eR = lerp(eR, -.5 - .3 * Math.sin(wk), kn); headX = lerp(headX, .35, kn);
    }
    if (s.sit) { tL = tR = -1.5; kL = kR = 1.5; hy = .5 + (s.sitH || 0); sLx = sRx = -1.0; eL = eR = -.6; lean = .05; }
    const pu = s.push || 0; if (pu > 0) { sLx = lerp(sLx, -1.35, pu); sRx = lerp(sRx, -1.35, pu); eL = lerp(eL, -.3, pu); eR = lerp(eR, -.3, pu); lean = lerp(lean, .38, pu); }
    const rk = s.rake || 0; if (rk > 0) { const c = Math.sin(wk); sLx = lerp(sLx, -.75 + .35 * c, rk); sRx = lerp(sRx, -.55 + .35 * c, rk); eL = lerp(eL, -.6, rk); eR = lerp(eR, -.5, rk); lean = lerp(lean, .25 + .1 * c, rk); }
    const au = s.armsUp || 0; if (au > 0) { sLz = lerp(sLz, 2.65, au); sRz = lerp(sRz, -2.65, au); sLx = lerp(sLx, -.25, au); sRx = lerp(sRx, -.25, au); eL = lerp(eL, -.25 - (s.headHands || 0) * 1.6, au); eR = lerp(eR, -.25 - (s.headHands || 0) * 1.6, au); }
    const pt = s.point || 0; if (pt > 0) { sRx = lerp(sRx, -2.95, pt); sRz = lerp(sRz, -.35, pt); eR = lerp(eR, -.1, pt); headX = lerp(headX, -.2, pt); }
    const sl = s.slide || 0; // arms out balancing
    if (sl > 0) { sLz = lerp(sLz, 1.3, sl); sRz = lerp(sRz, -1.3, sl); }
    const f = s.fall || 0;
    if (f > 0) { const fe = ease(f); hipRx = -1.42 * fe; hy = lerp(hy, .2, fe); tL = lerp(tL, -1.1, fe); tR = lerp(tR, -.7, fe); kL = lerp(kL, .5, fe); kR = lerp(kR, .9, fe); sLz = lerp(sLz, 1.5, fe); sRz = lerp(sRz, -1.4, fe); sLx = lerp(sLx, -.6, fe); sRx = lerp(sRx, -.9, fe); lean = lerp(lean, -.1, fe); headX = lerp(headX, .5, fe); }
    if (s.dive) { hipRz = s.dive; }
    const j = s.jump || 0; g.position.y += j * .45; if (j > 0) { kL += .5 * j; kR += .5 * j; tL -= .3 * j; tR -= .3 * j; }
    this.hips.position.y = hy; this.hips.rotation.set(hipRx, 0, hipRz); this.spine.rotation.x = lean;
    this.th[0].rotation.x = tL; this.th[1].rotation.x = tR; this.kn[0].rotation.x = kL; this.kn[1].rotation.x = kR;
    this.sh_[0].rotation.set(sLx, 0, sLz); this.sh_[1].rotation.set(sRx, 0, sRz); this.el[0].rotation.x = eL; this.el[1].rotation.x = eR;
    this.head.rotation.set(headX, headY, 0);
    // face
    const ex = s.expr || 'smile';
    const bl = ((s.t || 0) + this.blinkOff) % 3.3 < .12 ? .12 : 1;
    for (const e of this.eyes) e.scale.set(1, (ex === 'surprise' ? 1.25 : 1) * bl, 1);
    this.smile.visible = ex === 'smile' || ex === 'frown' || ex === 'neutral' || ex === 'happy';
    this.smile.rotation.z = ex === 'frown' ? 0 : PI; this.smile.position.y = ex === 'frown' ? .052 : .07;
    this.smile.scale.set(ex === 'happy' ? 1.25 : 1, ex === 'neutral' ? .25 : 1, 1);
    this.mouthO.visible = ex === 'surprise' || ex === 'effort' || ex === 'happy';
    this.mouthO.scale.set(ex === 'effort' ? 1.3 : 1.1, ex === 'surprise' ? 1.4 : (ex === 'happy' ? .8 : .6), .45); this.mouthO.position.y = ex === 'happy' ? .072 : .066;
    const bu = ex === 'surprise' || ex === 'happy' ? .012 : 0; const ang = ex === 'frown' || ex === 'effort' ? .3 : (ex === 'surprise' ? -.15 : 0);
    this.brows[0].position.y = this.brows[1].position.y = .178 + bu; this.brows[0].rotation.z = ang; this.brows[1].rotation.z = -ang;
    // dirt
    const d = s.dirt || 0;
    this.jer.color.copy(this.cols.jer).lerp(MUD, d * .6); this.sh.color.copy(this.cols.sh).lerp(MUD, d * .85); this.so.color.copy(this.cols.so).lerp(MUD, d * .9);
  }
}
const SK = ['#f1c9a5', '#8d5a3b', '#c99470', '#5e3b26', '#e2b48c', '#a8714a', '#f3d2b3', '#6f4630', '#d6a179', '#3f2a1d'];
const HR = ['#2b1d12', '#111', '#6b3f1e', '#151515', '#c9a15a', '#1d1d1d', '#a0521f', '#111', '#3a2614', '#0e0e0e'];
const HS = ['short', 'afro', 'short', 'bald', 'pony', 'short', 'short', 'afro', 'short', 'short'];
const players = [];
for (let i = 0; i < 10; i++) { const red = i < 5; players.push(new Person({ kind: 'player', seed: i, skin: SK[i], hair: HR[i], hairStyle: HS[i], jersey: red ? '#c8302c' : '#2456c9', shorts: red ? '#f4f4f0' : '#1b2a55', socks: red ? '#c8302c' : '#f0f0ee', shoe: red ? '#1a1a1a' : '#f2f2f2' })); }
const workers = [];
const WS = ['#c99470', '#5e3b26', '#f1c9a5', '#8d5a3b', '#a8714a', '#e2b48c'];
for (let i = 0; i < 6; i++) workers.push(new Person({ kind: 'worker', seed: 20 + i, skin: WS[i], hair: '#222', jersey: '#ff7a1a', shorts: '#2d3b52', socks: '#2d3b52', shoe: '#5a3d22', shirt: '#7d8a99', helmet: i % 3 === 2 ? '#f4f4f4' : '#f4c20d', prop: i >= 3 && i <= 4 ? 'rake' : null }));
// ball
const ballTex = (() => { const c = canvas(256, 128), g = c.getContext('2d'); g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1b1b1b'; const R = rng(4); for (let i = 0; i < 12; i++) { const x = (i % 6) * 43 + (i > 5 ? 21 : 0), y = i > 5 ? 90 : 38; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); } g.fill(); } return texFrom(c); })();
const ballMat = M(0xffffff, .45, 0, { map: ballTex });
const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 24, 16), ballMat); ball.castShadow = true; scene.add(ball);

// ================= props / structures =================
function woodGoal(x) { const g = new THREE.Group(); const m = M('#7a5a36', .95); for (const z of [-2, 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 1.8, 6), m); p.position.set(0, .9, z); p.rotation.z = (z > 0 ? .04 : -.03); p.castShadow = true; g.add(p); } const c = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.3, 6), m); c.rotation.x = PI / 2; c.position.y = 1.78; c.castShadow = true; g.add(c); g.position.x = x; scene.add(g); return g; }
const woodGoals = [woodGoal(-28), woodGoal(28)];
// pro goals
const goalM = M('#ffffff', .35, .1);
function proGoal(side) {
  const outer = new THREE.Group(); outer.position.set(30 * side, 0, 0); outer.rotation.y = side > 0 ? 0 : PI; scene.add(outer);
  const inner = new THREE.Group(); outer.add(inner);
  const cyl = (a, b, r = .06) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const l = A.distanceTo(B); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), goalM); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; inner.add(m); };
  const w = 3.1, h = 2.2, dp = 1.8;
  cyl([0, 0, -w], [0, h, -w], .07); cyl([0, 0, w], [0, h, w], .07); cyl([0, h, -w], [0, h, w], .07);
  cyl([dp, 0, -w], [dp, 0, w], .03); cyl([0, h, -w], [dp * .5, h, -w], .03); cyl([0, h, w], [dp * .5, h, w], .03); cyl([dp * .5, h, -w], [dp, 0, -w], .03); cyl([dp * .5, h, w], [dp, 0, w], .03); cyl([dp * .5, h, -w], [dp * .5, h, w], .03);
  // net
  const pts = []; const st = .18;
  const quad = (p0, p1, p2) => { // grid on parallelogram p0 + a*(p1-p0) + b*(p2-p0)
    const A = new THREE.Vector3(...p0), U = new THREE.Vector3(...p1).sub(A), V = new THREE.Vector3(...p2).sub(A); const nu = Math.ceil(U.length() / st), nv = Math.ceil(V.length() / st);
    for (let i = 0; i <= nu; i++) { const a = A.clone().addScaledVector(U, i / nu); pts.push(a, a.clone().add(V)); }
    for (let j = 0; j <= nv; j++) { const a = A.clone().addScaledVector(V, j / nv); pts.push(a, a.clone().add(U)); }
  };
  quad([dp * .5, h, -w], [dp * .5, h, w], [dp, 0, -w]); quad([0, h, -w], [0, h, w], [dp * .5, h, -w]);
  for (const z of [-w, w]) { const p = []; const nx = 12, ny = 12; for (let i = 0; i <= ny; i++) { const y = h * i / ny; const xm = dp * .5 + (dp * .5) * (1 - y / h) * 1; p.push(new THREE.Vector3(0, y, z), new THREE.Vector3(y > 0 ? (y < h ? xm : dp * .5) : dp, y, z)); } for (let i = 0; i <= nx; i++) { const x = dp * i / nx; const yt = x < dp * .5 ? h : h * (1 - (x - dp * .5) / (dp * .5)); p.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, yt, z)); } pts.push(...p); }
  const ng = new THREE.BufferGeometry().setFromPoints(pts); const net = new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); inner.add(net);
  return { outer, inner, net };
}
const goals = [proGoal(1), proGoal(-1)];
// dugouts
function dugout(x) {
  const g = new THREE.Group(); const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, .15), M('#d9dde2', .5, .2)); wall.position.set(0, 1.1, .8); g.add(wall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 5, 24, 1, true, -PI / 2, PI / 2), M('#a8d4ff', .1, 0, { transparent: true, opacity: .45, side: THREE.DoubleSide })); roof.rotation.z = PI / 2; roof.position.set(0, .5, .8); g.add(roof);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(.1, 2.2, 1.7), M('#d9dde2', .5, .2)); sd.position.set(s * 2.5, 1.1, 0); g.add(sd); }
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .5), M('#1f4fb0', .4)); s.position.set(-1.9 + i * .76, .45, .45); s.castShadow = true; g.add(s); const b = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .1), M('#1f4fb0', .4)); b.position.set(-1.9 + i * .76, .9, .7); g.add(b); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, 0, 23); scene.add(g); return g;
}
const dugouts = [dugout(-7.5), dugout(7.5)];
// light towers
const lampOn = M('#333', .4, .3, { emissive: '#fff6dd', emissiveIntensity: 0 });
function tower(x, z) {
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .7, 30, 10), M('#9aa3ab', .4, .7)); pole.position.y = 15; pole.castShadow = true; g.add(pole);
  const head = new THREE.Group(); head.position.y = 30.5; g.add(head); const fr = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, .4), M('#5f666d', .5, .6)); head.add(fr);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1, .85, .2), lampOn); l.position.set(-1.8 + i * 1.2, -1.05 + j * 1.05, .3); head.add(l); }
  head.rotation.x = .45; g.position.set(x, 0, z); g.lookAt(0, 0, 0); g.rotation.x = 0; g.rotation.z = 0; g.rotation.y = Math.atan2(-x, -z); scene.add(g);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xfff3d0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); flare.scale.set(14, 10, 1); flare.position.set(0, 30.5, .8); g.add(flare);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(16, 44, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(0, 30.5, 0); g.add(beam);
  const dir = new THREE.Vector3(-x, -30, -z).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); const inv = g.quaternion.clone().invert(); beam.quaternion.copy(inv.multiply(q)); beam.position.add(new THREE.Vector3(0, -1, 0).applyQuaternion(beam.quaternion).multiplyScalar(22));
  return { g, flare, beam };
}
const towers = [tower(46, -36), tower(-46, -36), tower(46, 36), tower(-46, 36)];
const spotL = []; for (const tw of towers) { const s = new THREE.SpotLight(0xfff1d8, 0, 160, .55, .6, 0); s.position.set(tw.g.position.x * .95, 30, tw.g.position.z * .95); s.target.position.set(0, 0, 0); scene.add(s, s.target); spotL.push(s); }
// stadium
const stadium = new THREE.Group(); scene.add(stadium);
const tierParts = [], colParts = [], roofParts = [], accessParts = [], crowdSlots = [];
const seatCols = ['#1f4fb0', '#e8e8e8', '#1f4fb0', '#d33b2c'];
function stand(cx, cz, len, ry, tiers) {
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; stadium.add(g);
  // local: +z away from field, x along length
  const conc = M('#b9b4aa', .9);
  for (let i = 0; i < tiers; i++) {
    const h = .55 * (i + 1) + .4; const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, 1.0), i % 2 ? conc : M(seatCols[(i >> 1) % 4], .6)); m.position.set(0, h / 2, i * 1.0 + .5); m.castShadow = m.receiveShadow = true; g.add(m); tierParts.push({ m, i, h, n: tiers });
    for (let k = 0; k < len / .75 - 1; k++) crowdSlots.push({ g, x: -len / 2 + .6 + k * .75, y: h, z: i * 1.0 + .45 });
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(len, .55 * tiers + 3, .4), M('#d8d4cc', .8)); back.position.set(0, (.55 * tiers + 3) / 2, tiers + .2); back.castShadow = true; g.add(back); tierParts.push({ m: back, i: tiers, h: .55 * tiers + 3, n: tiers });
  for (let k = 0; k <= 6; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 16, 8), M('#e9e9e9', .5, .3)); c.position.set(-len / 2 + k * len / 6, 8, tiers + .8); c.castShadow = true; g.add(c); colParts.push({ m: c, k }); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .4, tiers + 5), M('#f2f2f0', .5, .2)); roof.position.set(0, 16.2, tiers / 2 - 1); roof.rotation.x = -.06; roof.castShadow = true; g.add(roof); roofParts.push(roof);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .8, .3), M('#c0c4c9', .4, .6)); tr.position.set(0, 15.6, -2.4); g.add(tr); roofParts.push(tr);
  // access stairs behind
  for (const sx of [-len / 3, len / 3]) { const sg = new THREE.Group(); for (let s = 0; s < 12; s++) { const st = new THREE.Mesh(new THREE.BoxGeometry(3, .55 * (s + 1), .9), M('#a9a49a', .9)); st.position.set(sx, .55 * (s + 1) / 2, tiers + 1.2 + (11 - s) * .9); st.castShadow = true; sg.add(st); } g.add(sg); accessParts.push(sg); }
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(len + 14, 16), M('#9c9a95', .95)); plaza.rotation.x = -PI / 2; plaza.position.set(0, .02, tiers + 8); plaza.receiveShadow = true; g.add(plaza); accessParts.push(plaza);
  for (const sx of [-len / 6, len / 6]) { const gate = new THREE.Group(); for (const o of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 4, .4), M('#d33b2c', .6)); p.position.set(sx + o, 2, tiers + 13); gate.add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(3.6, .6, .5), M('#d33b2c', .6)); b.position.set(sx, 4.2, tiers + 13); gate.add(b); g.add(gate); accessParts.push(gate); }
  return g;
}
stand(0, 27, 76, 0, 12); stand(0, -27, 76, PI, 12); stand(37, 0, 54, PI / 2, 12); stand(-37, 0, 54, -PI / 2, 12);
// tunnel (south stand, x=0)
const tunnel = new THREE.Group(); { const d = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, .3), M('#151515', 1)); d.position.y = 1.3; tunnel.add(d); for (const x of [-1.8, 1.8]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.4, 3, .5), M('#c8302c', .5)); f.position.set(x, 1.5, 0); tunnel.add(f); } const tp = new THREE.Mesh(new THREE.BoxGeometry(4, .4, .5), M('#c8302c', .5)); tp.position.y = 3.1; tunnel.add(tp); } tunnel.position.set(0, 0, 26.85); stadium.add(tunnel);
const screen = new THREE.Mesh(new THREE.BoxGeometry(12, 6, .5), M('#111', .4, 0, { emissive: '#2a5fd0', emissiveIntensity: .6 })); screen.position.set(44, 22, -30); screen.rotation.y = -PI / 4; stadium.add(screen);
const screenPole = new THREE.Mesh(new THREE.BoxGeometry(.8, 19, .8), M('#888')); screenPole.position.set(44, 9.5, -30); stadium.add(screenPole);
// crowd
const crowdBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.2, .35, 3, 8), M(0xffffff, .8), crowdSlots.length);
const crowdHead = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), M(0xffffff, .7), crowdSlots.length);
{ const R = rng(66); const pal = ['#c8302c', '#c8302c', '#2456c9', '#f4f4f0', '#f2c230', '#1d1d1d', '#c8302c', '#3a8f3c', '#2456c9']; const c = new THREE.Color();
  crowdSlots.forEach((s, i) => { s.ph = R() * 6; s.jit = (R() - .5) * .2; c.set(pal[(R() * pal.length) | 0]); crowdBody.setColorAt(i, c); c.set(SK[(R() * 10) | 0]); crowdHead.setColorAt(i, c); s.on = R() < .9; }); }
scene.add(crowdBody, crowdHead); crowdBody.castShadow = false;
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1);
// crane
const crane = new THREE.Group(); { const y = M('#f2b705', .6, .3); const mast = new THREE.Mesh(new THREE.BoxGeometry(1.6, 46, 1.6), y); mast.position.y = 23; crane.add(mast); const jib = new THREE.Group(); jib.position.y = 46; crane.add(jib); const arm = new THREE.Mesh(new THREE.BoxGeometry(48, 1.2, 1.2), y); arm.position.x = 16; jib.add(arm); const cw = new THREE.Mesh(new THREE.BoxGeometry(4, 2.5, 2.5), M('#777', .8)); cw.position.set(-7, -1, 0); jib.add(cw); const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), M('#ddd', .5)); cab.position.set(1, -1.5, 1.6); jib.add(cab); const cable = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 20, 4), M('#222')); cable.position.set(26, -10, 0); jib.add(cable); const load = new THREE.Mesh(new THREE.BoxGeometry(5, 1, 2), M('#b9b4aa')); load.position.set(26, -20.5, 0); jib.add(load); crane.userData.jib = jib; crane.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
crane.position.set(54, 0, -44); scene.add(crane); const crane2 = crane.clone(); crane2.userData.jib = crane2.children[1]; crane2.position.set(-54, 0, 44); scene.add(crane2);
// vehicles
function machine(color, kind) {
  const g = new THREE.Group(); const c = M(color, .5, .2); const dk = M('#2b2b2b', .6, .3);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.6), c); body.position.set(-.4, 1.0, 0); g.add(body);
  const cab = new THREE.Group(); const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 1.4), M('#203040', .1, .3, { transparent: true, opacity: .55 })); frame.position.set(-.6, 2.2, 0); cab.add(frame); const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, .12, 1.6), c); top.position.set(-.6, 2.9, 0); cab.add(top); g.add(cab);
  if (kind === 'roller') { const dr = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 2.2, 24), M('#7c8389', .35, .8)); dr.rotation.x = PI / 2; dr.position.set(1.3, .75, 0); g.add(dr); g.userData.drum = dr; const fr = new THREE.Mesh(new THREE.BoxGeometry(.3, 1, 2.4), c); fr.position.set(1.3, 1.1, 0); g.add(fr); }
  else { const bl = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, 2.4), dk); bl.position.set(1.0, .3, 0); g.add(bl); const bin = new THREE.Mesh(new THREE.BoxGeometry(1.4, .9, 2.0), M('#5e4a33', .9)); bin.position.set(-.4, 1.9, 0); g.add(bin); }
  for (const [x, z] of [[-1.1, .85], [-1.1, -.85]].concat(kind === 'roller' ? [] : [[.6, .85], [.6, -.85]])) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .35, 16), dk); w.rotation.x = PI / 2; w.position.set(x, .5, z); g.add(w); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return g;
}
const roller = machine('#f2b705', 'roller'); const cutters = [machine('#d94f1e', 'cut'), machine('#d94f1e', 'cut'), machine('#d94f1e', 'cut')];
const liner = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .7), M('#d33', .5)); b.position.y = .4; liner.add(b); for (const x of [-.27, .27]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .06, 12), M('#222')); w.rotation.z = PI / 2; w.position.set(x, .13, -.2); liner.add(w); } const h = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.1, 6), M('#ccc', .3, .8)); h.position.set(0, .8, -.55); h.rotation.x = -.6; liner.add(h); liner.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(liner); }
const tripod = new THREE.Group(); { for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 5), M('#e0c040', .5)); const a = i / 3 * PI * 2; l.position.set(Math.cos(a) * .25, .7, Math.sin(a) * .25); l.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35); tripod.add(l); } const lz = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .25, 12), M('#d33', .4)); lz.position.y = 1.5; tripod.add(lz); const beam = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 40, 4), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: .7 })); beam.rotation.z = PI / 2; beam.position.set(20, 1.5, 0); tripod.add(beam); tripod.userData.beam = beam; scene.add(tripod); }
const spreaders = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); const hop = new THREE.Mesh(new THREE.CylinderGeometry(.3, .15, .4, 10), M('#2f7d32', .6)); hop.position.y = .55; g.add(hop); const w = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .5, 10), M('#222')); w.rotation.z = PI / 2; w.position.y = .15; g.add(w); const h = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.1, 5), M('#bbb', .3, .8)); h.position.set(0, .85, -.4); h.rotation.x = -.7; g.add(h); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); spreaders.push(g); }
// sod patches (planting close-up)
const sodGroup = new THREE.Group(); scene.add(sodGroup); const sods = [];
{ const R = rng(91); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .6), M(0xffffff, .9, 0, { map: grassTex })); m.position.set(-30 + (i % 6) * .95 - 2.5, .03, 10 + Math.floor(i / 6) * .65 - 1.2); m.userData.t = 18.75 + i * .028 + R() * .05; m.castShadow = true; sodGroup.add(m); sods.push(m); } }
// grass tufts
const TUFT = 9000; const tuftGeo = (() => { const g = new THREE.BufferGeometry(); const p = []; for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + .3, dx = Math.cos(a) * .05, dz = Math.sin(a) * .05, lx = Math.cos(a + 1.57) * .018, lz = Math.sin(a + 1.57) * .018; p.push(-lx, 0, -lz, lx, 0, lz, dx * 1.6, .16, dz * 1.6); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; })();
const tufts = new THREE.InstancedMesh(tuftGeo, M('#4f8f32', .9, 0, { side: THREE.DoubleSide }), TUFT); scene.add(tufts); tufts.receiveShadow = true;
const tuftPos = []; { const R = rng(71); for (let i = 0; i < TUFT; i++) tuftPos.push([(R() - .5) * 69, (R() - .5) * 49, .6 + R() * .8, R() * 6]); }
const tuftC = new THREE.Color(); for (let i = 0; i < TUFT; i++) { tuftC.setHSL(.24 + Math.random() * .05, .5, .3 + Math.random() * .12); tufts.setColorAt(i, tuftC); }
// holes in worn grass
const holes = []; { const R = rng(19); const spots = [[26, 0], [-26, 0], [0, 0], [24, 2], [-24, -2], [3, 1.5], [27.5, -1.6], [-27, 1.5], [12, 1], [-11, -1]]; for (let i = 0; i < spots.length; i++) { const g = new THREE.CircleGeometry(.4 + R() * .45, 12); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, M('#3b2a1c', 1, 0, { transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14, clippingPlanes: CLIP })); m.position.set(spots[i][0] + (R() - .5), .03, spots[i][1] + (R() - .5)); m.renderOrder = 7; m.userData.s = R(); scene.add(m); holes.push(m); } }
// turf rolls
const rollGeo = new THREE.CylinderGeometry(1, 1, SW * .98, 28); rollGeo.rotateZ(PI / 2);
const rollMat = [M(0xffffff, .8, 0, { map: turfTex }), M('#2c2c2c', .9), M('#2c2c2c', .9)];
const rolls = []; for (let k = 0; k < NS; k++) { const r = new THREE.Mesh(rollGeo, rollMat); r.castShadow = true; scene.add(r); rolls.push(r); }

// ================= cross-section =================
const cut = new THREE.Group(); scene.add(cut);
function layerTex(base, var_, seed, grain, fibers) { const c = canvas(512, 128), g = c.getContext('2d'); const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, 512, 128); for (let i = 0; i < grain[0]; i++) { const r = grain[1] * (.4 + R()); g.fillStyle = var_[(R() * var_.length) | 0]; g.beginPath(); g.ellipse(R() * 512, R() * 128, r, r * (.6 + R() * .4), R() * 3, 0, 7); g.fill(); } if (fibers) { g.strokeStyle = '#4aa34a'; g.lineWidth = 2; for (let i = 0; i < 500; i++) { const x = R() * 512; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (R() - .5) * 6, 30 + R() * 50); g.stroke(); } } return texFrom(c, [14, 1]); }
const LAYERS = [
  { h: .3, col: '#2b2f2a', tex: layerTex('#232323', ['#111', '#3a3a3a', '#262626'], 1, [3000, 2], true), t: 46.7 },
  { h: .45, col: '#cfb37e', tex: layerTex('#cdb07a', ['#b89a64', '#e0c894', '#a88a58'], 2, [5000, 1.5]), t: 46.2 },
  { h: .55, col: '#a39d93', tex: layerTex('#a29b90', ['#8a847b', '#c2bcb2', '#77716a'], 3, [1800, 4]), t: 45.75 },
  { h: .75, col: '#6c6760', tex: layerTex('#615c55', ['#4c4844', '#8a847c', '#77716a', '#3d3a36'], 4, [700, 9]), t: 45.3 },
  { h: 1.8, col: '#6b4a30', tex: layerTex('#8a6444', ['#7a5638', '#9c7350', '#6d4c31'], 5, [1200, 4]), t: 0 },
];
const SUB = hex('#6a4a31');
let ly = 0; for (const L of LAYERS) { L.top = -ly - .005; ly += L.h; L.mat = M(0xffffff, .95, 0, { map: L.tex }); L.mesh = new THREE.Mesh(new THREE.BoxGeometry(70, L.h, 1), L.mat); L.mesh.position.y = L.top - L.h / 2; L.mesh.receiveShadow = true; cut.add(L.mesh); }
const DEPTH = ly;
const holeMat = M('#4b3322', 1, 0, { side: THREE.DoubleSide });
const holeFloor = new THREE.Mesh(new THREE.PlaneGeometry(70, 1), holeMat); holeFloor.rotation.x = -PI / 2; cut.add(holeFloor); holeFloor.receiveShadow = true;
const holeWalls = [1, -1].map(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, DEPTH), holeMat); m.rotation.y = PI / 2; m.position.set(35 * s, -DEPTH / 2, 0); cut.add(m); return m; });
const pipeY = -(LAYERS[0].h + LAYERS[1].h + LAYERS[2].h + LAYERS[3].h * .5);
const pipeTex = (() => { const c = canvas(256, 64), g = c.getContext('2d'); g.fillStyle = '#e8c547'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 32; i++) g.fillRect(i * 8, 0, 3, 64); g.fillStyle = '#3a2f10'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(i * 16 + 6, 20, 2, 3, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(i * 16 + 6, 44, 2, 3, 0, 0, 7); g.fill(); } return texFrom(c, [40, 1]); })();
const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 70, 28, 1, true), M(0xffffff, .5, 0, { map: pipeTex, transparent: true, opacity: .6, side: THREE.DoubleSide })); pipe.rotation.z = PI / 2; pipe.position.y = pipeY; cut.add(pipe);
const flowTex = (() => { const c = canvas(256, 32), g = c.getContext('2d'); g.fillStyle = '#1a6fd1'; g.fillRect(0, 0, 256, 32); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(190,230,255,.85)'; g.fillRect(i * 25.6, 4 + (i % 3) * 7, 12, 5); } return texFrom(c, [30, 1]); })();
const water = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 70, 18), new THREE.MeshBasicMaterial({ map: flowTex, transparent: true, opacity: 0 })); water.rotation.z = PI / 2; water.position.y = pipeY - .04; cut.add(water);
const laterals = []; for (let i = 0; i < 11; i++) { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.RingGeometry(.11, .17, 20), M('#e8c547', .5, 0, { side: THREE.DoubleSide })); g.add(ring); const core = new THREE.Mesh(new THREE.CircleGeometry(.11, 20), new THREE.MeshBasicMaterial({ color: 0x0c1a26 })); core.position.z = -.005; g.add(core); g.position.set(-30 + i * 6, pipeY + .02, 0); g.userData.core = core; cut.add(g); laterals.push(g); }
const outlet = new THREE.Mesh(new THREE.BoxGeometry(1.6, DEPTH + .1, 1.6), M('#8a8a86', .8)); outlet.position.set(34.2, -DEPTH / 2, 0); cut.add(outlet);
const DROPS = 700; const dropGeo = new THREE.BufferGeometry(); const dropArr = new Float32Array(DROPS * 3); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropArr, 3));
const drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({ color: 0x6cc0ff, size: .15, transparent: true, opacity: .95, depthWrite: false })); drops.frustumCulled = false; scene.add(drops);
const dropSeed = []; { const R = rng(33); for (let i = 0; i < DROPS; i++) dropSeed.push([R(), R(), R()]); }
const spout = []; for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0x4fa8ff })); scene.add(s); spout.push(s); }

// dust / splash sprites
const puffs = []; for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xc7a57c, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); puffs.push(s); }
const splashes = []; for (let i = 0; i < 60; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.045, 6, 4), M('#7a5636', .5)); s.scale.setScalar(.6); scene.add(s); splashes.push(s); }

// ================= match engine =================
function makeMatch(cfg) {
  const ph = []; const R = rng(cfg.seed); for (let i = 0; i < 10; i++) ph.push([R() * 6, R() * 6, R() * 6, R() * 6]);
  cfg.ph = ph;
  if (!cfg.ev) {
    const ev = []; let h = cfg.start, A = base(cfg, h, cfg.t0), ta = cfg.t0;
    while (ta < cfg.t1 + 3) {
      const mud = cfg.mud ? cfg.mud(ta) : 0; const hold = (.45 + R() * .6) * (1 + mud * 1.3); const tk = ta + hold; const team = h < 5 ? 1 : -1;
      const dr = mud > .5 ? .2 : 1 + R() * 1.6; const K = [clamp(A[0] + team * dr, -29, 29), clamp(A[1] + (R() - .5) * dr, -19, 19)];
      let r; if (R() < .72) { do r = (h < 5 ? 0 : 5) + ((R() * 5) | 0); while (r === h); } else r = (h < 5 ? 5 : 0) + ((R() * 5) | 0);
      let tg = base(cfg, r, tk + .8); let d = Math.hypot(tg[0] - K[0], tg[1] - K[1]); let fl = clamp(d / cfg.v, .4, 1.8); tg = base(cfg, r, tk + fl); d = Math.hypot(tg[0] - K[0], tg[1] - K[1]);
      let Ap = tg; if (mud > .3) { const s = lerp(1, .45, mud); Ap = [lerp(K[0], tg[0], s) + (R() - .5) * 2, lerp(K[1], tg[1], s) + (R() - .5) * 2]; fl *= 1.2; }
      ev.push({ k: h, r, tk, ta: tk + fl, K, A: Ap, arc: d > 15 && mud < .3 ? 1.4 : .03 });
      h = r; A = Ap; ta = tk + fl;
    }
    cfg.ev = ev;
  }
  return cfg;
}
function base(cfg, i, t) {
  const h = cfg.homes[i], p = cfg.ph[i], am = cfg.amp ? cfg.amp[i] : 1;
  return [clamp(h[0] + am * (5 * Math.sin(.31 * t + p[0]) + 2.5 * Math.sin(.77 * t + p[1])), -29, 29), clamp(h[1] + am * (4 * Math.sin(.27 * t + p[2]) + 2 * Math.sin(.63 * t + p[3])), -19, 19)];
}
function ballAt(cfg, t) {
  const ev = cfg.ev; if (cfg.ballFn) { const b = cfg.ballFn(t); if (b) return b; }
  if (t < ev[0].tk) return [ev[0].K[0], .11, ev[0].K[1], 0];
  for (let e = 0; e < ev.length; e++) {
    const E = ev[e], N = ev[e + 1];
    if (t < E.ta) { const u = (t - E.tk) / (E.ta - E.tk); const ue = E.arc > .5 ? u : eo(u * .9 + .1 * u * u); return [lerp(E.K[0], E.A[0], ue), .11 + E.arc * 4 * u * (1 - u), lerp(E.K[1], E.A[1], ue), Math.hypot(E.A[0] - E.K[0], E.A[1] - E.K[1]) * (1 - u) * 2]; }
    if (!N || t < N.tk) { if (!N) return [E.A[0], .11, E.A[1], 0]; const u = (t - E.ta) / (N.tk - E.ta); return [lerp(E.A[0], N.K[0], u), .11, lerp(E.A[1], N.K[1], u), 1.5]; }
  }
  const E = ev[ev.length - 1]; return [E.A[0], .11, E.A[1], 0];
}
function playerAt(cfg, i, t) {
  const b = base(cfg, i, t); const bl = ballAt(cfg, t);
  // chase pull
  let px = b[0], pz = b[1]; const dx = bl[0] - b[0], dz = bl[2] - b[1], d = Math.hypot(dx, dz);
  if (d > 1.6) { const pull = (cfg.pull ?? .35) * ss(14, 4, d); px += dx * (1 - 1.6 / d) * pull; pz += dz * (1 - 1.6 / d) * pull; }
  let w = 0, ax = 0, az = 0; const ev = cfg.ev;
  for (let e = 0; e < ev.length; e++) {
    const E = ev[e], N = ev[e + 1];
    if (E.r === i && t >= E.tk - .7 && t <= (N ? N.tk : 1e9)) {
      let ww, x, z; if (t < E.ta) { ww = ss(E.tk - .7, E.ta - .1, t); x = E.A[0]; z = E.A[1]; } else { ww = 1; const nx = N ? N.K[0] - E.A[0] : 1, nz = N ? N.K[1] - E.A[1] : 0; const nl = Math.hypot(nx, nz) || 1; x = bl[0] - nx / nl * .35; z = bl[2] - nz / nl * .35; }
      if (ww > w) { w = ww; ax = x; az = z; }
    }
    if (E.k === i && t >= E.tk && t <= E.tk + 1.3) { const ww = 1 - ss(E.tk, E.tk + 1.3, t); if (ww > w) { w = ww; ax = E.K[0] - .2; az = E.K[1]; } }
  }
  if (cfg.anchor) { const a = cfg.anchor(i, t); if (a) { w = a[2]; ax = a[0]; az = a[1]; } }
  return [lerp(px, ax, w), lerp(pz, az, w)];
}
function slipF(cfg, i, t) { if (!cfg.slips) return [0, 0]; for (const s of cfg.slips) if (s[0] === i && t > s[1] - .1 && t < s[1] + 2.2) return [ss(s[1], s[1] + .35, t) * (1 - ss(s[1] + 1.4, s[1] + 2.05, t)), s[1]]; return [0, 0]; }
function matchState(cfg, t) {
  const out = []; const bl = ballAt(cfg, t);
  for (let i = 0; i < 10; i++) {
    const [f, ts] = slipF(cfg, i, t); const tt = f > 0 ? Math.min(t, ts + .25) : t;
    const p = playerAt(cfg, i, tt), p2 = playerAt(cfg, i, tt + .05), p0 = playerAt(cfg, i, tt - .05);
    const vx = (p2[0] - p0[0]) / .1, vz = (p2[1] - p0[1]) / .1; const sp = Math.hypot(vx, vz);
    const fx = sp > .7 ? vx : bl[0] - p[0], fz = sp > .7 ? vz : bl[2] - p[1];
    let kick = -1; for (const E of cfg.ev) if (E.k === i && t > E.tk - .3 && t < E.tk + .35) kick = (t - (E.tk - .3)) / .65;
    out.push({ x: p[0], z: p[1], ry: Math.atan2(fx, fz), run: clamp(sp / 6.5, 0, 1), ph: t * 9.5 + i * 1.3, kick, fall: f, sp });
  }
  return { pl: out, ball: bl };
}
const homesA = [[-22, 0], [-12, -9], [-12, 9], [-3, -4], [4, 6], [22, 0], [12, 9], [12, -9], [3, 4], [-4, -6]];
const ampA = [.4, 1, 1, 1, 1, .4, 1, 1, 1, 1];
const M1 = makeMatch({ seed: 7, t0: 0, t1: 17.2, start: 3, homes: homesA, amp: ampA, v: 13, mud: t => ss(10.8, 11.6, t), slips: [[2, 12.25], [7, 13.15], [4, 14.2], [6, 15.45], [1, 16.1]] });
const M2 = makeMatch({ seed: 11, t0: 20.9, t1: 50, start: 8, homes: homesA, amp: ampA, v: 14 });
// final scripted match
const M3 = makeMatch({
  seed: 5, t0: 79.3, t1: 84, homes: [[-24, 0], [16, -6], [-6, -9], [2, -3], [9, 6], [28.6, 0], [18, 5], [14, -10], [6, 1], [-6, 6]], amp: [.3, .5, 1, .6, .6, .08, .7, .7, .8, 1], v: 14, pull: .3,
  ev: [
    { k: 3, r: 4, tk: 79.75, ta: 80.35, K: [3, -3], A: [12, 5], arc: .03 },
    { k: 4, r: 1, tk: 80.75, ta: 81.15, K: [14, 5.3], A: [21, -1.5], arc: .3 },
    { k: 1, r: -1, tk: 81.3, ta: 81.72, K: [21.6, -1.3], A: [31.0, 1.9], arc: .85 },
  ],
  ballFn: t => { if (t < 79.3) return [3, .11, -3, 0]; if (t > 81.72) { const u = t - 81.72; return [31.1 + Math.min(u, .4) * .4, Math.max(.11, 1.6 - u * u * 6 + (u < .2 ? 0 : 0)), 1.9, 0]; } return null; },
  anchor: (i, t) => {
    if (t < 81.8) { if (i === 5 && t > 81.25) return null; return null; }
    const u = ss(81.8, 82.6, t);
    if (i < 5) { const sc = [24 + (t - 81.8) * 1.2, -1.3 - (t - 81.8) * 2.5]; if (i === 1) return [sc[0], sc[1], u]; const a = i * 1.7; return [sc[0] + Math.cos(a) * 1.4, sc[1] + Math.sin(a) * 1.4, u * ss(81.8, 83.0, t)]; }
    return null;
  }
});
function finalExtras(i, t, s) {
  if (t > 81.72) {
    if (i < 5) { s.armsUp = ss(81.75, 82.0, t); s.jump = i === 1 ? Math.abs(Math.sin((t - 81.8) * 5)) * ss(81.8, 82, t) : Math.abs(Math.sin((t - 81.9) * 5 + i)) * .7 * ss(82.2, 82.6, t); s.expr = 'happy'; }
    else { s.expr = 'frown'; s.armsUp = i === 5 ? 0 : .9 * ss(81.9, 82.4, t); s.headHands = 1; s.run = Math.min(s.run, .3); }
  }
  if (i === 5 && t > 81.35 && t < 82.6) { const d = ss(81.35, 81.6, t) * (1 - ss(82.1, 82.6, t)); s.dive = -1.25 * d; s.armsUp = Math.max(s.armsUp || 0, d * .7); s.y = d * .35; }
  return s;
}

// ================= timeline helpers =================
const T = { mud: t => ss(10.8, 11.8, t) * (1 - ss(17.2, 18.6, t)) };
function envAt(t) {
  // weather and sun
  let dark = 0, rain = 0;
  dark = Math.max(ss(9.5, 10.9, t) * (1 - ss(16.6, 18.0, t)), ss(38.6, 39.9, t) * (1 - ss(49.8, 51.0, t)) * .85);
  rain = Math.max(ss(9.85, 10.4, t) * (1 - ss(16.8, 17.4, t)), ss(39.5, 40.1, t) * (1 - ss(49.3, 50.0, t)));
  let az = .75, el = .85;
  if (t >= 18.7 && t < 20.9) { const u = (t - 19.4) / 1.5; az = .75 + 1.6 * clamp(u); el = .85 - .25 * Math.sin(clamp(u) * PI); }
  if (t >= 24.7 && t < 31) { const u = (t - 24.7) / 6.3; az = .75 + u * 5.5; el = .55 + .35 * Math.abs(Math.sin(u * 5.5 * .5)); }
  if (t >= 66.4 && t < 75.3) { const u = (t - 66.4) / 8.9; az = .2 + u * 6; el = .5 + .4 * Math.abs(Math.sin(u * 3)); }
  const dusk = ss(75.0, 75.3, t);
  if (dusk > 0) { az = -2.3; el = .1; }
  return { dark, rain, az, el, dusk };
}
const C = { top: hex('#3f7fd0'), hor: hex('#cfe2f2'), stTop: hex('#3b4350'), stHor: hex('#7d8791'), duTop: hex('#1d2b5a'), duHor: hex('#f19a5a'), tmp: hex(0) };
function applyEnv(t) {
  const e = envAt(t); const sd = new THREE.Vector3(Math.cos(e.az) * Math.cos(e.el), Math.sin(e.el), Math.sin(e.az) * Math.cos(e.el)).normalize();
  skyU.sunDir.value.copy(sd);
  skyU.top.value.copy(C.top).lerp(C.stTop, e.dark).lerp(C.duTop, e.dusk); skyU.hor.value.copy(C.hor).lerp(C.stHor, e.dark).lerp(C.duHor, e.dusk);
  skyU.bot.value.copy(skyU.hor.value).multiplyScalar(.6); skyU.sunAmt.value = (1 - e.dark) * (1 - e.dusk * .3);
  skyU.sunCol.value.set(e.dusk > .5 ? '#ffb070' : '#fff2d0');
  sun.intensity = lerp(3.3, .35, e.dark) * lerp(1, .55, e.dusk); sun.color.set(e.dusk > .5 ? '#ffb47a' : '#fff1dc');
  hemi.intensity = lerp(.85, .6, e.dark) * lerp(1, .6, e.dusk); hemi.color.set(e.dusk > .5 ? '#7d8fd0' : '#cfe0ff');
  scene.fog.color.copy(skyU.hor.value); scene.fog.near = lerp(160, 60, e.dark + e.rain * .5); scene.fog.far = lerp(1100, 380, e.dark);
  scene.environmentIntensity = lerp(.4, .2, e.dark) * lerp(1, .5, e.dusk);
  renderer.toneMappingExposure = lerp(1, .85, e.dark) * lerp(1, 1.1, e.dusk);
  for (const c of clouds) { const d = c.userData; const a = d.a + t * d.sp * (e.az !== .75 ? 4 : 1); c.position.set(Math.cos(a) * d.r, d.h, Math.sin(a) * d.r); c.material.color.copy(hex('#ffffff')).lerp(hex('#596270'), e.dark).lerp(hex('#ffc59a'), e.dusk * .8); c.material.opacity = .8 + e.dark * .2; c.scale.set(d.sc * (1 + e.dark * .6), d.sc * .45 * (1 + e.dark * .5), 1); }
  return { e, sd };
}

// ================= camera shots =================
function smoothBall(cfg, t, map) { let x = 0, z = 0; for (let k = 0; k < 9; k++) { const b = ballAt(cfg, map(t - .9 + k * .1)); x += b[0]; z += b[2]; } return [x / 9, z / 9]; }
const orbit = (a, r, h, l) => ({ p: [Math.sin(a) * r, h, Math.cos(a) * r], l });
const SHOTS = [
  [0, 5.55, (u, t) => { const e = ease(u); return Object.assign(orbit(lerp(-.95, -.38, e), lerp(100, 50, e), lerp(62, 17, e), [0, 0, lerp(-6, -1, e)]), { f: 70 }); }],
  [5.55, 9.5, (u, t) => { const [bx, bz] = smoothBall(M1, t, x => x); return { p: [bx - 3 + u * 2, 2.1, bz + 9.5], l: [bx, .9, bz], f: 45, focus: [bx, bz], fr: 25 }; }],
  [9.5, 12.0, (u, t) => ({ p: L3([-33, 3.4, 30], [-27, 2.8, 25], ease(u)), l: L3([0, 4.5, -6], [-4, 1.6, -4], ease(u)), f: 120 })],
  [12.0, 14.3, (u, t) => { const s = matchState(M1, t).pl[2]; const a = .6 + u * .5; return { p: [s.x + Math.sin(a) * 3.6, 1.25, s.z + Math.cos(a) * 3.6], l: [s.x, .7 - .3 * s.fall, s.z], fov: 34, focus: [s.x, s.z], fr: 14 }; }],
  [14.3, 17.0, (u, t) => { const [bx, bz] = smoothBall(M1, t, x => x); return { p: [bx - 6 + u * 2, 2.0, bz + 6.5], l: [bx, .7, bz], fov: 38, focus: [bx, bz], fr: 20 }; }],
  [17.0, 18.72, (u, t) => ({ p: L3([-6.5, 1.55, -14], [-3.5, 1.45, -15.6], ease(u)), l: [-2.5, 1.35, -22], fov: 36, focus: [-2, -21], fr: 16 })],
  [18.72, 20.9, (u, t) => { const c1 = { p: [-25.5 + (t - 18.72) * .6, 1.05, 13.6], l: [-30, .25, 9.6] }; const k = ease(ss(19.45, 20.9, t)); return { p: L3(c1.p, [-8, 40, 60], k), l: L3(c1.l, [0, 0, 0], k), fov: lerp(36, 45, k), focus: k > .3 ? null : [-29, 10], fr: 14 }; }],
  [20.9, 24.72, (u, t) => { const [bx, bz] = smoothBall(M2, t, x => x); return { p: [bx - 2 + u * 3, 2.6, bz + 12], l: [bx, .9, bz], fov: 42, focus: [bx, bz], fr: 26 }; }],
  [24.72, 28.0, (u, t) => Object.assign(orbit(lerp(.5, 1.35, u), 64, 34, [0, 0, 0]), { fov: 44 })],
  [28.0, 31.05, (u, t) => ({ p: L3([19.5, 1.05, 5.5], [21.8, .75, 3.4], ease(u)), l: [26.5, .05, -.2], fov: 38, focus: [25, 1], fr: 14 })],
  [31.05, 32.3, (u, t) => { const mx = lerp(-40, 40, (t - 31.05) / 1.3); return { p: [mx - 6, 3.2, 22], l: [mx, .6, 13], fov: 40, focus: [mx, 14], fr: 20 }; }],
  [32.3, 34.2, (u, t) => { const fz = 12 + (t - 32.3) * 2; return { p: [6.8 - u, 1.35, fz + 4.8], l: [2.9, .45, fz], fov: 40, focus: [3, fz], fr: 12 }; }],
  [34.2, 35.6, (u, t) => ({ p: L3([2.3, .85, 8.4], [1.7, .75, 7.7], u), l: [0, .2, 5.9], fov: 30, focus: [0, 6], fr: 8 })],
  [35.6, 37.4, (u, t) => { const k = ease(u); return { p: L3([1, 2, 14], [-12, 30, 52], k), l: L3([0, 0, 4], [0, 0, 0], k), fov: 44 }; }],
  [37.4, 39.4, (u, t) => ({ p: L3([26, 6, 27], [16, 3.6, 19], ease(u)), l: [0, 0, 0], fov: 44 })],
  [39.4, 43.12, (u, t) => ({ p: L3([-1, .75, 2.7], [-1.9, .55, 1.6], ease(u)), l: [-4.4, .05, -1.8], fov: 36, focus: [-4, -1.5], fr: 10 })],
  [43.12, 50.92, (u, t) => {
    const a = ease(ss(43.12, 44.95, t)); const xs = t < 47.2 ? lerp(-9, -3, ss(44.95, 47.2, t)) : lerp(-3, 24, ease(ss(47.2, 50.9, t)));
    return { p: L3([0, 8, 31], [xs, .55, 13.2], a), l: L3([0, 0, 8], [xs + 1, -1.45, 4], a), fov: lerp(44, 40, a), focus: [xs, 6], fr: 25 };
  }],
  [50.92, 56.4, (u, t) => { const xr = -14 + Math.min(t, 53.4) * 3 - 50.92 * 3; const c1 = { p: [xr + 7, 1.7, 19.5], l: [xr - 1, .7, 12] }; const k = ease(ss(53.3, 56.4, t)); return { p: L3(c1.p, [10, 32, 50], k), l: L3(c1.l, [0, 0, 0], k), fov: lerp(36, 44, k), focus: k > .3 ? null : [xr, 13], fr: 16 }; }],
  [56.4, 60.5, (u, t) => Object.assign(orbit(lerp(2.55, 3.4, u), 44, lerp(11, 8, u), [0, 0, 0]), { fov: 46 })],
  [60.5, 62.9, (u, t) => ({ p: L3([19.5, 1.7, 7.5], [22, 1.4, 5.5], ease(u)), l: [29.5, 1.1, 0], fov: 40, focus: [27, 1], fr: 12 })],
  [62.9, 63.92, (u, t) => { const z = 20 - (t - 62.9) * 5; return { p: [1.9, .95, z - 4.2], l: [0, .35, z + .8], fov: 40, focus: [0, z], fr: 10 }; }],
  [63.92, 65.0, (u, t) => ({ p: [36.5 - u, 1.4, -24], l: [46, lerp(5, 24, ease(u)), -36], fov: 50 })],
  [65.0, 66.42, (u, t) => ({ p: L3([-14.5, 1.6, 15.8], [-12, 1.35, 15], ease(u)), l: [-7, 1.0, 23], fov: 42, focus: [-8, 21], fr: 12 })],
  [66.42, 70.2, (u, t) => Object.assign(orbit(lerp(.25, .85, u), 118, 72, [0, 0, 0]), { fov: 45 })],
  [70.2, 75.32, (u, t) => Object.assign(orbit(lerp(2.15, 2.95, u), 92, lerp(34, 26, u), [0, 4, 0]), { fov: 45 })],
  [75.32, 77.3, (u, t) => { const e = ease(u); return { p: L3([0, 105, -30], [10, 36, 66], e), l: L3([0, 0, -2], [0, 2, 0], e), fov: 48 }; }],
  [77.3, 79.3, (u, t) => { const lead = 22.5 - (t - 77.3) * 1.7; return { p: [2.6, 1.55, lead - 4.3], l: [0, 1.35, lead + 1.2], fov: 40, focus: [0, lead + 2], fr: 14 }; }],
  [79.3, 81.0, (u, t) => { const [bx, bz] = smoothBall(M3, t, x => x); return { p: [bx - 3, 4.5, bz + 17], l: [bx + 2, .8, bz], fov: 40, focus: [bx, bz], fr: 24 }; }],
  [81.0, 83.15, (u, t) => ({ p: L3([36.2, 2.2, -4.5], [35.6, 2.6, -6], ease(u)), l: L3([22, 1.0, 0], [24, 1.2, -3], ease(u)), fov: 42, focus: [27, -1], fr: 16 })],
  [83.15, 90, (u, t) => { const e = ease(clamp((t - 83.15) / 4.7)); return Object.assign(orbit(lerp(.55, 1.4, e), lerp(38, 160, e), lerp(14, 96, e), [0, 0, lerp(0, -12, e)]), { fov: 46 }); }],
];
function camAt(t) { for (const s of SHOTS) if (t >= s[0] && t < s[1]) return s[2](clamp((t - s[0]) / (s[1] - s[0])), t); return SHOTS[SHOTS.length - 1][2](1, t); }

// ================= per-frame update =================
const hide = o => o.visible = false;
function setWorkers(arr) { workers.forEach((w, i) => w.set(arr[i] || { vis: false })); }
function update(t) {
  const { e, sd } = applyEnv(t);
  const cam = camAt(t);
  camera.position.set(...cam.p); camera.fov = cam.fov || cam.f || 40; if (camera.fov > 80) camera.fov = 40;
  // subtle handheld drift
  camera.position.x += Math.sin(t * .9) * .04; camera.position.y += Math.sin(t * 1.3) * .03;
  camera.lookAt(...cam.l); camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  // shadow focus
  const fc = cam.focus || [cam.l[0], cam.l[2]], fr = cam.focus ? (cam.fr || 20) : 75;
  sun.target.position.set(fc[0], 0, fc[1]); sun.position.set(fc[0] + sd.x * 200, sd.y * 200, fc[1] + sd.z * 200);
  const scm = sun.shadow.camera; scm.left = -fr; scm.right = fr; scm.top = fr; scm.bottom = -fr; scm.updateProjectionMatrix();

  // ---------- ground states ----------
  const bumpA = .14 * (1 - ss(32.3, 36.8, t));
  const lvl = t >= 50.9 && t < 56.5 ? .35 * (1 - ss(53.3, 54.3, t)) : 0; const frontX = -14 + Math.min(Math.max(t, 50.92), 53.4) * 3 - 50.92 * 3;
  setBump(bumpA, frontX - 1.2, lvl);
  mud.material.opacity = T.mud(t) * .95;
  dirtMat.color.set(0xffffff).lerp(hex('#c8b8a0'), 0);
  const grassOn = t > 18.7 && t < 32.6; grass.visible = grassOn;
  if (grassOn) updateAlpha(gA, 'g' + Math.round(t * 30), (x, z, n1, n2) => grassAlpha(x, z, t, n1, n2));
  const sp = []; for (let k = 0; k < NS; k++) sp.push(stripProg(k, t));
  const turfOn = t > 32.3 && !(t > 50.9 && t < 54.7); turf.visible = turfOn;
  if (turfOn) updateAlpha(tA, sp.map(v => v.toFixed(3)).join(','), (x, z) => turfAlpha(x, z, t, sp));
  baseL.visible = t > 50.9 && t < 57.2;
  rolls.forEach((r, k) => { const p = sp[k]; const on = turfOn && p > 0 && p < 1 && t < 57.2; r.visible = on; if (on) { const rad = lerp(.55, .2, p); r.scale.set(1, rad, rad); const fz = -25 + p * 50; r.position.set(stripX(k), rad, fz + rad); r.rotation.x = -fz / rad; } });
  rocks.visible = t < 18.72; woodGoals.forEach(g => g.visible = t < 31.05);
  // tufts
  tufts.visible = grassOn;
  if (grassOn) { for (let i = 0; i < TUFT; i++) { const q = tuftPos[i]; const c = Math.min(AW - 1, Math.max(0, Math.floor((q[0] + 35) / 70 * AW))), r = Math.min(AH - 1, Math.max(0, Math.floor((q[1] + 25) / 50 * AH))); const a = grassAlpha(q[0], q[1], t, N1[r * AW + c], N2[r * AW + c]); const s = a > .25 ? a * q[2] * (t < 20.6 ? lerp(.3, 1, ss(19.2, 20.6, t)) : 1) : 0; tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), q[3]); tmpS.set(s, s, s); tmpM.compose(tmpV.set(q[0], hNoise(q[0], q[1]) * bumpA, q[1]), tmpQ, tmpS); tufts.setMatrixAt(i, tmpM); } tufts.instanceMatrix.needsUpdate = true; }
  // holes
  const wear = ss(26.8, 29.5, t) * (t < 31.05 ? 1 : 0); holes.forEach(h => { h.visible = wear > 0; h.material.opacity = clamp(wear * 1.6 - h.userData.s * .6) * .9; });
  // sods
  sodGroup.visible = t > 18.7 && t < 20.4; sods.forEach(s => s.visible = t > s.userData.t);
  // puddles
  const pm = ss(11.0, 12.5, t) * (1 - ss(17.0, 18.4, t)); mudPud.forEach(p => { p.visible = pm > 0; p.material.opacity = pm * .9; p.scale.setScalar(p.userData.s * (.4 + .6 * pm)); });
  const pt = ss(40.6, 42.2, t) * (1 - ss(48.3, 50.0, t)); turfPud.forEach((p, i) => { p.visible = pt > 0; p.material.opacity = pt * .85; p.scale.setScalar((i === turfPud.length - 1 ? 1.4 : p.userData.s) * (.3 + .7 * pt)); p.position.y = .03; });
  // ripples
  const ripOn = e.rain > .1 && (pm > 0 || pt > 0); ripples.visible = ripOn;
  if (ripOn) { const set = pm > 0 ? mudPud : turfPud; for (let i = 0; i < ripData.length; i++) { const d = ripData[i]; const p = set[i % set.length]; const age = (t * d.sp + d.ph) % 1; const rr = p.scale.x * 1.6; tmpS.setScalar(.05 + age * .35); tmpM.compose(tmpV.set(p.position.x + (d.x - .5) * rr * 1.6, .05, p.position.z + (d.z - .5) * rr * 1.6), tmpQ.identity(), tmpS); ripples.setMatrixAt(i, tmpM); } ripples.instanceMatrix.needsUpdate = true; ripples.material.opacity = .35 * e.rain; }
  // rain
  rain.visible = e.rain > .01; rain.material.opacity = .42 * e.rain;
  if (rain.visible) { const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; for (let i = 0; i < RAIN; i++) { const s = rainSeed[i]; const x = cx + s[0] * 30, z = cz + s[1] * 30; const y = cy - 6 + 26 - ((t * 24 * s[3] + s[2] * 26) % 26); const j = i * 6; rainArr[j] = x; rainArr[j + 1] = y; rainArr[j + 2] = z; rainArr[j + 3] = x + .08; rainArr[j + 4] = y - .65; rainArr[j + 5] = z + .03; } rainGeo.attributes.position.needsUpdate = true; }
  // lines
  let len = 0; if (t > 62.9) len = t < 63.92 ? (t - 62.9) * 5 : lerp(5.1, LT, ss(63.92, 66.0, t)); drawLines(len); linesMesh.visible = len > 0;
  const tip = linesTip(len); liner.visible = t > 62.9 && t < 63.92 && !!tip; if (liner.visible) { liner.position.set(tip[0], 0, tip[1]); liner.rotation.y = tip[2]; }
  // goals
  goals.forEach(g => { const r = ss(61.2, 62.05, t); g.outer.visible = t > 60.5; g.inner.rotation.z = -PI / 2 * (1 - r) * .98; g.inner.position.y = 0; g.net.material.opacity = .75 * ss(62.3, 62.9, t); g.net.scale.set(1, lerp(.2, 1, ss(62.3, 62.9, t)), 1); g.net.visible = t > 62.3; });
  // dugouts
  dugouts.forEach((d, i) => { d.visible = t > 65.0; const k = ease(ss(65.0, 65.9, t)); d.position.z = lerp(31, 23, k); d.position.y = (1 - k) * .6 * Math.sin(k * PI); });
  // towers
  const tw = ss(64.0, 64.75, t); const lon = t > 64.6 ? (t < 64.75 ? 1.8 : 1) : 0;
  towers.forEach(T_ => { T_.g.visible = t > 63.92; T_.g.scale.set(1, Math.max(.02, tw), 1); T_.flare.material.opacity = lon * (e.dusk > 0 ? .95 : .5); T_.beam.material.opacity = e.dusk * .055; });
  lampOn.emissiveIntensity = lon * (e.dusk > 0 ? 3 : 1.5);
  spotL.forEach(s => s.intensity = e.dusk * 4);
  // stadium
  const st = t > 66.42; stadium.visible = st;
  if (st) {
    const tp = ss(69.8, 72.3, t); tierParts.forEach(p => { const k = clamp(tp * (p.n + 2) - p.i * .9); p.m.visible = k > 0; p.m.scale.y = Math.max(.001, k); p.m.position.y = p.h * k / 2; });
    const cp = ss(67.0, 70.0, t); colParts.forEach(p => { const k = clamp(cp * 1.8 - p.k * .12); p.m.visible = k > 0; p.m.scale.y = Math.max(.001, k); p.m.position.y = 8 * k; });
    const rp = ss(73.1, 74.9, t); roofParts.forEach(r => { r.visible = rp > 0; r.scale.x = Math.max(.001, rp); });
    const ap = ss(72.0, 73.2, t); accessParts.forEach((a, i) => { a.visible = ap > (i % 4) * .15; a.scale.y = Math.max(.001, clamp(ap * 1.5 - (i % 4) * .15)); });
    screen.visible = screenPole.visible = t > 73.6; tunnel.visible = t > 72.0;
  }
  crane.visible = crane2.visible = t > 66.42 && t < 75.32; crane.userData.jib.rotation.y = t * .9; crane2.userData.jib.rotation.y = -t * .7 + 1;
  // crowd
  const crowdOn = t > 75.32; crowdBody.visible = crowdHead.visible = crowdOn;
  if (crowdOn) { const cheer = ss(81.7, 82.0, t); crowdSlots.forEach((s, i) => { if (!s.on) { tmpS.setScalar(0); } else tmpS.setScalar(1); const b = (Math.abs(Math.sin(t * (3 + cheer * 6) + s.ph)) * (.04 + cheer * .35)); s.g.updateMatrixWorld(); tmpV.set(s.x + s.jit, s.y + .4 + b, s.z).applyMatrix4(s.g.matrixWorld); tmpM.compose(tmpV, tmpQ.identity(), tmpS); crowdBody.setMatrixAt(i, tmpM); tmpV.y += .42; tmpM.compose(tmpV, tmpQ, tmpS); crowdHead.setMatrixAt(i, tmpM); }); crowdBody.instanceMatrix.needsUpdate = crowdHead.instanceMatrix.needsUpdate = true; }

  // ---------- cross-section ----------
  const zc = t > 43.3 && t < 50.92 ? lerp(26, 4, ease(ss(43.4, 44.85, t))) : 1000;
  cutPlane.constant = zc; cut.visible = zc < 26;
  if (cut.visible) {
    const dep = zc + 25;
    LAYERS.forEach((L, i) => { L.mesh.scale.z = dep; L.mesh.position.z = (-25 + zc) / 2; const k = L.t ? ss(L.t, L.t + .4, t) : 1; L.mat.color.set('#ffffff'); if (!L.t) L.mat.color.set('#ffffff'); L.mat.map = k > .5 || !L.t ? L.tex : LAYERS[4].tex; L.mat.emissive.set('#ffd27a'); L.mat.emissiveIntensity = L.t ? .35 * Math.sin(clamp((t - L.t) / .8) * PI) : 0; });
    const hl = 25 - zc; holeFloor.scale.y = hl; holeFloor.position.set(0, -DEPTH, (zc + 25) / 2); holeWalls.forEach(w => { w.scale.x = hl; w.position.z = (zc + 25) / 2; });
    const pp = ss(47.15, 47.7, t); pipe.visible = water.visible = pp > 0; pipe.scale.y = Math.max(.001, pp); water.scale.y = Math.max(.001, pp); pipe.position.z = water.position.z = zc - .02;
    water.material.opacity = ss(47.7, 48.2, t) * .95; flowTex.offset.x = -t * 1.6;
    laterals.forEach((l, i) => { l.visible = pp > i / 11; l.position.z = zc + .01; l.userData.core.material.color.set(t > 47.9 ? '#1a6fd1' : '#0c1a26'); });
    outlet.position.z = zc - .9;
  }
  drops.visible = cut.visible && t > 45.9;
  if (drops.visible) { const flow = ss(47.6, 48.0, t); for (let i = 0; i < DROPS; i++) { const s = dropSeed[i]; const ph = (t * .55 + s[1]) % 1; let x = -35 + s[0] * 70, y = lerp(.05, pipeY + .15, ph), z = zc + .06; if (flow < .5 && y < -LAYERS[0].h - LAYERS[1].h - .3) y = 10; if (flow > .5) { if (ph > .82) { x = x + (ph - .82) * 40 * (s[2] > .5 ? 1 : 1); y = pipeY; } } const j = i * 3; dropArr[j] = x; dropArr[j + 1] = y; dropArr[j + 2] = z; } dropGeo.attributes.position.needsUpdate = true; }
  spout.forEach((s, i) => { s.visible = cut.visible && t > 48.0; if (s.visible) { const a = ((t * 1.5 + i / 40) % 1); s.position.set(34.0 + a * .4, pipeY - a * a * 1.6, zc - .2 + Math.sin(i) * .1); } });

  // ---------- characters ----------
  const P = []; for (let i = 0; i < 10; i++) P.push({ vis: false });
  let ballP = null;
  if (t < 17.0) {
    const S = matchState(M1, t); ballP = S.ball; const md = T.mud(t);
    S.pl.forEach((s, i) => { s.t = t; s.dirt = clamp((t - 11.2) / 4) * (.5 + .1 * i % 3) + (s.fall > .5 ? .3 : 0); s.expr = s.fall > .05 ? 'surprise' : (md > .5 ? (s.kick >= 0 ? 'effort' : 'frown') : (s.kick >= 0 ? 'effort' : 'smile')); s.slide = md * .3 * s.run; if (md > .5) { s.run *= .8; } P[i] = s; });
  } else if (t < 18.72) {
    const lineup = [[-5.5, -21.4], [-4.2, -21.9], [-2.6, -21.5], [-1.1, -22.0], [.4, -21.6], [1.8, -22.1], [-6.6, -22.2], [3.2, -21.7], [-3.4, -22.6], [-.3, -22.7]];
    for (let i = 0; i < 10; i++) { const [x, z] = lineup[i]; const look = i === 2 ? 0 : clamp((-2.6 - x) * .4, -1, 1) * ss(17.7, 18.1, t); P[i] = { t, x, z, ry: i === 2 ? .1 : look * .5, headY: i === 2 ? 0 : look * .6, dirt: .85, expr: i === 2 ? (t > 17.85 ? 'happy' : 'neutral') : (t > 18.0 ? 'smile' : 'frown'), point: i === 2 ? ss(17.8, 18.05, t) : 0, run: 0 }; }
  } else if (t >= 20.9 && t < 31.05) {
    const tau = t < 24.72 ? t : 24.72 + (t - 24.72) * 4; const S = matchState(M2, tau); ballP = S.ball;
    S.pl.forEach((s, i) => { s.t = t; s.ph = tau * 9.5 + i; s.dirt = 0; s.expr = s.kick >= 0 ? 'effort' : 'smile'; P[i] = s; });
  } else if (t >= 77.3 && t < 79.3) {
    const lead = 22.5 - (t - 77.3) * 1.7;
    for (let i = 0; i < 10; i++) { const red = i < 5; const k = red ? i : i - 5; P[i] = { t, x: red ? -.75 : .75, z: lead + k * 1.6 + 1, ry: PI, run: .22, ph: t * 7 + (red ? 0 : PI), expr: 'smile', dirt: 0, headY: (red ? 1 : -1) * .15 * Math.sin(t + i) }; }
    ballP = [0, -10, 0, 0];
  } else if (t >= 79.3) {
    const S = matchState(M3, t); ballP = S.ball; S.pl.forEach((s, i) => { s.t = t; s.dirt = 0; s.expr = s.kick >= 0 ? 'effort' : 'smile'; P[i] = finalExtras(i, t, s); });
  }
  players.forEach((p, i) => p.set(P[i]));
  ball.visible = !!ballP && ballP[1] > -1; if (ballP) { ball.position.set(ballP[0], ballP[1], ballP[2]); ball.rotation.x = (ballP[0] + ballP[2]) * 3; ball.rotation.z = ballP[0] * 2; }
  if (t >= 39.4 && t < 43.12) { ball.visible = true; ball.position.set(-4.3, .1, -1.6); ball.rotation.set(.3, 0, .2); }
  // dust and splashes
  puffs.forEach(s => s.visible = false);
  if (t < 10.4) { let n = 0; const S = matchState(M1, t); for (let i = 0; i < 10 && n < 70; i++) for (let j = 0; j < 7; j++) { const per = .9; const off = j * per / 7 + i * .13; const ts = Math.floor((t - off) / per) * per + off; const age = t - ts; const Sp = matchState(M1, ts).pl[i]; const s = puffs[n++]; if (Sp.run < .3) continue; s.visible = true; s.position.set(Sp.x + Math.sin(j * 7 + i) * .3, .15 + age * .5, Sp.z + Math.cos(j * 5 + i) * .3); const sc = (.5 + age * 1.6) * Sp.run; s.scale.set(sc, sc * .8, 1); s.material.opacity = (1 - age / per) * .35 * (1 - ss(9.8, 10.4, t)); } }
  splashes.forEach(s => s.visible = false);
  if (t > 11.5 && t < 17.0) { let n = 0; for (const sl of M1.slips) { const age = t - sl[1] - .2; if (age < 0 || age > .7) continue; const S0 = matchState(M1, sl[1]).pl[sl[0]]; for (let k = 0; k < 10 && n < 60; k++) { const s = splashes[n++]; s.visible = true; const a = k / 10 * PI * 2; const v = 2.5 + (k % 3); s.position.set(S0.x + Math.cos(a) * (.5 + v * age), .1 + 2.2 * age - 9 * age * age, S0.z + Math.sin(a) * (.5 + v * age)); if (s.position.y < .05) s.visible = false; } } }

  // ---------- workers ----------
  const Wk = [];
  if (t >= 18.72 && t < 20.9) {
    if (t < 19.5) { const pos = [[-31.5, 9.4, .8], [-29.6, 8.8, -.6], [-28.2, 10.2, -1.3], [-32.4, 11, 1.6]]; pos.forEach((p, i) => Wk.push({ t, x: p[0], z: p[1], ry: p[2], kneel: 1, work: t * 6 + i * 1.3, expr: 'smile' })); }
    else { const fx = lerp(-42, 42, ease((t - 19.45) / 1.25)); for (let i = 0; i < 4; i++) Wk.push({ t, x: fx - 1, z: -18 + i * 12, ry: PI / 2, run: .5, ph: t * 14 + i, push: 1, expr: 'smile' }); }
  } else if (t >= 31.05 && t < 32.3) {
    const mx = lerp(-40, 40, (t - 31.05) / 1.3); Wk.push({ t, x: mx - 5, z: 15.5, ry: PI / 2, run: .9, ph: t * 11, rake: 0, expr: 'smile' }, { t, x: mx - 7, z: 12.3, ry: PI / 2, run: .9, ph: t * 11 + 2, expr: 'neutral' });
  } else if (t >= 32.3 && t < 37.4) {
    const fz = 12 + Math.min(t, 34.2) * 2 - 32.3 * 2;
    Wk.push({ t, x: 2.2, z: fz - 1.2, ry: 0, push: 1, run: .25, ph: t * 6, expr: 'effort' }, { t, x: 3.7, z: fz - 1.3, ry: 0, push: 1, run: .25, ph: t * 6 + PI, expr: 'effort' });
    Wk.push({ t, x: .55, z: 5.9, ry: -PI / 2, kneel: 1, work: t * 7, expr: 'smile', headY: .1 }, { t, x: -1.6, z: 8.5, ry: PI / 2 + .4, kneel: 1, work: t * 6 + 2, expr: 'neutral' });
  } else if (t >= 50.92 && t < 56.4) {
    const xr = -14 + Math.min(t, 53.4) * 3 - 50.92 * 3;
    Wk.push({ t, x: xr - 1.9, z: 12, ry: -PI / 2 + PI, sit: 1, sitH: .75, expr: 'neutral' });
    Wk.push({ t, x: xr - 6, z: 16, ry: PI / 2 - .3, rake: 1, work: t * 5, expr: 'smile' }, { t, x: xr - 8, z: 9, ry: PI / 2 + .2, rake: 1, work: t * 5 + 1.6, expr: 'neutral' });
    Wk.push({ t, x: -26, z: 18.5, ry: PI / 2, kneel: .6, expr: 'neutral', headY: .2 });
  } else if (t >= 60.5 && t < 62.9) {
    const r = ss(61.2, 62.05, t); for (const s of [-1, 1]) Wk.push({ t, x: 29.2 + (1 - r) * 1.2, z: s * 3.6, ry: PI / 2, push: 1, run: .15, ph: t * 5, expr: r < 1 ? 'effort' : 'smile', headX: -.3 * (1 - r) });
    Wk.push({ t, x: 25.5, z: 2.6, ry: PI / 2 + .5, expr: 'smile', point: ss(62.3, 62.6, t) * .0, run: 0 });
  } else if (t >= 62.9 && t < 63.92) {
    const z = 20 - (t - 62.9) * 5; Wk.push({ t, x: 0, z: z + 1.0, ry: PI, push: .8, run: .45, ph: t * 10, expr: 'smile' });
  } else if (t >= 65.0 && t < 66.42) {
    Wk.push({ t, x: -9.8, z: 20.6, ry: .3, expr: 'smile', run: 0, push: .6 }, { t, x: -4.6, z: 20.8, ry: -.3, expr: 'smile', run: 0, push: .6 });
  }
  setWorkers(Wk);
  // machines
  roller.visible = t >= 50.92 && t < 56.4; if (roller.visible) { const xr = -14 + Math.min(t, 53.4) * 3 - 50.92 * 3; roller.position.set(xr, 0, 12); roller.userData.drum.rotation.y = -xr / .75; }
  if (roller.visible) { /* driver */ }
  cutters.forEach((c, i) => { c.visible = t >= 31.05 && t < 32.3; c.position.set(lerp(-40, 40, (t - 31.05) / 1.3) + 1, 0, -14 + i * 14); });
  tripod.visible = t >= 50.92 && t < 56.4; tripod.position.set(-27, 0, 20); tripod.rotation.y = t * 2;
  spreaders.forEach((s, i) => { s.visible = t >= 19.5 && t < 20.9; const fx = lerp(-42, 42, ease((t - 19.45) / 1.25)); s.position.set(fx, 0, -18 + i * 12); s.rotation.y = PI / 2; });
}

// ================= API =================
window.renderAt = t => { update(t); renderer.render(scene, camera); return true; };
window.frameJPEG = q => renderer.domElement.toDataURL('image/jpeg', q || .92);
window.ready = true;
if (QS.has('t')) window.renderAt(+QS.get('t'));
else if (QS.has('play')) { const a = new Audio('narracao.wav'); let t0 = null; const loop = now => { if (t0 === null) t0 = now; const t = (now - t0) / 1000; window.renderAt(Math.min(t, 87.8)); requestAnimationFrame(loop); }; a.play().catch(() => { }); requestAnimationFrame(loop); }
