// @ts-check
import { t } from '../ui/textManager.js';
import { readGateMods, validGateMods, GATE_TRIALS, validGatePortents, hasPortent, portentBits } from './gateMods.js';

// The arena block's middle in its own frame: half of RDB_SIDE (51.2 m, src/world/rdbLayout.js), floor top at y 0.
export const COURT_CENTRE = Object.freeze([25.6, 0, 25.6]);
export const COURT_R = 24;
export const BOSS_R = 1.8;
export const BOSS_H = 5.6;
export const BOSS_REACH_R = 16;
export const BOSS_SPEED = 3.2;

export const COURTS = Object.freeze([Object.freeze([0, 0]), Object.freeze([-68, -22]), Object.freeze([-74, -94]), Object.freeze([-40, 60]), Object.freeze([-20, 128]), Object.freeze([70, -10])]);
export const FLOOR = Object.freeze({ first: 0, second: 1, third: 2, muster: 3, bridgehead: 4, pen: 5 });
export const COURTS_HIS = 3;
export const finalCourt = (f) => (hasPortent(f?.pt, 'sunder') ? FLOOR.first : FLOOR.third);
export const courtOfPhase = (phase) => Math.max(0, Math.min(COURTS_HIS - 1, (phase | 0) - 1));
export function nearestCourt(x, z) {
  let best = 0, bd = Infinity;
  COURTS.forEach((c, k) => { const d = Math.hypot(x - c[0], z - c[1]); if (d < bd) { bd = d; best = k; } });
  return best;
}
export const inCourt = (x, z, k, pad = 0) => !!COURTS[k] && Math.hypot(x - COURTS[k][0], z - COURTS[k][1]) <= COURT_R + pad;
export const WALK_HALF_W = 3.2;
export const WALK_LEAD_MS = 1000;
export const WALK_FORM_MS = 4000;
export const WALK_SINK_M = 2;
export const WALK_ENDS = Object.freeze([[0, 1], [1, 2], [0, 2], [4, 3], [3, 0], [0, 5]].map((e) => Object.freeze(e)));
export const WALKWAY = Object.freeze({ second: 0, third: 1, rift: 2, muster: 3, warden: 4, pen: 5 });
export function walkwayOf(k) {
  const e = WALK_ENDS[k], A = e ? COURTS[e[0]] : null, B = e ? COURTS[e[1]] : null;
  if (!A || !B) return null;
  const dx = B[0] - A[0], dz = B[1] - A[1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, r = COURT_R - WALK_SINK_M;
  const ax = A[0] + ux * r, az = A[1] + uz * r, bx = B[0] - ux * r, bz = B[1] - uz * r;
  return Object.freeze({ k, a: e[0], b: e[1], ax, az, bx, bz, ux, uz, len: Math.hypot(bx - ax, bz - az) });
}
export const WALKS = Object.freeze(WALK_ENDS.map((_, k) => walkwayOf(k)));
export function walkFormed(xa, k, now) {
  const at = Array.isArray(xa) ? xa[k] : null;
  return Number.isFinite(at) ? Math.max(0, Math.min(1, (now - at - WALK_LEAD_MS) / WALK_FORM_MS)) : 0;
}

/**
 * @typedef {{key: string, pt: ReadonlyArray<string>|null, root: number, floors: ReadonlyArray<number>, walks: ReadonlyArray<number>}} FloorPlan
 * @param {unknown} pt
 * @returns {Readonly<FloorPlan>}
 */
export function nightPlan(pt) {
  const ok = validGatePortents(pt) ?? null, key = ok ? ok.join(',') : '';
  let P = _plans.get(key);
  if (P) return P;
  const has = (id) => !!ok && ok.includes(id);
  /** @type {number[]} */ const floors = [FLOOR.first, FLOOR.second, FLOOR.third];
  /** @type {number[]} */ const walks = [WALKWAY.second];
  if (has('sunder')) walks.push(WALKWAY.rift); else walks.push(WALKWAY.third);
  if (has('vanguard')) { floors.push(FLOOR.muster, FLOOR.bridgehead); walks.push(WALKWAY.muster, WALKWAY.warden); }
  if (has('captive')) { floors.push(FLOOR.pen); walks.push(WALKWAY.pen); }
  P = Object.freeze({ key, pt: ok, root: has('vanguard') ? FLOOR.bridgehead : FLOOR.first, floors: Object.freeze(floors.sort((x, y) => x - y)), walks: Object.freeze(walks.sort((x, y) => x - y)) });
  _plans.set(key, P);
  return P;
}
const _plans = new Map();
export const PLAN_PLAIN = nightPlan(null);
export const planOf = (f) => nightPlan(f?.pt ?? null);
/**
 * @param {Readonly<FloorPlan>} plan
 * @param {ReadonlyArray<number>|null|undefined} xa
 * @param {number} now
 * @returns {number[]}
 */
export function liveFloors(plan, xa, now) {
  const live = [plan.root];
  for (let grew = true; grew;) {
    grew = false;
    for (const k of plan.walks) {
      const w = WALKS[k];
      if (live.includes(w.b) || !live.includes(w.a) || !plan.floors.includes(w.b) || walkFormed(xa, k, now) < 1) continue;
      live.push(w.b);
      grew = true;
    }
  }
  return live;
}
export function onFloor(x, z, xa, now, pad = 0, plan = PLAN_PLAIN) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const live = liveFloors(plan, xa, now);
  for (const k of live) if (inCourt(x, z, k, pad)) return true;
  for (const k of plan.walks) {
    const w = WALKS[k], f = walkFormed(xa, k, now);
    if (!(f > 0) || !live.includes(w.a)) continue;
    const t = (x - w.ax) * w.ux + (z - w.az) * w.uz, side = Math.abs((x - w.ax) * w.uz - (z - w.az) * w.ux);
    if (t >= -pad && t <= w.len * f + pad && side <= WALK_HALF_W + pad) return true;
  }
  return false;
}
export function clampToFloor(x, z, xa, now, inset = 0, plan = PLAN_PLAIN) {
  let best = null, bd = Infinity;
  const consider = (px, pz) => { const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz]; } };
  const live = liveFloors(plan, xa, now);
  for (const k of live) {
    const [cx, cz] = COURTS[k], r = Math.max(0, COURT_R - inset), d = Math.hypot(x - cx, z - cz);
    if (d <= r) return null;
    consider(cx + ((x - cx) / d) * r, cz + ((z - cz) / d) * r);
  }
  for (const k of plan.walks) {
    const w = WALKS[k], f = walkFormed(xa, k, now);
    if (!(f > 0) || !live.includes(w.a)) continue;
    const hw = Math.max(0, WALK_HALF_W - inset), L = w.len * f;
    const t = (x - w.ax) * w.ux + (z - w.az) * w.uz, s2 = (x - w.ax) * w.uz - (z - w.az) * w.ux;
    if (t >= 0 && t <= L && Math.abs(s2) <= hw) return null;
    const tc = Math.max(0, Math.min(L, t)), sc = Math.max(-hw, Math.min(hw, s2));
    consider(w.ax + w.ux * tc + w.uz * sc, w.az + w.uz * tc - w.ux * sc);
  }
  return best;
}

export const BRAIN_TICK_MS = 250;
export const HP_SEND_MS = 250;
export const STATE_SEND_MS = 5000;
export const CHECKPOINT_MS = 2000;
export const STEP_MAX_MS = 1000;
export const OPENING_MS = 8000;
export const MOVE_RESAY_M = 1.5;
export const MOVE_RESAY_MS = 1000;
export const TARGET_HOLD_MS = 6000;
export const BREATH_MS = 300;
export const GATE_FIGHTERS_MAX = 256;

export const LV_MIN = 1;
export const LV_MAX = 60;
export const clampLv = (lv) => Math.max(LV_MIN, Math.min(LV_MAX, Number.isFinite(lv) ? Math.floor(lv) : LV_MIN));
export const dpsRef = (lv) => 5 + clampLv(lv);
export const BOSS_TTK_S = 240;
export const BUCKET_RATE_X = 3;
export const BUCKET_DEPTH_X = 15;
export const HIT_CAP_X = 12;
export const GATE_HIT_HZ_MAX = 4;
export const BLOW_GROUP_MS = 250;
export const BLOW_BODIES_MAX = 8;
export const MELEE_REACH = 2.5;
export const POSE_SLACK = 3;
export const HIT_KINDS = Object.freeze({ Melee: 0, Shaft: 1, Spell: 2 });

export const PHASE_AT = Object.freeze([0.66, 0.33]);
export const SHIELD_MS = 3000;
export const PHASE3_WINDUP = 0.8;
export const PHASE_NAMES = Object.freeze(Object.defineProperties([], {
  0: { get: () => t('gate.phase.warden', 'The Warden'), enumerable: true },
  1: { get: () => t('gate.phase.court', 'The Burning Court'), enumerable: true },
  2: { get: () => t('gate.phase.champion', "Dagon's Champion"), enumerable: true },
  length: { value: 3 },
}));

export const POOL_TICK_MS = 1000;
export const POOLS = Object.freeze({
  hellfire: Object.freeze({ r: 3, ms: 6000, pct: 0.08, base: 3 }),
  meteor: Object.freeze({ r: 5, ms: 9000, pct: 0.1, base: 4 }),
});
export const CHAIN_HOLD_M = 16;
export const CHAIN_PULL_TO_M = 4;
export const CHAIN_PULL_MAX_M = 12;
export const GAZE_HALF_DEG = 50;
export const GAZE_RANGE_M = 60;
export const GAZE_BLIND_MS = 2000;
export const ATTACKS = Object.freeze({
  cleave: Object.freeze({ id: 0, key: 'cleave', name: 'Cleave', windup: 1400, active: 200, recover: 900, shape: 'cone', r: 9, arc: 110, pct: 0.45, base: 12, el: null, aim: 'target', phase: 1, range: 7, w: 3, minGap: 0 }),
  slam: Object.freeze({ id: 1, key: 'slam', name: 'Ground Slam', windup: 1600, active: 200, recover: 1700, shape: 'disc', r: 7, pct: 0.52, base: 14, el: null, aim: 'self', phase: 1, range: 4, w: 2, minGap: 0 }),
  charge: Object.freeze({ id: 2, key: 'charge', name: 'Charge', windup: 1200, active: 900, recover: 1200, shape: 'lane', w: 2, width: 3.5, len: 22, pct: 0.40, base: 12, el: null, aim: 'target', phase: 1, range: 40, minGap: 8 }),
  hellfire: Object.freeze({ id: 3, key: 'hellfire', name: 'Hellfire', windup: 2000, active: 300, recover: 900, shape: 'disc', r: 3.5, max: 5, pct: 0.40, base: 9, el: 'fire', aim: 'players', phase: 2, range: 40, w: 2, minGap: 0, pool: POOLS.hellfire }),
  nova: Object.freeze({ id: 4, key: 'nova', name: 'Flame Nova', windup: 2200, active: 300, recover: 1900, shape: 'ring', r0: 4, r1: 16, pct: 0.58, base: 14, el: 'fire', aim: 'self', phase: 2, range: 40, w: 1, minGap: 0 }),
  wrath: Object.freeze({ id: 5, key: 'wrath', name: "Dagon's Wrath", windup: 6000, active: 500, recover: 0, shape: 'all', pct: 9.99, base: 0, el: 'fire', aim: 'self', phase: 99, range: 999, w: 0, minGap: 0 }),
  leap: Object.freeze({ id: 6, key: 'leap', name: 'Crushing Leap', windup: 1500, active: 300, recover: 1500, shape: 'disc', r: 6, pct: 0.45, base: 12, el: null, aim: 'point', phase: 2, range: 40, w: 2, minGap: 10 }),
  meteor: Object.freeze({ id: 7, key: 'meteor', name: 'Meteor of Oblivion', windup: 2800, active: 300, recover: 700, shape: 'disc', r: 6.5, pct: 0.64, base: 16, el: 'fire', aim: 'point', phase: 2, range: 40, w: 1, minGap: 0, pool: POOLS.meteor }),
  spokes: Object.freeze({ id: 8, key: 'spokes', name: 'Spokes of Dagon', windup: 1800, active: 200, recover: 500, shape: 'spokes', n: 4, width: 3.5, len: 30, pct: 0.52, base: 14, el: 'fire', aim: 'self', phase: 3, range: 40, w: 2, minGap: 0 }),
  cross: Object.freeze({ id: 9, key: 'cross', name: 'Bound Across the Fire', windup: 2400, active: 300, recover: 600, shape: 'disc', r: 7, pct: 0.45, base: 12, el: null, aim: 'point', phase: 99, range: 999, w: 0, minGap: 0 }),
  reckon: Object.freeze({ id: 10, key: 'reckon', name: "Dagon's Reckoning", windup: 22000, active: 600, recover: 1800, shape: 'all', pct: 9.99, base: 0, el: 'fire', aim: 'self', phase: 99, range: 999, w: 0, minGap: 0 }),
  chains: Object.freeze({ id: 11, key: 'chains', get name() { return t('gate.attack.chains', 'Chains of the Warden'); }, windup: 3000, active: 150, recover: 1000, shape: 'tether', r: CHAIN_HOLD_M, pct: 0.15, base: 4, el: null, aim: 'target', phase: 1, range: 14, w: 1, minGap: 0, cd: 22_000, relay: false }),
  brand: Object.freeze({ id: 12, key: 'brand', get name() { return t('gate.attack.brand', 'Dagon\'s Brand'); }, windup: 5000, active: 200, recover: 900, shape: 'brand', r: 5, max: 3, pct: 0.40, base: 10, selfPct: 0.15, selfBase: 4, el: 'fire', aim: 'players', phase: 2, range: 40, w: 1, minGap: 0, cd: 28_000, nMin: 2 }),
  torment: Object.freeze({ id: 13, key: 'torment', get name() { return t('gate.attack.torment', 'Shared Torment'); }, windup: 5000, active: 200, recover: 900, shape: 'torment', r: 4, pct: 0.80, base: 20, el: 'fire', aim: 'players', phase: 2, range: 40, w: 1, minGap: 0, cd: 28_000, nMin: 3 }),
  wheel: Object.freeze({ id: 14, key: 'wheel', get name() { return t('gate.attack.wheel', 'Scything Wheel'); }, windup: 2200, active: 6000, recover: 900, shape: 'wheel', n: 2, width: 3.5, len: 16, spin: 0.36, pct: 0.40, base: 12, el: null, aim: 'self', phase: 3, range: 40, w: 1, minGap: 0, cd: 30_000 }),
  gaze: Object.freeze({ id: 15, key: 'gaze', get name() { return t('gate.attack.gaze', 'The Burning Gaze'); }, windup: 3000, active: 200, recover: 900, shape: 'gaze', r: GAZE_RANGE_M, arc: 2 * GAZE_HALF_DEG, pct: 0.35, base: 10, el: null, aim: 'self', phase: 3, range: 40, w: 1, minGap: 0, cd: 35_000, relay: false }),
  unmake: Object.freeze({ id: 16, key: 'unmake', get name() { return t('gate.attack.unmake', 'The Unmaking'); }, windup: 3000, active: 300, recover: 1000, shape: 'wedges', n: 8, r: COURT_R + 1, pct: 0.45, base: 12, el: null, aim: 'point', phase: 3, range: 40, w: 1, minGap: 0, cd: 45_000 }),
  sunder: Object.freeze({ id: 17, key: 'sunder', get name() { return t('gate.attack.sunder', 'The Sundering'); }, windup: 2600, active: 300, recover: 600, shape: 'disc', r: 8, pct: 0.45, base: 12, el: null, aim: 'self', phase: 99, range: 999, w: 0, minGap: 0 }),
  rejoin: Object.freeze({ id: 18, key: 'rejoin', get name() { return t('gate.attack.rejoin', 'The Rejoining'); }, windup: 3200, active: 300, recover: 800, shape: 'disc', r: 9, pct: 0.5, base: 14, el: null, aim: 'self', phase: 99, range: 999, w: 0, minGap: 0 }),
});
export const ATTACK_BY_ID = Object.freeze(Object.values(ATTACKS).sort((a, b) => a.id - b.id));
const CHOSEN = Object.freeze([ATTACKS.cleave, ATTACKS.slam, ATTACKS.charge, ATTACKS.hellfire, ATTACKS.nova, ATTACKS.leap, ATTACKS.meteor, ATTACKS.spokes,
  ATTACKS.chains, ATTACKS.brand, ATTACKS.torment, ATTACKS.wheel, ATTACKS.gaze, ATTACKS.unmake]);
