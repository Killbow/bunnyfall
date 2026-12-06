// GRAND CITIES, Part 2c in the real game: boots the streaming world in a town, checks its raised ground is built
// (the tops drawn, the ground's height over them), that every door stands on the ground before it, walks the player
// up a ramp or stairs and into a retaining wall, and takes pictures.
// Run: ARENA2_PATH=/path/to/arena2 node tools/terracesProbe.mjs   (REGION=, LOC= for another town; SHOTS= the folder)
// Doors: classic data hangs some (a wall tower's door on its walk, 7.6 m up), and a model on a plinth over lower tiles
// rises with its door clear of the ground below. So against the town flat (TERRACES=off FLAT=flat.json writes each
// door's height and offset; the raised run reads FLAT=flat.json): every door rises by whole levels, with its model, and
// a door that stood on its ground flat stands on it raised. Without FLAT every door is held to the ground before it.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'terraces-shots';
mkdirSync(SHOTS, { recursive: true });
const LOC = process.env.LOC ?? 'Daggerfall', REGION = process.env.REGION ?? 'Daggerfall';
const OFF = process.env.TERRACES === 'off', FLAT = process.env.FLAT ?? null;
const server = await createServer({ root: process.cwd(), server: { port: 5233, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// 502: vite's proxy answers so when the relay and the account service are not running here (the probe needs neither).
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
page.on('console', (m) => { if (m.type() === 'error' && !/CURSOR\.IMG|status of 404|status of 502/.test(m.text())) errors.push(`[console] ${m.text()}`); });
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; return !!ok; };
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const shot = async (name) => { try { await page.screenshot({ path: `${SHOTS}/${name}`, timeout: 15000 }); } catch (e) { console.log(`(screenshot ${name} skipped: ${e.message.split('\n')[0]})`); } };
const settle = async (n = 4) => { const f0 = await ev(() => window.__frame ?? 0); await page.waitForFunction((k) => (window.__frame ?? 0) > k, f0 + n, { timeout: 120000 }).catch(() => {}); };

await page.goto(`http://localhost:5233/play/?world&shot&play&region=${encodeURIComponent(REGION)}&loc=${encodeURIComponent(LOC)}&class=1&novideo&tod=12:00${OFF ? '&terraces=off' : ''}`);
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
const doorKey = (d) => `${d.block}#${d.record}@${Math.round(d.pos[0])},${Math.round(d.pos[2])}`;
/** A door's height over the ground before it: of its two sides, the one nearer its middle. */
const doorOff = async (d) => {
  const n = Math.hypot(d.normal[0], d.normal[2]) || 1, gs = [];
  for (const s of [1, -1]) gs.push(await H(d.pos[0] + (s * d.normal[0] * 0.8) / n, d.pos[2] + (s * d.normal[2] * 0.8) / n));
  const g = gs.reduce((a, b) => (Math.abs(b - d.pos[1]) < Math.abs(a - d.pos[1]) ? b : a));
  return { g, off: d.pos[1] - g };
};
if (OFF) {
  const out = {};
  for (const d of await ev(() => window.__doors())) out[doorKey(d)] = { off: (await doorOff(d)).off, y: d.pos[1] };
  writeFileSync(FLAT ?? `${SHOTS}/flat.json`, JSON.stringify(out));
  console.log(`  flat: ${Object.keys(out).length} doors written`);
  console.log(errors.length ? `errors:\n${errors.slice(0, 8).join('\n')}` : 'no page errors');
  await browser.close(); await server.close();
  process.exit(errors.length ? 1 : 0);
}
const flat = FLAT && existsSync(FLAT) ? JSON.parse(readFileSync(FLAT, 'utf8')) : null;

const towns = await ev(() => window.__terraces());
check(towns.length > 0, `a town with raised ground is built (${towns.length})`);
const town = towns[0];
if (!town) { await browser.close(); await server.close(); process.exit(1); }
console.log(`  levels ${town.levels.join('/')}, ${town.flights.length} flights, tops ${town.tops}`);
check(town.tops && town.levels[1] + town.levels[2] + town.levels[3] > 500, 'raised tops drawn');
const base = await H(town.origin[0] + 3.2, town.origin[2] + 3.2);

// Each flight: the ground runs from its foot to its head, one level. A flight may be lanes wide: its tiles group into
// rungs along its axis, each rung level across, each a share of the step above the one below.
const rungsOf = (f) => {
  const a = f.axis === 0 ? 0 : 1, m = new Map();
  for (const p of f.tiles) { const k = Math.round(p[a] * 10); m.set(k, [...(m.get(k) ?? []), p]); }
  return [...m.entries()].sort((u, v) => u[0] - v[0]).map((e) => e[1]);
};
let flightOk = 0;
for (const f of town.flights.slice(0, 12)) {
  const rungs = rungsOf(f), ys = [];
  let level = true;
  for (const r of rungs) {
    const hs = [];
    for (const [x, z] of r) hs.push(await H(x, z));
    if (Math.max(...hs) - Math.min(...hs) > 0.1) level = false;
    ys.push(hs.reduce((u, v) => u + v, 0) / hs.length);
  }
  const per = town.step / rungs.length, even = ys.every((y, k) => k === 0 || Math.abs(Math.abs(y - ys[k - 1]) - per) < 0.3);
  if (level && even) flightOk++;
  else console.log(`  flight ${f.kind} at ${f.tiles[0].map((v) => v.toFixed(0))}: rungs ${ys.map((y) => (y - base).toFixed(2)).join(' ')}${level ? '' : ' (a rung not level)'}`);
}
check(flightOk === Math.min(12, town.flights.length), `flights climb evenly (${flightOk})`);

// Doors: each stands on the ground just before it (inside the town's rect).
const doors = await ev(() => window.__doors());
const inTown = doors.filter((d) => d.pos[0] > town.origin[0] && d.pos[2] > town.origin[2] && d.pos[0] < town.origin[0] + town.tw * town.tile && d.pos[2] < town.origin[2] + town.th * town.tile);
let worst = 0, raisedDoors = 0, unmatched = 0, hung = 0;
const bad = [];
const onGround = (off) => off >= -0.5 && off <= 2.6;   // the door's middle stands about a metre over its sill
for (const d of inTown) {
  const { g, off } = await doorOff(d);
  if (g - base > 3) raisedDoors++;
  const was = flat?.[doorKey(d)];
  if (flat && !was) unmatched++;
  let why = null, err = 0;
  if (was) {
    const rise = d.pos[1] - was.y, levels = Math.round(rise / town.step);
    if (Math.abs(rise - levels * town.step) > 0.05) { why = `rose ${rise.toFixed(2)} m, not by whole levels`; err = rise - levels * town.step; }
    else if (onGround(was.off)) { err = off - was.off; if (Math.abs(err) > 0.3) why = `${off.toFixed(2)} over its ground (flat ${was.off.toFixed(2)})`; }
    else hung++;
  } else if (!onGround(off)) { err = off; why = `${off.toFixed(2)} over its ground`; }
  if (Math.abs(err) > Math.abs(worst)) worst = err;
  if (why) bad.push(`${doorKey(d)} ${why}`);
}
console.log(`  ${inTown.length} doors, ${raisedDoors} on raised ground, worst ${worst.toFixed(2)} m${flat ? `, ${hung} hung in classic too, ${unmatched} not in the flat run` : ''}`);
check(raisedDoors > 20, 'doors stand on raised ground');
if (bad.length > 6) console.log(`  doors off:\n    ${bad.join('\n    ')}`);
check(bad.length === 0, `every door ${flat ? 'rises with its model, on its ground where it stood on it flat' : 'on the ground before it'}${bad.length ? ` (${bad.length}): ` + bad.slice(0, 6).join('; ') : ''}`);

// Walking. The player faces (sin yaw, cos yaw) (climbProbe.mjs faces a wall of normal n at atan2(-n.x, -n.z)). Under
// software GL a frame takes a second or so and the game caps a frame's step, so a walk is counted in frames, not
// milliseconds: W is held until the player has gone `dist` or stands still for three looks 20 frames apart.
const pos = () => ev(() => window.__player.pos);
const warp = async (x, z) => { const y = await H(x, z); await ev(([a, b, c]) => window.__player.warp(a, b, c), [x, y + 0.1, z]); await settle(6); return pos(); };
// The game climbs a wall a walker presses into (climbProbe.mjs): each look reads its climbing state (window.__climb), and
// `climbAt` is where the first climb or mantle was seen.
const walk = async (yaw, dist, { every = 20, capMs = 600000 } = {}) => {
  await ev(([y]) => window.__look(y, 0), [yaw]);
  const p0 = await pos(), f0 = await ev(() => window.__frame ?? 0), t0 = Date.now();
  await page.keyboard.down('w');
  let last = p0, still = 0, climbAt = null;
  for (;;) {
    await settle(every);
    const p = await pos(), c = JSON.parse(await ev(() => window.__climb()));
    if (!climbAt && (c.climbing || c.mantling)) climbAt = p;
    still = Math.hypot(p[0] - last[0], p[2] - last[2]) < 0.05 ? still + 1 : 0;
    last = p;
    if (Math.hypot(p[0] - p0[0], p[2] - p0[2]) >= dist || still >= 3 || Date.now() - t0 > capMs) break;
  }
  await page.keyboard.up('w');
  await settle(4);
  const p = await pos(), frames = (await ev(() => window.__frame ?? 0)) - f0;
  const d = [p[0] - p0[0], p[2] - p0[2]], went = Math.hypot(d[0], d[1]);
  const off = went > 0.3 ? Math.abs(Math.atan2(Math.sin(Math.atan2(d[0], d[1]) - yaw), Math.cos(Math.atan2(d[0], d[1]) - yaw))) : NaN;
  console.log(`    walked ${went.toFixed(1)} m in ${frames} frames (${(frames / ((Date.now() - t0) / 1000)).toFixed(1)} fps), ${Number.isNaN(off) ? 'heading unknown' : `${(off * 180 / Math.PI).toFixed(0)} deg off the aim`}${climbAt ? `, climbing from ${(Math.hypot(climbAt[0] - p0[0], climbAt[2] - p0[2])).toFixed(2)} m out` : ''}`);
  return { p0, p, went, off, climbAt };
};

// Up a ramp (else stairs), one lane of it: from a tile before the first rung's tile to past the last rung's.
const flight = town.flights.find((f) => f.kind === 'ramp') ?? town.flights[0];
if (flight) {
  const rungs = rungsOf(flight), b = flight.axis === 0 ? 1 : 0, lane = rungs[0][0][b];
  const ends = [rungs[0][0], rungs[rungs.length - 1].reduce((u, v) => (Math.abs(v[b] - lane) < Math.abs(u[b] - lane) ? v : u))];
  const ys = [await H(...ends[0]), await H(...ends[1])];
  const [foot, head] = ys[0] <= ys[1] ? ends : [ends[1], ends[0]], d = [head[0] - foot[0], head[1] - foot[1]], len = Math.hypot(d[0], d[1]);
  const start = [foot[0] - (d[0] / len) * town.tile, foot[1] - (d[1] / len) * town.tile];
  const p0 = await warp(start[0], start[1]);
  await shot('ramp-foot.png');
  const w = await walk(Math.atan2(d[0], d[1]), len + town.tile * 1.5);
  console.log(`  ${flight.kind}: climbed ${(w.p[1] - p0[1]).toFixed(2)} m of ${Math.abs(ys[1] - ys[0]).toFixed(2)} between its end tiles`);
  check(w.off < 0.35, 'the player walks where it faces');
  check(w.p[1] - p0[1] > Math.abs(ys[1] - ys[0]) * 0.8 && !w.climbAt, `the player walks up the ${flight.kind}${w.climbAt ? ' (it climbed)' : ''}`);
  await shot('ramp-top.png');
}

// Into a wall: a step of a level from one tile's middle to the next tile's (+x), no flight; from the low side, walk at
// it. The page scans for the steps itself (a round trip per height would take minutes here).
const steps = await ev(([o, T, tw, th, step]) => {
  const out = [];
  for (let j = 8; j < th - 8 && out.length < 12; j += 3) for (let i = 8; i < tw - 8 && out.length < 12; i++) {
    const x = o[0] + (i + 0.5) * T, z = o[2] + (j + 0.5) * T, a = window.__heightAt(x, z), b = window.__heightAt(x + T, z);
    const a2 = window.__heightAt(x + T * 0.45, z), b2 = window.__heightAt(x + T * 0.55, z);
    if (Math.abs(b - a - step) < 0.05 && Math.abs(b2 - a2 - step) < 0.05) out.push([x, z, a]);
  }
  return out;
}, [town.origin, town.tile, town.tw, town.th, town.step]);
let wallDone = false;
for (const [x, z, a] of steps.slice(0, 5)) {
  const p0 = await warp(x, z);
  if (Math.abs(p0[1] - a) > 1) continue;   // a building stands there
  const w = await walk(Math.PI / 2, town.tile, { every: 4 });
  if (w.went < 0.5 && w.p[0] - x < 0.5) continue;   // stopped by something before the wall
  console.log(`  wall at ${[x, z].map((v) => v.toFixed(0))}: went ${(w.p[0] - x).toFixed(2)} m toward it, y ${(w.p[1] - a).toFixed(2)}${w.climbAt ? `, climbed from ${(w.climbAt[0] - x).toFixed(2)} m, ${(w.climbAt[1] - a).toFixed(2)} up` : ''}`);
  // The wall stands half a tile out: the player stops there, or climbs it from there (the game's climbing), and never
  // gets up it by walking.
  const held = w.p[1] - a < 1 && w.p[0] - x < town.tile / 2 + 0.5;
  const climbed = !!w.climbAt && w.climbAt[0] - x < town.tile / 2 + 0.5 && w.climbAt[1] - a < 1;
  check(held || climbed, `a retaining wall stops the player${climbed ? ' (it climbed the wall, as at any wall)' : ''}`);
  await shot('wall.png');
  wallDone = true;
  break;
}
check(wallDone, `found a wall to walk into (${steps.length} steps scanned)`);

// Pictures: over the town toward its middle, and down a street.
const mid = [town.origin[0] + town.tw * town.tile / 2, town.origin[2] + town.th * town.tile / 2];
await ev(([x, y, z]) => window.__pose(x, y, z, 0.6, -0.35), [mid[0] - 120, base + 70, mid[1] - 120]);
await settle(8); await shot('over.png');
console.log(errors.length ? `errors:\n${errors.slice(0, 8).join('\n')}` : 'no page errors');
check(errors.length === 0, 'no page errors');
await browser.close(); await server.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
