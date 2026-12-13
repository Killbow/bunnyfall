// BUNNYFALL: Forts of Daggerfall, the port of FortKaren.cs (Fort Karis: the pink keep's roof, bartizans and stair tower,
// Lady Karis's rooms, the orc barracks and the treasury with its sliding panel). Mixed into FortLevel (fortLevel.js).
// Banners, flags, the throne, guards, treasure, the panel's mover and the loose stone go to hooks for later phases.
import { add, euler } from './fortKit.js';
import { KAREN_HARLING, KAREN_GOLD } from './fortSurfaces.js';
import { part } from './fortSpecial.js';

const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);   // fortLevel.js keepLevel
const ROOF_SURFACE = 9;   // FortTowers.cs RoofSurface
const ORC_WOMAN_ARCHIVE = 10018, ORC_WOMAN_RECORD = 1;   // FortRooms.cs
/** West eave of the keep's main roof (east of the roof stair and its landing). */
export const karenRoofWest = (p, width) => p[0] - width / 2 + 4.55;

export const karenParts = {
  /** A timber crossbar; the swaying banner cloth (owner art) is a hook. */
  karenBanner(top, width) {
    this.Box('Banner crossbar', top, [width + 0.2, 0.09, 0.11], 2, null, null, { solid: false });
    this.hookSpot('karen_banner', 'banner', add(top, [0, -0.045, 0]), { art: 'karen_banner', facing: [0, 0, -1], width, sway: true });
  },
  karenRoof(p, w, d, roof) {
    const k = this.kit, cornerHeight = roof - 5.3, trim = { solid: false };
    for (const s of [-1, 1]) {
      this.Box('Pink roof parapet', add(p, [s * (w / 2 - 0.2), roof + 0.55, 0]), [0.4, 1.1, d], KAREN_HARLING);
      this.Box('Pink roof parapet', add(p, [0, roof + 0.55, s * (d / 2 - 0.2)]), [w - 0.8, 1.1, 0.4], KAREN_HARLING);
      this.Box('Karen gold roof trim', add(p, [s * (w / 2 - 0.2), roof + 0.91, 0]), [0.51, 0.18, d + 0.11], KAREN_GOLD, null, null, trim);
      this.Box('Karen gold roof trim', add(p, [0, roof + 0.91, s * (d / 2 - 0.2)]), [w - 0.91, 0.18, 0.51], KAREN_GOLD, null, null, trim);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      this.Box('Karen gold corner trim', add(p, [x * (w / 2 - 0.045), cornerHeight / 2, z * (d / 2 - 0.045)]), [0.29, cornerHeight, 0.29], KAREN_GOLD, null, null, trim);
      const turret = add(p, [x * (w / 2 - 0.36), 0, z * (d / 2 - 0.36)]), crown = roof + (x === z ? 2.5 : 3.3);
      k.prism('Corbelled turret base', turret, 0.56, 12, 0, roof - 5.5, roof - 3.8, KAREN_HARLING, false, 0, 1.63);
      k.prism('Turret collar', turret, 1.71, 12, 0, roof - 3.8, roof - 3.59, 1, false);
      k.prism('Pink bartizan', turret, 1.63, 12, 0, roof - 3.59, crown, KAREN_HARLING, true);
      k.cone('Bartizan slate roof', turret, 1.85, 12, 0, crown, crown + 3.5);
    }
    // The main roof sits east of the roof stair and its open landing.
    const rise = 4.45, westEave = karenRoofWest(p, w), eastEave = p[0] + w / 2, halfSpan = (eastEave - westEave) / 2;
    const ridge = [westEave + halfSpan, 0, p[2]], eaves = roof + 0.85, length = d - 0.35;
    const angle = (Math.atan2(rise, halfSpan) * 180) / Math.PI, slope = Math.sqrt(halfSpan * halfSpan + rise * rise);
    part(this, 'barracksGables', ridge, halfSpan * 2, length, eaves, rise, KAREN_HARLING, 'Pink keep gables');
    this.Box('Treasury roof west wall', [westEave + 0.1, roof + 0.38, p[2]], [0.2, 1.06, length], KAREN_HARLING);
    for (const s of [-1, 1]) this.Box('Main slate roof', add(ridge, [(s * halfSpan) / 2, eaves + rise / 2, 0]), [slope + 0.16, 0.16, length + 0.22], ROOF_SURFACE, null, euler(0, 0, -s * angle));
    this.Box('Gable chimney', add(ridge, [0, eaves + rise - 0.75, -length / 2 + 0.4]), [1.28, 4.25, 0.82], KAREN_HARLING);
    this.Box('Chimney cap', add(ridge, [0, eaves + rise + 1.4, -length / 2 + 0.4]), [1.5, 0.24, 1.02], 1);
    // The tall stair tower breaks the skyline between the conical roofs.
    const tower = add(p, [-w / 2 + 0.9, 0, d / 2 - 3.6]);
    this.Box('Pink stair tower', add(tower, [0, roof + 1.8, 0]), [3.1, 4.2, 3.4], KAREN_HARLING);
    this.Box('Stair tower crown', add(tower, [0, roof + 3.9, 0]), [3.55, 0.45, 3.85], 1);
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) {
      this.Box('Stair tower merlon', add(tower, [i * 0.72, roof + 4.42, s * 1.73]), [0.4, 0.7, 0.4], KAREN_HARLING);
      this.Box('Stair tower merlon', add(tower, [s * 1.59, roof + 4.42, i * 0.64]), [0.4, 0.7, 0.4], KAREN_HARLING);
    }
    k.cone('Stair tower slate cap', tower, 1.05, 12, 0, roof + 4.1, roof + 6.2);
    this.karenFlag(add(tower, [0, roof + 6.15, 0]));
    this.karenFlag(add(p, [w / 2 - 0.36, roof + 6.75, -d / 2 + 0.36]));
    for (const s of [-1, 1]) this.karenBanner(add(p, [s * 2.85, 5.5, -d / 2 - 0.14]), 1);
    const gate = this.mainGate(), entrance = this.cell(gate.X + gate.Width / 2, 5.45, gate.Z);
    for (const s of [-1, 1]) this.karenBanner(add(entrance, [s * 2.85, 0, -0.16]), 1.15);
  },
  /** A flagpole; the flag (owner art) is a hook. */
  karenFlag(base) {
    this.Box('Karen flagpole', add(base, [0, 0.95, 0]), [0.09, 1.9, 0.09], 2, null, null, { solid: false });
    this.hookSpot('Karen flag', 'flag', add(base, [0.04, 1.85, 0]), { art: 'karen_flag', width: 1.8 });
  },
  /** Lady Karis's rooms (FortRooms.cs BuildKeepRooms calls it): audience hall, bedchamber, barracks, treasury. */
  karenRooms(p, east, south, north, landing) {
    const ground = 0.06, throne = [p[0], ground, north - 1.15];
    this.hookSpot("Karen's throne", 'throne', throne, { yaw: 180, gilded: true });
    // The carpet (Dungeon Systems' carpet picture is not bundled): a timber-faced slab.
    this.Box('Audience hall carpet', add(p, [0, 0.071, 0]), [2.1, 0.02, north - south - 2.6], 2, null, null, { solid: false });
    for (const s of [-1, 1]) {
      this.kit.flat('Audience hall brazier', 210, 0, [p[0] + s * 2.5, 0.22, north - 1.3]);
      this.karenBanner([p[0] + s * 1.65, 3.8, north - 0.13], 1);
      this.hookSpot('keep-guard', 'guard', [p[0] + s * 2.7, ground, south - 1.35], { yaw: 180 });
      this.hookSpot('keep-guard', 'guard', [p[0] + s * 3.6, ground, south - 4.8], { yaw: null });
    }
    this.hookSpot("Karen's orc attendant", 'person', [east - 0.9, ground, north - 3.2], { archive: ORC_WOMAN_ARCHIVE, record: ORC_WOMAN_RECORD });
    this.greatBed([east - 2.4, landing[1], p[2] + 1], "Karen's bed");
    this.kit.model("Karen's wardrobe", 41003, [east - 0.85, landing[1], south + 1.1], 1.55, 270);
    this.kit.flat('Bedchamber candle', 210, 21, [east - 0.9, landing[1], north - 0.8]);
    this.karenUpperRooms(p, east, south, north);
    const kf = this.KeepFoot;
    this.NobleRoute = [[p[0] + 0.8, landing[1], north - 0.48], [landing[0], landing[1], north - 0.48], landing, kf,
      [kf[0], ground, south + 0.53], [p[0], ground, south + 0.53], add(throne, [0, 0, -1.2])];
    this.hookSpot('noble-route', 'route', throne, { route: this.NobleRoute });
  },
  karenUpperRooms(p, east, south, north) {
    const barracks = keepLevel(2), treasury = keepLevel(3);
    for (const z of [p[2] - 3.4, p[2] - 0.9, p[2] + 1.6]) this.placeAlong('Orc barracks bunk', 41000, [east - 1.45, barracks, z], 2.25, false);
    part(this, 'dining', 'Orc barracks', [p[0] + 0.65, barracks, p[2] + 2.3], 2.1, true, 2);
    this.kit.flat('Barracks spear rack', 211, 14, [east - 0.7, barracks, north - 0.9]);
    this.hookSpot('barracks-guard', 'guard', [p[0] + 0.65, barracks, south + 2.1], { yaw: 180 });
    this.hookSpot('barracks-guard', 'guard', [east - 2.8, barracks, north - 1.35], { yaw: 270 });
    for (let i = 0; i < 2; i++) this.hookSpot("Karen's treasury display", 'treasure-pile', [east - 1.55, treasury, p[2] - 1.7 + i * 2.4], { seed: this.LocationId + i });
    this.ThroneLootSpots = [[p[0] + 1, treasury, south + 1.4], [p[0] + 3.85, treasury, p[2] - 3.3], [east - 1.45, treasury, p[2] + 3.2]];
    this.ThroneLootSpots.forEach((at, i) => this.hookSpot(`Treasury coin heap ${i}`, 'loot', at, { gold: 40 + 25 * i, gem: i % 2 === 0 }));
    this.kit.flat('Treasury brazier', 210, 0, [p[0] + 1.6, treasury, p[2] + 2]);
    const x = p[0] + 3.4, front = north - 1.25;
    // The slab slides into the adjoining panelling. The keep wall is the back of the recess.
    const panel = { pos: [x, treasury + 1.12, front], rot: [0, 0, 0, 1] };
    this.Box('Treasury sliding panel', [0, 0, 0], [1.9, 2.24, 0.23], 1, panel, null, { moving: 'karen-treasury-panel' });
    this.Box('Treasury panelling', [x + 1.94, treasury + 1.12, front - 0.14], [1.98, 2.24, 0.24], 1);
    for (const end of [x - 1.03, x + 2.99]) this.Box('Treasury recess end', [end, treasury + 1.12, (front + north) / 2], [0.18, 2.24, north - front], 1);
    const cap = [x + 0.97, treasury + 2.27, (front + north) / 2];
    this.Box('Treasury panelling cap', cap, [3.98, 0.14, north - front + 0.35], 1);
    this.kit.flat('Treasury candelabra', 210, 5, add(cap, [-0.97, 0.07, 0]));
    this.hooks.doors.push({ name: 'karen-treasury-panel', at: panel.pos, rot: panel.rot, size: [1.9, 2.24, 0.23], axis: [1, 0, 0], travel: 1.92, speed: 0.9 });
    const button = [east - 0.045, treasury + 1.22, south + 1.25];
    this.Box('Loose stone in the treasury', button, [0.13, 0.18, 0.22], KAREN_HARLING);
    // Pressing it opens the panel for good and drops a chest (750 gold) in the recess.
    this.hookSpot('karen-treasury-stone', 'trigger', button, { opens: 'karen-treasury-panel', chest: [x, treasury, north - 0.53], gold: 750 });
  },
};
Object.assign(karenParts, { KarenRoof: karenParts.karenRoof, KarenRooms: karenParts.karenRooms });
