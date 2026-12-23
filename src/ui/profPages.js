import { upgradeArgents } from '../net/gearUpgradeLaw.js';
import { upgradeSelect } from './upgradeSelect.js';
// @ts-check
import { clampCarried, carriedTotal, DEPOSIT_MAX, BAG_WORDS } from '../net/bagLaw.js';
import {
  PROFESSIONS, SPECIALISATIONS, SPEC_RANKS, RESPEC, xpForRank, rankName, PROF_RANK_MAX, TIER_RANKS, specTrialShown, SOULBINDER,
  MATERIAL_FAMILIES, HIGH_HIDES_PER_DAY, WITHDRAW_MAX, professionName, SMELT_RECIPES, SMELT_MAX, FORGE_FEE,
  withdrawable, stockOf, STOCK_MAX, BURN_RECIPES, SAW_RECIPES, WORKBENCH_FEE, WOODS, workPer, workSpecRank, CURE_RECIPES,
  WEAVE_RECIPES, SPIN_RECIPES, LINEN, LOOM_FEE, WEAVERS_STOCK, STANDARD_SILK,
  gemGradeOfKey,
  MASON_RECIPES, MASON_FEE, workOpen,
  JEWEL_FEE,
  ALCHEMY_FEE, ENCHANT_FEE, TRANSMUTE_RECIPES, TRANSMUTER, APOTHECARY_STOCK, DISTIL_RECIPES, DISTIL_IN,
  STORES_MAX, ARCANE_ESSENCE,
  smeltRecipe,
  trackOf, disciplinesOf, disciplineName, specDiscipline,
  SURVEYOR, specOf,
  craftLimitOf,
} from '../net/professionLaw.js';
import { xpPct } from '../net/firmament/firmamentLaw.js';
import { GEM_GRADES } from '../items/gemGrades.js';
import { firmamentStats } from '../characters/firmamentLive.js';
import { craftworkPct, FOCUS_TRACKS } from '../net/craft/craftLaw.js';
import {
  POTIONS, brewKeys, brewSpends, brewCount, potentChance, potentPct, potentLasts, potentAble, brewXp, brewFirstXp, ingredientKeys, DISTILLER, POTENT,
  enchantDiscountPct, DISENCHANTER, disenchantXp, essenceOf,
  piecePoints, ESSENCE_POINTS,
} from '../net/alchemyLaw.js';
import {
  RECIPES, recipeOpen, qualityOdds, QUALITY_NAMES, HEAT_ACT, takesQuality, rollsQuality, recipeInputs, takesHeartwood, PLANE_ACT, STITCH_ACT,
  GARMENT_DYES, MASONRY_RECIPES, CHISEL_ACT, chiselStrikes, chiselMarkS, SCULPTOR,
  COOKING_RECIPES, dishOf, dishEffectText, dishHand, craftCount, cookXp, panCount, panWindow, HAND_PROVISIONER,
  JEWELCRAFTING_RECIPES, JEWEL_PIECES, jewelBases, jewelHand, jewelPointsPct, jewelPoints, takesCracked, masterworkSpec, facetCount,
  facetWindow, LAPIDARY, JEWEL_HAND_GOLDSMITH, JEWEL_HAND_GEMCUTTER, gemWord,
  recipeById,
  counterMade,
  patternsOf,
} from '../net/recipeLaw.js';
import { craftXpLine, dishFirstLine, masonWorksFirstLine, capLine, paidXp } from './craftXpWords.js';
import {
  STATION_TRACKS, CRAFT_TRACKS, trackBar, toNextWords, firstStanding, firstsLine, firstBadge, recipeFirstOwed, workFirstOwed, brewFirstOwed,
  owedOpenFirsts, owedName, xpSources, gradeNote, madeShown,
} from './craftHall.js';
import { temperableRecipe, temperCost, temperXp, REFORGE_RANK, REFORGE_ESSENCE, reforgeEssence, temperCap } from '../net/temperLaw.js';
import { reforgeChoices, affixLabel } from '../items/lootRarity.js';
import { drawMasterBox, resetMasterBoxes } from './masterBox.js';
import { createStitchAct } from '../professions/stitchAct.js';
import { createChiselAct } from '../professions/chiselAct.js';
import { createPanAct } from '../professions/panAct.js';
import { createFacetAct } from '../professions/facetAct.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { itemLongName } from '../items/itemInfo.js';
import { tradeRefusal } from '../trade/tradePack.js';
import { isLocked } from '../items/itemLock.js';
import { DYE_NAMES } from '../characters/dyes.js';
import { isTextEntryTarget, isDomControlTarget } from './input.js';
import { drawBench, drawFocus } from './craftWindow.js';
import { drawProvPage } from './provisioning/provPage.js';
import { createHeatAct } from '../professions/heatAct.js';
import { createPlaneAct } from '../professions/planeAct.js';
import { material, groundWitnessed } from '../net/nodeLaw.js';
import { marksText } from '../net/marksLaw.js';
import { accountRefusalText } from '../net/accountClient.js';
import { chainPlan, chainNeeded, chainYield, storesRoom } from '../net/chainLaw.js';
import { getPref, setPref } from './uiPrefs.js';
import { pictureNode } from './menuGlyphs.js';
import { t, localizedText, formatMessage, formatNumber, intlLocale } from './textManager.js';
import { capturePointer } from './pointerCapture.js';
import { pricedStation, recipeValue } from '../professions/craftFees.js';
import { skillPinToggle } from './skillPinToggle.js';
import { profPinKey } from '../characters/skillPins.js';

/** @typedef {object} ProfPagesProvider
 * @property {any} book
 * @property {(key: string) => string} name
 * @property {(key: string, wake: () => void) => ({ src: string, w: number, h: number }|null)} [picture]
 * @property {(key: string, qty: number) => Promise<{ ok: boolean, text: string }>} withdraw
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [forge]
 * @property {(recipe: string, count: number, opts?: { clean?: boolean }) => Promise<{ ok: boolean, text: string }>} [smelt]
 * @property {() => Promise<any>} [settle]
 * @property {(recipe: string, opts: { clean: boolean, heartwood?: boolean, dye?: number|null, cracked?: boolean, master?: string[] }) => Promise<{ ok: boolean, text: string }>} [craft]
 * @property {(material: string, qty: number, counter?: string) => Promise<{ ok: boolean, text: string }>} [stock]
 * @property {() => number} [heatBand]
 * @property {() => ({ kind: 'shop'|'home', fee: number, who?: string, yard?: boolean }|null)} [workbench]
 * @property {() => number} [planeBand]
 * @property {() => any} [reforgeKit]
 * @property {() => number} [purse]
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [loom]
 * @property {() => number} [stitchBand]
 * @property {() => 'MensClothing'|'WomensClothing'} [clothing]
 * @property {() => (number|null)} [marks]
 * @property {() => boolean} [marksOpen]
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [mason]
 * @property {() => number} [chiselBand]
 * @property {() => ({ kind: 'fire', fee: number }|null)} [fire]
 * @property {() => number} [panBand]
 * @property {() => boolean} [skillet]
 * @property {() => number} [cookSteps]
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [jeweller]
 * @property {() => number} [facetBand]
 * @property {() => number} [jewelSteps]
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [alchemy]
 * @property {(potion: string, keys: string[]) => Promise<{ ok: boolean, text: string }>} [brew]
 * @property {() => number} [alchemySteps]
 * @property {() => ({ kind: 'shop'|'home', fee: number }|null)} [enchanter]
 * @property {() => Array<{ provenance: string, name: string, points: number, essence: number, recipe?: string }>} [disenchantable]
 * @property {(provenance: string) => Promise<{ ok: boolean, text: string }>} [disenchant]
 * @property {(where: 'anvil'|'loom') => Array<{ item: any, name: string, recipe: string, quality: number, provenance: string|null }>} [temperable]
 * @property {(offer: { item: any, name: string, recipe: string, quality: number, provenance: string|null }) => Promise<{ ok: boolean, text: string }>} [temper]
 * @property {() => Array<{ item: any, name: string, tier: string, fee: number, lines: Array<{ index: number, text: string }> }>} [reforgeable]
 * @property {(offer: { item: any, name: string, tier: string }, index: number, choice: any) => Promise<{ ok: boolean, text: string }>} [essenceReforge]
 * @property {(plan: { material: string, qty: number, order: string }[]) => Promise<{ ok: boolean, text: string, kept?: boolean }[]>} [deposit]
 * @property {() => boolean} [inTown]
 * @property {(key: string) => number} [room]
 * @property {(key: string) => number} [carriedHeld]
 * @property {() => string[]} [heldKeys]
 * @property {(key: string) => number} [counterHeld]
 * @property {() => ({ has: boolean, kg: number, max: number, count?: number })} [bag]
 * @property {() => ({ moved: number, left: number })} [emptyBag] */
let _provider = /** @type {ProfPagesProvider|null} */ (null);
const workOf = (/** @type {any} */ book, /** @type {string} */ k) => (typeof book?.workable === 'function' ? book.workable(k) : book.held(k));
export function setProfessionsPages(p) { _provider = p ?? null; }
export const profProvider = () => _provider;
export const profBookNow = () => (_provider?.book?.state?.open === true ? _provider.book : null);
const LATER_WORDS = Object.freeze({
  get SEAT2() { return t('prof.page.later.seat2', 'Coming with sieges'); }, get SEAT2b() { return t('prof.page.later.seat2b', 'Coming with fortifications'); },
  get 'two-colour'() { return t('prof.page.later.twoColour', 'Coming when cloth can take a second dye'); },
  get wagon() { return t('prof.page.later.wagon', 'Coming when wagons can be upgraded'); },
});
export const profPagesShown = () => !!_provider && _provider.book?.state?.open === true;
export const forgeOffered = () => profPagesShown();
export const FORGE_COLD_LINE = 'The forge is cold. Smelting is done online, from your Crafting page.';
export const forgeColdLine = () => t('prof.page.cold.forge', FORGE_COLD_LINE);
export const PROF_STATIONS = Object.freeze(['forge', 'workbench', 'loom', 'mason', 'jeweller']);
export const WORKBENCH_COLD_LINE = 'The workbench is bare. Carpentry is done online, from your Crafting page.';
export const LOOM_COLD_LINE = 'The loom is still. Outfitting is done online, from your Crafting page.';
export const MASON_COLD_LINE = 'The mason\'s bench is idle. Masonry is done online, from your Crafting page.';
export const JEWEL_COLD_LINE = 'The jeweler\'s bench is bare. Jewelcrafting is done online, from your Crafting page.';
export const stationColdLine = (station) => (station === 'workbench' ? t('prof.page.cold.workbench', WORKBENCH_COLD_LINE) : station === 'loom' ? t('prof.page.cold.loom', LOOM_COLD_LINE)
  : station === 'mason' ? t('prof.page.cold.mason', MASON_COLD_LINE) : station === 'jeweller' ? t('prof.page.cold.jeweller', JEWEL_COLD_LINE) : forgeColdLine());
const wordRow = (id, label) => {
  const row = [id];
  Object.defineProperty(row, 1, { enumerable: true, get: label });
  return Object.freeze(row);
};
export const BENCH_NOTE = 'Pieces are made at the Bench now: stand at the station and open the Bench in the Crafting tab.';
export const STORES_ACT_STATIONS = Object.freeze({ alchemy: 'Brew', enchant: 'Disenchant' });
export const stationActLabel = (/** @type {string} */ kind) => (kind === 'alchemy' ? t('prof.page.stationAct.brew', '2: Brew (Provisioning page)')
  : kind === 'enchant' ? t('prof.page.stationAct.disenchant', '2: Disenchant (Crafting page)') : '');
let _storesFocus = /** @type {string|null} */ (null);
export function takeCraftStationFocus() { const focus = _storesFocus; _storesFocus = null; return focus; }
export function focusStoresStation(kind) { _storesFocus = typeof kind === 'string' ? kind : null; }
function stationHead(divider, words, kind) {
  const head = divider(words);
  head.id = `prof-station-${kind}`;
  if (_storesFocus === kind) {
    _storesFocus = null;
    globalThis.requestAnimationFrame?.(() => globalThis.document?.getElementById(head.id)?.scrollIntoView?.({ block: 'start' }));
  }
  return head;
}
export const PROF_PAGE_SECTIONS = Object.freeze([wordRow('professions', () => t('prof.page.rail.professions', 'Professions')), wordRow('crafting', () => t('prof.page.rail.crafting', 'Crafting')),
  wordRow('stores', () => t('prof.page.rail.stores', 'Stores'))]);
export const PROF_STATS_PAGES = Object.freeze(['professions', 'crafting']);
export function selectProfession(id) { if (PROFESSIONS.some((x) => x.id === trackOf(id))) { _sel = trackOf(id); _armed = null; } }
const STATION_FOCUS = Object.freeze([['forge', 'anvil'], ['workbench', 'workbench'], ['loom', 'loom'], ['mason', 'mason'], ['jeweller', 'jeweller'],
  ['alchemy', 'alchemy'], ['enchanter', 'enchant'], ['fire', 'fire']]);
export function stationHere() {
  const p = /** @type {any} */ (_provider);
  for (const [ask, focus] of STATION_FOCUS) if (typeof p?.[ask] === 'function' && p[ask]()) return focus;
  return null;
}
export function stationsHere() {
  const p = /** @type {any} */ (_provider);
  return new Set(STATION_FOCUS.filter(([ask]) => typeof p?.[ask] === 'function' && p[ask]()).map(([, focus]) => focus));
}
export function stationDoorAt(kind) { focusStoresStation(kind === 'forge' ? 'anvil' : kind); return 'crafting'; }
export function professionsKeyAt() {
  const here = stationHere();
  if (!here) return 'professions';
  focusStoresStation(here);
  return 'crafting';
}

let _sel = 'herbalism';
let _armed = null;

