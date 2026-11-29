// @ts-check
// The relay keeps its own count of each fighter body in a boss fight. A client can only claim mends against a
// budget that refills with time. BODY_DEFAULT.enforce is off, so the count measures and nobody falls by it until
// staff turn it on.

export const BODY_MARGIN = 1.5;
export const BODY_AFTER_MS = 400;
export const BODY_RISE_MS = 15_000;
export const HULL_REFLOAT = 0.15;
// Equals FIELD_REFLOAT in src/systems/naval/navalYard.js.
export const BODY_LINE_MAX = 10;
export const BODY_DEFAULT = Object.freeze({
  enforce: false,
  body: Object.freeze({ depth: 1, perS: 0.05 }),
  hull: Object.freeze({ depth: 0.15, perS: 0.012 }),
});

const lineOk = (l) => !!l && typeof l === 'object' && [l.depth, l.perS].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= BODY_LINE_MAX);
/**
 * @param {unknown} raw
 * @returns {{enforce: boolean, body: {depth: number, perS: number}, hull: {depth: number, perS: number}}}
 */
export function bodyConfig(raw) {
  if (raw == null || raw === '') return BODY_DEFAULT;
  let c = raw;
  if (typeof raw === 'string') { try { c = JSON.parse(raw); } catch { return BODY_DEFAULT; } }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return BODY_DEFAULT;
  const o = /** @type {any} */ (c);
  if (o.enforce !== undefined && typeof o.enforce !== 'boolean') return BODY_DEFAULT;
  if (o.body !== undefined && !lineOk(o.body)) return BODY_DEFAULT;
  if (o.hull !== undefined && !lineOk(o.hull)) return BODY_DEFAULT;
  return Object.freeze({
    enforce: o.enforce ?? BODY_DEFAULT.enforce,
    body: Object.freeze({ depth: (o.body ?? BODY_DEFAULT.body).depth, perS: (o.body ?? BODY_DEFAULT.body).perS }),
    hull: Object.freeze({ depth: (o.hull ?? BODY_DEFAULT.hull).depth, perS: (o.hull ?? BODY_DEFAULT.hull).perS }),
  });
}

/**
 * @param {number} now
 * @param {{depth: number}} line
 */
export const newBody = (now, line) => ({ v: 1, m: line.depth, mAt: now, u: 0, dn: false, t: 0, h: 0, o: 0, w: 0, fs: null, fd: null, dd: null, sd: false });
/** @param {any} p @param {number} now @param {{depth: number}} line */
const bodyOf = (p, now, line) => (p.bd ??= newBody(now, line));
function fill(b, now, line) {
  if (now > b.mAt) { b.m = Math.min(line.depth, b.m + (line.perS * (now - b.mAt)) / 1000); b.mAt = now; }
  else if (b.m > line.depth) b.m = line.depth;
}
export const bodyDown = (p) => !!p?.bd?.dn;
export const bodyOut = (p, enforce) => !!enforce && !!p?.bd && (p.bd.dn || p.bd.dd != null);
export const BODY_TELL_MS = 3000;
/**
 * @param {any} p
 * @param {number} now
 * @param {boolean} enforce
 */
export function bodyTellOwed(p, now, enforce) {
  const b = p?.bd;
  if (!enforce || !b?.dn || b.dd != null || now - (b.ta ?? -Infinity) < BODY_TELL_MS) return false;
  b.ta = now;
  return true;
}
export const BODY_TRAIL_MS = 2000;
export const BODY_TRAIL_MAX = 24;

/**
 * @param {any} p
 * @param {number} share
 * @param {number} now
 * @param {{depth: number}} line
 */
export function bodyStruck(p, share, now, line) {
  if (!p || !(share > 0)) return false;
  const b = bodyOf(p, now, line);
  if (b.dn || !(b.v > 0)) return false;
  b.t += share;
  b.v = Math.max(0, b.v - share);
  if (b.v > 0) return false;
  b.dn = true;
  b.w++;
  if (b.fs == null) { b.fs = p.stoodMs ?? 0; b.fd = p.dealt ?? 0; }
  return true;
}

/**
 * @param {any} p
 * @param {number} c
 * @param {number} now
 * @param {{depth: number, perS: number}} line
 * @param {{enforce?: boolean, up?: number, hull?: boolean}} [o]
 */
