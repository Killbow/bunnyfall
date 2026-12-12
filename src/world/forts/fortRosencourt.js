// BUNNYFALL: Forts of Daggerfall, the port of FortRosencourt.cs (Fort Rosencourt: conical-roofed turrets on the keep's
// corners and over its gate, Wayrest flags on every tower). Mixed into FortLevel (fortLevel.js). The C# tinted the
// turret slates green; the static batch draws them in the plain slate. Flags and guards go to hooks.spots.
import { FortKit, add, scl, norm, lookRotation } from './fortKit.js';

const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);   // fortLevel.js keepLevel

export const rosencourtParts = {
  buildRosencourt() {
    const P = this.Plan, S = this.S, keep = P.Buildings.find((b) => b.Kind === 38);
    if (!keep) return;
    const w = (keep.Width * S) / 2, d = (keep.Depth * S) / 2, centre = this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2);
    const roof = keepLevel(this.KeepFloorCount), gate = this.mainGate();
    const gateYard = add(this.cell(gate.X + gate.Width / 2, 0.06, gate.Z + gate.Depth), [0, 0, 1.2]);
    for (const s of [-1, 1]) {
      this.hookSpot('gate-guard', 'guard', [gateYard[0] + s * 2.7, gateYard[1], gateYard[2]], { yaw: null });
      this.hookSpot('keep-door-guard', 'guard', [centre[0] + s * 2.7, 0.06, centre[2] - d - 1.25], { yaw: 180 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const tower = add(centre, [x * (w + 0.14), 0, z * (d + 0.14)]), deck = roof + (z > 0 ? 1.5 : 0.55) + (x < 0 ? 0.45 : 0);
      this.rosencourtTurret('Keep corner tower', tower, -0.18, deck, 2.02);
    }
    this.rosencourtTurret('Gate turret', add(centre, [0, 0, -(d + 0.48)]), 3.8, roof - 0.85, 1.32);
    for (const tower of P.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 34)) {
      const deck = this.cell(tower.X + tower.Width / 2, 6.12, tower.Z + tower.Depth / 2);
      this.wayrestFlagAt(add(deck, scl(norm([deck[0] - centre[0], 0, deck[2] - centre[2]]), 0.8)));
    }
  },
  rosencourtTurret(name, centre, bottom, deck, radius) {
    const sides = 16, k = this.kit;
    k.prism(`${name} drum`, centre, radius, sides, 0, bottom, deck, 0, true);
    k.prism(`${name} corbel course`, centre, radius + 0.18, sides, 0, deck - 0.45, deck + 0.18, 1, true);
    for (let i = 0; i < 8; i++) {
      const at = FortKit.around(centre, radius - 0.14, i * 45, deck + 0.47);
      this.Box(`${name} merlon`, at, [0.68, 0.66, 0.39], 0, null, lookRotation([at[0] - centre[0], 0, at[2] - centre[2]]));
    }
    for (let i = 0; i < 4; i++) this.Box(`${name} roof post`, FortKit.around(centre, radius - 0.35, 45 + i * 90, deck + 1.0), [0.21, 1.95, 0.21], 2);
    const apex = deck + 2.1 + radius * 2.15;
    k.cone(`${name} conical roof`, centre, radius + 0.3, sides, 0, deck + 1.88, apex);
    this.wayrestFlagAt([centre[0], apex - 0.04, centre[2]]);
  },
  /** A flagstaff; the Wayrest flag (Dungeon Systems art) is a hook. */
  wayrestFlagAt(foot) {
    this.Box('Wayrest flagstaff', add(foot, [0, 1.15, 0]), [0.09, 2.3, 0.09], 2, null, null, { solid: false });
    this.hookSpot('Wayrest flag', 'flag', add(foot, [0, 2.17, 0]), { art: 'wayrest_flag', width: 2.05 });
  },
};
