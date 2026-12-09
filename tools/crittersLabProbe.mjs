// Screenshots of the wild critters lab (critters.html): every creature in every pose, drawn by the game's renderer,
// at two moments of the animation, to tools/shots/critters/lab-<t>.png. Exits non-zero on a page error or when a
// strip does not load. Needs no game data. Run: node tools/crittersLabProbe.mjs
// SHOT_BROWSER=/path/to/chrome picks the browser binary.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = 'tools/shots/critters';
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.SHOT_PORT || 5254);
const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, ...(process.env.SHOT_BROWSER ? { executablePath: process.env.SHOT_BROWSER } : {}), args: ['--ignore-gpu-blocklist'] });
const errors = [];
let code = 0;
try {
  for (const t of ['0.1', '0.5']) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 760 } });
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('response', (r) => { if (r.status() >= 400) console.log(`  ${r.status()} ${r.url()}`); });
    page.on('console', (m) => { if (m.type() === 'error' || /critter/i.test(m.text())) errors.push(`[console ${m.type()}] ${m.text()}`); });
    await page.goto(`http://localhost:${PORT}/critters.html?still&t=${t}`, { timeout: 120000 });
    await page.waitForFunction(() => { const s = window.__crittersLab?.(); return !!s && s.drawn === s.cells; }, null, { timeout: 120000 });
    await page.waitForFunction(() => window.__frame > 5, null, { timeout: 60000 });
    const s = await page.evaluate(() => window.__crittersLab());
    await page.screenshot({ path: `${OUT}/lab-${t}.png` });
    console.log(`t ${t}: ${JSON.stringify(s)} -> ${OUT}/lab-${t}.png`);
    await page.close();
  }
} catch (e) { console.error(String(e?.stack ?? e)); code = 1; }
if (errors.length) { console.error(errors.join('\n')); code = 1; }
await browser.close();
await server.close();
process.exit(code);
