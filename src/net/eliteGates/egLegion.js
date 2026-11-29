// @ts-check
import { EG_ROLE, EG_FL, EG_GONE, egBodyNew, egWalk, egStop, egPlace, egAim, egGone, egHas, egSetFl, egHpMean, egHpTeam, egBodiesOf, egShareX } from './egBodies.js';
import { egCut } from './egBodies.js';
import { egFace } from './egBodies.js';
import { egRisen } from './egBodies.js';
import { shDisc, shLaneAt, shCone, egChainGapMs } from './egShape.js';
import { egKeepOnFight, egOnFight } from './egLaw.js';
import { egWalkNext, egAirNext, egAirKeep, egArchCut, egGroundAt, egWalkFeet, egFeetAt, egWayOn, EG_PIECE_TOUCH_M } from './egWalkGraph.js';
import { egByHeight, egFeetY, egOneStorey, egStoreyY } from './egWalkGraph.js';
import { harrierCountFor } from '../gateBrain.js';
import { ATTACKS, POOLS, HARRIER_S, HOST_RETARGET_MS, HARRIER_BITE_REACH } from '../gateBrain.js';
import { wrapAngle } from '../../world/mat4.js';
import { egRouteAlong } from './egRoute.js';

export const EG_KIND = Object.freeze({ harrier: 0, sapper: 1, bearer: 2, breaker: 3, caster: 4, diver: 5, lurker: 6, binder: 7, wraith: 8, dlord: 9, kynval: 10, ghost: 11, deserter: 12, standard: 13, shade: 14, thrall: 15 });
/** @typedef {{ id: number, key: string, name: string, plural: string, r: number, h: number, speed: number, hpS: number, team?: number, mob: number[], scale: number, hover: number, blow: any, fly?: number, friend?: number, wake?: number, raiseMs?: number, drain?: { pct: number, r: number, brk: number } }} EgKindRow */
/** @type {ReadonlyArray<EgKindRow>} */
export const EG_LEGION_KINDS = Object.freeze([
  Object.freeze({ id: 0, key: 'harrier', name: 'Harrier', plural: 'Harriers', r: 0.5, h: 1.5, speed: 5, hpS: HARRIER_S, mob: [1, 1, 3, 1], scale: 1, hover: 0.9, blow: Object.freeze({ nm: 'Bite', t: 'd', r: 2, wu: 900, rec: 900, p: 0.12, b: 4 }) }),
  Object.freeze({ id: 1, key: 'sapper', name: 'Sapper', plural: 'Sappers', r: 0.7, h: 2.3, speed: 1.6, hpS: 6, team: 1, mob: [35, 37, 38, 35], scale: 1.1, hover: 0, blow: null }),
  Object.freeze({ id: 2, key: 'bearer', name: 'Ward-Bearer', plural: 'Ward-Bearers', r: 0.6, h: 2.2, speed: 0, hpS: 6, team: 1, mob: [25, 25, 25, 25], scale: 1.15, hover: 0, blow: Object.freeze({ nm: 'Ward Pulse', t: 'd', r: 3.5, wu: 1400, rec: 0, p: 0.18, b: 6, el: 'band', every: 6000 }) }),
  Object.freeze({ id: 3, key: 'breaker', name: 'Breaker', plural: 'Breakers', r: 0.8, h: 2.4, speed: 3, hpS: 6, mob: [27, 27, 27, 27], scale: 1, hover: 0, blow: Object.freeze({ nm: 'Charge', t: 'l', w: 4, len: 14, wu: 1100, rec: 1200, p: 0.25, b: 8, pu: 6, run: 12 }) }),
  Object.freeze({ id: 4, key: 'caster', name: 'Caster', plural: 'Casters', r: 0.6, h: 2.2, speed: 2, hpS: 5, mob: [26, 32, 26, 26], scale: 1, hover: 0, blow: Object.freeze({ nm: 'Bolt', t: 'd', r: 3, wu: 1600, rec: 600, p: 0.2, b: 6, el: 'band', every: 6000, jitter: 3000, pool: 1 }) }),
  Object.freeze({ id: 5, key: 'diver', name: 'Diver', plural: 'Divers', r: 0.6, h: 1.5, speed: 6, hpS: 4, mob: [13, 13, 13, 34], scale: 1, hover: 7, fly: 1, blow: Object.freeze({ nm: 'Dive', t: 'l', w: 4, len: 10, wu: 1000, rec: 2400, p: 0.18, b: 5, every: 7000 }) }),
  Object.freeze({ id: 6, key: 'lurker', name: 'Lurker', plural: 'Lurkers', r: 0.9, h: 2.6, speed: 2.2, hpS: 8, mob: [22, 22, 22, 36], scale: 1, hover: 0, wake: 6, blow: Object.freeze({ nm: 'Smash', t: 'd', r: 3, wu: 1300, rec: 1200, p: 0.3, b: 10 }) }),
  Object.freeze({ id: 7, key: 'binder', name: 'Binder', plural: 'Binders', r: 0.6, h: 2.2, speed: 1.2, hpS: 5, mob: [33, 33, 33, 33], scale: 1, hover: 0, blow: null, raiseMs: 6000 }),
  Object.freeze({ id: 8, key: 'wraith', name: 'Wraith', plural: 'Wraiths', r: 0.5, h: 1.8, speed: 2.5, hpS: 4, mob: [23, 23, 23, 23], scale: 1, hover: 0.4, blow: null, drain: Object.freeze({ pct: 0.03, r: 8, brk: 10 }) }),
  Object.freeze({ id: 9, key: 'dlord', name: 'Daedra Lord', plural: 'Daedra Lords', r: 1.2, h: 3, speed: 2, hpS: 15, mob: [31, 31, 31, 31], scale: 1.3, hover: 0, blow: Object.freeze({ nm: ATTACKS.cleave.name, t: 'c', r: ATTACKS.cleave.r, arc: ATTACKS.cleave.arc, wu: ATTACKS.cleave.windup, rec: ATTACKS.cleave.recover, p: ATTACKS.cleave.pct, b: ATTACKS.cleave.base, reach: ATTACKS.cleave.range }) }),
  Object.freeze({ id: 10, key: 'kynval', name: 'Kynval', plural: 'Kynval', r: 0.8, h: 2.4, speed: 3, hpS: 10, mob: [31, 31, 31, 31], scale: 1, hover: 0, blow: Object.freeze({ nm: 'Kynval Strike', t: 'c', r: 5, arc: 100, wu: 1200, rec: 900, p: 0.25, b: 8 }) }),
  Object.freeze({ id: 11, key: 'ghost', name: "Battlemage's Ghost", plural: 'Ghosts', r: 0.5, h: 1.8, speed: 4, hpS: 999, mob: [130, 130, 130, 130], scale: 1, hover: 0.3, blow: null, friend: 1 }),
  Object.freeze({ id: 12, key: 'deserter', name: 'The Deserter', plural: 'Deserters', r: 0.6, h: 2.2, speed: 3, hpS: 999, mob: [129, 129, 129, 129], scale: 1, hover: 0, blow: null, friend: 1 }),
  Object.freeze({ id: 13, key: 'standard', name: 'Standard-Bearer', plural: 'Standard-Bearers', r: 0.8, h: 2.4, speed: 3, hpS: 20, team: 1, mob: [29, 29, 29, 29], scale: 1.2, hover: 0, blow: null }),
  Object.freeze({ id: 14, key: 'shade', name: 'Vengeful Shade', plural: 'Shades', r: 0.4, h: 1.6, speed: 3, hpS: 999, mob: [18, 18, 18, 18], scale: 0.8, hover: 0.3, blow: Object.freeze({ nm: 'Shade Burst', t: 'd', r: 2, wu: 1000, rec: 0, p: 0.1, b: 0 }) }),
  Object.freeze({ id: 15, key: 'thrall', name: 'Blood Thrall', plural: 'Blood Thralls', r: 0.5, h: 1.5, speed: 3, hpS: 6, mob: [28, 28, 28, 28], scale: 1, hover: 0, blow: null }),
]);
export const EG_BAND_KINDS = Object.freeze([
  Object.freeze([0, 1, 2, 3, 4, 6]), Object.freeze([0, 1, 2, 3, 4, 6, 7, 8]), Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8]), Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
]);
const WAVE_LEADS = Object.freeze([EG_KIND.harrier, EG_KIND.breaker, EG_KIND.caster, EG_KIND.diver, EG_KIND.wraith]);
export const EG_DLORD_EVERY = 6;
export const EG_MINGLED_DLORD_EVERY = 3;
export const EG_MINGLED_LEADS = WAVE_LEADS;
export const EG_RETARGET_MS = HOST_RETARGET_MS;
export const EG_BITE_REACH = HARRIER_BITE_REACH;
export const EG_CASTER_RANGE = Object.freeze([10, 18]);
export const EG_SHADE_MS = 6000;
export const EG_ADD_RISE_MS = 900;
export const EG_AFFIXES = Object.freeze(['searing', 'shielded', 'wrathful', 'unshaken']);
export const EG_POOL_TICK_MS = 1000;
export const EG_DIVER_WAIT_R = 6;
export const EG_DIVE_GROUND_M = 6;
export const EG_HUNT_LEAVE_M = 1.5;

