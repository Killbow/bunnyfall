// BUNNYFALL: Forts of Daggerfall, the port of FortGates.cs (walled side gates). Mixed into FortLevel (fortLevel.js).
// A gatehouse other than the main gate that stands in a wall run gets a town gate (towns: a portcullis on a roof
// winch, the main gate's banners repeated) or, in a dungeon fort, a portcullis that stays shut or a large nailed
// barrier; each has a ladder on its inner face up to the roof. Lone gatehouses stay open. The ladders, the moving
// portcullis and the breakable barrier are Dungeon Systems pieces: here they are drawn and recorded in this.hooks for
// a later phase, like the main gate's (fortLevel.js Gatehouse).
import { add, sub, scl, dot, qrot, qinv, yawQ, euler, lookRotation, FORWARD } from './fortKit.js';

export const SIDE_GATE_PORTCULLIS = 1, SIDE_GATE_BARRIER = 2, SIDE_GATE_TOWN = 3;
const R2D = 180 / Math.PI;

/** The yaw (degrees, 0..360) of a turn about the vertical facing `dir`. */
const yawOf = (dir) => { const y = Math.atan2(dir[0], dir[2]) * R2D; return y < 0 ? y + 360 : y; };

/** World bounds of a box, [minX, minY, minZ, maxX, maxY, maxZ]. */
const boundsOf = (points) => {
  const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of points) for (let a = 0; a < 3; a++) { if (p[a] < out[a]) out[a] = p[a]; if (p[a] > out[3 + a]) out[3 + a] = p[a]; }
  return out;
};
const meets = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];

