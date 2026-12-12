// BUNNYFALL: Forts of Daggerfall, the port of FortMaze.cs (Fort Karis's walled maze garden: the doorway through the back
// curtain, a 9 x 9 hedge maze carved by a seeded backtracker, the lawn's gazebo, the garden curtain). Mixed into
// FortLevel (fortLevel.js). The C# grounded the maze on the terrain later; here it stands at the fort's ground (y 0),
// and its root is a hooks.spots entry ('outside-root') for the host to ground. The hedges' Dungeon Systems picture is
// not bundled: they take the timber surface. The gazebo chest is a loot-phase spot.
import { FortKit, add, sub, scl, dot, yawQ, qrot, lookRotation, UP, FORWARD, RIGHT } from './fortKit.js';
import { KAREN_HARLING, KAREN_GOLD } from './fortSurfaces.js';
import { netRng, rNext, part } from './fortSpecial.js';

const MAZE_CELLS = 9, MAZE_CELL = 1.9, HEDGE_HEIGHT = 2.4, HEDGE_THICK = 0.5, GARDEN_MARGIN = 1.6, MOAT_CELL = 20;

export const mazeParts = {
  /**
   * FortAtmosphere.cs WallSites: straight stretches of curtain, one or two cells thick, with the courtyard behind and
   * open ground in front, away from the main gate and the rampart stair; farthest from the gate first.
   * @returns {Array<{ Cell: number[], Out: number[], Thick: number, Top: number }>}
   */
  wallSites() {
    const P = this.Plan, sites = [];
    const kind = (x, z) => (x < 0 || z < 0 || x >= P.Width || z >= P.Depth ? -1 : P.Cells[z * P.Width + x]);
    const high = (x, z) => kind(x, z) >= 10 && kind(x, z) <= 13, low = (x, z) => kind(x, z) === 11 || kind(x, z) === 13;
    const open = (x, z) => { const k = kind(x, z); return k >= 0 && !(k >= 10 && k <= 13) && !(k >= 30 && k <= 43) && k !== MOAT_CELL; };
    const gate = this.mainGate(), gateAt = this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) {
      if (!high(x, z)) continue;
      for (const along of [[1, 0], [0, 1]]) {
        const across = [along[1], along[0]];
        for (const sg of [1, -1]) {
          const o = [sg * across[0], sg * across[1]];
          if (!open(x - o[0], z - o[1]) || !this.insideWalls(this.cell(x - o[0] + 0.5, 0, z - o[1] + 0.5))) continue;   // courtyard behind
          let t = 1;
          while (t < 3 && high(x + o[0] * t, z + o[1] * t) && low(x + o[0] * t, z + o[1] * t) === low(x, z)) t++;
          const ox = x + o[0] * t, oz = z + o[1] * t;
          if (!open(ox, oz) || this.insideWalls(this.cell(ox + 0.5, 0, oz + 0.5))) continue;   // open ground in front
          let straight = true;
          for (let k = 0; k < t && straight; k++) for (let d = -2; d <= 2 && straight; d++) if (d !== 0 && !high(x + o[0] * k + along[0] * d, z + o[1] * k + along[1] * d)) straight = false;
          if (!straight) continue;
          const site = { Cell: [x, z], Out: o, Thick: t, Top: low(x, z) ? 3.5 : 6.0 }, at = this.siteCentre(site);
          if (Math.hypot(at[0] - gateAt[0], at[2] - gateAt[2]) < 10 || Math.hypot(at[0] - P.StairTop[0], at[2] - P.StairTop[2]) < 5) continue;
          sites.push(site);
        }
      }
    }
    const far = (s) => { const c = this.siteCentre(s); return Math.hypot(c[0] - gateAt[0], c[1] - gateAt[1], c[2] - gateAt[2]); };
    return sites.sort((a, b) => far(b) - far(a));
  },
  siteCentre(s) { return this.cell(s.Cell[0] + 0.5 + (s.Out[0] * (s.Thick - 1)) / 2, 0, s.Cell[1] + 0.5 + (s.Out[1] * (s.Thick - 1)) / 2); },
  outerCell(s) { return [s.Cell[0] + s.Out[0] * (s.Thick - 1), s.Cell[1] + s.Out[1] * (s.Thick - 1)]; },
  openSite(s) { for (let k = 0; k < s.Thick; k++) this.Plan.Cells[(s.Cell[1] + s.Out[1] * k) * this.Plan.Width + s.Cell[0] + s.Out[0] * k] = 0; },

  /**
   * Before the curtain is built: the garden doorway's wall cells open in the back curtain (Fort Karis only). The
   * garden's own walls close round the maze on its other three sides and join the town wall (karisGardenWalls).
   */
  planKarisGarden() {
    const P = this.Plan;
    if (P.Special !== 'Karen') return;
    const gate = this.mainGate(), rotation = yawQ(gate.Yaw ?? 0), turned = (gate.Yaw ?? 0) % 180 !== 0;
    this.Courtyard = add(this.cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2), qrot(rotation, scl(FORWARD, ((turned ? gate.Width : gate.Depth) * this.S) / 2 + 3)));
    this.insideWalls(this.Courtyard);   // fixes the courtyard flood before any wall cell opens
    const back = qrot(rotation, FORWARD), side = [back[2], 0, -back[0]];   // -GateOutward, and Vector3.Cross(up, back)
    const site = this.wallSites().filter((s) => dot([s.Out[0], 0, s.Out[1]], back) > 0.7)
      .sort((a, b) => Math.abs(dot(this.siteCentre(a), side)) - Math.abs(dot(this.siteCentre(b), side)));
    if (!site.length) {
      // The back curtain is the blueprint's last row, where wallSites finds no open cell beyond: take its cell on the
      // centre line (the land past the blueprint edge is open ground).
      const o = [Math.round(back[0]), Math.round(back[2])];
      const kind = (x, z) => (x < 0 || z < 0 || x >= P.Width || z >= P.Depth ? -1 : P.Cells[z * P.Width + x]);
      const c = [Math.trunc(P.Width / 2), Math.trunc(P.Depth / 2)];
      while (kind(c[0], c[1]) >= 0 && !(kind(c[0], c[1]) >= 10 && kind(c[0], c[1]) <= 13)) { c[0] += o[0]; c[1] += o[1]; }
      const k0 = kind(c[0], c[1]);
      if (k0 < 10) return;
      let t = 1;
      while (t < 3 && kind(c[0] + o[0] * t, c[1] + o[1] * t) === k0) t++;
      site.push({ Cell: c, Out: o, Thick: t, Top: k0 === 11 || k0 === 13 ? 3.5 : 6.0 });
    }
    this.karisSite = site[0];
    const oc = this.outerCell(this.karisSite), k = P.Cells[oc[1] * P.Width + oc[0]];
    this.karisMerlon = k === 12 || k === 13;
    this.openSite(this.karisSite);
    this.karisGarden = true;
  },
  /** Fort-local box of the walled garden (kept clear of other outside dressing). */
  inKarisGarden(local) {
    if (!this.karisGarden) return false;
    const s = this.karisSite, dir = [s.Out[0], 0, s.Out[1]], side = [dir[2], 0, -dir[0]], d = sub(local, this.siteCentre(s));
    const half = (MAZE_CELLS * MAZE_CELL) / 2 + GARDEN_MARGIN + 3, out = dot(d, dir), lat = dot(d, side);
    return out > -1 && out < this.S * s.Thick + half * 2 + 4 && Math.abs(lat) < half + 1;
  },
  /** The garden maze (FortGimmicks.cs BuildGimmicks built it for Fort Karis). */
  karenMaze() {
    const half = (MAZE_CELLS * MAZE_CELL) / 2;
    const gate = this.mainGate();
    let behind = qrot(yawQ(gate.Yaw ?? 0), FORWARD), centre = [0, 0, 0], found = false;
    if (this.karisGarden) {
      const s = this.karisSite;
      behind = [s.Out[0], 0, s.Out[1]];
      centre = add(this.siteCentre(s), scl(behind, (this.S * s.Thick) / 2 + GARDEN_MARGIN + half + 0.3));
      found = true;
    } else {
      for (const turn of [0, 90, -90, 45, -45, 180]) {
        const dir = qrot(yawQ(turn), behind), at = part(this, 'beyondWalls', dir, half + 4);
        if (at && part(this, 'outsideClear', at, [half * 2 + 1, 2.6, half * 2 + 1])) { behind = dir; centre = at; found = true; break; }
      }
    }
    if (!found) return;
    // Entrance faces the fort: the maze's local -z points back towards the walls.
    const yaw = (Math.atan2(behind[0], behind[2]) * 180) / Math.PI, root = { pos: centre, rot: yawQ(yaw) };
    this.Maze = root;
    this.hookSpot('Garden maze', 'outside-root', centre, { yaw });
    // Walls between cells: east[x][z] is the wall east of cell (x, z), north[x][z] the wall north of it.
    const grid = () => Array.from({ length: MAZE_CELLS }, () => new Array(MAZE_CELLS).fill(true));
    const east = grid(), north = grid(), seen = Array.from({ length: MAZE_CELLS }, () => new Array(MAZE_CELLS).fill(false));
    const lawn = (x, z) => x >= 3 && x <= 5 && z >= 3 && z <= 5;
    const rng = netRng(this.LocationId * 101), entryX = Math.trunc(MAZE_CELLS / 2), stack = [[entryX, 0]];
    seen[entryX][0] = true;
    while (stack.length) {
      const c = stack[stack.length - 1];
      // LINQ's OrderBy(n => rng.Next()): one key a candidate, in order, then a stable sort.
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((d) => [c[0] + d[0], c[1] + d[1]])
        .filter((n) => n[0] >= 0 && n[1] >= 0 && n[0] < MAZE_CELLS && n[1] < MAZE_CELLS && !seen[n[0]][n[1]] && !lawn(n[0], n[1]))
        .map((n) => ({ n, key: rNext(rng) })).sort((a, b) => a.key - b.key).map((e) => e.n);
      if (!next.length) { stack.pop(); continue; }
      const n0 = next[0];
      seen[n0[0]][n0[1]] = true;
      stack.push(n0);
      if (n0[0] !== c[0]) east[Math.min(n0[0], c[0])][c[1]] = false; else north[c[0]][Math.min(n0[1], c[1])] = false;
    }
    // The lawn: open inside, one way in from the maze (a seeded side), hedged round the rest.
    for (let x = 3; x <= 5; x++) for (let z = 3; z <= 5; z++) { if (x < 5) east[x][z] = false; if (z < 5) north[x][z] = false; }
    const door = rNext(rng, 4);
    if (door === 0) north[4][2] = false; else if (door === 1) north[4][5] = false; else if (door === 2) east[2][4] = false; else east[5][4] = false;
    const at = (x, z) => [(x + 0.5) * MAZE_CELL - half, 0, (z + 0.5) * MAZE_CELL - half];
    const wall = (c, size) => this.Box('Garden hedge', add(c, [0, HEDGE_HEIGHT / 2, 0]), size, 2, root);
    // Outer hedge with the entrance gap on the fort side (the z = 0 row's south edge).
    for (let x = 0; x < MAZE_CELLS; x++) {
      if (x !== entryX) wall([at(x, 0)[0], 0, -half], [MAZE_CELL + HEDGE_THICK, HEDGE_HEIGHT, HEDGE_THICK]);
      wall([at(x, 0)[0], 0, half], [MAZE_CELL + HEDGE_THICK, HEDGE_HEIGHT, HEDGE_THICK]);
    }
    for (let z = 0; z < MAZE_CELLS; z++) {
      wall([-half, 0, at(0, z)[2]], [HEDGE_THICK, HEDGE_HEIGHT, MAZE_CELL + HEDGE_THICK]);
      wall([half, 0, at(0, z)[2]], [HEDGE_THICK, HEDGE_HEIGHT, MAZE_CELL + HEDGE_THICK]);
    }
    for (let x = 0; x < MAZE_CELLS; x++) for (let z = 0; z < MAZE_CELLS; z++) {
      if (x < MAZE_CELLS - 1 && east[x][z]) wall(add(at(x, z), scl(RIGHT, MAZE_CELL / 2)), [HEDGE_THICK, HEDGE_HEIGHT, MAZE_CELL + HEDGE_THICK]);
      if (z < MAZE_CELLS - 1 && north[x][z]) wall(add(at(x, z), scl(FORWARD, MAZE_CELL / 2)), [MAZE_CELL + HEDGE_THICK, HEDGE_HEIGHT, HEDGE_THICK]);
    }
    const world = (local) => add(root.pos, qrot(root.rot, local));
    this.MazeEntrance = world([at(entryX, 0)[0], 0, -half - 1.2]);
    this.MazeLawn = world(at(4, 4));
    this.hookSpot('maze-entrance', 'mark', this.MazeEntrance);
    this.hookSpot('maze-lawn', 'mark', this.MazeLawn);
    // The gazebo on the lawn: six posts, a hexagonal floor, a pink cone roof on gold posts, a bench. The rings are built
    // in the fort's frame at the maze's turn (a yaw turns a ring's phase the other way).
    const g = at(4, 4), gw = world(g), k = this.kit;
    k.prism('Gazebo floor', gw, 1.9, 6, -yaw, 0, 0.2, 3, true);
    k.prism('Gazebo roof', gw, 2.2, 6, -yaw, 2.7, 3.8, KAREN_HARLING, false, 0, 0.05);
    for (let i = 0; i < 6; i++) k.prism('Gazebo post', world(FortKit.around(g, 1.75, i * 60, 0)), 0.09, 6, -yaw, 0.2, 2.75, KAREN_GOLD, false);
    this.Box('Gazebo bench', add(g, [0, 0.45, 1.0]), [1.6, 0.08, 0.45], 2, root);
    this.hookSpot('Garden maze chest', 'chest', world(add(g, [0, 0.22, -0.4])), { archive: 205, record: 21, gold: [250, 500], once: 'MazeChest' });
    if (this.karisGarden) this.karisGardenWalls(root, half);
  },
  /** The doorway through the town wall and the garden's curtain (maze-local: -z towards the town wall). */
  karisGardenWalls(root, half) {
    const S = this.S, site = this.karisSite, dir = [site.Out[0], 0, site.Out[1]], mid = this.siteCentre(site);
    const deep = S * site.Thick, top = site.Top, turn = lookRotation(dir), door = 3.0;
    this.Box('Garden doorway lintel', add(mid, [0, (door + top) / 2, 0]), [S, top - door, deep], 0, null, turn);
    for (const s of [-1, 1]) this.Box('Garden doorway jamb', add(mid, qrot(turn, [s * (S / 2 - 0.15), door / 2 - 0.1, 0])), [0.3, door + 0.2, deep], 1, null, turn);
    if (this.karisMerlon) { const oc = this.outerCell(site); this.Box('Curtain merlon', this.cell(oc[0] + 0.5, top + 0.55, oc[1] + 0.5), [0.48, 1.1, 0.6]); }
    // Garden curtain: far wall and two side walls running back to the town wall; footings go a metre into the ground.
    const g = half + GARDEN_MARGIN + S / 2, back = half + GARDEN_MARGIN + 0.3 + 0.2, h = top + 1;
    const seg = (n, c, size) => {
      this.Box(n, add(c, [0, h / 2 - 1, 0]), size, 0, root);
      const alongX = size[0] > size[2], l = alongX ? size[0] : size[2];
      for (let u = -l / 2 + 0.45; u < l / 2 - 0.2; u += 0.9) {
        if (Math.trunc((u + l / 2) / 0.9) % 2 === 0) this.Box('Curtain merlon', add(add(c, scl(alongX ? RIGHT : FORWARD, u)), scl(UP, top + 0.55)), [0.48, 1.1, 0.6], 0, root);
      }
    };
    seg('Garden curtain', [0, 0, g], [2 * g + S, h, S]);
    for (const sx of [-1, 1]) seg('Garden curtain', [sx * g, 0, (g - back) / 2], [S, h, g + back + S / 2]);
    this.KarisGardenWalled = true;
  },
};
Object.assign(mazeParts, { WallSites: mazeParts.wallSites, SiteCentre: mazeParts.siteCentre, OuterCell: mazeParts.outerCell, InKarisGarden: mazeParts.inKarisGarden, KarenMaze: mazeParts.karenMaze });
