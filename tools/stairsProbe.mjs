// GRAND CITIES, Part 5 "Steps and edges" in the real game: boots the streaming world in a town and checks the doors that
// hang a storey up get their stone stairs (outerStairs.js, window.__streets().stairs), that the player walks up a
// stair to its door, and takes pictures of a stair from the street and from its landing.
// Run: ARENA2_PATH=/path/to/arena2 node tools/stairsProbe.mjs   (REGION=, LOC= for another town; SHOTS= the folder)
// Run: ARENA2_PATH=/path/to/arena2 node tools/streetsProbe.mjs   (REGION=, LOC= for another town; SHOTS= the folder)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'streets-shots', TOD = process.env.TOD ?? '12:00';
mkdirSync(SHOTS, { recursive: true });
const LOC = process.env.LOC ?? 'Daggerfall', REGION = process.env.REGION ?? 'Daggerfall';
const server = await createServer({ root: process.cwd(), server: { port: 5243, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// 502: vite's proxy answers so when the relay and the account service are not running here (the probe needs neither).
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
const said = [];
page.on('console', (m) => { if (m.text().startsWith('[city]')) said.push(m.text()); if (m.type() === 'error' && !/CURSOR\.IMG|status of 404|status of 502/.test(m.text())) errors.push(`[console] ${m.text()}`); });
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; return !!ok; };
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const shot = async (name) => { try { await page.screenshot({ path: `${SHOTS}/${name}`, timeout: 15000 }); } catch (e) { console.log(`(screenshot ${name} skipped: ${e.message.split('\n')[0]})`); } };
const settle = async (n = 4) => { const f0 = await ev(() => window.__frame ?? 0); await page.waitForFunction((k) => (window.__frame ?? 0) > k, f0 + n, { timeout: 120000 }).catch(() => {}); };

await page.goto(`http://localhost:5243/play/?world&shot&play&region=${encodeURIComponent(REGION)}&loc=${encodeURIComponent(LOC)}&class=1&novideo&tod=${TOD}`);
let mode = null;
for (const until = Date.now() + 300000; Date.now() < until;) {
  mode = await ev(() => (window.__mode ? window.__mode() : null));
  const idle = await ev(() => (window.__streamIdle ? window.__streamIdle() : false));
  if (mode && idle) break;
  if (Date.now() % 30000 < 1000) console.log(`  waiting: mode ${mode}, idle ${idle}, built ${await ev(() => (window.__builtCount ? window.__builtCount() : 0))}`);
  await page.waitForTimeout(1000);
}
check(mode === 'exterior', `booted on the street (mode: ${mode})`);
// The name picker (namePicker.js) holds the keyboard until it is answered, and opens on its own clock (every 2 s, for a
// living character without names): wait for it, answer it as a player would (Enter in a field), and close the opening
// book, or the walks below type into it.
await page.waitForSelector('#bf-name-picker input', { timeout: 20000 }).catch(() => {});
const asked = await ev(() => {
  const w = document.getElementById('bf-name-picker');
  if (!w) return false;
  const ins = [...w.querySelectorAll('input')];
  ins.forEach((el, k) => { el.value = ['Ada', 'Starling'][k] ?? 'X'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  ins[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  return true;
});
await ev(() => { window.__arenaCloseOverlays?.(); /** @type {HTMLElement|null} */ (document.activeElement)?.blur?.(); });
await page.waitForTimeout(3000);   // past the picker's next look: it must not ask again
check(!(await ev(() => !!document.getElementById('bf-name-picker'))), `the name picker is answered (${asked ? 'it asked' : 'it never asked'})`);

const H = (x, z) => ev(([a, b]) => window.__heightAt(a, b), [x, z]);
const pos = () => ev(() => window.__player.pos);
const warp = async (x, z) => { const y = await H(x, z); await ev(([a, b, c]) => window.__player.warp(a, b, c), [x, y + 0.1, z]); await settle(6); return pos(); };
const look = async (yaw, pitch = 0) => { await ev(([y, p]) => window.__look(y, p), [yaw, pitch]); await settle(4); };
// Stands the player `r` m from a point, on open ground (the first of eight ways the warp lands where it was sent),
// facing it; null when none does.
const standBy = async (x, y, z, r) => {
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r, g = await H(sx, sz);
    if (Math.abs(g - y) > 1) continue;   // another level of the raised ground
    const p = await warp(sx, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.4 || Math.abs(p[1] - g) > 0.4) continue;
    await look(Math.atan2(x - sx, z - sz), 0.1);
    return p;
  }
  return null;
};
// The player faces (sin yaw, cos yaw); a townhouse's front faces (-sin yaw, -cos yaw) (townhouse.js, infillBuild.js).
const front = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];

const towns = await ev(() => window.__streets());
const stairs = towns.flatMap((t) => t.stairs ?? []);
console.log(`  ${said.filter((l) => /hung doors/.test(l)).join('\n  ')}`);
check(stairs.length > 0, `hung doors have stairs (${stairs.length})`);
// Stairs are [x, sill y, z, nx, nz, dx, dz]: the door's sill, out of the building, the flight's way down.
const p0 = await pos();
const near = [...stairs].sort((a, b) => Math.hypot(a[0] - p0[0], a[2] - p0[2]) - Math.hypot(b[0] - p0[0], b[2] - p0[2]));
// A clear view of a stair: from its open side, 6 to 14 m out, eye height, nothing between the eye and its landing.
const viewOf = async (x, y, z, nx, nz, dx, dz) => {
  const g = await H(x + nx * 2, z + nz * 2), cx = x + dx * 2 + nx * 0.6, cy = (y + g) / 2, cz = z + dz * 2 + nz * 0.6;
  for (const r of [9, 7, 12, 6, 14]) for (const a of [0.5, 0.2, 0.8, 0, 1]) {
    const ux = nx * Math.cos(a) + dx * Math.sin(a), uz = nz * Math.cos(a) + dz * Math.sin(a), sx = cx + ux * r, sz = cz + uz * r;
    const sg = await H(sx, sz);
    if (!Number.isFinite(sg) || Math.abs(sg - g) > 0.6) continue;
    const eye = [sx, sg + 1.7, sz], to = [cx - sx, cy - eye[1], cz - sz], L = Math.hypot(...to);
    const hit = await ev(([o, d, m]) => window.__rayDist(o, d, m), [eye, to.map((v) => v / L), L]);
    if (Number.isFinite(hit) && hit < L - 1.2) continue;
    const p = await warp(sx, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.5 || Math.abs(p[1] - sg) > 0.4) continue;
    await look(Math.atan2(cx - sx, cz - sz), Math.atan2(cy - (p[1] + 1.6), Math.hypot(cx - sx, cz - sz)));
    return true;
  }
  return false;
};
let climbed = null, shots = 0;
for (const [x, y, z, nx, nz, dx, dz] of near.slice(0, 12)) {
  if (shots < 3 && await viewOf(x, y, z, nx, nz, dx, dz)) await shot(`stair-${'abc'[shots++]}.png`);
  if (climbed) continue;
  const g = await H(x + nx * 2, z + nz * 2), rise = y - g, run = (Math.ceil(rise / 0.19 - 1e-6) - 1) * 0.3, half = 0.7;
  // Its foot: past the last tread, on the ground; then walk up it (against the flight's way down) until the landing.
  const fx = x + dx * (half + 0.25 + run + 1.0) + nx * 0.62, fz = z + dz * (half + 0.25 + run + 1.0) + nz * 0.62;
  const f = await warp(fx, fz);
  if (Math.abs(f[1] - g) > 0.4) continue;
  await look(Math.atan2(-dx, -dz), 0.05);
  await page.keyboard.down('w');
  let reached = false, top = f[1];
  for (let k = 0; k < 40 && !reached; k++) { await settle(4); const p = await pos(); top = Math.max(top, p[1]); reached = p[1] - g > rise - 0.35; }
  await page.keyboard.up('w');
  console.log(`  stair at ${[x, z].map((v) => v.toFixed(1))}: door ${rise.toFixed(2)} m up; walked from y ${(f[1] - g).toFixed(2)} up to ${(top - g).toFixed(2)}`);
  climbed = reached;
  if (reached) { await look(Math.atan2(dx, dz), -0.35); await shot('stair-landing.png'); }
}
check(climbed === true, 'the player walks up a stair to its door');
console.log(errors.length ? `page errors:\n${errors.slice(0, 5).join('\n')}` : 'no page errors');
check(!errors.length, 'no page errors');
await browser.close(); await server.close();
process.exit(fails ? 1 : 0);
