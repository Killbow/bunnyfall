// @ts-check
import { FIRM_NODES, FIRM_ADJ, START_KEYS, firmNode } from './firmamentTree.js';
import { CRAFT_PACE, trackOf } from '../professionLaw.js';

export const STARS_PER_RENOWN = 2;
export const FIRM_RENOWN_MAX = 50;
export const CRAFT_RANKS_PER_POINT = 8;
export const CRAFT_RANK_MAX = 100;

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));
export const starsFor = (renown) => STARS_PER_RENOWN * (clampInt(renown ?? 1, 1, FIRM_RENOWN_MAX) - 1);
export function craftPointsFor(ranks) {
  let sum = 0;
  for (const r of ranks ?? []) sum += clampInt(r, 0, CRAFT_RANK_MAX);
  return Math.floor(sum / CRAFT_RANKS_PER_POINT);
}

export const ATTRIBUTES = Object.freeze(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
export const COMBAT_SKILLS = Object.freeze(['ShortBlade', 'LongBlade', 'Axe', 'BluntWeapon', 'HandToHand', 'Archery', 'CriticalStrike', 'Backstabbing',
  'Dodging', 'Stealth', 'Running', 'Jumping', 'Destruction', 'Restoration', 'Illusion', 'Alteration', 'Thaumaturgy', 'Mysticism']);
export const LIFE_SKILLS = Object.freeze(['Mercantile', 'Etiquette', 'Streetwise', 'Swimming', 'Climbing', 'Medical', 'Lockpicking', 'Pickpocket']);
export const FIRM_ELEMENTS = Object.freeze(['fire', 'frost', 'poison', 'shock', 'magic']);
export const SCHOOLS = Object.freeze(['Destruction', 'Restoration', 'Illusion', 'Alteration', 'Thaumaturgy', 'Mysticism']);
export const GATHERING = Object.freeze(['mining', 'logging', 'herbalism', 'hunting', 'fishing']);
export const CRAFTING = Object.freeze(['smithing', 'building', 'outfitting', 'provisioning', 'enchanting']);
export const ACTS = Object.freeze(['herbalism', 'fishing']);

const SKILL_WORDS = (n) => (n === 'HandToHand' ? 'Hand-to-Hand' : n.replace(/([a-z])([A-Z])/g, '$1 $2'));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const signed = (v) => (v >= 0 ? `+${v}` : `${v}`);
const pctLess = (v, what) => (v <= 0 ? `Take ${-v}% less ${what}` : `Take ${v}% more ${what}`);

/** @typedef {{ kind: 'combat'|'life', max: number, min: number, words: (v: number) => string }} StatDef */
/**
 * @param {'combat'|'life'} kind
 * @param {number} max
 * @param {(v: number) => string} words
 * @param {number} [min]
 * @returns {StatDef}
 */
const def = (kind, max, words, min = -max) => Object.freeze({ kind, max, min, words });

export const STAT_DEFS = Object.freeze({
  ...Object.fromEntries(ATTRIBUTES.map((a) => [a, def(a === 'personality' ? 'life' : 'combat', 15, (v) => `${signed(v)} ${cap1(a)}`)])),
  weaponDmg: def('combat', 30, (v) => `${signed(v)}% damage with all weapons`, -20),
  meleeDmg: def('combat', 30, (v) => `${signed(v)}% melee weapon damage`, -20),
  bowDmg: def('combat', 30, (v) => `${signed(v)}% damage with bows`),
  fistDmg: def('combat', 30, (v) => `${signed(v)}% hand-to-hand damage`),
  shortDmg: def('combat', 30, (v) => `${signed(v)}% damage with short blades`),
  longDmg: def('combat', 30, (v) => `${signed(v)}% damage with long blades`),
  axeDmg: def('combat', 30, (v) => `${signed(v)}% damage with axes`),
  bluntDmg: def('combat', 30, (v) => `${signed(v)}% damage with blunt weapons`),
  undeadDmg: def('combat', 30, (v) => `${signed(v)}% weapon damage against the undead`),
  daedraDmg: def('combat', 30, (v) => `${signed(v)}% weapon damage against daedra`),
  beastDmg: def('combat', 30, (v) => `${signed(v)}% weapon damage against animals`),
  unawareDmg: def('combat', 40, (v) => `${signed(v)}% weapon damage against unaware foes`, 0),
  rageDmg: def('combat', 25, (v) => `${signed(v)}% weapon damage while below half Health`, 0),
  spellPower: def('combat', 30, (v) => `${signed(v)}% damage from your spells`, -20),
  spellPierce: def('combat', 10, (v) => `-${v} to saving throws against your spells`, 0),
  castCost: def('combat', 25, (v) => (v >= 0 ? `Spells cost ${v}% fewer Spell Points` : `Spells cost ${-v}% more Spell Points`), -20),
  castSpeed: def('combat', 15, (v) => `${signed(v)}% casting speed`),
  blowTaken: def('combat', 30, (v) => pctLess(v, 'damage from blows'), -15),
  spellTaken: def('combat', 30, (v) => pctLess(v, 'damage from spells and other harm'), -15),
  armor: def('combat', 10, (v) => `${signed(v)} to Armor Rating`),
  // F1 (M5): the flat line and its +75 cap scale with the class's health per level online (renownLayer.js onlineFirmHp).
  hp: def('combat', 75, (v) => `${signed(v)} maximum Health, more for hardy classes and less for frail ones`, 0),
  mp: def('combat', 75, (v) => `${signed(v)} maximum Spell Points`, 0),
  hpPct: def('combat', 15, (v) => `${signed(v)}% maximum Health`, 0),
  mpPct: def('combat', 15, (v) => `${signed(v)}% maximum Spell Points`, 0),
  hpRegen: def('combat', 10, (v) => `${(v / 10).toFixed(1)}% of Health restored each round`, 0),
  mpRegen: def('combat', 10, (v) => `${(v / 10).toFixed(1)}% of Spell Points restored each round`, 0),
  killHeal: def('combat', 6, (v) => `Slaying a foe restores ${v}% of your Health`, 0),
  killMana: def('combat', 6, (v) => `Slaying a foe restores ${v}% of your Spell Points`, 0),
  evade: def('combat', 10, (v) => `${v}% chance to avoid a blow entirely`, 0),
  absorb: def('combat', 15, (v) => `${v}% chance to absorb Destruction spells`, 0),
  carry: def('life', 40, (v) => `Carry ${Math.abs(v)}% ${v < 0 ? 'less' : 'more'} weight`, -25),
  warmth: def('life', 6, (v) => `${signed(v)} warmth`, 0),
  coldDegrees: def('life', 10, (v) => `Cold feels ${v} degrees warmer to you`, 0),
  heatDegrees: def('life', 10, (v) => `Heat feels ${v} degrees cooler to you`, 0),
  dry: def('life', 40, (v) => `${v}% less soaked by rain and snow`, 0),
  fatigueLess: def('life', 40, (v) => `${v}% less Fatigue when traveling`, 0),
  fallLess: def('life', 40, (v) => `${v}% less damage from falling`, 0),
  standing: def('life', 10, (v) => `${signed(v)} reputation with every social group`, 0),
  sailSpeed: def('life', 15, (v) => `${signed(v)}% speed under sail`, 0),
});

export function statDef(key) {
  if (typeof key !== 'string') return null;
  if (Object.hasOwn(STAT_DEFS, key)) return /** @type {any} */ (STAT_DEFS)[key];
  const dot = key.indexOf('.');
  if (dot < 0) return null;
  const fam = key.slice(0, dot), arg = key.slice(dot + 1);
  return FAMILIES[fam]?.(arg) ?? null;
}
/** @type {Record<string, (arg: string) => StatDef|null>} */
const FAMILIES = Object.freeze({
  skill: (n) => (COMBAT_SKILLS.includes(n) ? SKILL_DEF.combat[n] : LIFE_SKILLS.includes(n) ? SKILL_DEF.life[n] : null),
  resist: (e) => (FIRM_ELEMENTS.includes(e) ? RESIST_DEF[e] : null),
  castCost: (s) => (SCHOOLS.includes(s) ? SCHOOL_COST_DEF[s] : null),
  yield: (p) => (GATHERING.includes(p) ? YIELD_DEF[p] : null),
  xp: (p) => (GATHERING.includes(p) || CRAFTING.includes(p) ? XP_DEF[p] : null),
  act: (p) => (ACTS.includes(p) ? ACT_DEF[p] : null),
  pct: (a) => (ATTRIBUTES.includes(a) ? ATTR_PCT_DEF[a] : null),
  skillPct: (n) => (COMBAT_SKILLS.includes(n) ? SKILL_PCT_DEF.combat[n] : LIFE_SKILLS.includes(n) ? SKILL_PCT_DEF.life[n] : null),
});
const ATTR_PCT_DEF = Object.freeze(Object.fromEntries(ATTRIBUTES.map((a) => [a, def(a === 'personality' ? 'life' : 'combat', 15, (v) => `${signed(v)}% ${cap1(a)}`, 0)])));
const SKILL_PCT_DEF = Object.freeze({
  combat: Object.freeze(Object.fromEntries(COMBAT_SKILLS.map((n) => [n, def('combat', 20, (v) => `${signed(v)}% ${SKILL_WORDS(n)}`, 0)]))),
  life: Object.freeze(Object.fromEntries(LIFE_SKILLS.map((n) => [n, def('life', 25, (v) => `${signed(v)}% ${SKILL_WORDS(n)}`, 0)]))),
});
export const pctOf = (base, pct) => (Number.isFinite(base) && base > 0 && pct > 0 ? Math.floor((base * pct) / 100) : 0);
const profName = (p) => cap1(p);
const SKILL_DEF = Object.freeze({
  combat: Object.freeze(Object.fromEntries(COMBAT_SKILLS.map((n) => [n, def('combat', 15, (v) => `${signed(v)} ${SKILL_WORDS(n)}`)]))),
  life: Object.freeze(Object.fromEntries(LIFE_SKILLS.map((n) => [n, def('life', 20, (v) => `${signed(v)} ${SKILL_WORDS(n)}`)]))),
});
const RESIST_DEF = Object.freeze(Object.fromEntries(FIRM_ELEMENTS.map((e) => [e, def('combat', 20, (v) => `${signed(v)}% chance to resist ${e === 'magic' ? 'magic' : e}`, 0)])));
const SCHOOL_COST_DEF = Object.freeze(Object.fromEntries(SCHOOLS.map((s) => [s, def('combat', 20, (v) => `${s} spells cost ${v}% less`, 0)])));
const YIELD_DEF = Object.freeze(Object.fromEntries(GATHERING.map((p) => [p, def('life', 30, (v) => `${signed(v)}% ${profName(p)} yield`)])));
const XP_DEF = Object.freeze(Object.fromEntries([...GATHERING, ...CRAFTING].map((p) => [p, def('life', 35, (v) => `${signed(v)}% ${profName(p)} experience`, -30)])));
const ACT_DEF = Object.freeze({
  herbalism: def('life', 40, (v) => (v >= 0 ? `A steadier hand when picking herbs (+${v}%)` : `A clumsier hand when picking herbs (${v}%)`), -30),
  fishing: def('life', 40, (v) => `${signed(v)}% more time to set the hook`, -30),
});

export const statWords = (key, v) => statDef(key)?.words(v) ?? `${key} ${signed(v)}`;

export const BLOW_CAP = 30;
export const BLOW_FLOOR = -20;
export const BLOW_TOTAL_CAP = 50;
export const CAST_COST_CAP = 25;

const FAMILY_OF_SKILL = Object.freeze({ ShortBlade: 'shortDmg', LongBlade: 'longDmg', Axe: 'axeDmg', BluntWeapon: 'bluntDmg', Archery: 'bowDmg', HandToHand: 'fistDmg' });
const GROUP_KEY = Object.freeze({ undead: 'undeadDmg', daedra: 'daedraDmg', animal: 'beastDmg' });
/**
 * @param {Readonly<Record<string, number>>} c
 * @param {{ skill?: string|null, group?: string|null, unaware?: boolean, wounded?: boolean }} blow
 */
export function blowPct(c, { skill = null, group = null, unaware = false, wounded = false } = {}) {
  const chans = ['weaponDmg'];
  if (skill && skill !== 'Archery') chans.push('meleeDmg');
  const fam = skill ? /** @type {Record<string, string>} */ (FAMILY_OF_SKILL)[skill] : null;
  if (fam) chans.push(fam);
  const g = group ? /** @type {Record<string, string>} */ (GROUP_KEY)[group] : null;
  if (g) chans.push(g);
  const paid = pricesOf(c);
  let gain = 0, price = 0;
  for (const k of chans) { gain += (c[k] ?? 0) - (paid[k] ?? 0); price += paid[k] ?? 0; }
  let pct = Math.max(BLOW_FLOOR, Math.min(BLOW_CAP, gain) + price);
  if (unaware) pct += (c.unawareDmg ?? 0);
  if (wounded) pct += (c.rageDmg ?? 0);
  return Math.min(BLOW_TOTAL_CAP, pct);
}
export function castCostPct(c, schools = []) {
  const chans = ['castCost'];
  const set = new Set(schools);
  if (set.size === 1) chans.push(`castCost.${[...set][0]}`);
  const paid = pricesOf(c);
  let gain = 0, price = 0;
  for (const k of chans) { gain += (c[k] ?? 0) - (paid[k] ?? 0); price += paid[k] ?? 0; }
  return Math.min(CAST_COST_CAP, gain) + price;
}

/** @typedef {{ start: string|null, keys: string[] }} Tree */
export const EMPTY_TREE = Object.freeze({ start: null, keys: Object.freeze([]) });
export const isStart = (key) => START_KEYS.includes(key);
export function cleanKeys(keys) {
  const out = new Set();
  for (const k of Array.isArray(keys) ? keys : []) if (typeof k === 'string' && FIRM_NODES.has(k) && !isStart(k)) out.add(k);
  return [...out].sort();
}
export function firmCostOf(keys) {
  let combat = 0, life = 0;
  for (const k of keys) { const n = firmNode(k); if (!n || n.kind === 'start') continue; if (n.ring === 'life') life++; else combat++; }
  return { combat, life };
}
export function fits(keys, stars, craft) {
  const c = firmCostOf(keys);
  return c.combat <= stars && c.combat + c.life <= stars + craft;
}
export function pointsLeft(keys, stars, craft) {
  const c = firmCostOf(keys);
  const craftUsed = Math.min(craft, c.life);
  return { stars: stars - c.combat - (c.life - craftUsed), craft: craft - craftUsed };
}

const passable = (key, start) => { const n = firmNode(key); return !!n && n.kind !== 'keystone' && (n.kind !== 'start' || key === start); };
function reachFrom(start, set) {
  const seen = new Set([start]);
  const q = [start];
  while (q.length) {
    const k = /** @type {string} */ (q.pop());
    if (k !== start && !passable(k, start)) continue;
    for (const nb of FIRM_ADJ.get(k) ?? []) if (set.has(nb) && !seen.has(nb)) { seen.add(nb); q.push(nb); }
  }
  seen.delete(start);
  return seen;
}
/**
 * @param {{ start?: any, keys?: any }} tree
 * @param {number} stars
 * @param {number} craft
 */
export function treeFault(tree, stars, craft) {
  const start = tree?.start;
  const keys = tree?.keys;
  if (!Array.isArray(keys)) return 'firm-key';
  if (start == null) return keys.length ? 'firm-start' : null;
  if (!isStart(start)) return 'firm-start';
  const clean = cleanKeys(keys);
  if (clean.length !== keys.length) return 'firm-key';
  const set = new Set(clean);
  if (reachFrom(start, set).size !== set.size) return 'firm-path';
  if (!fits(clean, stars, craft)) return 'firm-points';
  return null;
}
export function refundTakes(tree, key) {
  if (!tree?.start || !tree.keys?.includes(key)) return [];
  const rest = new Set(tree.keys.filter((k) => k !== key));
  const kept = reachFrom(tree.start, rest);
  return [key, ...tree.keys.filter((k) => k !== key && !kept.has(k))].sort();
}
export function pathTo(tree, target) {
  const start = tree?.start;
  if (!start || !FIRM_NODES.has(target) || isStart(target)) return [];
  const have = new Set([start, ...(tree.keys ?? [])]);
  if (have.has(target)) return [];
  /** @type {Map<string, string|null>} */
  const from = new Map();
  const q = [];
  for (const k of have) { if (passable(k, start)) { from.set(k, null); q.push(k); } }
  for (let i = 0; i < q.length; i++) {
    const k = q[i];
    for (const nb of FIRM_ADJ.get(k) ?? []) {
      if (from.has(nb) || isStart(nb)) continue;
      from.set(nb, k);
      if (nb === target) {
        const path = [];
        for (let at = /** @type {string|null} */ (nb); at && !have.has(at); at = from.get(at) ?? null) path.push(at);
        return path.reverse();
      }
      if (passable(nb, start)) q.push(nb);
    }
  }
  return [];
}
export const allocatable = (tree, key) => pathTo(tree, key).length === 1;

export function treeDiff(prev, next) {
  const p = new Set(prev?.keys ?? []), n = new Set(next?.keys ?? []);
  const startChanged = (prev?.start ?? null) !== (next?.start ?? null);
  return {
    added: [...n].filter((k) => startChanged || !p.has(k)).sort(),
    removed: [...p].filter((k) => startChanged || !n.has(k)).sort(),
    startChanged,
  };
}

export const REFUND_FREE_BELOW_RENOWN = 10;
export const REFUND_SILVER_PER_STAR = 10;
export const FIRM_RESPEC_GOLD = 10_000;
export const refundSilver = (removed, renown) => (clampInt(renown ?? 1, 1, FIRM_RENOWN_MAX) < REFUND_FREE_BELOW_RENOWN ? 0 : Math.max(0, removed | 0) * REFUND_SILVER_PER_STAR);

export function totals(tree) {
  /** @type {Record<string, number>} */
  const out = {};
  if (!tree?.start) return out;
  for (const k of [tree.start, ...(tree.keys ?? [])]) {
    const n = firmNode(k);
    if (!n) continue;
    for (const [s, v] of Object.entries(n.stats)) out[s] = (out[s] ?? 0) + v;
  }
  return out;
}
export const isPrice = (key, v) => (/Taken$/.test(key) ? v > 0 : v < 0);
export function treeParts(tree) {
  /** @type {Record<string, number>} */
  const gains = {};
  /** @type {Record<string, number>} */
  const prices = {};
  if (!tree?.start) return { gains, prices };
  for (const k of [tree.start, ...(tree.keys ?? [])]) {
    const n = firmNode(k);
    if (!n) continue;
    for (const [s, v] of Object.entries(n.stats)) { const to = isPrice(s, v) ? prices : gains; to[s] = (to[s] ?? 0) + v; }
  }
  return { gains, prices };
}
export const PRICES = Symbol('firmament prices');
const pricesOf = (c) => /** @type {Record<string, number>} */ (/** @type {any} */ (c)?.[PRICES] ?? {});
export function capped(raw) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    const d = statDef(k);
    if (!d || !Number.isFinite(v) || v === 0) continue;
    out[k] = Math.max(d.min, Math.min(d.max, v));
  }
  return Object.freeze(out);
}
export function treeStats(tree) {
  const { gains, prices } = treeParts(tree);
  /** @type {Record<string, number>} */
  const out = {};
  /** @type {Record<string, number>} */
  const paid = {};
  for (const k of new Set([...Object.keys(gains), ...Object.keys(prices)])) {
    const d = statDef(k);
    if (!d) continue;
    const g = Math.max(d.min, Math.min(d.max, gains[k] ?? 0));
    const v = Math.max(d.min, Math.min(d.max, g + (prices[k] ?? 0)));
    if (v !== 0 && Number.isFinite(v)) out[k] = v;
    if (prices[k] && v - g) paid[k] = v - g;
  }
  Object.defineProperty(out, PRICES, { value: Object.freeze(paid) });
  return Object.freeze(out);
}
export function overCap(raw) {
  const out = [];
  for (const [k, v] of Object.entries(raw ?? {})) {
    const d = statDef(k);
    if (d && (v > d.max || v < d.min)) out.push({ key: k, raw: v, held: Math.max(d.min, Math.min(d.max, v)) });
  }
  return out;
}

