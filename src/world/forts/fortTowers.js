// BUNNYFALL: Forts of Daggerfall, the port of FortTowers.cs (tower looks: Machicolated, Round, RoundRoofed, Octagonal, DesertTaper, DesertDome, RoundCorners, HollowCorners). Mixed into FortLevel (fortLevel.js).
// Plan.TowerStyle picks the look; ballista towers (for the roofed and machicolated looks) and the tower the rampart
// stair lands on stay square, since their firing step, ladder and landing need a flat face. The ring meshes (Prism,
// Annulus, Disc, Cone) are the kit's (fortKit.js).
import { FortKit, add, sub, scl, norm, len, dot, lookRotation, FORWARD, BACK, RIGHT, LEFT } from './fortKit.js';
import { HOLLOW_WALL } from './fortHollowTower.js';

export const ROOF_SURFACE = 9;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const isTower = (b) => b.Kind >= 30 && b.Kind <= 34;

/** The C#'s DistanceToSegment, measured flat. */
export function distanceToSegment(p, a, b) {
  const P = [p[0], 0, p[2]], A = [a[0], 0, a[2]], B = [b[0], 0, b[2]], ab = sub(B, A), ab2 = dot(ab, ab);
  const t = ab2 < 1e-6 ? 0 : clamp(dot(sub(P, A), ab) / ab2, 0, 1);
  return len(sub(P, add(A, scl(ab, t))));
}

