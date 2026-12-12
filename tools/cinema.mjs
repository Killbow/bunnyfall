// cinema: pictures and film of the real game world, through the page's ?cinema mode (src/scenes/cinema.js): no
// character creation, name prompt, HUD or interface in the way.
//
//   ARENA2_PATH=... node tools/cinema.mjs stills <spots.json> [outDir]     one PNG a spot
//   ARENA2_PATH=... node tools/cinema.mjs film <shots.json> [outDir]       one WebM a shot (keys flown in real time)
//   ARENA2_PATH=... node tools/cinema.mjs bake <spots.json> [outDir]       one <name>.scene.bin a spot: the land round it, for the intro (radius)
//
// A spot or shot: { "name", "region", "loc", "tod": "06:10", "season": "summer", "weather": "sunny" (the default), "liveWeather": true (keep the calendar's snow and rain law), "query": "extra&flags",
//   and where to look, one of:
//   "pose": [x, y, z, yaw, pitch]              absolute, in the world's metres (read one with "log": true)
//   "move": [dx, dy, dz], "yaw", "pitch", "eye"  from where the place starts you; eye: that height over the ground
//   "aim": "street"  the longest clear street near the start (radius, eye, side, pick); a film glides along it
//   (seconds, travel: share of the clear length, drift: yaw turned over the glide, rise)
//   "aim": "door"    (film) push in toward the nearest door of "door": "tavern" (far, near, high, sway, seconds, pick)
//   "at": [dx, dy, dz, yaw, pitch]  (stills) a pose relative to where the place starts you
//   "aim": "follow"  (film) trail a townsperson near the start (pick: nearest first, seconds, dist, height, ahead, side)
// and "enter": "tavern" first goes in at the nearest tavern door (or a type number, or a block-name prefix), then places inside.
// A shot adds "keys": [[seconds, x, y, z, yaw, pitch], ...] (absolute), flown once to stream the land in, then again
// while the canvas records. "start": "relative" makes the keys' x, y, z offsets from the starting camera instead, and
// "facing": true (after "enter") turns them with the way in: x right, z ahead, yaw from that heading.
// Env: W, H (default 1920x1080), PORT (5262), CINEMA_HEADLESS=1 for a box with no screen, CINEMA_EXE for a browser.

import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { probeTransforms } from './frameProbe.mjs';

const [mode, file, outArg] = process.argv.slice(2);
if (!['stills', 'film', 'bake'].includes(mode) || !file) {
  console.log('usage: node tools/cinema.mjs stills|film|bake <file.json> [outDir]');
  process.exit(2);
}
const OUT = outArg || `scratch/cinema/${mode}`;
mkdirSync(OUT, { recursive: true });
const items = JSON.parse(readFileSync(file, 'utf8'));
const W = Number(process.env.W || 1920), H = Number(process.env.H || 1080);
const PORT = Number(process.env.PORT || 5262);
const TIMEOUT = 900000;

const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', plugins: [probeTransforms()], logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
// The machine's own Chrome on its GPU: headless Chrome on Windows falls back to software rendering.
const browser = await chromium.launch({
  headless: process.env.CINEMA_HEADLESS === '1',
  ...(process.env.CINEMA_EXE ? { executablePath: process.env.CINEMA_EXE } : { channel: 'chrome' }),
  args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', `--window-size=${W},${H + 140}`],
});

const idle = (page) => page.waitForFunction(() => !window.__streamIdle || window.__streamIdle() === true, null, { timeout: TIMEOUT, polling: 500 });

