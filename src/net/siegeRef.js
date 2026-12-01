// @ts-check
// A relay leaf: it imports nothing, so its DFU damage tables and fortLaw numbers must stay equal to their sources.

export const SIEGE_ROOM = /^siege:(0|[1-9]\d{0,9}):(0|[1-9]\d{0,5})$/;
export const siegeRoomKey = (key, week) => `siege:${key}:${week}`;
export const isSiegeRoom = (k) => SIEGE_ROOM.test(String(k ?? ''));
export function siegeOfRoom(k) {
  const m = SIEGE_ROOM.exec(String(k ?? ''));
  return m ? { key: Number(m[1]), week: Number(m[2]) } : null;
}

export const SIEGE_VITALITY = Object.freeze({ base: 300, perLevel: 2, levelMax: 50 });
export const siegeVitality = (lv) => SIEGE_VITALITY.base + SIEGE_VITALITY.perLevel * Math.max(1, Math.min(SIEGE_VITALITY.levelMax, Math.trunc(Number(lv) || 1)));

export const SIEGE_UNITS_PER_M = 40;
export const SIEGE_REACH = Object.freeze({ melee: 2.5, shaft: 60, spell: 60, slack: 3 });
export const SIEGE_HIT = Object.freeze({ Melee: 0, Shaft: 1, Spell: 2 });
export const SIEGE_BLOWS_HZ = 4;
export const SIEGE_CASTS = Object.freeze({ max: 3, windowMs: 5000, damageMax: 60, healMax: 40 });
export const SIEGE_HARM = Object.freeze({ max: SIEGE_CASTS.max * SIEGE_CASTS.damageMax, windowMs: SIEGE_CASTS.windowMs });
export const SIEGE_SPEED = Object.freeze({ mps: 18, slackM: 0.5 });
export const SIEGE_WAVE_MS = Object.freeze({ palace: 20000, crown: 30000 });
export const SIEGE_PROTECT_MS = 3000;
export const SIEGE_FIGHTERS_MAX = 48;

export const SIEGE_WEAPONS = Object.freeze({
  Dagger: 113, Tanto: 114, Staff: 115, Shortsword: 116, Wakazashi: 117, Broadsword: 118, Saber: 119, Longsword: 120,
  Katana: 121, Claymore: 122, Dai_Katana: 123, Mace: 124, Flail: 125, Warhammer: 126, Battle_Axe: 127, War_Axe: 128,
  Short_Bow: 129, Long_Bow: 130, Crossbow: 563, Royal_Ballista: 564,
});
// Equal to MAX_DAMAGE by template in src/characters/weapons.js, bows included (Short Bow 17, Long Bow 19). The crossbow
// and the Royal Ballista are the Long Bow's 19 times their damage multipliers: CROSSBOW_SPAN.max 30 (x1.6,
// characters/crossbowIds.js) and BALLISTA_SPAN.max 27 (x1.4, characters/heavyGearIds.js).
export const SIEGE_WEAPON_MAX = Object.freeze({
  113: 6, 114: 8, 115: 8, 116: 8, 117: 10, 118: 12, 119: 12, 120: 16, 121: 16, 122: 18, 123: 21, 124: 12, 125: 14,
  126: 18, 127: 12, 128: 16, 129: 17, 130: 19, 563: 30, 564: 27,
});
// Equal to WEAPON_MATERIAL_MODIFIER in src/combat/formulas.js and ARENA_MATERIAL_MOD in arenaLaw.js.
export const SIEGE_MATERIAL_MOD = Object.freeze([-1, 0, 0, 1, 2, 3, 3, 4, 5, 6]);
// Equal to handToHandMaxDamage(100) in src/combat/formulas.js.
export const SIEGE_FIST_MAX = 21;
export const SIEGE_BONUS = Object.freeze({ strength: 10, swing: 4, proficiency: 11, racial: 10 });
export const SIEGE_BONUS_MAX = SIEGE_BONUS.strength + SIEGE_BONUS.swing + SIEGE_BONUS.proficiency + SIEGE_BONUS.racial;
export const SIEGE_CRIT_MAX = 2;

export function siegeBlowMax(w, m, wa = null) {
  if (w == null || w === -1) return (SIEGE_FIST_MAX + SIEGE_BONUS_MAX) * SIEGE_CRIT_MAX;
  const reach = armsTop(w, m);
  if (reach == null) return 0;
  return Math.max(0, (armsOk(wa) ? Math.min(reach, wa[0]) : reach) + SIEGE_BONUS_MAX) * SIEGE_CRIT_MAX;
}

export function armsTop(w, m) {
  const top = SIEGE_WEAPON_MAX[/** @type {any} */ (w)];
  if (!top) return null;
  return top + (Number.isInteger(m) && m >= 0 && m < SIEGE_MATERIAL_MOD.length ? SIEGE_MATERIAL_MOD[m] : 0);
}
// Equal to TOKEN_ARMS_TOP_MAX in identityToken.js and ARENA_ARMS_TOP_MAX in arenaLaw.js.
export const ARMS_TOP_MAX = 32;
export const armsOk = (wa) => Array.isArray(wa) && wa.length === 2 && Number.isInteger(wa[0]) && wa[0] >= 0 && wa[0] <= ARMS_TOP_MAX && (wa[1] === 0 || wa[1] === 1);
/**
 * @param {unknown} items
 * @param {(it: any) => boolean} lawful
 * @returns {[number, 0|1]}
 */
