// BUNNYFALL: Forts of Daggerfall, the port of FortRooms.cs (keep floors and rooms, halls, yard features, barracks, cages and gibbets, prop placing). Mixed into FortLevel (fortLevel.js).
// The C# measured each classic model's mesh bounds at run time; the node build has no game data, so the few models
// these rooms use carry their ARCH3D extents here (MODEL_DIMS) and props are placed from those. Moving parts (cage
// gates, the gibbet door, levers, the barracks door) are drawn closed and not solid, tagged `moving`, and listed in
// hooks.doors for the phase that adds Dungeon Systems' movers. People (the keep's orc woman, the warchief's throne
// guard) and DFU-only visuals (light prefabs) are left out.
import { QI, add, sub, scl, len, yawQ, lookRotation, angleAxis, qrot, qmul, euler, FORWARD, BACK, RIGHT, LEFT } from './fortKit.js';
import { keepLevel } from './fortLevel.js';

export const KEEP_CEILING = 8.6, TABLE_HEIGHT = 0.82, CAGE_LOCK = 8, CAGE_TRAVEL = 1.44;

/** ARCH3D extents (x, y, z) of the models the rooms place; only the ratios matter. All are longest along x. */
const MODEL_DIMS = {
  41000: [88.19, 19.29, 64.76],   // bunk
  41003: [72, 92, 38],            // cupboard
  41105: [72, 22, 20],            // bench
  41108: [70.86, 30.71, 47.24],   // table
};
const dimsOf = (id) => MODEL_DIMS[id] ?? [1, 1, 1];

/** A frame inside another (a Unity child transform). */
const child = (parent, pos, rot = QI) => (parent ? { pos: add(parent.pos, qrot(parent.rot, pos)), rot: qmul(parent.rot, rot) } : { pos, rot });
/** Unity's Mathf.DeltaAngle. */
const deltaAngle = (a, b) => { let n = (((b - a) % 360) + 360) % 360; if (n > 180) n -= 360; return n; };
/** Unity's Mathf.RoundToInt (halves to even). */
const roundToInt = (v) => { const f = Math.floor(v), r = v - f; return r > 0.5 || (r === 0.5 && f % 2 !== 0) ? f + 1 : f; };
const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));

/** A placed model's axis-aligned bounds, [minX, minY, minZ, maxX, maxY, maxZ] (the C#'s renderer.bounds). */
function modelBounds(m) {
  const [dx, dy, dz] = dimsOf(m.id), k = m.width / Math.max(dx, dz), turned = Math.round(m.yaw / 90) % 2 !== 0;
  const sx = (turned ? dz : dx) * k, sz = (turned ? dx : dz) * k, sy = m.height > 0 ? m.height : dy * k;
  return [m.at[0] - sx / 2, m.at[1], m.at[2] - sz / 2, m.at[0] + sx / 2, m.at[1] + sy, m.at[2] + sz / 2];
}