export const screenJudged = (A) => !!A && A.relay === false;
export const isDagons = (A) => A === ATTACKS.wrath || A === ATTACKS.reckon;
export const PHASE_TURN = Object.freeze({
  2: Object.freeze([Object.freeze({ a: 'cross', court: 1 }), Object.freeze({ wait: 'arrive' }), Object.freeze({ a: 'nova' })]),
  3: Object.freeze([Object.freeze({ a: 'cross', court: 2 }), Object.freeze({ wait: 'arrive' }), Object.freeze({ a: 'spokes' }), Object.freeze({ a: 'spokes', turn: Math.PI / 4 })]),
});
export const CROSS_AIR_MS = 2000;
export const CROSS_WAIT_MAX_MS = 30_000;
export const CROSS_WARD_MAX_MS = 45_000;

export const SUNDER_SPLIT_MIN = 4;
export const SUNDER_LAST = 0.26;
export const SUNDER_PAIR_MS = 20_000;
export const SUNDER_RISE = 0.3;
export const SUNDER_RISE_MIN = 0.05;
export const SUNDER_LONE_MS = 10_000;
export const SUNDER_MEND = 0.01;
export const HALF = Object.freeze({ blade: 0, flame: 1 });
export const SUNDER_SIZE = Object.freeze([0.85, 0.75]);
export const SUNDER_KITS = Object.freeze([Object.freeze(['cleave', 'slam', 'charge', 'leap', 'chains']), Object.freeze(['hellfire', 'meteor', 'nova', 'brand'])]);
export const SUNDER_SIDE_M = 5;
export const SUNDER_TURN = Object.freeze([Object.freeze({ a: 'leap', centre: true }), Object.freeze({ a: 'sunder' })]);
export const sunders = (f) => hasPortent(f?.pt, 'sunder');
const turnOf = (f) => (f.phase === 2 && sunders(f) ? SUNDER_TURN : PHASE_TURN[f.phase]);

export const RECKON_FIRST_MS = 18_000;
export const RECKON_EVERY_MS = 60_000;
export const RECKON_CRYSTALS = Object.freeze([3, 8]);
export const CRYSTAL_R = 1.3;
export const CRYSTAL_H = 4.4;
export const RECKON_RING = Object.freeze([6, COURT_R - 3]);
export const CRYSTAL_GAP_M = 7;
export const crystalCountFor = (n) => Math.max(RECKON_CRYSTALS[0], Math.min(RECKON_CRYSTALS[1], 2 + Math.ceil(Math.max(0, n) / 2)));
export const RECKON_TEAM_S = 8;
export const RECKON_CRYSTAL_MIN = 20;
export const crystalHpFor = (lvs, n) => Math.max(RECKON_CRYSTAL_MIN, Math.round((RECKON_TEAM_S * lvs.reduce((s, lv) => s + dpsRef(lv), 0)) / Math.max(1, n)));
export const STUN_MS = 8000;
export const STUN_HIT_X = 1.5;
export const TURN_BREATH_MS = 150;
export const THREAT_PICK = 0.6;
export const THREAT_DECAY = 0.1;
export const RECEIPT_SHARE = 0.02;
export const STOOD_SHARE = 0.5;
export const ABSENT_RETIRE_MS = 30_000;
export const SEAT_KEEP_MS = 30_000;
export const hasPart = (p) => p.dealt >= RECEIPT_SHARE * p.share || p.stoodMs >= SEAT_KEEP_MS;
export const COURT_WATCH_ASK_MS = 15_000;

export const SCAR_POOLS = Object.freeze({
  slam: Object.freeze({ r: 3, ms: 6000, pct: 0.08, base: 3 }),
  leap: Object.freeze({ r: 3.5, ms: 6000, pct: 0.08, base: 3 }),
});
/** @typedef {{id: number, key: string, name: string, windup: number, active: number, recover: number, shape: string, pct: number, base: number, el: string|null, aim: string, phase: number, range: number, w: number, minGap: number, r?: number, arc?: number, width?: number, len?: number, n?: number, r0?: number, r1?: number, max?: number, pool?: {r: number, ms: number, pct: number, base: number}, cd?: number, nMin?: number, relay?: boolean, selfPct?: number, selfBase?: number, spin?: number}} GateAttack   (WB14a: the new arsenal's own) */
export const FAVOURED_PHASE = Object.freeze({ hellfire: 1, meteor: 1, spokes: 2, brand: 1, torment: 1 });

/** @param {unknown} md */
export function fightProfile(md) {
  const ok = validGateMods(md) ?? null;
  const read = ok ? readGateMods(ok) : null;
  const key = read ? [read.aspect.id, ...GATE_TRIALS.filter((t) => read.trials.includes(t)).map((t) => t.id)].join(',') : '';
  let P = _profiles.get(key);
  if (P) return P;
  const aspect = (read ?? readGateMods(null)).aspect, trials = read ? GATE_TRIALS.filter((t) => read.trials.includes(t)) : [];
  const T = (id) => trials.find((t) => t.id === id) ?? null;
  const colossal = T('colossal'), unyielding = T('unyielding'), vengeful = T('vengeful'), scarring = T('scarring'), grudge = T('grudge'), hungry = T('soulhungry');
  const size = colossal?.size ?? 1, dmgX = vengeful?.dmg ?? 1, groundMsX = scarring?.groundMs ?? 1;
  const ground = (G) => (G ? Object.freeze({ r: G.r, ms: Math.round(G.ms * groundMsX), pct: G.pct * dmgX, base: G.base * dmgX }) : null);
  const atk = {};
  for (const A of /** @type {ReadonlyArray<GateAttack>} */ (ATTACK_BY_ID)) {
    const el = A.el === 'fire' && !isDagons(A) ? aspect.el : A.el;
    atk[A.key] = Object.freeze({
      r: A === ATTACKS.slam && colossal ? colossal.slamR : A.shape === 'cone' ? A.r + BOSS_R * (size - 1) : A.r,
      phase: T('favoured') && FAVOURED_PHASE[A.key] != null ? FAVOURED_PHASE[A.key] : A.phase,
      el, get name() { return aspect.names[A.key] ?? A.name; },
      pool: ground(A.pool ?? (scarring ? SCAR_POOLS[A.key] : null)),
      pct: A.pct * dmgX, base: (A.base ?? 0) * dmgX,
    });
  }
  P = Object.freeze({
    md: key ? Object.freeze(key.split(',')) : null, aspect, trials, el: aspect.el,
    size, bossR: BOSS_R * size, bossH: BOSS_H * size, hpX: colossal?.hp ?? 1,
    shieldMs: unyielding?.shieldMs ?? SHIELD_MS, hitX: unyielding?.hit ?? 1, dmgX,
    threatPick: grudge?.threatPick ?? THREAT_PICK, threatDecay: grudge?.threatDecay ?? THREAT_DECAY,
    feed: hungry?.heal ?? 0, feedsMax: hungry?.feeds ?? 0, echo: !!T('echoing'),
    legion: !!T('legion')?.legion,
    atk: Object.freeze(atk),
    trialsLine: trials.map((t) => t.name).join(' - '),
  });
  _profiles.set(key, P);
  return P;
}
const _profiles = new Map();
export const BASE_PROFILE = fightProfile(null);
export const profileOf = (f) => {
  const md = f?.md;
  let P = md == null || typeof md !== 'object' ? fightProfile(md) : _profileByMd.get(md);
  if (!P) { P = fightProfile(md); _profileByMd.set(md, P); }
  return f?.half === HALF.flame ? halfProfile(P, HALF.flame) : f?.sd ? halfProfile(P, HALF.blade) : P;
};
export const flameProfileOf = (f) => halfProfile(profileOf(f?.sd ? { md: f.md } : f), HALF.flame);
export function halfProfile(P, b) {
  let two = _halves.get(P);
  if (!two) {
    two = SUNDER_SIZE.map((k, i) => Object.freeze({ ...P, size: P.size * k, bossR: P.bossR * k, bossH: P.bossH * k, half: i }));
    _halves.set(P, two);
  }
  return two[b] ?? two[HALF.blade];
}
const _halves = new WeakMap();
const _profileByMd = new WeakMap();
export const attackUnder = (A, P = BASE_PROFILE) => P.atk[A.key];

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function keepInCourt(x, z, r = BOSS_REACH_R, c = COURTS[0]) {
  const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz);
  return d <= r ? [x, z] : [c[0] + (dx / d) * r, c[1] + (dz / d) * r];
}
const hisCourt = (f) => COURTS[Math.max(0, Math.min(COURTS.length - 1, f.court | 0))];

/**
 * @param {number} day
 * @param {number} now
 * @param {number} wrathAt
 * @param {string} boss
 * @param {unknown} [md]
 * @param {unknown} [pt]
 * @param {number|null} [ti]
 */
export function newFight(day, now, wrathAt, boss, md = null, pt = null, ti = null) {
  const night = validGatePortents(pt) ? [...validGatePortents(pt)] : null;
  return {
    v: 1, day, boss, startedAt: now, wrathAt, phase: 1, shieldUntil: 0, hp: 0, max: 0,
    md: validGateMods(md) ?? null,
    pt: night,
    feeds: 0,
    pos: [0, 0], yaw: 0, move: null, atk: null, lastA: -1, runA: 0, freeAt: 0, nextAt: now + OPENING_MS, seq: 0,
    target: null, targetAt: 0,
    court: 0, xa: [], waitUntil: 0,
    rk: 0, cx: null, stunUntil: 0, cxSentAt: 0, cxSent: '',
    lg: null,
    vg: hasPortent(night, 'vanguard') ? newVanguard() : null,
    openAt: hasPortent(night, 'vanguard') ? null : now,
    ti: Number.isSafeInteger(ti) && ti >= 0 ? ti : null, tt: null,
    cp: hasPortent(night, 'captive') ? newCaptive() : null,
    queue: [], pending: null,
    /** @type {Record<string, {name: string, lv: number, share: number, dealt: number, clipped: number, bucket: number, bucketAt: number, rate: number, rateAt: number, stoodMs: number, joinedAt: number, seenAt?: number, retired?: boolean, cxd?: number, hits?: number, best?: number, falls?: number, down?: boolean, hd?: number, bq?: number|null, bqAt?: number, bqWho?: string[], healed?: number, hb?: number, hbAt?: number}>} */
    players: {},
    liveMs: 0,
    /** @type {Record<string, number>} */
    threat: {},
    /** @type {{at: number, top: string[], n: number, dm?: ReturnType<typeof damageChart>}|null} */
    fell: null,
    /** @type {{at: number}|null} */
    wrath: null,
    lastHpAt: 0, lastHpSent: -1, lastStateAt: now, lastTickAt: now,
  };
}

