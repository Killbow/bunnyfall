// @ts-check
import { PHASE_AT, SHIELD_MS, THREAT_PICK, THREAT_DECAY, HIT_KINDS, STUN_MS, STUN_HIT_X } from '../gateBrain.js';
import { ATTACKS, POOLS } from '../gateBrain.js';
import { GATE_ASPECTS, gateAspectOf } from '../gateMods.js';
import { dpsRef, retireShare, restoreShare } from '../gateBrain.js';
import { EG_ROLE, EG_FL, EG_GONE, egBodyNew, egWalk, egStop, egPlace, egAim, egGone, egHas, egSetFl, egHpTeam, egBodiesOf, egBodyById, egMark, egUnmark, egMarkOf, egShareX, egCut, egSaid, egObSay, EG_TELL_LEAD_MS, EG_FEINT_AT } from './egBodies.js';
import { egHitBody, egFightState } from './egBodies.js';
import { egFace } from './egBodies.js';
import { egUnionHeld } from './egBodies.js';
import { shDisc, shLane, shLaneAt, shCone, shRing, shAll, shOut, egErrandMs, egBlowFrom, egChainGapMs } from './egShape.js';
import { egBlowOf, egInBlow } from './egShape.js';
import { EG_LORDS, EG_DECREES, EG_DECREE_BY_KEY, EG_LAW_UNIT, EG_BANDS, egKeepOnFight, egOnFight, egFightProfile, egBandOfCircle } from './egLaw.js';
import { EG_KIND, egLegionRaise, egWaveKinds, egWaveSize, egFromBehind, egFromFront } from './egLegion.js';
import { egLegionSummon } from './egLegion.js';
import { walkGraph, walkAir } from './egLegion.js';
import { egFightView, egWalkGraph, egRegionAt, egKeepInRegion, egArchCut, egWayOn, EG_LEVEL_M } from './egWalkGraph.js';
import { egByHeight, egFeetY, egBears } from './egWalkGraph.js';
import { egSameStorey } from './egLegion.js';
import { bossSeam } from '../bossSeam.js';
import { judgeShapes } from '../bossRef.js';
import { SD_ECHO_PAIR_MS } from '../sdRemnant.js';

export const EG_BOSS_KEYS = Object.freeze(['hound', 'spellmaster', 'armsmaster', 'ilthys', 'cairnkeeper', 'twins', 'morvayn', 'dusk', 'stalker', 'seyth', 'colossus', 'wyrm', 'garoth', 'kynreeve', 'kynmarcher', 'markynaz']);
export const egBossNo = (key) => EG_BOSS_KEYS.indexOf(key);
export function egBossLook(key, pt = 0) {
  if (key === 'kynreeve' || key === 'kynmarcher' || key === 'markynaz') return { mobile: 31, scale: 2.5 };
  if (key === 'twins') return { mobile: pt === 1 ? 25 : 26, scale: 2.6 };
  const L = EG_LORDS[key];
  return L ? { mobile: L.mobile, scale: L.scale } : { mobile: 31, scale: 3 };
}
export function egBossName(key, pt = 0) {
  if (key === 'twins') return pt === 1 ? 'Isk of the Frost Clan' : 'Vael of the Fire Clan';
  if (key === 'kynreeve') return 'The Kynreeve';
  if (key === 'kynmarcher') return 'The Kynmarcher';
  if (key === 'markynaz') return 'The Markynaz';
  return EG_LORDS[key]?.name ?? 'The Lord';
}

export const EG_TTK_S = 180;
export const EG_TTK_GROWTH = 1.07;
export const EG_TTK_GROWTH_DEEP = 1.03;
export function egTtkRef(c) {
  let t = EG_TTK_S;
  for (let k = 2; k <= c; k++) t *= k <= 20 ? EG_TTK_GROWTH : EG_TTK_GROWTH_DEEP;
  return t;
}
export const EG_PROVE_HP_S = 40;
export const EG_TWIN_SHARE = 0.55;
export const EG_TWIN_ONE_MS = 20_000;
export function egHoldHp(max, at) {
  let h = Math.floor(max * at) + 1;
  while (h / max <= at) h++;
  return h;
}
export const EG_MARK_FIRE = 2;
export const EG_MARK_FROST = 3;
export const EG_TOUCH_MS = 12_000;
export const EG_TOUCH_X = 1.25;
export const EG_FURY_RATIO = 1.5;
export const EG_FURY_EVERY_MS = 30_000;
export const EG_FURY_STEP = 0.1;
export const EG_WEIGHT_EVERY_MS = 30_000;
export const EG_WEIGHT_WU_MS = 3000;
export const EG_WEIGHT_PCT = 0.3;
export const EG_LORD_BREATH_MS = 700;
export const EG_LORD_WAKE_MS = 2500;
export const EG_CHOOSE_TRIES = 3;
export const EG_SHUN_MS = 6000;
export const EG_RUN_MS = 400;
export const EG_RUN_V_MAX = 28;
export const EG_LATTICE_W = 4;
export const EG_LATTICE_STEP_MS = 1400;
export const EG_CAGE_AGAIN_MS = 40_000;
export const EG_CONQUEST_EVERY_MS = 8000;
export const EG_CONQUEST_TELL_MS = 4000;
export const EG_CONQUEST_AGAIN_MS = 45_000;
export const EG_BANNER_WARD_MS = 25_000;
const gateRow = (A) => Object.freeze({ nm: A.name, ak: A.key, wu: A.windup, rec: A.recover, p: A.pct, b: A.base, range: A.range, minGap: A.minGap, w: A.w, ...(A.pool ? { pool: A.pool } : {}) });
const CLEAVE = gateRow(ATTACKS.cleave), SLAM = gateRow(ATTACKS.slam), CHARGE = gateRow(ATTACKS.charge), METEOR = gateRow(ATTACKS.meteor);
const HELLFIRE = gateRow(ATTACKS.hellfire);
const bodyR = (scale) => Math.max(0.8, (1.8 * scale) / 3);
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const r2 = (v) => Math.round(v * 100) / 100;

export function egLordLaw(D = {}) {
  const dc = [];
  for (const [k, rank] of Object.entries(D ?? {})) { const d = EG_DECREE_BY_KEY[k]; if (d && rank > 0) dc.push([d.id, rank >= 2 ? 2 : 1]); }
  const L = egFightProfile(dc).law;
  return { ...L, threatPick: L.threatPick ?? THREAT_PICK, threatDecay: L.threatDecay ?? THREAT_DECAY };
}
const LORD_DECREES = Object.freeze(EG_DECREES.filter((d) => d.fam === 'lord').map((d) => d.key));
/**
 * @param {any} D
 * @param {number} h
 * @returns {string|null}
 */
export function egMarkynazDecree(D, h) {
  for (let k = 0; k < LORD_DECREES.length; k++) { const key = LORD_DECREES[(h + k) % LORD_DECREES.length]; if (!(D?.[key] > 0)) return key; }
  return null;
}

/**
 * @param {string} key
 * @param {number} c
 */
export function egLordAspect(key, c) {
  const L = EG_LORDS[key];
  if (!L || key === 'twins') return null;
  if (key === 'garoth') return GATE_ASPECTS[Math.max(0, Math.floor(c / 5) - 4) % GATE_ASPECTS.length];
  const band = L.valk ? L.band : egBandOfCircle(c);
  return L.valk || L.band < band ? gateAspectOf(EG_BANDS[band].aspect) : null;
}
const elOf = (L, el) => (el != null && L?.asp ? gateAspectOf(L.asp)?.el ?? el : el);

function sharesOf(F, L) {
  if (L.fs) return L.fs;
  L.per = L.max / Math.max(1, F.team);
  L.fs = {};
  (F.subs ?? []).forEach((s, j) => { L.fs[s] = { share: L.per * dpsRef(F.lvs[j]), retired: false }; });
  return L.fs;
}
/**
 * @param {any} F
 * @param {string} sub
 * @param {number} lv
 * @param {boolean} admits
 */
export function egLordsShare(F, sub, lv, admits) {
  let moved = false;
  for (const L of F.bodies) {
    if (L.role !== EG_ROLE.lord || egHas(L, EG_FL.mirror)) continue;
    const fs = sharesOf(F, L), max0 = L.max;
    let p = fs[sub];
    if (admits && !p) p = fs[sub] = { share: L.per * dpsRef(lv), retired: true };
    if (admits) restoreShare(L, p);
    else if (p && !L.up2 && Object.values(fs).some((q) => q !== p && !q.retired)) retireShare(L, p);
    if (L.max === max0) continue;
    moved = true;
    if (L.hpFloor != null) L.hpFloor = egHoldHp(L.max, L.hold ?? L.hpFloor / max0);
  }
  if (moved) F.stateAt = 0;
  return moved;
}
/**
 * @param {any} F
 * @param {string[]} here
 */
export function egLordsStand(F, here) {
  const on = new Set(here);
  for (const L of egLordsOf(F)) {
    const fs = sharesOf(F, L);
    for (const [s, p] of Object.entries(fs)) if (!p.retired && !on.has(s) && Object.values(fs).some((q) => q !== p && !q.retired)) retireShare(L, p);
  }
}

function stand(F, spec, key, x, z, hp, now, out, o = {}) {
  const look = egBossLook(key, o.pt ?? 0), size = (F.mem.law ?? egLordLaw()).sizeX;
  return egBodyNew(F, EG_ROLE.lord, egBossNo(key), x, z, hp, { pt: o.pt ?? 0, r: bodyR(look.scale * size), sz: size === 1 ? 0 : Math.round(size * EG_LAW_UNIT), fl: o.fl ?? 0, now, out, key, ph: 1, up2: false, nextAt: Infinity, threat: {}, ward: 0, stunUntil: 0, yaw: Math.PI, lastBlow: '', run: 0, cds: {}, ...o.extra, ...(Number.isFinite(o.y) ? { y: o.y } : {}) });
}
export const egLordsOf = (F) => egBodiesOf(F, EG_ROLE.lord);
const mirrorsOf = (F, L) => egLordsOf(F).filter((x) => egHas(x, EG_FL.mirror) && x.by === L.i);
export const egObjsOf = (F, t) => egBodiesOf(F, EG_ROLE.obj).filter((o) => o.t === t);
function obj(F, t, x, z, hp, now, out, o = {}) {
  return egBodyNew(F, EG_ROLE.obj, EG_OBJ[t] ?? 0, x, z, hp > 0 ? hp : 1, { t, r: o.r ?? 1.2, fl: hp > 0 ? 0 : EG_FL.ward, pt: o.pt ?? 0, now, out, st: 0, ...o.extra, ...(Number.isFinite(o.y) ? { y: o.y } : {}) });
}
const spotY = (spec, q) => (egByHeight(spec) && Number.isFinite(q?.y) ? q.y / 100 : NaN);
export const EG_OBJ = Object.freeze({ rift: 0, anchor: 1, rune: 2, gem: 3, haven: 4, brazier: 5, banner: 6, heart: 7, seal: 8, pillar: 9, standard: 10, chain: 11, relic: 12, isle: 13, spark: 14, plate: 15, cache: 16, niche: 17, shrine: 18, sutler: 19, engine: 20, image: 21, umbra: 22, memento: 23, vault: 24, stone: 25, fwall: 26 });

function pickTarget(L, here, rng, law) {
  if (!here.length) return null;
  let top = null, t = 0;
  for (const m of here) { const v = L.threat[m.sub] ?? 0; if (v > t) { t = v; top = m; } }
  if (top && rng() < law.threatPick) return top;
  return here[Math.floor(rng() * here.length)];
}
const regionOf = (view, G, x, z, y = NaN, hint = -1) => /** @type {number} */ (egRegionAt(view, G, x, z, y, Number.isInteger(hint) ? hint : -1)[0]);
function lordWalk(F, spec, L, gx, gz, stop, speed, now, gy = NaN) {
  const view = egFightView(spec);
  if (!view?.fl?.length) { egWalk(F, L, gx, gz, stop, speed, now, spec, L.r); return; }
  const G = egWalkGraph(view);
  egWayOn(view, L, G);
  const from = regionOf(view, G, L.x, L.z, egFeetY(view, L.y), L.fr), to = regionOf(view, G, gx, gz, Number.isFinite(gy) ? gy : egFeetY(view, L.y));
  if (from === to) { egWalk(F, L, gx, gz, stop, speed, now, spec, L.r); return; }
  walkGraph(F, view, L, gx, gz, stop, speed, now, gy);
}
function oneLevel(view, L, m) {
  if (!view?.fl?.length) return true;
  const G = egWalkGraph(view), a = regionOf(view, G, L.x, L.z, egFeetY(view, L.y), L.fr), b = regionOf(view, G, m.x, m.z, m.y);
  return Math.abs((view.fl[G.rg[a].f].y ?? 0) - (view.fl[G.rg[b].f].y ?? 0)) <= EG_LEVEL_M;
}
function runTo(view, L, to) {
  const cut = egArchCut(view, L.x, L.z, to[0], to[1], L.y);
  let end = cut ? [cut[0], cut[1] - Math.sign(to[1] - L.z) * (L.r + 0.4)] : to;
  if (!view?.fl?.length) return end;
  const H = egFeetY(view, L.y), G = egWalkGraph(view), from = regionOf(view, G, L.x, L.z, H, L.fr), at = regionOf(view, G, end[0], end[1], H, from);
  if (Math.abs((view.fl[G.rg[at].f].y ?? 0) - (view.fl[G.rg[from].f].y ?? 0)) > EG_LEVEL_M) end = egKeepInRegion(view, G, from, end[0], end[1], L.r);
  return end;
}
const nearest = (x, z, here) => { let best = null, bd = Infinity; for (const m of here) { const d = dist(x, z, m.x, m.z); if (d < bd) { bd = d; best = m; } } return best; };

