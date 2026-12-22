// @ts-check
import { POTIONS, potionById, brewFirstPays, ingredientKeys } from './alchemyLaw.js';
import { DISHES, recipeById, RECIPES } from './recipeLaw.js';
import { material } from './nodeLaw.js';
import { TIER_RANKS, topTierOf, professionName, COUNTER_ONLY, EMBER_MADE } from './professionLaw.js';
import { renownRate } from './renown.js';
import { gateHash } from './gateLaw.js';
import { GUILD_FACTION_IDS, DIVINES } from '../guilds/guildFactions.js';
import { takeTradeGoods, tradeableRecord, recordCount } from './realmTradeLaw.js';
import { PROVENANCE_RE } from './recipeLaw.js';
import { MARKS_FAUCETS } from './marksLaw.js';
import { hallPosterName } from './npcChapterLaw.js';
import { UNYIELDED } from './marketLaw.js';
import { GROUP_TEMPLATE_INDICES } from '../items/itemTemplatesData.js';
import { isLocked } from '../items/itemLock.js';
import { t } from '../ui/textManager.js';

export const CRAFT_WRITS_PER_DAY = MARKS_FAUCETS.craftWrit.perDay;
export const CRAFT_WRIT_SLOTS = 3;
export const CRAFT_PAY_PCT = 150;
export const CRAFT_PAY_FLOOR = 20;
export const CRAFT_WRIT_PAY_MAX = 200;
export const NOVICE_YIELD = Object.freeze({ potion: 2, dish: 1, kit: 1 });
export const CRAFT_WRIT_SALT = 0x6c3a;
export const CRAFT_KINDS = Object.freeze({ potion: 'provisioning', dish: 'provisioning', kit: 'smithing' });

export const CRAFT_GUILDS = Object.freeze({
  potion: Object.freeze({
    healing: DIVINES.Stendarr, healTrue: DIVINES.Stendarr, cureDisease: DIVINES.Stendarr, curePoison: DIVINES.Stendarr, purification: DIVINES.Stendarr,
    orcStrength: GUILD_FACTION_IDS.FightersGuild, stamina: GUILD_FACTION_IDS.FightersGuild,
  }),
  dish: Object.freeze({ stew: GUILD_FACTION_IDS.FightersGuild, supper: GUILD_FACTION_IDS.FightersGuild, tart: DIVINES.Mara, feast: DIVINES.Mara }),
  kit: GUILD_FACTION_IDS.FightersGuild,
  potionDefault: GUILD_FACTION_IDS.MagesGuild,
});

export const WRIT_POTIONS = Object.freeze(POTIONS.filter((p) => brewFirstPays(p)));
export const WRIT_KITS = Object.freeze(RECIPES.filter((r) => r.product === 'kit' && !r.inputs.some((i) => UNYIELDED.includes(i.key) || EMBER_MADE.includes(i.key))));