export const standsAt = (f) => (f.max > 0 ? f.hp / f.max : Number.isFinite(f.idle) ? f.idle : 1);
function shareOut(f, share) {
  const frac = standsAt(f);
  f.max = Math.max(0, f.max - share);
  f.hp = f.max * frac;
  if (!(f.max > 0)) f.idle = frac;
}

export function joinFight(f, sub, name, lv, now, admits, present = null) {
  const known = f.players[sub];
  if (known) { if (typeof name === 'string' && name) known.name = name.slice(0, 24); if (!f.fell && !f.wrath) { known.seenAt = now; restoreShare(f, known); } return true; }
  if (f.fell || f.wrath || !admits) return false;
  if (Object.keys(f.players).length >= GATE_FIGHTERS_MAX && !freeSeat(f, present)) return false;
  const level = clampLv(lv);
  const share = BOSS_TTK_S * dpsRef(level) * profileOf(f).hpX * (f.vg ? VG_SHARE_X : 1);
  const frac = standsAt(f);
  const fresh = frac >= 1;
  f.max += share;
  f.hp += share * frac;
  f.players[sub] = {
    name: String(name ?? '').slice(0, 24), lv: level, share, dealt: 0, clipped: 0,
    bucket: fresh ? BUCKET_DEPTH_X * dpsRef(level) : 0, bucketAt: now, rate: GATE_HIT_HZ_MAX, rateAt: now, stoodMs: 0, joinedAt: now,
    seenAt: now, retired: false,
    cxd: 0, hits: 0, best: 0, falls: 0, down: false,
  };
  return true;
}

export function retireShare(f, p) {
  if (p.retired) return;
  shareOut(f, p.share);
  p.retired = true;
}
export function restoreShare(f, p) {
  if (!p.retired) return;
  const frac = standsAt(f);
  f.max += p.share;
  f.hp += p.share * frac;
  p.retired = false;
}

/**
 * @param {ReturnType<typeof newFight>} f
 * @param {Set<string>|null} present
 */
export function freeSeat(f, present) {
  if (!present) return false;
  for (const [sub, p] of Object.entries(f.players)) {
    if (present.has(sub) || hasPart(p)) continue;
    if (!p.retired) shareOut(f, p.share);
    delete f.players[sub];
    delete f.threat[sub];
    if (f.target === sub) f.target = null;
    return true;
  }
  return false;
}

export function applyHit(f, sub, d, r, pose, now, seq = null, o = {}) {
  const p = f.players[sub];
  if (!p || f.fell || f.wrath || !Number.isFinite(d) || !(d > 0)) return 0;
  if (now >= f.wrathAt) return 0;
  if (!(f.max > 0)) return 0;
  const half = f.sd ? (o?.b === HALF.flame ? HALF.flame : HALF.blade) : null;
  const B = half === HALF.flame ? f.sd.fl : f, H = half === null ? null : half ? f.sd.fl : f.sd.bl;
  if (now < B.shieldUntil) return 0;
  if (H?.kn) return 0;
  if (!spendBlow(p, now, seq, 'b')) return 0;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return 0;
  if (!onFloor(pose.x, pose.z, f.xa, now, POSE_SLACK, planOf(f))) return 0;
  if (!inCourt(pose.x, pose.z, B.court, POSE_SLACK)) return 0;
  const P = half === HALF.flame ? flameProfileOf(f) : profileOf(f);
  const gap = dist(pose.x, pose.z, B.pos[0], B.pos[1]) - P.bossR;
  if (r === HIT_KINDS.Melee && gap > MELEE_REACH + POSE_SLACK) return 0;
  p.seenAt = now; restoreShare(f, p);
  const ref = dpsRef(p.lv);
  p.bucket = Math.min(BUCKET_DEPTH_X * ref, p.bucket + (Math.max(0, now - p.bucketAt) / 1000) * BUCKET_RATE_X * ref);
  p.bucketAt = now;
  const want = d * P.hitX * (!H && now < (f.stunUntil ?? 0) ? STUN_HIT_X : 1);
  const got = Math.max(0, Math.min(want, HIT_CAP_X * ref, p.bucket, f.hp, H ? H.h * f.max : Infinity));
  p.bucket -= got;
  p.clipped += want - got;
  p.dealt += got;
  if (got > 0) { B.threat[sub] = (B.threat[sub] ?? 0) + got; p.hits = (p.hits ?? 0) + 1; p.best = Math.max(p.best ?? 0, got); }
  f.hp -= got;
  if (H) { H.h -= got / f.max; if (H.h <= 1e-9) kneel(f, half, now); }
  if (f.hp <= 1e-6 && f.max > 0 && !f.sd) {
    settleAt(f, now);
    f.hp = 0;
    f.fell = { at: now, top: topDealers(f, 3), n: Object.keys(f.players).length, dm: damageChart(f) };
    f.move = null;
    f.atk = null;
    f.cx = null;
    if (f.lg) f.lg.ads = [];
  }
  return got;
}

export function settleAt(f, now) {
  const A = f.atk ? ATTACK_BY_ID[f.atk.a] : null;
  if (A === ATTACKS.charge && now >= f.atk.at) {
    const k = Math.min(1, (now - f.atk.at) / A.active), end = f.atk.tg[0];
    if (end) f.pos = keepInCourt(f.atk.x + (end[0] - f.atk.x) * k, f.atk.z + (end[1] - f.atk.z) * k, BOSS_REACH_R, hisCourt(f));
  } else if (A === ATTACKS.leap || A === ATTACKS.cross) { const p = leapAt(f.atk, now); if (p) f.pos = p; }
  else if (!A && f.move) stepWalk(f, now);
}

export const LEAP_AIR_MS = 650;
export const airOf = (A) => (A === ATTACKS.cross ? CROSS_AIR_MS : LEAP_AIR_MS);
export function leapAt(atk, now) {
  const e = atk?.tg?.[0], A = ATTACK_BY_ID[atk?.a];
  if ((A !== ATTACKS.leap && A !== ATTACKS.cross) || !e) return null;
  const air = airOf(A);
  if (!(now >= atk.at - air)) return null;
  const k = Math.min(1, (now - (atk.at - air)) / air);
  return [atk.x + (e[0] - atk.x) * k, atk.z + (e[1] - atk.z) * k];
}

export function topDealers(f, k) {
  return Object.values(f.players).filter((q) => q.dealt > 0)
    .sort((a, b) => b.dealt - a.dealt || a.joinedAt - b.joinedAt).slice(0, k).map((q) => q.name);
}

export const DAMAGE_CHART_MAX = 32;
/** @param {ReturnType<typeof newFight>} f */
export function damageChart(f) {
  return Object.values(f.players).filter((q) => q.dealt > 0 || q.stoodMs > 0)
    .sort((a, b) => b.dealt - a.dealt || a.joinedAt - b.joinedAt).slice(0, DAMAGE_CHART_MAX)
    .map((q) => ({ n: q.name, l: q.lv, d: Math.round(q.dealt), x: Math.min(Math.round(q.dealt), Math.round(q.cxd ?? 0)), h: q.hits ?? 0, b: Math.round(q.best ?? 0), f: q.falls ?? 0,
      ...(q.hd > 0 ? { a: Math.min(Math.round(q.dealt), Math.round(q.hd)) } : {}),
      ...(q.healed >= 1 ? { hl: Math.round(q.healed) } : {}) }));
}

export const HEAL_REF_BASE = 40;
export const HEAL_REF_LV = 12;
export const healRef = (lv) => HEAL_REF_BASE + HEAL_REF_LV * Math.max(1, lv | 0);
export const HEAL_REFILL_S = 3;
export const HEAL_DEPTH_X = 2;
/**
 * @param {any} f
 * @param {string} sub
 * @param {string} by
 * @param {number} n
 * @param {{x: number, z: number}|null} pose
 * @param {number} now
 */
export function applyHeal(f, sub, by, n, pose, now) {
  const p = f.players[sub], q = f.players[by];
  if (!p || !q || sub === by || f.fell || f.wrath || now >= f.wrathAt || !Number.isFinite(n) || !(n > 0)) return 0;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !onFloor(pose.x, pose.z, f.xa, now, POSE_SLACK, planOf(f))) return 0;
  const ref = healRef(p.lv), depth = HEAL_DEPTH_X * ref;
  p.hb = Math.min(depth, (Number.isFinite(p.hb) ? p.hb : depth) + (Math.max(0, now - (Number.isFinite(p.hbAt) ? p.hbAt : now)) / 1000) * (ref / HEAL_REFILL_S));
  p.hbAt = now;
  const got = Math.max(0, Math.min(n, p.hb));
  p.hb -= got;
  q.healed = (q.healed ?? 0) + got;
  return got;
}

export function earned(f, sub) {
  const p = f.players[sub];
  if (!p || !f.fell) return false;
  const fight = Math.max(1, Number.isFinite(f.liveMs) ? f.liveMs : f.fell.at - f.startedAt);
  return p.dealt >= RECEIPT_SHARE * p.share || p.stoodMs >= STOOD_SHARE * fight;
}
export const earnedBy = (f, sub) => (f.players[sub]?.dealt >= RECEIPT_SHARE * (f.players[sub]?.share ?? Infinity) ? 'dealt' : 'stood');
export const receiptPortents = (f) => portentBits((f?.pt ?? []).filter((id) => id !== 'captive' || f.cp?.f > 0));

export const windupOf = (atk, phase) => (phase >= 3 && atk.id !== ATTACKS.wrath.id && atk.id !== ATTACKS.reckon.id && atk.id !== ATTACKS.cross.id && atk.id !== ATTACKS.chains.id ? Math.round(atk.windup * PHASE3_WINDUP) : atk.windup);

export function pickTarget(f, bodies, rng) {
  const live = bodies.filter((b) => !b.dead && f.players[b.sub]);
  if (!live.length) return null;
  if (rng() < profileOf(f).threatPick) {
    let best = null, t = 0;
    for (const b of live) { const v = f.threat[b.sub] ?? 0; if (v > t) { t = v; best = b; } }
    if (best) return best;
  }
  return live[Math.floor(rng() * live.length) % live.length];
}

export const REPEAT_MAX = 2;
export const REPEAT_WALK_MS = 6000;
export function attacksFor(phase, gap, near, lastA = -1, P = BASE_PROFILE, run = 1, ctx = null) {
  const out = CHOSEN.filter((a) => P.atk[a.key].phase <= phase && gap <= a.range && (a.minGap <= 0 || gap >= a.minGap) && !(a === ATTACKS.slam && near < 1)
    && (!ctx?.kit || ctx.kit.includes(a.key))
    && !(a === ATTACKS.chains && gap + P.bossR >= CHAIN_HOLD_M)
    && (!/** @type {GateAttack} */ (a).cd || cooled(a, ctx)));
  const fresh = out.filter((a) => a.id !== lastA);
  return fresh.length ? fresh : run >= REPEAT_MAX ? [] : out;
}

const cooled = (a, ctx) => !!ctx && Number.isFinite(ctx.now) && ctx.now - (ctx.used?.[a.key] ?? ctx.woke ?? -Infinity) >= a.cd && (ctx.n ?? 0) >= (a.nMin ?? 1);

export function chooseAttack(can, rng) {
  const total = can.reduce((s, a) => s + a.w, 0);
  let x = rng() * total;
  for (const a of can) { x -= a.w; if (x < 0) return a; }
  return can[can.length - 1];
}

