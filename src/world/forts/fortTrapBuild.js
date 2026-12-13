// BUNNYFALL: Forts of Daggerfall phase 5, the builder's side of the traps: FortAmbush.cs (murder holes, rotten wall
// walk, keep barricade, caltrops, rolling barrels, rotten floorboards), FortGimmicks.cs (secret cache, dart trap,
// hanging logs, powder kegs), FortAtmosphere.cs (postern, rope, breaches, night torches), FortEntrances.cs (mausoleum,
// mine adit, ruined vault, nailed boards) and the main portcullis and ladders (FortLevel.cs, FortLadders.cs).
// Mixed into FortLevel after fortHooks.js, whose no-ops these replace. Each group runs only when its flag is on
// (this.TrapFlags, from fortTrapFlags in mods/forts/traps/fortTrapSettings.js); with every flag off the build is the
// one before this phase. Fixed stone goes into the fort's mesh; every piece that moves, breaks or falls goes to
// this.traps as a plain record (fort frame) for the world's trap host (mods/forts/traps/fortTraps.js) to build with
// Dungeon Systems.
import { QI, add, sub, scl, norm, len, dist2, qrot, yawQ, lookRotation, euler, DOWN, FORWARD, BACK, RIGHT } from './fortKit.js';
import { fortRng, rngNext } from './fortGalleries.js';
// fortLevel.js keepLevel, repeated here so this file does not import fortLevel.js (which mixes this file in).
const keepLevel = (/** @type {number} */ k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);
import { MOAT_CELL } from './fortFeatures.js';
import { DECK, deckFor, featureFits, raiders, undead, gimmicksFor, secondWayKind, fortMix, ladderGroups } from '../../mods/forts/traps/fortTrapLaw.js';

const yawOf = (v) => (Math.atan2(v[0], v[2]) * 180) / Math.PI;
/** The axis-aligned size of a box `size` turned by `rot` (a door's box for staticDoors.js). */
const turnedSize = (size, rot) => [0, 1, 2].map((a) => [qrot(rot, [size[0], 0, 0]), qrot(rot, [0, size[1], 0]), qrot(rot, [0, 0, size[2]])].reduce((s, v) => s + Math.abs(v[a]), 0));

