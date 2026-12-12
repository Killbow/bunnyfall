// @ts-check
// Snow on the ground about the player: snowpack.js lines are read into a window of snowlines for the terrain
// shader, builds, the reskin sweep, and the feet. Off the snow lane every answer is the classic season.
// One clock, `now`: frames, build waits, and the feet all read the snow at the same minute.
import { SnowpackLattice, snowlineOf, coverAtHeight, latticeKey, yearOriginOf, SNOWPACK } from './snowpack.js';
import { SEA_LEVEL_M } from './airTemperature.js';
import { TERRAIN_SIZE as PIXEL_M } from '../world/terrainSampler.js';
import { getTerrainGroundArchive, groundIsSnowy, SEASON } from '../world/climateSwaps.js';
import { ecoOrigin } from '../world/ecotone.js';
import { snowCoverAt, SNOW_TILE_ROW0 } from '../render/snowCoverGlsl.js';
import { snowpackStore } from './snowpackStore.js';
import { surfaceNormalAt, surfaceNormalFromSamples } from '../world/terrainSurface.js';
import { riversOnField, waterNear } from '../world/riverField.js';

const _ny = [0, 0, 0];
// WILD LANDS: the ground normal's y under a point, for the snow a rock face sheds; 1 (keeps every flake) where the
// piece wears no rock paint, as the terrain programs' uRockOn.
const shedNy = (p, lx, lz) => {
  if (!p?.rock) return 1;
  const s = p._stride ?? 1;
  if (p.groundNormals && s === 1) return surfaceNormalAt(p.groundNormals, lx, lz, _ny)[1];
  return p.samples ? surfaceNormalFromSamples(p.samples, lx, lz, s, _ny)[1] : 1;
};

export const SNOW_COVER = Object.freeze({
  spacing: 2,
  radius: 5,
  budgetMs: 3,
  arriveMs: 40,
  nowMinutes: 5,
  ease: 0.6,
  winter: 0.5,
  frameMs: 12,
  saveMs: 60000,
});
export const twinKey = (summer) => `twin:${summer}`;
export function flatDraw(px, py, x, z) {
  let h = (Math.imul(px, 0x27d4eb2d) ^ Math.imul(py, 0x165667b1) ^ Math.imul(Math.round(x * 8), 0x9e3779b1) ^ Math.imul(Math.round(z * 8), 0x85ebca6b)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
  return 0.15 + 0.7 * ((h >>> 8) / 16777216);
}
export function twinLayers(summer, winter) {
  const w = Math.max(summer[0].width, winter[0].width), h = Math.max(summer[0].height, winter[0].height);
  const fit = (l) => {
    if (l.width === w && l.height === h) return l;
    const colors = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const sy = Math.floor((y * l.height) / h);
      for (let x = 0; x < w; x++) {
        const sx = Math.floor((x * l.width) / w), o = (y * w + x) * 4, i = (sy * l.width + sx) * 4;
        colors[o] = l.colors[i]; colors[o + 1] = l.colors[i + 1]; colors[o + 2] = l.colors[i + 2]; colors[o + 3] = l.colors[i + 3];
      }
    }
    return { width: w, height: h, colors };
  };
  return [...summer.map(fit), ...winter.map(fit)];
}

/**
 * @param {{ renderer: any, climateAt: (px: number, py: number) => number, mapHeight: number, stateOf: () => any,
 * builtOf: () => Map<string, any>, owns: () => boolean,
 * markReskin: (key: string) => void, markRebuild: (key: string) => void, now: () => number, place?: () => { px: number, py: number }, arriving?: () => boolean,
 * clock?: () => number, store?: { load(): Promise<any[]>, save(records: any[], keepEarlier?: boolean): Promise<any> } | null }} deps
 */
