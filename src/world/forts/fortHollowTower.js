// BUNNYFALL: Forts of Daggerfall, the port of FortHollowTower.cs (the enterable drum). Mixed into FortLevel (fortLevel.js).
// A drum walked into from the yard, with a stair spiralling up the inside of the wall (risers <= 0.25 m, one full turn
// per 4.4 m, so there is head room under every turn). Each storey has a floor disc inside the stair ring, guarded by a
// low parapet that opens where the stair arrives; the top storey is an open crenellated deck or a deck under a conical
// slate roof.
import { FortKit, QI, sub, flat, lookRotation } from './fortKit.js';

export const SPIRAL_RISER = 0.25, SPIRAL_TURN_HEIGHT = 4.4, HOLLOW_WALL = 0.8, SPIRAL_WIDTH = 1.3;
/** Degrees of the last turn left open under the top deck: 2.3 m head room plus a 0.3 m deck. */
const TOP_OPENING = ((2.3 + 0.3) / SPIRAL_TURN_HEIGHT) * 360 + 8;
const D2R = Math.PI / 180;
/** Unity's Mathf.Repeat and Mathf.DeltaAngle. */
const repeat = (t, n) => t - Math.floor(t / n) * n;
const deltaAngle = (a, b) => { let d = repeat(b - a, 360); if (d > 180) d -= 360; return d; };
const near = (a, b, half) => Math.abs(deltaAngle(a, b)) < half;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * One enterable tower, the C#'s HollowSpec. `Base` is the height of its ground floor over the fort (Civita's keep
 * tower stands on the keep roof).
 * @typedef {{ Centre: number[], Radius: number, DoorAngle: number, Base: number, Levels: number[] }} HollowSpec
 */

