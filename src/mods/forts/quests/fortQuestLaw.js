// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, the quests' pure rules (FortQuests.cs, FortQuestPools.cs, FortConquest.cs,
// FortMainQuest.cs, FortText.cs). No DOM, no world: the actions (fortQuestActions.js) and the hosts read these.
//
// Balance against Bunnyfall's rules. Every number changed from the C#, and why:
// - Quest gold. `give pc _reward_` pays Daggerfall's own quest gold, so Bunnyfall's reward rules (party share, the
//   questline scaling) already apply; unchanged. `fort pay pc` puts a quest gold item's amount straight in the purse as
//   the mod did (the item's amount is the quest's own gold roll, not scaled again), but once per item: the C# paid again
//   when a reloaded quest ran the line a second time (FortPayGold, item.goldPaid).
// - Sword of Vocco (FortRewards.cs). The mod's sword cast the dearest fire spell Daggerfall allows on every hit
//   (Wildfire), raised Short Blade, regenerated health at all times and weighed next to nothing. Here it is a Legendary
//   record like the other unique quest rewards (bestiary/bossGear.js, the Sentinel's gear): an ebony shortsword with
//   Cast When Strikes Wizard's Fire (the cheapest fire strike, 480 against Wildfire's 1020), +26 damage, +10 fire,
//   +25 Short Blade, and Hist-Sap's regeneration as its power (1% health a round, 2% below half, the cap every other
//   regenerating Legendary has). No feather weight: no Legendary weighs less than its make. Bound to the character.
// - Lady Karis's allowance (FortMainQuest.PayAllowance). 250 + 50 x level gold every week for ever was more than most
//   quests pay; ALLOWANCE_BASE + ALLOWANCE_PER_LEVEL x level, about one ordinary quest's gold a week.
// - Pools (QuestList-FortsOfDaggerfall.txt). The mod added twelve rows to the vanilla givers' pools at full weight. Here
//   at most one fort quest takes part in any one draw (POOL_FORT_ROWS), and only one whose kind of fort is near the
//   player (its place row named a fort within POOL_REACH map pixels), so the guilds', regional and questline quests keep
//   their share of the boards.
// - Reputation, legal repute, the conquest's war costs, Bodius's price and the ransom are the scripts' and the C#'s, and
//   within the ranges Daggerfall's own quests use; unchanged.
import FACTS from '../../../../vendor/fortsofdaggerfall/questFacts.json' with { type: 'json' };

/** @typedef {{ mapId: number, locationId: number, key: number, name: string, region: string, regionIndex: number, px: number, py: number,
 *  served: boolean, lord: boolean, orcs: boolean, timber: boolean, lair: boolean, town: boolean, conjurer: boolean, enemy: boolean,
 *  city: boolean, special: string }} FortFacts */

/** @type {ReadonlyArray<FortFacts>} every fort the mod has (served or held back) */
export const FORT_FACTS = Object.freeze(/** @type {FortFacts[]} */ (FACTS).map((f) => Object.freeze(f)));
const BY_MAP = new Map(FORT_FACTS.map((f) => [f.mapId >>> 0, f]));
const BY_LOCATION = new Map(FORT_FACTS.map((f) => [f.locationId >>> 0, f]));
const BY_KEY = new Map(FORT_FACTS.map((f) => [f.key, f]));
/** A fort's facts by its map id (the fort id everywhere in Bunnyfall), else null. */
export const fortFacts = (/** @type {number} */ mapId) => BY_MAP.get(mapId >>> 0) ?? null;
/** A fort's facts by its Daggerfall location id (a quest place's p1). */
export const fortFactsOfLocation = (/** @type {number} */ locationId) => BY_LOCATION.get(locationId >>> 0) ?? null;
/** A fort by the C#'s own fort number (FortMainQuest.VoccoFort and the like). */
export const fortFactsOfKey = (/** @type {number} */ key) => BY_KEY.get(key) ?? null;
/** The forts Bunnyfall serves (the fit rules, fortSites.js). */
export const servedForts = () => FORT_FACTS.filter((f) => f.served);
/** A map id with the flag bits above the pixel number cleared, as a fort id. */
export const mapPixelId = (/** @type {number} */ mapId) => (mapId >>> 0) & 0xfffff;