export const gateParts = {
  sideGateKind(b) {
    const P = this.Plan, turned = (b.Yaw ?? 0) % 180 !== 0;
    const wall = (x, z) => x >= 0 && z >= 0 && x < P.Width && z < P.Depth && P.Cells[z * P.Width + x] >= 10 && P.Cells[z * P.Width + x] <= 13;
    let walled = false;
    if (!turned) { for (let z = b.Z; z < b.Z + b.Depth; z++) if (wall(b.X - 1, z) || wall(b.X + b.Width, z)) walled = true; } else { for (let x = b.X; x < b.X + b.Width; x++) if (wall(x, b.Z - 1) || wall(x, b.Z + b.Depth)) walled = true; }
    if (!walled) return 0;
    if (P.Town) return SIDE_GATE_TOWN;
    return ((this.LocationId * 31 + b.X * 7919 + b.Z * 104729) >>> 0) % 2 === 0 ? SIDE_GATE_PORTCULLIS : SIDE_GATE_BARRIER;
  },

  /** Into the fort: the gate axis pointing towards the keep (or the fort's middle). */
  insideOf(p, rotation) {
    const keep = this.Plan.Buildings.find((k) => k.Kind === 38);
    const centre = keep ? this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2) : [0, 0, 0];
    const axis = qrot(rotation, FORWARD), to = sub(centre, p);
    to[1] = 0;
    return dot(axis, to) >= 0 ? axis : scl(axis, -1);
  },

  /** The ladder stands on the inner face of a pier, beside the passage. */
  sideGateLadderFoot(p, inside, w, d, side) {
    const right = [inside[2], 0, -inside[0]];   // Vector3.Cross(up, inside)
    return add(add(p, scl(inside, d / 2 + 0.05)), scl(right, (w - side) / 2));
  },

  sideGate(b, kind, p, inside, w, d, side) {
    const info = { Kind: kind, Centre: p, Inside: inside, Ladder: null };
    (this.SideGates ??= []).push(info);
    const inRot = lookRotation(inside), id = `side-gate-${b.X}-${b.Z}`, yaw = yawOf(inside);
    const foot = this.sideGateLadderFoot(p, inside, w, d, side);
    info.Ladder = { name: `${id}-ladder`, at: foot, height: 6.0 + 1.15, yaw: Math.atan2(inside[0], inside[2]) * R2D, width: 0.6 };
    this.hooks.ladders.push(info.Ladder);
    if (kind === SIDE_GATE_BARRIER) { this.sideGateBarrier(id, p, inRot, d); return; }
    // A portcullis like the main gate's, worked from a winch on the roof, facing into the fort. Until Dungeon Systems
    // winds it (a later phase) it stands raised, as the main gate's does; the hook says which side gates start shut.
    const raised = 3, gate = { pos: add(p, [0, raised, 0]), rot: inRot }, moving = `${id}-portcullis`;
    for (let i = 0; i < 9; i++) this.Box('Iron upright', [-1.6 + i * 0.4, 1.4, 0], [0.12, 2.8, 0.16], 4, gate, null, { moving, solid: false });
    for (let i = 0; i < 4; i++) this.Box('Iron crossbar', [0, 0.4 + i * 0.66, 0], [3.6, 0.12, 0.18], 4, gate, null, { moving, solid: false });
    this.hooks.gates.push({ name: moving, at: p, yaw, size: [3.6, 2.8, 0.2], travel: 4.2, lift: 3, town: kind === SIDE_GATE_TOWN, side: true, shut: kind !== SIDE_GATE_TOWN, winch: `${id}-winch` });
    const roofWinch = add(p, qrot(inRot, [0, 6.75, d / 2 - 1.1]));
    this.Box('Side gate winch plinth', add(roofWinch, qrot(inRot, [0, -0.56, 0.12])), [0.65, 0.42, 0.36], 1, null, inRot);
    this.Winch('Side gate winch', roofWinch, inRot, -1);
    if (kind !== SIDE_GATE_TOWN) return;   // a dungeon fort's side gate stays shut until someone winds it up
    this.copyGateBanners(p, inRot, yaw);   // the C#'s FortGateClock (open by day) is the later phase's
  },

  /** A large barrier of rough boards nailed across the passage mouth (outside face); harder to break than winch planks. */
  sideGateBarrier(id, p, inRot, d) {
    const root = { pos: add(p, qrot(inRot, [0, 0, -d / 2 + 0.35])), rot: inRot }, moving = `${id}-barrier`;
    for (const x of [-1.2, 0, 1.2]) this.Box('Barrier batten', [x, 2.1, 0.1], [0.16, 4.2, 0.1], 2, root, null, { solid: false, moving });   // upright battens behind the boards
    for (let i = 0; i < 9; i++) {
      const tilt = (((i * 37) % 11) - 5) * 0.9;   // rough, uneven boards
      this.Box('Barrier board', [(((i * 13) % 5) - 2) * 0.04, 0.3 + i * 0.47, 0], [3.55 + (i % 3) * 0.12, 0.36, 0.06], 2, root, euler(0, 0, tilt), { solid: false, moving });
    }
    this.Box('Barrier brace', [0, 2.1, -0.06], [0.16, 4.6, 0.06], 2, root, euler(0, 0, 38), { solid: false, moving });
    // The C#'s breakable: a 3.6 x 4.4 x 0.3 m collider centred 2.2 m up, 8 hits, lock 14, difficulty 20.
    this.hooks.barricades.push({ name: moving, at: root.pos, rot: inRot, centre: [0, 2.2, 0], size: [3.6, 4.4, 0.3], hits: 8, lock: 14, difficulty: 20,
      description: 'A barrier of heavy boards is nailed across the gateway.' });
  },

  /**
   * A ladder standing in a flight of stairs (a side gate ladder on the rampart stair's top steps) is taken out, the
   * stair already climbs there; so is one climbing through a wall gallery (the gallery leads there). Works on the
   * ladder hooks: each is { at, height, yaw, width? }.
   */
  removeLaddersInStairs() {
    const kit = this.kit, stairs = [], galleries = [];
    for (const b of kit.boxes) {
      if (!b.seen) continue;
      if (/stair/i.test(b.name)) stairs.push(kit.bounds(b));
      if (b.name.startsWith('Wall gallery')) galleries.push(kit.bounds(b));
    }
    for (const m of kit.meshes) {
      if (!m.seen) continue;
      const pts = [];
      for (let i = 0; i < m.p.length; i += 3) pts.push([m.p[i], m.p[i + 1], m.p[i + 2]]);
      if (/stair/i.test(m.name)) stairs.push(boundsOf(pts));
      if (m.name.startsWith('Wall gallery')) galleries.push(boundsOf(pts));
    }
    this.RemovedLadders ??= [];
    const removed = new Set();
    for (const ladder of this.hooks.ladders) {
      if (!ladder?.at || !(ladder.height > 0)) continue;
      const W = ladder.width ?? 0.6, H = ladder.height, rot = yawQ(ladder.yaw ?? 0), at = ladder.at;
      const T = (v) => add(at, qrot(rot, v));
      // Its rails and rungs, shrunk by 3 cm all round (the C#'s Bounds.Expand(-0.06)).
      const hx = W / 2 + 0.035 - 0.03, hz = 0.035 - 0.03;
      const parts = boundsOf([[-hx, 0.03, -hz], [hx, 0.03, -hz], [-hx, 0.03, hz], [hx, 0.03, hz], [-hx, H - 0.03, -hz], [hx, H - 0.03, -hz], [-hx, H - 0.03, hz], [hx, H - 0.03, hz]].map(T));
      // The climb, as CutGalleriesAtLadders measures it: the ladder's width + 0.3 m each side, its back to 1 m in front.
      const hw = W / 2 + 0.3;
      const climb = boundsOf([[0, 0.3, 0.02], [-hw, 0.3, 0.02], [hw, H, 1.0], [-hw, H, 1.0], [hw, 0.3, 0.02]].map(T));
      if (!stairs.some((s) => meets(s, parts)) && !galleries.some((g) => meets(g, climb))) continue;
      removed.add(ladder);
      this.RemovedLadders.push(`(${at.map((v) => v.toFixed(1)).join(', ')})`);
      for (const g of this.SideGates ?? []) if (g.Ladder === ladder) g.Ladder = null;
      for (const g of this.PalisadeGates ?? []) if (g.Ladder === ladder) g.Ladder = null;
      if (Array.isArray(this.TowerLadders)) this.TowerLadders = this.TowerLadders.filter((l) => l !== ladder && l?.at !== at);
      if (Array.isArray(this.Ladders)) this.Ladders = this.Ladders.filter((l) => l !== ladder && l?.at !== at);
      if (this.KeepLadder && (this.KeepLadder === ladder || this.KeepLadder.at === at)) this.KeepLadder = null;
      if (this.BellLadder && (this.BellLadder === ladder || this.BellLadder.at === at)) this.BellLadder = null;
    }
    if (removed.size) this.hooks.ladders = this.hooks.ladders.filter((l) => !removed.has(l));
  },

  /** The main gatehouse's outer banners, repeated at the same places on this gatehouse (they become banner spots in Decorate). */
  copyGateBanners(p, inRot, inYaw) {
    const P = this.Plan, main = P.Buildings.find((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === P.MainGateStep);
    if (!main || !P.Decorations) return;
    const mp = this.cell(main.X + main.Width / 2, 0, main.Z + main.Depth / 2), mainRot = yawQ(main.Yaw ?? 0), back = qinv(mainRot);
    const reach = (Math.max(main.Width, main.Depth) * this.S) / 2 + 1.5;
    const copies = [];
    for (const dec of P.Decorations) {
      if (!dec.BannerMaterial) continue;
      const local = qrot(back, sub(dec.Position, mp));
      if (Math.abs(local[0]) > reach || local[2] > 0 || local[2] < -reach) continue;   // outside face of the main gatehouse only
      copies.push({ Name: dec.Name, BannerMaterial: dec.BannerMaterial, Width: dec.Width, Position: add(p, qrot(inRot, local)), Yaw: (dec.Yaw ?? 0) - (main.Yaw ?? 0) + inYaw });
    }
    if (copies.length) P.Decorations = P.Decorations.concat(copies);
  },
};
// The C# names, for the parts that call them so.
gateParts.SideGateKind = gateParts.sideGateKind;
gateParts.InsideOf = gateParts.insideOf;
gateParts.SideGateLadderFoot = gateParts.sideGateLadderFoot;
gateParts.SideGate = gateParts.sideGate;
gateParts.RemoveLaddersInStairs = gateParts.removeLaddersInStairs;