export function armsOf(items, lawful) {
  let reach = 0, bow = /** @type {0|1} */ (0);
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it !== 'object' || it.group !== 'Weapons') continue;
    const r = armsTop(it.templateIndex, it.material ?? 0);
    if (r == null || !lawful(it)) continue;
    reach = Math.max(reach, Math.max(0, Math.min(ARMS_TOP_MAX, r)));   // a Daedric crossbow's 36 past the token's top
    if (siegeIsBow(it.templateIndex)) bow = 1;
  }
  return [reach, bow];
}
// Every weapon that looses a shaft: the bows, the crossbow and the Royal Ballista (RNG-02).
export const siegeIsBow = (w) => w === SIEGE_WEAPONS.Short_Bow || w === SIEGE_WEAPONS.Long_Bow || w === SIEGE_WEAPONS.Crossbow || w === SIEGE_WEAPONS.Royal_Ballista;
// Equal to EQUIP_SLOTS RightHand (19) and LeftHand (21) in src/characters/paperdoll.js.
export const SIEGE_HAND_SLOTS = Object.freeze([19, 21]);
export function siegeHeld(look, w, m) {
  if (w === -1 || w == null) return { w: -1, m: 0 };
  const it = (look?.items ?? []).find((i) => i?.group === 'Weapons' && SIEGE_HAND_SLOTS.includes(i.equipSlot) && i.templateIndex === w && (i.material ?? 0) === m);
  return it ? { w, m } : null;
}

export const newFighter = (lv, now) => {
  const max = siegeVitality(lv);
  return { lv: Math.max(1, Math.min(SIEGE_VITALITY.levelMax, Math.trunc(Number(lv) || 1))), hp: max, max, down: false, upAt: 0, safeTo: 0, rate: SIEGE_BLOWS_HZ, rateAt: now, casts: [], heals: [], harm: [], dealt: 0, clipped: 0 };
};
const metres = (a, b) => Math.hypot((a.x - b.x) / SIEGE_UNITS_PER_M, (a.y - b.y) / SIEGE_UNITS_PER_M, (a.z - b.z) / SIEGE_UNITS_PER_M);
function spend(f, now) {
  f.rate = Math.min(SIEGE_BLOWS_HZ, f.rate + ((now - f.rateAt) / 1000) * SIEGE_BLOWS_HZ);
  f.rateAt = now;
  if (f.rate < 1) return false;
  f.rate -= 1;
  return true;
}
export function harmRoom(f, now) {
  f.harm = (f.harm ?? []).filter((h) => Array.isArray(h) && now - h[0] < SIEGE_HARM.windowMs);
  return Math.max(0, SIEGE_HARM.max - f.harm.reduce((n, h) => n + h[1], 0));
}
const spendHarm = (f, now, n) => { if (n > 0) f.harm.push([now, n]); };

/**
 * @param {any} by
 * @param {any} to
 * @param {{ from?: any, at?: any, held?: any, d?: number, r?: number, wa?: any }} o
 * @param {number} now
 */
export function refereeBlow(by, to, { from = null, at = null, held = null, d = 0, r = SIEGE_HIT.Melee, wa = null } = {}, now) {
  if (!by || !to || by === to) return { ok: false, dealt: 0, fell: false, why: 'no-fighter' };
  if (by.down || to.down) return { ok: false, dealt: 0, fell: false, why: 'down' };
  if (!spend(by, now)) return { ok: false, dealt: 0, fell: false, why: 'rate' };
  if (now < to.safeTo) return { ok: false, dealt: 0, fell: false, why: 'protected' };
  if (!held) return { ok: false, dealt: 0, fell: false, why: 'weapon' };
  if (!from || !at) return { ok: false, dealt: 0, fell: false, why: 'reach' };
  const shaft = r === SIEGE_HIT.Shaft;
  if (shaft !== siegeIsBow(held.w) || (shaft && armsOk(wa) && wa[1] !== 1)) return { ok: false, dealt: 0, fell: false, why: 'weapon' };
  const reach = (shaft ? SIEGE_REACH.shaft : SIEGE_REACH.melee) + SIEGE_REACH.slack;
  if (metres(from, at) > reach) return { ok: false, dealt: 0, fell: false, why: 'reach' };
  const want = Math.max(0, Math.trunc(Number(d) || 0));
  const got = Math.min(want, siegeBlowMax(held.w, held.m, wa), to.hp, harmRoom(by, now));
  spendHarm(by, now, got);
  by.clipped += want - got;
  by.dealt += got;
  to.hp -= got;
  const fell = to.hp <= 0;
  if (fell) to.down = true;
  return { ok: true, dealt: got, fell, why: null };
}

/**
 * @param {any} by
 * @param {any} to
 * @param {{ from?: any, at?: any, d?: number, heal?: boolean }} o
 * @param {number} now
 */
export function refereeCast(by, to, { from = null, at = null, d = 0, heal = false } = {}, now) {
  if (!by || !to) return { ok: false, dealt: 0, fell: false, why: 'no-fighter' };
  if (by.down || to.down) return { ok: false, dealt: 0, fell: false, why: 'down' };
  if (!from || !at || metres(from, at) > SIEGE_REACH.spell + SIEGE_REACH.slack) return { ok: false, dealt: 0, fell: false, why: 'reach' };
  const want = Math.max(0, Math.trunc(Number(d) || 0));
  if (heal) {
    by.heals = (by.heals ?? []).filter((t) => now - t < SIEGE_CASTS.windowMs);
    if (by.heals.length >= SIEGE_CASTS.max) return { ok: false, dealt: 0, fell: false, why: 'rate' };
    by.heals.push(now);
    const got = Math.min(want, SIEGE_CASTS.healMax, to.max - to.hp);
    to.hp += got;
    return { ok: true, dealt: -got, fell: false, why: null };
  }
  if (by === to) return { ok: false, dealt: 0, fell: false, why: 'no-fighter' };
  by.casts = by.casts.filter((t) => now - t < SIEGE_CASTS.windowMs);
  if (by.casts.length >= SIEGE_CASTS.max) return { ok: false, dealt: 0, fell: false, why: 'rate' };
  by.casts.push(now);
  if (now < to.safeTo) return { ok: false, dealt: 0, fell: false, why: 'protected' };
  const got = Math.min(want, SIEGE_CASTS.damageMax, to.hp, harmRoom(by, now));
  spendHarm(by, now, got);
  by.clipped += want - got;
  by.dealt += got;
  to.hp -= got;
  const fell = to.hp <= 0;
  if (fell) to.down = true;
  return { ok: true, dealt: got, fell, why: null };
}

