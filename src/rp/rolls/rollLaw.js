// @ts-check
// BUNNYFALL RP-ROLLS: the law of /check and /contest, shared by the client and the relay (wire.js reads it).
// Pure: no DOM, no network, no clock. It imports only the dice, which import nothing.
//
// The relay rolls every die (rollD100 with its crypto rand32), so a number is never the player's word. The value
// rolled against IS the player's word, as the profile card's attributes are: the relay cannot read a character sheet.
// On a server of friends the die is what matters; a modified client could still claim a higher skill.
import { drawBelow } from '../../net/dice.js';

// The eight attributes (characters/statMods.js STAT_KEYS_ORDER), then Daggerfall's 35 skills in their own order
// (characters/skills.js SKILLS). The wire carries the index.
export const RP_ATTRS = Object.freeze(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
export const RP_SKILLS = Object.freeze([
  'Medical', 'Etiquette', 'Streetwise', 'Jumping', 'Orcish', 'Harpy', 'Giantish', 'Dragonish', 'Nymph', 'Daedric',
  'Spriggan', 'Centaurian', 'Impish', 'Lockpicking', 'Mercantile', 'Pickpocket', 'Stealth', 'Swimming', 'Climbing',
  'Backstabbing', 'Dodging', 'Running', 'Destruction', 'Restoration', 'Illusion', 'Alteration', 'Thaumaturgy',
  'Mysticism', 'ShortBlade', 'LongBlade', 'HandToHand', 'Axe', 'BluntWeapon', 'Archery', 'CriticalStrike',
]);
export const RP_STAT_COUNT = RP_ATTRS.length + RP_SKILLS.length;
/** @param {number} s */
export const rpStatIsAttr = (s) => s >= 0 && s < RP_ATTRS.length;
/** @param {number} s */
export const rpStatKey = (s) => (rpStatIsAttr(s) ? RP_ATTRS[s] : RP_SKILLS[s - RP_ATTRS.length] ?? null);

export const RP_VALUE_MAX = 250;
export const RP_MOD_MAX = 100;
export const RP_CRIT_LOW = 5;
export const RP_CRIT_HIGH = 96;
export const RP_CONTEST_MS = 60_000;
export const RP_CONTESTS_MAX = 64;
export const RP_NAME_MAX = 40;
export const RP_ROLL_RELAY_MIN = 282;
/** @param {unknown} v */
export const relaySupportsRpRoll = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= RP_ROLL_RELAY_MIN; };

const RP_ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
const RP_KINDS_IN = Object.freeze(['check', 'ask', 'ans']);

/** @param {unknown} s */
export const rpStatOk = (s) => Number.isInteger(s) && /** @type {number} */ (s) >= 0 && /** @type {number} */ (s) < RP_STAT_COUNT;
/** @param {unknown} v */
export const rpValueOk = (v) => Number.isInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= RP_VALUE_MAX;
/** @param {unknown} k */
export const rpModOk = (k) => Number.isInteger(k) && /** @type {number} */ (k) >= -RP_MOD_MAX && /** @type {number} */ (k) <= RP_MOD_MAX;
/** @param {unknown} r */
export const rpDieOk = (r) => Number.isInteger(r) && /** @type {number} */ (r) >= 1 && /** @type {number} */ (r) <= 100;
/** @param {unknown} id */
const idOk = (id) => typeof id === 'string' && RP_ID_RE.test(id);
/** @param {unknown} n */
const nameOf = (n) => (typeof n === 'string' ? n.slice(0, RP_NAME_MAX) : '');

/** One d100 off the relay's crypto source, every face equally likely (dice.js drawBelow).
 *  @param {() => number} rand32 */
export const rollD100 = (rand32) => 1 + drawBelow(100, rand32);

/** A check's verdict: 1-5 always succeeds, 96-100 always fails, otherwise the die at or under value + modifier.
 *  `margin` is how far under (or over, negative) the target the die fell.
 *  @param {number} r @param {number} v @param {number} [md] */
export function rpOutcome(r, v, md = 0) {
  const target = v + md;
  const crit = r <= RP_CRIT_LOW ? 'win' : r >= RP_CRIT_HIGH ? 'fail' : null;
  const ok = crit === 'win' ? true : crit === 'fail' ? false : r <= target;
  return { ok, crit, target, margin: target - r };
}