export function stepBrain(f, now, bodies, rng) {
  const out = [];
  const dt = Math.min(STEP_MAX_MS, Math.max(0, now - f.lastTickAt));
  f.lastTickAt = now;
  payTithe(f, now, rng, out);
  if (f.fell || f.wrath) return out;
  const P = profileOf(f);
  // A fight checkpointed by an older build lacks these fields, so they default here.
  f.queue ??= [];
  if (!Array.isArray(f.xa)) f.xa = [];
  f.court ??= nearestCourt(f.pos?.[0] ?? 0, f.pos?.[1] ?? 0);
  let living = false;
  for (const b of bodies) { const p = f.players[b.sub]; if (p && !b.dead) { p.stoodMs += dt; living = true; } }
  for (const b of bodies) { const p = f.players[b.sub]; if (!p) continue; if (b.dead && !p.down) p.falls = (p.falls ?? 0) + 1; p.down = !!b.dead; }
  if (living) f.liveMs = (f.liveMs ?? 0) + dt;
  for (const b of bodies) { const p = f.players[b.sub]; if (p) { p.seenAt = now; restoreShare(f, p); } }
  for (const p of Object.values(f.players)) if (!p.retired && now - (p.seenAt ?? p.joinedAt) > ABSENT_RETIRE_MS) retireShare(f, p);
  if (P.feed > 0) {
    let ns = null;
    for (const b of bodies) {
      const p = f.players[b.sub];
      if (!p || !b.dead || p.fed || !(f.max > 0) || !hasPart(p) || (f.feeds ?? 0) >= P.feedsMax) continue;
      p.fed = true;
      f.feeds = (f.feeds ?? 0) + 1;
      if (f.sd) sunderFed(f, P.feed);
      else f.hp = Math.min(f.max, f.hp + P.feed * f.max);
      (ns ??= []).push(p.name);
    }
    if (ns) {
      out.push({ k: 'fed', ns, h: Math.round(f.hp), m: Math.round(f.max), at: now });
      f.lastHpSent = Math.round(f.hp); f.lastHpAt = now;
    }
  }
  const keep = Math.pow(1 - P.threatDecay, dt / 1000);
  for (const k of Object.keys(f.threat)) { f.threat[k] *= keep; if (f.threat[k] < 0.5) delete f.threat[k]; }
  const wr = ATTACKS.wrath;
  if (f.atk?.a === wr.id) {
    if (now >= f.atk.at) { f.wrath = { at: f.atk.at }; f.atk = null; out.push({ k: 'wrath', at: f.wrath.at }); }
    else hpFrame(f, now, out);
    return out;
  }
  if (now >= f.wrathAt - wr.windup) {
    f.move = null;
    f.cx = null; f.stunUntil = 0;
    if (f.sd) { f.sd.fl.atk = null; f.sd.fl.move = null; f.sd.fl.queue = []; f.sd.fl.pending = null; }
    f.atk = { i: ++f.seq, a: wr.id, at: Math.max(f.wrathAt, now + 1000), x: f.pos[0], z: f.pos[1], yw: f.yaw, tg: [], until: 0 };
    f.atk.until = f.atk.at + wr.active;
    out.push({ k: 'atk', ...atkFrame(f.atk) });
    hostGone(f, now, out, HOST_GONE.crumbled);
    hpFrame(f, now, out);
    return out;
  }
  if (stepVanguard(f, now, bodies, rng, out, P)) return heldBeat(f, now, out);
  const here = bodies.filter((b) => !b.dead && f.players[b.sub] && inCourt(b.x, b.z, f.court, POSE_SLACK));
  if (f.max > 0 && f.phase < 3 && f.hp / f.max <= PHASE_AT[f.phase - 1] && !(f.phase === 2 && sunders(f))) {
    f.phase++;
    f.shieldUntil = now + CROSS_WARD_MAX_MS;
    f.move = null;
    f.cx = null; f.stunUntil = 0;
    out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
    const [first, ...rest] = turnOf(f);
    f.queue = rest.map((e) => ({ ...e }));
    hostGone(f, now, out, HOST_GONE.fled, (a) => a.k === HOST.tithe);
    hostGone(f, now, out, HOST_GONE.crumbled, notGaoler);
    f.pending = null;
    beginTurn(f, first, now, here, rng, out);
  }
  stepHost(f, now, here, rng, out, P);
  stepTithe(f, now, here, rng, out, P);
  stepCaptive(f, now, bodies, rng, out);
  if (f.sd) stepSunder(f, now, dt, bodies, here, rng, out);
  bodyBeat(f, now, here, bodies, rng, out, P);
  hpFrame(f, now, out);
  sdFrame(f, now, out);
  cxFrame(f, now, out);
  stateFrame(f, now, out);
  return out;
}

function bodyBeat(f, now, here, bodies, rng, out, P) {
  if (now < (f.stunUntil ?? 0)) return;
  if (f.atk) {
    settleAt(f, now);
    const A = ATTACK_BY_ID[f.atk.a];
    if (A === ATTACKS.cross && now >= f.atk.at && Number.isInteger(f.atk.to)) {
      f.court = f.atk.to;
    }
    if (P.legion && A === ATTACKS.cross && f.court === f.atk.to) raiseBearers(f, now, bodies, rng, out);
    if (A === ATTACKS.reckon && now >= f.atk.at && f.cx) f.cx = null;
    if (A === ATTACKS.chains && now >= f.atk.at && f.atk.held == null) f.atk.held = chainHeld(f, bodies);
    if (now < f.atk.until) return;
    const was = f.atk;
    f.runA = f.atk.a === f.lastA ? (f.runA ?? 0) + 1 : 1;
    f.lastA = f.atk.a;
    f.freeAt = now;
    f.atk = null;
    f.target = null;
    f.nextAt = now + BREATH_MS;
    if (ATTACK_BY_ID[was.a] === ATTACKS.reckon) f.rk = now + RECKON_EVERY_MS;
    if (ATTACK_BY_ID[was.a] === ATTACKS.sunder && !f.sd) sunder(f, now, bodies);
    if (ATTACK_BY_ID[was.a] === ATTACKS.rejoin && f.sd) whole(f, now, out);
    if (P.echo && ATTACK_BY_ID[was.a] === ATTACKS.meteor && !was.echo) f.queue.unshift({ a: 'meteor', echo: true, who: was.who ?? null, point: was.tg?.[0] ?? null });
    if (ATTACK_BY_ID[was.a] === ATTACKS.chains && was.held) f.queue.unshift({ a: 'slam' });
    if (ATTACK_BY_ID[was.a] === ATTACKS.unmake && !was.echo) f.queue.unshift({ a: 'unmake', turn: (2 * Math.PI) / ATTACKS.unmake.n, echo: true });
    if (f.queue.length) { const next = f.queue.shift(); f.nextAt = now + TURN_BREATH_MS; f.pending = next; if (next.wait) f.waitUntil = now + CROSS_WAIT_MAX_MS; }
  }
  if (P.legion && f.pending?.wait && now >= f.nextAt) {
    if (f.pending.wait !== 'bearers') {
      const none = !here.length && now < (f.waitUntil ?? 0);
      if (none) return;
      f.pending = { wait: 'bearers' };
      f.waitUntil = now + BEARER_WARD_MAX_MS;
      f.shieldUntil = f.waitUntil;
      out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
    }
    if (bearersStand(f) && now < f.waitUntil) return;
    hostGone(f, now, out, HOST_GONE.crumbled, (a) => a.k === HOST.bearer);
    f.shieldUntil = P.shieldMs + now;
    out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
    f.pending = f.queue.length ? f.queue.shift() : null;
    f.nextAt = now + TURN_BREATH_MS;
  }
  if (f.pending?.wait && now >= f.nextAt) {
    if (!here.length && now < (f.waitUntil ?? 0)) return;
    f.shieldUntil = now + P.shieldMs;
    out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
    f.pending = f.queue.length ? f.queue.shift() : null;
    f.nextAt = now + TURN_BREATH_MS;
  }
  if (f.pending && !f.pending.wait && now >= f.nextAt) {
    const next = f.pending;
    f.pending = null;
    beginTurn(f, next, now, here, rng, out);
    return;
  }
  if (f.phase >= 3 && !f.pending && !f.queue.length && !f.atk) {
    if (!f.rk && f.court === finalCourt(f)) f.rk = now + RECKON_FIRST_MS;
    if (f.rk > 0 && now >= f.rk && now >= f.nextAt) {
      f.rk = -2;
      f.move = null;
      f.queue = [{ a: 'reckon' }];
      beginTurn(f, { a: 'leap', centre: true }, now, here, rng, out);
      return;
    }
  }
  if (now >= f.nextAt && !f.pending && !f.sd?.rj) {
    let target = f.target ? here.find((b) => b.sub === f.target) ?? null : null;
    if (!target || now - f.targetAt >= TARGET_HOLD_MS) {
      target = pickTarget(f, here, rng);
      f.target = target?.sub ?? null;
      f.targetAt = now;
    }
    if (target) {
      const gap = dist(target.x, target.z, f.pos[0], f.pos[1]) - P.bossR;
      const near = here.filter((b) => dist(b.x, b.z, f.pos[0], f.pos[1]) <= P.atk.slam.r).length;
      if (now - (f.freeAt ?? 0) >= REPEAT_WALK_MS) f.runA = 0;
      const can = attacksFor(f.phase, gap, near, f.lastA, P, f.runA, { now, used: f.used, n: here.length, woke: Number.isFinite(openedAt(f)) ? openedAt(f) + OPENING_MS : -Infinity, kit: kitOf(f) });
      if (can.length) { f.move = null; begin(f, chooseAttack(can, rng), now, target, here, rng, out); }
      else walkToward(f, target, now, out);
    } else if (f.move) {
      stepWalk(f, now);
      f.move = null;
      out.push({ k: 'mv', x: r2(f.pos[0]), z: r2(f.pos[1]), tx: r2(f.pos[0]), tz: r2(f.pos[1]), v: 0, at: now });
    }
  }
  stepWalk(f, now);
}

function stepWalk(f, now) {
  const m = f.move;
  if (!m) return;
  const len = dist(m.x, m.z, m.tx, m.tz);
  if (len < 1e-6) { f.pos = [m.tx, m.tz]; return; }
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  f.pos = keepInCourt(m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along, BOSS_REACH_R, hisCourt(f));
}

function walkToward(f, target, now, out) {
  stepWalk(f, now);
  const dx = target.x - f.pos[0], dz = target.z - f.pos[1], d = Math.hypot(dx, dz);
  const stop = Math.max(0, d - (profileOf(f).bossR + 1));
  const [tx, tz] = keepInCourt(f.pos[0] + (d > 0 ? (dx / d) * stop : 0), f.pos[1] + (d > 0 ? (dz / d) * stop : 0), BOSS_REACH_R, hisCourt(f));
  const m = f.move;
  if (m && dist(m.tx, m.tz, tx, tz) < MOVE_RESAY_M && now - m.at < MOVE_RESAY_MS) return;
  f.move = { x: f.pos[0], z: f.pos[1], tx, tz, v: BOSS_SPEED, at: now };
  if (d > 0) f.yaw = Math.atan2(dx, dz);
  out.push({ k: 'mv', x: r2(f.move.x), z: r2(f.move.z), tx: r2(tx), tz: r2(tz), v: BOSS_SPEED, at: now });
}

export const wrapYaw = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };

function beginTurn(f, entry, now, bodies, rng, out) {
  const atk = ATTACKS[entry.a];
  if (!atk) return;
  if (entry.turn) f.yaw = wrapYaw(f.yaw + entry.turn);
  const who = entry.who ? bodies.find((b) => b.sub === entry.who && !b.dead && f.players[b.sub]) ?? null : null;
  if (atk === ATTACKS.cross && Number.isInteger(entry.court) && COURTS[entry.court]) {
    f.xa = [...(Array.isArray(f.xa) ? f.xa : [])];
    if (Number.isInteger(entry.walk)) { if (!Number.isFinite(f.xa[entry.walk])) f.xa[entry.walk] = now; }
    else for (let k = 0; k < entry.court; k++) if (!Number.isFinite(f.xa[k])) f.xa[k] = now;
    begin(f, atk, now, null, bodies, rng, out, entry.at ?? COURTS[entry.court], false, entry.court);
    return;
  }
  begin(f, atk, now, who, bodies, rng, out, entry.centre ? hisCourt(f) : who ? null : entry.point ?? null, !!entry.echo);
}

function begin(f, atk, now, target, bodies, rng, out, point = null, echo = false, to = null) {
  const at = now + windupOf(atk, f.phase);
  const C = hisCourt(f);
  let tg = [];
  if (target) f.yaw = Math.atan2(target.x - f.pos[0], target.z - f.pos[1]);
  if (atk === ATTACKS.charge) {
    tg = [keepInCourt(f.pos[0] + Math.sin(f.yaw) * atk.len, f.pos[1] + Math.cos(f.yaw) * atk.len, BOSS_REACH_R, C)];
  } else if (atk === ATTACKS.cross) {
    tg = [[point[0], point[1]]];
    f.yaw = Math.atan2(point[0] - f.pos[0], point[1] - f.pos[1]);
  } else if (atk.aim === 'point') {
    const p = point ?? (target ? [target.x, target.z] : [f.pos[0], f.pos[1]]);
    const PC = point && atk === ATTACKS.meteor ? COURTS[nearestCourt(p[0], p[1])] : C;
    tg = [keepInCourt(p[0], p[1], atk === ATTACKS.leap ? BOSS_REACH_R : COURT_R, PC)];
    if (atk === ATTACKS.leap && (tg[0][0] !== f.pos[0] || tg[0][1] !== f.pos[1])) f.yaw = Math.atan2(tg[0][0] - f.pos[0], tg[0][1] - f.pos[1]);
  } else if (atk === ATTACKS.hellfire) {
    const live = bodies.filter((b) => !b.dead && f.players[b.sub]);
    for (let i = live.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); const t = live[i]; live[i] = live[j]; live[j] = t; }
    const first = live.slice(0, atk.max);
    tg = first.map((b) => keepInCourt(b.x, b.z, COURT_R, C));
    if (f.phase >= 3) tg = tg.concat(first.map((b) => keepInCourt(b.x + (rng() - 0.5) * 6, b.z + (rng() - 0.5) * 6, COURT_R, C)));
  }
  let marked = null;
  if (atk === ATTACKS.chains || atk === ATTACKS.torment) marked = target ? [target] : [];
  else if (atk === ATTACKS.brand) {
    const live = bodies.filter((b) => !b.dead && f.players[b.sub]);
    for (let i = live.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); const t = live[i]; live[i] = live[j]; live[j] = t; }
    marked = live.slice(0, brandCountFor(live.length));
  } else if (atk === ATTACKS.unmake) tg = [[C[0], C[1]]];
  if (marked) tg = marked.map((b) => [b.x, b.z]);
  const pk = marked && marked.length && marked.every((b) => typeof b.id === 'string' && b.id) ? marked.map((b) => b.id) : null;
  if (/** @type {GateAttack} */ (atk).cd && !echo) (f.used ??= {})[atk.key] = now;
  f.atk = { i: ++f.seq, a: atk.id, at, x: f.pos[0], z: f.pos[1], yw: f.yaw, tg, until: at + atk.active + atk.recover, ...(pk ? { pk } : {}), ...(target ? { who: target.sub } : {}), ...(echo ? { echo: true } : {}), ...(Number.isInteger(to) ? { to } : {}) };
  out.push({ k: 'atk', ...atkFrame(f.atk) });
  if (atk === ATTACKS.reckon) growCrystals(f, now, bodies, rng, out);
  if (atk === ATTACKS.reckon) captiveWard(f, now, out);
}