const scaleStamps = (law, stamps, ch) => stamps.map((s) => (law.radiusX === 1 || ch ? s : s[0] === 'd' ? shDisc(s[1], s[2], s[3] * law.radiusX) : s[0] === 'c' ? shCone(s[1], s[2], s[3], s[4] * law.radiusX, s[5]) : s[0] === 'l' ? shLane(s[1], s[2], s[3], s[4], s[5] * law.radiusX) : s));
function lordBlow(F, spec, L, stamps, B, here, now, out, o = {}) {
  const law = F.mem.law ?? egLordLaw();
  const p = o.ch ? B.p : B.p * egShareX(F.c, (L.champ ? 1 : F.mem.furyX ?? 1) * law.dmgX * (L.shareX ?? 1));
  const at = now + (o.delay ?? 0) + B.wu;
  const nm = (B.ak && L.asp && gateAspectOf(L.asp)?.names?.[B.ak]) || B.nm;
  const flat = o.ch || o.place;
  const blow = egAim(F, spec, { o: L.i, s: scaleStamps(law, stamps, o.ch), at, wu: B.wu + (o.delay ?? 0), p, b: B.b, el: elOf(L, B.el === undefined ? null : B.el), nm, ch: o.ch ? 1 : 0, pu: B.pu ?? 0, sp: B.sp ?? 0 }, flat ? [] : here, now, out, flat ? 0 : EG_TELL_LEAD_MS);
  if (blow && o.feint) (F.mem.feints ??= []).push([blow.i]);
  if (blow && B.pool) (F.mem.pools ??= {})[blow.i] = [B.pool.r, B.pool.ms, B.pool.pct * law.dmgX, B.pool.base * law.dmgX];
  return blow;
}
function wouldHold(F, spec, L, stamps, B, here, now, delay = 0) {
  const law = F.mem.law ?? egLordLaw();
  const blow = egBlowOf({ i: 0, o: L.i, s: scaleStamps(law, stamps, false), at: 0, wu: B.wu + delay, p: 0, nm: B.nm, sp: B.sp ?? 0 });
  blow.at = now + EG_TELL_LEAD_MS + blow.wu;
  if (egByHeight(spec) && Number.isFinite(L.y)) blow.y = r2(L.y);
  const pools = (F.mem.pools ??= {}), had = pools[0];
  if (B.pool) pools[0] = [B.pool.r, B.pool.ms, 0, 0];
  try { return egUnionHeld(F, spec, blow, here, now); } finally { if (had === undefined) delete pools[0]; else pools[0] = had; }
}
function pickSome(t, here, k, rng) {
  const rest = here.filter((m) => m.sub !== t?.sub);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [...(t ? [t] : []), ...rest].slice(0, k);
}
function kitPlace(F, L, x, z, now) { if (L.atk) L.atk.to = null; egPlace(F, L, x, z, now); }
function inRing(p, ring, r) {
  const dx = p[0] - ring.x, dz = p[1] - ring.z, d = Math.hypot(dx, dz), R = Math.max(0, ring.r - r - 0.2);
  return d <= R || d < 1e-6 ? p : [r2(ring.x + (dx / d) * R), r2(ring.z + (dz / d) * R)];
}
function furyChain(F, spec, L, blow, here, now, out) {
  if (!blow || (F.mem.furySteps ?? 0) < 2 || blow.ch || L.champ) return;
  const gap = egChainGapMs(blow.wu, blow.s);
  const c = egAim(F, spec, { o: L.i, s: blow.s, at: blow.at + gap - EG_TELL_LEAD_MS, wu: gap, ol: blow.at - now - EG_TELL_LEAD_MS, p: blow.p, b: blow.b, el: blow.el, nm: `${blow.nm} (fury)`, pu: blow.pu, sp: blow.sp }, here, now, out, EG_TELL_LEAD_MS);
  if (c) c.after = blow.i;
}
function ward(F, L, ms, now, out) { const law = F.mem.law ?? egLordLaw(); L.ward = Math.max(L.ward, now + ms * law.shieldX); egSetFl(F, L, EG_FL.ward, true, out); }
export function egStun(F, L, ms, now, out) { L.stunUntil = Math.max(L.stunUntil, now + ms); L.atk = null; egStop(F, L, now); egSetFl(F, L, EG_FL.stun, true, out); out.push({ k: 'esay', w: 'stunned', n: egBossName(L.key, L.pt) }); }
const say = (out, w, extra = {}) => out.push({ k: 'esay', w, ...extra });
export const EG_HAVEN_GRID_M = 0.5;
/**
 * @param {number[][]} havens
 * @param {{x: number, z: number, r: number}} f
 */
export function egHavenRouteM(havens, f) {
  const far = (x, z) => { let best = Infinity; for (const h of havens) best = Math.min(best, Math.max(0, dist(x, z, h[0], h[1]) - h[2])); return best; };
  let worst = 0;
  for (let a = 0; a < 360; a += 2) worst = Math.max(worst, far(f.x + Math.sin((a * Math.PI) / 180) * f.r, f.z + Math.cos((a * Math.PI) / 180) * f.r));
  const g = EG_HAVEN_GRID_M, k = Math.floor(f.r / g);
  for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) if ((i * g) ** 2 + (j * g) ** 2 <= f.r * f.r) worst = Math.max(worst, far(f.x + i * g, f.z + j * g));
  return worst + g / Math.SQRT2;
}
const havenWu = (havens, f) => egErrandMs(egHavenRouteM(havens, f));
export const EG_HAVENS_MAX = 8;
/**
 * @param {any} spec
 * @param {number[][]} base
 * @param {number} aim
 */
export function egHavenFloor(spec, base, aim, y = NaN) {
  const havens = base.map((h) => [...h]), G = floorWalker(spec, y);
  if (!G) return { havens, routeM: 0 };
  const g = G.g;
  for (const [hx, hz, hr] of havens) G.spread(hx, hz, hr);
  let [far, worst] = G.farthest();
  while (worst + g / Math.SQRT2 > aim && havens.length < EG_HAVENS_MAX && far >= 0) {
    const [hx, hz] = egKeepOnFight(spec, G.x0 + (far % G.W) * g, G.z0 + Math.floor(far / G.W) * g, 3, y), h = [r2(hx), r2(hz), 3];
    havens.push(h); G.spread(h[0], h[1], h[2]);
    [far, worst] = G.farthest();
  }
  return { havens, routeM: worst + g / Math.SQRT2 };
}
/**
 * @param {any} spec
 * @param {number} [y]
 */
