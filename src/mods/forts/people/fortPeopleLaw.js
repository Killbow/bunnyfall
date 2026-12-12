// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, the forts' people: the pure rules. Who stands where (FortSoldiers.cs
// SoldierSlots, FortLeaders.cs LeaderSlot, FortArchers.cs ArcherPosts, FortBallistas.cs BallistaTowers), what they are
// worth (stats, loot, the Bounty Warden's pay) and what a fort remembers (FortPopulation). No DOM, no network, no clock:
// days are passed in.
//
// Numbers set against Bunnyfall's rules, not the mod's (each one says what it was and why):
// - Soldiers, archers, raiders and ballista crews are class enemies at the place's encounter level (wildLevel.js), as
//   every other open-world class foe; the mod raised none of them. They roll no elite or champion mark: a garrison is
//   many foes in one place, and Bunnyfall's marks are for lone foes and named ones.
// - A fort lord was "player level + 2 (orcs + 3), health (30 + 10 x level) x 1.2 for orcs, stats 45 + 2 x level" (the
//   mod sets them after DFU levels the enemy). Here the lord is a champion (champions.js: double health, x1.25 damage,
//   one trait), two levels above the encounter level (orcs three), so it scales with the same curve as every Bunnyfall
//   foe and peers draw it the same (the champion mark rides the wire, a raised health would be refused by spawnGrants).
// - Lord loot was "40 + 15 x level + up to 8 x level gold, a weapon or armour piece one in two, a potion one in three,
//   a magic item 12%". The champion's own loot roll already brings the rare item (lootRarity CHAMPION_SOURCE), so the
//   magic item is dropped; the gold keeps the mod's base without the random part (Unleveled Loot divides corpse gold by
//   level, so a fixed purse stays readable); the weapon or armour and the potion stay.
// - The Bounty Warden paid "120-250 gold a head, x0.75-1.25 by Mercantile". The owner asked for at least ten times a
//   first draft of 80-160 and for Welkynd Shards on top, so a fort lord is worth the trip: a head is 800-1600 gold, the
//   same Mercantile scale, then the Lodge's rank share (lodgeBountyGold, +10% a rank), plus 3-6 Welkynd Shards
//   (headShards, fixed per head; an orc warchief's head 2 more) and the board's +2 Hunters' Lodge standing.
// - A crewed ballista's bolt was 15 (Dungeon Systems: 10-18 + 0.5 a level). Bunnyfall's class foes hit 2-6 a blow
//   (combat audit ENM-13), so a bolt every three seconds out-damaged the whole garrison: 6-12 + 0.3 a level ('fortBolt'
//   in dsChecks.js).
// - Hounds keep the mod's dog: 18-32 health, 2-7 a bite, level 4, the same as a classic wolf-sized monster.
// - Bodius Copper-Beard was "player + 8 (at least 16), health 200 + 10 x level". Here: a champion (stalwart, triple
//   health) four levels above the encounter level, the way the lords are built.

import { fortMix, fortRng, soldierForRegion, redguardFor, archerFor, leaderFor, leaderNameFor, FEMALE_PRISONERS, MALE_PRISONERS, SOLDIER } from './fortKinds.js';

export const REGARRISON_DAYS = 30;       // FortLeaders.cs: a new band takes a cleared fort about 30 days on
export const FALLEN_RETURN_DAYS = 3;     // a garrison's fallen are replaced after this many days (the mod kept them dead until regarrison or a lost record)
export const LEADER_LEVEL_UP = 2, WARCHIEF_LEVEL_UP = 3, WARLORD_LEVEL_UP = 4;
export const LEADER_LEVEL_MIN = 4, LEADER_LEVEL_MAX = 30;
export const HEAD_PRICE_MIN = 800, HEAD_PRICE_MAX = 1600, HEAD_SHARDS_MIN = 3, HEAD_SHARDS_MAX = 6, WARCHIEF_SHARDS = 2;
export const ALERT_RADIUS = 25;          // FortSoldier.Alert: comrades within 25 m join in
export const HOUND_LEASH = 2.6;          // FortHound.Leash
export const HOUND_NOTICE = 15;          // a chained hound barks at a player within 15 m (not sneaking)
export const KENNEL_CHANCE = 50;         // FortDeck deals Kennels to about half the raider forts
export const PRISONER_CHANCE = Object.freeze({ brigands: 90, orcs: 50, undead: 15 });   // FortPrisoners.cs settings
export const TOWN_CAGE_CHANCE = 50, TOWN_CAGE_BANDIT = 50;                              // FortCages.cs settings
export const PATROL_SIZE = 2;            // FortCityTies.cs: two soldiers walk a city fort's patrol
export const CITY_EDGE_MIN = 60, CITY_EDGE_SHORT = 15, PATROL_RING = 46;
/** The male prisoners whose sheets draw five attack frames, not six (and the outlaws wearing them). */
export const FIVE_FRAME_PRISONERS = Object.freeze([1270, 1271, 1272]);