export function createSnowCoverHost({ renderer, climateAt, mapHeight, stateOf, builtOf, owns, markReskin, markRebuild, now, place = null, arriving = null, clock = () => performance.now(), store = snowpackStore() }) {
  const lattice = new SnowpackLattice({ climateAt, spacing: SNOW_COVER.spacing });
  const seeded = store ? store.load().then((records) => lattice.seed(records), () => {}) : null;
  let savedAt = -Infinity, savedWindow = '', settledOnce = false;
  const windowName = () => `${centre?.[0]},${centre?.[1]},${window[0]?.origin}`;
  const saveWindow = (keepEarlier) => {
    savedAt = clock(); savedWindow = windowName();
    if (store) store.save(lattice.records(window), keepEarlier).catch(() => {});
  };
  const S = SNOW_COVER.spacing, R = SNOW_COVER.radius, SIDE = 2 * R + 1, STEP = SNOWPACK.stepMinutes;
  let lines = new Map();
  let window = [], centre = null, ready = false, nowRead = null, buildAt = null, gen = 0, buildGen = 0, sweptGen = -1, winT = -Infinity;
  let on = null;
  const lane = () => (on ?? !!owns());
  const turned = new WeakSet();
  const _pack = new Float32Array(SNOWPACK.levels.count), _line = [0, 0, 0];
  const tex = new Float32Array(SIDE * SIDE * 4);
  const out = { lines: tex, side: SIDE, origin: [0, 0], anchor: [0, 0], spacing: S * 128, altitude: 0, gen: 0 };
  const _t = [0, 0, 0];
  let texGen = -1, texI = NaN, texJ = NaN;

  const windowAbout = (px, py, t) => {
    const [ci, cj] = lattice.indexOf(px, py);
    const moved = !centre || centre[0] !== ci || centre[1] !== cj;
    if (moved) {
      centre = [ci, cj];
      const keep = new Map();
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const k = latticeKey(ci + i, cj + j), l = lines.get(k); if (l) keep.set(k, l); }
      lines = keep;
      nowRead = null; buildAt = null; ready = false;
    }
    // Read the points again when time went backward or crossed into another snow year.
    if (!moved && window.length && t >= winT && yearOriginOf(t) === window[0].origin) { winT = t; return; }
    winT = t;
    window.length = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) window.push(lattice.point(ci + i, cj + j, t));
  };
  const readNow = (pt, t) => {
    const k = latticeKey(pt.i, pt.j);
    let l = lines.get(k);
    if (!l) lines.set(k, (l = { target: new Float32Array(3), shown: null, build: new Float32Array(3) }));
    snowlineOf(lattice.packNow(pt, t, _pack), _line, pt.n);
    l.target[0] = _line[0]; l.target[1] = _line[1]; l.target[2] = _line[2];
    snowlineOf(t >= pt.step ? pt.swe : pt.prev, _line, pt.n);
    l.build[0] = _line[0]; l.build[1] = _line[1]; l.build[2] = _line[2];
    // A line read for the first time joins the drawn texture now, not on the next change.
    if (!l.shown) { l.shown = Float32Array.from(l.target); gen++; }
  };
  let spendFrom = -Infinity, spent = 0;
  const budgetFor = (ms) => {
    const w = clock();
    if (w - spendFrom >= SNOW_COVER.frameMs) { spendFrom = w; spent = 0; }
    return Math.max(0, ms - spent);
  };
  function at(px, py, t, budgetMs, force) {
    windowAbout(px, py, t);
    if (force) ready = lattice.advance(window, t, budgetMs, clock);
    else {
      const w0 = clock();
      ready = lattice.advance(window, t, budgetFor(budgetMs), clock);
      spent += clock() - w0;
    }
    if (!ready) return false;
    if (nowRead === null || t < nowRead || t - nowRead >= (force ? 1e-9 : SNOW_COVER.nowMinutes)) {
      nowRead = t;
      for (const pt of window) readNow(pt, t);
      const b = Math.floor(t / STEP) * STEP;
      if (b !== buildAt) { buildAt = b; buildGen++; }
    }
    return !force || nowRead === t;
  }
  // A pixel's build reads the lines of the points over it (lineAt), and one more below for a piece just past its edge.
  // Those points are only read here, never stepped, so they read as the whole window's catch-up would read them.
  const pixelReady = (px, py, t) => {
    const target = Math.ceil(t / STEP) * STEP, origin = yearOriginOf(t);
    const i0 = Math.floor(px / S) - 1, i1 = Math.floor((px + 1) / S) + 1, j0 = Math.floor(py / S) - 1, j1 = Math.floor((py + 1) / S) + 1;
    if (!centre || i0 < centre[0] - R || i1 > centre[0] + R || j0 < centre[1] - R || j1 > centre[1] + R) return false;
    const pts = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const pt = lattice.points.get(latticeKey(i, j));
      if (!pt || pt.spin || pt.origin !== origin || pt.step !== target) return false;
      pts.push(pt);
    }
    for (const pt of pts) readNow(pt, t);
    return true;
  };
  const lineOf = (i, j, which) => lines.get(latticeKey(i, j))?.[which] ?? BARE_LINE;
  function lineAt(x, z, out = [0, 0, 0], which = 'shown') {
    const fi = x / PIXEL_M / S, fj = (mapHeight - z / PIXEL_M) / S;
    const i0 = Math.floor(fi), j0 = Math.floor(fj), u = fi - i0, v = fj - j0;
    const a = lineOf(i0, j0, which), b = lineOf(i0 + 1, j0, which), c = lineOf(i0, j0 + 1, which), d = lineOf(i0 + 1, j0 + 1, which);
    for (let k = 0; k < 3; k++) out[k] = (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
    return out;
  }
  const _l = [0, 0, 0];
  const fieldOf = (px, py, lx, lz) => [px * PIXEL_M + lx, (mapHeight - 1 - py) * PIXEL_M + lz];
  const coverAt = (x, z, altitude, which = 'shown') => (lane() ? coverAtHeight(lineAt(x, z, _l, which), altitude) : 0);
  // `ny` (the ground normal's y) sheds a face's snow as the terrain programs do with rock paint on; callers that do not
  // know it pass nothing and read the flat cover.
  const drawnCover = (px, py, lx, lz, altitude, ny = 1) => {
    if (riversOnField() && waterNear(px * 128 + lx / 6.4, (500 - py) * 128 + lz / 6.4, 0.45)) return 0;
    const [x, z] = fieldOf(px, py, lx, lz), [ox, oz] = ecoOrigin(px, py);
    return snowCoverAt(coverAtHeight(lineAt(x, z, _l), altitude), lx, lz, ox, oz, ny);
  };
  const seasonFor = (px, py, altitude) => {
    const [x, z] = fieldOf(px, py, PIXEL_M / 2, PIXEL_M / 2);
    return coverAt(x, z, altitude, 'build') >= SNOW_COVER.winter ? SEASON.Winter : SEASON.Summer;
  };
  const flatFor = (px, py, lx, lz, altitude, draw) => {
    const [x, z] = fieldOf(px, py, lx, lz);
    return coverAt(x, z, altitude, 'build') >= draw ? SEASON.Winter : SEASON.Summer;
  };
  let sweepKeys = null, sweepAt = 0, sweepFlat = 0, sweepSnow = null;
  const SWEEP_FLATS_A_READ = 64;
  const beginSweep = () => {
    const state = stateOf(), cx = state.current?.x ?? 0, cy = state.current?.y ?? 0;
    const order = [];
    for (const [key, p] of builtOf()) if (p._snow) order.push([Math.hypot(p.px - cx, p.py - cy), key]);
    order.sort((a, b) => a[0] - b[0]);
    sweepKeys = order.map(([, key]) => key); sweepAt = 0; sweepFlat = 0; sweepSnow = null;
  };
  const sweepUntil = (deadline) => {
    const found = [];
    while (sweepKeys && sweepAt < sweepKeys.length) {
      const key = sweepKeys[sweepAt], s = builtOf().get(key)?._snow;
      if (s !== sweepSnow) { sweepSnow = s; sweepFlat = 0; }
      let turnedNow = false;
      if (s) {
        if (sweepFlat === 0 && s.pixel) turnedNow = seasonFor(s.px, s.py, s.pixel.altitude) !== s.pixel.season;
        for (let i = sweepFlat; !turnedNow && i < s.flats.length; i += 5) {
          turnedNow = (flatFor(s.px, s.py, s.flats[i], s.flats[i + 1], s.flats[i + 2], s.flats[i + 3]) === SEASON.Winter ? 1 : 0) !== s.flats[i + 4];
          // A pixel interrupted at the deadline resumes on the next call at sweepFlat.
          if (!turnedNow && (i / 5) % SWEEP_FLATS_A_READ === SWEEP_FLATS_A_READ - 1 && i + 5 < s.flats.length && clock() >= deadline) { sweepFlat = i + 5; return found; }
        }
      }
      sweepAt++; sweepFlat = 0; sweepSnow = null;
      if (turnedNow) { markReskin(key); found.push(key); }
      if (clock() >= deadline) break;
    }
    if (sweepKeys && sweepAt >= sweepKeys.length) sweepKeys = null;
    return found;
  };

  return {
    get on() { return lane(); },
    get ready() { return ready; },
    tick({ px, py, dt = 0, arriving = false }) {
      on = !!owns();
      const t = now();
      if (on && Number.isFinite(t)) at(px, py, t, arriving ? SNOW_COVER.arriveMs : SNOW_COVER.budgetMs, false);
      // A turn onto the lane rebuilds only once the window is ready; until then pixels keep their built season.
      if (!on || ready) for (const [key, p] of builtOf()) if (p._snow !== undefined && (p._snow !== null) !== on && !turned.has(p)) { turned.add(p); markRebuild(key); }
      if (!on || !Number.isFinite(t)) return;
      const k = Math.min(1, dt / SNOW_COVER.ease);
      let moved = false;
      for (const l of lines.values()) {
        if (!l.shown) continue;
        for (let q = 0; q < 3; q++) {
          const d = l.target[q] - l.shown[q];
          if (Math.abs(d) < 0.5) { if (d) { l.shown[q] = l.target[q]; moved = true; } continue; }
          l.shown[q] += d * k; moved = true;
        }
      }
      if (moved) gen++;
      if (ready && buildGen !== sweptGen) { sweptGen = buildGen; beginSweep(); }
      if (ready && clock() - savedAt >= SNOW_COVER.saveMs && windowName() !== savedWindow) saveWindow(true);
      if (ready && sweepKeys) {
        const w0 = clock();
        sweepUntil(w0 + budgetFor(arriving ? SNOW_COVER.arriveMs : SNOW_COVER.budgetMs));
        spent += clock() - w0;
      }
    },
    /** @param {any} breather @param {?number} [bx] @param {?number} [by] the pixel being built, if any */
    async settle(breather, bx = null, by = null) {
      if (!lane() || !place) return;
      const { px, py } = place();
      if (!Number.isFinite(now())) return;
      if (seeded) await seeded;
      // A build waits for the whole window only when its own points are not stepped to the minute yet.
      if (settledOnce && bx !== null && by !== null && pixelReady(bx, by, now())) return;
      // While the world is still loading (arriving), the snow takes the arrival budget, as the frame tick does.
      // Each pass reads the clock minute fresh: a minute held across the snow-year turn asks another lattice.
      while (!at(px, py, now(), arriving?.() ? Math.max(SNOW_COVER.arriveMs, breather.left()) : breather.left(), true)) await breather.breathe();
      // Overwrite the saved window at boot: every later save this session is newer.
      if (!settledOnce) saveWindow(false);
      settledOnce = true;
    },
    lineAt,
    coverAt,
    frame() {
      // The shown lines draw while the window catches up after a move; a point not read yet is bare ground.
      if (!lane() || !centre || !lines.size) return null;
      const i0 = centre[0] - R, j0 = centre[1] - R;
      if (texGen !== gen || texI !== i0 || texJ !== j0) {
        for (let j = 0; j < SIDE; j++) {
          for (let i = 0; i < SIDE; i++) {
            const l = lineOf(i0 + i, j0 + j, 'shown'), o = (j * SIDE + i) * 4;
            tex[o] = l[0]; tex[o + 1] = l[1]; tex[o + 2] = l[2]; tex[o + 3] = 0;
          }
        }
        texGen = gen; texI = i0; texJ = j0; out.gen++;
      }
      out.origin[0] = i0 * S * 128; out.origin[1] = (SNOW_TILE_ROW0 + 1 - j0 * S) * 128;
      const state = stateOf(), tr = state.pixelTranslation(i0 * S, j0 * S, _t);
      out.anchor[0] = tr[0]; out.anchor[1] = tr[2] + PIXEL_M;
      out.altitude = -(state.compensation[1] + SEA_LEVEL_M);
      return out;
    },
    drawOf(p) {
      if (!lane() || !p) return null;
      return (p._snowTile ??= Int32Array.from(ecoOrigin(p.px, p.py)));
    },
    arrayOf(a) {
      if (a == null) return null;
      return (lane() ? renderer.tileArrays.get(twinKey(a)) : null) ?? renderer.tileArrays.get(a) ?? null;
    },
    groundArchive(climate, season) { return getTerrainGroundArchive(climate, lane() ? SEASON.Summer : season); },
    winterOf(climate) {
      return lane() && groundIsSnowy(climate, SEASON.Winter) ? getTerrainGroundArchive(climate, SEASON.Winter) : null;
    },
    recorder(px, py) {
      const flats = [], laneOn = lane();
      let pixel = null;
      return {
        pixel(altitude, season) {
          if (!laneOn) return season;
          pixel = { altitude, season: seasonFor(px, py, altitude) };
          return pixel.season;
        },
        flat(lx, lz, altitude, season) {
          if (!laneOn) return season;
          const draw = flatDraw(px, py, lx, lz), s = flatFor(px, py, lx, lz, altitude, draw);
          flats.push(lx, lz, altitude, draw, s === SEASON.Winter ? 1 : 0);
          return s;
        },
        done(usesSeason) {
          return laneOn ? { px, py, pixel: usesSeason ? pixel : null, flats: Float32Array.from(flats) } : null;
        },
      };
    },
    sweep() {
      if (!lane()) return [];
      beginSweep();
      return sweepUntil(Infinity);
    },
    get sweeping() { return sweepKeys !== null; },
    buries(p, lx, lz, y) {
      if (!lane()) return false;
      const c = drawnCover(p.px, p.py, lx, lz, y - stateOf().compensation[1] - SEA_LEVEL_M, shedNy(p, lx, lz));
      return c > 0 && c >= flatDraw(p.px, p.py, lx, lz);
    },
    winterAt(pos, fallback) {
      if (!lane() || !pos) return fallback;
      const state = stateOf(), c = state.compensation;
      const px = state.mapOrigin.x + Math.floor((pos[0] - c[0]) / PIXEL_M), py = state.mapOrigin.y - Math.floor((pos[2] - c[2]) / PIXEL_M);
      const t = now();
      if (Number.isFinite(t) && nowRead !== t) at(px, py, t, SNOW_COVER.budgetMs, false);
      const tr = state.pixelTranslation(px, py, [0, 0, 0]);
      const lx = pos[0] - tr[0], lz = pos[2] - tr[2];
      return drawnCover(px, py, lx, lz, pos[1] - c[1] - SEA_LEVEL_M, shedNy(builtOf().get(`${px},${py}`), lx, lz)) >= 0.5;
    },
    winterNear(fallback) {
      if (!lane()) return fallback;
      const t = now();
      if (place && Number.isFinite(t) && nowRead !== t) { const { px, py } = place(); at(px, py, t, SNOW_COVER.budgetMs, false); }
      if (!centre || !lines.size) return fallback;
      for (const pt of window) {
        const l = lines.get(latticeKey(pt.i, pt.j))?.shown;
        if (l && l[0] - 0.25 * Math.max(1, l[1] - l[0]) < pt.ceil) return true;
      }
      return false;
    },
    footSeason(pos, season) {
      if (!lane()) return season;
      return this.winterAt(pos, season === SEASON.Winter) ? SEASON.Winter : season === SEASON.Winter ? SEASON.Summer : season;
    },
    get _lattice() { return lattice; },
    get _window() { return window; },
    get _lines() { return lines; },
  };
}
const BARE_LINE = Object.freeze([SNOWPACK.levels.from + SNOWPACK.levels.step * SNOWPACK.levels.count, SNOWPACK.levels.from + SNOWPACK.levels.step * SNOWPACK.levels.count, SNOWPACK.levels.from + SNOWPACK.levels.step * SNOWPACK.levels.count]);