function floorWalker(spec, y = NaN) {
  const g = EG_HAVEN_GRID_M, fl = spec?.fl ?? [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const box = (x, z, r) => { x0 = Math.min(x0, x - r); z0 = Math.min(z0, z - r); x1 = Math.max(x1, x + r); z1 = Math.max(z1, z + r); };
  for (const f of fl) { if (f.t === 'd') box(f.x, f.z, f.r); else if (f.t === 'l') { box(f.ax, f.az, f.hw); box(f.bx, f.bz, f.hw); } else for (const [px, pz] of f.poly ?? []) box(px, pz, 0); }
  if (!Number.isFinite(x0)) return null;
  const W = Math.floor((x1 - x0) / g) + 1, H = Math.floor((z1 - z0) / g) + 1, N = W * H;
  const floor = new Uint8Array(N), D = new Float64Array(N).fill(Infinity);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (egOnFight(spec, x0 + i * g, z0 + j * g, 0, y)) floor[j * W + i] = 1;
  const spread = (hx, hz, hr) => {
    const heap = [], push = (d, c) => { heap.push([d, c]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length && last) { heap[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (let c = 0; c < N; c++) if (floor[c] && dist(x0 + (c % W) * g, z0 + Math.floor(c / W) * g, hx, hz) <= hr && D[c] > 0) { D[c] = 0; push(0, c); }
    while (heap.length) {
      const [d, c] = pop();
      if (d > D[c]) continue;
      const ci = c % W, cj = Math.floor(c / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj;
        if ((!di && !dj) || i < 0 || j < 0 || i >= W || j >= H) continue;
        const q = j * W + i, nd = d + (di && dj ? g * Math.SQRT2 : g);
        if (floor[q] && nd < D[q]) { D[q] = nd; push(nd, q); }
      }
    }
  };
  const farthest = () => { let best = -1, bd = -1; for (let c = 0; c < N; c++) if (floor[c] && Number.isFinite(D[c]) && D[c] > bd) { bd = D[c]; best = c; } return [best, Math.max(0, bd)]; };
  const at = (x, z) => {
    const ci = Math.round((x - x0) / g), cj = Math.round((z - z0) / g);
    let best = Infinity;
    for (let r = 0; r <= 2 && !Number.isFinite(best); r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = ci + di, j = cj + dj;
      if (i >= 0 && j >= 0 && i < W && j < H && floor[j * W + i]) best = Math.min(best, D[j * W + i] + Math.hypot(di, dj) * g);
    }
    return best;
  };
  return { g, W, x0, z0, spread, farthest, at, clear: () => { D.fill(Infinity); } };
}
export const EG_RUNE_STAND_M = 1.8;
/**
 * @param {any} spec
 * @param {number[][]} runes
 * @param {number} n
 */
export function egRuneRouteM(spec, runes, n, y = NaN) {
  const G = runes.length ? floorWalker(spec, y) : null;
  if (!G) return 0;
  const half = G.g / Math.SQRT2;
  if (n >= runes.length) {
    let worst = 0;
    for (const [x, z] of runes) { G.clear(); G.spread(x, z, EG_RUNE_STAND_M); worst = Math.max(worst, G.farthest()[1]); }
    return worst + half;
  }
  G.spread(runes[0][0], runes[0][1], EG_RUNE_STAND_M);
  let route = G.farthest()[1] + half;
  for (let j = 1; j < runes.length; j++) { G.clear(); G.spread(runes[j][0], runes[j][1], EG_RUNE_STAND_M); route += G.at(runes[j - 1][0], runes[j - 1][1]) + half; }
  return route;
}
function mainDisc(spec, L) {
  const H = egFeetY(spec, L.y), all = (spec.fl ?? []).filter((f) => f.t === 'd'), own = Number.isFinite(H) ? all.filter((f) => egBears(f.y ?? 0, H)) : all;
  const discs = own.length ? own : all;
  if (!discs.length) return Number.isFinite(H) ? { x: L.x, z: L.z, r: 18, y: H } : { x: L.x, z: L.z, r: 18 };
  if (discs.length === 1 || spec.kind !== 'court' || L.key === spec.lord) return discs[0];
  let best = discs[0], bd = Infinity;
  for (const f of discs) { const d = dist(L.x, L.z, f.x, f.z) - f.r; if (d < bd) { bd = d; best = f; } }
  return best;
}
function spotsOr(spec, L, role, k, rr, own = true) {
  const have = spec.spots?.[role];
  if (own && have?.length) return have.map((q) => (Number.isFinite(spotY(spec, q)) ? [q.x, q.z, spotY(spec, q)] : [q.x, q.z]));
  const f = mainDisc(spec, L), R = Math.min(rr, Math.max(2, f.r - 1.5));
  return Array.from({ length: k }, (_, j) => egKeepOnFight(spec, f.x + Math.sin((j / k) * 2 * Math.PI + Math.PI / 4) * R, f.z + Math.cos((j / k) * 2 * Math.PI + Math.PI / 4) * R, 1, f.y));
}

/**
 * @param {any} F
 * @param {any} spec
 * @param {string} key
 * @param {number} now
 * @param {any[]} out
 * @param {{ decrees?: any, n: number, at?: number[] }} ctx
 */
export function egLordsNew(F, spec, key, now, out, ctx) {
  const D0 = { ...(ctx.decrees ?? {}), ...(F.mem.lawD ?? {}) };
  const decree = key === 'markynaz' ? egMarkynazDecree(D0, F.h) : null;
  const D = decree ? { ...D0, [decree]: 1 } : D0;
  const law = egLordLaw(D);
  F.mem.lawD = D; F.mem.law = law;
  const asp = egLordAspect(key, F.c);
  const champ = key === 'kynreeve' || key === 'kynmarcher' || key === 'markynaz';
  const hp = (champ ? EG_PROVE_HP_S : egTtkRef(F.c)) * F.team * (champ ? F.X : 1) * law.hpX;
  const [x, z] = ctx.at ?? [spec.foe?.x ?? 0, spec.foe?.z ?? 0];
  if (key === 'twins') {
    const courts = spec.spots.court ?? [{ x, z }, { x, z: z + 20 }], one = ctx.n <= 2;
    const a = stand(F, spec, 'twins', courts[0].x, courts[0].z, hp * EG_TWIN_SHARE, now, out, { pt: 0, y: spotY(spec, courts[0]) });
    const b = stand(F, spec, 'twins', one ? courts[0].x + 6 : courts[1].x, one ? courts[0].z + 4 : courts[1].z, hp * EG_TWIN_SHARE, now, out, { pt: 1, y: spotY(spec, one ? courts[0] : courts[1]) });
    F.mem.twins = { a: a.i, b: b.i, crossAt: 0, one };
    egLordsPair(F, a, b, one ? EG_TWIN_ONE_MS : SD_ECHO_PAIR_MS);
    return [a, b];
  }
  const fy = egFeetY(spec, ctx.at?.[2] ?? spec.foe?.y);
  const L = stand(F, spec, key, x, z, hp, now, out, { ...(champ ? { extra: { champ: 1 } } : {}), y: fy });
  if (decree) L.decree = decree;
  if (asp) L.asp = asp.id;
  if (EG_LORDS[key]?.fly) egSetFl(F, L, EG_FL.fly, true, out);
  return [L];
}
/**
 * @param {any} F
 * @param {any} a
 * @param {any} b
 * @param {number} [ms]
 */
export function egLordsPair(F, a, b, ms = SD_ECHO_PAIR_MS) { F.mem.pair = { a: a.i, b: b.i, ms }; }
/** @param {any} F */
export function egLordsPairOf(F) {
  if (F.mem.pair || !F.mem.oldMasters) return F.mem.pair ?? null;
  const lords = F.bodies.filter((b) => b.role === EG_ROLE.lord && !b.champ && !egHas(b, EG_FL.mirror));
  const sm = lords.find((b) => b.key === 'spellmaster'), am = lords.find((b) => b.key === 'armsmaster'), [a, b] = sm && am ? [sm, am] : lords;
  if (a && b) egLordsPair(F, a, b);
  return F.mem.pair ?? null;
}
export function egLordsWake(F, spec, now, out, ctx) {
  let woke = 0;
  for (const L of egLordsOf(F)) {
    if (L.up2) continue;
    woke++;
    L.up2 = true; L.nextAt = now + EG_LORD_WAKE_MS; L.wokeAt = now; egSaid(L, L.ph, now);
    out.push({ k: 'eph', i: L.i, ph: L.ph });
    KITS[L.key]?.wake?.(F, spec, L, now, out, ctx);
  }
  if (!woke) return;
  F.mem.lordWokeAt ??= now;
  say(out, 'wake');
}
export const egLordsAwake = (F) => egLordsOf(F).some((L) => L.up2);
export const egLordsFell = (F) => !!F.mem.lordsFell;

/**
 * @param {any} F
 * @param {any} spec
 * @param {number} now
 * @param {{sub: string, x: number, z: number}[]} here
 * @param {() => number} rng
 * @param {any[]} out
 * @param {any} ctx
 */
export function egLordsStep(F, spec, now, here, rng, out, ctx) {
  const law = F.mem.law ?? egLordLaw();
  for (const [i] of F.mem.feints ?? []) { const b = F.blows.find((x) => x.i === i), cutAt = b ? egBlowFrom(b) + Math.round(b.wu * EG_FEINT_AT) : 0; if (b && now >= cutAt) egCut(F, i, out, cutAt); }
  F.mem.feints = (F.mem.feints ?? []).filter(([i]) => F.blows.some((b) => b.i === i) || (F.pend ?? []).some((q) => q.b.i === i) || F.held.some((h) => h.b?.i === i));
  const lords = egLordsOf(F);
  if (!lords.some((L) => L.up2)) return;
  for (const bl of F.blows) {
    if (bl.ld || now < bl.at) continue;
    bl.ld = 1;
    const pl = F.mem.pools?.[bl.i];
    if (pl) { delete F.mem.pools[bl.i]; for (const st of bl.s) zoneOut(F, 'burn', shDisc(st[1], st[2], pl[0]), bl.at, bl.at + pl[1], out, { p: pl[2], b: pl[3], el: bl.el, y: bl.y }); }
  }
  if (F.mem.pools) for (const k of Object.keys(F.mem.pools)) { const i = Number(k); if (!F.blows.some((b) => b.i === i) && !(F.pend ?? []).some((q) => q.b.i === i) && !F.held.some((h) => h.b?.i === i)) delete F.mem.pools[k]; }
  const view = egFightView(spec);
  const ttk = egTtkRef(F.c);
  const furious = lords.filter((L) => !L.champ);
  if (!F.mem.furyAt && furious.length && (ctx.covenant || now - (F.mem.lordWokeAt ?? now) >= EG_FURY_RATIO * ttk * 1000)) {
    F.mem.furyAt = now; F.mem.furySteps = 0;
    for (const L of furious) egSetFl(F, L, EG_FL.fury, true, out);
    say(out, 'fury', { n: egBossName(furious[0].key, 0) });
  }
  if (F.mem.furyAt && furious.length && now >= (F.mem.furyNext ?? F.mem.furyAt + EG_FURY_EVERY_MS)) {
    F.mem.furyNext = now + EG_FURY_EVERY_MS;
    F.mem.furySteps = (F.mem.furySteps ?? 0) + 1;
    F.mem.furyX = Math.min(1.5, (F.mem.furyX ?? 1) + EG_FURY_STEP);
    const L0 = furious[0], spots = [];
    for (let k = 0; k < egWaveSize(ctx.n); k++) { const a = rng() * Math.PI * 2; spots.push(egKeepOnFight(spec, L0.x + Math.sin(a) * 9, L0.z + Math.cos(a) * 9, 1, L0.y)); }
    egLegionRaise(F, egWaveKinds(F, rng, spots.length, { waveNo: (F.mem.waves = (F.mem.waves ?? 0) + 1) }), spots, now, out, { wave: 1000 + F.mem.waves });
  }
  if (ctx.covenant) {
    if (!F.mem.weightAt) { F.mem.weightAt = now; say(out, 'covenant'); }
    if (now >= (F.mem.weightNext ?? 0)) {
      F.mem.weightNext = now + EG_WEIGHT_EVERY_MS;
      lordBlow(F, spec, lords[0], [shAll()], { nm: "The Covenant's Weight", wu: EG_WEIGHT_WU_MS, p: EG_WEIGHT_PCT, b: 0, el: null }, here, now, out, { ch: true });
    }
  }
  for (const L of lords) {
    if (!L.up2 || !(L.hp > 0)) continue;
    if (L.mv) { const m = L.mv, len = Math.hypot(m.tx - m.x, m.tz - m.z), along = len < 1e-6 ? 0 : Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v); L.x = len < 1e-6 ? m.tx : m.x + ((m.tx - m.x) / len) * along; L.z = len < 1e-6 ? m.tz : m.z + ((m.tz - m.z) / len) * along; }
    if (law.threatDecay > 0) { const k = Math.max(0, 1 - law.threatDecay * ((now - (L.thAt ?? now)) / 1000)); for (const s of Object.keys(L.threat)) L.threat[s] *= k; }
    L.thAt = now;
    if (L.ward && now >= L.ward) { L.ward = 0; egSetFl(F, L, EG_FL.ward, !!F.mem.wardHeld?.[L.i], out); }
    if (L.stunUntil && now >= L.stunUntil) { L.stunUntil = 0; egSetFl(F, L, EG_FL.stun, false, out); }
    const mirror = egHas(L, EG_FL.mirror);
    const frac = L.hp / L.max;
    const want = frac <= PHASE_AT[1] ? 3 : frac <= PHASE_AT[0] ? 2 : 1;
    if (want > L.ph && !L.champ && !mirror) {
      ward(F, L, SHIELD_MS, now, out);
      for (let ph = L.ph + 1; ph <= want; ph++) {
        L.ph = ph; egSaid(L, ph, now);
        out.push({ k: 'eph', i: L.i, ph });
        phaseSay(F, L, out);
        KITS[L.key]?.phase?.(F, spec, L, ph, now, here, rng, out, ctx);
      }
    }
    if (!mirror) KITS[L.key]?.tick?.(F, spec, L, now, here, rng, out, ctx);
    pairTick(F, L, now, out);
    if (!(L.hp > 0)) continue;
    if (L.stunUntil > now || egHas(L, EG_FL.hidden)) continue;
    if (L.atk) {
      const A = L.atk;
      if (A.to && !A.moved && now >= A.at) { A.moved = 1; if (A.run > 0) egWalk(F, L, A.to[0], A.to[1], 0, Math.min(EG_RUN_V_MAX, Math.max(1, dist(L.x, L.z, A.to[0], A.to[1]) / (A.run / 1000))), now, spec, L.r, true); else egPlace(F, L, A.to[0], A.to[1], now); }
      if (now < A.until) continue;
      if (A.to) egPlace(F, L, A.to[0], A.to[1], now);
      L.atk = null; L.nextAt = Math.max(L.nextAt, now + EG_LORD_BREATH_MS);
    }
    if (L.busyUntil > now) continue;
    const duel = F.mem.challenge?.by === L.i && F.mem.challenge.r > 0 ? F.mem.challenge : null, inDuel = duel ? here.filter((m) => duel.subs.includes(m.sub)) : [];
    const shun = L.shun && now < L.shun[1] ? L.shun[0] : null, open = (q) => (shun && q.length > 1 ? q.filter((m) => m.sub !== shun) : q);
    const foes = open(inDuel.length ? inDuel : here), all = open(here);
    const target = L.key === 'kynreeve' ? (all.reduce((b, m) => ((L.threat[m.sub] ?? 0) > (L.threat[b?.sub] ?? -1) ? m : b), null) ?? nearest(L.x, L.z, all)) : (L.tg && now - (L.tgAt ?? 0) < 4000 ? foes.find((m) => m.sub === L.tg) : null) ?? pickTarget(L, foes, rng, law);
    if (!target) { egStop(F, L, now); continue; }
    if (L.tg !== target.sub) { L.tg = target.sub; L.tgAt = now; }
    if (now < L.nextAt) { if (!egHas(L, EG_FL.fly) && L.key !== 'colossus' && dist(L.x, L.z, target.x, target.z) > L.r + 4) lordWalk(F, spec, L, target.x, target.z, L.r + 1, L.speed ?? 3.4, now, target.y); continue; }
    const kit = KITS[L.key];
    const blows = (kit?.blows ?? []).filter((b) => (b.ph ?? 1) <= L.ph && (!b.when || b.when(F, L, target, here, ctx)) && now >= (L.cds[b.nm] ?? 0) && dist(L.x, L.z, target.x, target.z) - L.r <= (b.range ?? 40) && Math.max(0, dist(L.x, L.z, target.x, target.z) - L.r) >= (ctx.n === 1 && b.minGap1 != null ? b.minGap1 : b.minGap ?? 0)
      && (!b.run || oneLevel(view, L, target)) && (b.ch || egSameStorey(view, L, target)) && !(duel && b.duelNo));
    const fresh = blows.filter((b) => b.nm !== L.lastBlow || L.run < 2);
    const can = fresh.length ? fresh : blows;
    if (!can.length) { if (!egHas(L, EG_FL.fly) && L.key !== 'colossus') lordWalk(F, spec, L, target.x, target.z, L.r + 1, L.speed ?? 3.4, now, target.y); continue; }
    const wOf = (b) => (ctx.n === 1 && b.w1 != null ? b.w1 : b.w ?? 1);
    let B = null, made = null;
    const tried = new Set();
    for (let k = 0; k < EG_CHOOSE_TRIES && !B; k++) {
      const pool = can.filter((b) => !tried.has(b.nm));
      if (!pool.length) break;
      let x = rng() * pool.reduce((s, b) => s + wOf(b), 0), C = pool[pool.length - 1];
      for (const c of pool) { x -= wOf(c); if (x < 0) { C = c; break; } }
      if (C.fx || C.ch) { B = C; break; }
      const m2 = C.make(F, spec, L, target, here, rng, now, out, ctx);
      if (m2?.stamps && wouldHold(F, spec, L, m2.stamps, { ...C, ...(m2.B ?? {}) }, here, now, m2.delay ?? 0)) { tried.add(C.nm); continue; }
      B = C; made = m2 ?? { none: 1 };
    }
    if (!B) { if (!egHas(L, EG_FL.fly) && L.key !== 'colossus') lordWalk(F, spec, L, target.x, target.z, L.r + 1, L.speed ?? 3.4, now, target.y); L.nextAt = now + EG_LORD_BREATH_MS; if (tried.size) L.shun = [target.sub, now + EG_SHUN_MS]; continue; }
    egStop(F, L, now);
    egFace(F, L, Math.atan2(target.x - L.x, target.z - L.z), now);
    if (!made) made = B.make(F, spec, L, target, here, rng, now, out, ctx);
    if (made?.none) made = null;
    const blow = made?.stamps ? lordBlow(F, spec, L, made.stamps, { ...B, ...(made.B ?? {}) }, here, now, out, { feint: made.feint, ch: B.ch, delay: made.delay }) : null;
    if (blow) furyChain(F, spec, L, blow, here, now, out);
    if (made?.extra) for (const e of made.extra) { const b2 = lordBlow(F, spec, L, e.stamps, { ...B, ...e.B }, here, now, out, { delay: e.delay ?? 0 }); if (b2 && e.feint) (F.mem.feints ??= []).push([b2.i]); }
    L.cds[B.nm] = now + Math.max(B.cd ?? 0, made?.cd ?? 0);
    L.run = B.nm === L.lastBlow ? L.run + 1 : 1; L.lastBlow = B.nm;
    const wu = (blow?.wu ?? B.wu) + (made?.delay ?? 0), landAt = blow ? blow.at : now + wu;
    let to = made?.to && B.run ? runTo(view, L, made.to) : made?.to ?? null;
    if (duel && to) to = inRing(to, duel, L.r);
    L.atk = { at: landAt, until: landAt + (B.sp ?? 0) + (B.rec ?? 900), to, run: B.run ? B.sp || EG_RUN_MS : 0 };
  }
  errandsGive(F, here, ctx);
}

export const EG_ERRANDS_GIVEN = Object.freeze(['rune', 'seal', 'anchor', 'banner', 'brazier', 'heart', 'pillar', 'standard']);
export const EG_GIVEN_MAX = 12;
function errandsGive(F, here, ctx) {
  const nums = ctx.nums ?? Object.fromEntries((F.subs ?? []).map((s, j) => [s, j + 1]));
  const live = here.filter((m) => nums[m.sub] > 0).sort((a, b) => nums[a.sub] - nums[b.sub]);
  const old = F.mem.given ?? {}, given = {}, held = {};
  const half = Math.ceil(live.length / 2), group = (m) => (nums[m.sub] <= nums[live[half - 1]?.sub] ? 0 : 1);
  const nearest = (o, pool) => { let best = null, bd = Infinity; for (const m of pool) { const d = dist(o.x, o.z, m.x, m.z); if (d < bd - 1e-9) { bd = d; best = m; } } return best; };
  const objs = F.bodies.filter((b) => b.role === EG_ROLE.obj && b.hp > 0 && EG_ERRANDS_GIVEN.includes(b.t)).sort((a, b) => (a.t === 'rune' && b.t === 'rune' ? a.pt - b.pt : a.i - b.i));
  for (const o of objs) { const m = live.find((x) => x.sub === old[o.i]); if (m) { given[o.i] = m.sub; held[m.sub] = (held[m.sub] ?? 0) + 1; } }
  for (const o of objs) {
    if (given[o.i] || !live.length) continue;
    const least = Math.min(...live.map((m) => held[m.sub] ?? 0)), m = nearest(o, live.filter((x) => (held[x.sub] ?? 0) === least));
    given[o.i] = m.sub; held[m.sub] = (held[m.sub] ?? 0) + 1;
  }
  const gems = egObjsOf(F, 'gem'), gh = Math.ceil(gems.length / 2), T = F.mem.twins;
  const pairs = Object.entries(given).map(([i, sub]) => [Number(i), nums[sub]]), gemOf = {};
  if (gems.length) for (const m of live) {
    const mine = gems.filter((g, j) => (j < gh ? 0 : 1) === group(m)), keep = (mine.length ? mine : gems).find((g) => g.i === F.mem.gemOf?.[m.sub]);
    const g = keep ?? nearest(m, mine.length ? mine : gems);
    if (g) { gemOf[m.sub] = g.i; pairs.push([g.i, nums[m.sub]]); }
  }
  if (T && !T.one && live.length >= 3) for (const m of live) pairs.push([group(m) ? T.b : T.a, nums[m.sub]]);
  F.mem.given = given; F.mem.gemOf = gemOf;
  const as = pairs.slice(0, EG_GIVEN_MAX), key = JSON.stringify(as);
  if (key !== JSON.stringify(F.pg.as ?? [])) { F.pg.as = as; F.stateAt = 0; }
}

function pairTick(F, L, now, out) {
  const P = egLordsPairOf(F);
  if (!P || !F.mem.twinFellAt || !(L.hp > 0) || (L.i !== P.a && L.i !== P.b) || now - F.mem.twinFellAt <= P.ms) return;
  const dead = egBodyById(F, L.i === P.a ? P.b : P.a);
  if (dead && !(dead.hp > 0)) { dead.hp = Math.round(dead.max / 2); egSetFl(F, dead, EG_FL.fell, false, out); F.mem.twinFellAt = 0; say(out, 'twinraised', { n: egBossName(dead.key, dead.pt) }); }
}

export const EG_GROUNDED_HIT_X = 1.3;
export const EG_SCORCH_HIT_X = 1.3;
export const EG_KNEEL_HIT_X = 1.5;
export function egLordHitX(F, L, sub, pose, r, now) {
  if (!L.up2 || L.ward > now || egHas(L, EG_FL.ward)) return 0;
  if (egHas(L, EG_FL.fly) && !egHas(L, EG_FL.grounded) && r === HIT_KINDS.Melee) return 0;
  const law = F.mem.law ?? egLordLaw();
  let x = law.hitX, st = 1;
  if (L.stunUntil > now) st = (L.scorchUntil ?? 0) > now ? EG_SCORCH_HIT_X : STUN_HIT_X;
  if ((L.groundedUntil ?? 0) > now) st = Math.max(st, EG_GROUNDED_HIT_X);
  if ((L.kneelUntil ?? 0) > now) st = Math.max(st, EG_KNEEL_HIT_X);
  x *= st;
  if (L.key === 'kynreeve' && pose) x *= egFromFront(L, pose.x, pose.z) ? 0.25 : egFromBehind(L, pose.x, pose.z) ? 1.3 : 1;
  if (L.key === 'kynmarcher') x *= Math.max(0.2, 1 - 0.2 * egObjsOf(F, 'standard').length);
  if (L.key === 'twins') { const fire = egMarkOf(F, sub, EG_MARK_FIRE), frost = egMarkOf(F, sub, EG_MARK_FROST); if ((L.pt === 1 && fire && fire[2] > now) || (L.pt === 0 && frost && frost[2] > now)) x *= EG_TOUCH_X; }
  return x;
}
export function egLordHit(F, spec, L, sub, name, got, pose, now, here, out, ctx = {}) {
  if (L.hpFloor != null && L.hp < L.hpFloor) { got -= L.hpFloor - L.hp; L.hp = L.hpFloor; }
  L.threat[sub] = (L.threat[sub] ?? 0) + got * (ctx.threatX ?? 1);
  if (!egHas(L, EG_FL.mirror)) KITS[L.key]?.hit?.(F, spec, L, sub, got, pose, now, here, out, ctx);
  if (L.hp > 1e-6) return got;
  L.hp = 0;
  if (egHas(L, EG_FL.mirror)) { egGone(F, [L], EG_GONE.slain, name, now, out); KITS[L.key]?.mirrorDown?.(F, L, now, out); return got; }
  L.fellAt = now; egSaid(L, L.ph, now);
  egStop(F, L, now);
  endChallenge(F, L, now, out, false, true);
  egSetFl(F, L, EG_FL.fell, true, out);
  const left = egLordsOf(F).filter((x) => !egHas(x, EG_FL.mirror) && x.hp > 0);
  if (left.length) {
    const P = egLordsPairOf(F), mate = P && (L.i === P.a || L.i === P.b) ? egBodyById(F, L.i === P.a ? P.b : P.a) : null;
    if (mate && mate.hp > 0) { F.mem.twinFellAt = now; say(out, 'twinfell', { n: egBossName(L.key, L.pt) }); }
    return got;
  }
  F.mem.lordsFell = 1;
  for (const m of egLordsOf(F).filter((x) => egHas(x, EG_FL.mirror))) egGone(F, [m], EG_GONE.crumbled, '', now, out);
  out.push({ k: 'efell', i: L.i, at: now, n: name });
  return got;
}

const at = (m) => [m.x, m.z];
const laneTo = (L, t, len, w) => shLaneAt(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), len, w);
const gateKit = () => [
  { ...CLEAVE, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), ATTACKS.cleave.r, ATTACKS.cleave.arc)] }) },
  { ...SLAM, duelNo: 1, make: (F, spec, L) => ({ stamps: [shDisc(L.x, L.z, ATTACKS.slam.r)] }) },
  { ...METEOR, el: ATTACKS.meteor.el, ph: 1, cd: 9000, duelNo: 1, make: (F, spec, L, t) => ({ stamps: [shDisc(t.x, t.z, ATTACKS.meteor.r)] }) },
];
const champKit = () => [
  { ...CLEAVE, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), ATTACKS.cleave.r, ATTACKS.cleave.arc)] }) },
  { ...SLAM, make: (F, spec, L) => ({ stamps: [shDisc(L.x, L.z, ATTACKS.slam.r)] }) },
  { ...CHARGE, sp: ATTACKS.charge.active, run: 1, make: (F, spec, L, t) => { const yaw = Math.atan2(t.x - L.x, t.z - L.z), [ex, ez] = egKeepOnFight(spec, L.x + Math.sin(yaw) * ATTACKS.charge.len, L.z + Math.cos(yaw) * ATTACKS.charge.len, L.r, L.y); return { stamps: [shLane(L.x, L.z, ex, ez, 4)], to: [ex, ez] }; } },
];

