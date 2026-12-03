// @ts-check
import { EQUIP_SLOTS } from '../characters/equip.js';
import { backPieceShade, smoothEdges } from './dollBackPieces.js';

export const DOLL_BACK_DARK = 0.62;
export const DOLL_BACK_TOP_LIGHT = 0.16;
export const DOLL_BACK_OUTLINE = 0.45;
export const DOLL_BACK_SEAM = 0.78;
export const DOLL_BACK_SMOOTH = 2;
export const DOLL_BACK_BODY_PX = 9;
export const DOLL_BACK_PIECE_PX = 4;
export const DOLL_BACK_HELM_SHARE = 0.08;
export const DOLL_BACK_HAND_REACH = 16;
export const DOLL_BACK_HAND_WIDTH = 14;
export const DOLL_BACK_SKIN_NEAR = 0.12;
export const DOLL_BACK_WELD_CLOTH = 0.1;
// With a grey back piece: how much of the procedural depth shading stays, and how strongly the piece's own shading shows.
export const DOLL_BACK_PIECE_DEPTH = 0.35;
export const DOLL_BACK_PIECE_GRAIN = 0.9;
// Rows either side averaged into a layer's edges before a piece is fitted, so a sleeve or a hand jutting out on one
// row doesn't bend the piece's folds.
export const DOLL_BACK_EDGE_SMOOTH = 10;
const LAID = 254;

export function dollPieceKind(/** @type {number} */ slot) {
  if (slot === EQUIP_SLOTS.Cloak1 || slot === EQUIP_SLOTS.Cloak2) return 'cloak';
  if (slot === EQUIP_SLOTS.RightHand || slot === EQUIP_SLOTS.LeftHand) return 'weapon';
  return 'item';
}

/**
 * @param {Uint8Array} out
 * @param {number} w
 * @param {number} h
 */
export function createDollTracker(out, w, h) {
  const owner = new Int16Array(w * h).fill(-1);
  const beneath = new Int16Array(w * h).fill(-1);
  /** @type {string[]} */
  const kinds = [];
  /** @type {(string | null)[]} */
  const pieces = [];
  // Each layer's own outline (the pixels its blit wrote, covered later or not): left and right edge on every row.
  /** @type {Int16Array[]} */
  const spans = [];
  // Between layers a written pixel's alpha is LAID, since a blit writes 255 and 255 then means not written.
  const settle = () => { for (let i = 3; i < out.length; i += 4) if (out[i] === 255) out[i] = LAID; };
  settle();
  return {
    owner, beneath, kinds, pieces, spans, w, h,
    mark(/** @type {string} */ kind, /** @type {string | null} */ piece = null) {
      const k = kinds.length;
      kinds.push(kind);
      pieces.push(piece);
      const span = new Int16Array(h * 2).fill(-1);
      spans.push(span);
      for (let p = 0, i = 3; p < owner.length; p++, i += 4) {
        if (out[i] === 255) { const y = (p / w) | 0, x = p - y * w; if (span[y * 2] < 0) span[y * 2] = x; span[y * 2 + 1] = x; }
        // A layer is the pixels its blit wrote, not those whose color changed, or armor over skin speckles.
        if (out[i] === 255) { if (kind === 'weapon' && owner[p] >= 0 && kinds[owner[p]] !== 'weapon') beneath[p] = owner[p]; owner[p] = k; }
        else if (out[i] === 0) owner[p] = -1;
      }
      settle();
    },
    finish() { for (let i = 3; i < out.length; i += 4) if (out[i] === LAID) out[i] = 255; },
  };
}

/**
 * @param {Uint8Array} out
 * @param {ReturnType<typeof createDollTracker>} track
 * @param {Map<string, import('./dollBackPieces.js').BackPiece>} [art]  grey back pieces by key (see dollBackPieces.js)
 */
