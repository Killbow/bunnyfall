// @ts-check
// BUNNYFALL: Forts of Daggerfall's people, the port of FortSoldierRegistry (FortSoldiers.cs), FortLeaders.cs looks and
// names, and the archer and band rules. Pure: no DOM, no network, no clock.
//
// Every kind keeps the mod's enemy id (1220-1541; bit 7 set = a class enemy, as DFU reads it). The mod's sprite archives
// (9340-9971, 42010-42081) are not reused: some of them (9947-9949) are Bunnyfall's already. Each kind's vanilla
// resolution frames are packed by tools/fortSoldierSprites.mjs into public/art/forts-of-daggerfall/<id>.png and drawn
// under their own pseudo-archive, FORT_ARCHIVE_BASE + the kind's place in FORT_KINDS (records 0-24 as DFU's enemy
// archives, the corpse at FORT_CORPSE_RECORD).

export const FORT_ARCHIVE_BASE = 113000;
export const FORT_CORPSE_RECORD = 30;

export const SOLDIER = Object.freeze({
  Daggerfall: 1220, Mages: 1221, Garrison: 1222, Wayrest: 1223, Vocco: 1224, Ilessan: 1225, Phrygias: 1226, Daenia: 1227,
  Fighters: 1233, Redguard: 1235,
});
export const HOUND = 1537;
export const BODIUS = 1250;
export const HIGH_ROCK_ARCHER = 1488, HAMMERFELL_ARCHER = 1489, FIRST_REGIONAL_ARCHER = 1490;
export const FIRST_BOUNTY_WARDEN = 1522, BOUNTY_WARDEN_LOOKS = 4;
export const FIRST_HIGH_ROCK = 1420, FIRST_HAMMERFELL = 1435;
export const FEMALE_PRISONERS = Object.freeze([1228, 1229, 1230, 1231, 1232, 1234]);
export const MALE_PRISONERS = Object.freeze([1269, 1270, 1271, 1272, 1273, 1274, 1275]);
const OUTLAW_OFFSET = 1481 - 1269;
export const OUTLAWS = Object.freeze(MALE_PRISONERS.map((id) => id + OUTLAW_OFFSET));
// Phase 4 (the quests): the people the fort quests talk to. A few of the mod's looks, not all of them: the town nobles
// (a High Rock and a Hammerfell lord and lady), Duke Vocco, Lady Karis and her orc guard, and the two plain Marshals
// (the mod gave every region its own Marshal's colours; here a High Rock Marshal and a Hammerfell one).
export const NOBLE = Object.freeze({ Lord: 1236, Lady: 1240, HammerfellLord: 1408, HammerfellLady: 1413 });
export const VOCCO_NOBLE = 1251, LADY_KARIS = 1237, KARIS_ORC = 1536;
export const HIGH_ROCK_MARSHAL = 1447, HAMMERFELL_MARSHAL = 1468;

export const HIGH_ROCK_REGIONS = Object.freeze(['Dwynnen', 'Glenpoint', 'Anticlere', 'Northmoor', 'Menevia', 'Alcaire', 'Koegria',
  'Bhoriane', 'Kambria', 'Urvaius', 'Ykalon', 'Shalgora', 'Gavaudon', 'Tulune', 'Glenumbra Moors']);
export const HAMMERFELL_REGIONS = Object.freeze(['Sentinel', "Alik'r Desert", 'Dragontail Mountains', 'Lainlyn', 'Abibon-Gora',
  'Tigonus', 'Totambu', 'Mournoth', 'Satakalaam', 'Ayasofya', 'Bergama', 'Antiphyllos']);

const ARCHER_SOLDIERS = Object.freeze([SOLDIER.Daggerfall, SOLDIER.Wayrest, SOLDIER.Ilessan, SOLDIER.Phrygias, SOLDIER.Daenia,
  ...HIGH_ROCK_REGIONS.map((_, i) => FIRST_HIGH_ROCK + i), ...HAMMERFELL_REGIONS.map((_, i) => FIRST_HAMMERFELL + i)]);