export const EG_GAROTH_SIG_CARDS = Object.freeze({ ilthys: 'The Conquest.', morvayn: 'The Chaining.', seyth: 'The Mirrorcourt.' });
export const egGarothSig = (c) => ['ilthys', 'morvayn', 'seyth'][Math.floor(c / 5) % 3];
export const EG_LORD_PHASES = Object.freeze({
  hound: Object.freeze([['The Bridges Burn', 'Get off a bridge before it burns.'], ['The Pack', 'Run apart when hunted.']]),
  spellmaster: Object.freeze([['The Examination', 'Stand on the runes in order.'], ['The Final Examination', 'Break the seals.']]),
  armsmaster: Object.freeze([['The Second Challenge', 'Answer the challenge.'], ['The Last Lesson', 'Stay inside the closing ring of fire.']]),
  ilthys: Object.freeze([['The Conquest', 'Break her banners.'], ['The Last Charge', 'Get off the third of the floor that falls.']]),
  cairnkeeper: Object.freeze([['The Cracked Gem', 'Lay your souls in the three gems left.'], ['The Double Tithe', 'Lay two souls each.']]),
  twins: Object.freeze([['Rivalry', 'Strike the stronger twin.'], ['Both Courts Burn', 'Stay off the ground by the walkway.']]),
  morvayn: Object.freeze([['The Chaining', 'Stay close to your chain.'], ['The Last Rites', 'Chains of three. Stay together.']]),
  dusk: Object.freeze([['Wingbeat', 'Brace against the gusts.'], ['Moonfall', 'Break the anchors again.']]),
  stalker: Object.freeze([['Three Shadows', 'Find the shadow that glints.'], ['Blood Moon', 'Three are tethered. Stand apart.']]),
  seyth: Object.freeze([['The Mirrorcourt', 'Strike the true lord.'], ['The Long Night', 'Keep to the moon-shafts.']]),
  colossus: Object.freeze([['Paired Hearts', 'Break each pair together.'], ['Breakdown', 'It kneels. Strike now.']]),
  wyrm: Object.freeze([['Burning Perches', 'Clear the perch it leaves.'], ['Grounded', 'Beware its sweeping breath.']]),
  garoth: Object.freeze([['The Clan Muster', 'Answer the honor duel.']]),
});
export const EG_GAROTH_SIG_ORDERS = Object.freeze({ ilthys: 'Break his banners.', morvayn: 'Stay close to your chain.', seyth: 'Strike the true lord.' });
export function egLordPhase(key, ph, c) {
  if (key === 'garoth' && ph === 3) { const g = egGarothSig(c); return { name: EG_GAROTH_SIG_CARDS[g].replace(/\.$/, ''), order: EG_GAROTH_SIG_ORDERS[g] }; }
  const P = EG_LORD_PHASES[key]?.[ph - 2];
  return P ? { name: P[0], order: P[1] } : null;
}
function phaseSay(F, L, out) {
  const P = egLordPhase(L.key, L.ph, F.c), k = `${L.key}:${L.ph}`;
  if (!P || (F.mem.phSaid ??= {})[k]) return;
  F.mem.phSaid[k] = 1;
  say(out, 'phase', { t: `${P.name}.` });
}
const KITS = {
  kynreeve: { blows: champKit() },
  kynmarcher: { blows: champKit(), wake(F, spec, L, now, out) { for (const [sx, sz, y] of spotsOr(spec, L, 'standard', 3, 9).slice(0, 3)) obj(F, 'standard', sx, sz, egHpTeam(F, 4), now, out, { r: 0.8, y }); } },
  markynaz: { blows: champKit() },

  hound: {
    blows: [
      { nm: 'Gore', wu: 1300, rec: 1000, p: 0.4, b: 12, pu: 6, range: 18, minGap: 4, minGap1: 0, w: 3, w1: 6, when: (F, L, t) => !egObjsOf(F, 'isle').length || (islandOf(F, L) != null && islandOf(F, L) === islandOf(F, t)), make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, 18, 4)] }) },
      { nm: 'Savage', wu: 1200, rec: 900, p: 0.45, b: 12, range: 6, w: 3, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 7, 110)] }) },
      { nm: 'Leap', wu: 1500, rec: 1500, p: 0.45, b: 12, range: 60, minGap: 14, w: 2, cd: 8000, fx: 1, when: (F, L, t) => islandOf(F, t) != null && islandOf(F, t) !== islandOf(F, L), make: (F, spec, L, t, here, rng, now, out) => {
        const from = islandOf(F, L), to = egObjsOf(F, 'isle').find((o) => o.i === islandOf(F, t));
        if (!to) return null;
        if (from) crack(F, from, now, out);
        return { stamps: [shDisc(to.x, to.z, 6)], to: [to.x, to.z] };
      } },
    ],
    wake(F, spec, L, now, out) {
      for (const s of spec.spots.isle ?? []) obj(F, 'isle', s.x, s.z, 0, now, out, { r: 11, y: spotY(spec, s) });
      F.mem.scentAt = now + 12_000; F.mem.burnAt = 0;
    },
    phase(F, spec, L, ph, now) { if (ph === 2) F.mem.burnAt = now + 4000; },
    tick(F, spec, L, now, here, rng, out, ctx) {
      for (const o of egObjsOf(F, 'isle')) {
        if (o.st === 1 && now >= o.stAt) { o.st = 2; o.stAt = now + 15_000; egObSay(o, 2, now, out); }
        else if (o.st === 2 && now >= o.stAt) { o.st = 0; egObSay(o, 0, now, out); }
      }
      if (ctx.n >= 2 && now >= (F.mem.scentAt ?? Infinity) && !F.mem.scent) {
        const k = L.ph >= 3 && ctx.n >= 3 ? 2 : 1, picks = [...here].sort(() => rng() - 0.5).slice(0, k);
        F.mem.scent = picks.map((m) => ({ sub: m.sub, until: now + 8000 }));
        for (const p of picks) egMark(F, p.sub, 0, now + 8000);
        F.mem.mkDirty = 1;
        say(out, 'scent', { s: picks.map((p) => p.sub) });
        L.busyUntil = now + 8000; L.speed = 5.2;
      }
      if (F.mem.scent) {
        const hunt = F.mem.scent.find((s) => s.until > now);
        const m = hunt ? here.find((x) => x.sub === hunt.sub) : null;
        if (!hunt || !m) { F.mem.scent = null; F.mem.scentAt = now + 20_000; L.busyUntil = 0; L.speed = 3.4; for (const m2 of here) egUnmark(F, m2.sub, 0); F.mem.mkDirty = 1; }
        else if (!L.atk) {
          const burning = (F.mem.burning ?? []).some((z) => (z.from ?? 0) <= now && z.until > now && z.s && z.s[0] === 'l' && segHit(z.s, L.x, L.z));
          const cracking = egObjsOf(F, 'isle').some((o) => o.st === 1 && dist(o.x, o.z, L.x, L.z) <= 11);
          if (burning || cracking) { egStun(F, L, 4000, now, out); L.scorchUntil = now + 4000; for (const q of F.mem.scent) egUnmark(F, q.sub, 0); F.mem.mkDirty = 1; F.mem.scent = null; F.mem.scentAt = now + 20_000; L.busyUntil = 0; L.speed = 3.4; say(out, 'scorched'); }
          else if (dist(L.x, L.z, m.x, m.z) <= L.r + 1.5) {
            L.atk = { at: now + 1200, until: now + 2400 };
            lordBlow(F, spec, L, [shDisc(m.x, m.z, 3)], { nm: 'Maul', wu: 1200, p: 0.35, b: 10, el: null }, here, now, out);
            hunt.until = now;
          } else lordWalk(F, spec, L, m.x, m.z, 0.5, 5.2, now, m.y);
        }
      }
      if (F.mem.burnAt && now >= F.mem.burnAt) {
        const bridges = spec.spots.bridge ?? [];
        if (bridges.length) {
          const b = bridges[(F.mem.burnI = ((F.mem.burnI ?? -1) + 1) % bridges.length)];
          const s = shLane(b.x, b.z, b.bx, b.bz, 6);
          egAim(F, spec, { o: L.i, s: [s], at: now + 3000, wu: 3000, p: 0.2 * egShareX(F.c), b: 4, el: 'fire', nm: 'Burning Bridge', sp: 12_000, y: spotY(spec, b) }, [], now, out);
          (F.mem.burning ??= []).push({ s, from: now + 3000, until: now + 15_000 });
        }
        F.mem.burnAt = now + 14_000;
      }
    },
  },

  spellmaster: {
    blows: [
      { nm: 'Haven Nova', wu: 4000, rec: 1000, p: 0.6, b: 0, el: 'shock', ch: true, range: 99, w: 1, cd: 22_000, make: (F, spec, L, t, here, rng, now) => {
        const all = spotsOr(spec, L, 'haven', 4, 13).map(([x, z]) => [x, z, 3]), k = Math.max(2, Math.min(4, Math.ceil(here.length / 2) + 1)), havens = all.slice(0, k);
        const f = mainDisc(spec, L), fl = spec.fl ?? [];
        if (fl.length <= 1 && (fl[0]?.t ?? 'd') === 'd') return { stamps: [shOut(havens)], B: { wu: havenWu(havens, f) } };
        const H = egHavenFloor(spec, havens, egHavenRouteM(havens, f), f.y);
        return { stamps: [shOut(H.havens)], B: { wu: egErrandMs(H.routeM) } };
      } },
      { nm: 'Arcane Lattice', wu: 1400, rec: 800, p: 0.35, b: 10, el: 'shock', range: 99, w: 2, cd: 12_000, make: (F, spec, L, t) => {
        const f = mainDisc(spec, L), yaw = Math.atan2(t.x - L.x, t.z - L.z) + Math.PI / 2, ux = Math.sin(yaw), uz = Math.cos(yaw), vx = Math.cos(yaw), vz = -Math.sin(yaw);
        const W = EG_LATTICE_W, n = Math.max(3, Math.ceil((2 * f.r) / W)), side = (t.x - f.x) * vx + (t.z - f.z) * vz >= 0 ? -1 : 1, o0 = side * ((n * W) / 2 - W / 2);
        const lanes = Array.from({ length: n }, (_, j) => o0 - side * j * W).map((o) => shLane(f.x + vx * o - ux * f.r, f.z + vz * o - uz * f.r, f.x + vx * o + ux * f.r, f.z + vz * o + uz * f.r, W));
        return { stamps: [lanes[0]], extra: lanes.slice(1).map((s, j) => ({ stamps: [s], delay: EG_LATTICE_STEP_MS * (j + 1), B: {} })), cd: EG_LATTICE_STEP_MS * (n - 1) + 1400 + 2000 };
      } },
      { nm: 'Arcane Bolt', wu: 1600, rec: 700, p: 0.3, b: 8, el: 'shock', range: 30, w: 3, make: (F, spec, L, t) => ({ stamps: [shDisc(t.x, t.z, 3)] }) },
      { nm: 'Mirror Images', wu: 600, rec: 400, p: 0, b: 0, range: 99, w: 1, cd: 30_000, when: (F, L) => !egHas(L, EG_FL.mirror) && mirrorsOf(F, L).length === 0, make: (F, spec, L, t, here, rng, now, out) => {
        for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + rng(); const [x, z, y] = egKeepOnFight(spec, L.x + Math.sin(a) * 8, L.z + Math.cos(a) * 8, 1, L.y); const im = stand(F, spec, 'spellmaster', x, z, 1, now, out, { pt: 1 + k, fl: EG_FL.mirror, y }); if (im) { im.up2 = true; im.nextAt = now + 1500 + k * 700; im.image = 1; im.by = L.i; im.asp = L.asp; } }
        say(out, 'images');
        return null;
      } },
      { nm: 'Blink', wu: 500, rec: 300, p: 0, b: 0, range: 99, minGap: 0, w: 1, cd: 15_000, make: (F, spec, L, t, here, rng, now) => { const f = mainDisc(spec, L), a = Math.atan2(L.x - f.x, L.z - f.z) + Math.PI; return { stamps: null, to: egKeepOnFight(spec, f.x + Math.sin(a) * f.r * 0.7, f.z + Math.cos(a) * f.r * 0.7, 2, L.y) }; } },
    ],
    phase(F, spec, L, ph, now, here, rng, out, ctx) {
      if (ph === 2 && L.hp / L.max > PHASE_AT[1]) examination(F, spec, L, now, here, rng, out, ctx);
      if (ph === 3) finalExam(F, spec, L, now, here, rng, out, ctx);
    },
    tick(F, spec, L, now, here, rng, out, ctx) {
      for (const im of mirrorsOf(F, L).filter((x) => x.image)) {
        if (now < im.nextAt || im.atk) continue;
        const t = pickTarget(im, here, rng, F.mem.law ?? egLordLaw());
        if (!t) continue;
        lordBlow(F, spec, im, [shCone(im.x, im.z, Math.atan2(t.x - im.x, t.z - im.z), 8, 100)], { nm: 'Arcane Cleave', wu: 1500, p: 0.4, b: 10, el: 'shock' }, here, now, out, { feint: true });
        im.atk = { at: now + 1500, until: now + 2600 }; im.nextAt = now + 4000;
      }
      for (const im of mirrorsOf(F, L).filter((x) => x.image && x.atk && now >= x.atk.until)) im.atk = null;
      errandTick(F, spec, L, now, here, rng, out);
      if (L.ph >= 3 && !F.mem.exam && here.length && now >= (F.mem.cageAt ?? Infinity)) { F.mem.cageAt = Infinity; finalExam(F, spec, L, now, here, rng, out, ctx); }
    },
  },

  armsmaster: {
    blows: [
      { nm: 'Lunge', wu: 1000, rec: 900, p: 0.4, b: 12, range: 10, minGap: 3, w: 3, run: 1, make: (F, spec, L, t) => { const yaw = Math.atan2(t.x - L.x, t.z - L.z); return { stamps: [shLaneAt(L.x, L.z, yaw, 10, 4)], to: egKeepOnFight(spec, L.x + Math.sin(yaw) * 8, L.z + Math.cos(yaw) * 8, L.r, L.y) }; } },
      { nm: 'Whirl', wu: 1300, rec: 1100, p: 0.45, b: 12, range: 3, w: 2, make: (F, spec, L) => ({ stamps: [shDisc(L.x, L.z, 4)] }) },
      { nm: 'Guard', wu: 600, rec: 200, p: 0, b: 0, range: 8, w: 1, cd: 9000, make: (F, spec, L, t, here, rng, now, out) => { L.guardUntil = now + 600; egSetFl(F, L, EG_FL.lit, true, out); return null; } },
    ],
    wake(F, spec, L, now) { L.duelAt = now + 15_000; },
    phase(F, spec, L, ph, now) { if (ph === 3) { const f = mainDisc(spec, L); F.mem.lessonF = { x: f.x, z: f.z, r: f.r }; F.mem.lessonR = f.r; F.mem.lessonAt = now + 6000; } },
    hit(F, spec, L, sub, got, pose, now, here, out) {
      if ((L.guardUntil ?? 0) > now && pose) {
        L.guardUntil = 0; egSetFl(F, L, EG_FL.lit, false, out);
        lordBlow(F, spec, L, [shCone(L.x, L.z, Math.atan2(pose.x - L.x, pose.z - L.z), 5, 90)], { nm: 'Riposte', wu: 900, p: 0.5, b: 14, el: null }, here, now, out);
      }
      duelHit(F, L, sub, got, now, out);
    },
    tick(F, spec, L, now, here, rng, out, ctx) {
      if ((L.guardUntil ?? 0) && now >= L.guardUntil) { L.guardUntil = 0; egSetFl(F, L, EG_FL.lit, false, out); }
      challengeTick(F, spec, L, now, here, rng, out, ctx, 15_000);
      const last = F.mem.lessonMin ?? EG_LESSON_LAST_R;
      if (L.ph >= 3 && F.mem.lessonR > last && now >= F.mem.lessonAt) {
        F.mem.lessonR -= 1; F.mem.lessonAt = now + 6000;
        const f = F.mem.lessonF ?? mainDisc(spec, L);
        const end = F.mem.lessonR <= last;
        zoneOut(F, 'burn', shRing(f.x, f.z, F.mem.lessonR, f.r + 4), now + EG_LESSON_TELL_MS, now + EG_LESSON_TELL_MS + (end ? EG_ZONE_FIGHT_MS : 6000), out, { p: 0.08, b: 3, el: elOf(L, 'fire'), whole: end, y: f.y });
      }
    },
  },

  ilthys: {
    blows: [
      ...gateKit(),
      { nm: 'Spear of the Conquest', wu: 1300, rec: 1000, p: 0.4, b: 12, el: 'fire', range: 22, w: 2, make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, 22, 4)] }) },
      { nm: 'The Muster-Call', wu: 800, rec: 600, p: 0, b: 0, range: 99, w: 1, cd: 30_000, make: (F, spec, L, t, here, rng, now, out, ctx) => { const spots = spotsOr(spec, L, 'balcony', 3, 18); if (spots.length) egLegionRaise(F, egWaveKinds(F, rng, egWaveSize(ctx.n)), spots, now, out, { wave: 2000 + now % 1000 }); say(out, 'muster'); return null; } },
    ],
    phase(F, spec, L, ph, now, here, rng, out, ctx) { if (ph === 2) KITS.ilthys.sig(F, spec, L, now, out, ctx, true); if (ph === 3) F.mem.chargeAt = now + 5000; },
    sig(F, spec, L, now, out, ctx, hold) {
      F.mem.conquest = { next: 0, at: now, hold: sigHolds(L, hold), wardUntil: 0 };
      if (F.mem.conquest.hold) { L.hold = PHASE_AT[1]; L.hpFloor = egHoldHp(L.max, L.hold); }
      say(out, 'conquest');
    },
    tick(F, spec, L, now, here, rng, out, ctx) {
      const f = mainDisc(spec, L);
      if (!F.mem.conquest && now >= (F.mem.conquestAt ?? Infinity) && !egObjsOf(F, 'banner').length) { F.mem.conquestAt = Infinity; KITS.ilthys.sig(F, spec, L, now, out, ctx, false); }
      const C = F.mem.conquest;
      if (C && C.next < 3 && now >= C.at) {
        const spots = spotsOr(spec, L, 'balcony', 3, f.r - 2), [bx, bz, by] = spots[C.next % spots.length];
        const ban = obj(F, 'banner', bx, bz, egHpTeam(F, 4), now, out, { r: 0.8, extra: { third: C.next }, y: by });
        if (ban) { const yaw = Math.atan2(bx - f.x, bz - f.z); ban.zone = zoneOut(F, 'burn', shCone(f.x, f.z, yaw, f.r, 120), now + EG_CONQUEST_TELL_MS, now + EG_ZONE_FIGHT_MS, out, { p: 0.08, b: 3, el: elOf(L, 'fire'), y: f.y, whole: true }); }
        C.next++; C.at = now + EG_CONQUEST_EVERY_MS;
      }
      const banners = egObjsOf(F, 'banner');
      if (C && banners.length >= 2 && !C.wardUntil) C.wardUntil = now + EG_BANNER_WARD_MS;
      if (C && C.next >= 3 && !banners.length) { if (C.hold) { L.hpFloor = null; L.hold = undefined; } F.mem.conquest = null; F.mem.conquestAt = now + EG_CONQUEST_AGAIN_MS; }
      const held = !!C && banners.length >= 2 && now < C.wardUntil;
      (F.mem.wardHeld ??= {})[L.i] = held;
      if (held !== egHas(L, EG_FL.ward) && !(L.ward > now)) egSetFl(F, L, EG_FL.ward, held, out);
      if (L.ph >= 3 && now >= (F.mem.chargeAt ?? Infinity)) {
        F.mem.chargeAt = now + 20_000;
        const third = (F.mem.third = ((F.mem.third ?? -1) + 1) % 3), yaw = (third * 2 * Math.PI) / 3;
        egAim(F, spec, { o: L.i, s: [shCone(f.x, f.z, yaw, f.r + 1, 120)], at: now + 5000, wu: 5000, p: 0.1, b: 0, el: null, nm: 'The Floor Falls', y: f.y }, [], now, out);
        zoneOut(F, 'void', shCone(f.x, f.z, yaw, f.r + 1, 118), now + 5000, now + 25_000, out, { y: f.y });
      }
    },
  },

  cairnkeeper: {
    blows: [
      { nm: 'Soul Bolt', wu: 1600, rec: 700, p: 0.3, b: 8, el: 'poison', range: 30, w: 3, make: (F, spec, L, t) => ({ stamps: [shDisc(t.x, t.z, 3)] }) },
      { nm: 'Tomb Slam', wu: 1500, rec: 1300, p: 0.4, b: 12, range: 5, w: 2, make: (F, spec, L) => ({ stamps: [shDisc(L.x, L.z, 6)] }) },
      { nm: 'Bone Lance', wu: 1300, rec: 900, p: 0.35, b: 10, el: 'poison', range: 14, w: 2, make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, 14, 4)] }) },
    ],
    wake(F, spec, L, now, out, ctx) {
      for (const [gx, gz, y] of spotsOr(spec, L, 'gem', 4, 12.5)) obj(F, 'gem', gx, gz, 0, now, out, { r: 1.5, extra: { souls: 0, cap: ctx.n }, y });
      F.mem.titheAt = now + 15_000;
    },
    phase(F, spec, L, ph, now, here, rng, out, ctx) {
      if (ph === 2) { const gems = egObjsOf(F, 'gem'); const g = gems[Math.floor(rng() * gems.length)]; if (g) { egGone(F, [g], EG_GONE.crumbled, '', now, out); const rest = egObjsOf(F, 'gem'); const total = 4 * ctx.n; rest.forEach((o, j) => { o.cap = Math.floor(total / rest.length) + (j < total % rest.length ? 1 : 0); o.souls = 0; }); } }
    },
    tick(F, spec, L, now, here, rng, out, ctx) {
      if (now >= (F.mem.titheAt ?? Infinity)) {
        F.mem.titheAt = now + 25_000;
        const k = L.ph >= 3 && ctx.n >= 2 ? 2 : 1;
        F.mem.tithe = here.map((m) => ({ sub: m.sub, left: k, until: now + 9000, stood: 0, gem: 0 }));
        for (const m of here) egMark(F, m.sub, 1, now + 9000, k);
        F.mem.mkDirty = 1;
        say(out, 'tithe');
      }
      const T = F.mem.tithe;
      if (T) {
        const gems = egObjsOf(F, 'gem');
        for (const t of T) {
          if (t.left <= 0) continue;
          const m = here.find((x) => x.sub === t.sub);
          const g = m ? gems.find((o) => o.souls < o.cap && dist(o.x, o.z, m.x, m.z) <= 1.5) : null;
          if (g) { if (t.gem !== g.i) { t.gem = g.i; t.stood = now; } if (now - t.stood >= 1500) { g.souls++; t.left--; t.stood = now; egObSay(g, g.souls, now, out); if (t.left <= 0) { egUnmark(F, t.sub, 1); F.mem.mkDirty = 1; } else egMark(F, t.sub, 1, t.until, t.left); } }
          else t.gem = 0;
          if (now >= t.until && t.left > 0) {
            t.left = 0; egUnmark(F, t.sub, 1); F.mem.mkDirty = 1;
            if (m) { egAim(F, spec, { o: L.i, s: [shDisc(m.x, m.z, 2)], at: now + 600, wu: 600, p: 0.3, b: 0, el: elOf(L, 'poison'), nm: 'Soul Burst', ch: 1, on: [m.sub] }, [], now, out); egLegionSummon(F, L.ph >= 3 ? [EG_KIND.wraith, EG_KIND.wraith] : [EG_KIND.wraith], [[m.x + 2, m.z]], now, out); }
          }
        }
        if (T.every((t) => t.left <= 0)) F.mem.tithe = null;
        if (gems.length && gems.every((o) => o.souls >= o.cap)) { egStun(F, L, 8000, now, out); for (const o of gems) { o.souls = 0; egObSay(o, 0, now, out); } say(out, 'bare'); }
      }
    },
  },

  twins: {
    blows: [
      { nm: 'Clan Cleave', wu: 1300, rec: 900, p: 0.4, b: 12, range: 7, w: 3, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 8, 100)], B: { el: L.pt === 1 ? 'frost' : 'fire' } }) },
      { nm: 'Clan Bolt', wu: 1600, rec: 700, p: 0.3, b: 8, range: 30, w: 2, make: (F, spec, L, t) => ({ stamps: [shDisc(t.x, t.z, 3)], B: { el: L.pt === 1 ? 'frost' : 'fire' } }) },
    ],
    wake(F, spec, L, now) { F.mem.twins.crossAt = now + 60_000; },
    landed(F, L, bl, struck) { for (const m of struck) egMark(F, m.sub, L.pt === 1 ? EG_MARK_FROST : EG_MARK_FIRE, bl.at + EG_TOUCH_MS); if (struck.length) F.mem.mkDirty = 1; },
    phase(F, spec, L, ph, now, here, rng, out) {
      if (ph === 3 && !F.mem.twinsBurn) {
        F.mem.twinsBurn = 1;
        const courts = spec.lord === 'twins' ? spec.spots.court ?? [] : [];
        if (courts.length === 2) for (const [k, c] of courts.entries()) { const toward = k === 0 ? 0 : Math.PI; zoneOut(F, 'burn', shCone(c.x, c.z, toward, 14.2, 120), now + 3000, now + EG_ZONE_FIGHT_MS, out, { p: 0.08, b: 3, el: k === 0 ? 'frost' : 'fire', whole: true, y: spotY(spec, c) }); }
      }
    },
    tick(F, spec, L, now, here, rng, out) {
      const T = F.mem.twins, a = egBodyById(F, T.a), b = egBodyById(F, T.b);
      if (a && b && L.ph >= 2) { const fa = a.hp / a.max, fb = b.hp / b.max; a.shareX = fa > fb + 0.1 ? 1.1 : 1; b.shareX = fb > fa + 0.1 ? 1.1 : 1; }
      if (L === a && !T.one && now >= T.crossAt && a && b && a.hp > 0 && b.hp > 0) {
        T.crossAt = now + 60_000;
        const w = spec.fl?.find((f) => f.t === 'l');
        const cross = w ? lordBlow(F, spec, a, [shLane(w.ax, w.az, w.bx, w.bz, 6)], { nm: 'The Crossing', wu: 3000, p: 0.35, b: 10, el: 'fire' }, here, now, out) : null;
        T.swapAt = cross ? cross.at : now + 3000; T.cross = cross?.i ?? 0;
        say(out, 'crossing');
      }
      if (L === a && T.swapAt && now >= T.swapAt && a && b) {
        const said = !T.cross || F.blows.some((x) => x.i === T.cross), waits = [...(F.pend ?? []).map((q) => q.b), ...F.held.map((h) => h.b)].find((x) => x?.i === T.cross);
        if (!said && waits) T.swapAt = waits.at;
        else { T.swapAt = 0; if (said) { const ax = a.x, az = a.z; kitPlace(F, a, b.x, b.z, now); kitPlace(F, b, ax, az, now); } else T.crossAt = now + EG_CROSS_AGAIN_MS; }
      }
    },
  },

  morvayn: {
    blows: [
      ...gateKit(),
      { nm: 'Venom Lash', wu: 1300, rec: 900, p: 0.4, b: 12, el: 'poison', range: 8, w: 2, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 8, 90)] }) },
      { nm: 'Soul Rend', wu: 1500, rec: 900, p: 0.45, b: 12, el: 'poison', range: 99, w: 2, when: (F) => chainLinks(F).length > 0, make: (F, spec, L, t, here, rng) => {
        const links = chainLinks(F), c = links[Math.floor(rng() * links.length)];
        const a = typeof c[0] === 'string' ? here.find((m) => m.sub === c[0]) : egBodyById(F, c[0]), b = here.find((m) => m.sub === c[1]);
        return a && b ? { stamps: [shDisc((a.x + b.x) / 2, (a.z + b.z) / 2, 4)] } : null;
      } },
    ],
    phase(F, spec, L, ph, now, here, rng, out, ctx) { if (ph === 2) KITS.morvayn.sig(F, spec, L, now, out, ctx, true); if (ph === 3) F.mem.ritesAt = now + 5000; },
    sig(F, spec, L, now, out, ctx, hold) { F.mem.chainAt = now; if (sigHolds(L, hold)) { F.mem.chainHold = 1; L.hold = PHASE_AT[1]; L.hpFloor = egHoldHp(L.max, L.hold); } },
    tick(F, spec, L, now, here, rng, out, ctx) {
      if (now >= (F.mem.chainAt ?? Infinity)) {
        F.mem.chainAt = now + 35_000; F.mem.chainUntil = now + 20_000;
        const size = L.key === 'morvayn' && L.ph >= 3 ? 3 : 2, order = [...here].sort(() => rng() - 0.5), chains = [];
        while (order.length >= size) chains.push(order.splice(0, size).map((m) => m.sub));
        F.tethers = F.tethers.filter((t) => t[2] !== 2);
        for (const c of chains) for (let j = 1; j < c.length; j++) F.tethers.push([c[0], c[j], 2, 800]);
        for (const odd of order) { const [w] = egLegionSummon(F, [EG_KIND.wraith], [[odd.x + 3, odd.z]], now, out, { need: 1 }); if (w) F.tethers.push([w.i, odd.sub, 2, 800]); }
        F.mem.chains = chains; F.mem.snaps = {};
        for (const c of chains) for (const s of c) egMark(F, s, 4, now + 20_000);
        F.mem.txDirty = 1; F.mem.mkDirty = 1;
        say(out, 'chaining');
      }
      if (F.mem.chainUntil && now >= F.mem.chainUntil) {
        F.tethers = F.tethers.filter((t) => t[2] !== 2); F.mem.chains = []; F.mem.chainUntil = 0; F.mem.txDirty = 1; for (const m of here) egUnmark(F, m.sub, 4); F.mem.mkDirty = 1;
        if (F.mem.chainHold) { F.mem.chainHold = 0; L.hpFloor = null; L.hold = undefined; }
      }
      for (const c of F.mem.chains ?? []) {
        const ms = c.map((s) => here.find((m) => m.sub === s)).filter(Boolean);
        for (let j = 1; j < ms.length; j++) if (dist(ms[0].x, ms[0].z, ms[j].x, ms[j].z) > 8 && now >= ((F.mem.snaps ??= {})[`${ms[0].sub}|${ms[j].sub}`] ?? 0)) {
          F.mem.snaps[`${ms[0].sub}|${ms[j].sub}`] = now + 3000;
          egAim(F, spec, { o: L.i, s: [shDisc(ms[0].x, ms[0].z, 2), shDisc(ms[j].x, ms[j].z, 2)], at: now + 400, wu: 400, p: 0.3, b: 0, el: elOf(L, 'poison'), nm: EG_SNAP_NM, ch: 1, on: [ms[0].sub, ms[j].sub] }, [], now, out);
        }
      }
      for (const t of F.tethers.filter((x) => x[2] === 2 && typeof x[0] !== 'string')) {
        const w = egBodyById(F, t[0]), m = here.find((x) => x.sub === t[1]), key = `w${t[0]}|${t[1]}`;
        if (!w || !(w.hp > 0) || !m || dist(w.x, w.z, m.x, m.z) <= 8 || now < ((F.mem.snaps ??= {})[key] ?? 0)) continue;
        F.mem.snaps[key] = now + 3000;
        egAim(F, spec, { o: L.i, s: [shDisc(m.x, m.z, 2)], at: now + 400, wu: 400, p: 0.3, b: 0, el: elOf(L, 'poison'), nm: EG_SNAP_NM, ch: 1, on: [m.sub] }, [], now, out);
      }
      if (L.ph >= 3 && now >= (F.mem.ritesAt ?? Infinity)) { F.mem.ritesAt = now + 20_000; egLegionSummon(F, [EG_KIND.wraith, EG_KIND.wraith], (spec.spots.court ?? []).map((c) => [c.x, c.z]), now, out); }
    },
  },

  dusk: {
    blows: [
      { nm: 'Dusk Dive', wu: 1300, rec: 1400, p: 0.4, b: 12, el: 'frost', range: 99, w: 3, when: (F, L, t, here, ctx) => true, make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, 16, 4)] }) },
      { ...HELLFIRE, el: ATTACKS.hellfire.el, range: 99, make: (F, spec, L, t, here, rng) => ({ stamps: pickSome(t, here, ATTACKS.hellfire.max, rng).map((m) => shDisc(m.x, m.z, ATTACKS.hellfire.r)) }) },
    ],
    wake(F, spec, L, now, out) { for (const [ax, az, y] of spotsOr(spec, L, 'anchor', 3, 20)) obj(F, 'anchor', ax, az, egHpTeam(F, 6), now, out, { r: 0.9, y }); F.mem.gutterAt = now + 30_000; },
    phase(F, spec, L, ph, now) { if (ph === 2) F.mem.gustAt = now + 4000; },
    tick(F, spec, L, now, here, rng, out) {
      const f = mainDisc(spec, L);
      if (egHas(L, EG_FL.fly) && !egHas(L, EG_FL.grounded) && !L.atk) { const t = now / 4000; walkAir(F, egFightView(spec), L, f.x + Math.sin(t) * (f.r - 4), f.z + Math.cos(t) * (f.r - 4), 0.5, 6, now); }
      if (!egObjsOf(F, 'anchor').length && !egHas(L, EG_FL.grounded) && !F.mem.groundedUntil && !F.mem.anchorsBackAt) {
        F.mem.groundedUntil = now + 30_000; L.groundedUntil = now + 30_000;
        egSetFl(F, L, EG_FL.grounded, true, out);
        kitPlace(F, L, f.x, f.z, now);
        say(out, 'grounded');
      }
      if (F.mem.groundedUntil && now >= F.mem.groundedUntil) {
        F.mem.groundedUntil = 0; egSetFl(F, L, EG_FL.grounded, false, out);
        F.mem.anchorsBackAt = now + (L.ph >= 3 ? 40_000 : 20_000);
      }
      if (F.mem.anchorsBackAt && now >= F.mem.anchorsBackAt) {
        F.mem.anchorsBackAt = 0;
        for (const [ax, az, y] of spotsOr(spec, L, 'anchor', 3, 20)) { obj(F, 'anchor', ax, az, egHpTeam(F, 6), now, out, { r: 0.9, y }); if (L.ph >= 3) egLegionSummon(F, [EG_KIND.diver, EG_KIND.diver], [Number.isFinite(y) ? [ax, az, y] : [ax, az]], now, out); }
        say(out, 'anchors');
      }
      if (L.ph >= 2 && now >= (F.mem.gustAt ?? Infinity)) { F.mem.gustAt = now + 8000; const a = rng() * Math.PI * 2; out.push({ k: 'egust', at: now + 1000, dx: r2(Math.sin(a)), dz: r2(Math.cos(a)), v: 3, ms: 1000 }); }
      if (now >= (F.mem.gutterAt ?? Infinity)) { F.mem.gutterAt = now + 30_000; out.push({ k: 'edark', until: now + 10_000 }); }
    },
  },

  stalker: {
    blows: [
      { nm: 'Shadow Strike', wu: 1300, rec: 900, p: 0.4, b: 12, range: 6, w: 3, make: (F, spec, L, t) => ({ stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 6, 110)] }) },
      { nm: 'Night Lunge', wu: 1200, rec: 1000, p: 0.4, b: 12, range: 12, minGap: 3, w: 2, run: 1, make: (F, spec, L, t) => { const yaw = Math.atan2(t.x - L.x, t.z - L.z); return { stamps: [shLaneAt(L.x, L.z, yaw, 12, 4)], to: egKeepOnFight(spec, L.x + Math.sin(yaw) * 10, L.z + Math.cos(yaw) * 10, L.r, L.y) }; } },
    ],
    wake(F, spec, L, now) { F.mem.vanishAt = now + 12_000; F.mem.tetherAt = now + 20_000; },
    tick(F, spec, L, now, here, rng, out, ctx) {
      const f = mainDisc(spec, L);
      if (now >= (F.mem.vanishAt ?? Infinity)) {
        F.mem.vanishAt = now + 25_000; F.mem.reappearAt = now + EG_UMBRA_MS; F.mem.glintAt = now + EG_UMBRA_MS - EG_UMBRA_GLINT_MS;
        egSetFl(F, L, EG_FL.hidden, true, out);
        egStop(F, L, now); L.atk = null;
        const spots = [egKeepOnFight(spec, f.x + (rng() - 0.5) * f.r, f.z + (rng() - 0.5) * f.r, 3, f.y)];
        if (L.ph >= 2) for (let k = 0; k < 2; k++) spots.push(egKeepOnFight(spec, f.x + (rng() - 0.5) * f.r, f.z + (rng() - 0.5) * f.r, 3, f.y));
        const trueAt = Math.floor(rng() * spots.length);
        spots.forEach((p, j) => obj(F, 'umbra', p[0], p[1], 0, now, out, { r: 2, extra: { real: j === trueAt ? 1 : 0 }, y: p[2] }));
        F.mem.riseAt = spots[trueAt];
        say(out, 'vanish');
      }
      if (F.mem.glintAt && now >= F.mem.glintAt) { F.mem.glintAt = 0; const u = egObjsOf(F, 'umbra').find((o) => o.real); if (u) egObSay(u, 1, now, out); }
      if (F.mem.reappearAt && now >= F.mem.reappearAt) {
        F.mem.reappearAt = 0;
        if (F.mem.riseAt) { kitPlace(F, L, F.mem.riseAt[0], F.mem.riseAt[1], now); F.mem.riseAt = null; }
        egSetFl(F, L, EG_FL.hidden, false, out);
        egGone(F, egObjsOf(F, 'umbra'), EG_GONE.crumbled, '', now, out);
        lordBlow(F, spec, L, [shDisc(L.x, L.z, 5)], { nm: 'Umbral Rising', wu: 1100, p: 0.4, b: 10, el: null }, here, now, out);
      }
      if (now >= (F.mem.tetherAt ?? Infinity)) {
        F.mem.tetherAt = now + 30_000;
        F.tethers = F.tethers.filter((t) => t[2] !== 1);
        const brk = L.ph >= 3 ? 16 : 14;
        if (ctx.n >= 2) { const picks = [...here].sort(() => rng() - 0.5).slice(0, L.ph >= 3 ? 3 : 2); for (let j = 1; j < picks.length; j++) F.tethers.push([picks[0].sub, picks[j].sub, 1, brk * 100]); }
        else if (here[0]) { const [th] = egLegionSummon(F, [EG_KIND.thrall], [[here[0].x + 4, here[0].z]], now, out, { need: 1 }); if (th) F.tethers.push([th.i, here[0].sub, 1, brk * 100]); }
        F.mem.txDirty = 1; F.mem.apart = {}; F.mem.tetherUntil = now + 20_000;
        say(out, 'tether');
      }
      if (F.mem.tetherUntil && now >= F.mem.tetherUntil) { F.mem.tetherUntil = 0; F.tethers = F.tethers.filter((x) => x[2] !== 1); F.mem.txDirty = 1; }
      for (const t of F.tethers.filter((x) => x[2] === 1)) {
        const a = typeof t[0] === 'string' ? here.find((m) => m.sub === t[0]) : egBodyById(F, t[0]), b = here.find((m) => m.sub === t[1]);
        if (!a || !b) { F.tethers = F.tethers.filter((x) => x !== t); F.mem.txDirty = 1; continue; }
        const key = `${t[0]}|${t[1]}`;
        if (dist(a.x, a.z, b.x, b.z) >= t[3] / 100) { F.mem.apart ??= {}; F.mem.apart[key] ??= now; if (now - F.mem.apart[key] >= 2000) { F.tethers = F.tethers.filter((x) => x !== t); F.mem.txDirty = 1; say(out, 'tetherbroken'); } }
        else { if (F.mem.apart) delete F.mem.apart[key]; L.hp = Math.min(L.max, L.hp + L.max * 0.000375); }
      }
    },
  },

  seyth: {
    blows: [
      ...gateKit(),
      { nm: 'Frost Lance', wu: 1200, rec: 900, p: 0.4, b: 12, el: 'frost', range: 18, w: 2, make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, 18, 4)] }) },
      { nm: 'Moonshatter', wu: 1400, rec: 900, p: 0.35, b: 10, el: 'frost', range: 99, w: 2, make: (F, spec, L, t, here, rng) => ({ stamps: pickSome(t, here, 3, rng).map((m) => shDisc(m.x, m.z, 2.5)) }) },
    ],
    wake(F, spec, L, now, out) { F.mem.eclipseAt = now + 20_000; },
    phase(F, spec, L, ph, now, here, rng, out, ctx) { if (ph === 2) KITS.seyth.sig(F, spec, L, now, out, ctx, true); if (ph === 3) out.push({ k: 'edark', until: now + EG_ZONE_FIGHT_MS }); },
    sig(F, spec, L, now, out, ctx, hold) { F.mem.mirrorsAt = now; if (sigHolds(L, hold)) { F.mem.mirrorHold = 2; L.hold = PHASE_AT[1]; L.hpFloor = egHoldHp(L.max, L.hold); } },
    mirrorDown(F, L, now) {
      F.mem.mirrorsAt = now + 20_000;
      if (F.mem.mirrorHold > 0 && --F.mem.mirrorHold === 0) { const lord = egBodyById(F, L.by); if (lord) { lord.hpFloor = null; lord.hold = undefined; } }
    },
    tick(F, spec, L, now, here, rng, out) {
      const f = mainDisc(spec, L), S = L.key === 'seyth' ? spec.spots.shafts?.[0] ?? { x: f.x, z: f.z, r: Math.min(12, f.r - 4) } : null;
      if (S) F.pg.shafts = moonShafts(S, now);
      if (S && now >= (F.mem.eclipseAt ?? Infinity)) {
        F.mem.eclipseAt = now + 40_000;
        const landAt = now + 6000, havens = moonShafts(S, landAt).map(([x, z]) => [x, z, 3]);
        egAim(F, spec, { o: L.i, s: [shOut(havens)], at: landAt, wu: 6000, p: 0.3, b: 0, el: elOf(L, 'frost'), nm: EG_ECLIPSE_NM, ch: 1 }, [], now, out);
        say(out, 'eclipse');
      }
      if (now >= (F.mem.mirrorsAt ?? Infinity) && mirrorsOf(F, L).length < 2) {
        F.mem.mirrorsAt = Infinity;
        for (let k = mirrorsOf(F, L).length; k < 2; k++) {
          const a = rng() * Math.PI * 2, [x, z, y] = egKeepOnFight(spec, f.x + Math.sin(a) * 10, f.z + Math.cos(a) * 10, 2, f.y);
          const mi = stand(F, spec, L.key, x, z, egHpTeam(F, 8), now, out, { pt: 1 + k, fl: EG_FL.mirror, y });
          if (mi) { mi.up2 = true; mi.nextAt = now + 2000; mi.shareX = 0.5; mi.by = L.i; mi.asp = L.asp; }
        }
        say(out, 'mirrors');
      }
    },
  },

  colossus: {
    blows: [
      { nm: 'Stamp', wu: 1400, rec: 900, p: 0.45, b: 12, range: 99, w: 3, make: (F, spec, L) => ({ stamps: [shLaneAt(L.x, L.z, L.dir ?? 0, 12, 4)] }) },
      { nm: 'Chain Lightning', wu: 1200, rec: 900, p: 0.35, b: 10, el: 'shock', range: 99, w: 2, make: (F, spec, L, t, here) => {
        const next = here.filter((m) => m !== t && dist(m.x, m.z, t.x, t.z) <= 6).sort((a, b) => dist(a.x, a.z, t.x, t.z) - dist(b.x, b.z, t.x, t.z))[0];
        return { stamps: [shDisc(t.x, t.z, 2.5)], extra: next ? [{ stamps: [shDisc(next.x, next.z, 2.5)], delay: 600, B: {} }] : [] };
      } },
    ],
    wake(F, spec, L, now, out, ctx) {
      const R = spec.spots.route?.[0];
      F.mem.route = R ? [R.z, R.z1] : [L.z, L.z + 30]; L.dir = 0;
      const k = 4 + 2 * Math.floor(ctx.n / 3);
      for (let j = 0; j < k; j++) obj(F, 'heart', L.x, L.z, egHpTeam(F, 3), now, out, { r: 0.7, pt: Math.floor(j / 2) + 1, extra: { off: [((j % 2) ? 1 : -1) * 2.5, (Math.floor(j / 2) - (k / 4)) * 1.5], pair: Math.floor(j / 2) }, y: egFeetY(spec, L.y) });
      F.mem.overloadAt = now + 75_000; F.mem.railAt = now + 15_000;
    },
    phase(F, spec, L, ph, now, here, rng, out) { if (ph === 3) { L.kneelUntil = now + 20_000; egStun(F, L, 20_000, now, out); } },
    tick(F, spec, L, now, here, rng, out, ctx) {
      if (L.kneelUntil && now >= L.kneelUntil && !F.mem.halfRoute) {
        const [a, b] = F.mem.route, mid = r2((a + b) / 2);
        F.mem.route = Math.abs(L.z - a) <= Math.abs(L.z - b) ? [a, mid] : [mid, b]; F.mem.halfRoute = 1;
      }
      const [z0, z1] = F.mem.route;
      if (!(L.stunUntil > now) && !L.atk) { const goal = (L.dir ?? 0) === 0 ? z1 : z0; if (Math.abs(L.z - goal) < 1) L.dir = (L.dir ?? 0) === 0 ? Math.PI : 0; lordWalk(F, spec, L, L.x, (L.dir ?? 0) === 0 ? z1 : z0, 0.5, 1.6, now); }
      for (const h of egObjsOf(F, 'heart')) { h.x = r2(L.x + h.off[0]); h.z = r2(L.z + h.off[1]); }
      if (now >= F.mem.railAt) { F.mem.railAt = now + 15_000; F.mem.railUntil = now + 8000; out.push({ k: 'erail', until: now + 8000 }); }
      for (const h of egObjsOf(F, 'heart')) egSetFl(F, h, EG_FL.ward, !(now < (F.mem.railUntil ?? 0)), out);
      if (L.ph >= 2) for (const [pair, at] of Object.entries(F.mem.pairBroke ?? {})) if (now - at > 5000) { const mate = egObjsOf(F, 'heart').find((h) => h.pair === Number(pair)); if (mate) { obj(F, 'heart', L.x, L.z, egHpTeam(F, 3), now, out, { r: 0.7, pt: mate.pt, extra: { off: [-mate.off[0], mate.off[1]], pair: mate.pair }, y: egFeetY(spec, L.y) }); say(out, 'relit'); } delete F.mem.pairBroke[pair]; }
      if (now >= F.mem.overloadAt) {
        F.mem.overloadAt = now + 75_000;
        if (!egObjsOf(F, 'heart').length) { egStun(F, L, 8000, now, out); const k = 4 + 2 * Math.floor(ctx.n / 3); for (let j = 0; j < k; j++) obj(F, 'heart', L.x, L.z, egHpTeam(F, 3), now + 8000, out, { r: 0.7, pt: Math.floor(j / 2) + 1, extra: { off: [((j % 2) ? 1 : -1) * 2.5, (Math.floor(j / 2) - (k / 4)) * 1.5], pair: Math.floor(j / 2) }, y: egFeetY(spec, L.y) }); }
        else egAim(F, spec, { o: L.i, s: [shAll()], at: now + 4000, wu: 4000, p: 0.7, b: 0, el: elOf(L, 'shock'), nm: 'Overload', ch: 1 }, [], now, out);
      }
    },
  },

  wyrm: {
    blows: [
      { nm: 'Breath', wu: 1400, rec: 900, p: 0.45, b: 12, el: 'fire', range: 99, w: 3, make: (F, spec, L, t) => ({ stamps: [laneTo(L, t, egHas(L, EG_FL.fly) && !egHas(L, EG_FL.grounded) ? Math.min(EG_WYRM_REACH_M, Math.max(16, dist(L.x, L.z, t.x, t.z) + 6)) : 16, 4)] }) },
      { nm: 'Searing Breath', wu: 1500, rec: 1000, p: 0.45, b: 12, el: 'fire', range: 12, w: 2, make: (F, spec, L, t) => (L.ph >= 3 ? { stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 12, 180)], B: { wu: 1600 } } : { stamps: [shCone(L.x, L.z, Math.atan2(t.x - L.x, t.z - L.z), 10, 90)] }) },
      { nm: 'Meteor', wu: 1800, rec: 700, p: 0.5, b: 12, el: 'fire', range: 99, w: 2, when: (F, L) => egHas(L, EG_FL.fly), make: (F, spec, L, t, here, rng) => ({ stamps: pickSome(t, here, 3, rng).map((m) => shDisc(m.x, m.z, 4)) }) },
    ],
    wake(F, spec, L, now, out) { for (const [px, pz, y] of spotsOr(spec, L, 'pillar', 3, 18)) obj(F, 'pillar', px, pz, egHpTeam(F, 6), now, out, { r: 1.5, y }); perch(F, spec, L, now, out); },
    phase(F, spec, L, ph, now, here, rng, out) {
      if (ph === 2 && L.hp / L.max > PHASE_AT[1]) {
        const have = egObjsOf(F, 'pillar');
        let k = 0;
        for (const [px, pz, y] of spotsOr(spec, L, 'pillar', 3, 18)) if (!have.some((p) => dist(p.x, p.z, px, pz) < 1)) { obj(F, 'pillar', px, pz, egHpTeam(F, 6), now, out, { r: 1.5, y }); k++; }
        if (k) say(out, 'perches');
        if (k && egHas(L, EG_FL.grounded) && !L.groundedUntil) L.groundedUntil = now;
      }
      if (ph === 3) { egSetFl(F, L, EG_FL.fly, false, out); egSetFl(F, L, EG_FL.grounded, true, out); const f = mainDisc(spec, L); kitPlace(F, L, f.x, f.z, now); }
    },
    tick(F, spec, L, now, here, rng, out) {
      if (L.ph >= 3) return;
      if (L.groundedUntil && now >= L.groundedUntil) { L.groundedUntil = 0; if (egObjsOf(F, 'pillar').length) { egSetFl(F, L, EG_FL.grounded, false, out); perch(F, spec, L, now, out); } }
      if (!egHas(L, EG_FL.grounded) && !egObjsOf(F, 'pillar').some((p) => p.i === L.perch)) {
        L.groundedUntil = now + 25_000; egSetFl(F, L, EG_FL.grounded, true, out); egSetFl(F, L, EG_FL.fly, false, out);
        const f = mainDisc(spec, L); kitPlace(F, L, f.x, f.z, now);
        say(out, 'landed');
      }
    },
  },

  garoth: {
    blows: [
      ...gateKit(),
      { nm: 'Wellfire', wu: 1400, rec: 1000, p: 0.4, b: 12, el: 'fire', range: 99, w: 2, make: (F, spec, L, t) => { const a = Math.atan2(t.x - L.x, t.z - L.z), b = a + Math.PI / 2; return { stamps: [shLaneAt(t.x - 12 * Math.sin(a), t.z - 12 * Math.cos(a), a, 24, 4), shLaneAt(t.x - 12 * Math.sin(b), t.z - 12 * Math.cos(b), b, 24, 4)] }; } },
      { nm: "The Kyn's Due", wu: 1600, rec: 900, p: 0.5, b: 14, range: 99, w: 2, duelNo: 1, make: (F, spec, L, t, here) => { let top = t, v = -1; for (const m of here) if ((L.threat[m.sub] ?? 0) > v) { v = L.threat[m.sub] ?? 0; top = m; } return { stamps: [shDisc(top.x, top.z, 5)] }; } },
    ],
    wake(F, spec, L, now) { L.duelAt = Infinity; F.mem.garothSig = egGarothSig(F.c); },
    phase(F, spec, L, ph, now, here, rng, out, ctx) {
      if (ctx.n >= 2) { L.duelAt = now; L.hold = ph >= 3 ? 0 : PHASE_AT[1]; if (L.hp / L.max > L.hold) L.hpFloor = egHoldHp(L.max, L.hold); }
      if (ph === 3) KITS[F.mem.garothSig]?.sig?.(F, spec, L, now, out, ctx, false);
    },
    mirrorDown(F, L, now, out) { KITS[F.mem.garothSig]?.mirrorDown?.(F, L, now, out); },
    hit(F, spec, L, sub, got, pose, now, here, out) { duelHit(F, L, sub, got, now, out); },
    tick(F, spec, L, now, here, rng, out, ctx) {
      challengeTick(F, spec, L, now, here, rng, out, ctx, 15_000, true);
      if (L.ph >= 3) KITS[F.mem.garothSig]?.tick?.(F, spec, L, now, here, rng, out, ctx);
    },
  },
};