function growCrystals(f, now, bodies, rng, out) {
  const live = bodies.filter((b) => !b.dead && f.players[b.sub]);
  const n = crystalCountFor(live.length), m = crystalHpFor(live.map((b) => f.players[b.sub].lv), n);
  const [cx, cz] = hisCourt(f), spots = [];
  for (let tries = 0; spots.length < n && tries < n * 60; tries++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(RECKON_RING[0] ** 2 + rng() * (RECKON_RING[1] ** 2 - RECKON_RING[0] ** 2));
    const x = r2(cx + Math.sin(a) * r), z = r2(cz + Math.cos(a) * r);
    if (spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < CRYSTAL_GAP_M)) continue;
    spots.push([x, z]);
  }
  for (let k = spots.length; k < n; k++) { const a = (k / n) * Math.PI * 2; spots.push([r2(cx + Math.sin(a) * 14), r2(cz + Math.cos(a) * 14)]); }
  f.cx = { i: f.atk.i, m, c: spots.map(([x, z]) => ({ x, z, h: m })) };
  f.cxSent = cxHealthKey(f.cx); f.cxSentAt = now;
  out.push({ k: 'cx', i: f.cx.i, m, c: spots.map((q) => [q[0], q[1]]) });
}
const cxHealthKey = (cx) => cx.c.map((q) => Math.ceil(q.h)).join(',');
function cxFrame(f, now, out) {
  if (!f.cx || now - (f.cxSentAt ?? 0) < HP_SEND_MS) return;
  const key = cxHealthKey(f.cx);
  if (key === f.cxSent) return;
  f.cxSent = key; f.cxSentAt = now;
  out.push({ k: 'cxh', i: f.cx.i, h: f.cx.c.map((q) => Math.ceil(q.h)) });
}

export const RECKON_CLOSE_MS = 500;
export const reckonOpen = (f, now) => !!f.atk && f.atk.a === ATTACKS.reckon.id && now < f.atk.at - RECKON_CLOSE_MS;

export function applyCrystalHit(f, sub, c, d, r, pose, now, seq = null) {
  const out = [];
  const p = f.players[sub], X = f.cx, q = X && Number.isInteger(c) ? X.c[c] : null;
  if (!p || f.fell || f.wrath || !q || !(q.h > 0) || !Number.isFinite(d) || !(d > 0) || now >= f.wrathAt) return out;
  if (!reckonOpen(f, now)) return out;
  if (!spendBlow(p, now, seq, `x${c}`)) return out;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !onFloor(pose.x, pose.z, f.xa, now, POSE_SLACK, planOf(f))) return out;
  if (!inCourt(pose.x, pose.z, f.court, POSE_SLACK)) return out;
  if (r === HIT_KINDS.Melee && dist(pose.x, pose.z, q.x, q.z) - CRYSTAL_R > MELEE_REACH + POSE_SLACK) return out;
  const ref = dpsRef(p.lv);
  p.bucket = Math.min(BUCKET_DEPTH_X * ref, p.bucket + (Math.max(0, now - p.bucketAt) / 1000) * BUCKET_RATE_X * ref);
  p.bucketAt = now;
  const got = Math.max(0, Math.min(d, HIT_CAP_X * ref, p.bucket, q.h));
  p.bucket -= got;
  p.clipped += d - got;
  p.dealt += got;
  p.cxd = (p.cxd ?? 0) + got;
  q.h -= got;
  if (q.h > 1e-6) return out;
  q.h = 0;
  out.push({ k: 'cxb', i: X.i, c, n: p.name, at: now });
  if (X.c.every((o) => o.h <= 0)) {
    if (f.cp?.w === X.i) f.cp.w = 0;
    f.cx = null;
    f.atk = null; f.move = null; f.queue = []; f.pending = null; f.target = null;
    f.stunUntil = now + STUN_MS;
    f.nextAt = f.stunUntil;
    f.rk = f.stunUntil + RECKON_EVERY_MS;
    out.push({ k: 'stun', until: f.stunUntil, at: now });
  }
  return out;
}

export const HOST_KINDS = Object.freeze([
  Object.freeze({ id: 0, key: 'harrier', r: 0.5, h: 1.5, speed: 5 }),
  Object.freeze({ id: 1, key: 'sapper', r: 0.7, h: 2.3, speed: 1.6 }),
  Object.freeze({ id: 2, key: 'bearer', r: 0.6, h: 2.2, speed: 0 }),
  Object.freeze({ id: 3, key: 'brute', r: 0.8, h: 2.4, speed: 2.8 }),
  Object.freeze({ id: 4, key: 'caster', r: 0.6, h: 2.2, speed: 2.0 }),
  Object.freeze({ id: 5, key: 'markynaz', r: 0.9, h: 3.0, speed: 3.0 }),
  Object.freeze({ id: 6, key: 'tithe', r: 0.65, h: 1.95, speed: 6.8 }),
  Object.freeze({ id: 7, key: 'gaoler', r: 0.6, h: 2.2, speed: 0 }),
]);
export const HOST = Object.freeze({ harrier: 0, sapper: 1, bearer: 2, brute: 3, caster: 4, markynaz: 5, tithe: 6, gaoler: 7 });
export const HOST_BLOWS = Object.freeze([
  Object.freeze({ kind: 0, key: 'bite', name: 'Bite', windup: 900, active: 200, recover: 900, r: 2, pct: 0.12, base: 4, el: null }),
  null,
  Object.freeze({ kind: 2, key: 'pulse', name: 'Ward Pulse', windup: 1400, active: 200, recover: 0, r: 3.5, pct: 0.18, base: 6, el: 'aspect' }),
  Object.freeze({ kind: 3, key: 'smash', get name() { return t('gate.host.smash', 'Smash'); }, windup: 1300, active: 200, recover: 1100, r: 3, pct: 0.28, base: 9, el: null }),
  Object.freeze({ kind: 4, key: 'bolt', get name() { return t('gate.host.bolt', 'Bolt'); }, windup: 1600, active: 200, recover: 400, r: 3, pct: 0.22, base: 7, el: 'aspect' }),
  Object.freeze({ kind: 5, key: 'rend', get name() { return t('gate.host.rend', 'Rend'); }, windup: 1300, active: 200, recover: 1100, r: 4.5, pct: 0.38, base: 11, el: null }),
  null,
  Object.freeze({ kind: 7, key: 'pulse', get name() { return t('gate.host.pulse', 'Ward Pulse'); }, windup: 1400, active: 200, recover: 0, r: 3.5, pct: 0.18, base: 6, el: 'aspect' }),
]);
export function hostBlowUnder(k, P = BASE_PROFILE) {
  const B = HOST_BLOWS[k] ?? null;
  return B ? { ...B, el: B.el === 'aspect' ? P.el : B.el, pct: B.pct * P.dmgX, base: B.base * P.dmgX } : null;
}
export const HOST_HP_MIN = 20;
export const HARRIER_S = 3;
export const SAPPER_TEAM_S = 6;
export const BEARER_TEAM_S = 8;
export const harrierCountFor = (n) => Math.max(2, Math.min(5, 1 + Math.ceil(Math.max(0, n) / 3)));
export const sapperCountFor = (n) => Math.max(1, Math.min(4, 1 + Math.floor(Math.max(0, n) / 4)));
export const bearerCountFor = (n) => Math.max(2, Math.min(4, 2 + Math.floor(Math.max(0, n) / 6)));
export const HARRIERS_MAX = 6;
export const SAPPERS_MAX = 6;
export const VG_STANDING_MAX = 12;
export const HOST_STANDING_MAX = Math.max(HARRIERS_MAX, SAPPERS_MAX, bearerCountFor(Infinity), VG_STANDING_MAX);
export const harrierHpFor = (lvs) => Math.max(HOST_HP_MIN, Math.round(lvs.length ? (HARRIER_S * lvs.reduce((s, lv) => s + dpsRef(lv), 0)) / lvs.length : 0));
export const hostTeamHpFor = (teamS, lvs, k) => Math.max(HOST_HP_MIN, Math.round((teamS * lvs.reduce((s, lv) => s + dpsRef(lv), 0)) / Math.max(1, k)));
export const HARRY_FIRST_MS = 24_000;
export const HARRY_EVERY_MS = 28_000;
export const SAP_FIRST_MS = 10_000;
export const SAP_EVERY_MS = 32_000;
export const HOST_RETARGET_MS = 3000;
export const HARRIER_STOP_M = 1;
export const HARRIER_BITE_REACH = 1.8;
export const HOST_RIM_R = COURT_R - 2;
export const HOST_SPAWN_CLEAR = 5;
export const HOST_GAP_M = 2.5;
export const SAP_SPREAD = 1.2;
export const SAP_FROM_HIM = 12;
export const SAP_SPAWN_CLEAR = 8;
export const HOST_RISE_MS = Object.freeze([800, 2500, 1500, 1500, 1500, 2500, 800, 1500]);
export const SAP_REACH_SLACK = 0.6;
export const SAP_HEAL = 0.02;
export const SAP_FEEDS_MAX = 6;
export const BEARER_RING_R = 9;
export const BEARER_WARD_MAX_MS = 25_000;
export const BEARER_PULSE_MS = 6000;
export const BEARER_PULSE_FIRST_MS = 3000;
export const BEARER_PULSE_STAGGER_MS = 900;
export const BEARER_PULSE_NEAR = 6;
export const HOST_GONE = Object.freeze({ slain: 0, fed: 1, crumbled: 2, fled: 3 });

export const newHost = () => ({ n: 0, ads: [], harryAt: 0, sapAt: 0, fed: 0, wardCt: -1, hSent: '', hSentAt: 0 });
export function hostAt(a, now) {
  const m = a?.mv;
  if (!m || !(m.v > 0)) return [a.x, a.z];
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}
export const bearersStand = (f) => !!f.lg?.ads?.some((a) => a.k === HOST.bearer);

function walkHost(a, gx, gz, stop, now, C, moves) {
  const K = HOST_KINDS[a.k];
  const dx = gx - a.x, dz = gz - a.z, d = Math.hypot(dx, dz), go = Math.max(0, d - stop);
  const [tx, tz] = keepInCourt(a.x + (d > 0 ? (dx / d) * go : 0), a.z + (d > 0 ? (dz / d) * go : 0), COURT_R - K.r, C);
  const m = a.mv;
  if (m && Math.hypot(m.tx - tx, m.tz - tz) < MOVE_RESAY_M && now - m.at < MOVE_RESAY_MS) return;
  if (!m && Math.hypot(tx - a.x, tz - a.z) < 0.05) return;
  a.mv = { x: r2(a.x), z: r2(a.z), tx: r2(tx), tz: r2(tz), v: K.speed, at: now };
  a.x = a.mv.x; a.z = a.mv.z;
  moves.push([a.i, a.mv.x, a.mv.z, a.mv.tx, a.mv.tz, K.speed, now]);
}
function stopHost(a, now, moves) {
  if (!a.mv) return;
  a.mv = null;
  a.x = r2(a.x); a.z = r2(a.z);
  moves.push([a.i, a.x, a.z, a.x, a.z, 0, now]);
}
export const RIM_SWEEP = 72;
function rimSpots(C, n, live, rng, about = null, spread = Math.PI, ok = null) {
  /** @type {(a: number) => [number, number]} */
  const at = (a) => [r2(C[0] + Math.sin(a) * HOST_RIM_R), r2(C[1] + Math.cos(a) * HOST_RIM_R)];
  const spots = [];
  /** @param {[number, number]} p */
  const take = ([x, z]) => {
    if (live.some((b) => dist(b.x, b.z, x, z) < HOST_SPAWN_CLEAR) || spots.some((q) => dist(q[0], q[1], x, z) < HOST_GAP_M) || (ok && !ok(x, z))) return;
    spots.push([x, z]);
  };
  for (let tries = 0; spots.length < n && tries < n * 40; tries++) take(at(about === null ? rng() * 2 * Math.PI : about + (rng() * 2 - 1) * spread));
  const sweep = (a0, half) => { for (let k = 0; spots.length < n && k < RIM_SWEEP; k++) take(at(a0 + ((k + 0.5) / RIM_SWEEP - 0.5) * 2 * half)); };
  if (spots.length < n && about !== null && spread < Math.PI) sweep(about, spread);
  if (spots.length < n) sweep(about ?? 0, Math.PI);
  return spots;
}
function raiseHost(f, k, spots, m, now, out) {
  const H = f.lg, a = [];
  for (const [x, z] of spots) {
    const i = ++H.n;
    H.ads.push({ i, k, h: m, m, x, z, mv: null, atk: null, tg: null, tgAt: 0, up: now + HOST_RISE_MS[k], next: k === HOST.bearer || k === HOST.gaoler ? now + BEARER_PULSE_FIRST_MS + a.length * BEARER_PULSE_STAGGER_MS : now });
    a.push([i, x, z]);
  }
  if (!a.length) return;
  out.push({ k: 'ad', w: k, m, a, at: now });
  H.hSent = [H.hSent, ...a.map(([i]) => `${i}:${Math.ceil(m)}`)].filter(Boolean).join(','); H.hSentAt = now;
}
/**
 * @param {any} f
 * @param {number} now
 * @param {any[]} out
 * @param {number} w
 * @param {(a: any) => boolean} [which]
 */
