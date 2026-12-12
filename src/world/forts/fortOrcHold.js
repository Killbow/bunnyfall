// BUNNYFALL: Forts of Daggerfall, the port of FortOrcHold.cs (orc holds: the crescent longhouse with its sweeping roof,
// the log palisade with its broad walkway and timber gate towers, the court's bonfire and guard tower) and of
// FortLeaders.cs OrcThroneAt (the warchief's throne, architecture). Mixed into FortLevel (fortLevel.js). The C#'s
// tints are gone (the batch draws classic textures as they are): logs are timber, the pale tips and tusks plaster, the
// window panes dark granite, the hide roofs timber. People, the hall's lights and ladders are hooks (this.hooks).
import { FortKit, QI, add, sub, scl, norm, len, qmul, qrot, yawQ, euler, angleAxis, lookRotation, FORWARD, LEFT, RIGHT, BACK } from './fortKit.js';
import { DAEDRIC_DARK, textureAspect } from './fortSurfaces.js';
import { netRandom, clear, curve, courtSpot, keepBuilding, mainGate, buildingCentre } from './fortPlacing.js';

const ORC_WALK_HEIGHT = 2.5, ORC_TRUNK_HEIGHT = 4.0, ORC_FIRST_FLOOR = 3.3;
export const ORC_WOMAN_ARCHIVE = 10018, ORC_WOMAN_RECORD = 1;
/** The tan scaled shingles (TEXTURE.169 record 3) of the longhouse's cladding: a surface kind of this module's. */
export const ORC_SHINGLE = 40;
const ORC_LOG = 2, ORC_PALE = 5, ORC_STONE = 0, ORC_DARK = DAEDRIC_DARK, ORC_HIDE = 2;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
/** A horizontal unit vector's normal, Unity's Vector3.Cross(along, Vector3.up), normalised. */
const acrossOf = (along) => norm([-along[2], 0, along[0]]);