export const EG_ZONE_FIGHT_MS = 3_600_000;
export const EG_LESSON_LAST_R = 12;
export const EG_LESSON_TELL_MS = 1500;
export function zoneOut(F, kind, s, from, until, out, o = {}) {
  const z = { i: ++F.bl, kind, s, from, until, p: o.p ?? 0, b: o.b ?? 0, el: o.el ?? null };
  if (Number.isFinite(o.y) && egByHeight(F.view)) z.y = r2(o.y);
  (F.zones ??= []).push(z);
  F.zones = F.zones.filter((q) => q.until > from - 1000).slice(-24);
  if (o.whole) (F.keep ??= []).push({ i: z.i, src: z.i, kind, s, from, until, p: z.p, b: z.b, el: z.el, ...(z.y != null ? { y: z.y } : {}) });
  out.push({ k: 'ez', ...z });
  return z;
}
function zoneEnd(F, z, now, out) {
  const src = (F.keep ?? []).find((q) => q.src === z.i || q.i === z.i)?.src ?? z.i;
  for (const q of F.keep ?? []) if (q.src === src) { const live = (F.zones ?? []).find((x) => x.i === q.i); q.until = now; if (live && live !== z) { live.until = now; out.push({ k: 'ez', ...live }); } }
  z.until = now; out.push({ k: 'ez', ...z });
}
/**
 * @param {any} F
 * @param {number} now
 * @param {any[]} out
 */
