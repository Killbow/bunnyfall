// @ts-check
// BUNNYFALL: the work of each Company calling (src/net/callingLaw.js) beyond the House of Spiders' web: the rules the
// account service keeps (server-account/src/callingWork.js) and the client shows in each calling room. Every number
// here is a first draft for the owner's balance review. A calling's work reads only what the account service already
// knows: Renown XP each Company earns per region and seat week (company_territory), its treasury and its Stores.

export const DAY_S = 86_400;
export const dayOf = (/** @type {number} */ nowS) => Math.floor(nowS / DAY_S);

/** A small seeded generator: the same Company, day and slot always draw the same board. @param {string} seed */
export function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}
const pick = (/** @type {() => number} */ r, /** @type {readonly any[]} */ list) => list[Math.floor(r() * list.length) % list.length];

// Regions by REGION_NAMES index (src/formats/mapsTables.js).
export const HAMMERFELL_REGIONS = Object.freeze([0, 1, 11, 20, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56]);
export const HIGH_ROCK_REGIONS = Object.freeze([2, 3, 5, 6, 8, 13, 14, 15, 17, 18, 19, 21, 22, 23, 26, 27, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 57, 58, 59, 60, 61]);
export const BAY_REGIONS = Object.freeze([...HAMMERFELL_REGIONS, ...HIGH_ROCK_REGIONS]);
export const WROTHGARIAN_REGION = 16;

// ---------------------------------------------------------------------------------------------------------------
// TACC, Free Contracts: three contracts a day on the Crimson Ledger. A member names the price; the Company does the
// work (Renown XP earned in the contract's region, or food carried from its Stores to the border camp); pay goes to
// the treasury and the Company's Word rises. A contract taken and not finished by the day's end cuts the Word.
export const CONTRACT_KINDS = Object.freeze(['escort', 'ambush', 'provisions']);
export const CONTRACTS_PER_DAY = 3;
/** Price steps: pay multiplier, the chance the client walks away when it is named, and the work multiplier. [review] */
export const PRICES = Object.freeze({
  fair: Object.freeze({ pay: 1, walk: 0, work: 1 }),
  high: Object.freeze({ pay: 1.5, walk: 0.2, work: 1.25 }),
  ruinous: Object.freeze({ pay: 2.5, walk: 0.45, work: 1.6 }),
});
/** Base pay in gold and base work per kind: Renown XP in the region, or food units. [review] */
export const CONTRACT_BASE = Object.freeze({
  escort: Object.freeze({ pay: 1500, xp: 1500 }),
  ambush: Object.freeze({ pay: 2500, xp: 3000 }),
  provisions: Object.freeze({ pay: 1200, food: 40 }),
});
/** The Word: tiers by the Word needed, each paying more. [review] */
export const WORD_TIERS = Object.freeze([
  Object.freeze({ at: 0, name: 'Unknown', pay: 1 }),
  Object.freeze({ at: 10, name: 'Trusted', pay: 1.25 }),
  Object.freeze({ at: 30, name: 'Renowned', pay: 1.5 }),
  Object.freeze({ at: 60, name: 'Legendary', pay: 2 }),
]);
export const WORD_GAIN = Object.freeze({ fair: 2, high: 3, ruinous: 4 });
export const WORD_LOSS = 5;
export const WORD_MAX = 999;
export const wordTier = (/** @type {number} */ word) => [...WORD_TIERS].reverse().find((t) => word >= t.at) ?? WORD_TIERS[0];

/** The Ledger's board for one Company and day. @param {string} guildId @param {number} day @param {number} word */
export function contractBoard(guildId, day, word) {
  const tier = wordTier(word);
  return Array.from({ length: CONTRACTS_PER_DAY }, (_, slot) => {
    const r = seeded(`tacc:${guildId}:${day}:${slot}`);
    const kind = slot === 2 ? 'provisions' : pick(r, ['escort', 'ambush']);
    const base = CONTRACT_BASE[kind];
    const region = kind === 'provisions' ? 20 : pick(r, HAMMERFELL_REGIONS);
    const client = Math.floor(r() * 1000);
    return { slot, kind, region, client, pay: Math.round(base.pay * tier.pay), xp: 'xp' in base ? base.xp : 0, food: 'food' in base ? base.food : 0 };
  });
}
/** Whether the client walks when a member names `price` for `slot`: fixed per Company, day, slot and price. */
export const clientWalks = (/** @type {string} */ guildId, /** @type {number} */ day, /** @type {number} */ slot, /** @type {"fair" | "high" | "ruinous"} */ price) =>
  seeded(`walk:${guildId}:${day}:${slot}:${price}`)() < PRICES[price].walk;

// ---------------------------------------------------------------------------------------------------------------
// TWC, Haze Research: samples come from the Cromwark reach (Renown XP members earn in the Wrothgarian Mountains,
// banked at the bell), are studied at the lab table a few jars at a time, and research climbs through tiers. Jars
// left unstudied past the breach line break the bell: study stops until a member seals it with reagents.
export const XP_PER_SAMPLE = 100;
export const STUDY_PER_DAY = 20;
export const BREACH_AT = 120;
export const SEAL_COST = Object.freeze({ prefix: 'reagent:', units: 10 });
export const RESEARCH_TIERS = Object.freeze([
  Object.freeze({ at: 50, key: 'sense', name: 'Haze Sense' }),
  Object.freeze({ at: 150, key: 'breath', name: 'Steady Breath' }),
  Object.freeze({ at: 400, key: 'bottled', name: 'Bottled Haze' }),
  Object.freeze({ at: 1000, key: 'ward', name: 'Violet Ward' }),
  Object.freeze({ at: 2500, key: 'breach', name: 'The Breach' }),
]);
/** Steady Breath: members take this much less harm from foes in Cromwark's inner rings. [review] */
export const STEADY_BREATH_CUT = 0.1;
export const researchTier = (/** @type {number} */ studied) => RESEARCH_TIERS.filter((t) => studied >= t.at).length;