export const towerParts = {
  styleOf(tower) {
    const P = this.Plan;
    if (P.Special === 'Civita' && tower.Kind === 34) return 'Square';   // the bell tower (fortSpecial.js)
    let style = P.TowerStyle ? P.TowerStyle : 'Square';
    // "RoundCorners" / "HollowCorners": only the big (6-cell) corner towers are drums; smaller ones stay square.
    if (style === 'RoundCorners') style = Math.min(tower.Width, tower.Depth) >= 6 ? 'Round' : 'Square';
    if (style === 'HollowCorners') style = Math.min(tower.Width, tower.Depth) >= 6 ? 'RoundHollow' : 'Square';
    if (style === 'Square') return style;
    if (!this._squareTowers) {
      // Roofed and machicolated looks clash with a ballista's firing step or ladder; open drums take a round step.
      const ts = P.TowerStyle;
      const clash = ts === 'RoundRoofed' || ts === 'Machicolated' || ts === 'HollowCorners' || ts === 'DesertDome' || ts === 'DesertTaper';
      this._squareTowers = new Set(clash ? this.ballistaTowers() : []);
      const run = sub(P.StairTop, P.StairFoot);
      run[1] = 0;
      const lands = add(P.StairTop, scl(norm(run), P.LandingDepth + 0.5));
      for (const t of P.Buildings.filter(isTower)) {
        const lo = this.cell(t.X, 0, t.Z), hi = this.cell(t.X + t.Width, 0, t.Z + t.Depth);
        if (lands[0] > lo[0] - 0.5 && lands[0] < hi[0] + 0.5 && lands[2] > lo[2] - 0.5 && lands[2] < hi[2] + 0.5) this._squareTowers.add(t);
      }
    }
    return this._squareTowers.has(tower) ? 'Square' : style;
  },

  /** Half-size of the open deck square a group of props may use (inside merlons; inscribed in a ring tower). */
  deckHalf(t, alongX) {
    const style = this.styleOf(t), S = this.S;
    if (style === 'Square' || style === 'Machicolated') return ((alongX ? t.Width : t.Depth) * S) / 2 - (0.36 * S + 0.35);
    const radius = ((Math.min(t.Width, t.Depth) * S) / 2) * (style === 'DesertTaper' ? 0.86 : 1);
    return (radius - 1.0) / 1.414;
  },

  styledTower(b, style) {
    const S = this.S, kit = this.kit;
    const x = b.X + b.Width / 2, z = b.Z + b.Depth / 2, c = this.cell(x, 0, z);
    if (style === 'Machicolated') {
      this.SquareTower(b);
      // A corbelled parapet band all round, carried on corbels every 0.9 m.
      this.Box('Tower machicolation', this.cell(x, 5.92, z), [b.Width * S + 0.5, 0.32, b.Depth * S + 0.5], 1);
      for (const face of [RIGHT, LEFT, FORWARD, BACK]) {
        const facesX = face[0] !== 0, half = ((facesX ? b.Width : b.Depth) * S) / 2, length = (facesX ? b.Depth : b.Width) * S;
        const along = facesX ? FORWARD : RIGHT;
        for (let t = -length / 2 + 0.45; t < length / 2 - 0.2; t += 0.9)
          this.Box('Tower corbel', add(add(add(c, scl(face, half + 0.12)), scl(along, t)), [0, 5.6, 0]), facesX ? [0.26, 0.36, 0.22] : [0.22, 0.36, 0.26], 1);
      }
      return;
    }
    const octagon = style === 'Octagonal', roofed = style === 'RoundRoofed' || style === 'RoundHollow';
    const sides = octagon ? 8 : 20, phase = octagon ? 22.5 : 0;
    const apothem = (Math.min(b.Width, b.Depth) * S) / 2;
    let radius = octagon ? apothem / Math.cos(22.5 * D2R) : apothem;
    const hollow = style === 'RoundHollow';
    // Curtain walls end square at the footprint: carry each one on to the drum so no slot opens beside it.
    const joins = [], reach = hollow ? radius - HOLLOW_WALL : 0;
    for (let i = 0; i < b.Depth; i++) { this.towerJoin(b, b.X - 1, b.Z + i, c, joins, reach); this.towerJoin(b, b.X + b.Width, b.Z + i, c, joins, reach); }
    for (let i = 0; i < b.Width; i++) { this.towerJoin(b, b.X + i, b.Z - 1, c, joins, reach); this.towerJoin(b, b.X + i, b.Z + b.Depth, c, joins, reach); }
    if (hollow) {
      // Enterable drum: doorway towards the fort's middle, spiral stair to a roofed fighting deck (fortHollowTower.js).
      const walks = joins.map((j) => Math.atan2(j[0][2] - c[2], j[0][0] - c[0]) * R2D);
      this.hollowTower(`Tower ${b.Step}`, c, radius, [0, 6.0], Math.atan2(-c[2], -c[0]) * R2D, walks, true);
      return;
    }
    // Wall joins end at 6 m and extend under the disc. Leave a small step where they overlap the deck.
    const deckHeight = this.Plan.DesertPalette ? 6.04 : 6;
    if (style === 'DesertTaper') {
      const foot = radius;
      radius *= 0.86;
      kit.prism('Battered desert tower', c, foot, sides, phase, -0.2, deckHeight, 0, true, 0, radius);
      kit.prism('Desert tower crown', c, radius + 0.13, sides, phase, 5.69, 5.99, 1, false, radius + 0.02);
    } else {
      kit.prism('Tower drum', c, radius, sides, phase, -0.2, deckHeight, 0, true);
      kit.prism('Tower string course', c, radius + 0.14, sides, phase, 5.48, 5.72, 1, false, radius);
    }
    const walkway = (p) => joins.some((j) => distanceToSegment(p, j[0], j[1]) < 0.95);
    if (style === 'DesertDome') {
      const canopy = this.desertCanopy ?? this.DesertCanopy;   // FortHammerfell.cs (fortHammerfell.js)
      if (canopy) canopy.call(this, 'Domed watchtower', c, radius - 0.45, 6, 8.65, walkway);
    }
    if (!roofed) {
      // Merlons round the rim, open where a wall walk meets the deck.
      const count = Math.max(6, Math.floor((2 * Math.PI * (radius - 0.33)) / 1.8));
      for (let i = 0; i < count; i++) {
        const at = FortKit.around(c, radius - 0.33, phase + ((i + 0.5) * 360) / count, 0);
        if (walkway(at) || (this.Plan.DesertRuin && (i + b.Step) % 5 >= 2)) continue;
        this.Box('Tower merlon', add(at, [0, 6.55, 0]), [0.9, 1.1, 0.62], 0, null, lookRotation(sub(at, c)));
      }
      return;
    }
    // Roofed drum: a parapet wall with doorways to the wall walks, a timber ceiling and a conical slate roof.
    const inner = radius - 0.3;
    for (let i = 0; i < sides; i++) {
      const p0 = FortKit.around(c, inner, phase + (i * 360) / sides, 0), p1 = FortKit.around(c, inner, phase + ((i + 1) * 360) / sides, 0);
      const mid = scl(add(p0, p1), 0.5), chord = len(sub(p0, p1)) + 0.12;
      // Doorways keep a 2.3 m clear opening; elsewhere the parapet is solid up to the roof.
      const y0 = walkway(mid) ? 8.3 : 6.0;
      this.Box('Tower parapet', add(mid, [0, (y0 + 8.6) / 2, 0]), [chord, 8.6 - y0, 0.6], 0, null, lookRotation(sub(mid, c)));
    }
    kit.disc('Tower ceiling', c, radius - 0.05, sides, phase, 8.6, 2, false);
    kit.cone('Tower roof', c, radius + 0.45, sides, phase, 8.55, 8.55 + radius * 1.5 + 0.6, ROOF_SURFACE);
  },

  /** The C#'s Join. stopShort > 0 ends the join that far from the tower centre (hollow towers keep their inside clear). */
  towerJoin(b, x, z, centre, joins, stopShort = 0) {
    const P = this.Plan, S = this.S;
    if (x < 0 || z < 0 || x >= P.Width || z >= P.Depth) return;
    const kind = P.Cells[z * P.Width + x];
    if (kind < 10 || kind > 13) return;
    const low = kind === 11 || kind === 13, h = low ? 3.7 : 6.2;
    const edge = this.cell(clamp(x + 0.5, b.X, b.X + b.Width), 0, clamp(z + 0.5, b.Z, b.Z + b.Depth));
    const alongX = x < b.X || x >= b.X + b.Width;   // the wall cell sits west or east of the tower
    let inward = alongX ? [centre[0] - edge[0], 0, 0] : [0, 0, centre[2] - edge[2]];
    if (stopShort > 0) {
      // Stop where the wall's nearest edge meets the drum's inside face, so no corner pokes into a hollow tower.
      const lateral = Math.abs(alongX ? edge[2] - centre[2] : edge[0] - centre[0]), nearEdge = Math.max(0, lateral - S / 2);
      inward = scl(norm(inward), Math.max(0.3, len(inward) - Math.sqrt(Math.max(0, stopShort * stopShort - nearEdge * nearEdge)) - 0.05));
    }
    const mid = add(add(edge, scl(inward, 0.5)), [0, h / 2 - 0.2, 0]);
    this.Box('Tower wall join', mid, alongX ? [Math.abs(inward[0]), h, S] : [S, h, Math.abs(inward[2])], 0);
    if (!low) joins.push([[edge[0], 0, edge[2]], [edge[0] + inward[0], 0, edge[2] + inward[2]]]);
  },
};
// The C# names, for the parts that call them so.
towerParts.StyleOf = towerParts.styleOf;
towerParts.DeckHalf = towerParts.deckHalf;
towerParts.StyledTower = towerParts.styledTower;
