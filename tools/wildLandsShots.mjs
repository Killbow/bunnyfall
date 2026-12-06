// Wild Lands probe: boots the world at each spot in tools/wildLandsSpots.json, frames the view and saves a screenshot
// to tools/shots/wild/<spot>-<tag>.png. Exits non-zero on a page error or a shader compile message.
// Run: ARENA2_PATH=/path/to/arena2 node tools/wildLandsShots.mjs <tag> [extraQuery] [spotName,...]
// SHOT_SPOTS and SHOT_OUT pick another spots file and folder: the towns' bench is
// SHOT_SPOTS=tools/citySpots.json SHOT_OUT=tools/shots/city (GRAND CITIES). SHOT_EXE runs a given browser binary
// (a cloud box: SHOT_EXE=/opt/pw-browsers/chromium SHOT_HEADLESS=1).

import { ROCK_PAINT } from '../src/world/rockPaint.js';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { probeTransforms } from './frameProbe.mjs';

const tag = process.argv[2] || 'shot';
const extra = process.argv[3] ? `&${process.argv[3]}` : '';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const OUT = process.env.SHOT_OUT || 'tools/shots/wild';
mkdirSync(OUT, { recursive: true });
const spots = JSON.parse(readFileSync(process.env.SHOT_SPOTS || 'tools/wildLandsSpots.json', 'utf8')).filter((s) => !only || only.has(s.name));
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 900000);
const PORT = Number(process.env.SHOT_PORT || 5251);   // another session may be probing on the default

// The frame probe's transforms widen the build slices, so a SwiftShader boot streams in minutes, not hours.
const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', plugins: [probeTransforms()], logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
// The machine's own Chrome on its real GPU (SHOT_CHANNEL=chromium for Playwright's bundled one). A shown window:
// headless Chrome on Windows falls back to SwiftShader (under 1 fps). SHOT_HEADLESS=1 for a box with no screen.
const browser = await chromium.launch({
  headless: process.env.SHOT_HEADLESS === '1',
  ...(process.env.SHOT_EXE ? { executablePath: process.env.SHOT_EXE } : { channel: process.env.SHOT_CHANNEL || 'chrome' }),
  args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'],
});