export const yieldPct = (c, profession) => c[`yield.${profession}`] ?? 0;
export const xpPct = (c, profession) => {
  const base = c[`xp.${profession}`] ?? 0;
  const pace = /** @type {Record<string, number>} */ (CRAFT_PACE)[trackOf(profession)] ?? 1;
  return pace === 1 ? base : Math.round((100 + base) * pace - 100);
};
export function scaleQty(qty, pct, roll) {
  const q = Math.max(0, Math.trunc(Number(qty) || 0));
  if (!q || !pct) return q;
  const exact = (q * (100 + pct)) / 100;
  const whole = Math.floor(exact);
  return Math.max(1, whole + (roll < exact - whole ? 1 : 0));
}
export const scaleXp = (xp, pct) => Math.max(0, Math.floor((Math.max(0, Number(xp) || 0) * (100 + (pct || 0))) / 100));

export const FIRM_KEYS_MAX = FIRM_NODES.size;
export const packTree = (tree) => (tree?.start ? `${tree.start}|${cleanKeys(tree.keys).join(',')}` : '');
export function unpackTree(s) {
  if (typeof s !== 'string' || !s) return { start: null, keys: [] };
  const bar = s.indexOf('|');
  const start = bar < 0 ? s : s.slice(0, bar);
  if (!isStart(start)) return { start: null, keys: [] };
  const keys = cleanKeys(bar < 0 ? [] : s.slice(bar + 1).split(','));
  const reached = reachFrom(start, new Set(keys));
  return { start, keys: keys.filter((k) => reached.has(k)) };
}

