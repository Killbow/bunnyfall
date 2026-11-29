// @ts-check
import { HIT_KINDS, MELEE_REACH, POSE_SLACK, MOVE_RESAY_M, MOVE_RESAY_MS, HP_SEND_MS, HOST_HP_MIN, dpsRef, spendBlow, spendPurse } from '../gateBrain.js';
import { egKeepOnFight, egOnFight, egFloorTest, EG_BANDS } from './egLaw.js';
import { egBlowOf, egInBlow, egBlowOn, EG_BLOWS_MAX, EG_OUTLINE_MAX_MS } from './egShape.js';
import { egUnionHolds, egPlaceLandings, egBlowNear, EG_UNION_HOLD_TICKS } from './egFloor.js';
import { egZoneLandings, egFloorLess, egBurnsIn, egHavenCheck } from './egFloor.js';
import { egFightView, egFeetAt } from './egWalkGraph.js';
import { egByHeight, egFeetY, egOneStorey, egStoreyY } from './egWalkGraph.js';
import { egGroundAt, EG_STRIKE_PAD_M } from './egWalkGraph.js';
import { egStacked } from './egWalkGraph.js';

export const EG_ROLE = Object.freeze({ lord: 0, add: 1, obj: 2 });
export const EG_FL = Object.freeze({ elite: 1, friend: 2, dormant: 4, fly: 8, ward: 16, stun: 32, mirror: 64, hidden: 128, fury: 256, fell: 512, searing: 1024, shielded: 2048, wrathful: 4096, unshaken: 8192, grounded: 16384, lit: 32768 });
export const EG_BODIES_MAX = 64;
export const EG_Y_RESAY_M = 0.6;
export const EG_GONE = Object.freeze({ slain: 0, fed: 1, crumbled: 2 });
export const EG_STATE_EVERY_MS = 2000;
export const egDepthX = (c) => 1 + 0.04 * (c - 1);
export const EG_SHARE_X_MAX = 1.5;
export const egShareX = (c, extra = 1) => Math.min(EG_SHARE_X_MAX, (1 + 0.02 * (c - 1)) * extra);

const r2 = (v) => Math.round(v * 100) / 100;
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/**
 * @param {any} spec
 * @param {number} now
 * @param {number[]} lvs
 * @param {string[]} [subs]
 */
export function egFightNew(spec, now, lvs, subs = []) {
  const L = lvs.length ? lvs : [1], team = L.reduce((s, lv) => s + dpsRef(lv), 0);
  return egFightBind({
    h: spec.h, kind: spec.kind, variant: spec.variant, c: spec.c, band: spec.band, el: EG_BANDS[spec.band]?.el ?? 'fire', n: L.length, lvs: L, subs: lvs.length ? [...subs] : [], team, mean: team / L.length, X: egDepthX(spec.c),
    wokeAt: now, seq: 0, bl: 0, bodies: [], blows: [], held: [], tethers: [], marks: [], pg: {}, hSent: '', hAt: 0, stateAt: now, moves: [],
    mem: {},
  }, egFightView(spec));
}
export function egFightBind(F, view) {
  if (F && F.view !== view) Object.defineProperty(F, 'view', { value: view, enumerable: false, writable: true, configurable: true });
  return F;
}
export const egHpMean = (F, s) => Math.max(HOST_HP_MIN, Math.round(s * F.mean * F.X));
export const egHpTeam = (F, s, k = 1) => Math.max(HOST_HP_MIN, Math.round((s * F.team * F.X) / Math.max(1, k)));

export function egBodyAt(b, now) {
  const m = b?.mv;
  if (!m || !(m.v > 0)) return [b.x, b.z];
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}
export function egWalkY(m, now) {
  const len = Math.hypot(m.tx - m.x, m.tz - m.z), y0 = m.y ?? 0, y1 = m.ty ?? y0;
  if (!(m.v > 0) || len < 1e-6) return y1;
  return y0 + (y1 - y0) * Math.min(1, ((Math.max(0, now - m.at) / 1000) * m.v) / len);
}
export function egCarry(F, now) { for (const b of F.bodies) if (b.mv) { const [x, z] = egBodyAt(b, now); b.x = x; b.z = z; b.y = egWalkY(b.mv, now); } }
export const egYawOf = (b) => r2(Number.isFinite(b?.yaw) ? b.yaw : 0);
// Row: [i, role, k, pt, x, z, hp, max, fl, tx, tz, v, at, y, ty, st, sa, sz, yw]; wire.js egBody needs all 19.
/**
 * @param {any} b
 * @param {number} [now]
 */