// ---------------------------------------------------------------------------------------------------------------
// FRAT, The Eyes: informants placed in regions from the treasury. Each day an Eye may report a signature (a
// Mageslayer trace); the Company follows it up by earning Renown XP in that region within its days, and a followed
// signature is a lead. Eyes are found out now and then: a burned Eye's candle stays black.
export const EYE_COST = 500;
export const EYES_MAX = 8;
export const SIGNATURE_CHANCE = 0.2;
export const SIGNATURE_DAYS = 3;
export const SIGNATURE_XP = 1000;
export const BURN_CHANCE = 0.015;
export const LEADS_FOR_LAB = 12;
/** What an Eye saw on one day: nothing, or a signature. @param {string} guildId @param {number} region @param {number} day */
export const eyeDay = (guildId, region, day) => {
  const r = seeded(`eye:${guildId}:${region}:${day}`);
  const sig = r() < SIGNATURE_CHANCE, burned = r() < BURN_CHANCE, rumour = Math.floor(r() * 1000);
  return { sig, burned, rumour };
};

// ---------------------------------------------------------------------------------------------------------------
// STAR, The Hearth: three pleas a day from people in need in the Bay. The House answers one by earning Renown XP in
// its region that day; a member then brings them home, where they stay as residents while the Stores feed them.
// Residents serve every visitor: healers heal, priests restore, cooks feed.
export const PLEAS_PER_DAY = 3;
export const PLEA_XP = 1000;
export const RESIDENTS_MAX = 12;
export const FOOD_PER_RESIDENT = 1;
export const SERVICE_COOLDOWN_S = 3600;
export const RESIDENT_ROLES = Object.freeze(['healer', 'priest', 'cook']);
const FIRST = Object.freeze(['Aldric', 'Bera', 'Calla', 'Dorin', 'Elsa', 'Faris', 'Gwen', 'Hamid', 'Ines', 'Jorund', 'Kesha', 'Lorne', 'Maeve', 'Nadir', 'Orla', 'Pell', 'Quinta', 'Rafi', 'Sella', 'Tomas', 'Una', 'Varek', 'Wren', 'Yusra']);
/** The first names above that belong to women; the rest are men's. Resident figures are dressed by it. */
export const FEMALE_FIRST = Object.freeze(new Set(['Bera', 'Calla', 'Elsa', 'Gwen', 'Ines', 'Kesha', 'Maeve', 'Orla', 'Quinta', 'Sella', 'Una', 'Wren', 'Yusra']));
const LAST = Object.freeze(['Ashby', 'Brightwater', 'Corran', 'Dunmore', 'Evenhand', 'Farrow', 'Greyhill', 'Hale', 'Ironwood', 'Kell', 'Lark', 'Moorfield', 'Northcott', 'Orrin', 'Pike', 'Reed', 'Stoke', 'Thorne', 'Vale', 'Weller']);
/** The day's pleas. @param {string} guildId @param {number} day */
export function pleaBoard(guildId, day) {
  return Array.from({ length: PLEAS_PER_DAY }, (_, slot) => {
    const r = seeded(`star:${guildId}:${day}:${slot}`);
    return { slot, region: pick(r, BAY_REGIONS), name: `${pick(r, FIRST)} ${pick(r, LAST)}`, role: pick(r, RESIDENT_ROLES), need: Math.floor(r() * 6) };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// ORC, The Council Vote: each seat week the members vote on next week's Work; the Work's project is filled from the
// Company Stores at the Council Stone, and a finished Mountain raises the stronghold a stage.
export const WORKS = Object.freeze([
  Object.freeze({ key: 'forge', name: 'The Forge', calls: 'Forgewives', needs: 'ingots, metal, and ore', prefixes: Object.freeze(['ingot:', 'metal:', 'ore:']), units: 120 }),
  Object.freeze({ key: 'hunt', name: 'The Hunt', calls: 'Huntswives', needs: 'hides and meat', prefixes: Object.freeze(['hide:', 'food:meat', 'food:boar', 'food:bear']), units: 120 }),
  Object.freeze({ key: 'hearth', name: 'The Hearth', calls: 'Hearthwives', needs: 'food', prefixes: Object.freeze(['food:']), units: 200 }),
  Object.freeze({ key: 'shield', name: 'The Shield', calls: 'Shieldwives', needs: 'leather and ingots', prefixes: Object.freeze(['leather:', 'ingot:']), units: 100 }),
  Object.freeze({ key: 'mountain', name: 'The Mountain', calls: 'Everyone', needs: 'stone, planks, and logs', prefixes: Object.freeze(['stone:', 'plank:', 'log:']), units: 300 }),
]);
export const STRONGHOLD_STAGES = Object.freeze(['A hall', 'A wall', 'A gate', 'A hall of votes', 'A stronghold']);
export const workOf = (/** @type {unknown} */ key) => WORKS.find((w) => w.key === key) ?? null;
/** The week's Work from last week's votes: the most votes, a tie keeping the Work before. @param {Record<string, string>} votes @param {string} before */
export function voteWinner(votes, before) {
  const n = new Map();
  for (const v of Object.values(votes ?? {})) if (workOf(v)) n.set(v, (n.get(v) ?? 0) + 1);
  const keep = workOf(before) ? before : 'mountain';
  const top = Math.max(0, ...n.values());
  const leaders = [...n].filter(([, c]) => c === top).map(([k]) => k);
  return top > 0 && leaders.length === 1 ? leaders[0] : keep;
}
