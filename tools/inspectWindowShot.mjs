// RP7: a screenshot of the inspect window with a real portrait (the peer's doll composed from its look through
// RemotePlayers.portrait) heading a story. Usage: ARENA2_PATH=<dir> node tools/inspectWindowShot.mjs [out.png].
// Exit 1 when no portrait is drawn.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = process.argv[2] || 'inspect-window.png';
const PORT = Number(process.env.PORT || 5298);
const server = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
await page.route('**/play/inspect.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#222"></body></html>' }));
await page.goto(`http://localhost:${PORT}/play/inspect.html`);
const out = await page.evaluate(async () => {
  const { Renderer } = await import('/src/render/renderer.js');
  const { DFPalette } = await import('/src/formats/dfPalette.js');
  const { getBytes } = await import('/src/scenes/dataSource.js');
  const { createDataPipeline } = await import('/src/scenes/dataPipeline.js');
  const { RemotePlayers } = await import('/src/net/remotePlayers.js');
  const { createProfileWindow, profileView, setProfileStoryTab, setProfilePortrait } = await import('/src/ui/profileWindow.js');
  const { portraitNode } = await import('/src/rp/rpPortrait.js');
  const canvas = document.createElement('canvas');
  const renderer = new Renderer(canvas);
  const palette = new DFPalette();
  palette.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
  const pipeline = createDataPipeline({ renderer, arch: { getRecordIndex: () => -1, getMesh: () => null }, palette, fetch: getBytes });
  const rp = new RemotePlayers({ renderer, deps: { fetchBytes: getBytes, palette, getTexture: pipeline.getTexture, uploadRecordFrame: pipeline.uploadRecordFrame, audio: null } });
  const look = { race: 'Breton', gender: 'female', faceIndex: 2, class: 'Bard', items: [] };
  setProfilePortrait((_id, doc) => portraitNode(doc, look, (l) => rp.portrait(l)));
  setProfileStoryTab((_id, doc) => { const d = doc.createElement('div'); d.style.padding = '8px'; d.textContent = 'A wandering scribe from Daggerfall, looking for a ship north.'; return d; });
  const w = createProfileWindow({ doc: document, win: window });
  w.show('peer1', profileView({ name: 'Ann Vel', state: 'answered' }));
  for (let i = 0; i < 100; i++) { const c = document.querySelector('.dfprofile-portrait'); if (c && c.width > 1) break; await new Promise((r) => { setTimeout(r, 100); }); }
  const c = document.querySelector('.dfprofile-portrait');
  return { w: c?.width ?? 0, h: c?.height ?? 0, first: document.querySelector('.dfprofile-head')?.firstElementChild?.className ?? null };
});
await page.screenshot({ path: OUT });
console.log(JSON.stringify(out));
const ok = out.w > 1 && out.h > 1 && out.first === 'dfprofile-portrait';
console.log(ok ? `ok: a ${out.w}x${out.h} portrait heads the card; ${OUT}` : 'FAIL: no portrait');
if (errors.length) console.log('errors:', errors.slice(0, 4).join('\n  '));
await browser.close(); await server.close();
process.exit(ok && !errors.length ? 0 : 1);
