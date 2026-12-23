// @ts-check
// The renderer caches each texture by archive and record, so two owners of one archive number share every picture.
// Register every archive number past TEXTURE.511, and every string key, here before using it.

export const PSEUDO_ARCHIVE_FLOOR = 511;

export const EG_BAND_ARCHIVES = Object.freeze([38241, 38251, 38261, 38271]);
export const EG_BAND_BLOCK = 9;
export const EG_ARCH_ARCHIVES = Object.freeze({ from: 38281, to: 38289 });
export const EG_ARCH_BLOCK = Object.freeze({ arch: EG_ARCH_ARCHIVES.from, key: EG_ARCH_ARCHIVES.from + 1, beacon: EG_ARCH_ARCHIVES.from + 2 });

/**
 * @typedef {{ from: number, to: number, owner: string, name: string, kind: 'port'|'mod'|'data'|'synthetic', what: string }} PseudoArchiveRange
 * @typedef {{ key: string, owner: string, name: string, what: string }} PseudoArchiveKey
 */
const N = (from, owner, name, kind, what, to = from) => Object.freeze({ from, to, owner, name, kind, what });
const K = (key, owner, name, what) => Object.freeze({ key, owner, name, what });

/** @type {ReadonlyArray<PseudoArchiveRange>} */
export const PSEUDO_ARCHIVES = Object.freeze([
  N(10035, 'world/townStandIns.js', 'TOWN_GARDEN_ARCHIVE', 'data', "the temples' gardens Daggerfall's blocks name"),
  N(38001, 'combat/blood/bloodArt.js', 'BLOOD_ATLAS_ARCHIVE', 'port', 'the blood atlas'),
  N(38101, 'world/gate/gateModel.js', 'GATE_ARCHIVE', 'port', "Dagon's Breach's gate stone"),
  N(38111, 'world/gate/gateArena.js', 'COURT_ARCHIVE', 'port', 'the Burning Court'),
  N(38121, 'scenes/spoilsPool.js', 'SPOILS_ICON_ARCHIVE', 'port', "the gate's spoils' pictures"),
  N(38131, 'world/ships/galleonArt.js', 'GALLEON_ARCHIVE', 'port', 'the galleon'),
  N(38141, 'world/ships/carrackArt.js', 'CARRACK_ARCHIVE', 'port', 'the carrack'),
  N(38151, 'world/superDungeon/sdRealm.js', 'SD_REALM_ARCHIVE', 'port', 'the Shattered Hour'),
  N(38155, 'world/superDungeon/sdRemnantArt.js', 'SD_REMNANT_ARCHIVE', 'port', 'the Brass Remnant'),
  N(38161, 'scenes/physicalItemsLayer.js', 'PI_ICON_ARCHIVE', 'port', "the physical items' pictures"),
  N(38171, 'world/ships/largeBoatArt.js', 'LARGE_BOAT_ARCHIVE', 'port', 'the large boat (moved from 38151 - AUDIT SD IV R6)'),
  N(38181, 'world/wagonArt.js', 'WAGON_ARCHIVE', 'port', 'the wagons'),
  N(38191, 'systems/naval/shipLivery.js', 'LIVERY_ARCHIVE', 'port', "a ship's paint - her painted pictures, made at run time (SHIP-LIVERY)"),
  N(38192, 'scenes/cabinLook.js', 'CABIN_ARCHIVE', 'port', "a ship's cabin stained, made at run time (CABIN-LOOK)"),
  N(38193, 'scenes/comeSailAway/shipPlaque.js', 'PLAQUE_ARCHIVE', 'port', "a ship's name boards, painted at run time (SHIP-PLAQUE)"),
  N(38201, 'world/townStandIns.js', 'TOWN_BED_ARCHIVE', 'port', "the towns' beds"),
  N(38202, 'world/townPictures.js', 'TOWN_PICTURE_ARCHIVE', 'port', "the towns' pictures"),
  N(38211, 'world/lefayMonument.js', 'LEFAY_ARCHIVE', 'port', "Lefay's monument"),
  N(38221, 'world/merchantYards/merchantYardArt.js', 'YARD_ARCHIVE', 'port', "the merchant yards"),
  N(38231, 'world/portArt.js', 'PORT_ARCHIVE', 'port', "the harbour - the shipyard and the lighthouse"),
  N(38232, 'systems/lampKeeper.js', 'LAMP_ARCHIVE', 'port', "Kludge Town's lamp - the classic 197_6 under the port's own key (LAMP-KEEPER II; 38241, the Galleries' - world/eliteGates/egBandArt.js - until the merge of main into the Spire)"),
  N(EG_BAND_ARCHIVES[0], 'world/eliteGates/pseudoArchives.js', 'EG_BAND_ARCHIVES', 'port', "the Spire's Broken Galleries", EG_BAND_ARCHIVES[0] + EG_BAND_BLOCK - 1),
  N(EG_BAND_ARCHIVES[1], 'world/eliteGates/pseudoArchives.js', 'EG_BAND_ARCHIVES', 'port', "the Spire's Soul Cairn", EG_BAND_ARCHIVES[1] + EG_BAND_BLOCK - 1),
  N(EG_BAND_ARCHIVES[2], 'world/eliteGates/pseudoArchives.js', 'EG_BAND_ARCHIVES', 'port', "the Spire's Shade Perilous", EG_BAND_ARCHIVES[2] + EG_BAND_BLOCK - 1),
  N(EG_BAND_ARCHIVES[3], 'world/eliteGates/pseudoArchives.js', 'EG_BAND_ARCHIVES', 'port', "the Spire's Havoc Wellhead", EG_BAND_ARCHIVES[3] + EG_BAND_BLOCK - 1),
  N(38291, 'world/festivalArt.js', 'FESTIVAL_ARCHIVE', 'port', "the Witches' Festival - the Soul Cake, the Hearth Offering and the towns' turnip lanterns, effigies and ward-staves (WITCH1; a block of nine)", 38299),
  N(EG_ARCH_ARCHIVES.from, 'world/eliteGates/pseudoArchives.js', 'EG_ARCH_ARCHIVES', 'port', "the Spire's arch (held), the Weir Key (38282, painted - world/eliteGates/egKeyArt.js) and the beacon (held)", EG_ARCH_ARCHIVES.to),
  N(38301, 'world/engineFall/craterArt.js', 'STAR_ARCHIVE', 'port', 'the fallen star - its crater, its stone and its thread (STAR4)'),
  N(38302, 'items/starglassArt.js', 'STARGLASS_ARCHIVE', 'port', 'Starglass, the glass a held star leaves (STAR7)'),
  N(38311, 'world/ketch/ketchArt.js', 'KT_ARCHIVE', 'port', 'the Sky-Ketch Mzunthar - its decks, hull, brass, the land below and its puffs (KETCH)'),
  N(38321, 'systems/lockpick/lockpickArt.js', 'LOCKPICK_ARCHIVE', 'port', 'the Lockpick - a hook pick over a tension wrench (LOCKPICK)'),
  N(38331, 'systems/currencyArt.js', 'CURRENCY_ARCHIVE', 'port', "the currencies' pictures - the Dusk Token's card at record 0"),
  N(38341, 'world/mine/mineArt.js', 'MINE_ART_ARCHIVE', 'port', "the mines' own models' textures - the owner's entrance and ores, baked by tools/mineArtBake.mjs (BUNNYFALL caverns)"),
  N(38351, 'render/bazaarBetwixtArt.js', 'BAZAAR_NPC_ARCHIVE', 'port', "The Bazaar Betwixt's Psijic Order vestments"),
  N(38352, 'render/bazaarBetwixtArt.js', 'BAZAAR_ROOM_ARCHIVE', 'port', "The Bazaar Betwixt's sanctum and pocket-plane art"),
  N(38361, 'render/magicTavernLook.js', 'MAGIC_OUTSIDE_ARCHIVE', 'port', "the blue taverns' outside walls and portal door, generated at runtime"),
  N(38362, 'render/magicTavernLook.js', 'MAGIC_STARS_ARCHIVE', 'port', "the Nowhere Tavern's star glass and night-blue cloth, generated at runtime"),
  N(38371, 'items/moonSugarArt.js', 'MOON_SUGAR_ARCHIVE', 'port', "Moon Sugar's picture, a paper twist of crystals (street crimes)"),
  N(38411, 'professions/rainArtLaw.js', 'RAIN_ART_ARCHIVE', 'port', "the Rain Bucket: its fill levels, the full bucket's rain loop and its item picture"),
  N(38400, 'world/capitalShapes.js', 'CAPITAL_ARCHIVE', 'port', "the capitals past the Bay - their stone, roofs, domes and statues, painted at run time (TESA10, TESA-LORE)"),
  N(38421, 'systems/druid/druidArt.js', 'DRUID_ART_ARCHIVE', 'port', "the druid kit's own pictures: grove stones, the mushroom ring, the Commune flower, the Spore Bloom puff and the Grove Keeper"),
  N(38990, 'tools/abyssLab.js', 'LAB_ARCHIVE', 'port', "the abyss lab's walls and floor"),
  N(56790, 'world/townStandIns.js', 'TOWN_CLUTTER_ARCHIVE', 'data', "the towns' clutter Daggerfall's blocks name"),
  N(99184, 'world/royalDecorArt.js', 'ROYAL_DECOR_ARCHIVE', 'port', "the Royal Caravan's royal pieces: desk, bookcase, telescope, tapestry, chaise and the zone B lantern"),
  N(99185, 'world/homeDecorArt.js', 'HOME_DECOR_ARCHIVE', 'port', 'the home pieces: hearth, armchair, round table, rugs, wall shelf, candelabra, canopy bed, fern, lectern, wardrobe, banner, footstool'),
  N(99187, 'trade/counter/counterFlexArt.js', 'COUNTER_FLEX_ARCHIVE', 'port', "the Merchants' League pieces: coin piles, scales, strongbox, tapestry, charter frame, gilded counter and the shop sign"),
  N(99188, 'trade/counter/counterStallArt.js', 'COUNTER_STALL_ARCHIVE', 'port', "the market stall (Merchant's Counter, Phase C): its boards, awning, skirt and goods, and the placement ghost's green and red"),
  N(99189, 'world/city/cityArt.js', 'CITY_ART_ARCHIVE', 'port', "Grand Cities' towers and street pieces: limestone, slate, lead, copper, timber, plaster, gilt, belfry, lancet and clock"),
  N(99190, 'world/city/propArt.js', 'PROP_ART_ARCHIVE', 'port', "Grand Cities' street pieces: boards, crates, barrels, sackcloth, iron, awning canvas, a stall's goods, flowers, lantern glass, rune crystal, the trade signs, fired clay, the yards' wattle, fieldstone, logs, bark, crops, water, linen and leaves, the kerbs, and the squares' ashlar, bronze, bunting, banners, roof tiles and plaster"),
  N(99194, 'world/propsKitDecor.js', 'PROPS_KIT_ARCHIVE', 'port', "the Fantasy Props kit's home pieces: four trim sheets and their tinted copies, baked by tools/propsDecorBake.mjs"),
  N(99186, 'world/homeDecorMoreArt.js', 'MORE_DECOR_ARCHIVE', 'port', 'the second home batch: bookshelf, dresser, wine rack, bench, tables, lights, hanging, mirror, arms, chest, plants, bath, shrine, globe, gown, sacks, bearskin, screen'),
  N(112358, 'systems/handheldTorches.js', 'DROPPED_ARCHIVE', 'mod', 'Handheld Torches: a dropped torch'),
  N(112359, 'systems/handheldTorches.js', 'SPRITE_ARCHIVE', 'mod', 'Handheld Torches: the held torch'),
  N(112360, 'combat/shieldWidget.js', 'SHIELD_ARCHIVE_FIRST', 'mod', 'the shields: buckler, round, kite, tower', 112363),
  N(112364, 'player/eyeOfTheBeholder/eotbBillboard.js', 'ARCHIVE_FOOT', 'mod', 'Eye Of The Beholder: on foot, sixteen bodies', 112379),
  N(112380, 'player/eyeOfTheBeholder/eotbBillboard.js', 'ARCHIVE_LYCAN', 'mod', 'Eye Of The Beholder: the werewolf and the wereboar', 112381),
  N(112382, 'player/eyeOfTheBeholder/eotbBillboard.js', 'ARCHIVE_HORSE', 'mod', 'Eye Of The Beholder: mounted, five', 112386),
  N(112395, 'systems/comeSailAway/comeSailAwayWaves.js', 'WAVE_ARCHIVE', 'mod', "Come Sail Away's waves"),
  N(112396, 'systems/dungeonTraps/trapArt.js', 'TRAP_ARCHIVE', 'mod', "Dungeon Traps: the plates, spikes, blades, jaws, vents, glyphs and rocks, painted at run time"),
  N(112420, 'mods/dungeonSystems/dsArt.js', 'DS_ARCHIVE', 'mod', "Dungeon Systems: its stone, oak, iron, glass and lamps, the plaques' lettering and the mod's banners, a record per picture handed out at run time"),
  N(600000, 'poi/poiRuntime.js', 'POI_TEXTURE_ARCHIVE', 'port', "the POIs' textures, a record each look - poi/poiRuntime.js createTextureBook (POI-1, the merge of main)"),
  N(900000, 'net/remotePlayers.js', 'PEER_ARCHIVE', 'synthetic', "the peers' dolls"),
]);