async function open(s) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  const q = new URLSearchParams({ region: s.region, loc: s.loc, tod: s.tod ?? '12:00', season: s.season ?? 'summer' });
  q.set('weather', s.weather ?? 'sunny');
  // The weather law lays snow from the world's own calendar whatever the season pin says: off unless a spot asks.
  if (!s.liveWeather) q.set('biomeprecip', 'off');
  if (s.enter) q.set('play', '');
  if (mode === 'bake') q.set('capture', '');
  await page.goto(`http://localhost:${PORT}/play/?world&cinema&${q}${s.query ? `&${s.query}` : ''}`, { timeout: TIMEOUT });
  await page.waitForFunction(() => window.__shotReady === true && !!window.__cinema, null, { timeout: TIMEOUT, polling: 1000 });
  await idle(page);
  return { page, errors };
}

// `enter`: "tavern" (or a building type number, or a block-name prefix such as "TVRN"): try the matching doors nearest
// first, standing as the game's own probes do, until one takes us inside. Needs walk mode, so the tool adds ?play.
// Then `pose`, `move`, `yaw`, `pitch` place the camera inside.
const BUILDING_TYPES = { tavern: 15 };
async function enter(page, s) {
  const want = BUILDING_TYPES[s.enter] ?? (Number.isFinite(Number(s.enter)) ? Number(s.enter) : null);
  const doors = await page.evaluate(({ want, prefix }) => {
    const [cx, , cz] = window.__camPos();
    return window.__doors().map((d, i) => ({ ...d, i, type: JSON.parse(window.__buildingAt(i) ?? 'null')?.buildingType ?? null }))
      .filter((d) => (want !== null ? d.type === want : d.block.toUpperCase().startsWith(prefix.toUpperCase())))
      .sort((a, b) => Math.hypot(a.pos[0] - cx, a.pos[2] - cz) - Math.hypot(b.pos[0] - cx, b.pos[2] - cz))
      .slice(0, 12);
  }, { want, prefix: String(s.enter) });
  if (!doors.length) throw new Error(`no ${s.enter} door near the start`);
  for (const d of doors) {
    const { pos, normal } = d;
    await page.evaluate(([x, y, z, yaw]) => { window.__pose(x, y, z, yaw, -0.05); window.__look(yaw, -0.05); },
      [pos[0] + normal[0] * 1.5, pos[1] - 1.2, pos[2] + normal[2] * 1.5, Math.atan2(-normal[0], -normal[2])]);
    await page.waitForTimeout(400);
    if (!await page.evaluate(() => window.__enter())) continue;
    const inside = await page.waitForFunction(() => window.__building?.() && window.__building() !== 'null', null, { timeout: 20000, polling: 250 }).then(() => true, () => false);
    if (!inside) continue;
    await page.waitForTimeout(3000);
    console.log(`     ${s.name}: went in at ${d.block} (${doors.length} doors tried at most)`);
    return Math.atan2(-normal[0], -normal[2]);   // the way in: keys given "facing" turn with it
  }
  throw new Error(`none of ${doors.length} ${s.enter} doors took us in`);
}

// `aim: "street"`: the longest clear sightline at `eye` height within `radius` of the start with buildings close on
// both sides (a street, not a field), by the game's own raycast. Returns where it starts, its bearing and clear length.
async function findStreet(page, s) {
  return page.evaluate(({ R, eye, side, pick }) => {
    const [cx, , cz] = window.__camPos(), H = window.__heightAt, ray = window.__rayDist;
    const clear = (o, d, m) => { const h = ray(o, d, m); return Number.isFinite(h) ? h : m; };
    const found = [];
    for (let dx = -R; dx <= R; dx += 12) for (let dz = -R; dz <= R; dz += 12) {
      const x = cx + dx, z = cz + dz, g = H(x, z);
      if (!Number.isFinite(g)) continue;
      const o = [x, g + eye, z];
      if (clear([x, g + 30, z], [0, -1, 0], 40) < 30 - eye - 0.5) continue;   // under a roof or a bridge
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)];
        const len = clear(o, d, 160);
        if (len < 50) continue;
        const l = clear(o, [Math.cos(a), 0, -Math.sin(a)], 40), r = clear(o, [-Math.cos(a), 0, Math.sin(a)], 40);
        if (l > side || r > side) continue;
        const end = H(x + d[0] * len * 0.7, z + d[2] * len * 0.7);
        if (!Number.isFinite(end) || Math.abs(end - g) > len * 0.12) continue;
        found.push({ x, y: g + eye, z, yaw: a, len, score: len - (l + r) * 0.5 });
      }
    }
    found.sort((p, q) => q.score - p.score);
    return found[Math.min(pick, found.length - 1)] ?? null;
  }, { R: s.radius ?? 300, eye: s.eye ?? 2.2, side: s.side ?? 14, pick: s.pick ?? 0 });
}

