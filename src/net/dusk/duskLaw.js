// @ts-check
// BUNNYFALL: Dusk Dungeons, shared by the client and the account service. A Dusk Amulet, bought at any Mages Guild for
// Dusk Tokens, is burned inside a dungeon: the dungeon opens again as a Dusk Dungeon, a private copy for the burner's
// party (its own room), harder, with Duskglass veins and Dusk Core drops. Pure: no DOM, no network, no clock.
// Numbers (approved by the owner): docs/notes/dusk-dungeons.md. Card: tools/codex/cards/dusk-dungeons.md.

export const DUSK_AMULET_PRICE = 50;        // Dusk Tokens, at any Mages Guild
export const DUSK_PARTY_MAX = 4;
export const DUSK_BURNS_DAY = 4;            // burns an account may make each UTC day, any character (the account service counts)
export const DUSK_DAY_S = 86400;
export const DUSK_RUN_LIFE_S = 2 * 3600;    // a member may enter, or come back to, a run this long after the burn
export const DUSK_SALT = 41;                // the spawned-dungeon salt of a run's map id (world/spawnedDungeons.js)
export const DUSK_RUN_MAX = 499999;         // run numbers are 1..this: the map id's pixel part (spawnedMapId)
export const DUSK_POLL_MS = 20000;          // a party member's client asks for an open run this often
export const DUSK_BURN_MS = 3200;           // the burn's picture on screen before the dungeon turns

// The harder dungeon (the dungeon host reads these where it reads an Abyss Dungeon's).
export const DUSK_FOE_COPIES = 2;           // foes at every marker
export const DUSK_HEALTH_SCALE = 3;
export const DUSK_DAMAGE_SCALE = 2;
export const DUSK_LEVEL_ADD = 3;            // over the dungeon's own build level
export const DUSK_LEVEL_MIN = 16;
export const DUSK_ELITE_FOES = 4;
export const DUSK_LOOT_DROP_MULT = 1.4;
export const DUSK_LOOT_QUALITY_MULT = 1.4;

// The rewards. Duskglass veins stand at the top mining tier (rank 90); each member mines each vein once.
export const DUSK_VEINS = 3;
export const DUSK_VEIN_TIER = 7;
export const DUSK_ORE = 'ore:duskglass';
export const DUSK_CORE_KEY = 'part:dusk-core';
export const DUSK_CORE_ELITE = 1;           // cores each fighter near an elite gets when it falls
export const DUSK_CORE_CHANCE = 0.05;       // a fighter's chance of a core from any other foe
export const DUSK_LOOT_REACH_M = 40;        // a fighter this near a foe when it falls takes its core roll

const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;

export const duskDay = (/** @type {number} */ nowS) => Math.floor(nowS / DUSK_DAY_S);
export const duskRunOk = (/** @type {unknown} */ n) => Number.isInteger(n) && /** @type {number} */ (n) >= 1 && /** @type {number} */ (n) <= DUSK_RUN_MAX;
export const duskRunPixel = (/** @type {number} */ run) => ({ px: run % 1000, py: Math.floor(run / 1000) });
/** A dungeon's map id as a site (MAPS.BSA's id, read unsigned). */
export const duskSiteOk = (/** @type {unknown} */ id) => Number.isSafeInteger(id) && /** @type {number} */ (id) > 0 && /** @type {number} */ (id) <= 0xffffffff;
export const duskBurnsLeft = (/** @type {number} */ used) => Math.max(0, DUSK_BURNS_DAY - Math.max(0, used | 0));

/** The members of a burn: the burner first, then the rest of the party, each once. Null when the list will not do.
 *  @param {unknown} list @param {string} burner */
export function duskMembers(list, burner) {
  if (list != null && !Array.isArray(list)) return null;
  const given = Array.isArray(list) ? list : [];
  if (given.length > DUSK_PARTY_MAX || !given.every((m) => typeof m === 'string' && ID_RE.test(m))) return null;
  const out = [...new Set([burner, .../** @type {string[]} */ (given)])];
  return out.length <= DUSK_PARTY_MAX ? out : null;
}

// A Duskglass vein's key: `svein:<run>:<slot>`, one spelling, as the service keys a day's harvests by the string.
export const sveinKey = ({ run, slot }) => `svein:${run}:${slot}`;
const SVEIN_RE = /^svein:(\d{1,6}):(\d{1,2})$/;
/** @param {unknown} s */
export function parseSveinKey(s) {
  const m = typeof s === 'string' ? SVEIN_RE.exec(s) : null;
  if (!m) return null;
  const run = Number(m[1]), slot = Number(m[2]);
  return duskRunOk(run) && slot < DUSK_VEINS && sveinKey({ run, slot }) === s ? { kind: 'svein', run, slot } : null;
}

// Every client of a run places its veins alike: a hash of the run and the slot picks the marker share and the bearing.
const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => {
  let h = (Math.imul(a ^ 0x5d75, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b) ^ Math.imul(k + 7, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** A run's Duskglass vein in `slot`, in the shape of nodeLaw.js dungeonVein. @param {{ run: number, slot: number }} p */
export function duskVein({ run, slot }) {
  if (!duskRunOk(run) || !Number.isInteger(slot) || slot < 0 || slot >= DUSK_VEINS) return null;
  return { slot, tier: DUSK_VEIN_TIER, material: DUSK_ORE, marker: mix(run, slot, 1), bearing: 2 * Math.PI * mix(run, slot, 2) };
}
/** @param {{ run: number }} p */
export const duskVeins = ({ run }) => Array.from({ length: DUSK_VEINS }, (_, slot) => duskVein({ run, slot })).filter((v) => !!v);

/** A fighter's Dusk Cores from one fallen foe. @param {{ elite: boolean }} foe @param {() => number} [rolls] */
export const duskCoresOf = ({ elite }, rolls = Math.random) => (elite ? DUSK_CORE_ELITE : rolls() < DUSK_CORE_CHANCE ? 1 : 0);

/** The foe level a Dusk Dungeon builds at. @param {number} level */
export const duskFoeLevel = (level) => Math.max(DUSK_LEVEL_MIN, (Number.isFinite(level) ? Math.floor(level) : 0) + DUSK_LEVEL_ADD);

/** Whether a run row is open for entry at `nowS`. @param {{ at?: number }|null|undefined} run @param {number} nowS */
export const duskRunOpen = (run, nowS) => !!run && Number.isFinite(run.at) && nowS < /** @type {number} */ (run.at) + DUSK_RUN_LIFE_S;