const ARCHER_REGION_NAMES = Object.freeze(['Daggerfall', 'Wayrest', 'Ilessan Hills', 'Phrygias', 'Daenia', ...HIGH_ROCK_REGIONS, ...HAMMERFELL_REGIONS]);

/** Leader styles (FortLeaders.cs LeaderStyle) and the classic class each is built on. */
export const STYLE_BASE = Object.freeze({ melee: 'Warrior', bow: 'Archer', mage: 'Mage', spellblade: 'Spellsword', warchief: 'OrcWarlord' });
const A = (frames, impact) => [...Array.from({ length: impact }, (_, i) => i), -1, ...Array.from({ length: frames - impact }, (_, i) => impact + i)];
const L = (id, female, province, style, attack, spellFrames = 0) => Object.freeze({ id, female, province, style, attack: Object.freeze(attack), spellFrames });
/** Bandit leaders (province 1 = High Rock only, 2 = Hammerfell only, 0 = both). */
export const BANDIT_LOOKS = Object.freeze([
  L(1252, true, 0, 'bow', A(6, 2)), L(1253, true, 2, 'melee', A(6, 2)), L(1254, false, 1, 'melee', A(6, 2)), L(1255, false, 0, 'melee', A(6, 2)),
  L(1256, true, 2, 'melee', A(5, 3)), L(1257, false, 0, 'melee', A(5, 3)), L(1258, true, 1, 'bow', A(6, 2)), L(1259, false, 0, 'mage', A(6, 3), 6),
  L(1260, true, 0, 'bow', A(6, 2)), L(1261, false, 0, 'melee', A(6, 2)), L(1262, true, 0, 'melee', A(6, 3)), L(1263, true, 0, 'melee', A(5, 3)),
  L(1264, false, 0, 'melee', A(6, 4)), L(1265, false, 0, 'melee', A(5, 3)), L(1266, false, 0, 'melee', A(5, 3)), L(1267, false, 0, 'spellblade', A(5, 3), 4),
  L(1268, false, 0, 'melee', A(5, 3)),
]);
export const WARCHIEF_LOOKS = Object.freeze([
  L(1538, false, 0, 'warchief', A(5, 3)), L(1539, false, 0, 'warchief', A(5, 3)), L(1540, true, 0, 'warchief', A(5, 3)), L(1541, true, 0, 'warchief', A(5, 3)),
]);
export const leaderLook = (/** @type {number} */ id) => BANDIT_LOOKS.find((l) => l.id === id) ?? WARCHIEF_LOOKS.find((l) => l.id === id) ?? null;
export const BANDIT_NAME = 'Bandit Leader', WARCHIEF_NAME = 'Orc Warchief';

/**
 * Every kind brought in: id -> { name, base (the classic enemy it is built on), src (the mod's vanilla sprite archive),
 * corpse (its vanilla corpse archive), female, role }.
 */
