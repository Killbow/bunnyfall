// BUNNYFALL: Forts of Daggerfall, the port of FortBatch200.cs (the Forts 200 batch: city fort flags, the orc yard, beast
// nests, border-battle barricades, the invaders' posts, and the shared court helpers the orc hold and the Daedric ruin
// use). Mixed into FortLevel (fortLevel.js). The soldiers, raiders, their commander and the noble's reward are people (a
// later phase): their posts go to hooks.spots. The C#'s tinted materials keep their base surface here.
import { FortKit, add, sub, scl, norm, flat, len, yawQ, euler, qmul, qrot, lookRotation } from './fortKit.js';
import { rNext, rDouble, part } from './fortSpecial.js';
import { courtSpot } from './fortPlacing.js';

// Regions whose banner has no flag art (FortBatch200.cs CityFlag returns null for them).
const NO_FLAG = new Set(['Ephesus', 'Kairou', 'Kozanset', 'Myrkwasa', 'Pothago', 'Santaki', 'Wrothgarian Mountains']);
const RMB_DRESSED_OLD_FORTS = new Set([62022, 62027, 62038, 62063, 62072, 62076]);   // FortRmb.cs
const INVADER_BAND = 7;   // FortBatch200.cs InvaderBand.Length
const HIDE = 5;   // the C#'s burlap hide (Dungeon Systems art): the plaster surface stands in

/** The flag art a city fort's region flies (FortBatch200.cs CityFlag), or null. */
export function cityFlag(region) {
  if (region === 'Wayrest') return 'wayrest_flag';
  if (!region || NO_FLAG.has(region)) return null;
  return `region_${region.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}_flag`;
}