function utcMoment(ms) {
  try { return new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC', timeZoneName: 'short' }).format(new Date(ms)); } catch { return ''; }
}
let _armedFree = false;
let _profWord = null;
/** @template T @param {() => T | Promise<T>} ask @returns {Promise<T | null>} */
async function settle(ask) {
  try { return await ask(); } catch (e) { console.warn('[prof] the ask failed', e?.message ?? e); return null; }
}
const _stores = { family: null, query: '', sort: 'tier', picked: null, qty: 1, word: null, busy: false, settledAt: -Infinity, awayPick: null };
export const BAG_PAGE_WORDS = Object.freeze({
  noBag: 'You have no Materials Bag: what you gather goes into your pack. Every General Store sells one.',
  takenNote: 'A material you take out goes into your Materials Bag, then your pack. Put it back from your bag, pack or wagon in any town.',
  allIn: 'Put everything in',
  emptyBag: 'Empty your bag into your pack',
  emptied: (moved, left) => `${moved.toLocaleString('en-US')} moved into your pack.${left > 0 ? ` ${left.toLocaleString('en-US')} stay in your bag: your pack can carry no more.` : ''}`,
  storesFull: 'Your Stores can\'t hold any more of it.',
  kept: 'The counting-house is slow to answer. Your goods are on their way to the Stores.',
  allInDone: (n, refused = [], stop = null) => [
    `${n.toLocaleString('en-US')} put in the Stores.`,
    ...refused.map((r) => `${r.name}: ${r.text ?? t('prof.page.stores.notPutIn', 'could not be put in.')}`),
    ...(stop ? [stop] : []),
  ].join(' '),
  uncountedSplit: (n) => `${n.toLocaleString('en-US')} loose`,
  uncounted: 'Materials you loot or get from another player go into your Stores as loose goods. Crafting stations can use them, but writs, guild Stores, and the market only take what you gathered.',
  counterSplit: (n) => t('prof.page.stores.counterSplit', '{n, number} shop-bought', { n }),
  get counter() { return t('prof.page.stores.counter', "Materials bought at a shop counter can't go into your Stores. Crafting stations can still use them from your bag or pack."); },
});
export const storesRoomOf = (book, row) => Math.max(0, (book?.state?.caps?.stores ?? STORES_MAX) - ((row?.own | 0) + (row?.bought | 0) + (row?.gold | 0) + (row?.loose | 0)));
export function carryRows(book, carriedHeld, heldKeys = null, counterHeld = null) {
  const out = new Map();
  for (const [k, s] of book.state.stores) out.set(k, { ...s, carried: 0 });
  for (const k of new Set([...(book.state.carried?.keys?.() ?? []), ...(heldKeys?.() ?? [])])) {
    const held = carriedHeld?.(k) ?? 0;
    const n = carriedTotal(clampCarried(book.carried(k), held));
    const uncounted = heldKeys ? Math.max(0, held - Math.max(0, n)) : 0;
    const counter = Math.max(0, counterHeld?.(k) ?? 0);
    if (n <= 0 && uncounted <= 0 && counter <= 0) continue;
    const row = out.get(k) ?? { material: k, own: 0, bought: 0, carried: 0 };
    row.carried = Math.max(0, n);
    if (uncounted > 0) row.uncounted = uncounted;
    if (counter > 0) row.counter = counter;
    out.set(k, row);
  }
  return out;
}
const _forge = { counts: /** @type {Record<string, number>} */ ({}), busy: false, word: /** @type {string|null} */ (null) };
const _anvil = {
  family: 'weapons', pattern: /** @type {string|null} */ (null), madeOf: /** @type {string|null} */ (null), picked: /** @type {string|null} */ (null), act: /** @type {any} */ (null),
  busy: false, crafting: false, word: /** @type {string|null} */ (null), els: /** @type {any} */ (null), off: /** @type {(() => void)|null} */ (null),
  strike: /** @type {((e?: any) => void)|null} */ (null), heartwood: false,
  actRecipe: /** @type {string|null} */ (null), actWood: false,
};
const _bench = {
  family: 'staves', pattern: /** @type {string|null} */ (null), madeOf: /** @type {string|null} */ (null), picked: /** @type {string|null} */ (null), act: /** @type {any} */ (null),
  busy: false, crafting: false, word: /** @type {string|null} */ (null), counts: /** @type {Record<string, number>} */ ({}), heartwood: false,
  actRecipe: /** @type {string|null} */ (null), actWood: false,
};
const _loom = {
  family: 'leather', pattern: /** @type {string|null} */ (null), madeOf: /** @type {string|null} */ (null), clothing: /** @type {string|null} */ (null), picked: /** @type {string|null} */ (null),
  dye: /** @type {number|null} */ (null), act: /** @type {any} */ (null), busy: false, crafting: false, word: /** @type {string|null} */ (null),
  counts: /** @type {Record<string, number>} */ ({}), els: /** @type {any} */ (null), off: /** @type {(() => void)|null} */ (null),
  stitch: /** @type {((e?: any) => void)|null} */ (null),
  actRecipe: /** @type {string|null} */ (null), actDye: /** @type {number|null} */ (null),
};
const _mason = {
  picked: /** @type {string|null} */ (null), act: /** @type {any} */ (null), busy: false, crafting: false,
  word: /** @type {string|null} */ (null), counts: /** @type {Record<string, number>} */ ({}), els: /** @type {any} */ (null),
  off: /** @type {(() => void)|null} */ (null), strike: /** @type {((e?: any) => void)|null} */ (null),
  actWhat: /** @type {{ kind: 'work'|'carve', id: string, count: number }|null} */ (null),
};
const _cook = {
  pattern: /** @type {string|null} */ (null), madeOf: /** @type {string|null} */ (null),
  picked: /** @type {string|null} */ (null), act: /** @type {any} */ (null), crafting: false, word: /** @type {string|null} */ (null),
  els: /** @type {any} */ (null), off: /** @type {(() => void)|null} */ (null), take: /** @type {((e?: any) => void)|null} */ (null),
  actRecipe: /** @type {string|null} */ (null),
};
const _jewel = {
  piece: 'ring', base: 'silver', grade: 'plain', picked: /** @type {string|null} */ (null), heartwood: false, cracked: false,
  act: /** @type {any} */ (null), crafting: false, word: /** @type {string|null} */ (null), els: /** @type {any} */ (null),
  off: /** @type {(() => void)|null} */ (null), stop: /** @type {((e?: any) => void)|null} */ (null),
  actRecipe: /** @type {string|null} */ (null), actWood: false, actCracked: false,
};
const _alchemy = {
  picked: /** @type {string|null} */ (null), crafting: false, word: /** @type {string|null} */ (null),
  counts: /** @type {Record<string, number>} */ ({}), busy: false,
};
const _enchant = { armed: /** @type {string|null} */ (null), busy: false, word: /** @type {string|null} */ (null) };
const _temper = { busy: /** @type {any} */ (null), where: /** @type {string|null} */ (null), word: /** @type {string|null} */ (null) };
const _essReforge = { busy: /** @type {any} */ (null), word: /** @type {string|null} */ (null) };
let _workingOn = /** @type {string|null} */ (null);
// One act a page: two capture keydown listeners on the document would both act on one Space.
/** @param {object} me */
const handsAt = (me) => (me !== _anvil && (_anvil.act || _anvil.crafting) ? 'anvil' : me !== _bench && (_bench.act || _bench.crafting) ? 'workbench'
  : me !== _loom && (_loom.act || _loom.crafting) ? 'loom' : me !== _mason && (_mason.act || _mason.crafting) ? 'mason'
    : me !== _cook && (_cook.act || _cook.crafting) ? 'fire' : me !== _jewel && (_jewel.act || _jewel.crafting) ? 'jeweller' : null);
const handsLine = (at) => t('prof.page.hands', 'You are busy at the {at, select, anvil {anvil} workbench {workbench} loom {loom} mason {mason\'s bench} fire {fire} other {jeweler\'s bench}}. Finish there first.', { at });
const chaining = () => [_anvil, _bench, _loom, _mason, _jewel].some((s) => s.crafting && s.chained === true);
/** @param {Function} el
 * @param {string} word
 * @param {(e?: any) => void} press */
function actButton(el, word, press) {
  const b = el('button', 'act primary', word);
  b.type = 'button';
  let pointed = false;
  // Presses on pointer down, because a click arrives after the release and scores a tap late.
  b.onpointerdown = (e) => { e?.preventDefault?.(); pointed = true; press(e); };
  b.onclick = (e) => { if (pointed) { pointed = false; return; } press(e); };
  return b;
}
const pressLead = (e, frameAt) => (e && Number.isFinite(e.timeStamp) && Number.isFinite(frameAt) ? (e.timeStamp - frameAt) / 1000 : 0);
function actKey(e, ownButton, press) {
  if (isTextEntryTarget(e.target) || (isDomControlTarget(e.target) && e.target !== ownButton)) return;
  if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
  e.preventDefault?.(); e.stopImmediatePropagation?.(); e.stopPropagation?.();
  if (!e.repeat) press(e);
}
function purseShort(station, which) {
  const p = _provider;
  if (!station || station.kind !== 'shop' || !(station.fee > 0) || typeof p?.purse !== 'function') return null;
  const have = p.purse();
  if (have >= 1) return null;
  const a = { fee: station.fee, have };
  switch (which) {
    case 'forge': return t('prof.page.purse.forge', 'The smith charges at least 1 gold per smelt. You carry {have}.', a);
    case 'anvil': return t('prof.page.purse.anvil', 'The smith charges at least 1 gold per craft. You carry {have}.', a);
    case 'workbench': return t('prof.page.purse.workbench', 'The {who, select, carpenter {carpenter} other {furnisher}} charges at least 1 gold to craft or saw. You carry {have}.', { ...a, who: station.who ?? 'furnisher' });
    case 'loom': return t('prof.page.purse.loom', 'The tailor charges at least 1 gold per craft, cure, or weave. You carry {have}.', a);
    case 'mason': return t('prof.page.purse.mason', 'The mason charges at least 1 gold per cut, mix, or carving. You carry {have}.', a);
    case 'jeweller': return t('prof.page.purse.jeweller', 'The jeweler charges at least 1 gold per piece. You carry {have}.', a);
    case 'alchemy': return t('prof.page.purse.alchemy', 'The alchemist charges at least 1 gold per brew. You carry {have}.', a);
    case 'temperAnvil': return t('prof.page.purse.temperAnvil', 'The smith charges at least 1 gold per temper. You carry {have}.', a);
    case 'temperLoom': return t('prof.page.purse.temperLoom', 'The tailor charges at least 1 gold per temper. You carry {have}.', a);
    default: return t('prof.page.purse.enchanter', 'The enchanter charges at least 1 gold per piece. You carry {have}.', a);
  }
}
export const STOCK_STAYS_LINE = 'This stock stays in your Stores for use at the anvil and workbench.';
const stockStaysLine = () => t('prof.page.stores.stockStays', STOCK_STAYS_LINE);
export const SIEGE_STAYS_LINE = 'Siege works stay in your Stores. Deliver them to your guild\'s Siege Camp with a writ on a Notice Board\'s Work tab.';
const siegeStaysLine = () => t('prof.page.stores.siegeStays', SIEGE_STAYS_LINE);
export const ESSENCE_STAYS_LINE = 'Arcane Essence stays in your Stores and can\'t go to your pack. Sell it on the Market at a Merchants\' League hall.';
const essenceStaysLine = () => t('prof.page.stores.essenceStays', ESSENCE_STAYS_LINE);
const heatDownLine = () => t('prof.page.anvil.down', 'You let the ingot cool. Nothing is spent.');
const planeDownLine = () => t('prof.page.bench.down', 'You set the plane down. Nothing is spent.');
const needleDownLine = () => t('prof.page.loom.down', 'You set the needle down. Nothing is spent.');
const staysLine = (pick) => (pick.family === 'essences' ? essenceStaysLine() : pick.family === 'siege' ? siegeStaysLine() : stockStaysLine());
export function setDownProfAct() {
  if (_anvil.act) { _anvil.act.cancel(); endHeat(); _anvil.word = heatDownLine(); return true; }
  if (_bench.act) { _bench.act.cancel?.(); _bench.act = null; _bench.actRecipe = null; _bench.word = planeDownLine(); return true; }
  if (_loom.act) { _loom.act.cancel(); endStitch(); _loom.word = needleDownLine(); return true; }
  if (_mason.act) { _mason.act.cancel(); endChisel(); _mason.word = chiselDownLine(); return true; }
  if (_cook.act) { _cook.act.cancel(); endPan(); _cook.word = panDownLine(); return true; }
  if (_jewel.act) { _jewel.act.cancel(); endFacet(); _jewel.word = facetDownLine(); return true; }
  return false;
}
export const profActUnderWay = () => !!(_anvil.act || _bench.act || _loom.act || _mason.act || _cook.act || _jewel.act);
export function resetProfPages() {
  _armed = null; _profWord = null; _stores.word = null; _stores.picked = null; _stores.qty = 1; _forge.word = null; _forge.counts = {};
  endHeat(); _anvil.word = null; _anvil.picked = null; _anvil.heartwood = false;
  _bench.act?.cancel(); _bench.act = null; _bench.actRecipe = null; _bench.word = null; _bench.picked = null; _bench.counts = {}; _bench.heartwood = false;
  endStitch(); _loom.word = null; _loom.picked = null; _loom.counts = {}; _loom.dye = null;
  for (const st of [_anvil, _bench, _loom, _cook]) { st.pattern = null; st.madeOf = null; }
  endChisel(); _mason.word = null; _mason.picked = null; _mason.counts = {};
  endPan(); _cook.word = null; _cook.picked = null; _cook.crafting = false;
  _anvil.chained = _bench.chained = _loom.chained = _mason.chained = _jewel.chained = false;
  endFacet(); _jewel.word = null; _jewel.piece = 'ring'; _jewel.base = 'silver'; _jewel.grade = 'plain'; _jewel.picked = null; _jewel.crafting = false; _jewel.heartwood = false; _jewel.cracked = false;
  _alchemy.word = null; _alchemy.picked = null; _alchemy.crafting = false; _alchemy.counts = {};
  _enchant.word = null; _enchant.armed = null;
  resetMasterBoxes();
}

const UNLOCKS = Object.freeze({
  herbalism: () => [[t('prof.page.unlocks.herbalism1', 'Common herbs and food gathered with a Basket'), 1], [t('prof.page.unlocks.herbalism2', 'Uncommon herbs'), 2], [t('prof.page.unlocks.herbalism3', 'Rare herbs'), 3]],
  mining: () => [[t('prof.page.unlocks.mining1', 'Iron, Tin, Copper, Lead, and Sulphur, plus quarrying'), 1], [t('prof.page.unlocks.mining2', 'Lodestone, Mercury'), 2], [t('prof.page.unlocks.mining3', 'Silver and deep dungeon veins'), 3],
    [t('prof.page.unlocks.mining4', 'Gold, Moonstone, Dwarven Scrap'), 4], [t('prof.page.unlocks.mining5', 'Platinum, Mithril'), 5], [t('prof.page.unlocks.mining6', 'Adamantium, Ebony, Orichalcum'), 6]],
  logging: () => [[t('prof.page.unlocks.logging1', 'Pine'), 1], [t('prof.page.unlocks.logging2', 'Oak'), 2], [t('prof.page.unlocks.logging3', 'Cherry'), 3], [t('prof.page.unlocks.logging4', 'Teak'), 4],
    [t('prof.page.unlocks.logging5', 'Mahogany'), 5], [t('prof.page.unlocks.logging6', 'Ironwood, Ghostwood'), 6]],
  smithing: () => [[t('prof.page.unlocks.smithing1', 'Iron, plus the Wood-Axe, Pick-Axe, Sickle, and Skinning Knife'), 1], [t('prof.page.unlocks.smithing2', 'Steel, chain, and the Spade'), 2],
    [localizedText('silver', 'Silver'), 3], [t('prof.page.unlocks.smithing4', 'Elven, Dwarven'), 4], [localizedText('mithril', 'Mithril'), 5], [t('prof.page.unlocks.smithing6', 'Adamantium, Ebony, and Orcish, plus Warforged'), 6],
    [localizedText('daedric', 'Daedric'), 7]],
  carpentry: () => [[t('prof.page.unlocks.carpentry1', 'Pine: staves, bows, arrows, the Basket, and a plain single bed'), 1], [t('prof.page.unlocks.carpentry2', 'Oak: tables, chairs, and a plain double bed'), 2],
    [t('prof.page.unlocks.carpentry3', 'Cherry: a fancy single bed'), 3], [t('prof.page.unlocks.carpentry4', 'Teak: a fancy double bed'), 4], [t('prof.page.unlocks.logging5', 'Mahogany'), 5],
    [t('prof.page.unlocks.carpentry6', 'Ironwood, Ghostwood: staves and bows'), 6]],
  hunting: () => [[t('prof.page.unlocks.hunting1', 'Rat Pelt, Mudcrab Chitin'), 1], [t('prof.page.unlocks.hunting2', 'Bat Leather, Bear Hide, Wolf Pelt, Boar Hide'), 2], [t('prof.page.unlocks.hunting3', 'Tiger Pelt, Spider Silk'), 3],
    [t('prof.page.unlocks.hunting4', 'Scorpion Chitin, Slaughterfish Scales'), 4], [t('prof.page.unlocks.hunting5', 'Harpy Feathers, Dreugh Shell'), 5], [t('prof.page.unlocks.hunting6', 'Dragonling Scale'), 6]],
  outfitting: () => [[t('prof.page.unlocks.outfitting1', 'Linen clothing, Rat skins, and the Fishing-Net'), 1],
    [t('prof.page.unlocks.outfitting2', 'Cured Leather armor, Wool clothing, rugs and tapestries, and Bat, Bear, Wolf, and Boar skins'), 2],
    [t('prof.page.unlocks.outfitting3', 'Tiger skins'), 3], [t('prof.page.unlocks.outfitting4', 'Silk clothing'), 4],
    [t('prof.page.unlocks.outfitting5', 'Hardened Leather armor and Standard-bearer\'s Silk clothing (the silk comes from sieges)'), 5]],
  fishing: () => [[t('prof.page.unlocks.fishing1', 'Raw Fish in any water, extra fish from schools, Pearls or Slaughterfish at sea on witnessed ground, and trophies'), 1]],
  masonry: () => [[t('prof.page.unlocks.masonry1', 'Cut Stone, from Rough Stone'), 1], [t('prof.page.unlocks.masonry2', 'Mortar, from Sulphur, Lead, and Rough Stone'), 2]],
  cooking: () => [[t('prof.page.unlocks.cooking1', 'Hunter\'s Stew, Fisherman\'s Supper'), 1], [t('prof.page.unlocks.cooking2', 'Orchard Tart'), 2], [t('prof.page.unlocks.cooking6', 'Feast of the Hearth'), 6]],
  jewelcrafting: () => [[t('prof.page.unlocks.jewelcrafting1', 'Silver pieces and the Cloth Amulet'), 1], [t('prof.page.unlocks.jewelcrafting3', 'Gold pieces'), 3],
    [t('prof.page.unlocks.jewelcrafting5', 'Platinum pieces'), 5], [t('prof.page.unlocks.jewelcrafting6', 'The Wand, in Ironwood or Ghostwood'), 6]],
  alchemy: () => [1, 2, 3, 4, 5, 6, 7].map((tier) => [POTIONS.filter((p) => p.tier === tier).map((p) => p.name).join(', '), tier]),
});
/** @returns {ReadonlyArray<readonly [string, number]>|null} */
export function unlocksOf(track) {
  const of = disciplinesOf(track);
  if (of.length < 2) return UNLOCKS[track]?.() ?? null;
  return of.flatMap((d, i) => (UNLOCKS[d]?.() ?? []).map(([what, tier]) => ({ what: `${disciplineName(d)}: ${what}`, tier, i })))
    .sort((a, b) => a.tier - b.tier || a.i - b.i).map((u) => Object.freeze([u.what, u.tier]));
}
const PRACTISED = Object.freeze(['herbalism', 'mining', 'hunting', 'fishing', 'logging', 'smithing', 'building', 'outfitting', 'provisioning', 'enchanting']);
export const FISHING_HOW = 'Carry a Fishing-Net to fish in water or from a ship. Hold and release the use key to cast, then press it when the floats dip. Hold to raise the band and release to lower it, keeping the weight inside.';
const GATHER_HOW_HERBALISM = 'Press the use key at a wilderness herb patch. Common herbs need no tool, but others need a Sickle in your pack, hotbar, or quick slots. A Basket finds food. In your pack, a tool only shows where it works.';
const GATHER_HOW_MINING = 'Press the use key at a boulder or vein in the wilderness, or a vein in a dungeon. You need a Pick-Axe in your pack, hotbar, or quick slots. Used from your pack, the pick only shows where it works.';
const GATHER_HOW_LOGGING = 'Press the use key at a wilderness tree with a Wood-Axe in your pack, hotbar, or quick slots. Only some trees in each area can be felled each day. Used from your pack, the axe only shows where it works.';
export const GATHER_HOW = Object.freeze({ herbalism: GATHER_HOW_HERBALISM, mining: GATHER_HOW_MINING, logging: GATHER_HOW_LOGGING });
const gatherHow = (id) => (id === 'herbalism' ? t('prof.page.how.herbalism', GATHER_HOW_HERBALISM) : id === 'mining' ? t('prof.page.how.mining', GATHER_HOW_MINING)
  : id === 'logging' ? t('prof.page.how.logging', GATHER_HOW_LOGGING) : '');
export const MINING_GROUND_LINE = 'Veins give at most Silver until three different players with week-old accounts gather there. Then mountains add Gold, Platinum, and Mithril, and regional ore appears. Deep dungeon veins need no witnesses, except Moonstone. The world map shows each area\'s ore.';
const miningGroundLine = () => t('prof.page.how.miningGround', MINING_GROUND_LINE);
export const MINING_SURVEYOR_LINE = 'As a {name}, you need no witnesses: your veins can yield any ore the land holds, though regional ore still requires the other players.';
const miningSurveyorLine = () => t('prof.page.how.miningSurveyor', MINING_SURVEYOR_LINE, { name: specOf('mining', 100, SURVEYOR)?.name ?? '' });
export const STORES_EMPTY_CARRY_LINE = 'Your Stores are empty. Gathered materials go into your Materials Bag or pack until you deposit them in town.';
export const STORES_EMPTY_LINE = 'Your Stores are empty. What you gather online goes here: press the use key at an herb patch, tree, ore vein, boulder, slain creature, or water with a net. A tool used from your pack gathers nothing.';
const storesEmptyLine = () => t('prof.page.stores.empty', STORES_EMPTY_LINE);
const storesEmptyCarryLine = () => t('prof.page.stores.emptyCarry', STORES_EMPTY_CARRY_LINE);
export const ALCHEMY_HOW = 'Brew the 20 potion recipes on the Crafting page at an alchemy station in an Alchemist shop, a Mages Guild hall, or your home. Use carried or stored ingredients. Brewing anywhere else earns no Provisioning experience.';
const fishingHow = () => t('prof.page.how.fishing', FISHING_HOW);
const alchemyHow = () => t('prof.page.how.alchemy', ALCHEMY_HOW);
export const CRAFT_HOW = Object.freeze({
  smithing: () => t('prof.page.how.smithing', 'Smith at a forge in Weaponsmiths, Armorers, or your home. Forges smelt ore into ingots, and the anvil crafts weapons, armor, and tools, even from raw ore. Jewelry needs a jeweler\'s bench in Pawn Shops, Gem Stores, or your home.'),
  building: () => t('prof.page.how.building', 'Carpentry uses a workbench in Furniture Stores, joineries, or your home to saw planks and craft staves, bows, arrows, and furniture. A mason\'s bench in General Stores or your home cuts stone and mixes Mortar.'),
  outfitting: () => t('prof.page.how.outfitting', 'Outfitting uses a loom in Clothing Stores or your home. It cures hides into leather, weaves Root Tendrils into Linen, spins furs into Wool, and crafts leather armor, clothing, rugs, and tapestries. Weavers also sell Linen and Wool.'),
  provisioning: () => t('prof.page.how.cooking', 'Stand near any lit campfire, hearth, or brazier to cook. Dishes use meat from skinning, fish from netting, herbs, and Basket finds, and finished meals go to your pack.'),
});
export function potionMakerDoor() {
  const p = _provider;
  if (!profPagesShown() || !p) return null;
  const book = p.book;
  return Object.freeze({
    station: typeof p.brew === 'function' && !!p.alchemy?.(),
    held: (/** @type {string} */ k) => Number(typeof book?.storesWorkable === 'function' ? book.storesWorkable(k) : book?.held?.(k)) || 0,
    rank: () => book?.track?.('alchemy')?.rank ?? 0,
    fee: () => p.alchemy?.()?.fee ?? 0,
    brew: (/** @type {string} */ id, /** @type {string[]} */ keys) => /** @type {NonNullable<typeof p.brew>} */ (p.brew)(id, keys),
  });
}
export const ENCHANTING_HOW = (pct) => t('prof.page.how.enchanting', 'Raise Enchanting on the Crafting page by breaking crafted items into Arcane Essence at an enchanting station (a Mages Guild hall or your home). Enchanting at the item maker costs you {off, select, yes {{pct}% less} other {less from Journeyman on}}.',
  { off: pct > 0 ? 'yes' : 'no', pct });
export function enchantGoldPct() {
  if (!profPagesShown()) return 0;
  const t = _provider?.book?.track?.('enchanting');
  return enchantDiscountPct(t?.rank ?? 0, t?.specs?.[50] ?? null);
}
// A Master Enchanter (Enchanting at its top rank) pays the lower price to remove an enchantment (enchantRemoval.js).
export function enchantMaster() {
  if (!profPagesShown()) return false;
  return (_provider?.book?.track?.('enchanting')?.rank ?? 0) >= PROF_RANK_MAX;
}
// Soulbinder (Enchanting 100): the item maker counts a bound soul's points higher and asks the account service to sign
// each bind (net/soulStamp.js). The answer is { ok, stamp } or { ok: false, text }.
export const enchantSoulbinder = () => profPagesShown() && _provider?.book?.track?.('enchanting')?.specs?.[100] === SOULBINDER;
export async function soulbindStamp(/** @type {string} */ uid, /** @type {number} */ soul) {
  const book = _provider?.book;
  if (!enchantSoulbinder() || typeof book?.soulbind !== 'function') return { ok: false, text: accountRefusalText('prof-soulbinder') };
  const r = await book.soulbind(uid, soul);
  if (r?.elsewhere) return { ok: false, text: t('enchant.soulbind.moved', 'Your character changed while binding. Try again.') };
  return r?.ok && typeof r.data?.stamp === 'string' ? { ok: true, stamp: r.data.stamp } : { ok: false, text: accountRefusalText(r?.error) };
}
// The character the account service checks a Master Enchanter's rank on.
export const enchantCharacter = () => _provider?.book?.state?.character ?? null;
const PARTLY = Object.freeze({});

export function xpLine(track) {
  if (track.rank >= PROF_RANK_MAX) return t('prof.page.xpMaster', '{xp, number} XP · Master', { xp: track.xp });
  return t('prof.page.xp', '{xp, number} / {next, number} XP', { xp: track.xp, next: xpForRank(track.rank + 1) });
}
/** @param {{ el: Function, meter?: (now: number, max: number, tone: string) => HTMLElement }} kit
 * @param {any} book
 * @param {string} track
 * @param {{ onOpen?: (() => void)|null }} [opts] */
export function trackHeader(kit, book, track, { onOpen = null } = {}) {
  const { el, meter } = kit;
  const tr = book.track(track);
  const head = el(onOpen ? 'button' : 'div', 'prof-track');
  if (onOpen) { head.type = 'button'; head.onclick = onOpen; }
  const top = el('div', 'prof-track-top');
  top.append(el('b', null, professionName(track)), el('span', 'prof-rank', tr.rank >= PROF_RANK_MAX ? t('prof.page.master', 'Master 100') : t('prof.page.rankOf', '{rankName} {rank}', { rankName: rankName(tr.rank), rank: tr.rank })));
  head.append(top);
  const bar = trackBar(tr);
  if (meter) head.append(meter(bar.now, bar.max, ''));
  const next = toNextWords(tr);
  head.append(el('span', 'prof-track-xp', next ? `${xpLine(tr)} · ${next}` : xpLine(tr)));
  const firsts = firstsLine(firstStanding(madeOf(book), track));
  if (firsts && PROFESSIONS.find((x) => x.id === trackOf(track))?.kind === 'crafting') head.append(el('span', 'prof-track-firsts', firsts));
  return head;
}
export const madeOf = (/** @type {any} */ book) => madeShown(book?.state?.made ?? null, book?.state?.tracks?.values?.() ?? []);
const stationTrack = (detail, kit, book, station) => { if (kit?.el) detail.append(trackHeader(kit, book, STATION_TRACKS[station])); };

export const CRAFT_TIMES_MAX = 10;
/** @param {readonly { key: string, n: number }[]} inputs
 * @param {any} book
 * @param {number} [max] */
export function craftsHeld(inputs, book, max = CRAFT_TIMES_MAX) {
  const held = (k) => workOf(book, k);
  let n = 0;
  for (let k = 1; k <= max; k++) {
    const want = inputs.map((i) => ({ key: i.key, n: i.n * k }));
    if (want.every((i) => held(i.key) >= i.n) || chainOf(want, book)?.ok === true) n = k;
    else break;
  }
  return n;
}
const feesPaid = (station, max) => {
  const purse = _provider?.purse?.();
  return station?.kind === 'shop' && station.fee > 0 && Number.isFinite(purse) ? Math.min(max, Math.floor(/** @type {number} */ (purse) / station.fee)) : max;
};
/** @param {HTMLElement} box
 * @param {Function} el
 * @param {any} state
 * @param {() => void} rerender
 * @param {{ ready: boolean, most: number, once: () => Promise<{ ok: boolean, text?: string }|null> }} how */
function craftTimes(box, el, state, rerender, { ready, most, once }) {
  if (most < 2 && !state.repeat) return;
  const row = el('div', 'prof-times');
  const n = Math.max(2, Math.min(state.times ?? 2, Math.max(2, most)));
  const qty = el('input', 'prof-qty');
  qty.type = 'number'; qty.min = '2'; qty.max = String(Math.max(2, most)); qty.value = String(n);
  qty.disabled = !ready;
  const go = el('button', 'act', state.repeat ? t('prof.page.times.going', 'Crafting {done} of {of}...', state.repeat) : t('prof.page.times.go', 'Craft x{n}', { n }));
  qty.oninput = () => { state.times = Math.max(2, Math.min(Math.max(2, most), Math.floor(Number(qty.value) || 2))); go.textContent = t('prof.page.times.go', 'Craft x{n}', { n: state.times }); };
  go.type = 'button';
  go.disabled = !ready || most < 2;
  go.onclick = async () => {
    if (go.disabled || state.repeat) return;
    const want = Math.max(2, Math.min(state.times ?? 2, most));
    state.repeat = { done: 0, of: want };
    state.crafting = true; rerender();
    let last = null;
    for (let i = 0; i < want; i++) {
      const res = await settle(once);
      last = res;
      if (!res?.ok) break;
      state.repeat = { done: i + 1, of: want }; rerender();
    }
    const done = state.repeat.done;
    state.repeat = null; state.crafting = false;
    state.word = [t('prof.page.times.made', 'Made {done} of {of}.', { done, of: want }), last?.text ?? ''].filter(Boolean).join(' ');
    rerender();
  };
  row.append(qty, go);
  box.append(row);
}

/** @param {any} book
 * @param {string} id */
export const craftPayOf = (book, id) => ({ limit: craftLimitOf(book?.state?.tracks?.values?.() ?? [], id), pct: craftworkPct(xpPct(firmamentStats(), trackOf(id)), !!book?.isCraftwork?.(id)),
  focus: !FOCUS_TRACKS.includes(trackOf(id)) || !!book?.isFocus?.(id), rank: book?.track?.(id)?.rank ?? 0 });
export const silverOf = (book, r) => (!r ? 0 : Math.max(0, ...r.inputs.map((/** @type {{ key: string }} */ i) => (typeof book?.silver === 'function' ? book.silver(i.key) | 0 : 0))));

function readStale(book, rerender) {
  if (!book.stale?.()) return;
  const before = book.state.readAt;
  // Redraws only on a newer read: a read inside the backoff returns the stale answer, and redrawing on it loops.
  book.refresh().then(() => { if (book.state.readAt !== before) rerender(); }, () => {});
}
export function drawProfessionsPage(detail, rerender, kit) {
  const p = _provider;
  if (!p) return;
  const { el, divider, meter } = kit;
  kit = { ...kit, rerender };
  const book = p.book;
  readStale(book, rerender);
  const cols = el('div', 'prof-cols');
  const list = el('div', 'prof-list');
  for (const group of ['gathering', 'crafting']) {
    list.append(divider(group === 'gathering' ? t('prof.page.gathering', 'Gathering') : t('prof.page.crafting', 'Crafting')));
    for (const prof of PROFESSIONS.filter((x) => x.kind === group)) {
      const tr = book.track(prof.id);
      const row = el('button', `prof-row${prof.id === _sel ? ' on' : ''}`);
      row.type = 'button';
      row.append(el('span', 'prof-name', prof.name), el('span', 'prof-rank', t('prof.page.rankOf', '{rankName} {rank}', { rankName: rankName(tr.rank), rank: tr.rank })));
      const bar = trackBar(tr);
      row.append(meter(bar.now, bar.max, ''));
      row.onclick = () => { _sel = prof.id; _armed = null; rerender(); };
      list.append(row);
    }
  }
  const pane = el('div', 'prof-pane');
  const tr = book.track(_sel);
  const title = el('div', 'prof-title');
  title.append(el('h3', null, professionName(_sel)), skillPinToggle(profPinKey(_sel), professionName(_sel), rerender), el('span', 'prof-rankline', tr.rank >= PROF_RANK_MAX ? t('prof.page.master', 'Master 100')
    : t('prof.page.rankNext', '{rankName}  {rank} -> {next}', { rankName: rankName(tr.rank), rank: tr.rank, next: tr.rank + 1 })));
  pane.append(title);
  const bar = trackBar(tr);
  if (meter) pane.append(meter(bar.now, bar.max, ''));
  const next = toNextWords(tr);
  pane.append(el('p', 'prof-xp', next ? `${xpLine(tr)} · ${next}` : xpLine(tr)));
  const practised = PRACTISED.includes(_sel);
  if (!practised) pane.append(el('p', 'px-note', PARTLY[_sel] ?? t('prof.page.notPractised', 'This profession is not practiced in the Bay yet.')));
  if (_sel === 'hunting') {
    const h = book.state.hunt ?? { hides: 0, high: 0 };
    pane.append(el('p', 'prof-today', t('prof.page.today.hides', 'Today: {hides, plural, one {# hide} other {# hides}}, {high} of {highCap} at grades 5 and 6 (shared by all your characters)',
      { hides: h.hides, high: h.high, highCap: book.state.caps?.highHides ?? HIGH_HIDES_PER_DAY })));
    pane.append(el('p', 'px-note', t('prof.page.how.hunting', 'Carry a Skinning Knife to skin creatures you kill. Hold the use key and drag along the cut line, or use the knife from your hotbar or quick slot and look along the line. You can also search the carcass.')));
  } else if (_sel === 'fishing') {
    const hauls = book.state.hauls ?? 0;
    pane.append(el('p', 'prof-today', t('prof.page.today.hauls', 'Today: {hauls, plural, one {# haul} other {# hauls}} (shared by all your characters)', { hauls })));
    pane.append(el('p', 'px-note', fishingHow()));
  } else if (_sel === 'enchanting') {
    pane.append(el('p', 'px-note', ENCHANTING_HOW(enchantDiscountPct(tr.rank, tr.specs?.[50] ?? null))));
  } else if (_sel === trackOf('alchemy')) {
    pane.append(el('p', 'px-note', alchemyHow()));
    pane.append(el('p', 'px-note', CRAFT_HOW.provisioning()));
  } else if (Object.hasOwn(CRAFT_HOW, _sel)) {
    pane.append(el('p', 'px-note', CRAFT_HOW[_sel]()));
  } else if (PROFESSIONS.find((x) => x.id === _sel)?.kind === 'gathering' && practised) {
    const today = book.state.today?.[_sel] ?? 0;
    pane.append(el('p', 'prof-today', t('prof.page.today.harvests', 'Today: {n, plural, one {# harvest} other {# harvests}}', { n: today })));
    if (GATHER_HOW[_sel]) pane.append(el('p', 'px-note', gatherHow(_sel)));
    if (_sel === 'mining' && groundWitnessed()) pane.append(el('p', 'px-note', miningGroundLine()));
    if (_sel === 'mining' && groundWitnessed() && tr.specs?.[100] === SURVEYOR) pane.append(el('p', 'px-note', miningSurveyorLine()));
  }
  drawRaises(pane, kit, book, _sel, tr);
  const two = disciplinesOf(_sel).length > 1;
  const nowS = Date.now() / 1000;
  const when = (at) => utcMoment(at * 1000);
  for (const r of SPEC_RANKS) {
    pane.append(divider(t('prof.page.specs.at', 'At {rank}', { rank: r })));
    const cards = el('div', 'prof-specs');
    const chosen = tr.specs?.[r] ?? null;
    const trial = !!chosen && specTrialShown(tr, r, nowS);
    const lock = Number(tr.lock ?? 0) > nowS ? Number(tr.lock) : null;
    for (const s of SPECIALISATIONS[_sel][r]) {
      const card = el('button', `prof-spec${chosen === s.id ? ' on' : ''}${tr.respec?.to === s.id && tr.respec?.rank === r ? ' coming' : ''}`);
      card.type = 'button';
      card.append(el('b', null, s.name), el('span', null, s.text));
      if (two) card.append(el('i', 'prof-of', disciplineName(specDiscipline(s.id))));
      const locked = tr.rank < r || !practised || !!s.later;
      const free = tr.free?.includes(r) === true;
      const waits = !!chosen && (!!tr.respec || lock !== null) && !free && !trial;
      card.disabled = locked || chosen === s.id || waits;
      if (s.later) card.append(el('i', 'prof-cost', LATER_WORDS[s.later] ?? t('prof.page.later.any', 'Coming in a later update')));
      const armedHere = _armed === `${r}|${s.id}` && _armedFree === trial;
      if (!locked && chosen && chosen !== s.id && !waits) {
        card.append(el('i', 'prof-cost', free ? (armedHere ? t('prof.page.specs.respecFreeArmed', 'Press again to confirm (free, takes effect immediately).') : t('prof.page.specs.respecFree', 'Change: free, once'))
          : trial ? (armedHere ? t('prof.page.specs.respecFreeArmed', 'Press again to confirm (free, takes effect immediately).') : t('prof.page.specs.respecTrial', 'Change: free until {date}', { date: when(tr.trial[r]) }))
            : armedHere ? t('prof.page.specs.respecNowArmed', 'Press again to confirm for {cost, number} Imperial Argents. Takes effect immediately, with a cooldown of {days, plural, one {# day} other {# days}}.', { cost: RESPEC.marks, days: RESPEC.days })
              : t('prof.page.specs.respec', 'Change: {cost, number} Imperial Argents', { cost: RESPEC.marks })));
      }
      if (chosen === s.id && waits && lock !== null) card.append(el('i', 'prof-cost', t('prof.page.specs.lockedUntil', 'Next change available {date}', { date: when(lock) })));
      if (tr.respec?.to === s.id && tr.respec?.rank === r) card.append(el('i', 'prof-cost', t('prof.page.specs.inEffect', 'In effect from {date}', { date: new Date(tr.respec.at * 1000).toUTCString().slice(0, 16) })));
      card.onclick = async () => {
        if (chosen && !armedHere) { _armed = `${r}|${s.id}`; _armedFree = trial; rerender(); return; }
        _armed = null;
        const res = await book.choose(_sel, r, s.id, chosen ? { trial: _armedFree } : {});
        _profWord = res?.ok ? null : accountRefusalText(res?.error);
        rerender();
      };
      cards.append(card);
    }
    if (tr.rank < r) cards.append(el('p', 'px-note', t('prof.page.specs.chosenAt', 'Chosen at {rank}.', { rank: r })));
    pane.append(cards);
  }
  if (_profWord) pane.append(el('p', 'prof-word', _profWord));
  if (unlocksOf(_sel)) {
    pane.append(divider(t('prof.page.unlocks', 'Unlocks')));
    for (const [what, tier] of unlocksOf(_sel) ?? []) {
      const r = el('div', `px-stat${tr.rank >= TIER_RANKS[tier - 1] ? '' : ' prof-locked'}`);
      r.append(el('span', 'k', what), el('span', 'v', rankWord(TIER_RANKS[tier - 1])));
      pane.append(r);
    }
  }
  const gentle = el('label', 'prof-gentle');
  const box = el('input');
  box.type = 'checkbox';
  box.checked = getPref('gentleActs') === true;
  box.onchange = () => { setPref('gentleActs', !!box.checked); rerender(); };
  gentle.append(box, document.createTextNode(` ${t('prof.page.gentle', 'Gentle work: crafting and gathering need no timing, with no bruises, no glints to find, and no bonus for clean work.')}`));
  pane.append(gentle);
  cols.append(list, pane);
  detail.append(cols);
}

let _owedAll = false;
export const OWED_SHOWN = 8;
/** @param {HTMLElement} pane
 * @param {any} kit
 * @param {any} book
 * @param {string} id
 * @param {any} tr */
function drawRaises(pane, kit, book, id, tr) {
  const { el, divider } = kit;
  const rows = xpSources(id, tr.rank, { pct: xpPct(firmamentStats(), trackOf(id)), focus: craftPayOf(book, id).focus });
  if (!rows.length) return;
  pane.append(divider(t('prof.page.raises', 'What raises {profession}', { profession: professionName(id) })));
  for (const [act, xp] of rows) {
    const r = el('div', 'px-stat prof-raise');
    r.append(el('span', 'k', act), el('span', 'v', xp));
    pane.append(r);
  }
  const note = gradeNote(id, tr.rank);
  if (note) pane.append(el('p', 'px-note', note));
  if (PROFESSIONS.find((x) => x.id === id)?.kind !== 'crafting') return;
  const made = madeOf(book);
  const standing = firstStanding(made, id);
  if (!standing?.all) return;
  pane.append(divider(t('prof.page.firsts', 'First-time bonuses')));
  pane.append(el('p', 'prof-firsts', firstsLine(standing)));
  if (kit.meter) pane.append(kit.meter(standing.spent, standing.all, ''));
  const owed = owedOpenFirsts(made, id, tr.rank, tr.specs ?? null, _provider?.name ?? ((k) => k));
  const left = standing.all - standing.spent;
  if (!standing.closed) pane.append(el('p', 'px-note', owed.length
    ? t('prof.page.firsts.owed', 'Still to earn at your rank: {n, number}.', { n: owed.length })
    : left > 0 ? t('prof.page.firsts.higher', 'All made at your rank. {n, number} more at higher ranks.', { n: left })
      : t('prof.page.firsts.all', 'All made.')));
  if (owed.length) {
    const list = el('div', 'prof-owed');
    for (const f of _owedAll ? owed : owed.slice(0, OWED_SHOWN)) list.append(el('span', 'prof-owed-row', owedName(f)));
    pane.append(list);
    if (owed.length > OWED_SHOWN) {
      const more = el('button', 'act', _owedAll ? t('prof.page.firsts.fewer', 'Show fewer') : t('prof.page.firsts.more', 'Show all {n, number}', { n: owed.length }));
      more.type = 'button';
      more.onclick = () => { _owedAll = !_owedAll; kit.rerender?.(); };
      pane.append(more);
    }
  }
  if (kit.go) {
    const craft = el('button', 'act', t('prof.page.toCrafting', 'Open Crafting page'));
    craft.type = 'button';
    craft.onclick = () => kit.go('crafting');
    pane.append(craft);
  }
}

/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement, meter?: (now: number, max: number, tone: string) => HTMLElement, go?: (page: string) => void, keyName?: (action: string) => string|null }} kit */
export function drawCraftingPage(detail, rerender, kit) {
  const p = _provider;
  if (!p) return;
  const here = stationHere();
  const { el, divider } = kit;
  const book = p.book;
  readStale(book, rerender);
  detail.append(divider(t('prof.page.crafting.title', 'Stations')));
  const key = kit.keyName?.('Professions') ?? null;
  if (!stationHere()) detail.append(el('p', 'px-note', key ? t('prof.page.crafting.away', 'Stand at a station to craft. Press {key} there to open this page for that station.', { key })
    : t('prof.page.crafting.awayKeyless', 'Stand at a station to craft. Your Professions key opens this page for that station.')));
  drawStations(detail, rerender, kit);
  if (kit.go) {
    const doors = el('div', 'prof-doors');
    const profs = el('button', 'act', t('prof.page.crafting.professions', 'Your professions'));
    profs.type = 'button';
    profs.onclick = () => kit.go?.('professions');
    const stores = el('button', 'act', t('prof.page.crafting.stores', 'Your Stores'));
    stores.type = 'button';
    stores.onclick = () => kit.go?.('stores');
    doors.append(profs, stores);
    detail.append(doors);
  }
}

