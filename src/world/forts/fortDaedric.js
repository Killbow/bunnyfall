// BUNNYFALL: Forts of Daggerfall, the port of FortDaedric.cs (Daedric ruins: low patterned walls on dark plinths,
// pillars, stepped spires with blade fins, ribbed dome cages, pillar rings, crescent gates and the stepped shrine over
// the way down; the court's arches, broken pillars and gibbets). Mixed into FortLevel (fortLevel.js). The C#'s red
// tints are gone (classic textures as they are). Dungeon Systems pictures (the Oblivion banner, the hanging corpses),
// the shrine's dungeon door and its boards' barricade are hooks (this.hooks) for later phases.
import { FortKit, QI, add, sub, scl, norm, qmul, qrot, qinv, yawQ, euler, angleAxis, lookRotation, FORWARD, RIGHT, BACK } from './fortKit.js';
import { DAEDRIC_BLOCKS, DAEDRIC_SWIRL, DAEDRIC_DARK, DAEDRIC_PAVE, DAEDRIC_FACE, DAEDRIC_LAVA } from './fortSurfaces.js';
import { netRandom, curve, courtSpot, keepBuilding, buildingCentre, addPhantom } from './fortPlacing.js';

export const SHRINE_TOP = 3.2;
/** Height over width of Dungeon Systems' undead_banner pictures (not bundled; the C# read it from the picture). */
const UNDEAD_BANNER_ASPECT = 2;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const R2D = 180 / Math.PI;