export const batch200Parts = {
  /** Two tall flagstaffs before the main gate; the flags (Dungeon Systems art) are hooks. */
  cityFlags(art) {
    const gate = this.mainGate(), S = this.S, gc = this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
    const outward = norm(flat(sub(this.Arrival, this.Courtyard))), along = [outward[2], 0, -outward[0]];
    const half = ((Math.abs(outward[0]) > 0.5 ? gate.Width : gate.Depth) * S) / 2;
    for (const s of [-1, 1]) {
      const foot = add(add(gc, scl(outward, half + 2.6)), scl(along, s * 4.4));
      this.Box('City flagstaff', add(foot, [0, 2.9, 0]), [0.11, 5.8, 0.11], 2, null, null, { solid: false });
      this.hookSpot('City flag', 'flag', add(foot, [0, 5.75, 0]), { art, width: 2.05 });
    }
  },
  /** The Forts 200 court (FortHammerfell2.cs BuildScenario runs it with its rng, .NET Random(LocationId * 31 + 7)). */
  buildBatch200(rng) {
    if (this.CityFort && cityFlag(this.RegionName)) this.cityFlags(cityFlag(this.RegionName));
    switch (this.Plan.Scenario) {
      case 'OrcHold': part(this, 'orcCourt', rng); this.orcYard(rng); break;   // the palisade and longhouse are fortOrcHold.js
      case 'Daedric': part(this, 'daedricCourt', rng); break;   // the ruin itself is fortDaedric.js
      case 'Beasts': this.beastNests(rng); break;
      case 'Battle': this.battleBarricades(rng); break;
      case 'Invaded': this.invaderSpots(rng); break;
    }
  },
  /** The C#'s Tinted: the static batch has no tints, so the surface itself. */
  tinted(surface) { return surface; },
  /** The C#'s Ivory (plain untextured bone): the pale plaster stands in. */
  ivory() { return 5; },
  /**
   * One box of the batch's dressing (the C#'s Piece). `material` (a surface from tinted/ivory) overrides `surface`;
   * `parent` is a kit frame. @returns the kit's box
   */
  piece(name, c, size, surface, rotation, solid, material = null, parent = null) {
    const b = this.Box(name, c, size, material ?? surface, parent, rotation, { solid });
    (this.Batch200Pieces ??= []).push(b);
    return b;
  },
  /** A curved member from `a` through `segments` steps of `step`, each step turned by the quaternion `bend`. */
  curve(name, a, step, bend, segments, thick, taper, material, parent = null) {
    for (let i = 0; i < segments; i++) {
      const b = add(a, step), t = Math.max(0.05, thick - i * taper);
      this.piece(name, scl(add(a, b), 0.5), [t, t, len(step) + t * 0.6], 2, lookRotation(step), false, material, parent);
      a = b; step = qrot(bend, step);
    }
  },
  /**
   * A free court spot (off paths, nothing in the way), at least `margin` in from the plan's edge (the C#'s CourtSpot,
   * fortPlacing.js). @returns {number[] | null} the spot, or null after 140 tries
   */
  courtSpot(rng, room, margin, ok = null, offPaths = true) { return courtSpot(this, rng, room, margin, ok, offPaths); },
  keepBuilding() { return this.Plan.Buildings.find((b) => b.Kind === 38); },

  // --- Orc stronghold ------------------------------------------------------------------------------------------------
  /** The stronghold's yard: fire pit and log benches, the offering slab, dummies, a target, the forge dome, hide huts. */
  orcYard(rng) {
    const log = this.tinted(2), hide = HIDE, dark = this.tinted(0), k = this.kit;
    this.OrcYardProps ??= 0;
    let c;
    if (!this.OrcBonfire && (c = this.courtSpot(rng, [6.2, 1.2, 6.2], 7))) {   // the orc hold's bonfire takes its place
      (this.Batch200Pieces ??= []).push(k.prism('Orc fire pit', c, 0.95, 10, 0, 0, 0.35, dark, true));
      k.flat('Orc fire pit flames', 210, 2, add(c, [0, 0.3, 0]));
      for (let i = 0; i < 3; i++) {
        const a = i * 120 + rNext(rng, 30);
        this.piece('Orc log bench', FortKit.around(c, 2.4, a, 0.25), [2.2, 0.45, 0.5], 2, yawQ(-a), true, log);
      }
      this.OrcYardProps++;
    }
    if ((c = this.courtSpot(rng, [3.4, 1.8, 2.6], 6))) {
      const yaw = rNext(rng, 4) * 90, turn = yawQ(yaw);
      for (const s of [-1, 1]) this.piece('Orc offering stone', add(c, qrot(turn, [s * 0.8, 0.35, 0])), [0.6, 0.7, 0.9], 0, turn, true, dark);
      this.piece('Orc offering slab', add(c, [0, 0.82, 0]), [2.6, 0.24, 1.3], 0, yawQ(yaw + 3), true, dark);
      k.flat('Orc offering', 211, 14, add(c, [0, 0.94, 0]));
      this.OrcYardProps++;
    }
    for (let n = 0; n < 2; n++) if ((c = this.courtSpot(rng, [1.6, 2.2, 1.6], 6))) {
      const turn = yawQ(rNext(rng, 360));
      this.piece('Orc practice dummy post', add(c, [0, 0.95, 0]), [0.18, 1.9, 0.18], 2, turn, true, log);
      this.piece('Orc practice dummy arms', add(c, [0, 1.45, 0]), [1.2, 0.14, 0.14], 2, turn, false, log);
      this.piece('Orc practice dummy body', add(c, [0, 1.15, 0]), [0.55, 0.8, 0.36], 2, turn, false, hide);
      this.piece('Orc practice dummy head', add(c, [0, 1.8, 0]), [0.34, 0.34, 0.32], 2, turn, false, hide);
      this.OrcYardProps++;
    }
    if ((c = this.courtSpot(rng, [1.8, 2.0, 1.4], 6))) {
      const turn = yawQ(rNext(rng, 360)), lean = qmul(turn, euler(-12, 0, 0));
      for (const s of [-1, 1]) this.piece('Orc archery target leg', add(c, qrot(turn, [s * 0.45, 0.75, 0.25])), [0.12, 1.6, 0.12], 2, lean, true, log);
      this.piece('Orc archery target', add(c, qrot(turn, [0, 1.15, 0.05])), [1.25, 1.25, 0.22], 2, lean, true, hide);
      this.piece('Orc archery target mark', add(c, qrot(turn, [0, 1.15, -0.08])), [0.36, 0.36, 0.04], 2, lean, false, this.tinted(2));
      this.OrcYardProps++;
    }
    if ((c = this.courtSpot(rng, [4.2, 3.4, 4.2], 7))) {
      (this.Batch200Pieces ??= []).push(k.prism('Orc forge dome', c, 1.7, 12, 0, 0, 1.1, dark, false, 0, 1.55), k.prism('Orc forge dome', c, 1.55, 12, 0, 1.1, 2.3, dark, true, 0, 0.55));
      this.piece('Orc forge flue', add(c, [0, 2.75, 0]), [0.5, 1.0, 0.5], 0, null, false, dark);
      this.piece('Orc forge mouth', add(c, [0, 0.55, -1.66]), [0.8, 0.8, 0.08], 6, null, false);
      k.flat('Orc forge glow', 210, 2, add(c, [0, 0.1, -2.3]));
      this.OrcYardProps++;
    }
    for (let n = 0; n < 3; n++) if ((c = this.courtSpot(rng, [3.8, 3.0, 3.2], 7))) {
      const turn = yawQ(rNext(rng, 4) * 90);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {   // thick curved posts leaning in
        this.piece('Orc hut post', add(c, qrot(turn, [sx * 1.55, 1.25, sz * 1.2])), [0.3, 2.6, 0.3], 2, qmul(turn, euler(sz * -6, 0, sx * 7)), true, log);
      }
      for (const sx of [-1, 1]) {   // a scalloped hide roof in two curved runs each side
        this.piece('Orc hut hide roof', add(c, qrot(turn, [sx * 0.55, 2.95, 0])), [1.3, 0.1, 3.4], 2, qmul(turn, euler(0, 0, -sx * 14)), false, hide);
        this.piece('Orc hut hide roof', add(c, qrot(turn, [sx * 1.5, 2.55, 0])), [1.0, 0.1, 3.3], 2, qmul(turn, euler(0, 0, -sx * 38)), false, hide);
      }
      this.OrcYardProps++;
    }
  },

  // --- Beasts --------------------------------------------------------------------------------------------------------
  beastNests(rng) {
    this.BeastNestCount ??= 0;
    for (let n = 0; n < 5; n++) {
      const at = this.courtSpot(rng, [3.0, 0.9, 3.0], 5);
      if (!at) continue;
      for (let i = 0; i < 7; i++) {
        const a = (i * 360) / 7 + rNext(rng, 20), size = 0.35 + rDouble(rng) * 0.3;
        const ex = rNext(rng, 15), ez = rNext(rng, 15);
        this.piece('Beast nest rubble', FortKit.around(at, 1.15, a, size * 0.35), [size * 1.4, size * 0.8, size], 8, euler(ex, -a, ez), false);
      }
      this.kit.flat('Beast nest bones', 206, 8, add(at, [0, 0.05, 0]));
      this.BeastNestCount++;
    }
  },

  // --- Border battle: barricades the rival squad threw up in the court -------------------------------------------------
  battleBarricades(rng) {
    for (let n = 0; n < 4; n++) {
      const at = this.courtSpot(rng, [3.6, 1.6, 1.6], 6);
      if (!at) continue;
      const turn = yawQ(rNext(rng, 180));
      this.piece('Battle barricade beam', add(at, [0, 0.6, 0]), [3.2, 0.3, 0.3], 2, turn, true);
      for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) this.piece('Battle barricade stake', add(at, qrot(turn, [i * 1.2, 0.6, 0])), [0.14, 0.14, 1.9], 2, qmul(turn, euler(s * 35, 0, 0)), false);
    }
    // The keep's own region holds the keep door; the rival region's squad stands at the breach (the people phase).
    const keep = this.keepBuilding();
    if (keep) this.hookSpot('battle-front', 'battle', add(this.cell(keep.X + keep.Width / 2, 0, keep.Z), [0, 0, -3.5]), { regions: this.Plan.BattleRegions ?? null });
  },

  // --- Invaded town: the raiders' posts, the first the commander's -----------------------------------------------------
  invaderSpots(rng) {
    this.InvaderSpots = [];
    for (let i = 0; i <= INVADER_BAND; i++) {
      const at = this.courtSpot(rng, [1.0, 1.8, 1.0], 6, (p) => this.InvaderSpots.every((q) => len(sub(p, q)) > 2.5), false);
      if (at) this.InvaderSpots.push(at);
    }
    this.InvaderSpots.forEach((at, i) => this.hookSpot(i === 0 ? 'invasion-commander' : 'raider', 'invader', at, { index: i }));
  },

  /** FortRmb.cs BuildRmbDecor: only the plan's timber moat bridge (the RMB Resource Pack's models are not bundled). */
  buildRmbDecor() {
    const P = this.Plan;
    if (P.Special === 'Karen' || P.Special === 'Civita' || RMB_DRESSED_OLD_FORTS.has(this.LocationId) || !P.Rmb) return;
    const parts = new Set(String(P.Rmb).split(','));
    const moatCells = this.MoatCells ?? P.Cells.filter((k) => k === 20).length;
    if (parts.has('Bridge') && moatCells > 0 && !this.Bridge) this.timberBridge('Moat bridge', false);
  },
};
Object.assign(batch200Parts, { BuildBatch200: batch200Parts.buildBatch200, Piece: batch200Parts.piece, Curve: batch200Parts.curve, CourtSpot: batch200Parts.courtSpot,
  Tinted: batch200Parts.tinted, Ivory: batch200Parts.ivory, KeepBuilding: batch200Parts.keepBuilding });
