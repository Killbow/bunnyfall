// BUNNYFALL: Forts of Daggerfall, the port of FortPalisade.cs (Fort Bodius's outer palisade, and the timber forts'
// curtain): pointed stakes, a plank wall walk on posts, gateways with two-leaf doors and braced corner watch towers.
// Mixed into FortLevel (fortLevel.js). The gate leaves are drawn closed but not solid; the locked doors, their ladders,
// the archers and fighters are hooks (this.hooks.doors / ladders / spots) for later phases.
import { FortKit, QI, add, sub, scl, qrot, lookRotation, UP, DOWN, LEFT, RIGHT, FORWARD, BACK } from './fortKit.js';

export const PALISADE_MARGIN = 15, STAKE_TOP = 5.4, WALK_TOP = 3.8, WALK_WIDTH = 1.5, STAKE_RADIUS = 0.17;
export const GATE_CLEAR = 4.0, GATE_HEIGHT = 3.4, TOWER_SIZE = 3.6, TOWER_DECK = 7.0;
export const PALISADE_LOCK = 8;   // vanilla lock value: a 12% chance per blow to bash it open

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const neg = (a) => [-a[0], -a[1], -a[2]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const same = (a, b) => dist(a, b) < 1e-5;
/** The C#'s Hash: (uint)(a * 73856093 ^ b * 19349663) * 2654435761u, in 32-bit arithmetic. */
const hash = (a, b) => Math.imul((Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0, 2654435761 | 0) >>> 0;

/** Vertex, uv and index lists for one wooden mesh, with Box()'s planar mapping (FortPalisade.cs WoodMesh). */
class WoodMesh {
  constructor(tile) { this.V = []; this.UV = []; this.T = []; this.Tile = tile; }
  /** A box wound like Unity's cube. */
  box(c, size, rotation) {
    for (const n of [UP, DOWN, LEFT, RIGHT, FORWARD, BACK]) {
      const b = Math.abs(n[1]) > 0.5 ? FORWARD : UP, a = cross(n, b), k = this.V.length, wn = qrot(rotation, n);
      for (const q of [sub(neg(a), b), add(neg(a), b), add(a, b), sub(a, b)]) {
        const h = scl(add(n, q), 0.5), p = qrot(rotation, [h[0] * size[0], h[1] * size[1], h[2] * size[2]]);
        this.V.push(add(c, p));
        this.UV.push(Math.abs(wn[1]) > 0.5 ? [p[0] / 2, p[2] / this.Tile] : Math.abs(wn[0]) > 0.5 ? [p[2] / 2, p[1] / this.Tile] : [p[0] / 2, p[1] / this.Tile]);
      }
      this.T.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  /** A six-sided log from y0 to y1 with a pointed tip; `turn` 0 puts a corner on the x axis, 30 on the z axis. */
  stake(c, radius, y0, y1, tip, phase, turn) {
    const apex = [c[0], y1 + tip, c[2]], T = this.Tile;
    let u = phase;
    for (let i = 0; i < 6; i++) {
      const p0 = FortKit.around(c, radius, i * 60 + turn, 0), p1 = FortKit.around(c, radius, (i + 1) * 60 + turn, 0);
      const w = dist(p0, p1);
      let k = this.V.length;
      this.V.push(add(p0, [0, y0, 0]), add(p0, [0, y1, 0]), add(p1, [0, y1, 0]), add(p1, [0, y0, 0]));
      this.UV.push([u / 2, y0 / T], [u / 2, y1 / T], [(u + w) / 2, y1 / T], [(u + w) / 2, y0 / T]);
      this.T.push(k, k + 1, k + 2, k, k + 2, k + 3);
      k = this.V.length;
      this.V.push(add(p0, [0, y1, 0]), apex, add(p1, [0, y1, 0]));
      this.UV.push([u / 2, y1 / T], [(u + w / 2) / 2, (y1 + tip) / T], [(u + w) / 2, y1 / T]);
      this.T.push(k, k + 1, k + 2);
      u += w;
    }
  }
}

export const palisadeParts = {
  /** An axis-aligned solid in fort space (the C# kept all palisade collision on one object). */
  palisadeSolid(centre, size) { this.Box('Palisade collision', centre, size, 2).seen = false; },

  /** FortSpecial.cs BuildSpecial: Fort Bodius's outer palisade round the moat. */
  bodiusPalisade() { this.buildPalisade(PALISADE_MARGIN, null, 0, 0); },

  /**
   * The stake line at `margin` from the plan edge; `openSide` is left open over [openAlong - openHalf, openAlong +
   * openHalf] for a stone gatehouse (no timber gateway there).
   */
  buildPalisade(margin, openSide, openAlong, openHalf) {
    this.paliMargin = margin; this.paliOpenSide = openSide; this.paliOpenAlong = openAlong; this.paliOpenHalf = openHalf;
    this.PalisadeX = this.HalfX + margin; this.PalisadeZ = this.HalfZ + margin;
    this.PalisadeGates = []; this.TowerLadders = []; this.PalisadeArcherSpots = []; this.PalisadeFighterSpots = [];
    const PX = this.PalisadeX, PZ = this.PalisadeZ;
    // Each side: its middle on the stake line, the direction along it and the direction into the fort.
    const sides = [
      { Name: 'north', Mid: [0, 0, PZ], Along: RIGHT, In: BACK, Half: PX },
      { Name: 'south', Mid: [0, 0, -PZ], Along: RIGHT, In: FORWARD, Half: PX },
      { Name: 'east', Mid: [PX, 0, 0], Along: FORWARD, In: LEFT, Half: PZ },
      { Name: 'west', Mid: [-PX, 0, 0], Along: FORWARD, In: RIGHT, Half: PZ },
    ];
    let sideIndex = 0;
    for (const s of sides) {
      const wood = new WoodMesh(this.kit.verticalTile(2)), alongX = Math.abs(s.Along[0]) > 0.5;
      const at = (along, inward, y) => add(add(add(s.Mid, scl(s.Along, along)), scl(s.In, inward)), [0, y, 0]);
      const run = (length, height, depth) => (alongX ? [length, height, depth] : [depth, height, length]);
      const turn = lookRotation(s.In);
      if (s.Name === openSide) {
        this.openPalisadeSide(wood, at, run, alongX, s.Half, sideIndex);
        this.kit.meshOf(`Palisade ${s.Name} stakes`, wood.V, wood.UV, wood.T, 2, false);
        sideIndex++;
        continue;
      }
      // Stakes, touching, from corner to corner; the gate posts take their place either side of the passage, and over
      // the passage they stand on the lintel.
      const pitch = STAKE_RADIUS * 2, count = Math.floor((s.Half * 2) / pitch);
      for (let i = 0; i <= count; i++) {
        const along = -s.Half + i * pitch, a = Math.abs(along), h = hash(sideIndex, i);
        if (a > GATE_CLEAR / 2 - STAKE_RADIUS && a < GATE_CLEAR / 2 + 0.5 + STAKE_RADIUS) continue;
        const top = STAKE_TOP + ((h % 7) - 3) * 0.07, tip = 0.38 + ((h >>> 8) % 5) * 0.03;
        wood.stake(at(along, 0, 0), STAKE_RADIUS, a < GATE_CLEAR / 2 ? GATE_HEIGHT + 0.2 : -0.5, top, tip, ((h >>> 12) % 9) * 0.11, alongX ? 0 : 30);
      }
      for (const sign of [-1, 1]) {   // closing stakes hard against each gate post, outside and over the passage
        wood.stake(at(sign * (GATE_CLEAR / 2 + 0.5 + STAKE_RADIUS), 0, 0), STAKE_RADIUS, -0.5, STAKE_TOP, 0.44, 0.3, alongX ? 0 : 30);
        wood.stake(at(sign * (GATE_CLEAR / 2 - STAKE_RADIUS), 0, 0), STAKE_RADIUS, GATE_HEIGHT + 0.2, STAKE_TOP - 0.1, 0.41, 0.6, alongX ? 0 : 30);
      }
      for (const sign of [-1, 1]) {   // the stockade's solid face either side of the gate
        const from = GATE_CLEAR / 2, to = s.Half + STAKE_RADIUS;
        this.palisadeSolid(at((sign * (from + to)) / 2, 0, STAKE_TOP / 2 - 0.25), run(to - from, STAKE_TOP + 0.5, STAKE_RADIUS * 2));
      }
      this.palisadeSolid(at(0, 0, (GATE_HEIGHT + STAKE_TOP) / 2), run(GATE_CLEAR, STAKE_TOP - GATE_HEIGHT, STAKE_RADIUS * 2));

      // The wall walk from tower to tower, carried over the gate passage by the lintel and an inner beam.
      const reach = s.Half - STAKE_RADIUS - TOWER_SIZE, inner = STAKE_RADIUS + WALK_WIDTH;
      const deck = at(0, STAKE_RADIUS + WALK_WIDTH / 2, WALK_TOP - 0.06);
      wood.box(deck, run(reach * 2, 0.12, WALK_WIDTH), QI); this.palisadeSolid(deck, run(reach * 2, 0.12, WALK_WIDTH));
      wood.box(at(0, inner - 0.11, WALK_TOP - 0.24), run(reach * 2, 0.22, 0.22), QI);   // stringer under the inner edge
      // Posts every 2.4 m or less, the first ones beside the passage. The bay east/north of the gate holds the ladder
      // and has no rail.
      const firstPost = GATE_CLEAR / 2 + 0.6, bays = Math.ceil((reach - firstPost) / 2.4), bay = (reach - firstPost) / bays;
      for (let i = 0; i <= bays; i++) for (const sign of [-1, 1]) {
        const along = sign * (firstPost + i * bay), foot = at(along, inner - 0.11, 0), tall = WALK_TOP + 1.05 + 0.5;
        wood.box(add(foot, [0, tall / 2 - 0.5, 0]), [0.22, tall, 0.22], QI);
        this.palisadeSolid(add(foot, [0, (WALK_TOP - 0.2) / 2, 0]), [0.22, WALK_TOP - 0.2, 0.22]);
        // Knee brace from the post up under the deck to the stakes.
        const low = at(along, inner - 0.2, WALK_TOP - 1.25), high = at(along, STAKE_RADIUS + 0.12, WALK_TOP - 0.3);
        wood.box(scl(add(low, high), 0.5), [0.12, 0.12, dist(low, high)], lookRotation(sub(high, low)));
      }
      const ladderAlong = firstPost + bay / 2;
      for (const span of [[-reach, firstPost], [firstPost + bay, reach]]) {
        const m = (span[0] + span[1]) / 2, l = span[1] - span[0];
        for (const y of [WALK_TOP + 0.5, WALK_TOP + 1.0]) wood.box(at(m, inner - 0.11, y), run(l, 0.1, 0.12), QI);
        this.palisadeSolid(at(m, inner - 0.11, WALK_TOP + 0.55), run(l, 1.1, 0.12));
      }
      // The gateway: posts, header beam with braces, the lintel under the walk, and the two leaves.
      for (const sign of [-1, 1]) {
        this.Box('Palisade gate post', at(sign * (GATE_CLEAR / 2 + 0.25), 0, 2.95), [0.5, 6.9, 0.5], 2);
        const b0 = at(sign * (GATE_CLEAR / 2 - 0.05), 0, 5.2), b1 = at(sign * (GATE_CLEAR / 2 - 0.85), 0, 6.15);
        this.Box('Palisade gate brace', scl(add(b0, b1), 0.5), [0.18, 0.18, dist(b0, b1)], 2, null, lookRotation(sub(b1, b0)), { solid: false });
      }
      this.Box('Palisade gate header', at(0, 0, 6.3), run(GATE_CLEAR + 1.6, 0.36, 0.4), 2);
      this.Box('Palisade gate lintel', at(0, 0, GATE_HEIGHT + 0.2), run(GATE_CLEAR, 0.4, 0.4), 2);
      this.Box('Palisade gate inner beam', at(0, inner - 0.11, WALK_TOP - 0.24), run(GATE_CLEAR + 1.6, 0.3, 0.24), 2);
      const gate = { Side: s.Name, Centre: s.Mid, Inside: s.In };
      gate.Leaves = [this.gateLeaf(s.Name, at(-GATE_CLEAR / 2, 0, 0), turn, s.Along, 1), this.gateLeaf(s.Name, at(GATE_CLEAR / 2, 0, 0), turn, s.Along, -1)];
      // A ladder from the ground up to the walk, in the bay beside the gate (Dungeon Systems' ladder: a later phase).
      gate.Ladder = { name: `palisade-${s.Name}-ladder`, at: at(ladderAlong, inner + 0.05, 0), height: WALK_TOP + 1.15, yaw: (Math.atan2(s.In[0], s.In[2]) * 180) / Math.PI };
      this.hooks.ladders.push(gate.Ladder);
      this.PalisadeGates.push(gate);
      if (s.Name !== 'south') {
        const spot = at(s.Name === 'north' ? 5 : 12, this.paliMargin / 2, 0.06);
        this.PalisadeFighterSpots.push(spot);
        this.hooks.spots.push({ name: 'palisade-fighter', kind: 'person', at: spot });
      }
      this.kit.meshOf(`Palisade ${s.Name} stakes`, wood.V, wood.UV, wood.T, 2, false);
      sideIndex++;
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.watchTower(sx, sz);
    // Fast travel arrives outside the main gateway, facing it.
    const dx = this.Arrival[0] - this.Courtyard[0], dz = this.Arrival[2] - this.Courtyard[2], dl = Math.hypot(dx, dz) || 1;
    this.TravelArrival = Math.abs(dz / dl) > 0.5 ? [this.Arrival[0], 0, Math.sign(dz) * (PZ + 5)] : [Math.sign(dx) * (PX + 5), 0, this.Arrival[2]];
  },

  /** A side with no timber gateway: stakes and wall walk on both sides of the gap a stone gatehouse fills. */
  openPalisadeSide(wood, at, run, alongX, half, sideIndex) {
    const pitch = STAKE_RADIUS * 2, count = Math.floor((half * 2) / pitch);
    const g0 = this.paliOpenAlong - this.paliOpenHalf, g1 = this.paliOpenAlong + this.paliOpenHalf;
    for (let i = 0; i <= count; i++) {
      const along = -half + i * pitch;
      if (along > g0 - STAKE_RADIUS && along < g1 + STAKE_RADIUS) continue;
      const h = hash(sideIndex, i);
      wood.stake(at(along, 0, 0), STAKE_RADIUS, -0.5, STAKE_TOP + ((h % 7) - 3) * 0.07, 0.38 + ((h >>> 8) % 5) * 0.03, ((h >>> 12) % 9) * 0.11, alongX ? 0 : 30);
    }
    const reach = half - STAKE_RADIUS - TOWER_SIZE, inner = STAKE_RADIUS + WALK_WIDTH;
    for (const span of [[-half, g0], [g1, half]]) {
      const m = (span[0] + span[1]) / 2, l = span[1] - span[0];
      this.palisadeSolid(at(m, 0, STAKE_TOP / 2 - 0.25), run(l, STAKE_TOP + 0.5, STAKE_RADIUS * 2));
      const d0 = Math.max(span[0], -reach), d1 = Math.min(span[1], reach);
      if (d1 - d0 < 1) continue;
      const dm = (d0 + d1) / 2, dl = d1 - d0, deck = at(dm, STAKE_RADIUS + WALK_WIDTH / 2, WALK_TOP - 0.06);
      wood.box(deck, run(dl, 0.12, WALK_WIDTH), QI); this.palisadeSolid(deck, run(dl, 0.12, WALK_WIDTH));
      wood.box(at(dm, inner - 0.11, WALK_TOP - 0.24), run(dl, 0.22, 0.22), QI);
      const bays = Math.max(1, Math.ceil(dl / 2.4));
      for (let i = 0; i <= bays; i++) {
        const foot = at(d0 + (i * dl) / bays, inner - 0.11, 0), tall = WALK_TOP + 1.05 + 0.5;
        wood.box(add(foot, [0, tall / 2 - 0.5, 0]), [0.22, tall, 0.22], QI);
        this.palisadeSolid(add(foot, [0, (WALK_TOP - 0.2) / 2, 0]), [0.22, WALK_TOP - 0.2, 0.22]);
      }
      for (const y of [WALK_TOP + 0.5, WALK_TOP + 1.0]) wood.box(at(dm, inner - 0.11, y), run(dl, 0.1, 0.12), QI);
      this.palisadeSolid(at(dm, inner - 0.11, WALK_TOP + 0.55), run(dl, 1.1, 0.12));
    }
  },

  /**
   * One leaf of a gateway hinged at `hinge`, running towards +along (across 1) or -along. Drawn closed and not solid;
   * the native locked door (lock 8, swinging 90 degrees into the fort, both leaves as one) is a hooks.doors entry.
   */
  gateLeaf(side, hinge, turn, along, across) {
    const width = GATE_CLEAR / 2 - 0.02, root = { pos: hinge, rot: turn };
    const dir = across * Math.sign(qrot(turn, RIGHT)[0] * along[0] + qrot(turn, RIGHT)[1] * along[1] + qrot(turn, RIGHT)[2] * along[2]);
    const moving = `palisade-${side}-gate-${dir > 0 ? 'a' : 'b'}`, o = { solid: false, moving };
    for (let i = 0; i < 10; i++) {
      const x = dir * (width / 20 + (i * width) / 10), tall = GATE_HEIGHT - 0.04 - ((i * 7) % 3) * 0.05;
      this.Box('Gate plank', [x, tall / 2, 0], [width / 10 - 0.015, tall, 0.08], 2, root, null, o);
    }
    for (const y of [0.45, GATE_HEIGHT / 2, GATE_HEIGHT - 0.45]) this.Box('Gate batten', [(dir * width) / 2, y, 0.07], [width - 0.1, 0.2, 0.07], 2, root, null, o);
    for (const y0 of [0.45, GATE_HEIGHT / 2]) {   // diagonal braces between the battens, rising from the hinge side
      const a = [dir * 0.15, y0, 0.07], b = [dir * (width - 0.15), y0 + GATE_HEIGHT / 2 - 0.45, 0.07];
      this.Box('Gate brace', scl(add(a, b), 0.5), [0.16, 0.07, dist(a, b)], 2, root, lookRotation(sub(b, a)), o);
    }
    for (const y of [0.6, GATE_HEIGHT - 0.6]) this.Box('Gate strap', [dir * 0.5, y, -0.06], [1.0, 0.1, 0.03], 4, root, null, o);   // iron strap hinges on the outer face
    this.Box('Gate ring', [dir * (width - 0.25), 1.3, -0.07], [0.14, 0.14, 0.04], 4, root, null, o);
    const door = { name: moving, kind: 'palisade-gate', pair: `palisade-${side}`, at: hinge, rot: turn, centre: [(dir * width) / 2, GATE_HEIGHT / 2, 0.02], size: [width, GATE_HEIGHT, 0.2], lock: PALISADE_LOCK, openAngle: -90 * dir, duration: 2.2 };
    this.hooks.doors.push(door);
    return door;
  },

  /** A corner watch tower inside the stakes: braced log legs, a parapeted platform, a plank roof. */
  watchTower(sx, sz) {
    const half = TOWER_SIZE / 2, c = [sx * (this.PalisadeX - STAKE_RADIUS - half), 0, sz * (this.PalisadeZ - STAKE_RADIUS - half)];
    const name = `Palisade tower ${sz > 0 ? 'north' : 'south'}${sx > 0 ? 'east' : 'west'}`, leg = half - 0.15;
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      this.Box(`${name} leg`, add(c, [dx * leg, (TOWER_DECK - 0.5) / 2, dz * leg]), [0.3, TOWER_DECK + 0.5, 0.3], 2);
      this.Box(`${name} roof post`, add(c, [dx * (half - 0.12), TOWER_DECK + 1.25, dz * (half - 0.12)]), [0.18, 2.5, 0.18], 2);
    }
    // Ring beams on all four faces, X braces in the lower stage only: above the walk floor the walks come in on two sides.
    for (const face of [LEFT, RIGHT, FORWARD, BACK]) {
      const side = cross(UP, face), x = Math.abs(face[0]) > 0.5;
      for (const y of [0.35, 1.95, WALK_TOP - 0.2, TOWER_DECK - 0.2]) this.Box(`${name} ring beam`, add(add(c, scl(face, leg)), [0, y, 0]), x ? [0.2, 0.2, TOWER_SIZE] : [TOWER_SIZE, 0.2, 0.2], 2, null, null, { solid: false });
      for (const k of [-1, 1]) for (const band of [[0.35, 1.95], [1.95, WALK_TOP - 0.2]]) {
        const a = add(add(add(c, scl(face, leg)), scl(side, k * leg)), [0, band[0], 0]), b = add(sub(add(c, scl(face, leg)), scl(side, k * leg)), [0, band[1], 0]);
        this.Box(`${name} brace`, scl(add(a, b), 0.5), [0.12, 0.12, dist(a, b)], 2, null, lookRotation(sub(b, a)), { solid: false });
      }
    }
    this.Box(`${name} walk floor`, add(c, [0, WALK_TOP - 0.06, 0]), [TOWER_SIZE, 0.12, TOWER_SIZE], 2);
    this.Box(`${name} platform`, add(c, [0, TOWER_DECK - 0.07, 0]), [TOWER_SIZE, 0.14, TOWER_SIZE], 2);
    // The ladder climbs the face towards the fort (along x), clear of the walk that comes in on that face.
    const n = [-sx, 0, 0], ladderZ = c[2] - sz * 0.85;
    const ladder = { name: `${name} ladder`, at: [c[0] + n[0] * (half + 0.05), 0, ladderZ], height: TOWER_DECK + 1.15, yaw: (Math.atan2(n[0], n[2]) * 180) / Math.PI };
    this.TowerLadders.push(ladder); this.hooks.ladders.push(ladder);
    // Low firing openings let chest-height arrow casts clear the parapet.
    for (const face of [LEFT, RIGHT, FORWARD, BACK]) {
      const along = cross(UP, face), edge = add(add(c, scl(face, half - 0.04)), [0, TOWER_DECK, 0]);
      const ladderGap = (ladderZ - c[2]) * along[2];
      for (const span of [[-half, -0.9], [-0.9, 0.9], [0.9, half]]) {
        const height = span[0] < 0 && span[1] > 0 ? 0.35 : 1.1;
        const sections = same(face, n) ? [[span[0], Math.min(span[1], ladderGap - 0.45)], [Math.max(span[0], ladderGap + 0.45), span[1]]] : [span];
        for (const sec of sections) {
          if (sec[1] - sec[0] > 0.05) this.Box(`${name} parapet`, add(add(edge, scl(along, (sec[0] + sec[1]) / 2)), [0, height / 2, 0]), [sec[1] - sec[0], height, 0.08], 2, null, lookRotation(face));
        }
      }
    }
    // A low plank roof, a pyramid over the posts with a little overhang (both faces, so it reads from below too).
    const roof = new WoodMesh(this.kit.verticalTile(2)), eave = TOWER_DECK + 2.5, apex = eave + 1.4, r = half + 0.35, top = add(c, [0, apex, 0]);
    const corners = [add(c, [-r, eave, -r]), add(c, [-r, eave, r]), add(c, [r, eave, r]), add(c, [r, eave, -r])];
    for (let i = 0; i < 4; i++) {
      const p0 = corners[i], p1 = corners[(i + 1) % 4], k = roof.V.length, w = dist(p0, p1), slant = dist(scl(add(p0, p1), 0.5), top);
      roof.V.push(p0, top, p1, p0, top, p1);
      roof.UV.push([0, 0], [w / 4, slant / roof.Tile], [w / 2, 0], [0, 0], [w / 4, slant / roof.Tile], [w / 2, 0]);
      roof.T.push(k + 2, k + 1, k, k + 3, k + 4, k + 5);
    }
    this.kit.meshOf(`${name} roof`, roof.V, roof.UV, roof.T, 2, false);
    const archer = add(c, [0, TOWER_DECK, 0]);
    this.PalisadeArcherSpots.push(archer);
    this.hooks.spots.push({ name: 'palisade-archer', kind: 'person', at: archer });
  },
};