// --- numbers ---------------------------------------------------------------------------------------------------------
export const ALLOWANCE_BASE = 100, ALLOWANCE_PER_LEVEL = 20, ALLOWANCE_DAYS = 7;   // see the header
export const BODIUS_PRICE = 2500;            // FortMainQuest.BodiusPrice
export const RANSOM_DEFAULT = 300;           // FortRansom.Price without a purse item
export const EXTRA_DEFENDERS = 2;            // FortPlaceFoe.ExtraDefenders: soldiers who come out to even a fort's fight
export const ALLY_BAND = 4;                  // the Marshal's band: Open the gates, the conquest
export const RETAKE_ONE_IN = 3;              // FortConquest.RetakeOneIn: a month's chance that an ex-raider fort's band comes back
export const SETTLE_DAYS = 3;                // FortConquest.SettleDays
export const RETAKE_PERIOD_DAYS = 30;        // FortConquest.Month
export const YIELD_COURT = 5, YIELD_LEGAL = 5, KILL_COURT = 15, KILL_LEGAL = 10;   // FortConquest war costs
export const POOL_FORT_ROWS = 1;             // see the header
export const POOL_REACH = 60;                // map pixels (about 60 km)
export const TEXT_WIDTH = 44;                // FortText.Width
export const SIGHTING_RANGE = 1;             // FortDiscovery.Watch: a map tile
export const MAP_MARKS = 3;                  // FortMapItem: forts a map shows
export const PRISONER_TIP_CHANCE = 50;       // FortDiscovery.PrisonerTips
export const RUMOUR_DAYS = 14;               // FortDiscovery.AddRumour time limit
export const FORT_MAP_TEMPLATE = 42001;      // FortMapItem.Template

/** Lady Karis's weekly purse (see the header). */
export const allowanceGold = (/** @type {number} */ level) => ALLOWANCE_BASE + ALLOWANCE_PER_LEVEL * Math.max(1, level | 0);

