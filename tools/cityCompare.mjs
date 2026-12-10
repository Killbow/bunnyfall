// GRAND CITIES, before and after: the same views of a town from two checkouts. `MODE=find` (in the newer checkout)
// boots the town, picks the views from what it built (a street under bunting, the market hall, a square's landmark, the
// market crowd, a covered wall walk from the town and on it, an outside stair, the town from its wall) and writes them to
// POSES, and audits whether the town's pieces float over the ground (tools/lib/floatAudit.mjs); `MODE=shoot` (in either checkout) boots the same town, stands at each view and takes its picture into SHOTS.
// tools/cityCompareSheet.mjs lays the two sets side by side.
// Run: ARENA2_PATH=... MODE=find POSES=poses.json SHOTS=after node tools/cityCompare.mjs
//      ARENA2_PATH=... MODE=shoot POSES=poses.json SHOTS=before PORT=5245 node tools/cityCompare.mjs   (in the older tree)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { floatAudit } from './lib/floatAudit.mjs';

const MODE = process.env.MODE ?? 'shoot', POSES = process.env.POSES ?? 'city-poses.json', SHOTS = process.env.SHOTS ?? 'city-compare';
const PORT = Number(process.env.PORT ?? 5244), LOC = process.env.LOC ?? 'Daggerfall', REGION = process.env.REGION ?? 'Daggerfall';
const TOD = process.env.TOD ?? '12:30', SEASON = process.env.SEASON ?? 'summer';
mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
page.on('console', (m) => { if (m.text().startsWith('[city]')) console.log(`  ${m.text()}`); });
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const settle = async (n = 4) => { const f0 = await ev(() => window.__frame ?? 0); await page.waitForFunction((k) => (window.__frame ?? 0) > k, f0 + n, { timeout: 120000 }).catch(() => {}); };
const idle = async () => { for (let k = 0; k < 120 && !(await ev(() => (window.__streamIdle ? window.__streamIdle() : true))); k++) await page.waitForTimeout(500); };