export const daedricParts = {
  /** People, chests and dressing of the blueprint's walls and keep floors come down to where a ruin has room for them. */
  daedricPlan() {
    const P = this.Plan, S = this.S, keep = keepBuilding(this), kc = buildingCentre(this, keep);
    const inKeep = (p) => Math.abs(p[0] - kc[0]) < (keep.Width * S) / 2 && Math.abs(p[2] - kc[2]) < (keep.Depth * S) / 2;
    const settle = (p0) => {
      if (inKeep(p0)) { const q = add(kc, scl([p0[0] - kc[0], 0 - kc[1], p0[2] - kc[2]], 0.3)); q[1] = SHRINE_TOP + 0.1; return q; }   // on the shrine
      let p = [p0[0], 0.1, p0[2]];
      let x = Math.floor((p[0] + this.HalfX) / S), z = Math.floor((p[2] + this.HalfZ) / S);
      for (let i = 0; i < 4 && x >= 0 && z >= 0 && x < P.Width && z < P.Depth && P.Cells[z * P.Width + x] !== 0; i++) {
        p = add(p, scl(norm(scl(p, -1)), S));
        x = Math.floor((p[0] + this.HalfX) / S); z = Math.floor((p[2] + this.HalfZ) / S);
      }
      return p;
    };
    for (const e of P.Enemies ?? []) if (e.Position[1] > 0.5 || inKeep(e.Position)) e.Position = settle(e.Position);
    for (const c of P.Chests ?? []) if (c.Position[1] > 0.5 || inKeep(c.Position)) c.Position = settle(c.Position);
    if (P.Decorations) P.Decorations = P.Decorations.filter((d) => d.Position[1] < 0.5 && !inKeep(d.Position) && !d.BannerMaterial);
    P.Smithies = null;   // no forge in a ruin
    P.Paths = [];   // no paved paths in a ruin
  },

  daedricStructures() {
    const P = this.Plan, rng = netRandom(this.LocationId * 7 + 3);
    this.DaedricTowers = 0; this.DaedricWallStretches = 0;
    this.daedricWalls(rng);
    const towers = P.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 34), first = rng.Next(3);
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i], c = buildingCentre(this, t), r = (Math.min(t.Width, t.Depth) * this.S) / 2;
      switch ((first + i) % 3) { case 0: this.daedricSpire(c, r, 1); break; case 1: this.daedricDome(c, r, 0); break; default: this.daedricPillarRing(c, r, rng); break; }
      this.DaedricTowers++;
    }
    for (const b of P.Buildings.filter((q) => q.Kind >= 40 && q.Kind <= 43)) this.daedricGate(b, b.Step === P.MainGateStep);
    this.daedricShrine(keepBuilding(this));
  },

  dBox(name, c, size, kind, rotation = QI, solid = true) { return this.Box(name, c, size, kind, null, rotation, { solid }); },

  // --- walls ---------------------------------------------------------------------------------------------------------
  daedricWalls(rng) {
    const P = this.Plan;
    const wall = (x, z) => x >= 0 && z >= 0 && x < P.Width && z < P.Depth && P.Cells[z * P.Width + x] >= 10 && P.Cells[z * P.Width + x] <= 13;
    const done = new Set();
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) {
      if (!wall(x, z) || done.has(z * P.Width + x)) continue;
      const alongX = wall(x + 1, z) || !wall(x, z + 1), run = [];
      for (let cx = x, cz = z; wall(cx, cz) && !done.has(cz * P.Width + cx); alongX ? cx++ : cz++) { run.push([cx, cz]); done.add(cz * P.Width + cx); }
      for (let i = 0; i < run.length;) {
        let n = Math.min(run.length - i, 3 + rng.Next(3));
        if (run.length - i - n < 2) n = run.length - i;
        const a = this.cell(run[i][0] + 0.5, 0, run[i][1] + 0.5), b = this.cell(run[i + n - 1][0] + 0.5, 0, run[i + n - 1][1] + 0.5);
        this.daedricWallStretch(scl(add(a, b), 0.5), n * this.S, alongX, rng.NextDouble(), rng, i === 0, i + n >= run.length);
        i += n;
      }
    }
  },

  daedricWallStretch(mid, length, alongX, state, rng, startPillar, endPillar) {
    const span = (l, ht, w) => (alongX ? [l, ht, w] : [w, ht, l]), dir = alongX ? RIGHT : FORWARD, across = alongX ? FORWARD : RIGHT;
    this.DaedricWallStretches++;
    if (state < 0.15) {   // broken away: a low plinth and tumbled blocks
      this.dBox('Daedric wall plinth', add(mid, [0, 0.2, 0]), span(length, 0.4, 1.4), DAEDRIC_DARK);
      for (let k = 0; k < 3; k++) {
        const at = add(add(add(mid, scl(dir, (rng.NextDouble() - 0.5) * length)), scl(across, (rng.NextDouble() - 0.5) * 2.4)), [0, 0.3, 0]);
        const ex = rng.Next(-15, 15), ey = rng.Next(360), ez = rng.Next(-12, 12);
        this.dBox('Daedric wall rubble', at, [0.9, 0.6, 0.7], DAEDRIC_BLOCKS, euler(ex, ey, ez));
      }
      return;
    }
    const crumbled = state < 0.4, h = crumbled ? 1.3 + rng.NextDouble() * 0.6 : 2.6;
    this.dBox('Daedric wall plinth', add(mid, [0, 0.225, 0]), span(length, 0.45, 1.5), DAEDRIC_DARK);
    this.dBox('Daedric wall', add(mid, [0, 0.45 + h / 2, 0]), span(length, h, 1.0), DAEDRIC_BLOCKS);
    if (h > 1.6) this.dBox('Daedric wall panel', add(mid, [0, 0.45 + h / 2 - 0.05, 0]), span(length - 0.7, h - 0.9, 1.06), DAEDRIC_SWIRL, QI, false);
    if (!crumbled) this.dBox('Daedric wall coping', add(mid, [0, 0.45 + h + 0.11, 0]), span(length + 0.05, 0.22, 1.22), DAEDRIC_DARK);
    else {
      const at = add(add(mid, scl(across, (rng.Next(2) * 2 - 1) * 1.3)), [0, 0.28, 0]);
      this.dBox('Daedric wall rubble', at, [0.8, 0.55, 0.7], DAEDRIC_BLOCKS, euler(8, rng.Next(360), -10));
    }
    for (const s of [-0.5, 0.5]) {
      if ((s < 0 && !startPillar) || (s > 0 && !endPillar && rng.Next(3) > 0)) continue;
      const p = add(mid, scl(dir, s * length)), ph = 4.0 + rng.NextDouble() * 0.8;
      this.dBox('Daedric wall pillar', add(p, [0, ph / 2, 0]), [1.3, ph, 1.3], DAEDRIC_BLOCKS);
      this.dBox('Daedric pillar capital', add(p, [0, ph + 0.15, 0]), [1.6, 0.3, 1.6], DAEDRIC_DARK);
      this.kit.prism('Daedric pillar spike', p, 0.55, 4, 45, ph + 0.3, ph + 1.3, DAEDRIC_SWIRL, true, 0, 0.04);
    }
  },

  // --- towers --------------------------------------------------------------------------------------------------------
  /** Stepped spire: tapered square core, a ledge, a crown of standing slabs and four curling blade fins. */
  daedricSpire(c, r, scale, y0 = 0) {
    const kit = this.kit;
    kit.prism('Daedric spire plinth', c, r * 0.92, 8, 22.5, y0, y0 + 0.6 * scale, DAEDRIC_DARK, true);
    const core = r * 0.58, top = y0 + 8 * scale;
    kit.prism('Daedric spire core', c, core, 4, 45, y0 + 0.6 * scale, top, DAEDRIC_BLOCKS, true, 0, core * 0.82);
    kit.prism('Daedric spire band', c, core * 1.04, 4, 45, y0 + 3.2 * scale, y0 + 5.6 * scale, DAEDRIC_SWIRL, false, core * 0.8, core * 0.92);   // inner: closed below and above
    kit.prism('Daedric spire ledge', c, core * 1.35, 4, 45, top, top + 0.5 * scale, DAEDRIC_DARK, true, core * 0.6);   // not see-through from below
    const baseY = top + 0.5 * scale;
    this.dBox('Daedric spire crown', add(c, [0, baseY + 3.2 * scale, 0]), scl([1.1, 6.4, 1.1], scale), DAEDRIC_BLOCKS);
    kit.prism('Daedric spire point', c, 0.8 * scale, 4, 45, baseY + 6.4 * scale, baseY + 7.8 * scale, DAEDRIC_SWIRL, true, 0, 0.04);
    for (let k = 0; k < 4; k++) {
      const turn = yawQ(45 + k * 90), hgt = (3.6 + (k % 2) * 1.4) * scale, fwd = qrot(turn, FORWARD);
      const slab = add(add(c, scl(fwd, 0.85 * scale)), [0, baseY + hgt / 2, 0]);
      this.dBox('Daedric spire slab', slab, scl([0.8, hgt, 0.5], scale), DAEDRIC_SWIRL, qmul(turn, euler(-5, 0, 0)));
      // A blade fin from each ledge corner, sweeping out and curling up.
      const corner = add(add(c, scl(fwd, core * 1.3)), [0, baseY, 0]), tangent = qrot(turn, RIGHT);
      curve(this, 'Daedric spire fin', corner, scl(add(scl(fwd, 0.55), [0, 0.75, 0]), scale), angleAxis(-13, tangent), 6, 0.34 * scale, 0.045 * scale, DAEDRIC_SWIRL);
    }
    if (y0 === 0) {   // claws rising from the plinth and hugging the core
      for (let k = 0; k < 4; k++) {
        const turn = yawQ(k * 90), outward = qrot(turn, FORWARD), tangent = qrot(turn, RIGHT);
        curve(this, 'Daedric spire claw', add(add(c, scl(outward, core + 0.55)), [0, 0.6, 0]), scl(add([0, 0.8, 0], scl(outward, 0.18)), scale), angleAxis(9, tangent), 5, 0.4 * scale, 0.06 * scale, DAEDRIC_SWIRL);
      }
    }
  },

  /** Ribbed dome cage: a ring of flared legs, a ring beam, ribs arching to a crown. */
  daedricDome(c, r, y0) {
    const ring = r * 0.75;
    this.kit.prism('Daedric dome plinth', c, r * 0.95, 10, 0, y0, y0 + 0.5, DAEDRIC_DARK, true);
    for (let k = 0; k < 6; k++) {
      const at = FortKit.around(c, ring, k * 60, 0), outward = norm(sub(at, c)), face = lookRotation(outward);
      this.dBox('Daedric dome leg', add(at, [0, y0 + 0.5 + 1.8, 0]), [0.8, 3.6, 0.9], DAEDRIC_BLOCKS, qmul(face, euler(-5, 0, 0)));
      this.dBox('Daedric dome foot', add(add(at, scl(outward, 0.1)), [0, y0 + 0.8, 0]), [1.1, 0.6, 1.25], DAEDRIC_DARK, face);
    }
    const beam = y0 + 0.5 + 3.6;
    this.kit.prism('Daedric dome ring', c, ring + 0.6, 12, 15, beam - 0.2, beam + 0.4, DAEDRIC_SWIRL, false, ring - 0.55);
    for (let k = 0; k < 4; k++) {
      const foot = FortKit.around(c, ring, 22.5 + k * 90, beam + 0.4), inward = norm([c[0] - foot[0], 0, c[2] - foot[2]]);
      const tangent = [inward[2], 0, -inward[0]];   // Vector3.Cross(up, inward)
      curve(this, 'Daedric dome rib', foot, add([0, 0.95, 0], scl(inward, 0.12)), angleAxis(12.5, tangent), 7, 0.5, 0.02, DAEDRIC_BLOCKS);   // curling in over the dome
    }
  },

  /** A ring of pillars under a lintel ring, two of them broken short, a fallen drum beside, crescent horns on the ring. */
  daedricPillarRing(c, r, rng) {
    const ring = r * 0.75, h = 5.0;
    this.kit.prism('Daedric ring plinth', c, r * 0.95, 10, 0, 0, 0.5, DAEDRIC_DARK, true);
    const broken = rng.Next(8);
    for (let k = 0; k < 8; k++) {
      const shortOne = k === broken || k === (broken + 3) % 8;
      this.kit.prism('Daedric ring column', FortKit.around(c, ring, k * 45, 0), 0.42, 8, 0, 0.5, shortOne ? 2.2 : 0.5 + h, DAEDRIC_BLOCKS, true, 0, 0.36);
    }
    this.kit.prism('Daedric ring lintel', c, ring + 0.55, 16, 0, 0.5 + h, 0.5 + h + 0.6, DAEDRIC_SWIRL, false, ring - 0.5);
    for (const s of [-1, 1]) curve(this, 'Daedric ring horn', add(c, [s * ring, 0.5 + h + 0.6, 0]), [s * 0.2, 0.8, 0], euler(0, 0, s * 15), 6, 0.45, 0.06, DAEDRIC_SWIRL);
    const at = FortKit.around(c, r + 1.6, rng.Next(360), 0.4);
    this.dBox('Daedric fallen column', at, [0.8, 0.8, 2.6], DAEDRIC_BLOCKS, euler(0, rng.Next(180), 90));
  },

  // --- gate ----------------------------------------------------------------------------------------------------------
  daedricGate(b, main) {
    const p = buildingCentre(this, b), yaw = b.Yaw ?? 0, rotation = yawQ(yaw), R = (v) => qrot(rotation, v);
    for (const s of [-1, 1]) {
      const pier = add(p, R([s * 2.6, 0, 0]));
      this.dBox('Daedric gate pier plinth', add(pier, [0, 0.25, 0]), [2.2, 0.5, 2.6], DAEDRIC_DARK, rotation);
      this.dBox('Daedric gate pier', add(pier, [0, 0.5 + 2.3, 0]), [1.6, 4.6, 2.0], DAEDRIC_BLOCKS, rotation);
      this.dBox('Daedric gate pier panel', add(pier, [0, 2.5, 0]), [1.66, 3.0, 2.06], DAEDRIC_SWIRL, rotation, false);
      this.dBox('Daedric gate pier capital', add(pier, [0, 5.1 + 0.15, 0]), [2.0, 0.3, 2.4], DAEDRIC_DARK, rotation);
      // The crescent: up from the pier's inner edge, curling over the way in; the two tips never meet (about 1 m apart).
      curve(this, 'Daedric gate crescent', add(pier, R([-s * 0.55, 5.3, 0])), R([s * 0.05, 0.85, 0]), qmul(qmul(rotation, euler(0, 0, s * 22)), qinv(rotation)), 4, 0.6, 0.07, DAEDRIC_SWIRL);
      if (!main) continue;
      this.plaque('Daedric gate face', add(pier, R([0, 4.15, -1.04])), R(BACK), 0.95, 1.1, DAEDRIC_FACE);
      this.hooks.spots.push({ name: 'daedric_banner', kind: 'banner', art: 'daedric_banner', at: add(pier, R([0, 3.55, -1.06])), facing: R(BACK), width: 1.15 });
      const bowl = add(p, R([s * 4.3, 0, -2.4]));
      this.kit.prism('Daedric brazier', bowl, 0.45, 8, 0, 0, 0.9, DAEDRIC_DARK, false, 0, 0.6);
      this.kit.disc('Daedric brazier coals', bowl, 0.58, 8, 0, 0.88, DAEDRIC_LAVA, true);
      this.kit.flat('Daedric brazier fire', 210, 2, add(bowl, [0, 0.9, 0]));
    }
    if (!main) return;
    this.Arrival = add(p, R(scl(BACK, (b.Depth * this.S) / 2 + 5))); this.Courtyard = add(p, R(scl(FORWARD, (b.Depth * this.S) / 2 + 3)));
    this.ArrivalYaw = yaw; this.TravelArrival = this.Arrival;
  },

  /** A flat picture (a carved face) on a wall face: Unity's quad showing the whole texture once, facing `facing`. */
  plaque(name, at, facing, w, h, kind) {
    const rot = lookRotation(scl(facing, -1)), v = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, y]) => add(at, qrot(rot, [x * w, y * h, 0])));
    return this.kit.meshOf(name, v, [[0, 0], [1, 0], [0, 1], [1, 1]], [0, 3, 1, 3, 0, 2], kind, false);
  },

  // --- shrine (the keep) -----------------------------------------------------------------------------------------------
  daedricShrine(keep) {
    const c = buildingCentre(this, keep), w = keep.Width * this.S, d = keep.Depth * this.S;
    const toGate = [this.Courtyard[0] - c[0], 0, this.Courtyard[2] - c[2]];   // the front faces the main gate's way in
    const f = Math.abs(toGate[0]) > Math.abs(toGate[2]) ? [Math.sign(toGate[0]) || 1, 0, 0] : [0, 0, Math.sign(toGate[2]) || 1];
    const side = [f[2], 0, -f[0]], face = lookRotation(f);
    const s1 = Math.min(w, d) - 0.6, s2 = s1 - 4, s3 = s2 - 3.6;
    this.dBox('Daedric shrine base', add(c, [0, 0.6, 0]), [s1, 1.2, s1], DAEDRIC_DARK);
    this.dBox('Daedric shrine tier', add(c, [0, 1.8, 0]), [s2, 1.2, s2], DAEDRIC_BLOCKS);
    this.dBox('Daedric shrine band', add(c, [0, 1.8, 0]), [s2 + 0.06, 0.5, s2 + 0.06], DAEDRIC_SWIRL, QI, false);
    this.dBox('Daedric shrine top', add(c, [0, 2.8, 0]), [s3, 0.8, s3], DAEDRIC_DARK);
    this.dBox('Daedric shrine paving', add(c, [0, SHRINE_TOP + 0.02, 0]), [s3 - 0.3, 0.04, s3 - 0.3], DAEDRIC_PAVE);
    // The stair up the front, cheek walls either side.
    const top = add(add(c, scl(f, s3 / 2 - 0.2)), [0, SHRINE_TOP, 0]), foot = add(c, scl(f, s1 / 2 + 3.4));
    this.Stairs('Daedric shrine stair', foot, top, 3.0, DAEDRIC_BLOCKS, DAEDRIC_DARK);
    const run = Math.hypot(foot[0] - top[0], foot[2] - top[2]), pitch = Math.atan2(SHRINE_TOP, run) * R2D;
    for (const s of [-1, 1]) {
      this.dBox('Daedric stair cheek', add(add(scl(add(foot, top), 0.5), scl(side, s * 1.85)), [0, 0.35, 0]), [0.7, 0.7, Math.sqrt(run * run + SHRINE_TOP * SHRINE_TOP) + 0.3], DAEDRIC_SWIRL, qmul(face, euler(-pitch, 0, 0)));
    }
    this.KeepFoot = foot; this.KeepTop = sub(top, scl(f, 1.2));
    // On top: a dome cage over the altar; two small spires behind on the base tier.
    const altar = sub(c, scl(f, 0.4));
    this.daedricDome(altar, Math.min(3.3, s3 / 2 - 0.4), SHRINE_TOP);
    this.dBox('Daedric altar', add(altar, [0, SHRINE_TOP + 0.5 + 0.45, 0]), [1.6, 0.9, 0.9], DAEDRIC_DARK, face);
    this.kit.prism('Daedric altar gem', altar, 0.18, 6, 0, SHRINE_TOP + 1.4, SHRINE_TOP + 1.75, DAEDRIC_LAVA, true, 0, 0.02);
    for (const s of [-1, 1]) this.daedricSpire(add(sub(c, scl(f, s1 / 2 - 1.6)), scl(side, s * (s1 / 2 - 1.6))), 1.5, 0.5, 1.2);
    // The way down: a dark doorway in the base beside the stair.
    const door = add(add(c, scl(f, s1 / 2)), scl(side, s1 / 4 + 0.6)), root = { pos: door, rot: lookRotation(scl(f, -1)) };
    this.EntranceStructure = root; this.EntranceStyle = 'Daedric';
    for (const s of [-1, 1]) this.Box('Daedric door jamb', [s * 0.95, 1.05, -0.15], [0.45, 2.1, 0.5], DAEDRIC_BLOCKS, root);
    this.Box('Daedric door lintel', [0, 2.25, -0.15], [2.4, 0.4, 0.55], DAEDRIC_DARK, root);
    this.Box('Daedric door dark', [0, 0.95, 0.02], [1.45, 1.9, 0.04], 6, root, null, { solid: false });
    this.CellarDoor = this.Box('Daedric shrine iron door', [0, 0.95, -0.05], [1.4, 1.85, 0.06], 4, root);
    this.hooks.doors.push({ name: 'daedric-shrine-door', kind: 'dungeon-entrance', at: root.pos, rot: root.rot, centre: [0, 0.95, -0.05], size: [1.5, 1.9, 0.6] });
    if (this.Plan.Sealed) this.daedricBoards(root, [0, 0.95, -0.12], [1.9, 1.8, 0.2]);
  },

  /** FortEntrances.cs Boards (upright): planks nailed across the way down; the barricade itself is a hook. */
  daedricBoards(root, centre, cover) {
    const boards = { pos: add(root.pos, qrot(root.rot, centre)), rot: root.rot }, n = 5, o = { solid: false, moving: 'cellar-boards' };
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / n;
      this.Box('Nailed board', [0, u * cover[1], 0], [cover[0] * 1.02, cover[1] / n - 0.05, 0.06], 2, boards, euler(0, 0, (i % 2) * 6 - 3), o);
    }
    this.Box('Nailed board beam', [0, 0, -0.05], [cover[0] * 1.25, 0.18, 0.12], 2, boards, euler(0, 0, 32), o);
    this.hooks.barricades.push({ name: 'cellar-boards', at: boards.pos, rot: boards.rot, size: cover });
  },

  // --- the court (fortBatch200.js buildBatch200) ---------------------------------------------------------------------------
  daedricCourt(rng) {
    const P = this.Plan, S = this.S;
    this.DaedricCorpses ??= 0;
    for (let k = 0; k < 2; k++) {
      const at = courtSpot(this, rng, [5.6, 6.5, 2.0], 6);
      if (!at) continue;
      const turn = yawQ(rng.Next(180));
      for (const s of [-1, 1]) {
        this.dBox('Daedric arch foot', add(at, qrot(turn, [s * 2.1, 0.6, 0])), [0.9, 1.2, 0.9], DAEDRIC_DARK, turn);
        curve(this, 'Daedric crescent horn', add(at, qrot(turn, [s * 2.1, 1.2, 0])), qrot(turn, [s * 0.05, 1.0, 0]), qmul(qmul(turn, euler(0, 0, s * 20)), qinv(turn)), 4, 0.6, 0.09, DAEDRIC_SWIRL);   // tips about 0.8 m apart
      }
    }
    for (let k = 0; k < 6; k++) {
      const at = courtSpot(this, rng, [1.4, 3.5, 1.4], 5);
      if (!at) continue;
      const h = 1.2 + rng.NextDouble() * 3.0;
      this.kit.prism('Daedric broken pillar', at, 0.55, 8, rng.Next(45), 0, h, DAEDRIC_BLOCKS, true, 0, 0.45);
      if (rng.Next(2) === 0) this.dBox('Daedric pillar drum', add(at, [1.4, 0.35, 0.4]), [0.9, 0.7, 0.9], DAEDRIC_BLOCKS, euler(0, rng.Next(90), 88));
    }
    // Hanging corpses: on gibbet posts in the court (clear of the walls, turning to face the onlooker), and pinned on
    // the walls' inner faces. The pictures are Dungeon Systems' undead_banner art: hooks.spots entries.
    const clearOfWalls = (q) => {
      for (let i = 0; i < P.Cells.length; i++) {
        const kk = P.Cells[i];
        if (!((kk >= 10 && kk <= 13) || (kk >= 30 && kk <= 43))) continue;
        if (dist(this.cell((i % P.Width) + 0.5, 0, Math.floor(i / P.Width) + 0.5), q) < 3.5 + S / 2) return false;
      }
      return true;
    };
    for (let k = 0; k < 3; k++) {
      const at = courtSpot(this, rng, [2.4, 4.4, 1.2], 6, clearOfWalls);
      if (!at) continue;
      const turn = yawQ(rng.Next(360));
      this.dBox('Daedric gibbet post', add(at, [0, 2.1, 0]), [0.28, 4.2, 0.28], 2, turn);
      this.dBox('Daedric gibbet arm', add(at, qrot(turn, [0.75, 4.05, 0])), [1.6, 0.22, 0.22], 2, turn);
      const art = `undead_banner_${1 + rng.Next(3)}`, top = add(at, qrot(turn, [1.35, 3.95, 0])), width = 0.95, height = width * UNDEAD_BANNER_ASPECT;
      this.hooks.spots.push({ name: art, kind: 'banner', art, at: top, facing: qrot(turn, FORWARD), width, faceCamera: true });
      addPhantom(this, sub(top, [0, height / 2, 0]), [width, height, width]);
      this.DaedricCorpses++;
    }
    // Corpse pictures flat on the walls' inner faces (never turning), at random heights; the foot always clears the ground.
    const order = this.kit.boxes.filter((b) => b.seen && b.name === 'Daedric wall').map((b) => ({ b, r: this.kit.bounds(b) })).filter((e) => e.r[4] - e.r[1] > 2.4).map((e) => ({ ...e, key: rng.Next(2147483647) }));
    order.sort((a, b) => a.key - b.key);
    for (const { r } of order.slice(0, 5)) {
      const mid = [(r[0] + r[3]) / 2, (r[1] + r[4]) / 2, (r[2] + r[5]) / 2], alongX = r[3] - r[0] > r[5] - r[2];
      const inward = alongX ? [0, 0, -(Math.sign(mid[2]) || 1)] : [-(Math.sign(mid[0]) || 1), 0, 0];
      const art = `undead_banner_${1 + rng.Next(3)}`, width = 0.85, height = width * UNDEAD_BANNER_ASPECT, wallTop = r[4];
      const lowest = height + 0.35, highest = wallTop - 0.08;
      if (highest < lowest) continue;   // too short a wall for it
      const top = lowest + rng.NextDouble() * (highest - lowest), along = alongX ? RIGHT : FORWARD;
      const slide = (rng.NextDouble() - 0.5) * Math.max(0, Math.max(r[3] - r[0], r[5] - r[2]) - 1.6);
      this.hooks.spots.push({ name: art, kind: 'banner', art, at: add(add([mid[0], top, mid[2]], scl(along, slide)), scl(inward, 0.6)), facing: inward, width, pinToWall: true });
      this.DaedricCorpses++;
    }
  },
};
