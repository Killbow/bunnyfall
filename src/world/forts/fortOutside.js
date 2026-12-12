// BUNNYFALL: Forts of Daggerfall, the port of FortOutside.cs (features on the ground round the walls: the spike pit, the
// graveyard, the escape tunnel's well). They stand on the real terrain, so each is built round a root in the fort's
// frame at height 0 and set on the ground by dressOutside, which the host calls with the terrain's height once the
// fort's ground is matched. The builders are called from BuildGimmicks (a later phase, fortHooks.js); what moves, breaks
// or triggers (collapsing tile, ladder, padlock, cover, epitaphs, ghost) is recorded in this.hooks for that phase.
// Mixed into FortLevel (fortLevel.js).
import { QI, add, scl, norm, qrot, qmul, yawQ, euler, lookRotation, len, sub, UP, DOWN, BACK, FORWARD, LEFT, RIGHT } from './fortKit.js';
import { rngNext } from './fortGalleries.js';

export const MOAT_CELL = 20;   // FortFeatures.cs MoatCell
const PIT_DEPTH = 2.2;

/** A frame inside another: { pos, rot } in the parent, composed to the fort's frame. */
const inside = (parent, pos, rot = QI) => ({ pos: add(parent.pos, qrot(parent.rot, pos)), rot: qmul(parent.rot, rot), moving: parent.moving });