/** @param {unknown} key */
export function craftProductOf(key) {
  if (typeof key !== 'string') return null;
  const [kind, id] = key.split(':');
  if (kind === 'potion') {
    const p = WRIT_POTIONS.find((x) => x.id === id);
    if (!p) return null;
    const cost = p.ingredients.reduce((s, t) => s + (cheapestValueOf(t) ?? Infinity), 0);
    const bought = p.ingredients.filter((t) => ingredientKeys(t).every((k) => COUNTER_ONLY.includes(k))).reduce((s, t) => s + (cheapestValueOf(t) ?? 0), 0);
    return Number.isFinite(cost) ? Object.freeze({ kind, key, id, name: p.name, tier: p.tier, rank: p.rank, cost, bought, faction: CRAFT_GUILDS.potion[/** @type {keyof typeof CRAFT_GUILDS.potion} */ (id)] ?? CRAFT_GUILDS.potionDefault }) : null;
  }
  if (kind === 'dish') {
    const d = DISHES.find((x) => x.id === id);
    if (!d) return null;
    const goods = [...d.inputs.map(([k, n]) => ({ key: String(k), n: Number(n) })), ...(d.herb != null ? [{ key: `p1:${d.herb}`, n: 1 }] : [])];
    return Object.freeze({ kind, key, id, name: d.name, tier: d.tier, rank: TIER_RANKS[d.tier - 1], ...costOf(goods), faction: CRAFT_GUILDS.dish[/** @type {keyof typeof CRAFT_GUILDS.dish} */ (id)] });
  }
  if (kind === 'kit') {
    const r = WRIT_KITS.find((x) => x.id === key);
    if (!r) return null;
    return Object.freeze({ kind, key, id, name: r.name, tier: r.tier, rank: r.rank, ...costOf(r.inputs), faction: CRAFT_GUILDS.kit });
  }
  return null;
}
function costOf(/** @type {ReadonlyArray<{ key: string, n: number }>} */ inputs) {
  const at = (/** @type {{ key: string, n: number }} */ i) => (material(i.key)?.value ?? 0) * i.n;
  return { cost: inputs.reduce((s, i) => s + at(i), 0), bought: inputs.filter((i) => COUNTER_ONLY.includes(i.key)).reduce((s, i) => s + at(i), 0) };
}
function cheapestValueOf(/** @type {number} */ templateIndex) {
  const vals = ingredientKeys(templateIndex).map((k) => material(k)?.value).filter((v) => Number.isFinite(v));
  return vals.length ? Math.min(.../** @type {number[]} */ (vals)) : null;
}

export function craftWritBaseQty(/** @type {{ kind: string, tier: number }} */ p) {
  if (p.kind === 'potion') return p.tier <= 2 ? 4 : p.tier <= 4 ? 3 : 2;
  if (p.kind === 'dish') return p.tier >= 6 ? 1 : 3;
  return p.tier <= 3 ? 3 : p.tier <= 5 ? 2 : 1;
}
export const craftWorth = (/** @type {{ kind: 'potion'|'dish'|'kit', tier: number, cost: number, bought?: number }} */ p, /** @type {number} */ qty) =>
  Math.max(CRAFT_PAY_FLOOR * p.tier, Math.ceil((qty * ((p.cost - (p.bought ?? 0)) * CRAFT_PAY_PCT + (p.bought ?? 0) * 100)) / (100 * NOVICE_YIELD[p.kind])));
export const CRAFT_WRIT_QTY_MAX = 20;
export const craftWritXp = (/** @type {number} */ pay) => 2 * pay;
export const craftWritRenown = (/** @type {number} */ pay) => renownRate(2 * pay);

/**
 * @param {string} key
 * @param {number} [qty]
 */
export function craftWritOf(key, qty) {
  const p = craftProductOf(key);
  if (!p) return null;
  let n = Number.isSafeInteger(qty) && /** @type {number} */ (qty) >= 1 ? Math.min(CRAFT_WRIT_QTY_MAX, /** @type {number} */ (qty)) : craftWritBaseQty(p);
  while (n > 1 && craftWorth(/** @type {any} */ (p), n) > CRAFT_WRIT_PAY_MAX) n--;
  const pay = Math.min(CRAFT_WRIT_PAY_MAX, craftWorth(/** @type {any} */ (p), n));
  return Object.freeze({ product: p.key, kind: p.kind, tier: p.tier, faction: p.faction, qty: n, pay, xp: craftWritXp(pay), renown: craftWritRenown(pay), track: CRAFT_KINDS[/** @type {keyof typeof CRAFT_KINDS} */ (p.kind)] });
}

export const craftWritId = (/** @type {number} */ day, /** @type {string} */ character, /** @type {number} */ slot) => `k:${day}:${character}:${slot}`;
export const CRAFT_WRIT_ID_RE = /^k:\d{1,7}:r[0-9a-f]{20}:[0-2]$/;

