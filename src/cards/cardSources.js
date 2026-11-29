// @ts-check
import { ILIAC_CARDS, cardById } from '../net/iliacCards.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { getDivine, getOrder } from '../guilds/guildVariants.js';
import { mintIliacCard, mintCardPack, isCardPack, CARD_PACK_TEMPLATE, iliacCardName } from './iliacItems.js';
import { registerItemUseHandler } from '../items/itemTemplates.js';
import { addItem } from '../items/inventory.js';
import { registerEnemyDeathHandler } from '../characters/corpseMarker.js';
import { calculateTradePrice } from '../trade/shopStock.js';
import { totalGoldAmount, deductGold } from '../justice/court.js';

export { BOSS_CARDS, BOSS_CARD_IDS, BOSS_CARD_PER_MILLE, bossCardRoll } from './bossCards.js';
import { BOSS_CARD_IDS } from './bossCards.js';
import { FESTIVAL_CARD_IDS } from '../net/festivalLaw.js';

const M = MOBILE_TYPES;
export const FOE_CARDS = Object.freeze({
  [M.Rat]: 'rat', [M.Imp]: 'imp', [M.Spriggan]: 'spriggan', [M.GiantBat]: 'giant-bat', [M.Orc]: 'orc', [M.Centaur]: 'centaur',
  [M.Werewolf]: 'werewolf', [M.Nymph]: 'nymph', [M.OrcSergeant]: 'orc-sergeant', [M.Harpy]: 'harpy', [M.Wereboar]: 'wereboar',
  [M.SkeletalWarrior]: 'skeletal-warrior', [M.Giant]: 'giant', [M.Zombie]: 'zombie', [M.Ghost]: 'ghost',
  [M.GiantScorpion]: 'giant-scorpion', [M.OrcShaman]: 'orc-shaman', [M.Gargoyle]: 'gargoyle', [M.Wraith]: 'wraith',
  [M.OrcWarlord]: 'orc-warlord', [M.Daedroth]: 'daedroth', [M.Vampire]: 'vampire', [M.DaedraSeducer]: 'daedra-seducer',
  [M.VampireAncient]: 'ancient-vampire', [M.DaedraLord]: 'daedra-lord', [M.Lich]: 'lich', [M.AncientLich]: 'ancient-lich',
  [M.Dragonling]: 'dragonling', [M.Dragonling_Alternate]: 'dragonling', [M.FireAtronach]: 'fire-atronach',
  [M.IronAtronach]: 'iron-atronach', [M.FleshAtronach]: 'flesh-atronach', [M.IceAtronach]: 'ice-atronach',
  [M.Dreugh]: 'dreugh', [M.Lamia]: 'lamia',
  [M.GrizzlyBear]: 'grizzly-bear', [M.SabertoothTiger]: 'sabretooth-tiger', [M.Spider]: 'spider', [M.Slaughterfish]: 'slaughterfish',
  [M.Mummy]: 'mummy', [M.FrostDaedra]: 'frost-daedra', [M.FireDaedra]: 'fire-daedra',
  [M.Mage]: 'mages-guild-apprentice', [M.Battlemage]: 'mages-guild-battlemage', [M.Sorcerer]: 'mages-guild-battlemage',
  [M.Healer]: 'priest-of-arkay', [M.Nightblade]: 'nightblade', [M.Burglar]: 'thieves-guild-filcher', [M.Thief]: 'thieves-guild-filcher',
  [M.Rogue]: 'thieves-guild-crook', [M.Assassin]: 'dark-brotherhood-assassin', [M.Warrior]: 'fighters-guild-swordsman',
  [M.Barbarian]: 'fighters-guild-swordsman', [M.Knight]: 'knight-of-the-wheel', [M.Spellsword]: 'knight-of-the-dragon',
  [M.Archer]: 'archer', [M.Ranger]: 'ranger',
});
export const FOE_CARD_PER_MILLE = Object.freeze({ common: 16, magic: 11, rare: 7, legendary: 3 });
export const TITLED_FOE_CARD_MULT = 2;
const titled = (/** @type {any} */ e) => !!(e?.eliteFoe || e?.champion || e?.properName);
/**
 * @param {any} entity
 * @param {() => number} rolls
 */
export function foeCardRoll(entity, rolls) {
  if (!entity || entity.revenant || entity.worldBoss) return null;
  const id = FOE_CARDS[entity.mobileType];
  const card = id ? cardById(id) : null;
  if (!card) return null;
  const chance = (FOE_CARD_PER_MILLE[card.tier] ?? 0) * (titled(entity) ? TITLED_FOE_CARD_MULT : 1);
  return rolls() * 1000 < chance ? id : null;
}
export const CARD_DROP_HANDLER = 'iliac-card';
export function dropFoeCard(/** @type {any} */ entity, /** @type {any} */ opts = {}) {
  if (!Array.isArray(entity?.items)) return null;
  const id = foeCardRoll(entity, opts.rolls ?? Math.random);
  const card = id ? mintIliacCard(id) : null;
  if (card) entity.items.push(card);
  return card;
}

