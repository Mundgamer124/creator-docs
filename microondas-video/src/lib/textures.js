// Texturas procedurais desenhadas em canvas (sem imagens externas).
import * as THREE from 'three';
import { rng } from './anim.js';

function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

export function woodFloor() {
  const R = rng(7);
  return canvasTex(1024, 1024, (g, w, h) => {
    const plankH = h / 8;
    for (let i = 0; i < 8; i++) {
      const off = R() * w;
      for (let k = -1; k < 3; k++) {
        const x0 = off + k * w * 0.62;
        const base = 0.85 + R() * 0.25;
        const col = [168 * base, 118 * base, 78 * base];
        g.fillStyle = `rgb(${col.map((c) => c | 0)})`;
        g.fillRect(x0, i * plankH, w * 0.62, plankH);
        for (let s = 0; s < 40; s++) {               // veios
          const y = i * plankH + R() * plankH;
          g.strokeStyle = `rgba(80,45,20,${0.05 + R() * 0.1})`; g.lineWidth = 1 + R() * 2;
          g.beginPath(); g.moveTo(x0, y);
          g.bezierCurveTo(x0 + w * 0.2, y + (R() - 0.5) * 8, x0 + w * 0.4, y + (R() - 0.5) * 8, x0 + w * 0.62, y + (R() - 0.5) * 6);
          g.stroke();
        }
        g.fillStyle = 'rgba(40,20,8,0.55)'; g.fillRect(x0, i * plankH, 3, plankH);
      }
      g.fillStyle = 'rgba(40,20,8,0.6)'; g.fillRect(0, i * plankH, w, 3);
    }
  }, { repeat: [3, 3] });
}

export function wallTiles() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(3);
    g.fillStyle = '#d9d2c8'; g.fillRect(0, 0, w, h);      // rejunte
    const tw = w / 4, th = h / 8;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const x = c * tw + (r % 2 ? tw / 2 : 0), y = r * th;
      const v = 0.93 + R() * 0.07;
      const grd = g.createLinearGradient(x, y, x, y + th);
      grd.addColorStop(0, `rgb(${(232 * v) | 0},${(240 * v) | 0},${(236 * v) | 0})`);
      grd.addColorStop(1, `rgb(${(214 * v) | 0},${(226 * v) | 0},${(222 * v) | 0})`);
      g.fillStyle = grd; g.fillRect(x + 4, y + 4, tw - 8, th - 8);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 6, y + 6, tw - 12, 4);
    }
  }, { repeat: [3, 2] });
}

export function marble() {
  return canvasTex(1024, 512, (g, w, h) => {
    const R = rng(11);
    g.fillStyle = '#f1efea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(120,115,110,${0.05 + R() * 0.18})`; g.lineWidth = 0.5 + R() * 2.5;
      g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (R() - 0.3) * 160; y += (R() - 0.5) * 90; g.lineTo(x, y); }
      g.stroke();
    }
  }, { repeat: [1, 1] });
}

/** Chapa metálica perfurada da porta: alpha (furos transparentes). */
export function perforated(holes = 48, { color = '#151515' } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const s = w / holes;
    for (let r = 0; r < holes; r++) for (let c = 0; c < holes; c++) {
      g.beginPath(); g.arc(c * s + s / 2 + (r % 2 ? s / 2 : 0), r * s * 0.87 + s / 2, s * 0.34, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

export function quilted(color = '#c62828') {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 4;
    for (let i = -w; i < w * 2; i += 42) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke();
    }
  }, { repeat: [2, 2] });
}

export function pcb() {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(5);
    g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a646'; g.lineWidth = 3;
    for (let i = 0; i < 60; i++) {
      let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { if (R() > 0.5) x += (R() - 0.5) * 200; else y += (R() - 0.5) * 200; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = '#d8c070';
    for (let i = 0; i < 120; i++) { g.beginPath(); g.arc(R() * w, R() * h, 4, 0, 7); g.fill(); }
  });
}

/** Texto em pílula para os rótulos das peças. */
export function labelTexture(text, { bg = 'rgba(12,22,40,0.88)', fg = '#ffffff', accent = '#38bdf8', font = 'Inter', size = 64 } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = `900 ${size}px ${font}`;
  const tw = g.measureText(text).width;
  c.width = Math.ceil(tw + size * 1.4); c.height = Math.ceil(size * 1.7);
  g.font = `900 ${size}px ${font}`;
  const r = c.height / 2;
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, c.width - 8, c.height - 8, r - 4); g.fill();
  g.strokeStyle = accent; g.lineWidth = 6; g.stroke();
  g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, aspect: c.width / c.height };
}

/** Painel do micro-ondas (display de 7 segmentos imitado com fonte mono). */
export class DisplayTexture {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = 256; this.c.height = 96;
    this.g = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.last = null;
  }
  set(text, on = true) {
    const key = text + on; if (key === this.last) return; this.last = key;
    const g = this.g; g.fillStyle = '#05080a'; g.fillRect(0, 0, 256, 96);
    g.font = 'bold 64px "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(60,255,200,0.08)'; g.fillText('8:88', 128, 50);
    if (on) { g.shadowColor = '#3cffc8'; g.shadowBlur = 14; g.fillStyle = '#7dffd9'; g.fillText(text, 128, 50); g.shadowBlur = 0; }
    this.tex.needsUpdate = true;
  }
}

/** Sprite circular suave (vapor, brilhos). */
export function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
