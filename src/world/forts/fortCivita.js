// BUNNYFALL: Forts of Daggerfall, the port of FortCivita.cs (Fort Civita: the arc curtains with their drums, the spire
// turrets, the keep tower, the belfry bell and the palace keep's rooms). Mixed into FortLevel (fortLevel.js). The bell,
// throne, guards, noble's route and the tower chest go to hooks.spots for later phases.
import { FortKit, add, sub, scl, len, dist2, lookRotation, norm, FORWARD } from './fortKit.js';
import { part, sign, TABLE_HEIGHT } from './fortSpecial.js';

const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);   // fortLevel.js keepLevel
// Bulge 21 m: the arc towers stand about 49 m out, inside the 51.2 m flattened location block.
export const CIVITA_BULGE = 21, CIVITA_TOWER_RADIUS = 3.6;
const D2R = Math.PI / 180;
/** Unity's Mathf.DeltaAngle. */
const deltaAngle = (a, b) => { let d = (((b - a) % 360) + 360) % 360; if (d > 180) d -= 360; return d; };

export const civitaParts = {
  /** Before anything is built: the straight north and south wall rows give way to the arcs. */
  civitaOpenSides() {
    const P = this.Plan, walls = [];
    for (let i = 0; i < P.Cells.length; i++) if (P.Cells[i] >= 10 && P.Cells[i] <= 13) walls.push(i);
    if (!walls.length) return;
    const rows = walls.map((i) => Math.floor(i / P.Width)), z0 = Math.min(...rows), z1 = Math.max(...rows);
    for (const i of walls) { const z = Math.floor(i / P.Width); if (z === z0 || z === z1) P.Cells[i] = 0; }
  },
  buildCivita() {
    const P = this.Plan;
    this.CivitaArcTowers = []; this.civitaArcs = []; this.Spires = [];
    const corners = P.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 33).map((b) => this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2));
    for (const side of [-1, 1]) {
      const ends = corners.filter((c) => sign(c[2]) === side).sort((a, b) => a[0] - b[0]);
      if (ends.length < 2) continue;
      const a = ends[0], b = ends[ends.length - 1], mid = add(scl(add(a, b), 0.5), scl(FORWARD, side * CIVITA_BULGE));
      const half = (b[0] - a[0]) / 2, radius = (half * half + CIVITA_BULGE * CIVITA_BULGE) / (2 * CIVITA_BULGE);
      this.civitaArcs.push({ A: a, B: b, Radius: radius, Centre: sub(mid, scl(FORWARD, side * radius)) });
      this.CivitaArcTowers.push(mid);
    }
    for (const arc of this.civitaArcs) this.curtainArc(arc);
    for (const m of this.CivitaArcTowers) this.arcTower(m);
    this.openArcEnds();
    const armed = new Set(this.ballistaTowers());
    for (const t of P.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 33 && !armed.has(b))) this.spire(this.cell(t.X + t.Width / 2, 0, t.Z + t.Depth / 2));
    for (const m of this.CivitaArcTowers) this.spire(m);
    this.keepSpire();
  },
  onArc(p, within) {
    return (this.civitaArcs ?? []).some((a) => Math.abs(dist2(p, a.Centre) - a.Radius) < within && p[0] > a.A[0] - 0.5 && p[0] < a.B[0] + 0.5);
  },
  /** Curtain on a circle through both corner towers: 1.8 m thick, wall walk at 6 m, merlons along the outer edge. */
  curtainArc(arc) {
    const S = this.S, C = arc.Centre;
    const from = Math.atan2(arc.A[2] - C[2], arc.A[0] - C[0]), to = Math.atan2(arc.B[2] - C[2], arc.B[0] - C[0]);
    const sweep = deltaAngle(from / D2R, to / D2R) * D2R, pieces = Math.ceil((Math.abs(sweep) * arc.Radius) / 1.8);
    const towers = [arc.A, arc.B, ...this.CivitaArcTowers];
    for (let i = 0; i < pieces; i++) {
      const t0 = from + (sweep * i) / pieces, t1 = from + (sweep * (i + 1)) / pieces, tm = (t0 + t1) / 2;
      const p0 = add(C, scl([Math.cos(t0), 0, Math.sin(t0)], arc.Radius)), p1 = add(C, scl([Math.cos(t1), 0, Math.sin(t1)], arc.Radius));
      const mid = scl(add(p0, p1), 0.5), outward = [Math.cos(tm), 0, Math.sin(tm)];
      const clear = Math.min(...towers.map((c) => len(sub([c[0], 0, c[2]], mid))));
      if (clear < CIVITA_TOWER_RADIUS - 1.0) continue;   // hidden inside a drum
      const turn = lookRotation(sub(p1, p0));
      this.Box('Civita curtain arc', add(mid, [0, 2.9, 0]), [S, 6.2, len(sub(p0, p1)) + 0.12], 0, null, turn);
      if (clear > CIVITA_TOWER_RADIUS + 0.4) this.Box('Civita arc merlon', add(add(mid, scl(outward, S / 2 - 0.3)), [0, 6.55, 0]), [0.6, 1.1, 0.9], 0, null, turn);
    }
  },
  /** A round drum like the corner towers (open crenellated deck), open where the arc walks meet it. */
  arcTower(c) {
    const sides = 20, r = CIVITA_TOWER_RADIUS, k = this.kit;
    k.prism('Arc tower drum', c, r, sides, 0, -0.2, 6.0, 0, true);
    k.prism('Tower string course', c, r + 0.14, sides, 0, 5.48, 5.72, 1, false, r);
    const count = Math.max(6, Math.floor((2 * Math.PI * (r - 0.33)) / 1.8));
    for (let i = 0; i < count; i++) {
      const at = FortKit.around(c, r - 0.33, ((i + 0.5) * 360) / count, 0);
      if (this.onArc(at, 1.3)) continue;
      this.Box('Tower merlon', add(at, [0, 6.55, 0]), [0.9, 1.1, 0.62], 0, null, lookRotation(sub(at, c)));
    }
  },
  /** Corner drums lose the merlons that would block the new arc walks (the straight walls they served are gone). */
  openArcEnds() {
    this.kit.drop((b) => b.name === 'Tower merlon' && b.c[1] > 6 && this.onArc(b.c, 1.3)
      && this.CivitaArcTowers.every((m) => len(sub(m, [b.c[0], 0, b.c[2]])) > CIVITA_TOWER_RADIUS));
  },
  /** A slender stair turret on a tower deck: a 1.25 m drum with a timber door facing the town and a tall pointed roof. */
  spire(c) {
    const r = 1.25, y0 = 6.0, y1 = 10.6, k = this.kit;
    this.Spires.push(c);
    k.prism('Spire drum', c, r, 12, 0, y0, y1, 0, false);
    k.prism('Spire string course', c, r + 0.1, 12, 0, y1 - 0.4, y1 - 0.2, 1, false, r);
    k.cone('Spire roof', c, r + 0.3, 12, 0, y1 - 0.05, y1 + 3.6);
    const toTown = norm([-c[0], 0, -c[2]]), door = add(c, scl(toTown, r + 0.03)), rot = lookRotation(toTown);
    this.Box('Spire door', add(door, [0, y0 + 1.1, 0]), [0.9, 2.1, 0.08], 2, null, rot);
    this.Box('Spire door lintel', add(add(door, [0, y0 + 2.25, 0]), scl(toTown, 0.04)), [1.2, 0.22, 0.12], 1, null, rot);
  },
  /**
   * The keep's tall tower: an enterable drum on the keep roof (door towards the roof stair), climbing by a spiral to a
   * walled deck under a conical slate roof, the highest point of the town.
   */
  keepSpire() {
    const keep = this.Plan.Buildings.find((b) => b.Kind === 38);
    if (!keep) return;
    const p = this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2), c = add(p, [2.3, 0, -0.8]);
    const roof = keepLevel(this.KeepFloorCount), door = (Math.atan2(this.KeepTop[2] - c[2], this.KeepTop[0] - c[0]) * 180) / Math.PI;
    this.KeepTower = this.hollowTower('Keep tower', c, 3.2, [0, 6.6], door, [], true, roof);
    // A treasure chest on the keep tower's top floor (fort loot, placed once: the loot phase).
    this.TowerChestSpot = add(c, [0, roof + 6.6, 0]);
    this.hookSpot('Keep tower chest', 'chest', this.TowerChestSpot, { archive: 205, record: 21, tier: [4, 6], gold: [180, 300] });
  },
  /** The belfry's beam; the swinging gold bell that tolls the hour (Dungeon Systems) is a hook. */
  belfryBell(c, sw) {
    this.Box('Belfry beam', add(c, [0, 18.62, 0]), [sw, 0.26, 0.26], 2);
    this.hookSpot('belfry-bell', 'bell', add(c, [0, 18.49, 0]), { size: 0.35, tollsHours: true });
  },
  /**
   * The palace keep (FortRooms.cs BuildKeepRooms calls it). Ground: the lord's audience hall (carpet from the door to a
   * throne, columns, braziers). First storey: a banquet hall. Second storey: the lord's bedchamber with a canopied bed.
   * The carpets are timber-faced slabs here (Dungeon Systems' carpet picture is not bundled).
   */
  civitaPalace(p, east, south, north) {
    const rug = (name, at, size) => this.Box(name, at, size, 2, null, null, { solid: false });
    const x = p[0], g = 0.06;
    rug('Audience hall carpet', [x, g + 0.01, (south + north) / 2 - 0.6], [1.8, 0.02, north - south - 2.6]);
    const throne = [x, g, north - 1.15];
    this.hookSpot("Lord's throne", 'throne', throne, { yaw: 180, gilded: true });
    const kf = this.KeepFoot, y1 = keepLevel(1);
    this.NobleRoute = [[x - 1.45, y1, north - 0.55], [kf[0], y1, north - 0.48], [kf[0], y1, north - 0.9], kf, [kf[0], g, south + 0.53],
      [x - 2.75, g, south + 0.53], [x - 2.75, g, south + 6.75], [x, g, south + 6.75], add(throne, [0, 0, -1.2])];
    this.hookSpot('noble-route', 'route', throne, { route: this.NobleRoute });
    for (const s of [-1, 1]) this.kit.flat('Audience hall brazier', 210, 0, [x + s * 1.9, g + 0.2, north - 1.3]);
    for (const dx of [-1.7, 1.7]) for (let i = 0; i < 3; i++) this.Box('Audience hall column', [x + dx, 2.3, south + 2.4 + i * 2.9], [0.55, 4.5, 0.55], 6);
    this.flatsAt([p[0], g, p[2]], 'Audience hall', [[210, 21, 5.0, -4.9], [210, 21, -3.4, 4.9], [205, 44, 5.0, 4.9]]);
    // Two soldiers stand guard either side of the keep door, outside, backs to the wall, facing out.
    for (const s of [-1, 1]) this.hookSpot('keep-door-guard', 'guard', [p[0] + s * 2.7, 0.06, south - 0.7 - 0.45], { yaw: 180 });
    rug('Banquet hall carpet', [x, y1 + 0.01, p[2]], [3.6, 0.02, 7.2]);
    const table = part(this, 'dining', 'Banquet hall', [x, y1, p[2]], 5.4, false, 2);
    const top = table?.top ? table.top[1] : y1 + TABLE_HEIGHT;
    this.flatsAt([x, top, p[2]], 'Banquet', [[211, 31, 0, -1.8], [211, 40, 0, -0.6], [210, 5, 0, 0.6], [211, 40, 0, 1.8]]);
    this.kit.model('Banquet hall cupboard', 41003, [east - 0.85, y1, north - 0.95], 1.55, 180);
    this.flatsAt([p[0], y1, p[2]], 'Banquet hall', [[205, 0, 5.0, -4.9], [210, 21, 5.0, 0.0], [205, 18, -1.5, 4.8]]);
    const y2 = keepLevel(2);
    rug('Bedchamber rug', [p[0] + 2.4, y2 + 0.01, p[2]], [4.2, 0.02, 5.0]);
    this.greatBed([p[0] + 3.1, y2, p[2] + 3.3]);
    this.kit.model('Bedchamber wardrobe', 41003, [east - 0.85, y2, south + 1.1], 1.55, 270);
    part(this, 'dining', 'Bedchamber writing', [p[0] + 0.4, y2, p[2] - 3.0], 1.6, true, 1);
    this.flatsAt([p[0], y2, p[2]], 'Bedchamber', [[210, 5, 0.4, -3.0], [210, 21, 5.0, 0.4], [205, 44, 5.0, -2.0], [209, 0, -1.4, -4.8]]);
  },
};
Object.assign(civitaParts, { CivitaOpenSides: civitaParts.civitaOpenSides, CivitaPalace: civitaParts.civitaPalace });
