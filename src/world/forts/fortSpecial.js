// BUNNYFALL: Forts of Daggerfall, the port of FortSpecial.cs (the special forts: Fort Bodius's bridge, buildings, cages
// and keep, the Mages Guild's round donjon, Civita's bell tower and mesa bridge). Mixed into FortLevel (fortLevel.js).
// People, loot, thrones, treasure piles, banners and Dungeon Systems pieces go to hooks.spots for later phases.
import { FortKit, add, sub, scl, norm, flat, len, yawQ, lookRotation, qrot, qmul, UP } from './fortKit.js';
import { NetRandom } from '../../formats/netRuntime.js';
import { rimNoise } from './fortPlacing.js';
import { modelBounds as roomModelBounds } from './fortRooms.js';

const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);   // fortLevel.js keepLevel
const HALL_KIND = 700;   // fortLevel.js HALL_KIND
const SPIRAL_TURN_HEIGHT = 4.4, HOLLOW_WALL = 0.8, SPIRAL_WIDTH = 1.3;   // FortHollowTower.cs
export const TABLE_HEIGHT = 0.82;   // FortRooms.cs
export const YARD_CAGE_HEIGHT = 3.3;
// Civita's mesa (FortSpecial.cs): the valley carved 36 m down round the town, over a 45 m slope, a 50 m floor and a 90 m ramp.
export const MESA_DROP = 36, CLIFF_BAND = 45, VALLEY_WIDTH = 50, RAMP_WIDTH = 90;
const smoothStep = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * How far the mesa carve lowers the ground at a point (FortSpecial.cs CarveMesa), in metres, from the fort's centre.
 * @param {number} dx @param {number} dz offsets from the fort's centre @param {number} radius the mesa radius
 */
export function mesaCarve(dx, dz, radius) {
  const dist = Math.hypot(dx, dz) - radius - rimNoise(Math.atan2(dz, dx));
  let drop = 0;
  if (dist > 0 && dist < CLIFF_BAND) { const t = dist / CLIFF_BAND; drop = t * t * t * (t * (6 * t - 15) + 10); }
  else if (dist >= CLIFF_BAND && dist < CLIFF_BAND + VALLEY_WIDTH) drop = 1;
  else if (dist >= CLIFF_BAND + VALLEY_WIDTH && dist < CLIFF_BAND + VALLEY_WIDTH + RAMP_WIDTH) drop = 1 - smoothStep(0, 1, (dist - CLIFF_BAND - VALLEY_WIDTH) / RAMP_WIDTH);
  return drop * MESA_DROP;
}

// --- Shared helpers for the special-fort modules -------------------------------------------------------------------
/** .NET's System.Random(seed), as the C# seeded it (exact sequence). */
export const netRng = (seed) => new NetRandom(seed | 0);
/** rng.Next() / rng.Next(n) for a NetRandom, fortPlacing.js netRandom ({ Next, NextDouble }) or a () => number. */
export function rNext(rng, n) {
  if (n === undefined) return typeof rng._internalSample === 'function' ? rng._internalSample() : Math.floor(rDouble(rng) * 2147483647);
  return typeof rng.Next === 'function' ? rng.Next(n) : Math.trunc(rDouble(rng) * n);
}
export const rDouble = (rng) => (typeof rng === 'function' ? rng() : typeof rng.NextDouble === 'function' ? rng.NextDouble() : rng.nextDouble());
/** A method another part owns (camelCase, else the C# PascalCase name); undefined when no part has it yet. */
export function part(level, name, ...args) {
  const f = level[name] ?? level[name[0].toUpperCase() + name.slice(1)];
  return typeof f === 'function' ? f.apply(level, args) : undefined;
}
/** Unity's Mathf.Sign (0 counts as positive). */
export const sign = (v) => (v >= 0 ? 1 : -1);
/** Bounds [minX, minY, minZ, maxX, maxY, maxZ] of a hand-made mesh. */
export function meshBounds(m) {
  const o = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.p.length; i += 3) for (let a = 0; a < 3; a++) { const v = m.p[i + a]; if (v < o[a]) o[a] = v; if (v > o[3 + a]) o[3 + a] = v; }
  return o;
}
/** Approximate bounds of a placed flat (about 1 m across, 1.8 m tall) or model (its width, cubed). */
export const flatBounds = (f) => [f.at[0] - 0.5, f.at[1], f.at[2] - 0.5, f.at[0] + 0.5, f.at[1] + 1.8, f.at[2] + 0.5];
export const modelBounds = (m) => [m.at[0] - m.width / 2, m.at[1], m.at[2] - m.width / 2, m.at[0] + m.width / 2, m.at[1] + m.width * 0.6, m.at[2] + m.width / 2];
const intersects = (a, b) => a[0] < b[3] && a[3] > b[0] && a[1] < b[4] && a[4] > b[1] && a[2] < b[5] && a[5] > b[2];
const sqrDistance = (r, p) => { let s = 0; for (let a = 0; a < 3; a++) { const d = p[a] < r[a] ? r[a] - p[a] : p[a] > r[3 + a] ? p[a] - r[3 + a] : 0; s += d * d; } return s; };