function kinds() {
  /** @type {Array<{ id: number, name: string, base: string, src: number, corpse: number, female: boolean, role: string }>} */
  const out = [];
  const add = (id, name, base, src, corpse, role, female = false) => out.push({ id, name, base, src, corpse, female, role });
  // Soldiers: four archives each (HD, HD corpse, vanilla, vanilla corpse); the vanilla pair is the third and fourth.
  const four = (first) => [first + 2, first + 3];
  add(SOLDIER.Daggerfall, 'Daggerfall Soldier', 'Knight', ...four(9340), 'soldier');
  add(SOLDIER.Mages, 'Mages Guild Soldier', 'Knight', ...four(9344), 'soldier');
  add(SOLDIER.Garrison, 'Garrison Soldier', 'Knight', ...four(9348), 'soldier');
  add(SOLDIER.Wayrest, 'Wayrest Soldier', 'Knight', ...four(9352), 'soldier');
  add(SOLDIER.Vocco, 'Vocco Soldier', 'Knight', ...four(9356), 'soldier');
  add(SOLDIER.Ilessan, 'Ilessan Hills Soldier', 'Knight', ...four(9360), 'soldier');
  add(SOLDIER.Phrygias, 'Phrygias Soldier', 'Knight', ...four(9364), 'soldier');
  add(SOLDIER.Daenia, 'Daenia Soldier', 'Knight', ...four(9368), 'soldier');
  add(SOLDIER.Fighters, 'Fighters Guild Soldier', 'Knight', ...four(9392), 'soldier');
  add(SOLDIER.Redguard, 'Redguard Soldier', 'Knight', ...four(9400), 'soldier');
  HIGH_ROCK_REGIONS.forEach((r, i) => add(FIRST_HIGH_ROCK + i, `${r} Soldier`, 'Knight', ...four(9636 + 4 * i), 'soldier'));
  HAMMERFELL_REGIONS.forEach((r, i) => add(FIRST_HAMMERFELL + i, `${r} Soldier`, 'Knight', ...four(9696 + 4 * i), 'soldier'));
  // Archers: the two base archers in four-archive blocks; the regional ones split (sprite 42010 + 2i HD, + 1 vanilla;
  // corpse 9900 + 2i HD, + 1 vanilla).
  add(HIGH_ROCK_ARCHER, 'High Rock Archer', 'Archer', ...four(9880), 'archer');
  add(HAMMERFELL_ARCHER, 'Hammerfell Archer', 'Archer', ...four(9884), 'archer');
  ARCHER_SOLDIERS.forEach((_, i) => add(FIRST_REGIONAL_ARCHER + i, `${ARCHER_REGION_NAMES[i]} Archer`, 'Archer', 42011 + 2 * i, 9901 + 2 * i, 'archer'));
  for (let i = 0; i < BOUNTY_WARDEN_LOOKS; i++) {
    const k = ARCHER_SOLDIERS.length + i;
    add(FIRST_BOUNTY_WARDEN + i, 'Bounty Warden', 'Knight', 42011 + 2 * k, 9901 + 2 * k, 'warden', true);
  }
  for (const l of BANDIT_LOOKS) add(l.id, BANDIT_NAME, STYLE_BASE[l.style], ...four(9480 + 4 * (l.id - 1252)), 'leader', l.female);
  for (const l of WARCHIEF_LOOKS) add(l.id, WARCHIEF_NAME, STYLE_BASE[l.style], ...four(9576 + 4 * (l.id - 1538)), 'leader', l.female);
  add(HOUND, 'Fort Hound', 'SabertoothTiger', ...[9472 + 2, 9472 + 3], 'hound');
  add(BODIUS, 'Bodius Copper-Beard', 'Barbarian', ...four(9468), 'warlord');
  const female = [9372, 9376, 9380, 9384, 9388, 9396];
  FEMALE_PRISONERS.forEach((id, i) => add(id, 'Prisoner', 'Thief', ...four(female[i]), 'prisoner', true));
  MALE_PRISONERS.forEach((id) => add(id, 'Prisoner', 'Thief', ...four(9480 + 4 * (id - 1252)), 'prisoner'));
  // Phase 4, added last so the earlier kinds keep their archives.
  add(NOBLE.Lord, 'Fort Noble', 'Knight', ...four(9404), 'noble');
  add(NOBLE.Lady, 'Fort Noble', 'Knight', ...four(9424), 'noble', true);
  add(NOBLE.HammerfellLord, 'Fort Noble', 'Knight', ...four(9592), 'noble');
  add(NOBLE.HammerfellLady, 'Fort Noble', 'Knight', ...four(9612), 'noble', true);
  add(VOCCO_NOBLE, 'Duke Vocco', 'Spellsword', ...four(9476), 'noble');
  add(LADY_KARIS, 'Lady Karis', 'Spellsword', ...four(9412), 'noble', true);
  add(KARIS_ORC, 'Fort Karis Orc Guard', 'Orc', 9408, 9409, 'soldier');   // the mod's one kind whose vanilla frames come first
  add(HIGH_ROCK_MARSHAL, 'Marshal', 'Knight', ...four(9744), 'marshal');
  add(HAMMERFELL_MARSHAL, 'Marshal', 'Knight', ...four(9744 + 4 * (HAMMERFELL_MARSHAL - HIGH_ROCK_MARSHAL)), 'marshal');
  return out;
}
export const FORT_KINDS = Object.freeze(kinds().map((k) => Object.freeze(k)));
const BY_ID = new Map(FORT_KINDS.map((k, i) => [k.id, { ...k, archive: FORT_ARCHIVE_BASE + i }]));
// Outlaws (the cage's bandit) wear the male prisoners' looks with a rogue's class.
for (const id of OUTLAWS) {
  const look = BY_ID.get(id - OUTLAW_OFFSET);
  if (look) BY_ID.set(id, { ...look, id, name: 'Outlaw', base: 'Rogue', role: 'outlaw' });
}
/** A kind's entry (with its archive), or null. @param {number} id */
export const fortKind = (id) => BY_ID.get(id) ?? null;
export const isFortKind = (/** @type {number} */ id) => BY_ID.has(id);
export const fortKindIds = () => [...BY_ID.keys()];
export const isArcher = (/** @type {number} */ id) => id === HIGH_ROCK_ARCHER || id === HAMMERFELL_ARCHER || (id >= FIRST_REGIONAL_ARCHER && id < FIRST_REGIONAL_ARCHER + ARCHER_SOLDIERS.length);
export const isBountyWarden = (/** @type {number} */ id) => id >= FIRST_BOUNTY_WARDEN && id < FIRST_BOUNTY_WARDEN + BOUNTY_WARDEN_LOOKS;
export const isRedguardSoldier = (/** @type {number} */ id) => id === SOLDIER.Redguard || (id >= FIRST_HAMMERFELL && id < FIRST_HAMMERFELL + HAMMERFELL_REGIONS.length);

