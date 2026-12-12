// BUNNYFALL: Forts of Daggerfall, the port of FortGalleries.cs (wall galleries, low-wall stairs, merlons opened onto walks).
// Also the shared queries those passes lean on: the courtyard flood (FortBallistas.cs InsideWalls), Clear (FortGimmicks.cs)
// and WorldBounds (FortWindows.cs), done over the kit's boxes by bounds where the C# asked Unity's physics. The fort's frame
// is the identity here, so world bounds are local bounds. Mixed into FortLevel (fortLevel.js).
import { QI, add, sub, scl, len, qrot, yawQ, lookRotation, DOWN, RIGHT, FORWARD } from './fortKit.js';

/** A seeded generator in [0, 1) (mulberry32), standing in for the C#'s System.Random so builds repeat. */
export function fortRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** System.Random.Next(n): an integer in [0, n). */
export const rngNext = (rng, n) => Math.floor(rng() * n);
export const flatXZ = (v) => [v[0], 0, v[2]];

// Bounds are cached per piece and recomputed when a later pass moves it (dressOutside gives a box a new centre).
const boxCache = new WeakMap(), meshCache = new WeakMap();
function boxBounds(kit, b) {
  let e = boxCache.get(b);
  if (!e || e.c !== b.c || e.q !== b.q || e.s !== b.s) boxCache.set(b, e = { c: b.c, q: b.q, s: b.s, r: kit.bounds(b) });
  return e.r;
}
function meshBounds(m) {
  let e = meshCache.get(m);
  if (!e || e.p !== m.p) {
    const r = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.p.length; i += 3) for (let a = 0; a < 3; a++) { const v = m.p[i + a]; if (v < r[a]) r[a] = v; if (v > r[3 + a]) r[3 + a] = v; }
    meshCache.set(m, e = { p: m.p, r });
  }
  return e.r;
}
/** Axis-aligned bounds of the corners of a box `size` turned by `rot` about `centre`. */
export function turnedBounds(centre, size, rot) {
  const r = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
    const p = add(centre, qrot(rot, [x * size[0], y * size[1], z * size[2]]));
    for (let a = 0; a < 3; a++) { if (p[a] < r[a]) r[a] = p[a]; if (p[a] > r[3 + a]) r[3 + a] = p[a]; }
  }
  return r;
}
/** Unity's Bounds.Intersects (closed). */
export const boundsMeet = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];

/**
 * Everything built, as the C#'s colliders and renderers: boxes, hand-made meshes, flats and models (sizes guessed: the
 * node build has no sprite sizes) and the ladder hooks (Dungeon Systems' ladder face, 0.6 m wide by default).
 * @returns {Generator<{ name: string, r: number[], solid: boolean, ref: any }>}
 */
export function* fortPieces(level) {
  const kit = level.kit;
  for (const b of kit.boxes) if (b.solid || b.seen) yield { name: b.name, r: boxBounds(kit, b), solid: b.solid, ref: b };
  for (const m of kit.meshes) if (m.solid || m.seen) yield { name: m.name, r: meshBounds(m), solid: m.solid, ref: m };
  for (const f of kit.flats) yield { name: f.name, r: [f.at[0] - 0.4, f.at[1], f.at[2] - 0.4, f.at[0] + 0.4, f.at[1] + 1.2, f.at[2] + 0.4], solid: false, ref: f };
  for (const m of kit.models) { const h = m.width / 2; yield { name: m.name, r: [m.at[0] - h, m.at[1], m.at[2] - h, m.at[0] + h, m.at[1] + m.width, m.at[2] + h], solid: !!m.solid, ref: m }; }
  for (const l of level.hooks.ladders) {
    if (!l.at || !(l.height > 0)) continue;
    const w = l.width ?? 0.6;
    yield { name: 'Ladder face', r: turnedBounds(add(l.at, [0, l.height / 2, 0]), [w, l.height, 0.08], yawQ(l.yaw ?? 0)), solid: true, ref: l };
  }
}

const runKey = (c) => `${c[0]},${c[1]}`;
const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];

/** Cuts other's overlap off one end of deck d when other crosses it from side to side; false when it does not (GalleryDeck.TrimBy). */
function trimBy(d, other) {
  const alongX = d.n[0] === 0, i = alongX ? 2 : 0, j = alongX ? 0 : 2;
  const lo = d.min[i], hi = d.max[i], olo = other.min[i], ohi = other.max[i];
  if (olo > lo + 0.01 || ohi < hi - 0.01) return false;
  let a = d.min[j], b = d.max[j];
  const oa = other.min[j], ob = other.max[j];
  if (oa <= a + 0.01) a = Math.max(a, ob); else if (ob >= b - 0.01) b = Math.min(b, oa); else return false;
  d.min[j] = a; d.max[j] = Math.max(a, b);
  return true;
}