await page.goto(`http://localhost:${PORT}/play/?world&shot&play&region=${encodeURIComponent(REGION)}&loc=${encodeURIComponent(LOC)}&class=1&novideo&tod=${TOD}&season=${SEASON}${process.env.QUERY ?? ''}`);
for (const until = Date.now() + 300000; Date.now() < until;) {
  const mode = await ev(() => (window.__mode ? window.__mode() : null)), ok = await ev(() => (window.__streamIdle ? window.__streamIdle() : false));
  if (mode && ok) break;
  await page.waitForTimeout(1000);
}
// The name picker holds the keyboard until answered (as tools/streetsProbe.mjs answers it).
await page.waitForSelector('#bf-name-picker input', { timeout: 20000 }).catch(() => {});
await ev(() => {
  const w = document.getElementById('bf-name-picker');
  if (!w) return;
  const ins = [...w.querySelectorAll('input')];
  ins.forEach((el, k) => { el.value = ['Ada', 'Starling'][k] ?? 'X'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  ins[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
await ev(() => { window.__arenaCloseOverlays?.(); /** @type {HTMLElement|null} */ (document.activeElement)?.blur?.(); });
await page.waitForTimeout(3000);
// The HUD off for clean pictures, where the build has the switch.
await ev(() => { for (const el of document.querySelectorAll('body > *')) if (el.tagName !== 'CANVAS' && !el.querySelector?.('canvas')) /** @type {HTMLElement} */ (el).style.visibility = 'hidden'; });

const H = (x, z) => ev(([a, b]) => window.__heightAt(a, b), [x, z]);
const pos = () => ev(() => window.__player.pos);
const stand = async (x, y, z) => { await ev(([a, b, c]) => window.__player.warp(a, b, c), [x, y, z]); await settle(8); return pos(); };
const look = async (yaw, pitch) => { await ev(([a, b]) => window.__look(a, b), [yaw, pitch]); await settle(6); };
const shoot = async (name) => { await idle(); await settle(20); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

// ONLY=4,8 finds (or takes) just the views whose names start with those; a find merges them into POSES.
const only = process.env.ONLY?.split(',') ?? null, wanted = (name) => !only || only.some((o) => name.startsWith(o));
if (MODE === 'find') {
  const towns = await ev(() => window.__streets());
  const all = (k) => towns.flatMap((t) => t[k] ?? []);
  // The float audit first, while the town is fresh: every piece's foot, stair and person against the drawn ground.
  console.log(`  ${LOC} (${towns.map((t) => t.style).join(', ')}): float audit`);
  const audit = process.env.AUDIT === 'off' ? { lines: ['(audit off)'], floats: 0 } : await floatAudit(ev, towns);
  for (const l of audit.lines) console.log(`  ${l}`);
  console.log(`FLOATS ${audit.floats}`);
  const p0 = await pos(), near = (list) => [...list].sort((a, b) => Math.hypot(a[0] - p0[0], a[2] - p0[2]) - Math.hypot(b[0] - p0[0], b[2] - p0[2]));
  const poses = [];
  /** Stands on open ground `r` m from (x, z), facing it: the first of eight ways the warp lands. */
  const walksAll = all('walks'), lampsAll = all('lamps');
  /** Stands on open ground `r` m from (x, z) (or the first of several `r`), facing it, where nothing stands between the
   *  eye and the piece closer than `size` m to its middle: the first of eight ways the warp lands. */
  const from = async (name, x, y, z, rs, pitch, { turn = 0, lift = 0, size = 1.5, side = 0 } = {}) => {
    if (!wanted(name)) return true;
    for (const r of [rs].flat()) for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, sx = x + Math.cos(a) * r - Math.sin(a) * side, sz = z + Math.sin(a) * r + Math.cos(a) * side, g = await H(sx, sz);
      if (!Number.isFinite(g) || Math.abs(g - y) > 1.2) continue;
      // Not up on the town wall, where the walk's roof would fill the picture.
      if (walksAll.some((q) => Math.hypot(q[0] - sx, q[2] - sz) < 8)) continue;
      // No lamp post in the middle of the picture: the ray below misses their thin posts.
      const lx = x - sx, lz = z - sz, l2 = lx * lx + lz * lz;
      if (lampsAll.some((q) => { const t = ((q[0] - sx) * lx + (q[2] - sz) * lz) / l2; return t > 0.05 && t < 0.85 && Math.hypot(sx + lx * t - q[0], sz + lz * t - q[2]) < 1.2; })) continue;
      const eye = [sx, g + 1.7, sz], to = [x - sx, y + 2 - eye[1], z - sz], L = Math.hypot(...to);
      const hit = await ev(([o, d, m]) => window.__rayDist(o, d, m), [eye, to.map((v) => v / L), L]);
      if (Number.isFinite(hit) && hit < L - size) continue;
      const p = await stand(sx, g + 0.1, sz);
      if (Math.hypot(p[0] - sx, p[2] - sz) > 0.4 || Math.abs(p[1] - g) > 0.5) continue;
      const yaw = Math.atan2(x - sx, z - sz) + turn, pitch2 = pitch + (lift ? Math.atan2(lift, r) : 0);
      poses.push({ name, p, yaw, pitch: pitch2 });
      return true;
    }
    return false;
  };
  // A street under bunting: 10 m up the street from a string's middle, looking along it under the string.
  if (wanted('1')) for (const q of near(all('bunting').map((s) => [(s[0] + s[3]) / 2, (s[1] + s[4]) / 2, (s[2] + s[5]) / 2, s]))) {
    const s = q[3], span = Math.hypot(s[3] - s[0], s[5] - s[2]), along = [-(s[5] - s[2]) / span, (s[3] - s[0]) / span];
    const sx = q[0] + along[0] * 10, sz = q[2] + along[1] * 10, g = await H(sx, sz), p = await stand(sx, g + 0.1, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.4 || Math.abs(p[1] - g) > 0.5) continue;
    poses.push({ name: '1-bunting-street', p, yaw: Math.atan2(q[0] - sx, q[2] - sz), pitch: 0.16 });
    break;
  }
  const marks = all('landmarks');
  for (const m of near(marks.filter((k) => k[3] === 6))) if (await from('2-market-hall', m[0], m[1], m[2], [19, 16, 23], 0.16, { size: 7 })) break;
  for (const m of near(marks.filter((k) => k[3] <= 2))) if (await from('3-square-landmark', m[0], m[1], m[2], 9, 0.08)) break;
  // The market: the crowd at its stalls, from 11 m.
  const stalls = near(all('stalls')), people = all('people');
  for (const st of stalls) {
    if (!people.some((q) => Math.hypot(q[0] - st[0], q[2] - st[2]) < 4)) continue;
    if (await from('4-market-crowd', st[0], st[1], st[2], 11, 0.02, { side: 2.5 })) break;
  }
  // A covered wall walk from the town, and on it looking along it, and the town from it.
  const walks = near(all('walks'));
  if (wanted('5') || wanted('6') || wanted('7')) for (const [x, y, z, yaw] of walks.slice(0, 16)) {
    const out = [Math.sin(yaw), Math.cos(yaw)], sx = x - out[0] * 38, sz = z - out[1] * 38, g = await H(sx, sz), p = await stand(sx, g + 0.1, sz);
    if (Math.hypot(p[0] - sx, p[2] - sz) > 0.5 || Math.abs(p[1] - g) > 0.5) continue;
    poses.push({ name: '5-wall-from-town', p, yaw: Math.atan2(x - sx, z - sz) + 0.4, pitch: 0.16 });
    const on = [x - Math.cos(yaw) * 3 + out[0] * 2.4, y + 0.2, z + Math.sin(yaw) * 3 + out[1] * 2.4];
    const q = await stand(...on);
    if (Math.abs(q[1] - y) < 0.6) {
      poses.push({ name: '6-on-the-wall', p: q, yaw: Math.atan2(Math.cos(yaw), -Math.sin(yaw)) + 0.25, pitch: 0.02 });
      poses.push({ name: '7-town-from-the-wall', p: [x - out[0] * 0.5, y + 0.2, z - out[1] * 0.5], yaw: Math.atan2(-out[0], -out[1]), pitch: 0.04 });
    }
    break;
  }
  // An outside stair, up its flight: from beyond its foot along the way it runs down, looking at its door, so the treads
  // face the camera; away from the town walls, nothing between the eye and the door. Stairs are [x, sill y, z, nx, nz, dx, dz].
  if (wanted('8')) stair: for (const [x, y, z, nx, nz, dx, dz] of near(all('stairs'))) {
    if (walksAll.some((q) => Math.hypot(q[0] - x, q[2] - z) < 20)) continue;
    const g = await H(x + nx * 2, z + nz * 2), run = (y - g) * 1.6;
    if (y - g < 1.5) continue;
    for (const back of [6, 8, 4.5]) for (const out of [1.2, 2.5, 0.6]) {
      const sx = x + dx * (run + back) + nx * out, sz = z + dz * (run + back) + nz * out, sg = await H(sx, sz);
      if (!Number.isFinite(sg) || Math.abs(sg - g) > 0.6) continue;
      if (walksAll.some((q) => Math.hypot(q[0] - sx, q[2] - sz) < 12)) continue;
      const eye = [sx, sg + 1.7, sz], door = [x + nx * 0.3, y + 1.1, z + nz * 0.3], to = door.map((v, i) => v - eye[i]), L = Math.hypot(...to);
      const hit = await ev(([o, d, m]) => window.__rayDist(o, d, m), [eye, to.map((v) => v / L), L]);
      if (Number.isFinite(hit) && hit < L - 1.5) continue;
      const p = await stand(sx, sg + 0.1, sz);
      if (Math.hypot(p[0] - sx, p[2] - sz) > 0.5 || Math.abs(p[1] - sg) > 0.4) continue;
      poses.push({ name: '8-outside-stair', p, yaw: Math.atan2(door[0] - sx, door[2] - sz) + 0.12, pitch: Math.atan2(y - (p[1] + 1.6), Math.hypot(door[0] - sx, door[2] - sz)) * 0.6 });
      break stair;
    }
  }
  // The roofs: up on the highest roof within 40 m of the town's middle that the warp holds, looking out over the town
  // four ways, a little down.
  if (wanted('9')) {
    // One trip into the page for the whole scan: each one waits for a frame.
    const hs = all('houses'), mid = hs.length ? [hs.reduce((n, h) => n + h[0], 0) / hs.length, p0[1], hs.reduce((n, h) => n + h[1], 0) / hs.length] : p0;
    const { tops, rays, hits, grounds } = await ev(([x0, y0, z0]) => {
      const out = [];
      let rays = 0, hits = 0, grounds = 0;
      for (let dx = -150; dx <= 150; dx += 6) for (let dz = -150; dz <= 150; dz += 6) {
        const x = x0 + dx, z = z0 + dz, g = window.__heightAt(x, z);
        if (!Number.isFinite(g)) continue;
        grounds++;
        const top = g + 60, hit = window.__rayDist([x, top, z], [0, -1, 0], 70);
        rays++;
        if (!Number.isFinite(hit)) continue;
        hits++;
        if (top - hit - g > 6 && top - hit - g < 30) out.push([x, top - hit, z]);
      }
      return { tops: out, rays, hits, grounds };
    }, mid);
    tops.sort((a, b) => b[1] - a[1]);
    console.log(`  roofs: ${tops.length} tops, ${hits} hits of ${rays} rays (${grounds} on ground) round ${mid.map((v) => v.toFixed(1)).join(', ')}${tops.length ? `, highest ${tops[0].map((v) => v.toFixed(1)).join(', ')}` : ''}`);
    for (const [x, y, z] of tops.slice(0, 12)) {
      const p = await stand(x, y + 0.3, z);
      console.log(`  roofs: stood ${p.map((v) => v.toFixed(2)).join(', ')} for a top at ${y.toFixed(2)}`);
      if (Math.abs(p[1] - y) > 1) continue;
      for (let k = 0; k < 4; k++) poses.push({ name: `9-roofs-${k}`, p, yaw: (k * Math.PI) / 2 + 0.3, pitch: -0.22 });
      break;
    }
  }
  const kept = only && existsSync(POSES) ? JSON.parse(readFileSync(POSES, 'utf8')).filter((q) => !wanted(q.name)) : [];
  writeFileSync(POSES, JSON.stringify([...kept, ...poses.filter((q) => wanted(q.name))].sort((a, b) => a.name.localeCompare(b.name)), null, 1));
  console.log(`found ${poses.length} views: ${poses.map((p) => p.name).join(', ')}`);
}

const poses = JSON.parse(readFileSync(POSES, 'utf8'));
for (const v of poses.filter((q) => wanted(q.name))) {
  await stand(v.p[0], v.p[1] + 0.05, v.p[2]);
  await look(v.yaw, v.pitch);
  await shoot(v.name);
  console.log(`shot ${v.name}`);
}
console.log(errors.length ? `page errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
await server.close();