/** The Marshal look a region's palace Marshal wears: Hammerfell's for its regions, else High Rock's. @param {string} region */
export const marshalFor = (region) => (HAMMERFELL_REGIONS.includes(region) ? HAMMERFELL_MARSHAL : HIGH_ROCK_MARSHAL);
/** A town fort's noble (FortSoldierRegistry.NobleFor, on the looks brought in), fixed per fort. @param {number} locationId @param {boolean} hammerfell */
export function nobleFor(locationId, hammerfell) {
  const pair = hammerfell ? [NOBLE.HammerfellLord, NOBLE.HammerfellLady] : [NOBLE.Lord, NOBLE.Lady];
  return pair[(locationId >>> 0) % 2];
}

/** The Redguard soldier a Hammerfell region fields: its own colours, else the red-turbaned one. @param {string} region */
export function redguardFor(region) {
  const i = HAMMERFELL_REGIONS.indexOf(region);
  return i < 0 ? SOLDIER.Redguard : FIRST_HAMMERFELL + i;
}
/**
 * The soldier a town in this region fields: its own crest where Daggerfall had one, else the plain garrison; Redguard
 * regions without their own colours field the red-turbaned soldier.
 * @param {string} region @param {boolean} [redguardRace] the region's people are Redguards (MapsFile.RegionRaces == 1)
 */
export function soldierForRegion(region, redguardRace = false) {
  switch (region) {
    case 'Daggerfall': return SOLDIER.Daggerfall;
    case 'Wayrest': return SOLDIER.Wayrest;
    case 'Ilessan Hills': return SOLDIER.Ilessan;
    case 'Phrygias': return SOLDIER.Phrygias;
    case 'Daenia': return SOLDIER.Daenia;
    default: {
      const i = HIGH_ROCK_REGIONS.indexOf(region);
      if (i >= 0) return FIRST_HIGH_ROCK + i;
      return HAMMERFELL_REGIONS.includes(region) || redguardRace ? redguardFor(region) : SOLDIER.Garrison;
    }
  }
}
/** The archer serving beside a soldier kind; 0 for garrisons that field none (the guild forts, Vocco's guard). */
export function archerFor(/** @type {number} */ soldier) {
  if (soldier === SOLDIER.Fighters || soldier === SOLDIER.Mages || soldier === SOLDIER.Vocco || isArcher(soldier)) return 0;
  const i = ARCHER_SOLDIERS.indexOf(soldier);
  if (i >= 0) return FIRST_REGIONAL_ARCHER + i;
  return isRedguardSoldier(soldier) ? HAMMERFELL_ARCHER : HIGH_ROCK_ARCHER;
}
/** A band's index-th member: every fourth is an archer (quest bands and cages; not garrisons). */
export function bandKind(/** @type {number} */ soldier, /** @type {number} */ index) {
  const archer = archerFor(soldier);
  return archer && index % 4 === 3 ? archer : soldier;
}
/** A cage of captured soldiers: of two or three, the last is an archer. */
export function cageBand(/** @type {number} */ soldier, /** @type {number} */ count) {
  const archer = archerFor(soldier);
  return Array.from({ length: count }, (_, i) => (archer && count > 1 && i === count - 1 ? archer : soldier));
}

