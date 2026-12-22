// @ts-check
import { TITLES, GLYPHS, SEAT_TITLES, CHAPTER_TITLES } from '../net/identityToken.js';
import { chapterTitleText } from '../net/npcChapterLaw.js';
import { seatTitleText } from '../net/townSeatLaw.js';

let _seatPlace = () => null;
export function setSeatTitlePlaces(fn) { _seatPlace = typeof fn === 'function' ? fn : () => null; }

export function cssRgba(rgba) {
  if (!Array.isArray(rgba) || rgba.length < 3) return null;
  const hex = (v) => Math.max(0, Math.min(255, Math.round(Number(v) * 255))).toString(16).padStart(2, '0');
  return `#${hex(rgba[0])}${hex(rgba[1])}${hex(rgba[2])}`;
}

export const TITLE_TEXT = Object.freeze({
  founder: 'Founder',
  developer: 'Developer',
  dungeonmaster: 'Dungeon Master',
  disciple: 'Disciple',
  apostle: 'Apostle',
  hierophant: 'Hierophant',
  shadowfang: 'Shadow Fang',
  penitent: 'Penitent',
  gatebreaker: 'Gatebreaker',
  cromwarksurvivor: 'Cromwark Survivor',
  heartwarden: 'Warden of the Heart',
  herald: 'Herald',
  warden: 'Warden',
  protector: 'Protector',
  crowned: 'Crowned',
  keeper: 'Keeper',
  champion: 'Champion',
  grandchampion: 'Grand Champion',
  arenachampion: 'Arena Champion',
  aegis: 'Aegis of Oblivion',
  primarch: 'Primarch',
  crystalfist: 'Crystal Fist',
  hourbreaker: 'Hourbreaker',
  hoursfirst: "Hour's First",
  iliacchampion: 'Iliac Champion',
  grandmaster: 'Grandmaster',
  chaptermaster: 'Chapter Master',
  chapterofficer: 'Chapter Councillor',
  formermaster: 'Former Master',
  highmaster: 'High Master',
  seasonmaster: 'Season Master',
  ilovelamp: 'I Love Lamp',
  coilbreaker: 'Coilbreaker',
  barmaster: 'Bar Master',
  legendarybartender: 'Legendary Bartender',
  spirewalker: 'Spirewalker',
  beaconlighter: 'Beacon-Lighter',
  kynbane: 'Kynbane',
  unfallen: 'The Unfallen',
  dreamwalker: 'Dreamwalker',
  hoppingfantastic: 'Hopping Fantastic',
  lonebeacon: 'The Lone Beacon',
  battlemage: 'Battlemage of the Spire',
  wellheadwalker: 'Wellhead-Walker',
  mastergallery: 'Master of the Galleries',
  mastercairn: 'Master of the Cairn',
  mastershade: 'Master of the Shade',
  masterwellhead: 'Master of the Wellhead',
  spirechampion: 'Spire Champion',
  spirefirst: 'First of the Spire',
  wikimaid: 'Maid',
  doorwarden: 'Doorwarden',
  covenbane: 'Covenbane',
  weirwalker: 'Weirwalker',
  hourwitness: 'Witness of the Hour',
  satakalwitness: "Satakal's Witness",
  starwarden: 'Starwarden',
  skyfarer: 'Skyfarer',
  witchwarden: 'Witchwarden',
  hearthkeeper: 'Hearthkeeper',
  nirnrootsage: 'Nirnroot Sage',
  prospector: 'Prospector',
  delver: 'Delver',
  deepwarden: 'Deepwarden',
  masteroftheseam: 'Master of the Seam',
  bloodhound: 'Bloodhound',
  beastbane: 'Beastbane',
  grandhuntsman: 'Grand Huntsman',
  huntlegend: 'Legend of the Hunt',
  mastermining: 'Master Miner',
  masterlogging: 'Master Woodcutter',
  masterherbalism: 'Master Herbalist',
  bannerbearer: "Sentinel's Bannerbearer",   // BUNNYFALL (the Sentinel event): 100 pieces of arms and armor given to the envoy
  masterhunting: 'Master Hunter',
  masterfishing: 'Master Fisher',
  mastersmithing: 'Master Smith',
  masterbuilding: 'Master Builder',
  masteroutfitting: 'Master Outfitter',
  masterprovisioning: 'Master Provisioner',
  masterenchanting: 'Master Enchanter',
  serpenthunter: 'Serpent Hunter',
  deepbane: 'Bane of the Deep',
  lakewarden: 'Lakewarden',   // BUNNYFALL (the bestiary kit): the first kill of Sir Aldric the Drowned
  lampwarden: 'Lampwarden',   // BUNNYFALL (the shadow hunts): the first kill of each of the Mageslayer's three
  trailbreaker: 'Trailbreaker',
  nightwatcher: 'Nightwatcher',
  furrowhand: 'Furrowhand',
  harvestwarden: 'Harvestwarden',
  sheafsovereign: 'Sovereign of the Sheaf',
  peddler: 'Peddler',
  shopkeeper: 'Shopkeeper',
  tradesmerchant: 'Merchant of the League',
  merchantprince: 'Merchant Prince',
  coinsovereign: 'Coin Sovereign',
  unsealed: 'Unsealed',   // BUNNYFALL: Legend 1, The Legend of the Bay
  lastverse: 'Last Verse',   // BUNNYFALL: Legend 2
  starbreaker: 'Starbreaker',   // BUNNYFALL: Legend 3
  shorer: 'Shorer of the Deep',   // BUNNYFALL: Legend 4
  wabbajack: 'Who Found the Wabbajack',   // BUNNYFALL: Legend 5
  relief: 'Relief of the Garrison',   // BUNNYFALL: Legend 6
  spellsworn: 'Spellsworn',   // BUNNYFALL: Legend 7
  veilbreaker: 'Veilbreaker',   // BUNNYFALL: Legend 8
  mourner: 'Cromwark\'s Mourner',   // BUNNYFALL: Legend 9
  legendofthebay: 'Legend of the Bay',   // BUNNYFALL: Legend 10
});

