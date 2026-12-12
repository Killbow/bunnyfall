// BUNNYFALL: Forts of Daggerfall, the port of FortApron.cs (the keep's apron). Authored yards stacked the smithy, camp,
// market stall, yard feature and their dressing in front of the keep door; before the yard is built, every such group
// in the keep's apron moves, dressing and all, to open court ground away from the walls, the paths and the other
// groups. Mixed into FortLevel (fortLevel.js).
import { add, sub, scl, norm } from './fortKit.js';
import { fortRng, rngNext, flatXZ, fortPieces } from './fortGalleries.js';

export const MOVABLE_FEATURES = ['Well', 'Memorial', 'SupplyRack', 'Training', 'Ruin'];

const flatLen = (v) => Math.hypot(v[0], v[2]);
/** FortTowers.cs DistanceToSegment, on the ground plane. */
export function distanceToSegment(p, a, b) {
  const ab = [b[0] - a[0], 0, b[2] - a[2]], l2 = ab[0] * ab[0] + ab[2] * ab[2];
  const t = l2 < 1e-6 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * ab[0] + (p[2] - a[2]) * ab[2]) / l2));
  return Math.hypot(p[0] - (a[0] + ab[0] * t), p[2] - (a[2] + ab[2] * t));
}
/** Unity's Rect.Overlaps for [x, z, width, depth] rects. */
const rectsOverlap = (a, b) => b[0] + b[2] > a[0] && b[0] < a[0] + a[2] && b[1] + b[3] > a[1] && b[1] < a[1] + a[3];
/** Unity's Bounds.SqrDistance: squared distance from a point to bounds [minX, minY, minZ, maxX, maxY, maxZ]. */
function sqrDistance(r, p) {
  let d = 0;
  for (let a = 0; a < 3; a++) { const v = p[a] < r[a] ? r[a] - p[a] : p[a] > r[3 + a] ? p[a] - r[3 + a] : 0; d += v * v; }
  return d;
}