// --- FortText ----------------------------------------------------------------------------------------------------------
/** FortText.Rows: each paragraph (split on a blank line) word-wrapped into rows of about 44 characters. */
export function textRows(/** @type {string} */ text, width = TEXT_WIDTH) {
  /** @type {string[]} */
  const rows = [];
  for (const paragraph of String(text ?? '').replace(/\r/g, '\n').split('\n\n')) {
    if (rows.length) rows.push('');
    let line = '';
    for (const word of paragraph.replace(/\n/g, ' ').split(' ').filter(Boolean)) {
      if (line && line.length + 1 + word.length > width) { rows.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    if (line) rows.push(line);
  }
  return rows;
}

// --- picking forts -------------------------------------------------------------------------------------------------------
/**
 * FortQuests.PickFort: a fitting fort not already named by a running fort quest, the Marshal's own region first, else
 * the nearest anywhere; 0 when none is left.
 * @param {Iterable<number>} fitting map ids @param {string} region @param {{ x: number, y: number }} pixel
 * @param {() => number} rng @param {Set<number>} taken
 */
export function pickFort(fitting, region, pixel, rng, taken = new Set()) {
  const open = [...fitting].filter((id) => !taken.has(id >>> 0) && fortFacts(id)?.served);
  const local = open.filter((id) => fortFacts(id)?.region === region);
  if (local.length) return local[Math.floor(rng() * local.length)] >>> 0;
  if (!open.length) return 0;
  const d2 = (/** @type {number} */ id) => { const f = /** @type {FortFacts} */ (fortFacts(id)); return (f.px - pixel.x) ** 2 + (f.py - pixel.y) ** 2; };
  return open.reduce((best, id) => (d2(id) < d2(best) ? id : best), open[0]) >>> 0;
}
/** Map-pixel distance from a fort to a pixel (Infinity for an unknown fort). */
export function fortDistance(/** @type {number} */ mapId, /** @type {{ x: number, y: number }} */ pixel) {
  const f = fortFacts(mapId);
  return f ? Math.hypot(f.px - pixel.x, f.py - pixel.y) : Infinity;
}

// --- the Marshal's quests (FortQuests.OfferMarshal) ----------------------------------------------------------------------
export const WARBAND = 'FODMWB01', BALLISTAS = 'FODMBL01', SCOUT = 'FODMSC01', DESERTER = 'FODMDS01', NERVOUS = 'FODMNM01';
export const RANSOM = 'FODMRS01', DAUGHTER = 'FODMND01', OPEN_GATES = 'FODMOG01', SPY = 'FODMSP01', OCCUPIED = 'FODMOC01', CONQUEST = 'FODMCQ01';
export const BEASTS = Object.freeze(['FODMHB01', 'FODMHB02', 'FODMHB03']);         // giant, centaur, sabretooth tiger
export const DEFENCES = Object.freeze(['FODMDF01', 'FODMDF02', 'FODMDF03', 'FODMDF04']);   // bandits, orcs, giants, centaurs
export const MARSHAL_NO_WORK = '"Every warband I know of has been broken. Come back to me later."';

/**
 * The Marshal's offers in a random order, each with the forts it fits: 'none' for a quest without a fort, 'never' for
 * one that cannot be given now (the spy needs town soldiers in the palace).
 * @param {{ living: number[], conquest: number[], spyGuards: boolean }} o @param {() => number} rng
 * @returns {Array<{ name: string, fitting: number[] | 'none' | 'never' }>}
 */
export function marshalKinds(o, rng) {
  const all = servedForts();
  const living = o.living.filter((id) => fortFacts(id)?.served);
  const kinds = [
    { name: WARBAND, fitting: living },
    { name: BALLISTAS, fitting: living.filter((id) => !fortFacts(id)?.timber) },
    { name: SCOUT, fitting: living },
    { name: BEASTS[Math.floor(rng() * BEASTS.length)], fitting: all.filter((f) => f.lair).map((f) => f.mapId) },
    { name: DESERTER, fitting: /** @type {'none'} */ ('none') },
    { name: NERVOUS, fitting: /** @type {'none'} */ ('none') },
    { name: OCCUPIED, fitting: /** @type {'none'} */ ('none') },
    { name: RANSOM, fitting: living },
    { name: DAUGHTER, fitting: living },
    { name: DEFENCES[Math.floor(rng() * DEFENCES.length)], fitting: all.filter((f) => f.town).map((f) => f.mapId) },
    { name: OPEN_GATES, fitting: living },
    { name: CONQUEST, fitting: o.conquest },
    { name: SPY, fitting: /** @type {'none' | 'never'} */ (o.spyGuards ? 'none' : 'never') },
  ];
  return kinds.map((k) => ({ k, r: rng() })).sort((a, b) => a.r - b.r).map((x) => x.k);
}

// --- the vanilla givers' pools (FortQuestPools.cs) -----------------------------------------------------------------------
export const LORD_ROW = 'FodLordFort', LAIR_ROW = 'FodLairFort', CONJURER_ROW = 'FodConjurerFort', TOWN_ROW = 'FodTownFort', CITY_ROW = 'FodCityFort';
export const QUEST_ROW = 'FodQuestFort';
/** The place row each pool quest's fort comes from (read from its script's `Place _fort_ permanent <row>`). */
export const POOL_QUEST_ROWS = Object.freeze({
  FODFOB01: null, FODGWB01: LORD_ROW, FODKWB01: LORD_ROW, FODDBC01: LORD_ROW, FODTRC01: LORD_ROW, FODTUD01: LAIR_ROW,
  FODGCJ01: CONJURER_ROW, FODTCC01: LORD_ROW, FODNSG01: TOWN_ROW, FODCSF01: CITY_ROW, FODCOR01: CITY_ROW, FODCRA01: CITY_ROW,
});
export const isFortQuestName = (/** @type {string} */ name) => /^FOD/.test(String(name ?? ''));

/**
 * Which fort quest rows may join one pool draw (see the header): rows whose fort row names a fort within POOL_REACH
 * (a fort-less row always fits), at most POOL_FORT_ROWS of them, picked by `roll`. Other rows pass untouched.
 * @template {{ name: string }} T
 * @param {T[]} pool @param {(row: string) => number} rowFort the fort a place row names now (0: none)
 * @param {{ x: number, y: number }} pixel @param {() => number} roll
 * @returns {T[]}
 */
export function thinPool(pool, rowFort, pixel, roll) {
  const rest = pool.filter((q) => !isFortQuestName(q.name));
  const forts = pool.filter((q) => {
    if (!isFortQuestName(q.name)) return false;
    const row = /** @type {Record<string, string | null>} */ (POOL_QUEST_ROWS)[q.name];
    if (row === undefined) return false;
    if (row === null) return true;
    const id = rowFort(row);
    return id > 0 && fortDistance(id, pixel) <= POOL_REACH;
  });
  const keep = [];
  while (forts.length && keep.length < POOL_FORT_ROWS) keep.push(forts.splice(Math.floor(roll() * forts.length), 1)[0]);
  return [...rest, ...keep];
}

// --- the conquest (FortConquest.cs) --------------------------------------------------------------------------------------
/** @typedef {{ region: string, regionIndex?: number, takenDay: number, raider: boolean, cleared?: boolean }} FortHold */
/** FortConquest.Roll: the fixed die for a fort's retake period. */
export function retakeRoll(/** @type {number} */ fort, /** @type {number} */ takenDay, /** @type {number} */ period) {
  return ((Math.imul(fort | 0, 73856093) ^ Math.imul(takenDay | 0, 19349663) ^ Math.imul(period | 0, 83492791)) >>> 0);
}
/**
 * Who holds a taken fort today: the hold, or { retaken: day } when an ex-raider fort's band took it back in some 30-day
 * period since the conquest (worked out when asked, the same whenever that is), or null with no hold.
 * @param {number} fort @param {FortHold | null | undefined} hold @param {number} today
 */
export function holdToday(fort, hold, today) {
  if (!hold) return null;
  if (hold.raider && RETAKE_ONE_IN > 0) {
    const periods = Math.floor(Math.max(0, today - hold.takenDay) / RETAKE_PERIOD_DAYS);
    for (let k = 1; k <= periods; k++) if (retakeRoll(fort, hold.takenDay, k) % RETAKE_ONE_IN === 0) return { retaken: hold.takenDay + k * RETAKE_PERIOD_DAYS };
  }
  return { hold };
}
export const settled = (/** @type {FortHold} */ h, /** @type {number} */ today) => today >= h.takenDay + SETTLE_DAYS;
/** The hold a peer shares: `px,py:fort.h.<regionIndex>.<takenDay>.<raider>` (wodShared.js WOD_SITE_RE). */
export const holdSite = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ regionIndex, /** @type {number} */ takenDay, /** @type {boolean} */ raider) =>
  `${px},${py}:fort.h.${regionIndex | 0}.${takenDay | 0}.${raider ? 1 : 0}`;
export function parseHoldSite(/** @type {string} */ site) {
  const m = /^(-?\d+),(-?\d+):fort\.h\.(\d{1,3})\.(\d{1,9})\.([01])$/.exec(String(site));
  return m ? { px: +m[1], py: +m[2], regionIndex: +m[3], takenDay: +m[4], raider: m[5] === '1' } : null;
}
/** Two holds of one fort: the later conquest wins (a held fort changes hands only through another conquest). */
export function mergeHold(/** @type {FortHold | null | undefined} */ mine, /** @type {FortHold} */ theirs) {
  if (!mine || theirs.takenDay > mine.takenDay) return { ...theirs, cleared: false };
  return mine;
}
/**
 * FortConquest.Targets: forts a Marshal of this region can send the player to take: raider forts whose lord lives,
 * other regions' town forts, and other regions' settled holdings. Not the special forts, nor his own region's holds.
 * @param {string} region @param {(id: number) => FortHold | null} holder @param {(id: number) => boolean} lordSlain @param {number} today
 */
export function conquestTargets(region, holder, lordSlain, today) {
  const out = [];
  for (const f of servedForts()) {
    const h = holder(f.mapId);
    if (h) { if (h.region !== region && settled(h, today)) out.push(f.mapId); continue; }
    if (f.lord && !lordSlain(f.mapId)) out.push(f.mapId);
    else if (f.town && f.region !== region) out.push(f.mapId);
  }
  return out;
}

// --- the main quest (FortMainQuest.cs) -----------------------------------------------------------------------------------
export const MQ = Object.freeze({ Part1: 'FODMQ01', Part2: 'FODMQ02', Part3: 'FODMQ03', VoccoEnd: 'FODMQ04', KarisEnd: 'FODMQ05' });
/** The main quest's place rows and the C# fort numbers they name. */
export const MQ_ROWS = Object.freeze({
  FodMqVocco: 62047, FodMqTusk: 62041, FodMqBodius: 62044, FodMqMoatham: 62115, FodMqCraghold: 62120, FodMqRingmere: 62117, FodMqKaris: 62090,
});
export const MQ_NOBLE_ROW = 'FodMqNoble';
export const LOCKET_NAME = "Ashley's Locket";
export const VOCCO_SWORD_NAME = 'Sword of Vocco';

/** Every fixed place row a fort quest names, with a fort to stand in until a quest points it elsewhere. */
export function fortPlaceRows() {
  const first = servedForts()[0]?.locationId ?? FORT_FACTS[0].locationId;
  /** @type {Record<string, number>} */
  const rows = {};
  for (const r of [QUEST_ROW, LORD_ROW, LAIR_ROW, CONJURER_ROW, TOWN_ROW, CITY_ROW, MQ_NOBLE_ROW]) rows[r] = first;
  for (const [r, key] of Object.entries(MQ_ROWS)) rows[r] = fortFactsOfKey(key)?.locationId ?? first;
  return rows;
}
