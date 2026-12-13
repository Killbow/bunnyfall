// BUNNYFALL: Forts of Daggerfall's fort builder, the port of FortLevel.cs (Build and the core pieces: curtain walls,
// merlons, square towers, gatehouses, the keep, stairs, stockades, paving). Like the C#'s partial class, the other
// pieces live in their own modules (fortTowers.js, fortRooms.js, fortHammerfell.js...) and are mixed into FortLevel.
// The builder only draws: the fort's people, traps, ballistas, ladders, moving gates and quests are later phases and
// keep their C# names as hooks (fortHooks.js). Coordinates are the fort's frame (fortKit.js); the pixel build places it.
import { FortKit, QI, add, sub, scl, norm, flat, len, dist2, yawQ, lookRotation, angleAxis, qrot, euler, UP, FORWARD, BACK, RIGHT, LEFT } from './fortKit.js';
import { fortSurfaces, KAREN_HARLING, KAREN_GOLD } from './fortSurfaces.js';
import { towerParts } from './fortTowers.js';
import { hollowTowerParts } from './fortHollowTower.js';
import { gateParts } from './fortGates.js';
import { windowParts } from './fortWindows.js';
import { roomParts } from './fortRooms.js';
import { featureParts } from './fortFeatures.js';
import { galleryParts } from './fortGalleries.js';
import { apronParts } from './fortApron.js';
import { stairClearParts } from './fortStairClear.js';
import { hammerfellParts } from './fortHammerfell.js';
import { palisadeParts } from './fortPalisade.js';
import { orcHoldParts } from './fortOrcHold.js';
import { daedricParts } from './fortDaedric.js';
import { specialParts } from './fortSpecial.js';
import { civitaParts } from './fortCivita.js';
import { karenParts } from './fortKaren.js';
import { diviaParts } from './fortDivia.js';
import { rosencourtParts } from './fortRosencourt.js';
import { mazeParts } from './fortMaze.js';
import { batch200Parts } from './fortBatch200.js';
import { outsideParts } from './fortOutside.js';
import { hookParts } from './fortHooks.js';
import { trapBuildParts } from './fortTrapBuild.js';

export const HALL_KIND = 700;
export const PAVING_DEPTH = 0.6;
export const FIRST_CITY_FORT_ID = 51521, LAST_CITY_FORT_ID = 51924;
export const SIDE_GATE_PORTCULLIS = 1, SIDE_GATE_BARRIER = 2, SIDE_GATE_TOWN = 3;

/** FortMod.cs FortKey: a DFU location id to the mod's fort key (the mod moved some ids in 1.2.0). */
export function fortKey(dfuId) {
  if (dfuId >= 47000 && dfuId <= 47039) return dfuId - 47000 + 62010;
  if (dfuId >= 47040 && dfuId <= 47099) return dfuId - 47040 + 62063;
  if (dfuId >= 47100 && dfuId <= 47187) return dfuId - 47100 + 62365;
  return dfuId;
}

/** Keep storeys: ground 0, floors every 4.4 m from 4.6; the roof is the top level. */
export const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);

export class FortLevel {
  /**
   * @param {object} o
   * @param {any} o.plan the layout (vendor/fortsofdaggerfall/Layouts/<site>.json)
   * @param {number} o.climate the location's climate base (CLIMATE_BASE_TYPES)
   * @param {number} o.locationId the location's id (its exterior header's LocationId)
   * @param {string} o.dungeonType the location's DungeonType name ('NoDungeon', 'OrcStronghold'...)
   * @param {boolean} o.hasDungeon
   * @param {string} o.regionName
   * @param {number} o.mapId
   * @param {Record<string, boolean>} [o.traps] the trap groups switched on (fortTrapSettings.js fortTrapFlags); none by default
   */
  constructor({ plan, climate, locationId, dungeonType, hasDungeon, regionName, mapId, traps = null }) {
    this.Plan = plan;
    this.climate = climate;
    this.LocationId = fortKey(locationId);
    this.dungeonType = plan.SurfaceType || dungeonType;   // what holds the walls may differ from what lives below
    this.hasDungeon = hasDungeon;
    this.RegionName = regionName;
    this.mapId = mapId;
    this.kit = new FortKit({ surfaceOf: fortSurfaces({ climate, desertPalette: plan.DesertPalette, special: plan.Special }) });
    /** Height the whole fort stands over its block (Fort Divia's raised platform). */
    this.lift = 0;
    this.paving = [];
    this.pavingCuts = [];
    this.curtainMerlonCells = [];
    this.stringCourses = new Map();
    this.DiagonalFills = 0;
    /** Ground the fort asks of the terrain: tile and height edits for the pixel build (moats, mesas). */
    this.terrain = { tiles: [], heights: [] };
    /** What later phases hang on (soldiers, ladders, ballistas, gates, quest spots), in the fort's frame. */
    this.hooks = { ladders: [], gates: [], winches: [], barricades: [], doors: [], spots: [] };
    this.Arrival = [0, 0, 0]; this.Courtyard = [0, 0, 0]; this.TravelArrival = null;
    this.StairFoot = [0, 0, 0]; this.StairTop = [0, 0, 0]; this.KeepFoot = [0, 0, 0]; this.KeepTop = [0, 0, 0];
    this.ArrivalYaw = 0;
    this.nobleStairFoot = null;
    /** Phase 5: the trap groups this build lays (fortTrapBuild.js) and the records it leaves for the trap host. */
    this.TrapFlags = traps ?? {};
    this.traps = [];
  }