export const AURA_TEXT = Object.freeze({
  dagonfire: "Dagon's Fire",
  oblivionward: 'Oblivion Ward',
  radiance: 'Golden Radiance',
  shadowcloak: 'Holo Shadow Cloak',
  seraphwings: 'Seraph Halo',
  resonance: 'Crystal Resonance',
  turninghour: 'The Turning Hour',
  firsthour: 'The First Hour',
  maelstrom: 'The Maelstrom',
  islandhero: 'Island Hero',
  beaconlight: "the Heart's Fire",
  burningstair: 'The Burning Stair',
  firstlight: 'Firstlight',
  lilacwarren: 'Lilac Warren',
  witchfire: 'Witchfire',
  nyxveil: "Nyx's Veil",
  hearthfire: 'Hearthfire',
  sentinelbanner: "Sentinel's Banner",   // BUNNYFALL (the Sentinel event): Dagon's Fire reworked in the garrison's crimson and gold
  sagesmoke: "Sage's Smoke",
  gildedledger: 'Gilded Ledger',
  goldenscales: 'Golden Scales',
  orreryturning: "Orrery's Turning",   // BUNNYFALL: Legend 3
});

const SHADOW_BLACK = Object.freeze([0.051, 0.027, 0.035, 1]);
const SHADOW_CRIMSON = Object.freeze([0.827, 0.098, 0.235, 1]);
const SHADOW_EYE = Object.freeze([1, 0.133, 0.18, 1]);

const PENITENT_GOLD = Object.freeze([1, 0.843, 0, 1]);
const PENITENT_SKY = Object.freeze([0.529, 0.808, 0.922, 1]);
// A pale middle stop keeps gold into sky from mixing to sage.
const PENITENT_LIGHT = Object.freeze([1, 0.953, 0.839, 1]);

const GATEBREAKER_CRIMSON = Object.freeze([0.62, 0.05, 0.07, 1]);
const GATEBREAKER_FIRE = Object.freeze([1, 0.42, 0.08, 1]);
const GATEBREAKER_EMBER = Object.freeze([1, 0.82, 0.32, 1]);

const OBLIVION_VOID = Object.freeze([0.439, 0.188, 0.878, 1]);
const OBLIVION_VIOLET = Object.freeze([0.698, 0.302, 1, 1]);
const OBLIVION_LILAC = Object.freeze([0.925, 0.863, 1, 1]);
const OBLIVION_ABYSS = Object.freeze([0.302, 0.102, 0.580, 1]);

const PRIMARCH_GOLD = Object.freeze([0.847, 0.812, 0.682, 1]);

// render/auraRing.js imports most of the colors from here down to NIRN_SMOKE, so aura and badge stay one color.
export const CRYSTAL_PURPLE = Object.freeze([0.639, 0.286, 0.643, 1]);

export const HOUR_BRASS = Object.freeze([0.71, 0.525, 0.184, 1]);
export const HOUR_GOLD = Object.freeze([0.91, 0.753, 0.376, 1]);
export const HOUR_LIGHT = Object.freeze([1, 0.945, 0.769, 1]);
export const HOUR_DAWN = Object.freeze([0.902, 0.553, 0.443, 1]);
export const HOUR_PEARL = Object.freeze([1, 0.851, 0.659, 1]);
export const HOUR_SUN = Object.freeze([1, 0.969, 0.918, 1]);
export const COIL_SEA = Object.freeze([0.165, 0.561, 0.651, 1]);
export const COIL_TIDE = Object.freeze([0.122, 0.682, 0.549, 1]);
export const COIL_FOAM = Object.freeze([0.847, 0.976, 0.937, 1]);
export const SPIRE_BEACON = Object.freeze([1, 0.902, 0.62, 1]);
export const SPIRE_BEACON_WHITE = Object.freeze([1, 0.976, 0.902, 1]);
export const SPIRE_KYN = Object.freeze([0.69, 0.157, 0.118, 1]);
export const SPIRE_EMBER = Object.freeze([0.941, 0.416, 0.208, 1]);
export const SPIRE_COAL = Object.freeze([0.62, 0.122, 0.039, 1]);
export const SPIRE_DAWN = Object.freeze([0.992, 0.886, 0.816, 1]);
export const SPIRE_DAWN_GOLD = Object.freeze([1, 0.792, 0.522, 1]);
export const SPIRE_DAWN_ROSE = Object.freeze([1, 0.624, 0.502, 1]);
export const WARREN_AMETHYST = Object.freeze([0.616, 0.361, 1, 1]);
export const WARREN_LILAC = Object.freeze([0.765, 0.565, 1, 1]);
export const WARREN_BLUSH = Object.freeze([1, 0.722, 0.871, 1]);
export const WARREN_FRILL = Object.freeze([1, 0.961, 0.984, 1]);
export const WARREN_PLUM = Object.freeze([0.29, 0.122, 0.431, 1]);
export const WITCH_MOSS = Object.freeze([0.18, 0.4, 0.157, 1]);
export const WITCH_FIRE = Object.freeze([0.49, 0.839, 0.329, 1]);
export const WITCH_GLOW = Object.freeze([0.835, 0.976, 0.69, 1]);
export const HEARTH_TALLOW = Object.freeze([1, 0.745, 0.431, 1]);
export const WITCH_VIOLET = Object.freeze([0.71, 0.42, 0.94, 1]);
export const NIRN_LEAF = Object.freeze([0.18, 0.62, 0.341, 1]);
export const NIRN_GLOW = Object.freeze([0.478, 1, 0.69, 1]);
export const NIRN_HAZE = Object.freeze([0.886, 0.941, 0.91, 1]);
export const NIRN_DEEP = Object.freeze([0.071, 0.224, 0.122, 1]);
export const NIRN_SMOKE = Object.freeze([0.541, 0.604, 0.565, 1]);

