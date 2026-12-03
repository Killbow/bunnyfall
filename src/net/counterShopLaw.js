// @ts-check
// Merchant's Counter, Phase B: a shop's level, upgrades, flex furniture and the draw inputs they feed. Pure rules the
// client and the account service both import; nothing here touches the UI or a database.

export const COUNTER_LEVEL_XP = Object.freeze([0, 1750, 5250, 8750, 14000]);
export const COUNTER_XP_DAY = 250;
export const COUNTER_REOPEN_S = 600;
export const COUNTER_SHELF_BASE = 60;
export const COUNTER_SHELF_STEP = 20;
const COUNTER_CAP_BASE = 50_000;
const COUNTER_CAP_STEP = 12_500;

/** The shop level 1-5 that this much experience reaches. @param {number} xp @returns {1 | 2 | 3 | 4 | 5} */
export function counterLevelOf(xp) {
  let level = 1;
  COUNTER_LEVEL_XP.forEach((at, i) => { if (Number(xp) >= at) level = i + 1; });
  return /** @type {1 | 2 | 3 | 4 | 5} */ (level);
}
/** The next level and the experience it needs, or null at level 5. @param {number} xp */
export function counterNextLevel(xp) {
  const level = counterLevelOf(xp);
  return level >= COUNTER_LEVEL_XP.length ? null : { level: level + 1, xp: COUNTER_LEVEL_XP[level] };
}
/** The most a shop of this level may sell in a UTC day. @param {number} level */
export const counterDayCap = (level) => COUNTER_CAP_BASE + COUNTER_CAP_STEP * (Math.max(1, Math.min(5, Math.trunc(level) || 1)) - 1);

/** Shop experience of one settled sale: 1 per 100 gold, half again at or above worth. @param {number} price @param {number} pct */
export const counterSaleXp = (price, pct) => {
  const base = Math.floor(Math.max(0, Number(price) || 0) / 100);
  return pct >= 100 ? Math.floor(base * 1.5) : base;
};
/** Experience a live streak adds when the shift ends. @param {number} gold */
export const counterStreakXp = (gold) => Math.floor(Math.max(0, Number(gold) || 0) / 1000);
/** League reputation a live streak of n sales adds when the shift ends. @param {number} n */
export const counterStreakRep = (n) => (n >= 2 ? Math.min(5, n) : 0);

/** Clamps experience to the house's daily limit; a new UTC day starts the count over.
 *  @param {{ xpDay: number, xpToday: number }} shop @param {number} day @param {number} xp */
export function counterXpAdd(shop, day, xp) {
  const used = shop?.xpDay === day ? Math.max(0, Number(shop.xpToday) || 0) : 0;
  const add = Math.max(0, Math.min(Math.floor(Number(xp) || 0), COUNTER_XP_DAY - used));
  return { add, xpDay: day, xpToday: used + add };
}