/** FortBallistas.cs HoldersOf: who holds a fort, from its planned inhabitants. */
export function holdersOf(/** @type {any} */ plan) {
  const types = (plan?.Enemies ?? []).map((e) => e.Type);
  if (types.some((t) => t === 'Orc' || t === 'OrcSergeant')) return 'orcs';
  if (types.some((t) => t === 'Barbarian' || t === 'Rogue' || t === 'Thief' || t === 'Warrior')) return 'brigands';
  if (types.some((t) => /Skeletal|Zombie|Ghost|Wraith|Mummy|Vampire|Lich/.test(String(t)))) return 'undead';
  return 'none';
}
/** FortLeaders.cs PlanHasLord: a plain raider fort (no town, no special, not a conjurer keep) on a stronghold. */
export function planHasLord(/** @type {any} */ plan, /** @type {string} */ surface) {
  const h = holdersOf(plan);
  return !plan?.Town && !plan?.Special && plan?.KeepStyle !== 'Conjurer' && (plan?.Enemies?.length ?? 0) > 0 &&
    (surface === 'OrcStronghold' || surface === 'HumanStronghold') && (h === 'orcs' || h === 'brigands');
}
/** The town fort's soldier kind (FortLevel.SoldierKind): the guild forts and Civita field their own. */
export function soldierKindOf(/** @type {any} */ plan, /** @type {string} */ region, /** @type {boolean} */ redguardRace) {
  switch (plan?.Special) {
    case 'FightersRetreat': return SOLDIER.Fighters;
    case 'MagesRetreat': return SOLDIER.Mages;
    case 'Civita': return SOLDIER.Vocco;
    default: return plan?.RedguardPatrols ? redguardFor(region) : soldierForRegion(region, redguardRace);
  }
}
/**
 * FortLevel.SoldierSlots: half of a town's townsfolk are soldiers, taken from the residents (stall keepers keep their
 * stalls); Mageshold three quarters. Returns decoration indices, sorted.
 */
export function soldierSlots(/** @type {any} */ plan) {
  if (!plan?.Town || plan.Special === 'Karen' || !plan.Decorations) return [];
  const D = plan.Decorations;
  const folk = D.map((_, i) => i).filter((i) => !D[i].Civilian && D[i].Faction && !D[i].Model && !D[i].BannerMaterial);
  const residents = folk.filter((i) => D[i].Faction !== 510);
  const count = plan.Special === 'MagesRetreat' ? Math.floor((residents.length * 3 + 3) / 4) : Math.min(residents.length, Math.floor((folk.length + 1) / 2));
  const out = new Set();
  for (let k = 0; k < count; k++) out.add(residents[Math.floor((k * residents.length) / Math.max(1, count))]);
  return [...out].sort((a, b) => a - b);
}
/**
 * FortLeaders.cs LeaderSlot: the planned inhabitant the lord replaces (the highest one inside the keep, else the highest
 * anywhere); -1 when the fort has no lord. `inKeep(pos)` tells whether a fort-local point is inside the keep.
 */