export const apronParts = {
  /** The ground in front of the keep's door (Keep() always opens the south face). */
  inKeepApron(p, radius) {
    const P = this.Plan;
    if (P.Scenario === 'Daedric' || P.Scenario === 'OrcHold') return false;   // no keep door there (shrine, longhouse)
    const keep = P.Buildings.find((b) => b.Kind === 38);
    if (!keep) return false;
    const door = this.cell(keep.X + keep.Width / 2, 0, keep.Z);
    return Math.abs(p[0] - door[0]) < (keep.Width * this.S) / 2 + 1.5 + radius && p[2] > door[2] - 11 - radius && p[2] < door[2] + 0.5;
  },

  /**
   * FortSoldiers.cs SoldierSlots: the decorations a town's soldiers take (half of its residents; three quarters at the
   * Mages' retreat). Pure plan reading; the soldiers themselves are a later phase.
   * @returns {Set<number>}
   */
  soldierSlots() {
    if (this._soldierSlots) return this._soldierSlots;
    const P = this.Plan, slots = new Set();
    this._soldierSlots = slots;
    const mages = P.Special === 'MagesRetreat';
    if (!P.Town || P.Special === 'Karen' || !P.Decorations) return slots;
    const D = P.Decorations;
    const folk = D.map((_, i) => i).filter((i) => !D[i].Civilian && (D[i].Faction ?? 0) !== 0 && !D[i].Model && !D[i].BannerMaterial);
    const residents = folk.filter((i) => D[i].Faction !== 510);   // 510 = The Merchants
    const count = mages ? Math.trunc((residents.length * 3 + 3) / 4) : Math.min(residents.length, Math.trunc((folk.length + 1) / 2));
    for (let k = 0; k < count; k++) slots.add(residents[Math.trunc((k * residents.length) / Math.max(1, count))]);
    return slots;
  },

  /**
   * FortSpecial.cs YardSpots: free yard ground inside the curtain, off the paving, stairs and floors, clear of every
   * built thing by `clear` metres, on a `spacing` grid.
   */
  apronYardSpots(clear, spacing) {
    const P = this.Plan, S = this.S, W = P.Width;
    let wallCells = [];
    for (let i = 0; i < P.Cells.length; i++) if (P.Cells[i] >= 10 && P.Cells[i] <= 13) wallCells.push(i);
    if (!wallCells.length) wallCells = [0, P.Cells.length - 1];   // an authored yard; its buildings still block
    const xs = wallCells.map((i) => i % W), zs = wallCells.map((i) => Math.floor(i / W));
    const x0 = Math.min(...xs) + 1.5, x1 = Math.max(...xs) - 0.5, z0 = Math.min(...zs) + 1.5, z1 = Math.max(...zs) - 0.5;
    const blocked = [];
    for (const p of fortPieces(this)) if (p.ref && (p.ref.seen ?? true) && p.r[4] - p.r[1] > 0.25 && p.r[1] < 2.5) blocked.push(p.r);
    const rects = this.paving.concat(this.pavingCuts), walled = this.insideWalls(this.Courtyard), spots = [];
    for (let x = x0; x <= x1; x += spacing / S) for (let z = z0; z <= z1; z += spacing / S) {
      const p = this.cell(x, 0.06, z), foot = [p[0] - clear, p[2] - clear, clear * 2, clear * 2];
      if (rects.some((r) => rectsOverlap(r, foot))) continue;
      if (this.inKeepApron(p, clear) || this.beforeTowerDoor?.(p, clear)) continue;   // gimmicks no longer crowd the keep door
      if (walled && !this.insideWalls(p)) continue;   // not in a pocket behind a curtain
      const w = add(p, [0, 1, 0]);
      if (blocked.some((b) => sqrDistance(b, w) < clear * clear)) continue;
      spots.push(p);
    }
    return spots;
  },

  spreadKeepApron() {
    const P = this.Plan;
    this.ApronGroupsMoved ??= 0; this.ApronGroupsLeft ??= 0;
    if (!P.Buildings.some((b) => b.Kind === 38)) return;
    const decor = P.Decorations ?? [];
    const claimed = new Set(), moving = [], fixedOnes = [];
    const ground = (i) => decor[i].Position[1] < 1 && !decor[i].BannerMaterial;
    const anchor = (at, r, shift) => {
      const g = { centre: at, radius: r, shift, items: [] };
      if (!this.inKeepApron(at, 0)) { fixedOnes.push(g); return; }
      for (let i = 0; i < decor.length; i++) {
        if (claimed.has(i) || !ground(i)) continue;
        const d = flatLen(sub(decor[i].Position, at));
        if (d < r + 1.5) { g.items.push(i); claimed.add(i); g.radius = Math.max(g.radius, d + 0.7); }
      }
      moving.push(g);
    };
    for (const key of ['Smithies', 'MarketStalls', 'Camps']) {
      const list = P[key], r = key === 'Smithies' ? 3.6 : key === 'MarketStalls' ? 3.2 : 2.0;
      if (list) for (let k = 0; k < list.length; k++) anchor(list[k], r, (d) => { list[k] = add(list[k], d); });
    }
    if (P.Feature && MOVABLE_FEATURES.includes(P.Feature.Style)) anchor(P.Feature.Position, 2.2, (d) => { P.Feature.Position = add(P.Feature.Position, d); });
    // Loose dressing in the apron (a wagon and its barrels): clusters of two or more ground props move as one. People
    // stay (soldier posts, residents), and so do path lights.
    const soldiers = this.soldierSlots();
    const loose = decor.map((_, i) => i).filter((i) => !claimed.has(i) && ground(i) && !decor[i].Faction && !soldiers.has(i)
      && this.inKeepApron(decor[i].Position, 0) && P.Paths.every((p) => distanceToSegment(decor[i].Position, p.Start, p.End) > p.Width / 2 + 0.8));
    while (loose.length) {
      const cluster = [loose.shift()];
      for (let n = 0; n < cluster.length; n++) {
        for (const j of loose.filter((q) => flatLen(sub(decor[q].Position, decor[cluster[n]].Position)) < 2.5)) { cluster.push(j); loose.splice(loose.indexOf(j), 1); }
      }
      if (cluster.length < 2 && !decor[cluster[0]].Model) continue;
      let c = [0, 0, 0];
      for (const i of cluster) c = add(c, decor[i].Position);
      c = scl(c, 1 / cluster.length); c[1] = 0;
      moving.push({ centre: c, radius: 0.8 + Math.max(...cluster.map((i) => flatLen(sub(decor[i].Position, c)))), shift: () => {}, items: cluster });
    }
    if (!moving.length) return;
    // Everything that stays is an obstacle: groups outside the apron and the dressing left on the ground ([x, z, radius]).
    const taken = fixedOnes.map((g) => [g.centre[0], g.centre[2], g.radius]);
    for (let i = 0; i < decor.length; i++) if (ground(i) && !moving.some((g) => g.items.includes(i))) taken.push([decor[i].Position[0], decor[i].Position[2], 0.6]);
    for (const plot of P.DesertPlots ?? []) taken.push([plot.Position[0], plot.Position[2], 3.5]);   // built after the yard
    if (P.Feature && !MOVABLE_FEATURES.includes(P.Feature.Style)) taken.push([P.Feature.Position[0], P.Feature.Position[2], 3.5]);
    if (P.HasBarracks) taken.push([P.BarracksPosition[0], P.BarracksPosition[2], 7.5]);
    for (const tree of P.Scenery ?? []) taken.push([tree.Position[0], tree.Position[2], 1.0]);
    if (P.Scenario === 'Pools') {   // two reflecting pools from the gate court to the keep, 5-9 m either side
      const keep = P.Buildings.find((b) => b.Kind === 38), k = this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2);
      const run = flatXZ(sub(k, this.Courtyard)), rn = norm(run), side = [rn[2], 0, -rn[0]], rl = flatLen(run);   // Cross(up, run)
      for (let d = 0; d < rl; d += 2.5) for (const sgn of [-1, 1]) { const q = add(add(this.Courtyard, scl(rn, d)), scl(side, sgn * 7)); taken.push([q[0], q[2], 3.0]); }
    }
    const solid = [];   // wall, tower and gatehouse cells: galleries and ladders need the ground beside them
    for (let i = 0; i < P.Cells.length; i++) { const k = P.Cells[i]; if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43)) solid.push(this.cell((i % P.Width) + 0.5, 0, Math.floor(i / P.Width) + 0.5)); }
    const rng = fortRng(this.LocationId * 17 + 5);
    for (const g of moving.slice().sort((a, b) => b.radius - a.radius)) {
      const r = g.radius, yard = this.apronYardSpots(Math.min(r, 3.8), 1.2);
      const room = (s) => (taken.length ? Math.min(...taken.map((t) => Math.hypot(s[0] - t[0], s[2] - t[1]) - t[2] - r)) : 99);
      // Strict margins first; a small or crowded yard gets a second, tighter try.
      let scored = [];
      for (const m of [[3.2, 0.4, 5], [1.2, 0.1, 3]]) {
        scored = yard.filter((s) => !this.inKeepApron(s, r) && this.insideWalls(s) && flatLen(sub(s, this.Courtyard)) > r + m[2]
          && P.Paths.every((p) => distanceToSegment(s, p.Start, p.End) > p.Width / 2 + r + m[1])
          && (P.Enemies ?? []).every((e) => flatLen(sub(e.Position, s)) > r + 1)
          && (P.Chests ?? []).every((e) => flatLen(sub(e.Position, s)) > r + 1)
          && solid.every((w) => flatLen(sub(w, s)) > r + m[0])).map((s) => [s, room(s)]).filter((x) => x[1] >= 0.5);
        if (scored.length) break;
      }
      if (!scored.length) { this.ApronGroupsLeft++; taken.push([g.centre[0], g.centre[2], r]); continue; }
      // Spread: the most room to the nearest neighbour, but any spot with 8 m of room will do.
      const best = Math.max(...scored.map((x) => x[1]));
      const good = scored.filter((x) => x[1] >= Math.min(best, 8)), at = good[rngNext(rng, good.length)][0];
      const delta = [at[0] - g.centre[0], 0, at[2] - g.centre[2]];
      g.shift(delta);
      for (const i of g.items) decor[i].Position = add(decor[i].Position, delta);
      taken.push([at[0], at[2], r]);
      this.ApronGroupsMoved++;
    }
  },
};