export function drawBenchPage(detail, rerender, kit) {
  const p = _provider;
  if (!p) return;
  drawBench(detail, rerender, p, stationHere(), () => kit.go?.('crafting'), stationsHere());
}
export function drawProvisioningPage(detail, rerender, kit) {
  drawProvPage(detail, rerender, _provider, stationHere(), kit);
}
export function drawOverviewPage(detail, rerender, kit) {
  const p = _provider;
  if (p) drawFocus(detail, rerender, p, true);
  drawProfessionsPage(detail, rerender, kit);
}

export function storesRows(stores, { family = null, query = '', sort = 'tier' } = {}, nameOf = (k) => k) {
  const q = String(query ?? '').trim().toLowerCase();
  const rows = [...stores.values()].map((s) => {
    const m = material(s.material);
    return { ...s, name: nameOf(s.material), family: m?.family ?? null, tier: m?.tier ?? 0, value: m?.value ?? 0, total: s.own + s.bought + (s.gold | 0) + (s.loose | 0), carried: s.carried | 0, uncounted: s.uncounted | 0, counter: s.counter | 0 };
  }).filter((r) => r.total + r.carried + r.uncounted + r.counter > 0 && (!family || r.family === family) && (!q || r.name.toLowerCase().includes(q)));
  const byName = (a, b) => a.name.localeCompare(b.name);
  rows.sort(sort === 'name' ? byName : sort === 'count' ? (a, b) => (b.total - a.total) || byName(a, b) : (a, b) => (a.tier - b.tier) || byName(a, b));
  return rows;
}

