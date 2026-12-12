// BUNNYFALL: Forts of Daggerfall, the port of FortHammerfell.cs and FortHammerfell2.cs (desert keeps, yards and plots;
// the Hammerfell scenarios: Najdi crowns, kasbah horns, reflecting pools, outcrops, ruins, tents, brick bands, timber
// curtains and the raised peaks). Mixed into FortLevel (fortLevel.js). Bells, movers, hoists, breakables and plates are
// Dungeon Systems pieces: their stone is drawn, the moving part is a hook (this.hooks) for a later phase; guard posts
// and the DET tents are hooks.spots entries.
import { FortKit, QI, add, sub, scl, norm, len, qmul, qrot, yawQ, euler, lookRotation, FORWARD, RIGHT, LEFT, BACK } from './fortKit.js';
import { netRandom, clear, distanceToSegment, mainGate, keepBuilding, buildingCentre, rimNoise, inKeepApron, addPhantom } from './fortPlacing.js';

const ROOF_SURFACE = 9;
export const MESA_HEIGHT = 16, RIDGE_HEIGHT = 12, HILL_HEIGHT = 9, SPIRE_HEIGHT = 14;
export const FIRST_BATCH2_ID = 62091;
const smoothStep = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Unity's Vector3.Cross(Vector3.up, v). */
const upCross = (v) => [v[2], 0, -v[0]];

