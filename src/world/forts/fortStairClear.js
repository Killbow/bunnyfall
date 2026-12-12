// BUNNYFALL: Forts of Daggerfall, the port of FortStairClear.cs (the foot and head of every stair kept clear of props).
// Each stair notes its two ends as it is built (Stairs(), the hollow towers' spirals); once the fort is furnished, any
// prop in front of an end, on that storey, is removed. Traps and loot stay. Props here are the kit's flats and models
// and the boxes and meshes named as furniture. Mixed into FortLevel (fortLevel.js).

// Furniture built from boxes or meshes, by name (models and flats are props by what they are).
const FURNITURE_NAME = /\b(table|bench|chair|stool|crate|barrel|cask|cupboard|bed|rack|hamper|sack|anvil|chest|shelf|wardrobe|basket|bucket|trough|cart|candle|supply pile|totem|tent|banner)s?\b/i;
const KEPT = ['Stair head barrel', 'Rolling', 'Powder keg', 'Barricade', 'Hanging log', 'Gantry', 'Dart', 'Caltrop', 'Hidden cache', 'Gibbet', 'Fallen soldier'];

export const stairClearParts = {
  /** A stair's two ends, each facing out along its run. */
  noteStair(foot, top, width) {
    this.stairEnds ??= [];
    const rx = top[0] - foot[0], rz = top[2] - foot[2], l = Math.hypot(rx, rz);
    if (l * l < 0.0001) return;
    const run = [rx / l, 0, rz / l];
    this.stairEnds.push({ at: foot, out: [-run[0], 0, -run[2]], width });
    this.stairEnds.push({ at: top, out: run, width });
  },
  /** A round zone (a spiral's end), `diameter` across. */
  noteStairEnd(at, diameter) {
    this.stairEnds ??= [];
    this.stairEnds.push({ at, out: null, width: diameter });
  },

  /**
   * The fort's props, one entry each: { name, kind, ref, c, ext, foot } (c its centre, ext its half width, foot its
   * lowest point). Flats and models have no size in the node build: a flat is taken as 0.8 m wide, a model as its width.
   */
  stairProps() {
    const out = [], kit = this.kit;
    const kept = (name) => KEPT.some((k) => name.includes(k));
    for (const f of kit.flats) if (!kept(f.name)) out.push({ name: f.name, kind: 'flat', ref: f, c: f.at, ext: 0.4, foot: f.at[1] });
    for (const m of kit.models) if (!kept(m.name)) out.push({ name: m.name, kind: 'model', ref: m, c: m.at, ext: m.width / 2, foot: m.at[1] });
    for (const b of kit.boxes) {
      if (!b.seen || !FURNITURE_NAME.test(b.name) || kept(b.name)) continue;
      const r = kit.bounds(b);
      out.push({ name: b.name, kind: 'box', ref: b, c: [(r[0] + r[3]) / 2, (r[1] + r[4]) / 2, (r[2] + r[5]) / 2], ext: Math.max(r[3] - r[0], r[5] - r[2]) / 2, foot: r[1] });
    }
    for (const m of kit.meshes) {
      if (!m.seen || !FURNITURE_NAME.test(m.name) || kept(m.name)) continue;
      const r = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < m.p.length; i += 3) for (let a = 0; a < 3; a++) { r[a] = Math.min(r[a], m.p[i + a]); r[3 + a] = Math.max(r[3 + a], m.p[i + a]); }
      out.push({ name: m.name, kind: 'mesh', ref: m, c: [(r[0] + r[3]) / 2, (r[1] + r[4]) / 2, (r[2] + r[5]) / 2], ext: Math.max(r[3] - r[0], r[5] - r[2]) / 2, foot: r[1] });
    }
    return out;
  },
  atStairEnd(prop) { return this.nearStairEnd(prop.c, prop.ext, prop.foot); },
  /** In front of a stair end, on its storey: up to 1.6 m out from the end, across the stair's width and a little more. */
  nearStairEnd(c, ext, foot) {
    for (const e of this.stairEnds ?? []) {
      if (foot - e.at[1] < -0.4 || foot - e.at[1] > 1.0) continue;   // another storey
      const rx = c[0] - e.at[0], rz = c[2] - e.at[2];
      if (!e.out) { if (Math.hypot(rx, rz) < e.width / 2 + ext) return true; continue; }
      const along = rx * e.out[0] + rz * e.out[2], across = Math.hypot(rx - e.out[0] * along, rz - e.out[2] * along);
      if (along > -ext - 0.1 && along < 1.6 + ext && across < e.width / 2 + 0.3 + ext) return true;
    }
    return false;
  },
  clearStairEnds() {
    this.StairPropsCleared ??= 0;
    const gone = this.stairProps().filter((p) => this.atStairEnd(p));
    if (!gone.length) return;
    const refs = new Set(gone.map((p) => p.ref)), names = new Set(gone.map((p) => `${p.name} light`));
    const kit = this.kit;
    kit.flats = kit.flats.filter((f) => !refs.has(f));
    kit.models = kit.models.filter((m) => !refs.has(m));
    kit.meshes = kit.meshes.filter((m) => !refs.has(m));
    kit.drop((b) => refs.has(b));
    // A candle's light (the C#'s PlaceFlat) goes with it.
    this.hooks.spots = this.hooks.spots.filter((s) => !(s.kind === 'light' && names.has(s.name)));
    this.StairPropsCleared += gone.length;
  },
  /** Self-test: props still standing at a stair end (names). */
  propsAtStairEnds() { return this.stairProps().filter((p) => this.atStairEnd(p)).map((p) => p.name); },
};