export function egZonesKeep(F, now, out) {
  for (const q of F.keep ?? []) if (q.until > now && !(F.zones ?? []).some((z) => z.i === q.i)) q.i = zoneOut(F, q.kind, q.s, Math.max(now, q.from), q.until, out, q).i;
}
const segHit = (s, x, z) => { const dx = s[3] - s[1], dz = s[4] - s[2], L = dx * dx + dz * dz, t = L > 0 ? Math.max(0, Math.min(1, ((x - s[1]) * dx + (z - s[2]) * dz) / L)) : 0; return Math.hypot(x - (s[1] + dx * t), z - (s[2] + dz * t)) <= s[5] / 2; };
const sigHolds = (L, hold) => !!hold && L.hp / L.max > PHASE_AT[1];
const chainLinks = (F) => [...(F.mem.chains ?? []).flatMap((c) => c.slice(1).map((s) => [c[0], s])), ...(F.tethers ?? []).filter((t) => t[2] === 2 && typeof t[0] !== 'string').map((t) => [t[0], t[1]])];
export const EG_WYRM_REACH_M = 64;
export const EG_CROSS_AGAIN_MS = 10_000;
function islandOf(F, m) { const o = egObjsOf(F, 'isle').find((q) => q.st !== 2 && dist(q.x, q.z, m.x, m.z) <= 11.5); return o ? o.i : null; }
function crack(F, isle, now, out) {
  const o = egBodyById(F, isle);
  if (!o || o.st) return;
  o.st = 1; o.stAt = now + 3700;
  egObSay(o, 1, now, out);
  zoneOut(F, 'void', shDisc(o.x, o.z, 11), o.stAt, o.stAt + 15_000, out, { y: o.y });
}
export const EG_SNAP_NM = 'The Chain Snaps';
export const EG_ECLIPSE_NM = 'The Eclipse';
export const EG_UMBRA_MS = 6000;
export const EG_UMBRA_GLINT_MS = 2000;
export function moonShafts(S, t) {
  const R = S.r ?? 12, w = 1.5 / R;
  return [0, 1, 2].map((k) => [r2(S.x + Math.sin((t / 1000) * w + (k * 2 * Math.PI) / 3) * R), r2(S.z + Math.cos((t / 1000) * w + (k * 2 * Math.PI) / 3) * R)]);
}
function perch(F, spec, L, now, out) {
  const pillars = egObjsOf(F, 'pillar');
  if (!pillars.length) return;
  const p = pillars[Math.floor((now / 1000) % pillars.length)];
  L.perch = p.i; egSetFl(F, L, EG_FL.fly, true, out); kitPlace(F, L, p.x, p.z, now);
}
function examination(F, spec, L, now, here, rng, out, ctx) {
  const n = Math.max(1, ctx.n), k = Math.min(4, Math.max(2, n));
  const f = mainDisc(spec, L);
  const spots = (n < k ? [45, 135, 225, 315].map((d) => egKeepOnFight(spec, f.x + Math.sin((d * Math.PI) / 180) * 8, f.z + Math.cos((d * Math.PI) / 180) * 8, 1, f.y)) : spotsOr(spec, L, 'rune', 4, Math.min(F.mem.runeR ?? Infinity, f.r - 1.5), !F.mem.runeR)).slice(0, k);
  const order = spots.map((_, j) => j).sort(() => rng() - 0.5);
  spots.forEach((p, j) => obj(F, 'rune', p[0], p[1], 0, now, out, { r: 1.6, pt: order.indexOf(j) + 1, y: p[2] }));
  const wMs = Math.max((10 + 4 * Math.max(0, k - n)) * 1000, egErrandMs(egRuneRouteM(spec, order.map((j) => spots[j]), n)));
  F.mem.exam = { kind: 'runes', next: 1, k, until: now + wMs };
  if (L.hp / L.max > PHASE_AT[1]) { L.hold = PHASE_AT[1]; L.hpFloor = egHoldHp(L.max, L.hold); }
  say(out, 'examination');
}
function finalExam(F, spec, L, now, here, rng, out, ctx) {
  const n = Math.max(1, ctx.n);
  const bound = n >= 2 ? here[Math.floor(rng() * here.length)] : null;
  const seals = n >= 2 ? Math.max(1, Math.min(3, n - 1)) : 3;
  const c = bound ?? here[0] ?? { x: L.x, z: L.z };
  for (let j = 0; j < seals; j++) { const a = (j / seals) * Math.PI * 2; const [x, z, y] = egKeepOnFight(spec, c.x + Math.sin(a) * (n >= 2 ? 9 : 6), c.z + Math.cos(a) * (n >= 2 ? 9 : 6), 1, c.y ?? L.y); obj(F, 'seal', x, z, egHpTeam(F, 2.5, seals), now, out, { r: 0.8, y }); }
  if (bound) {
    egMark(F, bound.sub, 5, now + 8000); F.mem.mkDirty = 1;
    for (const b of [...F.blows]) if (!b.ch && b.at > now && egInBlow(b, bound.x, bound.z)) egCut(F, b.i, out, now);
  }
  F.mem.exam = { kind: 'seals', bound: bound?.sub ?? null, until: now + 8000 };
  say(out, 'cage');
}
function errandTick(F, spec, L, now, here, rng, out) {
  const E = F.mem.exam;
  if (!E) return;
  if (E.kind === 'runes') {
    const runes = egObjsOf(F, 'rune'), cur = runes.find((r) => r.pt === E.next);
    if (cur && !(cur.st & 1)) { cur.st = 1; egObSay(cur, 1, now, out); }
    if (cur && here.some((m) => dist(m.x, m.z, cur.x, cur.z) <= EG_RUNE_STAND_M)) { cur.st = 2; egObSay(cur, 2, now, out); E.next++; }
    if (E.next > E.k) { F.mem.exam = null; L.hpFloor = null; egGone(F, runes, EG_GONE.crumbled, '', now, out); egStun(F, L, STUN_MS, now, out); say(out, 'passed'); return; }
    if (now >= E.until) { F.mem.exam = null; L.hpFloor = null; egGone(F, runes, EG_GONE.crumbled, '', now, out); egAim(F, spec, { o: L.i, s: [shAll()], at: now + 2000, wu: 2000, p: 0.6, b: 0, el: elOf(L, 'shock'), nm: 'The Failed Examination', ch: 1 }, [], now, out); say(out, 'failed'); }
  } else {
    const seals = egObjsOf(F, 'seal');
    if (!seals.length) { F.mem.exam = null; F.mem.cageAt = now + EG_CAGE_AGAIN_MS; if (E.bound) egUnmark(F, E.bound, 5); F.mem.mkDirty = 1; say(out, 'passed'); return; }
    if (now >= E.until) {
      F.mem.exam = null; F.mem.cageAt = now + EG_CAGE_AGAIN_MS; egGone(F, seals, EG_GONE.crumbled, '', now, out);
      const m = E.bound ? here.find((x) => x.sub === E.bound) : here[0];
      if (E.bound) egUnmark(F, E.bound, 5); F.mem.mkDirty = 1;
      if (m) egAim(F, spec, { o: L.i, s: [shDisc(m.x, m.z, 2)], at: now + 800, wu: 800, p: 0.7, b: 0, el: elOf(L, 'shock'), nm: 'The Cage Closes', ch: 1, on: [m.sub] }, [], now, out);
      say(out, 'failed');
    }
  }
}
export const EG_DUEL_OPEN = 'open';
function challengeTick(F, spec, L, now, here, rng, out, ctx, ms, garoth = false) {
  const ch0 = F.mem.challenge;
  if (!ch0 && now >= (L.duelAt ?? Infinity)) {
    const open = !garoth && ctx.n < 2, two = !garoth && L.ph >= 2 && ctx.n >= 4;
    const picks = [...here].sort(() => rng() - 0.5).slice(0, two ? 2 : 1);
    if (!picks.length) return;
    const p = picks[0], cx = r2((L.x + p.x) / 2), cz = r2((L.z + p.z) / 2);
    const need = garoth || open ? 0 : Math.max(1, Math.min(3, ctx.n - picks.length));
    F.mem.challenge = { by: L.i, subs: picks.map((m) => m.sub), until: now + ms, dealt: 0, x: cx, z: cz, r: open ? 0 : 6, need };
    for (const m of picks) egMark(F, m.sub, 6, now + ms);
    for (let j = 0; j < need; j++) { const a = (j / need) * Math.PI * 2; const [x, z, y] = egKeepOnFight(spec, cx + Math.sin(a) * 9, cz + Math.cos(a) * 9, 1, L.y); obj(F, 'brazier', x, z, egHpTeam(F, 4), now, out, { r: 0.8, y }); }
    if (!open) { kitPlace(F, L, cx + 2, cz, now); F.pg.ring = [cx, cz, 6]; }
    F.mem.mkDirty = 1;
    say(out, 'challenge', { s: picks.map((m) => m.sub), ...(open ? { t: EG_DUEL_OPEN } : {}) });
    return;
  }
  if (ch0 && ch0.by !== L.i) { if (garoth && now >= (L.duelAt ?? Infinity)) ward(F, L, 500, now, out); return; }
  const ch = ch0;
  if (!ch) return;
  if (now >= ch.until || (ch.need > 0 && !egObjsOf(F, 'brazier').length)) endChallenge(F, L, now, out, now < ch.until);
}
function endChallenge(F, L, now, out, early, fell = false) {
  const ch = F.mem.challenge;
  if (!ch || ch.by !== L.i) return;
  for (const s of ch.subs) egUnmark(F, s, 6);
  F.mem.challenge = null; F.mem.mkDirty = 1; F.pg.ring = null;
  L.duelAt = L.key === 'garoth' ? Infinity : now + 30_000;
  if (L.key === 'garoth') L.hpFloor = null;
  egGone(F, egObjsOf(F, 'brazier'), EG_GONE.crumbled, '', now, out);
  if (fell && !(ch.r > 0)) return;
  out.push({ k: 'esay', w: early ? 'challengewon' : 'challengeend', ...(ch.r > 0 ? {} : { t: EG_DUEL_OPEN }) });
}
function duelHit(F, L, sub, got, now, out) {
  const ch = F.mem.challenge;
  if (ch && ch.by === L.i && ch.subs.includes(sub)) { ch.dealt += got; if (ch.dealt >= L.max / 10) endChallenge(F, L, now, out, true); }
}