// A build code holds the star set as bits over the sorted keys.
// SKY_TAG hashes those keys, so a code from another sky is refused.
const SKY_KEYS = [...FIRM_NODES.keys()].sort();
const SKY_INDEX = new Map(SKY_KEYS.map((k, i) => [k, i]));
export const SKY_TAG = (() => {
  let h = 0x811c9dc5;
  for (const ch of SKY_KEYS.join(',')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h >>> 16).toString(16).padStart(4, '0');
})();
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+';
export const BUILD_CODE_RE = /^FIRM-([0-9a-f]{4})-([A-Za-z0-9+.-]{0,120})$/;
export function buildCode(tree) {
  if (!tree?.start || !isStart(tree.start)) return null;
  const bits = new Uint8Array(Math.ceil(SKY_KEYS.length / 6));
  for (const k of [tree.start, ...cleanKeys(tree.keys)]) { const i = SKY_INDEX.get(k); bits[Math.floor(i / 6)] |= 1 << (i % 6); }
  let end = bits.length;
  while (end > 0 && bits[end - 1] === 0) end--;
  const raw = [...bits.slice(0, end)].map((b) => B64[b]).join('');
  return `FIRM-${SKY_TAG}-${raw.replace(/A{3,63}/g, (run) => `.${B64[run.length]}`)}`;
}
export function treeOfCode(code) {
  const m = BUILD_CODE_RE.exec(String(code ?? '').trim());
  if (!m) return { error: 'build-code' };
  if (m[1] !== SKY_TAG) return { error: 'build-sky' };
  const raw = m[2].replace(/\.(.)/g, (_, n) => 'A'.repeat(Math.max(0, B64.indexOf(n))));
  if (raw.includes('.')) return { error: 'build-code' };
  const keys = [];
  for (let c = 0; c < raw.length; c++) {
    const v = B64.indexOf(raw[c]);
    for (let b = 0; b < 6; b++) if (v & (1 << b)) { const k = SKY_KEYS[c * 6 + b]; if (!k) return { error: 'build-code' }; keys.push(k); }
  }
  const starts = keys.filter(isStart);
  if (starts.length !== 1) return { error: 'build-start' };
  return { tree: { start: starts[0], keys: keys.filter((k) => !isStart(k)).sort() } };
}

export const FIRM_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;