export function walkGraph(F, view, a, gx, gz, stop, speed, now, gy = NaN) {
  if (view?.fl?.length) egWayOn(view, a);
  const fr = a.fr, [x, z, last] = egWalkNext(view, a, gx, gz, gy, a.r ?? 0.6), H = egWalkFeet(view, a);
  if (H && a.fr !== fr) a.y = H[0];
  egWalk(F, a, x, z, last ? stop : 0, speed, now, view, 0, true, H ? H[1] : NaN);
}
export function egAirY(view, m, a) {
  if (!Number.isFinite(m?.y)) return egFeetAt(view, m.x, m.z, a.y ?? NaN, a.y ?? 0);
  const f = egGroundAt(view, m.x, m.y, m.z, EG_PIECE_TOUCH_M);
  return Math.round((f ? f.y ?? 0 : m.y) * 100) / 100;
}
export function walkAir(F, view, a, gx, gz, stop, speed, now, m = null) {
  const [tx, tz] = egAirKeep(view, gx, gz, a.y), [x, z] = egAirNext(view, a.x, a.z, tx, tz, a.y);
  egWalk(F, a, x, z, x === tx && z === tz ? stop : 0, speed, now, view, 0, true, egAirY(view, m ?? { x: gx, z: gz }, a));
}

export const egKindLook = (k, band) => { const K = EG_LEGION_KINDS[k] ?? EG_LEGION_KINDS[0]; return { mobile: K.mob[Math.max(0, Math.min(3, band))], scale: K.scale, hover: K.hover, name: K.name, plural: K.plural }; };
export const egKindHp = (F, k, team = 1) => { const K = EG_LEGION_KINDS[k]; return K.team ? egHpTeam(F, K.hpS, team) : egHpMean(F, K.hpS); };
const elOf = (F, el) => (el === 'band' ? F.el : el ?? null);
export const egSameStorey = (spec, a, m) => !egByHeight(spec) || !Number.isFinite(a?.y) || !Number.isFinite(m?.y) || egOneStorey(egStoreyY(spec, a.x, a.y, a.z), egStoreyY(spec, m.x, m.y, m.z));
const spotOf = (spec, b) => (egByHeight(spec) && Number.isFinite(b.y) ? [b.x, b.z, b.y] : [b.x, b.z]);
const near = (b, here) => { let best = null, bd = Infinity; for (const m of here) { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d < bd) { bd = d; best = m; } } return best ? { m: best, d: bd } : null; };
const far = (x, z, here) => { let best = null, bd = -1; for (const m of here) { const d = Math.hypot(m.x - x, m.z - z); if (d > bd) { bd = d; best = m; } } return best; };