export function storesSplit(r) {
  const gold = r.gold | 0, loose = r.loose | 0;
  const own = () => t('prof.page.stores.own', '{n} own', { n: r.own }), bought = () => t('prof.page.stores.bought', '{n} bought', { n: r.bought });
  if (!gold && !loose) return r.bought ? `${own()} · ${bought()}` : t('prof.page.stores.ownOnly', 'own');
  const fromPack = () => (withdrawable(r.material) ? t('prof.page.stores.fromPack', '{n} from your pack', { n: loose }) : t('prof.page.stores.fromPackGoods', '{n} made from pack goods', { n: loose }));
  return [r.own ? own() : null, r.bought ? bought() : null, gold ? t('prof.page.stores.boughtGold', '{n} bought with gold', { n: gold }) : null,
    loose ? fromPack() : null].filter(Boolean).join(' · ');
}
export const GOLD_GOODS_LINE = 'This material was bought with gold, so you can withdraw it to your pack or resell it for gold. It can\'t be used at stations, in crafting, for writs, or in Imperial Argents sales.';
export const GOLD_STAYS_LINE = 'Bought with gold (or made from gold-bought materials), this can only be resold on the market for gold. It can\'t be used at stations, in crafting, for writs, or in Imperial Argents sales.';
const goldGoodsLine = (/** @type {string} */ m) => (withdrawable(m) ? t('prof.page.stores.goldGoods', GOLD_GOODS_LINE) : t('prof.page.stores.goldStays', GOLD_STAYS_LINE));
export const LOOSE_GOODS_LINE = 'This came from your pack: stations can use it, or you can move it back to your pack. Writs, guilds, and sales only accept materials you gathered or drew from your Stores.';
export const LOOSE_MADE_LINE = 'Made from materials from your pack. Crafting stations can use it, but writs, guilds, and sales only accept materials you gathered or drew from your Stores.';
const looseGoodsLine = (/** @type {string} */ m) => (withdrawable(m) ? t('prof.page.stores.looseGoods', LOOSE_GOODS_LINE) : t('prof.page.stores.looseMade', LOOSE_MADE_LINE));

/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement, go?: (page: string) => void }} kit */
export function drawStoresPage(detail, rerender, kit) {
  const p = _provider;
  if (!p) return;
  const { el, divider } = kit;
  const book = p.book;
  readStale(book, rerender);
  if ((book.pendingWithdrawals || book.pendingCrafts || book.pendingDeposits) && p.settle && Date.now() - _stores.settledAt > 30_000) { _stores.settledAt = Date.now(); p.settle().then(rerender, () => {}); }
  const head = el('div', 'prof-storehead');
  const search = el('input', 'prof-search');
  search.type = 'search'; search.placeholder = t('prof.page.stores.search', 'Search'); search.value = _stores.query;
  search.setAttribute?.('data-focus', 'stores-search');
  search.oninput = () => {
    _stores.query = search.value;
    rerender();
  };
  const sort = el('select', 'prof-sort');
  for (const [v, w] of [['tier', t('prof.page.stores.sortTier', 'Sort by grade')], ['name', t('prof.page.stores.sortName', 'Sort by name')], ['count', t('prof.page.stores.sortCount', 'Sort by count')]]) { const o = el('option', null, w); o.value = v; if (v === _stores.sort) o.selected = true; sort.append(o); }
  sort.onchange = () => { _stores.sort = sort.value; rerender(); };
  head.append(search, sort);
  const fams = el('div', 'prof-families');
  for (const [id, word] of [[null, localizedText('all', 'All')], ...MATERIAL_FAMILIES]) {
    const b = el('button', `prof-family${_stores.family === id ? ' on' : ''}`, word);
    b.type = 'button';
    b.onclick = () => { _stores.family = id; rerender(); };
    fams.append(b);
  }
  detail.append(divider(t('prof.page.stores.title', 'The Stores')), head, fams);
  if (book.carrying?.() === true) { drawCarryStores(detail, rerender, kit); return; }
  const rows = storesRows(book.state.stores, _stores, p.name);
  const grid = el('div', 'prof-grid');
  if (!rows.length) grid.append(el('p', 'px-note', book.state.stores.size ? t('prof.page.stores.noMatch', 'Nothing in the Stores matches.') : storesEmptyLine()));
  for (const r of rows) {
    const card = el('button', `prof-mat${_stores.picked === r.material ? ' on' : ''}`);
    card.type = 'button';
    card.append(matName(el, r, rerender), el('span', 'prof-count', formatNumber(r.total)), el('span', 'prof-split', storesSplit(r)));
    card.onclick = () => { _stores.picked = r.material; _stores.qty = Math.min(_stores.qty, r.total) || 1; _stores.word = null; rerender(); };
    grid.append(card);
  }
  detail.append(grid);
  const pick = rows.find((r) => r.material === _stores.picked);
  if (pick) {
    const bar = el('div', 'prof-matbar');
    bar.append(el('span', 'prof-matline', t('prof.page.stores.matLine', '{name} x{n}, grade {tier}, {value} Imperial Argents each', { name: pick.name, n: pick.total, tier: pick.tier, value: pick.value })));
    const qty = el('input', 'prof-qty');
    qty.type = 'number'; qty.min = '1'; qty.max = String(Math.min(WITHDRAW_MAX, pick.total)); qty.value = String(Math.min(_stores.qty, pick.total, WITHDRAW_MAX));
    qty.oninput = () => { _stores.qty = Math.max(1, Math.min(WITHDRAW_MAX, pick.total, Math.floor(Number(qty.value) || 1))); };
    const go = el('button', 'act primary', _stores.busy ? t('prof.page.stores.sending', 'Sending...') : t('prof.page.stores.withdraw', 'Withdraw to pack'));
    go.type = 'button';
    go.disabled = _stores.busy || !withdrawable(pick.material);
    go.onclick = async () => {
      if (_stores.busy) return;
      _stores.busy = true; rerender();
      const res = await settle(() => p.withdraw(pick.material, Math.max(1, Math.min(_stores.qty, pick.total, WITHDRAW_MAX))));
      _stores.busy = false;
      _stores.word = res?.text ?? null;
      rerender();
    };
    if (withdrawable(pick.material)) bar.append(qty, go);
    detail.append(bar);
    detail.append(el('p', 'px-note', withdrawable(pick.material)
      ? t('prof.page.stores.withdrawNote', 'A withdrawn material becomes an item in your pack and can\'t go back into the Stores. Writs are delivered on a Notice Board\'s Work tab.')
      : staysLine(pick)));
    if ((pick.gold | 0) > 0) detail.append(el('p', 'px-note', goldGoodsLine(pick.material)));
    if ((pick.loose | 0) > 0) detail.append(el('p', 'px-note', looseGoodsLine(pick.material)));
  }
  if (_stores.word) detail.append(el('p', 'prof-word', _stores.word));
  if (!kit.go) drawStations(detail, rerender, kit);
}
function drawStations(detail, rerender, kit) {
  drawStationTiles(detail, rerender, kit, [
    ['forge', (d) => drawForge(d, rerender, kit)],
    ['temper-anvil', (d) => drawTemper(d, rerender, kit, 'anvil')],
    ['temper-loom', (d) => drawTemper(d, rerender, kit, 'loom')],
    ['mason', (d) => drawMasonBench(d, rerender, kit)],
    ['fire', (d) => drawCookFire(d, rerender, kit)],
    ['alchemy', (d) => drawAlchemyStation(d, rerender, kit)],
    ['enchant', (d) => drawEnchantingStation(d, rerender, kit)],
  ]);
}

function matName(el, r, rerender) {
  const n = el('b', null, r.name);
  const pic = pictureNode(_provider?.picture?.(r.material, rerender) ?? null, el, 'prof-matpic');
  if (pic) { if (n.prepend) n.prepend(pic); else n.append(pic); }
  return n;
}
export const STATION_TILES = Object.freeze({
  forge: ['Forge', 'forge'], anvil: ['Anvil', 'anvil'], 'temper-anvil': ['Temper (anvil)', 'temper'], workbench: ['Workbench', 'saw'],
  loom: ['Loom', 'spool'], 'temper-loom': ['Temper (loom)', 'temper'], mason: ['Mason\'s bench', 'chisel'], fire: ['Fire', 'fire'],
  jeweller: ['Jeweler\'s bench', 'gem'], alchemy: ['Alchemy', 'flask'], enchant: ['Enchanting', 'rune'],
});
export const STATION_AT = Object.freeze({
  forge: 'forge', anvil: 'forge', 'temper-anvil': 'forge', workbench: 'workbench', loom: 'loom', 'temper-loom': 'loom',
  mason: 'mason', fire: 'fire', jeweller: 'jeweller', alchemy: 'alchemy', enchant: 'enchanter',
});
export const STATION_TILE_WORDS = Object.freeze({
  get here() { return t('prof.page.tile.here', 'Here'); }, get away() { return t('prof.page.tile.away', 'Away'); },
  get hint() { return t('prof.page.tile.hint', 'Click a station to see where to use it.'); },
});
export function stationWorkable(node) {
  // Walks children by iteration: a browser's HTMLCollection has no .some.
  for (const c of node?.children ?? []) {
    if (/^(button|input|select|textarea)$/i.test(String(c.tagName ?? c.tag ?? ''))) return true;
    if (stationWorkable(c)) return true;
  }
  return false;
}
const holdsHead = (node, id) => {
  if (node?.id === id) return true;
  for (const c of node?.children ?? []) if (holdsHead(c, id)) return true;
  return false;
};
function drawStationTiles(detail, rerender, kit, list) {
  const { el } = kit;
  // Read before the stations draw, because stationHead clears it as it draws.
  const focus = _storesFocus;
  const drawn = [];
  for (const [id, draw] of list) {
    const box = el('div', 'prof-station');
    draw(box);
    if (!(box.children?.length)) continue;
    const at = /** @type {any} */ (_provider)?.[STATION_AT[id]];
    const here = typeof at === 'function' ? !!at() : stationWorkable(box);
    if (!here && focus && holdsHead(box, `prof-station-${focus}`)) _stores.awayPick = id;
    drawn.push({ id, box, here });
  }
  if (!drawn.length) return;
  const tiles = el('div', 'prof-stations');
  for (const { id, box, here } of drawn) {
    const [name, icon] = STATION_TILES[id] ?? [id, 'station'];
    const t = el('button', `prof-stile${here ? ' here' : ''}${!here && _stores.awayPick === id ? ' on' : ''}`);
    t.type = 'button';
    t.setAttribute('data-dficon', icon);
    t.setAttribute('data-station', id);
    if (!here) t.setAttribute('aria-expanded', _stores.awayPick === id ? 'true' : 'false');
    t.append(el('span', 'prof-stile-name', name), el('span', 'prof-stile-state', here ? STATION_TILE_WORDS.here : STATION_TILE_WORDS.away));
    t.onclick = () => {
      if (here) { box.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); return; }
      _stores.awayPick = _stores.awayPick === id ? null : id;
      rerender();
    };
    tiles.append(t);
  }
  detail.append(tiles);
  const away = drawn.filter((d) => !d.here);
  if (away.length) {
    const notes = el('div', 'prof-awaynotes');
    for (const { id, box } of away) { box.hidden = _stores.awayPick !== id; notes.append(box); }
    if (!away.some((d) => d.id === _stores.awayPick) && !drawn.some((d) => d.here)) notes.append(el('p', 'prof-stile-hint', STATION_TILE_WORDS.hint));
    detail.append(notes);
  }
  for (const { box, here } of drawn) if (here) detail.append(box);
}