export function egBodyWire(b, now = 0) {
  const m = b.mv, live = !!m && now > 0;
  const [x, z] = live ? egBodyAt(b, now) : [b.x, b.z], y = live ? egWalkY(m, now) : b.y ?? 0;
  return [b.i, b.role, b.k, b.pt ?? 0, r2(x), r2(z), Math.max(0, Math.ceil(b.hp)), Math.ceil(b.max), b.fl | 0, m ? m.tx : r2(x), m ? m.tz : r2(z), m ? m.v : 0, m ? (live ? now : m.at) : 0,
    r2(y), m ? m.ty : r2(y), b.ws ?? 0, b.wsAt ?? 0, b.sz ?? 0, egYawOf(b)];
}
// The radius rides beside the row, never in it, so a build that does not know the field still reads the row.
export const egRadiusWire = (b) => r2(Number.isFinite(b?.r) ? b.r : 0.6);
export const egRisen = (bodies, now) => ({ k: 'ead', a: bodies.map((b) => egBodyWire(b)), r: bodies.map(egRadiusWire), at: now });
export function egSaid(b, st, now) { b.ws = st; b.wsAt = now; }
export function egObSay(o, st, now, out) { egSaid(o, st, now); out.push({ k: 'eob', i: o.i, st, at: now }); }

/**
 * @param {any} F
 * @param {number} role
 * @param {number} k
 * @param {number} x
 * @param {number} z
 * @param {number} hp
 * @param {{ pt?: number, r?: number, fl?: number, up?: number, now?: number, out?: any, y?: number, [more: string]: any }} [o]
 * @returns {any}
 */
