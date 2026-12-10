// GRAND CITIES, Parts 6 and 7 in the real game: boots the streaming world in a town and checks its townhouses and
// street pieces are built (cityStreetBuild.js, window.__streets), that a townhouse stops the player and the street under
// a covered bridge does not, and takes pictures: down a street of townhouses, under a bridge, in a square, into a yard,
// by a lantern, a market stall, and over the town. TOD=22:00 for the lanterns lit.
// Run: ARENA2_PATH=/path/to/arena2 node tools/streetsProbe.mjs   (REGION=, LOC= for another town; SHOTS= the folder)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'streets-shots', TOD = process.env.TOD ?? '12:00';
mkdirSync(SHOTS, { recursive: true });
const LOC = process.env.LOC ?? 'Daggerfall', REGION = process.env.REGION ?? 'Daggerfall';
const server = await createServer({ root: process.cwd(), server: { port: 5233, strictPort: true, hmr: false, watch: null } });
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

await page.goto(`http://localhost:5233/play/?world&shot&play&region=${encodeURIComponent(REGION)}&loc=${encodeURIComponent(LOC)}&class=1&novideo&tod=${TOD}`);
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

console.log(`  ${said.join('\n  ') || '(no [city] line)'}`);
const towns = await ev(() => window.__streets());
check(towns.length > 0, `a town with its streets dressed is built (${towns.length})`);
const houses = towns.flatMap((t) => t.houses), lamps = towns.flatMap((t) => t.lamps), stalls = towns.flatMap((t) => t.stalls), bridges = towns.flatMap((t) => t.bridges), flues = towns.flatMap((t) => t.flues), lots = towns.flatMap((t) => t.lots);
check(houses.length > 100, `townhouses stand (${houses.length})`);
check(lamps.length > 50, `lanterns stand (${lamps.length}, ${lamps.filter((l) => l[3]).length} rune)`);
check(stalls.length > 0, `market stalls stand (${stalls.length})`);
check(bridges.length > 0, `covered bridges cross the streets (${bridges.length})`);
check(flues.length > 20, `chimneys have a fire in (${flues.length} flues)`);
check(lots.length > 10, `gardens and yards are laid out (${lots.filter((l) => l[3] === 0).length} gardens, ${lots.filter((l) => l[3] === 1).length} yards, ${lots.filter((l) => l[3] === 2).length} wells)`);
// Standing by a piece proves nothing if it draws nothing: the painted pictures must be on the GPU (staticPictures.js).
const painted = await ev(() => [...window.__renderer.textures.keys()].map(String).filter((k) => /^99190_/.test(k)).length);
check(painted >= 20, `the street pieces' pictures are uploaded (${painted})`);

// The nearest townhouses to where the player stands, so the stream has them drawn.
const p0 = await pos();
// Houses are [x, z, yaw], lanterns and stalls [x, y, z, ...]: `zi` says where z is.
const near = (list, zi = 2) => [...list].sort((a, b) => Math.hypot(a[0] - p0[0], a[zi] - p0[2]) - Math.hypot(b[0] - p0[0], b[zi] - p0[2]));
const nearHouses = near(houses, 1);

// A townhouse stops the player: 9 m out before its front, walk at it.
let stopped = null;
for (const [x, z, yaw] of nearHouses.slice(0, 6)) {
  const f = front(yaw), sx = x + f[0] * 9, sz = z + f[1] * 9;
  const s = await warp(sx, sz);
  if (Math.abs(s[1] - (await H(sx, sz))) > 1) continue;   // landed on something
  await look(yaw, 0.05);
  await shot(`house-${stopped === null ? 'a' : 'b'}.png`);
  await page.keyboard.down('w');
  let last = s, still = 0, climbed = false;
  for (let k = 0; k < 40 && still < 3; k++) {
    await settle(10);
    const p = await pos(), c = JSON.parse(await ev(() => window.__climb()));
    climbed ||= c.climbing || c.mantling;
    still = Math.hypot(p[0] - last[0], p[2] - last[2]) < 0.05 ? still + 1 : 0; last = p;
  }
  await page.keyboard.up('w');
  const p = await pos(), left = (p[0] - x) * f[0] + (p[2] - z) * f[1];
  console.log(`  house at ${[x, z].map((v) => v.toFixed(0))}: walked from 9 m out to ${left.toFixed(2)} m from its middle, y ${(p[1] - s[1]).toFixed(2)}${climbed ? ', climbing its front' : ''}`);
  // Stopped at its front (the shallowest is 5.6 m deep), or climbing it as the game climbs any wall, never inside.
  stopped = left > 2.3 && (p[1] - s[1] < 1.2 || climbed);
  break;
}
check(stopped === true, 'a townhouse stops the player at its front');