export function craftWritChoices(/** @type {'potion'|'dish'|'kit'} */ kind, /** @type {number} */ rank) {
  const top = topTierOf(Math.max(0, Math.trunc(Number(rank) || 0)));
  const all = kind === 'potion' ? WRIT_POTIONS.map((p) => `potion:${p.id}`) : kind === 'dish' ? DISHES.map((d) => `dish:${d.id}`) : WRIT_KITS.map((r) => r.id);
  const open = all.map(craftProductOf).filter((p) => !!p && p.tier <= top);
  const best = Math.max(0, ...open.map((p) => /** @type {any} */ (p).tier));
  return open.filter((p) => /** @type {any} */ (p).tier >= best - 2).map((p) => /** @type {any} */ (p).key);
}

export const CRAFT_WRIT_SEED_RE = /^[A-Za-z0-9_-]{16,64}$/;

// Draws are keyed by the account's id, never a character's, so an account cannot pick among its characters' draws.
/**
 * @param {number} day
 * @param {unknown} account
 * @param {{ provisioning?: number, smithing?: number, smithed?: boolean }|null} [ranks]
 */
export function craftWritsFor(day, account, ranks = {}) {
  if (!Number.isSafeInteger(day) || typeof account !== 'string' || !CRAFT_WRIT_SEED_RE.test(account)) return [];
  const { provisioning = 0, smithing = 0, smithed = false } = ranks ?? {};
  const id = [...account].map((ch) => ch.charCodeAt(0));
  const roll = (/** @type {number} */ slot) => gateHash(CRAFT_WRIT_SALT, day, ...id, slot) / 4294967296;
  const pick = (/** @type {string[]} */ from, /** @type {number} */ slot) => from[Math.min(from.length - 1, Math.floor(roll(slot) * from.length))];
  const potions = craftWritChoices('potion', provisioning);
  const first = pick(potions, 0);
  const third = smithed ? pick(craftWritChoices('kit', smithing), 2) : pick(potions.length > 1 ? potions.filter((k) => k !== first) : potions, 2);
  return [first, pick(craftWritChoices('dish', provisioning), 1), third]
    .map((key, slot) => ({ slot, w: craftWritOf(key) }))
    .filter((x) => !!x.w)
    .map(({ slot, w }) => ({ slot, .../** @type {any} */ (w) }));
}

export function pieceAnswers(/** @type {string} */ product, /** @type {unknown} */ recipe) {
  const p = craftProductOf(product);
  if (!p || p.kind === 'potion' || typeof recipe !== 'string') return false;
  return p.kind === 'dish' ? recipeById(recipe)?.kind === 'dish' && recipe.startsWith(`${p.id}:`) : recipe === p.key;
}
export const writPotionKey = (/** @type {string} */ product) => {
  const p = craftProductOf(product);
  return p?.kind === 'potion' ? potionById(p.id)?.key ?? null : null;
};

const POTION_BOTTLE = GROUP_TEMPLATE_INDICES.UselessItems1[1];
const mayGo = (/** @type {any} */ rec) => tradeableRecord(rec) && !isLocked(rec);
const bottleOf = (/** @type {any} */ rec, /** @type {number} */ key) => rec?.group === 'UselessItems1' && rec.templateIndex === POTION_BOTTLE
  && Number.isSafeInteger(rec.potionRecipeKey) && rec.potionRecipeKey === key && !(Array.isArray(rec.prov?.t) && rec.prov.t.length > 1) && mayGo(rec);
export const writDishTemplate = (/** @type {string} */ product) => {
  const p = craftProductOf(product);
  return p?.kind === 'dish' ? DISHES.find((d) => d.id === p.id)?.templateIndex ?? null : null;
};
// Pot dishes share the classic dish templates (provisionLaw.js dishTemplateOf), so a writ also reads the dish's kind
// from its name: a herb Pottage or a Tea is not a Hunter's Stew or an Orchard Tart.
const POT_WRIT_NOUN = Object.freeze({ 685: 'Stew', 686: 'Supper', 687: 'Tart' });
const potDishKindOk = (/** @type {any} */ rec, /** @type {number} */ tpl) => (tpl === 688 ? rec.prov.party === true
  : rec.prov.party !== true && typeof rec.name === 'string' && rec.name.split(' ').at(-1) === POT_WRIT_NOUN[/** @type {685|686|687} */ (tpl)]);