/**
 * @param {any} F
 * @param {() => number} rng
 * @param {number} size
 * @param {{ swarm?: number, waveNo?: number, sky?: boolean, room?: number, only?: number|null }} o
 */
export function egWaveKinds(F, rng, size, { swarm = F?.D?.swarm ?? 0, waveNo = 0, sky = false, room = egLegionRoom(F), only = null } = {}) {
  const out = [];
  if (only != null) for (let i = 0; i < size; i++) out.push(only);
  else {
    const open = EG_BAND_KINDS[F.band] ?? EG_BAND_KINDS[0];
    const leads = WAVE_LEADS.filter((k) => open.includes(k) && (k !== EG_KIND.diver || sky));
    const lead = leads[Math.floor(rng() * leads.length)] ?? EG_KIND.harrier;
    const every = F.mingled ? EG_MINGLED_DLORD_EVERY : EG_DLORD_EVERY;
    if (F.band >= 3 && waveNo % every === every - 1) out.push(EG_KIND.dlord);
    const half = Math.ceil(size / 2);
    if (F.mingled) { const mix = EG_MINGLED_LEADS.filter((k) => k !== EG_KIND.diver || sky); while (out.length < size) out.push(mix[Math.floor(rng() * mix.length)] ?? lead); }
    else for (let i = out.length; i < size; i++) out.push(i < half ? lead : EG_KIND.harrier);
  }
  for (let s = 0; s < swarm; s++) out.push(EG_KIND.binder);
  return out.slice(0, Math.max(0, room));
}
export const egWaveSize = (n) => harrierCountFor(n);
export const egEscortOf = (n) => 1 + Math.ceil(n / 3);
export const egLegionCap = (n, c) => Math.min(14, 2 + Math.ceil(1.5 * n) + Math.floor((c - 1) / 5));
export const EG_STANDING_MAX = 16;
export function egLegionCapOf(F) { return Math.min(EG_STANDING_MAX, Math.floor(egLegionCap(F.n, F.c) / (F.halfCap ? 2 : 1))); }
export function egLegionRoom(F) {
  if (!Array.isArray(F?.bodies) || !Number.isFinite(F.n) || !Number.isFinite(F.c)) return Infinity;
  return Math.max(0, egLegionCapOf(F) - F.bodies.filter((b) => b.role === EG_ROLE.add && b.hp > 0 && !egHas(b, EG_FL.friend) && !egHas(b, EG_FL.dormant)).length);
}

/**
 * @param {any} F
 * @param {number} x
 * @param {number} z
 * @param {number} [y]
 */
