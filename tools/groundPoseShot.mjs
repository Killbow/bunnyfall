// RP5: a screenshot of the 2D form of the ground poses. Three peers with the same doll stand in a row, drawn by the
// real RemotePlayers layer: standing (gp absent), sitting on the ground (gp 1) and kneeling (gp 2), with a line at the
// floor, and the space below it painted over as the game's floor would hide it (this page draws no floor). Usage: ARENA2_PATH=<dir> node tools/groundPoseShot.mjs [out.png]. Exit 1 when the dolls are not lowered.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = process.argv[2] || 'ground-poses.png';
const PORT = Number(process.env.PORT || 5297);

const server = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
await page.route('**/play/ground-pose.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#000"></body></html>' }));
await page.goto(`http://localhost:${PORT}/play/ground-pose.html`);
const out = await page.evaluate(async () => {
  const { Renderer, WORLD_FRAME } = await import('/src/render/renderer.js');
  const { perspective, lookAt, mirrorProjectionX } = await import('/src/world/mat4.js');
  const { DFPalette } = await import('/src/formats/dfPalette.js');
  const { getBytes } = await import('/src/scenes/dataSource.js');
  const { createDataPipeline } = await import('/src/scenes/dataPipeline.js');
  const { RemotePlayers } = await import('/src/net/remotePlayers.js');
  const { setPref } = await import('/src/ui/uiPrefs.js');
  setPref('peerClassSprites', false);
  const W = 640, H = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  document.body.appendChild(canvas);
  const floor = document.createElement('div');
  document.body.appendChild(floor);
  const renderer = new Renderer(canvas);
  const palette = new DFPalette();
  palette.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
  const pipeline = createDataPipeline({ renderer, arch: { getRecordIndex: () => -1, getMesh: () => null }, palette, fetch: getBytes });
  const rp = new RemotePlayers({ renderer, deps: { fetchBytes: getBytes, palette, getTexture: pipeline.getTexture, uploadRecordFrame: pipeline.uploadRecordFrame, audio: null } });
  const look = { race: 'Nord', gender: 'male', faceIndex: 0, class: 'Warrior', items: [] };
  const peers = [0, 1, 2].map((gp) => ({ id: `peer${gp}`, name: ['Standing', 'Sitting', 'Kneeling'][gp], told: true, look,
    shown: { x: (gp - 1) * 1.4, y: 0, z: 5, yaw: Math.PI, pitch: 0, mv: 0, an: 0, fk: 0, wd: 0, ...(gp ? { gp } : {}) } }));
  const proj = mirrorProjectionX(perspective(Math.PI / 3, W / H, 0.1, 500));
  const eye = [0, 1.0, 0];
  const view = lookAt(eye, [0, 0.9, 5], [0, 1, 0]);
  const right = new Float32Array([1, 0, 0]), up = new Float32Array([0, 1, 0]);
  for (let f = 0; f < 240; f++) {
    rp.sync(peers, (s) => [s.x, s.y, s.z], { bodyHeight: () => 0, dt: 1 / 60, eye });
    renderer.beginFrame(proj, view, new Float32Array([0.3, 0.8, 0.5]), WORLD_FRAME);
    renderer.drawBillboards([...rp.batches()], right, up);
    renderer.resolveFrame?.();
    await new Promise((r) => requestAnimationFrame(r));
  }
  // The floor's line on screen, from the projection of a point on it at the peers' depth.
  const m = new Float32Array(16);
  const mul = (a, b) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; m[i * 4 + j] = s; } return m; };
  const pv = mul(proj, view);
  const clip = [0, 1, 2, 3].map((r) => pv[r] * 0 + pv[4 + r] * 0 + pv[8 + r] * 5 + pv[12 + r]);
  const fy = (1 - clip[1] / clip[3]) / 2 * H;
  Object.assign(floor.style, { position: 'absolute', left: '0', top: `${fy}px`, width: `${W}px`, height: `${H - fy}px`, background: '#5a4632', borderTop: '1px solid #0f0' });
  return { origins: [...rp._batches.values()].map((e) => ({ id: e.peer?.id, y: e.batch.origin[1] })), floorPx: fy };
});
await page.screenshot({ path: OUT });
console.log(JSON.stringify(out));
const y = Object.fromEntries(out.origins.map((o) => [o.id, o.y]));
const ok = y.peer0 === 0 && y.peer1 < y.peer2 && y.peer2 < 0;
console.log(ok ? `ok: standing ${y.peer0}, sitting ${y.peer1}, kneeling ${y.peer2}; ${OUT}` : 'FAIL: the dolls are not lowered by pose');
if (errors.length) console.log('errors:', errors.slice(0, 4).join('\n  '));
await browser.close(); await server.close();
process.exit(ok && !errors.length ? 0 : 1);