  get S() { return this.Plan.Cell; }
  get HalfX() { return (this.Plan.Width * this.S) / 2; }
  get HalfZ() { return (this.Plan.Depth * this.S) / 2; }
  /** An orc hold's log palisade replaces its stone curtain too (FortHammerfell2.cs Timber). */
  get Timber() { return this.Plan.Scenario === 'Timber' || this.Plan.Scenario === 'OrcHold'; }
  /** A fort that hugs its city (FortBatch200.cs CityFort). */
  get CityFort() { return this.LocationId >= FIRST_CITY_FORT_ID && this.LocationId <= LAST_CITY_FORT_ID; }
  get IsConjurerKeep() { return this.Plan.KeepStyle === 'Conjurer'; }
  get KeepFloorCount() { const f = this.Plan.KeepFloors; return f <= 0 || f == null ? 2 : Math.max(2, Math.min(this.IsConjurerKeep ? 6 : 4, f)); }

  cell(x, height, z) { return [x * this.S - this.HalfX, height, z * this.S - this.HalfZ]; }
  /** The plan's cell kind at (x, z), -1 off the grid. */
  kind(x, z) { return x < 0 || z < 0 || x >= this.Plan.Width || z >= this.Plan.Depth ? -1 : this.Plan.Cells[z * this.Plan.Width + x]; }
  /** The C#'s Box. @returns the kit's box */
  Box(name, centre, size, surface = 0, parent = null, rot = null, o = {}) { return this.kit.box(name, centre, size, surface, { rot, parent, ...o }); }
  CBox(name, x, y, z, w, h, d, material = 0) { return this.Box(name, this.cell(x, y, z), [w * this.S, h, d * this.S], material); }
  Corners(centre, width, depth, height) {
    for (const dx of [-width / 2 + 0.08, width / 2 - 0.08]) for (const dz of [-depth / 2 + 0.08, depth / 2 - 0.08]) this.Box('Banded corner stone', add(centre, [dx, height / 2, dz]), [0.34, height, 0.34], 6);
  }

  Stairs(name, foot, top, width, masonry = 0, tread = 3) {
    this.noteStair(foot, top, width);   // its ends stay clear of props (fortStairClear.js)
    const delta = sub(top, foot), rise = delta[1];
    delta[1] = 0;
    const count = Math.ceil(rise / 0.18), run = len(delta) / count, rot = lookRotation(delta);
    if (foot[1] < 0.06) {
      const ax = Math.abs(delta[0]), az = Math.abs(delta[2]);
      this.pavingCuts.push([Math.min(foot[0], top[0]) - (az > 0 ? width / 2 : 0), Math.min(foot[2], top[2]) - (ax > 0 ? width / 2 : 0), ax + (az > 0 ? width : 0), az + (ax > 0 ? width : 0)]);
    }
    for (let i = 0; i < count; i++) {
      const h = (rise * (i + 1)) / count, p = add(foot, scl(delta, (i + 0.5) / count));
      this.Box(`${name} masonry ${i}`, add(p, [0, (h - 0.035) / 2, 0]), [width, h - 0.035, run], masonry, null, rot);
      this.Box(`${name} tread ${i}`, add(p, [0, h - 0.0175, 0]), [width, 0.035, run], tread, null, rot);
    }
  }

  /** Two wall cells meeting only diagonally leave a slit at the corner: the outer of the two cells between becomes wall. */
  FillDiagonalWallCorners() {
    const k = (x, z) => this.kind(x, z), wall = (v) => v >= 10 && v <= 13, P = this.Plan;
    for (let z = 0; z + 1 < P.Depth; z++) for (let x = 0; x < P.Width; x++) for (const dx of [1, -1]) {
      const a = k(x, z), b = k(x + dx, z + 1);
      if (!wall(a) || !wall(b)) continue;
      if (k(x + dx, z) !== 0 || k(x, z + 1) !== 0) continue;
      const cp = this.cell(x + dx + 0.5, 0, z + 0.5), cq = this.cell(x + 0.5, 0, z + 1.5);
      const useP = cp[0] * cp[0] + cp[2] * cp[2] >= cq[0] * cq[0] + cq[2] * cq[2];
      const fx = useP ? x + dx : x, fz = useP ? z : z + 1;
      P.Cells[fz * P.Width + fx] = a === 10 || a === 12 || b === 10 || b === 12 ? 10 : 11;
      this.DiagonalFills++;
    }
  }