/** @type {ReadonlyArray<PseudoArchiveKey>} */
export const PSEUDO_ARCHIVE_KEYS = Object.freeze([
  K('cards', 'render/cardTableDraw.js', 'CARD_ARCHIVE', "the tavern's cards"),
  K('cardtable', 'world/card/cardTableProp.js', 'CARD_TABLE_ARCHIVE', "the card table's cloth"),
  K('fxportal', 'scenes/portalFx.js', 'PORTAL_ARCHIVE', "the Portal Stone's vortex"),
  K('hcc', 'scenes/horseCartPool.js', 'HORSE_ARCHIVE', "Horses, Carts and Coaches"),
  K('htwaist-lantern', 'player/eyeOfTheBeholder/eotbLantern.js', 'LANTERN_ART_KEY', 'the waist lantern'),
  K('iliac-cards', 'render/iliacTableDraw.js', 'ILIAC_ARCHIVE', "Iliac Hand's cards"),
  K('kings-gambit', 'render/gambitTableDraw.js', 'GAMBIT_ARCHIVE', "The King's Gambit's board and pieces - render/gambitTableDraw.js (the merge of main)"),
  K('model-icon', 'ui/item/itemScroller.js', 'MODEL_ICON_ARCHIVE', "a model's icon in the item lists"),
  K('mw-stand', 'scenes/decor/decorRoom.js', 'MW_STAND_ARCHIVE', "a placed Morrowind stand's picture"),
]);

export function pseudoArchiveCollisions(list = PSEUDO_ARCHIVES) {
  const out = [];
  const sorted = [...list].sort((a, b) => a.from - b.from);
  for (let i = 1; i < sorted.length; i++) {
    for (let j = 0; j < i; j++) if (sorted[i].from <= sorted[j].to && sorted[j].from <= sorted[i].to) out.push([`${sorted[j].name}:${sorted[j].from}`, `${sorted[i].name}:${sorted[i].from}`]);
  }
  return out;
}

export function pseudoArchiveOwner(n) {
  if (typeof n === 'string') return PSEUDO_ARCHIVE_KEYS.find((e) => e.key === n) ?? null;
  return PSEUDO_ARCHIVES.find((e) => n >= e.from && n <= e.to) ?? null;
}

export function pseudoArchiveFree(from, size = 1) {
  let at = Math.max(from, PSEUDO_ARCHIVE_FLOOR + 1);
  for (;;) {
    const hit = PSEUDO_ARCHIVES.find((e) => at <= e.to && e.from <= at + size - 1);
    if (!hit) return at;
    at = hit.to + 1;
  }
}
