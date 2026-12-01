// @ts-check
// R4 (fix plan R4.3-R4.5, 13 C5/C6/C10, owner decisions D13, D17, D20, D21): THE FOE NUMBERS - how a monster grows past
// its row's level, which table slots a low encounter may draw, how far place multipliers stack, what a boss lets each
// fighter take from it a second, and what an ally may deal. They live in this leaf because enemyEntity.js,
// encounterTableDoor.js, wildZone.js, the foe door and the relay's foeBounds.js read them, and the relay must not pull
// the client's modules in (its one import, pageQuery.js, reads the page's online flag). balanceConfig.js re-exports FOES.
import { pageHas } from '../../platform/pageQuery.js';

/** The smooth bound (D2), as offence.js has it: identity up to the knee, then bending towards `knee + span`. */
const bend = (x, knee, span) => (x > knee ? knee + (span * (x - knee)) / (span + (x - knee)) : x);

export const FOES = Object.freeze({
  // R4.3 (13 C5, ENM-02): a monster met at an encounter level above its row's level grows to that level: its level (so
  // its skills, spells and swing timer), and its health and blows by a share per level it grew. Class enemies already
  // take the encounter level; their blows stop growing where their skills reach 100 (level 14, ENM-13), so past
  // `classKnee` they take the same damage share per level. `levelMost` is the level cap (levelCap.js).
  CURVE: Object.freeze({ health: 0.18, damage: 0.1, classKnee: 14, levelMost: 45 }),
  // R4.3 (13 C5, ENM-03, D21): a drawn monster whose row level is past `encounter level + slack` gives its slot to the
  // nearest lower slot of the same table within the bound (else the classic table's). Replaces R1's interim S2.8.
  EARLY_SLOT: Object.freeze({ slack: 1 }),
  // R4.3 (13 C5, ENM-05): place multipliers (elite, champion, revenant, place threat, wild ring) stack as they did up to
  // the knee, then bend towards the most: health x8 -> x10 (a wild ring alone keeps its x5..x8), blows x5 -> x8 (ring 1
  // keeps x5, ring 4 x8 -> x6.5; an elite in ring 4, x24 before, x7.6). 13 C5 asked blows x4: that would put every ring
  // on one step, so the bound keeps them ordered under the wild's own top.
  PLACE: Object.freeze({ healthKnee: 8, healthMost: 10, damageKnee: 5, damageMost: 8 }),
  // R4.3 (D20 revisited): the enemy melee timer's level term reads the foe's own level (its grown level for a monster,
  // the encounter level for a class enemy), not the level of the player whose client runs it, and stops at 30.
  MELEE_TIMER_LEVEL_CAP: 30,
  // R4.4 (13 C6, D13, ENM-07/08/16, SIM-01/06): a client boss (staff boss, Sifrit) lets each fighter take at most
  // `dpsRef` a second from it: a purse that refills at that rate and holds `depthS` seconds of it. A blow past the purse
  // is banked (up to `bankS` seconds of budget, a solo fight's worth) and lands as the purse refills, so a burst counts
  // in full but never faster than the budget. Its solo health is `ttkS` seconds of the budget; a party's toughness is `1 + partyStep (n - 1)`, where
  // each fighter counts by the share of the budget it used over the last `rateS` seconds (`weight` most), so a weaker
  // fighter never makes the party slower than its strongest member alone. `dpsRef` is the sustained damage of the
  // weakest endgame build in benchmarks.mjs at the tier (tools/combatAudit/benchmarks.mjs boss rows), by level and lane.
  BOSS: Object.freeze({
    ttkS: 165, depthS: 3, bankS: 165, rateS: 10, partyStep: 0.75,
    dpsRef: Object.freeze({
      offline: Object.freeze([[1, 2.3], [5, 5.5], [15, 18], [30, 37], [45, 45]]),
      online: Object.freeze([[1, 2.3], [5, 5.5], [15, 18], [30, 38], [45, 40]]),
    }),
  }),
  // R4.5 (13 C10, D17; GAP-01/02/03/07): an ally (necromancy minion, thrall, crew, sworn revenant, summon) counts
  // `weight` of a fighter in a foe's party toughness and in a boss's budget, and deals at most `most` of what a
  // reference owner of the level it was raised at deals a second: a purse refilling that much a second, holding
  // `depthS` seconds of it, a blow past it banked up to `bankS` seconds and landed as the purse refills (a slow, heavy
  // hitter is not cut below the budget), the rest lost. `most` sits under 0.6 so a fresh purse's first seconds keep a
  // minute's average under 0.6. `ownerRef` is the reference player's damage a second (enemyDatasets.mjs
  // playerDealtPerSwing / playerSwingS against the armoured Barbarian, levels 1-40).
  ALLY: Object.freeze({
    weight: 0.5, most: 0.57, depthS: 3, bankS: 6,
    ownerRef: Object.freeze([[1, 3.1], [10, 6.9], [20, 18.5], [30, 26.8], [45, 26.8]]),
  }),
});