export const TITLE_RGBA = Object.freeze({
  founder: Object.freeze([1, 0.784, 0.29, 1]),
  developer: Object.freeze([0.886, 0.271, 0.227, 1]),
  dungeonmaster: Object.freeze([1, 0.549, 0.102, 1]),
  disciple: Object.freeze([0.369, 0.784, 0.722, 1]),
  apostle: Object.freeze([0.616, 0.486, 0.941, 1]),
  hierophant: Object.freeze([0.910, 0.451, 0.749, 1]),
  shadowfang: SHADOW_CRIMSON,
  penitent: PENITENT_GOLD,
  gatebreaker: GATEBREAKER_FIRE,
  cromwarksurvivor: Object.freeze([0.71, 0.42, 1, 1]),
  heartwarden: Object.freeze([0.84, 0.6, 1, 1]),
  herald: Object.freeze([0.31, 0.49, 1, 1]),
  warden: Object.freeze([0.769, 0.549, 0.290, 1]),
  protector: Object.freeze([0.580, 0.365, 0.851, 1]),
  crowned: Object.freeze([1, 0.886, 0.541, 1]),
  keeper: Object.freeze([0.471, 0.706, 0.443, 1]),
  champion: Object.freeze([0.851, 0.867, 0.890, 1]),
  grandchampion: Object.freeze([0.804, 0.498, 0.196, 1]),
  arenachampion: Object.freeze([0.557, 0.776, 0.247, 1]),
  aegis: OBLIVION_VIOLET,
  primarch: PRIMARCH_GOLD,
  crystalfist: CRYSTAL_PURPLE,
  hourbreaker: HOUR_GOLD,
  hoursfirst: HOUR_DAWN,
  iliacchampion: Object.freeze([0.239, 0.608, 0.820, 1]),
  grandmaster: Object.freeze([0.706, 0.22, 0.824, 1]),
  chaptermaster: Object.freeze([0.498, 0.698, 0.898, 1]),
  chapterofficer: Object.freeze([0.659, 0.769, 0.867, 1]),
  formermaster: Object.freeze([0.604, 0.627, 0.659, 1]),
  highmaster: Object.freeze([0.365, 0.612, 0.925, 1]),
  seasonmaster: Object.freeze([0.435, 0.561, 0.722, 1]),
  ilovelamp: Object.freeze([1, 0.698, 0.376, 1]),
  coilbreaker: COIL_TIDE,
  barmaster: Object.freeze([1, .7, .3, 1]),
  legendarybartender: Object.freeze([.8, .5, 1, 1]),
  spirewalker: Object.freeze([0.62, 0.659, 0.8, 1]),
  beaconlighter: SPIRE_BEACON,
  kynbane: SPIRE_KYN,
  unfallen: Object.freeze([0.902, 0.882, 0.812, 1]),
  lonebeacon: Object.freeze([0.788, 0.894, 1, 1]),
  battlemage: Object.freeze([0.31, 0.4, 0.769, 1]),
  wellheadwalker: SPIRE_EMBER,
  mastergallery: Object.freeze([0.788, 0.647, 0.353, 1]),
  mastercairn: Object.freeze([0.541, 0.859, 0.89, 1]),
  mastershade: Object.freeze([0.424, 0.373, 0.682, 1]),
  masterwellhead: Object.freeze([0.831, 0.333, 0.165, 1]),
  spirechampion: Object.freeze([0.275, 0.839, 0.549, 1]),
  spirefirst: SPIRE_DAWN,
  wikimaid: WARREN_LILAC,
  doorwarden: Object.freeze([0.910, 0.251, 0.047, 1]),
  covenbane: Object.freeze([0.816, 0.667, 0.063, 1]),
  weirwalker: Object.freeze([0.122, 0.373, 1, 1]),
  hourwitness: Object.freeze([0.678, 0.647, 0.188, 1]),
  satakalwitness: Object.freeze([0.071, 0.722, 0.722, 1]),
  starwarden: Object.freeze([0.471, 0.314, 1, 1]),
  skyfarer: Object.freeze([0.345, 0.847, 1, 1]),
  witchwarden: WITCH_FIRE,
  hearthkeeper: HEARTH_TALLOW,
  nirnrootsage: NIRN_GLOW,
  prospector: Object.freeze([0.784, 0.478, 0.243, 1]),
  delver: Object.freeze([0.490, 0.541, 0.600, 1]),
  deepwarden: Object.freeze([0.184, 0.561, 0.541, 1]),
  masteroftheseam: Object.freeze([0.878, 0.690, 0.251, 1]),
  bloodhound: Object.freeze([0.682, 0.388, 0.259, 1]),
  beastbane: Object.freeze([0.529, 0.118, 0.176, 1]),
  grandhuntsman: Object.freeze([0.435, 0.541, 0.224, 1]),
  huntlegend: Object.freeze([0.835, 0.718, 0.529, 1]),
  mastermining: Object.freeze([0.541, 0.353, 0.165, 1]),
  masterlogging: Object.freeze([0.765, 0.835, 0.294, 1]),
  masterherbalism: Object.freeze([0.906, 0.529, 0.906, 1]),
  masterhunting: Object.freeze([1, 0.435, 0.565, 1]),
  masterfishing: Object.freeze([0.235, 0.706, 1, 1]),
  mastersmithing: Object.freeze([0.494, 0.518, 0.565, 1]),
  masterbuilding: Object.freeze([0.706, 0.6, 0.518, 1]),
  masteroutfitting: Object.freeze([0.835, 0.529, 0.612, 1]),
  masterprovisioning: Object.freeze([0.918, 0.624, 0.235, 1]),
  masterenchanting: Object.freeze([0.435, 0.459, 0.882, 1]),
  serpenthunter: Object.freeze([0.2, 0.835, 0.706, 1]),
  deepbane: Object.freeze([0.118, 0.353, 0.553, 1]),
  lakewarden: Object.freeze([0.33, 0.76, 0.72, 1]),   // BUNNYFALL: sea-green, the drowned knight's wash
  lampwarden: Object.freeze([0.96, 0.78, 0.42, 1]),   // BUNNYFALL: the shadow hunts, lantern gold, road grey and dusk violet
  trailbreaker: Object.freeze([0.62, 0.6, 0.55, 1]),
  nightwatcher: Object.freeze([0.66, 0.55, 0.9, 1]),
  furrowhand: Object.freeze([0.376, 0.353, 0.188, 1]),
  harvestwarden: Object.freeze([0.871, 0.8, 0.165, 1]),
  sheafsovereign: Object.freeze([0.918, 0.918, 0.4, 1]),
  peddler: Object.freeze([0.55, 0.45, 0.30, 1]),
  shopkeeper: Object.freeze([0.72, 0.58, 0.30, 1]),
  tradesmerchant: Object.freeze([0.85, 0.68, 0.25, 1]),
  merchantprince: Object.freeze([0.95, 0.78, 0.20, 1]),
  coinsovereign: Object.freeze([1, 0.86, 0.10, 1]),
  unsealed: Object.freeze([0.80, 0.30, 0.26, 1]),   // BUNNYFALL: sealing-wax red, a letter opened
  lastverse: Object.freeze([0.62, 0.50, 0.86, 1]),   // BUNNYFALL: a song's violet
  starbreaker: Object.freeze([0.86, 0.66, 0.30, 1]),   // BUNNYFALL: an orrery's brass
  shorer: Object.freeze([0.92, 0.58, 0.30, 1]),   // BUNNYFALL: a mine lamp's amber
  wabbajack: Object.freeze([0.78, 0.56, 1.0, 1]),   // BUNNYFALL: the staff's violet
  relief: Object.freeze([0.72, 0.86, 1.0, 1]),   // BUNNYFALL: frost on a garrison's steel
  spellsworn: Object.freeze([0.86, 0.84, 0.78, 1]),   // BUNNYFALL: the ash of a null circle
  veilbreaker: Object.freeze([0.74, 0.62, 0.96, 1]),   // BUNNYFALL: the violet of the barrier
  mourner: Object.freeze([1, 0.8, 0.48, 1]),   // BUNNYFALL: lantern light in the haze
  legendofthebay: Object.freeze([1, 0.86, 0.42, 1]),   // BUNNYFALL: the gold of the Guild's last page
});