  /** Each merlon stands on its cell's outer edge, 0.5 m deep, leaving the walk behind it. */
  CurtainMerlons() {
    const S = this.S;
    for (const m of this.curtainMerlonCells) {
      const low = m[1] === 1, c = this.cell(m[0] + 0.5, low ? 4.05 : 6.55, m[2] + 0.5);
      let outward = null;
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = m[0] + d[0], z = m[2] + d[1], off = x < 0 || z < 0 || x >= this.Plan.Width || z >= this.Plan.Depth;
        if ((off ? 0 : this.kind(x, z)) !== 0) continue;
        if (off || !this.insideCourt([x, z])) { outward = [d[0], 0, d[1]]; break; }
      }
      if (!outward) continue;   // an inner row (no outer side) is walk, not parapet
      const at = add(c, scl(outward, S / 2 - 0.25)), acrossX = outward[0] !== 0;
      this.Box('Curtain merlon', at, acrossX ? [0.5, 1.1, 0.86] : [0.86, 1.1, 0.5], 0);
    }
  }

  Tower(b) {
    if (this.Plan.Special === 'Civita' && b.Kind === 34) { this.bellTower(b); return; }
    const style = this.styleOf(b);
    if (style === 'Square') this.SquareTower(b); else this.styledTower(b, style);
  }

  SquareTower(b) {
    const x = b.X + b.Width / 2, z = b.Z + b.Depth / 2, S = this.S;
    this.CBox('Tower masonry', x, 2.95, z, b.Width, 6.1, b.Depth);
    this.stringCourses.set(b, this.Box('Tower string course', this.cell(x, 5.6, z), [(b.Width + 0.16) * S, 0.24, (b.Depth + 0.16) * S], 1));
    this.Corners(this.cell(x, 0, z), b.Width * S, b.Depth * S, 6);
    // The open fighting deck meets the wall walk; taller corner piers distinguish the towers.
    for (const dx of [-b.Width / 2 + 0.18, b.Width / 2 - 0.18]) for (const dz of [-b.Depth / 2 + 0.18, b.Depth / 2 - 0.18]) this.CBox('Tower corner pier', x + dx, 6.95, z + dz, 0.4, 1.9, 0.4, 6);
    for (let i = 0; i < b.Width; i++) {
      this.CBox('Tower merlon', b.X + i + 0.5, 6.55, b.Z + 0.18, 0.5, 1.1, 0.36);
      this.CBox('Tower merlon', b.X + i + 0.5, 6.55, b.Z + b.Depth - 0.18, 0.5, 1.1, 0.36);
    }
    for (let i = 1; i < b.Depth - 1; i++) {
      // East-facing openings connect both decks to the eastern wall walk.
      if (i !== (b.WestOpening ?? 0)) this.CBox('Tower merlon', b.X + 0.18, 6.55, b.Z + i + 0.5, 0.36, 1.1, 0.5);
      if (i !== Math.floor(b.Depth / 2)) this.CBox('Tower merlon', b.X + b.Width - 0.18, 6.55, b.Z + i + 0.5, 0.36, 1.1, 0.5);
    }
  }

  Gatehouse(b) {
    const P = this.Plan, S = this.S;
    const p = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2), rot = yawQ(b.Yaw ?? 0);
    const turned = (b.Yaw ?? 0) % 180 !== 0, main = b.Step === P.MainGateStep;
    const width = turned ? b.Depth : b.Width;
    const w = width * S, d = (turned ? b.Width : b.Depth) * S, side = (w - 3.6) / 2;
    const R = (v) => add(p, qrot(rot, v));
    this.Corners(p, b.Width * S, b.Depth * S, 6);
    this.Box('Gatehouse west pier', R([-(w - side) / 2, 2.9, 0]), [side, 6.2, d], 0, null, rot);
    this.Box('Gatehouse east pier', R([(w - side) / 2, 2.9, 0]), [side, 6.2, d], 0, null, rot);
    // Every main gate has a portcullis; walled side gatehouses are closed too (fortGates.js).
    const sideKind = main ? 0 : this.sideGateKind(b);
    const portcullis = main || sideKind === SIDE_GATE_PORTCULLIS || sideKind === SIDE_GATE_TOWN;
    let inside = [0, 0, 0], ladderTop = [1e4, 1e4, 1e4];
    if (sideKind !== 0) { inside = this.insideOf(p, rot); ladderTop = add(this.sideGateLadderFoot(p, inside, w, d, side), [0, 6.2, 0]); }
    this.Box('Gatehouse lintel', add(p, [0, portcullis ? 4.5 : 5.2, 0]), [3.6, portcullis ? 3 : 1.6, d], 1, null, rot);
    if (b.DressedEntrance) this.PortalTrim(R(scl(BACK, d / 2)), rot, 3.6, portcullis ? 3 : 4.4);
    for (let i = 0; i < width; i++) for (const dz of [-d / 2 + 0.25, d / 2 - 0.25]) {
      // Open only where a wall walk or the rampart stair comes onto the roof.
      const at = R([(i + 0.5) * S - w / 2, 6.55, dz]), beyond = add(at, qrot(rot, [0, 0, Math.sign(dz) * (0.25 + S / 2)]));
      if (this.WalkCell(beyond) || dist2(at, P.StairTop) < 1.5) continue;
      if (dist2(at, ladderTop) < 1.0) continue;   // the side gate ladder comes up here
      this.Box('Gatehouse battlement', at, [0.9, 1.1, 0.5], 0, null, rot);
    }
    if (sideKind !== 0) this.sideGate(b, sideKind, p, inside, w, d, side);
    if (!main) return;
    this.Arrival = R(scl(BACK, d / 2 + 5));
    this.Courtyard = R(scl(FORWARD, d / 2 + 3));
    this.ArrivalYaw = b.Yaw ?? 0; this.TravelArrival = this.Arrival;
    // The portcullis. Dungeon Systems winds it (a later phase); until then it stands raised, so the yard is open.
    const raised = 3, gate = { pos: add(p, [0, raised, 0]), rot };
    for (let i = 0; i < 9; i++) this.Box('Iron upright', [-1.6 + i * 0.4, 1.4, 0], [0.12, 2.8, 0.16], 4, gate, null, { moving: 'portcullis', solid: false });
    for (let i = 0; i < 4; i++) this.Box('Iron crossbar', [0, 0.4 + i * 0.66, 0], [3.6, 0.12, 0.18], 4, gate, null, { moving: 'portcullis', solid: false });
    this.hooks.gates.push({ name: 'south-portcullis', at: p, yaw: b.Yaw ?? 0, size: [3.6, 2.8, 0.2], travel: 4.2, lift: 3, town: !!P.Town });
    if (P.Town) {
      // One winch on the roof, beside the portcullis slot, facing into the fort.
      const roofWinch = R([0, 6.75, d / 2 - 1.1]);
      this.Box('Roof gate winch plinth', add(roofWinch, qrot(rot, [0, -0.56, 0.12])), [0.65, 0.42, 0.36], 1, null, rot);
      this.Winch('Roof gate winch', roofWinch, rot, -1);
      return;
    }
    this.Winch('Outer gate winch', R([2.15, 1.4, -d / 2 - 0.25]), rot, -1);
    this.Winch('Inner gate winch', R([2.15, 1.4, d / 2 + 0.25]), rot, 1);
    // Hostile forts bar the outside winch with nailed planks (a Dungeon Systems barricade later).
    this.Planks(R([2.15, 1.4, -d / 2 - 0.25]), rot);
  }

  /** Three boards nailed across the front of a winch wheel, on two battens fixed to the masonry. */
  Planks(centre, rot) {
    const root = { pos: add(centre, qrot(rot, [0, 0, -0.52])), rot };
    for (const x of [-0.44, 0.44]) this.Box('Plank batten', [x, 0, 0.405], [0.09, 0.95, 0.73], 2, root, null, { solid: false, moving: 'outer-winch-planks' });
    const tilt = [-12, 0, 14];
    for (let i = 0; i < 3; i++) this.Box('Nailed plank', [0, -0.3 + i * 0.3, 0], [1.05, 0.2, 0.05], 2, root, euler(0, 0, tilt[i]), { solid: false, moving: 'outer-winch-planks' });
    this.hooks.barricades.push({ name: 'outer-winch-planks', at: root.pos, rot, size: [1.0, 0.95, 0.16], hits: 4, lock: 8 });
  }

  /** A full-height curtain cell (its top is a wall walk) at this local point. */
  WalkCell(local) {
    const x = Math.floor((local[0] + this.HalfX) / this.S), z = Math.floor((local[2] + this.HalfZ) / this.S);
    const k = this.kind(x, z);
    return k === 10 || k === 12;
  }

  /** A winch: mounting, axle, a ten-piece rim, spokes and a grip (drawn still; a later phase turns it). */
  Winch(name, centre, rot, facing) {
    this.Box(`${name} mounting`, sub(centre, qrot(rot, [0, 0, 0.12 * facing])), [0.65, 0.7, 0.36], 2, null, rot);
    const hub = add(centre, qrot(rot, [0, 0, 0.25 * facing]));
    this.Box(`${name} axle`, add(centre, qrot(rot, [0, 0, 0.16 * facing])), [0.12, 0.12, 0.24], 4, null, rot, { solid: false });
    const wheel = { pos: hub, rot };
    for (let i = 0; i < 10; i++) {
      const angle = angleAxis(i * 36, FORWARD);
      this.Box('Winch rim', qrot(angle, [0, 0.32, 0]), [0.208, 0.076, 0.085], 4, wheel, angle, { solid: false, moving: name });
    }
    this.Box('Winch spoke', [0, 0, 0], [0.66, 0.075, 0.08], 2, wheel, null, { solid: false, moving: name });
    this.Box('Winch spoke', [0, 0, 0], [0.075, 0.66, 0.068], 2, wheel, null, { solid: false, moving: name });
    this.Box('Winch grip', [0.31, 0, 0.09 * facing], [0.1, 0.1, 0.17], 2, wheel, null, { solid: false, moving: name });
    this.hooks.winches.push({ name, at: hub, rot, facing });
  }

  Keep(b) {
    const P = this.Plan, S = this.S;
    if (P.KeepStyle === 'RoundDonjon') { this.donjon(b); return; }
    const x = b.X + b.Width / 2, z = b.Z + b.Depth / 2, w = b.Width * S, d = b.Depth * S;
    const p = this.cell(x, 0, z);
    const karen = P.Special === 'Karen', wall = karen ? KAREN_HARLING : 0;
    if (!karen) this.Corners(p, w, d, 9);
    this.Box('Keep paving', add(p, [0, 0.015, 0]), [w, 0.09, d], 3);
    this.pavingCuts.push([p[0] - w / 2, p[2] - d / 2, w, d]);
    const floors = this.KeepFloorCount, roof = keepLevel(floors);
    this.Box('Keep west wall', add(p, [-w / 2 + 0.35, roof / 2, 0]), [0.7, roof, d], wall);
    this.Box('Keep east wall', add(p, [w / 2 - 0.35, roof / 2, 0]), [0.7, roof, d], wall);
    this.Box('Keep north wall', add(p, [0, roof / 2, d / 2 - 0.35]), [w, roof, 0.7], wall);
    for (const side of [-1, 1]) this.Box('Keep entry pier', add(p, [side * (w / 4 + 0.75), roof / 2, -d / 2 + 0.35]), [w / 2 - 1.5, roof, 0.7], wall);
    this.Box('Keep entry lintel', add(p, [0, (3.5 + roof) / 2, -d / 2 + 0.35]), [3, roof - 3.5, 0.7], karen ? wall : 1);
    if (b.DressedEntrance) this.PortalTrim(add(p, scl(BACK, d / 2)), QI, 3, 3.5, karen ? KAREN_GOLD : 1);
    this.KeepFoot = add(p, [-w / 2 + 1.55, 0, -d / 2 + 1.5]);
    const mid = add(p, [-w / 2 + 1.55, 4.6, d / 2 - 1.6]);
    // Two flights share the west strip, with the upper flight returning south on its east side.
    this.Stairs('Keep lower stair', this.KeepFoot, mid, 1.55);
    const upperStart = add(mid, scl(RIGHT, 1.85));
    this.KeepTop = add(p, [-w / 2 + 3.4, 9, -d / 2 + 2]);
    this.nobleStairFoot = upperStart;
    this.Stairs('Keep upper stair', upperStart, this.KeepTop, 1.55);
    // Taller keeps: further flights alternate between the west lane (north-bound) and the east lane.
    for (let f = 3; f <= floors; f++) {
      const a = f % 2 === 1 ? add(p, [-w / 2 + 1.55, keepLevel(f - 1), -d / 2 + 1.5]) : add(p, [-w / 2 + 3.4, keepLevel(f - 1), d / 2 - 1.6]);
      const b2 = f % 2 === 1 ? add(p, [-w / 2 + 1.55, keepLevel(f), d / 2 - 1.6]) : add(p, [-w / 2 + 3.4, keepLevel(f), -d / 2 + 2]);
      this.Stairs(`Keep stair ${f}`, a, b2, 1.55);
      this.KeepTop = b2;
      this.nobleStairFoot = a;
    }
    this.buildKeepRooms(p, w, d, mid, upperStart);
    if (karen) { this.karenRoof(p, w, d, roof); return; }
    const gap = this.WalkLadder(b, roof);
    if (P.DesertRoof) this.buildDesertKeep(p, w, d, roof);
    for (let i = 0; i < b.Width; i++) for (const dz of [-d / 2 + 0.25, d / 2 - 0.25]) {
      if (P.DesertRuin && (i + (dz < 0 ? 2 : 0)) % 4 >= 2) continue;
      const at = add(p, [(i + 0.5) * S - w / 2, roof + 0.55, dz]);
      if (dist2(at, gap) > 0.6) this.Box('Keep battlement', at, [0.95, 1.1, 0.5]);
    }
    for (const dx of [-w / 2 + 0.25, w / 2 - 0.25]) for (let i = 1; i < b.Depth - 1; i++) {
      if (P.DesertRuin && (i + (dx < 0 ? 1 : 0)) % 4 >= 2) continue;
      const at = add(p, [dx, roof + 0.55, (i + 0.5) * S - d / 2]);
      if (dist2(at, gap) > 0.6) this.Box('Keep battlement', at, [0.5, 1.1, 0.95]);
    }
  }

  /**
   * A wall walk that runs into a keep face: a short ladder from the walk up to the roof, at the middle of where they
   * meet (Dungeon Systems' ladder: a hook for a later phase). Returns the merlon spot left open above it.
   */
  WalkLadder(b, roof) {
    const walk = (x, z) => this.kind(x, z) === 10 || this.kind(x, z) === 12;
    const range = (a, n) => Array.from({ length: Math.max(0, n) }, (_, i) => a + i);
    const faces = [
      { face: FORWARD, cells: range(b.X, b.Width).filter((x) => walk(x, b.Z + b.Depth)).map((x) => [x + 0.5, b.Z + b.Depth]) },
      { face: RIGHT, cells: range(b.Z + 1, b.Depth - 2).filter((z) => walk(b.X + b.Width, z)).map((z) => [b.X + b.Width, z + 0.5]) },
      { face: LEFT, cells: range(b.Z + 1, b.Depth - 2).filter((z) => walk(b.X - 1, z)).map((z) => [b.X, z + 0.5]) },
    ];
    for (const f of faces) {
      if (!f.cells.length) continue;
      const c = f.cells[Math.floor(f.cells.length / 2)];
      const foot = add(this.cell(c[0], 6.0, c[1]), scl(f.face, 0.05));
      this.KeepLadder = { at: foot, height: roof - 6.0 + 1.15, yaw: (Math.atan2(f.face[0], f.face[2]) * 180) / Math.PI };
      this.hooks.ladders.push({ name: 'keep-ladder', ...this.KeepLadder });
      return sub(foot, scl(f.face, 0.3));
    }
    return [1e4, 1e4, 1e4];
  }

  Stockade(line) {
    const delta = sub(line.End, line.Start), bays = Math.ceil(len(delta) / 1.8), rot = lookRotation(delta);
    for (let i = 0; i < bays; i++) this.Box('Stockade stake', add(add(line.Start, scl(delta, i / bays)), [0, 1.3, 0]), [0.28, 2.6, 0.28], 2, null, rot);
    const mid = scl(add(line.Start, line.End), 0.5);
    for (const y of [0.58, 1.16, 1.74, 2.32]) this.Box('Stockade timber', add(mid, [0, y, 0]), [line.Width, 0.57, len(delta)], 2, null, rot);
  }

  Path(a, b, width) {
    if (a[0] !== b[0] && a[2] !== b[2]) return;   // the C# refused a slanted piece
    this.paving.push([Math.min(a[0], b[0]) - width / 2, Math.min(a[2], b[2]) - width / 2, Math.abs(a[0] - b[0]) + width, Math.abs(a[2] - b[2]) + width]);
  }

  /**
   * The courtyard's paving: the paths' rects joined, the buildings' and stairs' floors cut out (Dungeon Systems'
   * DungeonPaving). Laid on a 0.3 m grid and merged into strips, 6 cm proud of the ground and PAVING_DEPTH deep.
   */
  BuildPaths() {
    if (!this.paving.length) return;   // Daedric ruins and orc holds have no paths
    const g = 0.3, R = this.paving;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of R) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[0] + r[2]); z1 = Math.max(z1, r[1] + r[3]); }
    const nx = Math.ceil((x1 - x0) / g), nz = Math.ceil((z1 - z0) / g);
    const inR = (list, x, z) => list.some((r) => x >= r[0] && x < r[0] + r[2] && z >= r[1] && z < r[1] + r[3]);
    const on = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * g, z = z0 + (j + 0.5) * g;
      on[j * nx + i] = inR(R, x, z) && !inR(this.pavingCuts, x, z) ? 1 : 0;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx;) {
      if (!on[j * nx + i]) { i++; continue; }
      let e = i;
      while (e + 1 < nx && on[j * nx + e + 1]) e++;
      // Grow the strip down rows that hold the same run.
      let f = j;
      const same = (row) => { for (let k = i; k <= e; k++) if (!on[row * nx + k]) return false; return (i === 0 || !on[row * nx + i - 1]) && (e === nx - 1 || !on[row * nx + e + 1]); };
      while (f + 1 < nz && same(f + 1)) f++;
      for (let r = j; r <= f; r++) for (let k = i; k <= e; k++) on[r * nx + k] = 0;
      const w = (e - i + 1) * g, d = (f - j + 1) * g;
      this.Box('Courtyard joined paving', [x0 + i * g + w / 2, 0.06 - PAVING_DEPTH / 2, z0 + j * g + d / 2], [w, PAVING_DEPTH, d], 3);
      i = e + 1;
    }
  }

  /** A plan without an authored yard: the fletcher and the stockpile are reused, the other plots stay open ground. */
  Furnish() {
    for (const b of this.Plan.Buildings.filter((q) => q.Kind === 51 || q.Kind === 60)) {
      const x = b.X + b.Width / 2, z = b.Z + b.Depth / 2, S = this.S;
      this.CBox('Abandoned utility foundation', x, 0.02, z, b.Width - 0.15, 0.2, b.Depth - 0.15, 1);
      this.pavingCuts.push([(b.X + 0.075) * S - this.HalfX, (b.Z + 0.075) * S - this.HalfZ, (b.Width - 0.15) * S, (b.Depth - 0.15) * S]);
      if (b.Kind === 51) this.Smithy(this.cell(x, 0.12, z));
      if (b.Kind === 60) for (let i = 0; i < 5; i++) this.Box('Abandoned supply crate', this.cell(b.X + 0.8 + (i % 3) * 1.2, 0.65, b.Z + 0.8 + Math.floor(i / 3) * 1.4), [1, 1, 1], 2);
    }
    this.hooks.spots.push({ name: 'tent', at: this.Plan.Tent });   // a DET tent (Daggerfall Expanded Textures) in the C#
  }

  /**
   * A timber canopy frame (the C#'s DET cloth cover is not bundled: posts, beams, rails and knee braces only, laid
   * where the cover's 5.8 m frame stood).
   */
  Canopy(p) {
    const left = p[0] - 2.65, right = p[0] + 2.65, front = p[2] - 2.65, back = p[2] + 2.65;
    for (const x of [left, right]) for (const z of [front, back]) this.Box('Smithy timber post', [x, p[1] + 1.45, z], [0.18, 2.9, 0.18], 2);
    for (const z of [front, back]) this.Box('Smithy roof beam', [(left + right) / 2, p[1] + 2.99, z], [right - left + 0.18, 0.18, 0.18], 2);
    for (const x of [left, right]) {
      this.Box('Smithy roof rail', [x, p[1] + 2.99, (front + back) / 2], [0.18, 0.18, back - front - 0.18], 2);
      for (const z of [front, back]) {
        const a = [x, p[1] + 2.25, z], b = [x + (x === left ? 0.65 : -0.65), p[1] + 2.88, z];
        this.Box('Smithy knee brace', scl(add(a, b), 0.5), [0.12, 0.12, len(sub(b, a))], 2, null, lookRotation(sub(b, a)), { solid: false });
      }
    }
    this.hooks.spots.push({ name: 'canopy-cloth', at: p });
  }

  Smithy(p) {
    this.Canopy(p);
    this.Box('Cold forge hearth', add(p, [1.6, 0.5, 2.1]), [1.5, 1, 1.5], 1);
    this.Box('Forge chimney', add(p, [1.6, 1.9, 2.95]), [0.7, 3.8, 0.6]);
    const base = add(p, [-1, 0, 0]);
    this.Box('Anvil base', add(base, [0, 0.35, 0]), [0.8, 0.7, 0.65], 2);
    for (const z of [-0.331, 0.331]) this.Box('Anvil stump iron strap', add(base, [0, 0.48, z]), [0.8, 0.07, 0.025], 4, null, null, { solid: false });
    this.Anvil(add(base, [0, 0.7, 0]));
    this.Box('Smith hammer handle', add(p, [0.6, 1.03, 2.0]), [0.65, 0.06, 0.06], 2, null, null, { solid: false });
    this.Box('Smith hammer head', add(p, [0.9, 1.1, 2.0]), [0.16, 0.2, 0.28], 4, null, null, { solid: false });
  }

  /** A forged anvil with horn and waist (a hand-made mesh, as in the C#). */
  Anvil(p) {
    const v = [], t = [];
    const quad = (a, b, c, d) => { const i = v.length; v.push(a, b, c, d); t.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const heights = [0, 0.09, 0.13, 0.3, 0.43, 0.47], lengths = [0.9, 0.9, 0.4, 0.5, 1.05, 1.05], widths = [0.52, 0.52, 0.24, 0.28, 0.38, 0.38];
    const rings = heights.map((h, i) => [[-lengths[i] / 2, h, -widths[i] / 2], [-lengths[i] / 2, h, widths[i] / 2], [lengths[i] / 2, h, widths[i] / 2], [lengths[i] / 2, h, -widths[i] / 2]]);
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < 4; j++) quad(rings[i - 1][j], rings[i - 1][(j + 1) % 4], rings[i][(j + 1) % 4], rings[i][j]);
    const face = rings[rings.length - 1];
    quad(face[0], face[1], face[2], face[3]);
    // Tapered octagonal horn rises slightly towards its tip; the heel and striking face stay flat.
    let previous = null;
    const hx = [-0.52, -0.74, -1.03], hy = [0.36, 0.4, 0.43], ry = [0.1, 0.07, 0.015], rz = [0.16, 0.1, 0.015];
    for (let ring = 0; ring < 3; ring++) {
      const points = [];
      for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4; points.push([hx[ring], hy[ring] + Math.cos(a) * ry[ring], Math.sin(a) * rz[ring]]); }
      if (previous) for (let j = 0; j < 8; j++) quad(previous[j], previous[(j + 1) % 8], points[(j + 1) % 8], points[j]);
      previous = points;
    }
    for (let j = 1; j < 7; j++) { const i = v.length; v.push(previous[0], previous[j], previous[j + 1]); t.push(i, i + 1, i + 2); }
    const world = v.map((q) => add(p, q));
    this.kit.meshOf('Iron anvil', world, v.map((q) => [q[0], q[1] + q[2]]), t, 4, false);
    this.Box('Iron anvil collider', add(p, [-0.25, 0.235, 0]), [1.56, 0.47, 0.52], 4, null, null, { solid: true }).seen = false;
  }

  PortalTrim(mouth, rot, width, height, surface = 1) {
    if (this.Plan.DesertPalette) { this.desertPortal(mouth, rot, width, height); return; }
    for (const side of [-1, 1]) this.Box('Dressed portal jamb', add(mouth, qrot(rot, [side * (width / 2 + 0.16), height / 2, -0.07])), [0.32, height, 0.24], surface, null, rot, { solid: false });
    this.Box('Dressed portal lintel', add(mouth, qrot(rot, [0, height + 0.13, -0.07])), [width + 0.64, 0.26, 0.26], surface, null, rot, { solid: false });
  }

  /**
   * The plan's dressing: classic flats and models (the C#'s Decorate). Townsfolk, soldiers and their banners are
   * people and owner art: a later phase (their spots go to hooks.spots).
   */
  Decorate() {
    const D = this.Plan.Decorations;
    if (!D?.length) return;
    const { shifts, dropped } = this.FitTowerProps();
    for (let i = 0; i < D.length; i++) {
      const item = D[i];
      if (dropped.has(i)) continue;
      const pos = add(item.Position, shifts.get(i) ?? [0, 0, 0]);
      if (item.BannerMaterial || item.Faction) { this.hooks.spots.push({ name: item.Name, kind: item.BannerMaterial ? 'banner' : 'person', at: pos, index: i, faction: item.Faction ?? 0, yaw: item.Yaw ?? 0, width: item.Width ?? 0, archive: item.Archive, record: item.Record }); continue; }
      if (item.Model) this.kit.model(item.Name, item.Model, item.Position, item.Width, item.Yaw ?? 0);
      else if (item.Archive >= 10000) this.hooks.spots.push({ name: item.Name, kind: 'det-flat', at: pos, archive: item.Archive, record: item.Record });
      else this.kit.flat(item.Name, item.Archive, item.Record, pos);
    }
  }

  /**
   * Raised prop flats belong to the nearest tower deck: each tower's group moves as one block inside the merlons. A
   * timber fort's raised props go (its towers are the palisade's).
   */
  FitTowerProps() {
    const shifts = new Map(), dropped = new Set(), P = this.Plan, S = this.S;
    const towers = P.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 34), armed = new Set(this.ballistaTowers());
    const groups = new Map();
    for (let i = 0; i < P.Decorations.length; i++) {
      const d = P.Decorations[i];
      if (d.Position[1] < 3 || d.Model || d.BannerMaterial || d.Faction) continue;
      if (this.Timber) { dropped.add(i); continue; }
      let owner = null, best = 2;
      for (const t of towers) {
        const c = this.cell(t.X + t.Width / 2, 0, t.Z + t.Depth / 2);
        const outside = Math.max(Math.abs(d.Position[0] - c[0]) - (t.Width * S) / 2, Math.abs(d.Position[2] - c[2]) - (t.Depth * S) / 2);
        if (outside < best) { best = outside; owner = t; }
      }
      if (!owner) continue;
      if (!groups.has(owner)) groups.set(owner, []);
      groups.get(owner).push(i);
    }
    const fit = (lo, hi, min, max) => (hi - lo > max - min ? (min + max - lo - hi) / 2 : lo < min ? min - lo : hi > max ? max - hi : 0);
    for (const [t, list] of groups) {
      if (armed.has(t)) { for (const i of list) dropped.add(i); continue; }
      const items = list.map((i) => P.Decorations[i].Position), c = this.cell(t.X + t.Width / 2, 0, t.Z + t.Depth / 2);
      const hx = this.deckHalf(t, true), hz = this.deckHalf(t, false);
      const xs = items.map((q) => q[0]), zs = items.map((q) => q[2]);
      const shift = [fit(Math.min(...xs), Math.max(...xs), c[0] - hx, c[0] + hx), 0, fit(Math.min(...zs), Math.max(...zs), c[2] - hz, c[2] + hz)];
      for (const i of list) shifts.set(i, shift);
    }
    return { shifts, dropped };
  }

  /** The whole build, in the C#'s order (FortLevel.cs Build). */
  build() {
    const P = this.Plan;
    if (!P || P.Width < 1 || P.Width > 54 || P.Depth < 1 || P.Depth > 54 || P.Cell !== 1.8 || !P.Cells || P.Cells.length !== P.Width * P.Depth
      || !P.Buildings || P.Buildings.filter((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === P.MainGateStep).length !== 1)
      throw new Error(`Invalid fort blueprint: ${P?.Source}`);
    if (P.RedguardPatrols && !P.RedguardPatrols.length) P.RedguardPatrols = null;
    P.Paths ??= []; P.Scenery ??= []; P.Enemies ??= []; P.Chests ??= [];
    if (P.Special === 'Divia') this.lift += this.diviaHeight();
    this.planScenario();   // Fort Hasal's summit stands on its raised peak
    if (P.Special === 'Civita') this.civitaOpenSides();
    this.planKarisGarden();   // Fort Karis's walled maze garden (fortSpecial.js)
    const daedric = P.Scenario === 'Daedric', orcHold = P.Scenario === 'OrcHold';
    if (daedric) this.daedricPlan();
    if (orcHold) this.orcPlan();
    if (!this.Timber && !daedric) this.planSecondEntrance();
    this.planRampart();
    if (P.BoundaryTrim) this.Corners([0, 0, 0], P.Width * this.S, P.Depth * this.S, 6);
    if (!daedric && !orcHold) this.FillDiagonalWallCorners();
    // Horizontal runs keep every wall cell while cutting the box count.
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) {
      const kind = this.kind(x, z);
      if (kind < 10 || kind > 13 || this.rottenWalkCell(x, z) || this.Timber || daedric) continue;
      const low = kind === 11 || kind === 13, start = x;
      while (x + 1 < P.Width && this.kind(x + 1, z) === kind && !this.rottenWalkCell(x + 1, z)) x++;
      this.CBox('AIV curtain wall', (start + x + 1) / 2, low ? 1.65 : 2.9, z + 0.5, x - start + 1, low ? 3.7 : 6.2, 1);
      if (kind === 12 || kind === 13) for (let i = start; i <= x; i++) this.curtainMerlonCells.push([i, low ? 1 : 0, z]);
    }
    if (daedric) this.daedricStructures();
    else if (orcHold) this.orcStructures();
    else for (const b of P.Buildings) {
      if (b.Kind >= 30 && b.Kind <= 34) { if (!this.Timber) this.Tower(b); } else if (b.Kind >= 40 && b.Kind <= 43) this.Gatehouse(b); else if (b.Kind === 38) this.Keep(b); else if (b.Kind === HALL_KIND) this.hall(b);
    }
    this.CurtainMerlons();
    if (P.Stockades && !orcHold) for (const line of P.Stockades) this.Stockade(line);
    this.buildMoat();
    this.StairFoot = P.StairFoot; this.StairTop = P.StairTop;
    if (!this.Timber && !daedric) {   // a timber fort's walk is the palisade's, reached by its ladders
      this.Stairs('West wall stair', this.StairFoot, this.StairTop, 2.4);
      const dir = flat(sub(this.StairTop, this.StairFoot)), n = norm(dir), rot = lookRotation(dir), ld = P.LandingDepth;
      this.Box('Rampart stair landing', sub(add(this.StairTop, scl(n, ld / 2)), [0, 0.15, 0]), [3.6, 0.3, ld], 1, null, rot);
      // Solid masonry under the landing joins the last step to the wall face.
      this.Box('Rampart stair landing pier', add(add([this.StairTop[0], 0, this.StairTop[2]], scl(n, ld / 2)), [0, (this.StairTop[1] - 0.3) / 2, 0]), [3.6, this.StairTop[1] - 0.3, ld], 0, null, rot);
    }
    for (const path of P.Paths) this.Path(path.Start, path.End, path.Width);
    if (P.AuthoredYard) {
      if (P.BuildingFloors) for (const r of P.BuildingFloors) this.pavingCuts.push(r);
      this.spreadKeepApron();   // smithy, camp, feature and dressing off the keep's front (fortApron.js)
      for (const camp of P.Camps ?? []) this.hooks.spots.push({ name: 'tent', at: camp });
      for (const smithy of P.Smithies ?? []) {
        this.Box('Smithy foundation', add(smithy, [0, -0.04, 0]), [6.8, 0.08, 6.6], 3);
        this.pavingCuts.push([smithy[0] - 3.4, smithy[2] - 3.3, 6.8, 6.6]);
        this.Smithy(smithy);
      }
      for (const stall of P.MarketStalls ?? []) {
        this.Canopy(stall);
        // The counter faces the lane with its long side; the keeper stands behind it (stall z + 1.7).
        this.placeAlong('Market counter', 41108, add(stall, [0, 0, 0.55]), 3.1, true, 0.9);
        this.kit.flat('Market bread', 211, 31, [stall[0] - 0.6, 0.9, stall[2] + 0.55]);
        this.kit.flat('Market plate', 211, 40, [stall[0] + 0.5, 0.9, stall[2] + 0.5]);
        this.kit.flat('Market hamper', 205, 44, add(stall, [-1.6, 0, 1.5]));
        this.kit.flat('Market water barrel', 205, 0, add(stall, [1.45, 0, 1.5]));
        this.hooks.spots.push({ name: 'stall-keeper', at: add(stall, [0, 0, 1.7]) });
      }
      if (P.Feature) this.buildYardFeature(P.Feature);
      for (const plot of P.DesertPlots ?? []) this.buildDesertPlot(plot);
    } else this.Furnish();
    this.Decorate();
    if (P.HasBarracks) this.buildBarracks(P.BarracksPosition);
    if (!P.Town && this.hasDungeon && !daedric) this.buildCellarEntrance(P.Buildings.find((b) => b.Kind === 38));
    this.buildBallistas();
    this.wallGalleries();   // a wider wall walk on the inner face (fortGalleries.js), after ladders and props
    if (!this.Timber && !daedric) { this.buildLowWallStairs(); this.openTowerMerlons(); }
    if (!this.Timber && !daedric) { this.buildSecondEntrance(); this.buildNightTorches(); }
    this.buildSpecial();
    this.candlesOnTables();
    this.innerWallLadders();
    if (!daedric && !orcHold) this.keepWindows();   // after everything that may stand against a keep wall
    this.removeLaddersInStairs();
    if (P.DesertPalette) this.buildDesertDeckAccess();
    this.planLadderSnaps();
    this.prepareExteriorTrapSites();
    this.buildGimmicks();
    if (P.Special === 'Karen') this.karenMaze();   // FortGimmicks.cs BuildGimmicks: Fort Karis's garden maze (fortMaze.js)
    this.beastCageIn();
    this.clearStairEnds();   // nothing stands at the foot or head of a stair (fortStairClear.js)
    this.BuildPaths();
    if (!this.Timber && !daedric) this.lastMerlonSweep();
    this.cutGalleriesAtLadders();
    this.dropFloatingTeeth();
    if (P.Town) this.findKeepNobleSpot();
    this.hooks.spots.push({ name: 'arrival', at: this.Arrival, yaw: this.ArrivalYaw });
    return this;
  }
}

Object.assign(FortLevel.prototype, hookParts, towerParts, hollowTowerParts, gateParts, windowParts, roomParts, featureParts, galleryParts,
  apronParts, stairClearParts, hammerfellParts, palisadeParts, orcHoldParts, daedricParts, specialParts, civitaParts, karenParts, diviaParts, rosencourtParts, mazeParts, batch200Parts, outsideParts);
// Phase 5's traps replace fortHooks.js's no-ops; they carry getters, so they are defined, not assigned.
Object.defineProperties(FortLevel.prototype, Object.getOwnPropertyDescriptors(trapBuildParts));

// For the parts' convenience: the kit's maths, one import.
export { QI, add, sub, scl, norm, flat, len, dist2, yawQ, lookRotation, angleAxis, qrot, euler, UP, FORWARD, BACK, RIGHT, LEFT };