export const SIEGE_STEP_WINDOW_MS = 1000;
export function refereeStep(last, next, dtMs, f = null) {
  const full = SIEGE_SPEED.mps * SIEGE_STEP_WINDOW_MS / 1000 + SIEGE_SPEED.slackM;
  if (!last) { if (f) f.stepM = full; return true; }
  const earned = SIEGE_SPEED.mps * Math.min(SIEGE_STEP_WINDOW_MS, Math.max(0, dtMs)) / 1000;
  const allowed = f ? Math.min(full, (Number.isFinite(f.stepM) ? f.stepM : full) + earned) : earned + SIEGE_SPEED.slackM;
  const rise = Math.max(0, (next.y - last.y) || 0);
  const len = Math.hypot((next.x - last.x) / SIEGE_UNITS_PER_M, (next.z - last.z) / SIEGE_UNITS_PER_M, rise / SIEGE_UNITS_PER_M);
  if (len > allowed) return false;
  if (f) f.stepM = allowed - len;
  return true;
}

export const siegeNextWave = (now, waveMs) => (Math.floor(now / waveMs) + 1) * waveMs;
export function siegeRise(f, now) {
  if (!f.down || now < f.upAt) return false;
  f.down = false; f.hp = f.max; f.safeTo = now + SIEGE_PROTECT_MS; f.casts = []; f.heals = [];
  return true;
}

export const SIEGE_BANNER = Object.freeze({ radiusM: 8, raiseS: 20, decayPerS: 1 });
export const SIEGE_THRONE = Object.freeze({ palace: Object.freeze({ banners: 2, holdS: 120 }), crown: Object.freeze({ banners: 3, holdS: 180 }), decayPerS: 1 });
export const SIEGE_LENGTH_MS = Object.freeze({ palace: 30 * 60_000, crown: 45 * 60_000, tourney: 20 * 60_000, revolt: 2 * 3600 * 1000 });
export const SIEGE_FORFEIT_MS = 10 * 60_000;
export const SIEGE_SPECTATORS_MAX = 60;
export const SIEGE_TICK_MS = 1000;
export const SIEGE_BANNER_NAMES = Object.freeze(['Gate', 'Market', 'Temple', 'Palace']);
export const siegeBannerCount = (tier) => (tier === 'crown' ? 4 : 3);
export const SIEGE_SIDES = Object.freeze(['attack', 'defend']);

export function fieldOf(sf, tier, kind = 'siege') {
  if (kind === 'royal') return royalFieldOf(sf);
  const n = siegeBannerCount(tier);
  if (!Array.isArray(sf) || sf.length !== n + 3) return null;
  if (!sf.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9))) return null;
  return { banners: sf.slice(0, n).map((p) => [p[0], p[1]]), throne: [sf[n][0], sf[n][1]], camps: { attack: [sf[n + 1][0], sf[n + 1][1]], defend: [sf[n + 2][0], sf[n + 2][1]] } };
}

export function newBattle({ kind, tier, startMs, field, endMs = 0, works = null }) {
  if (kind === 'royal') return newRoyal({ startMs, endMs, field });
  const length = kind === 'tourney' ? SIEGE_LENGTH_MS.tourney : kind === 'revolt' ? SIEGE_LENGTH_MS.revolt : (SIEGE_LENGTH_MS[tier] ?? SIEGE_LENGTH_MS.palace);
  const w = kind === 'siege' ? (works ?? worksOf(undefined, tier)) : null;
  const gate = w && w.gate >= 0 ? siegeGateVitality(w.gate) : 0;
  return {
    kind, tier, startMs, endMs: startMs + length, field,
    banners: kind === 'revolt' ? [] : field.banners.map(() => ({ side: kind === 'tourney' ? null : 'defend', raise: 0, by: null })),
    throne: 0, raised: false, attackSeen: false, defendSeen: false, at: startMs, result: null,
    reached: false,
    works: w, gate: gate ? { hp: gate, max: gate } : null, breached: false, ground: null,
    ram: gate && w.rams > 0 ? newRam(w) : null, ramsLeft: gate ? Math.max(0, w.rams - 1) : 0, ramAt: null,
    npcs: kind === 'revolt' ? revoltRising(field) : w ? siegeGuards(field, w.barracks) : [],
  };
}
const flat = (p, q) => Math.hypot((p.x - q[0]) / SIEGE_UNITS_PER_M, (p.z - q[1]) / SIEGE_UNITS_PER_M);
export const SIEGE_HEIGHT_M = 8;
// The field ground is the median height of the sided fighters, since the pass carries no height; null with none.
export function siegeGround(fighters) {
  const ys = [];
  for (const f of fighters) if (!f.down && f.pose && f.here && (f.side === 'attack' || f.side === 'defend') && Number.isFinite(f.pose.y)) ys.push(f.pose.y);
  if (!ys.length) return null;
  ys.sort((p, q) => p - q);
  const h = ys.length >> 1;
  return ys.length % 2 ? ys[h] : (ys[h - 1] + ys[h]) / 2;
}
export const siegeOffGround = (ground, p) => (ground == null || !Number.isFinite(ground) || !Number.isFinite(p?.y) ? 0 : Math.abs(p.y - ground) / SIEGE_UNITS_PER_M);
export function siegeGroundOf(b, sub) {
  if (!b) return null;
  if (b.kind === 'royal') return b.bout && (b.bout.a === sub || b.bout.b === sub) && Number.isFinite(b.bout.y) ? b.bout.y : null;
  return Number.isFinite(b.ground) ? b.ground : null;
}
export const siegeStepLevel = (ground, last, next) => {
  const off = siegeOffGround(ground, next);
  return off <= SIEGE_HEIGHT_M || !last || off < siegeOffGround(ground, last);
};
function presentAt(fighters, point, ground = null) {
  let attack = 0, defend = 0;
  for (const f of fighters) {
    if (f.down || !f.pose || !f.here) continue;
    if (flat(f.pose, point) > SIEGE_BANNER.radiusM) continue;
    if (ground != null && Math.abs(f.pose.y - ground) / SIEGE_UNITS_PER_M > SIEGE_HEIGHT_M) continue;
    if (f.side === 'attack') attack++; else if (f.side === 'defend') defend++;
  }
  return { attack, defend };
}