/** FortDeck.Mix (FNV-1a over the salt, then the id folded in): the mod's per-fort hash. */
export function fortMix(/** @type {string} */ salt, /** @type {number} */ id) {
  let h = 2166136261;
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
  h = (h ^ Math.imul(id >>> 0, 2654435761)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
}
/** A small seeded generator (mulberry32) for per-fort rolls. @param {number} seed */
export function fortRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

const ANY_BANDIT = ['Cutterface', 'Skull-Licker', 'Halfhand', 'Nine-Fingers', 'Crowfeeder', 'Rattlebones', 'Gutspill',
  'Ashjaw', 'Blackbriar', 'Knucklebones', 'Two-Knives', 'Scarneck', 'Cinders', 'Ironteeth', 'the Jackal', 'Gallows', 'Mudlark', 'Saltwound'];
const MALE_BANDIT = ['Bonebreaker', 'Old Grudge', 'Ugly Hob', 'Barrelgut', 'Big Tam', 'Throatcutter', 'the Hangman',
  'Black Tom', 'Gravedigger', 'Wolfjaw', 'Bull-Neck', 'Red-Beard', 'One-Eyed Jack'];
const FEMALE_BANDIT = ['Black Widow', 'Silk Knife', 'Red Vixen', 'Mother Crow', 'Lady Ashes', 'Nightshade', 'Hemlock',
  'the Viper', 'Mad Meg', 'Sister Scar', 'Bonny Blades', 'the Widowmaker', 'Velvet Noose'];
const MALE_ORC = ['Ugluk', 'Grommok', 'Durzog', 'Snagbash', 'Morkul', 'Gorzath', 'Kurdan', 'Lurbuk', 'Ghamorz', 'Yarnag',
  'Brokil', 'Mulush', 'Skagrot', 'Ushnar', 'Grashbag'];
const FEMALE_ORC = ['Gorsha', 'Ghorza', 'Bolbra', 'Murzga', 'Sharka', 'Ugruma', 'Durgala', 'Yazgash', 'Agrisha', 'Lazgra',
  'Shumba', 'Mogra', 'Uzra'];

/** The fort's lord: a fixed look per fort (orcs: one of four warchiefs; brigands: by province). */
export function leaderFor(/** @type {number} */ locationId, /** @type {boolean} */ orcs, /** @type {boolean} */ hammerfell) {
  const pool = orcs ? WARCHIEF_LOOKS : BANDIT_LOOKS.filter((l) => l.province === 0 || l.province === (hammerfell ? 2 : 1));
  return pick(fortRng(fortMix('leader-look', locationId)), pool);
}
/** The lord's name, fixed per fort: mostly shared nicknames, one in three from the gendered list. */
export function leaderNameFor(/** @type {number} */ locationId, /** @type {{ style: string, female: boolean }} */ look) {
  const rng = fortRng(fortMix('leader-name', locationId));
  if (look.style === 'warchief') return `Warchief ${pick(rng, look.female ? FEMALE_ORC : MALE_ORC)}`;
  return Math.floor(rng() * 3) === 0 ? pick(rng, look.female ? FEMALE_BANDIT : MALE_BANDIT) : pick(rng, ANY_BANDIT);
}