export const TITLE_GRADIENT = Object.freeze({
  shadowfang: Object.freeze([SHADOW_BLACK, SHADOW_CRIMSON]),
  penitent: Object.freeze([PENITENT_GOLD, PENITENT_LIGHT, PENITENT_SKY]),
  gatebreaker: Object.freeze([GATEBREAKER_CRIMSON, GATEBREAKER_FIRE, GATEBREAKER_EMBER]),
  hourbreaker: Object.freeze([HOUR_BRASS, HOUR_GOLD, HOUR_LIGHT]),
  hoursfirst: Object.freeze([HOUR_DAWN, HOUR_PEARL, HOUR_SUN]),
  aegis: Object.freeze([OBLIVION_VOID, OBLIVION_VIOLET, OBLIVION_LILAC]),
  coilbreaker: Object.freeze([COIL_SEA, COIL_TIDE, COIL_FOAM]),
  wikimaid: Object.freeze([WARREN_AMETHYST, WARREN_LILAC, WARREN_LILAC]),
  witchwarden: Object.freeze([WITCH_MOSS, WITCH_FIRE, WITCH_GLOW]),
  nirnrootsage: Object.freeze([NIRN_LEAF, NIRN_GLOW, NIRN_HAZE]),
});

export const TITLE_EDGE = Object.freeze({
  penitent: Object.freeze([0, 0, 0, 1]),
  gatebreaker: Object.freeze([0, 0, 0, 1]),
  aegis: Object.freeze([0, 0, 0, 1]),
  hoursfirst: Object.freeze([0, 0, 0, 1]),
  coilbreaker: Object.freeze([0, 0, 0, 1]),
  wikimaid: Object.freeze([0, 0, 0, 1]),
  witchwarden: Object.freeze([0, 0, 0, 1]),
  nirnrootsage: Object.freeze([0, 0, 0, 1]),
});