export const specialParts = {
  /** The C#'s BuildSpecial (run once, after the yard; fortLevel.js build). */
  buildSpecial() {
    const P = this.Plan;
    if (P.Special === 'Bodius') { this.bodiusBridge(); this.bodiusBuildings(); this.bodiusCages(); part(this, 'bodiusPalisade'); part(this, 'buildWatergate'); }
    if (P.Special === 'Civita') { this.buildCivita(); this.civitaMesa(); }
    if (P.Special === 'Divia') this.buildDivia();
    if (P.Special === 'Rosencourt') this.buildRosencourt();
    part(this, 'buildScenario');   // FortHammerfell2.cs; it runs buildBatch200 (fortBatch200.js)
    this.buildRmbDecor();   // FortRmb.cs: only its timber moat bridge (the RMB Resource Pack is not bundled)
  },

  mainGate() { const P = this.Plan; return P.Buildings.find((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === P.MainGateStep); },
  /** Bounds of everything drawn or solid so far (the C#'s renderers and colliders). */
  builtBounds() {
    const k = this.kit, out = [];
    for (const b of k.boxes) if (b.seen || b.solid) out.push(k.bounds(b));
    for (const m of k.meshes) out.push(meshBounds(m));
    for (const f of k.flats) out.push(flatBounds(f));
    for (const m of k.models) out.push(modelBounds(m));
    return out;
  },
  // --- Bodius --------------------------------------------------------------------------------------------------------
  bodiusBridge() { this.timberBridge('Bodius bridge', true); },
  /** A timber bridge on the dry causeway from the gate across the moat, with a stone island half way (as at Bodiam). */
  timberBridge(label, island) {
    const gate = this.mainGate(), S = this.S, c = this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
    const dir = norm(flat(sub(this.Arrival, this.Courtyard)));
    const alongX = Math.abs(dir[0]) > 0.5, half = ((alongX ? gate.Width : gate.Depth) * S) / 2;
    const mouth = add(c, scl(dir, half));
    const length = (alongX ? this.HalfX - Math.abs(mouth[0]) : this.HalfZ - Math.abs(mouth[2])) + 2;
    this.Bridge = label;
    const turn = lookRotation(dir), islandAt = length * 0.55, side = (s) => qrot(turn, [s * 1.55, 0, 0]);
    if (island) this.Box(`${label} island`, add(add(mouth, scl(dir, islandAt)), [0, 0.2, 0]), [6.2, 0.5, 6.2], 1, null, turn);
    const spans = island ? [[0.3, islandAt - 3.1], [islandAt + 3.1, length]] : [[0.3, length]];
    for (const [from, to] of spans) {
      const run = to - from, mid = add(mouth, scl(dir, (from + to) / 2));
      this.Box(`${label} deck`, add(mid, [0, 0.32, 0]), [3.2, 0.16, run], 2, null, turn);
      for (const s of [-1, 1]) {
        const rail = add(mid, side(s));
        this.Box(`${label} rail`, add(rail, [0, 1.25, 0]), [0.12, 0.12, run], 2, null, turn, { solid: false });
        this.Box(`${label} guard`, add(rail, [0, 0.85, 0]), [0.1, 1.0, run], 2, null, turn).seen = false;
        for (let t = from; t <= to + 0.01; t += 2.4) this.Box(`${label} post`, add(add(add(mouth, scl(dir, t)), side(s)), [0, 0.55, 0]), [0.16, 1.4, 0.16], 2, null, turn);
      }
    }
  },
  /** Free yard ground: inside the curtain, off the paving, stair and floors, clear of every built thing by `clear` metres. */
  yardSpots(clear, spacing) {
    const P = this.Plan, S = this.S;
    let wallCells = [];
    for (let i = 0; i < P.Cells.length; i++) if (P.Cells[i] >= 10 && P.Cells[i] <= 13) wallCells.push(i);
    if (!wallCells.length) wallCells = [0, P.Cells.length - 1];
    const xs = wallCells.map((i) => i % P.Width), zs = wallCells.map((i) => Math.floor(i / P.Width));
    const x0 = Math.min(...xs) + 1.5, x1 = Math.max(...xs) - 0.5, z0 = Math.min(...zs) + 1.5, z1 = Math.max(...zs) - 0.5;
    const blocked = this.builtBounds().filter((r) => r[4] - r[1] > 0.25 && r[1] < 2.5);
    const rects = this.paving.concat(this.pavingCuts), spots = [];
    const walled = this.insideWalls(this.Courtyard);
    for (let x = x0; x <= x1; x += spacing / S) for (let z = z0; z <= z1; z += spacing / S) {
      const p = this.cell(x, 0.06, z), foot = [p[0] - clear, p[2] - clear, clear * 2, clear * 2];
      if (rects.some((r) => r[0] < foot[0] + foot[2] && r[0] + r[2] > foot[0] && r[1] < foot[1] + foot[3] && r[1] + r[3] > foot[1])) continue;
      if (part(this, 'inKeepApron', p, clear) || part(this, 'beforeTowerDoor', p, clear)) continue;
      if (walled && !this.insideWalls(p)) continue;
      const w = add(p, UP);
      if (blocked.some((b) => sqrDistance(b, w) < clear * clear)) continue;
      spots.push(p);
    }
    return spots;
  },
  /** Many cages, empty for now: a large pen first, then small lever cages spread across the open yard. */
  bodiusCages() {
    const spots = this.yardSpots(3.8, 1.2);
    if (!spots.length) return;
    const pen = spots.slice().sort((a, b) => len(b) - len(a))[0], used = [pen];
    part(this, 'cage', 21, pen, 2.4, 3.0, YARD_CAGE_HEIGHT);
    const far = (p, d) => used.every((u) => len(sub(u, p)) > d);
    let small = this.yardSpots(2.7, 1.2).filter((p) => far(p, 6.5)).sort((a, b) => len(b) - len(a));
    for (let n = 0; n < 5 && small.length; n++) {
      const at = small[0];
      used.push(at);
      part(this, 'cage', 22 + n, at, 1.45, 1.6, YARD_CAGE_HEIGHT);
      small = small.filter((p) => far(p, 6.0));
    }
  },
  /** Builds south-facing (as the shared builders do), then turns everything it made by `yaw` about `pivot`. */
  turnedBuild(name, pivot, yaw, build) {
    const k = this.kit, before = new Set([...k.boxes, ...k.meshes, ...k.flats, ...k.models, ...this.hooks.spots]);
    build();
    const R = yawQ(yaw), turn = (p) => add(pivot, qrot(R, sub(p, pivot))), made = [];
    for (const b of k.boxes) {
      if (before.has(b)) continue;
      const free = b.lc === b.c;
      b.c = turn(b.c); b.q = qmul(R, b.q);
      if (free) { b.lc = b.c; b.lq = b.q; }
      made.push(k.bounds(b));
    }
    for (const m of k.meshes) {
      if (before.has(m)) continue;
      for (let i = 0; i < m.p.length; i += 3) { const p = turn([m.p[i], m.p[i + 1], m.p[i + 2]]); m.p[i] = p[0]; m.p[i + 1] = p[1]; m.p[i + 2] = p[2]; }
      made.push(meshBounds(m));
    }
    for (const f of k.flats) if (!before.has(f)) { f.at = turn(f.at); made.push(flatBounds(f)); }
    for (const m of k.models) if (!before.has(m)) { m.at = turn(m.at); m.yaw = (m.yaw ?? 0) + yaw; made.push(modelBounds(m)); }
    for (const s of this.hooks.spots) if (!before.has(s) && Array.isArray(s.at)) { s.at = turn(s.at); if (s.yaw != null) s.yaw += yaw; }
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const r of made) for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], r[a]); box[3 + a] = Math.max(box[3 + a], r[3 + a]); }
    return { name, pivot, yaw, bounds: box };
  },
  /**
   * A barracks against the middle tower of the south wall and a small warehouse against the keep's north wall, both
   * turned to open onto the yard. Yard dressing standing in their way is taken out.
   */
  bodiusBuildings() {
    const P = this.Plan;
    const south = P.Buildings.filter((t) => t.Kind >= 30 && t.Kind <= 34).sort((a, b) => (Math.abs(a.X + a.Width / 2 - P.Width / 2) + a.Z) - (Math.abs(b.X + b.Width / 2 - P.Width / 2) + b.Z))[0];
    if (!south) return;
    const face = this.cell(south.X + south.Width / 2, 0, south.Z + south.Depth), barracks = add(face, [0, 0, 3.1 + 0.05]);
    this.BodiusBarracks = this.turnedBuild('Bodius barracks', barracks, 180, () => this.buildBarracks(barracks, false));
    const keep = P.Buildings.find((b) => b.Kind === 38);
    const store = { Kind: HALL_KIND, X: keep.X + 1, Z: keep.Z + keep.Depth, Width: keep.Width - 2, Depth: 4, Use: 'Warehouse' };
    const middle = this.cell(store.X + store.Width / 2, 0, store.Z + store.Depth / 2);
    this.BodiusWarehouse = this.turnedBuild('Bodius warehouse', middle, 180, () => this.hall(store));
    const prints = [this.BodiusBarracks.bounds, this.BodiusWarehouse.bounds].filter((f) => f[0] <= f[3]).map((f) => [f[0] - 1.2, f[1], f[2] - 1.2, f[3] + 1.2, f[4], f[5] + 1.2]);
    const decorations = new Set((P.Decorations ?? []).map((d) => d.Name));
    const inWay = (r) => prints.some((f) => intersects(f, r));
    this.kit.flats = this.kit.flats.filter((f) => !decorations.has(f.name) || !inWay(flatBounds(f)));
    this.kit.models = this.kit.models.filter((m) => !decorations.has(m.name) || !inWay(modelBounds(m)));
  },
  /** Fort Bodius's people, Fort Karis's and the palaces' thrones and treasure: spots for the people and loot phases. */
  hookSpot(name, kind, at, extra = {}) { const s = { name, kind, at, ...extra }; this.hooks.spots.push(s); return s; },
  /** The C#'s Flats: classic flats at offsets [archive, record, dx, dz] from `origin`. */
  flatsAt(origin, label, items) { for (const [a, r, dx, dz] of items) this.kit.flat(`${label} ${a}-${r}`, a, r, add(origin, [dx, 0, dz])); },
  /** The warlord's chamber: a canopied great bed, his companions about the room, lights. */
  warlordHall(ground) {
    const bed = this.greatBed(add(ground, [3.1, 0, 3.3]), "Warlord's great bed");
    const companions = [[184, 8], [184, 6], [184, 10], [184, 11], [184, 13], [184, 27], [186, 33], [186, 34], [186, 35]];
    const spots = [[1.2, 0, 2.0], [4.9, 0, 1.6], [1.6, 0, 4.9], [4.9, 0, 4.9], [0.6, 0, -0.4], [3.2, 0, -0.2], [4.9, 0, -1.6], [2.4, 0, -3.6], [4.6, 0, -4.4]];
    for (let i = 0; i < companions.length; i++) {
      const [a, r] = companions[i];
      if (a === 184 && r === 27) continue;
      let at = add(ground, spots[i]);
      if (a === 184 && r === 11) at = [(bed.lo[0] + bed.hi[0]) / 2 - 0.4, bed.top, (bed.lo[2] + bed.hi[2]) / 2];
      if (a === 184 && r === 13) at = this.crawlerSpot;
      if (a === 186) at = [at[0], keepLevel(this.KeepFloorCount), at[2]];
      this.hookSpot(`Warlord's companion ${i}`, 'person', at, { archive: a, record: r, faction: 512, talk: 800 + i, scale: a === 186 ? 0.31 : 1 });
    }
    this.flatsAt(ground, "Warlord's hall", [[205, 18, 5.0, 3.2], [205, 19, 5.0, -3.0], [210, 0, 0.4, 3.6], [210, 0, 2.6, -3.4], [211, 14, 0.4, -4.8], [205, 42, 1.1, -4.9], [210, 5, 2.0, 1.2]]);
  },
  /**
   * A canopied great bed: a widened native bed (model 41000, 3 m long, its own depth doubled: the record's `scale`) with
   * four posts and a timber canopy, centred on `bed` (a floor point).
   */
  greatBed(bed, name = 'Great bed') {
    const frame = this.placeAlong(name, 41000, bed, 3.0, true);
    let r = frame ? roomModelBounds(frame) : [bed[0] - 1.5, bed[1], bed[2] - 1.2, bed[0] + 1.5, bed[1] + 0.6, bed[2] + 1.2];
    if (frame) {
      frame.scale = [1, 1, 2];
      // The model's own z doubles: world x when placeAlong turned it.
      const turned = Math.round((frame.yaw ?? 0) / 90) % 2 !== 0, a = turned ? 0 : 2, mid = (r[a] + r[a + 3]) / 2, h = r[a + 3] - r[a];
      r = r.slice(); r[a] = mid - h; r[a + 3] = mid + h;
    }
    const lo = [r[0], 0, r[2]], hi = [r[3], 0, r[5]];
    for (const x of [lo[0] - 0.1, hi[0] + 0.1]) for (const z of [lo[2] - 0.1, hi[2] + 0.1]) this.Box('Great bed post', [x, bed[1] + 1.2, z], [0.14, 2.4, 0.14], 2);
    this.Box('Great bed canopy', [(lo[0] + hi[0]) / 2, bed[1] + 2.45, (lo[2] + hi[2]) / 2], [hi[0] - lo[0] + 0.34, 0.1, hi[2] - lo[2] + 0.34], 2, null, null, { solid: false });
    return { frame, lo, hi, top: r[4] };
  },
  /**
   * Bodius keep: the ground floor a prison of lever cages, the first storey the warlord's throne room, the second his
   * chamber (FortRooms.cs BuildKeepRooms calls it).
   */
  bodiusKeep(p, east, south, north) {
    for (let i = 0; i < 3; i++) part(this, 'cage', 1 + i, [east - 1.6, 0.06, p[2] - 3.6 + i * 3.6]);
    part(this, 'cage', 4, [east - 5.5, 0.06, north - 1.6]);
    this.flatsAt(add(p, [0, 0.06, 0]), 'Keep prison', [[210, 20, 1.0, -4.7], [211, 18, -1.4, 1.0], [205, 0, 0.6, -2.0], [210, 21, -1.5, 4.8]]);
    const y = keepLevel(1);
    this.WarlordSpot = [east - 2.5, y, p[2]];
    this.hookSpot('warlord', 'person', this.WarlordSpot);
    this.hookSpot("Warlord's throne", 'throne', [east - 1.25, y, p[2]], { yaw: -90 });
    for (const s of [-1, 1]) this.kit.flat('Throne brazier', 210, 0, [east - 1.4, y + 0.2, p[2] + s * 1.95]);
    let n = 0;
    for (const z of [north - 1.15, south + 1.15]) { this.hookSpot(`Warlord's treasure ${n}`, 'treasure-pile', [east - 1.3, y, z], { yaw: 90 + n * 25, seed: this.LocationId * 7 + n }); n++; }
    this.hookSpot('Throne venerant', 'det-flat', [east - 3.3, y, p[2] - 2.1], { archive: 10014, record: 1 });
    this.crawlerSpot = [east - 4.4, y, p[2] + 1.2];
    this.ThroneLootSpots = [[east - 3.4, y, north - 0.9], [east - 6.2, y, south + 0.9], [east - 7.4, y, north - 1.0], [east - 4.8, y, south + 0.8]];
    this.ThroneLootSpots.forEach((at, i) => this.hookSpot(`Warlord's coin heap ${i}`, 'loot', at, { gold: 40 + 25 * i, gem: i % 2 === 0 }));
    this.kit.flat('Throne room candle', 210, 21, [p[0] + 0.4, y, north - 1.1]);
    this.warlordHall([p[0], keepLevel(2) + 0.02, p[2]]);
  },

  // --- Mages Guild retreat: the great round donjon -------------------------------------------------------------------
  donjon(b) {
    const S = this.S, p = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2);
    const radius = (Math.min(b.Width, b.Depth) * S) / 2, floors = this.KeepFloorCount;
    const levels = Array.from({ length: floors + 1 }, (_, k) => k * SPIRAL_TURN_HEIGHT);
    this.pavingCuts.push([p[0] - radius, p[2] - radius, radius * 2, radius * 2]);
    this.hollowTower('Keep donjon', p, radius, levels, -90, [], false);
    const top = levels[floors], k = this.kit;
    // A machicolated crown on corbels, and the guild's flagpole over the roof.
    k.prism('Keep donjon crown', p, radius + 0.35, 36, 0, top - 0.45, top + 0.05, 1, false, radius);
    for (let i = 0; i < 36; i++) {
      const at = FortKit.around(p, radius + 0.15, i * 10, top - 0.75);
      this.Box('Keep donjon corbel', at, [0.24, 0.4, 0.3], 1, null, lookRotation([at[0] - p[0], 0, at[2] - p[2]]));
    }
    this.Box('Keep donjon flagpole', add(p, [0, top + 3.0, 0]), [0.12, 6.0, 0.12], 2);
    // The Mages Guild emblem (owner art) high on the drum, facing the gate.
    const gate = this.mainGate(), g = this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
    const toGate = (Math.atan2(g[2] - p[2], g[0] - p[0]) * 180) / Math.PI;
    this.hookSpot('mages_guild_symbol', 'emblem', FortKit.around(p, radius + 0.12, toGate, top * 0.66 + 1.1), { facing: FortKit.around([0, 0, 0], 1, toGate, 0), width: 2.2 });
    this.KeepFoot = FortKit.around(p, radius - HOLLOW_WALL - SPIRAL_WIDTH - 0.8, -90, 0);
    this.KeepTop = add(p, [0, top, 0]);
    // Hall, library, alchemy laboratory, the masters' study; the roof is a scrying platform.
    this.furnishDisc(p, 0.04, 'Donjon hall', [[210, 5, 0.0, 0.0], [205, 25, 0.6, 2.6], [205, 24, -1.8, 2.4]], 182, 41, 0);
    if (floors >= 2) this.furnishDisc(p, levels[1], 'Donjon library', [[209, 0, 1.0, 2.2], [209, 1, 1.8, 1.2], [209, 3, -1.6, 2.0], [209, 5, -2.2, 0.6], [209, 6, 2.4, -0.6], [210, 5, 0.0, 0.0]], 182, 40, 1);
    if (floors >= 3) this.furnishDisc(p, levels[2], 'Donjon laboratory', [[208, 2, 1.4, 1.6], [208, 3, -1.4, 1.8], [208, 6, 2.2, -0.4], [208, 1, -2.2, -0.2], [210, 5, 0.0, 0.0]], 10014, 2, 2);
    if (floors >= 4) this.furnishDisc(p, levels[3], 'Donjon study', [[208, 0, 1.6, 1.4], [209, 7, -1.6, 1.6], [209, 4, 2.0, -0.8], [210, 5, 0.8, 1.8]], 182, 40, 3);
    this.flatsAt(add(p, [0, top, 0]), 'Donjon scrying platform', [[208, 4, 1.0, 1.0], [208, 0, -1.2, 1.0]]);
  },
  /** Props on one storey's floor disc and a talkable Mages Guild member (faction 40, a people-phase spot). */
  furnishDisc(p, y, label, props, mageArchive, mageRecord, index) {
    this.flatsAt([p[0], y, p[2]], label, props);
    this.hookSpot(`${label} mage`, 'person', [p[0] - 1.0, y, p[2] - 1.2], { archive: mageArchive, record: mageRecord, faction: 40, talk: 850 + index });
  },

  // --- Fort Civita -----------------------------------------------------------------------------------------------------
  /** The piazza's bell tower: the square tower carried up to a belfry with open arches and a pyramid roof. */
  bellTower(b) {
    this.SquareTower(b);
    const S = this.S, w = b.Width * S, d = b.Depth * S, c = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2);
    // The shaft rises from the middle of the deck, leaving a 1.6 m walk round it.
    const sw = w - 3.2, sd = d - 3.2;
    this.Box('Bell tower shaft', add(c, [0, 10.8, 0]), [sw, 9.6, sd]);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) this.Box('Belfry pier', add(c, [dx * (sw / 2 - 0.35), 17.2, dz * (sd / 2 - 0.35)]), [0.7, 3.2, 0.7]);
    this.Box('Belfry floor', add(c, [0, 15.6, 0]), [sw, 0.2, sd], 1);
    this.Box('Belfry cornice', add(c, [0, 18.9, 0]), [sw + 0.3, 0.3, sd + 0.3], 1);
    this.belfryBell(c, sw);
    // A ladder up the shaft face towards the town, from the deck walk to the belfry floor (Dungeon Systems: a hook).
    const face = Math.abs(c[0]) > Math.abs(c[2]) ? [-sign(c[0]), 0, 0] : [0, 0, -sign(c[2])];
    const foot = add(add(c, scl(face, (Math.abs(face[0]) > 0 ? sw : sd) / 2 + 0.05)), [0, 6.0, 0]);
    this.hooks.ladders.push({ name: 'bell-ladder', at: foot, height: 15.7 - 6.0 + 1.15, yaw: (Math.atan2(face[0], face[2]) * 180) / Math.PI });
    this.kit.cone('Bell tower roof', c, (sw / 2) * 1.42 + 0.25, 4, 45, 19.0, 22.0);
  },
  /** Civita's mesa: the carve is the host's (this.terrain.mesa, mesaCarve); the long bridge over the valley is built here. */
  civitaMesa() {
    this.MesaRadius = Math.sqrt(this.HalfX * this.HalfX + this.HalfZ * this.HalfZ) + 4;
    this.terrain.mesa = { centre: [0, 0, 0], radius: this.MesaRadius, drop: MESA_DROP, cliffBand: CLIFF_BAND, valleyWidth: VALLEY_WIDTH, rampWidth: RAMP_WIDTH };
    this.civitaBridge();
  },
  /**
   * The long bridge from the west gate over the valley to the far rim, on stone piers, at one grade from the gate to the
   * far ground. The ground under it is the carved mesa (mesaCarve) over a level natural ground at the fort's base.
   */
  civitaBridge(groundAt = (p) => -mesaCarve(p[0], p[2], this.MesaRadius)) {
    const gate = this.mainGate(), S = this.S, c = this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
    const dir = norm(flat(sub(this.Arrival, this.Courtyard))), turn = lookRotation(dir);
    const half = ((Math.abs(dir[0]) > 0.5 ? gate.Width : gate.Depth) * S) / 2, mouth = add(c, scl(dir, half));
    const reach = this.MesaRadius + CLIFF_BAND + VALLEY_WIDTH + RAMP_WIDTH - Math.hypot(mouth[0], mouth[2]) + 6;
    const endY = groundAt(add(mouth, scl(dir, reach))), segment = 6, count = Math.ceil(reach / segment);
    const rise = (t) => 0.3 + endY * Math.min(1, Math.max(0, t / reach));
    this.Bridge = 'Civita bridge';
    for (let i = 0; i < count; i++) {
      const t0 = i * segment, t1 = Math.min(reach, t0 + segment), tm = (t0 + t1) / 2;
      const a = add(add(mouth, scl(dir, t0)), [0, rise(t0), 0]), b = add(add(mouth, scl(dir, t1)), [0, rise(t1), 0]), mid = scl(add(a, b), 0.5);
      const slope = lookRotation(sub(b, a)), run = len(sub(b, a)) + 0.05;
      this.Box('Civita bridge deck', add(mid, [0, -0.2, 0]), [3.0, 0.4, run], 3, null, slope);
      for (const s of [-1, 1]) this.Box('Civita bridge parapet', add(add(mid, qrot(turn, [s * 1.6, 0, 0])), [0, 0.45, 0]), [0.3, 0.9, run], 0, null, slope);
      if (i % 3 === 1) {
        const foot = add(mouth, scl(dir, tm)), floor = groundAt(foot) - 1, top = rise(tm) - 0.4;
        if (top - floor > 1.5) this.Box('Civita bridge pier', add(foot, [0, (floor + top) / 2, 0]), [2.4, top - floor, 2.4], 0, null, turn);
      }
    }
  },
};
// The C#'s PascalCase names, for the parts that call them so.
Object.assign(specialParts, { MainGate: specialParts.mainGate, TimberBridge: specialParts.timberBridge,
  YardSpots: specialParts.yardSpots, GreatBed: specialParts.greatBed, BodiusKeep: specialParts.bodiusKeep });
