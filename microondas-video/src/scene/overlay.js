// Títulos em letras 3D (extrudadas, com chanfro) numa cena sobreposta com câmera fixa,
// e rótulos das peças (placas com linha-guia) no mundo.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { clamp, easeOutBack, easeOutElastic, smooth } from '../lib/anim.js';
import { labelTexture } from '../lib/textures.js';

export class Overlay {
  constructor(fontJson, env) {
    this.font = new Font(fontJson);
    this.scene = new THREE.Scene(); this.scene.environment = env;
    this.camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.1, 20);
    this.camera.position.set(0, 0, 3);
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-1, 2, 3); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x88ccff, 1.2); rim.position.set(2, -1, -1); this.scene.add(rim);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    this.titles = {};
  }

  /** lines: [{text, color, side, size}] — cria um título 3D centralizado. */
  addTitle(id, lines, { y = 1.15, maxW = 1.5, gap = 0.04 } = {}) {
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    let cy = 0; const meshes = [];
    for (const L of lines) {
      const size = L.size || 0.16;
      const geo = new TextGeometry(L.text, { font: this.font, size, depth: size * 0.32, curveSegments: 8, bevelEnabled: true, bevelThickness: size * 0.06, bevelSize: size * 0.045, bevelSegments: 4 });
      geo.computeBoundingBox(); const bb = geo.boundingBox; const w = bb.max.x - bb.min.x;
      geo.translate(-(bb.min.x + w / 2), -size / 2, -size * 0.16);
      const face = new THREE.MeshPhysicalMaterial({ color: L.color || 0xffffff, roughness: 0.25, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1, emissive: L.color || 0xffffff, emissiveIntensity: 0.12, transparent: true });
      const side = new THREE.MeshStandardMaterial({ color: L.side || 0x1b3a6b, roughness: 0.4, metalness: 0.2, transparent: true });
      const m = new THREE.Mesh(geo, [face, side]);
      const s = Math.min(1, maxW / w); m.scale.setScalar(s);
      cy -= size * s * 0.5; m.position.y = cy; cy -= size * s * 0.5 + gap;
      // contorno escuro atrás para legibilidade
      const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x06121f, transparent: true, opacity: 0.85 }));
      back.scale.set(s * 1.035, s * 1.07, s); back.position.set(0.012, cy + size * s * 0.5 + gap - 0.014, -0.04);
      inner.add(back, m); meshes.push(m, back);
    }
    inner.position.y = -cy / 2;
    g.position.y = y; g.visible = false; this.scene.add(g);
    this.titles[id] = { g, inner, meshes };
  }

  /** Mostra o título entre t0 e t1 com entrada elástica e flutuação. */
  updateTitle(id, t, t0, t1, { pop = 'elastic', spin = 0.06 } = {}) {
    const T = this.titles[id]; const vis = t >= t0 && t <= t1;
    T.g.visible = vis; if (!vis) return;
    const k = (t - t0) / 0.7, out = clamp((t1 - t) / 0.35);
    const sIn = pop === 'elastic' ? easeOutElastic(clamp(k)) : easeOutBack(clamp(k));
    T.g.scale.setScalar(Math.max(0.001, sIn * (0.6 + 0.4 * smooth(out))));
    T.inner.rotation.set((1 - smooth(clamp(k * 1.5))) * -0.9 + Math.sin(t * 1.7) * 0.03, Math.sin(t * 1.1) * spin, Math.sin(t * 0.9) * 0.015);
    T.g.position.z = Math.sin(t * 2.0) * 0.02;
    const op = smooth(out);
    T.meshes.forEach((m) => { const mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach((mm) => { mm.opacity = (mm.isMeshBasicMaterial ? 0.85 : 1) * op; }); });
  }
}

/** Rótulo de peça: placa (sprite) + linha-guia até a peça. */
export class PartLabel {
  constructor(text, accent = '#38bdf8', height = 0.072) {
    const { tex, aspect } = labelTexture(text, { accent, size: 64 });
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.sprite.scale.set(height * aspect, height, 1); this.sprite.renderOrder = 60; this.base = this.sprite.scale.clone();
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: accent, transparent: true, depthTest: false, toneMapped: false }));
    this.line.renderOrder = 59;
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: accent, transparent: true, depthTest: false, toneMapped: false }));
    this.dot.renderOrder = 59;
    this.group = new THREE.Group(); this.group.add(this.sprite, this.line, this.dot);
  }
  update(anchor, labelPos, a, scale = 1) {
    this.group.visible = a > 0.01; if (!this.group.visible) return;
    this.sprite.position.copy(labelPos);
    const cam = PartLabel.camera;                       // tamanho constante na tela (~3,4% da altura)
    const k = cam ? (0.034 * 2 * cam.position.distanceTo(labelPos) * Math.tan((cam.fov * Math.PI) / 360)) / this.base.y : 1;
    this.sprite.scale.copy(this.base).multiplyScalar(k * scale * (0.7 + 0.3 * easeOutBack(a)));
    this.sprite.material.opacity = a; this.line.material.opacity = a * 0.9; this.dot.material.opacity = a;
    const p = this.line.geometry.attributes.position; p.setXYZ(0, anchor.x, anchor.y, anchor.z); p.setXYZ(1, labelPos.x, labelPos.y, labelPos.z); p.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
    this.dot.position.copy(anchor);
  }
}