export function leaderSlot(/** @type {any} */ plan, /** @type {string} */ surface, /** @type {(p: number[]) => boolean} */ inKeep) {
  if (!planHasLord(plan, surface)) return -1;
  const E = plan.Enemies;
  let best = -1, bestKey = -Infinity;
  for (let i = 0; i < E.length; i++) {
    const p = posOf(E[i].Position);
    const key = (inKeep(p) ? 1e6 : 0) + p[1];
    if (key > bestKey) { bestKey = key; best = i; }
  }
  return best;
}
export const posOf = (/** @type {any} */ p) => (Array.isArray(p) ? p : [p?.x ?? 0, p?.y ?? 0, p?.z ?? 0]);

/** The lord of a fort: look, title and level rule. */
export function fortLord(/** @type {number} */ locationId, /** @type {any} */ plan) {
  const orcs = holdersOf(plan) === 'orcs';
  const look = leaderFor(locationId, orcs, !!plan?.DesertPalette);
  const name = leaderNameFor(locationId, look);
  return { look, name, orcs, title: `${name}, ${orcs ? 'Orc Warchief' : 'Bandit Leader'}` };
}
/** The lord's level: two above the place's encounter level (orcs three), within 4..30. */
export const leaderLevel = (/** @type {number} */ encounter, /** @type {boolean} */ orcs) =>
  Math.max(LEADER_LEVEL_MIN, Math.min(LEADER_LEVEL_MAX, Math.round(encounter) + (orcs ? WARCHIEF_LEVEL_UP : LEADER_LEVEL_UP)));
/** The lord's champion trait index (champions.js order: mighty, stalwart, swift, vampiric, thorned): fixed per fort; warchiefs stalwart. */
export const leaderTrait = (/** @type {number} */ locationId, /** @type {boolean} */ orcs) => (orcs ? 1 : fortMix('leader-trait', locationId) % 5);
/** What the lord carries beside the champion's own loot: { gold, weaponOrArmour, potion }. */
export function leaderSpoils(/** @type {number} */ level, /** @type {() => number} */ rng) {
  const lv = Math.max(1, level | 0);
  return { gold: 40 + lv * 15, weaponOrArmour: rng() < 0.5 ? (rng() < 0.5 ? 'weapon' : 'armour') : null, potion: rng() < 1 / 3 };
}
/** A head's bounty: fixed per head (its seed), scaled by Mercantile 0..100 (x0.75 .. x1.25). */
export function headPrice(/** @type {number} */ seed, /** @type {number} */ mercantile) {
  const span = HEAD_PRICE_MAX - HEAD_PRICE_MIN + 1;
  const base = HEAD_PRICE_MIN + ((seed >>> 0) % span);
  const m = Math.max(0, Math.min(100, mercantile | 0));
  return Math.round(base * (0.75 + m / 200));
}
/** A head's Welkynd Shards: fixed per head (its seed), 3..6, an orc warchief's head 2 more. */
export function headShards(/** @type {number} */ seed, /** @type {boolean} */ orc) {
  const span = HEAD_SHARDS_MAX - HEAD_SHARDS_MIN + 1;
  return HEAD_SHARDS_MIN + (Math.floor((seed >>> 0) / 7919) % span) + (orc ? WARCHIEF_SHARDS : 0);
}

/**
 * FortArchers.cs ArcherPosts, over the wall-walk tops the builder measured: 2..5 posts at least 10 m apart (a tenth of
 * the walk's standing places), about one in three walking its stretch out and back; one or two keep-roof corners.
 * @param {number[][]} walk standing points on the wall walk (fort frame)
 * @param {number[][]} roof standing points on the keep roof's corners
 * @param {number} locationId
 */