function hostGone(f, now, out, w, which = (a) => !!a) {
  const H = f.lg;
  if (!H?.ads?.length) return;
  const is = [];
  H.ads = H.ads.filter((a) => (which(a) ? (is.push(a.i), false) : true));
  if (is.length) out.push({ k: 'adie', is, w, at: now });
}
function raiseBearers(f, now, bodies, rng, out) {
  const H = (f.lg ??= newHost());
  if (H.wardCt === f.court) return;
  H.wardCt = f.court;
  const fighters = bodies.filter((b) => f.players[b.sub]);
  const n = bearerCountFor(fighters.length), C = hisCourt(f), a0 = rng() * 2 * Math.PI, spots = [];
  for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 2 * Math.PI; spots.push([r2(C[0] + Math.sin(a) * BEARER_RING_R), r2(C[1] + Math.cos(a) * BEARER_RING_R)]); }
  raiseHost(f, HOST.bearer, spots, hostTeamHpFor(BEARER_TEAM_S, fighters.map((b) => f.players[b.sub].lv), n), now, out);
}
function harrierBeat(f, a, now, here, C, moves, blows) {
  if (a.atk) { if (now < a.atk.until) return; a.atk = null; }
  let mark = a.tg ? here.find((b) => b.sub === a.tg) ?? null : null;
  if (!mark || now - a.tgAt >= HOST_RETARGET_MS) {
    mark = null;
    for (const b of here) if (!mark || dist(b.x, b.z, f.pos[0], f.pos[1]) > dist(mark.x, mark.z, f.pos[0], f.pos[1])) mark = b;
    a.tg = mark?.sub ?? null; a.tgAt = now;
  }
  if (!mark) { stopHost(a, now, moves); return; }
  if (dist(a.x, a.z, mark.x, mark.z) <= HARRIER_BITE_REACH) {
    stopHost(a, now, moves);
    const B = HOST_BLOWS[HOST.harrier];
    a.atk = { at: now + B.windup, x: a.x, z: a.z, until: now + B.windup + B.active + B.recover };
    blows.push([a.i, a.atk.at, a.x, a.z]);
    return;
  }
  walkHost(a, mark.x, mark.z, HARRIER_STOP_M, now, C, moves);
}
function sapperBeat(f, a, now, C, moves, out, P) {
  const H = f.lg, reach = P.bossR + HOST_KINDS[HOST.sapper].r + SAP_REACH_SLACK;
  if (dist(a.x, a.z, f.pos[0], f.pos[1]) <= reach) {
    H.ads = H.ads.filter((o) => o !== a);
    if (H.fed < SAP_FEEDS_MAX && f.max > 0) {
      H.fed++;
      f.hp = Math.min(f.max, f.hp + SAP_HEAL * f.max);
      const h = Math.round(f.hp), m = Math.round(f.max);
      out.push({ k: 'adie', is: [a.i], w: HOST_GONE.fed, h, m, at: now });
      f.lastHpSent = h; f.lastHpAt = now;
    } else out.push({ k: 'adie', is: [a.i], w: HOST_GONE.crumbled, at: now });
    return;
  }
  walkHost(a, f.pos[0], f.pos[1], reach - 0.3, now, C, moves);
}
function bearerBeat(a, now, here, blows) {
  if (a.atk) { if (now < a.atk.until) return; a.atk = null; }
  if (now < a.next || !here.some((b) => dist(b.x, b.z, a.x, a.z) <= BEARER_PULSE_NEAR)) return;
  const B = HOST_BLOWS[HOST.bearer];
  a.atk = { at: now + B.windup, x: a.x, z: a.z, until: now + B.windup + B.active + B.recover };
  a.next = now + BEARER_PULSE_MS;
  blows.push([a.i, a.atk.at, a.x, a.z]);
}
const hostHealthKey = (H) => H.ads.map((a) => `${a.i}:${Math.ceil(a.h)}`).join(',');
function hostHpFrame(f, now, out) {
  const H = f.lg;
  if (!H || now - (H.hSentAt ?? 0) < HP_SEND_MS) return;
  const key = hostHealthKey(H);
  if (key === H.hSent) return;
  H.hSent = key; H.hSentAt = now;
  if (H.ads.length) out.push({ k: 'ah', h: H.ads.map((a) => [a.i, Math.ceil(a.h)]) });
}
function stepHost(f, now, here, rng, out, P) {
  if (!P.legion || f.fell || f.wrath) return;
  const H = (f.lg ??= newHost());
  const C = hisCourt(f);
  for (const a of H.ads) if (a.mv) { const [x, z] = hostAt(a, now); a.x = x; a.z = z; }
  const levels = () => here.map((b) => f.players[b.sub].lv);
  if (f.phase === 1 && f.court === 0) {
    if (!H.harryAt) H.harryAt = f.startedAt + HARRY_FIRST_MS;
    if (now >= H.harryAt && here.length) {
      const n = Math.min(harrierCountFor(here.length), HARRIERS_MAX - H.ads.filter((a) => a.k === HOST.harrier).length);
      const spots = n > 0 ? rimSpots(C, n, here, rng) : [];
      if (n <= 0 || spots.length) { H.harryAt = now + HARRY_EVERY_MS; if (spots.length) raiseHost(f, HOST.harrier, spots, harrierHpFor(levels()), now, out); }
    }
  }
  if (f.phase === 2 && f.court === 1 && !f.pending && !f.queue.length && now >= f.shieldUntil) {
    if (!H.sapAt) H.sapAt = now + SAP_FIRST_MS;
    else if (now >= H.sapAt && here.length) {
      const n = Math.min(sapperCountFor(here.length), SAPPERS_MAX - H.ads.filter((a) => a.k === HOST.sapper).length);
      const away = dist(f.pos[0], f.pos[1], C[0], C[1]) < 1 ? f.yaw + Math.PI : Math.atan2(C[0] - f.pos[0], C[1] - f.pos[1]);
      const clear = (x, z) => dist(x, z, f.pos[0], f.pos[1]) >= SAP_FROM_HIM && !here.some((b) => dist(b.x, b.z, x, z) < SAP_SPAWN_CLEAR);
      const spots = n > 0 ? rimSpots(C, n, here, rng, away, SAP_SPREAD, clear) : [];
      if (n <= 0 || spots.length) { H.sapAt = now + SAP_EVERY_MS; if (spots.length) raiseHost(f, HOST.sapper, spots, hostTeamHpFor(SAPPER_TEAM_S, levels(), spots.length), now, out); }
    }
  }
  const moves = [], blows = [];
  for (const a of [...H.ads]) {
    if (now < (a.up ?? 0)) continue;
    if (a.k === HOST.harrier) harrierBeat(f, a, now, here, C, moves, blows);
    else if (a.k === HOST.sapper) sapperBeat(f, a, now, C, moves, out, P);
    else if (a.k === HOST.bearer) bearerBeat(a, now, here, blows);
  }
  if (moves.length) out.push({ k: 'amv', m: moves });
  if (blows.length) out.push({ k: 'aatk', a: blows });
  hostHpFrame(f, now, out);
}

export const VG_OPEN_MS = 6000;
export const VG_WAVE_MAX_MS = 30_000;
export const VG_WAVE_LEFT = 0.25;
export const vanguardCountFor = (n) => Math.max(3, Math.min(10, 2 + Math.ceil(Math.max(0, n) / 2)));
export const VG_KIND_W = Object.freeze([1, 0, 0, 2.5, 1.5, 6]);
const vgWave = (kinds, s, lord = false) => Object.freeze({ kinds: Object.freeze(kinds), s, lord });
export const VG_STAGES = Object.freeze([
  Object.freeze({ floor: FLOOR.bridgehead, walk: WALKWAY.muster, waves: Object.freeze([vgWave([HOST.harrier], 7), vgWave([HOST.harrier, HOST.brute], 9), vgWave([HOST.brute, HOST.caster], 10)]) }),
  Object.freeze({ floor: FLOOR.muster, walk: WALKWAY.warden, waves: Object.freeze([vgWave([HOST.caster, HOST.harrier], 10), vgWave([HOST.brute, HOST.caster, HOST.harrier], 11), vgWave([HOST.harrier], 14, true)]) }),
]);
export const VG_TEAM_S = VG_STAGES.reduce((s, S) => s + S.waves.reduce((q, W) => q + W.s, 0), 0);
export const VG_SHARE_X = (BOSS_TTK_S - VG_TEAM_S) / BOSS_TTK_S;
export const VG_PATIENCE_MS = 240_000;
export const VG_PATIENCE_EVERY_MS = 15_000;
export const VG_CALL_MS = 15_000;
export const VG_CALL_N = 2;
export const VG_MELEE_REACH = 1.4;
export const VG_CASTER_KEEP = Object.freeze([10, 16]);
export const VG_CASTER_REACH = 22;
export const VG_CASTER_EVERY_MS = 5000;
export const VG_WORD = Object.freeze({ wave: 0, clear: 1, lord: 2, broken: 3, patience: 4, open: 5 });
export const newVanguard = () => ({ s: 0, w: 0, due: 0, rose: 0, last: 0, first: 0, pat: 0, said: false, lord: 0, call: 0, opened: false });
export const openedAt = (f) => (f?.vg && !f.vg.opened ? null : f?.openAt ?? f?.startedAt ?? null);
export const vanguardHolds = (f) => !!f?.vg && !f.vg.opened;

