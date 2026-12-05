// Cozinha moderna: piso de madeira, azulejos, bancada de mármore, armários, janela e objetos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodFloor, wallTiles, marble } from '../lib/textures.js';

export const COUNTER_Y = 0.92;
const rb = (w, h, d, m, r = 0.01) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

export function buildKitchen(scene) {
  const g = new THREE.Group(); g.name = 'cozinha'; scene.add(g);
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: woodFloor(), roughness: 0.55 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xf3ede4, roughness: 0.9 }),
    tiles: new THREE.MeshStandardMaterial({ map: wallTiles(), roughness: 0.35 }),
    top: new THREE.MeshPhysicalMaterial({ map: marble(), roughness: 0.18, clearcoat: 0.6 }),
    cab: new THREE.MeshStandardMaterial({ color: 0x7fa58f, roughness: 0.55 }),
    cabUp: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 }),
    handle: new THREE.MeshStandardMaterial({ color: 0xc8a165, metalness: 0.9, roughness: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb07a48, roughness: 0.6 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.4 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f8f4a, roughness: 0.6, side: THREE.DoubleSide }),
    sky: new THREE.MeshBasicMaterial({ color: 0xcfe8ff }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.95, roughness: 0.2 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd94b3d, roughness: 0.35 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.4 }),
    green: new THREE.MeshStandardMaterial({ color: 0x8cc152, roughness: 0.4 }),
  };
  // piso e paredes
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const back = at(new THREE.Mesh(new THREE.PlaneGeometry(12, 6), M.wall), 0, 3, -0.33); back.receiveShadow = true; g.add(back);
  const splash = at(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.95), M.tiles), 0, COUNTER_Y + 0.47, -0.329); splash.receiveShadow = true; g.add(splash);
  const left = at(new THREE.Mesh(new THREE.PlaneGeometry(8, 6), M.wall), -2.6, 3, 3); left.rotation.y = Math.PI / 2; left.receiveShadow = true; g.add(left);
  // bancada (armários inferiores + tampo)
  const cab = at(rb(4.4, 0.86, 0.6, M.cab, 0.01), -0.2, 0.43, -0.03); cab.receiveShadow = cab.castShadow = true; g.add(cab);
  const plinth = at(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.55), new THREE.MeshStandardMaterial({ color: 0x2b2b2b })), -0.2, 0.04, -0.05); g.add(plinth);
  for (let i = 0; i < 6; i++) {
    const x = -2.2 + 0.37 + i * 0.73;
    const door = at(rb(0.7, 0.72, 0.02, M.cab, 0.008), x, 0.48, 0.275); door.castShadow = true; door.receiveShadow = true; g.add(door);
    const h = at(rb(0.16, 0.014, 0.022, M.handle, 0.006), x, 0.78, 0.3); g.add(h);
  }
  const top = at(rb(4.5, 0.045, 0.66, M.top, 0.01), -0.2, COUNTER_Y - 0.0225, -0.005); top.receiveShadow = true; top.castShadow = true; g.add(top);
  // armários superiores (altos, para não colidir com o modelo ampliado)
  for (let i = 0; i < 5; i++) {
    const x = -1.9 + i * 0.8; if (Math.abs(x + 1.1) < 0.1) continue;
    const c = at(rb(0.78, 0.7, 0.36, M.cabUp, 0.01), x, 2.25, -0.15); c.castShadow = true; c.receiveShadow = true; g.add(c);
    const h = at(rb(0.014, 0.16, 0.02, M.handle, 0.006), x + 0.3, 2.0, 0.04); g.add(h);
  }
  // janela com luz do dia
  const win = new THREE.Group(); at(win, -1.1, 1.75, -0.325); g.add(win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.86), new THREE.ShaderMaterial({
    uniforms: {}, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; void main(){ vec3 a=vec3(0.62,0.82,1.0), b=vec3(1.0,0.96,0.86); vec3 c=mix(b,a,smoothstep(0.,1.,vUv.y)); c+= vec3(0.3,0.5,0.25)*smoothstep(0.25,0.0,vUv.y)*0.6; gl_FragColor=vec4(c*1.35,1.);}',
  }));
  win.add(sky);
  const frameM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const [w, h, x, y] of [[0.86, 0.04, 0, 0.45], [0.86, 0.06, 0, -0.45], [0.04, 0.94, -0.41, 0], [0.04, 0.94, 0.41, 0], [0.03, 0.9, 0, 0], [0.8, 0.03, 0, 0.05]])
    win.add(at(rb(w, h, 0.05, frameM, 0.006), x, y, 0.02));
  // planta no peitoril e objetos na bancada
  const pot = at(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.13, 24), M.pot), -1.35, COUNTER_Y + 0.065, -0.12); pot.castShadow = true; g.add(pot);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.leaf); l.scale.set(0.35, 1.4, 0.12);
    l.position.set(-1.35 + Math.cos(a) * 0.04, COUNTER_Y + 0.2 + (i % 4) * 0.025, -0.12 + Math.sin(a) * 0.04); l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6); l.castShadow = true; g.add(l);
  }
  // fruteira
  const bowl = at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f6f8f, roughness: 0.3, side: THREE.DoubleSide })), -0.75, COUNTER_Y + 0.11, -0.05);
  bowl.scale.y = 0.6; bowl.castShadow = true; g.add(bowl);
  for (const [x, z, m, r] of [[-0.79, -0.06, M.red, 0.04], [-0.72, -0.02, M.green, 0.038], [-0.75, -0.1, M.red, 0.037], [-0.7, -0.08, M.yellow, 0.036]]) {
    const f = at(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m), x, COUNTER_Y + 0.08, z); f.castShadow = true; g.add(f);
  }
  // chaleira e pote de utensílios à direita
  const kettle = new THREE.Group(); at(kettle, 1.25, COUNTER_Y, -0.12); g.add(kettle);
  const kb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), M.steel); kb.scale.y = 0.9; kb.position.y = 0.09; kettle.add(kb);
  const kh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x222222 })); kh.position.y = 0.17; kettle.add(kh);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.1, 12), M.steel); sp.position.set(0.11, 0.11, 0); sp.rotation.z = -0.9; kettle.add(sp);
  kettle.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const jar = at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.16, 24), M.pot), 1.6, COUNTER_Y + 0.08, -0.15); jar.castShadow = true; g.add(jar);
  for (let i = 0; i < 4; i++) {
    const u = at(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8), M.wood), 1.6 + (i - 1.5) * 0.018, COUNTER_Y + 0.21, -0.15); u.rotation.z = (i - 1.5) * 0.12; g.add(u);
  }
  // tábua de corte
  const board = at(rb(0.38, 0.02, 0.26, M.wood, 0.008), -0.1 - 0.55, COUNTER_Y + 0.01, 0.12); board.rotation.y = 0.2; board.castShadow = true; board.receiveShadow = true;
  g.add(board);
  // luminárias pendentes (decorativas, fora do quadro na maior parte do tempo)
  return g;
}

export function buildLights(scene) {
  const hemi = new THREE.HemisphereLight(0xe6efff, 0x8a6a4c, 0.55); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
  key.position.set(-1.6, 3.2, 2.6); key.target.position.set(0.2, 1.0, 0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.2, near: 0.5, far: 8 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.7); fill.position.set(2.5, 1.6, 2.0); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xbfe4ff, 1.4); rim.position.set(1.5, 2.5, -1.5); scene.add(rim);
  const window = new THREE.PointLight(0xfff3e0, 1.2, 4, 1.5); window.position.set(-1.1, 1.8, 0.3); scene.add(window);
  return { hemi, key, fill, rim, window };
}
