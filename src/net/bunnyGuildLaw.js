// @ts-check
// Bunnyfall's guilds as both ends read them. It imports nothing, so the account service reads it as the client
// does.

export const BUNNY_GUILD_LAW = Object.freeze([
  Object.freeze({ key: 'adventurers', factionId: 2001, name: 'Adventurers Guild', families: Object.freeze(['metals', 'wood']) }),
  Object.freeze({ key: 'bards', factionId: 2002, name: "Bards' College", families: Object.freeze([]) }),
  Object.freeze({ key: 'cartographers', factionId: 2003, name: "Cartographers' Society", families: Object.freeze(['wood', 'stone']) }),
  Object.freeze({ key: 'merchants', factionId: 2004, name: "Merchants' League", families: Object.freeze(['metals', 'herbs', 'wood', 'stone']) }),
  Object.freeze({ key: 'hunters', factionId: 2005, name: "Hunters' Lodge", families: Object.freeze(['wood', 'herbs']) }),
  Object.freeze({ key: 'apothecaries', factionId: 2006, name: "Apothecaries' Guild", families: Object.freeze(['herbs']) }),
  Object.freeze({ key: 'artisans', factionId: 2007, name: "Artisans' Guild", families: Object.freeze(['metals', 'wood', 'stone']) }),
]);

export const BUNNY_FACTIONS = Object.freeze(BUNNY_GUILD_LAW.map((g) => g.factionId).sort((a, b) => a - b));
const BY_FACTION = new Map(BUNNY_GUILD_LAW.map((g) => [/** @type {number} */ (g.factionId), g]));

export const isBunnyFaction = (/** @type {unknown} */ id) => typeof id === 'number' && BY_FACTION.has(id);
export const bunnyLawOf = (/** @type {unknown} */ id) => (typeof id === 'number' ? BY_FACTION.get(id) ?? null : null);

export const ADVENTURERS_FACTION = 2001;
export const RENAME_RANK_OFF = 0.05;
export const companyRenameCost = (/** @type {number} */ full, /** @type {number} */ rank) =>
  Math.round(full * (1 - RENAME_RANK_OFF * Math.max(0, Math.min(9, Math.trunc(rank) || 0))));