export const trapBuildParts = {
  flag(name) { return !!this.TrapFlags?.[name]; },
  get trapKeep() { return this.Plan.Buildings.find((b) => b.Kind === 38) ?? null; },
  get Raiders() { return raiders(this.dungeonType); },
  get Undead() { return undead(this.dungeonType); },
  get DungeonFort() { const P = this.Plan; return !P.Town && !P.Special && P.Scenario !== 'Daedric' && P.Scenario !== 'OrcHold'; },
  get HasGimmickKeep() { return this.DungeonFort && !this.IsConjurerKeep && this.Plan.KeepStyle !== 'RoundDonjon' && !!this.trapKeep; },
  /** FortLevel.Features: the dealt FortDeck features of this fort (the Traps flag), fixed once read. */
  get Features() {
    if (this._features) return this._features;
    const P = this.Plan, id = this.LocationId >>> 0;
    const fits = (f) => featureFits(f, {
      dungeonFort: this.DungeonFort, timber: this.Timber, raiders: this.Raiders, gimmickKeep: this.HasGimmickKeep, id,
      walkCells: P.Cells.some((k) => k === 10 || k === 12), stairRise: (P.StairTop?.[1] ?? 0) - (P.StairFoot?.[1] ?? 0),
    });
    this._features = this.flag('ambush') ? new Set(deckFor(id, fits, this.Raiders ? 4 : 3)) : new Set();
    return this._features;
  },
  Has(f) { return this.Features.has(f); },
  addTrap(rec) { (this.traps ??= []).push(rec); return rec; },

  /** FortGimmicks.cs Ground: level ground near the fort floor under a fort-local point, or null. */
  groundAt(local) {
    // From 2.9 m, not the C#'s 3: a gate passage's lintel starts at 3 m, and the kit's ray takes a face it starts on.
    // No fort piece below is the terrain, which the fort's frame puts at about y 0 (the C#'s TerrainCollider).
    const hit = this.kit.raycast(add(local, [0, 2.9, 0]), DOWN, 4.4);
    if (!hit) return [local[0], 0, local[2]];
    if (hit.normal[1] < 0.9 || Math.abs(hit.point[1]) >= 0.5) return null;
    return hit.point;
  },
  /** FortGimmicks.cs FindSpot: a free courtyard floor point before the keep door. */
  findSpot(door, rng, xRange, zNear, zFar, room) {
    for (let tries = 0; tries < 60; tries++) {
      const at = add(door, [(rng() * 2 - 1) * xRange, 0, -(zNear + rng() * (zFar - zNear))]);
      if (!this.insideWalls(at)) continue;
      const floor = this.groundAt(at);
      if (floor && this.clear(add(floor, [0, room[1] / 2 + 0.05, 0]), room)) return floor;
    }
    return null;
  },

  // --- Rotten wall walk (FortAmbush.cs PlanRampart) ---------------------------------------------------------------
  planRampart() {
    this.rottenWalk = new Set();
    if (!this.Has(DECK.Rampart)) return;
    const P = this.Plan, kind = (x, z) => this.kind(x, z);
    const walk = (x, z) => { const k = kind(x, z); return k === 10 || k === 12; };
    const solid = (x, z) => { const k = kind(x, z); return (k >= 10 && k <= 13) || (k >= 30 && k <= 43); };
    const field = (x, z, n) => { for (let i = 1; ; i++) { const cx = x + n[0] * i, cz = z + n[1] * i; if (kind(cx, cz) < 0) return true; if (solid(cx, cz)) return false; } };
    const rng = fortRng(fortMix('rampart', this.LocationId) & 0x7fffffff), options = [];
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) for (const along of [[1, 0], [0, 1]]) {
      if (![-1, 0, 1, 2].every((i) => walk(x + along[0] * i, z + along[1] * i))) continue;
      const n = [along[1], along[0]];
      const c = this.cell(x + 1, 6, z + 1);
      if (len(sub(c, P.StairTop)) < 6) continue;
      const plusOpen = !solid(x + n[0], z + n[1]) && !solid(x + along[0] + n[0], z + along[1] + n[1]);
      const minusOpen = !solid(x - n[0], z - n[1]) && !solid(x + along[0] - n[0], z + along[1] - n[1]);
      let inside;
      if (plusOpen && minusOpen) { const plus = field(x, z, n), minus = field(x, z, [-n[0], -n[1]]); if (plus === minus) continue; inside = plus ? [-n[0], -n[1]] : n; }
      else if (plusOpen && !field(x, z, n)) inside = n;
      else if (minusOpen && !field(x, z, [-n[0], -n[1]])) inside = [-n[0], -n[1]];
      else continue;
      options.push([[x, z], along, inside]);
    }
    if (!options.length) return;
    const [a, along, inside] = options[rngNext(rng, options.length)];
    this.rottenAlong = along; this.rottenInside = inside; this.rottenFirst = a;
    this.rottenWalk.add(a[1] * P.Width + a[0]);
    this.rottenWalk.add((a[1] + along[1]) * P.Width + a[0] + along[0]);
  },
  rottenWalkCell(x, z) { return !!this.rottenWalk?.has(z * this.Plan.Width + x); },
  /** FortAmbush.cs BuildRampart: a solid outer parapet stays; the rotten timbers go to the trap host. */
  buildRampart() {
    if (!this.rottenWalk?.size) return;
    const S = this.S, a = this.rottenFirst, al = this.rottenAlong, alongV = [al[0], 0, al[1]], inside = [this.rottenInside[0], 0, this.rottenInside[1]];
    const mid = this.cell(a[0] + 0.5 + al[0] * 0.5, 0, a[1] + 0.5 + al[1] * 0.5), length = 2 * S, parapet = 0.5, top = 6.0;
    const alongX = al[0] !== 0, span = (run, h, across) => (alongX ? [run, h, across] : [across, h, run]);
    this.Box('AIV curtain wall', add(sub(mid, scl(inside, S / 2 - parapet / 2)), [0, 3.45, 0]), span(length, 7.3, parapet), 1);
    const deckWidth = S - parapet, deckMid = add(mid, scl(inside, parapet / 2));
    const pieces = [];
    for (let i = 0; i < 6; i++) pieces.push({ c: add(scl(alongV, ((i + 0.5) / 6 - 0.5) * length), [0, -0.06 - (i % 2) * 0.01, 0]), s: span(length / 6 - 0.03, 0.12, deckWidth) });
    for (const side of [-0.4, 0.4]) pieces.push({ c: add(scl(inside, side), [0, -0.25, 0]), s: span(length, 0.26, 0.22) });
    this.addTrap({ kind: 'rampart', id: 'gimmick-rampart', at: add(deckMid, [0, top, 0]), pieces, delay: 1.0 });
  },

  // --- Rotten floorboards (FortAmbush.cs PlanRottenFloor, DeckAroundHole) -----------------------------------------
  planRottenFloor(east, south, north, openingLeft) {
    if (!this.Has(DECK.RottenFloor)) return;
    const rng = fortRng(fortMix('rotten', this.LocationId) & 0x7fffffff);
    const x0 = openingLeft + 1.2, x1 = east - 3.6 - 1.8, z0 = south + 1.0, z1 = north - 1.0 - 1.8;
    if (x1 <= x0 || z1 <= z0) return;
    this.rottenHole = { x: x0 + rng() * (x1 - x0), z: z0 + rng() * (z1 - z0), w: 1.8, d: 1.8 };
    this.rottenY = keepLevel(1);
  },
  deckAroundHole(name, left, right, south, north, top, surface) {
    const h = this.rottenHole;
    if (!h || this.rottenY == null || Math.abs(top - this.rottenY) > 0.01) return false;
    if (h.x < left || h.x + h.w > right || h.z < south || h.z + h.d > north) return false;
    const piece = (l, r, s, n) => { if (r - l > 0.01 && n - s > 0.01) this.Box(name, [(l + r) / 2, top - 0.2, (s + n) / 2], [r - l, 0.4, n - s], surface); };
    piece(left, right, south, h.z); piece(left, right, h.z + h.d, north);
    piece(left, h.x, h.z, h.z + h.d); piece(h.x + h.w, right, h.z, h.z + h.d);
    this.rottenPatch = this.addTrap({ kind: 'rottenFloor', id: 'gimmick-rotten-floor', at: [h.x + h.w / 2, top, h.z + h.d / 2], armed: false, delay: 0.4,
      pieces: Array.from({ length: 5 }, (_, i) => ({ c: [(i + 0.5) * 1.8 / 5 - 0.9, -0.1 - (i % 2) * 0.012, 0], s: [1.8 / 5 - 0.02, 0.2, 1.8] })) });
    this.rottenY = null;   // one hole
    return true;
  },

  // --- Gimmicks and features (FortGimmicks.cs BuildGimmicks, BuildFeatures) ---------------------------------------
  buildGimmicks() {
    if (this.flag('entrances')) this.liftPortcullis();
    if (this.flag('ladders')) this.planFortLadders();
    if (!this.flag('ambush') && !this.flag('gimmicks')) return;
    this.buildRampart();
    const keep = this.trapKeep;
    if (!this.HasGimmickKeep || !keep) { if (this.DungeonFort) this.buildFeatures(null, 0, 0, false); return; }
    const w = keep.Width * this.S, d = keep.Depth * this.S, p = this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2);
    const door = [p[0], 0, p[2] - d / 2];
    if (this.flag('gimmicks')) {
      const g = gimmicksFor(this.LocationId >>> 0, this.Raiders);
      if (g.cache) this.secretCache(p, w, d);
      if (g.traps.includes('dart')) this.dartTrap(p, w, d, g.rng);
      if (g.traps.includes('logs')) this.hangingLogs(door, g.rng);
      if (g.traps.includes('kegs')) this.powderKegs(door, g.rng);
    }
    this.buildFeatures(p, w, d, true);
  },
  buildFeatures(p, w, d, keep) {
    if (!this.flag('ambush')) return;
    const rng = fortRng(fortMix('features', this.LocationId) & 0x7fffffff);
    if (keep) {
      if (this.Has(DECK.Barricades)) this.keepBarricade(p, w, d, rng);
      if (this.Has(DECK.Caltrops)) this.caltrops(p, w, d, rng);
      if (this.rottenPatch) this.rottenPatch.armed = this.clear(add(this.rottenPatch.at, [0, 1.0, 0]), [1.7, 1.6, 1.7]);
    }
    if (this.Has(DECK.MurderHoles)) this.murderHoles();
    if (this.Has(DECK.Barrels)) this.rollingBarrels(rng);
  },

  /** Three slots in the gate passage's roof over a flagstone just inside the portcullis. */
  murderHoles() {
    const P = this.Plan, b = P.Buildings.find((g) => g.Kind >= 40 && g.Kind <= 43 && g.Step === P.MainGateStep);
    if (!b) return;
    const p = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2), rot = yawQ(b.Yaw ?? 0);
    const d = ((b.Yaw ?? 0) % 180 !== 0 ? b.Width : b.Depth) * this.S, z0 = 0.4, z1 = d / 2 - 0.15;
    if (z1 - z0 < 0.9) return;
    const floor = this.groundAt(add(p, qrot(rot, [0, 0, (z0 + z1) / 2])));
    if (!floor) return;
    const holes = [];
    for (const x of [-1.05, 0, 1.05]) {
      const at = add(p, qrot(rot, [x, 2.985, (z0 + z1) / 2]));
      holes.push(at);
      this.Box('Murder hole', at, [0.42, 0.03, 0.42], 4, null, rot, { solid: false });
    }
    // The plate stands 0.14 m proud: the terrain's grass rises a few centimetres over y 0 and would bury a thinner one.
    this.addTrap({ kind: 'murder', id: 'gimmick-murder-holes', plate: { c: add(floor, [0, 0.07, 0]), s: [3.0, 0.14, z1 - z0], yaw: b.Yaw ?? 0 }, holes, floor });
  },

  /** Planks across the keep door (or the top of its first flight). */
  keepBarricade(p, w, d, rng) {
    const door = rngNext(rng, 2) === 0 || this.Raiders;
    let centre, width, height;
    if (door) { centre = [p[0], 0.06, p[2] - d / 2 + 0.35]; width = 3.0; height = 3.4; }
    else { const mid = add(p, [-w / 2 + 1.55, 4.6, d / 2 - 1.6]); centre = add(mid, [0, 0, -0.35]); width = 1.6; height = 2.3; }
    const contained = this.Raiders;
    this.addTrap({ kind: 'barricade', id: 'gimmick-keep-barricade', at: add(centre, [0, height / 2, 0]), size: [width, height, 0.3], hits: 6, lock: 10, difficulty: 10,
      contained, text: contained ? 'Planks are nailed across the keep door from outside. Something within scratches at them.' : 'Planks are nailed across the way.' });
  },

  /** Iron spikes over a patch of keep floor: each step hurts and slows. */
  caltrops(p, w, d, rng) {
    let at = null;
    const dart = this.traps?.find((t) => t.kind === 'dart')?.plate.c;
    for (let tries = 0; tries < 40 && !at; tries++) {
      const c = [p[0] + (rng() * 2 - 1) * (w / 2 - 2.0), 0.06, p[2] + (rng() * 2 - 1) * (d / 2 - 2.0)];
      if (this.clear(add(c, [0, 0.9, 0]), [2.2, 1.6, 2.2], 'Keep paving') && (!dart || dist2(c, dart) > 2)) at = c;
    }
    if (!at) return;
    const spikes = Array.from({ length: 40 }, () => [(rng() * 2 - 1) * 1.0, (rng() * 2 - 1) * 1.0]);
    this.addTrap({ kind: 'caltrops', id: 'gimmick-caltrops', at, spikes, half: 1.15 });
  },

  /** A tread a third of the way up the wall stair sends three barrels down from the landing, one or two powder kegs. */
  rollingBarrels(rng) {
    const foot = this.StairFoot, top = this.StairTop, run = [top[0] - foot[0], 0, top[2] - foot[2]];
    if (len(run) < 1 || top[1] - foot[1] < 2) return;
    const count = Math.ceil((top[1] - foot[1]) / 0.18), k = Math.round(count * 0.35);
    const dir = norm(run), side = [dir[2], 0, -dir[0]], depth = this.Plan.LandingDepth ?? 0.72;
    const tread = add(foot, scl(run, (k + 0.5) / count));
    tread[1] = foot[1] + ((top[1] - foot[1]) * (k + 1)) / count;
    let sentinel = null;
    for (const c of [add(add(top, scl(dir, depth / 2)), scl(side, 1.3)), add(add(top, scl(dir, depth / 2)), scl(side, -1.3)), add(top, scl(dir, Math.max(0.5, depth - 0.5)))]) {
      if (this.clear(add(c, [0, 0.5, 0]), [0.8, 0.9, 0.8], 'Rampart stair landing', 'Rampart stair landing pier')) { sentinel = c; break; }
    }
    const kegs = 1 + rngNext(rng, 2), order = [0, 1, 2].map((i) => [i, rng()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    this.addTrap({ kind: 'barrels', id: 'gimmick-rolling-barrels', tread: { c: add(tread, [0, 0.03, 0]), s: [2.4, 0.06, len(run) / count], yaw: yawOf(dir) },
      foot, top, dir, sentinel, kegs: order.map((o) => o < kegs) });
  },

  /** A false wall before the keep's east wall; a loose stone in it sinks a door-sized section and shows a chest. */
  secretCache(p, w, d) {
    const wallX = p[0] + w / 2 - 0.7, depth = 1.2, thick = 0.25, top = 4.25, doorW = 1.4, doorH = 2.2;
    const keepParts = ['Keep east wall', 'Keep paving', 'Keep north wall', 'Keep entry pier', 'Keep second floor', 'Keep stair landing'];
    const zMin = p[2] - d / 2 + 0.7, zMax = p[2] + d / 2 - 0.7;
    let runStart = NaN, bestA = 0, bestB = -1;
    for (let z = zMin + 0.1; z <= zMax - 0.1 + 0.001; z += 0.2) {
      const ok = this.clear([wallX - depth / 2, 2.1, z], [depth, 3.9, 0.2], ...keepParts) && this.clear([wallX - depth - 0.45, 1.1, z], [0.9, 2.0, 0.2], ...keepParts);
      if (ok && Number.isNaN(runStart)) runStart = z;
      if ((!ok || z + 0.2 > zMax - 0.1 + 0.001) && !Number.isNaN(runStart)) {
        const end = ok ? z : z - 0.2;
        if (end - runStart > bestB - bestA) { bestA = runStart; bestB = end; }
        runStart = NaN;
      }
    }
    const z0 = bestA - 0.1, z1 = bestB + 0.1;
    if (z1 - z0 < 3.4) return;
    const zc = (z0 + z1) / 2, front = wallX - depth + thick / 2;
    this.Box('False east wall', [front, top / 2, (z0 + zc - doorW / 2) / 2], [thick, top, zc - doorW / 2 - z0], 0);
    this.Box('False east wall', [front, top / 2, (zc + doorW / 2 + z1) / 2], [thick, top, z1 - zc - doorW / 2], 0);
    this.Box('False east wall', [front, (doorH + top) / 2, zc], [thick, top - doorH, doorW], 0);
    for (const zEnd of [z0 + thick / 2, z1 - thick / 2]) this.Box('False east wall', [wallX - depth / 2 + thick / 2, top / 2, zEnd], [depth - thick, top, thick], 0);
    this.falseWall = { x: front - thick / 2, z0, z1 };
    this.Box('Hidden alcove floor', [wallX - (depth - thick) / 2, 0.075, zc], [depth - thick - 0.1, 0.03, doorW - 0.2], 3);
    this.addTrap({ kind: 'cache', id: 'gimmick-cache', door: { c: [front, doorH / 2, zc], s: [thick, doorH, doorW - 0.02] }, drop: doorH + 0.05,
      stone: { c: [front - thick / 2 - 0.02, 1.25, zc + doorW / 2 + 0.4], s: [0.08, 0.17, 0.22] },
      alcove: { c: [wallX - (depth - thick) / 2, 0.1, zc], s: [depth - thick - 0.1, 0.06, doorW - 0.2] }, chest: [wallX - 0.45, 0.08, zc] });
  },

  /** A worn flagstone on a random storey fires three darts from a slot in the east wall. */
  dartTrap(p, w, d, rng) {
    const storeys = Array.from({ length: this.KeepFloorCount }, (_, k) => [k, rng()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    for (const k of storeys) if (this.dartTrapOn(p, w, d, k, rng)) return;
  },
  dartTrapOn(p, w, d, storey, rng) {
    const wallX = p[0] + w / 2 - 0.7, floorY = storey === 0 ? 0.06 : keepLevel(storey);
    let plate = null;
    if (storey === 0) {
      const c = [p[0] - 1.2, 0.075, p[2] - d / 2 + 1.75];
      if (this.clear(add(c, [0, 0.6, 0]), [1.3, 1.0, 1.3], 'Keep paving')) plate = c;
    } else for (let tries = 0; tries < 40 && !plate; tries++) {
      const c = [p[0] + rng() * (w / 2 - 1.8), floorY + 0.015, p[2] + (rng() * 2 - 1) * (d / 2 - 1.2)];
      const under = this.kit.raycast(add(c, [0, 0.4, 0]), DOWN, 0.6);
      if (under && Math.abs(under.point[1] - floorY) < 0.05 && this.clear(add(c, [0, 0.9, 0]), [1.3, 1.2, 1.3])) plate = c;
    }
    if (!plate) return false;
    const fw = this.falseWall, inFalse = storey === 0 && fw && plate[2] > fw.z0 + 0.3 && plate[2] < fw.z1 - 0.3;
    const slot = [(inFalse ? fw.x : wallX) - 0.02, floorY + 1.2, plate[2]];
    if (!this.kit.raycast(add(slot, [-0.3, 0, 0]), RIGHT, 0.7)) return false;
    const aim = add(plate, [0, 1.0, 0]), from = add(slot, [-0.2, 0, 0]);
    if (this.kit.raycast(from, sub(aim, from), len(sub(aim, from)) - 0.05)) return false;
    this.Box('Dart slot', slot, [0.04, 0.07, 0.34], 4, null, null, { solid: false });
    this.addTrap({ kind: 'dart', id: 'gimmick-dart-plate', storey, plate: { c: plate, s: [1.0, 0.03, 1.0], yaw: 0 }, mount: add(slot, [-0.15, 0, 0]), aim });
    return true;
  },

  /** A bundle of logs on a gantry in the forecourt; cut the rope and they crash down. */
  hangingLogs(door, rng) {
    const floor = this.findSpot(door, rng, 9, 4.8, 12, [4.6, 4.3, 1.4]);
    if (!floor) return;
    for (const s of [-1, 1]) this.Box('Gantry post', add(floor, [s * 2.0, 2.1, 0]), [0.26, 4.2, 0.26], 2);
    this.Box('Gantry beam', add(floor, [0, 4.25, 0]), [4.3, 0.28, 0.28], 2);
    this.addTrap({ kind: 'logs', id: 'gimmick-logs-drop', floor, rope: { c: add(floor, [0, 3.55, 0]), s: [0.22, 1.1, 0.22] }, bundle: add(floor, [0, 2.7, 0]), fall: 2.5 });
  },

  /** Powder kegs stacked by the keep, a red X on each. */
  powderKegs(door, rng) {
    const floor = this.findSpot(door, rng, 12, 1.8, 12, [1.9, 1.5, 1.3]);
    if (!floor) return;
    this.addTrap({ kind: 'kegs', id: 'gimmick-kegs', floor, kegs: [[-0.4, 0, 0], [0.4, 0, 0], [0, 0.92, 0]] });
  },

  // --- Second ways in and night torches (FortAtmosphere.cs) ---------------------------------------------------------
  // wallSites, siteCentre and openSite are fortMaze.js's (FortAtmosphere.cs WallSites): { Cell, Out, Thick, Top }.
  planSecondEntrance() {
    this.breachSites = []; this.posternSites = [];
    if (!this.flag('secondWays') || this.Plan.Town) return;
    const P = this.Plan, gate = P.Buildings.find((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === P.MainGateStep);
    const rot = yawQ(gate.Yaw ?? 0), turned = (gate.Yaw ?? 0) % 180 !== 0;
    this.Courtyard = add(this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2), qrot(rot, scl(FORWARD, ((turned ? gate.Width : gate.Depth) * this.S) / 2 + 3)));
    this.insideWalls(this.Courtyard);   // fixes the courtyard flood before any wall cell opens
    const sites = this.wallSites();
    if (!sites.length) return;
    this.originalKinds = P.Cells.slice();
    const way = secondWayKind(this.LocationId >>> 0, this.dungeonType);
    if (way === 'breaches') {
      for (const s of sites) {
        if (this.breachSites.length === 2) break;
        if (this.breachSites.some((b) => Math.hypot(b.Cell[0] - s.Cell[0], b.Cell[1] - s.Cell[1]) < 8)) continue;
        this.breachSites.push(s); this.openSite(s);
      }
    } else if (way === 'postern') { this.posternSites.push(sites[0]); this.openSite(sites[0]); }
  },
  buildSecondEntrance() {
    if (!this.flag('secondWays') || this.Plan.Town) return;
    for (const s of this.breachSites ?? []) this.breach(s);
    for (const s of this.posternSites ?? []) this.postern(s);
    if (!this.Undead && !this.posternSites?.length) { const sites = this.wallSites(); if (sites.length) this.climbRope(sites[0]); }
  },
  wasMerloned(s) { const c = [s.Cell[0] + s.Out[0] * (s.Thick - 1), s.Cell[1] + s.Out[1] * (s.Thick - 1)], k = this.originalKinds?.[c[1] * this.Plan.Width + c[0]] ?? 0; return k === 12 || k === 13 ? c : null; },
  postern(site) {
    const S = this.S, mid = this.siteCentre(site), outward = [site.Out[0], 0, site.Out[1]], deep = S * site.Thick;
    const turn = lookRotation(outward), door = Math.min(2.5, site.Top - 0.7);
    this.Box('Postern lintel', add(mid, [0, (door + site.Top) / 2, 0]), [S, site.Top - door, deep], 0, null, turn);
    for (const side of [-1, 1]) this.Box('Postern jamb', add(mid, qrot(turn, [side * (S / 2 - 0.15), door / 2 - 0.1, 0])), [0.3, door + 0.2, deep], 1, null, turn);
    const oc = this.wasMerloned(site);
    if (oc) this.Box('Curtain merlon', this.cell(oc[0] + 0.5, site.Top + 0.55, oc[1] + 0.5), [0.48, 1.1, 0.6]);
    const at = add(add(mid, scl(outward, deep / 2 - 0.12)), [0, door / 2 - 0.1, 0]);
    this.addTrap({ kind: 'postern', id: `postern-${site.Cell[0]}-${site.Cell[1]}`, at, yaw: yawOf(scl(outward, -1)), size: [S - 0.6, door - 0.1, 0.16], hits: 3, lock: 6,
      text: 'A rotten door bars this narrow postern.' });
  },
  climbRope(site) {
    const S = this.S, outward = [site.Out[0], 0, site.Out[1]], along = [site.Out[1], 0, site.Out[0]];
    const foot = add(add(this.siteCentre(site), scl(outward, (S * site.Thick) / 2 + 0.05)), scl(along, S / 2));
    this.Box('Climbing rope', add(add(foot, [0, (site.Top + 0.1) / 2, 0]), scl(outward, 0.04)), [0.05, site.Top + 0.1, 0.05], 2, null, null, { solid: false });
    for (let y = 0.5; y < site.Top; y += 0.45) this.Box('Climbing rope knot', add(add(foot, [0, y, 0]), scl(outward, 0.04)), [0.1, 0.1, 0.1], 2, null, null, { solid: false });
    this.Box('Grapnel', add(add(foot, [0, site.Top + 0.08, 0]), scl(outward, -0.35)), [0.1, 0.1, 0.75], 4, null, lookRotation(outward), { solid: false });
    this.addTrap({ kind: 'rope', id: `rope-${site.Cell[0]}-${site.Cell[1]}`, at: foot, height: site.Top + 1.15, yaw: yawOf(outward), width: 0.4 });
  },
  breach(site) {
    const S = this.S, deep = S * site.Thick, mid = this.siteCentre(site), outward = [site.Out[0], 0, site.Out[1]], along = [site.Out[1], 0, site.Out[0]];
    const rng = fortRng((this.LocationId * 31 + site.Cell[0] * 7 + site.Cell[1]) >>> 0), r = (a, b) => a + rng() * (b - a);
    const stump = r(0.9, 1.6);
    this.Box('Breach stump', add(mid, [0, stump / 2 - 0.2, 0]), [S, stump + 0.2, deep], 0, null, lookRotation(outward));
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const h = r(site.Top * 0.35, site.Top - 0.8);
      this.Box('Breach broken edge', add(add(add(mid, scl(along, side * (S / 2 - 0.25))), scl(outward, r(-deep / 2 + 0.3, deep / 2 - 0.3))), [0, h / 2, 0]), [0.5, h, 0.6], 0, null, lookRotation(along));
    }
    for (let k = 0; k < 9; k++) {
      const side = k % 2 === 0 ? 1 : -1, dd = r(deep / 2, deep / 2 + 2.4), size = r(0.3, 0.75);
      this.Box('Breach rubble', add(add(add(mid, scl(outward, side * dd)), scl(along, r(-1.4, 1.4))), [0, size * 0.35, 0]), [size * 1.3, size * 0.7, size], 0, null, euler(r(-12, 12), r(0, 360), r(-12, 12)));
    }
    const count = Math.round(deep / 0.4), alongX = along[0] !== 0;
    const pieces = Array.from({ length: count }, (_, i) => ({ c: scl(outward, -deep / 2 + 0.2 + i * 0.4), s: alongX ? [S + 0.5, 0.08, 0.36] : [0.36, 0.08, S + 0.5] }));
    this.addTrap({ kind: 'breachBoards', id: `breach-boards-${site.Cell[0]}-${site.Cell[1]}`, at: add(mid, [0, site.Top - 0.08, 0]), pieces, delay: 0.7 });
  },
  buildNightTorches() {
    if (!this.flag('secondWays')) return;
    const P = this.Plan;
    let placed = 0;
    for (let z = 0; z < P.Depth && placed < 14; z++) for (let x = 0; x < P.Width && placed < 14; x++) {
      const k = P.Cells[z * P.Width + x];
      if ((k !== 10 && k !== 12) || (x * 7 + z * 3) % 4 !== 0) continue;
      for (const s of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + s[0], nz = z + s[1];
        if (nx < 0 || nz < 0 || nx >= P.Width || nz >= P.Depth || P.Cells[nz * P.Width + nx] !== 0 || !this.insideWalls(this.cell(nx + 0.5, 0, nz + 0.5))) continue;
        const face = this.cell(x + 0.5 + s[0] * 0.5, 0, z + 0.5 + s[1] * 0.5);
        this.kit.flat('Wall torch', 210, 18, add(face, [s[0] * 0.22, 2.3, s[1] * 0.22]));
        placed++; break;
      }
    }
    for (const g of P.Buildings.filter((b) => b.Kind >= 40 && b.Kind <= 43)) {
      const p = this.cell(g.X + g.Width / 2, 0, g.Z + g.Depth / 2), rot = yawQ(g.Yaw ?? 0), d = ((g.Yaw ?? 0) % 180 !== 0 ? g.Width : g.Depth) * this.S;
      for (const face of [-1, 1]) for (const side of [-1, 1]) this.kit.flat('Gatehouse torch', 210, 18, add(p, qrot(rot, [side * 2.35, 2.4, face * (d / 2 + 0.22)])));
    }
  },

  // --- Dungeon entrances (FortEntrances.cs) -------------------------------------------------------------------------
  entranceSpot(size) {
    const keep = this.trapKeep;
    if (!keep) return null;
    const k = this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2), tries = [];
    for (let x = -this.HalfX + 7; x <= this.HalfX - 7; x += 2) for (let z = -this.HalfZ + 7; z <= this.HalfZ - 7; z += 2) tries.push([x, 0, z]);
    const score = (q) => -len(sub(q, this.Courtyard)) * 0.3 + Math.abs(len(sub(q, k)) - 12);
    tries.sort((a, b) => score(a) - score(b));
    const segment = (p, a, b) => { const ab = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[2] - a[2]) * ab[2]) / Math.max(1e-6, ab[0] * ab[0] + ab[2] * ab[2]))); return Math.hypot(p[0] - a[0] - ab[0] * t, p[2] - a[2] - ab[2] * t); };
    for (const p of tries) {
      if (len(sub(p, k)) < 8 || len(sub(p, this.Courtyard)) < 7) continue;
      if (this.Plan.Paths.some((q) => segment(p, q.Start, q.End) < Math.max(size[0], size[2]) / 2 + 1.6)) continue;
      if (!this.clear(add(p, [0, size[1] / 2 + 0.15, 0]), add(size, [1.2, 0, 1.2]))) continue;
      return { at: p, yaw: yawOf(scl(p, -1)) };
    }
    return null;
  },
  /** FortEntrances.cs BuildStyledEntrance; false keeps the plain keep trapdoor (fortFeatures.js). */
  buildStyledEntrance(keep) {
    if (!this.flag('entrances')) return false;
    const P = this.Plan;
    let style = P.Entrance || 'Keep';
    if (style === 'Keep' && !P.Sealed) return false;
    let spot = null;
    if (style !== 'Keep') { spot = this.entranceSpot(style === 'Mausoleum' ? [4.6, 4.2, 5.6] : [5.4, 3.0, 5.0]); if (!spot) style = 'Keep'; }
    this.EntranceStyle = style;
    if (style === 'Keep') {
      const w = keep.Width * this.S, d = keep.Depth * this.S;
      const p = add(this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2), [-w / 2 + 4.5, 0, -d / 2 + 5.1]), root = { pos: p, rot: QI };
      this.Box('Cellar hatch frame', [0, 0.075, 0], [1.7, 0.07, 1.7], 1, root, null, { solid: false });
      this.CellarDoor = this.Box('Cellar trapdoor', [0, 0.12, 0], [1.3, 0.06, 1.3], 2, root);
      this.entranceDoor(root, [0, 0.12, 0], [1.5, 0.14, 1.5], P.Sealed ? 0.95 : 0.85);   // beside the hatch (and its boards), not on it
      this.kit.flat('Cellar lantern', 210, 21, add(p, [1.3, 0, 0.6]));
      if (P.Sealed) this.nailedBoards(root, [0, 0.22, 0], [1.9, 0.12, 1.9], true);
      return true;
    }
    const root = { pos: spot.at, rot: yawQ(spot.yaw + 180), yaw: spot.yaw + 180 };   // local -z faces the court
    if (style === 'Mausoleum') this.mausoleum(root); else if (style === 'Mine') this.mineAdit(root); else this.ruinVault(root);
    return true;
  },
  /** `clear`: how far before the door's centre its threshold ends (the boards' outer face, the hatch's rim), where the
   *  way out lands the player instead of on or behind them (enterExit.js dungeonEntranceLanding). */
  entranceDoor(root, centre, size, clear = 0) {
    const n = qrot(root.rot, BACK);
    this.hooks.doors.push({ kind: 'cellar', name: 'Cellar entrance', pos: root.pos, rot: QI, centre: qrot(root.rot, centre), size: turnedSize(size, root.rot), normal: n, clear });
  },
  nailedBoards(root, centre, cover, flatBoards) {
    this.addTrap({ kind: 'boards', id: 'cellar-boards', at: add(root.pos, qrot(root.rot, centre)), yaw: yawOf(qrot(root.rot, FORWARD)), size: cover, flat: flatBoards, hits: 7, lock: 10, difficulty: 10,
      text: 'Boards are nailed fast over the way down. Whoever holds this fort wants what is below kept there.' });
  },
  mausoleum(root) {
    const w = 4.2, d = 5.2, h = 3.2, door = 1.4, doorH = 2.3, B = (n, c, s, m, q = null) => this.Box(n, c, s, m, root, q);
    B('Mausoleum plinth', [0, 0.15, 0], [w + 0.5, 0.3, d + 0.5], 1);
    B('Mausoleum step', [0, 0.08, -d / 2 - 0.55], [2.2, 0.16, 0.7], 1);
    B('Mausoleum back wall', [0, 0.3 + h / 2, d / 2 - 0.25], [w, h, 0.5], 0);
    for (const s of [-1, 1]) {
      B('Mausoleum side wall', [s * (w / 2 - 0.25), 0.3 + h / 2, 0], [0.5, h, d], 0);
      B('Mausoleum front pier', [s * (door / 2 + (w / 2 - door / 2) / 2), 0.3 + h / 2, -d / 2 + 0.25], [w / 2 - door / 2, h, 0.5], 0);
      B('Mausoleum pilaster', [s * (w / 2 - 0.1), 0.3 + h / 2, -d / 2 - 0.05], [0.36, h + 0.1, 0.2], 1);
    }
    B('Mausoleum lintel', [0, 0.3 + doorH + (h - doorH) / 2, -d / 2 + 0.25], [door + 0.02, h - doorH, 0.5], 1);
    B('Mausoleum roof slab', [0, 0.3 + h + 0.15, 0], [w + 0.4, 0.3, d + 0.4], 1);
    this.kit.cone('Mausoleum roof', root.pos, ((w + 0.2) / 2) * 1.41, 4, 45 + root.yaw, 0.3 + h + 0.3, 0.3 + h + 1.6, 1);
    this.Box('Mausoleum dark', [0, 0.3 + doorH / 2, -d / 2 + 0.55], [door, doorH, 0.06], 6, root, null, { solid: false });
    this.CellarDoor = B('Mausoleum iron door', [0, 0.3 + doorH / 2, -d / 2 + 0.3], [door - 0.06, doorH - 0.04, 0.08], 4);
    this.entranceDoor(root, [0, 0.3 + doorH / 2, -d / 2 + 0.3], [door + 0.1, doorH, 0.6], this.Plan.Sealed ? 0.42 : 0);   // the boards' face: 0.32 + 0.1 out
    if (this.Plan.Sealed) this.nailedBoards(root, [0, 0.3 + doorH / 2, -d / 2 - 0.02], [door + 0.5, doorH * 0.9, 0.2], false);
  },
  mineAdit(root) {
    const w = 5.0, d = 4.6, mouth = 1.9, mouthH = 2.3, B = (n, c, s, m, q = null, o = {}) => this.Box(n, c, s, m, root, q, o), off = { solid: false };
    B('Mine rock mound', [0, 1.3, 0.5], [w, 2.6, d - 0.6], 10, euler(-6, 0, 3));
    B('Mine rock shoulder', [-1.4, 2.4, 1.0], [2.6, 1.6, 2.6], 10, euler(8, 30, -6));
    for (const s of [-1, 1]) B('Mine timber post', [s * (mouth / 2 + 0.15), mouthH / 2, -d / 2 + 0.15], [0.3, mouthH, 0.3], 2);
    B('Mine timber lintel', [0, mouthH + 0.15, -d / 2 + 0.15], [mouth + 0.9, 0.3, 0.34], 2);
    B('Mine mouth dark', [0, mouthH / 2, -d / 2 + 0.6], [mouth, mouthH, 0.06], 6, null, off);
    for (const s of [-1, 1]) B('Mine cart rail', [s * 0.45, 0.04, -d / 2 - 1.3], [0.08, 0.08, 2.8], 4, null, off);
    for (let i = 0; i < 4; i++) B('Mine rail sleeper', [0, 0.02, -d / 2 - 0.2 - i * 0.75], [1.3, 0.05, 0.22], 2, null, off);
    this.kit.flat('Mine lantern', 210, 21, add(root.pos, qrot(root.rot, [mouth / 2 + 0.6, 0, -d / 2 - 0.3])));
    this.CellarDoor = B('Mine door', [0, mouthH / 2, -d / 2 + 0.5], [mouth - 0.1, mouthH - 0.1, 0.08], 2);
    this.entranceDoor(root, [0, mouthH / 2, -d / 2 + 0.5], [mouth + 0.1, mouthH, 0.6]);
  },
  ruinVault(root) {
    const w = 4.6, d = 4.4, mouth = 1.6, mouthH = 2.1, B = (n, c, s, m, q = null, o = {}) => this.Box(n, c, s, m, root, q, o);
    B('Vault mound', [0, 0.9, 0.4], [w, 1.8, d - 0.8], 0, euler(-4, 0, 2));
    B('Vault back', [0, 1.5, d / 2 - 0.4], [w - 0.4, 3.0, 0.8], 0, euler(0, 0, -3));
    for (const s of [-1, 1]) {
      const tall = s < 0 ? 2.9 : 2.2;
      B('Vault pier', [s * (mouth / 2 + 0.35), tall / 2, -d / 2 + 0.35], [0.7, tall, 0.7], 0);
      B('Vault rubble', [s * (mouth / 2 + 1.3), 0.25, -d / 2 - 0.4], [0.8, 0.5, 0.6], 0, euler(8, s * 25, 6));
    }
    B('Vault broken arch', [-0.25, mouthH + 0.35, -d / 2 + 0.35], [mouth + 0.9, 0.5, 0.7], 1, euler(0, 0, -7));
    B('Vault mouth dark', [0, mouthH / 2, -d / 2 + 0.75], [mouth, mouthH, 0.06], 6, null, { solid: false });
    for (let i = 0; i < 3; i++) B('Vault step', [0, (2 - i) * 0.05 + 0.04, -d / 2 - 0.25 - i * 0.45], [mouth + 0.3, 0.08 + (2 - i) * 0.1, 0.45], 1);
    this.CellarDoor = B('Vault door', [0, mouthH / 2, -d / 2 + 0.6], [mouth - 0.1, mouthH - 0.1, 0.08], 2);
    this.entranceDoor(root, [0, mouthH / 2, -d / 2 + 0.6], [mouth + 0.1, mouthH, 0.6], this.Plan.Sealed ? 0.65 : 0);   // the boards' face: 0.55 + 0.1 out
    if (this.Plan.Sealed) this.nailedBoards(root, [0, mouthH / 2, -d / 2 + 0.05], [mouth + 0.6, mouthH * 0.9, 0.2], false);
  },

  /** FortLevel.cs Gate: the main portcullis on a Dungeon Systems mover (shut in hostile forts, open in towns); its
   *  drawn grille and the outer winch's planks leave the fort's mesh for the trap host. */
  liftPortcullis() {
    const gate = this.hooks.gates.find((g) => g.name === 'south-portcullis');
    if (!gate) return;
    for (const b of this.kit.boxes) if (b.moving === 'portcullis' || b.moving === 'outer-winch-planks') b.seen = false;
    const planks = this.hooks.barricades.find((h) => h.name === 'outer-winch-planks');
    const winches = this.hooks.winches.filter((h) => h.name === 'Outer gate winch' || h.name === 'Inner gate winch' || h.name === 'Roof gate winch');
    this.addTrap({ kind: 'portcullis', id: 'south-portcullis', at: gate.at, yaw: gate.yaw, travel: gate.travel, lift: gate.lift, open: !!gate.town,
      winches: winches.map((h) => ({ at: h.at, outer: h.name === 'Outer gate winch' })),
      planks: planks && !gate.town ? { at: planks.at, yaw: yawOf(qrot(planks.rot, FORWARD)), size: planks.size, hits: planks.hits, lock: planks.lock } : null });
  },

  /** FortLadders.cs: the fort's ladders, each snappable unless it is the only way to its landing. Here a ladder landing
   *  on a full curtain walk is in the walls' one open group (the walk reaches the rampart stair); every other ladder
   *  (keep roof, towers, bell) is the only way up and never snaps. */
  planFortLadders() {
    if (this.Plan.Town) { for (const l of this.hooks.ladders) if (l.at && !l.moving) this.addTrap({ kind: 'ladder', id: `ladder-${this.traps?.length ?? 0}`, at: l.at, height: l.height, yaw: l.yaw ?? 0, width: l.width ?? 0.6, snappable: false }); return; }
    const list = this.hooks.ladders.filter((l) => l.at && !l.moving && l.height >= 0.6 && l.height <= 30);
    const walks = list.map((l) => {
      const top = add(l.at, qrot(yawQ(l.yaw ?? 0), [0, l.height, -0.6]));
      return this.WalkCell(top) && top[1] > 5 ? { joined: [], open: true } : null;
    });
    const gate = this.Arrival ?? [0, 0, 0];
    const { group } = ladderGroups(walks, list.map((l) => dist2(l.at, gate)));
    list.forEach((l, i) => this.addTrap({ kind: 'ladder', id: `ladder-${i}`, at: l.at, height: l.height, yaw: l.yaw ?? 0, width: l.width ?? 0.6, snappable: group[i] !== -1 }));
  },
};

