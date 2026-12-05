// Renderiza os quadros da animação: abre src/index.html no Chromium headless, chama
// window.renderAt(t) para cada quadro e grava JPEGs em build/frames.
// Uso: node render/render.mjs [inicio] [fim] [passo]   (índices de quadro; vários processos em paralelo)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // Playwright pré-instalado no sistema
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './server.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timeline.json')));
const total = Math.ceil(TL.duration * TL.fps);
const [a = 0, b = total, step = 1] = process.argv.slice(2).map(Number);
const outDir = process.env.FRAMES_DIR || path.join(ROOT, 'build/frames');
fs.mkdirSync(outDir, { recursive: true });
const srv = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: TL.width, height: TL.height } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => { console.log('[pageerror]', e.message); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${srv.address().port}/src/index.html`);
await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
const t0 = Date.now(); let n = 0;
for (let f = a; f < Math.min(b, total); f += step) {
  const file = path.join(outDir, String(f).padStart(5, '0') + '.jpg');
  if (fs.existsSync(file) && !process.env.FORCE) continue;
  const data = await page.evaluate((t) => window.renderAt(t), f / TL.fps);
  fs.writeFileSync(file + '.tmp', Buffer.from(data.split(',')[1], 'base64'));
  fs.renameSync(file + '.tmp', file);
  if (++n % 25 === 0) console.log(`quadro ${f} (${((Date.now() - t0) / n / 1000).toFixed(2)} s/quadro)`);
}
console.log(`ok: ${n} quadros em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
await browser.close(); srv.close();