export function egBodyNew(F, role, k, x, z, hp, { pt = 0, r = 0.6, fl = 0, up = 0, now = 0, out = null, y = NaN, ...rest } = {}) {
  if (F.bodies.length >= EG_BODIES_MAX) return null;
  const h = Math.max(1, Math.round(hp));
  const b = { i: ++F.seq, role, k, pt, x: r2(x), z: r2(z), y: Number.isFinite(y) ? r2(y) : F.view ? egFeetAt(F.view, x, z) : 0, mv: null, hp: h, max: h, r, fl, up: now + up, atk: null, tg: null, tgAt: 0, next: now, at: now, ...rest };
  F.bodies.push(b);
  out?.push(egRisen([b], now));
  return b;
}
export function egRaise(F, role, k, spots, hp, now, out, o = {}) {
  const made = [];
  for (const [x, z, y] of spots) { const b = egBodyNew(F, role, k, x, z, hp, { ...o, now, ...(Number.isFinite(y) ? { y } : {}) }); if (b) made.push(b); }
  if (made.length) out.push(egRisen(made, now));
  return made;
}
export function egWalk(F, b, gx, gz, stop, speed, now, spec, inset = b.r ?? 0.6, free = false, ty = NaN) {
  const dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz), go = Math.max(0, d - stop);
  let tx = b.x + (d > 0 ? (dx / d) * go : 0), tz = b.z + (d > 0 ? (dz / d) * go : 0);
  if (!free) [tx, tz] = egKeepOnFight(spec, tx, tz, inset, b.y);
  const y = r2(b.y ?? 0), toY = Number.isFinite(ty) ? r2(ty) : egFeetAt(spec, tx, tz, y);
  const m = b.mv;
  if (m && Math.hypot(m.tx - tx, m.tz - tz) < MOVE_RESAY_M && now - m.at < MOVE_RESAY_MS && Math.abs(m.ty - toY) <= EG_Y_RESAY_M && Math.abs(egWalkY(m, now) - y) <= EG_Y_RESAY_M) return;
  if (!m && Math.hypot(tx - b.x, tz - b.z) < 0.05 && Math.abs(toY - y) <= EG_Y_RESAY_M) return;
  b.mv = { x: r2(b.x), z: r2(b.z), tx: r2(tx), tz: r2(tz), v: speed, at: now, y, ty: toY };
  b.x = b.mv.x; b.z = b.mv.z; b.y = y;
  if (d > 0) b.yaw = Math.atan2(dx, dz);
  F.moves.push([b.i, b.mv.x, b.mv.z, b.mv.tx, b.mv.tz, speed, now, y, toY, egYawOf(b)]);
}
export function egStop(F, b, now) {
  if (!b.mv) return;
  b.mv = null;
  b.x = r2(b.x); b.z = r2(b.z); b.y = r2(b.y ?? 0);
  F.moves.push([b.i, b.x, b.z, b.x, b.z, 0, now, b.y, b.y, egYawOf(b)]);
}
export function egPlace(F, b, x, z, now) {
  b.mv = null; b.x = r2(x); b.z = r2(z);
  b.y = F.view ? egFeetAt(F.view, x, z, b.y ?? NaN, b.y ?? 0) : r2(b.y ?? 0);
  F.moves.push([b.i, b.x, b.z, b.x, b.z, 0, now, b.y, b.y, egYawOf(b)]);
}
export function egFace(F, b, yaw, now) {
  const was = egYawOf(b);
  b.yaw = yaw;
  if (egYawOf(b) === was) return;
  const m = b.mv;
  F.moves.push(m ? [b.i, m.x, m.z, m.tx, m.tz, m.v, m.at, m.y, m.ty, egYawOf(b)] : [b.i, r2(b.x), r2(b.z), r2(b.x), r2(b.z), 0, now, r2(b.y ?? 0), r2(b.y ?? 0), egYawOf(b)]);
}
export function egMovesOut(F, out) { if (F.moves.length) { out.push({ k: 'emv', m: F.moves }); F.moves = []; } }
export function egFlags(F, b, fl, out) { if ((b.fl | 0) === fl) return; b.fl = fl; out.push({ k: 'efl', i: b.i, fl }); }
export const egHas = (b, f) => ((b?.fl | 0) & f) !== 0;
export const egSetFl = (F, b, f, on, out) => egFlags(F, b, on ? (b.fl | f) : (b.fl & ~f), out);

export const egBodiesOf = (F, role, k = null) => F.bodies.filter((b) => b.role === role && b.hp > 0 && (k == null || b.k === k));
export const egBodyById = (F, i) => F.bodies.find((b) => b.i === i) ?? null;

export function egGone(F, bodies, w, name, now, out) {
  const is = bodies.map((b) => b.i);
  if (!is.length) return;
  F.bodies = F.bodies.filter((b) => !is.includes(b.i));
  F.tethers = F.tethers.filter((t) => !is.includes(t[0]) && !is.includes(t[1]));
  out.push({ k: 'edie', is, w, n: name || '', at: now });
}

export const EG_TELL_LEAD_MS = 400;
export const EG_TELL_NEAR_M = 12;
export const EG_FARWATCH_MS = 50;

/**
 * @param {any} F
 * @param {any} spec
 * @param {any} o
 * @param {{sub: string, x: number, z: number, y?: number}[]} here
 * @param {number} now
 * @param {any[]} out
 * @param {number} [lead]
 */
export function egAim(F, spec, o, here, now, out, lead = 0) {
  const blow = egBlowOf({ ...o, i: ++F.bl });
  if (egByHeight(spec)) { const y = Number.isFinite(o.y) ? o.y : o.o ? egBodyById(F, o.o)?.y : NaN; if (Number.isFinite(y)) blow.y = r2(y); }
  if (lead > 0) { blow.at = Math.max(blow.at + lead, now + lead + blow.wu); (F.pend ??= []).push({ b: blow, say: now + lead, told: [] }); return blow; }
  return egSay(F, spec, blow, here, now, out, []) ? blow : null;
}
/**
 * @param {any} F
 * @param {any} spec
 * @param {any} blow
 * @param {{sub: string, x: number, z: number, y?: number}[]} here
 * @param {number} now
 * @param {any[]} out
 * @param {string[]} told
 */
