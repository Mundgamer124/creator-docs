// Converte uma fonte OTF/TTF em typeface JSON do Three.js (só os glifos usados nos títulos).
// Uso: node tools/font2typeface.mjs assets/fonts/Inter-Black.otf build/font-titulo.json
import fs from 'node:fs';
import opentype from 'opentype.js';
const [src, dst] = process.argv.slice(2);
const font = opentype.parse(fs.readFileSync(src).buffer);
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÁÂÃÀÉÊÍÓÔÕÚÇáâãàéêíóôõúç!?:=-.,→°δ+−() ';
const scale = 100000 / ((font.unitsPerEm || 2048) * 72);
const r = Math.round, glyphs = {};
const isCFF = !!font.tables.cff;
for (const ch of chars) {
  const g = font.charToGlyph(ch);
  if (!g || (g.index === 0 && ch !== ' ')) { console.warn('sem glifo:', ch); continue; }
  let cmds = g.path.commands;
  if (isCFF) cmds = reverse(cmds);                       // CFF usa orientação oposta à do TrueType
  let o = '';
  for (const c of cmds) {
    const t = c.type.toLowerCase() === 'c' ? 'b' : c.type.toLowerCase();
    o += t + ' ';
    if (c.x !== undefined) o += r(c.x * scale) + ' ' + r(c.y * scale) + ' ';
    if (c.x1 !== undefined) o += r(c.x1 * scale) + ' ' + r(c.y1 * scale) + ' ';
    if (c.x2 !== undefined) o += r(c.x2 * scale) + ' ' + r(c.y2 * scale) + ' ';
  }
  const bb = g.getBoundingBox();
  glyphs[ch] = { ha: r(g.advanceWidth * scale), x_min: r(bb.x1 * scale), x_max: r(bb.x2 * scale), o };
}
function reverse(commands) {
  const paths = []; let p;
  for (const c of commands) { if (c.type === 'M') { p = [c]; paths.push(p); } else if (c.type !== 'Z') p.push(c); }
  const out = [];
  for (const p of paths) {
    out.push({ type: 'M', x: p[p.length - 1].x, y: p[p.length - 1].y });
    for (let i = p.length - 1; i > 0; i--) {
      const c = p[i], prev = p[i - 1], n = { type: c.type, x: prev.x, y: prev.y };
      if (c.type === 'Q') { n.x1 = c.x1; n.y1 = c.y1; }
      if (c.type === 'C') { n.x1 = c.x2; n.y1 = c.y2; n.x2 = c.x1; n.y2 = c.y1; }
      out.push(n);
    }
    out.push({ type: 'Z' });
  }
  return out;
}
fs.writeFileSync(dst, JSON.stringify({ glyphs, familyName: font.names.fontFamily?.en || 'font', ascender: r(font.ascender * scale),
  descender: r(font.descender * scale), underlinePosition: 0, underlineThickness: 0,
  boundingBox: { xMin: 0, xMax: 0, yMin: 0, yMax: 0 }, resolution: 1000, original_font_information: {} }));
console.log('fonte gerada:', dst, Object.keys(glyphs).length, 'glifos');