export const GLYPH_RGBA = Object.freeze({
  sprout: Object.freeze([0.42, 0.82, 0.36, 1]),
  dev: TITLE_RGBA.developer,
  mod: Object.freeze([0.29, 0.565, 0.886, 1]),
  dm: TITLE_RGBA.dungeonmaster,
  disciple: TITLE_RGBA.disciple,
  apostle: TITLE_RGBA.apostle,
  hierophant: TITLE_RGBA.hierophant,
  shadowfang: TITLE_RGBA.shadowfang,
  penitent: TITLE_RGBA.penitent,
  herald: TITLE_RGBA.herald,
  tower: TITLE_RGBA.warden,
  crownDF: Object.freeze([0.231, 0.435, 0.847, 1]),
  crownWR: Object.freeze([0.702, 0.149, 0.180, 1]),
  crownSN: Object.freeze([0.831, 0.627, 0.090, 1]),
  laurel: TITLE_RGBA.arenachampion,
  aegis: TITLE_RGBA.aegis,
  primarch: TITLE_RGBA.primarch,
  crystalfist: TITLE_RGBA.crystalfist,
  wikimaid: TITLE_RGBA.wikimaid,
  nirnrootsage: TITLE_RGBA.nirnrootsage,
});

export const GLYPH_GRADIENT = Object.freeze({
  shadowfang: Object.freeze([...TITLE_GRADIENT.shadowfang].reverse()),
});
export const GLYPH_EDGE_W = 0.55;

export const GLYPH_DETAIL = Object.freeze({
  shadowfang: Object.freeze({ path: 'M9.3 4.7L11.8 5.5L9.8 6.2Z', rgba: SHADOW_EYE }),
  penitent: Object.freeze({ path: 'M8 3.2L8.65 3.85L8 4.5L7.35 3.85ZM7.45 4.5H8.55V6.3H7.45ZM5.9 6.3H10.1V7.3H5.9ZM7.25 7.3H8.75L8 14Z', rgba: PENITENT_SKY }),
  aegis: Object.freeze({ path: 'M4.4 12.9Q2.2 13.2 0.3 14.6Q2.8 14.3 5 14.3Q4 15 3 15.8Q5.4 15.3 6.6 14.5L8 15.95L9.4 14.5Q10.6 15.3 13 15.8Q12 15 11 14.3Q13.2 14.3 15.7 14.6Q13.8 13.2 11.6 12.9Q8 14 4.4 12.9Z', rgba: OBLIVION_ABYSS }),
  wikimaid: Object.freeze([
    Object.freeze({ path: 'M5.4 1.9Q4.6 4 5.5 6Q6.6 4 6 1.9Q5.7 1.5 5.4 1.9ZM10.6 1.9Q11.4 4 10.5 6Q9.4 4 10 1.9Q10.3 1.5 10.6 1.9Z', rgba: WARREN_BLUSH }),
    Object.freeze({ path: 'M4.3 8.6L4.6 7.4Q5 6.4 5.9 6.9Q6.5 6 7.3 6.5Q8 5.7 8.7 6.5Q9.5 6 10.1 6.9Q11 6.4 11.4 7.4L11.7 8.6Q8 7.4 4.3 8.6Z', rgba: WARREN_FRILL }),
    Object.freeze({ path: 'M4.3 8.6Q8 7.4 11.7 8.6L11.8 9.4Q8 8.2 4.2 9.4ZM6.1 10.1Q6.75 10.1 6.75 10.8Q6.75 11.5 6.1 11.5Q5.45 11.5 5.45 10.8Q5.45 10.1 6.1 10.1ZM9.9 10.1Q10.55 10.1 10.55 10.8Q10.55 11.5 9.9 11.5Q9.25 11.5 9.25 10.8Q9.25 10.1 9.9 10.1ZM7.4 12.4L8.6 12.4L8 13.1Z', rgba: WARREN_PLUM }),
  ]),
  nirnrootsage: Object.freeze([
    Object.freeze({ path: 'M7 14.1Q3.9 12.7 1.4 11.6Q3.9 13.1 7 14.5ZM7.4 9.75Q4.9 8.6 2.9 7.6Q4.9 9 7.4 10.1ZM9 8.55Q11.2 6.8 13.2 5.45Q11.4 7.2 9 8.95ZM9 13.9Q12.2 12.2 14.8 10.85Q12.4 12.7 9 14.3Z', rgba: NIRN_DEEP }),
    Object.freeze({ path: 'M8.3 1.35Q9.4 1.35 9.4 2.8Q9.4 4.25 8.3 4.25Q7.2 4.25 7.2 2.8Q7.2 1.35 8.3 1.35Z', rgba: NIRN_HAZE }),
  ]),
});
export const glyphDetails = (detail) => (Array.isArray(detail) ? detail : detail?.path ? [detail] : []);