export const hammerfellParts = {
  // --- FortHammerfell.cs ------------------------------------------------------------------------------------------
  desertPortal(mouth, turn, width, height) {
    const span = width / 2 + 0.27, at = (v) => add(mouth, qrot(turn, v)), o = { solid: false };
    for (const side of [-1, 1]) {
      this.Box('Sandstone gate pilaster', at([side * span, height * 0.51, -0.16]), [0.48, height + 0.2, 0.44], 1, null, turn, o);
      this.Box('Gate plinth', at([side * (span + 0.1), 0.23, -0.23]), [0.61, 0.47, 0.56], 6, null, turn, o);
    }
    this.Box('Recessed sandstone lintel', at([0, height + 0.27, -0.14]), [width + 1.04, 0.34, 0.43], 1, null, turn, o);
    for (let i = -2; i <= 2; i++) this.Box('Terracotta gate dentil', at([i * (width / 5), height + 0.57, -0.21]), [0.34, 0.22, 0.28], 6, null, turn, o);
  },

  desertCanopy(name, centre, radius, floor, eaves, passage) {
    for (let i = 0; i < 8; i++) {
      const post = FortKit.around(centre, radius - 0.33, i * 45 + 22.5, (eaves + floor) / 2);
      if (passage(post)) continue;
      this.Box(`${name} pier`, post, [0.33, eaves - floor, 0.33], 1);
    }
    this.kit.prism(`${name} cornice`, centre, radius + 0.14, 20, 0, eaves - 0.16, eaves, 1, false);
    this.kit.disc(`${name} soffit`, centre, radius + 0.12, 20, 0, eaves - 0.16, 2, false);
    this.desertDome(`${name} dome`, centre, radius, eaves, radius * 0.56);
  },

  desertDome(name, centre, radius, y, height) {
    const sides = 20, rings = 6, v = [], uv = [], t = [], vt = this.kit.verticalTile(ROOF_SURFACE);
    for (let ring = 0; ring <= rings; ring++) {
      const angle = (ring * Math.PI) / (2 * rings), r = radius * Math.cos(angle), level = y + height * Math.sin(angle);
      for (let i = 0; i <= sides; i++) {
        v.push(FortKit.around(centre, r, (360 * i) / sides, level));
        uv.push([(i * radius * Math.PI) / sides, (height * ring) / rings / vt]);
        if (i === 0 || ring === 0) continue;
        const a = v.length - 2, b = a - sides - 1;
        t.push(b, a, a + 1, b, a + 1, b + 1);
      }
    }
    return this.kit.meshOf(name, v, uv, t, ROOF_SURFACE, false);
  },

  buildDesertKeep(c, w, d, roof) {
    const P = this.Plan;
    // Add height on the east half, away from the keep's alternating west stair flights.
    const east = add(c, [w * 0.29, 0, 0]);
    switch (P.DesertRoof) {
      case 'Domes':
        this.desertCanopy('Observatory pavilion', east, 2.65, roof, roof + 3.2, () => false);
        for (const side of [-1, 1]) this.desertDome('Observatory flanking cupola', add(east, [0, 0, side * (d / 2 - 0.72)]), 1.0, roof + 0.14, 0.8);
        break;
      case 'Minarets':
        for (const side of [-1, 1]) {
          const at = add(east, [0, 0, side * (d / 2 - 1.62)]), top = roof + (side > 0 ? 7.2 : 5.8);
          this.kit.prism('Minaret shaft', at, 1.18, 16, 0, roof, top - 1.55, 0, false, 0, 0.84);
          this.desertCanopy('Minaret lantern', at, 0.95, top - 1.55, top, () => false);
        }
        break;
      case 'Pylons':
      case 'Kasbah':
        for (const side of [-1, 1]) {
          const at = add(east, [0, 0, side * (d / 2 - 1.65)]), tall = P.DesertRoof === 'Pylons';
          const top = roof + (tall ? (side > 0 ? 7.8 : 6.35) : 4.3);
          this.kit.prism(tall ? 'Battered keep pylon' : 'Kasbah corner tower', at, 1.75, 4, 45, roof, top, 0, false, 0, tall ? 1.05 : 1.46);
          this.kit.prism('Tower cap band', at, tall ? 1.24 : 1.62, 4, 45, top, top + 0.28, 1, true);
        }
        break;
      case 'Arcade':
        this.desertPergola('Keep roof gallery', east, roof, 2.35, d - 3.7);
        break;
      case 'Beacon':
        this.desertPergola('Signal watch', add(east, [0, 0, d / 2 - 1.7]), roof, 2.55, 2.55);
        this.kit.flat('Roof beacon', 210, 0, add(east, [0, roof, d / 2 - 1.7]));
        break;
      case 'Terraced':
        // East-side terraces fit inside the roof and preserve its north-south walking lane.
        for (let step = 0; step < 3; step++) this.Box('Setback mudbrick crown', add(east, [0, roof + 0.46 + step * 0.9, d * 0.26]), [3.1 - step * 0.65, 0.9, 3.5 - step * 0.75], step === 2 ? 1 : 0);
        break;
      case 'Riven':
        this.Box('Surviving high wall', add(east, [1.45, roof + 1.45, d * 0.28]), [0.58, 2.9, 3.35], 0);
        this.Box('Fractured wall end', add(east, [1.46, roof + 0.75, d * 0.28 - 2.2]), [0.58, 1.5, 0.99], 1);
        break;
      case 'Parapet':
        for (const side of [-1, 1]) this.Box('Stepped adobe roof pier', add(east, [0, roof + 0.88, side * (d / 2 - 1.28)]), [2.25, 1.76, 1.28], 0);
        break;
    }
    if (P.Special === 'MagesRetreat' || P.Special === 'FightersRetreat') {
      for (const side of [-1, 1]) {
        this.guardPost([c[0] + side * 2.25, 0.06, c[2] - d / 2 - 1.15], 180);
        this.guardPost([c[0] + side * 2.25, 0.06, c[2] - d / 2 - 4.3], null);
      }
    }
  },

  /** The C#'s GuardPosts (a soldier standing at a post, facing `yaw`, or free when null): a later phase's people. */
  guardPost(at, yaw) { this.hooks.spots.push({ name: 'guard-post', kind: 'guard', at, yaw }); },

  desertPergola(name, p, floor, width, length) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) this.Box(`${name} post`, add(p, [x * (width / 2 - 0.18), floor + 1.25, z * (length / 2 - 0.18)]), [0.26, 2.5, 0.26], 2);
    this.Box(`${name} shade`, add(p, [0, floor + 2.58, 0]), [width, 0.16, length], 2);
  },

  /** A desert yard feature (FortRooms.cs buildYardFeature hands the desert styles here). */
  buildDesertYard(style, p) {
    const at = (v) => add(p, v);
    if (style === 'Cistern' || style === 'Oasis') {
      this.Box('Cistern water', at([0, 0.15, 0]), [3.35, 0.28, 1.75], 7);
      for (const side of [-1, 1]) {
        this.Box('Cistern long coping', at([0, 0.28, side * 1.05]), [3.95, 0.54, 0.34], 1);
        this.Box('Cistern end coping', at([side * 1.8, 0.28, 0]), [0.34, 0.54, 1.75], 1);
      }
      if (style === 'Cistern') this.desertPergola('Cistern awning', p, 0, 4.25, 3.1);
      else this.kit.flat('Oasis date palm', 503, 13, at([-2.13, 0, 1.05]));
      return;
    }
    if (style === 'Signal') {
      this.desertPergola('Signal bell shelter', p, 0, 3.25, 2.55);
      // Dungeon Systems' bell and its pull: a later phase.
      this.hooks.spots.push({ name: 'desert-signal', kind: 'bell', at: at([0, 2.47, 0]), size: 0.28 });
      return;
    }
    if (style === 'Observatory') {
      this.kit.prism('Transit instrument plinth', p, 0.88, 8, 22.5, 0, 0.95, 1, true);
      const arm = { pos: at([0, 1.08, 0]), rot: QI };
      this.Box('Transit instrument pointer', [0, 0, 0.46], [0.16, 0.19, 1.63], 4, arm, null, { moving: 'desert-transit' });
      this.Box('Turn the transit instrument', at([0, 0.82, -1.26]), [0.37, 0.38, 0.37], 4);
      this.hooks.spots.push({ name: 'desert-transit', kind: 'mover', at: arm.pos, turn: 90, knob: at([0, 0.82, -1.26]) });
      return;
    }
    if (style === 'Hoist') {
      this.Box('Hoist upper landing', at([0, 1.57, 0.92]), [2.65, 3.14, 1.55], 0);
      for (const side of [-1, 1]) this.Box('Hoist guide', at([side * 1.25, 1.8, -0.93]), [0.2, 3.6, 0.25], 2);
      const deck = { pos: at([0, 0.1, -0.91]), rot: QI };
      this.Box('Hoist deck', [0, 0, 0], [2.22, 0.14, 1.96], 2, deck, null, { moving: 'desert-hoist' });
      this.Box('Travel lever', [0.88, 0.88, 0.7], [0.15, 0.34, 0.16], 4, deck, null, { moving: 'desert-hoist' });
      this.Box('Lower hoist call', at([-1.25, 0.95, -1.1]), [0.28, 0.35, 0.2], 4);
      this.Box('Upper hoist call', at([-1.25, 3.82, -0.98]), [0.28, 0.35, 0.2], 4);
      this.hooks.spots.push({ name: 'desert-hoist', kind: 'platform', at: deck.pos, rise: 2.97, duration: 1.1, lower: at([-1.25, 0.95, -1.1]), upper: at([-1.25, 3.82, -0.98]) });
      return;
    }
    if (style === 'Seal' || style === 'PressureSeal' || style === 'Barricade') {
      this.Box('Sealed reliquary back', at([0, 0.83, 1.1]), [3.05, 1.66, 0.31], 0);
      for (const side of [-1, 1]) this.Box('Reliquary cheek', at([side * 1.39, 0.83, 0.15]), [0.27, 1.66, 1.6], 0);
      this.Box('Reliquary capstone', at([0, 1.79, 0.21]), [3.18, 0.27, 2.16], 0);
      const mouth = at([0, 0.79, -0.72]);
      if (style === 'Barricade') {
        this.Box('Boarded supply cache', [0, 0, 0], [2.76, 1.57, 0.21], 2, { pos: mouth, rot: QI }, null, { moving: 'desert-cache-boards' });
        this.hooks.barricades.push({ name: 'desert-cache-boards', at: mouth, rot: QI, size: [2.76, 1.57, 0.21], hits: 3 });
        return;
      }
      this.Box('Reliquary sandstone slab', [0, 0, 0], [2.76, 1.57, 0.28], 1, { pos: mouth, rot: QI }, null, { moving: 'desert-reliquary' });
      const seal = { name: 'desert-reliquary', kind: 'mover', at: mouth, sink: 1.66, duration: 0.9 };
      if (style === 'PressureSeal') {
        this.Box('Reliquary pressure plate', at([-1.48, 0.015, -1.5]), [0.95, 0.06, 0.75], 6);
        this.hooks.spots.push({ ...seal, plate: at([-1.48, 0.015, -1.5]), playerOnly: true });
        return;
      }
      this.Box('Reliquary seal stone', at([1.64, 0.79, -0.62]), [0.39, 0.48, 0.42], 6);
      this.hooks.spots.push({ ...seal, trigger: at([1.64, 0.79, -0.62]) });
    }
  },

  buildDesertPlot(plot) {
    const p = plot.Position, turn = yawQ(plot.Yaw ?? 0), at = (v) => add(p, qrot(turn, v));
    const block = (name, offset, size, surface) => this.Box(name, at(offset), size, surface, null, turn);
    switch (plot.Style) {
      case 'Storehouse': case 'Study': case 'RuinedHouse': {
        const ruined = plot.Style === 'RuinedHouse';
        const name = plot.Style === 'Study' ? "Scribes' study" : ruined ? 'Collapsed house' : 'Adobe storehouse';
        block(`${name} threshold`, [0, -0.025, 0], [6.2, 0.21, 4.52], 3);
        block(`${name} rear`, [0, ruined ? 1.28 : 1.49, 2.1], [6.2, ruined ? 2.45 : 2.88, 0.32], 0);
        for (const side of [-1, 1]) {
          const h = ruined ? (side < 0 ? 1.15 : 1.82) : 2.88;
          block(`${name} side`, [side * 2.94, 0.05 + h / 2, 0], [0.32, h, 3.88], 0);
          block(`${name} door pier`, [side * 2.2, 0.05 + h / 2, -2.1], [1.8, h, 0.32], 0);
        }
        if (!ruined) {
          block(`${name} lintel`, [0, 2.68, -2.12], [2.58, 0.5, 0.34], 1);
          block(`${name} flat roof`, [0, 3.03, 0], [6.35, 0.21, 4.66], 0);
          for (let i = -2; i <= 2; i++) block(`${name} exposed joist`, [i * 0.97, 2.87, -2.35], [0.14, 0.15, 0.55], 2);
          const study = plot.Style === 'Study';
          this.kit.flat(study ? 'Study lamp' : 'Storehouse jars', study ? 210 : 205, study ? 21 : 0, at([-1.55, 0.08, 1.2]));
        } else {
          block('Fallen adobe', [1.8, 0.26, 0.68], [1.12, 0.5, 0.77], 1);
          this.kit.flat('Abandoned bones', 206, 29, at([-1.65, 0.08, 0.86]));
        }
        break;
      }
      case 'Gallery': case 'Workshop': case 'Camp': {
        const gallery = plot.Style === 'Gallery';
        const shelter = gallery ? 'Sandstone gallery' : plot.Style === 'Workshop' ? 'Craft shelter' : 'Caravan shelter';
        for (const z of [-1.43, 1.43]) for (let i = -1; i <= 1; i++) block(`${shelter} column`, [i * 2.42, 1.23, z], [0.36, 2.46, 0.36], gallery ? 1 : 2);
        block(`${shelter} shade`, [0, 2.55, 0], [5.55, 0.18, 3.4], gallery ? 0 : 2);
        if (!gallery) {
          block(`${shelter} bench`, [1.25, 0.39, 0.87], [1.8, 0.78, 0.67], 2);
          this.kit.flat('Storage urn', 205, 0, at([-1.8, 0, 0.75]));
        }
        break;
      }
      case 'PalmGarden': case 'Court':
        for (const side of [-1, 1]) {
          block('Court planter', [side * 1.88, 0.2, 0], [1.65, 0.42, 4.3], 1);
          const palm = plot.Style === 'PalmGarden';
          this.kit.flat(palm ? 'Date palm' : 'Desert agave', 503, palm ? 13 : 17, at([side * 1.88, 0.41, 0.72 * side]));
          this.kit.flat('Courtyard planting', 503, 23, at([side * 1.88, 0.41, -1.15 * side]));
        }
        break;
      case 'Tombs': case 'Rubble':
        for (let i = -1; i <= 1; i++) {
          const height = plot.Style === 'Tombs' ? 0.48 : (2 + i) * 0.48;
          block(plot.Style === 'Tombs' ? 'Burial plinth' : 'Spalled masonry', [i * 1.8, height / 2, i * 0.32], [1.35, height, 2.1 - i * 0.15], i === 0 ? 1 : 0);
        }
        this.kit.flat('Grave bones', 206, 29, at([-2.15, 0, -1.63]));
        break;
    }
  },

  // --- FortHammerfell2.cs -----------------------------------------------------------------------------------------
  /** Before the curtain is built: lift the summit fort onto its peak. */
  planScenario() {
    const s = this.Plan.Scenario;
    this.lift += s === 'Spire' ? SPIRE_HEIGHT : s === 'Mesa' ? MESA_HEIGHT : s === 'Ridge' ? RIDGE_HEIGHT : s === 'Hill' ? HILL_HEIGHT : 0;
  },

  postsGateGuards() { return !!this.Plan.Town && (this.LocationId >= FIRST_BATCH2_ID || this.CityFort) && this.Plan.Scenario !== 'Invaded'; },

  /** FortSpecial.cs BuildSpecial calls this last: the scenario's pieces, the Forts 200 dressing, ruin and gate guards. */
  buildScenario() {
    const P = this.Plan;
    if (!P.Scenario && !P.Ruin && !this.postsGateGuards() && !P.Rmb) return;
    this.ScenarioPieces ??= [];
    const rng = netRandom(this.LocationId * 31 + 7);
    switch (P.Scenario) {
      case 'Najdi': this.najdiCrowns(); this.beamSpouts(rng); this.buttresses(); break;
      case 'Kasbah': this.kasbahCrowns(); break;
      case 'Pools': this.pools(2); break;
      case 'Outcrop': this.outcrop(rng); break;
      case 'Timber': this.timberPalisade(); break;
      case 'Caravanserai': this.tents(rng, 4, true); break;
      case 'Camp': this.tents(rng, 7, false); break;
      case 'Banded': this.brickBands(); break;
      // "Lattice" (Fort Trellisgate): its timber lattices were dropped in the mod (1.0.5).
    }
    if (typeof this.buildBatch200 === 'function') this.buildBatch200(rng);   // Forts 200 (fortBatch200.js), same random stream
    if (P.Ruin) this.crumble(rng);
    if (this.postsGateGuards()) this.gateGuards();
  },

  /** Each square merlon becomes a stepped tooth: a lower block and a narrower block on top. */
  najdiCrowns() {
    this.ScenarioPieces ??= [];
    for (const t of this.kit.boxes.filter((b) => b.name === 'Curtain merlon' || b.name === 'Tower merlon')) {
      const s = t.s, c = t.c, baseY = c[1] - s[1] / 2;
      t.s = [s[0] * 1.15, s[1] * 0.55, s[2] * 1.15];
      const dy = baseY + t.s[1] / 2 - c[1];
      t.c = [c[0], c[1] + dy, c[2]]; t.lc = [t.lc[0], t.lc[1] + dy, t.lc[2]];
      this.ScenarioPieces.push(this.Box('Najdi crown tooth', [c[0], baseY + t.s[1] + 0.3, c[2]], [s[0] * 0.5, 0.6, s[2] * 0.5], 0, null, t.q));
    }
  },

  /** A tooth with no merlon left under it goes too (merlons taken away later: walk openings, ladder heads, ruins). */
  dropFloatingTeeth() {
    const kit = this.kit, merlons = kit.boxes.filter((b) => b.seen && b.name.endsWith('merlon')).map((b) => kit.bounds(b));
    const doomed = new Set();
    for (const t of kit.boxes) {
      if (!t.seen || t.name !== 'Najdi crown tooth') continue;
      const b = kit.bounds(t), cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, hx = (b[3] - b[0]) / 4, hz = (b[5] - b[2]) / 4;
      const u = [cx - hx, b[1] - 0.1, cz - hz, cx + hx, b[1], cz + hz];
      if (merlons.some((m) => m[0] <= u[3] && m[3] >= u[0] && m[1] <= u[4] && m[4] >= u[1] && m[2] <= u[5] && m[5] >= u[2])) continue;
      doomed.add(t);
    }
    this.TeethDropped = (this.TeethDropped ?? 0) + kit.drop((b) => doomed.has(b));
  },

  /** Wooden beam ends sticking out of the drums, as on Najdi mud forts. */
  beamSpouts(rng) {
    for (const t of this.Plan.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 34)) {
      const c = buildingCentre(this, t), radius = (Math.min(t.Width, t.Depth) * this.S) / 2;
      for (let i = 0; i < 6; i++) {
        const a = i * 60 + rng.Next(30), dir = qrot(yawQ(a), FORWARD);
        this.ScenarioPieces.push(this.Box('Najdi beam spout', add(add(c, scl(dir, radius * 0.86)), [0, 4.4 + (i % 2) * 0.5, 0]), [0.11, 0.11, 1.0], 2, null, lookRotation(dir), { solid: false }));
      }
    }
  },

  /** Sloped buttresses along the outer face of the gate front. */
  buttresses() {
    const gate = mainGate(this), gc = buildingCentre(this, gate);
    const outward = norm([this.Arrival[0] - this.Courtyard[0], 0, this.Arrival[2] - this.Courtyard[2]]), along = upCross(outward);
    const rot = qmul(lookRotation(outward), euler(-12, 0, 0));
    for (let k = -5; k <= 5; k++) {
      if (Math.abs(k) < 2) continue;   // clear of the gatehouse
      const foot = add(add(gc, scl(along, k * 3.6)), scl(outward, 1.45));
      if (!clear(this, add(foot, [0, 1.5, 0]), [0.9, 2.6, 0.9])) continue;
      this.ScenarioPieces.push(this.Box('Najdi buttress', sub(add(foot, [0, 2.1, 0]), scl(outward, 0.15)), [0.95, 4.4, 1.1], 0, null, rot));
    }
  },

  /** Horned corner crowns and a dark niche band near the top of every square tower-house. */
  kasbahCrowns() {
    const S = this.S;
    for (const t of this.Plan.Buildings.filter((b) => b.Kind >= 30 && b.Kind <= 34)) {
      if (this.styleOf(t) !== 'Square') continue;
      const c = buildingCentre(this, t), hx = (t.Width * S) / 2, hz = (t.Depth * S) / 2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const corner = add(c, [sx * (hx - 0.3), 0, sz * (hz - 0.3)]);
        this.ScenarioPieces.push(this.Box('Kasbah horn', add(corner, [0, 7.35, 0]), [0.62, 0.9, 0.62], 0));
        this.ScenarioPieces.push(this.Box('Kasbah horn tip', add(corner, [0, 8.05, 0]), [0.3, 0.5, 0.3], 0));
      }
      for (const face of [RIGHT, LEFT, FORWARD, BACK]) {
        const half = face[0] !== 0 ? hx : hz, length = face[0] !== 0 ? t.Depth * S : t.Width * S, along = face[0] !== 0 ? FORWARD : RIGHT;
        for (let u = -length / 2 + 0.7; u < length / 2 - 0.5; u += 0.9) {
          const at = add(add(add(c, scl(face, half + 0.02)), scl(along, u)), [0, 5.2, 0]);
          this.ScenarioPieces.push(this.Box('Kasbah niche', at, face[0] !== 0 ? [0.06, 0.55, 0.32] : [0.32, 0.55, 0.06], 6, null, null, { solid: false }));
        }
      }
    }
  },

  /** Two long reflecting pools either side of the path from the gate to the keep, a fountain between their heads. */
  pools(count = 2) {
    this.PoolsBuilt ??= [];
    const keep = keepBuilding(this), k = buildingCentre(this, keep), g = this.Courtyard;
    let run = [k[0] - g[0], 0, k[2] - g[2]];
    let length = len(run) - (keep.Depth * this.S) / 2 - 5.5;
    run = norm(run);
    if (length < 6) return;
    const turn = lookRotation(run), right = qrot(turn, RIGHT);
    if (count === 1) { this.oasisPool(); return; }
    for (const s of [-1, 1]) {
      let mid = [0, 0, 0], fits = false;
      const full = length;
      for (const shrink of [1, 0.7, 0.5]) {   // slide outward, then shorten, until a pool fits
        for (const off of [5.2, 6.4, 7.6, 8.8]) {
          length = Math.max(5, full * shrink);
          mid = add(add(g, scl(run, 1.5 + length / 2)), scl(right, s * off));
          if (clear(this, add(mid, [0, 0.9, 0]), [3.4, 1.2, length - 0.5])) { fits = true; break; }
        }
        if (fits) break;
      }
      if (!fits) { length = full; continue; }
      const pool = [], at = (v) => add(mid, qrot(turn, v));
      for (const e of [-1, 1]) {
        pool.push(this.Box('Pool curb', at([e * 1.75, 0.18, 0]), [0.3, 0.36, length], 1, null, turn));
        pool.push(this.Box('Pool curb', at([0, 0.18, e * (length / 2 - 0.15)]), [3.2, 0.36, 0.3], 1, null, turn));
      }
      pool.push(this.Box('Pool water', add(mid, [0, 0.22, 0]), [3.2, 0.04, length - 0.3], 7, null, turn, { solid: false }));
      pool.push(this.Box('Pool bed', add(mid, [0, 0.04, 0]), [3.2, 0.08, length - 0.3], 3, null, turn));
      this.PoolsBuilt.push(pool);
    }
    const head = add(g, scl(run, 2.5 + length));
    if (count > 1 && clear(this, add(head, [0, 0.9, 0]), [2.4, 1.2, 2.4])) {
      this.ScenarioPieces.push(this.kit.prism('Fountain basin', head, 1.1, 12, 0, 0, 0.45, 1, true));
      this.ScenarioPieces.push(this.kit.prism('Fountain stem', head, 0.22, 8, 0, 0.45, 1.3, 1, true));
      this.ScenarioPieces.push(this.kit.prism('Fountain bowl', head, 0.55, 10, 0, 1.3, 1.45, 1, true));
    }
  },

  /** The oasis post's single pool: the first free 4 x 5 m patch of its little yard. */
  oasisPool() {
    this.PoolsBuilt ??= [];
    for (let x = -this.HalfX + 6; x <= this.HalfX - 6; x += 1.5) for (let z = -this.HalfZ + 6; z <= this.HalfZ - 6; z += 1.5) {
      const mid = [x, 0, z];
      if ((this.Plan.Paths ?? []).some((p) => distanceToSegment(mid, p.Start, p.End) < 3.4) || !clear(this, add(mid, [0, 0.9, 0]), [4.0, 1.2, 5.0])) continue;
      const pool = [];
      for (const e of [-1, 1]) {
        pool.push(this.Box('Pool curb', add(mid, [e * 1.75, 0.18, 0]), [0.3, 0.36, 4.6], 1));
        pool.push(this.Box('Pool curb', add(mid, [0, 0.18, e * 2.15]), [3.2, 0.36, 0.3], 1));
      }
      pool.push(this.Box('Pool water', add(mid, [0, 0.22, 0]), [3.2, 0.04, 4.0], 7, null, null, { solid: false }));
      pool.push(this.Box('Pool bed', add(mid, [0, 0.04, 0]), [3.2, 0.08, 4.0], 3));
      this.PoolsBuilt.push(pool);
      return;
    }
  },

  /** Two soldiers posted either side of a town fort's main gate (a later phase's people). */
  gateGuards() {
    if (!this.Plan.Town) return;
    const gate = mainGate(this), gc = buildingCentre(this, gate);
    const outward = norm([this.Arrival[0] - this.Courtyard[0], 0, this.Arrival[2] - this.Courtyard[2]]), along = upCross(outward);
    const half = ((Math.abs(outward[0]) > 0.5 ? gate.Width : gate.Depth) * this.S) / 2;
    const yaw = (Math.atan2(outward[0], outward[2]) * 180) / Math.PI;
    for (const s of [-1, 1]) {
      const at = add(add(gc, scl(outward, half + 0.9)), scl(along, s * 2.3));
      this.guardPost([at[0], 0.06, at[2]], yaw);
    }
  },

  /** A weathered rock outcrop in a free part of the court: stacked, offset rock courses narrowing upwards. */
  outcrop(rng) {
    const k = buildingCentre(this, keepBuilding(this)), tries = [];
    for (let x = -this.HalfX + 9; x <= this.HalfX - 9; x += 2.5) for (let z = -this.HalfZ + 9; z <= this.HalfZ - 9; z += 2.5) tries.push([x, 0, z]);
    const score = (p) => Math.abs(Math.hypot(p[0], p[2]) - 4) + (dist3(p, k) < 9 ? 100 : 0);
    tries.sort((a, b) => score(a) - score(b));
    for (const at of tries) {
      if (!clear(this, add(at, [0, 2.5, 0]), [8.5, 4.6, 8.5])) continue;
      if ((this.Plan.Paths ?? []).some((p) => distanceToSegment(at, p.Start, p.End) < 5.5)) continue;
      this.OutcropRock = [];
      let y = 0, r = 4.2;
      for (let course = 0; course < 6; course++) {
        const h = 0.9 + rng.NextDouble() * 0.8;
        const ox = rng.NextDouble() - 0.5, oz = rng.NextDouble() - 0.5, f = (1.2 * course) / 5;
        const sides = 7 + rng.Next(3), phase = rng.Next(40);
        this.OutcropRock.push(this.kit.prism('Outcrop course', add(at, [ox * f, 0, oz * f]), r, sides, phase, y, y + h, 10, true, 0, r * 0.82));
        y += h; r *= 0.78;
      }
      return;
    }
  },

  /** Undead forts of the second batch: broken merlons and rubble heaps. */
  crumble(rng) {
    const gone = new Set();
    for (const t of this.kit.boxes) if ((t.name === 'Curtain merlon' || t.name === 'Tower merlon' || t.name === 'Najdi crown tooth') && rng.Next(100) < 38) gone.add(t);
    this.CrumbledMerlons = (this.CrumbledMerlons ?? 0) + this.kit.drop((b) => gone.has(b));
    for (let i = 0; i < 24; i++) {
      const at = [(rng.NextDouble() * 2 - 1) * (this.HalfX - 3), 0, (rng.NextDouble() * 2 - 1) * (this.HalfZ - 3)];
      if ((this.Plan.Paths ?? []).some((p) => distanceToSegment(at, p.Start, p.End) < 2.2)) continue;
      const size = 0.35 + rng.NextDouble() * 0.5;
      if (!clear(this, add(at, [0, size + 0.1, 0]), [size * 2, size * 2, size * 2])) continue;
      const ex = rng.Next(20), ey = rng.Next(360), ez = rng.Next(20);
      (this.ScenarioPieces ??= []).push(this.Box('Ruin rubble', add(at, [0, size * 0.4, 0]), [size * 1.6, size, size * 1.3], 0, null, euler(ex, ey, ez)));
    }
  },

  /** A timber fort: the palisade on the old curtain line; the stone main gatehouse fills the gap on its side. */
  timberPalisade() {
    const gate = mainGate(this), gc = buildingCentre(this, gate);
    const outward = norm([this.Arrival[0] - this.Courtyard[0], 0, this.Arrival[2] - this.Courtyard[2]]);
    const ns = Math.abs(outward[2]) > 0.5;
    const side = ns ? (outward[2] < 0 ? 'south' : 'north') : outward[0] < 0 ? 'west' : 'east';
    const along = ns ? gc[0] : gc[2], half = ((ns ? gate.Width : gate.Depth) * this.S) / 2;
    this.buildPalisade(-2.5 * this.S, side, along, half + 0.05);
  },

  /** The caravanserai's merchants' tents, or the nomad camp in a ruin (DET tents: hooks.spots). */
  tents(rng, count, bales) {
    this.TentsPitched ??= 0;
    for (let tries = 0; tries < 80 && this.TentsPitched < count; tries++) {
      const at = [(rng.NextDouble() * 2 - 1) * (this.HalfX - 7), 0, (rng.NextDouble() * 2 - 1) * (this.HalfZ - 7)];
      if ((this.Plan.Paths ?? []).some((p) => distanceToSegment(at, p.Start, p.End) < 3.2) || inKeepApron(this, at, 3)) continue;
      if (!clear(this, add(at, [0, 1.4, 0]), [4.2, 2.4, 4.2])) continue;
      const yaw = rng.Next(4) * 90;
      this.hooks.spots.push({ name: 'tent', kind: 'det-model', model: 'tent_tiny.fbx', at, width: 3.5, yaw });
      addPhantom(this, add(at, [0, 1.25, 0]), [3.5, 2.5, 3.5]);
      this.TentsPitched++;
      const side = add(at, scl(qrot(yawQ(rng.Next(360)), FORWARD), 3.0));
      if (bales) { if (clear(this, add(side, [0, 0.5, 0]), [1.2, 0.8, 1.2])) this.ScenarioPieces.push(this.Box('Caravan bale', add(side, [0, 0.35, 0]), [1.0, 0.7, 0.7], 2, null, yawQ(rng.Next(360)))); }
      else if (clear(this, add(side, [0, 0.4, 0]), [1.0, 0.6, 1.0])) this.ScenarioPieces.push(this.kit.prism('Camp fire ring', side, 0.5, 8, 0, 0, 0.18, 0, true));
    }
  },

  /** A Roman shore fort's red brick courses (the C# tinted dressed stone red; drawn here in dressed stone). */
  brickBands() {
    this.BrickCourses ??= 0;
    for (const t of this.kit.boxes.filter((b) => b.name === 'AIV curtain wall')) {
      const c = t.c, sz = t.s, bottom = c[1] - sz[1] / 2;
      for (const y of [1.3, 2.6, 3.9, 5.2]) if (y < sz[1] - 0.4) { this.Box('Brick course', [c[0], bottom + y, c[2]], [sz[0] + 0.06, 0.18, sz[2] + 0.06], 1, null, null, { solid: false }); this.BrickCourses++; }
    }
    for (const b of this.Plan.Buildings.filter((t) => t.Kind >= 30 && t.Kind <= 34)) {
      const style = this.styleOf(b);
      if (style !== 'Round' && style !== 'RoundRoofed') continue;
      const c = buildingCentre(this, b), r = (Math.min(b.Width, b.Depth) * this.S) / 2 + 0.04;
      for (const y of [1.3, 2.6, 3.9, 5.2]) { this.kit.prism('Brick course', c, r, 20, 0, y - 0.09, y + 0.09, 1, false).solid = false; this.BrickCourses++; }
    }
  },

  /** The scenarios whose ground is shaped round the fort (ShapeScenarioTerrain). */
  shapesScenarioTerrain() { return ['Spire', 'Cliff', 'Ring', 'Mesa', 'Pass', 'Ridge', 'Hill'].includes(this.Plan.Scenario); },

  /**
   * ShapeScenarioTerrain's raise, in metres, at a fort-frame ground point (x, z): the peak, mesa, ridge, hill, pass,
   * cliff or dune drifts. The host adds it to the terrain height, fading it out over the last 100 m before a terrain
   * tile's edge as the C# did (raise *= smoothstep(0, 1, edgeDistance / 100)). 0 for other scenarios.
   */
  scenarioRaise(x, z) {
    const s = this.Plan.Scenario, HalfX = this.HalfX, HalfZ = this.HalfZ, angle = Math.atan2(z, x), mag = Math.hypot(x, z);
    if (s === 'Spire') {
      const d = mag - (Math.max(HalfX, HalfZ) + 4) - rimNoise(angle);
      return d <= 0 ? SPIRE_HEIGHT : SPIRE_HEIGHT * (1 - smoothStep(0, 1, d / (60 + 8 * Math.sin(angle * 5))));
    }
    if (s === 'Mesa') {
      const ox = Math.max(0, Math.abs(x) - HalfX), oz = Math.max(0, Math.abs(z) - HalfZ);
      const d = Math.hypot(ox, oz) - Math.max(1.5, 3 + 0.8 * (rimNoise(angle) - 4.5));
      const fall = 1 - clamp01(d / (57 + 8 * Math.sin(angle * 4)));
      return d <= 0 ? MESA_HEIGHT : MESA_HEIGHT * fall * fall;
    }
    if (s === 'Ridge') {
      const across = Math.max(0, Math.abs(z) - (HalfZ + 3)), along = Math.max(0, Math.abs(x) - (HalfX + 3));
      return RIDGE_HEIGHT * (1 - smoothStep(0, 1, across / (20 + 5 * Math.sin(x * 0.07)))) * (1 - smoothStep(0, 1, along / 90));
    }
    if (s === 'Hill') {
      const d = mag - (Math.max(HalfX, HalfZ) + 5) - rimNoise(angle) * 0.5;
      return d <= 0 ? HILL_HEIGHT : HILL_HEIGHT * (1 - smoothStep(0, 1, d / 70));
    }
    if (s === 'Pass') {
      const flank = Math.abs(x) - (HalfX + 1);
      return flank > 0 ? 28 * smoothStep(0, 1, flank / 12) * (1 - smoothStep(0, 1, (flank - 70) / 90)) * (0.85 + 0.15 * Math.sin(z * 0.13 + x * 0.05)) : 0;
    }
    if (s === 'Cliff') {
      const behind = z - (HalfZ + 1.5), wide = Math.abs(x) - (HalfX + 30);
      if (behind <= 0) return 0;
      const rise = smoothStep(0, 1, behind / 7) * (1 - smoothStep(0, 1, (behind - 40) / 80));
      return 24 * rise * (1 - smoothStep(0, 1, wide / 40)) * (0.85 + 0.15 * Math.sin(x * 0.21));
    }
    if (s === 'Ring') {
      const d = mag - (Math.min(HalfX, HalfZ) - 2.5 * this.S);   // the round curtain's outer face
      return d > 0 ? (1.6 + 1.2 * Math.max(0, -Math.cos(angle))) * Math.exp(-d / 9) * (0.8 + 0.2 * Math.sin(angle * 7)) : 0;
    }
    return 0;
  },
};