async function place(page, s) {
  if (s.enter) await enter(page, s);
  if (s.aim === 'street') {
    const st = await findStreet(page, s);
    if (!st) throw new Error('no street near the start');
    await page.evaluate((p) => window.__cinema.pose(p), [st.x, st.y, st.z, st.yaw, s.pitch ?? -0.02]);
    console.log(`     ${s.name}: street ${Math.round(st.len)} m clear at ${[st.x, st.y, st.z].map(Math.round).join(', ')}`);
  } else if (s.at) await page.evaluate((a) => { const c = window.__camPos(); window.__cinema.pose([c[0] + a[0], c[1] + a[1], c[2] + a[2], a[3], a[4]]); }, s.at);
  else if (s.pose) await page.evaluate((p) => window.__cinema.pose(p), s.pose);
  else if (s.move || s.eye !== undefined || s.yaw !== undefined) {
    await page.evaluate(([m, yaw, pitch]) => { window.__move(m[0], m[1], m[2]); window.__look(yaw, pitch); }, [s.move ?? [0, 0, 0], s.yaw ?? 0, s.pitch ?? 0]);
    if (s.eye !== undefined) {
      await idle(page);
      await page.evaluate((eye) => {
        const [x, , z] = window.__camPos(), g = window.__heightAt(x, z);
        if (Number.isFinite(g)) window.__move(0, g + eye - window.__camPos()[1], 0);
      }, s.eye);
    }
  }
  await page.waitForTimeout(500);
  await idle(page);
  await page.waitForTimeout(s.settle ?? 2500);
  if (s.log) console.log(`     ${s.name}: camera ${(await page.evaluate(() => window.__camPos())).map((v) => v.toFixed(1)).join(', ')}`);
  // "probe": a list of [dx, dz] offsets from the camera; prints the camera height against every ground reading there.
  if (s.probe) console.log(`     ${s.name}: ` + JSON.stringify(await page.evaluate((pts) => {
    const c = window.__camPos();
    return { cam: c.map((v) => +v.toFixed(1)), at: pts.map(([dx, dz]) => {
      const x = c[0] + dx, z = c[2] + dz;
      const down = window.__rayDist([x, c[1] + 400, z], [0, -1, 0], 2000);
      return { dx, dz, height: +window.__heightAt(x, z).toFixed(1), drawn: +(window.__groundDrawnAt?.(x, z) ?? NaN).toFixed(1), rayTop: Number.isFinite(down) ? +(c[1] + 400 - down).toFixed(1) : null };
    }) };
  }, s.probe)));
}

