// BUNNYFALL: Forts of Daggerfall, placement helpers shared by the scenario, palisade, orc hold and Daedric parts: the
// C#'s System.Random (byte-exact), Clear (FortGimmicks.cs), DistanceToSegment (FortTowers.cs), Curve and CourtSpot
// (FortBatch200.cs), MainGate (FortSpecial.cs), RimNoise (FortSpecial.cs). Plain functions taking the FortLevel, so
// they never clash with the mixed-in methods.
import { NetRandom } from '../../formats/netRuntime.js';
import { add, sub, scl, len, lookRotation, qrot } from './fortKit.js';

/** .NET's `new System.Random(seed)` with its C# method names: Next(max), Next(min, max), NextDouble(). */
export function netRandom(seed) {
  const r = new NetRandom(seed | 0);
  return {
    Next: (a, b) => (b === undefined ? r.next(0, a) : r.next(a, b)),
    NextDouble: () => r.nextDouble(),
  };
}

/** Distance in the ground plane from p to the segment a-b. */
export function distanceToSegment(p, a, b) {
  const abx = b[0] - a[0], abz = b[2] - a[2], l2 = abx * abx + abz * abz;
  const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[2] - a[2]) * abz) / l2));
  return Math.hypot(p[0] - (a[0] + abx * t), p[2] - (a[2] + abz * t));
}

/** FortSpecial.cs RimNoise: the uneven rim of a raised peak. */
export const rimNoise = (radians) => 4.5 + 3.0 * Math.sin(3 * radians + 1.3) + 2.0 * Math.sin(7 * radians + 0.4);

export const mainGate = (lv) => lv.Plan.Buildings.find((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === lv.Plan.MainGateStep);
export const keepBuilding = (lv) => lv.Plan.Buildings.find((b) => b.Kind === 38);
export const buildingCentre = (lv, b) => lv.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2);

const meshBounds = new WeakMap();
function boundsOfMesh(m) {
  let r = meshBounds.get(m);
  if (r && r.n === m.p.length) return r.b;
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.p.length; i += 3) for (let a = 0; a < 3; a++) { const v = m.p[i + a]; if (v < b[a]) b[a] = v; if (v > b[3 + a]) b[3 + a] = v; }
  meshBounds.set(m, { n: m.p.length, b });
  return b;
}
const overlaps = (r, lo, hi) => r[0] <= hi[0] && r[3] >= lo[0] && r[1] <= hi[1] && r[4] >= lo[1] && r[2] <= hi[2] && r[5] >= lo[2];

/**
 * Something the C# placed that this build does not draw (a DET tent, a hung picture) but later Clear calls must still
 * see: an axis-aligned box in the fort's frame.
 */
export function addPhantom(lv, centre, size) {
  (lv.phantoms ??= []).push([centre[0] - size[0] / 2, centre[1] - size[1] / 2, centre[2] - size[2] / 2, centre[0] + size[0] / 2, centre[1] + size[1] / 2, centre[2] + size[2] / 2]);
}

/**
 * FortGimmicks.cs Clear: nothing solid or drawn inside the axis-aligned box `centre` +- `size`/2, apart from the named
 * pieces. Unity's bounds test is inclusive, so touching counts. Flats and models count by a rough size.
 */
export function clear(lv, centre, size, ...allowed) {
  const lo = sub(centre, scl(size, 0.5)), hi = add(centre, scl(size, 0.5)), skip = new Set(allowed);
  const kit = lv.kit;
  for (const b of kit.boxes) if ((b.seen || b.solid) && !skip.has(b.name) && overlaps(kit.bounds(b), lo, hi)) return false;
  for (const m of kit.meshes) if ((m.seen || m.solid) && !skip.has(m.name) && overlaps(boundsOfMesh(m), lo, hi)) return false;
  for (const f of kit.flats) if (!skip.has(f.name) && overlaps([f.at[0] - 0.25, f.at[1], f.at[2] - 0.25, f.at[0] + 0.25, f.at[1] + 1.2, f.at[2] + 0.25], lo, hi)) return false;
  for (const m of kit.models) { const h = m.width / 2; if (!skip.has(m.name) && overlaps([m.at[0] - h, m.at[1], m.at[2] - h, m.at[0] + h, m.at[1] + 2, m.at[2] + h], lo, hi)) return false; }
  for (const r of lv.phantoms ?? []) if (overlaps(r, lo, hi)) return false;
  return true;
}

/**
 * FortBatch200.cs Curve: a curved member from `a` through `segments` steps of `step`, each step turned by `bend`.
 * @returns {any[]} the boxes
 */
export function curve(lv, name, a, step, bend, segments, thick, taper, surface = 2) {
  const out = [];
  for (let i = 0; i < segments; i++) {
    const b = add(a, step), t = Math.max(0.05, thick - i * taper);
    out.push(lv.Box(name, scl(add(a, b), 0.5), [t, t, len(step) + t * 0.6], surface, null, lookRotation(step), { solid: false }));
    a = b; step = qrot(bend, step);
  }
  return out;
}

/** FortApron.cs InKeepApron: the open ground before the keep's south door. */
export function inKeepApron(lv, p, radius) {
  if (typeof lv.inKeepApron === 'function') return lv.inKeepApron(p, radius);
  const P = lv.Plan;
  if (P.Scenario === 'Daedric' || P.Scenario === 'OrcHold') return false;
  const keep = keepBuilding(lv);
  if (!keep) return false;
  const door = lv.cell(keep.X + keep.Width / 2, 0, keep.Z);
  return Math.abs(p[0] - door[0]) < (keep.Width * lv.S) / 2 + 1.5 + radius && p[2] > door[2] - 11 - radius && p[2] < door[2] + 0.5;
}

/**
 * FortBatch200.cs CourtSpot: a free court spot (off paths, nothing in the way), at least `margin` in from the plan's
 * edge. @returns {number[] | null} the spot, or null after 140 tries
 */
export function courtSpot(lv, rng, room, margin, ok = null, offPaths = true) {
  const P = lv.Plan, reach = Math.max(room[0], room[2]) / 2;
  for (let tries = 0; tries < 140; tries++) {
    const q = [(rng.NextDouble() * 2 - 1) * (lv.HalfX - margin), 0, (rng.NextDouble() * 2 - 1) * (lv.HalfZ - margin)];
    if (ok && !ok(q)) continue;
    if (offPaths && (P.Paths ?? []).some((p) => distanceToSegment(q, p.Start, p.End) < reach + 1.2)) continue;
    if (Math.hypot(q[0] - lv.Courtyard[0], q[1] - lv.Courtyard[1], q[2] - lv.Courtyard[2]) < 4) continue;
    if (inKeepApron(lv, q, reach) || (typeof lv.beforeTowerDoor === 'function' && lv.beforeTowerDoor(q, reach))) continue;
    if (!clear(lv, add(q, [0, room[1] / 2 + 0.15, 0]), room)) continue;
    return q;
  }
  return null;
}