export const hollowTowerParts = {
  /** A ground doorway is an opening: keep `clear` metres free before it. */
  beforeTowerDoor(local, clear) {
    for (const h of this.HollowSpecs ?? []) {
      if (h.Base !== 0) continue;
      const p = FortKit.around(h.Centre, h.Radius + 1.8, h.DoorAngle, 0);
      if (Math.hypot(p[0] - local[0], p[2] - local[2]) < clear + 2.2) return true;
    }
    return false;
  },

  /** A point on the stair's walking line (mid-width), in the fort's frame, after turning `degrees` from the first step. */
  spiralPoint(t, degrees) {
    const ri = t.Radius - HOLLOW_WALL - SPIRAL_WIDTH, ro = t.Radius - HOLLOW_WALL;
    const top = t.Levels[t.Levels.length - 1], h = clamp((degrees / 360) * SPIRAL_TURN_HEIGHT, 0, top);
    return FortKit.around(t.Centre, (ri + ro) / 2, t.DoorAngle + 40 + degrees, t.Base + h);
  },

  /**
   * @param {string} name @param {number[]} c centre (its x, z) @param {number} radius
   * @param {number[]} levels floor heights from 0 (ground) up; the last is the top deck
   * @param {number} doorAngle ground doorway direction, degrees round the y axis from +x towards +z
   * @param {number[]} walkways directions (degrees) of wall walks meeting the top deck: doorways or crenel gaps
   * @param {boolean} roofed @param {number} [baseY] the ground floor's height over the fort
   * @returns {{ name: string, pos: number[], rot: number[], spec: HollowSpec }} the tower's frame
   */
  hollowTower(name, c, radius, levels, doorAngle, walkways, roofed, baseY = 0) {
    const kit = this.kit;
    const root = { name, pos: [0, baseY, 0], rot: QI };   // everything below is laid at ground level under the root
    const spec = { Centre: c, Radius: radius, DoorAngle: doorAngle, Levels: levels, Base: baseY };
    (this.HollowTowers ??= []).push(root);
    (this.HollowSpecs ??= []).push(spec);
    root.spec = spec;
    const sides = clamp(Math.round((2 * Math.PI * radius) / 1.15), 12, 40);
    const step = 360 / sides, top = levels[levels.length - 1], inner = radius - HOLLOW_WALL, ri = inner - SPIRAL_WIDTH, ro = inner;
    const wallTop = top + (roofed ? 2.6 : 0.0);
    const doorHalf = (1.7 / (2 * Math.PI * radius)) * 180 + step / 2, walkHalf = (1.6 / (2 * Math.PI * radius)) * 180 + step / 2;
    const turnTo = (mid) => lookRotation(flat(sub(mid, c)));
    const around = FortKit.around;
    // Drum wall: one box per side; the ground doorway (1.7 m wide, 2.7 m tall) and the deck doorways are left open.
    for (let i = 0; i < sides; i++) {
      const a = (i + 0.5) * step, mid = around(c, radius - HOLLOW_WALL / 2, a, 0);
      const chord = 2 * radius * Math.sin((step * D2R) / 2) + 0.1, turn = turnTo(mid);
      const wall = (y0, y1) => { if (y1 - y0 > 0.01) this.Box(`${name} wall`, [mid[0], (y0 + y1) / 2, mid[2]], [chord, y1 - y0, HOLLOW_WALL], 0, root, turn); };
      const from = near(a, doorAngle, doorHalf) ? 2.7 : -0.2;
      if (roofed && walkways.some((w) => near(a, w, walkHalf))) { wall(from, top); wall(top + 2.4, wallTop); } else wall(from, wallTop);
    }
    // The ring meshes are laid in the fort's frame, so they take the root's height themselves.
    kit.prism(`${name} string course`, c, radius + 0.14, sides, 0, baseY + top - 0.52, baseY + top - 0.28, 1, false, radius);
    kit.disc(`${name} ground floor`, c, inner + 0.02, sides, 0, baseY + 0.04, 3, true);

    // Spiral stair: continuous from the ground to the top deck, starting beside the doorway, climbing anticlockwise.
    let angle = doorAngle + 40;
    this.noteTowerStairEnd(around(c, (ri + ro) / 2, angle, 0), 1.6);   // the spiral's foot stays clear (fortStairClear.js)
    for (let f = 1; f < levels.length; f++) {
      const rise = levels[f] - levels[f - 1], risers = Math.ceil(rise / SPIRAL_RISER);
      const sweep = (360 * rise) / SPIRAL_TURN_HEIGHT, w = sweep / risers;
      for (let k = 0; k < risers; k++) {
        const h = levels[f - 1] + (rise * (k + 1)) / risers, a = angle + (k + 0.5) * w;
        // Steps of the first turn reach down to the ground (except over the doorway); higher ones are 0.3 m slabs.
        const bottom = f === 1 && h <= SPIRAL_TURN_HEIGHT * 0.95 && !near(a, doorAngle, doorHalf + 6) ? 0 : h - 0.3;
        const mid = around(c, (ri + ro) / 2, a, 0), turn = turnTo(mid);
        const chord = 2 * ro * Math.sin((w * D2R) / 2) + 0.06;
        this.Box(`${name} stair masonry ${f}.${k}`, [mid[0], (bottom + h - 0.035) / 2, mid[2]], [chord, h - 0.035 - bottom, ro - ri], 0, root, turn);
        this.Box(`${name} stair tread ${f}.${k}`, [mid[0], h - 0.0175, mid[2]], [chord, 0.035, ro - ri], 3, root, turn);
      }
      angle += sweep;
      this.noteTowerStairEnd(around(c, (ri + ro) / 2, angle, levels[f]), 1.6);   // and where it arrives on each storey
      const last = f === levels.length - 1;
      // A storey: a floor disc inside the stair ring, guarded by a parapet that opens where the stair arrives.
      kit.disc(`${name} floor ${f}`, c, ri + 0.02, sides, 0, baseY + levels[f], last ? 1 : 2, true);
      kit.disc(`${name} ceiling ${f}`, c, ri + 0.02, sides, 0, baseY + levels[f] - 0.3, 2, false);
      for (let i = 0; i < sides; i++) {
        const a = (i + 0.5) * step;
        if (near(a, angle, 30) || repeat(angle - a, 360) >= TOP_OPENING) continue;   // the ring deck covers the rest
        const mid = around(c, ri - 0.08, a, 0), chord = 2 * ri * Math.sin((step * D2R) / 2) + 0.05;
        this.Box(`${name} guard ${f}`, [mid[0], levels[f] + 0.5, mid[2]], [chord, 1.0, 0.16], 2, root, turnTo(mid));
      }
      // Every storey's deck also covers the stair ring, except where the stair climbs within 2.6 m of it, so no gap
      // shows between floor and wall from below.
      for (let i = 0; i < sides; i++) {
        const a = (i + 0.5) * step;
        if (repeat(angle - a, 360) < TOP_OPENING) continue;
        const mid = around(c, (ri + ro) / 2, a, 0), chord = 2 * ro * Math.sin((step * D2R) / 2) + 0.06;
        this.Box(name + (last ? ' deck' : ` ring floor ${f}`), [mid[0], levels[f] - 0.15, mid[2]], [chord, 0.3, ro - ri + 0.04], last ? 1 : 2, root, turnTo(mid));
      }
    }
    if (roofed) {
      kit.disc(`${name} roof ceiling`, c, radius - 0.05, sides, 0, baseY + wallTop, 2, false);
      kit.cone(`${name} roof`, c, radius + 0.45, sides, 0, baseY + wallTop - 0.05, baseY + wallTop + radius * 1.5 + 0.6);
    } else {
      const count = Math.max(8, Math.floor((2 * Math.PI * (radius - 0.4)) / 1.8));
      for (let i = 0; i < count; i++) {
        const a = ((i + 0.5) * 360) / count;
        if (walkways.some((w) => near(a, w, 12))) continue;
        const at = around(c, radius - 0.4, a, 0);
        this.Box(`${name} merlon`, [at[0], top + 0.55, at[2]], [0.9, 1.1, 0.7], 0, root, turnTo(at));
      }
    }
    return root;
  },

  /** FortStairClear.cs NoteStairEnd, when that part is there (fortStairClear.js). */
  noteTowerStairEnd(at, diameter) {
    const note = this.noteStairEnd ?? this.NoteStairEnd;
    if (note) note.call(this, at, diameter);
  },
};
// The C# names, for the parts that call them so.
hollowTowerParts.HollowTower = hollowTowerParts.hollowTower;
hollowTowerParts.SpiralPoint = hollowTowerParts.spiralPoint;
hollowTowerParts.BeforeTowerDoor = hollowTowerParts.beforeTowerDoor;