export function dollBackPixels(out, track, art = new Map()) {
  const { owner, kinds, pieces, spans, w, h } = track;
  const n = kinds.length;
  const skin = (/** @type {number} */ k) => kinds[k] === 'body' || kinds[k] === 'weld' || kinds[k] === 'head';
  const at = (/** @type {number} */ x, /** @type {number} */ y) => (x < 0 || y < 0 || x >= w || y >= h || !out[(y * w + x) * 4 + 3] ? -2 : owner[y * w + x]);
  const shown = (/** @type {number} */ p) => out[p * 4 + 3] > 0;
  const edge = (/** @type {number} */ x, /** @type {number} */ y) => at(x, y) !== -2 && (at(x - 1, y) === -2 || at(x + 1, y) === -2 || at(x, y - 1) === -2 || at(x, y + 1) === -2);

  const sum = new Float64Array(n * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x, k = owner[p];
      if (k < 0 || !shown(p)) continue;
      // A head is coloured by the ring just inside its edge (its hair or fur), not the edge, which on a drawn race doll
      // is a dark outline.
      if (kinds[k] === 'head' && (edge(x, y) || !(edge(x - 1, y) || edge(x + 1, y) || edge(x, y - 1) || edge(x, y + 1)))) continue;
      sum[k * 4] += out[p * 4]; sum[k * 4 + 1] += out[p * 4 + 1]; sum[k * 4 + 2] += out[p * 4 + 2]; sum[k * 4 + 3] += 1;
    }
  }
  const avg = new Float64Array(n * 4);
  for (let k = 0; k < n; k++) {
    const c = sum[k * 4 + 3] || 1;
    const r = sum[k * 4] / c, g = sum[k * 4 + 1] / c, b = sum[k * 4 + 2] / c;
    avg[k * 4] = r; avg[k * 4 + 1] = g; avg[k * 4 + 2] = b; avg[k * 4 + 3] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const from = Int16Array.from(owner);
  const bodyK = kinds.indexOf('body');
  if (bodyK >= 0) {
    const S = avg[bodyK * 4] + avg[bodyK * 4 + 1] + avg[bodyK * 4 + 2] || 1;
    const near = (/** @type {number} */ p) => {
      const s2 = out[p * 4] + out[p * 4 + 1] + out[p * 4 + 2] || 1;
      return Math.abs(out[p * 4] / s2 - avg[bodyK * 4] / S) + Math.abs(out[p * 4 + 1] / s2 - avg[bodyK * 4 + 1] / S) + Math.abs(out[p * 4 + 2] / s2 - avg[bodyK * 4 + 2] / S) < DOLL_BACK_SKIN_NEAR;
    };
    for (let k = 0; k < n; k++) {
      if (kinds[k] !== 'weld') continue;
      let r = 0, g = 0, b = 0, c = 0, all = 0;
      for (let p = 0; p < owner.length; p++) {
        if (owner[p] !== k || !shown(p)) continue;
        all++;
        if (near(p)) { from[p] = bodyK; continue; }
        r += out[p * 4]; g += out[p * 4 + 1]; b += out[p * 4 + 2]; c++;
      }
      if (c < all * DOLL_BACK_WELD_CLOTH) { for (let p = 0; p < owner.length; p++) if (owner[p] === k) from[p] = bodyK; continue; }
      if (c) { avg[k * 4] = r / c; avg[k * 4 + 1] = g / c; avg[k * 4 + 2] = b / c; avg[k * 4 + 3] = 0.299 * avg[k * 4] + 0.587 * avg[k * 4 + 1] + 0.114 * avg[k * 4 + 2]; }
    }
  }
  const headK = kinds.indexOf('head');
  if (headK >= 0) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let p = 0; p < owner.length; p++) {
      if (owner[p] !== headK) continue;
      const x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 >= 0) {
      const count = new Int32Array(n);
      // Only a helm may cover the head: a shirt's collar inside a tall head's box (long hair, ears) is not one.
      const helmish = (/** @type {number} */ k) => kinds[k] === 'item' && (pieces[k] == null || /** @type {string} */ (pieces[k]).startsWith('helm-'));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = owner[y * w + x]; if (k >= 0 && helmish(k)) count[k]++; }
      let helm = -1;
      for (let k = 0; k < n; k++) if (count[k] > (helm < 0 ? 0 : count[helm])) helm = k;
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const cover = helm >= 0 && count[helm] >= area * DOLL_BACK_HELM_SHARE ? helm : headK;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = y * w + x; if (from[p] >= 0 && (skin(from[p]) || from[p] === cover)) from[p] = cover; }
    }
  }
  const cloaks = [];
  for (let k = 0; k < n; k++) if (kinds[k] === 'cloak') cloaks.push(k);
  if (cloaks.length) {
    const outer = cloaks[cloaks.length - 1];
    const isCloak = (/** @type {number} */ k) => k >= 0 && (kinds[k] === 'cloak' || kinds[k] === 'lining');
    let top = -1;
    for (let y = 0; y < h && top < 0; y++) for (let x = 0; x < w; x++) if (owner[y * w + x] === outer) { top = y; break; }
    const L = new Int32Array(h).fill(-1), R = new Int32Array(h).fill(-1);
    for (let y = Math.max(0, top); top >= 0 && y < h; y++) {
      for (let x = 0; x < w; x++) if (isCloak(owner[y * w + x])) { if (L[y] < 0) L[y] = x; R[y] = x; }
    }
    let last = -1;
    for (let y = h - 1; y >= 0 && last < 0; y--) if (L[y] >= 0) last = y;
    let l = w, r = -1;
    for (let y = Math.max(0, top); top >= 0 && y <= last; y++) {
      if (L[y] >= 0) { l = Math.min(l, L[y]); r = Math.max(r, R[y]); }
      if (r < 0) continue;
      for (let x = l; x <= r; x++) {
        const p = y * w + x, k = from[p];
        if (k < 0 || kinds[k] === 'weapon' || k === headK) continue;
        if (!isCloak(owner[p]) && !(skin(k) || kinds[k] === 'item')) continue;
        from[p] = outer;
      }
    }
    for (let p = 0; p < from.length; p++) if (from[p] >= 0 && kinds[from[p]] === 'lining') from[p] = outer;
  }

  const { beneath } = track;
  for (let p = 0; p < from.length; p++) if (from[p] >= 0 && kinds[from[p]] === 'weapon' && beneath[p] >= 0) from[p] = beneath[p];
  const cloth = (/** @type {number} */ k) => k >= 0 && (kinds[k] === 'item' || kinds[k] === 'cloak' || kinds[k] === 'lining');
  const fill = Int16Array.from(from);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x, k = from[p];
      if (k < 0 || k === headK || !skin(k)) continue;
      const seek = (/** @type {number} */ dx) => {
        for (let d = 1; d <= DOLL_BACK_HAND_REACH; d++) {
          const xx = x + dx * d;
          if (xx < 0 || xx >= w || !shown(y * w + xx)) return null;
          const kk = from[y * w + xx];
          if (cloth(kk)) return { k: kk, d };
          if (kk < 0 || !skin(kk)) return null;
        }
        return null;
      };
      let run = 1;
      for (let xx = x - 1; xx >= 0 && from[y * w + xx] >= 0 && skin(from[y * w + xx]) && from[y * w + xx] !== headK; xx--) run++;
      for (let xx = x + 1; xx < w && from[y * w + xx] >= 0 && skin(from[y * w + xx]) && from[y * w + xx] !== headK; xx++) run++;
      if (run > DOLL_BACK_HAND_WIDTH) continue;
      const l = seek(-1), r = l ? seek(1) : null;
      if (l && r) fill[p] = l.d <= r.d ? l.k : r.k;
    }
  }
  from.set(fill);

  for (let pass = 0; pass < DOLL_BACK_SMOOTH; pass++) {
    const next = Int16Array.from(from);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (from[p] < 0 || !shown(p)) continue;
        const votes = new Map();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const q = p + dy * w + dx, k = from[q];
          if (k >= 0 && shown(q)) votes.set(k, (votes.get(k) ?? 0) + 1);
        }
        let best = from[p], most = votes.get(best) ?? 0;
        for (const [k, v] of votes) if (v > most + 1) { best = k; most = v; }
        next[p] = best;
      }
    }
    from.set(next);
  }
  const top = new Int32Array(n).fill(h), bottom = new Int32Array(n).fill(-1);
  for (let p = 0; p < from.length; p++) {
    const k = from[p];
    if (k < 0 || !shown(p)) continue;
    const y = (p / w) | 0;
    if (y < top[k]) top[k] = y; if (y > bottom[k]) bottom[k] = y;
  }
  const inside = (/** @type {(p: number, q: number) => boolean} */ same) => {
    const d = new Float32Array(w * h);
    const BIG = 1e6;
    for (let p = 0; p < d.length; p++) d[p] = shown(p) ? BIG : 0;
    const step = (/** @type {number} */ p, /** @type {number} */ q, /** @type {number} */ c) => {
      if (d[p] === 0) return;
      const v = same(p, q) ? d[q] + c : c;
      if (v < d[p]) d[p] = v;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!d[p]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { d[p] = 3; continue; }
      step(p, p - 1, 3); step(p, p - w, 3); step(p, p - w - 1, 4); step(p, p - w + 1, 4);
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const p = y * w + x;
      if (!d[p] || x === 0 || y === 0 || x === w - 1 || y === h - 1) continue;
      step(p, p + 1, 3); step(p, p + w, 3); step(p, p + w + 1, 4); step(p, p + w - 1, 4);
    }
    return d;
  };
  // A grey piece is fitted to its layer's own outline: rows top to bottom, and on each row its left to right edge,
  // read mirrored, since the back is the front seen from behind.
  // The outline is the layer's own pixels joined with every pixel painted as it (a cloak's lining, a helm's cover of
  // the head), so no painted row is left without an edge to fit to.
  const fit = spans.map((s) => Int16Array.from(s));
  for (let p = 0; p < from.length; p++) {
    const k = from[p];
    if (k < 0 || !shown(p)) continue;
    const y = (p / w) | 0, x = p - y * w, f = fit[k];
    if (f[y * 2] < 0 || x < f[y * 2]) f[y * 2] = x;
    if (x > f[y * 2 + 1]) f[y * 2 + 1] = x;
  }
  for (const f of fit) smoothEdges(f, h, DOLL_BACK_EDGE_SMOOTH);
  const rowTop = new Int32Array(n).fill(-1), rowBottom = new Int32Array(n).fill(-1);
  for (let k = 0; k < n; k++) {
    const s = fit[k];
    for (let y = 0; y < h; y++) if (s[y * 2] >= 0) { if (rowTop[k] < 0) rowTop[k] = y; rowBottom[k] = y; }
  }
  const pieceShade = (/** @type {import('./dollBackPieces.js').BackPiece} */ pc, /** @type {number} */ k, /** @type {number} */ x, /** @type {number} */ y) => {
    const s = fit[k];
    const t = rowTop[k], b = rowBottom[k];
    let l = s[y * 2], r = s[y * 2 + 1];
    if (l < 0) { l = x; r = x; }
    if (pc.split) {
      // A pair drawn as one layer (both gloves): each run of the layer on the row gets the whole piece.
      l = x; r = x;
      while (l > 0 && from[y * w + l - 1] === k) l--;
      while (r < w - 1 && from[y * w + r + 1] === k) r++;
    }
    const u = r > l ? (r - x) / (r - l) : 0.5;
    const v = b > t ? (y - t) / (b - t) : 0.5;
    const reach = Math.max(0, Math.round((pc.bottom - pc.top) / Math.max(1, b - t) / 2));
    const g = backPieceShade(pc, u, v, reach);
    return Math.min(1.8, Math.max(0.25, 1 + DOLL_BACK_PIECE_GRAIN * (g - 1)));
  };
  const inFigure = inside((p, q) => shown(q));
  const inPiece = inside((p, q) => shown(q) && from[q] === from[p]);
  const ease = (/** @type {number} */ t) => { const u = Math.min(1, Math.max(0, t)); return 1 - (1 - u) * (1 - u); };
  const back = new Uint8Array(out.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const q = y * w + x, i = q * 4, o = (y * w + (w - 1 - x)) * 4;
      const a = out[i + 3];
      if (!a) continue;
      const k = from[q];
      if (k < 0) { back[o] = out[i]; back[o + 1] = out[i + 1]; back[o + 2] = out[i + 2]; back[o + 3] = a; continue; }
      const body = ease(inFigure[q] / (3 * DOLL_BACK_BODY_PX)), piece = ease(inPiece[q] / (3 * DOLL_BACK_PIECE_PX));
      const above = bottom[k] > top[k] ? (y - top[k]) / (bottom[k] - top[k]) : 0.5;
      let light = DOLL_BACK_DARK + (1 - DOLL_BACK_DARK) * (0.55 * body + 0.45 * piece);
      light *= 1 + DOLL_BACK_TOP_LIGHT * (0.5 - above);
      const pc = pieces[k] ? art.get(/** @type {string} */ (pieces[k])) : undefined;
      if (pc) light = (1 - DOLL_BACK_PIECE_DEPTH + DOLL_BACK_PIECE_DEPTH * light) * pieceShade(pc, k, x, y);
      if (inFigure[q] <= 3) light *= DOLL_BACK_OUTLINE;
      else if ((y > 0 && from[q - w] !== k) || (x > 0 && from[q - 1] !== k)) light *= DOLL_BACK_SEAM;
      back[o] = Math.min(255, avg[k * 4] * light); back[o + 1] = Math.min(255, avg[k * 4 + 1] * light); back[o + 2] = Math.min(255, avg[k * 4 + 2] * light);
      back[o + 3] = a;
    }
  }
  return back;
}