export const GUILD_CARDS = Object.freeze({
  MagesGuild: [[0, 'mages-guild-apprentice'], [4, 'mages-guild-battlemage'], [7, 'mages-guild-archmage']],
  FightersGuild: [[0, 'fighters-guild-swordsman'], [7, 'fighters-guild-champion']],
  ThievesGuild: [[0, 'thieves-guild-filcher'], [5, 'thieves-guild-crook']],
  DarkBrotherhood: [[0, 'nightblade'], [6, 'dark-brotherhood-assassin']],
  'Temple:Akatosh': [[0, 'priest-of-akatosh']], 'Temple:Arkay': [[0, 'priest-of-arkay']], 'Temple:Dibella': [[0, 'priest-of-dibella']],
  'Temple:Julianos': [[0, 'priest-of-julianos']], 'Temple:Kynareth': [[0, 'priest-of-kynareth']], 'Temple:Mara': [[0, 'priest-of-mara']],
  'Temple:Stendarr': [[0, 'priest-of-stendarr']], 'Temple:Zenithar': [[0, 'priest-of-zenithar']],
  'Order:Dragon': [[0, 'knight-of-the-dragon']], 'Order:Wheel': [[0, 'knight-of-the-wheel']], 'Order:Horn': [[0, 'host-of-the-horn']],
  'Order:Rose': [[0, 'knight-of-the-rose']], 'Order:Flame': [[0, 'knight-of-the-flame']],
});
export function guildNameOfFaction(/** @type {number} */ factionId, /** @type {any} */ factionDict = null) {
  const fixed = { 40: 'MagesGuild', 41: 'FightersGuild', 42: 'ThievesGuild', 108: 'DarkBrotherhood' }[factionId];
  if (fixed) return fixed;
  const divine = getDivine(factionDict, factionId);
  if (divine) return `Temple:${divine}`;
  const order = getOrder(factionId);
  return order ? `Order:${order}` : null;
}
export const GUILD_CARD_PER_MILLE = 334;
/**
 * @param {number} factionId
 * @param {number} rank
 * @param {() => number} rolls
 * @param {any} [factionDict]
 */
export function guildCardRoll(factionId, rank, rolls, factionDict = null) {
  const ladder = GUILD_CARDS[guildNameOfFaction(factionId, factionDict) ?? ''];
  if (!ladder) return null;
  if (!(rolls() * 1000 < GUILD_CARD_PER_MILLE)) return null;
  const r = Number.isInteger(rank) ? rank : 0;
  let id = ladder[0][1];
  for (const [at, card] of ladder) if (r >= at) id = card;
  return id;
}

export const CARD_PACK_SIZE = 5;
export const PACK_POOL = Object.freeze(Object.fromEntries(['common', 'magic', 'rare', 'legendary', 'aetheric', 'artifact'].map((t) => [t,
  Object.freeze(ILIAC_CARDS.filter((c) => c.tier === t && !BOSS_CARD_IDS.includes(c.id) && !FESTIVAL_CARD_IDS.includes(c.id)).map((c) => c.id))])));
export const PACK_SLOT_TIERS = Object.freeze({ common: 720, magic: 280 });
export const PACK_TOP_TIERS = Object.freeze({ rare: 850, legendary: 130, aetheric: 15, artifact: 5 });
function tierOf(table, r) {
  let acc = 0;
  const entries = Object.entries(table);
  for (const [t, w] of entries) { acc += w; if (r * 1000 < acc) return t; }
  return entries[entries.length - 1][0];
}
/**
 * @param {() => number} rolls
 * @returns {string[]}
 */
export function rollPackCards(rolls) {
  const out = [];
  for (let k = 0; k < CARD_PACK_SIZE; k++) {
    const tier = tierOf(k === CARD_PACK_SIZE - 1 ? PACK_TOP_TIERS : PACK_SLOT_TIERS, rolls());
    const pool = PACK_POOL[tier];
    out.push(pool[Math.min(pool.length - 1, Math.floor(rolls() * pool.length))]);
  }
  return out;
}
export const CARD_PACK_BASE_PRICE = 40;
export const cardPackPrice = (/** @type {number} */ quality, /** @type {any} */ skills = {}, opts = undefined) => Math.max(1, calculateTradePrice(CARD_PACK_BASE_PRICE, quality, skills, false, opts));
/**
 * @param {any} entity
 * @param {{quality: number, skills?: any, online?: boolean}} at
 */
export function buyCardPack(entity, { quality, skills = {}, online = undefined }) {
  const price = cardPackPrice(quality, skills, online === undefined ? undefined : { online });
  if (!entity || totalGoldAmount(entity) < price) return { ok: false, price, why: 'gold' };
  deductGold(entity, price);
  if (!Array.isArray(entity.items)) entity.items = [];
  addItem(entity.items, mintCardPack());
  return { ok: true, price };
}
export const packOpenedText = (/** @type {string[]} */ ids) => `You open the pack: ${ids.map((id) => iliacCardName({ card: id }).replace(/^Card: /, '')).join(', ')}.`;
export function openCardPack(/** @type {any} */ item, /** @type {any[]} */ collection, { rolls = Math.random } = {}) {
  if (!isCardPack(item) || !Array.isArray(collection)) return null;
  const at = collection.indexOf(item);
  if (at < 0) return null;
  if ((item.stackCount ?? 1) > 1) item.stackCount -= 1; else collection.splice(at, 1);
  const ids = rollPackCards(rolls);
  for (const id of ids) { const c = mintIliacCard(id); if (c) addItem(collection, c); }
  return { kind: 'cardpack', ids, text: packOpenedText(ids) };
}
registerItemUseHandler(CARD_PACK_TEMPLATE, (item, collection, opts = {}) => openCardPack(item, collection, { rolls: opts.rolls ?? Math.random }));
registerEnemyDeathHandler(CARD_DROP_HANDLER, (entity, opts = {}) => { dropFoeCard(entity, opts); });