export function archerPosts(walk, roof, locationId) {
  const rng = fortRng(locationId * 29 + 3);
  const want = Math.max(2, Math.min(5, Math.floor(walk.length / 10)));
  const order = walk.map((p, i) => ({ p, k: rng(), i })).sort((a, b) => a.k - b.k);
  const picked = [];
  for (const c of order) {
    if (picked.length >= want) break;
    if (picked.every((o) => (o.p[0] - c.p[0]) ** 2 + (o.p[2] - c.p[2]) ** 2 >= 100)) picked.push(c);
  }
  const posts = picked.map((c, n) => {
    const yaw = Math.atan2(c.p[0], c.p[2]) * 180 / Math.PI;   // facing out: the plan is centred
    let walkTo = null;
    if (n % 3 === 1) {
      const near = walk.filter((q) => Math.hypot(q[0] - c.p[0], q[2] - c.p[2]) <= 9 && Math.abs(q[1] - c.p[1]) < 0.6);
      const far = near.reduce((a, q) => (Math.hypot(q[0] - c.p[0], q[2] - c.p[2]) > Math.hypot(a[0] - c.p[0], a[2] - c.p[2]) ? q : a), c.p);
      if (Math.hypot(far[0] - c.p[0], far[2] - c.p[2]) >= 3) walkTo = far;
    }
    return { at: c.p, yaw, walk: walkTo ? [c.p, walkTo] : null, roof: false };
  });
  const roofCount = Math.min(roof.length, 1 + Math.floor(rng() * 2));
  for (const p of roof.map((p) => ({ p, k: rng() })).sort((a, b) => a.k - b.k).slice(0, roofCount)) {
    posts.push({ at: p.p, yaw: 0, walk: null, roof: true });
  }
  return posts;
}

/**
 * FortBallistas.cs BallistaTowers: the gate-side stone towers (3 x 3 cells or more) that carry a ballista - the two
 * nearest the main gate in a raider fort, the nearest one in a town with four towers or more; every tower at Bodius.
 * @param {any} plan @param {string} holders @param {(x: number, y: number, z: number) => number[]} cell the plan-cell to fort-frame map
 */
export function ballistaTowers(plan, holders, cell) {
  if (plan?.Scenario === 'Timber' || plan?.Scenario === 'OrcHold') return [];
  const towers = (plan?.Buildings ?? []).filter((b) => b.Kind >= 30 && b.Kind <= 34 && b.Width >= 3 && b.Depth >= 3);
  if (plan?.BallistaAll) return towers;
  if (plan?.Town ? towers.length < 4 : (holders !== 'orcs' && holders !== 'brigands')) return [];
  const gate = (plan.Buildings ?? []).find((b) => b.Kind >= 40 && b.Kind <= 43 && b.Step === plan.MainGateStep);
  if (!gate) return [];
  const g = cell(gate.X + gate.Width / 2, 0, gate.Z + gate.Depth / 2);
  const d = (t) => { const c = cell(t.X + t.Width / 2, 0, t.Z + t.Depth / 2); return Math.hypot(c[0] - g[0], c[2] - g[2]); };
  return towers.sort((a, b) => d(a) - d(b)).slice(0, plan.Town ? 1 : 2);
}
/** FortBallistas.cs CrewType: brigands crew with a Barbarian, orcs with an Orc. */
export const crewType = (/** @type {string} */ holders) => (holders === 'brigands' ? 'Barbarian' : 'Orc');

/** Whether a fort keeps hounds (FortDeck Kennels): about half the raider forts. */
export const hasKennel = (/** @type {number} */ locationId, /** @type {any} */ plan) =>
  !plan?.Town && !plan?.Special && (holdersOf(plan) === 'orcs' || holdersOf(plan) === 'brigands') && fortMix('Kennels', locationId) % 100 < KENNEL_CHANCE;

/**
 * FortPrisoners.cs: a dungeon keep's captives, rolled once per fort (here from the fort's id, so every player rolls
 * the same): brigands 90%, orcs 50%, undead 15%, Bodius always; one or two cages (Bodius four), a large pen 2..4.
 * @param {number} locationId @param {any} plan @param {Array<{ id: string, places: number[][] }>} cages
 * @returns {Array<{ cage: string, place: number[], kind: number }>}
 */