let failed = 0;
for (const s of items) {
  let page = null, errors = [];
  try {
    ({ page, errors } = await open(s));
    if (mode === 'stills') {
      await place(page, s);
      await page.screenshot({ path: `${OUT}/${s.name}.png` });
    } else if (mode === 'bake') {
      // The scene round the placed camera, for the intro: meshes, terrain, flats and their pictures (src/scenes/capture.js).
      await place(page, s);
      await idle(page);
      await page.screenshot({ path: `${OUT}/${s.name}.png` });
      const b64 = await page.evaluate((r) => window.__capture(r), s.radius ?? 900);
      writeFileSync(`${OUT}/${s.name}.scene.bin`, Buffer.from(b64, 'base64'));
      // Beside it, the doors round the camera in the scene's frame, with their building types (15 a tavern), for aiming.
      const doors = await page.evaluate(() => { const c = window.__camPos(); return window.__doors().map((d, i) => ({ block: d.block, type: JSON.parse(window.__buildingAt(i) ?? 'null')?.buildingType ?? null, pos: d.pos.map((v, k) => +(v - c[k]).toFixed(2)), normal: d.normal })); });
      writeFileSync(`${OUT}/${s.name}.doors.json`, JSON.stringify(doors));
      console.log(`     ${s.name}: ${(b64.length * 0.75 / 1048576).toFixed(1)} MB`);
    } else {
      const facing = s.enter ? await enter(page, s) : 0;
      let keys = s.keys;
      if (s.aim === 'door') {
        // Push in toward the nearest door of a building type (tavern), from `far` metres out and `high` up, to `near`.
        const d = await page.evaluate(({ want }) => {
          const [cx, , cz] = window.__camPos();
          return window.__doors().map((q, i) => ({ ...q, type: JSON.parse(window.__buildingAt(i) ?? 'null')?.buildingType ?? null }))
            .filter((q) => q.type === want).sort((a, b) => Math.hypot(a.pos[0] - cx, a.pos[2] - cz) - Math.hypot(b.pos[0] - cx, b.pos[2] - cz))[s.pick ?? 0] ?? null;
        }, { want: BUILDING_TYPES[s.door] ?? Number(s.door) });
        if (!d) throw new Error(`no ${s.door} door near the start`);
        const T = s.seconds ?? 4, n = d.normal, yaw = Math.atan2(-n[0], -n[2]), far = s.far ?? 22, near = s.near ?? 4, high = s.high ?? 5;
        const p = (dist, up, sway) => [d.pos[0] + n[0] * dist + n[2] * sway, d.pos[1] + up, d.pos[2] + n[2] * dist - n[0] * sway];
        keys = [[0, ...p(far, high, s.sway ?? 3), yaw, -0.1], [T, ...p(near, 0.6, 0), yaw, 0]];
        console.log(`     ${s.name}: door of ${d.block}`);
      }
      if (s.aim === 'street') {
        const st = await findStreet(page, s);
        if (!st) throw new Error('no street near the start');
        const T = s.seconds ?? 8, go = st.len * (s.travel ?? 0.6), drift = s.drift ?? 0.12, f = (k) => [Math.sin(st.yaw + drift * k), Math.cos(st.yaw + drift * k)];
        keys = [0, 0.5, 1].map((k) => { const [fx, fz] = f(k - 0.5); return [T * k, st.x + Math.sin(st.yaw) * go * k, st.y + (s.rise ?? 0) * k, st.z + Math.cos(st.yaw) * go * k, Math.atan2(fx, fz), s.pitch ?? -0.02]; });
        console.log(`     ${s.name}: street ${Math.round(st.len)} m clear at ${[st.x, st.y, st.z].map(Math.round).join(', ')}`);
      }
      let follow = null;
      if (s.aim === 'follow') {
        // A walking townsperson with open street ahead of them, near the start.
        await page.waitForTimeout(3000);
        follow = await page.evaluate(async ({ R }) => {
          const [cx, , cz] = window.__camPos();
          const before = new Map(JSON.parse(window.__people()).map((q) => [`${q.pixel}#${q.i}`, q.pos]));
          await new Promise((r) => setTimeout(r, 2500));
          // Walkers that moved in that time and are within reach, nearest first.
          return JSON.parse(window.__people()).filter((q) => {
            const b = before.get(`${q.pixel}#${q.i}`);
            return b && Math.hypot(q.pos[0] - b[0], q.pos[2] - b[2]) > 0.3 && Math.hypot(q.pos[0] - cx, q.pos[2] - cz) < R;
          }).map((q) => ({ pixel: q.pixel, i: q.i, d: Math.hypot(q.pos[0] - cx, q.pos[2] - cz) })).sort((a, b) => a.d - b.d);
        }, { R: s.radius ?? 250 });
        if (!follow?.length) throw new Error('no townsfolk near the start');
        follow = { ...follow[Math.min(s.pick ?? 0, follow.length - 1)], seconds: s.seconds ?? 8, dist: s.dist ?? 5, height: s.height ?? 2.6, ahead: s.ahead ?? 6, side: s.side ?? 0 };
        console.log(`     ${s.name}: following person ${follow.pixel}#${follow.i}`);
      }
      if (s.start === 'relative') {
        const c = await page.evaluate(() => window.__camPos());
        // With "facing": true, x is to the right and z ahead of the way the camera came in, and yaw counts from it.
        const f = s.facing ? facing : null;
        keys = keys.map(([t, x, y, z, yaw, pitch]) => (f === null ? [t, c[0] + x, c[1] + y, c[2] + z, yaw, pitch]
          : [t, c[0] + Math.sin(f) * z + Math.cos(f) * x, c[1] + y, c[2] + Math.cos(f) * z - Math.sin(f) * x, f + yaw, pitch]));
      }
      if (follow) {
        // A rehearsal for streaming would move the person on: trail them a moment, then film.
        await page.evaluate((f) => window.__cinema.follow({ ...f, seconds: 3 }), follow);
        const b64 = await page.evaluate((f) => window.__cinema.record({ follow: f }), follow);
        writeFileSync(`${OUT}/${s.name}.webm`, Buffer.from(b64, 'base64'));
        console.log(`ok   ${s.name}`);
        await page.close();
        continue;
      }
      // A rehearsal streams the land along the way; then it waits for the last pieces and films.
      await page.evaluate((k) => window.__cinema.pose(k[0].slice(1)), keys);
      await idle(page);
      await page.evaluate((k) => window.__cinema.play(k, { speed: 0.5 }), keys);
      await idle(page);
      // Survey the flight over the streamed land (outdoors): heights become a planned curve that clears the ground,
      // rock and roofs, and a shot that cannot clear is refused here rather than filmed.
      if (!s.enter) {
        const plan = await page.evaluate(([k, o]) => window.__cinema.survey(k, o), [keys, { agl: !!s.agl, clear: s.clear ?? 3 }]);
        console.log(`     ${s.name}: surveyed ${plan.keys.length} samples, lowest clearance ${plan.low} m${plan.blind ? `, ${plan.blind} with no ground read` : ''}`);
        if (!(plan.low >= (s.clear ?? 3) - 0.01)) throw new Error(`the planned flight dips to ${plan.low} m over the ground`);
        keys = plan.keys;
        await page.evaluate((k) => window.__cinema.play(k, { speed: 0.5, floor: false }), keys);
        await idle(page);
      }
      await page.evaluate((k) => window.__cinema.pose(k[0].slice(1)), keys);
      await idle(page);
      await page.waitForTimeout(s.settle ?? 2500);
      const b64 = await page.evaluate(([k, f]) => window.__cinema.record(k, { floor: f }), [keys, !!s.enter]);
      writeFileSync(`${OUT}/${s.name}.webm`, Buffer.from(b64, 'base64'));
      const low = await page.evaluate(() => window.__cinemaLow);
      console.log(`     ${s.name}: filmed, lowest clearance ${JSON.stringify(low)}`);
      if (!s.enter && low && low.gap < 1) throw new Error(`the camera went within ${low.gap} m of the ground while filming`);
    }
    console.log(`ok   ${s.name}`);
  } catch (e) {
    errors.push(e.message.split('\n')[0]);
    await page?.screenshot({ path: `${OUT}/${s.name}-failed.png` }).catch(() => {});
  }
  if (errors.length) { failed++; console.log(`FAIL ${s.name}\n  ${errors.slice(0, 6).join('\n  ')}`); }
  await page?.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