const potDishOf = (/** @type {any} */ rec, /** @type {number} */ tpl) => rec?.prov?.k === 'd' && rec.templateIndex === tpl && potDishKindOk(rec, tpl) && mayGo(rec);
function countOut(/** @type {any[]} */ list, /** @type {(rec: any) => boolean} */ ok, /** @type {number} */ qty, /** @type {(rec: any) => number} */ rankOf = () => 0) {
  const order = list.map((rec, at) => ({ rec, at })).filter((x) => ok(x.rec)).sort((a, b) => rankOf(a.rec) - rankOf(b.rec) || a.at - b.at);
  const out = [];
  let left = qty;
  for (const { rec, at } of order) {
    if (left <= 0) break;
    const n = Math.min(left, recordCount(rec));
    out.push({ at, n });
    left -= n;
  }
  return left > 0 ? null : out;
}
export const pieceOf = (/** @type {any} */ rec, /** @type {string} */ product) => typeof rec?.provenance === 'string' && mayGo(rec) && pieceAnswers(product, rec?.recipe);
/**
 * @param {any[]} items
 * @param {{ product: string, qty: number }} w
 * @param {unknown} [pieces]
 */
export function craftGoodsPick(items, w, pieces = null) {
  const list = Array.isArray(items) ? items : [];
  const key = writPotionKey(w.product);
  if (key != null) return countOut(list, (rec) => bottleOf(rec, key), w.qty, (rec) => (rec.potent ? 1 : 0));
  const tpl = pieces == null ? writDishTemplate(w.product) : null;
  if (tpl != null) return countOut(list, (rec) => potDishOf(rec, tpl), w.qty);
  if (!Array.isArray(pieces) || pieces.length !== w.qty || new Set(pieces).size !== pieces.length || !pieces.every((p) => typeof p === 'string' && PROVENANCE_RE.test(p))) return null;
  const out = [];
  for (const pv of pieces) {
    const at = list.findIndex((rec) => rec?.provenance === pv && pieceOf(rec, w.product));
    if (at < 0) return null;
    out.push({ at, n: 1 });
  }
  return out;
}
export function craftGoodsHeld(/** @type {any[]} */ items, /** @type {{ product: string }} */ w) {
  const list = Array.isArray(items) ? items : [];
  const key = writPotionKey(w.product);
  if (key != null) return list.filter((rec) => bottleOf(rec, key)).reduce((s, rec) => s + recordCount(rec), 0);
  return list.filter((rec) => pieceOf(rec, w.product)).length + craftPotHeld(list, w);
}
export function craftPotHeld(/** @type {any[]} */ items, /** @type {{ product: string }} */ w) {
  const tpl = writDishTemplate(w.product);
  if (tpl == null) return 0;
  return (Array.isArray(items) ? items : []).filter((rec) => potDishOf(rec, tpl)).reduce((s, rec) => s + recordCount(rec), 0);
}
/**
 * @param {any} save
 * @param {{ product: string, qty: number }} w
 * @param {unknown} [pieces]
 */
export function takeCraftGoods(save, w, pieces = null) {
  const items = Array.isArray(save?.items) ? save.items : null;
  if (!items) return null;
  const pick = craftGoodsPick(items, w, pieces);
  if (!pick) return null;
  const offered = pick.map(({ at, n }) => {
    const rec = JSON.parse(JSON.stringify(items[at]));
    if (items[at].stackCount !== undefined || n > 1) rec.stackCount = n;
    return rec;
  });
  return takeTradeGoods(save, { items: offered, gold: 0 }, pick.map((x) => x.at));
}