/** An opposed roll: a success beats a failure, a critical beats a plain result of the same kind, then the margin.
 *  Answers 'a', 'b' or '' (a stand-off), with by how much.
 *  @param {{ r: number, v: number, md?: number }} a @param {{ r: number, v: number, md?: number }} b */
export function rpContestWinner(a, b) {
  const x = rpOutcome(a.r, a.v, a.md ?? 0), y = rpOutcome(b.r, b.v, b.md ?? 0);
  const rank = (/** @type {ReturnType<typeof rpOutcome>} */ o) => (o.crit === 'win' ? 3 : o.ok ? 2 : o.crit === 'fail' ? 0 : 1);
  const rx = rank(x), ry = rank(y);
  if (rx !== ry) return { win: rx > ry ? 'a' : 'b', by: Math.abs(x.margin - y.margin), a: x, b: y };
  if (x.margin === y.margin) return { win: '', by: 0, a: x, b: y };
  return { win: x.margin > y.margin ? 'a' : 'b', by: Math.abs(x.margin - y.margin), a: x, b: y };
}

/** What a client may send the relay as `{t: 'rpr', ...}`: a check, a contest asked of a player, or that player's
 *  answer. Null for anything else.
 *  @param {any} m */
export function validRprIn(m) {
  if (!m || typeof m !== 'object' || !RP_KINDS_IN.includes(m.k)) return null;
  if (m.k === 'check') return rpStatOk(m.s) && rpValueOk(m.v) && rpModOk(m.md) ? { k: 'check', s: m.s, v: m.v, md: m.md } : null;
  if (m.k === 'ask') {
    return idOk(m.to) && rpStatOk(m.s) && rpValueOk(m.v) && rpModOk(m.md) && rpStatOk(m.ts)
      ? { k: 'ask', to: m.to, s: m.s, v: m.v, md: m.md, ts: m.ts } : null;
  }
  if (!idOk(m.to)) return null;
  if (m.ok === false) return { k: 'ans', to: m.to, ok: false };
  return m.ok === true && rpValueOk(m.v) && rpModOk(m.md) ? { k: 'ans', to: m.to, ok: true, v: m.v, md: m.md } : null;
}

/** What the relay may send a client. `check`: a check made, to the room in range. `ask`: a contest asked, to the room
 *  in range (the one asked offers the answer). `res`: both dice of a contest, to the room in range of the answerer.
 *  `no`: the contest declined, to the challenger alone. `miss`: why the relay did not take a frame, to its sender.
 *  @param {any} m */
export function validRprOut(m) {
  if (!m || typeof m !== 'object') return null;
  const at = Number.isFinite(m.at) ? m.at : null;
  const sub = typeof m.sub === 'string' && m.sub.length <= 64 ? { sub: m.sub } : {};
  const bsub = typeof m.bsub === 'string' && m.bsub.length <= 64 ? { bsub: m.bsub } : {};
  if (m.k === 'check') {
    return idOk(m.id) && rpStatOk(m.s) && rpValueOk(m.v) && rpModOk(m.md) && rpDieOk(m.r)
      ? { k: 'check', id: m.id, name: nameOf(m.name), at, ...sub, s: m.s, v: m.v, md: m.md, r: m.r } : null;
  }
  if (m.k === 'ask') {
    return idOk(m.id) && idOk(m.to) && rpStatOk(m.s) && rpStatOk(m.ts)
      ? { k: 'ask', id: m.id, name: nameOf(m.name), at, ...sub, ...bsub, to: m.to, toName: nameOf(m.toName), s: m.s, ts: m.ts } : null;
  }
  if (m.k === 'res') {
    const ok = idOk(m.id) && idOk(m.bid) && rpStatOk(m.s) && rpStatOk(m.ts) && rpValueOk(m.v) && rpValueOk(m.bv)
      && rpModOk(m.md) && rpModOk(m.bmd) && rpDieOk(m.r) && rpDieOk(m.br);
    return ok ? { k: 'res', id: m.id, name: nameOf(m.name), at, ...sub, ...bsub, s: m.s, v: m.v, md: m.md, r: m.r, bid: m.bid, bname: nameOf(m.bname), ts: m.ts, bv: m.bv, bmd: m.bmd, br: m.br } : null;
  }
  if (m.k === 'no') return idOk(m.id) ? { k: 'no', id: m.id, name: nameOf(m.name), at, ...sub } : null;
  if (m.k === 'miss') return ['gone', 'far', 'late', 'busy', 'off'].includes(m.why) ? { k: 'miss', why: m.why } : null;
  return null;
}