function egSay(F, spec, blow, here, now, out, told) {
  if (blow.after) {
    const first = F.blows.find((b) => b.i === blow.after);
    if (!first) {
      const waits = F.held.some((h) => h.b.i === blow.after) || (F.pend ?? []).some((p) => p.b.i === blow.after);
      for (const sub of told) out.push({ k: 'untell', to: sub, i: blow.i });
      F.held.push({ b: blow, ticks: waits ? 0 : EG_UNION_HOLD_TICKS, at: now });
      return false;
    }
    const ol = first.at - now;
    if (ol > 0) blow.ol = Math.min(EG_OUTLINE_MAX_MS, Math.round(ol)); else delete blow.ol;
    blow.at = first.at + blow.wu;
  }
  blow.at = Math.max(blow.at, now + blow.wu + (blow.ol ?? 0));
  if (egUnionHeld(F, spec, blow, here, now)) {
    for (const sub of told) out.push({ k: 'untell', to: sub, i: blow.i });
    F.held.push({ b: blow, ticks: 0, at: now });
    return false;
  }
  F.blows.push(blow);
  if (F.blows.length > EG_BLOWS_MAX) F.blows.shift();
  out.push({ k: 'eb', ...blow });
  return true;
}
export const EG_RING_KEEP_M = 0.3;
/**
 * @param {any} F
 * @param {any} spec
 * @param {any} blow
 * @param {{sub: string, x: number, z: number, y?: number}[]} here
 * @param {number} now
 */
export function egUnionHeld(F, spec, blow, here, now) {
  if (blow.ch || !here.length) return false;
  const live = F.blows.filter((b) => (!b.ch || egHavenCheck(b)) && b.at > now);
  const until = Math.max(blow.at, ...live.map((b) => b.at));
  const pending = [...live, ...egPlaceLandings(spec, F.wokeAt, now, until), ...egZoneLandings(F.zones, now, until)];
  const left = (b) => {
    const out = [], pl = F.mem?.pools?.[b.i], y = Number.isFinite(b.y) ? { y: b.y } : {};
    if (pl) for (const st of b.s) if (st.length >= 3 && st[0] !== 'h' && st[0] !== 'a') out.push({ kind: 'burn', s: ['d', st[1], st[2], pl[0]], from: b.at, until: b.at + pl[1], ...y });
    if (b.sp > 0 && !b.ch) for (const st of b.s) out.push({ kind: 'burn', s: st, from: b.at, until: b.at + b.sp, ...y });
    return out;
  };
  const stand = [...(F.zones ?? []), ...F.blows.filter((b) => b !== blow && b.at + (b.sp ?? 0) > now).flatMap(left)], mine = left(blow);
  const ring = F.pg?.ring, duel = ring && ring[2] > 0 ? F.mem?.challenge?.subs ?? [] : [];
  const byH = egByHeight(spec);
  for (const m of here) {
    if (!blow.s.some((s) => s[0] === 'a' || s[0] === 'h' || (s.length >= 3 && Math.hypot(m.x - s[1], m.z - s[2]) < 40))) continue;
    const H = byH ? egFeetY(spec, m.y) : NaN, st = Number.isFinite(H) ? egStoreyY(F.view ?? spec, m.x, H, m.z) : NaN;
    if (Number.isFinite(st) && !egOneStorey(st, blow.y)) continue;
    const cage = egMarkOf(F, m.sub, 5);
    if (cage && cage[2] > now && egInBlow(blow, m.x, m.z)) return true;
    const base = egFloorLess(egFloorTest(spec, H), F.zones, now, until, H);
    const onFloor = duel.includes(m.sub) ? (x, z) => base(x, z) && Math.hypot(x - ring[0], z - ring[1]) <= ring[2] - EG_RING_KEEP_M : duel.length ? (x, z) => base(x, z) && Math.hypot(x - ring[0], z - ring[1]) >= ring[2] + EG_RING_KEEP_M : base;
    const mineHere = Number.isFinite(st) ? pending.filter((b) => egOneStorey(st, b.y)) : pending;
    if (egUnionHolds(mineHere, blow, m.x, m.z, now, onFloor, egBurnsIn(stand, now, until, H), egBurnsIn(mine, now, until, H))) return true;
  }
  return false;
}
/**
 * @param {any} blow
 * @param {{sub: string, x: number, z: number, lead: number, ls?: number[][]}[]} watch
 * @param {{sub: string, x: number, z: number, y?: number}[]} here
 * @param {number} say
 * @param {number} now
 */