// Equal to GATEHOUSE, RAM, and WALLS_WAVE_STEP_MS and WALLS_WAVE_MIN_MS in fortLaw.js (sizeM aside).
export const SIEGE_GATEHOUSE = Object.freeze({ vitality: 20000, perTier: 0.5, blowShare: 0.1, sizeM: 3 });
export const SIEGE_RAM = Object.freeze({ vitality: 3000, damage: 500, everyMs: 10000, crew: 2, crewM: 3, siegewright: 0.5, sizeM: 2 });
export const SIEGE_WALLS = Object.freeze({ stepMs: 3000, minMs: 5000 });
export const SIEGE_WORK_TIER_MAX = 3;
export const SIEGE_RAMS_MAX = 999;
export const SIEGE_WORK_IDS = Object.freeze({ gate: 'gh', ram: 'rm' });

const tierOk = (t) => Number.isSafeInteger(t) && t >= 0 && t <= SIEGE_WORK_TIER_MAX;
export function worksOf(sx, tier, kind = 'siege') {
  if (kind !== 'siege') return sx == null ? { walls: 0, gate: -1, rams: 0, siegewright: 0, barracks: 0 } : null;
  if (sx == null) return { walls: 0, gate: tier === 'crown' ? 0 : -1, rams: 0, siegewright: 0, barracks: 0 };
  if (!Array.isArray(sx) || sx.length !== 5) return null;
  const [walls, gate, rams, sw, barracks] = sx;
  if (!tierOk(walls) || !(gate === -1 || tierOk(gate)) || !Number.isSafeInteger(rams) || rams < 0 || rams > SIEGE_RAMS_MAX || (sw !== 0 && sw !== 1) || !tierOk(barracks)) return null;
  if (tier === 'crown' && gate < 0) return null;
  if (gate < 0 && rams > 0) return null;
  return { walls, gate, rams, siegewright: sw, barracks };
}
export const siegeGateVitality = (t) => Math.round(SIEGE_GATEHOUSE.vitality * (1 + SIEGE_GATEHOUSE.perTier * Math.max(0, Math.min(SIEGE_WORK_TIER_MAX, Number(t) || 0))));
export const siegeRamVitality = (siegewright) => Math.round(SIEGE_RAM.vitality * (siegewright ? 1 + SIEGE_RAM.siegewright : 1));
function newRam(works) {
  const max = siegeRamVitality(works?.siegewright);
  return { hp: max, max, charge: 0 };
}
export function siegeWaveMs(b, side) {
  const base = SIEGE_WAVE_MS[b?.tier] ?? SIEGE_WAVE_MS.palace;
  if (side !== 'defend') return base;
  return Math.max(SIEGE_WALLS.minMs, base - SIEGE_WALLS.stepMs * Math.max(0, Math.min(SIEGE_WORK_TIER_MAX, Number(b?.works?.walls) || 0)));
}
export const siegeThroneBarred = (b) => !!b?.gate && !b.breached;
/**
 * @param {any} by
 * @param {any} work
 * @param {{ point?: any, size?: number, from?: any, ground?: number|null, held?: any, d?: number, r?: number, share?: number, wa?: any }} o
 * @param {number} now
 */
export function refereeWorkBlow(by, work, { point = null, size = 0, from = null, ground = null, held = null, d = 0, r = SIEGE_HIT.Melee, share = 1, wa = null } = {}, now) {
  if (!by || !work || !point) return { ok: false, dealt: 0, broke: false, why: 'no-work' };
  if (by.down || work.hp <= 0) return { ok: false, dealt: 0, broke: false, why: 'down' };
  if (!spend(by, now)) return { ok: false, dealt: 0, broke: false, why: 'rate' };
  if (!held || r !== SIEGE_HIT.Melee || siegeIsBow(held.w)) return { ok: false, dealt: 0, broke: false, why: 'weapon' };
  if (!from || flat(from, point) > SIEGE_REACH.melee + SIEGE_REACH.slack + size) return { ok: false, dealt: 0, broke: false, why: 'reach' };
  if (ground != null && Math.abs(from.y - ground) / SIEGE_UNITS_PER_M > SIEGE_HEIGHT_M) return { ok: false, dealt: 0, broke: false, why: 'reach' };
  const want = Math.max(0, Math.trunc(Number(d) || 0));
  const got = Math.min(want, siegeBlowMax(held.w, held.m, wa));
  if (got <= 0) return { ok: false, dealt: 0, broke: false, why: 'nothing' };
  by.clipped += want - got;
  by.dealt += got;
  const dealt = Math.min(work.hp, Math.max(1, Math.round(got * share)));
  work.hp -= dealt;
  return { ok: true, dealt, broke: work.hp <= 0, why: null };
}
function crewAt(fighters, point, ground) {
  let n = 0;
  for (const f of fighters) {
    if (f.down || !f.pose || !f.here || f.side !== 'attack') continue;
    if (flat(f.pose, point) > SIEGE_RAM.crewM) continue;
    if (ground != null && Math.abs(f.pose.y - ground) / SIEGE_UNITS_PER_M > SIEGE_HEIGHT_M) continue;
    n++;
  }
  return n;
}
function worksStep(b, fighters, nowMs, dt, ground, out) {
  if (!b.gate || b.breached) return;
  if (!b.ram && b.ramsLeft > 0 && b.ramAt != null && nowMs >= b.ramAt) {
    b.ram = newRam(b.works); b.ramsLeft--; b.ramAt = null;
    out.push({ k: 'ram' });
  }
  if (!b.ram) return;
  const every = SIEGE_RAM.everyMs / 1000;
  if (crewAt(fighters, b.field.throne, ground) >= SIEGE_RAM.crew) {
    b.ram.charge += dt;
    while (b.ram.charge >= every && !b.breached) {
      b.ram.charge -= every;
      b.gate.hp = Math.max(0, b.gate.hp - SIEGE_RAM.damage);
      out.push({ k: 'gate', hp: b.gate.hp });
      if (b.gate.hp <= 0) { b.breached = true; out.push({ k: 'breach' }); }
    }
  } else b.ram.charge = Math.max(0, b.ram.charge - dt);
}
export function siegeRamDown(b, nowMs) {
  b.ram = null;
  b.ramAt = b.ramsLeft > 0 ? siegeNextWave(nowMs, siegeWaveMs(b, 'attack')) : null;
}
export function siegeBreach(b) {
  if (b.gate) b.gate.hp = 0;
  b.breached = true;
}