let failed = 0;
for (const s of spots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // SHOT_MODS='{"snowfall":{"General.ActivationOverride":2}}': mod switches set before the page loads.
  if (process.env.SHOT_MODS) await page.addInitScript((m) => localStorage.setItem('dfjs-mod-settings', m), process.env.SHOT_MODS);
  const errors = [];
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => { if (/shader|GLSL|glsl/.test(m.text()) && m.type() !== 'debug') errors.push(`[console] ${m.text()}`); });
  const q = `world&shot&class=1&novideo&nofoes=1&tod=${s.tod ?? "12:00"}&season=summer&region=${encodeURIComponent(s.region)}&loc=${encodeURIComponent(s.loc)}${extra}`;
  try {
    await page.goto(`http://localhost:${PORT}/play/?${q}`, { timeout: TIMEOUT });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: TIMEOUT, polling: 1000 });
    // The name prompt and the intro text stand over a fresh character: close both.
    // The picker polls every 2 s, so wait for it; its label is "Done" (the theme only draws it in capitals).
    const picker = page.locator('#bf-name-picker');
    // Overlays catch pointer clicks, so fill the fields and press Enter inside the page: Enter in a field sends.
    if (await picker.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await page.evaluate(() => {
        const ins = [...document.querySelectorAll('#bf-name-picker input')];
        ins.forEach((el, i) => { if (!el.value.trim()) { el.value = i ? 'Probe' : 'Spellsword'; el.dispatchEvent(new Event('input')); } });
        ins.at(-1)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
      // A software-rendered page (SwiftShader on a cloud box) can take far longer than 5 s to close it: SHOT_PICK_MS,
      // and the Done button as a second try.
      const pickMs = Number(process.env.SHOT_PICK_MS || 5000);
      if (!await picker.waitFor({ state: 'detached', timeout: pickMs }).then(() => true, () => false)) {
        await page.locator('#bf-name-picker button').last().click({ timeout: pickMs }).catch(() => {});
        await picker.waitFor({ state: 'detached', timeout: pickMs });
      }
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.mouse.click(1100, 400).catch(() => {});
    await page.keyboard.press('Space').catch(() => {});
    if (s.aim === 'steepest') {
      // Find the steepest patch near the start (mean slope over 5x5 cells, so the law's numbers don't move the pick and
      // before/after runs frame the same ground), then stand in front of it, looking at it.
      await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT });
      const pose = await page.evaluate(({ R, step, dist, rise, rockFrom }) => {
        const H = window.__heightAt, [cx, , cz] = window.__camPos();
        const grad = (a, b) => [(H(a + 3.2, b) - H(a - 3.2, b)) / 6.4, (H(a, b + 3.2) - H(a, b - 3.2)) / 6.4];
        let best = null;
        for (let x = -R; x <= R; x += step) for (let z = -R; z <= R; z += step) {
          let steep = 0, slope = 0, gx = 0, gz = 0, dry = 0;
          for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const [dx, dz] = grad(cx + x + i * 6.4, cz + z + j * 6.4);
            if (!Number.isFinite(dx) || !Number.isFinite(dz)) continue;   // unbuilt ground or deep water
            dry++;
            if (1 / Math.hypot(dx, 1, dz) < rockFrom) steep++;
            slope += Math.atan(Math.hypot(dx, dz));
            gx += dx; gz += dz;
          }
          if (dry === 25 && (!best || slope > best.slope)) best = { steep, slope, x: cx + x, z: cz + z, gx, gz };
        }
        if (!best) return null;
        const g = Math.hypot(best.gx, best.gz) || 1, ux = -best.gx / g, uz = -best.gz / g;   // downhill, out of the face
        const ty = H(best.x, best.z), px = best.x + ux * dist, pz = best.z + uz * dist;
        const py = Math.max(H(px, pz), ty) + rise;
        const yaw = Math.atan2(best.x - px, best.z - pz), pitch = Math.atan2(ty - py, dist);
        window.__pose(px, py, pz, yaw, pitch);
        window.__look(yaw, pitch);
        const line = [];   // the ground from 40 m behind the target to 40 m past it, every 8 m, along the view
        for (let k = -5; k <= 5; k++) line.push(Math.round(H(best.x - ux * 8 * k, best.z - uz * 8 * k)));
        return { steep: best.steep, deg: Math.round(best.slope / 25 * 180 / Math.PI), at: [Math.round(best.x), Math.round(ty), Math.round(best.z)], line, pose: [px, py, pz, yaw, pitch].map((v) => +v.toFixed(2)) };
      }, { R: s.radius ?? 1200, step: 32, dist: s.dist ?? 160, rise: s.rise ?? 30, rockFrom: ROCK_PAINT.face.from });
      if (!pose) throw new Error('no dry ground found near the start');
      console.log(`     ${s.name}: steepest patch (mean ${pose.deg} degrees, ${pose.steep}/25 rock cells) at ${pose.at.join(', ')}; ground along the view ${pose.line.join(' ')}; asked pose ${pose.pose.join(', ')}`);
      await page.waitForTimeout(3000);
      console.log(`     ${s.name}: camera now ${(await page.evaluate(() => window.__camPos())).map((v) => v.toFixed(1)).join(', ')}`);
    } else if (s.aim === 'formation') {
      // Stand off a generated rock formation (the biggest near the start, or the spot's `pick`-th by size), looking at it.
      await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT });
      const pose = await page.evaluate(({ pick, far, rise, turn }) => {
        const [cx, , cz] = window.__camPos();
        const all = window.__formations().map((b) => ({ b, size: Math.max(b[3] - b[0], b[5] - b[2], b[4] - b[1]), x: (b[0] + b[3]) / 2, z: (b[2] + b[5]) / 2 }))
          .filter((f) => Math.hypot(f.x - cx, f.z - cz) < 2500).sort((a, b) => b.size - a.size);
        const f = all[Math.min(pick, all.length - 1)];
        if (!f) return null;
        const dist = Math.max(40, f.size * far), a = turn;
        const px = f.x + Math.sin(a) * dist, pz = f.z + Math.cos(a) * dist, H = window.__heightAt;
        const g = H(px, pz), ty = f.b[1] + (f.b[4] - f.b[1]) * 0.5, py = (Number.isFinite(g) ? g : ty) + rise;
        const yaw = Math.atan2(f.x - px, f.z - pz), pitch = Math.atan2(ty - py, dist);
        window.__pose(px, py, pz, yaw, pitch); window.__look(yaw, pitch);
        return { count: all.length, box: f.b.map((v) => Math.round(v)) };
      }, { pick: s.pick ?? 0, far: s.far ?? 1.4, rise: s.rise ?? 12, turn: s.turn ?? 0.8 });
      if (!pose) throw new Error('no formation near the start');
      console.log(`     ${s.name}: ${pose.count} formations; looking at ${pose.box.join(', ')}`);
      await page.waitForTimeout(3000);
    } else if (s.aim === 'water') {
      // WILD LANDS: stand off a ground point (`at`: gx, gy as landforms.js counts them - a river's, a lake's), `dist` m away
      // on the bearing `turn` and `rise` m over the ground there, looking at it. Twice: the first pose moves the
      // floating origin, so the second reads the point's place again.
      for (let pass = 0; pass < 2; pass++) {
        await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT });
        const pose = await page.evaluate(({ at, dist, rise, turn }) => {
          const [gx, gy] = at, px = Math.floor(gx / 128), py = 500 - Math.floor(gy / 128), t = window.__pixelT(px, py), H = window.__heightAt;
          const x = t[0] + (gx - px * 128) * 6.4, z = t[2] + (gy - (500 - py) * 128) * 6.4;
          const cx = x + Math.sin(turn) * dist, cz = z + Math.cos(turn) * dist;
          const g = H(x, z), gc = H(cx, cz), ty = Number.isFinite(g) ? g : (Number.isFinite(gc) ? gc : 0), cy = Math.max(Number.isFinite(gc) ? gc : ty, ty) + rise;
          const yaw = Math.atan2(x - cx, z - cz), pitch = Math.atan2(ty - cy, dist);
          const c = window.__camPos(); window.__move(cx - c[0], cy - c[1], cz - c[2]); window.__look(yaw, pitch);
          return [x, ty, z].map((v) => Math.round(v));
        }, { at: s.at, dist: s.dist ?? 120, rise: s.rise ?? 25, turn: s.turn ?? 0.8 });
        if (pass) console.log(`     ${s.name}: looking at ${pose.join(', ')}`);
        await page.waitForTimeout(1500);
      }
    } else if (s.aim === 'deadfall') {
      // Stand beside the nearest fallen tree of a kind (`kind`, default giant), side-on, `dist` metres off (WILD FORESTS).
      const pose = await page.evaluate(({ kind, dist, eye }) => {
        const [cx, , cz] = window.__camPos(), H = window.__heightAt;
        const all = window.__fallen().filter((f) => f.kind === kind).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
        const f = all[0];
        if (!f) return null;
        const mx = f.x + Math.cos(f.yaw) * f.len * 0.35, mz = f.z + Math.sin(f.yaw) * f.len * 0.35;
        const sx = mx - Math.sin(f.yaw) * dist, sz = mz + Math.cos(f.yaw) * dist, g = H(sx, sz);
        const yaw = Math.atan2(mx - sx, mz - sz);
        window.__pose(sx, g + eye, sz, yaw, -0.12); window.__look(yaw, -0.12);
        return { n: all.length, at: [Math.round(f.x), Math.round(f.z)], len: f.len.toFixed(1) };
      }, { kind: s.kind ?? 'giant', dist: s.dist ?? 11, eye: s.eye ?? 1.7 });
      if (!pose) throw new Error('no fallen tree near the start');
      console.log(`     ${s.name}: ${JSON.stringify(pose)}`);
      await page.waitForTimeout(3000);
    } else if (s.aim === 'woods-edge' || s.aim === 'woods-in') {
      // Stand at eye height by a wood (`woods-edge`: on open ground looking into it; `woods-in`: deep inside), facing
      // the direction with the most forest ahead. Reads the Real Forests field (terrainNature.js forestAt) in the page.
      const pose = await page.evaluate(async ({ inside, R, eye, pick, pitch }) => {
        const nat = await import('/src/world/terrainNature.js'), samp = await import('/src/world/terrainSampler.js');
        const scale = samp.TERRAIN_SIZE / 128, [px, py] = window.__currentPixel().split(',').map(Number);
        const t = window.__pixelT(px, py), H = window.__heightAt, [cx, , cz] = window.__camPos();
        const wood = (x, z) => nat.forestAt(px * 128 + (x - t[0]) / scale, -py * 128 + (z - t[2]) / scale);
        const found = [];
        for (let dz = -R; dz <= R; dz += 24) for (let dx = -R; dx <= R; dx += 24) {
          const x = cx + dx, z = cz + dz, g = H(x, z), w0 = wood(x, z);
          if (!Number.isFinite(g) || (inside ? w0 < 0.98 : w0 > 0.25)) continue;
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
            let ahead = 0;
            for (let d = 15; d <= 90; d += 15) ahead += wood(x + sx * d, z + sz * d);
            const h2 = H(x + sx * 40, z + sz * 40);
            if (!Number.isFinite(h2)) continue;
            found.push({ score: ahead + (Math.hypot(dx, dz) < 600 ? 0.5 : 0), x, z, g, a });
          }
        }
        found.sort((p, q) => q.score - p.score);
        const f = found[Math.min(pick, found.length - 1)];
        if (!f) return null;
        window.__pose(f.x, f.g + eye, f.z, f.a, pitch); window.__look(f.a, pitch);
        return { n: found.length, score: f.score.toFixed(2), at: [Math.round(f.x), Math.round(f.g), Math.round(f.z)] };
      }, { inside: s.aim === 'woods-in', R: s.radius ?? 1200, eye: s.eye ?? 1.7, pick: s.pick ?? 0, pitch: s.pitch ?? -0.03 });
      if (!pose) throw new Error('no wood near the start');
      console.log(`     ${s.name}: ${JSON.stringify(pose)}`);
      await page.waitForTimeout(3000);
    } else if (s.aim === 'landmark') {
      // Stand off a Wild Lands landmark (src/world/landmarks/) by `dist` metres (or `far` x its radius) at `turn`,
      // `rise` above the ground there, looking at its ground + `lift`. Posed twice: once to stream the land in, once on it.
      await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT });
      await page.waitForFunction(() => !!window.__landmarks?.(), null, { timeout: 120000 });
      const go = () => page.evaluate(({ id, dist, far, rise, turn, lift }) => {
        const site = window.__landmarks().find((x) => x.id === id);
        if (!site) return null;
        const t = window.__pixelT(site.px, site.py), cx = t[0] + site.x, cz = t[2] + site.z, d = dist ?? site.radius * far;
        const px = cx + Math.sin(turn) * d, pz = cz + Math.cos(turn) * d, H = window.__heightAt;
        const horizon = window.__landmarkGround(site.px, site.py);
        const gC = Number.isFinite(H(cx, cz)) ? H(cx, cz) : horizon, g = Number.isFinite(H(px, pz)) ? H(px, pz) : gC;
        const py = g + rise, ty = gC + lift;
        const yaw = Math.atan2(cx - px, cz - pz), pitch = Math.atan2(ty - py, d);
        window.__pose(px, py, pz, yaw, pitch); window.__look(yaw, pitch);
        return { at: [site.px, site.py], ground: [Math.round(g), Math.round(gC), Math.round(horizon)], dist: Math.round(d) };
      }, { id: s.id, dist: s.dist ?? null, far: s.far ?? 1.4, rise: s.rise ?? 20, turn: s.turn ?? 0.8, lift: s.lift ?? 25 });
      let pose = await go();
      if (!pose) throw new Error(`no landmark ${s.id}`);
      await page.waitForTimeout(1500);
      await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT });
      pose = await go();
      console.log(`     ${s.name}: ${s.id} at ${pose.at.join(',')}, ${pose.dist} m off, ground here/there/horizon ${pose.ground.join(' / ')}`);
      await page.waitForTimeout(2000);
    } else {
      await page.evaluate(([m, yaw, pitch]) => { window.__move(m[0], m[1], m[2]); window.__look(yaw, pitch); }, [s.move, s.yaw, s.pitch]);
      // `eye`: stand on the ground at that height after the move (a walker's view into a wood). The ground streams in
      // first, so wait for it, then set the height and let the near pixels settle.
      if (s.eye !== undefined) {
        await page.waitForFunction(() => !window.__streamIdle || window.__streamIdle() === true, null, { timeout: TIMEOUT });
        const g = await page.evaluate((eye) => {
          const [x, , z] = window.__camPos(), g = window.__heightAt(x, z);
          if (Number.isFinite(g)) window.__move(0, g + eye - window.__camPos()[1], 0);
          return g;
        }, s.eye);
        console.log(`     ${s.name}: ground ${Number.isFinite(g) ? g.toFixed(1) : g}`);
      }
    }
    await page.waitForTimeout(500);
    await page.waitForFunction(() => !window.__streamIdle || window.__streamIdle() === true, null, { timeout: TIMEOUT });
    await page.waitForTimeout(1500);
    if (await picker.count()) throw new Error('the name picker is still over the view');
    if (process.env.ROCK_DEBUG) console.log(`     ${s.name}: ${JSON.stringify(await page.evaluate(() => {
      const r = window.__renderer, gl = r.gl, p = r.terrainProgram;
      const u = (n) => { const l = gl.getUniformLocation(p, n); return l ? [...[gl.getUniform(p, l)].flat()].map(Number) : 'none'; };
      return { pixels: window.__rockOf?.(), tex: !!r._rockTex, cached: r._tRockOn, on: u('uRockOn'), pick: u('uRockPick'), arr: u('uRockArr'), lane: !!r._worldSet?.el };
    }))}`);
    if (process.env.PROBE_EVAL) console.log(`     ${s.name}: ${JSON.stringify(await page.evaluate(process.env.PROBE_EVAL))}`);
    if (process.env.PROBE_LOG) for (const l of logs) if (new RegExp(process.env.PROBE_LOG).test(l)) console.log(`     log: ${l.slice(0, 300)}`);
    // `press`: keys pressed in turn before the picture (a map's key, say), each followed by `pressWait` ms
    for (const k of [].concat(s.press ?? [])) { await page.keyboard.press(k); await page.waitForTimeout(s.pressWait ?? 4000); }
    // SHOT_CLEAN=1: hide the interface (quest notes, bars, compass) so the land fills the picture.
    if (process.env.SHOT_CLEAN === '1') await page.evaluate(() => { for (const el of document.body.children) if (el.tagName !== 'CANVAS' && !el.querySelector('canvas')) el.style.visibility = 'hidden'; });
    // SHOT_EVAL: an expression evaluated in the page before the shot, its result printed (a debugging aid).
    if (process.env.SHOT_EVAL) console.log(`     eval: ${JSON.stringify(await page.evaluate(process.env.SHOT_EVAL))}`);
    await page.screenshot({ path: `${OUT}/${s.name}-${tag}.png` });
    console.log(`ok   ${s.name}`);
  } catch (e) {
    errors.push(`probe: ${e.message.split('\n')[0]}`, ...logs.slice(-4));
    await page.screenshot({ path: `${OUT}/${s.name}-${tag}-failed.png` }).catch(() => {});
  }
  if (errors.length) { failed++; console.log(`FAIL ${s.name}\n  ${errors.slice(0, 6).join('\n  ')}`); }
  await page.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