export function egTellTo(blow, watch, here, say, now) {
  let lead = 0;
  const near = [];
  for (const w of watch) {
    if (!(w.lead > 0) || egBlowNear(blow, w.x, w.z) > EG_TELL_NEAR_M) continue;
    near.push(w.sub);
    lead = Math.max(lead, Math.min(EG_TELL_LEAD_MS, w.lead + ((w.ls ?? []).some((p) => egInBlow(blow, p[0], p[1])) ? EG_FARWATCH_MS : 0)));
  }
  if (!(lead > 0) || now < say - lead) return [];
  const subs = new Set(near);
  for (const m of here) if (egBlowNear(blow, m.x, m.z) <= EG_TELL_NEAR_M) subs.add(m.sub);
  return [...subs].map((sub) => ({ sub, lead }));
}
export function egBlowsStep(F, spec, now, here, out, watch = []) {
  F.blows = F.blows.filter((b) => now <= b.at + Math.max(1, b.sp ?? 0) + 1500);
  if (F.pend?.length) {
    const pend = F.pend.sort((a, b) => (a.b.after ? 1 : 0) - (b.b.after ? 1 : 0));
    F.pend = [];
    for (const p of pend) {
      for (const t of egTellTo(p.b, watch, here, p.say, now)) if (!p.told.includes(t.sub)) { p.told.push(t.sub); out.push({ k: 'tell', to: t.sub, sh: t.lead, ...p.b }); }
      if (now < p.say) F.pend.push(p);
      else egSay(F, spec, p.b, here, now, out, p.told);
    }
  }
  if (!F.held.length) return;
  const held = F.held;
  F.held = [];
  for (const h of held) {
    if (++h.ticks > EG_UNION_HOLD_TICKS) continue;
    h.b.at += now - h.at;
    if (!egSay(F, spec, h.b, here, now, out, [])) { const last = F.held[F.held.length - 1]; if (last) last.ticks = h.ticks; }
  }
}
// Equal to FEINT_AT in src/ai/tells.js.
export const EG_FEINT_AT = 0.55;
export function egCut(F, i, out, at = NaN) { F.blows = F.blows.filter((b) => b.i !== i); out.push({ k: 'ecut', i, ...(Number.isFinite(at) ? { at: Math.round(at) } : {}) }); }
export const egStruck = (blow, here) => here.filter((m) => egBlowOn(blow, m.sub, m.x, m.z));

export function egHpOut(F, now, out, force = false) {
  if (!force && now - F.hAt < HP_SEND_MS) return;
  const key = F.bodies.map((b) => `${b.i}:${Math.ceil(b.hp)}`).join(',');
  if (key === F.hSent) return;
  F.hSent = key; F.hAt = now;
  if (F.bodies.length) out.push({ k: 'ehp', h: F.bodies.map((b) => [b.i, Math.max(0, Math.ceil(b.hp))]) });
}
export function egTethersOut(F, out) { out.push({ k: 'etx', t: F.tethers.map((t) => [...t]) }); }
export function egMarksOut(F, out) { out.push({ k: 'emk', m: F.marks.map((m) => [...m]) }); }
export const egMarkOf = (F, sub, mark) => F.marks.find((m) => m[0] === sub && m[1] === mark) ?? null;
export function egMark(F, sub, mark, until, n = 0) { F.marks = F.marks.filter((m) => !(m[0] === sub && m[1] === mark)); F.marks.push([sub, mark, until, n]); }
export function egUnmark(F, sub, mark) { F.marks = F.marks.filter((m) => !(m[0] === sub && (mark == null || m[1] === mark))); }