export const SIEGE_NPC = Object.freeze({
  guard: Object.freeze({ code: 1, side: 'defend', lv: 30, speed: 5, strikeM: 2, landM: 3.5, windupMs: 1000, everyMs: 2000, damage: 20, aggroM: 12, leashM: 24 }),
  rebel: Object.freeze({ code: 2, side: 'attack', lv: 20, speed: 4.5, strikeM: 2, landM: 3.5, windupMs: 1000, everyMs: 2000, damage: 14, aggroM: 16, leashM: 30 }),
  captain: Object.freeze({ code: 3, side: 'attack', lv: 50, speed: 4, strikeM: 2, landM: 3.5, windupMs: 1000, everyMs: 2000, damage: 28, aggroM: 16, leashM: 30 }),
});
export const SIEGE_NPC_KINDS = Object.freeze(['', 'guard', 'rebel', 'captain']);
// Equal to barracksGuards by tier in fortLaw.js.
export const SIEGE_BARRACKS_GUARDS = Object.freeze([0, 2, 4, 6]);
export const SIEGE_REVOLT = Object.freeze({ captainRenown: 50, rebels: 12, windowMs: 2 * 3600 * 1000, ringM: 4 });
export const SIEGE_NPC_MAX = 1 + SIEGE_REVOLT.rebels;
export const isSiegeNpcId = (id) => typeof id === 'string' && /^n(?:0|[1-9]\d?)$/.test(id) && Number(id.slice(1)) < SIEGE_NPC_MAX;
export const SIEGE_NPC_RETARGET_MS = 3000;
export const SIEGE_NPC_STOP_M = 1.5;

const metresFlat = (ax, az, bx, bz) => Math.hypot((ax - bx) / SIEGE_UNITS_PER_M, (az - bz) / SIEGE_UNITS_PER_M);
function newNpc(i, kind, post) {
  const K = SIEGE_NPC[kind], max = siegeVitality(K.lv);
  return { id: `n${i}`, kind, post: [post[0], post[1]], x: post[0], z: post[1], tx: post[0], tz: post[1], at: 0, lv: K.lv, hp: max, max,
    down: false, upAt: 0, safeTo: 0, atk: null, next: 0, tg: null, tgAt: 0 };
}
export function siegeGuards(field, barracks) {
  const n = SIEGE_BARRACKS_GUARDS[Math.max(0, Math.min(SIEGE_WORK_TIER_MAX, Math.trunc(Number(barracks) || 0)))];
  const posts = [field.throne, ...[...field.banners].reverse()];
  const out = [];
  for (let i = 0; i < n; i++) out.push(newNpc(i, 'guard', posts[i % posts.length]));
  return out;
}
export function revoltRising(field) {
  const [cx, cz] = field.throne, r = SIEGE_REVOLT.ringM * SIEGE_UNITS_PER_M;
  const out = [newNpc(0, 'captain', [cx, cz])];
  for (let i = 0; i < SIEGE_REVOLT.rebels; i++) {
    const a = (i / SIEGE_REVOLT.rebels) * 2 * Math.PI;
    out.push(newNpc(i + 1, 'rebel', [Math.round(cx + Math.sin(a) * r), Math.round(cz + Math.cos(a) * r)]));
  }
  return out;
}
export function siegeNpcAt(n, now) {
  const len = Math.hypot(n.tx - n.x, n.tz - n.z);
  if (len < 1e-6) return [n.x, n.z];
  const along = Math.min(len, (Math.max(0, now - (n.at || now)) / 1000) * (SIEGE_NPC[n.kind]?.speed ?? 0) * SIEGE_UNITS_PER_M);
  return [n.x + ((n.tx - n.x) / len) * along, n.z + ((n.tz - n.z) / len) * along];
}
export function siegeNpcPose(n, now, ground, y = 0) {
  const [x, z] = siegeNpcAt(n, now);
  return { x, y: ground ?? y, z };
}
export function siegeNpcFell(b, n, now) {
  [n.x, n.z] = siegeNpcAt(n, now);
  n.tx = n.x; n.tz = n.z; n.at = now;
  n.hp = 0; n.down = true; n.atk = null; n.tg = null;
  n.upAt = n.kind === 'guard' ? siegeNextWave(now, siegeWaveMs(b, 'defend')) : 0;
}
export const siegeNpcInReach = (n, from, ground = null) => !!n && !!from && Array.isArray(n.post)
  && metresFlat(from.x, from.z, n.post[0], n.post[1]) <= (SIEGE_NPC[n.kind]?.leashM ?? 0) + (SIEGE_NPC[n.kind]?.landM ?? 0)
  && siegeOffGround(ground, from) <= SIEGE_HEIGHT_M;