/**
 * What a monster of row level `rowLevel` becomes at encounter level `encounterLevel` (13 C5): its level, and its
 * health and blow factors. A class enemy (`isClass`) keeps its level (the encounter level already) and health; its
 * blows grow past the class knee. Depends on the encounter level only through max(rowLevel, encounterLevel), so a
 * puppet built at its owner's grown level gets the same factors.
 * @param {number} rowLevel @param {number} encounterLevel @param {boolean} [isClass]
 * @returns {{ level: number, health: number, damage: number }}
 */
export function foeCurve(rowLevel, encounterLevel, isClass = false) {
  const C = FOES.CURVE;
  const enc = Math.min(C.levelMost, Number.isFinite(encounterLevel) ? Math.trunc(encounterLevel) : 0);
  if (isClass) {
    const over = Math.max(0, enc - C.classKnee);
    return { level: Math.trunc(rowLevel) || 1, health: 1, damage: 1 + C.damage * over };
  }
  const row = Number.isFinite(rowLevel) ? Math.trunc(rowLevel) : 0;
  const grew = Math.max(0, enc - row);
  return { level: row + grew, health: 1 + C.health * grew, damage: 1 + C.damage * grew };
}

/** R4.3: the highest row level a draw at this encounter level may keep (ENM-03). @param {number} level */
export const earlySlotTop = (level) => Math.max(1, Math.trunc(level) || 1) + FOES.EARLY_SLOT.slack;

/**
 * R4.3 (ENM-05): the factor a place step `step` may still add to a foe whose place multipliers already make `prior`,
 * so the product bends towards the most. Never below 1 (a step never weakens a foe).
 * @param {number} prior @param {number} step @param {'health'|'damage'} kind
 */
export function placeStep(prior, step, kind) {
  const P = FOES.PLACE;
  const knee = kind === 'health' ? P.healthKnee : P.damageKnee, most = kind === 'health' ? P.healthMost : P.damageMost;
  const p = prior > 0 && Number.isFinite(prior) ? prior : 1;
  return Math.max(1, bend(p * step, knee, most - knee) / p);
}

/** R4.3 (D20): the level the enemy melee timer reads for a foe. @param {any} entity */
export const foeTimerLevel = (entity) => Math.min(FOES.MELEE_TIMER_LEVEL_CAP, Math.max(1, Number(entity?.level) || 1));

// ---- R4.4: bosses on a per-fighter budget ----------------------------------------------------------------------

/** The page runs the online lane (onlineLane.js isOnlinePage reads the same flag). */
export const bossLaneOnline = () => pageHas('online');

/** A boss's budget per fighter, damage a second, at its level and lane (linear between the table's levels). */
export function bossDpsRef(level, online = bossLaneOnline()) {
  const t = FOES.BOSS.dpsRef[online ? 'online' : 'offline'];
  const L = Number.isFinite(level) ? level : t[0][0];
  if (L <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (L <= t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i]; return x + ((y - x) * (L - a)) / (b - a); }
  return t[t.length - 1][1];
}
/** A boss's solo health at its level and lane: `ttkS` seconds of one fighter's budget. */
export const bossSoloHealth = (level, online = bossLaneOnline()) => Math.round(FOES.BOSS.ttkS * bossDpsRef(level, online));
/** D13: a party of `n` fighters (fractional: weighted) is `1 + 0.75 (n - 1)` times as tough as one. */
export const bossPartyFactor = (n) => 1 + FOES.BOSS.partyStep * (Math.max(1, Number.isFinite(n) ? n : 1) - 1);

/**
 * Puts a boss on the budget: `dps` per fighter, its health already scaled for `n` fighters (Sifrit's grows with her
 * court; a staff boss's does not). Owner copy only: a puppet's blows go to its owner.
 * @param {any} entity @param {number} dps @param {number} [n]
 */
export function setBossBudget(entity, dps, n = 1) {
  if (!entity || !(dps > 0)) return;
  entity.bossBudget = { dps, n: Math.max(1, n) };
}

/** @param {any} entity @returns {Map<any, { bucket: number, bank: number, at: number, rate: number, weight: number }>} */
function pursesOf(entity) {
  let book = entity._bossPurses;
  if (!book) {
    book = new Map();
    Object.defineProperty(entity, '_bossPurses', { value: book, enumerable: false, configurable: true, writable: true });
  }
  return book;
}
/**
 * Brings a purse to `now` and lands what it may: the bank drains at the budget's rate since the last call (what the
 * fighter dealt before, landing as the budget allows), what is left of that time refills the purse (up to `depthS`),
 * and a fresh blow `add` lands from the purse, its rest banked. Returns what lands; keeps the fighter's rate.
 */