export function egObjBroken(F, spec, o, name, now, out) {
  egGone(F, [o], EG_GONE.slain, name, now, out);
  if (o.t === 'banner' && o.zone) zoneEnd(F, o.zone, now, out);
  const W = o.t === 'pillar' ? egLordsOf(F).find((L) => L.key === 'wyrm' && L.perch === o.i && L.ph === 2) : null;
  if (W) lordBlow(F, spec, W, [shDisc(o.x, o.z, 6)], { nm: 'Burning Perch', wu: 2000, p: 0.45, b: 12, el: 'fire' }, [], now, out, { place: true });
  if (o.t === 'heart' && egLordsOf(F).find((L) => L.key === 'colossus')?.ph >= 2) {
    const mate = egObjsOf(F, 'heart').find((h) => h.pair === o.pair);
    (F.mem.pairBroke ??= {});
    if (mate) F.mem.pairBroke[o.pair] = now; else delete F.mem.pairBroke[o.pair];
  }
  (F.mem.broke ??= {})[o.t] = (F.mem.broke[o.t] ?? 0) + 1;
  out.push({ k: 'esay', w: 'broken', t: o.t, n: name });
}
/**
 * @param {any} F
 * @param {any[]} hits
 * @param {Array<{sub: string}>} live
 */
export function egChainShared(F, hits, live) {
  const chains = F?.mem?.chains ?? [];
  if (!chains.length) return hits;
  const out = [];
  for (const h of hits) {
    const c = h.share > 0 ? chains.find((q) => q.includes(h.sub)) : null;
    const mates = c ? c.filter((s) => s !== h.sub) : [];
    if (!mates.length) { out.push(h); continue; }
    const part = h.share / (mates.length + 1);
    out.push({ ...h, share: part }, ...mates.filter((s) => live.some((b) => b.sub === s)).map((s) => ({ ...h, sub: s, share: part, nm: '' })));
  }
  return out;
}
/**
 * @param {any} F
 * @param {string} sub
 */
