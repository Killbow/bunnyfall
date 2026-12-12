// BUNNYFALL: Forts of Daggerfall, the port of FortWindows.cs (keep windows). Mixed into FortLevel (fortLevel.js).
// Round-headed windows on the upper storeys of square keeps, two to each face, stacked in columns from storey to
// storey, sill 0.95 m above the floor. A window is cut only where nothing stands against the wall inside or out across
// it (a flight of stairs, furniture, a hall roof), so no opening looks onto the side of a stair or a wardrobe. Dressed
// stone frames each one: a sill, jamb quoins and an arch of voussoirs. The openings are glassless; an invisible bar
// stops anyone falling out. The round donjon has none.
import { add, scl, dot, lookRotation, UP, FORWARD, BACK, RIGHT, LEFT } from './fortKit.js';
import { KAREN_HARLING } from './fortSurfaces.js';

export const WINDOW_WIDTH = 0.9, WINDOW_RISE = 1.4, WINDOW_SILL = 0.95;
const KEEP_WALL_PIECES = new Set(['Keep west wall', 'Keep east wall', 'Keep north wall', 'Keep entry pier', 'Keep entry lintel']);
/** Keep storeys, as fortLevel.js keepLevel (kept here so the parts do not import their host). */
const keepLevel = (k) => (k <= 0 ? 0 : 0.2 + 4.4 * k);

/** Unity's Quaternion.LookRotation(forward, up). */
function lookRotationUp(f, up) {
  const fl = Math.hypot(f[0], f[1], f[2]);
  const z = [f[0] / fl, f[1] / fl, f[2] / fl];
  let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  const xl = Math.hypot(x[0], x[1], x[2]);
  if (xl < 1e-9) return lookRotation(f);
  x = [x[0] / xl, x[1] / xl, x[2] / xl];
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const m00 = x[0], m01 = y[0], m02 = z[0], m10 = x[1], m11 = y[1], m12 = z[1], m20 = x[2], m21 = y[2], m22 = z[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}

/** Axis-aligned bounds [minX, minY, minZ, maxX, maxY, maxZ] of a centre and size. */
const rect = (c, s) => [c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2, c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2];
const meets = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];
/** A vector's parts summed: the C#'s t * a + n * b + up * c with axis-aligned t and n. */
const mix = (...terms) => terms.reduce((acc, [v, k]) => add(acc, scl(v, k)), [0, 0, 0]);