export const orcHoldParts = {
  /** The longhouse's shingles are no classic fort surface: teach the kit this one kind (once). */
  orcMaterials() {
    const kit = this.kit;
    if (kit.orcShingles) return;
    const base = kit.surfaceOf, shingle = { archive: 169, record: 3, aspect: textureAspect(169, 3) };
    kit.surfaceOf = (kind) => (kind === ORC_SHINGLE ? shingle : base(kind));
    kit.orcShingles = true;
  },

  // --- crescent geometry -------------------------------------------------------------------------------------------
  orcRoofPeak(a) { const t = clamp01(Math.abs(a) / this.LonghouseSpan); return 2.7 + 6.6 * Math.pow(Math.max(0, Math.cos((t * Math.PI) / 2)), 0.7); },
  orcFacadeTop(a) { return 0.82 * this.orcRoofPeak(a); },
  /** Roof height at radius r: the inner facade top, up to the ridge a third of the way back, down to the outer eave. */
  orcRoofAt(a, r) {
    const ri = this.LonghouseInner, ro = this.LonghouseOuter, rm = ri + (ro - ri) * 0.32, peak = this.orcRoofPeak(a);
    if (r <= rm) return lerp(this.orcFacadeTop(a), peak, clamp01(Math.sin(((r - ri) / (rm - ri)) * Math.PI / 2)));
    const t = (r - rm) / (ro - rm);
    return peak - (peak - 1.3) * Math.pow(t, 1.7);
  },
  orcAt(a, r, y) { return add(add(this.LonghouseCentre, scl(qrot(yawQ(a), scl(this.LonghouseFront, -1)), r)), [0, y, 0]); },
  inLonghouse(local, margin) {
    if (!(this.LonghouseOuter > 0)) return false;
    const d = [local[0] - this.LonghouseCentre[0], 0, local[2] - this.LonghouseCentre[2]], r = len(d), f = scl(this.LonghouseFront, -1);
    const den = r * len(f), a = den < 1e-15 ? 0 : Math.acos(Math.max(-1, Math.min(1, (d[0] * f[0] + d[2] * f[2]) / den))) * R2D;
    return r > this.LonghouseInner - margin && r < this.LonghouseOuter + margin && Math.abs(a) < this.LonghouseSpan + (R2D * margin) / Math.max(1, r);
  },

  orcPlan() {
    const P = this.Plan, S = this.S, keep = keepBuilding(this), kc = buildingCentre(this, keep), w = keep.Width * S, d = keep.Depth * S;
    const gc = buildingCentre(this, mainGate(this)), toGate = [gc[0] - kc[0], 0, gc[2] - kc[2]];
    this.LonghouseFront = Math.abs(toGate[0]) > Math.abs(toGate[2]) ? [Math.sign(toGate[0]) || 1, 0, 0] : [0, 0, Math.sign(toGate[2]) || 1];
    const half = Math.abs(this.LonghouseFront[0]) > 0 ? d / 2 : w / 2, deep = Math.abs(this.LonghouseFront[0]) > 0 ? w : d;
    this.LonghouseSpan = 68;
    this.LonghouseOuter = Math.min((half + 1.2) / Math.sin(this.LonghouseSpan * D2R), deep - 1.0);
    this.LonghouseInner = this.LonghouseOuter - 7.2;
    const back = sub(kc, scl(this.LonghouseFront, deep / 2 - 1.0));   // the outer curve's middle, a metre in from the keep's back
    this.LonghouseCentre = add(back, scl(this.LonghouseFront, this.LonghouseOuter));
    // The palisade never meets the longhouse: pull the outer curve in until every wall cell is 2.4 m clear.
    for (let guard = 0; guard < 20 && this.LonghouseInner > 3.5; guard++) {
      let hit = false;
      for (let i = 0; i < P.Cells.length && !hit; i++) {
        const k = P.Cells[i];
        if (!((k >= 10 && k <= 13) || (k >= 30 && k <= 34))) continue;
        hit = this.inLonghouse(this.cell((i % P.Width) + 0.5, 0, Math.floor(i / P.Width) + 0.5), 2.4);
      }
      if (!hit) break;
      this.LonghouseOuter -= 0.5; this.LonghouseInner -= 0.5;
    }
    // Chests and people of the keep and walls: into the longhouse hall or the yard.
    const inKeep = (p) => Math.abs(p[0] - kc[0]) < w / 2 && Math.abs(p[2] - kc[2]) < d / 2;
    let slot = 0;
    const settle = (p) => {
      const a = ((slot++ % 5) - 2) * 16 + 8;   // along the hall, clear of the throne's middle
      if (inKeep(p) || p[1] > 4.5) return this.orcAt(a, this.LonghouseInner + 3.0, 0.1);
      return [p[0], 0.1, p[2]];
    };
    for (const e of P.Enemies ?? []) if (e.Position[1] > 0.5 || inKeep(e.Position)) e.Position = settle(e.Position);
    for (const c of P.Chests ?? []) if (c.Position[1] > 0.5 || inKeep(c.Position)) c.Position = settle(c.Position);
    if (P.Decorations) P.Decorations = P.Decorations.filter((dd) => dd.Position[1] < 0.5 && !inKeep(dd.Position));
    P.Paths = [];   // no paved paths in an orc hold
  },

  orcStructures() {
    this.orcMaterials();
    this.OrcTrunks = 0; this.OrcWalkways = 0; this.orcWalkwayBoxes = [];
    this.orcLonghouse();
    for (const b of this.Plan.Buildings.filter((q) => q.Kind >= 40 && q.Kind <= 43)) this.orcGate(b, b.Step === this.Plan.MainGateStep);
    this.orcPalisade();
    this.KeepFoot = this.orcAt(0, this.LonghouseInner + 0.8, 0); this.KeepTop = this.orcAt(0, this.LonghouseInner + 1.8, 0.06);
  },

  orcPiece(name, c, size, surface, rotation = QI, solid = true) { return this.Box(name, c, size, surface, null, rotation, { solid }); },
  orcLogPost(name, foot, radius, height, surface, solid) {
    const m = this.kit.prism(name, [foot[0], 0, foot[2]], radius, 7, 0, foot[1], foot[1] + height, surface, true);
    if (!solid) m.solid = false;
    return m;
  },
  /** Ring meshes built at the origin, then set at `pos` turned by `rot` (the C#'s localPosition/localRotation). */
  orcPlaced(pos, rot, build) {
    const from = this.kit.meshes.length;
    build();
    for (const m of this.kit.meshes.slice(from)) {
      m.solid = false;
      for (let i = 0; i < m.p.length; i += 3) { const q = add(pos, qrot(rot, [m.p[i], m.p[i + 1], m.p[i + 2]])); m.p[i] = q[0]; m.p[i + 1] = q[1]; m.p[i + 2] = q[2]; }
    }
  },

  // --- the longhouse ---------------------------------------------------------------------------------------------
  orcLonghouse() {
    const ri = this.LonghouseInner, ro = this.LonghouseOuter, span = this.LonghouseSpan;
    const N = 24, M = 12, doorHalf = (R2D * 1.25) / ri, doorTop = 3.0;
    // Roof: a grid over (angle, radius), drawn both sides (shingles out, the same in), with collision.
    const v = [], uv = [], tris = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const a = -span + (2 * span * i) / N, r = ri + ((ro - ri) * j) / M;
      v.push(this.orcAt(a, r, this.orcRoofAt(a, r))); uv.push([(a * D2R * r) / 2.2, r / 1.6]);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const k = i * (M + 1) + j, k2 = k + M + 1;
      tris.push(k, k + 1, k2 + 1, k, k2 + 1, k2);   // one side
      tris.push(k, k2 + 1, k + 1, k, k2, k2 + 1);   // the other (the ceiling seen from inside)
    }
    this.kit.meshOf('Orc longhouse roof', v, uv, tris, ORC_SHINGLE, true);
    // Inner facade: stone footing, then a shingle-clad wall to the roof edge, broken by the door; small round windows.
    const cutSet = new Set([-span, -doorHalf, doorHalf, span]);
    for (let i = 0; i < N; i++) { const a = -span + (2 * span * i) / N; if (Math.abs(a) > doorHalf) cutSet.add(a); }
    const cuts = [...cutSet].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a0 = cuts[i], a1 = cuts[i + 1], am = (a0 + a1) / 2, door = Math.abs(am) < doorHalf;
      const p0 = this.orcAt(a0, ri, 0), p1 = this.orcAt(a1, ri, 0), mid = scl(add(p0, p1), 0.5), along = sub(p1, p0);
      const top = Math.min(this.orcFacadeTop(a0), this.orcFacadeTop(a1)) + 0.05, face = lookRotation(acrossOf(along)), l = len(along);
      if (door) { this.orcPiece('Orc longhouse lintel wall', add(mid, [0, (doorTop + top) / 2, 0]), [l + 0.05, top - doorTop, 0.45], ORC_SHINGLE, face); continue; }
      this.orcPiece('Orc longhouse footing', add(mid, [0, 0.65, 0]), [l + 0.08, 1.3, 0.6], ORC_STONE, face);
      this.orcPiece('Orc longhouse facade', add(mid, [0, (1.3 + top) / 2, 0]), [l + 0.05, top - 1.3, 0.4], ORC_SHINGLE, face);
      if (Math.abs(am) > doorHalf + 4 && i % 2 === 0) this.orcWindow(add(mid, [0, 2.1, 0]), sub(this.LonghouseCentre, mid));
      if (Math.abs(am) > doorHalf + 4 && i % 2 === 1 && top > ORC_FIRST_FLOOR + 2.6) this.orcWindow(add(mid, [0, ORC_FIRST_FLOOR + 1.5, 0]), sub(this.LonghouseCentre, mid));
    }
    // Outer wall: low logs under the eave; the two horns closed by end walls up to the roof.
    for (let i = 0; i < N; i++) {
      const a0 = -span + (2 * span * i) / N, a1 = a0 + (2 * span) / N, p0 = this.orcAt(a0, ro, 0), p1 = this.orcAt(a1, ro, 0), along = sub(p1, p0);
      this.orcPiece('Orc longhouse log wall', add(scl(add(p0, p1), 0.5), [0, 0.7, 0]), [len(along) + 0.1, 1.4, 0.55], ORC_LOG, lookRotation(acrossOf(along)));
    }
    for (const s of [-1, 1]) for (let j = 0; j < M; j++) {
      const r0 = ri + ((ro - ri) * j) / M, r1 = ri + ((ro - ri) * (j + 1)) / M, top = Math.min(this.orcRoofAt(s * span, r0), this.orcRoofAt(s * span, r1));
      const p0 = this.orcAt(s * span, r0, 0), p1 = this.orcAt(s * span, r1, 0), along = sub(p1, p0);
      this.orcPiece('Orc longhouse end wall', add(scl(add(p0, p1), 0.5), [0, top / 2, 0]), [len(along) + 0.05, top, 0.4], ORC_LOG, lookRotation(acrossOf(along)));
    }
    // Ground floor of planks (one storey).
    const fv = [], fuv = [], ft = [];
    for (let i = 0; i < N; i++) {
      const a0 = -span + (2 * span * i) / N, a1 = a0 + (2 * span) / N;
      const q = [this.orcAt(a0, ri, 0.06), this.orcAt(a0, ro, 0.06), this.orcAt(a1, ro, 0.06), this.orcAt(a1, ri, 0.06)], k = fv.length;
      for (const p of q) { fv.push(p); fuv.push([p[0] / 2, p[2] / 2]); }
      ft.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2);   // both windings
    }
    this.kit.meshOf('Orc longhouse floor', fv, fuv, ft, ORC_LOG, true);
    // The warchief's throne against the back, opposite the door and facing it.
    const back = scl(this.LonghouseFront, -1);
    this.orcThroneAt(this.orcAt(0, ro - 1.7, 0.06), Math.atan2(back[0], back[2]) * R2D);
    // The face: a spar from over the door to the roof, edge beams along the facade top, tusks round the door, ridge poles.
    const doorAt = this.orcAt(0, ri, 0), outward = this.LonghouseFront, look = lookRotation(outward), peak0 = this.orcRoofPeak(0);
    this.orcPiece('Orc longhouse face spar', add(add(doorAt, scl(outward, 0.3)), [0, (doorTop + peak0) / 2, 0]), [0.36, peak0 - doorTop, 0.36], ORC_LOG, look, false);
    for (let i = 0; i < N; i++) {
      const a0 = -span + (2 * span * i) / N, a1 = a0 + (2 * span) / N;
      const p0 = this.orcAt(a0, ri - 0.2, this.orcFacadeTop(a0)), p1 = this.orcAt(a1, ri - 0.2, this.orcFacadeTop(a1));
      this.orcPiece('Orc longhouse edge beam', scl(add(p0, p1), 0.5), [0.32, 0.32, dist(p0, p1) + 0.1], ORC_LOG, lookRotation(sub(p1, p0)), false);
    }
    for (const s of [-1, 1]) curve(this, 'Orc longhouse door tusk', add(doorAt, qrot(look, [s * 1.45, 0, 0.45])), qrot(look, [s * 0.1, 0.9, 0.05]), angleAxis(s * 10, outward), 5, 0.36, 0.04, ORC_PALE);
    for (let k = -2; k <= 2; k++) {
      const a = k * span * 0.3, r = ri + (ro - ri) * 0.32, p = this.orcAt(a, r, this.orcRoofAt(a, r));
      this.orcPiece('Orc longhouse ridge pole', add(p, [0, 0.9, 0]), [0.16, 2.0, 0.16], ORC_LOG, euler(k * 4, 0, (k % 2) * 7), false);
    }
    // Inside: a hearth, braziers; the orc woman by the hearth.
    const hearth = this.orcAt(span * 0.35, (ri + ro) / 2 - 0.4, 0);
    this.kit.prism('Orc longhouse hearth', hearth, 0.9, 10, 0, 0, 0.3, ORC_STONE, true);
    this.kit.flat('Orc longhouse hearth fire', 210, 2, add(hearth, [0, 0.25, 0]));
    for (const a of [-span * 0.7, span * 0.05, span * 0.7]) this.kit.flat('Orc longhouse brazier', 210, 0, this.orcAt(a, ro - 1.4, 0.06));
    for (const a of [-span * 0.45, span * 0.45]) this.hooks.spots.push({ name: 'Orc longhouse light', kind: 'light', at: this.orcAt(a, (ri + ro) / 2, 2.4), range: 11, intensity: 1.3, color: [1, 0.65, 0.35] });
    this.hooks.spots.push({ name: 'Keep orc woman', kind: 'person', archive: ORC_WOMAN_ARCHIVE, record: ORC_WOMAN_RECORD, at: this.orcAt(span * 0.35 + 7, (ri + ro) / 2 - 0.6, 0.06) });
  },

  /** A small round window: a dark pane in a log ring, set in the facade. */
  orcWindow(at, facing) {
    const f = norm([facing[0], 0, facing[2]]), turn = angleAxis(90, [f[2], 0, -f[0]]), pos = add(at, scl(f, 0.2));
    this.orcPlaced(pos, turn, () => {
      this.kit.prism('Orc longhouse window frame', [0, 0, 0], 0.42, 10, 0, 0, 0.1, ORC_LOG, true);
      this.kit.prism('Orc longhouse window', [0, 0, 0], 0.3, 10, 0, 0, 0.14, ORC_DARK, true);
    });
  },

  /**
   * FortLeaders.cs OrcThroneAt: a stone dais, a log seat under a fur, a tall plank back with two great curved tusks,
   * bones and braziers. yaw 0 puts the back to +z; the warchief's post (a hooks.spots entry) is before it.
   */
  orcThroneAt(c, yaw) {
    const q = yawQ(yaw), box = (n, at, size, surf, o = {}) => this.Box(n, add(c, qrot(q, at)), size, surf, null, q, o);
    box('Orc throne dais', [0, 0.15, 0.1], [2.8, 0.3, 2.0], 0);
    box('Orc throne step', [0, 0.08, -1.15], [1.8, 0.16, 0.5], 0);
    box('Orc throne seat', [0, 0.55, 0.25], [1.3, 0.5, 0.95], 2);
    box('Orc throne fur', [0, 0.82, 0.2], [1.38, 0.06, 1.0], 6);
    box('Orc throne back', [0, 1.55, 0.72], [1.35, 2.1, 0.25], 2);
    for (const s of [-1, 1]) {
      box('Orc throne arm', [s * 0.6, 1.0, 0.2], [0.22, 0.35, 0.95], 2);
      // A tusk: three ivory segments curving up and outward from the back's top corner.
      let a0 = [s * 0.55, 2.5, 0.72];
      for (let i = 0; i < 3; i++) {
        const a1 = add(a0, [s * (0.22 - i * 0.04), 0.42 - i * 0.05, -0.05 - i * 0.06]);
        this.Box('Orc throne tusk', add(c, qrot(q, scl(add(a0, a1), 0.5))), [0.16 - i * 0.04, 0.16 - i * 0.04, dist(a0, a1) + 0.05], 1, null, qmul(q, lookRotation(sub(a1, a0))), { solid: false });
        a0 = a1;
      }
      this.kit.flat('Orc throne brazier', 210, 2, add(c, qrot(q, [s * 1.75, 0.06, -0.4])));
    }
    if (this.Plan.Scenario !== 'OrcHold') this.kit.flat('Orc throne skull', 206, 29, add(c, qrot(q, [-0.95, 0.3, -0.55])));   // no skulls in the longhouse strongholds
    this.kit.flat('Orc throne bones', 206, 8, add(c, qrot(q, [1.0, 0.3, -0.6])));
    this.OrcThronePost = add(c, qrot(q, [0, 0.06, -1.75])); this.OrcThroneYaw = 180 + yaw;
    this.hooks.spots.push({ name: 'orc-throne-post', kind: 'leader', at: this.OrcThronePost, yaw: this.OrcThroneYaw });
  },

  // --- palisade ------------------------------------------------------------------------------------------------------
  orcPalisade() {
    const P = this.Plan, S = this.S;
    const wall = (x, z) => x >= 0 && z >= 0 && x < P.Width && z < P.Depth && P.Cells[z * P.Width + x] >= 10 && P.Cells[z * P.Width + x] <= 13;
    const gates = P.Buildings.filter((b) => b.Kind >= 40 && b.Kind <= 43);
    const within = (p, g, m) => { const c = buildingCentre(this, g); return Math.abs(p[0] - c[0]) < (g.Width * S) / 2 + m && Math.abs(p[2] - c[2]) < (g.Depth * S) / 2 + m; };
    const done = new Set(), rng = netRandom(this.LocationId * 11 + 1);
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) {
      if (!wall(x, z) || done.has(z * P.Width + x)) continue;
      const alongX = wall(x + 1, z) || !wall(x, z + 1), run = [];
      for (let cx = x, cz = z; wall(cx, cz) && !done.has(cz * P.Width + cx); alongX ? cx++ : cz++) { run.push([cx, cz]); done.add(cz * P.Width + cx); }
      // The line runs along the cells' middle; split where the longhouse or a gate stands in the way.
      const dir = alongX ? RIGHT : FORWARD, last = run[run.length - 1];
      const a = sub(this.cell(run[0][0] + 0.5, 0, run[0][1] + 0.5), scl(dir, S / 2)), b = add(this.cell(last[0] + 0.5, 0, last[1] + 0.5), scl(dir, S / 2));
      const mid0 = scl(add(a, b), 0.5), inside = alongX ? [0, 0, -(Math.sign(mid0[2]) || 1)] : [-(Math.sign(mid0[0]) || 1), 0, 0];
      let piece = [];
      for (let t = 0.32; t < dist(a, b); t += 0.64) {
        const p = add(a, scl(dir, t));
        // No gaps: the stakes run on through the plan's towers; only the gate breaks them, and the walk stops short of
        // the longhouse (which never reaches the line, orcPlan).
        const gate = gates.some((g) => within(p, g, 0.2)), house = this.inLonghouse(add(p, scl(inside, 2.4)), 0.6);
        if (!gate && !house) { piece.push(p); continue; }
        if (piece.length) { this.orcPalisadeStretch(piece, dir, inside, rng); piece = []; }
        if (!gate) this.orcTrunk(p, rng);
      }
      if (piece.length) this.orcPalisadeStretch(piece, dir, inside, rng);
    }
    // The plan's tower spots are not wall cells: run the stakes through each one, from every wall cell beside it to its
    // centre (straight through a side tower, an L round a corner one), with a walk platform on the inner side.
    for (const t of P.Buildings.filter((q) => q.Kind >= 30 && q.Kind <= 34)) {
      const tc = buildingCentre(this, t), joins = [];
      for (let x = t.X - 1; x <= t.X + t.Width; x++) for (let z = t.Z - 1; z <= t.Z + t.Depth; z++) {
        const edgeX = x === t.X - 1 || x === t.X + t.Width, edgeZ = z === t.Z - 1 || z === t.Z + t.Depth;
        if (edgeX === edgeZ || !wall(x, z)) continue;   // side neighbours only, not diagonal
        joins.push(this.cell(x + 0.5, 0, z + 0.5));
      }
      for (const j of joins) {
        let d = [tc[0] - j[0], 0, tc[2] - j[2]];
        const l = len(d);
        if (l < 0.5) continue;
        d = scl(d, 1 / l);
        let inward = [d[2], 0, -d[0]];
        if (inward[0] * -tc[0] + inward[2] * -tc[2] < 0) inward = scl(inward, -1);
        const line = [];
        for (let u = 0.32; u < l + 0.33; u += 0.64) line.push(add(j, scl(d, u)));
        this.orcPalisadeStretch(line, d, inward, rng);
      }
    }
    // Stairs up from the yard: two, on the longest walks, where the yard is open.
    let stairs = 0;
    for (const deck of [...this.orcWalkwayBoxes].sort((p, q) => q.s[2] - p.s[2])) {
      if (stairs >= 2) break;
      let dir = qrot(deck.q, FORWARD);
      if (Math.abs(dir[0]) > 0.05 && Math.abs(dir[2]) > 0.05) continue;   // straight runs only
      const alongX = Math.abs(dir[0]) > 0.5, c = [deck.c[0], 0, deck.c[2]];
      const inside = alongX ? [0, 0, -(Math.sign(c[2]) || 1)] : [-(Math.sign(c[0]) || 1), 0, 0];
      dir = alongX ? RIGHT : FORWARD;
      for (const shift of [2.2, -2.2, 5, -5]) {
        const edge = add(add(c, scl(inside, 1.1)), scl(dir, shift)), top = add(edge, [0, ORC_WALK_HEIGHT, 0]), foot = add(edge, scl(inside, 4.6));
        if (!clear(this, add(add(scl(add(edge, foot), 0.5), scl(inside, 0.3)), [0, 1.4, 0]), alongX ? [1.6, 2.4, 4.0] : [4.0, 2.4, 1.6])) continue;
        this.Stairs('Orc palisade stair', foot, top, 1.4, 2, 2);
        stairs++;
        break;
      }
    }
  },

  orcTrunk(p, rng) {
    const h = ORC_TRUNK_HEIGHT + (rng.NextDouble() - 0.5) * 0.5, r = 0.3 + rng.NextDouble() * 0.05;
    this.orcLogPost('Orc palisade trunk', p, r, h, ORC_LOG, false);
    this.kit.prism('Orc palisade tip', [p[0], 0, p[2]], r, 7, 0, h, h + 0.6, ORC_PALE, false, 0, 0.04).solid = false;
    this.OrcTrunks++;
  },

  orcPalisadeStretch(points, dir, inside, rng) {
    for (const p of points) this.orcTrunk(p, rng);
    const a = sub(points[0], scl(dir, 0.32)), b = add(points[points.length - 1], scl(dir, 0.32)), mid = scl(add(a, b), 0.5), length = dist(a, b);
    const turn = lookRotation(dir);   // lines may run at an angle (through a tower spot)
    this.Box('Orc palisade collision', add(mid, [0, ORC_TRUNK_HEIGHT / 2, 0]), [0.62, ORC_TRUNK_HEIGHT, length], 2, null, turn).seen = false;   // one solid face for the stakes
    if (length < 1.9) return;
    // The walk: 2.2 m of planks behind the stakes, on a beam and posts.
    const deckMid = add(add(mid, scl(inside, 0.31 + 1.1)), [0, ORC_WALK_HEIGHT - 0.09, 0]);
    this.orcWalkwayBoxes.push(this.orcPiece('Orc palisade walkway', deckMid, [2.2, 0.18, length], ORC_LOG, turn));
    this.orcPiece('Orc palisade walk beam', sub(add(deckMid, scl(inside, 0.95)), [0, 0.25, 0]), [0.3, 0.3, length], ORC_LOG, turn, false);
    const bays = Math.max(1, Math.round((length - 0.6) / 2.4));
    for (let i = 0; i <= bays; i++) this.orcLogPost('Orc palisade walk post', add(add(a, scl(dir, 0.3 + ((length - 0.6) * i) / bays)), scl(inside, 0.31 + 2.0)), 0.17, ORC_WALK_HEIGHT - 0.4, ORC_LOG, true);
    this.OrcWalkways++;
  },

  // --- gate ----------------------------------------------------------------------------------------------------------
  orcGate(b, main) {
    const p = buildingCentre(this, b), yaw = b.Yaw ?? 0, rotation = yawQ(yaw), R = (v) => qrot(rotation, v);
    const rng = netRandom(b.X * 13 + b.Z), gap = 2.2;   // half the way through
    for (const s of [-1, 1]) {
      const tc = add(p, R([s * (gap + 1.3), 0, 0]));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.orcLogPost('Orc gate tower post', add(tc, R([sx * 1.05, 0, sz * 1.05])), 0.28, 5.8, ORC_LOG, true);
      this.orcPiece('Orc gate tower deck', add(tc, [0, 4.0, 0]), [2.6, 0.18, 2.6], ORC_LOG, rotation);
      for (let u = -1.1; u <= 1.11; u += 0.55) this.orcLogPost('Orc gate tower parapet', add(tc, R([u, 4.09, -1.2])), 0.14, 1.1, ORC_LOG, false);   // log parapet on the outer face
      this.kit.cone('Orc gate tower roof', tc, 2.1, 4, 45 + yaw, 5.8, 7.3, ORC_HIDE);
      for (let u = -1.2; u <= 1.21; u += 0.6) this.orcTrunk(add(tc, R([u, 0, -1.4])), rng);
    }
    // The walk bridges the way in, high enough to pass under.
    this.orcPiece('Orc gate bridge', add(p, [0, ORC_WALK_HEIGHT + 0.6, 0]), [gap * 2 + 0.6, 0.2, 2.2], ORC_LOG, rotation);
    for (const s of [-1, 1]) this.orcPiece('Orc gate bridge beam', add(p, R([0, ORC_WALK_HEIGHT + 0.35, s * 1.0])), [gap * 2 + 0.8, 0.3, 0.3], ORC_LOG, rotation, false);
    if (!main) return;
    this.Arrival = add(p, R(scl(BACK, (b.Depth * this.S) / 2 + 5))); this.Courtyard = add(p, R(scl(FORWARD, (b.Depth * this.S) / 2 + 3)));
    this.ArrivalYaw = yaw; this.TravelArrival = this.Arrival;
  },

  // --- court (fortBatch200.js buildBatch200, before the yard) --------------------------------------------------------
  orcCourt(rng) {
    this.orcMaterials();
    // A great bonfire midway between the gate and the longhouse door.
    let fire = [lerp(this.Courtyard[0], this.LonghouseCentre[0], 0.55), 0, lerp(this.Courtyard[2], this.LonghouseCentre[2], 0.55)];
    const back = norm(sub(this.LonghouseCentre, this.Courtyard));
    for (let k = 0; k < 8 && !clear(this, add(fire, [0, 1.4, 0]), [5, 2.6, 5]); k++) fire = sub(fire, scl(back, 1.2));
    this.OrcBonfire = { at: fire };
    this.kit.prism('Orc bonfire stones', fire, 2.0, 14, 0, 0, 0.45, ORC_STONE, false, 1.5);
    for (let k = 0; k < 9; k++) {   // logs leaning together, a teepee 3 m high
      const a = k * 40 + rng.Next(12), foot = FortKit.around(fire, 1.35, a, 0.1), top = add(add(fire, [0, 2.9, 0]), scl(sub(foot, fire), 0.08));
      this.orcPiece('Orc bonfire log', scl(add(foot, top), 0.5), [0.26, 0.26, dist(foot, top) + 0.2], ORC_LOG, lookRotation(sub(top, foot)), false);
    }
    for (const o of [[0, 0, 0], [0.6, 0, 0.3], [-0.5, 0, -0.4]]) this.kit.flat('Orc bonfire flames', 210, 2, add(add(fire, o), [0, 0.1, 0])).scale = 1.9;
    this.hooks.spots.push({ name: 'Orc bonfire light', kind: 'light', at: add(fire, [0, 2, 0]), range: 16, intensity: 1.6, color: [1, 0.6, 0.3] });
    // A timber guard tower in the court, near the gate: a ladder up, an orc lookout on top.
    const at = courtSpot(this, rng, [4.6, 7.5, 4.6], 6, (q) => dist(q, this.Courtyard) < 16 && !this.inLonghouse(q, 3) && dist(q, fire) > 6);
    if (!at) return;
    this.OrcGuardTower = { at };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.orcLogPost('Orc guard tower post', add(at, [sx * 1.5, 0, sz * 1.5]), 0.26, 7.4, ORC_LOG, true);
    this.orcPiece('Orc guard tower deck', add(at, [0, 5.4, 0]), [3.6, 0.2, 3.6], ORC_LOG);
    const toward = [this.Courtyard[0] - at[0], 0, this.Courtyard[2] - at[2]];
    const face = Math.abs(toward[0]) > Math.abs(toward[2]) ? [Math.sign(toward[0]) || 1, 0, 0] : [0, 0, Math.sign(toward[2]) || 1];
    for (const side of [LEFT, RIGHT, FORWARD, BACK]) {
      // The rail over the ladder head was in the way at the top: that face gets a 1.2 m gap.
      const along = [Math.abs(side[2]), 0, Math.abs(side[0])], isFace = side[0] === face[0] && side[2] === face[2];
      for (const span of isFace ? [[-1.7, -0.6], [0.6, 1.7]] : [[-1.7, 1.7]]) {
        this.orcPiece('Orc guard tower rail', add(add(add(at, scl(side, 1.7)), scl(along, (span[0] + span[1]) / 2)), [0, 6.4, 0]), add([0.16, 0.16, 0.16], scl(along, span[1] - span[0] - 0.16)), ORC_LOG, QI, false);
      }
    }
    for (const s of [-1, 1]) this.orcPiece('Orc guard tower brace', add(at, [s * 1.5, 2.8, 0]), [0.14, 0.14, 4.6], ORC_LOG, euler(52, 0, 0), false);
    this.kit.cone('Orc guard tower roof', at, 2.6, 4, 45, 7.4, 9.0, ORC_HIDE);
    this.hooks.ladders.push({ name: 'orc-guard-tower-ladder', at: add(at, scl(face, 1.85)), height: 5.5, yaw: Math.atan2(face[0], face[2]) * R2D });
    const lookout = sub(add(at, [0, 5.55, 0]), scl(face, 0.6));
    (this.OrcLookoutSpots ??= []).push(lookout);
    this.hooks.spots.push({ name: 'orc-lookout', kind: 'person', at: lookout });
  },
};