export function egUnchain(F, sub) {
  const chains = F?.mem?.chains ?? [];
  const linked = (F?.tethers ?? []).some((t) => t[2] === 2 && (t[0] === sub || t[1] === sub));
  if (!linked && !chains.some((c) => c.includes(sub))) return false;
  const kept = chains.map((c) => c.filter((q) => q !== sub)).filter((c) => c.length >= 2);
  for (const c of chains) if (c.includes(sub)) for (const q of c) if (!kept.some((k) => k.includes(q))) egUnmark(F, q, 4);
  F.mem.chains = kept;
  F.tethers = F.tethers.filter((t) => t[2] !== 2 || (typeof t[0] !== 'string' && t[1] !== sub));
  for (const c of kept) for (let j = 1; j < c.length; j++) F.tethers.push([c[0], c[j], 2, 800]);
  F.mem.txDirty = 1; F.mem.mkDirty = 1;
  return true;
}
/**
 * @param {any} F
 * @param {Array<{sub: string, i: number, o?: number}>} hits
 */
export function egLordsJudged(F, hits) {
  for (const h of hits) {
    const by = h.o ? egBodyById(F, h.o) : null;
    if (by?.role !== EG_ROLE.lord || !KITS[by.key]?.landed) continue;
    const bl = F.blows.find((b) => b.i === h.i);
    if (bl) KITS[by.key].landed(F, by, bl, [{ sub: h.sub }]);
  }
}
export const egObjStruck = (o) => !egHas(o, EG_FL.ward) && o.role === EG_ROLE.obj;

export const egLordsFight = (F, spec, ctx = {}, now = 0) => ({ F, spec, ctx, now });
export const EG_EARN_SHARE = 0.5;
export const EG_EARN_HALLS = 3;
export const EG_SEAM = bossSeam('eg', {
  new: ({ F, spec, key, now, out, decrees = {}, n = F.n, at = undefined }) => ({ ...egLordsFight(F, spec, { decrees, n }, now), stood: egLordsNew(F, spec, key, now, out, { decrees, n, at }) }),
  join: (f, sub, name, lv, now, present = null, o = {}) => { const up = egLordsOf(f.F).length > 0; if (up) { egLordsShare(f.F, sub, lv, !!o.admits); if (!o.admits) egUnchain(f.F, sub); } return !!o.admits && up; },
  hit: (f, sub, d, r, pose, now, seq = null, o = {}) => {
    const L = egBodyById(f.F, o.i);
    if (!L || L.role !== EG_ROLE.lord) return { got: 0, b: null };
    const res = egHitBody(f.F, f.spec, o.p, o.i, d, r, pose, now, seq, (o.x ?? 1) * egLordHitX(f.F, L, sub, pose, r, now), o.bx ?? 1);
    if (res.got && res.b) return { ...res, got: egLordHit(f.F, f.spec, res.b, sub, o.name ?? '', res.got, pose, now, o.here ?? [], o.out ?? [], { threatX: o.threatX ?? 1 }) };
    return res;
  },
  step: (f, now, bodies, rng) => { const out = []; egLordsStep(f.F, f.spec, now, bodies, rng, out, f.ctx); return out; },
  stateOf: (f) => egFightState(f.F, f.now),
  judge: (f, bodies, now) => { const hits = judgeShapes(f.F, bodies, now, f.spec); egLordsJudged(f.F, hits); return egChainShared(f.F, hits, bodies); },
  earned: (f, sub) => {
    if (!f.F || !egLordsFell(f.F)) return false;
    const co = f.ctx?.co ?? [], total = co.reduce((s, [, m]) => s + m.dc, 0), n = Math.max(1, co.length), m = co.find(([s]) => s === sub)?.[1];
    return !!m && (m.dc >= (total * EG_EARN_SHARE) / n || m.act >= EG_EARN_HALLS);
  },
});