function drawCarryStores(detail, rerender, kit) {
  const p = /** @type {ProfPagesProvider} */ (_provider);
  const { el } = kit;
  const book = p.book;
  const town = p.inTown?.() === true;
  const bag = p.bag?.() ?? { has: false, kg: 0, max: 0 };
  detail.append(el('p', 'px-note prof-bagline', bag.has ? `Materials Bag: ${bag.kg.toFixed(1)} / ${bag.max} kg` : BAG_PAGE_WORDS.noBag));
  if (!town) detail.append(el('p', 'px-note', BAG_WORDS.town));
  if ((bag.count ?? 0) > 0 && p.emptyBag) {
    const empty = el('button', 'act', BAG_PAGE_WORDS.emptyBag);
    empty.type = 'button';
    empty.disabled = _stores.busy;
    empty.onclick = () => {
      if (_stores.busy) return;
      const r = p.emptyBag?.() ?? { moved: 0, left: 0 };
      _stores.word = BAG_PAGE_WORDS.emptied(r.moved | 0, r.left | 0);
      rerender();
    };
    detail.append(empty);
  }
  const all = carryRows(book, p.carriedHeld, p.heldKeys, p.counterHeld);
  const rows = storesRows(all, _stores, p.name);
  const carriedAny = [...all.values()].some((r) => r.carried + (r.uncounted | 0) > 0);
  if (carriedAny) {
    const allIn = el('button', 'act', _stores.busy ? t('prof.page.stores.sendingNow', 'Sending...') : BAG_PAGE_WORDS.allIn);
    allIn.type = 'button';
    allIn.disabled = _stores.busy || !town || !p.deposit;
    if (!town) allIn.title = BAG_WORDS.town;
    allIn.onclick = async () => {
      if (_stores.busy || !p.deposit) return;
      _stores.busy = true; rerender();
      const refused = [], plan = [];
      for (const r of storesRows(carryRows(book, p.carriedHeld, p.heldKeys), {}, p.name)) {
        let room = storesRoomOf(book, r);
        const held = r.carried + (r.uncounted | 0);
        if (held > 0 && room < 1) { refused.push({ name: r.name, text: BAG_PAGE_WORDS.storesFull }); continue; }
        for (const [n, order] of /** @type {[number, string][]} */ ([[r.carried, 'all'], [r.uncounted | 0, 'work']])) {
          for (let left = Math.min(n, room); left > 0; left -= DEPOSIT_MAX) {
            const qty = Math.min(left, DEPOSIT_MAX);
            plan.push({ material: r.material, qty, order, name: r.name });
            room -= qty;
          }
        }
      }
      const answers = plan.length ? (await settle(() => p.deposit(plan))) ?? [] : [];
      let moved = 0, stop = null;
      const said = new Set();
      for (const [i, res] of answers.entries()) {
        if (res?.ok) moved += plan[i].qty;
        else if (res?.kept) stop ??= res.text ?? null;
        else if (!said.has(plan[i].material)) { said.add(plan[i].material); refused.push({ name: plan[i].name, text: res?.text ?? null }); }
      }
      _stores.busy = false;
      _stores.word = BAG_PAGE_WORDS.allInDone(moved, refused, stop);
      rerender();
    };
    detail.append(allIn);
  }
  const grid = el('div', 'prof-grid');
  if (!rows.length) grid.append(el('p', 'px-note', all.size ? t('prof.page.stores.noMatch', 'Nothing in the Stores matches.') : storesEmptyCarryLine()));
  for (const r of rows) {
    const card = el('button', `prof-mat${_stores.picked === r.material ? ' on' : ''}`);
    card.type = 'button';
    card.append(matName(el, r, rerender), el('span', 'prof-count', r.total.toLocaleString('en-US')),
      el('span', 'prof-split', [r.total ? storesSplit(r) : null, r.carried ? `${r.carried.toLocaleString('en-US')} carried` : null, r.uncounted ? BAG_PAGE_WORDS.uncountedSplit(r.uncounted) : null, r.counter ? BAG_PAGE_WORDS.counterSplit(r.counter) : null].filter(Boolean).join(' · ')));
    card.onclick = () => { _stores.picked = r.material; _stores.qty = Math.max(1, Math.min(_stores.qty, Math.max(r.total, r.carried))); _stores.word = null; rerender(); };
    grid.append(card);
  }
  detail.append(grid);
  const pick = rows.find((r) => r.material === _stores.picked);
  if (pick) {
    const bar = el('div', 'prof-matbar');
    bar.append(el('span', 'prof-matline', `${pick.name} - ${pick.total} stored, ${pick.carried} carried - tier ${pick.tier} - ${pick.value} Imperial Argents each`));
    const room = Math.max(0, p.room?.(pick.material) ?? 0);
    const outMost = Math.min(WITHDRAW_MAX, pick.total, room);
    const inMost = Math.min(DEPOSIT_MAX, pick.carried + (pick.uncounted | 0), storesRoomOf(book, pick));
    const most = Math.max(1, outMost, inMost);
    const qty = el('input', 'prof-qty');
    qty.type = 'number'; qty.min = '1'; qty.max = String(most); qty.value = String(Math.min(_stores.qty, most));
    qty.setAttribute('aria-label', t('prof.page.stores.howMany', 'How many'));
    qty.oninput = () => { _stores.qty = Math.max(1, Math.min(most, Math.floor(Number(qty.value) || 1))); };
    const run = (fn) => async () => {
      if (_stores.busy) return;
      _stores.busy = true; rerender();
      const res = await settle(fn);
      _stores.busy = false;
      _stores.word = res?.text ?? null;
      rerender();
    };
    const take = el('button', 'act primary', _stores.busy ? t('prof.page.stores.sendingNow', 'Sending...') : t('prof.page.stores.takeOut', 'Take out'));
    take.type = 'button';
    take.disabled = _stores.busy || !town || outMost < 1 || !withdrawable(pick.material);
    take.title = !town ? BAG_WORDS.town : room < 1 ? BAG_WORDS.noRoom : '';
    take.onclick = run(() => p.withdraw(pick.material, Math.max(1, Math.min(_stores.qty, outMost))));
    const put = el('button', 'act', _stores.busy ? t('prof.page.stores.sendingNow', 'Sending...') : t('prof.page.stores.putIn', 'Put in'));
    put.type = 'button';
    put.disabled = _stores.busy || !town || inMost < 1 || !p.deposit;
    put.title = !town ? BAG_WORDS.town : pick.carried + (pick.uncounted | 0) > 0 && inMost < 1 ? BAG_PAGE_WORDS.storesFull : '';
    put.onclick = run(async () => {
      const q = Math.max(1, Math.min(_stores.qty, inMost)), counted = Math.min(q, pick.carried);
      const plan = [...(counted > 0 ? [{ material: pick.material, qty: counted, order: 'all' }] : []), ...(q > counted ? [{ material: pick.material, qty: q - counted, order: 'work' }] : [])];
      const answers = (await p.deposit?.(plan)) ?? [];
      const failed = answers.find((res) => !res?.ok);
      const went = answers.reduce((n, res, i) => n + (res?.ok ? plan[i].qty : 0), 0);
      if (failed) return went > 0 ? { ...failed, text: BAG_PAGE_WORDS.allInDone(went, [], failed.text ?? null) } : failed;
      return answers.length > 1 ? { ...answers[1], text: BAG_PAGE_WORDS.allInDone(q) } : answers[0];
    });
    if (withdrawable(pick.material)) bar.append(qty, take, put);
    detail.append(bar);
    if (town && withdrawable(pick.material)) {
      const why = [pick.total > 0 && room < 1 ? BAG_WORDS.noRoom : null, pick.carried + (pick.uncounted | 0) > 0 && inMost < 1 ? BAG_PAGE_WORDS.storesFull : null].filter(Boolean);
      if (why.length) detail.append(el('p', 'px-note prof-why', why.join(' ')));
    }
    if (pick.uncounted > 0) detail.append(el('p', 'px-note prof-why', BAG_PAGE_WORDS.uncounted));
    if (pick.counter > 0) detail.append(el('p', 'px-note prof-why', BAG_PAGE_WORDS.counter));
    detail.append(el('p', 'px-note', withdrawable(pick.material) ? BAG_PAGE_WORDS.takenNote
      : staysLine(pick)));
    if ((pick.gold | 0) > 0) detail.append(el('p', 'px-note', goldGoodsLine(pick.material)));
    if ((pick.loose | 0) > 0) detail.append(el('p', 'px-note', looseGoodsLine(pick.material)));
  }
  if (_stores.word) detail.append(el('p', 'prof-word', _stores.word));
  if (!kit.go) drawStations(detail, rerender, kit);
}

export function smeltable(r, held, embers = null) {
  let n = SMELT_MAX;
  for (const inp of r.inputs) n = Math.min(n, Math.floor(held(inp.key) / inp.n));
  if (r.embers > 0 && Number.isSafeInteger(embers)) n = Math.min(n, Math.floor(embers / r.embers));
  return Math.max(0, n);
}

const emberIns = (r, embers) => (!(r.embers > 0) ? [] : [Number.isSafeInteger(embers)
  ? t('prof.page.work.emberHeld', '{n, plural, one {# Deadlands Ember} other {# Deadlands Embers}} ({held})', { n: r.embers, held: embers })
  : t('prof.page.work.ember', '{n, plural, one {# Deadlands Ember} other {# Deadlands Embers}}', { n: r.embers })]);
const workIns = (r, p, held, embers = null) => [...r.inputs.map((inp) => t('prof.page.work.input', '{n} {name} ({held})', { n: inp.n, name: p.name(inp.key), held: held(inp.key) })), ...emberIns(r, embers)].join(' + ');
const workOut = (name, per) => (per > 1 ? t('prof.page.work.out', '{name} x{n}', { name, n: per }) : name);
const rankWord = (rank) => t('prof.page.rankN', 'rank {rank}', { rank });
const craftHead = (name, rank) => t('prof.page.craft.head', '{name} · rank {rank}', { name, rank });
const inputLine = (name, have, need) => t('prof.page.craft.input', '{name} {have} / {need} ({held} stored)', { name, have: Math.min(have, need), need, held: have });
const oddsText = (odds) => odds.map((o, q) => (o ? `${QUALITY_NAMES[q]} ${o}%` : null)).filter(Boolean).join(' | ');
const craftWord = () => t('prof.page.craft.go', 'Craft');
const strikeWord = () => t('prof.page.act.strike', 'Strike');
const benchBusyWord = () => t('prof.page.craft.atBench', 'At the bench...');
const quickWord = () => t('prof.page.craft.quick', 'Quick craft');

function workRows(detail, rerender, el, recipes, state, verb, busyVerb, go, short = null, hold = false) {
  hold = hold || chaining();
  const p = /** @type {ProfPagesProvider} */ (_provider);
  const book = p.book;
  const held = (k) => workOf(book, k);
  const embers = book.embers?.() ?? null;
  const cards = el('div', 'prof-works');
  detail.append(cards);
  for (const r of recipes) {
    const most = smeltable(r, held, embers);
    const row = el('div', `prof-smelt${most ? '' : ' prof-locked'}`);
    const per = workPer(r, r.more ? { [r.more.profession]: book.track(r.more.profession)?.specs?.[workSpecRank(r)] ?? null } : {});
    row.append(el('b', null, workOut(p.name(r.out), per)), el('span', 'prof-split', workIns(r, p, held, embers)));
    const qty = el('input', 'prof-qty');
    qty.type = 'number'; qty.min = '1'; qty.max = String(Math.max(1, most));
    qty.value = String(Math.max(1, Math.min(state.counts[r.id] ?? 1, Math.max(1, most))));
    qty.oninput = () => { state.counts[r.id] = Math.max(1, Math.min(SMELT_MAX, Math.floor(Number(qty.value) || 1))); };
    const b = el('button', 'act', state.busy && _workingOn === r.id ? busyVerb : verb);
    b.type = 'button';
    b.disabled = state.busy || hold || most < 1 || !!short;
    b.onclick = async () => {
      if (state.busy || hold) return;
      state.busy = true; _workingOn = r.id; rerender();
      const res = await settle(() => go(r.id, Math.max(1, Math.min(state.counts[r.id] ?? 1, smeltable(r, held, book.embers?.() ?? null)))));
      state.busy = false; _workingOn = null;
      state.word = res?.text ?? null;
      rerender();
    };
    row.append(qty, b);
    cards.append(row);
  }
}

/** @param {HTMLElement} line */
function counterBuy(line, { el, p, state, rerender, key, need, sale, who, counter = null }) {
  if (!p.stock || p.marksOpen?.() === false) return;
  const balance = p.marks?.() ?? null;
  const shortOf = Number.isSafeInteger(balance) && balance < sale.marks * need;
  const buy = el('button', 'act', t('prof.page.buy', 'Buy {n} from {who, select, smith {the smith} furnisher {the furnisher} weavers {the Weavers} other {the Apothecaries}} for {cost} Imperial Argents', { n: need, who, cost: sale.marks * need }));
  buy.type = 'button';
  buy.disabled = state.busy || shortOf;
  if (shortOf) line.append(el('span', 'prof-split', t('prof.page.buy.hold', 'you hold {balance}', { balance: marksText(balance) })));
  buy.onclick = async () => {
    if (state.busy) return;
    state.busy = true; rerender();
    const res = await settle(() => (counter ? p.stock(key, Math.min(STOCK_MAX, need), counter) : p.stock(key, Math.min(STOCK_MAX, need))));
    state.busy = false; state.word = res?.text ?? null; rerender();
  };
  line.append(buy);
}

/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit */
function drawForge(detail, rerender, { el, divider }) {
  const p = _provider;
  if (!p?.forge || !p.smelt) return;
  const book = p.book;
  const forge = p.forge();
  detail.append(stationHead(divider, t('prof.page.forge', 'The Forge'), 'forge'));
  if (!forge) {
    detail.append(el('p', 'px-note', t('prof.page.forge.away', 'Smelt at a forge in a Weaponsmith, Armorer, or your home. Shop forges take a tenth of what you smelt, up to {fee} gold.', { fee: FORGE_FEE })));
    return;
  }
  detail.append(el('p', 'px-note', forge.kind === 'shop' ? t('prof.page.forge.shop', 'Shop forge fee: a tenth of what you smelt, up to {fee} gold.', { fee: forge.fee }) : t('prof.page.forge.home', 'Your forge.')));
  const short = purseShort(forge, 'forge');
  if (short) detail.append(el('p', 'px-note prof-short', short));
  workRows(detail, rerender, el, SMELT_RECIPES, _forge, t('prof.page.forge.smelt', 'Smelt'), t('prof.page.forge.smelting', 'Smelting...'), (id, n) => p.smelt(id, n), short);
  if (daedricWaits(book)) detail.append(el('p', 'px-note', daedricWord()));
  const burns = BURN_RECIPES.filter((r) => workOf(book, r.inputs[0].key) > 0);
  if (burns.length) workRows(detail, rerender, el, burns, _forge, t('prof.page.forge.burn', 'Burn'), t('prof.page.forge.burning', 'Burning...'), (id, n) => p.smelt(id, n), short);
  if (r0Charcoal(book)) {
    const line = el('p', 'px-note', t('prof.page.forge.charcoal', 'Steel needs Charcoal. Burn a log here to make it, or buy it from the smith.'));
    const sale = stockOf('wood:charcoal');
    const steel = SMELT_RECIPES.find((r) => r.inputs.some((i) => i.key === 'wood:charcoal'));
    const need = steel?.inputs.find((i) => i.key === 'wood:charcoal')?.n ?? 1;
    if (sale && forge.kind === 'shop') counterBuy(line, { el, p, state: _forge, rerender, key: 'wood:charcoal', need, sale, who: 'smith' });
    detail.append(line);
  }
  if (_forge.word) detail.append(el('p', 'prof-word', _forge.word));
}
const r0Charcoal = (book) => workOf(book, 'wood:charcoal') < 1;
const DAEDRIC_SMELT = SMELT_RECIPES.find((r) => r.embers > 0) ?? null;
const daedricWaits = (book) => !!DAEDRIC_SMELT && smeltable(DAEDRIC_SMELT, (k) => workOf(book, k), book.embers?.() ?? null) < 1;
export const DAEDRIC_LINE = 'A Daedric Ingot requires an Ebony Ingot and a Daedra\'s Heart, dropped by slain Daedra.';
const daedricWord = () => t('prof.page.forge.daedric', DAEDRIC_LINE);

const toolsWord = () => t('prof.page.family.tools', 'Tools');
export const ANVIL_FAMILIES = Object.freeze([wordRow('weapons', () => t('prof.page.family.weapons', 'Weapons')), wordRow('armour', () => t('prof.page.family.armour', 'Armor')),
  wordRow('tools', toolsWord), wordRow('kits', () => t('prof.page.family.kits', 'Repair Kits'))]);
export const anvilRecipes = (family, metal = null) => RECIPES.filter((r) => r.profession === 'smithing' && r.family === family && (metal == null || family === 'tools' || r.metal === metal));
const spendsOf = (r, book, heartwood) => recipeInputs(r, { heartwood: heartwood && takesHeartwood(r), joiner: book.track(r.profession)?.specs?.[50] === 'joiner' });
export const craftable = (r, held, inputs = r.inputs) => inputs.every((inp) => held(inp.key) >= inp.n);

export function chainOf(inputs, book) {
  const seen = new Map();
  const held = (k) => { if (!seen.has(k)) seen.set(k, workOf(book, k)); return seen.get(k); };
  return chainNeeded(inputs, held) ? chainPlan(inputs, held, { track: (prof) => book.track(prof), room: (k) => storesRoom(book.store(k)) }) : null;
}
export const fromRaw = (inputs, book) => chainOf(inputs, book)?.ok === true;
export const makeWord = (can, raw) => (can ? t('prof.page.craft.canMake', 'can make now') : raw ? t('prof.page.craft.fromRaw', 'can make from raw') : t('prof.page.craft.wants', 'needs materials'));
const workVerb = (id) => { const v = String(id).split(':')[0]; return ['burn', 'saw', 'cure', 'weave', 'cut', 'mix'].includes(v) ? v : 'smelt'; };
export function chainNote(box, el, p, book, inputs) {
  const plan = chainOf(inputs, book);
  if (!plan) return null;
  if (!plan.ok) {
    if (plan.short.length) box.append(el('p', 'px-note prof-short', `Not enough raw materials: short of ${plan.short.map((s) => `${p.name(s.key)} x${s.n}`).join(', ')}.`));
    if (plan.full.length) box.append(el('p', 'px-note prof-short', `Your Stores have no room for the ${plan.full.map((s) => p.name(s.key)).join(', ')} it would refine.`));
    return plan;
  }
  const made = new Map();
  for (const w of plan.works) {
    const r = smeltRecipe(w.id);
    if (!r) continue;
    const k = `${workVerb(w.id)} ${p.name(r.out)}`;
    made.set(k, (made.get(k) ?? 0) + w.count * chainYield(r, (prof) => book.track(prof)));
  }
  const raw = plan.spent.filter((s) => !inputs.some((i) => i.key === s.key));
  box.append(el('p', 'px-note prof-chain', `Refined first: ${[...made].map(([k, n]) => `${k} x${n}`).join(', ')}${raw.length ? `, from ${raw.map((s) => `${p.name(s.key)} x${s.n}`).join(', ')}` : ''}. The refining earns its own experience, and anything left over stays in your Stores.`));
  return plan;
}

/** @typedef {{ open: boolean, can: boolean, raw: boolean, share: number }} Standing */
export function standings(/** @type {(r: any) => Standing} */ of) {
  const seen = new Map();
  return (/** @type {any} */ r) => { if (!seen.has(r.id)) seen.set(r.id, of(r)); return /** @type {Standing} */ (seen.get(r.id)); };
}
export const heldShare = (/** @type {readonly { key: string, n: number }[]} */ inputs, /** @type {(k: string) => number} */ held) => {
  const all = inputs.reduce((n, i) => n + i.n, 0);
  return all > 0 ? inputs.reduce((n, i) => n + Math.min(i.n, Math.max(0, held(i.key))), 0) / all : 0;
};
const reach = (/** @type {Standing} */ s) => (!s.open ? 0 : s.can ? 3 : s.raw ? 2 : 1);
const byTier = (/** @type {readonly any[]} */ rs) => [...rs].sort((a, b) => b.tier - a.tier);
/** @param {{ recipes: readonly any[] }} pattern
 * @param {(r: any) => Standing} stand
 * @param {string|null} [madeOf] */
export function pickedOf(pattern, stand, madeOf = null) {
  const same = pattern.recipes.find((r) => r.madeOf === madeOf) ?? null;
  if (same && reach(stand(same)) >= 2) return same;
  const top = byTier(pattern.recipes);
  const best = top.find((r) => reach(stand(r)) === 3) ?? top.find((r) => reach(stand(r)) === 2);
  if (best) return best;
  let most = null;
  for (const r of top) if (stand(r).open && stand(r).share > 0 && (!most || stand(r).share > stand(most).share)) most = r;
  return most ?? same ?? pattern.recipes[0];
}
export function patternLead(/** @type {{ recipes: readonly any[] }} */ pattern, /** @type {(r: any) => Standing} */ stand) {
  let lead = pattern.recipes[0];
  for (const r of pattern.recipes) {
    const a = reach(stand(r)), b = reach(stand(lead));
    if (a > b || (a === 0 && b === 0 && r.rank < lead.rank)) lead = r;
  }
  return lead;
}
export const PATTERN_SHOWS = Object.freeze([wordRow('all', () => localizedText('all', 'All')), wordRow('can', () => t('prof.page.show.can', 'Can make now')),
  wordRow('first', () => t('prof.page.show.first', 'First-time bonus'))]);
export function patternFirst(/** @type {{ recipes: readonly any[] }} */ pt, /** @type {(r: any) => Standing} */ stand, /** @type {((r: any) => boolean|null)|null} */ first) {
  if (!first) return null;
  const open = pt.recipes.filter((r) => stand(r).open).map((r) => first(r)).filter((x) => x !== null);
  return !open.length ? null : open.includes(true) ? 'owed' : 'made';
}
/** @param {HTMLElement} detail
 * @param {Function} el
 * @param {readonly any[]} list
 * @param {any} state
 * @param {() => void} rerender
 * @param {{ stand: (r: any) => Standing, word: (r: any, s: Standing) => string, locked?: boolean, first?: ((r: any) => boolean|null)|null }} how */
