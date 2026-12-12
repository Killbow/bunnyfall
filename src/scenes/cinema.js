// @ts-check
// BUNNYFALL: ?cinema, a clean view of the world for pictures and film (the intro film, store shots, docs).
//
//   /play/?world&cinema&region=Daggerfall&loc=Daggerfall&tod=06:10
//
// It implies ?shot (so the probe hooks __pose, __look, __move, __camPos, __heightAt, __streamIdle and __shotReady are
// there), a ready-made character (?class=1), no intro video and no foes. On top of that it skips the name prompt,
// draws no HUD, weapon or hover labels, and hides every page element but the game canvas. The page gets
// window.__cinema: a camera that flies keyframes (play) or trails a townsperson (follow), and a recorder for the canvas
// (record). tools/cinema.mjs
// drives it from the command line: stills from a spots file, or a filmed flight.

/** @returns {boolean} */
export function cinemaOn() {
  try { return new URLSearchParams(globalThis.location?.search ?? '').has('cinema'); } catch { return false; }
}

// The flags cinema stands on, added to the address before anything reads it (many modules read location.search
// themselves, so the address is the one place to set them).
export const CINEMA_FLAGS = Object.freeze({ shot: '', class: '1', novideo: '', nofoes: '1' });

/** @param {Window | undefined} win */
export function applyCinemaFlags(win = globalThis.window) {
  if (!win?.location || !cinemaOn()) return false;
  const params = new URLSearchParams(win.location.search);
  let changed = false;
  for (const [k, v] of Object.entries(CINEMA_FLAGS)) if (!params.has(k)) { params.set(k, v); changed = true; }
  if (changed) win.history.replaceState(null, '', `${win.location.pathname}?${params.toString().replace(/=(&|$)/g, '$1')}${win.location.hash}`);
  return true;
}

const CINEMA_CSS = 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}html,body{cursor:none!important}';

let cinemaSheet = null;
/** Hides the page but its canvas: a constructed sheet adopted by the document, once. @param {Document | undefined} doc */
export function hideCinemaPage(doc = globalThis.document) {
  if (!doc || !cinemaOn() || cinemaSheet) return;
  cinemaSheet = new (doc.defaultView ?? globalThis).CSSStyleSheet();
  cinemaSheet.replaceSync(CINEMA_CSS);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, cinemaSheet];
}

/**
 * A key: [seconds, x, y, z, yaw, pitch]. Positions and angles run through a Catmull-Rom curve, so the camera eases
 * through each key without stopping; yaw is unwrapped so it never spins the long way round.
 * @param {number[][]} keys @param {number} t
 */
export function cinemaPoseAt(keys, t) {
  if (!keys.length) return null;
  const K = unwrapYaw(keys);
  if (t <= K[0][0]) return K[0].slice(1);
  const last = K.length - 1;
  if (t >= K[last][0]) return K[last].slice(1);
  let i = 0;
  while (i < last - 1 && t > K[i + 1][0]) i++;
  const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(last, i + 2)];
  const h = p2[0] - p1[0], s = (t - p1[0]) / h;
  const out = [];
  for (let j = 1; j < 6; j++) {
    const m1 = ((p2[j] - p0[j]) / Math.max(1e-6, p2[0] - p0[0])) * h, m2 = ((p3[j] - p1[j]) / Math.max(1e-6, p3[0] - p1[0])) * h;
    const s2 = s * s, s3 = s2 * s;
    out.push((2 * s3 - 3 * s2 + 1) * p1[j] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[j] + (s3 - s2) * m2);
  }
  return out;
}

/** @param {number[][]} keys */
function unwrapYaw(keys) {
  const out = keys.map((k) => k.slice());
  for (let i = 1; i < out.length; i++) {
    while (out[i][4] - out[i - 1][4] > Math.PI) out[i][4] -= Math.PI * 2;
    while (out[i][4] - out[i - 1][4] < -Math.PI) out[i][4] += Math.PI * 2;
  }
  return out;
}

/**
 * Installs window.__cinema once the world's shot hooks exist.
 * @param {Window & typeof globalThis & Record<string, any>} win
 */