export function siegeNpcProvoked(n, sub, now) {
  if (!n || n.down || !sub) return;
  n.tg = sub; n.tgAt = now;
}
export const siegeNpcFoe = (n, side) => !!n && (side === 'attack' || side === 'defend') && SIEGE_NPC[n.kind]?.side !== side;
export const siegeRevoltDown = (b) => !(b.npcs ?? []).some((n) => n.kind === 'captain' && !n.down);
function npcStep(b, fighters, nowMs, ground, out) {
  const foeOf = (K, f) => !!f && !f.down && !!f.here && !!f.pose && (f.side === 'attack' || f.side === 'defend') && f.side !== K.side
    && (ground == null || Math.abs(f.pose.y - ground) / SIEGE_UNITS_PER_M <= SIEGE_HEIGHT_M);
  for (const n of b.npcs ?? []) {
    const K = SIEGE_NPC[n.kind];
    if (!K) continue;
    if (n.down) {
      if (n.kind === 'guard' && n.upAt && nowMs >= n.upAt) {
        const c = b.field.camps.defend;
        Object.assign(n, { x: c[0], z: c[1], tx: c[0], tz: c[1], at: nowMs, hp: n.max, down: false, upAt: 0, safeTo: nowMs + SIEGE_PROTECT_MS, atk: null, tg: null, tgAt: 0 });
        out.push({ k: 'nup', n: n.id });
      }
      continue;
    }
    [n.x, n.z] = siegeNpcAt(n, nowMs);
    n.at = nowMs;
    const fromMe = (f) => metresFlat(f.pose.x, f.pose.z, n.x, n.z), fromPost = (f) => metresFlat(f.pose.x, f.pose.z, n.post[0], n.post[1]);
    if (n.atk && nowMs >= n.atk.at) {
      const to = n.atk.to, f = fighters.find((x) => x.sub === to);
      n.atk = null;
      if (foeOf(K, f) && fromMe(f) <= K.landM && nowMs >= (f.safeTo ?? 0)) {
        f.hp -= Math.min(K.damage, f.hp);
        const fell = f.hp <= 0;
        if (fell) { f.down = true; f.upAt = siegeNextWave(nowMs, siegeWaveMs(b, f.side)); }
        out.push({ k: 'nhit', n: n.id, to, h: f.hp, m: f.max, fell });
      }
    }
    if (n.atk) { n.tx = n.x; n.tz = n.z; continue; }
    const held = n.tg ? fighters.find((x) => x.sub === n.tg) ?? null : null;
    const holds = held && foeOf(K, held) && fromPost(held) <= K.leashM ? held : null;
    let mark = holds && nowMs - n.tgAt < SIEGE_NPC_RETARGET_MS ? holds : null;
    if (!mark) {
      for (const f of fighters) {
        if (!foeOf(K, f) || fromPost(f) > K.leashM || (f !== holds && fromMe(f) > K.aggroM)) continue;
        if (!mark || fromMe(f) < fromMe(mark)) mark = f;
      }
      if (mark?.sub !== n.tg) n.tg = mark?.sub ?? null;
      n.tgAt = nowMs;
    }
    if (mark && fromMe(mark) <= K.strikeM && nowMs >= n.next) {
      n.atk = { at: nowMs + K.windupMs, to: mark.sub };
      n.next = nowMs + K.everyMs;
      n.tx = n.x; n.tz = n.z;
      continue;
    }
    let gx = n.post[0], gz = n.post[1];
    if (mark) {
      const d = fromMe(mark), go = Math.max(0, d - SIEGE_NPC_STOP_M) / Math.max(d, 1e-6);
      gx = n.x + (mark.pose.x - n.x) * go; gz = n.z + (mark.pose.z - n.z) * go;
      const fp = metresFlat(gx, gz, n.post[0], n.post[1]);
      if (fp > K.leashM) { gx = n.post[0] + ((gx - n.post[0]) * K.leashM) / fp; gz = n.post[1] + ((gz - n.post[1]) * K.leashM) / fp; }
    }
    n.tx = Math.round(gx); n.tz = Math.round(gz);
  }
}
function npcBodies(b, ground, nowMs) {
  const out = [];
  for (const n of b.npcs ?? []) {
    if (n.down || !SIEGE_NPC[n.kind]) continue;
    const [x, z] = siegeNpcAt(n, nowMs);
    out.push({ side: SIEGE_NPC[n.kind].side, pose: { x, y: ground ?? 0, z }, down: false, here: true });
  }
  return out;
}

export function battleStep(b, fighters, nowMs) {
  if (b.result || nowMs < b.startMs) return [];
  const dt = Math.max(0, Math.min(nowMs - Math.max(b.at, b.startMs), 5 * SIEGE_TICK_MS)) / 1000;
  b.at = nowMs;
  const out = [];
  for (const f of fighters) {
    if (!f.here || (f.side !== 'attack' && f.side !== 'defend')) continue;
    f.stood = (f.stood ?? 0) + dt;
    if (f.side === 'attack') b.attackSeen = true; else b.defendSeen = true;
  }
  const ground = siegeGround(fighters);
  b.ground = ground;
  npcStep(b, fighters, nowMs, ground, out);
  const bodies = b.npcs?.length ? [...fighters, ...npcBodies(b, ground, nowMs)] : fighters;
  if (b.kind === 'revolt') {
    if (siegeRevoltDown(b)) return end(b, 'defend', out);
    return nowMs >= b.endMs ? end(b, 'attack', out) : out;
  }
  b.banners.forEach((bn, i) => {
    const p = presentAt(bodies, b.field.banners[i], ground);
    const alone = p.attack && !p.defend ? 'attack' : p.defend && !p.attack ? 'defend' : null;
    if (p.attack && p.defend) return;
    if (alone && bn.side !== alone) {
      if (bn.by !== alone) { bn.by = alone; bn.raise = 0; }
      bn.raise += dt;
      if (bn.raise >= SIEGE_BANNER.raiseS) {
        bn.side = alone; bn.raise = 0; bn.by = null;
        if (alone === 'attack') b.raised = true;
        out.push({ k: 'banner', i, side: alone });
      }
      return;
    }
    bn.raise = Math.max(0, bn.raise - SIEGE_BANNER.decayPerS * dt);
    if (!bn.raise) bn.by = null;
  });
  if (b.kind === 'siege') {
    worksStep(b, fighters, nowMs, dt, ground, out);
    const rule = SIEGE_THRONE[b.tier] ?? SIEGE_THRONE.palace;
    const open = b.banners.filter((bn) => bn.side === 'attack').length >= rule.banners && !siegeThroneBarred(b);
    const p = presentAt(bodies, b.field.throne, ground);
    if (open && p.attack && !p.defend) b.throne += dt;
    else if (!(open && p.attack && p.defend)) b.throne = Math.max(0, b.throne - SIEGE_THRONE.decayPerS * dt);
    // reached is set once the attackers are alone at the open Throne, is never undone, and rides receipts as th.
    if (b.throne > 0) b.reached = true;
    if (b.throne >= rule.holdS) return end(b, 'attack', out);
  }
  if (b.kind === 'siege' && !b.attackSeen && nowMs >= b.startMs + SIEGE_FORFEIT_MS) return end(b, b.defendSeen ? 'forfeit' : 'absent', out);
  if (nowMs >= b.endMs) {
    if (b.kind === 'siege') return end(b, 'defend', out);
    const a = b.banners.filter((bn) => bn.side === 'attack').length, d = b.banners.filter((bn) => bn.side === 'defend').length;
    return end(b, a > d ? 'attack' : d > a ? 'defend' : 'tie', out);
  }
  return out;
}
function end(b, result, out) {
  b.result = result;
  out.push({ k: 'end', result });
  return out;
}