export function prisonerRoll(locationId, plan, cages) {
  if (plan?.Town || !cages.length) return [];
  const rng = fortRng(fortMix('prisoners', locationId));
  const bodius = plan?.Special === 'Bodius';
  const h = holdersOf(plan), chance = /** @type {Record<string, number>} */ (PRISONER_CHANCE)[h] ?? 0;
  if (!bodius && rng() * 100 >= chance) return [];
  const count = Math.min(cages.length, bodius ? 4 : 1 + Math.floor(rng() * 2));
  const chosen = cages.map((c) => ({ c, k: rng() })).sort((a, b) => (bodius ? b.c.places.length - a.c.places.length : 0) || a.k - b.k).slice(0, count);
  const out = [];
  const looks = [...FEMALE_PRISONERS, ...MALE_PRISONERS];
  for (const { c } of chosen) {
    const inside = c.places.length > 1 ? 2 + Math.floor(rng() * (Math.min(4, c.places.length) - 1)) : 1;
    for (const place of c.places.map((p) => ({ p, k: rng() })).sort((a, b) => a.k - b.k).slice(0, inside)) {
      out.push({ cage: c.id, place: place.p, kind: looks[Math.floor(rng() * looks.length)] });
    }
  }
  return out;
}
/** FortCages.cs: a friendly (town) fort's keep cage may hold a captive bandit (an outlaw) or nothing; rolled per fort. */
export function townCageRoll(/** @type {number} */ locationId, /** @type {any} */ plan, /** @type {Array<{ id: string, places: number[][] }>} */ cages) {
  if (!plan?.Town || !cages.length) return null;
  const rng = fortRng(fortMix('town-cage', locationId));
  if (rng() * 100 >= TOWN_CAGE_CHANCE) return null;
  const cage = cages[Math.floor(rng() * cages.length)];
  return rng() * 100 < TOWN_CAGE_BANDIT ? { cage: cage.id, place: cage.places[0], kind: 1481 + Math.floor(rng() * 7), bandit: true } : null;
}

/**
 * A fort's remembered state (FortPopulation, the parts this phase keeps). Days are whole game days.
 * - slainDay: the day its lord fell (0 = alive); the fort stays clear until REGARRISON_DAYS later.
 * - fallen: { slot: day } of the garrison's dead; each comes back FALLEN_RETURN_DAYS later (or with the regarrison).
 * - cages: ids of the cages opened; houndsLoose; freed: prisoners talked to.
 */
export const newFortState = () => ({ slainDay: 0, fallen: /** @type {Record<string, number>} */ ({}), cages: /** @type {string[]} */ ([]), houndsLoose: false, freed: /** @type {string[]} */ ([]), warlordRoused: false });
/** Whether the fort is clear (its lord dead and no new band yet). */
export const fortClear = (/** @type {any} */ s, /** @type {number} */ today) => !!s?.slainDay && today < s.slainDay + REGARRISON_DAYS;
/** Ages a state to today: a new band once the regarrison is due (cages stay open, as the mod's shortcut), the fallen back. */
export function ageFortState(/** @type {any} */ s, /** @type {number} */ today) {
  const out = { ...newFortState(), ...s, fallen: { ...(s?.fallen ?? {}) }, cages: [...(s?.cages ?? [])], freed: [...(s?.freed ?? [])] };
  if (out.slainDay && today >= out.slainDay + REGARRISON_DAYS) { out.slainDay = 0; out.fallen = {}; out.houndsLoose = false; }
  for (const [k, day] of Object.entries(out.fallen)) if (!out.slainDay && today >= day + FALLEN_RETURN_DAYS) delete out.fallen[k];
  return out;
}

/**
 * The facts players share about a fort (riding the room as a claimed site, see fortShare.js): the lord's death day,
 * the opened cages (bits by cage order) and loose hounds. Merging keeps the latest death within the regarrison window
 * and every opening: an opened cage never closes again, a dead lord stays dead until the new band.
 */