export function patternRows(detail, el, list, state, rerender, { stand, word, locked = false, first = null }) {
  const patterns = patternsOf(list);
  const known = !!first && list.some((r) => first(r) !== null);
  const show = state.show === 'first' && !known ? 'all' : state.show ?? 'all';
  const shows = el('div', 'prof-shows');
  for (const [id, w] of PATTERN_SHOWS) {
    if (id === 'first' && !known) continue;
    const b = el('button', `prof-show${show === id ? ' on' : ''}`, w);
    b.type = 'button';
    b.disabled = locked;
    b.onclick = () => { state.show = id; rerender(); };
    shows.append(b);
  }
  detail.append(shows);
  const grid = el('div', 'prof-recipes');
  detail.append(grid);
  const shown = patterns.filter((pt) => {
    if (show === 'can') { const s = stand(patternLead(pt, stand)); return s.can || s.raw; }
    return show !== 'first' || patternFirst(pt, stand, first) === 'owed';
  });
  if (!shown.length) grid.append(el('p', 'px-note', show === 'can' ? t('prof.page.show.noneCan', 'Nothing here can be crafted with your current materials.') : t('prof.page.show.noneFirst', 'No first-time bonuses remain here at your current rank.')));
  for (const pt of shown) {
    const lead = patternLead(pt, stand);
    const s = stand(lead);
    const row = el('button', `prof-recipe${state.pattern === pt.id ? ' on' : ''}${s.can || s.raw ? '' : ' prof-locked'}`);
    row.type = 'button';
    row.disabled = locked;
    row.append(el('b', null, pt.name), el('span', 'prof-split', word(lead, s)));
    const f = patternFirst(pt, stand, first);
    if (f) row.append(el('span', `prof-first${f === 'made' ? ' made' : ''}`, firstBadge(f === 'owed')));
    row.onclick = () => { const r = pickedOf(pt, stand, state.madeOf); state.pattern = pt.id; state.picked = r.id; state.madeOf = r.madeOf; rerender(); };
    grid.append(row);
  }
}
export const FIRST_STAR = '\u2605';
export const pickedIn = (/** @type {readonly any[]} */ list, /** @type {any} */ state) => list.find((x) => x.id === state.picked && x.product === state.pattern) ?? null;
/** @param {HTMLElement} box
 * @param {Function} el
 * @param {readonly any[]} list
 * @param {any} r
 * @param {any} state
 * @param {() => void} rerender
 * @param {(r: any) => Standing} stand
 * @param {boolean} [locked]
 * @param {((r: any) => boolean|null)|null} [first] */
export function materialRow(box, el, list, r, state, rerender, stand, locked = false, first = null) {
  const made = list.filter((x) => x.product === r.product);
  if (made.length < 2) return;
  const row = el('div', 'prof-families prof-metals prof-made');
  for (const x of made) {
    const s = stand(x);
    const star = s.open && first?.(x) === true ? ` ${FIRST_STAR}` : '';
    const b = el('button', `prof-family${x.id === r.id ? ' on' : ''}${s.can || s.raw ? '' : ' prof-locked'}`, s.open ? `${x.madeOf}${star}` : `${x.madeOf} · rank ${x.rank}`);
    b.type = 'button';
    b.disabled = locked;
    b.onclick = () => { state.picked = x.id; state.madeOf = x.madeOf; rerender(); };
    row.append(b);
  }
  box.append(row);
}

function endHeat() {
  _anvil.off?.();
  _anvil.off = null;
  _anvil.strike = null;
  _anvil.act = null;
  _anvil.els = null;
  _anvil.actRecipe = null; _anvil.actWood = false;
}


export const BENCH_FAMILIES = Object.freeze([wordRow('staves', () => t('prof.page.family.staves', 'Staves')), wordRow('bows', () => t('prof.page.family.bows', 'Bows')),
  wordRow('arrows', () => localizedText('Arrows', 'Arrows')), wordRow('furniture', () => t('prof.page.family.furniture', 'Furniture')), wordRow('tools', toolsWord),
  wordRow('siege', () => t('prof.page.family.siege', 'Siege'))]);
const WOODS_OF = Object.freeze({ staves: WOODS.map((w) => `plank:${w.id}`), bows: WOODS.map((w) => `plank:${w.id}`), furniture: ['plank:pine', 'plank:oak', 'plank:cherry', 'plank:mahogany', 'plank:teak'] });
export const benchRecipes = (family, wood = null) => RECIPES.filter((r) => r.profession === 'carpentry' && r.family === family && (wood == null || !WOODS_OF[family] || r.wood === wood));
export const planeWord = (rep) => (rep ? (rep.clean ? t('prof.page.plane.clean', 'A clean pass, true to the grain.') : rep.seconds < PLANE_ACT.minS ? t('prof.page.plane.quick', 'Too quick. Draw the plane slowly.')
  : rep.seconds > PLANE_ACT.maxS ? t('prof.page.plane.slow', 'Too slow. The stroke wandered.') : t('prof.page.plane.strayed', 'The plane strayed from the grain.')) : '');



export const LOOM_FAMILIES = Object.freeze([wordRow('leather', () => localizedText('leather', 'Leather')), wordRow('clothing', () => t('prof.page.family.clothing', 'Clothing')),
  wordRow('furnishings', () => t('prof.page.family.furnishings', 'Furnishings')), wordRow('tools', toolsWord)]);
const CLOTHING_ROW = Object.freeze([wordRow('MensClothing', () => t('prof.page.loom.mens', 'Men\'s')), wordRow('WomensClothing', () => t('prof.page.loom.womens', 'Women\'s'))]);
export const loomRecipes = (family, cloth = null, clothing = 'MensClothing') => RECIPES.filter((r) => r.profession === 'outfitting' && r.family === family
  && (family !== 'clothing' || ((cloth == null || r.cloth === cloth) && r.group === clothing)));
export const dyeWord = (dye) => DYE_WORDS[DYE_NAMES[dye]]?.() ?? String(DYE_NAMES[dye] ?? dye).replace(/([a-z])([A-Z])/g, '$1 $2');
const DYE_WORDS = Object.freeze({
  Blue: () => t('prof.page.dye.blue', 'Blue'), Grey: () => t('prof.page.dye.grey', 'Gray'), Red: () => t('prof.page.dye.red', 'Red'),
  DarkBrown: () => t('prof.page.dye.darkBrown', 'Dark Brown'), Purple: () => t('prof.page.dye.purple', 'Purple'), LightBrown: () => t('prof.page.dye.lightBrown', 'Light Brown'),
  White: () => t('prof.page.dye.white', 'White'), Aquamarine: () => t('prof.page.dye.aquamarine', 'Aquamarine'), Yellow: () => t('prof.page.dye.yellow', 'Yellow'),
  Green: () => t('prof.page.dye.green', 'Green'),
});

export const _loomForTests = () => _loom;
function endStitch() {
  _loom.off?.();
  _loom.off = null;
  _loom.stitch = null;
  _loom.act = null;
  _loom.els = null;
  _loom.actRecipe = null; _loom.actDye = null;
}