export function egStandFree(F, x, z, y = NaN) {
  const S = F?.stands ?? [];
  let best = -1, bd = Infinity;
  for (let i = 0; i < S.length; i++) {
    const [sx, sz, , , q] = S[i];
    if (!q || x < q[0] || x > q[3] || z < q[2] || z > q[5] || (Number.isFinite(y) && (y < q[1] || y > q[4]))) continue;
    if (F.bodies.some((b) => b.stand === i + 1 && b.hp > 0)) continue;
    const d = Math.hypot(sx - x, sz - z);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export function egLegionRaise(F, kinds, spots, now, out, { wave = 0, fl = 0, hpX = 1 } = {}) {
  const made = [];
  const counts = {};
  for (const k of kinds) counts[k] = (counts[k] ?? 0) + 1;
  kinds.forEach((k, j) => {
    const [x, z, y] = spots[j % spots.length];
    const K = EG_LEGION_KINDS[k];
    const hp = Math.round(egKindHp(F, k, counts[k]) * hpX);
    const f = fl | (K.fly ? EG_FL.fly : 0) | (K.friend ? EG_FL.friend : 0) | (k === EG_KIND.lurker ? EG_FL.dormant : 0) | (k === EG_KIND.shade ? EG_FL.ward : 0) | (k === EG_KIND.dlord ? EG_FL.elite : 0);
    const st = k === EG_KIND.caster ? egStandFree(F, x, z, y) : -1, S = st >= 0 ? F.stands[st] : null;
    const b = S ? egBodyNew(F, EG_ROLE.add, k, S[0], S[1], hp, { r: K.r, fl: f, up: EG_ADD_RISE_MS, now, wv: wave, h0: hp, rally: 0, y: S[2], pinned: 1, stand: st + 1, ...(Number.isFinite(S[3]) ? { ov: S[3] } : {}) })
      : egBodyNew(F, EG_ROLE.add, k, x + (j % 3) * 0.7 - 0.7, z + Math.floor(j / 3) * 0.7, hp, { r: K.r, fl: f, up: EG_ADD_RISE_MS, now, wv: wave, h0: hp, rally: 0, ...(Number.isFinite(y) ? { y } : {}) });
    if (b) made.push(b);
  });
  if (made.length) out.push(egRisen(made, now));
  return made;
}
/**
 * @param {any} F
 * @param {number[]} kinds
 * @param {any[]} spots
 * @param {number} now
 * @param {any[]} out
 * @param {{ need?: number, wave?: number, fl?: number, hpX?: number }} [o]
 */
export function egLegionSummon(F, kinds, spots, now, out, o = {}) {
  const need = Math.max(0, Math.min(kinds.length, o.need ?? 0)), room = egLegionRoom(F);
  const take = [...kinds.slice(0, need), ...kinds.slice(need, need + Math.max(0, room - need))];
  return take.length ? egLegionRaise(F, take, spots, now, out, o) : [];
}

function addBlow(F, spec, a, tx, tz, now, here, out, { chain = 0, twin = 0, atFeet = false, y = NaN } = {}) {
  const K = EG_LEGION_KINDS[a.k], B = K.blow;
  if (!B) return null;
  const yaw = Math.atan2(tx - a.x, tz - a.z);
  const stamp = (x, z) => (B.t === 'd' ? shDisc(atFeet ? tx : x, atFeet ? tz : z, B.r) : B.t === 'l' ? shLaneAt(x, z, yaw, B.len, B.w) : shCone(x, z, yaw, B.r, B.arc));
  const wrath = egHas(a, EG_FL.wrathful) ? 1.1 : 1;
  const base = { o: a.i, wu: B.wu, p: B.p * egShareX(F.c, wrath * (F.mem.furyX ?? 1)), b: B.b, el: elOf(F, B.el), nm: B.nm, pu: B.pu ?? 0, sp: B.run ? Math.round((B.len / B.run) * 1000) : 0, ...(Number.isFinite(y) ? { y } : {}) };
  const first = egAim(F, spec, { ...base, s: [stamp(a.x, a.z)], at: now + B.wu }, here, now, out);
  if (!first) return null;
  a.atk = { i: first.i, at: first.at, until: first.at + (first.sp ?? 0) + (B.rec ?? 600) };
  egFace(F, a, yaw, now);
  let at = first.at;
  for (let c = 0; c < chain; c++) {
    const ox = tx + Math.sin(yaw) * 3 * (c + 1), oz = tz + Math.cos(yaw) * 3 * (c + 1);
    const s = B.t === 'l' ? shLaneAt(tx, tz, yaw, B.len, B.w) : shDisc(ox, oz, B.t === 'd' ? B.r : 3);
    const gap = egChainGapMs(first.wu, [s]);
    at += gap;
    egAim(F, spec, { ...base, s: [s], at, wu: gap, ol: at - gap - now, nm: `${B.nm} (chained)` }, here, now, out);
  }
  for (let c = 0; c < twin; c++) {
    at += 1200;
    egAim(F, spec, { ...base, s: [shLaneAt(tx, tz, yaw, B.len, B.w)], at, wu: at - now, nm: 'Twin Charge' }, here, now, out);
  }
  if (B.run) {
    const L = Math.min(B.len, Math.hypot(tx - a.x, tz - a.z) + 4), [ex, ez] = egKeepOnFight(spec, a.x + Math.sin(yaw) * L, a.z + Math.cos(yaw) * L, K.r, a.y);
    const cut = egArchCut(spec, a.x, a.z, ex, ez, a.y);
    a.runTo = cut ? [cut[0], cut[1] - Math.sign(ez - a.z) * (K.r + 0.4), first.at + first.sp] : [ex, ez, first.at + first.sp];
  }
  return first;
}

/**
 * @param {any} F
 * @param {any} spec
 * @param {number} now
 * @param {{sub: string, x: number, z: number}[]} here
 * @param {() => number} rng
 * @param {any[]} out
 * @param {any} ctx
 */
export function egLegionStep(F, spec, now, here, rng, out, ctx = {}) {
  const D = ctx.decrees ?? {};
  const chain = D.chained ?? 0, twin = D.twincharge ?? 0;
  const lost = (m) => !!ctx.fadeOf?.(m.sub, now);
  const seenAll = here.filter((m) => !lost(m)), shadowAll = (ctx.shadow ?? here).filter((m) => !lost(m)), huntedAll = (ctx.hunted ?? []).filter((m) => !lost(m));
  for (const a of [...F.bodies]) {
    if (a.role !== EG_ROLE.add || !(a.hp > 0)) continue;
    if (now < (a.up ?? 0)) continue;
    const K = EG_LEGION_KINDS[a.k];
    if (a.atk) {
      if (now < a.atk.until) { if (a.runTo && now >= a.runTo[2]) { egPlace(F, a, a.runTo[0], a.runTo[1], now); a.runTo = null; } continue; }
      if (a.runTo) { egPlace(F, a, a.runTo[0], a.runTo[1], now); a.runTo = null; }
      a.atk = null;
    }
    if (egHas(a, EG_FL.stun) && now < (a.stunUntil ?? 0)) { egStop(F, a, now); continue; }
    const sure = egHas(a, EG_FL.unshaken), seen = sure ? here : seenAll;
    switch (a.k) {
      case EG_KIND.thrall: egStop(F, a, now); break;
      case EG_KIND.harrier: {
        const hunted = sure ? ctx.hunted ?? [] : huntedAll;
        const pool = ctx.span ? (sure ? ctx.shadow ?? here : shadowAll) : seen;
        let mark = a.tg ? (hunted.length ? hunted : pool).find((m) => m.sub === a.tg) ?? null : null;
        if (!mark || now - a.tgAt >= EG_RETARGET_MS) {
          if (hunted.length) mark = near(a, hunted)?.m ?? null;
          else mark = ctx.anchor ? far(ctx.anchor[0], ctx.anchor[1], pool) : near(a, pool)?.m ?? null;
          a.tg = mark?.sub ?? null; a.tgAt = now;
        }
        if (!mark) { egStop(F, a, now); break; }
        const hunt = hunted.includes(mark);
        if (Math.hypot(a.x - mark.x, a.z - mark.z) <= EG_BITE_REACH && (hunt || !ctx.span || here.some((m) => m.sub === mark.sub)) && egSameStorey(spec, a, mark)) {
          egStop(F, a, now);
          const bl = addBlow(F, spec, a, a.x, a.z, now, here, out, { chain });
          if (bl && hunt) bl.hn = mark.sub;
          break;
        }
        if (ctx.span) walkAir(F, spec, a, mark.x, mark.z, 1, K.speed, now, mark);
        else if (hunt) {
          const [kx, kz] = egKeepOnFight(spec, mark.x, mark.z, 0.5, a.y);
          if (Math.hypot(a.x - kx, a.z - kz) <= EG_HUNT_LEAVE_M || !egGroundAt(spec, a.x, egFeetY(spec, a.y), a.z, 0.5)) walkAir(F, spec, a, mark.x, mark.z, 1, K.speed, now, mark);
          else walkGraph(F, spec, a, kx, kz, 0, K.speed, now);
        } else walkGraph(F, spec, a, mark.x, mark.z, 1, K.speed, now, mark.y);
        break;
      }
      case EG_KIND.sapper: {
        const goal = ctx.sapGoal?.(a);
        if (!goal) { egStop(F, a, now); break; }
        if (Math.hypot(a.x - goal[0], a.z - goal[1]) <= (goal[2] ?? 1.6)) { egStop(F, a, now); ctx.sapAt?.(a); break; }
        walkGraph(F, spec, a, goal[0], goal[1], (goal[2] ?? 1.6) * 0.8, K.speed, now);
        break;
      }
      case EG_KIND.bearer: {
        const n = near(a, seen);
        if (!n || n.d > 6 || now < (a.next ?? 0) || !egSameStorey(spec, a, n.m)) break;
        a.next = now + K.blow.every;
        addBlow(F, spec, a, a.x, a.z, now, here, out, { chain });
        break;
      }
      case EG_KIND.breaker: case EG_KIND.dlord: case EG_KIND.kynval: {
        const n = near(a, seen);
        if (!n) { egStop(F, a, now); break; }
        const reach = a.k === EG_KIND.breaker ? 14 : a.k === EG_KIND.dlord ? K.blow.reach : 3.5;
        if (n.d <= reach && now >= (a.next ?? 0) && egSameStorey(spec, a, n.m)) {
          egStop(F, a, now);
          addBlow(F, spec, a, n.m.x, n.m.z, now, here, out, { chain, twin: a.k === EG_KIND.breaker ? twin : 0 });
          a.next = now + (a.k === EG_KIND.breaker ? 4000 : 2600);
          if (a.k === EG_KIND.kynval && egHas(a, EG_FL.searing) && ctx.pool) ctx.pool(a.x, a.z, 2.5, now + K.blow.wu, 6000, 0.05, 2, F.el, 'burn', a.y);
          break;
        }
        walkGraph(F, spec, a, n.m.x, n.m.z, a.k === EG_KIND.breaker ? 10 : 1.5, K.speed, now, n.m.y);
        break;
      }
      case EG_KIND.caster: {
        const n = near(a, seen);
        if (!n) { egStop(F, a, now); break; }
        if (n.d < EG_CASTER_RANGE[0] || n.d > EG_CASTER_RANGE[1]) {
          const want = (EG_CASTER_RANGE[0] + EG_CASTER_RANGE[1]) / 2, ux = (a.x - n.m.x) / (n.d || 1), uz = (a.z - n.m.z) / (n.d || 1);
          walkGraph(F, spec, a, n.m.x + ux * want, n.m.z + uz * want, 0.5, K.speed, now);
        } else egStop(F, a, now);
        const overlooks = (m) => a.stand > 0 && Number.isFinite(a.ov) && Number.isFinite(m.y) && egOneStorey(a.ov, egStoreyY(spec, m.x, m.y, m.z));
        const mine = egByHeight(spec) ? seen.filter((m) => egSameStorey(spec, a, m) || overlooks(m)) : seen;
        if (now >= (a.next ?? 0) && mine.length) {
          const tgt = mine[Math.floor(rng() * mine.length)] ?? n.m;
          a.next = now + K.blow.every + Math.floor(rng() * K.blow.jitter);
          const bl = addBlow(F, spec, a, tgt.x, tgt.z, now, here, out, { chain, atFeet: true, y: a.stand > 0 && Number.isFinite(tgt.y) ? egStoreyY(spec, tgt.x, tgt.y, tgt.z) : NaN });
          if (bl && ctx.pool) ctx.pool(tgt.x, tgt.z, POOLS.hellfire.r, bl.at, POOLS.hellfire.ms, POOLS.hellfire.pct, POOLS.hellfire.base, F.el, 'burn', bl.y);
        }
        break;
      }
      case EG_KIND.diver: {
        if (ctx.span) { diverOnSpan(F, spec, a, K, now, here, out, ctx, chain, sure ? ctx.shadow ?? here : shadowAll); break; }
        const n = near(a, seen);
        if (!n) { egStop(F, a, now); break; }
        if (now >= (a.next ?? 0) && egOnFight(spec, n.m.x, n.m.z, -3, n.m.y)) {
          a.next = now + K.blow.every;
          egStop(F, a, now);
          addBlow(F, spec, a, n.m.x, n.m.z, now, here, out, { chain });
          break;
        }
        const t = (now / 1000) * 0.6 + a.i;
        walkAir(F, spec, a, n.m.x + Math.sin(t) * 8, n.m.z + Math.cos(t) * 8, 0.5, K.speed, now, n.m);
        break;
      }
      case EG_KIND.lurker: {
        if (egHas(a, EG_FL.dormant)) {
          const w = near(a, here);
          if (w && w.d <= K.wake) egLurkerWake(F, a, now, out);
          break;
        }
        const n = near(a, seen);
        if (!n) { egStop(F, a, now); break; }
        if (n.d <= 2.5 && now >= (a.next ?? 0) && egSameStorey(spec, a, n.m)) { egStop(F, a, now); addBlow(F, spec, a, a.x, a.z, now, here, out, { chain }); a.next = now + 2500; break; }
        walkGraph(F, spec, a, n.m.x, n.m.z, 1.5, K.speed, now, n.m.y);
        break;
      }
      case EG_KIND.binder: {
        const n = near(a, seen);
        if (a.cast) {
          if (now >= a.cast.until) {
            const g = a.cast.g;
            a.cast = null; a.raised = 1;
            if (F.pg.raise?.[0] === a.i) F.pg.raise = null;
            if (egLegionSummon(F, [g.k], [Number.isFinite(g.y) ? [g.x, g.z, g.y] : [g.x, g.z]], now, out, { wave: a.wv }).length) out.push({ k: 'esay', w: 'raised' });
          }
          break;
        }
        if (n && n.d < 8) { const ux = (a.x - n.m.x) / (n.d || 1), uz = (a.z - n.m.z) / (n.d || 1); walkGraph(F, spec, a, a.x + ux * 4, a.z + uz * 4, 0.5, K.speed, now); }
        const fallen = F.mem.fallen ?? [], g = !a.raised && egLegionRoom(F) > 0 ? fallen.filter((x) => x.wv === a.wv && x.k !== EG_KIND.binder).pop() : null;
        if (g) { fallen.splice(fallen.indexOf(g), 1); egStop(F, a, now); a.cast = { g, at: now, until: now + K.raiseMs, dmg: 0, max: a.max / 10 }; F.pg.raise = [a.i, now + K.raiseMs]; out.push({ k: 'efl', i: a.i, fl: a.fl | EG_FL.lit }); }
        break;
      }
      case EG_KIND.wraith: {
        const tied = F.tethers.find((t) => t[0] === a.i && t[2] === 0);
        if (!here.length) { egStop(F, a, now); break; }
        if (tied) {
          const m = here.find((x) => x.sub === tied[1]);
          if (!m || Math.hypot(m.x - a.x, m.z - a.z) > K.drain.brk) { F.tethers = F.tethers.filter((t) => t !== tied); F.mem.txDirty = 1; }
          else walkAir(F, spec, a, m.x, m.z, 5, K.speed, now, m);
          break;
        }
        const n = near(a, seen);
        if (!n) { egStop(F, a, now); break; }
        if (n.d <= K.drain.r) { F.tethers.push([a.i, n.m.sub, 0, K.drain.r * 100 + K.drain.brk]); F.mem.txDirty = 1; egStop(F, a, now); break; }
        walkAir(F, spec, a, n.m.x, n.m.z, 4, K.speed, now, n.m);
        break;
      }
      case EG_KIND.ghost: {
        const foes = egBodiesOf(F, EG_ROLE.add).filter((b) => !egHas(b, EG_FL.friend) && !egHas(b, EG_FL.ward));
        let best = null, bd = Infinity;
        for (const f of foes) { const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd) { bd = d; best = f; } }
        if (!best) { egStop(F, a, now); break; }
        if (bd <= 2.5) { egStop(F, a, now); if (now >= (a.next ?? 0)) { a.next = now + 1500; ctx.ghostHit?.(a, best); } break; }
        if (ctx.span) walkAir(F, spec, a, best.x, best.z, 1.5, K.speed, now, best);
        else walkGraph(F, spec, a, best.x, best.z, 1.5, K.speed, now);
        break;
      }
      case EG_KIND.deserter: {
        const goal = ctx.deserterGoal?.(a);
        if (!goal) { egStop(F, a, now); break; }
        if (Math.hypot(a.x - goal[0], a.z - goal[1]) <= 2.5) { egStop(F, a, now); if (now >= (a.next ?? 0)) { a.next = now + 1000; ctx.deserterHit?.(a); } break; }
        walkGraph(F, spec, a, goal[0], goal[1], 2, K.speed, now);
        break;
      }
      case EG_KIND.standard: {
        const pts = ctx.rally ?? [];
        if (!pts.length) break;
        if (!a.goal || now >= (a.goalAt ?? 0)) { a.ri = ((a.ri ?? -1) + 1) % pts.length; a.goal = pts[a.ri]; a.goalAt = now + 20_000; }
        walkGraph(F, spec, a, a.goal[0], a.goal[1], 0.5, K.speed, now);
        break;
      }
      case EG_KIND.shade: {
        if (now >= a.burstAt) {
          if (!a.burst) { a.burst = 1; const S = EG_LEGION_KINDS[EG_KIND.shade].blow; egAim(F, spec, { o: a.i, s: [shDisc(a.x, a.z, S.r)], at: now + S.wu, wu: S.wu, p: (D.shades >= 2 ? 0.15 : 0.1) * egShareX(F.c), b: 0, el: null, nm: S.nm }, here, now, out); a.atk = { at: now + S.wu, until: now + S.wu + 200 }; }
          else egGone(F, [a], EG_GONE.crumbled, '', now, out);
          break;
        }
        const m = seen.find((x) => x.sub === a.tg);
        if (m) walkAir(F, spec, a, m.x, m.z, 0.5, K.speed, now, m);
        break;
      }
      default: break;
    }
  }
}

export function egBinderBroken(F, a, out) {
  if (!a?.cast) return false;
  a.cast = null; a.raised = 1;
  if (F.pg.raise?.[0] === a.i) F.pg.raise = null;
  out.push({ k: 'esay', w: 'raisebroken' });
  return true;
}
/**
 * @param {any} F
 * @param {any} a
 * @param {number} now
 * @param {any[]} out
 */
export function egSpotted(F, a, now, out) {
  if (!a || a.role !== EG_ROLE.add || !(a.hp > 0) || egHas(a, EG_FL.friend)) return false;
  let broke = false;
  for (const b of F.blows.filter((x) => x.o === a.i && x.at > now)) { egCut(F, b.i, out); broke = true; }
  const held = (F.held ?? []).filter((h) => h.b?.o === a.i);
  if (held.length) { F.held = F.held.filter((h) => !held.includes(h)); broke = true; }
  if (broke) { a.atk = null; a.runTo = null; }
  return egBinderBroken(F, a, out) || broke;
}
export function egLurkerWake(F, a, now, out) {
  if (!a || !egHas(a, EG_FL.dormant)) return false;
  egSetFl(F, a, EG_FL.dormant, false, out);
  a.up = now + 600;
  if (!F.mem.stirred) { F.mem.stirred = 1; out.push({ k: 'esay', w: 'stirs' }); }
  return true;
}
export function egIsleAhead(isles, s, spec = null) {
  let isle = null, ia = 0;
  for (const d of isles ?? []) {
    const a = spec ? egRouteAlong(spec, d) : d.z;
    if (a + d.r > s && (!isle || a < ia)) { isle = d; ia = a; }
  }
  return isle;
}
function diverOnSpan(F, view, a, K, now, here, out, ctx, chain, shadow = ctx.shadow ?? here) {
  const m = near(a, shadow)?.m ?? null;
  if (!m) { egStop(F, a, now); return; }
  const isle = egIsleAhead(ctx.isles, egRouteAlong(view, m), view) ?? { t: 'd', x: m.x, z: m.z, r: 0, y: 0 };
  const on = here.some((q) => q.sub === m.sub) && egGroundAt({ fl: [isle] }, m.x, m.y, m.z, 0.3);
  if (on && 2 * isle.r >= EG_DIVE_GROUND_M && Math.hypot(a.x - m.x, a.z - m.z) <= K.blow.len && now >= (a.next ?? 0)) {
    a.next = now + K.blow.every;
    egStop(F, a, now);
    addBlow(F, view, a, m.x, m.z, now, here, out, { chain });
    return;
  }
  const t = (now / 1000) * 0.6 + a.i;
  walkAir(F, view, a, isle.x + Math.sin(t) * EG_DIVER_WAIT_R, isle.z + Math.cos(t) * EG_DIVER_WAIT_R, 0.5, K.speed, now, isle);
}

export function egAddSlain(F, spec, a, sub, now, here, out, ctx = {}) {
  const D = ctx.decrees ?? {};
  (F.mem.fallen ??= []).push({ k: a.k, x: a.x, z: a.z, wv: a.wv, ...(egByHeight(spec) && Number.isFinite(a.y) ? { y: a.y } : {}) });
  if (F.mem.fallen.length > 24) F.mem.fallen.shift();
  if (D.pyre) egAim(F, spec, { o: 0, s: [shDisc(a.x, a.z, D.pyre >= 2 ? 3.5 : 2.5)], at: now + (D.pyre >= 2 ? 1200 : 1000), wu: D.pyre >= 2 ? 1200 : 1000, p: (D.pyre >= 2 ? 0.15 : 0.1) * egShareX(F.c), b: 0, el: 'fire', nm: 'Pyre', y: a.y }, here, now, out);
  if (D.shades && a.k !== EG_KIND.shade && sub) { const s = egLegionRaise(F, [EG_KIND.shade], [spotOf(spec, a)], now, out, {}); if (s[0]) { s[0].tg = sub; s[0].burstAt = now + EG_SHADE_MS; s[0].up = now; } }
  if (D.rally) {
    const x = D.rally >= 2 ? 0.15 : 0.1;
    for (const b of egBodiesOf(F, EG_ROLE.add)) if (b.wv === a.wv && b !== a && (b.rally ?? 0) < 3) { b.rally = (b.rally ?? 0) + 1; const add = Math.round(b.h0 * x); b.max += add; b.hp += add; }
  }
  if (D.soulpools && ctx.pool) ctx.pool(a.x, a.z, D.soulpools >= 2 ? 3.5 : 2.5, now, 8000, 0, 0, null, 'soul', a.y);
}
export function egSquad(F, spots, now, out) {
  return EG_AFFIXES.map((af, j) => {
    const flag = { searing: EG_FL.searing, shielded: EG_FL.shielded, wrathful: EG_FL.wrathful, unshaken: EG_FL.unshaken }[af];
    const [b] = egLegionSummon(F, [EG_KIND.kynval], [spots[j % spots.length]], now, out, { need: 1, fl: EG_FL.elite | flag });
    if (b && af === 'shielded') b.shield = Math.round(b.max / 4);
    return b;
  }).filter(Boolean);
}
export const egShieldTurns = (b, px, pz) => b?.role === EG_ROLE.add && egHas(b, EG_FL.shielded) && (b.shield ?? 0) > 0 && !egFromBehind(b, px, pz);
export function egShieldSoak(F, b, got, out) {
  if (!(got > 0) || b?.role !== EG_ROLE.add || !((b.shield ?? 0) > 0)) return 0;
  const soak = Math.min(b.shield, got);
  b.shield -= soak; b.hp += soak;
  if (b.shield <= 0) egSetFl(F, b, EG_FL.shielded, false, out);
  return soak;
}
export function egFromBehind(b, px, pz) {
  const yaw = b.yaw ?? 0, at = Math.atan2(px - b.x, pz - b.z);
  return Math.abs(wrapAngle(at - yaw)) > (2 * Math.PI) / 3;
}
export function egFromFront(b, px, pz) {
  const yaw = b.yaw ?? 0, at = Math.atan2(px - b.x, pz - b.z);
  return Math.abs(wrapAngle(at - yaw)) <= Math.PI / 3;
}