export function bodySaid(p, c, now, line, { enforce = false, up = 0, hull = false } = {}) {
  if (!p || typeof c !== 'number' || !Number.isFinite(c)) return false;
  const b = bodyOf(p, now, line);
  b.sd = true;
  fill(b, now, line);
  if (b.dn && enforce && !hull) return false;
  const s = Math.min(1, Math.max(0, c)) - b.v;
  if (!(s > 0)) { b.u = 0; return false; }
  const g = Math.min(s, b.m), u = s - g;
  b.m -= g; b.h += g; b.v += g;
  if (u > b.u) b.o += u - b.u;
  b.u = u;
  if (b.dn && b.v > up) b.dn = false;
  return g > 0;
}

// A heal word arrives after the body's own word, so it first pays back what that word claimed of the budget.
/**
 * @param {any} p
 * @param {number} share
 * @param {number} now
 * @param {{depth: number, perS: number}} line
 * @param {{enforce?: boolean, up?: number}} [o]
 */
export function bodyHealed(p, share, now, line, { enforce = false, up = 0 } = {}) {
  if (!p || !(share > 0) || !Number.isFinite(share)) return 0;
  const b = bodyOf(p, now, line);
  fill(b, now, line);
  if (b.dn && enforce) return 0;
  const k = Math.min(share, b.u);
  b.u -= k; b.o = Math.max(0, b.o - k); b.v = Math.min(1, b.v + k);
  const back = Math.min(share - k, Math.max(0, line.depth - b.m), b.h);
  b.m += back; b.h -= back;
  b.v = Math.min(1, b.v + (share - k - back));
  if (b.dn && b.v > up) b.dn = false;
  return share;
}

/**
 * @param {any} p
 * @param {number} now
 * @param {{depth: number}} line
 */
export function bodyLife(p, now, line) {
  const b = bodyOf(p, now, line);
  Object.assign(b, { v: 1, m: line.depth, mAt: now, u: 0, dn: false, dd: null });
}

/**
 * @param {any} f
 * @param {Array<{sub: string, dead: boolean}>} bodies
 * @param {number} now
 * @param {{depth: number}} line
 * @param {boolean} enforce
 * @param {{lives?: boolean | ((sub: string) => boolean)}} [o]
 */
export function bodyCensus(f, bodies, now, line, enforce, { lives = true } = {}) {
  return bodies.map((x) => {
    const p = f.players?.[x.sub];
    if (!p) return x;
    const b = bodyOf(p, now, line);
    if (x.dead) { if (b.dd == null) b.dd = now; return x; }
    if (b.dd != null) {
      if (!(typeof lives === 'function' ? lives(x.sub) : lives)) return enforce ? { ...x, dead: true } : x;
      if (enforce && now - b.dd < BODY_RISE_MS) return { ...x, dead: true };
      bodyLife(p, now, line);
    }
    return enforce && b.dn ? { ...x, dead: true } : x;
  });
}

/**
 * @param {any} p
 * @param {(q: any) => boolean} kept
 */
export function bodyMeasure(p, kept) {
  const b = p?.bd;
  if (!b?.sd) return null;
  const k = b.fs == null ? 1 : (kept({ ...p, stoodMs: b.fs, dealt: b.fd }) ? 1 : 0);
  const th = (x) => Math.max(0, Math.min(BODY_MEASURE_MAX, Math.round(x * 1000)));
  return [th(b.t), th(b.h), th(b.o), Math.min(BODY_MEASURE_MAX, b.w), k, Math.min(BODY_MEASURE_MAX, Math.round((p.stoodMs ?? 0) / 1000))];
}
export const BODY_MEASURE_MAX = 999_999;
export const bodyMeasureValid = (m) => Array.isArray(m) && m.length === 6 && m.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= BODY_MEASURE_MAX) && m[4] <= 1;

/**
 * @param {(x: number, z: number) => boolean} test
 * @param {number} x
 * @param {number} z
 */
export function deepIn(test, x, z, m = BODY_MARGIN) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !test(x, z)) return false;
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; if (!test(x + Math.sin(a) * m, z + Math.cos(a) * m)) return false; }
  return true;
}

export const BODY_SAY_MS = 250;
export const BODY_SAY_KEEP_MS = 3000;
// Equals BODY_WORD_MAX in src/net/wire.js.
export const BODY_SAY_WHOLE = 1000;
/** @param {(v: number) => boolean} send */
export function bodySayer(send) {
  let lastV = -1, lastAt = -Infinity;
  return (/** @type {number} */ share, /** @type {number} */ t) => {
    if (!Number.isFinite(share) || !Number.isFinite(t) || t - lastAt < BODY_SAY_MS) return false;
    const v = Math.max(0, Math.min(BODY_SAY_WHOLE, Math.round(share * BODY_SAY_WHOLE)));
    if (v === lastV && t - lastAt < BODY_SAY_KEEP_MS) return false;
    if (!send(v)) return false;
    lastV = v; lastAt = t;
    return true;
  };
}
