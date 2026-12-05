// Utilitários de animação. Tudo é função pura do tempo t (segundos), o que torna a
// renderização quadro a quadro determinística e paralelizável.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInCubic = (t) => Math.pow(clamp(t), 3);
export const easeInOutCubic = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (t, s = 1.70158) => { t = clamp(t); const c3 = s + 1; return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
export const easeOutElastic = (t) => {
  t = clamp(t); if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1;
};
/** 0→1 entre a e b (suavizado). */
export const ramp = (t, a, b, ease = smooth) => ease((t - a) / (b - a));
/** sobe em [a, a+inD], fica em 1 e desce em [b-outD, b]. */
export const window01 = (t, a, b, inD = 0.3, outD = 0.3) => Math.min(ramp(t, a, a + inD), 1 - ramp(t, b - outD, b));

const EASES = { s: smooth, ss: smoother, io: easeInOutCubic, o: easeOutCubic, i: easeInCubic, l: (x) => clamp(x), back: easeOutBack, step: (x) => (x >= 1 ? 1 : 0) };

/**
 * Interpola uma trilha de chaves [[t, valor, ease?], ...]. O valor pode ser número ou array.
 * O ease da chave de destino define a curva do trecho que chega nela.
 */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const f = (EASES[e] || (typeof e === 'function' ? e : smoother))(t1 === t0 ? 1 : (t - t0) / (t1 - t0));
      if (Array.isArray(v0)) return v0.map((x, j) => lerp(x, v1[j], f));
      return lerp(v0, v1, f);
    }
  }
  return keys[keys.length - 1][1];
}

/** Ruído suave 1D determinístico (soma de senos com fases fixas). */
export function noise1(t, seed = 0) {
  return (Math.sin(t * 1.31 + seed * 12.9898) * 0.5 + Math.sin(t * 2.17 + seed * 78.233) * 0.3 + Math.sin(t * 3.73 + seed * 37.719) * 0.2);
}

/** Gerador pseudoaleatório com semente (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
