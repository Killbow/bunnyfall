// Browser check of the market stall (Merchant's Counter, Phase C) in real WebGL2: the stall prop (model 991907) drawn by
// the world wiring (trade/counter/counterStallWorld.js) for a stall the "near" read returns, and the placement ghost a
// rented stall opens, red with its front inside a building's footprint and green on open street. The world around is
// scripted: one built town pixel at the scene's origin with a building box and a door, a fake service, a flat ground.
// No servers; ARENA2 for the palette (tools/fetch-data.sh). Fails on any console error.
// Run: node tools/counterStallProbe.mjs [--shots <dir>]   (default shots folder: tools/shots)

import { mkdirSync, existsSync } from 'node:fs';
import { writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const PAGE_NAME = 'counterStall.tmp.html';
const shotsAt = process.argv.indexOf('--shots');
const OUT = shotsAt > 0 ? process.argv[shotsAt + 1] : join(ROOT, 'tools/shots');

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Stall probe</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0d0f14}canvas{position:fixed;left:0;top:0}</style></head><body>
<canvas id="c" width="960" height="540" style="width:960px;height:540px"></canvas>
<script type="module">
import { Renderer } from '/src/render/renderer.js';
import { DFPalette } from '/src/formats/dfPalette.js';
import { getBytes } from '/src/scenes/dataSource.js';
import { createDataPipeline } from '/src/scenes/dataPipeline.js';
import { perspective, mirrorProjectionX, lookAt } from '/src/world/mat4.js';
import { StreamingWorldState } from '/src/world/streamingWorld.js';
import { createCounterStallWorld } from '/src/trade/counter/counterStallWorld.js';
window.__errs = [];
try {
  const canvas = document.getElementById('c');
  const r = new Renderer(canvas);
  const palette = new DFPalette();
  palette.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
  const pipe = createDataPipeline({ renderer: r, arch: null, palette, fetch: getBytes });
  const PX = 207, PY = 213, MAP = 1001, NOW = 1_800_000_000;
  // The scene's origin pixel is the town's: pixel-local metres are scene metres. The town is two blocks by two in the
  // middle of its pixel, so its rect (widened a block) runs 204.8 to 614.4 m; a building at (395..405, 401..407).
  const state = new StreamingWorldState();
  state.init(PX, PY);
  const built = new Map([[PX + ',' + PY, { buildings: [{ aabb: { min: [395, 0, 401], max: [405, 7, 407] } }] }]]);
  const loc = { exterior: { exteriorData: { width: 2, height: 2 } }, mapTableData: { mapId: MAP } };
  const door = { pixelKey: PX + ',' + PY, door: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 380, 0, 380, 1], centre: { x: 0, y: 0, z: 0 } } };
  let feet = [400, 0, 400];
  const said = [];
  let hold = null;
  const standing = { id: 'cstall-0123456789abcdef', map: MAP, region: 17, owner: 'Shopkeep', mine: false, px: PX, py: PY, at: [410, 0, 414], yaw: 0.5, until: NOW + 3600 };
  const world = createCounterStallWorld({
    renderer: r, getGpuMesh: pipe.getGpuMesh, getTexture: pipe.getTexture, uploadRecord: pipe.uploadRecord,
    api: { counterStall: async (b) => (b.op === 'near' ? { ok: true, data: { ok: true, stalls: [standing] } } : { ok: true, data: { ok: true, stall: null, held: hold } }) },
    act: async (b) => (b.op === 'rent' ? (hold = { map: b.map, until: NOW + 600 }, { ok: true, data: { ok: true, held: hold } }) : { ok: false, error: 'stall-bad' }),
    character: () => 'r' + 'a'.repeat(20), say: (l) => said.push(l), hint: (l) => said.push(l), wallet: () => ({ gold: 5000, pay: () => () => {} }), bandOf: () => 'Thriving',
    state, built, locationAt: (k) => (k === PX + ',' + PY ? loc : null), doors: () => [door], tileAt: () => 2, groundY: () => 0,
    outside: () => true, feet: () => feet, facing: () => 0, runs: () => true, now: () => NOW,
  });
  const rented = await world.host.rent(MAP, 17);
  for (let i = 0; i < 5; i++) { world.exteriorSim(); await new Promise((res) => setTimeout(res, 20)); }
  window.__world = { said, rented: rented.ok };
  window.__step = (f) => { feet = f; world.exteriorSim(); const g = world.place.ghost(); return g && { ok: g.ok, refusal: g.refusal, pos: g.pos }; };
  const draw = (e, at, withGhost) => {
    if (!withGhost) world.place.close();
    world.exteriorSim();
    const proj = mirrorProjectionX(perspective(1.0, 960 / 540, 0.1, 2000));
    const view = lookAt(new Float32Array(e), new Float32Array(at), new Float32Array([0, 1, 0]));
    r.setClearColor([0.1, 0.1, 0.4, 1]);
    r.beginFrame(proj, view, new Float32Array([0.3, 0.8, 0.5]), { world: true });
    world.exteriorDraw(r);
    const gl = r.gl;
    const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (!withGhost) world.place.open();
    return px;
  };
  // The pixels that differ between two frames (or from the clear colour), and their mean colour in the first.
  const diff = (a, b) => {
    let n = 0; const sum = [0, 0, 0];
    for (let i = 0; i < a.length; i += 4) {
      const c = b ? [b[i], b[i + 1], b[i + 2]] : [26, 26, 102];
      if (Math.abs(a[i] - c[0]) + Math.abs(a[i + 1] - c[1]) + Math.abs(a[i + 2] - c[2]) < 24) continue;
      n++; sum[0] += a[i]; sum[1] += a[i + 1]; sum[2] += a[i + 2];
    }
    return { n, mean: n ? sum.map((v) => Math.round(v / n)) : null };
  };
  window.__shoot = (e, at, withGhost) => ({ ...diff(draw(e, at, withGhost), null), targets: world.withTargets([]).map((t) => t.key) });
  window.__ghostDiff = (e, at) => { const off = draw(e, at, false), on = draw(e, at, true); return diff(on, off); };

  // The shift at the character's own stall (Task 6): a second world whose read names the stall this character's, a
  // scripted shift, the feet behind the counter. Opening the shop calls a customer up the street.
  const mineStall = { ...standing, id: 'cstall-00000000000000aa', mine: true, at: [440, 0, 440], yaw: 0.5 };
  const customer = { index: 0, kind: 'commoner', want: 'S1', worth: 100, offer: 60, read: null, res: 77 };
  const sview = (o) => ({ index: 0, streak: 0, earned: 0, sold: 0, dayLeft: 50000, vendor: { map: MAP, id: mineStall.id }, stall: true, house: null, shop: { level: 1, xp: 0, next: null, cap: 50000 }, ledger: 0, ...o });
  let sfeet = [440 + Math.sin(0.5) * 1.2, 0, 440 + Math.cos(0.5) * 1.2];
  const street = createCounterStallWorld({
    renderer: r, getGpuMesh: pipe.getGpuMesh, getTexture: pipe.getTexture, uploadRecord: pipe.uploadRecord, uploadRecordFrame: pipe.uploadRecordFrame,
    api: { counterStall: async (b) => (b.op === 'near' ? { ok: true, data: { ok: true, stalls: [mineStall] } } : { ok: true, data: { ok: true, stall: mineStall, held: null } }) },
    act: async () => ({ ok: false, error: 'stall-bad' }), character: () => 'r' + 'a'.repeat(20), say: (l) => said.push(l), wallet: () => null, bandOf: () => 'Thriving',
    state, built, locationAt: (k) => (k === PX + ',' + PY ? loc : null), doors: () => [door], tileAt: () => 2, groundY: () => 0,
    outside: () => true, feet: () => sfeet, facing: () => 0, runs: () => true, now: () => NOW, entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(20) }), hour: () => 12,
    shiftAct: async (body, apply) => {
      const data = body.op === 'read' ? { version: 0, view: null } : body.op === 'open' ? { version: 1, view: sview({ phase: 'idle', customer: null }) }
        : body.op === 'next' ? { version: 2, view: sview({ phase: 'haggle', customer }) } : { version: 3, view: sview({ phase: 'done', customer: null }) };
      const rep = { ok: true, data }; apply?.(rep); return rep;
    },
    stock: async () => ({ ok: true, data: { rows: [{ id: 'S1', item: { shortName: 'Silver Longsword' }, price: 100, units: 1 }] } }), nameOf: (it) => it.shortName,
  });
  await street.host.read();
  for (let i = 0; i < 4; i++) { street.exteriorSim(0, 0.016); await new Promise((res) => setTimeout(res, 20)); }
  const fr = { proj: null, view: null, mwv: { eye: [0, 0, 0] } };
  // One frame of the street: the customers' billboards, drawn over a cleared screen when paint is set.
  window.__streetFrame = (dt, e, at, paint) => {
    street.exteriorSim(0, dt);
    const proj = mirrorProjectionX(perspective(1.0, 960 / 540, 0.1, 2000));
    const view = lookAt(new Float32Array(e), new Float32Array(at), new Float32Array([0, 1, 0]));
    fr.proj = proj; fr.view = view; fr.mwv.eye = e;
    r.setClearColor([0.1, 0.1, 0.4, 1]);
    r.beginFrame(proj, view, new Float32Array([0.3, 0.8, 0.5]), { world: true });
    const batches = [];
    street.exteriorPeople(batches, canvas, fr, dt);
    if (paint) {
      street.exteriorDraw(r);
      if (batches.length) r.drawBillboards(batches, new Float32Array([view[0], view[4], view[8]]), new Float32Array([0, 1, 0]));
    }
    const feetOf = batches.map((b) => [b.origin[0], b.origin[1], b.origin[2]]);
    let px = null;
    if (paint) { const gl = r.gl; px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    return { feet: feetOf, px };
  };
  window.__streetOpen = async () => { await street.shop.room.host.open(); return street.shop.room.host.live(); };
  window.__streetShot = (e, at) => { const on = window.__streetFrame(0, e, at, true); return { ...diff(on.px, null), feet: on.feet }; };
  window.__streetSpot = [440 - Math.sin(0.5) * 1.5, 0, 440 - Math.cos(0.5) * 1.5];
} catch (e) { window.__errs.push(String(e?.stack ?? e)); }
window.__ready = true;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await vite.listen();
const port = vite.httpServer.address().port;
const exe = process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : null);

