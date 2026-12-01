// @ts-check
// R8 ABILITY ICONS, PIXEL STYLE: the same engraved weapon, race or utility sign and action badge as ui/abilityIcon.js,
// drawn as 32 x 32 pixel art in the ability family's ramp (combat/abilities/abilityRamps.js): a dithered plate with a
// bevelled rim, the sign lit from the top left with a dark outline, the action in a round badge, gold for capstones.
// The pixels are worked out without the DOM (abilityPixelIconPixels); abilityPixelIconUrl turns them into a PNG.

const SIZE = 32;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** '#rrggbb' to [r, g, b]. @param {string} h */
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/**
 * An SVG path's outline as polylines (M L H V Q T C A Z, absolute and relative), curves flattened.
 * @param {string} d @returns {number[][][]}
 */
export function pathPolylines(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) ?? [];
  /** @type {number[][][]} */
  const out = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, prev = '';
  /** @type {number[][]} */
  let cur = [];
  const num = () => +tokens[i++];
  const start = (/** @type {number} */ nx, /** @type {number} */ ny) => { if (cur.length > 1) out.push(cur); cur = [[nx, ny]]; x = sx = nx; y = sy = ny; };
  const to = (/** @type {number} */ nx, /** @type {number} */ ny) => { cur.push([nx, ny]); x = nx; y = ny; };
  const quad = (/** @type {number} */ qx, /** @type {number} */ qy, /** @type {number} */ ex, /** @type {number} */ ey) => {
    const x0 = x, y0 = y;
    for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; to(u * u * x0 + 2 * u * t * qx + t * t * ex, u * u * y0 + 2 * u * t * qy + t * t * ey); }
    cx = qx; cy = qy;
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': start(num() + ox, num() + oy); cmd = rel ? 'l' : 'L'; break;
      case 'L': to(num() + ox, num() + oy); break;
      case 'H': to(num() + ox, y); break;
      case 'V': to(x, num() + oy); break;
      case 'Z': to(sx, sy); start(sx, sy); break;
      case 'Q': { const qx = num() + ox, qy = num() + oy; quad(qx, qy, num() + ox, num() + oy); break; }
      case 'T': { const smooth = /[QT]/i.test(prev); quad(smooth ? 2 * x - cx : x, smooth ? 2 * y - cy : y, num() + ox, num() + oy); break; }
      case 'C': {
        const x1 = num() + ox, y1 = num() + oy, x2 = num() + ox, y2 = num() + oy, ex = num() + ox, ey = num() + oy, x0 = x, y0 = y;
        for (let k = 1; k <= 10; k++) {
          const t = k / 10, u = 1 - t;
          to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey);
        }
        break;
      }
      case 'A': {
        let rx = Math.abs(num()), ry = Math.abs(num());
        const phi = (num() * Math.PI) / 180, large = num(), sweep = num(), ex = num() + ox, ey = num() + oy;
        const x0 = x, y0 = y, c = Math.cos(phi), s = Math.sin(phi);
        if (!rx || !ry) { to(ex, ey); break; }
        const dx = (x0 - ex) / 2, dy = (y0 - ey) / 2, x1 = c * dx + s * dy, y1 = -s * dx + c * dy;
        const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
        if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
        const sign = large === sweep ? -1 : 1, num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
        const k = sign * Math.sqrt(Math.max(0, num2 / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
        const ccx = k * (rx * y1) / ry, ccy = -k * (ry * x1) / rx;
        const mx = c * ccx - s * ccy + (x0 + ex) / 2, my = s * ccx + c * ccy + (y0 + ey) / 2;
        const ang = (/** @type {number} */ ux, /** @type {number} */ uy, /** @type {number} */ vx, /** @type {number} */ vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        const a1 = ang(1, 0, (x1 - ccx) / rx, (y1 - ccy) / ry);
        let da = ang((x1 - ccx) / rx, (y1 - ccy) / ry, (-x1 - ccx) / rx, (-y1 - ccy) / ry);
        if (!sweep && da > 0) da -= 2 * Math.PI;
        if (sweep && da < 0) da += 2 * Math.PI;
        const n = Math.max(4, Math.ceil(Math.abs(da) / 0.2));
        for (let j = 1; j <= n; j++) {
          const a = a1 + (da * j) / n, px = rx * Math.cos(a), py = ry * Math.sin(a);
          to(c * px - s * py + mx, s * px + c * py + my);
        }
        break;
      }
      default: i++;
    }
    prev = cmd;
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/**
 * Pixels within `half` px of a stroked path, after `map` (path units to icon pixels).
 * @param {Uint8Array} mask @param {string} d @param {(p: number[]) => number[]} map @param {number} half
 */
function strokeInto(mask, d, map, half) {
  if (!d) return;
  const segs = [];
  for (const line of pathPolylines(d)) {
    const pts = line.map(map);
    for (let k = 1; k < pts.length; k++) segs.push([pts[k - 1], pts[k]]);
    if (pts.length === 1) segs.push([pts[0], pts[0]]);
  }
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    const x = px + 0.5, y = py + 0.5;
    for (const [[ax, ay], [bx, by]] of segs) {
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
      if ((ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2 <= half * half) { mask[py * SIZE + px] = 1; break; }
    }
  }
}

/** A 2D affine as [a, b, c, d, e, f] (SVG matrix order). */
const affine = (/** @type {number[]} */ m) => (/** @type {number[]} */ [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const then = (/** @type {number[]} */ outer, /** @type {number[]} */ inner) => [
  outer[0] * inner[0] + outer[2] * inner[1], outer[1] * inner[0] + outer[3] * inner[1],
  outer[0] * inner[2] + outer[2] * inner[3], outer[1] * inner[2] + outer[3] * inner[3],
  outer[0] * inner[4] + outer[2] * inner[5] + outer[4], outer[1] * inner[4] + outer[3] * inner[5] + outer[5]];
const EMBLEM = [0.87, 0, 0, 0.87, 2, 1];                // the SVG icon's translate(2 1) scale(.87)
const BADGE = then([1, 0, 0, 1, 17, 15], [0.8, 0, 0, 0.8, 1.3, 1.3]);

/**
 * @typedef {{ ramp: readonly string[], frame?: readonly string[], emblems: { d: string, m?: number[] }[], accent?: string, action?: string, pips: number }} IconParts
 * @param {IconParts} parts @returns {Uint8ClampedArray} 32 x 32 RGBA
 */
export function abilityPixelIconPixels(parts) {
  const C = parts.ramp.map(rgb), G = (parts.frame ?? parts.ramp).map(rgb), capstone = !!parts.frame;
  const out = new Uint8ClampedArray(SIZE * SIZE * 4);
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number[]} */ c) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    out.set([c[0], c[1], c[2], 255], (y * SIZE + x) * 4);
  };
  // the plate: inside 1..30 with cut corners, a dithered fall from the lit top to the dark foot, a faint pool behind the sign
  const inPlate = (/** @type {number} */ x, /** @type {number} */ y) => x >= 1 && y >= 1 && x <= 30 && y <= 30 && Math.min(x - 1, 30 - x) + Math.min(y - 1, 30 - y) >= 2;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!inPlate(x, y)) continue;
    const edge = !inPlate(x - 1, y) || !inPlate(x + 1, y) || !inPlate(x, y - 1) || !inPlate(x, y + 1);
    if (edge) {
      const lit = !inPlate(x - 1, y) || !inPlate(x, y - 1);
      put(x, y, capstone ? (lit ? G[5] : G[3]) : (lit ? C[3] : C[2]));
      continue;
    }
    const inner = !inPlate(x - 2, y) || !inPlate(x, y - 2) || !inPlate(x + 2, y) || !inPlate(x, y + 2);
    if (inner) { put(x, y, capstone ? G[2] : C[0]); continue; }
    const fall = (y - 2) / 27, pool = 1 - Math.hypot(x - 15.5, y - 13) / 13, b = BAYER[(y % 4) * 4 + (x % 4)] / 16;
    put(x, y, pool > 0.35 && b < pool - 0.2 ? C[2] : b < 0.75 - fall * 0.7 ? C[1] : C[0]);
  }
  const mask = new Uint8Array(SIZE * SIZE);
  for (const e of parts.emblems) strokeInto(mask, e.d, affine(e.m ? then(EMBLEM, e.m) : EMBLEM), 0.95);
  if (parts.accent) strokeInto(mask, parts.accent, affine(EMBLEM), 0.9);
  const at = (/** @type {Uint8Array} */ m, /** @type {number} */ x, /** @type {number} */ y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && m[y * SIZE + x] === 1;
  const ink = (/** @type {Uint8Array} */ m, /** @type {number[][]} */ R, hi = true) => {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (m[y * SIZE + x]) continue;
      if (inPlate(x, y) && (at(m, x - 1, y) || at(m, x + 1, y) || at(m, x, y - 1) || at(m, x, y + 1))) put(x, y, R[0]);
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (!m[y * SIZE + x]) continue;
      const top = !at(m, x, y - 1) || !at(m, x - 1, y), foot = !at(m, x, y + 1) || !at(m, x + 1, y);
      put(x, y, hi && top && !foot ? R[6] : foot && !top ? R[4] : R[5]);
    }
  };
  ink(mask, C);
  if (parts.action) {
    // the round badge in the lower right, with the action's mark lit inside
    const bx = 23.5, by = 21.5, r = 6.6;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const dd = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
      if (dd <= r + 1) put(x, y, dd <= r - 0.6 ? C[1] : dd <= r + 0.2 ? (y + 0.5 < by ? C[4] : C[3]) : C[0]);
    }
    const am = new Uint8Array(SIZE * SIZE);
    strokeInto(am, parts.action, affine(BADGE), 0.7);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (am[y * SIZE + x] && Math.hypot(x + 0.5 - bx, y + 0.5 - by) < r - 0.6) put(x, y, C[6]);
  }
  for (let k = 0; k < parts.pips; k++) put(Math.round(16 + (k - (parts.pips - 1) / 2) * 4) - 1, 28, capstone ? G[5] : C[5]);
  if (capstone) for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) put(x, y, G[6]);
  return out;
}

const urls = new Map();
/** The icon as a PNG data URL (browser only; '' without a canvas). @param {string} key @param {IconParts} parts */
export function abilityPixelIconUrl(key, parts) {
  if (urls.has(key)) return urls.get(key);
  const doc = globalThis.document;
  if (!doc?.createElement) return '';
  const canvas = doc.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  const g = canvas.getContext('2d');
  if (!g) return '';
  const img = g.createImageData(SIZE, SIZE);
  img.data.set(abilityPixelIconPixels(parts));
  g.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  urls.set(key, url);
  return url;
}
