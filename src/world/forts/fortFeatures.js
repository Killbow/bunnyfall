// BUNNYFALL: Forts of Daggerfall, the port of FortFeatures.cs (moats, the keep's cellar entrance, the town noble's rooftop route). Mixed into FortLevel (fortLevel.js).
// The builder draws the moat's water and banks and asks the terrain for the dig (this.terrain.heights, one 'moat-dig'
// record); digging DFU's heightmap, the ground cover over dug dry land (CoverMoat) and outdoor swimming (FortMoatSwim)
// are the pixel build's. Talkable townsfolk, the noble himself and the stall keeper's window are people: a later phase.
import { QI, add, sub, scl, norm, flat, len, BACK, RIGHT, LEFT, FORWARD, DOWN } from './fortKit.js';

export const MOAT_CELL = 20;
export const MOAT_WATER = -0.5, MOAT_DIG = 1.3, MOAT_BANK_TOP = -0.03;

/** Distance from p to the segment a-b, on the ground plane. */
function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dz = b[2] - a[2], d2 = dx * dx + dz * dz;
  const t = d2 < 1e-6 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / d2));
  return Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t);
}

export const featureParts = {
  /** A paved path or the main gate's approach (arrival to courtyard) keeps the ground dry. */
  onCauseway(p) {
    for (const path of this.Plan.Paths) if (segmentDistance(p, path.Start, path.End) <= path.Width / 2 + 0.6) return true;
    return segmentDistance(p, this.Arrival, this.Courtyard) <= 2.4;
  },

  /** A moat point to swim from (fort frame): open water first, a cell whose eight neighbours are moat too. */
  firstMoatPoint() {
    const w = this.Plan.Width, wet = this.wet;
    let first = -1;
    for (let i = 0; wet && i < wet.length; i++) {
      if (!wet[i]) continue;
      if (first < 0) first = i;
      const x = i % w, z = Math.floor(i / w);
      let open = x > 0 && x < w - 1;
      for (let dz = -1; open && dz <= 1; dz++) for (let dx = -1; open && dx <= 1; dx++) { const j = i + dz * w + dx; open = j >= 0 && j < wet.length && wet[j]; }
      if (open) return this.cell(x + 0.5, 0, z + 0.5);
    }
    return first < 0 ? [0, 0, 0] : this.cell((first % w) + 0.5, 0, Math.floor(first / w) + 0.5);
  },

  /** True when a fort-frame point lies over moat water. */
  isMoat(p) {
    if (!this.wet) return false;
    const x = Math.floor((p[0] + this.HalfX) / this.S), z = Math.floor((p[2] + this.HalfZ) / this.S);
    return x >= 0 && z >= 0 && x < this.Plan.Width && z < this.Plan.Depth && this.wet[z * this.Plan.Width + x];
  },

  /**
   * Moats like the canals of Arena in Daggerfall's towns: the climate's water half a metre below the ground, a walkable
   * surface, behind straight soil banks (or the wall's masonry carried down where a wall or tower meets the water).
   */
  buildMoat() {
    const P = this.Plan, W = P.Width, S = this.S;
    this.wet = new Array(W * P.Depth).fill(false);
    this.MoatCells = 0;
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < W; x++) {
      if (P.Cells[z * W + x] === MOAT_CELL && !this.onCauseway(this.cell(x + 0.5, 0, z + 0.5))) { this.wet[z * W + x] = true; this.MoatCells++; }
    }
    if (this.MoatCells === 0) return;
    const p = [], uv = [], cells = [];
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < W; x++) {
      if (!this.wet[z * W + x]) continue;
      cells.push(this.cell(x + 0.5, 0, z + 0.5));
      const c = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([cx, cz]) => this.cell(x + cx, MOAT_WATER, z + cz));
      for (const i of [0, 1, 2, 0, 2, 3]) { p.push(c[i][0], c[i][1], c[i][2]); uv.push(c[i][0] / 6.4, c[i][2] / 6.4); }   // one water tile per 6.4 m
    }
    // The water carries the swimmer (the C# kept it out of the static batch so it could follow the terrain).
    this.kit.tris('Moat water', 7, p, uv, { solid: true, moving: 'moat' });
    // The terrain under and round the moat sinks MOAT_DIG below the fort's ground (FortFeatures.cs DigMoat).
    this.terrain.heights.push({ kind: 'moat-dig', cells, size: S, dig: MOAT_DIG, water: MOAT_WATER });
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < W; x++) {
      if (!this.wet[z * W + x]) continue;
      for (const [nxd, nzd] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + nxd, nz = z + nzd, inside = nx >= 0 && nz >= 0 && nx < W && nz < P.Depth;
        if (inside && this.wet[nz * W + nx]) continue;
        const kind = inside ? P.Cells[nz * W + nx] : 0;
        const wall = (kind >= 10 && kind <= 13) || (kind >= 30 && kind <= 43);
        const top = wall ? -0.1 : MOAT_BANK_TOP, bottom = MOAT_WATER - 0.3, thick = wall ? 0.2 : 0.04;
        const edge = add(this.cell(x + 0.5 + nxd * 0.5, (top + bottom) / 2, z + 0.5 + nzd * 0.5), [(nxd * thick) / 2, 0, (nzd * thick) / 2]);
        this.Box(wall ? 'Moat wall footing' : 'Moat soil bank', edge, nxd !== 0 ? [thick, top - bottom, S] : [S, top - bottom, thick], wall ? 0 : 8, null, null, { solid: false, moving: 'moat' });
      }
    }
  },

  /**
   * A trapdoor on the keep floor is the location's dungeon entrance. Its door goes to hooks.doors as
   * { kind: 'cellar', pos, rot } (fort frame) with the C#'s StaticDoor box (centre, size, normal in that frame).
   */
  buildCellarEntrance(keep) {
    if (!keep) return;
    if (this.buildStyledEntrance?.(keep)) return;   // FortEntrances.cs: mausoleum, ruined vault or boarded hatch
    const S = this.S, w = keep.Width * S, d = keep.Depth * S;
    const p = add(this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2), [-w / 2 + 4.5, 0, -d / 2 + 5.1]);
    const root = { pos: p, rot: QI };
    this.Box('Cellar hatch frame', [0, 0.075, 0], [1.7, 0.07, 1.7], 1, root, null, { solid: false });
    this.CellarDoor = this.Box('Cellar trapdoor', [0, 0.12, 0], [1.3, 0.06, 1.3], 2, root);
    for (const dz of [-0.35, 0.35]) this.Box('Cellar trapdoor strap', [0, 0.155, dz], [1.32, 0.02, 0.1], 4, root, null, { solid: false });
    this.hooks.doors.push({ kind: 'cellar', name: 'Cellar entrance', pos: p, rot: QI, centre: [0, 0.15, 0], size: [1.5, 0.6, 1.5], normal: BACK });
    this.kit.flat('Cellar lantern', 210, 21, add(p, [1.3, 0, 0.6]));
  },

  /**
   * A town keep's noble walks from the stair landing to a clear spot on the roof (by day) and back (by night). The
   * route goes to this.NobleRoute and hooks.spots ({ name: 'noble', route }), fort frame. The round donjon's spiral
   * route needs FortHollowTower.cs's specs; there the route is the roof spot alone.
   */
  findKeepNobleSpot() {
    if (this.NobleRoute) return;
    const P = this.Plan, keep = P.Buildings.find((b) => b.Kind === 38);
    if (!keep) return;
    const centre = this.cell(keep.X + keep.Width / 2, this.KeepTop[1], keep.Z + keep.Depth / 2);
    const route = [];
    if (P.KeepStyle !== 'RoundDonjon' && this.nobleStairFoot) {
      const foot0 = this.nobleStairFoot, heading = norm(flat(sub(this.KeepTop, foot0)));
      if (P.Special === 'Rosencourt') {
        // The corner turrets clip the landings. Stay on the room side of the stair.
        const foot = add(foot0, scl(RIGHT, 0.42));
        route.push(sub(foot, scl(heading, 0.25)), foot, add(this.KeepTop, scl(RIGHT, 0.32)), add(add(this.KeepTop, scl(RIGHT, 0.32)), scl(heading, 0.22)));
      } else route.push(sub(foot0, scl(heading, 0.32)), foot0, this.KeepTop, add(this.KeepTop, scl(heading, 0.45)));
      // Cross the roof from the landing before turning toward the post, clear of the stair cheek.
      route.push([centre[0], this.KeepTop[1], route[route.length - 1][2]]);
      this.extendNobleNightRoute(route, centre);
    }
    for (const offset of [[0, 0, 0], scl(BACK, 2), scl(LEFT, 2), scl(FORWARD, 2), scl(RIGHT, 2)]) {
      const candidate = add(centre, offset);
      const hit = this.kit.raycast(add(candidate, [0, 0.25, 0]), DOWN, 0.42);
      if (!hit || hit.normal[1] < 0.95) continue;
      // The C#'s capsule (0.65 to 1.5 m up, radius 0.6) as a box.
      if (this.kit.checkBox(add(hit.point, [0, 1.075, 0]), [0.6, 1.0, 0.6])) continue;
      route.push(hit.point);
      this.NobleRoute = route;
      this.hooks.spots.push({ name: 'noble', kind: 'person', at: hit.point, route });
      return;
    }
  },

  /** The night post: a clear floor spot by the keep's centre at the landing's level, reached round the stair lanes. */
  extendNobleNightRoute(route, centre) {
    const landing = route[0], c = [centre[0], landing[1], centre[2]];
    for (const offset of [[0, 0, 0], FORWARD, BACK, RIGHT, LEFT]) {
      const post = add(c, offset);
      const hit = this.kit.raycast(add(post, [0, 0.12, 0]), DOWN, 0.24);
      if (!hit || hit.normal[1] < 0.95) continue;
      // Cross the stair lanes at the landing; turn a little earlier if a turret projects into the room.
      const turn = [c[0], landing[1], landing[2]];
      for (const bend of [turn, add(turn, LEFT), add(turn, scl(LEFT, 2))]) {
        if (!this.clearNobleWalk(landing, bend) || !this.clearNobleWalk(bend, post)) continue;
        route.unshift(post, bend);
        return;
      }
    }
  },

  /** The C#'s capsule cast (0.43 to 1.6 m up, radius 0.35), as boxes stepped along the walk. */
  clearNobleWalk(from, to) {
    const path = sub(to, from), l = len(path);
    if (l < 0.01) return true;
    for (let s = 0; s <= l; s += 0.2) {
      const at = add(from, scl(path, s / l));
      if (this.kit.checkBox(add(at, [0, 1.015, 0]), [0.35, 0.935, 0.35])) return false;
    }
    return !this.kit.checkBox(add(to, [0, 1.015, 0]), [0.35, 0.935, 0.35]);
  },
};

// The C# names, for the parts that call them as the partial class did.
Object.assign(featureParts, {
  BuildMoat: featureParts.buildMoat, BuildCellarEntrance: featureParts.buildCellarEntrance, FindKeepNobleSpot: featureParts.findKeepNobleSpot,
  FirstMoatPoint: featureParts.firstMoatPoint, IsMoat: featureParts.isMoat, OnCauseway: featureParts.onCauseway,
});
