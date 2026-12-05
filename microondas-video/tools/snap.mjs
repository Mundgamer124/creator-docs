// Renderiza alguns instantes isolados para inspeção: node tools/snap.mjs out_dir t1 t2 ...
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // Playwright pré-instalado no sistema
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../render/server.mjs';
const [out, ...times] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const srv = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.text().slice(0, 400)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, e.stack?.slice(0, 600)));
await page.goto(`http://127.0.0.1:${srv.address().port}/src/index.html`);
await page.waitForFunction('window.ready === true', null, { timeout: 180000 });
for (const t of times) {
  const t0 = Date.now();
  const data = await page.evaluate((x) => window.renderAt(x), Number(t));
  fs.writeFileSync(path.join(out, `t${Number(t).toFixed(2).padStart(6, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
  console.log('t', t, (Date.now() - t0) + 'ms');
}
await browser.close(); srv.close();