export const outsideParts = {
  /** A root for an outside feature, at fort-local `local` turned by `yaw`; dressOutside sets it on the ground. */
  outsideRoot(name, local, yaw) {
    this.outside ??= [];
    const root = { name, at: local, pos: [local[0], local[1], local[2]], rot: yawQ(yaw), yaw, moving: `outside:${name}` };
    this.outside.push(root);
    return root;
  },
  /** A box in an outside frame: it moves with its root. */
  outsideBox(name, centre, size, surface, frame, rot = null, solid = true) {
    return this.Box(name, centre, size, surface, frame, rot, { moving: frame.moving, solid });
  },
  /** Runs a kit mesh builder at the origin and carries what it made into `frame` (scaled first, as a Unity localScale). */
  inFrame(frame, build, { scale = [1, 1, 1], solid = null } = {}) {
    const start = this.kit.meshes.length;
    build();
    for (const m of this.kit.meshes.slice(start)) {
      const p = m.p.slice();
      for (let i = 0; i < p.length; i += 3) {
        const w = add(frame.pos, qrot(frame.rot, [p[i] * scale[0], p[i + 1] * scale[1], p[i + 2] * scale[2]]));
        p[i] = w[0]; p[i + 1] = w[1]; p[i + 2] = w[2];
      }
      m.p = p;
      m.moving = frame.moving;
      if (solid !== null) m.solid = solid;
    }
    return this.kit.meshes.slice(start);
  },

  /**
   * Sets every outside root on the ground. @param {(local: number[]) => number} groundY the terrain's height (fort
   * frame) under a fort-local point. Pieces and hooks whose `moving` starts with a root's tag go up or down with it.
   */
  dressOutside(groundY) {
    if (!groundY) return;
    const moatGround = this.moatGround ?? -0.05;
    for (const root of this.outside ?? []) {
      let y = root === this.pit ? moatGround : groundY(root.at);
      if (root !== this.pit && (this.moat || this.pit)) y = Math.max(y, moatGround);   // on the cover over dug ground
      const dy = y - root.pos[1];
      root.pos = [root.at[0], y, root.at[2]];
      if (!dy) continue;
      const mine = (x) => typeof x?.moving === 'string' && x.moving.startsWith(root.moving);
      for (const b of this.kit.boxes) if (mine(b)) b.c = add(b.c, [0, dy, 0]);
      for (const m of this.kit.meshes) if (mine(m)) { const p = m.p.slice(); for (let i = 1; i < p.length; i += 3) p[i] += dy; m.p = p; }
      for (const list of Object.values(this.hooks)) for (const h of list) if (mine(h) && h.at) h.at = add(h.at, [0, dy, 0]);
    }
    this.outsideGrounded = true;
    this.placeMazeChest?.();
  },

  /** Open ground outside the walls at a fort-local point: not in the moat, not inside the walls, clear of anything solid. */
  outsideClear(local, size) {
    if (this.insideWalls(local) || this.isMoat?.(local)) return false;
    const w = this.worldBounds(add(local, [0, size[1] / 2 + 0.3, 0]), size);
    for (const b of this.kit.boxes) {
      if (!b.solid) continue;
      const r = this.kit.bounds(b);
      if (r[0] <= w[3] && r[3] >= w[0] && r[1] <= w[4] && r[4] >= w[1] && r[2] <= w[5] && r[5] >= w[2]) return false;
    }
    return true;
  },
  /** The main gate's outward direction (fort-local). */
  gateOutward() {
    const b = this.Plan.Buildings.find((g) => g.Kind >= 40 && g.Kind <= 43 && g.Step === this.Plan.MainGateStep);
    return qrot(yawQ(b.Yaw ?? 0), BACK);
  },
  /** The first point beyond the outermost wall (or moat) along a direction from the fort's middle, plus `margin` metres. */
  beyondWalls(direction, margin) {
    const P = this.Plan, S = this.S, dir = norm([direction[0], 0, direction[2]]);
    let last = [0, 0, 0];
    for (let t = 0; t < Math.max(this.HalfX, this.HalfZ) * 1.5 + 20; t += 0.5) {
      const p = scl(dir, t), x = Math.floor((p[0] + this.HalfX) / S), z = Math.floor((p[2] + this.HalfZ) / S);
      if (x < 0 || z < 0 || x >= P.Width || z >= P.Depth) continue;
      const k = P.Cells[z * P.Width + x];
      if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43) || k === MOAT_CELL) last = p;
    }
    return add(last, scl(dir, margin));
  },
  /** A footprint turned to face along `dir`. */
  turned(size, dir) { return Math.abs(dir[0]) > Math.abs(dir[2]) ? [size[2], size[1], size[0]] : size; },

  // --- Spike pit ---------------------------------------------------------------------------------------------------
  pitCentre() { return this.pitCell ? this.cell(this.pitCell[0] + 0.5, 0, this.pitCell[1] + 0.5) : null; },
  inPit(local) {
    if (!this.pitPlanned) return false;
    return Math.floor((local[0] + this.HalfX) / this.S) === this.pitCell[0] && Math.floor((local[2] + this.HalfZ) / this.S) === this.pitCell[1];
  },
  /**
   * One plan cell on the approach, over ground dug 2.5 m deep (FortFeatures.cs DigMoat/CoverMoat, the host's terrain
   * edit): boarded sides, a plank floor with stakes, a ladder out, and a tile that gives way. @param {() => number} rng
   */
  spikePit(rng) {
    const P = this.Plan, S = this.S, outward = this.gateOutward(), side = [outward[2], 0, -outward[0]];   // Cross(up, outward)
    const moatCorners = this.moatCorners ?? [];
    for (let tries = 0; tries < 160 && !this.pitPlanned; tries++) {
      // First the approach to the main gate, then (moated or crowded approaches) the open ground round the other walls.
      const at = tries < 80 ? add(add(this.Arrival, scl(outward, 3.5 + rng() * 6)), scl(side, (rng() * 2 - 1) * 5))
        : this.beyondWalls(qrot(yawQ(rng() * 360), outward), 4 + rng() * 4);
      const cx = Math.floor((at[0] + this.HalfX) / S), cz = Math.floor((at[2] + this.HalfZ) / S), c = this.cell(cx + 0.5, 0, cz + 0.5);
      if (cx < -2 || cz < -2 || cx > P.Width + 1 || cz > P.Depth + 1) continue;
      if (len(sub(c, this.Arrival)) < 3.2 || !this.outsideClear(c, [2.0, 2.2, 2.0])) continue;
      if (moatCorners.some((m) => (m[0] - c[0]) ** 2 + (m[2] - c[2]) ** 2 < 81)) continue;   // the dug squares stay clear of the moat's
      this.pitCell = [cx, cz]; this.pitPlanned = true;
    }
    if (!this.pitPlanned) return;
    const pit = this.pit = this.outsideRoot('Spike pit', this.pitCentre(), 0), half = S / 2;
    // Boarded sides and a plank floor, the stakes standing in it; the sides' tops just under the ground.
    for (const n of [FORWARD, BACK, LEFT, RIGHT]) {
      this.outsideBox('Spike pit side', add(scl(n, half + 0.04), scl(DOWN, PIT_DEPTH / 2 + 0.06)), n[0] !== 0 ? [0.08, PIT_DEPTH, S + 0.16] : [S + 0.16, PIT_DEPTH, 0.08], 2, pit);
    }
    const bed = this.outsideBox('Spike pit floor', scl(DOWN, PIT_DEPTH + 0.05), [S, 0.1, S], 2, pit);
    this.inFrame(pit, () => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        if (i === 0 && j === 3) continue;   // the ladder's corner
        const c = [((i + 0.5) / 4) * S - half + (rng() - 0.5) * 0.12, 0, ((j + 0.5) / 4) * S - half + (rng() - 0.5) * 0.12];
        this.kit.prism('Pit stake', c, 0.055, 5, 0, -PIT_DEPTH, -PIT_DEPTH + 0.55 + rng() * 0.2, 2, false, 0, 0.006);
      }
    }, { solid: false });
    this.hooks.ladders.push({ name: 'spike-pit-ladder', moving: pit.moving, at: add(pit.pos, [-half + 0.35, -PIT_DEPTH, half - 0.12]), height: PIT_DEPTH + 0.05, yaw: 180, width: 0.55 });
    // The tile: the local ground texture, cracked (the C#'s CrackPitTile); it gives way 0.2 s after it is trodden on.
    const tile = this.outsideBox('Spike pit cover', [0, -0.022, 0], [S - 0.02, 0.06, S - 0.02], 3, pit);
    this.PitTileObject = tile;
    this.hooks.spots.push({ name: 'gimmick-spike-pit', kind: 'collapse', moving: pit.moving, at: tile.c, size: tile.s, delay: 0.2, ground: true });
    this.hooks.spots.push({ name: 'gimmick-spike-pit-stakes', kind: 'touchplate', moving: pit.moving, at: bed.c, size: bed.s, sting: 6 + rngNext(rng, 5) });
  },

  // --- Graveyard ---------------------------------------------------------------------------------------------------
  /** Behind the fort: fence, headstones with epitaphs (one may hint at the keep's secret), mounds, a dug-open grave. */
  buildGraveyard(rng) {
    let behind = scl(this.gateOutward(), -1), centre = [0, 0, 0], found = false;
    for (const turn of [0, 35, -35, 70, -70, 110, -110]) {
      const dir = qrot(yawQ(turn), behind);
      centre = this.beyondWalls(dir, 7.5);
      if (this.outsideClear(centre, this.turned([9.5, 2.5, 7.5], dir))) { behind = dir; found = true; break; }
    }
    if (!found) return;
    const yaw = (Math.atan2(behind[0], behind[2]) * 180) / Math.PI;
    const g = this.Graveyard = this.outsideRoot('Graveyard', centre, yaw);
    // Fence: posts every 1.5 m and two rails; a gap in the side towards the fort.
    const hx = 4.5, hz = 3.5;
    const fence = (a, b) => {
      const d = sub(b, a), rot = lookRotation(d);
      for (const y of [0.45, 0.85]) this.outsideBox('Graveyard fence rail', add(scl(add(a, b), 0.5), [0, y, 0]), [0.06, 0.08, len(d)], 2, g, rot, false);
      const posts = Math.ceil(len(d) / 1.5);
      for (let i = 0; i <= posts; i++) this.outsideBox('Graveyard fence post', add(add(a, scl(d, i / posts)), [0, 0.55, 0]), [0.1, 1.1, 0.1], 2, g);
    };
    fence([-hx, 0, hz], [hx, 0, hz]); fence([-hx, 0, -hz], [-hx, 0, hz]); fence([hx, 0, -hz], [hx, 0, hz]);
    fence([-hx, 0, -hz], [-1.0, 0, -hz]); fence([1.0, 0, -hz], [hx, 0, -hz]);
    // Graves in two rows: a headstone at the head, a mound before it; one grave dug open.
    const open = rngNext(rng, 8), stones = [];
    for (let i = 0; i < 8; i++) {
      const x = -3.3 + (i % 4) * 2.2, z = i < 4 ? 1.2 : -1.6;
      const surface = rngNext(rng, 2), tilt = euler((rng() - 0.5) * 9, (rng() - 0.5) * 10, (rng() - 0.5) * 7);
      stones.push(this.outsideBox('Headstone', [x, 0.42, z + 0.95], [0.62, 0.9, 0.14], surface, g, tilt));
      if (i === open) {
        this.outsideBox('Open grave', [x, 0.01, z], [0.85, 0.02, 1.7], 4, g, null, false);
        this.inFrame(inside(g, [x + 0.95, 0, z]), () => this.kit.prism('Grave spoil heap', [0, 0, 0], 0.55, 7, 0, 0, 0.45, 8, true, 0, 0.12));
        this.outsideBox('Coffin lid', [x - 0.75, 0.28, z], [0.06, 0.55, 1.75], 2, g, euler(0, 0, 18));
        this.outsideBox('Grave spade blade', [x + 1.0, 0.55, z + 0.55], [0.22, 0.3, 0.03], 4, g, euler(0, 0, 8));
        this.outsideBox('Grave spade handle', [x + 1.04, 1.05, z + 0.55], [0.05, 0.75, 0.05], 2, g, euler(0, 0, 8));
        this.GhostSpot = add(centre, qrot(yawQ(yaw), [x, 0, z - 1.2]));
        this.hooks.spots.push({ name: 'graveyard-ghost', kind: 'ghost', moving: g.moving, at: this.GhostSpot });
      } else {
        // A low rounded hump of earth, longer than wide.
        this.inFrame(inside(g, [x, -0.02, z]), () => this.kit.prism('Grave mound', [0, 0, 0], 0.42, 10, 0, 0, 0.26, 8, true, 0, 0.24), { scale: [1, 1, 2.1] });
      }
    }
    // Epitaphs. One stone speaks of the keep's secret, when it has one.
    const lines = ['Here lies Oswin. He trusted the wrong side.', 'Gone to Aetherius. Do not follow.', 'Mara keep her. We could not.',
      'Taken by fever in the summer siege.', 'He held the gate.', 'Rest, brother. The walls stand.', 'The name is worn away.', 'Here lies a thief. Mind your purse.'];
    this.EpitaphHint = this.LeverHint ?? (this.CacheStone ? 'He kept his silver behind the east wall, and the stone that hid it never sat quite flush.'
      : this.TunnelHatch ? 'She went down beneath the keep and came up by the old well. They never caught her.' : null);
    const hinted = rngNext(rng, stones.length);
    this.Headstones = stones;
    for (let i = 0; i < stones.length; i++) {
      const text = i === hinted && this.EpitaphHint ? this.EpitaphHint : lines[(((i + this.LocationId) % lines.length) + lines.length) % lines.length];
      this.hooks.spots.push({ name: `gimmick-epitaph-${i}`, kind: 'epitaph', moving: g.moving, at: stones[i].c, text });
    }
  },

  // --- Escape tunnel well (the keep end is FortExtras.cs) ----------------------------------------------------------
  /** An old well beside the fort with a padlocked plank cover; the tunnel from the keep comes up here. */
  buildTunnelWell(rng) {
    const outward = this.gateOutward(), side = [outward[2], 0, -outward[0]], back = scl(outward, -1);
    const dirs = (rngNext(rng, 2) === 0 ? [side, scl(side, -1)] : [scl(side, -1), side]).concat([back]);
    for (const dir of dirs) {
      const at = this.beyondWalls(dir, 6.5);
      if (!this.outsideClear(at, [2.6, 2.6, 2.6]) || (this.Graveyard && len(sub(at, this.Graveyard.at)) < 9)) continue;
      const well = this.TunnelWell = this.outsideRoot('Old well', at, (Math.atan2(dir[0], dir[2]) * 180) / Math.PI);
      this.inFrame(well, () => {
        this.kit.prism('Old well ring', [0, 0, 0], 0.85, 10, 0, 0, 0.8, 0, false, 0.6);
        // The shaft reads as a dark hole: the ring's inside gets an inward wall and the bottom a dark disc (the C#'s black
        // material; iron here).
        const wall = this.kit.prism('Old well shaft wall', [0, 0, 0], 0.6, 10, 0, 0.08, 0.8, 0, false);
        const p = [], uv = [];
        for (let i = wall.p.length - 9; i >= 0; i -= 9) { p.push(...wall.p.slice(i + 6, i + 9), ...wall.p.slice(i + 3, i + 6), ...wall.p.slice(i, i + 3)); const u = (i / 9) * 6; uv.push(...wall.uv.slice(u + 4, u + 6), ...wall.uv.slice(u + 2, u + 4), ...wall.uv.slice(u, u + 2)); }
        wall.p = p; wall.uv = uv;
        this.kit.disc('Old well shaft', [0, 0, 0], 0.62, 10, 0, 0.08, 4, true);
      });
      for (const x of [-0.8, 0.8]) this.outsideBox('Old well post', [x, 1.15, 0], [0.14, 2.3, 0.14], 2, well);
      this.outsideBox('Old well beam', [0, 2.25, 0], [1.8, 0.14, 0.14], 2, well, null, false);
      const coverMoving = `${well.moving}/cover`;
      this.Box('Old well rope', [0, 2.0, 0], [0.05, 0.4, 0.05], 2, well, null, { moving: coverMoving, solid: false });   // pays out as the cover opens
      this.outsideBox('Old well rope coil', [0, 2.25, 0], [0.24, 0.24, 0.24], 2, well);
      // A round plank cover hinged at the back of the ring, padlocked at the front: break the padlock or pick it.
      const hinge = { ...inside(well, [0, 0.8, 0.7]), moving: coverMoving };
      this.inFrame(hinge, () => {
        this.kit.prism('Old well cover rim', [0, 0, -0.7], 0.72, 10, 0, 0, 0.07, 2, true);
        this.kit.disc('Old well cover underside', [0, 0, -0.7], 0.72, 10, 0, 0, 2, false);   // not see-through from below
      }, { solid: false });
      for (const x of [-0.3, 0.3]) this.outsideBox('Old well cover batten', [x, 0.09, -0.7], [0.12, 0.04, 1.3], 2, hinge, null, false);
      this.outsideBox('Old well cover hasp', [0, 0, -1.43], [0.08, 0.18, 0.03], 4, hinge, null, false);
      this.outsideBox('Old well cover', [0, 0.05, -0.7], [1.44, 0.12, 1.44], 2, hinge).seen = false;   // the lid's one collider
      const padlock = this.outsideBox('Old well padlock', [0, 0.62, -0.86], [0.14, 0.16, 0.06], 4, well);
      this.hooks.barricades.push({ name: 'gimmick-tunnel-well-padlock', moving: well.moving, at: padlock.c, rot: well.rot, size: padlock.s, hits: 3 });
      this.hooks.doors.push({ name: 'gimmick-tunnel-well-cover', moving: coverMoving, at: hinge.pos, rot: hinge.rot, swing: 105, axis: 'x', duration: 0.8 });
      // Under the closed cover, so only an open well is climbed down.
      this.hooks.spots.push({ name: 'gimmick-tunnel-well', kind: 'trigger', moving: well.moving, at: add(well.pos, qrot(well.rot, scl(UP, 0.38))), size: [1.2, 0.6, 1.2] });
      return;
    }
  },
};