/** @typedef {{ id: string, name: string, level: number, gold: number, requires: string | null }} CounterUpgrade */
/** @type {(id: string, name: string, level: number, gold: number, requires?: string | null) => Readonly<CounterUpgrade>} */
const upgrade = (id, name, level, gold, requires = null) => Object.freeze({ id, name, level, gold, requires });
export const COUNTER_UPGRADES = Object.freeze([
  upgrade('customers1', 'More customers I', 2, 20_000),
  upgrade('clientele1', 'Better clientele I', 2, 40_000),
  upgrade('sign', 'Shop sign', 3, 80_000),
  upgrade('shelf1', 'More shelf I', 3, 60_000),
  upgrade('customers2', 'More customers II', 4, 150_000, 'customers1'),
  upgrade('clientele2', 'Better clientele II', 4, 200_000, 'clientele1'),
  upgrade('shelf2', 'More shelf II', 5, 450_000, 'shelf1'),
]);
/** @param {string} id */
export const counterUpgradeOf = (id) => COUNTER_UPGRADES.find((u) => u.id === id);
/** Why a house may not buy this upgrade now, or null. @param {{ level: number, owned: string[] }} shop @param {string} id */
export function counterUpgradeRefusal(shop, id) {
  const u = counterUpgradeOf(id);
  if (!u) return 'counter-no-upgrade';
  const owned = shop?.owned ?? [];
  if (owned.includes(id)) return 'counter-owned';
  if (!(Number(shop?.level) >= u.level)) return 'counter-level';
  if (u.requires && !owned.includes(u.requires)) return 'counter-requires';
  return null;
}
/** @param {string[]} owned @returns {6 | 8 | 10} */
export const counterCustomersFor = (owned) => (owned.includes('customers2') ? 10 : owned.includes('customers1') ? 8 : 6);
/** The draw's inputs from a house's upgrades. @param {string[]} owned @returns {{ clientele: 0 | 1 | 2, sign: boolean }} */
export const counterShopDraw = (owned) => ({
  clientele: owned.includes('clientele2') ? 2 : owned.includes('clientele1') ? 1 : 0,
  sign: owned.includes('sign'),
});
/** The account's trader limit, from the shelf upgrades of its best house. @param {number} bestShelf */
export const counterShelfMax = (bestShelf) => COUNTER_SHELF_BASE + COUNTER_SHELF_STEP * Math.max(0, Math.min(2, Math.trunc(bestShelf) || 0));

/** @typedef {{ id: string, name: string, title: string, gold: number, model: number }} CounterFlex */
/** @type {(id: string, name: string, title: string, gold: number, model: number) => Readonly<CounterFlex>} */
const flex = (id, name, title, gold, model) => Object.freeze({ id, name, title, gold, model });
// Custom model ids, unused elsewhere; the art for them comes with a later task.
export const COUNTER_SIGN_MODEL = 991906;
export const COUNTER_FLEX = Object.freeze([
  flex('coinpiles', 'Coin piles', 'peddler', 10_000, 991900),
  flex('scales', "Merchant's scales", 'peddler', 25_000, 991901),
  flex('strongbox', 'Strongbox', 'shopkeeper', 50_000, 991902),
  flex('tapestry', 'Rich tapestry', 'shopkeeper', 75_000, 991903),
  flex('charter', 'League charter frame', 'tradesmerchant', 150_000, 991904),
  flex('gildedcounter', 'Gilded counter', 'merchantprince', 250_000, 991905),
]);
/** @param {string} id */
export const counterFlexOf = (id) => COUNTER_FLEX.find((f) => f.id === id);
/** The flex entry a decor piece is (the sign piece too), else null. @param {{ model?: number } | null | undefined} piece */
export function counterFlexForPiece(piece) {
  const model = piece?.model;
  if (model == null) return null;
  if (model === COUNTER_SIGN_MODEL) return { id: 'sign', model: COUNTER_SIGN_MODEL };
  return COUNTER_FLEX.find((f) => f.model === model) ?? null;
}
/** Why an account may not buy this flex piece now, or null. @param {{ titles: string[], owned: string[] }} acct @param {string} id */
export function counterFlexRefusal(acct, id) {
  const f = counterFlexOf(id);
  if (!f) return 'counter-no-flex';
  if ((acct?.owned ?? []).includes(id)) return 'counter-owned';
  if (!(acct?.titles ?? []).includes(f.title)) return 'counter-title';
  return null;
}

/** Ledger auras and the lifetime ledger total that earns each. @type {ReadonlyArray<readonly [string, number]>} */
export const COUNTER_AURAS = Object.freeze([
  /** @type {readonly [string, number]} */ (Object.freeze(['gildedledger', 2_000_000])),
  /** @type {readonly [string, number]} */ (Object.freeze(['goldenscales', 10_000_000])),
]);
/** @param {number} total @returns {string[]} */
export const counterAurasFor = (total) => COUNTER_AURAS.filter(([, n]) => Number(total) >= n).map(([a]) => a);