export function craftCountText(/** @type {string} */ product, /** @type {number} */ qty) {
  const p = craftProductOf(product);
  if (!p) return String(qty);
  if (p.kind === 'potion') return t('prof.craftWrit.countPotion', '{n, plural, one {a Potion of {name}} other {# Potions of {name}}}', { n: qty, name: p.name });
  if (p.kind === 'dish') return t('prof.craftWrit.countDish', '{n, plural, one {a {name}} other {# servings of {name}}}', { n: qty, name: p.name });
  return t('prof.craftWrit.countKit', '{n, plural, one {one {name}} other {# {name}s}}', { n: qty, name: p.name });
}
export const craftGuildName = (/** @type {number} */ faction) => hallPosterName(faction) ?? 'guild';
export const craftNeedText = (/** @type {{ product: string, qty: number, faction: number }} */ w) =>
  t('prof.craftWrit.need', 'The {guild} asks you for {count}', { guild: craftGuildName(w.faction), count: craftCountText(w.product, w.qty) });
export function craftMadeText(/** @type {string} */ product) {
  const p = craftProductOf(product);
  if (p?.kind === 'potion') return t('prof.craftWrit.madePotion', 'Must be brewed by you. Delivery takes the bottles from your pack.');
  if (p?.kind === 'dish') return t('prof.craftWrit.madeDish', 'Must be cooked by you and never sold. Delivery takes the servings from your pack.');
  return t('prof.craftWrit.madeKit', 'Must be crafted by you and never sold. Delivery takes the kits from your pack.');
}
export const craftPayText = (/** @type {{ pay: number, xp: number, renown: number, faction: number, track: string }} */ w) =>
  t('prof.craftWrit.pay', 'Pays {pay, number} Imperial Argents, {xp, number} {track} experience, {renown, number} Renown, and standing with the {guild}',
    { pay: w.pay, xp: w.xp, track: professionName(w.track), renown: w.renown, guild: craftGuildName(w.faction) });
export function craftHeldText(/** @type {{ kind: string }} */ w, /** @type {{ pack: number, made: number }} */ h) {
  return w.kind === 'potion'
    ? t('prof.craftWrit.heldPotion', '{made, number} brewed by you, {pack, number} in your pack', { made: h.made, pack: h.pack })
    : t('prof.craftWrit.heldPiece', '{made, number} of your own in your pack', { made: h.made });
}
export function craftShortText(/** @type {{ kind: string, qty: number }} */ w, /** @type {{ pack: number, made: number }} */ h) {
  if (w.kind === 'potion') {
    if (h.made < w.qty) return t('prof.craftWrit.shortBrew', 'Brew {n, number} more yourself at an alchemy station or in the cauldron with only this trait. Found, bought, or mixed bottles don\'t count', { n: w.qty - h.made });
    return t('prof.craftWrit.shortCarry', 'Carry {n, number} more of these bottles in your pack', { n: w.qty - h.pack });
  }
  if (w.kind === 'dish') return t('prof.craftWrit.shortDish', 'Make {n, number} more yourself, at a fire or in the pot. Dishes you bought or sold don’t count', { n: w.qty - h.made });
  return t('prof.craftWrit.shortMake', 'Make {n, number} more yourself. Pieces you bought or sold don’t count', { n: w.qty - h.made });
}
export function craftFilledText(/** @type {{ faction: number, track: string }} */ w, /** @type {any} */ d) {
  const guild = craftGuildName(w.faction);
  if (!d || !Number.isSafeInteger(d.pay)) return t('prof.craftWrit.delivered', 'Delivered to the {guild}.', { guild });
  return t('prof.craftWrit.filled', 'The {guild} thanks you: {pay, number} Imperial Argents, {xp, number} {track} experience, and {renown, number} Renown.',
    { guild, pay: d.pay, xp: Number(d.xp ?? 0), track: professionName(w.track), renown: Number(d.renown?.credited ?? 0) });
}