function vgMeleeBeat(a, now, on, C, moves, blows) {
  if (a.atk) { if (now < a.atk.until) return; a.atk = null; }
  let mark = null;
  for (const b of on) if (!mark || dist(b.x, b.z, a.x, a.z) < dist(mark.x, mark.z, a.x, a.z)) mark = b;
  if (!mark) { stopHost(a, now, moves); return; }
  const K = HOST_KINDS[a.k], B = HOST_BLOWS[a.k];
  if (dist(a.x, a.z, mark.x, mark.z) - K.r <= VG_MELEE_REACH) {
    stopHost(a, now, moves);
    a.atk = { at: now + B.windup, x: a.x, z: a.z, until: now + B.windup + B.active + B.recover };
    blows.push([a.i, a.atk.at, a.x, a.z]);
    return;
  }
  walkHost(a, mark.x, mark.z, K.r + 0.6, now, C, moves);
}
function vgCasterBeat(a, now, on, C, moves, blows) {
  if (a.atk) { if (now < a.atk.until) return; a.atk = null; }
  let mark = null;
  for (const b of on) if (!mark || dist(b.x, b.z, a.x, a.z) < dist(mark.x, mark.z, a.x, a.z)) mark = b;
  if (!mark) { stopHost(a, now, moves); return; }
  const d = dist(a.x, a.z, mark.x, mark.z), B = HOST_BLOWS[HOST.caster];
  if (now >= a.next && d <= VG_CASTER_REACH) {
    stopHost(a, now, moves);
    a.atk = { at: now + B.windup, x: r2(mark.x), z: r2(mark.z), until: now + B.windup + B.active + B.recover };
    a.next = now + VG_CASTER_EVERY_MS;
    blows.push([a.i, a.atk.at, a.atk.x, a.atk.z]);
    return;
  }
  if (d < VG_CASTER_KEEP[0] && d > 1e-6) walkHost(a, a.x + ((a.x - mark.x) / d) * 6, a.z + ((a.z - mark.z) / d) * 6, 0, now, C, moves);
  else if (d > VG_CASTER_KEEP[1]) walkHost(a, mark.x, mark.z, VG_CASTER_KEEP[1] - 2, now, C, moves);
  else stopHost(a, now, moves);
}
function vgRaise(f, W, C, on, now, rng, out) {
  const H = f.lg;
  const n = Math.min(vanguardCountFor(on.length), VG_STANDING_MAX - H.ads.length);
  const spots = n > 0 ? rimSpots(C, n, on, rng) : [];
  if (!spots.length) return 0;
  const kinds = spots.map((_, i) => (W.lord ? (i === 0 ? HOST.markynaz : HOST.harrier) : W.kinds[i % W.kinds.length]));
  const total = W.s * on.reduce((s, b) => s + dpsRef(f.players[b.sub].lv), 0), wsum = kinds.reduce((s, k) => s + VG_KIND_W[k], 0);
  for (const k of new Set(kinds)) {
    const mine = spots.filter((_, i) => kinds[i] === k);
    raiseHost(f, k, mine, Math.max(HOST_HP_MIN, Math.round((total * VG_KIND_W[k]) / Math.max(1e-9, wsum))), now, out);
    if (k === HOST.markynaz) { f.vg.lord = H.n; f.vg.call = now + VG_CALL_MS; }
  }
  for (const a of H.ads) if (a.k === HOST.caster && a.next === now) a.next = now + 1500;
  return spots.length;
}
function stepVanguard(f, now, bodies, rng, out, P) {
  const V = f.vg;
  if (!V || V.opened || f.fell || f.wrath) return false;
  const H = (f.lg ??= newHost());
  for (const a of H.ads) if (a.mv) { const [x, z] = hostAt(a, now); a.x = x; a.z = z; }
  if (f.atk && now >= f.atk.until) {
    const was = f.atk;
    f.atk = null; f.nextAt = now + BREATH_MS;
    if (P.echo && !was.echo && ATTACK_BY_ID[was.a] === ATTACKS.meteor) f.pending = { a: 'meteor', echo: true, who: was.who ?? null, point: was.tg?.[0] ?? null };
  }
  const living = bodies.filter((b) => !b.dead && f.players[b.sub]);
  if (V.s >= VG_STAGES.length) {
    if (!living.some((b) => inCourt(b.x, b.z, FLOOR.first, POSE_SLACK))) return true;
    V.opened = true;
    f.openAt = now; f.nextAt = now + OPENING_MS; f.lastStateAt = -Infinity;
    if (f.pending?.echo) f.pending = null;
    out.push({ k: 'vgw', e: VG_WORD.open, s: V.s, w: 0, at: now });
    return false;
  }
  const S = VG_STAGES[V.s], C = COURTS[S.floor];
  const on = living.filter((b) => inCourt(b.x, b.z, S.floor, POSE_SLACK));
  if (V.lord && !H.ads.some((a) => a.i === V.lord)) { V.lord = 0; hostGone(f, now, out, HOST_GONE.crumbled, (a) => a.k === HOST.harrier); }
  if (V.w < S.waves.length) {
    if (V.w === 0 && !V.due && on.length) V.due = now + VG_OPEN_MS;
    const due = V.w === 0 ? V.due > 0 && now >= V.due : H.ads.length <= Math.floor(V.last * VG_WAVE_LEFT) || now >= V.rose + VG_WAVE_MAX_MS;
    if (due && on.length) {
      const W = S.waves[V.w], n = vgRaise(f, W, C, on, now, rng, out);
      if (n > 0) {
        V.w++; V.rose = now; V.last = n;
        if (!V.first) { V.first = now; V.pat = now + VG_PATIENCE_MS; }
        out.push({ k: 'vgw', e: VG_WORD.wave, s: V.s, w: V.w, at: now });
        if (W.lord) out.push({ k: 'vgw', e: VG_WORD.lord, s: V.s, w: V.w, at: now });
      }
    }
  } else if (!H.ads.length) {
    f.xa = [...(Array.isArray(f.xa) ? f.xa : [])];
    if (!Number.isFinite(f.xa[S.walk])) f.xa[S.walk] = now;
    out.push({ k: 'vgw', e: V.s === VG_STAGES.length - 1 ? VG_WORD.broken : VG_WORD.clear, s: V.s, w: V.w, x: S.walk, at: f.xa[S.walk] });
    V.s++; V.w = 0; V.due = 0; V.last = 0; V.rose = 0;
    f.lastStateAt = -Infinity;
    return true;
  }
  if (V.lord && now >= V.call) {
    V.call = now + VG_CALL_MS;
    const lord = H.ads.find((a) => a.i === V.lord), room = VG_STANDING_MAX - H.ads.length;
    if (lord && room > 0 && on.length) {
      const spots = rimSpots(C, Math.min(VG_CALL_N, room), on, rng, Math.atan2(lord.x - C[0], lord.z - C[1]), Math.PI / 3);
      if (spots.length) raiseHost(f, HOST.harrier, spots, harrierHpFor(on.map((b) => f.players[b.sub].lv)), now, out);
    }
  }
  const out1 = V.first ? living.filter((b) => VG_STAGES.some((g) => inCourt(b.x, b.z, g.floor, POSE_SLACK))) : [];
  if (f.pending?.echo && !f.atk && now >= f.nextAt) {
    const e = f.pending, who = out1.find((b) => b.sub === e.who) ?? null, at = who ? [who.x, who.z] : e.point;
    f.pending = null;
    if (at) begin(f, ATTACKS.meteor, now, null, out1, rng, out, at, true);
  }
  if (V.first && now >= V.pat && !f.atk) {
    if (out1.length) {
      if (!V.said) { V.said = true; out.push({ k: 'vgw', e: VG_WORD.patience, s: V.s, w: V.w, at: now }); }
      const who = out1[Math.floor(rng() * out1.length) % out1.length];
      begin(f, ATTACKS.meteor, now, null, out1, rng, out, [who.x, who.z]);
      f.atk.who = who.sub;
    }
    V.pat = now + VG_PATIENCE_EVERY_MS;
  }
  const moves = [], blows = [];
  for (const a of [...H.ads]) {
    if (a.up > now) continue;
    if (a.k === HOST.harrier) harrierBeat(f, a, now, on, C, moves, blows);
    else if (a.k === HOST.caster) vgCasterBeat(a, now, on, C, moves, blows);
    else vgMeleeBeat(a, now, on, C, moves, blows);
  }
  if (moves.length) out.push({ k: 'amv', m: moves });
  if (blows.length) out.push({ k: 'aatk', a: blows });
  hostHpFrame(f, now, out);
  return true;
}

export const TITHE_LIFE_MS = 22_000;
export const TITHE_S = 10;
export const TITHE_FLEE_M = 8;
export const TITHE_CORNER_M = 2;
export const titheHpFor = (lvs) => Math.max(HOST_HP_MIN, Math.round(lvs.length ? (TITHE_S * lvs.reduce((s, lv) => s + dpsRef(lv), 0)) / lvs.length : 0));

function stepTithe(f, now, here, rng, out, P) {
  if (!Number.isSafeInteger(f.ti) || f.fell || f.wrath) return;
  const T = (f.tt ??= {});
  if (!T.at) {
    const woke = openedAt(f);
    if (!Number.isFinite(woke) || now < woke + OPENING_MS + f.ti || f.phase > 2 || !here.length || f.sd?.rj || f.atk?.a === ATTACKS.cross.id) return;
    const C = hisCourt(f), away = dist(f.pos[0], f.pos[1], C[0], C[1]) < 1 ? f.yaw + Math.PI : Math.atan2(C[0] - f.pos[0], C[1] - f.pos[1]);
    const spots = rimSpots(C, 1, here, rng, away, SAP_SPREAD);
    if (!spots.length) return;
    const H = (f.lg ??= newHost());
    raiseHost(f, HOST.tithe, spots, titheHpFor(here.map((b) => f.players[b.sub].lv)), now, out);
    T.at = now; T.i = H.n; T.ct = f.court | 0;
    return;
  }
  const a = f.lg?.ads.find((o) => o.k === HOST.tithe) ?? null;
  if (!a) return;
  const ct = Number.isInteger(T.ct) ? T.ct : f.court | 0, C = COURTS[ct];
  if (now >= T.at + TITHE_LIFE_MS || ct !== (f.court | 0)) { hostGone(f, now, out, HOST_GONE.fled, (o) => o === a); return; }
  if (a.mv) { const [x, z] = hostAt(a, now); a.x = x; a.z = z; }
  if (now < (a.up ?? 0)) return;
  const moves = [];
  titheBeat(a, now, here, C, moves);
  if (moves.length) out.push({ k: 'amv', m: moves });
  if (!P.legion) hostHpFrame(f, now, out);
}
function payTithe(f, now, rng, out) {
  const T = f.tt;
  if (!T?.by || T.paid || typeof rng !== 'function') return;
  T.paid = true; T.c = {};
  for (const sub of T.by) { const c = Math.floor(rng() * 0x100000000) >>> 0; T.c[sub] = c; out.push({ k: 'tithe', to: sub, c, at: now }); }
}
function titheBeat(a, now, here, C, moves) {
  let near = null;
  for (const b of here) if (!near || dist(b.x, b.z, a.x, a.z) < dist(near.x, near.z, a.x, a.z)) near = b;
  if (!near) { stopHost(a, now, moves); return; }
  const d = dist(a.x, a.z, near.x, near.z) || 1, ux = (a.x - near.x) / d, uz = (a.z - near.z) / d;
  let [gx, gz] = keepInCourt(a.x + ux * TITHE_FLEE_M, a.z + uz * TITHE_FLEE_M, HOST_RIM_R, C);
  if (dist(gx, gz, a.x, a.z) < TITHE_CORNER_M) {
    const left = keepInCourt(a.x - uz * TITHE_FLEE_M, a.z + ux * TITHE_FLEE_M, HOST_RIM_R, C);
    const right = keepInCourt(a.x + uz * TITHE_FLEE_M, a.z - ux * TITHE_FLEE_M, HOST_RIM_R, C);
    [gx, gz] = dist(left[0], left[1], near.x, near.z) >= dist(right[0], right[1], near.x, near.z) ? left : right;
  }
  walkHost(a, gx, gz, 0, now, C, moves);
}

export const CAPTIVE_RING_R = 7;
export const newCaptive = () => ({ at: 0, n: 0, f: 0, w: 0, s: 0 });
export const wardTakes = (cp, atk) => !!cp && !!atk && cp.w > 0 && atk.i === cp.w && atk.a === ATTACKS.reckon.id;
export const captiveSpent = (cp, atk, now) => !!cp && (cp.s > 0 || (wardTakes(cp, atk) && now >= atk.at));
const notGaoler = (a) => a.k !== HOST.gaoler;

function stepCaptive(f, now, bodies, rng, out) {
  const K = f.cp;
  if (!K || f.fell || f.wrath) return;
  if (!K.at) {
    const woke = openedAt(f);
    if (!Number.isFinite(woke) || now < woke + OPENING_MS) return;
    f.xa = [...(Array.isArray(f.xa) ? f.xa : [])];
    if (!Number.isFinite(f.xa[WALKWAY.pen])) f.xa[WALKWAY.pen] = now;
    K.at = now;
    f.lastStateAt = -Infinity;
    return;
  }
  const living = bodies.filter((b) => !b.dead && f.players[b.sub]);
  if (!K.n) {
    if (!living.some((b) => inCourt(b.x, b.z, FLOOR.pen, POSE_SLACK))) return;
    const n = bearerCountFor(living.length), C = COURTS[FLOOR.pen], a0 = rng() * 2 * Math.PI, spots = [];
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 2 * Math.PI; spots.push([r2(C[0] + Math.sin(a) * CAPTIVE_RING_R), r2(C[1] + Math.cos(a) * CAPTIVE_RING_R)]); }
    f.lg ??= newHost();
    raiseHost(f, HOST.gaoler, spots, hostTeamHpFor(BEARER_TEAM_S, living.map((b) => f.players[b.sub].lv), n), now, out);
    K.n = n;
    f.lastStateAt = -Infinity;
    return;
  }
  if (!K.f) {
    const gaolers = f.lg?.ads.filter((a) => a.k === HOST.gaoler) ?? [];
    if (gaolers.length) {
      for (const a of gaolers) if (a.mv) { const [x, z] = hostAt(a, now); a.x = x; a.z = z; }
      const near = living.filter((b) => inCourt(b.x, b.z, FLOOR.pen, POSE_SLACK)), blows = [];
      for (const a of gaolers) if (now >= (a.up ?? 0)) bearerBeat(a, now, near, blows);
      if (blows.length) out.push({ k: 'aatk', a: blows });
      hostHpFrame(f, now, out);
      return;
    }
    K.f = now;
    out.push({ k: 'cpf', at: now });
    f.lastStateAt = -Infinity;
    if (reckonOpen(f, now)) captiveWard(f, now, out);
  }
  if (!K.s && wardTakes(K, f.atk) && now >= f.atk.at) { K.s = f.atk.at; f.lastStateAt = -Infinity; }
}
function captiveWard(f, now, out) {
  const K = f.cp;
  if (!K || !K.f || K.s || K.w || f.atk?.a !== ATTACKS.reckon.id) return;
  K.w = f.atk.i;
  out.push({ k: 'cpw', i: K.w, at: now });
}

const kitOf = (f) => (f.sd ? SUNDER_KITS[f.half === HALF.flame ? HALF.flame : HALF.blade] : null);
const FLAME_KEYS = Object.freeze(['pos', 'yaw', 'court', 'move', 'atk', 'lastA', 'runA', 'freeAt', 'nextAt', 'target', 'targetAt', 'queue', 'pending', 'waitUntil', 'shieldUntil', 'stunUntil', 'used', 'threat']);
const FLAME_WORDS = new Set(['atk', 'mv', 'ph']);

function flameView(f) {
  const V = Object.create(f, {
    seq: { get: () => f.seq, set: (v) => { f.seq = v; } },
    xa: { get: () => f.xa, set: (v) => { f.xa = v; } },
  });
  for (const k of FLAME_KEYS) V[k] = f.sd.fl[k];
  V.half = HALF.flame;
  return V;
}
function keepFlame(f, V) { for (const k of FLAME_KEYS) f.sd.fl[k] = V[k]; }

function sunder(f, now, bodies) {
  const two = bodies.filter((b) => !b.dead && f.players[b.sub]).length >= SUNDER_SPLIT_MIN;
  const m = Math.max(0, standsAt(f) - SUNDER_LAST) / 2, C = COURTS[FLOOR.second];
  const side = (k) => [C[0] + k * SUNDER_SIDE_M, C[1]];
  f.queue = [two ? { a: 'cross', court: FLOOR.second } : { a: 'cross', court: FLOOR.second, at: side(-1) }, { wait: 'arrive' }, { a: 'slam' }];
  const turn = [two ? { a: 'cross', court: FLOOR.third, walk: WALKWAY.rift } : { a: 'cross', court: FLOOR.second, at: side(1) }, { wait: 'arrive' }, { a: 'nova' }];
  f.sd = {
    two, m, at: now, rj: 0, hSent: '', hAt: 0,
    bl: { h: m, kn: 0, said: false, lone: null, mend: false },
    fl: { h: m, kn: 0, said: false, lone: null, mend: false, pos: [f.pos[0], f.pos[1]], yaw: f.yaw, court: f.court, move: null, atk: null, lastA: -1, runA: 0,
      freeAt: now, nextAt: now + TURN_BREATH_MS, target: null, targetAt: 0, queue: turn.slice(1), pending: turn[0], waitUntil: 0,
      shieldUntil: f.shieldUntil, stunUntil: 0, used: {}, threat: {} },
  };
  f.lastStateAt = -Infinity;
}