// Down a street: from a frontage, across the street, looking along it.
{
  const [x, z, yaw] = nearHouses[2] ?? nearHouses[0], f = front(yaw);
  await warp(x + f[0] * 8, z + f[1] * 8);
  await look(Math.atan2(-f[1], f[0]) + 0.35, 0.08);   // along the frontage, turned a little toward it
  await shot('street.png');
}
// Under a covered bridge: 7 m up the street from it, walk through beneath it (the street stays open), then look back
// up at it. Bridges are [x, y, z, yaw, span]: the street runs along (cos yaw, -sin yaw), the span across it.
{
  let through = null;
  for (const [x, y, z, yaw] of near(bridges).slice(0, 4)) {
    const along = [Math.cos(yaw), -Math.sin(yaw)], g = await H(x, z), s = await warp(x - along[0] * 7, z - along[1] * 7);
    if (Math.abs(s[1] - g) > 1) continue;   // landed on something, or another level
    await look(Math.atan2(along[0], along[1]), 0.05);
    await page.keyboard.down('w');
    for (let k = 0; k < 12; k++) await settle(10);
    await page.keyboard.up('w');
    const p = await pos(), past = (p[0] - x) * along[0] + (p[2] - z) * along[1];
    console.log(`  bridge at ${[x, z].map((v) => v.toFixed(0))}, floor ${(y - g).toFixed(1)} m up: walked from 7 m before it to ${past.toFixed(1)} m past it`);
    through = past > 2;
    await warp(x - along[0] * 9, z - along[1] * 9);
    await look(Math.atan2(along[0], along[1]), 0.42);
    await shot('bridge.png');
    break;
  }
  check(through === true, 'the street under a covered bridge stays open');
}
// By a lantern (a rune one if there is one) and a market stall, looking at each from a few metres.
{
  const l = near(lamps).filter((m) => m[3]).concat(near(lamps)).slice(0, 12);
  let at = null;
  for (const m of l) if ((at = await standBy(m[0], m[1], m[2], 3.5))) break;
  check(!!at, 'stood by a lantern');
  if (at) await shot('lantern.png');
  let st = null;
  for (const m of near(stalls).slice(0, 6)) if ((st = await standBy(m[0], m[1], m[2], 5))) break;
  check(!!st, 'stood by a market stall');
  if (st) await shot('stall.png');
}
// Bunting across a street (bridgePlan.js planBunting): 9 m up the street from a string, looking at it a little up; and a
// square's landmark (a fountain, a statue, a market cross) from 8 m.
{
  const strings = towns.flatMap((t) => t.bunting ?? []), marks = towns.flatMap((t) => t.landmarks ?? []);
  check(strings.length > 10, `bunting hangs across the streets (${strings.length})`);
  check(marks.filter((m) => m[3] <= 2 || m[3] === 6).length > 0, `squares have a landmark (${['fountain', 'statue', 'marketCross', 'pillory', 'well', 'bannerPole', 'marketHall'].map((n, i) => `${marks.filter((m) => m[3] === i).length} ${n}`).join(', ')})`);
  const mids = strings.map((q) => [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, q]);
  let hung = null;
  for (const [x, y, z, q] of near(mids).slice(0, 8)) {
    const span = Math.hypot(q[3] - q[0], q[5] - q[2]), along = [-(q[5] - q[2]) / span, (q[3] - q[0]) / span];
    for (const sgn of [1, -1]) {
      const sx = x + along[0] * 9 * sgn, sz = z + along[1] * 9 * sgn, g = await H(sx, sz), p = await warp(sx, sz);
      if (Math.hypot(p[0] - sx, p[2] - sz) > 0.4 || Math.abs(p[1] - g) > 0.4) continue;
      await look(Math.atan2(x - sx, z - sz), 0.22);
      await shot(`bunting-${hung === null ? 'a' : 'b'}.png`);
      hung = (hung ?? 0) + 1;
      break;
    }
    if (hung >= 2) break;
  }
  check(!!hung, 'stood under a string of bunting');
  let seen = 0;
  for (const m of near(marks.filter((k) => k[3] <= 2)).slice(0, 10)) {
    if (!(await standBy(m[0], m[1], m[2], 8))) continue;
    await shot(`landmark-${['fountain', 'statue', 'cross'][m[3]]}-${++seen}.png`);
    if (seen >= 3) break;
  }
  check(seen > 0, `stood by a square's landmark (${seen})`);
  // The market hall (props/hall.js), in a city's largest square: from 16 m, looking up at its clock lantern; then from
  // under its arcade.
  const halls = marks.filter((m) => m[3] === 6);
  console.log(`  market halls: ${halls.length}`);
  for (const m of halls) {
    if (!(await standBy(m[0], m[1], m[2], 17))) continue;
    const [px, , pz] = await pos();
    await look(Math.atan2(m[0] - px, m[2] - pz), 0.2);
    await shot('hall.png');
    const p = await warp(m[0] + 1.6, m[2] + 0.8);
    if (Math.abs(p[1] - m[1]) < 0.6) { await look(0.5, 0.15); await shot('hall-under.png'); }
    console.log(`  under the hall: stood at y ${(p[1] - m[1]).toFixed(2)} over its ground`);
    break;
  }
}
// The covered wall walks (wallWalk.js): from the town 40 m in from a run, looking up at its roof line; then on the walk
// under its roof, looking along it. And the market crowd (crowdPlan.js): standing by day, from 9 m off a knot.
{
  const walks = towns.flatMap((t) => t.walks ?? []), people = towns.flatMap((t) => t.people ?? []);
  check(walks.length > 20, `the walls have covered walks (${walks.length})`);
  for (const [x, y, z, yaw] of near(walks).slice(0, 12)) {
    const out = [Math.sin(yaw), Math.cos(yaw)], sx = x - out[0] * 40, sz = z - out[1] * 40, g = await H(sx, sz), p = await warp(sx, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.5 || Math.abs(p[1] - g) > 0.5) continue;
    await look(Math.atan2(x - sx, z - sz) + 0.35, 0.14);
    await shot('wallwalk.png');
    await ev(([a, b, c]) => window.__player.warp(a, b, c), [x + Math.cos(yaw) * -3 + out[0] * 2.4, y + 0.2, z - Math.sin(yaw) * -3 + out[1] * 2.4]);
    await settle(8);
    const q = await pos();
    console.log(`  on the wall walk: stood at ${(q[1] - y).toFixed(2)} m over its walk`);
    await look(Math.atan2(Math.cos(yaw), -Math.sin(yaw)), 0.05);
    await shot('wallwalk-on.png');
    check(Math.abs(q[1] - y) < 0.6, 'stood on a covered wall walk, under its roof');
    break;
  }
  const out = people.filter((q) => q[5] > 13 * 60 && q[4] < 11 * 60);
  check(people.length > 20, `the market crowd stands (${people.length}; ${out.length} out at noon and after)`);
  const shown = towns.reduce((n, t) => n + (t.crowdShown ?? 0), 0), due = people.filter((q) => { const m = Number(TOD.split(':')[0]) * 60 + Number(TOD.split(':')[1] ?? 0); return m >= q[4] && m < q[5]; }).length;
  check(shown === due, `the crowd out at ${TOD} is the crowd drawn (${shown} drawn, ${due} due)`);
  const knots = near(people);
  for (const [x, y, z] of knots.slice(0, 10)) if (await standBy(x, y, z, 9)) { await shot('crowd.png'); break; }
}
// The town's paving (townPaving.js): setts in the streets and their edges, flags in the squares, in the pixels' tilemaps;
// then from the middle of a square, looking across it.
{
  const tiles = await ev(() => window.__findTiles([56, 57, 59, 60], 20000));
  const count = (r) => tiles.filter((t) => t.record === r).length;
  check(count(56) > 200 && count(57) > 20, `the paving is laid (${count(56)} setts, ${count(57)} flags, ${count(59) + count(60)} edges)`);
  // The middle of a square: a flag tile with flags all round it (8 neighbours), the nearest first; the warp must land.
  const flags = tiles.filter((t) => t.record === 57), key = (t) => `${Math.floor(t.x / 6.4)},${Math.floor(t.z / 6.4)}`, have = new Set(flags.map(key));
  const ring = (t) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => have.has(`${Math.floor(t.x / 6.4) + i},${Math.floor(t.z / 6.4) + j}`))).filter(Boolean).length;
  const middles = flags.filter((t) => ring(t) === 9).sort((a, b) => Math.hypot(a.x - p0[0], a.z - p0[2]) - Math.hypot(b.x - p0[0], b.z - p0[2]));
  let inSquare = null;
  for (const t of middles.slice(0, 8)) {
    const p = await warp(t.x, t.z);
    if (Math.hypot(p[0] - t.x, p[2] - t.z) > 0.4 || Math.abs(p[1] - t.y) > 0.4) continue;
    inSquare = JSON.parse(await ev(() => window.__tileHere()));
    await look(0.6, -0.3);
    await shot('square.png');
    break;
  }
  check(inSquare?.record === 57, `stood in the middle of a square, on flags (${middles.length} middles; tile ${inSquare?.record ?? 'none'})`);
}
// The kerbs and gutters (kerbBuild.js): built along the paving's borders; then from the paving 3 m off one, 6 m back
// along it, looking along it a little down.
{
  const k = towns.map((t) => t.kerbs).find((q) => q?.runs) ?? null;
  check(k && k.runs > 200 && k.faces > k.runs, `the kerbs are laid (${k?.runs ?? 0} runs, ${k?.faces ?? 0} faces)`);
  let at = null;
  for (const [x, y, z, nx, nz] of near(k?.at ?? []).slice(0, 8)) {
    const d = [-nz, nx], sx = x + nx * 3 - d[0] * 6, sz = z + nz * 3 - d[1] * 6, p = await warp(sx, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.4 || Math.abs(p[1] - y) > 1) continue;
    const here = JSON.parse(await ev(() => window.__tileHere()));
    await look(Math.atan2(x + d[0] * 4 - sx, z + d[1] * 4 - sz), -0.32);
    at = p;
    await shot('kerb.png');
    const across = await warp(x - nx * 3, z - nz * 3), there = JSON.parse(await ev(() => window.__tileHere()));
    console.log(`  kerb at ${[x, z].map((v) => v.toFixed(1))}, n ${[nx, nz].map((v) => v.toFixed(2))}: paving side ${here.tile} record ${here.record} turn ${here.transform}; ground side (${across.map((v) => v.toFixed(1))}) ${there.tile} record ${there.record}`);
    check([56, 57, 59, 60].includes(here.record) && ![46, 56, 57].includes(there.record), `the kerb's paving side is the town's paving (${here.record}), its other side other ground (${there.record})`);
    break;
  }
  check(!!at, 'stood by a kerb');
}
// A garden or yard from 8 m off, on its ground, looking a little down into it (walk mode: a pose in the air falls).
{
  let at = null;
  for (const m of near(lots).slice(0, 8)) if ((at = await standBy(m[0], m[1], m[2], 8))) { await look(Math.atan2(m[0] - at[0], m[2] - at[2]), -0.22); break; }
  check(!!at, 'stood by a garden or yard');
  if (at) await shot('yard.png');
}
// Chimney smoke: from 16 m off the nearest smoking pot and a little above it, looking at it; the pass draws wisps.
{
  const [x, y, z] = near(flues)[0] ?? [0, 0, 0];
  await ev(([a, b, c, yaw]) => window.__pose(a, b, c, yaw, 0.12), [x - 11, y + 1, z - 11, Math.atan2(11, 11)]);
  await settle(8);
  const drawn = await ev(async () => (await import('/src/world/city/chimneySmoke.js')).chimneyWispsDrawn());
  check(drawn > 0, `chimney smoke draws (${drawn} wisps)`);
  await shot('chimneys.png');
}
// Over the town.
{
  const xs = houses.map((h) => h[0]), zs = houses.map((h) => h[1]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2], base = await H(mid[0], mid[1]);
  await ev(([x, y, z]) => window.__pose(x, y, z, 0.75, -0.5), [mid[0] - 90, base + 60, mid[1] - 90]);
  await settle(8); await shot('over.png');
}
console.log(errors.length ? `errors:\n${errors.slice(0, 8).join('\n')}` : 'no page errors');
// The walkers (Part 6 crowds): how many the plans place near the player, the cap, and how many stand drawn.
{
  const d = JSON.parse(await ev(() => window.__townDebug?.() ?? '{"pixels":[]}'));
  for (const q of d.pixels) console.log(`  walkers in ${q.loc ?? q.pixel}: ${q.want ?? '?'} wanted near, cap ${q.max}, ${q.act} out, ${q.vis} drawn`);
}
check(errors.length === 0, 'no page errors');
await browser.close(); await server.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