export const honoured = (f, b) => b.kind !== 'revolt' && ((f.felled ?? 0) > 0 || (f.stood ?? 0) * 1000 >= (Math.max(b.at, b.startMs) - b.startMs) / 2);

export const SIEGE_OPENS_MS = 10 * 60_000;
export const siegeCampPose = (b, side, was) => {
  const c = b.field.camps[side];
  return { x: c[0], y: Number.isFinite(was?.y) ? was.y : 0, z: c[1], yaw: Number.isFinite(was?.yaw) ? was.yaw : 0, pitch: 0 };
};

export const SIEGE_PLACES = Object.freeze({ palace: 10, crown: 20 });
export const SIEGE_PLACE_KEPT_MS = 5 * 60_000;
export const siegeHoldsPlace = (f, here, now) => here || !Number.isFinite(f?.goneAt) || now - f.goneAt < SIEGE_PLACE_KEPT_MS;
export function siegePlaceFree(fighters, side, tier, here, now, except = null) {
  let held = 0;
  for (const [sub, f] of Object.entries(fighters ?? {})) if (sub !== except && f?.side === side && siegeHoldsPlace(f, here(sub), now)) held++;
  return held < (SIEGE_PLACES[tier] ?? SIEGE_PLACES.palace);
}
export function siegeReturn(b, f, now) {
  delete f.goneAt;
  if (!b || b.result || (f.side !== 'attack' && f.side !== 'defend')) return false;
  f.pose = siegeCampPose(b, f.side, f.pose); f.poseAt = now;
  if (now < b.startMs || f.down) return false;
  f.down = true;
  f.upAt = siegeNextWave(now, siegeWaveMs(b, f.side));
  return true;
}
const sideCode = (s) => (s === 'attack' ? 1 : s === 'defend' ? 2 : 0);
export const siegeFieldFrame = (b, n, now = b.at) => ({
  k: 'f', b: b.banners.map((bn) => [sideCode(bn.side), Math.floor(bn.raise), sideCode(bn.by)]), th: Math.min(Math.floor(b.throne), (SIEGE_THRONE[b.tier] ?? SIEGE_THRONE.palace).holdS), s: b.startMs, e: b.endMs, n,
  ...(b.gate ? { g: [b.gate.hp, b.gate.max] } : {}),
  ...(b.gate && (b.ram || b.ramsLeft > 0) ? { r: b.ram ? [b.ram.hp, b.ram.max, Math.floor(b.ram.charge), b.ramsLeft] : [0, 0, 0, b.ramsLeft] } : {}),
  ...(b.works?.walls > 0 ? { w: b.works.walls } : {}),
  ...(b.kind === 'revolt' ? { v: 1 } : {}),
  ...(b.npcs?.length ? { np: b.npcs.map((x) => { const [px, pz] = siegeNpcAt(x, now); return [x.id, SIEGE_NPC[x.kind].code, Math.max(0, Math.round(x.hp)), x.max, Math.round(px), Math.round(pz), Math.round(x.tx), Math.round(x.tz), x.down ? 1 : 0, x.atk ? x.atk.at : 0]; }) } : {}),
});
export function siegeNextBeat(b, now) {
  let next = now + SIEGE_TICK_MS;
  const marks = [b.startMs, b.endMs];
  if (b.kind === 'siege' && !b.attackSeen) marks.push(b.startMs + SIEGE_FORFEIT_MS);
  for (const m of marks) if (m > now && m < next) next = m;
  return next;
}

export const ROYAL_ROOM = /^royal:(0|[1-9]\d{0,9}):(0|[1-9]\d{0,5})$/;
export const royalRoomKey = (key, week) => `royal:${key}:${week}`;
export const isRoyalRoom = (k) => ROYAL_ROOM.test(String(k ?? ''));
export const isBattleRoom = (k) => isSiegeRoom(k) || isRoyalRoom(k);
export function battleOfRoom(k) {
  const s = siegeOfRoom(k);
  if (s) return { kind: 'siege', ...s };
  const m = ROYAL_ROOM.exec(String(k ?? ''));
  return m ? { kind: 'royal', key: Number(m[1]), week: Number(m[2]) } : null;
}
// Equal to DUEL_RADIUS_M, DUEL_COUNTDOWN_MS, DUEL_MAX_MS, DUEL_ASK_TTL_MS, DUEL_GONE_MS,
// and DUEL_OUT_SLACK_M in duelSession.js.
export const ROYAL_RING = Object.freeze({ radiusM: 12, countdownMs: 3000, boutMs: 5 * 60_000, askMs: 30_000, goneMs: 10_000, outSlackM: 4, markM: 4 });
// Equal to ROYAL_PAIR_DAY in townSeatLaw.js.
export const ROYAL_PAIR_DAY_MAX = 3;
export const ROYAL_LADDER_SHOWN = 10;
export const ROYAL_RC_KEEP = 20;