export const galleryParts = {
  // --- Shared queries ---------------------------------------------------------------------------------------------
  /** Courtyard cells: flood from the courtyard point through every cell that is not wall, tower, gate or keep (FortBallistas.cs). */
  insideWalls(local) {
    const P = this.Plan, S = this.S;
    if (!this._inside) {
      let inside = new Array(P.Width * P.Depth).fill(false);
      const solid = (i) => { const k = P.Cells[i]; return (k >= 10 && k <= 13) || (k >= 30 && k <= 43); };
      const gates = P.Buildings.filter((g) => (g.Kind >= 40 && g.Kind <= 43) || (g.Kind >= 30 && g.Kind <= 34));
      const blocked = (x, z) => solid(z * P.Width + x) || gates.some((g) => x >= g.X && x < g.X + g.Width && z >= g.Z && z < g.Z + g.Depth);
      const open = [[Math.floor((this.Courtyard[0] + this.HalfX) / S), Math.floor((this.Courtyard[2] + this.HalfZ) / S)]];
      for (let h = 0; h < open.length; h++) {
        const [x, z] = open[h];
        if (x < 0 || z < 0 || x >= P.Width || z >= P.Depth) { inside = []; break; }   // leaked: no curtain
        const i = z * P.Width + x;
        if (inside[i] || blocked(x, z)) continue;
        inside[i] = true;
        open.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
      }
      this._inside = inside;
    }
    const x0 = Math.floor((local[0] + this.HalfX) / S), z0 = Math.floor((local[2] + this.HalfZ) / S);
    return this._inside.length > 0 && x0 >= 0 && z0 >= 0 && x0 < P.Width && z0 < P.Depth && this._inside[z0 * P.Width + x0];
  },
  /** Wall, tower or gate cells lie in all four directions (a breach that leaks the flood does not make the yard outside). */
  insideByRays(c) {
    const P = this.Plan;
    let hits = 0;
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let x = c[0] + d[0], z = c[1] + d[1]; x >= 0 && z >= 0 && x < P.Width && z < P.Depth; x += d[0], z += d[1]) {
        const k = P.Cells[z * P.Width + x];
        if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43)) { hits++; break; }
      }
    }
    return hits >= 4;
  },
  /** Inside the curtain: the courtyard flood when it holds; only when a breach leaks it, walled on all four sides. @param {number[]} c [x, z] */
  insideCourt(c) {
    if (this.insideWalls([0, 0, 0]) || this.insideWalls(this.Courtyard)) return this.insideWalls(this.cell(c[0] + 0.5, 0, c[1] + 0.5));
    return this.insideByRays(c);
  },
  /** A fort-local box as bounds [minX, minY, minZ, maxX, maxY, maxZ] (FortWindows.cs WorldBounds; the fort's frame is the identity). */
  worldBounds(centre, size) {
    return [centre[0] - size[0] / 2, centre[1] - size[1] / 2, centre[2] - size[2] / 2, centre[0] + size[0] / 2, centre[1] + size[1] / 2, centre[2] + size[2] / 2];
  },
  /** Nothing solid or drawn inside a fort-local axis-aligned box, apart from the named pieces (FortGimmicks.cs Clear). */
  clear(centre, size, ...allowed) {
    const w = this.worldBounds(centre, size);
    for (const p of fortPieces(this)) if (!allowed.includes(p.name) && boundsMeet(p.r, w)) return false;
    return true;
  },
  /** Clear, allowing every piece whose name starts with (or, for "merlon", ends with) one of the given words. */
  clearBut(centre, size, ...words) {
    const ok = (n) => words.some((x) => (x === 'merlon' ? n.endsWith(x) : n.startsWith(x)));
    const w = this.worldBounds(centre, size);
    for (const p of fortPieces(this)) if (!ok(p.name) && boundsMeet(p.r, w)) return false;
    return true;
  },

  // --- Wall galleries ---------------------------------------------------------------------------------------------
  /**
   * Along the inner face of the high curtain (cells 10/12) a stone walk 1.2, 0.9 or 0.6 m wide runs flush with the wall
   * walk on stepped corbels, wherever the yard beside it is open. In about two forts in five, two cells of one longer
   * run are a rotten timber stretch that gives way (Dungeon Systems' collapsing floor: a hook for a later phase).
   */
  wallGalleries() {
    const P = this.Plan, S = this.S, W = P.Width;
    this.GalleryCells = 0;
    if (this.Timber || P.Scenario === 'Daedric' || P.Special) return;   // specials keep their authored walks
    const top = 6.0, thick = 0.16;
    const rng = fortRng(this.LocationId * 13 + 5);
    const runs = [];   // { cells, n, width }
    const widest = (c, n) => [1.2, 0.9, 0.6].find((w) => this.galleryFits(c, n, w, top)) ?? 0;
    for (const along of [[1, 0], [0, 1]]) for (const n of [[along[1], along[0]], [-along[1], -along[0]]]) {
      const seen = new Set();
      for (let z = 0; z < P.Depth; z++) for (let x = 0; x < W; x++) {
        if (seen.has(z * W + x)) continue;
        const w = widest([x, z], n);
        if (w <= 0) continue;
        const cells = [];
        for (let c = [x, z]; !seen.has(c[1] * W + c[0]) && widest(c, n) === w; c = [c[0] + along[0], c[1] + along[1]]) { seen.add(c[1] * W + c[0]); cells.push(c); }
        runs.push({ cells, n, width: w });
      }
    }
    const long = runs.filter((r) => r.cells.length >= 5 && r.width >= 1.2);
    const rottenRun = long.length ? long[rngNext(rng, long.length)] : null;
    const rotten = rottenRun !== null && rng() < 0.4;
    // Decks are laid out first and built after, so corners are covered once.
    const decks = [];
    const sides = new Map();   // wall cell -> { c, list: [{ n, w }] }
    for (const r of runs) {
      const { cells, n, width } = r;
      for (const c of cells) { const k = runKey(c); if (!sides.has(k)) sides.set(k, { c, list: [] }); sides.get(k).list.push({ n, w: width }); }
      const cut = rotten && r === rottenRun ? Math.floor(cells.length / 2) - 1 : -1;   // two rotten cells in the middle
      const parts = cut < 0 ? [cells] : [cells.slice(0, cut), cells.slice(cut, cut + 2), cells.slice(cut + 2)];
      for (const part of parts) {
        if (!part.length) continue;
        const a = this.cell(part[0][0] + 0.5, 0, part[0][1] + 0.5), b = this.cell(part[part.length - 1][0] + 0.5, 0, part[part.length - 1][1] + 0.5);
        const mid = add(scl(add(a, b), 0.5), scl([n[0], 0, n[1]], S / 2 + width / 2)), length = len(sub(b, a)) + S;
        const size = n[0] === 0 ? [length, 0, width] : [width, 0, length];
        decks.push({ cells: part, n, width, weak: cut >= 0 && sameCell(part[0], cells[cut]), min: sub(mid, scl(size, 0.5)), max: add(mid, scl(size, 0.5)), top });
      }
    }
    // Outside corners: a wall cell with walks on two adjoining sides gets the square between them.
    for (const { c, list } of sides.values()) for (const p of list) for (const q of list) {
      if (p.n[0] === 0 || q.n[1] === 0) continue;   // p across x, q across z: each pair once
      const diag = [c[0] + p.n[0] + q.n[0], c[1] + p.n[1] + q.n[1]];
      if (this.kind(diag[0], diag[1]) !== 0 || !this.insideCourt(diag)) continue;
      const at = add(add(this.cell(c[0] + 0.5, 0, c[1] + 0.5), [p.n[0] * (S / 2 + p.w / 2), 0, 0]), [0, 0, q.n[1] * (S / 2 + q.w / 2)]);
      const size = [p.w, 0, q.w];
      if (!this.clear(add(at, [0, top - 0.3, 0]), [size[0] - 0.1, 0.5, size[2] - 0.1], 'Wall gallery deck', 'Wall gallery corbel')) continue;
      decks.push({ cells: [], n: p.n, width: p.w, weak: false, min: sub(at, scl(size, 0.5)), max: add(at, scl(size, 0.5)), top });
    }
    // Inside corners: the overlap is cut off the deck it crosses from side to side.
    for (let i = 0; i < decks.length; i++) for (let j = 0; j < i; j++) {
      const d = decks[i], e = decks[j];
      if (d.weak || e.weak) continue;
      const ix = Math.min(d.max[0], e.max[0]) - Math.max(d.min[0], e.min[0]), iz = Math.min(d.max[2], e.max[2]) - Math.max(d.min[2], e.min[2]);
      if (ix > 0.01 && iz > 0.01 && !trimBy(d, e)) trimBy(e, d);
    }
    // A run ending at a drum tower goes on to the drum (a separate piece just under the drum's deck).
    for (const d of decks.slice()) {
      if (d.weak || !d.cells.length) continue;
      const alongX = d.n[0] === 0, step = alongX ? [1, 0] : [0, 1], a = alongX ? 0 : 2, x = alongX ? 2 : 0;
      for (const sign of [-1, 1]) {
        const edge = sign < 0 ? d.cells[0] : d.cells[d.cells.length - 1], beyond = [edge[0] + sign * step[0], edge[1] + sign * step[1]];
        const t = P.Buildings.find((o) => o.Kind >= 30 && o.Kind <= 34 && beyond[0] >= o.X && beyond[0] < o.X + o.Width && beyond[1] >= o.Z && beyond[1] < o.Z + o.Depth);
        if (!t) continue;
        const style = this.styleOf(t);
        if (style === 'Square' || style === 'Machicolated' || style === 'RoundHollow') continue;
        const apothem = (Math.min(t.Width, t.Depth) * S) / 2;
        const radius = (style === 'Octagonal' ? apothem / Math.cos((22.5 * Math.PI) / 180) : style === 'DesertTaper' ? apothem * 0.86 : apothem) + 0.05;
        const tc = this.cell(t.X + t.Width / 2, 0, t.Z + t.Depth / 2);
        const across0 = Math.abs(d.min[x] - tc[x]), across1 = Math.abs(d.max[x] - tc[x]);
        const near = Math.min(across0, across1), far = Math.max(across0, across1);
        if (near >= radius) continue;
        const reach = Math.sqrt(radius * radius - (far < radius ? far * far : near * near));
        const end = sign > 0 ? d.max[a] : d.min[a], drum = tc[a] - sign * reach;
        if ((drum - end) * sign < 0.05) continue;
        // Two runs' pieces cross inside a corner drum: not at one height.
        const ext = { cells: [], n: d.n, width: d.width, weak: false, min: d.min.slice(), max: d.max.slice(), top: top - (alongX ? 0.015 : 0.025) };
        ext.min[a] = Math.min(end, drum); ext.max[a] = Math.max(end, drum);
        decks.push(ext);
      }
    }
    for (const d of decks) {
      if (d.max[0] - d.min[0] < 0.05 || d.max[2] - d.min[2] < 0.05) continue;   // cut away whole
      const n = [d.n[0], 0, d.n[1]], width = d.width, weak = d.weak, part = d.cells;
      const deckAt = add(scl(add(d.min, d.max), 0.5), [0, d.top - thick / 2, 0]), deckSize = [d.max[0] - d.min[0], thick, d.max[2] - d.min[2]];
      // A rotten stretch's pieces sit relative to its moving root (the C#'s MovingPart).
      const parent = weak ? { pos: deckAt, rot: QI } : null, o = weak ? scl(deckAt, -1) : [0, 0, 0], moving = weak ? 'gallery-rotten' : null;
      const name = weak ? 'Rotten wall gallery deck' : part.length ? 'Wall gallery deck' : d.top < top ? 'Wall gallery join' : 'Wall gallery corner';
      this.Box(name, add(o, deckAt), deckSize, weak ? 2 : 1, parent, null, { moving });
      for (const cell of part) {
        const c = this.cell(cell[0] + 0.5, 0, cell[1] + 0.5);
        if (!weak) {
          for (const st of [[width - 0.15, 0.32], [width * 0.55, 0.6]]) {   // stepped corbels under the slab
            const at = add(add(c, scl(n, S / 2 + st[0] / 2)), [0, top - thick - st[1] / 2 - (st[1] > 0.4 ? 0.32 : 0), 0]);
            this.Box('Wall gallery corbel', at, Math.abs(n[0]) > 0 ? [st[0], st[1], 0.55] : [0.55, st[1], st[0]], 0, null, null, { solid: false });
          }
          continue;
        }
        // A brace under each rotten cell: from the wall face 1.3 m down to the deck's outer edge.
        const foot = add(add(c, scl(n, S / 2 + 0.05)), [0, top - 1.3, 0]), head = add(add(c, scl(n, S / 2 + width - 0.15)), [0, top - thick, 0]);
        this.Box('Rotten wall gallery brace', add(o, scl(add(foot, head), 0.5)), [0.16, 0.16, len(sub(head, foot))], 2, parent, lookRotation(sub(head, foot)), { solid: false, moving });
      }
      this.GalleryCells += part.length;
      if (!weak) continue;
      this.RottenGallery = { at: deckAt, size: deckSize };
      // Dungeon Systems: a creaking touchplate and a collapsing floor (1 s) on the moving root.
      this.hooks.spots.push({ name: 'gallery-rotten', kind: 'collapse', moving, at: deckAt, size: deckSize, delay: 1.0, creak: 'gallery-creak' });
    }
    this.galleryDecks = decks.filter((d) => !d.weak && d.cells.length > 0 && d.max[0] - d.min[0] > 0.05 && d.max[2] - d.min[2] > 0.05);
    this.fillGalleryGaps(this.galleryDecks, thick);
  },

  /** A walk cell with open yard on side n, and room for the deck and its corbels there (the C#'s Fits). */
  galleryFits(c, n, width, top) {
    const S = this.S, k = this.kind(c[0], c[1]);
    if (k !== 10 && k !== 12) return false;
    if (this.kind(c[0] + n[0], c[1] + n[1]) !== 0) return false;
    if (!this.insideCourt([c[0] + n[0], c[1] + n[1]])) return false;
    // A cross wall with yard on both sides has its walk only on the side facing the keep.
    if (this.kind(c[0] - n[0], c[1] - n[1]) === 0 && this.insideCourt([c[0] - n[0], c[1] - n[1]])) {
      const keep = this.Plan.Buildings.find((b) => b.Kind === 38);
      const to = sub(keep ? this.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2) : [0, 0, 0], this.cell(c[0] + 0.5, 0, c[1] + 0.5));
      const facing = n[0] * to[0] + n[1] * to[2];
      if (facing < 0 || (facing === 0 && n[0] + n[1] < 0)) return false;
    }
    const deck = add(this.cell(c[0] + 0.5, 0, c[1] + 0.5), scl([n[0], 0, n[1]], S / 2 + width / 2 + 0.03));
    // The box stops 0.3 m short of the cell's ends: a tower's corner stone and string course stand that far out.
    const size = n[0] !== 0 ? [width - 0.1, 1.6, S - 0.6] : [S - 0.6, 1.6, width - 0.1];
    return this.clear(add(deck, [0, top - 0.6, 0]), size, 'Wall gallery deck', 'Wall gallery corbel', 'Tower merlon');
  },

  /** Walkable ground at a fort-local point, at about height y (a ray down from 0.6 m above). */
  walkAt(local, y) {
    const h = this.kit.raycast([local[0], y + 0.6, local[2]], DOWN, 1.0);
    return !!h && h.normal[1] > 0.6 && !h.box.name.endsWith('merlon') && Math.abs(h.point[1] - y) < 0.35;
  },

  /** A gallery that ends in the open with walk again within 2.2 m straight on is carried on to it, where nothing stands in the way. */
  fillGalleryGaps(decks, thick) {
    this.GalleryFills ??= 0;
    for (const d of decks) {
      const alongX = d.n[0] === 0, run = alongX ? RIGHT : FORWARD, across = alongX ? FORWARD : RIGHT;
      const mid = scl(add(d.min, d.max), 0.5);
      const half = (alongX ? d.max[0] - d.min[0] : d.max[2] - d.min[2]) / 2, wid = (alongX ? d.max[2] - d.min[2] : d.max[0] - d.min[0]) / 2;
      for (const sign of [-1, 1]) {
        const dir = scl(run, sign), end = add(mid, scl(dir, half));
        end[1] = d.top;
        // A wall face (merlons next to a tower are opened after this, and ladders in stairs go later: neither counts).
        if (this.kit.raycast(add(sub(end, scl(dir, 0.1)), [0, 0.4, 0]), dir, 0.5, (b) => b.name.endsWith('merlon') || b.name.includes('adder'))) continue;
        if (this.walkAt(add(end, scl(dir, 0.1)), d.top)) continue;   // joined already
        let reach = -1;
        for (let s = 0.15; s <= 2.2 && reach < 0; s += 0.15) {
          const p = add(end, scl(dir, s));
          if (this.walkAt(p, d.top) && (this.walkAt(add(p, scl(across, wid * 0.6)), d.top) || this.walkAt(sub(p, scl(across, wid * 0.6)), d.top))) reach = s;
        }
        if (reach < 0) continue;
        while (reach > 0.03 && this.walkAt(add(end, scl(dir, reach - 0.03)), d.top)) reach -= 0.03;
        const at = add(end, scl(dir, reach / 2));
        at[1] = 0;
        const size = alongX ? [reach, 0, wid * 2] : [wid * 2, 0, reach];
        // The ends stay 0.15 m clear of the check: a tower's corner stone and string course stand that far out of its face.
        const probe = alongX ? [Math.max(0.02, size[0] - 0.3), 0.5, Math.max(0.02, size[2] - 0.06)] : [Math.max(0.02, size[0] - 0.06), 0.5, Math.max(0.02, size[2] - 0.3)];
        const pc = add(at, [0, d.top + 0.3, 0]);
        if (!this.clear(pc, probe, 'Wall gallery deck', 'Wall gallery corbel', 'Wall gallery corner', 'Wall gallery join', 'Tower merlon', 'Curtain merlon', 'Banded corner stone', 'Tower string course')
          && !this.clearBut(pc, probe, 'Postern', 'Rampart stair', 'Wall gallery', 'merlon', 'Banded corner stone', 'Tower string course', 'Tower corner pier')) continue;
        // 1 cm under: where it meets another piece neither flickers.
        this.Box('Wall gallery fill', add(at, [0, d.top - 0.01 - thick / 2, 0]), [size[0], thick, size[2]], 1);
        this.GalleryFills++;
      }
    }
  },

  // --- Low-wall stairs ---------------------------------------------------------------------------------------------
  /** A low curtain (3.5 m, cells 11/13) meeting a tower or gatehouse top (6 m) gets a narrow stair up to the deck, one per wall run. */
  buildLowWallStairs() {
    const P = this.Plan, S = this.S;
    this.LowWallStairs ??= 0;
    if (this.Timber || P.Scenario === 'Daedric' || P.Special) return;
    const kind = (x, z) => this.kind(x, z);
    for (const b of P.Buildings.filter((t) => (t.Kind >= 30 && t.Kind <= 34) || (t.Kind >= 40 && t.Kind <= 43))) {
      const joins = new Map();   // side of the tower -> { d, cells } of wall cells against it
      for (let x = b.X - 1; x <= b.X + b.Width; x++) for (let z = b.Z - 1; z <= b.Z + b.Depth; z++) {
        const edgeX = x === b.X - 1 || x === b.X + b.Width, edgeZ = z === b.Z - 1 || z === b.Z + b.Depth;
        if (edgeX === edgeZ) continue;
        const k = kind(x, z);
        if (k !== 11 && k !== 13) continue;
        const d = edgeX ? [x < b.X ? 1 : -1, 0] : [0, z < b.Z ? 1 : -1];   // towards the tower
        const key = runKey(d);
        if (!joins.has(key)) joins.set(key, { d, cells: [] });
        joins.get(key).cells.push([x, z]);
      }
      for (const { d, cells: list } of joins.values()) {
        const dir = [d[0], 0, d[1]];
        // Contiguous wall cells against this side; one stair for each run of them, at its middle.
        const cells = list.slice().sort((p, q) => (d[0] !== 0 ? p[1] - q[1] : p[0] - q[0]));
        const runs = [];
        for (const c of cells) {
          const last = runs.length ? runs[runs.length - 1][runs[runs.length - 1].length - 1] : null;
          if (last && (d[0] !== 0 ? c[1] - last[1] : c[0] - last[0]) === 1) runs[runs.length - 1].push(c); else runs.push([c]);
        }
        for (const run of runs) {
          let mid = [0, 0, 0];
          for (const c of run) mid = add(mid, this.cell(c[0] + 0.5, 0, c[1] + 0.5));
          mid = scl(mid, 1 / run.length);
          const near = run[Math.floor(run.length / 2)], k2 = kind(near[0] - d[0], near[1] - d[1]), twoCells = k2 === 11 || k2 === 13;
          const topAt = add(add(mid, scl(dir, S / 2 + 0.6)), [0, 6.0, 0]), foot = add(sub(mid, scl(dir, twoCells ? S * 1.3 : S * 0.4)), [0, 3.5, 0]);
          this.Stairs('Low wall stair', foot, topAt, 0.9);
          this.LowWallStairs++;
        }
      }
    }
    this.buildLowToHighStairs(kind);
  },
  /** A low curtain running into a high one (no tower between): the same narrow stair onto the high wall top. */
  buildLowToHighStairs(kind) {
    const P = this.Plan, S = this.S;
    for (let z = 0; z < P.Depth; z++) for (let x = 0; x < P.Width; x++) {
      const k = kind(x, z);
      if ((k !== 11 && k !== 13) || this.rottenWalkCell(x, z)) continue;
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const h = kind(x + d[0], z + d[1]);
        if ((h !== 10 && h !== 12) || this.rottenWalkCell(x + d[0], z + d[1])) continue;
        const back = kind(x - d[0], z - d[1]), twoCells = back === 11 || back === 13;
        const dir = [d[0], 0, d[1]], mid = this.cell(x + 0.5, 0, z + 0.5);
        this.Stairs('Low wall stair', add(sub(mid, scl(dir, twoCells ? S * 1.3 : S * 0.4)), [0, 3.5, 0]), add(add(mid, scl(dir, S / 2 + 0.6)), [0, 6.0, 0]), 0.9);
        this.LowWallStairs++;
      }
    }
  },

  // --- Merlons opened onto walks ----------------------------------------------------------------------------------
  /** Takes a merlon away (the C# switched it off and destroyed it). */
  dropMerlon(b) {
    this.kit.drop((x) => x === b);
    this.MerlonsOpened = (this.MerlonsOpened ?? 0) + 1;
  },
  /** No tower merlon stands across a way onto a walk: each one with a walkable top just outside it, at deck height, goes. */
  openTowerMerlons() {
    this.openCurtainMerlonsAtTops();
    const P = this.Plan, kit = this.kit;
    const tops = P.Buildings.filter((b) => (b.Kind >= 30 && b.Kind <= 34) || (b.Kind >= 40 && b.Kind <= 43)).map((b) => this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2));
    // A low-wall stair is steep, so the probe below finds nothing under the merlon it ends at: those go by overlap.
    const stairs = kit.boxes.filter((s) => s.seen && s.name.startsWith('Low wall stair')).map((s) => { const r = kit.bounds(s); return [r[0] - 0.15, r[1] - 0.15, r[2] - 0.15, r[3] + 0.15, r[4] + 0.15, r[5] + 0.15]; });
    const merlons = kit.boxes.filter((r) => r.seen && (r.name === 'Tower merlon' || (r.name.endsWith(' merlon') && !r.name.startsWith('Curtain'))));
    for (const r of merlons) {
      const rb = kit.bounds(r);
      if (stairs.some((sb) => boundsMeet(sb, rb))) { this.dropMerlon(r); continue; }
      const at = [(rb[0] + rb[3]) / 2, (rb[1] + rb[4]) / 2, (rb[2] + rb[5]) / 2];
      if (at[1] < 5.5 || at[1] > 8 || !tops.length) continue;
      let c = tops[0], best = Infinity;
      for (const t of tops) { const dd = (t[0] - at[0]) ** 2 + (t[2] - at[2]) ** 2; if (dd < best) { best = dd; c = t; } }
      let out1 = [at[0] - c[0], 0, at[2] - c[2]];
      if (Math.abs(out1[0]) > Math.abs(out1[2]) * 1.5) out1 = [Math.sign(out1[0]), 0, 0];
      else if (Math.abs(out1[2]) > Math.abs(out1[0]) * 1.5) out1 = [0, 0, Math.sign(out1[2])];
      else { const l = Math.hypot(out1[0], out1[2]); out1 = l > 1e-5 ? [out1[0] / l, 0, out1[2] / l] : [0, 0, 0]; }
      const hit = kit.raycast(add(add(at, scl(out1, 0.8)), [0, 1.0, 0]), DOWN, 2.0);
      if (!hit || hit.box.name.endsWith('merlon')) continue;
      const deck = at[1] - (rb[4] - rb[1]) / 2;   // the merlon stands on the deck
      if (Math.abs(hit.point[1] - deck) > 1.0) continue;   // ground, a yard roof: not a walk
      this.dropMerlon(r);
    }
  },
  /** The wall's own merlons where it meets a tower or gatehouse (within a metre of its footprint) stand across the way on. */
  openCurtainMerlonsAtTops() {
    const P = this.Plan, S = this.S, kit = this.kit;
    const tops = P.Buildings.filter((b) => (b.Kind >= 30 && b.Kind <= 34) || (b.Kind >= 40 && b.Kind <= 43));
    const stairs = kit.boxes.filter((r) => r.seen && r.name.startsWith('Low wall stair')).map((r) => kit.bounds(r));
    for (const r of kit.boxes.filter((x) => x.seen && x.name === 'Curtain merlon')) {
      const rb = kit.bounds(r), at = r.c;
      const byTop = tops.some((b) => { const c = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2); return Math.abs(at[0] - c[0]) < (b.Width * S) / 2 + 1.0 && Math.abs(at[2] - c[2]) < (b.Depth * S) / 2 + 1.0; });
      if (!byTop && !stairs.some((sb) => boundsMeet(sb, rb)) && !this.walkBothSides(r)) continue;   // or a low-wall stair runs into it
      this.dropMerlon(r);
    }
  },
  /** A curtain merlon with walk on both sides of it (a junction, a gallery behind it) stands in the way. */
  walkBothSides(merlon) {
    const at = merlon.c, size = merlon.s, acrossX = size[0] < size[2];
    const axis = acrossX ? RIGHT : FORWARD, half = (acrossX ? size[0] : size[2]) / 2 + 0.3, foot = at[1] - size[1] / 2;
    for (const s of [-1, 1]) {
      const hit = this.kit.raycast(add([at[0], foot + 1.0, at[2]], scl(axis, s * half)), DOWN, 1.6);
      if (!hit || hit.normal[1] < 0.6 || hit.box.name.endsWith('merlon')) return false;
      if (Math.abs(hit.point[1] - foot) > 0.5) return false;
    }
    return true;
  },
  /** Pieces built after openTowerMerlons can put walk on both sides of a curtain merlon too; one last look. */
  lastMerlonSweep() {
    if (this.galleryDecks) this.fillGalleryGaps(this.galleryDecks, 0.16);   // again: a postern or stair head built after the galleries
    for (const c of this.kit.boxes.filter((b) => b.solid && b.name === 'Curtain merlon')) if (this.walkBothSides(c)) this.dropMerlon(c);
  },
  /**
   * A wall ladder leaning on the wall face under a gallery came up through the deck: every gallery piece over a ladder's
   * climb loses the stretch in front of the ladder, its full width (ladders are this.hooks.ladders: { at, height, yaw, width }).
   */
  cutGalleriesAtLadders() {
    const ladders = this.hooks.ladders.filter((l) => l.at && l.height > 0);
    this.GalleryLadderCuts ??= 0;
    if (!ladders.length) return;
    for (const piece of this.kit.boxes.filter((r) => r.seen && r.name.startsWith('Wall gallery') && !r.moving)) {
      const c = piece.c, s = piece.s, alongX = s[0] >= s[2], i = alongX ? 0 : 2;
      let spans = [[c[i] - s[i] / 2, c[i] + s[i] / 2]], hit = false;
      for (const ladder of ladders) {
        // The climb: the ladder's width plus 0.3 m each side, from its back to 1.0 m in front; the deck edge it leans on stays whole.
        const foot = ladder.at, lw = ladder.width ?? 0.6;
        if (c[1] + s[1] / 2 < foot[1] + 0.3 || c[1] - s[1] / 2 > foot[1] + ladder.height) continue;
        const turn = yawQ(ladder.yaw ?? 0), right = qrot(turn, RIGHT), front = qrot(turn, FORWARD);
        const rx = Math.abs(right[0]) * (lw / 2 + 0.3), rz = Math.abs(right[2]) * (lw / 2 + 0.3);
        const mid = add(foot, scl(front, 0.51)), fx = Math.abs(front[0]) * 0.49, fz = Math.abs(front[2]) * 0.49;
        const minX = mid[0] - rx - fx, maxX = mid[0] + rx + fx, minZ = mid[2] - rz - fz, maxZ = mid[2] + rz + fz;
        if (maxX <= c[0] - s[0] / 2 || minX >= c[0] + s[0] / 2 || maxZ <= c[2] - s[2] / 2 || minZ >= c[2] + s[2] / 2) continue;
        const cutLo = alongX ? minX : minZ, cutHi = alongX ? maxX : maxZ;
        hit = true;
        spans = spans.flatMap((p) => [[p[0], Math.min(p[1], cutLo)], [Math.max(p[0], cutHi), p[1]]]).filter((p) => p[1] - p[0] > 0.05);
      }
      if (!hit) continue;
      this.kit.drop((x) => x === piece);
      this.GalleryLadderCuts++;
      if (piece.name === 'Wall gallery corbel') continue;   // a corbel under the gap goes whole
      for (const p of spans) {
        const at = c.slice(), size = s.slice();
        at[i] = (p[0] + p[1]) / 2; size[i] = p[1] - p[0];
        this.Box(piece.name, at, size, piece.surface, null, null, { solid: piece.solid });
      }
    }
  },
};