export const GLYPH_MARK = Object.freeze({
  sprout: '+',
  dev: '*',
  mod: '#',
  dm: '&',
  disciple: '~',
  apostle: '^',
  hierophant: '!',
  shadowfang: '>',
  penitent: '|',
  herald: '<',
  tower: '=',
  crownDF: 'D',
  crownWR: 'W',
  crownSN: 'S',
  laurel: '@',
  bannerbearer: Object.freeze([0.95, 0.45, 0.35, 1]),     // BUNNYFALL: the garrison's banner, crimson turning to gold (#f27359)
  aegis: 'O',
  primarch: 't',
  crystalfist: '\\',
  wikimaid: 'V',
  nirnrootsage: 'Y',
});

export const FONT_GLYPH_MIN = 33;
export const FONT_GLYPH_MAX = 126;

export const GLYPH_PATH = Object.freeze({
  sprout: 'M8 15V7M8 9C8 9 5 9 3.5 7.5S2 3 2 3s3 0 4.5 1.5S8 9 8 9zM8 8c0 0 3 0 4.5-1.5S14 2 14 2s-3 0-4.5 1.5S8 8 8 8z',
  dev: 'M5.5 4L1.5 8l4 4M10.5 4l4 4-4 4',
  mod: 'M8 1.5L2.5 3.5v4c0 3.5 2.4 6 5.5 7 3.1-1 5.5-3.5 5.5-7v-4z',
  dm: 'M8 1.5l5.6 3.25v6.5L8 14.5l-5.6-3.25v-6.5zM8 4.5L4.5 10.5h7zM8 1.5v3M2.4 11.25l2.1-.75M13.6 11.25l-2.1-.75',
  disciple: 'M8 1.5c1.6 2.6 3.5 4.1 3.5 6.8a3.5 3.5 0 0 1-7 0C4.5 5.6 6.4 4.1 8 1.5zM8 9.2c.7.9 1.2 1.6 1.2 2.4a1.2 1.2 0 0 1-2.4 0c0-.8.5-1.5 1.2-2.4z',
  apostle: 'M8 4.5C6.5 3.5 4.5 3 1.5 3v9.5c3 0 5 .5 6.5 1.5 1.5-1 3.5-1.5 6.5-1.5V3c-3 0-5 .5-6.5 1.5zM8 4.5V14',
  hierophant: 'M2 13h12M2.5 13L1.8 5l3.6 3L8 2.5 10.6 8l3.6-3-.7 8',
  shadowfang: 'M15.9 6.3Q15.8 5.5 15 5.3L11.4 4.1L9.9 3.3L8.7 0.3L6.9 3.2Q4.9 2.1 2.5 2.4Q4.2 3.2 5 4.5Q2.8 4.8 1 6.3Q3.2 6.6 4.3 7.6Q2.3 8.7 1.1 10.5Q3.2 10 4.8 10.2Q3.6 11.7 3.2 13.8Q5.2 12.2 6.8 11.9Q6.3 13.4 6.5 15.3Q7.8 13.2 9.2 12.7Q9.6 14 10.4 15.2Q10.5 12.9 11.6 12L12.9 11.3L15.1 10.7L14 10.4L13.8 9.4L13.3 10.3L9.8 8.8L11.7 8.3L12.1 9.5L12.6 8.1L14.4 7.6L14.8 8.7L15.2 7.4L15.9 7Z',
  penitent: 'M8 .8L13 8.2L8 15.2L3 8.2Z',
  herald: 'M1.2 3.6V6.4M1.2 5H8.6M8.6 5L14.8 1.8V8.2ZM3 5V13.6L5.2 11.6L7.4 13.6V5',
  tower: 'M3.5 15V6.5H2.5V2.5h2.2v1.8h1.6V2.5h3.4v1.8h1.6V2.5h2.2v4h-1V15h-3.2v-3.2a1.3 1.3 0 0 0-2.6 0V15z',
  crownDF: 'M1.5 12.5h13V14h-13zM1.5 11.5L1 4.5l3.2 3L5.6 2.8 8 6.6l2.4-3.8 1.4 4.7 3.2-3-.5 7z',
  crownWR: 'M1.5 12.5h13V14h-13zM1.5 11.5L1 4.5l3.2 3L5.6 2.8 8 6.6l2.4-3.8 1.4 4.7 3.2-3-.5 7z',
  crownSN: 'M1.5 12.5h13V14h-13zM1.5 11.5L1 4.5l3.2 3L5.6 2.8 8 6.6l2.4-3.8 1.4 4.7 3.2-3-.5 7z',
  laurel: 'M8 14.5C4.5 13 2.5 10 3 5M8 14.5C11.5 13 13.5 10 13 5M3.2 7L1.6 6M3.6 9.6L1.8 9.4M5 12L3.4 12.6M12.8 7L14.4 6M12.4 9.6L14.2 9.4M11 12L12.6 12.6M3 5L2.4 3.2M13 5L13.6 3.2',
  aegis: 'M8 0.9V10.9M3 7.2V12.8M13 7.2V12.8M3 10.2A5 2.6 0 1 0 13 10.2A5 2.6 0 1 0 3 10.2',
  primarch: 'M7.2 0.4H8.8V15.6H7.2ZM6 1.4H10V2.9H6ZM2.9 3.8H13.1V5.4H2.9ZM6 9.6L10 12.9V14.5L6 11.2Z',
  crystalfist: 'M0.77 6.99L0.77 6.26L1.32 5.71L2.05 5.71L10.11 13.77L10.11 14.5L9.56 15.05L8.82 15.05ZM0.77 2.23L0.77 1.5L1.32 0.95L2.05 0.95L14.5 13.4L14.5 14.13L13.95 14.68L13.22 14.68ZM5.89 2.6L5.89 1.87L6.44 1.32L7.18 1.32L15.23 9.37L15.23 10.11L14.68 10.66L13.95 10.66Z',
  wikimaid: 'M3.6 8.6Q4.3 7 5 6.5Q3.6 3 4.6 0.7Q5.3 0.1 6 0.8Q7.3 3.4 7.1 6.2Q8 6 8.9 6.2Q8.7 3.4 10 0.8Q10.7 0.1 11.4 0.7Q12.4 3 11 6.5Q11.7 7 12.4 8.6Q13.4 10.6 12.6 12.8Q11 15.2 8 15.2Q5 15.2 3.4 12.8Q2.6 10.6 3.6 8.6Z',
  nirnrootsage: 'M7.3 15.6Q3.2 15.6 0.6 11.4Q4 10.6 7.4 13L7.5 10.8Q4.6 10.9 2.4 7.4Q5 7.2 7.6 9L7.7 5.6Q5.7 4.9 6.1 2.8Q6.6 0.5 8.3 0.4Q10 0.5 10.5 2.8Q10.9 4.9 8.9 5.6L8.9 7.9Q11.2 5.6 13.8 5.2Q12 8.8 8.9 9.6L8.9 12.6Q12.2 10 15.4 10.6Q13.2 15.4 8.7 15.6Z',
});