export function egFightState(F, now) {
  const live = F.bodies.slice(0, EG_BODIES_MAX);
  return { k: 'efs', h: F.h, wk: F.wokeAt, b: live.map((b) => egBodyWire(b, now)), r: live.map(egRadiusWire), bl: F.blows.filter((b) => b.at + Math.max(1, b.sp ?? 0) + 400 >= now), tx: F.tethers.map((t) => [...t]), mk: F.marks.map((m) => [...m]), pg: { ...F.pg },
    zs: (F.zones ?? []).filter((z) => z.until > now).map((z) => ({ ...z, s: [...z.s] })) };
}

/**
 * @param {any} view
 * @param {any} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 */
export function egStruckOff(view, b, x, y, z) {
  return !egGroundAt(view, x, y, z, EG_STRIKE_PAD_M) && !(b?.role === EG_ROLE.obj && !egGroundAt(view, b.x, egFeetY(view, b.y), b.z, b.r ?? 1));
}
/**
 * @param {any} view
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} bx
 * @param {number} by
 * @param {number} bz
 * @param {boolean} [melee]
 */
export function egStoreyApart(view, x, y, z, bx, by, bz, melee = true) {
  const H = egFeetY(view, y);
  if (!Number.isFinite(H) || !Number.isFinite(by)) return false;
  const sm = egStoreyY(view, x, H, z), sb = egStoreyY(view, bx, by, bz);
  return !egOneStorey(sm, sb) && (melee || egStacked(view, x, sm, z, bx, sb, bz));
}
export const egOutOfReach = (spec, x, y, z, b, bx, bz) => !egOnFight(spec, x, z, POSE_SLACK + 6, y) && dist(x, z, bx, bz) - (b?.r ?? 0.6) > MELEE_REACH + POSE_SLACK + 4;
export const EG_TURNS_FL = EG_FL.friend | EG_FL.hidden | EG_FL.ward;
export const egLordAsleep = (b) => b?.role === EG_ROLE.lord && !egHas(b, EG_FL.mirror) && !(b.ph > 0);
/**
 * @param {any} view
 * @param {any} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} [now]
 * @param {any} [spec]
 */
export function egStrikeTurned(view, b, x, y, z, now = 0, spec = null) {
  if (!b || ((b.fl | 0) & EG_TURNS_FL) !== 0 || egLordAsleep(b) || egStruckOff(view, b, x, y, z)) return true;
  const [bx, bz] = egBodyAt(b, now);
  if (spec && egOutOfReach(spec, x, y, z, b, bx, bz)) return true;
  return egStoreyApart(view, x, y, z, bx, b.mv ? egWalkY(b.mv, now) : b.y, bz, false);
}

export function egHitBody(F, spec, p, i, d, r, pose, now, seq = null, mult = 1, bucketX = 1) {
  const b = Number.isSafeInteger(i) ? egBodyById(F, i) : null;
  if (!p || !b || !(b.hp > 0) || !Number.isFinite(d) || !(d > 0) || egHas(b, EG_FL.friend) || egHas(b, EG_FL.hidden)) return { got: 0, b: null };
  if (!spendBlow(p, now, seq, `e${i}`)) return { got: 0, b: null };
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return { got: 0, b: null };
  const [bx, bz] = egBodyAt(b, now), gap = dist(pose.x, pose.z, bx, bz) - (b.r ?? 0.6);
  if (egOutOfReach(spec, pose.x, pose.y, pose.z, b, bx, bz)) return { got: 0, b: null };
  if (egStoreyApart(F.view ?? spec, pose.x, pose.y, pose.z, bx, b.y, bz, r === HIT_KINDS.Melee)) return { got: 0, b: null };
  if (r === HIT_KINDS.Melee && gap > MELEE_REACH + POSE_SLACK) return { got: 0, b: null };
  if (egHas(b, EG_FL.ward) || !(mult > 0)) return { got: 0, b };
  const got = spendPurse(p, d * mult, b.hp, now, bucketX);
  b.hp -= got;
  return { got, b };
}