export function installCinemaCamera(win = /** @type {any} */ (globalThis.window)) {
  if (!win || !cinemaOn() || win.__cinema) return;
  let flight = 0;
  // The keys are flown blind, so outdoors a floor keeps the camera `clear` metres over the ground under it and over the
  // ground a second ahead on its path: it rises early and fast, and settles back slowly, so a hill lifts the shot
  // instead of swallowing it. Indoors (and over deep water, where __heightAt is -Infinity) there is no floor.
  const CLEAR = 3;
  let floorY = -Infinity, floorAt = 0;
  const floorFor = (x, z, ax, az) => {
    if (win.__mode?.() === 'interior' || !win.__heightAt) return -Infinity;
    const g = Math.max(win.__heightAt(x, z), win.__heightAt(ax, az));
    return Number.isFinite(g) ? g + CLEAR : -Infinity;
  };
  const lift = (p, ahead) => {
    const now = performance.now(), dt = Math.min(0.1, (now - floorAt) / 1000); floorAt = now;
    const want = floorFor(p[0], p[2], ahead[0], ahead[2]);
    if (!Number.isFinite(want)) floorY = -Infinity;
    else if (!Number.isFinite(floorY) || want > floorY) floorY = Number.isFinite(floorY) ? floorY + (want - floorY) * Math.min(1, dt * 6) : want;
    else floorY += (want - floorY) * Math.min(1, dt * 0.8);
    // Never below the ground itself, whatever the smoothing.
    const hard = want - CLEAR + 0.8;
    return Math.max(p[1], floorY, Number.isFinite(hard) ? hard : -Infinity);
  };
  win.__cinema = {
    poseAt: cinemaPoseAt,
    /** Flies the keys in real time; resolves when the last key is reached. @param {number[][]} keys */
    play(keys, { speed = 1, floor = true } = {}) {
      const id = ++flight;
      return new Promise((resolve) => {
        const t0 = performance.now(), end = keys[keys.length - 1][0];
        floorY = -Infinity; floorAt = t0; win.__cinemaLow = null;
        const step = () => {
          if (id !== flight) return resolve(false);
          const t = ((performance.now() - t0) / 1000) * speed;
          const p = cinemaPoseAt(keys, Math.min(t, end));
          if (p) {
            const a = cinemaPoseAt(keys, Math.min(t + speed, end)) ?? p;
            const y = floor ? lift(p, a) : p[1];
            win.__pose(p[0], y, p[2], p[3], p[4]); win.__look(p[3], p[4]);
            // The flight's lowest clearance over the ground, for the tool's log.
            const g = win.__cinema.groundAt(p[0], p[2]), c = win.__camPos?.()[1] ?? y;
            if (Number.isFinite(g) && !(win.__cinemaLow?.gap <= c - g)) win.__cinemaLow = { gap: +(c - g).toFixed(1), t: +t.toFixed(2), at: [p[0], c, p[2]].map((v) => +v.toFixed(1)) };
          }
          if (t >= end) return resolve(true);
          win.requestAnimationFrame(step);
        };
        step();
      });
    },
    stop() { flight++; },
    /** The highest surface under (x, z): terrain, the ground as drawn, and whatever a ray down from far above hits. */
    groundAt(x, z) {
      let g = -Infinity;
      const h = win.__heightAt?.(x, z), d = win.__groundDrawnAt?.(x, z);
      if (Number.isFinite(h)) g = Math.max(g, h);
      if (Number.isFinite(d)) g = Math.max(g, d);
      const top = (Number.isFinite(g) ? g : 0) + 600, hit = win.__rayDist?.([x, top, z], [0, -1, 0], 1500);
      if (Number.isFinite(hit)) g = Math.max(g, top - hit);
      return g;
    },
    /**
     * Plans a flight over the ground before it is filmed, once the land along it has streamed in. Samples the keys every
     * `step` seconds; at each sample takes the highest surface in a disc of `radius` metres round the camera. With
     * `agl`, a key's y is metres above that ground, else an absolute height. Every sample is held `clear` metres over its
     * ground, the curve is widened over `hold` seconds either way so it rises before a hill rather than on it, and then
     * smoothed. Returns dense keys [t, x, y, z, yaw, pitch] and the lowest clearance left, so a shot that cannot clear
     * (a sample with no ground under it reads as clear) is known before it is filmed.
     * @param {number[][]} keys
     */
    survey(keys, { agl = false, clear = 3, radius = 5, step = 0.1, hold = 0.8 } = {}) {
      const end = keys[keys.length - 1][0], n = Math.max(2, Math.ceil(end / step) + 1);
      const ring = [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius], [radius * 0.7, radius * 0.7], [-radius * 0.7, radius * 0.7], [radius * 0.7, -radius * 0.7], [-radius * 0.7, -radius * 0.7]];
      const P = [], G = [];
      for (let i = 0; i < n; i++) {
        const t = Math.min(end, i * step), p = /** @type {number[]} */ (cinemaPoseAt(keys, t));
        let g = -Infinity;
        for (const [dx, dz] of ring) g = Math.max(g, this.groundAt(p[0] + dx, p[2] + dz));
        P.push([t, ...p]); G.push(g);
      }
      // A sample with no ground under it (deep water, unstreamed) borrows its neighbours' so agl stays sensible.
      let lastG = G.find(Number.isFinite) ?? 0;
      const Gf = G.map((g) => (Number.isFinite(g) ? (lastG = g) : lastG));
      const want = P.map((p, i) => (agl ? Gf[i] + p[2] : p[2]));
      const need = Gf.map((g) => g + clear);
      const w = Math.max(1, Math.round(hold / step));
      const wide = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - w), i + w + 1)));
      let y = want.map((v, i) => Math.max(v, wide[i]));
      for (let pass = 0; pass < 3; pass++) y = y.map((_, i) => { const a = y.slice(Math.max(0, i - w), i + w + 1); return a.reduce((s2, v) => s2 + v, 0) / a.length; });
      y = y.map((v, i) => Math.max(v, need[i]));
      const out = P.map((p, i) => [p[0], p[1], y[i], p[3], p[4], p[5]]);
      const low = Math.min(...y.map((v, i) => v - (Number.isFinite(G[i]) ? G[i] : -Infinity)));
      return { keys: out, low: +low.toFixed(2), blind: G.filter((g) => !Number.isFinite(g)).length };
    },
    /**
     * Trails a townsperson (an entry of window.__people, by pixel and index) for `seconds`: `dist` metres behind,
     * `height` up, looking `ahead` metres past them. The heading follows their walk, smoothed over about a second.
     * @param {{ pixel: string, i: number, seconds?: number, dist?: number, height?: number, ahead?: number, side?: number }} o
     */
    follow({ pixel, i, seconds = 8, dist = 5, height = 2.6, ahead = 6, side = 0 }) {
      const id = ++flight;
      const find = () => JSON.parse(win.__people()).find((q) => q.pixel === pixel && q.i === i)?.pos ?? null;
      return new Promise((resolve) => {
        const t0 = performance.now();
        let last = find(), hx = 0, hz = 0, prev = t0;
        floorY = -Infinity; floorAt = t0;
        if (!last) return resolve(false);
        const step = () => {
          if (id !== flight) return resolve(false);
          const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000); prev = now;
          const p = find() ?? last;
          const vx = p[0] - last[0], vz = p[2] - last[2], v = Math.hypot(vx, vz);
          if (v > 1e-4) { const k = Math.min(1, dt * 1.2); hx += (vx / v - hx) * k; hz += (vz / v - hz) * k; }
          if (hx === 0 && hz === 0) hz = 1;
          const hl = Math.hypot(hx, hz) || 1, fx = hx / hl, fz = hz / hl;
          const eye = [p[0] - fx * dist + fz * side, p[1] + height, p[2] - fz * dist - fx * side];
          eye[1] = Math.max(eye[1], lift(eye, eye) - CLEAR + 1.2);   // trailing close behind a walker, a lower floor
          const aim = [p[0] + fx * ahead, p[1] + 1.4, p[2] + fz * ahead];
          const yaw = Math.atan2(aim[0] - eye[0], aim[2] - eye[2]), pitch = Math.atan2(aim[1] - eye[1], Math.hypot(aim[0] - eye[0], aim[2] - eye[2]));
          win.__pose(eye[0], eye[1], eye[2], yaw, pitch); win.__look(yaw, pitch);
          last = p;
          if ((now - t0) / 1000 >= seconds) return resolve(true);
          win.requestAnimationFrame(step);
        };
        step();
      });
    },
    /** Puts the camera on one key's pose. @param {number[]} k [x, y, z, yaw, pitch] */
    pose(k) { win.__pose(k[0], k[1], k[2], k[3], k[4]); win.__look(k[3], k[4]); },
    /**
     * Records the game canvas while `keys` fly (or, given { follow }, while a townsperson is trailed); resolves with a
     * base64 WebM.
     * @param {number[][] | { follow: any }} plan @param {{ fps?: number, bitrate?: number, floor?: boolean }} [o]
     */
    async record(plan, { fps = 60, bitrate = 40e6, floor = true } = {}) {
      const canvas = /** @type {HTMLCanvasElement} */ (win.document.querySelector('canvas'));
      const stream = canvas.captureStream(fps);
      const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => win.MediaRecorder.isTypeSupported(m));
      const rec = new win.MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate });
      /** @type {Blob[]} */
      const parts = [];
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      const stopped = new Promise((r) => { rec.onstop = r; });
      rec.start(1000);
      await (Array.isArray(plan) ? this.play(plan, { floor }) : this.follow(plan.follow));
      rec.stop();
      await stopped;
      stream.getTracks().forEach((tr) => tr.stop());
      const bytes = new Uint8Array(await new Blob(parts, { type }).arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return win.btoa(bin);
    },
  };
}