const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [];
let checks = 0;
const check = (ok, what) => { checks++; if (!ok) fails.push(what); else console.log(`ok   ${what}`); };
try {
  await writeFile(join(ROOT, `tools/${PAGE_NAME}`), PAGE);
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(`page error ${err.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error ${m.text()}`); });
  await page.route('**/tools/arena2/**', (route) => route.continue({ url: route.request().url().replace('/tools/arena2/', '/arena2/') }));
  await page.goto(`http://127.0.0.1:${port}/tools/${PAGE_NAME}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  console.log('page loaded');
  await page.waitForFunction(() => globalThis.__ready === true, null, { timeout: 120000 });
  console.log('page ready');
  const errs = await page.evaluate(() => globalThis.__errs);
  check(errs.length === 0, `the page boots ${errs.join(' | ')}`);
  check(await page.evaluate(() => globalThis.__world.rented), 'renting opens a hold');
  const shoot = (e, at, g) => page.evaluate(([e, at, g]) => globalThis.__shoot(e, at, g), [e, at, g]);
  const ghostDiff = (e, at) => page.evaluate(([e, at]) => globalThis.__ghostDiff(e, at), [e, at]);
  // The stall stands at (410, 414): looked at from ten metres off.
  const eye = [404, 3.5, 404], look = [410, 1, 414];
  // The mesh and the pictures load asynchronously: draw until the stall shows.
  let prop = null;
  for (let i = 0; i < 80; i++) {
    prop = await shoot(eye, look, false);
    if (process.env.PROBE_DEBUG) console.log('draw', i, prop.n, prop.mean);
    if (prop.n > 3000) break;
    await new Promise((res) => setTimeout(res, 250));
  }
  check(prop.targets.includes('yard:stall|cstall-0123456789abcdef'), `the stall near stands as a target (${prop.targets})`);
  check(prop.n > 3000, `the stall prop is on the screen (${prop.n} px, mean ${prop.mean})`);
  await page.screenshot({ path: join(OUT, 'counter-stall-prop.png') });

  // The ghost stands three metres ahead of the feet (facing +z): looked at from behind the player.
  const ghostShot = async (feet, name) => {
    const g = await page.evaluate((f) => globalThis.__step(f), feet);
    const e = [g.pos[0] - 2, 3.2, g.pos[2] - 8], at = [g.pos[0], 1, g.pos[2]];
    let d = null;
    for (let i = 0; i < 20; i++) { d = await ghostDiff(e, at); if (d.n > 1500) break; await new Promise((res) => setTimeout(res, 250)); }
    await shoot(e, at, true);
    await page.screenshot({ path: join(OUT, name) });
    return { g, d };
  };
  // Red: the ghost's footprint inside the building.
  const red = await ghostShot([400, 0, 397], 'counter-stall-ghost-red.png');
  check(!red.g.ok && red.g.refusal === 'stall-building', `the ghost in a building's footprint is refused (${JSON.stringify(red.g)})`);
  check(red.d.n > 1500 && red.d.mean[0] > red.d.mean[1] + 30, `the ghost draws red (${red.d.n} px, mean ${red.d.mean})`);
  // Green: open street.
  const green = await ghostShot([418, 0, 395], 'counter-stall-ghost-green.png');
  check(green.g.ok && green.g.refusal === null, `the ghost on open street may stand (${JSON.stringify(green.g)})`);
  check(green.d.n > 1500 && green.d.mean[1] > green.d.mean[0] + 30, `the ghost draws green (${green.d.n} px, mean ${green.d.mean})`);

  // The street: opening the shop at your own stall calls a townsperson up from 15 to 20 m off, who walks to the front.
  check(await page.evaluate(() => globalThis.__streetOpen()), 'the shop opens at your own stall');
  const spot = await page.evaluate(() => globalThis.__streetSpot);
  const streetEye = [spot[0] - 9, 3, spot[2] - 9];
  let first = null;
  for (let i = 0; i < 40 && !(first?.feet?.length); i++) { first = await page.evaluate(([e, at]) => globalThis.__streetFrame(0.016, e, at, false), [streetEye, spot]); await new Promise((res) => setTimeout(res, 100)); }
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  check(first.feet.length === 1 && flat(first.feet[0], [440, 0, 440]) >= 15, `a customer starts at least 15 m down the street (${JSON.stringify(first.feet)})`);
  let walked = first;
  for (let i = 0; i < 60; i++) walked = await page.evaluate(([e, at]) => globalThis.__streetFrame(0.5, e, at, false), [streetEye, spot]);
  check(walked.feet.length === 1 && flat(walked.feet[0], spot) < 2, `and walks up to stand in front of the counter (${JSON.stringify(walked.feet)} by ${spot})`);
  let shot = null;
  for (let i = 0; i < 40; i++) { shot = await page.evaluate(([e, at]) => globalThis.__streetShot(e, at), [streetEye, spot]); if (shot.n > 4000) break; await new Promise((res) => setTimeout(res, 250)); }
  await page.screenshot({ path: join(OUT, 'counter-stall-street.png') });
  check(shot.n > 4000, `the stall and its customer are drawn (${shot.n} px, mean ${shot.mean})`);

  const said = await page.evaluate(() => globalThis.__world.said);
  check(said.some((l) => /1,500 gold/.test(l)), `the yard and the ghost speak the fee (${said.join(' / ')})`);
  check(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await ctx.close();
} finally {
  await unlink(join(ROOT, `tools/${PAGE_NAME}`)).catch(() => {});
  await browser.close();
  await vite.close();
}
console.log(`${checks - fails.length}/${checks} checks; shots in ${OUT}`);
if (fails.length) { for (const f of fails) console.error(`FAIL ${f}`); process.exit(1); }