export const GLYPH_STROKE = Object.freeze({ sprout: true, dev: true, mod: true, dm: true, disciple: true, apostle: true, hierophant: true, shadowfang: false, penitent: true, herald: true, tower: false, crownDF: false, crownWR: false, crownSN: false, laurel: true, aegis: true, primarch: false, crystalfist: false, wikimaid: false, nirnrootsage: false });

/** @param {any} peer */
export function titleBadge(peer) {
  const key = peer?.title;
  if (typeof key !== 'string' || !TITLES.includes(key)) return null;
  const text = (SEAT_TITLES.includes(key) ? seatTitleText(key, peer?.ts, _seatPlace) : CHAPTER_TITLES.includes(key) ? chapterTitleText(key, peer?.ts) : null) ?? TITLE_TEXT[key];
  if (!text) return null;
  return { key, text, rgba: TITLE_RGBA[key] ?? null, gradient: TITLE_GRADIENT[key] ?? null, edge: TITLE_EDGE[key] ?? null };
}

export function gradientAt(stops, t) {
  if (!Array.isArray(stops) || !stops.length) return null;
  if (stops.length === 1) return stops[0];
  const f = Math.max(0, Math.min(1, Number(t) || 0)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  const k = f - i, a = stops[i], b = stops[i + 1];
  return [0, 1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * k);
}

export const cssGradient = (stops) => `linear-gradient(90deg, ${stops.map(cssRgba).join(', ')})`;

export const TITLE_PAINT_KEYS = Object.freeze(['color', 'backgroundImage', 'webkitBackgroundClip', 'backgroundClip', 'webkitTextFillColor', 'webkitTextStroke', 'fontWeight', 'textShadow', 'filter']);
export function titlePaint(badge) {
  const out = Object.fromEntries(TITLE_PAINT_KEYS.map((k) => [k, '']));
  if (!badge) return out;
  out.color = cssRgba(badge.rgba) ?? '';
  if (Array.isArray(badge.gradient) && badge.gradient.length > 1) {
    const edge = cssRgba(badge.edge ?? badge.rgba) ?? '';
    out.backgroundImage = cssGradient(badge.gradient);
    out.webkitBackgroundClip = 'text';
    out.backgroundClip = 'text';
    out.webkitTextFillColor = 'transparent';
    out.fontWeight = '500';
    out.textShadow = 'none';
    out.filter = `drop-shadow(1px 0 0 ${edge}) drop-shadow(0 1px 0 ${edge}) drop-shadow(0 1px 0 #000)`;
  }
  return out;
}
export function paintTitle(node, badge) {
  const p = titlePaint(badge);
  for (const k of TITLE_PAINT_KEYS) node.style[k] = p[k];
  return node;
}

/** @param {any} peer */
export function glyphBadges(peer) {
  const on = Array.isArray(peer?.glyphs) ? peer.glyphs : [];
  const out = [];
  for (const key of GLYPHS) {
    if (!on.includes(key)) continue;
    out.push({
      key, mark: GLYPH_MARK[key] ?? '', rgba: GLYPH_RGBA[key] ?? null, path: GLYPH_PATH[key] ?? '',
      gradient: GLYPH_GRADIENT[key] ?? null, detail: GLYPH_DETAIL[key] ?? null,
    });
  }
  return out;
}

export const badgeClass = (kind, key) => `${kind}-${key}`;
export const AURA_PAINT = Object.freeze({ dagonfire: 'gatebreaker', oblivionward: 'aegis', radiance: 'primarch', shadowcloak: 'shadowfang', seraphwings: 'founder', resonance: 'crystalfist', turninghour: 'hourbreaker', firsthour: 'hoursfirst', maelstrom: 'coilbreaker', islandhero: 'lonebeacon', beaconlight: 'kynbane', burningstair: 'wellheadwalker', firstlight: 'spirefirst', lilacwarren: 'wikimaid', witchfire: 'witchwarden', sagesmoke: 'nirnrootsage', nyxveil: 'heartwarden', sentinelbanner: 'bannerbearer', orreryturning: 'starbreaker' });
const CSS_NAME = { backgroundImage: 'background-image', webkitBackgroundClip: '-webkit-background-clip', backgroundClip: 'background-clip', webkitTextFillColor: '-webkit-text-fill-color', webkitTextStroke: '-webkit-text-stroke', fontWeight: 'font-weight', textShadow: 'text-shadow', filter: 'filter' };
const wordCss = (t) => {
  const p = titlePaint(titleBadge({ title: t }));
  return Object.entries(CSS_NAME).filter(([k]) => p[k]).map(([k, css]) => `${css}: ${p[k]};`).join(' ');
};
export const badgeCss = () => [
  ...TITLES.map((t) => `.card button.acttitle.${badgeClass('tl', t)} { color: ${cssRgba(TITLE_RGBA[t])}; }`),
  ...TITLES.filter((t) => TITLE_GRADIENT[t]).map((t) => `.card button.acttitle.${badgeClass('tl', t)} .acttitleword { ${wordCss(t)} }`),
  ...GLYPHS.map((g) => `.card .acctglyph.${badgeClass('gl', g)} .acctglyphart { color: ${cssRgba(GLYPH_RGBA[g])}; }`),
  ...TITLES.map((t) => `.card .acctworntitle.${badgeClass('tl', t)} { color: ${cssRgba(TITLE_RGBA[t])}; }`),
  ...TITLES.filter((t) => TITLE_GRADIENT[t]).map((t) => `.card .acctworntitle.${badgeClass('tl', t)} .acctwornword { ${wordCss(t)} }`),
  ...Object.keys(AURA_TEXT).map((a) => `.card button.acttitle.actaura.aura-${a} { color: ${cssRgba(TITLE_RGBA[AURA_PAINT[a]])}; }\n.card button.acttitle.actaura.aura-${a} .actauraword { ${wordCss(AURA_PAINT[a])} }`),
].join('\n');

export const glyphMarks = (peer) => glyphBadges(peer).map((g) => g.mark).join('');

/**
 * @param {any} doc
 * @param {{ key: string, rgba: any, path: string }} g
 * @param {string} cls
 * @param {number} [strokeWidth]
 */
export function glyphSvgNode(doc, g, cls, strokeWidth = 1.8) {
  const svg = glyphArtNode(doc, g, cls, strokeWidth);
  if (svg && g.rgba) svg.style.color = cssRgba(g.rgba) ?? '';
  return svg;
}

let gradientSerial = 0;

/**
 * @param {any} doc
 * @param {{ key: string, path: string, gradient?: any, detail?: any }} g
 * @param {string} cls
 * @param {number} [strokeWidth]
 */
export function glyphArtNode(doc, g, cls, strokeWidth = 1.8) {
  const svg = doc?.createElementNS?.('http://www.w3.org/2000/svg', 'svg');
  if (!svg) return null;
  const NS = 'http://www.w3.org/2000/svg';
  svg.setAttribute('class', cls);
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(NS, 'path');
  path.setAttribute('d', g.path);
  const stops = Array.isArray(g.gradient) && g.gradient.length > 1 ? g.gradient : null;
  if (stops) {
    const id = `dfglyph-grad-${++gradientSerial}`;
    svg.setAttribute('overflow', 'visible');
    path.setAttribute('fill', `url(#${id})`);
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', String(GLYPH_EDGE_W));
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    const defs = doc.createElementNS(NS, 'defs');
    const grad = doc.createElementNS(NS, 'linearGradient');
    grad.setAttribute('id', id);
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0'); grad.setAttribute('x2', '16'); grad.setAttribute('y2', '0');
    stops.forEach((rgba, i) => {
      const stop = doc.createElementNS(NS, 'stop');
      stop.setAttribute('offset', String(i / (stops.length - 1)));
      stop.setAttribute('stop-color', cssRgba(rgba) ?? '');
      grad.append(stop);
    });
    defs.append(grad);
    svg.append(defs);
  } else {
    if (GLYPH_STROKE[g.key]) {
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', String(strokeWidth));
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
    } else path.setAttribute('fill', 'currentColor');
    svg.append(path);
  }
  for (const det of glyphDetails(g.detail)) {
    const d = doc.createElementNS(NS, 'path');
    d.setAttribute('d', det.path);
    d.setAttribute('fill', cssRgba(det.rgba) ?? 'currentColor');
    svg.append(d);
  }
  return svg;
}