function settle(p, B, nowMs, add = 0) {
  const { depthS, bankS, rateS } = FOES.BOSS;
  const dt = Math.max(0, nowMs - p.at) / 1000;
  p.at = Math.max(p.at, nowMs);
  const rate = B * p.weight;
  let accrue = dt * rate;
  const fromBank = Math.min(p.bank, accrue);
  p.bank -= fromBank;
  accrue -= fromBank;
  p.bucket = Math.min(depthS * rate, p.bucket + accrue);
  const fresh = Math.min(add, p.bucket);
  p.bucket -= fresh;
  p.bank = Math.min(bankS * rate, p.bank + add - fresh);
  const take = fromBank + fresh;
  p.rate = p.rate * Math.exp(-dt / rateS) + take / rateS;
  return take;
}

/**
 * R4.4: what a blow of `damage` by fighter `who` takes from a budgeted boss now: the fighter's purse (refill, bank),
 * plus what the other fighters' banks land as their purses refill, divided by the party's toughness over the boss's
 * health scaling. `weight` is how much of a fighter `who` counts (an ally: FOES.ALLY.weight). A boss with no budget
 * (a puppet copy, a plain foe) takes the blow as it is. Returns whole points; the fraction waits for the next blow.
 * @param {any} entity @param {any} who @param {number} damage @param {number} nowMs @param {number} [weight]
 */
export function bossBudgetTake(entity, who, damage, nowMs, weight = 1) {
  const b = entity?.bossBudget;
  if (!b || !(b.dps > 0) || !(damage > 0)) return damage;
  const book = pursesOf(entity), B = b.dps, w = Math.max(0.01, Math.min(1, weight));
  let p = book.get(who);
  if (!p) { p = { bucket: FOES.BOSS.depthS * B * w, bank: 0, at: nowMs, rate: B * w, weight: w }; book.set(who, p); }
  let take = settle(p, B, nowMs, damage), n = 0;
  for (const [k, q] of book) {
    if (q !== p) take += settle(q, B, nowMs);
    const share = Math.min(q.weight, q.rate / B);
    if (share < 0.01 && q.bank <= 0 && k !== who) book.delete(k);
    else n += share;
  }
  // Whole points of health, the fraction carried to the next blow (health stays a whole number, as every door keeps it).
  const exact = take * (bossPartyFactor(b.n) / bossPartyFactor(n)) + (b.carry ?? 0);
  const whole = Math.floor(exact + 1e-9);
  b.carry = exact - whole;
  return whole;
}

// ---- R4.5: allies on the same budget -------------------------------------------------------------------------

/** The reference owner's damage a second at a level (linear between the table's levels). @param {number} level */
export function allyOwnerRef(level) {
  const t = FOES.ALLY.ownerRef;
  const L = Number.isFinite(level) ? level : t[0][0];
  if (L <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (L <= t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i]; return x + ((y - x) * (L - a)) / (b - a); }
  return t[t.length - 1][1];
}

/** Whether a striking foe record is an ally of the players (a companion, or on the players' team). @param {any} striker */
export const isAllyStriker = (striker) => !!striker && !striker.isPlayer && (striker.companion != null || striker.entity?.team === 'PlayerAlly' || striker.team === 'PlayerAlly');

/**
 * R4.5: what an ally's blow of `damage` may deal now. The ally's purse refills FOES.ALLY.most of the reference owner
 * at the level it was raised at (`metLevel`, the owner's encounter level, never the row's) and holds `depthS` seconds;
 * the rest of the blow is lost. Whole points, the fraction carried.
 * @param {any} ally the ally's entity @param {number} damage @param {number} nowMs
 */
export function allyBudgetTake(ally, damage, nowMs) {
  if (!ally || typeof ally !== 'object' || !(damage > 0)) return damage;
  const rate = FOES.ALLY.most * allyOwnerRef(ally.metLevel ?? ally.level);
  let p = ally._allyPurse;
  if (!p) {
    p = { bucket: FOES.ALLY.depthS * rate, bank: 0, at: nowMs, weight: 1, rate: 0, carry: 0 };
    Object.defineProperty(ally, '_allyPurse', { value: p, enumerable: false, configurable: true, writable: true });
  }
  // The boss purse's arithmetic (settle) with the ally's own depth and bank.
  const dt = Math.max(0, nowMs - p.at) / 1000;
  p.at = Math.max(p.at, nowMs);
  let accrue = dt * rate;
  const fromBank = Math.min(p.bank, accrue);
  p.bank -= fromBank;
  accrue -= fromBank;
  p.bucket = Math.min(FOES.ALLY.depthS * rate, p.bucket + accrue);
  const fresh = Math.min(damage, p.bucket);
  p.bucket -= fresh;
  p.bank = Math.min(FOES.ALLY.bankS * rate, p.bank + damage - fresh);
  const exact = fromBank + fresh + p.carry;
  const whole = Math.floor(exact + 1e-9);
  p.carry = exact - whole;
  return whole;
}