export function mergeFacts(/** @type {any} */ mine, /** @type {{ slainDay: number, cageBits: number, hounds: boolean }} */ theirs, /** @type {string[]} */ cageIds, /** @type {number} */ today) {
  const out = ageFortState(mine, today);
  if (theirs.slainDay > 0 && theirs.slainDay <= today && today < theirs.slainDay + REGARRISON_DAYS && theirs.slainDay > (out.slainDay || 0)) out.slainDay = theirs.slainDay;
  cageIds.forEach((id, i) => { if ((theirs.cageBits >>> i) & 1 && !out.cages.includes(id)) out.cages.push(id); });
  if (theirs.hounds) out.houndsLoose = true;
  return out;
}
export const factsOf = (/** @type {any} */ s, /** @type {string[]} */ cageIds) => ({
  slainDay: s?.slainDay | 0, cageBits: cageIds.reduce((b, id, i) => (s?.cages?.includes(id) ? b | (1 << i) : b), 0), hounds: !!s?.houndsLoose,
});
/** The site string a fort's facts ride on: `px,py:fort.<slainDay>.<cageBits>.<hounds>` (wodShared.js WOD_SITE_RE). */
export const factSite = (/** @type {number} */ px, /** @type {number} */ py, /** @type {{ slainDay: number, cageBits: number, hounds: boolean }} */ f) =>
  `${px},${py}:fort.${f.slainDay | 0}.${f.cageBits & 0xff}.${f.hounds ? 1 : 0}`;
export function parseFactSite(/** @type {string} */ site) {
  const m = /^(-?\d+),(-?\d+):fort\.(\d{1,9})\.(\d{1,3})\.([01])$/.exec(String(site));
  return m ? { px: +m[1], py: +m[2], slainDay: +m[3], cageBits: +m[4], hounds: m[5] === '1' } : null;
}
/** The site a fort's people ride on (one owner streams them, peers draw puppets). */
export const garrisonSite = (/** @type {number} */ px, /** @type {number} */ py) => `${px},${py}:fort.g`;

/**
 * The enemy row of a fort kind (FortSoldierRegistry.Register): the classic class or monster row it is built on, with
 * the mod's sprite, attack frames and changes.
 * @param {any} base @param {any} kind @param {{ archer: boolean, look: any, hound: boolean, bodius: boolean, record: number }} o
 */
export function fortRow(base, kind, { archer, look, hound, bodius, record }) {
  const row = {
    ...base, maleTexture: kind.archive, femaleTexture: kind.archive, corpseTexture: { archive: kind.archive, record },
    hasIdle: true, hasRangedAttack1: false, hasRangedAttack2: false, castsMagic: false, prefersRanged: false,
    chanceForAttack2: 0, chanceForAttack3: 0, chanceForAttack4: 0, chanceForAttack5: 0,
    primaryAttackAnimFrames: [0, 1, 2, -1, 3, 4, 5], mapChance: 0,
  };
  delete row.primaryAttackAnimFrames2; delete row.primaryAttackAnimFrames3;
  if (look) {
    row.primaryAttackAnimFrames = [...look.attack];
    if (look.style === 'bow') { row.hasRangedAttack1 = true; row.rangedAttackAnimFrames = [0, 1, 2, 3, -1, 4, 5]; }
    if (look.style === 'mage' || look.style === 'spellblade') { row.castsMagic = true; row.hasSpellAnimation = true; row.spellAnimFrames = Array.from({ length: look.spellFrames }, (_, i) => i); }
  }
  if (archer) { row.hasRangedAttack1 = true; row.prefersRanged = true; row.rangedAttackAnimFrames = [0, 1, 2, 3, -1, 4, 5]; }
  if (hound) {
    Object.assign(row, { primaryAttackAnimFrames: [0, 1, 2, -1, 3, 4], minHealth: 18, maxHealth: 32, minDamage: 2, maxDamage: 7,
      minDamage2: 0, maxDamage2: 0, minDamage3: 0, maxDamage3: 0, level: 4, armorValue: 6, weight: 400, team: 'PlayerEnemy' });
  }
  if (bodius) Object.assign(row, { minHealth: 180, maxHealth: 220, minDamage: 8, maxDamage: 22, level: 18 });
  if (kind.role === 'prisoner' || kind.role === 'outlaw') {
    const sheet = kind.role === 'outlaw' ? kind.id - (1481 - 1269) : kind.id;
    row.primaryAttackAnimFrames = FIVE_FRAME_PRISONERS.includes(sheet) ? [0, 1, 2, -1, 3, 4] : [0, 1, 2, -1, 3, 4, 5];
  }
  return row;
}

/** Whether `kind`'s archer exists for a soldier kind (re-exported for the host). */
export { archerFor };