export const windowParts = {
  keepWindows() {
    const P = this.Plan, S = this.S, kit = this.kit;
    if (P.KeepStyle === 'RoundDonjon') return;
    const b = P.Buildings.find((k) => k.Kind === 38);
    if (!b) return;
    const w = b.Width * S, d = b.Depth * S, p = this.cell(b.X + b.Width / 2, 0, b.Z + b.Depth / 2);
    // The C#'s LowerHangings moves banners and art hung on the keep's face below the first sill: hangings are not
    // drawn in this phase (hooks.spots), so there is nothing to move.
    const pieces = kit.boxes.filter((q) => KEEP_WALL_PIECES.has(q.name));
    const obstacles = this.windowObstacles(new Set(pieces));
    this.KeepWindowList ??= [];
    const r0 = WINDOW_WIDTH / 2, height = WINDOW_RISE + r0;
    const cuts = new Map();   // piece -> [along0, along1, sill, top]
    for (const n of [LEFT, RIGHT, BACK, FORWARD]) {
      const xFace = Math.abs(n[0]) > 0.5, t = xFace ? FORWARD : RIGHT;
      const half = xFace ? w / 2 : d / 2, length = xFace ? d : w;
      const plane = add(p, scl(n, half - 0.35));
      for (const along of [-length / 4, length / 4]) for (let k = 1; k < this.KeepFloorCount; k++) {
        const sill = keepLevel(k) + WINDOW_SILL, top = sill + height;
        const centre = add(add(plane, scl(t, along)), [0, (sill + top) / 2, 0]);
        // Room round it from the sill up: 0.75 m either side, about a metre into the room and half a metre out from
        // the face (a rail or chest lower than the sill does not block a window).
        const size = add(xFace ? [2.05, 0, 1.5] : [1.5, 0, 2.05], [0, height + 0.05, 0]);
        const clear = rect(add(add(centre, scl(n, -0.15)), [0, 0.075, 0]), size);
        if (obstacles.some((o) => meets(o, clear))) continue;
        const a = dot(centre, t);
        const piece = pieces.find((q) => {
          const c = q.c, s = q.s;
          return Math.abs(dot(add(c, scl(plane, -1)), n)) < 0.05 && Math.abs(dot(s, n)) < 0.75
            && dot(c, t) - dot(s, t) / 2 < a - r0 - 0.3 && dot(c, t) + dot(s, t) / 2 > a + r0 + 0.3
            && c[1] - s[1] / 2 < sill - 0.3 && c[1] + s[1] / 2 > top + 0.3;
        });
        if (!piece) continue;
        if (!cuts.has(piece)) cuts.set(piece, []);
        cuts.get(piece).push([a - r0, a + r0, sill, top]);
        this.KeepWindowList.push({ Centre: centre, Outward: n, Storey: k });
      }
    }
    for (const [piece, holes] of cuts) this.cutWindows(piece, holes);
    for (const win of this.KeepWindowList) this.frameWindow(win);
  },

  /**
   * What may stand against a keep wall, as bounds: every drawn box and mesh but the wall pieces and corner stones,
   * the classic models and flats (their sizes guessed: the C# read them from the game's meshes), and the ladders.
   */
  windowObstacles(pieces) {
    const kit = this.kit, out = [];
    for (const b of kit.boxes) if (b.seen && !pieces.has(b) && b.name !== 'Banded corner stone') out.push(kit.bounds(b));
    for (const m of kit.meshes) {
      if (!m.seen) continue;
      const r = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < m.p.length; i++) { const a = i % 3; if (m.p[i] < r[a]) r[a] = m.p[i]; if (m.p[i] > r[3 + a]) r[3 + a] = m.p[i]; }
      out.push(r);
    }
    for (const m of kit.models) out.push(rect(add(m.at, [0, 1, 0]), [m.width, 2, m.width]));
    for (const f of kit.flats) out.push(rect(add(f.at, [0, 0.6, 0]), [0.8, 1.2, 0.8]));
    for (const l of this.hooks.ladders) {
      if (!l?.at || !(l.height > 0)) continue;
      const hw = (l.width ?? 0.6) / 2 + 0.035;
      out.push([l.at[0] - hw, l.at[1], l.at[2] - hw, l.at[0] + hw, l.at[1] + l.height, l.at[2] + hw]);
    }
    return out;
  },

  /**
   * Rebuilds one wall box around its openings: full-height piers between window columns, and in each column the
   * masonry below, between and above the openings; a stepped arch fills each opening's head.
   */
  cutWindows(piece, holes) {
    const c = piece.c, s = piece.s, alongX = s[0] > s[2];
    const t = alongX ? RIGHT : FORWARD, n = alongX ? FORWARD : RIGHT;
    const thick = alongX ? s[2] : s[0], depth = dot(c, n), lo = dot(c, t) - dot(s, t) / 2, hi = lo + dot(s, t);
    const bottom = c[1] - s[1] / 2, roof = c[1] + s[1] / 2;
    const surface = this.Plan.Special === 'Karen' ? KAREN_HARLING : piece.name === 'Keep entry lintel' ? 1 : 0;
    const name = piece.name;
    const part = (a0, a1, y0, y1) => {
      if (a1 - a0 < 0.005 || y1 - y0 < 0.005) return;
      this.Box(name, mix([t, (a0 + a1) / 2], [n, depth], [UP, (y0 + y1) / 2]), mix([t, a1 - a0], [n, thick], [UP, y1 - y0]), surface);
    };
    // Columns: holes grouped by their left edge (to the centimetre), in order along the wall; each column keeps the
    // order its holes were found in for its first, and climbs by sill.
    const columns = new Map();
    for (const h of holes) { const key = Math.round(h[0] * 100); if (!columns.has(key)) columns.set(key, []); columns.get(key).push(h); }
    let cursor = lo;
    for (const key of [...columns.keys()].sort((x, y) => x - y)) {
      const column = columns.get(key), first = column[0];
      part(cursor, first[0], bottom, roof);
      let y = bottom;
      for (const h of [...column].sort((u, v) => u[2] - v[2])) {
        part(h[0], h[1], y, h[2]);
        y = h[3];
        // The arch: six slices of masonry stepping down to the round head.
        const r0 = (h[1] - h[0]) / 2, spring = h[3] - r0, mid = (h[0] + h[1]) / 2;
        for (let i = 0; i < 6; i++) {
          const a0 = h[0] + (i * r0) / 3, a1 = a0 + r0 / 3, u = (a0 + a1) / 2 - mid;
          part(a0, a1, spring + Math.sqrt(Math.max(0, r0 * r0 - u * u)), h[3]);
        }
      }
      part(first[0], first[1], y, roof);
      cursor = first[1];
    }
    part(cursor, hi, bottom, roof);
    this.kit.boxes = this.kit.boxes.filter((q) => q !== piece);
  },

  /**
   * Dressed stone round an opening. No frame face shares a plane with the wall: every stone reaches 2 cm into the
   * opening past the cut wall, the sill's top stands 2 cm above the masonry under it, and the frame stands 5 cm proud
   * of both faces.
   */
  frameWindow(win) {
    const n = win.Outward, na = [Math.abs(n[0]), 0, Math.abs(n[2])], t = Math.abs(n[0]) > 0.5 ? FORWARD : RIGHT;
    const inset = 0.02, deep = 0.7 + 0.1;
    const r0 = WINDOW_WIDTH / 2, sill = win.Centre[1] - (WINDOW_RISE + r0) / 2, spring = sill + WINDOW_RISE, ledge = sill + inset;
    const foot = [win.Centre[0], 0, win.Centre[2]];
    this.Box('Keep window sill', add(foot, mix([UP, ledge - 0.08], [n, 0.06])), mix([t, WINDOW_WIDTH + 0.5], [na, deep + 0.12], [UP, 0.16]), 1);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      // Quoins, alternately long and short, from the sill to the arch's spring.
      const wide = (i % 2 === 0 ? 0.3 : 0.2) + inset, y0 = ledge + (i * (spring - ledge)) / 3, tall = (spring - ledge) / 3 - 0.02;
      this.Box('Keep window jamb', add(foot, mix([t, side * (r0 - inset + wide / 2)], [UP, y0 + 0.01 + tall / 2])), mix([t, wide], [na, deep], [UP, tall]), 1, null, null, { solid: false });
    }
    for (let i = 0; i < 7; i++) {
      const angle = (((i + 0.5) * 180) / 7) * (Math.PI / 180), radial = mix([t, Math.cos(angle)], [UP, Math.sin(angle)]);
      this.Box('Keep window voussoir', add(add(foot, [0, spring, 0]), scl(radial, r0 - inset + 0.13)), [(Math.PI * (r0 + 0.12)) / 7 - 0.025, 0.26, deep], 1, null,
        lookRotationUp(n, radial), { solid: false });
    }
    // The invisible bar across the opening.
    this.Box('Keep window bar', win.Centre, [WINDOW_WIDTH, WINDOW_RISE + r0, 0.1], 1, null, lookRotation(n)).seen = false;
  },
};
// The C# names, for the parts that call them so.
windowParts.KeepWindows = windowParts.keepWindows;