export const CHISEL_DOWN_LINE = 'You set the chisel down. Nothing is spent.';
const chiselDownLine = () => t('prof.page.mason.down', CHISEL_DOWN_LINE);
export const _masonForTests = () => _mason;
function endChisel() {
  _mason.off?.();
  _mason.off = null;
  _mason.strike = null;
  _mason.act = null;
  _mason.els = null;
  _mason.actWhat = null;
}
function paintChisel() {
  const a = _mason.act, els = _mason.els;
  if (!a || !els?.lines) return;
  els.lines.forEach((b, i) => { b.classList.toggle('marked', i === a.mark); b.classList.toggle('at', i === a.state.at); });
  els.stone?.classList.toggle('prof-inband', a.onMark);
}
function chiselKey(e, strike) {
  if (isTextEntryTarget(e.target)) return;
  const d = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : 0;
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code ?? '');
  const line = digit ? Number(digit[1]) - 1 : -1;
  if (!d && !(line >= 0 && line < CHISEL_ACT.lines)) { actKey(e, _mason.els?.hit, strike); return; }
  e.preventDefault?.(); e.stopImmediatePropagation?.(); e.stopPropagation?.();
  if (e.repeat) return;
  if (d) { _mason.act?.move(d); paintChisel(); return; }
  _mason.act?.aim(line);
  strike(e);
}
function chiselLoop(finish) {
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((fn) => setTimeout(() => fn(Date.now()), 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) ?? clearTimeout;
  let last = null, id = 0, live = true, inStep = false;
  const clock = () => globalThis.performance?.now?.() ?? Date.now();
  const next = () => { id = raf(() => { if (inStep) setTimeout(step, 16); else step(); }); };
  const step = () => {
    if (!live || !_mason.act) return;
    inStep = true;
    try {
      const els = _mason.els;
      if (!els?.stone || els.stone.isConnected === false) { _mason.act.cancel(); endChisel(); return; }
      const t = clock();
      const dt = last == null ? 0 : Math.min(0.1, (t - last) / 1000);
      last = t;
      _mason.act.tick(dt);
      paintChisel();
      next();
    } finally { inStep = false; }
  };
  const strike = (e) => {
    const a = _mason.act;
    if (!a) return;
    const hit = a.strike(pressLead(e, last));
    if (hit == null) return;
    _mason.els?.marks?.[a.state.strikes.length - 1]?.classList.add(hit ? 'hit' : 'miss');
    if (a.state.done) { const clean = a.report().clean; endChisel(); finish(clean); } else paintChisel();
  };
  const key = (e) => chiselKey(e, strike);
  globalThis.document?.addEventListener?.('keydown', key, true);
  Promise.resolve().then(() => { if (live) next(); });
  _mason.off = () => { live = false; caf(id); globalThis.document?.removeEventListener?.('keydown', key, true); };
  return strike;
}
export const masonVerb = (id) => (id === 'cut:stone' ? t('prof.page.mason.cut', 'Cut') : t('prof.page.mason.mix', 'Mix'));

/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit */
function drawMasonBench(detail, rerender, kit) {
  const { el, divider } = kit;
  const p = _provider;
  if (!p?.mason || !p.smelt) return;
  const book = p.book;
  const bench = p.mason();
  detail.append(stationHead(divider, t('prof.page.mason', 'The Mason\'s Bench'), 'mason'));
  if (!bench) {
    endChisel();
    detail.append(el('p', 'px-note', t('prof.page.mason.away', 'Do masonry at a mason\'s bench in a General Store or your home. Store benches take a tenth of what you make, up to {fee} gold.', { fee: MASON_FEE })));
    return;
  }
  const track = book.track('masonry');
  const rank = track?.rank ?? 0;
  const specs = track?.specs ?? {};
  stationTrack(detail, kit, book, 'mason');
  detail.append(el('p', 'px-note', bench.kind === 'shop' ? t('prof.page.mason.shop', 'Mason\'s bench fee: a tenth of what you make, up to {fee} gold.', { fee: bench.fee }) : t('prof.page.mason.home', 'Your mason\'s bench.')));
  const made = madeOf(book);
  const short = purseShort(bench, 'mason');
  if (short) detail.append(el('p', 'px-note prof-short', short));
  if (_mason.act && getPref('gentleActs') === true) { _mason.act.cancel(); endChisel(); _mason.word = chiselDownLine(); }
  const striking = !!_mason.act;
  const gentle = getPref('gentleActs') === true;
  const elsewhere = handsAt(_mason);
  const held = (k) => workOf(book, k);
  const finishFor = (what) => async (clean) => {
    const c = clean === true && getPref('gentleActs') !== true;
    if (what.kind === 'work') {
      _mason.busy = true; _workingOn = what.id; rerender();
      const res = await settle(() => p.smelt(what.id, what.count, { clean: c }));
      _mason.busy = false; _workingOn = null; _mason.word = res?.text ?? null; rerender();
      return;
    }
    _mason.crafting = true; rerender();
    const res = p.craft ? await settle(() => p.craft(what.id, { clean: c })) : null;
    _mason.crafting = false; _mason.word = res?.text ?? null; rerender();
  };
  /** @returns {any} */
  const recipeOfWhat = (what) => (what.kind === 'work' ? MASON_RECIPES : MASONRY_RECIPES).find((x) => x.id === what.id) ?? null;
  const begin = (what) => {
    if (gentle) { void finishFor(what)(false); return; }
    _mason.act = createChiselAct({ strikes: chiselStrikes(recipeOfWhat(what)), markS: chiselMarkS(rank, p.chiselBand?.() ?? 1) });
    _mason.actWhat = what;
    rerender();
  };
  if (_mason.act && _mason.actWhat) {
    const what = _mason.actWhat;
    const r = recipeOfWhat(what);
    const label = what.kind === 'work' ? t('prof.page.chisel.work', '{name}, {n, plural, one {# time} other {# times}}', { name: p.name(r?.out ?? ''), n: what.count }) : (r?.name ?? '');
    const panel = el('div', 'prof-heat prof-chisel');
    panel.append(el('span', 'prof-heatword', t('prof.page.chisel.how', 'Chisel ({what}): strike the marked line {n, plural, one {once} other {# times}}. Click the line, or aim with the arrow keys and press Space.', { what: label, n: _mason.act.state.need })));
    const stone = el('div', 'prof-stone');
    const lines = [];
    for (let i = 0; i < CHISEL_ACT.lines; i++) {
      const b = el('button', `prof-chisel-line${i === _mason.act.mark ? ' marked' : ''}${i === _mason.act.state.at ? ' at' : ''}`, String(i + 1));
      b.type = 'button';
      b.setAttribute?.('aria-label', t('prof.page.chisel.line', 'Strike line {n}', { n: i + 1 }));
      let pointed = false;
      b.onpointerdown = (e) => { e?.preventDefault?.(); pointed = true; _mason.act?.aim(i); _mason.strike?.(e); };
      b.onclick = (e) => { if (pointed) { pointed = false; return; } _mason.act?.aim(i); _mason.strike?.(e); };
      lines.push(b);
      stone.append(b);
    }
    const marks = el('div', 'prof-strikes');
    const dots = [];
    for (let i = 0; i < _mason.act.state.need; i++) { const d = el('span', `prof-strike${i < _mason.act.state.strikes.length ? (_mason.act.state.strikes[i] ? ' hit' : ' miss') : ''}`, 'o'); dots.push(d); marks.append(d); }
    const hit = actButton(el, strikeWord(), (e) => _mason.strike?.(e));
    const cancel = el('button', 'act', t('prof.page.chisel.setDown', 'Set the chisel down'));
    cancel.type = 'button';
    cancel.onclick = () => { _mason.act?.cancel(); endChisel(); _mason.word = chiselDownLine(); rerender(); };
    panel.append(stone, marks, hit, cancel);
    detail.append(panel);
    _mason.els = { stone, lines, marks: dots, hit };
    if (!_mason.off) _mason.strike = chiselLoop(finishFor(what));
  }
  for (const r of MASON_RECIPES) {
    const open = workOpen(r, rank);
    const most = open ? smeltable(r, held) : 0;
    const per = workPer(r, r.more ? { [r.more.profession]: book.track(r.more.profession)?.specs?.[workSpecRank(r)] ?? null } : {});
    const row = el('div', `prof-smelt prof-mason${most ? '' : ' prof-locked'}`);
    const ins = workIns(r, p, held);
    const owed = open ? workFirstOwed(made, r) : null;
    row.append(el('b', null, workOut(p.name(r.out), per)), el('span', 'prof-split', [open ? ins : t('prof.page.work.insRank', '{inputs} · rank {rank}', { inputs: ins, rank: r.rank }), firstBadge(owed)].filter(Boolean).join(' · ')));
    const qty = el('input', 'prof-qty');
    qty.type = 'number'; qty.min = '1'; qty.max = String(Math.max(1, most));
    qty.value = String(Math.max(1, Math.min(_mason.counts[r.id] ?? 1, Math.max(1, most))));
    qty.oninput = () => { _mason.counts[r.id] = Math.max(1, Math.min(SMELT_MAX, Math.floor(Number(qty.value) || 1))); };
    const count = () => Math.max(1, Math.min(_mason.counts[r.id] ?? 1, smeltable(r, held)));
    const shut = _mason.busy || _mason.crafting || striking || most < 1 || !!short || !!elsewhere;
    const acts = el('span', 'prof-workacts');
    const go = el('button', 'act', _mason.busy && _workingOn === r.id ? benchBusyWord() : masonVerb(r.id));
    go.type = 'button';
    go.disabled = shut;
    go.onclick = () => { if (!go.disabled) begin({ kind: 'work', id: r.id, count: count() }); };
    const quick = el('button', 'act', t('prof.page.mason.quick', 'Quick'));
    quick.type = 'button';
    quick.disabled = shut;
    quick.onclick = () => { if (!quick.disabled) void finishFor({ kind: 'work', id: r.id, count: count() })(false); };
    acts.append(go, quick);
    row.append(qty, acts);
    detail.append(row);
  }
  detail.append(el('p', 'px-note', held('stone:rough') > 0
    ? t('prof.page.mason.works', 'Two Rough Stone make one Cut Stone (two for a Quarryman). Sulphur, Lead, and five Rough Stone mix into ten Mortar. Hit the marked line on every strike for 50% more Building experience.')
    : t('prof.page.mason.noStone', 'Quarry Rough Stone from boulders in rock fields with a Pick-Axe (Mining).')));
  const worksOwed = { cut: workFirstOwed(made, MASON_RECIPES.find((x) => x.id.startsWith('cut:'))), mix: workFirstOwed(made, MASON_RECIPES.find((x) => x.id.startsWith('mix:'))) };
  detail.append(el('p', 'px-note', masonWorksFirstLine(rank, professionName('masonry'), craftPayOf(book, 'masonry'), worksOwed)));
  if (elsewhere && !_mason.act) detail.append(el('p', 'px-note', handsLine(elsewhere)));
  detail.append(el('p', 'px-note', specs[100] === SCULPTOR ? t('prof.page.mason.decor', 'Stone decor, carved for a room of your own:')
    : t('prof.page.mason.decorSculptor', 'Stone decor, such as columns, benches, fonts, and statue plinths, is carved by a Sculptor (a Masonry specialization at rank 100).')));
  for (const r of MASONRY_RECIPES) {
    const open = recipeOpen(r, rank, specs);
    const can = open && craftable(r, held);
    const raw = open && !can && fromRaw(r.inputs, book);
    const row = el('button', `prof-recipe${_mason.picked === r.id ? ' on' : ''}${can || raw ? '' : ' prof-locked'}`);
    row.type = 'button';
    row.disabled = striking;
    row.append(el('b', null, r.name), el('span', 'prof-split', open ? makeWord(can, raw) : t('prof.page.mason.sculptors', 'a Sculptor\'s')));
    const owed = open ? recipeFirstOwed(made, r) : null;
    if (owed !== null) row.append(el('span', `prof-first${owed ? '' : ' made'}`, firstBadge(owed)));
    row.onclick = () => { _mason.picked = r.id; rerender(); };
    detail.append(row);
  }
  const r = MASONRY_RECIPES.find((x) => x.id === _mason.picked);
  if (r && p.craft) {
    const box = el('div', 'prof-craft');
    box.append(el('b', null, t('prof.page.mason.carvingHead', '{name} (Sculptor)', { name: r.name })));
    for (const inp of r.inputs) {
      const have = held(inp.key);
      const line = el('div', `prof-input${have >= inp.n ? '' : ' prof-short'}`);
      line.append(el('span', null, inputLine(p.name(inp.key), have, inp.n)));
      box.append(line);
    }
    const chain = chainNote(box, el, p, book, r.inputs);
    _mason.chained = chain?.ok === true;
    box.append(el('p', 'px-note', t('prof.page.mason.decorGoes', 'Stone decor goes to your things. Place it in a room of your own with Decorate.')));
    const open = recipeOpen(r, rank, specs);
    if (open) {
      const odds = qualityOdds(rank - r.rank, { masterwright: false });
      box.append(el('p', 'px-note', t('prof.page.mason.odds', 'Quality chances: {odds}. Odds improve the further your rank ({rank}) exceeds the recipe rank ({need}). Hit the marked line on every strike to raise the quality by one tier.', { odds: oddsText(odds), rank, need: r.rank })));
      box.append(el('p', 'px-note', craftXpLine(r, rank, professionName('masonry'), craftPayOf(book, 'masonry'), 0, recipeFirstOwed(made, r))));
    }
    const ready = open && (craftable(r, held) || chain?.ok === true) && !_mason.busy && !_mason.crafting && !_mason.act && !elsewhere && !short;
    const go = el('button', 'act primary', _mason.crafting ? benchBusyWord() : craftWord());
    go.type = 'button';
    go.disabled = !ready;
    go.onclick = () => { if (!go.disabled) begin({ kind: 'carve', id: r.id, count: 1 }); };
    const quick = el('button', 'act', quickWord());
    quick.type = 'button';
    quick.disabled = !ready;
    quick.onclick = () => { if (!quick.disabled) void finishFor({ kind: 'carve', id: r.id, count: 1 })(false); };
    box.append(el('p', 'px-note', BENCH_NOTE));
    detail.append(box);
  }
  if (_mason.word) detail.append(el('p', 'prof-word', _mason.word));
}

export const PAN_DOWN_LINE = 'You take the pan off the fire. Nothing is spent.';
const panDownLine = () => t('prof.page.fire.down', PAN_DOWN_LINE);
export const FIRE_AWAY_LINE = 'Cook at a fire, such as a campfire, a hearth, or a brazier. Stand close to its flame. Your dishes go to your pack.';
const fireAwayLine = () => t('prof.page.fire.away', FIRE_AWAY_LINE);
export const _cookForTests = () => _cook;
function endPan() {
  _cook.off?.();
  _cook.off = null;
  _cook.take = null;
  _cook.act = null;
  _cook.els = null;
  _cook.actRecipe = null;
}
function paintPan(reduced = false) {
  const a = _cook.act, els = _cook.els;
  if (!a || !els?.bar) return;
  els.marker.style.left = `${(Math.min(1, a.state.heat) * 100).toFixed(1)}%`;
  if (!reduced) els.bar.style.setProperty?.('--heat', a.state.heat.toFixed(3));
  els.bar.classList.toggle('prof-inband', a.inWindow);
  const n = a.state.takes.length;
  for (let i = 0; i < (els.marks?.length ?? 0); i++) {
    els.marks[i].classList.toggle('hit', i < n && a.state.takes[i] === true);
    els.marks[i].classList.toggle('miss', i < n && a.state.takes[i] === false);
  }
}
function panLoop(finish) {
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((fn) => setTimeout(() => fn(Date.now()), 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) ?? clearTimeout;
  let last = null, id = 0, live = true, inStep = false;
  const reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const clock = () => globalThis.performance?.now?.() ?? Date.now();
  const next = () => { id = raf(() => { if (inStep) setTimeout(step, 16); else step(); }); };
  const ended = () => { const clean = _cook.act?.report().clean === true; endPan(); finish(clean); };
  const step = () => {
    if (!live || !_cook.act) return;
    inStep = true;
    try {
      const els = _cook.els;
      if (!els?.bar || els.bar.isConnected === false) { _cook.act.cancel(); endPan(); return; }
      const t = clock();
      const dt = last == null ? 0 : Math.min(0.1, (t - last) / 1000);
      last = t;
      _cook.act.tick(dt);
      if (_cook.act.state.done) { ended(); return; }
      paintPan(reduced);
      next();
    } finally { inStep = false; }
  };
  const take = (e) => {
    const a = _cook.act;
    if (!a) return;
    const ok = a.take(pressLead(e, last));
    if (ok == null) return;
    if (a.state.done) ended(); else paintPan(reduced);
  };
  const key = (e) => actKey(e, _cook.els?.hit, take);
  globalThis.document?.addEventListener?.('keydown', key, true);
  Promise.resolve().then(() => { if (live) next(); });
  _cook.off = () => { live = false; caf(id); globalThis.document?.removeEventListener?.('keydown', key, true); };
  return take;
}

/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit */
function drawCookFire(detail, rerender, kit) {
  const { el, divider } = kit;
  const p = _provider;
  if (!p?.fire || !p.craft) return;
  const book = p.book;
  const fire = p.fire();
  detail.append(stationHead(divider, t('prof.page.fire', 'The Fire'), 'fire'));
  if (!fire) {
    endPan();
    detail.append(el('p', 'px-note', fireAwayLine()));
    return;
  }
  const track = book.track('cooking');
  const rank = track?.rank ?? 0;
  const specs = track?.specs ?? {};
  const skillet = p.skillet?.() === true;
  stationTrack(detail, kit, book, 'fire');
  detail.append(el('p', 'px-note', `${t('prof.page.fire.here', 'A fire to cook at.')} ${skillet ? t('prof.page.fire.skillet', 'Your Skillet widens the timing window.') : t('prof.page.fire.noSkillet', 'A Skillet in your pack widens the timing window.')}`));
  if (_cook.act && getPref('gentleActs') === true) { _cook.act.cancel(); endPan(); _cook.word = panDownLine(); }
  const gentle = getPref('gentleActs') === true;
  const elsewhere = handsAt(_cook);
  const held = (k) => workOf(book, k);
  const finishFor = (id) => async (clean) => {
    _cook.crafting = true; rerender();
    const res = await settle(() => p.craft(id, { clean: clean === true && getPref('gentleActs') !== true }));
    _cook.crafting = false; _cook.word = res?.text ?? null; rerender();
  };
  if (_cook.act && _cook.actRecipe) {
    const panel = el('div', 'prof-heat prof-pan');
    panel.append(el('span', 'prof-heatword', t('prof.page.fire.how', 'Cooking {dish}: take each pan off the fire inside the marked window (Space). {n, plural, one {# pan} other {# pans}}.', { dish: dishOf(_cook.actRecipe)?.name ?? '', n: _cook.act.state.need })));
    const bar = el('div', 'prof-heatbar prof-panbar');
    const band = el('div', 'prof-heatband');
    band.style.left = `${(_cook.act.state.lo * 100).toFixed(1)}%`;
    band.style.width = `${((_cook.act.state.hi - _cook.act.state.lo) * 100).toFixed(1)}%`;
    const marker = el('div', 'prof-heatmark');
    bar.append(band, marker);
    const marks = el('div', 'prof-strikes');
    const dots = [];
    for (let i = 0; i < _cook.act.state.need; i++) {
      const t = _cook.act.state.takes[i];
      const d = el('span', `prof-strike${t === true ? ' hit' : t === false ? ' miss' : ''}`, 'o');
      dots.push(d);
      marks.append(d);
    }
    const hit = actButton(el, t('prof.page.fire.take', 'Take pan off'), (e) => _cook.take?.(e));
    const cancel = el('button', 'act', t('prof.page.fire.setAside', 'Set pan aside'));
    cancel.type = 'button';
    cancel.onclick = () => { _cook.act?.cancel(); endPan(); _cook.word = panDownLine(); rerender(); };
    panel.append(bar, marks, hit, cancel);
    detail.append(panel);
    _cook.els = { bar, marker, marks: dots, hit };
    if (!_cook.off) _cook.take = panLoop(finishFor(_cook.actRecipe));
  }
  const stand = standings((x) => {
    const open = recipeOpen(x, rank, specs), can = open && craftable(x, held);
    return { open, can, raw: false, share: heldShare(x.inputs, held) };
  });
  const made = madeOf(book), first = (/** @type {any} */ x) => recipeFirstOwed(made, x);
  patternRows(detail, el, COOKING_RECIPES, _cook, rerender, { stand, word: (x, s) => (s.open ? (s.can ? t('prof.page.fire.canCook', 'can cook now') : t('prof.page.craft.wants', 'needs materials')) : rankWord(x.rank)), locked: !!_cook.act, first });
  const r = pickedIn(COOKING_RECIPES, _cook);
  if (r) {
    const box = el('div', 'prof-craft');
    box.append(el('b', null, craftHead(r.name, r.rank)));
    materialRow(box, el, COOKING_RECIPES, r, _cook, rerender, stand, !!_cook.act, first);
    for (const inp of r.inputs) {
      const have = held(inp.key);
      const line = el('div', `prof-input${have >= inp.n ? '' : ' prof-short'}`);
      line.append(el('span', null, inputLine(p.name(inp.key), have, inp.n)));
      box.append(line);
    }
    const hand = dishHand(r, specs[100]);
    const serves = craftCount(r, specs[100], specs[50]);
    const steps = Math.max(0, Math.trunc(Number(p.cookSteps?.()) || 0));
    const effect = dishEffectText(dishOf(r.id), hand);
    box.append(el('p', 'px-note', hand === HAND_PROVISIONER ? t('prof.page.fire.effectKept', '{effect}. Yours never spoil.', { effect }) : t('prof.page.fire.effect', '{effect}.', { effect })));
    const pay = craftPayOf(book, 'cooking'), clean = paidXp(cookXp(rank, { clean: true, steps }), { pct: pay.pct });
    box.append(el('p', 'px-note', `${serves > 1 ? t('prof.page.fire.servesTwo', 'Makes two servings for your pack (Cook specialization).') : t('prof.page.fire.servesOne', 'Makes one serving for your pack.')} ${pay.limit.room === 0 ? t('prof.page.fire.pansOnly', '{pans, plural, one {# pan} other {# pans}}.', { pans: panCount(r) }) : t('prof.page.fire.pans',
      '{pans, plural, one {# pan} other {# pans}}. Take every pan off in time for {clean} {profession} experience, not {xp}{steps, plural, =0 {} one { (Apothecary step in both)} other { (# Apothecary steps in both)}}.',
      { pans: panCount(r), steps, xp: paidXp(steps > 0 ? cookXp(rank, { steps }) : cookXp(rank), { pct: pay.pct }), clean, profession: professionName('cooking') })}`));
    const firstWord = dishFirstLine(r, professionName('cooking'), pay, clean, first(r));
    if (firstWord) box.append(el('p', 'px-note', firstWord));
    const ready = recipeOpen(r, rank, specs) && craftable(r, held) && !_cook.crafting && !_cook.act && !elsewhere;
    const go = el('button', 'act primary', _cook.crafting ? t('prof.page.fire.cooking', 'At the fire...') : t('prof.page.fire.cook', 'Cook'));
    go.type = 'button';
    go.disabled = !ready;
    go.onclick = () => {
      if (go.disabled) return;
      if (gentle) { void finishFor(r.id)(false); return; }
      _cook.act = createPanAct({ pans: panCount(r), done: panWindow(rank, p.panBand?.() ?? 1, skillet) });
      _cook.actRecipe = r.id;
      rerender();
    };
    const quick = el('button', 'act', t('prof.page.fire.quick', 'Quick cook'));
    quick.type = 'button';
    quick.disabled = !ready;
    quick.onclick = () => { if (!quick.disabled) void finishFor(r.id)(false); };
    box.append(go, quick);
    craftTimes(box, el, _cook, rerender, { ready, most: recipeOpen(r, rank, specs) ? craftsHeld(r.inputs, book) : 0, once: () => p.craft(r.id, { clean: false }) });
    detail.append(box);
  }
  detail.append(el('p', 'px-note', t('prof.page.fire.sources', 'Get Raw Meat by skinning, Raw Fish by netting, herbs from patches, and Mushrooms, Eggs, Apples, and Oranges with a Basket. They go to your Materials Bag, then your pack. Roasting a Raw Fish by itself earns no Cooking experience.')));
  if (elsewhere && !_cook.act) detail.append(el('p', 'px-note', handsLine(elsewhere)));
  if (_cook.word) detail.append(el('p', 'prof-word', _cook.word));
}

export const FACET_DOWN_LINE = 'You set the stone down. Nothing is spent.';
const facetDownLine = () => t('prof.page.jewel.down', FACET_DOWN_LINE);
export const _jewelForTests = () => _jewel;
export const jewelRecipes = (piece, base, grade = 'plain') => JEWELCRAFTING_RECIPES.filter((r) => r.product === piece && r.id.split(':')[1] === base && (gemGradeOfKey(r.gem) ?? 'plain') === grade);
export function gemGradeWord(grade) {
  switch (grade) {
    case 'chipped': return t('prof.page.jewel.grade.chipped', 'Chipped');
    case 'flawed': return t('prof.page.jewel.grade.flawed', 'Flawed');
    case 'flawless': return t('prof.page.jewel.grade.flawless', 'Flawless');
    case 'perfect': return t('prof.page.jewel.grade.perfect', 'Perfect');
    default: return t('prof.page.jewel.grade.plain', 'Plain gems');
  }
}
export function jewelPointsLine(r, hand = null) {
  const pct = jewelPointsPct(r, hand);
  const pts = jewelPoints(r, templateByIndex(r.templateIndex)?.enchantmentPoints ?? 0, hand);
  return pct ? t('prof.page.jewel.pointsPct', '{pts, number} enchantment points (+{pct}%)', { pts, pct }) : t('prof.page.jewel.points', '{pts, number} enchantment points', { pts });
}
function endFacet() {
  _jewel.off?.();
  _jewel.off = null;
  _jewel.stop = null;
  _jewel.act = null;
  _jewel.els = null;
  _jewel.actRecipe = null; _jewel.actWood = false; _jewel.actCracked = false;
}
function paintFacet(reduced = false) {
  const a = _jewel.act, els = _jewel.els;
  if (!a || !els?.bar) return;
  els.marker.style.left = `${((a.bearing / 360) * 100).toFixed(1)}%`;
  if (!reduced) els.gem?.style?.setProperty?.('transform', `rotate(${a.bearing.toFixed(1)}deg)`);
  els.band.style.left = `${(((a.state.light - a.state.half) / 360) * 100).toFixed(1)}%`;
  els.bar.classList.toggle('prof-inband', a.inWindow);
  const n = a.state.cuts.length;
  for (let i = 0; i < (els.marks?.length ?? 0); i++) {
    els.marks[i].classList.toggle('hit', i < n && a.state.cuts[i] === true);
    els.marks[i].classList.toggle('miss', i < n && a.state.cuts[i] === false);
  }
}


const ALCHEMY_AWAY = 'Brew at an alchemy station in your home, an alchemist shop, or a Mages Guild hall. Public stations charge a tenth of the potion value, up to {fee} gold per brew. Potions go to your pack.';
export const ALCHEMY_AWAY_LINE = formatMessage(ALCHEMY_AWAY, { fee: ALCHEMY_FEE });
const alchemyAwayLine = () => t('prof.page.alchemy.away', ALCHEMY_AWAY, { fee: ALCHEMY_FEE });
export const _alchemyForTests = () => _alchemy;
export const POTENT_NONE_LINE = 'Never Potent (a cure acts at once)';
export function potentLine(rank, specs, unbruised = 0, potion = null, steps = 0) {
  if (potion && !potentAble(potion)) return t('prof.page.alchemy.neverPotent', POTENT_NONE_LINE);
  const c = potentChance(rank, { distiller: specs?.[50] === DISTILLER, unbruised, steps });
  const pct = potentPct(specs?.[100] ?? null);
  return !potion ? t('prof.page.alchemy.potentAny', 'Potent {c}% (+{pct}% magnitude or duration)', { c, pct })
    : potentLasts(potion) ? t('prof.page.alchemy.potentLasts', 'Potent {c}% (lasts {pct}% longer)', { c, pct }) : t('prof.page.alchemy.potent', 'Potent {c}% (+{pct}% magnitude)', { c, pct });
}
/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit */
function drawAlchemyStation(detail, rerender, kit) {
  const { el, divider } = kit;
  const p = _provider;
  if (!p?.alchemy || !p.brew) return;
  const book = p.book;
  const station = p.alchemy();
  detail.append(stationHead(divider, t('prof.page.alchemy', 'The Alchemy Station'), 'alchemy'));
  if (!station) {
    detail.append(el('p', 'px-note', alchemyAwayLine()));
    return;
  }
  const track = book.track('alchemy');
  const rank = track?.rank ?? 0;
  const specs = track?.specs ?? {};
  const n = brewCount(rank, specs[50]);
  const steps = Math.max(0, Math.trunc(Number(p.alchemySteps?.()) || 0));
  const brewLine = t('prof.page.alchemy.brewAt', '{n, plural, one {# potion} other {# potions}} per brew. {potent}{withSteps, select, yes { (including +{apothecary}% from the Apothecary)} other {}}. +{unbruised}% for each unbruised herb.',
    { n, potent: potentLine(rank, specs, 0, null, steps), withSteps: steps > 0 ? 'yes' : 'no', apothecary: POTENT.apothecary * steps, unbruised: POTENT.unbruised });
  stationTrack(detail, kit, book, 'alchemy');
  detail.append(el('p', 'px-note', `${station.kind === 'shop' ? t('prof.page.alchemy.shop', 'Station fee: a tenth of the potion value, up to {fee} gold per brew.', { fee: station.fee }) : t('prof.page.alchemy.home', 'Your alchemy station.')} ${brewLine}${n > 1 ? ` ${t('prof.page.alchemy.counterOne', 'Potions made only from Apothecary goods yield just one.')}` : ''}`));
  const short = purseShort(station, 'alchemy');
  if (short) detail.append(el('p', 'px-note prof-short', short));
  const held = (k) => workOf(book, k);
  for (const potion of POTIONS) {
    const open = rank >= potion.rank;
    const keys = brewKeys(potion, held);
    const spends = brewSpends(potion, keys) ?? [];
    const can = open && spends.every((i) => held(i.key) >= i.n);
    const row = el('button', `prof-recipe${_alchemy.picked === potion.id ? ' on' : ''}${can ? '' : ' prof-locked'}`);
    row.type = 'button';
    row.append(el('b', null, potion.name), el('span', 'prof-split', open ? (can ? t('prof.page.alchemy.canBrew', 'can brew now') : t('prof.page.alchemy.wants', 'needs ingredients')) : rankWord(potion.rank)));
    const owed = open ? brewFirstOwed(madeOf(book), potion) : null;
    if (owed !== null) row.append(el('span', `prof-first${owed ? '' : ' made'}`, firstBadge(owed)));
    row.onclick = () => { _alchemy.picked = potion.id; rerender(); };
    detail.append(row);
  }
  const potion = POTIONS.find((x) => x.id === _alchemy.picked);
  if (potion) {
    const box = el('div', 'prof-craft');
    box.append(el('b', null, craftHead(potion.name, potion.rank)));
    const keys = brewKeys(potion, held);
    const spends = brewSpends(potion, keys) ?? [];
    for (const inp of spends) {
      const have = held(inp.key);
      const line = el('div', `prof-input${have >= inp.n ? '' : ' prof-short'}`);
      line.append(el('span', null, inputLine(p.name(inp.key), have, inp.n)));
      const sale = APOTHECARY_STOCK.find((x) => x.key === inp.key);
      if (sale && have < inp.n) counterBuy(line, { el, p, state: _alchemy, rerender, key: inp.key, need: inp.n - have, sale, who: 'apothecaries', counter: 'apothecaries' });
      box.append(line);
    }
    const gathered = potentAble(potion) ? potion.ingredients.filter((t) => ingredientKeys(t).some((k) => k.startsWith('p'))).length : 0;
    const made = brewCount(rank, specs[50], potion);
    const pay = craftPayOf(book, 'alchemy'), profession = professionName('alchemy');
    const xp = paidXp(brewXp(potion, rank), { pct: pay.pct }), owed = brewFirstOwed(madeOf(book), potion);
    const more = owed === false ? 0 : brewFirstXp(potion);
    box.append(el('p', 'px-note', [
      t('prof.page.alchemy.made', '{n, plural, one {# potion} other {# potions}} per brew.', { n: made }),
      t('prof.page.alchemy.potentLine', '{potent}{gathered, select, yes {, plus {unbruised}% for each of its herbs you picked unbruised} other {}}.', { potent: potentLine(rank, specs, 0, potion, steps), gathered: gathered ? 'yes' : 'no', unbruised: POTENT.unbruised }),
      capLine(profession, pay, xp + more)
        || (owed === false ? t('prof.page.alchemy.xpMade', '{xp} {profession} experience. You have brewed this before, so no first-time bonus.', { xp, profession })
          : more > 0 ? (owed === true ? t('prof.page.alchemy.xpOwed', '{xp} {profession} experience, plus a {more, number} first-time bonus.', { xp, profession, more })
            : t('prof.page.alchemy.xpFirst', '{xp} {profession} experience, and {more, number} the first time.', { xp, profession, more }))
            : t('prof.page.alchemy.xpShop', '{xp} {profession} experience. Potions made only from Apothecary goods earn no first-time bonus.', { xp, profession })),
    ].join(' ')));
    const ready = rank >= potion.rank && spends.length > 0 && spends.every((i) => held(i.key) >= i.n) && !_alchemy.crafting && !short;
    const go = el('button', 'act primary', _alchemy.crafting ? t('prof.page.alchemy.brewing', 'Brewing...') : t('prof.page.alchemy.go', 'Brew'));
    go.type = 'button';
    go.disabled = !ready;
    go.onclick = async () => {
      if (go.disabled || _alchemy.crafting) return;
      _alchemy.crafting = true; rerender();
      const res = await settle(() => p.brew(potion.id, keys));
      _alchemy.crafting = false; _alchemy.word = res?.text ?? null; rerender();
    };
    box.append(go);
    detail.append(box);
  }
  if (p.smelt) {
    detail.append(el('p', 'px-note', t('prof.page.alchemy.distilNote', 'Distil {n} Rain Water into 1 Pure Water. Catch rain water in a Rain Bucket set out in the rain, or buy it at the Apothecary counter.', { n: DISTIL_IN })));
    workRows(detail, rerender, el, DISTIL_RECIPES, _alchemy, t('prof.page.alchemy.distil', 'Distil'), t('prof.page.alchemy.distilling', 'Distilling...'), (id, k) => /** @type {any} */ (p.smelt)(id, k), short);
    if (specs[100] === TRANSMUTER.id) workRows(detail, rerender, el, TRANSMUTE_RECIPES, _alchemy, t('prof.page.alchemy.transmute', 'Transmute'), t('prof.page.alchemy.transmuting', 'Transmuting...'), (id, k) => /** @type {any} */ (p.smelt)(id, k), short);
    else detail.append(el('p', 'px-note', t('prof.page.alchemy.transmuter', 'A Transmuter (an Alchemy specialization at rank 100) turns two of a metal and one Mercury into the next metal up. The chain is Tin, Copper, Silver, Gold, and Platinum.')));
  }
  detail.append(el('p', 'px-note', t('prof.page.alchemy.sources', 'Herbs come from Herbalism, metals and gems from veins, the Pearl from the sea, and body parts from Hunting. Buy the rest at the Apothecary counter. Your potions go to your pack.')));
  if (_alchemy.word) detail.append(el('p', 'prof-word', _alchemy.word));
}

const ENCHANT_AWAY = 'Disenchant crafted gear at an enchanting station in your home or a Mages Guild hall. Guild stations charge a tenth of the item value, up to {fee} gold. Disenchanted items yield Arcane Essence in your Stores.';
export const ENCHANT_AWAY_LINE = formatMessage(ENCHANT_AWAY, { fee: ENCHANT_FEE });
const enchantAwayLine = () => t('prof.page.enchant.away', ENCHANT_AWAY, { fee: ENCHANT_FEE });
export const _enchantForTests = () => _enchant;
export const ENCHANT_FULL_LINE = (room) => t('prof.page.enchant.full', '{n, plural, =0 {Your Stores have no room for more Arcane Essence. Any Essence from this item will be lost.} other {Your Stores have room for # more Arcane Essence. The rest will be lost.}}', { n: Math.max(0, room) });
export const ENCHANT_UNDER_LINE = (points) => t('prof.page.enchant.under', '{points, number} points. One Arcane Essence needs {per, number}.', { points, per: ESSENCE_POINTS });
/** @param {any[]|null|undefined} items
 * @param {{ kept?: (provenance: string) => boolean, book?: any }} [o]
 * @returns {Array<{ provenance: string, name: string, points: number, essence: number, recipe: string }>} */
export function disenchantableOf(items, { kept = () => false, book = null } = {}) {
  const disenchanter = book?.track?.('enchanting')?.specs?.[50] === DISENCHANTER;
  return (items ?? []).filter((it) => it?.provenance && typeof it.recipe === 'string' && !tradeRefusal(it) && !isLocked(it) && !kept(it.provenance))
    .map((it) => {
      const r = recipeById(it.recipe);
      const points = r?.kind === 'jewel' && Number.isSafeInteger(it.enchantmentPoints) ? it.enchantmentPoints : piecePoints(r);
      return { provenance: it.provenance, name: itemLongName(it), points, essence: essenceOf(points, disenchanter), recipe: it.recipe };
    }).filter((x) => x.points > 0);
}
/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit */
function drawEnchantingStation(detail, rerender, kit, includeReforge = true) {
  const { el, divider } = kit;
  const p = _provider;
  if (!p?.enchanter || !p.disenchant || !p.disenchantable) return;
  const book = p.book;
  const station = p.enchanter();
  detail.append(stationHead(divider, t('prof.page.enchant', 'The Enchanting Station'), 'enchant'));
  if (!station) {
    detail.append(el('p', 'px-note', enchantAwayLine()));
    return;
  }
  const track = book.track('enchanting');
  const rank = track?.rank ?? 0;
  const specs = track?.specs ?? {};
  const pct = enchantDiscountPct(rank, specs[50] ?? null);
  stationTrack(detail, kit, book, 'enchant');
  detail.append(el('p', 'px-note', [station.kind === 'shop' ? t('prof.page.enchant.shop', 'Guild enchanter fee: a tenth of the item value, up to {fee} gold.', { fee: station.fee }) : t('prof.page.enchant.home', 'Your enchanting station.'),
    pct ? t('prof.page.enchant.pctAt', 'Enchanting at the item maker costs you {pct}% less.', { pct }) : ''].filter(Boolean).join(' ')));
  const short = purseShort(station, 'enchanter');
  if (short) detail.append(el('p', 'px-note prof-short', short));
  const pieces = p.disenchantable();
  const ess = book.store?.(ARCANE_ESSENCE.key) ?? { own: workOf(book, ARCANE_ESSENCE.key) };
  const room = storesRoomOf(book, ess);
  if (!pieces.some((pc) => pc.essence >= 1)) detail.append(el('p', 'px-note', t('prof.page.enchant.none', 'No crafted item in your pack has enough enchantment to yield Essence. Only player-crafted online items can be disenchanted.')));
  const pay = craftPayOf(book, 'enchanting');
  const ownXp = (/** @type {any} */ pc) => disenchantXp(recipeById(pc.recipe), rank, essenceOf(pc.points), true);
  const capped = capLine(professionName('enchanting'), pay, Math.max(0, ...pieces.map((pc) => paidXp(ownXp(pc), { pct: pay.pct, focus: pay.focus, rank: pay.rank }))));
  if (capped) detail.append(el('p', 'px-note', capped));
  if (pieces.some((pc) => pc.essence >= 1 && counterMade(recipeById(pc.recipe)))) detail.append(el('p', 'px-note', t('prof.page.enchant.cloth', 'Gear made solely of cloth grants Enchanting experience only if it uses no bought or looted materials and was never sold.')));
  for (const pc of pieces) {
    if (!(pc.essence >= 1)) {
      const row = el('div', 'prof-smelt prof-locked');
      const b = el('button', 'act', t('prof.page.enchant.go', 'Disenchant'));
      b.type = 'button';
      b.disabled = true;
      row.append(el('b', null, pc.name), el('span', 'prof-split', ENCHANT_UNDER_LINE(pc.points)), b);
      detail.append(row);
      continue;
    }
    const row = el('div', 'prof-smelt');
    const base = essenceOf(pc.points);
    const gives = { points: pc.points, essence: pc.essence, xp: paidXp(disenchantXp(recipeById(pc.recipe), rank, base, true), pay) };
    row.append(el('b', null, pc.name), el('span', 'prof-split', specs[50] === DISENCHANTER
      ? t('prof.page.enchant.givesTwo', '{points, number} points: {essence} Arcane Essence, +{xp} Enchanting experience (two for a Disenchanter)', gives)
      : t('prof.page.enchant.gives', '{points, number} points: {essence} Arcane Essence, +{xp} Enchanting experience', gives)));
    const armed = _enchant.armed === pc.provenance;
    const b = el('button', 'act', _enchant.busy && armed ? t('prof.page.enchant.busy', 'Disenchanting...') : armed ? t('prof.page.enchant.armed', 'Press again to destroy') : t('prof.page.enchant.go', 'Disenchant'));
    b.type = 'button';
    if (pc.essence > room) row.append(el('span', 'prof-short', ENCHANT_FULL_LINE(room)));
    b.disabled = _enchant.busy || !!short;
    b.onclick = async () => {
      if (_enchant.busy) return;
      if (!armed) { _enchant.armed = pc.provenance; rerender(); return; }
      _enchant.busy = true; rerender();
      const res = await settle(() => /** @type {any} */ (p.disenchant)(pc.provenance));
      _enchant.busy = false; _enchant.armed = null; _enchant.word = res?.text ?? null; rerender();
    };
    row.append(b);
    detail.append(row);
  }
  if (_enchant.word) detail.append(el('p', 'prof-word', _enchant.word));
  if (includeReforge) drawEssenceReforge(detail, rerender, { el, divider }, rank, short);
}

export const KIT_REACH_LINE = 'A Repair Kit restores a quarter of the condition of a weapon or armor of its metal, once. It repairs up to three quarters, or nine tenths with a Superior or Masterwork kit.';
export const TEMPER_HOW = (where) => (where === 'loom'
  ? t('prof.page.temper.howLoom', 'A tailor tempers leather armor or a garment one grade better, up to Superior. It takes a found or made piece of Rare or below, half its recipe\'s leather or bolts, and that recipe\'s rank.')
  : t('prof.page.temper.howAnvil', 'A smith tempers a weapon or a piece of metal armor one grade better, up to Superior. It takes a found or made piece of Rare or below, half its recipe\'s ingots, and that recipe\'s rank.'));
export const TEMPER_NONE = 'Nothing in your pack can be tempered here. Legendary, Aetheric, artifact and Sigil pieces can\'t be tempered, Superior and Masterwork pieces are already at the top, and worn pieces must be taken off first.';
export const _temperForTests = () => _temper;
export const _essReforgeForTests = () => _essReforge;
/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit
 * @param {'anvil'|'loom'} where */
function drawTemper(detail, rerender, { el, divider }, where) {
  const p = _provider;
  if (!p?.temperable || !p.temper) return;
  const station = (where === 'loom' ? p.loom?.() : p.forge?.()) ?? null;
  if (!station) return;
  const craft = where === 'loom' ? 'outfitting' : 'smithing';
  const book = p.book;
  const rank = book.track(craft)?.rank ?? 0;
  detail.append(divider(where === 'loom' ? t('prof.page.temper.atLoom', 'Temper at the Loom') : t('prof.page.temper.atAnvil', 'Temper at the Anvil')), el('p', 'px-note', TEMPER_HOW(where)));
  const short = purseShort(station, where === 'loom' ? 'temperLoom' : 'temperAnvil');
  if (short) detail.append(el('p', 'px-note prof-short', short));
  const pieces = p.temperable(where);
  if (!pieces.length) detail.append(el('p', 'px-note', TEMPER_NONE));
  const pay = craftPayOf(book, craft);
  const tempered = pieces.map((pc) => recipeById(pc.recipe)).filter((r) => temperableRecipe(r));
  const held = capLine(professionName(craft), pay, Math.max(0, ...tempered.map((r) => paidXp(temperXp(r, rank), { pct: pay.pct, focus: pay.focus, rank: pay.rank }))));
  if (held) detail.append(el('p', 'px-note', held));
  for (const pc of pieces) {
    const r = recipeById(pc.recipe);
    if (!temperableRecipe(r)) continue;
    const cost = temperCost(r, pc.quality);
    const spec100 = book.track(craft)?.specs?.[100];
    const cap = temperCap(r, rank, spec100, pay.focus), open = rank >= r.rank && pc.quality + 1 <= cap;
    const have = workOf(book, cost.key) >= cost.n;
    const row = el('div', 'prof-smelt');
    row.append(el('b', null, pc.name), el('span', 'prof-split', `${QUALITY_NAMES[pc.quality]} to ${QUALITY_NAMES[pc.quality + 1]} - ${cost.n} ${p.name(cost.key)}, +${paidXp(temperXp(r, rank), pay)} ${professionName(craft)} XP`));
    if (open && !have) row.append(el('span', 'prof-short', `Needs ${cost.n} ${p.name(cost.key)}.`));
    const stop = pc.quality + 1 <= temperCap(r, rank, spec100) ? t('prof.page.temper.focusOnly', 'Focus only') : `Capped at ${QUALITY_NAMES[cap]}`;
    const b = el('button', 'act', _temper.busy === pc.item ? t('prof.page.temper.busy', 'Tempering...') : open ? t('prof.page.temper.go', 'Temper') : rank >= r.rank ? stop : `${professionName(craft)} ${r.rank}`);
    b.type = 'button';
    b.disabled = !!_temper.busy || !!short || !open || !have || !!handsAt(null);
    b.onclick = async () => {
      if (_temper.busy) return;
      _temper.busy = pc.item; _temper.where = where; _temper.word = null; rerender();
      const res = await /** @type {any} */ (p.temper)(pc);
      _temper.busy = null; _temper.word = res?.text ?? null; rerender();
    };
    row.append(b);
    detail.append(row);
  }
  if (_temper.word && _temper.where === where) detail.append(el('p', 'prof-word', _temper.word));
}

export const ESSENCE_REFORGE_HOW = () => t('prof.page.reforge.how', 'An Enchanter can replace one bonus on a Magic item for {magic} Arcane Essence, or on a Rare item for {rare}. Choose the new bonus type before paying.', { magic: REFORGE_ESSENCE.magic, rare: REFORGE_ESSENCE.rare });
export const ESSENCE_REFORGE_RANK_LINE = () => t('prof.page.reforge.rank', 'From Enchanting {rank} on, you can spend Arcane Essence here to replace one bonus on a Magic or Rare item with another bonus type.', { rank: REFORGE_RANK });
export const ESSENCE_REFORGE_NONE = 'Nothing in your pack can be reforged. It takes an identified Magic or Rare piece you are not wearing.';
/** @param {HTMLElement} detail
 * @param {() => void} rerender
 * @param {{ el: Function, divider: (w: string) => HTMLElement }} kit
 * @param {number} rank
 * @param {string|null} short */
function drawEssenceReforge(detail, rerender, { el, divider }, rank, short) {
  const p = _provider;
  if (!p?.reforgeable || !p.essenceReforge) return;
  detail.append(divider(t('prof.page.reforge.divider', 'Reforge with Essence')));
  if (rank < REFORGE_RANK) { detail.append(el('p', 'px-note', ESSENCE_REFORGE_RANK_LINE())); return; }
  detail.append(el('p', 'px-note', ESSENCE_REFORGE_HOW()));
  const ess = p.book.store?.(ARCANE_ESSENCE.key) ?? { own: workOf(p.book, ARCANE_ESSENCE.key) };
  const have = (ess.own | 0) + (ess.bought | 0) + (ess.loose | 0);
  const pieces = p.reforgeable();
  if (!pieces.length) detail.append(el('p', 'px-note', ESSENCE_REFORGE_NONE));
  for (const pc of pieces) {
    const n = reforgeEssence(pc.tier);
    if (!n) continue;
    const row = el('div', 'prof-smelt');
    row.append(el('b', null, pc.name), el('span', 'prof-split', `${n} Arcane Essence + ${upgradeArgents('reforge', pc.tier)} Imperial Argents${pc.fee > 0 ? ` + ${pc.fee} gold` : ''}`));
    if (have < n) row.append(el('span', 'prof-short', `Needs ${n} Arcane Essence, and your Stores hold ${have}.`));
    const presses = el('div', 'prof-lines');
    for (const line of pc.lines) {
      const b = el('button', 'act', _essReforge.busy === pc.item ? t('prof.page.reforge.busy', 'Reforging...') : `Reforge: ${line.text}`);
      b.type = 'button';
      const choices = reforgeChoices(pc.item, line.index);
      const select = upgradeSelect(`Replace ${line.text}`, choices, affixLabel);
      const summary = el('div', 'prof-reforge-pick', `Replace ${line.text}`);
      select.disabled = !!_essReforge.busy;
      b.disabled = true;
      select.onchange = () => {
        b.disabled = !!_essReforge.busy || !!short || have < n || select.value === '';
        summary.textContent = select.value === '' ? `Replace ${line.text}` : affixLabel(choices[Number(select.value)]);
      };
      b.onclick = async () => {
        if (b.disabled || _essReforge.busy) return;
        const choice = choices[Number(select.value)];
        _essReforge.busy = pc.item; _essReforge.word = null; rerender();
        try {
          const res = await p.essenceReforge(pc, line.index, choice);
          _essReforge.word = res?.text ?? null;
        } finally {
          _essReforge.busy = null;
          rerender();
        }
      };
      presses.append(summary, select, b);
    }
    row.append(presses);
    detail.append(row);
  }
  if (_essReforge.word) detail.append(el('p', 'prof-word', _essReforge.word));
}

export function drawWorkshopStation(detail, rerender, kit, station, operation) {
  const p = _provider;
  if (station === 'enchant' && operation === 'reforge') {
    const at = p?.enchanter?.();
    if (!at) { detail.append(kit.el('p', 'px-note', enchantAwayLine())); return; }
    drawEssenceReforge(detail, rerender, kit, p.book.track('enchanting')?.rank ?? 0, purseShort(at, 'enchanter'));
  } else if (station === 'enchant') drawEnchantingStation(detail, rerender, kit, false);
  else if (station === 'fire') drawCookFire(detail, rerender, kit);
  else if (station === 'alchemy') drawAlchemyStation(detail, rerender, kit);
  else if (station === 'mason') drawMasonBench(detail, rerender, kit);
  else if (station === 'anvil') drawForge(detail, rerender, kit);
}
export const workshopStationBusy = () => !!(_enchant.busy || _essReforge.busy || _temper.busy || _alchemy.busy || _workingOn || profActUnderWay());