function whole(f, now, out) {
  f.sd = null;
  f.phase = 3;
  f.shieldUntil = now + CROSS_WARD_MAX_MS;
  out.push({ k: 'ph', n: f.phase, until: f.shieldUntil });
  f.queue = PHASE_TURN[3].slice(1).map((e) => ({ ...e }));
  f.lastStateAt = -Infinity;
}

function kneel(f, b, now) {
  const H = b ? f.sd.fl : f.sd.bl;
  H.h = 0; H.kn = now; H.said = false; H.lone = null; H.mend = false;
  if (b) { const V = flameView(f); settleAt(V, now); keepFlame(f, V); } else settleAt(f, now);
  const B = b ? f.sd.fl : f;
  if (B.atk?.a !== ATTACKS.wrath.id) B.atk = null;
  B.move = null; B.target = null; B.queue = []; B.pending = null;
  B.stunUntil = now + SUNDER_PAIR_MS;
}

function rise(f, b, now, out) {
  const S = f.sd, H = b ? S.fl : S.bl, B = b ? S.fl : f, O = b ? S.bl : S.fl;
  H.kn = 0; H.said = false;
  H.h = Math.min(SUNDER_RISE * S.m, Math.max(O.h, SUNDER_RISE_MIN * S.m));
  credit(f, H.h);
  B.stunUntil = 0;
  B.nextAt = now + BREATH_MS;
  out.push({ k: 'kr', b, h: Math.round(H.h * f.max), at: now });
}

function rejoin(f, now, out) {
  const S = f.sd, C = COURTS[FLOOR.first];
  S.rj = now;
  for (const H of [S.bl, S.fl]) { H.h = 0; H.kn = 0; H.said = false; H.lone = null; H.mend = false; }
  f.hp = f.max * SUNDER_LAST;
  if (!(f.max > 0)) f.idle = SUNDER_LAST;
  for (const B of [f, S.fl]) { B.stunUntil = 0; B.atk = null; B.move = null; B.target = null; B.shieldUntil = now + CROSS_WARD_MAX_MS; B.nextAt = now + TURN_BREATH_MS; }
  f.pending = { a: 'cross', court: FLOOR.first };
  f.queue = [{ a: 'rejoin' }];
  S.fl.pending = { a: 'cross', court: FLOOR.first, at: [C[0] + SUNDER_SIDE_M, C[1]] };
  S.fl.queue = [];
  out.push({ k: 'rj', at: now });
  f.lastStateAt = -Infinity;
}

function credit(f, add) {
  if (f.max > 0) f.hp += add * f.max;
  else f.idle = (Number.isFinite(f.idle) ? f.idle : 1) + add;
}

function sunderFed(f, feed) {
  const S = f.sd;
  if (S.rj) { f.hp = Math.min(f.max, f.hp + feed * f.max); return; }
  for (const H of [S.bl, S.fl]) {
    if (H.kn) continue;
    const add = Math.min(Math.max(0, S.m - H.h), feed / 2);
    H.h += add;
    credit(f, add);
  }
}

function stepSunder(f, now, dt, bodies, here, rng, out) {
  const S = f.sd;
  for (const b of [HALF.blade, HALF.flame]) {
    const H = b ? S.fl : S.bl;
    if (H.kn && !H.said) { H.said = true; out.push({ k: 'kn', b, at: H.kn }); }
  }
  if (!S.rj && S.bl.kn && S.fl.kn) rejoin(f, now, out);
  if (!S.rj) for (const b of [HALF.blade, HALF.flame]) if ((b ? S.fl : S.bl).kn && now >= (b ? S.fl : S.bl).kn + SUNDER_PAIR_MS) rise(f, b, now, out);
  const hereF = bodies.filter((b) => !b.dead && f.players[b.sub] && inCourt(b.x, b.z, S.fl.court, POSE_SLACK));
  for (const b of [HALF.blade, HALF.flame]) {
    const H = b ? S.fl : S.bl, was = H.mend;
    if (!S.two || S.rj || H.kn || (b ? hereF : here).length) { H.lone = null; H.mend = false; }
    else { H.lone ??= now; H.mend = now - H.lone >= SUNDER_LONE_MS; }
    if (H.mend !== was) f.lastStateAt = -Infinity;
    if (!H.mend) continue;
    const add = Math.min(Math.max(0, S.m - H.h), (SUNDER_MEND * S.m * dt) / 1000);
    H.h += add;
    credit(f, add);
  }
  const keep = Math.pow(1 - profileOf(f).threatDecay, dt / 1000);
  for (const k of Object.keys(S.fl.threat)) { S.fl.threat[k] *= keep; if (S.fl.threat[k] < 0.5) delete S.fl.threat[k]; }
  const V = flameView(f), k0 = out.length;
  bodyBeat(V, now, hereF, bodies, rng, out, profileOf(V));
  keepFlame(f, V);
  for (let k = k0; k < out.length; k++) if (FLAME_WORDS.has(out[k].k)) out[k].b = HALF.flame;
}

const sdHealth = (f) => [Math.ceil(f.sd.bl.h * f.max), Math.ceil(f.sd.fl.h * f.max)];
function sdFrame(f, now, out) {
  const S = f.sd;
  if (!S || now - (S.hAt ?? 0) < HP_SEND_MS) return;
  const h = sdHealth(f), m = Math.ceil(S.m * f.max), key = `${h.join(',')}/${m}`;
  if (key === S.hSent) return;
  S.hSent = key; S.hAt = now;
  out.push({ k: 'sdh', h, m });
}
function sunderState(f) {
  const S = f.sd, F = S.fl;
  return {
    two: S.two ? 1 : 0, m: Math.ceil(S.m * f.max), h: sdHealth(f), kn: [S.bl.kn || 0, F.kn || 0], lo: [S.bl.mend ? 1 : 0, F.mend ? 1 : 0], rj: S.rj || 0,
    fl: { x: r2(F.pos[0]), z: r2(F.pos[1]), yw: r2(F.yaw), mv: F.move ? { x: r2(F.move.x), z: r2(F.move.z), tx: r2(F.move.tx), tz: r2(F.move.tz), v: F.move.v, at: F.move.at } : null,
      atk: F.atk ? atkFrame(F.atk) : null, sh: F.shieldUntil, ct: F.court | 0, su: F.stunUntil > 0 ? F.stunUntil : 0 },
  };
}

export function spendBlow(p, now, seq = null, who = '') {
  if (seq != null && p.bq === seq && now - (p.bqAt ?? -Infinity) <= BLOW_GROUP_MS && Array.isArray(p.bqWho) && p.bqWho.length < BLOW_BODIES_MAX && !p.bqWho.includes(who)) {
    p.bqWho.push(who);
    return true;
  }
  p.rate = Math.min(GATE_HIT_HZ_MAX, p.rate + (Math.max(0, now - p.rateAt) / 1000) * GATE_HIT_HZ_MAX);
  p.rateAt = now;
  if (!(p.rate >= 1)) return false;
  p.rate -= 1;
  p.bq = seq; p.bqAt = now; p.bqWho = [who];
  return true;
}
export function spendPurse(p, d, left, now, bx = 1) {
  const ref = dpsRef(p.lv) * bx;
  p.bucket = Math.min(BUCKET_DEPTH_X * ref, p.bucket + (Math.max(0, now - p.bucketAt) / 1000) * BUCKET_RATE_X * ref);
  p.bucketAt = now;
  const got = Math.max(0, Math.min(d, HIT_CAP_X * ref, p.bucket, left));
  p.bucket -= got;
  p.clipped += d - got;
  p.dealt += got;
  return got;
}
export function applyHostHit(f, sub, i, d, r, pose, now, seq = null, rng = null) {
  const out = [];
  const p = f.players[sub], H = f.lg, a = H && Number.isSafeInteger(i) ? H.ads.find((o) => o.i === i) ?? null : null;
  if (!p || f.fell || f.wrath || !a || !(a.h > 0) || !Number.isFinite(d) || !(d > 0) || now >= f.wrathAt) return out;
  if (!spendBlow(p, now, seq, `a${i}`)) return out;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !onFloor(pose.x, pose.z, f.xa, now, POSE_SLACK, planOf(f))) return out;
  const [ax, az] = hostAt(a, now);
  if (!inCourt(pose.x, pose.z, nearestCourt(ax, az), POSE_SLACK)) return out;
  if (r === HIT_KINDS.Melee && dist(pose.x, pose.z, ax, az) - HOST_KINDS[a.k].r > MELEE_REACH + POSE_SLACK) return out;
  const got = spendPurse(p, d, a.h, now);
  p.hd = (p.hd ?? 0) + got;
  a.h -= got;
  if (a.k === HOST.tithe && got > 0 && !(a.by ??= []).includes(sub)) a.by.push(sub);
  if (a.h > 1e-6) return out;
  H.ads = H.ads.filter((o) => o !== a);
  out.push({ k: 'adie', is: [a.i], w: HOST_GONE.slain, n: p.name, at: now });
  if (a.k === HOST.tithe) { f.tt = { ...(f.tt ?? {}), by: [...a.by], caughtAt: now }; payTithe(f, now, rng, out); }
  return out;
}
export const hostStateOf = (H) => (H?.ads ?? []).map((a) => [a.i, a.k, Math.ceil(a.h), a.m,
  ...(a.mv ? [a.mv.x, a.mv.z, a.mv.tx, a.mv.tz, a.mv.v, a.mv.at] : [r2(a.x), r2(a.z), r2(a.x), r2(a.z), 0, 0]),
  ...(a.atk ? [a.atk.at, a.atk.x, a.atk.z] : [0, 0, 0])]);

const r2 = (v) => Math.round(v * 100) / 100;
export function atkFrame(a) {
  return { i: a.i, a: a.a, at: a.at, x: r2(a.x), z: r2(a.z), yw: r2(a.yw), tg: a.tg.map((p) => [r2(p[0]), r2(p[1])]), ...(Array.isArray(a.pk) ? { pk: [...a.pk] } : {}) };
}
export const brandCountFor = (n) => Math.max(1, Math.min(ATTACKS.brand.max, 1 + Math.floor(Math.max(0, n) / 3)));
function chainHeld(f, bodies) {
  const b = bodies.find((x) => x.sub === f.atk.who && !x.dead && f.players[x.sub]);
  return !!b && dist(b.x, b.z, f.pos[0], f.pos[1]) <= CHAIN_HOLD_M + POSE_SLACK;
}
function hpFrame(f, now, out) {
  const h = Math.round(f.hp);
  if (h !== f.lastHpSent && now - f.lastHpAt >= HP_SEND_MS) { f.lastHpSent = h; f.lastHpAt = now; out.push({ k: 'hp', h, m: Math.round(f.max) }); }
}
function heldBeat(f, now, out) { hpFrame(f, now, out); stateFrame(f, now, out); return out; }
function stateFrame(f, now, out) {
  if (now - f.lastStateAt < STATE_SEND_MS) return;
  f.lastStateAt = now;
  out.push(stateOf(f));
}
export const xaWire = (xa) => {
  const a = Array.isArray(xa) ? xa : [];
  const out = Array.from({ length: Math.min(a.length, WALKS.length) }, (_, i) => (Number.isFinite(a[i]) ? a[i] : null));
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
};
export function stateOf(f) {
  return {
    k: 'st', d: f.day, b: f.boss, ph: f.phase, h: Math.round(f.hp), m: Math.round(f.max), x: r2(f.pos[0]), z: r2(f.pos[1]), yw: r2(f.yaw),
    mv: f.move ? { x: r2(f.move.x), z: r2(f.move.z), tx: r2(f.move.tx), tz: r2(f.move.tz), v: f.move.v, at: f.move.at } : null,
    atk: f.atk ? atkFrame(f.atk) : null, sh: f.shieldUntil, wr: f.wrathAt, n: Object.keys(f.players).length,
    fell: f.fell ? { at: f.fell.at, top: f.fell.top, n: f.fell.n, ...(f.fell.dm ? { dm: f.fell.dm } : {}) } : null, wrath: f.wrath ? f.wrath.at : null,
    md: f.md ?? null,
    ...(f.pt ? { pt: f.pt } : {}),
    ct: f.court | 0, xa: xaWire(f.xa),
    cx: f.cx ? { i: f.cx.i, m: f.cx.m, c: f.cx.c.map((q) => [q.x, q.z, Math.ceil(q.h)]) } : null,
    su: f.stunUntil > 0 ? f.stunUntil : 0, rk: f.rk > 0 ? f.rk : 0,
    ...(f.lg ? { lg: hostStateOf(f.lg) } : {}),
    ...(Number.isSafeInteger(openedAt(f)) ? { op: openedAt(f) + OPENING_MS } : {}),
    ...(f.vg ? { vg: [f.vg.s, f.vg.w] } : {}),
    ...(f.sd ? { sd: sunderState(f) } : {}),
    ...(f.cp ? { cp: [f.cp.at, f.cp.n, f.cp.f, f.cp.w, f.cp.s] } : {}),
  };
}