export function royalFieldOf(sf) {
  if (!Array.isArray(sf) || sf.length !== 1) return null;
  const p = sf[0];
  if (!Array.isArray(p) || p.length !== 2 || !p.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9)) return null;
  return { ring: [p[0], p[1]] };
}
export const newRoyal = ({ startMs, endMs, field }) => ({
  kind: 'royal', tier: 'crown', startMs, endMs, field, bout: null, n: 0, ladder: {}, pairs: {}, asks: {}, at: startMs, result: null,
});
const utcDayOf = (ms) => Math.floor(ms / 86_400_000);
const pairOf = (x, y, ms) => `${x < y ? x : y}|${x < y ? y : x}|${utcDayOf(ms)}`;
export function royalAsk(b, from, to, now) {
  if (b?.kind !== 'royal' || b.result || now < b.startMs || now >= b.endMs) return 'the tourney is not open';
  if (!from || !to || from === to) return 'no such contender';
  if (b.bout && [b.bout.a, b.bout.b].some((x) => x === from || x === to)) return 'a bout is on';
  b.asks[from] = { to, at: now };
  return null;
}
export function royalAccept(b, by, from, now) {
  if (b?.kind !== 'royal' || b.result || now >= b.endMs - ROYAL_RING.countdownMs) return { no: 'the tourney is not open' };
  const ask = b.asks[from];
  if (!ask || ask.to !== by || now - ask.at > ROYAL_RING.askMs) return { no: 'no such challenge' };
  if (b.bout) return { no: 'the ring is taken' };
  delete b.asks[from];
  b.n += 1;
  const startMs = now + ROYAL_RING.countdownMs;
  b.bout = { n: b.n, a: from, b: by, startMs, endMs: Math.min(b.endMs, startMs + ROYAL_RING.boutMs), gone: {} };
  return { bout: b.bout };
}
export function royalMarks(b, wasA, wasB) {
  const [x, z] = b.field.ring, d = ROYAL_RING.markM * SIEGE_UNITS_PER_M;
  const at = (dx, was, yaw) => ({ x: x + dx, y: Number.isFinite(was?.y) ? was.y : 0, z, yaw, pitch: 0 });
  const marks = [at(-d, wasA, Math.PI / 2), at(d, wasB, -Math.PI / 2)];
  if (b.bout) b.bout.y = (marks[0].y + marks[1].y) / 2;
  return marks;
}
export const royalLevel = (p, q) => !Number.isFinite(p?.y) || !Number.isFinite(q?.y) || Math.abs(p.y - q.y) / SIEGE_UNITS_PER_M <= SIEGE_HEIGHT_M;
export const royalMayStrike = (b, by, to, now) => !!b?.bout && now >= b.bout.startMs && now < b.bout.endMs
  && ((b.bout.a === by && b.bout.b === to) || (b.bout.b === by && b.bout.a === to));
export function royalStepOk(b, sub, p) {
  if (!b?.bout || (b.bout.a !== sub && b.bout.b !== sub) || !p) return true;
  return Math.hypot((p.x - b.field.ring[0]) / SIEGE_UNITS_PER_M, (p.z - b.field.ring[1]) / SIEGE_UNITS_PER_M) <= ROYAL_RING.radiusM + ROYAL_RING.outSlackM;
}
export function royalEnd(b, winner, now) {
  const bt = b?.bout;
  if (!bt) return null;
  b.bout = null;
  const loser = winner === bt.a ? bt.b : winner === bt.b ? bt.a : null;
  let counted = false;
  if (loser) {
    const k = pairOf(bt.a, bt.b, now);
    counted = (b.pairs[k] ?? 0) < ROYAL_PAIR_DAY_MAX;
    if (counted) {
      b.pairs[k] = (b.pairs[k] ?? 0) + 1;
      (b.ladder[winner] ??= { w: 0, l: 0 }).w++;
      (b.ladder[loser] ??= { w: 0, l: 0 }).l++;
      (b.wonAt ??= {})[winner] = now;
    }
  }
  return { n: bt.n, w: loser ? winner : null, l: loser, a: bt.a, b: bt.b, counted };
}
export function royalStep(b, here, now) {
  if (b?.kind !== 'royal' || b.result) return [];
  const out = [];
  for (const [k, a] of Object.entries(b.asks)) if (now - a.at > ROYAL_RING.askMs) delete b.asks[k];
  const bt = b.bout;
  if (bt && now >= bt.endMs) out.push({ k: 'bout', ...royalEnd(b, null, now) });
  else if (bt) {
    for (const who of [bt.a, bt.b]) {
      if (here(who)) { delete bt.gone[who]; continue; }
      bt.gone[who] ??= now;
      if (now - bt.gone[who] >= ROYAL_RING.goneMs) { out.push({ k: 'bout', ...royalEnd(b, who === bt.a ? bt.b : bt.a, now) }); break; }
    }
  }
  if (now >= b.endMs) {
    if (b.bout) out.push({ k: 'bout', ...royalEnd(b, null, now) });
    b.result = 'over';
    out.push({ k: 'end', result: 'over' });
  }
  b.at = now;
  return out;
}
export const royalLadder = (b) => Object.entries(b?.ladder ?? {})
  .sort(([x, p], [y, q]) => q.w - p.w || p.l - q.l || (b.wonAt?.[x] ?? 0) - (b.wonAt?.[y] ?? 0) || (x < y ? -1 : 1)).slice(0, ROYAL_LADDER_SHOWN).map(([sub, r]) => [sub, r.w, r.l]);
export function royalPrune(b, fighters, here) {
  let n = 0;
  const asked = new Set(Object.values(b?.asks ?? {}).map((a) => a.to));
  for (const sub of Object.keys(fighters ?? {})) {
    if (here(sub) || b?.ladder?.[sub] || b?.bout?.a === sub || b?.bout?.b === sub || b?.asks?.[sub] || asked.has(sub)) continue;
    delete fighters[sub];
    n++;
  }
  return n;
}
export function royalNextBeat(b, now) {
  if (b.bout) return Math.min(now + SIEGE_TICK_MS, Math.max(now + 1, b.bout.endMs));
  return Math.max(now + 1, b.endMs);
}