export const roomParts = {
  buildYardFeature(feature) {
    const p = feature.Position;
    switch (feature.Style) {
      case 'Ossuary':
        this.buildOssuary?.(p);   // FortOssuary.cs (not ported here)
        break;
      case 'Well':
        this.Box('Well footing', add(p, [0, 0.08, 0]), [2.6, 0.18, 2.6], 1);
        for (const side of [-1, 1]) {
          this.Box('Well rim', add(p, [0, 0.48, 0.92 * side]), [2.2, 0.68, 0.36], 0);
          this.Box('Well side', add(p, [0.92 * side, 0.48, 0]), [0.36, 0.68, 1.48], 0);
          this.Box('Well post', add(p, [1.23 * side, 1.2, 0]), [0.18, 2.4, 0.18], 2);
        }
        this.Box('Well covered shaft', add(p, [0, 0.61, 0]), [1.48, 0.15, 1.48], 2);
        this.Box('Well crossbeam', add(p, [0, 2.43, 0]), [2.75, 0.18, 0.2], 2);
        break;
      case 'Memorial':
        this.Box('Memorial step', add(p, [0, 0.11, 0]), [2.8, 0.22, 2.4], 1);
        this.Box('Memorial plinth', add(p, [0, 0.36, 0]), [1.9, 0.34, 1.5], 1);
        this.Box('Standing memorial', add(p, [0, 1.34, 0]), [0.89, 1.65, 0.53], 6);
        this.Box('Memorial cap', add(p, [0, 2.16, 0]), [1.07, 0.22, 0.64], 1);
        break;
      case 'SupplyRack':
        for (const x of [-1.54, 1.54]) for (const z of [-0.64, 0.64]) this.Box('Supply rack upright', add(p, [x, 1.1, z]), [0.18, 2.2, 0.18], 2);
        for (const y of [0.18, 0.86, 1.56]) this.Box('Supply rack shelf', add(p, [0, y, 0]), [3.3, 0.14, 1.47], 2);
        this.Box('Rack provisions crate', add(p, [0.57, 1.12, 0]), [0.68, 0.38, 0.56], 2);
        this.Box('Rack iron-bound box', add(p, [-0.72, 1.78, 0]), [0.81, 0.29, 0.5], 4);
        break;
      case 'Training':
        for (const x of [-1.68, 0, 1.68]) this.Box('Practice fence post', add(p, [x, 0.78, 0]), [0.23, 1.56, 0.23], 2);
        for (const y of [0.42, 1.08]) this.Box('Practice fence rail', add(p, [0, y, 0]), [3.34, 0.14, 0.14], 2);
        this.placeFlat('Fence practice target', 211, 20, add(p, [0.8, 0, -0.85]));
        break;
      case 'Ruin':
        this.Box('Fallen wall remnant', add(p, [-0.55, 0.48, 0.8]), [3.5, 0.96, 0.77]);
        this.Box('Ruined return', add(p, [-1.9, 0.36, -0.19]), [0.74, 0.72, 1.21]);
        this.Box('Fallen stone', add(p, [0.92, 0.17, -0.32]), [0.88, 0.37, 0.57], 1, null, yawQ(23));
        this.Box('Broken coping', add(p, [-0.32, 0.14, -1.0]), [0.65, 0.31, 0.45], 1, null, yawQ(48));
        break;
      case 'Cistern': case 'Oasis': case 'Signal': case 'Observatory':
      case 'Seal': case 'PressureSeal': case 'Barricade': case 'Hoist':
        this.buildDesertYard?.(feature.Style, p);   // FortHammerfell.cs
        break;
      default: throw new Error(`Unknown fort courtyard feature: ${feature.Style}`);
    }
  },

  /** A floor slab whose top is `top`. FortAmbush.cs may cut a rotten hole in it (a later phase). */
  deck(name, left, right, south, north, top, surface) {
    if (this.deckAroundHole?.(name, left, right, south, north, top, surface)) return;
    this.Box(name, [(left + right) / 2, top - 0.2, (south + north) / 2], [right - left, 0.4, north - south], surface);
  },

  buildKeepRooms(p, width, depth, landing, upperStart) {
    const P = this.Plan;
    const west = p[0] - width / 2 + 0.7, east = p[0] + width / 2 - 0.7;
    const south = p[2] - depth / 2 + 0.7, north = p[2] + depth / 2 - 0.7;
    const openingLeft = upperStart[0] - 0.9, openingRight = upperStart[0] + 0.9;
    const openingSouth = p[2] - depth / 2 + 2;
    let openingNorth = upperStart[2] - 3.1;   // where the second flight lands
    if (P.Town) openingNorth = lerp(openingSouth, upperStart[2], 2.8 / (keepLevel(2) - keepLevel(1))) + 0.55;
    this.planRottenFloor?.(east, south, north, openingLeft);

    // Odd levels open over the west lane (the flight arriving at its north landing); even levels over the east lane.
    // The top level is the stone roof.
    const floors = this.KeepFloorCount;
    for (let k = 1; k <= floors; k++) {
      const y = keepLevel(k), top = k === floors, deck = top ? 1 : 2;
      const name = top && k > 1 ? 'Keep roof' : `Keep storey ${k}`;
      if (k % 2 === 1) {
        this.deck(k === 1 ? 'Keep second floor' : name, openingLeft, east, south, north, y, deck);
        this.deck(k === 1 ? 'Keep stair landing' : `${name} landing`, west, openingLeft, landing[2], north, y, deck);
        const guardEnd = landing[2] - 0.5;
        this.Box(k === 1 ? 'Keep landing guard' : `${name} guard`, [openingLeft - 0.06, y + 0.46, (south + guardEnd) / 2], [0.12, 0.92, guardEnd - south], 2);
        continue;
      }
      // The north cover ends where the rising stair still has over two metres of headroom.
      this.deck(`${name} west`, west, openingLeft, south, north, y, deck);
      const openGable = top && P.Special === 'Karen';
      const deckEast = openGable ? (this.karenRoofWest?.(p, width) ?? east) : east;
      this.deck(`${name} east`, openingRight, deckEast, south, north, y, deck);
      this.deck(`${name} landing`, openingLeft, openingRight, south, openingSouth, y, deck);
      this.deck(`${name} north cover`, openingLeft, openingRight, openingNorth, north, y, deck);
      for (const x of [openingLeft - 0.07, openingRight + 0.07]) {
        this.Box(top ? 'Roof stair cheek' : `${name} stair cheek`, [x, y + 0.48, (openingSouth + openingNorth) / 2], [0.14, 0.96, openingNorth - openingSouth], top ? 0 : 2);
      }
      this.Box(top ? 'Roof stair end guard' : `${name} stair end guard`, [(openingLeft + openingRight) / 2, y + 0.48, openingNorth + 0.07],
        [openingRight - openingLeft + 0.28, 0.96, 0.14], top ? 0 : 2);
    }

    if (this.IsConjurerKeep) { this.furnishConjurerKeep(p, east, north, floors); return; }
    // Each keep is furnished for what lives in it: garrison mess, orc trophy hall, vampire hall or crypt ossuary.
    const orc = this.dungeonType === 'OrcStronghold', crypt = this.dungeonType === 'Crypt', vampire = this.dungeonType === 'VampireHaunt';
    const ground = add(p, [0, 0.06, 0]), upper = [p[0], landing[1], p[2]];
    if (P.Special === 'Bodius') { this.bodiusKeep?.(p, east, south, north); return; }
    if (P.Special === 'Civita') { this.civitaPalace?.(p, east, south, north); return; }
    if (P.Special === 'Karen') { this.karenRooms?.(p, east, south, north, landing); return; }
    if (crypt) {
      this.flats(ground, 'Keep ossuary', [[211, 26, 1.0, 4.9], [211, 27, 2.4, 4.9], [206, 29, 1.2, 2.0], [206, 31, 3.0, 2.6],
        [206, 24, 4.5, -3.4], [206, 25, 4.5, -0.8], [206, 10, 4.9, 4.9], [206, 8, 0.2, 3.2], [210, 5, 2.0, 2.3], [210, 5, 4.6, -2.1]]);
    } else {
      // An orc keep's hall ends in the warchief's throne, so its mess table stands further forward.
      const table = this.dining('Keep mess', add(ground, orc ? [1.5, 0, -2.0] : [1.9, 0, 2.1]), 2.7, true, 2);
      const tableTop = table.top;
      if (!vampire) {
        this.placeFlat('Bread on the mess table', 211, 31, add(tableTop, scl(LEFT, 0.85)));
        this.placeFlat('Supper on the mess table', 211, 40, add(tableTop, scl(RIGHT, 0.85)));
      }
      this.placeFlat('Keep mess candle', 210, 5, tableTop);
      this.placeFlat('Keep water barrel', 205, 0, add(p, [4.45, 0.06, -3.4]));
      this.placeFlat('Keep spear rack', 211, 14, add(p, [4.55, 0.06, -0.75]));
      if (orc) {
        this.flats(ground, 'Keep trophy', [[206, 7, 2.6, -4.9], [206, 8, 4.6, -1.9], [205, 25, 4.6, 4.6], [205, 24, 3.2, 4.9]]);
        this.orcThrone?.(p, north);   // FortLeaders.cs (people: a later phase)
      } else if (vampire) {
        this.flats(ground, 'Keep blood hall', [[211, 26, 4.9, 4.9], [211, 27, 3.6, 4.9], [206, 14, 4.1, -1.8], [206, 33, 4.1, -2.4], [210, 5, 0.6, 4.6]]);
      } else this.placeModel('Keep food cupboard', 41003, [east - 0.85, 0.06, north - 0.95], 1.55, 180);
    }
    this.placeFlat('Keep landing candle', 210, 21, [p[0] + 0.4, landing[1], north - 1.1]);
    for (let k = 2; k < floors; k++) this.furnishKeepStorey(k, p, east, north, openingRight);
    // KeepOrcWoman (a DET person flat) is left to the people phase.

    if (!P.AuthoredYard || orc) {
      this.cage(1, [east - 1.6, landing[1], p[2] - 3.35]);
      this.cage(2, [east - 1.6, landing[1], p[2] + 0.45]);
      if (orc) this.flats(upper, 'Keep prison', [[211, 18, -0.6, 3.8], [206, 8, 0.2, -4.9], [210, 20, 0.9, 4.9]]);
    } else {
      if (crypt) {
        this.flats(upper, 'Keep upper crypt', [[211, 26, 5.0, 3.4], [211, 27, 5.0, 1.8], [206, 8, 2.4, 0.8], [206, 29, 3.6, -1.6], [206, 24, 4.6, -4.4], [210, 5, 3.0, 2.1]]);
      } else {
        this.dining('Keep upper', add(upper, [3.1, 0, 0.6]), 2.7, false, 1);
        this.placeFlat('Keep upper supplies', 205, 44, [east - 0.8, landing[1], south + 1.1]);
      }
      if (vampire) this.flats(upper, 'Keep upper coffin', [[211, 26, 5.0, -2.6], [211, 27, 5.0, 3.9], [210, 5, 4.9, 0.6]]);
      else if (!crypt) {
        for (const z of [-2.6, 3.9]) this.placeAlong('Keep upper bunk', 41000, add(upper, [4.9, 0, z]), 2.2, false);
        this.placeFlat('Keep upper weapon rack', 211, 14, add(upper, [1.2, 0, 4.9]));
      }
      if (crypt || vampire) this.hang('Keep upper hanging cage', 206, 26, [p[0] + 0.8, 0, p[2] + 4.2], KEEP_CEILING);
      this.gibbet(1, add(upper, [-0.6, 0, -3.5]), KEEP_CEILING, [p[0] + 1.0, landing[1] + 1.15, south + 0.06], 0);
    }
  },

  furnishConjurerKeep(centre, east, north, floors) {
    for (let storey = 0; storey < floors - 1; storey++) {
      const y = keepLevel(storey);
      const table = this.dining('Conjurer worktable', [east - 1.5, y, north - 2.0], 2.4, false, 0);
      this.placeFlat("Conjurer's candle", 210, 21, table.top);
      this.placeModel("Conjurer's cabinet", 41003, [east - 0.8, y, centre[2] - 3.8], 1.45, 270);
    }
    const level = keepLevel(floors - 1), focus = add(centre, [2.8, level, 0.15]);
    const P = this.Plan;
    const tint = P.DesertPalette === 'Sandstone' ? [1, 0.37, 0.12] : P.DesertPalette === 'Limestone' ? [0.32, 0.68, 1] : [0.73, 0.44, 1];
    // The C# tinted the iron circle; the mesh carries the tint for a renderer that can use it.
    this.kit.annulus('Summoning circle', focus, 1.82, 2.05, 16, 0, level + 0.017, 4, true).tint = tint;
    this.kit.annulus('Summoning circle inlay', focus, 1.18, 1.27, 8, 22.5, level + 0.017, 4, true).tint = tint;
    for (const side of [-1, 1]) this.placeFlat('Summoning candle', 210, 5, add(focus, scl(FORWARD, side * 2.12)));
    this.hooks.spots.push({ name: 'Summoning light', kind: 'light', at: add(focus, [0, 1.45, 0]), color: tint, range: 6, intensity: 0.9 });
  },

  /** Storeys above the first, on the east side clear of both stair lanes: a dormitory, then an armoury; crypts hold bones. */
  furnishKeepStorey(k, p, east, north, openingRight) {
    const y = keepLevel(k), floor = [p[0], y, p[2]];
    if (this.dungeonType === 'Crypt') {
      this.flats(floor, `Keep storey ${k} ossuary`, [[211, 26, 4.9, 3.4], [211, 27, 4.9, -2.0], [206, 8, 3.2, 0.6], [206, 29, 3.6, -3.8]]);
    } else if (k % 2 === 0) {
      for (const z of [-2.6, 3.9]) this.placeAlong(`Keep storey ${k} bunk`, 41000, add(floor, [4.9, 0, z]), 2.2, false);
      this.placeFlat(`Keep storey ${k} chest`, 205, 44, [east - 0.8, y, p[2] + 0.7]);
    } else {
      this.flats(floor, `Keep storey ${k} armoury`, [[211, 14, 5.0, 3.6], [211, 14, 5.0, 1.8], [205, 42, 5.0, 0.2], [205, 25, 4.6, -3.4], [205, 24, 3.2, -4.4]]);
    }
    this.placeFlat(`Keep storey ${k} candle`, 210, 5, [Math.min(openingRight + 1.2, east - 1), y, north - 1.0]);
  },

  /**
   * A classic model turned so its long side runs along x (or z), `length` long, optionally scaled to `height`; its
   * base centred on `floor` (the C#'s PlaceAlong). The record carries `height` when scaled.
   */
  placeAlong(name, model, floor, length, alongX, height = 0) {
    const [dx, , dz] = dimsOf(model);
    const m = this.kit.model(name, model, floor, length, (dx >= dz) !== alongX ? 90 : 0);
    if (height > 0) m.height = height;
    return m;
  },

  /** A table at counter height with benches beside its long side; returns the table (its `top` the top's centre). */
  dining(label, floor, length, alongX, benches) {
    const table = this.placeAlong(`${label} table`, 41108, floor, length, alongX, TABLE_HEIGHT);
    const b = modelBounds(table), size = [b[3] - b[0], 0, b[5] - b[2]];
    table.top = [floor[0], floor[1] + TABLE_HEIGHT, floor[2]];
    const side = alongX ? FORWARD : RIGHT, across = scl(side, (alongX ? size[2] : size[0]) / 2 + 0.42);
    for (let i = 0; i < benches; i++) this.placeAlong(`${label} bench`, 41105, add(floor, i === 0 ? scl(across, -1) : across), length * 0.85, alongX, 0.46);
    return table;
  },

  /** Flats [archive, record, x, z] round an origin. */
  flats(origin, label, items) {
    for (const [a, r, x, z] of items) this.placeFlat(`${label} ${a}-${r}`, a, r, add(origin, [x, 0, z]));
  },

  /** A flat hung with its top at `ceiling`: the record's `at` is the top, flagged `hang` (the flat's height is the pixel build's). */
  hang(name, archive, record, at, ceiling) {
    const f = this.placeFlat(name, archive, record, [at[0], ceiling, at[2]]);
    f.hang = true;
    return f;
  },

  /** The C#'s PlaceFlat; `parent` an optional frame. */
  placeFlat(name, archive, record, floor, parent = null) {
    return this.kit.flat(name, archive, record, parent ? child(parent, floor).pos : floor);
  },

  /** The C#'s PlaceModel: scaled to `width` across, turned `yaw`, base centred on `floor`. */
  placeModel(name, model, floor, width, yaw, parent = null) {
    return this.kit.model(name, model, parent ? child(parent, floor).pos : floor, width, yaw);
  },

  /**
   * A hanging round iron cage on a chain. A wall lever swings its door open (a later phase's mover, hooks.doors);
   * drawn closed.
   */
  gibbet(number, floor, ceiling, leverAt, doorYaw) {
    const label = `Gibbet cage ${number}`, id = `gibbet-cage-${number}`;
    const radius = 0.7, lift = 0.3, height = 2.05, count = 16;
    const root = { pos: floor, rot: yawQ(doorYaw) };
    const at = (angle, y) => add(qrot(yawQ(angle), [0, 0, radius]), [0, y, 0]);
    // The door is the quarter facing local +z, from the latch upright at -45 degrees to the hinge upright at +45.
    const door = (angle) => angle > -50 && angle < 40;
    const hinge = child(root, at(45, 0));
    const toHinge = scl(at(45, 0), -1);
    const leafOpt = { solid: false, moving: id };
    for (let i = 0; i < count; i++) {
      const angle = deltaAngle(0, (i * 360) / count), next = angle + 360 / count;
      const leaf = door(angle);
      this.Box(`${label} upright`, add(at(angle, lift + height / 2), leaf ? toHinge : [0, 0, 0]), [0.05, height, 0.05], 4, leaf ? hinge : root, null, leaf ? leafOpt : {});
      if (!leaf && door(deltaAngle(0, next))) continue;   // the open latch side of the doorway
      for (const y of [lift, lift + height]) {
        const a = at(angle, y), b = at(next, y);
        this.Box(`${label} ring`, add(scl(add(a, b), 0.5), leaf ? toHinge : [0, 0, 0]), [0.05, 0.06, len(sub(b, a)) + 0.04], 4, leaf ? hinge : root, lookRotation(sub(b, a)),
          leaf ? leafOpt : { solid: false });
      }
    }
    for (const angle of [45, 135]) this.Box(`${label} floor slat`, [0, lift, 0], [0.08, 0.05, radius * 2], 4, root, yawQ(angle));
    const apex = [0, lift + height + 0.38, 0];
    for (const angle of [45, 135, 225, -90]) {
      const a = at(angle, lift + height);
      this.Box(`${label} dome bar`, scl(add(a, apex), 0.5), [0.05, 0.05, len(sub(apex, a))], 4, root, lookRotation(sub(apex, a)), { solid: false });
    }
    const top = ceiling - floor[1];
    for (let link = 0; apex[1] + link * 0.13 < top - 0.08; link++) {
      this.Box(`${label} chain link`, add(apex, [0, link * 0.13 + 0.065, 0]), [0.07, 0.14, 0.025], 4, root, yawQ((link % 2) * 90), { solid: false });
    }
    this.Box(`${label} ceiling ring`, [0, top - 0.04, 0], [0.3, 0.08, 0.3], 4, root);
    // The leaf's collider, and the way the door swings (away from the cage's middle).
    const chord = sub(at(-45, 0), at(45, 0)), middle = sub(at(0, 0), at(45, 0));
    const swing = len(add(qrot(yawQ(100), middle), at(45, 0))) > len(add(qrot(yawQ(-100), middle), at(45, 0))) ? 100 : -100;
    // Wall lever facing +z into the room.
    this.Box(`${label} lever plate`, leverAt, [0.34, 0.5, 0.08], 2);
    const lever = { pos: add(leverAt, scl(FORWARD, 0.09)), rot: angleAxis(35, RIGHT) };
    this.Box(`${label} lever`, [0, 0.17, 0], [0.09, 0.38, 0.09], 4, lever, null, { solid: false, moving: `${id}-lever` });
    const outward = qrot(yawQ(doorYaw), FORWARD), inside = add(floor, [0, lift + 0.05, 0]);
    this.hooks.doors.push({
      kind: 'gibbet', id, hinge: hinge.pos, rot: hinge.rot, swing, travel: 1, speed: 0.9,
      leaf: { pos: [0, lift + height / 2, len(chord) / 2], size: [0.14, height, len(chord)], rot: lookRotation(chord) },
      lever: { pos: lever.pos, from: 35, to: -35, axis: 'x' }, lock: CAGE_LOCK, floor: inside, places: [inside], openAt: 0.6,
      exit: [add(floor, scl(outward, radius + 0.5)), add(floor, scl(outward, radius + 1.5))],
    });
  },

  /** An AIV enclosure rebuilt as an enterable hall: open archway on the south face, walkable flat roof, furnished by use. */
  hall(b) {
    const S = this.S, w = b.Width * S, d = b.Depth * S, P = this.Plan;
    const p = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2);
    const wall = 0.6, top = 6, doorWidth = 2.4, doorHeight = 3.2;
    this.Corners(p, w, d, top);
    this.Box(`${b.Use} hall floor`, add(p, [0, 0.015, 0]), [w, 0.09, d], 3);
    this.pavingCuts.push([p[0] - w / 2, p[2] - d / 2, w, d]);
    const pier = w / 2 - wall - doorWidth / 2;
    for (const side of [-1, 1]) {
      this.Box(`${b.Use} hall side wall`, add(p, [side * (w / 2 - wall / 2), top / 2, 0]), [wall, top, d]);
      this.Box(`${b.Use} hall entry pier`, add(p, [side * (doorWidth / 2 + pier / 2), top / 2, -d / 2 + wall / 2]), [pier, top, wall]);
    }
    this.Box(`${b.Use} hall back wall`, add(p, [0, top / 2, d / 2 - wall / 2]), [w - 2 * wall, top, wall]);
    this.Box(`${b.Use} hall door header`, add(p, [0, (top + doorHeight) / 2, -d / 2 + wall / 2]), [doorWidth, top - doorHeight, wall]);
    this.Box(`${b.Use} hall roof`, add(p, [0, top - 0.15, 0]), [w, 0.3, d], 1);
    this.PortalTrim(add(p, scl(BACK, d / 2)), QI, doorWidth, doorHeight);
    // Parapet, open where the rampart stair lands on the roof.
    const landing = [P.StairTop[0], 0, P.StairTop[2]];
    const far = (m) => Math.hypot(m[0] - landing[0], m[2] - landing[2]) > 2.6;
    for (let i = 0; i < b.Width; i++) for (const dz of [-d / 2 + 0.25, d / 2 - 0.25]) {
      const merlon = add(p, [(i + 0.5) * S - w / 2, 6.55, dz]);
      if (far(merlon)) this.Box(`${b.Use} hall merlon`, merlon, [0.9, 1.1, 0.5]);
    }
    for (const dx of [-w / 2 + 0.25, w / 2 - 0.25]) for (let i = 1; i < b.Depth - 1; i++) {
      const merlon = add(p, [dx, 6.55, (i + 0.5) * S - d / 2]);
      if (far(merlon)) this.Box(`${b.Use} hall merlon`, merlon, [0.5, 1.1, 0.9]);
    }
    const floor = add(p, [0, 0.06, 0]);
    const ix = w / 2 - wall - 0.6, iz = d / 2 - wall - 0.6;
    if (b.Use === 'Warehouse') {
      // Half the crates, a pace out from the back wall.
      const crates = [24, 25, 26];
      for (let i = 0; i < crates.length; i++) this.placeFlat('Warehouse crates', 205, crates[i], add(floor, [-ix + 0.8 + i * ((2 * ix - 1.6) / (crates.length - 1)), 0, iz - 0.7]));
      this.flats(floor, 'Warehouse stores', [[205, 0, -ix, -1.6], [205, 0, -ix, 0.2], [205, 0, ix, -1.6], [205, 17, ix, 0.4],
        [205, 18, ix - 0.3, 1.8], [205, 19, -ix + 0.3, 1.8], [205, 27, -4.6, -iz + 1.2],
        [205, 9, 4.6, -iz + 1.0], [212, 1, -ix + 0.6, -iz + 0.6], [210, 21, ix, -iz], [210, 21, -ix, iz - 1.4]]);
      const table = this.dining('Warehouse tally', add(floor, [3.2, 0, 0.4]), 2.2, true, 1);
      this.placeFlat('Warehouse ledger candle', 210, 5, [floor[0] + 3.2, table.top[1], floor[2] + 0.4]);
    } else if (b.Use === 'Barracks') {
      for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
        this.placeAlong('Hall barracks bunk', 41000, add(floor, [side * (ix - 0.3), 0, -iz + 2.2 + (i * (2 * iz - 3.4)) / 3]), 2.2, false);
      }
      const table = this.dining('Hall barracks', add(floor, [0, 0, 2.0]), 3.2, true, 2);
      this.placeFlat('Hall barracks candle', 210, 5, [floor[0], table.top[1], floor[2] + 2.0]);
      this.flats(floor, 'Hall barracks kit', [[211, 14, -2.6, iz], [211, 14, 2.6, iz], [205, 22, -ix + 1.6, iz], [205, 23, ix - 1.6, iz],
        [205, 0, ix, -iz], [210, 21, -ix, -iz], [210, 21, 0, iz]]);
    } else throw new Error(`Unknown fort hall use: ${b.Use}`);
  },

  /**
   * A lever cage opening on its -x side. Defaults are the keep cages; yard cages stand 3.3 m. The sliding gate and the
   * lever are a later phase's mover (hooks.doors); drawn closed.
   */
  cage(number, p, halfWidth = 1.45, halfDepth = 1.6, height = 2.55) {
    const label = `Prison cage ${number}`, id = `prison-cage-${number}`;
    const doorWidth = 1.36, front = p[0] - halfWidth;
    this.bars(`${label} back`, add(p, scl(RIGHT, halfWidth)), halfDepth * 2, height, true);
    for (const z of [-halfDepth, halfDepth]) this.bars(`${label} end`, add(p, scl(FORWARD, z)), halfWidth * 2, height, false);
    this.bars(`${label} front`, [front, p[1], p[2] + doorWidth / 2], halfDepth * 2 - doorWidth, height, true);
    const roofBars = roundToInt(halfWidth * 7);
    for (let i = 0; i <= roofBars; i++) {
      this.Box(`${label} roof bar`, add(p, [-halfWidth + i * ((halfWidth * 2) / roofBars), height, 0]), [0.065, 0.08, halfDepth * 2 + 0.08], 4);
    }
    const closed = [front - 0.14, p[1], p[2] - halfDepth + doorWidth / 2];
    const slider = { pos: closed, rot: QI };
    this.bars(`${label} door`, [0, 0, 0], doorWidth, height, true, slider, id);
    const post = [front - 0.3, p[1], p[2] + halfDepth - 0.35];
    this.Box(`${label} lever post`, add(post, [0, 0.68, 0]), [0.23, 1.36, 0.23], 2);
    this.Box(`${label} lever axle`, add(post, [-0.2, 1.1, 0]), [0.23, 0.12, 0.12], 4);
    const lever = { pos: add(post, [-0.3, 1.1, 0]), rot: angleAxis(25, FORWARD) };
    this.Box(`${label} lever`, [0, 0.17, 0], [0.16, 0.42, 0.16], 4, lever, null, { solid: false, moving: `${id}-lever` });
    this.placeAlong(`${label} bench`, 41105, add(p, scl(RIGHT, 0.55)), 1.7, false, 0.46);
    // Prisoners may wait here: one in a small cage, a few spread over a large pen's floor.
    const places = [];
    if (halfWidth >= 2) {
      for (let x = -halfWidth + 0.8; x <= halfWidth - 0.6; x += 1.3) for (let z = -halfDepth + 0.8; z <= halfDepth - 0.8; z += 1.4) places.push(add(p, [x, 0, z]));
    } else places.push(add(p, scl(RIGHT, 0.2)));
    // The way out, through the doorway on the -x side and two paces clear of the bars.
    const doorZ = p[2] - halfDepth + doorWidth / 2;
    this.hooks.doors.push({
      kind: 'cage', id, slider: closed, travel: CAGE_TRAVEL, axis: FORWARD, speed: 1.45,
      barrier: { centre: add(closed, [0, height / 2, 0]), size: [0.09, height, doorWidth] },
      lever: { pos: lever.pos, from: 25, to: -15, axis: 'z' }, lock: CAGE_LOCK,
      floor: add(p, scl(RIGHT, 0.2)), places, openAt: CAGE_TRAVEL * 0.6,
      exit: [[front + 0.55, p[1], doorZ], [front - 1.9, p[1], doorZ]],
    });
  },

  /**
   * A panel of iron bars: uprights and two crossbars (seen, not solid) and one invisible solid box (the C#'s panel
   * collider). A moving panel's collider is left to its mover.
   */
  bars(name, floor, width, height, alongZ, parent = null, moving = null) {
    const panel = child(parent, floor);
    const rotation = yawQ(alongZ ? 90 : 0), axis = qrot(rotation, RIGHT);
    const gaps = Math.ceil(width / 0.23), opt = { solid: false, moving };
    for (let i = 0; i <= gaps; i++) {
      this.Box(`${name} upright`, add(scl(axis, (i / gaps - 0.5) * (width - 0.07)), [0, height / 2, 0]), [0.065, height, 0.065], 4, panel, rotation, opt);
    }
    for (const y of [0.12, height - 0.12]) this.Box(`${name} crossbar`, [0, y, 0], [width, 0.09, 0.09], 4, panel, rotation, opt);
    const collider = this.Box(`${name} collider`, [0, height / 2, 0], alongZ ? [0.09, height, width] : [width, height, 0.09], 4, panel, null, { solid: !moving, moving });
    collider.seen = false;
    return collider;
  },

  buildBarracks(p, pathToStair = true) {
    const width = 9, depth = 6.2, height = 3.45, wall = 0.32, doorWidth = 1.5, doorHeight = 2.5, pitchRise = 1.35;
    const front = p[2] - depth / 2, sideWidth = (width - doorWidth) / 2;
    this.Box('Barracks floor', add(p, [0, 0.015, 0]), [width, 0.09, depth], 3);
    this.pavingCuts.push([p[0] - width / 2, front, width, depth]);
    if (pathToStair) this.Path([p[0], 0, this.StairFoot[2]], [p[0], 0, front], 2);
    for (const side of [-1, 1]) {
      this.Box('Barracks side wall', add(p, [side * (width / 2 - wall / 2), height / 2, 0]), [wall, height, depth]);
      this.Box('Barracks entry pier', add(p, [(side * (width - sideWidth - wall)) / 2, height / 2, -depth / 2 + wall / 2]), [sideWidth - wall, height, wall]);
      const angle = (Math.atan2(pitchRise, width / 2) * 180) / Math.PI;
      const slope = Math.sqrt((width * width) / 4 + pitchRise * pitchRise);
      this.Box('Barracks timber roof', add(p, [(side * width) / 4, height + pitchRise / 2, 0]), [slope, 0.16, depth + 0.34], 2, null, euler(0, 0, -side * angle));
    }
    this.Box('Barracks back wall', add(p, [0, height / 2, depth / 2 - wall / 2]), [width - 2 * wall, height, wall]);
    this.Box('Barracks door header', add(p, [0, (height + doorHeight) / 2, -depth / 2 + wall / 2]), [doorWidth, height - doorHeight, wall]);
    this.PortalTrim(add(p, scl(BACK, depth / 2)), QI, doorWidth, doorHeight);
    this.Box('Barracks ridge cap', add(p, [0, height + pitchRise, 0]), [0.2, 0.18, depth + 0.34], 2);
    this.barracksGables(p, width, depth, height, pitchRise);

    // The plank door, drawn shut; Dungeon Systems swings it (hooks.doors).
    const hinge = { pos: [p[0] - doorWidth / 2 + 0.02, p[1], front + 0.19], rot: QI }, opt = { solid: false, moving: 'barracks-door' };
    this.Box('Barracks plank door', [(doorWidth - 0.04) / 2, doorHeight / 2, 0], [doorWidth - 0.04, doorHeight - 0.12, 0.15], 2, hinge, null, opt);
    for (const y of [0.53, 1.94]) this.Box('Barracks door iron strap', [0.72, y, -0.083], [1.35, 0.1, 0.028], 4, hinge, null, opt);
    for (const z of [-0.095, 0.095]) this.Box('Barracks door handle', [1.23, 1.18, z], [0.12, 0.24, 0.075], 4, hinge, null, opt);
    this.hooks.doors.push({
      kind: 'barracks-door', id: 'barracks-door', hinge: hinge.pos, rot: hinge.rot, swing: -90, speed: 100,
      leaf: { pos: [(doorWidth - 0.04) / 2, doorHeight / 2, 0], size: [doorWidth - 0.04, doorHeight - 0.12, 0.15] },
    });

    for (const side of [-1, 1]) for (const z of [-1.2, 1.25]) this.placeAlong('Barracks bunk', 41000, add(p, [side * 3.4, 0.06, z]), 2.25, false);
    this.dining('Barracks', add(p, [0, 0.06, 1.95]), 1.75, true, 1);
    this.placeFlat('Barracks kit rack', 211, 14, add(p, [1.8, 0.06, 2.55]));
    this.placeFlat('Barracks candle', 210, 21, add(p, [1.85, 0.06, -1.9]));
  },

  /** The two triangular gable ends under a pitched roof (both faces drawn, solid). */
  barracksGables(p, width, depth, height, rise, surface = 0, name = 'Barracks masonry gables') {
    const face = [
      add(p, [-width / 2, height, -depth / 2]), add(p, [0, height + rise, -depth / 2]), add(p, [width / 2, height, -depth / 2]),
      add(p, [-width / 2, height, depth / 2]), add(p, [0, height + rise, depth / 2]), add(p, [width / 2, height, depth / 2]),
    ];
    const triangleUv = [[0, 0], [width / 4, rise / 2], [width / 2, 0]], v = [], uv = [];
    for (let i = 0; i < 12; i++) { v.push(face[i % 6]); uv.push(triangleUv[i % 3]); }
    return this.kit.meshOf(name, v, uv, [0, 1, 2, 3, 5, 4, 6, 8, 7, 9, 10, 11], surface, true);
  },

  /** A candle (lights 5 and 21) standing on the floor beside a table goes on the table top. */
  candlesOnTables() {
    const tables = this.kit.models.filter((m) => m.name.endsWith(' table')).map(modelBounds);
    const flats = this.kit.flats;
    for (const flat of flats) {
      if (flat.archive !== 210 || (flat.record !== 5 && flat.record !== 21) || flat.hang) continue;
      const foot = flat.at;
      for (const b of tables) {
        if (Math.abs(b[1] - foot[1]) > 0.3 || foot[1] > b[4] - 0.2) continue;   // on this table's floor, not already on top
        const clampX = (x) => Math.min(Math.max(x, b[0] + 0.25), b[3] - 0.25);
        const near = [clampX(foot[0]), b[4], Math.min(Math.max(foot[2], b[2] + 0.25), b[5] - 0.25)];
        if (Math.hypot(near[0] - foot[0], near[2] - foot[2]) > 2.5) continue;
        // Another flat already there (a flat's middle taken as 0.2 m over its foot): move along the table.
        const taken = flats.some((o) => o !== flat && Math.hypot(o.at[0] - near[0], o.at[1] - near[1], o.at[2] - near[2]) < 0.6);
        if (taken) near[0] = clampX(near[0] + (near[0] < (b[0] + b[3]) / 2 ? 0.7 : -0.7));
        flat.at = near;
        break;
      }
    }
  },
};

// The C# names, for the parts that call them as the partial class did.
Object.assign(roomParts, {
  BuildYardFeature: roomParts.buildYardFeature, BuildKeepRooms: roomParts.buildKeepRooms, Deck: roomParts.deck, Hall: roomParts.hall,
  FurnishConjurerKeep: roomParts.furnishConjurerKeep, FurnishKeepStorey: roomParts.furnishKeepStorey,
  Dining: roomParts.dining, Flats: roomParts.flats, Hang: roomParts.hang, Gibbet: roomParts.gibbet, Cage: roomParts.cage, Bars: roomParts.bars,
  BuildBarracks: roomParts.buildBarracks, BarracksGables: roomParts.barracksGables, CandlesOnTables: roomParts.candlesOnTables,
  PlaceFlat: roomParts.placeFlat, PlaceModel: roomParts.placeModel,
  /** The C#'s PlaceAlong(name, model, floor, length, alongX, parent, height). */
  PlaceAlong(name, model, floor, length, alongX, parent = null, height = 0) {
    if (typeof parent === 'number') { height = parent; parent = null; }
    return this.placeAlong(name, model, parent ? child(parent, floor).pos : floor, length, alongX, height);
  },
});
export { MODEL_DIMS, modelBounds, child as childFrame };
