// @ts-check
import { t, intlLocale } from '../textManager.js';
import { TITLES, AURAS, ICONS, GLYPHS } from '../../net/identityToken.js';
import { SOCIETY_WARES } from '../../net/mine/societyLaw.js';
import { TITLE_TEXT, AURA_TEXT } from '../playerBadge.js';
import { ICON_TEXT } from '../profileIcons.js';
import { GLYPH_LABEL } from '../enhancedAccount.js';
import { insigniaById } from '../../net/insignia.js';
import { SENTINEL_DONOR_PIECES } from '../../net/sentinelLaw.js';   // BUNNYFALL: the Sentinel event's donor honours
import { wareById, festivalAt, HEARTHKEEPER_GIVEN, SOULCAKE_TAKEN } from '../../net/festivalLaw.js';
import { QL_LINES } from '../../systems/questlines/qlLines.js';
import { QL_SERVICE_LINES } from '../../net/questlineClaims.js';
import { ARENA_CHAMPION_MIN_BOUTS, ARENA_CHAMPION_MIN_FOES } from '../../net/arenaLaw.js';
import { HUNT_TITLES, MASTERY_TITLES, SEA_TITLES } from '../../net/huntLaw.js';
import { professionName } from '../../net/professionLaw.js';

export const WARDROBE_KINDS = Object.freeze(['title', 'aura', 'icon', 'glyph']);
const HELD_LIST = Object.freeze({ title: 'titles', aura: 'auras', icon: 'icons', glyph: 'glyphs' });
const VOCABULARY = Object.freeze({ title: TITLES, aura: AURAS, icon: ICONS, glyph: GLYPHS });

export const wordPair = (/** @type {string} */ id, /** @type {() => string} */ words) => /** @type {readonly [string, () => string]} */ (Object.freeze([id, words]));
export const WARDROBE_SOURCES = Object.freeze([
  wordPair('spire', () => t('coll.src.spire', 'The Elite Breach')),
  wordPair('abyss', () => t('coll.src.abyss', 'The Abyss Dungeons')),
  wordPair('serpent', () => t('coll.src.serpent', 'The Sea Serpent')),
  wordPair('broker', () => t('coll.src.broker', 'The Sigil Broker')),
  wordPair('questlines', () => t('coll.src.questlines', 'Questlines')),
  wordPair('hunt', () => t('coll.src.hunt', 'The Hunt')),
  wordPair('mastery', () => t('coll.src.mastery', 'Marks of Mastery')),
  wordPair('festival', () => t('coll.src.festival', 'The Witches’ Festival')),
  wordPair('society', () => t('coll.src.society', 'The Cartographers’ Society')),
  wordPair('seats', () => t('coll.src.seats', 'The Seats')),
  wordPair('chapters', () => t('coll.src.chapters', 'The Guild Chapters')),
  wordPair('ranked', () => t('coll.src.ranked', 'The Arena and the Card Tables')),
  wordPair('legend', () => t('coll.src.legend', 'The Legend of the Bay')),
  wordPair('world', () => t('coll.src.world', 'Around the Bay')),
  wordPair('account', () => t('coll.src.account', 'Your Account')),
  wordPair('patrons', () => t('coll.src.patrons', 'Patrons')),
  wordPair('staff', () => t('coll.src.staff', 'Game Staff')),
  wordPair('bestowed', () => t('coll.src.bestowed', 'Bestowed by Name')),
]);
const SOURCE_IDS = WARDROBE_SOURCES.map(([id]) => id);
export const sourceName = (/** @type {string} */ id) => WARDROBE_SOURCES.find(([s]) => s === id)?.[1]() ?? id;

export const WARDROBE_AVAIL = Object.freeze(['open', 'chance', 'ranked', 'seasonal', 'offseason', 'patron', 'dormant', 'auto', 'staff', 'bestowed', 'closed', 'retired']);
export const AVAIL_NOW = Object.freeze(['open', 'chance', 'ranked', 'seasonal', 'patron']);
export const AVAIL_TAG = Object.freeze({
  open: () => t('coll.avail.open', 'Obtainable'),
  chance: () => t('coll.avail.chance', 'By chance'),
  ranked: () => t('coll.avail.ranked', 'Ranked'),
  seasonal: () => t('coll.avail.seasonal', 'Seasonal'),
  offseason: () => t('coll.avail.offseason', 'Out of season'),
  patron: () => t('coll.avail.patron', 'Patron reward'),
  dormant: () => t('coll.avail.dormant', 'Not yet available'),
  auto: () => t('coll.avail.auto', 'Automatic'),
  staff: () => t('coll.avail.staff', 'Staff only'),
  bestowed: () => t('coll.avail.bestowed', 'Bestowed'),
  closed: () => t('coll.avail.closed', 'Closed'),
  retired: () => t('coll.avail.retired', 'No longer obtainable'),
});
export const AVAIL_LINE = Object.freeze({
  open: () => t('coll.availLine.open', 'You can earn it now.'),
  chance: () => t('coll.availLine.chance', 'You can earn it now, by chance. It may take a lot of tries.'),
  ranked: () => t('coll.availLine.ranked', 'Held only while you stay on top.'),
  seasonal: (/** @type {string} */ date) => t('coll.availLine.seasonal', 'Available only during the Witches\' Festival, which runs until {date}.', { date }),
  offseason: () => t('coll.availLine.offseason', 'Available only during the Witches\' Festival, which is not currently active.'),
  patron: () => t('coll.availLine.patron', 'Yours while your pledge remains active.'),
  dormant: () => t('coll.availLine.dormant', 'Not open to players yet.'),
  auto: () => t('coll.availLine.auto', 'Every new account gets this automatically. It can’t be earned later.'),
  staff: () => t('coll.availLine.staff', 'Reserved for game staff.'),
  bestowed: () => t('coll.availLine.bestowed', 'It cannot be earned.'),
  closed: () => t('coll.availLine.closed', 'Closed to new players. Only players from before the cutoff can still claim it on their account.'),
  retired: () => t('coll.availLine.retired', 'It can no longer be obtained. Those who hold it keep it.'),
});

export const REMNANT_ODDS = Object.freeze({ hourbreaker: 4, turninghour: 8 });
export const SERPENT_ODDS = Object.freeze({ coilbreaker: 20, maelstrom: 50 });
export const REDOUBT_OF = Object.freeze({ spirewalker: 2, beaconlighter: 5, kynbane: 10, unfallen: 10, battlemage: 15, wellheadwalker: 20, beaconlight: 10, burningstair: 20 });
export const SPIRE_CHAMPIONS_TOP = 10;
export const TABLE_CHAMPION_FLOOR = Object.freeze({ iliacchampion: Object.freeze({ games: 10, foes: 5 }), grandmaster: Object.freeze({ games: 10, foes: 5 }) });

const bestowed = () => t('coll.how.bestowed', 'Made for one player and granted to them by name.');
const patron = (/** @type {string} */ tier) => () => t('coll.how.patron', 'Support Embertales on Patreon at the {tier} tier, then link Patreon from your profile. It can also be granted by name.', { tier: TITLE_TEXT[/** @type {keyof typeof TITLE_TEXT} */ (tier)] });
const apostle = () => t('coll.how.apostle', 'A Patreon reward without an active pledge tier yet. For now, it is granted by name.');
const developer = () => t('coll.how.developer', 'The game’s developers.');
const dungeonMaster = () => t('coll.how.dungeonmaster', 'The game’s Dungeon Master, who may speak to chat in orange with /dm.');
const broker = (/** @type {string} */ id) => () => t('coll.how.broker', 'Buy it from the Sigil Broker for {price} Deadlands Embers. You earn Embers by closing Dagon\'s Breaches, killing Sea Serpents, and taking Elite Breach Redoubts.', { price: insigniaById(id)?.price ?? 0 });
const wyrd = (/** @type {string} */ id) => () => t('coll.how.wyrdSister', 'Buy it from a Wyrd Sister for {price} Soul Cakes during the Witches’ Festival.', { price: wareById(id)?.price ?? 0 });
const remnant = (/** @type {keyof typeof REMNANT_ODDS} */ k) => () => t('coll.how.remnant', 'A one in {n} chance each time you help break the Brass Remnant in an Abyss Dungeon.', { n: REMNANT_ODDS[k] });
const serpent = (/** @type {keyof typeof SERPENT_ODDS} */ k) => () => t('coll.how.serpent', 'A one in {n} chance each time a Sea Serpent you fought is slain. Your own fire must deal a real share of the damage from your ship.', { n: SERPENT_ODDS[k] });
const society = (/** @type {string} */ id) => () => t('coll.how.society', 'Buy it from the Cartographers’ Society for {price} Survey Seals, earned by completing its ore contracts.', { price: SOCIETY_WARES.find((w) => w.id === id)?.seals ?? 0 });
const redoubt = (/** @type {keyof typeof REDOUBT_OF} */ k) => () => t('coll.how.redoubt', 'Take Redoubt {n} or a deeper one in the Elite Breach (a Rehearsal does not count).', { n: REDOUBT_OF[k] });
const hoursFirst = () => t('coll.how.hoursfirst', 'Granted by name to the first company to break an Abyss Dungeon.');
const spireFirst = () => t('coll.how.spirefirst', 'Granted by name to the first company to take Redoubt 10.');
const arenaTop = () => t('coll.how.arenachampion', 'Hold first place on the Arena ranked leaderboard this season, with at least {bouts} rated bouts against {foes} different opponents.', { bouts: ARENA_CHAMPION_MIN_BOUTS, foes: ARENA_CHAMPION_MIN_FOES });
const crown = () => t('coll.how.crown', 'Belong to a company that holds this kingdom’s crown seat.');
const PER_CHARACTER = Object.freeze({ scope: 'character' });

const countOf = (/** @type {ReadonlyArray<ReadonlyArray<string | number>>} */ list, /** @type {string} */ id) => Number(list.find(([k]) => k === id)?.[1] ?? 0);
const hunt = (/** @type {string} */ id) => () => t('coll.how.hunt', 'Clear {n} bounties from town bounty boards. Progress is shared across all characters on your account.', { n: countOf(HUNT_TITLES, id) });
const sea = (/** @type {string} */ id) => () => t('coll.how.sea', 'Help slay {n} Sea Serpents. One serpent a day counts.', { n: countOf(SEA_TITLES, id) });
const master = (/** @type {string} */ prof) => () => t('coll.how.mastery', 'Reach Master in {profession} on any living character on your account.', { profession: professionName(prof) });

export const questlineOf = (/** @type {string} */ title) => {
  const id = Object.entries(QL_SERVICE_LINES).find(([, l]) => l.title === title)?.[0];
  return QL_LINES.find((l) => l.id === id) ?? null;
};
const questline = (/** @type {string} */ title) => () => {
  const l = questlineOf(title);
  if (!l) return '';
  const after = l.opens.after ? QL_LINES.find((x) => x.id === l.opens.after) : null;
  return after
    ? t('coll.how.questlineAfter', 'Finish the questline {line}, available after completing {after}. Offered by {giver}.', { line: l.title(), giver: l.giver(), after: after.title() })
    : t('coll.how.questline', 'Finish the questline {line}, available from level {level}. Offered by {giver}.', { line: l.title(), giver: l.giver(), level: l.opens.level ?? 1 });
};

/** @typedef {{ src: string, avail: string, how: () => string, look?: () => string, note?: () => string, with?: ReadonlyArray<string>, via?: string, scope?: string }} WardrobeEntry */
const E = (/** @type {string} */ src, /** @type {string} */ avail, /** @type {() => string} */ how, extra = {}) => Object.freeze({ src, avail, how, ...extra, ...(extra.with ? { with: Object.freeze([...extra.with]) } : {}) });

const MASTERS = Object.freeze(Object.fromEntries(Object.entries(MASTERY_TITLES).map(([prof, title]) => [title, E('mastery', 'open', master(prof))])));
/** @type {Readonly<Record<string, Readonly<Record<string, WardrobeEntry>>>>} */
export const WARDROBE = Object.freeze({
  title: Object.freeze({
    founder: E('account', 'closed', () => t('coll.how.founder', 'Awarded to accounts that played by noon UTC on 25 September 2026, or granted by name. A guest from before then earns it by registering, and so does an account that adds a character from before then.')),
    developer: E('staff', 'staff', developer, { with: ['aura:seraphwings', 'glyph:dev'] }),
    dungeonmaster: E('staff', 'staff', dungeonMaster, { with: ['glyph:dm'] }),
    disciple: E('patrons', 'patron', patron('disciple'), { with: ['glyph:disciple'] }),
    apostle: E('patrons', 'dormant', apostle, { with: ['glyph:apostle'] }),
    hierophant: E('patrons', 'patron', patron('hierophant'), { with: ['glyph:hierophant'] }),
    shadowfang: E('bestowed', 'bestowed', bestowed, { with: ['aura:shadowcloak', 'glyph:shadowfang'] }),
    penitent: E('bestowed', 'bestowed', bestowed, { with: ['glyph:penitent'] }),
    gatebreaker: E('broker', 'open', broker('title:gatebreaker')),
    cromwarksurvivor: E('broker', 'open', () => t('coll.how.cromwarksurvivor', 'Buy it from Nyx in the magical tavern for {price} Dusk Tokens. Dusk Tokens drop from the monsters of the Wrothgarian Mountains.', { price: insigniaById('title:cromwarksurvivor')?.price ?? 0 })),
    heartwarden: E('broker', 'open', () => t('coll.how.heartwarden', 'Stay in the Heart of the Cromwark reach for ten minutes without leaving, then buy it from Nyx for {price} Dusk Tokens.', { price: insigniaById('title:heartwarden')?.price ?? 0 })),
    herald: E('patrons', 'patron', patron('herald'), { with: ['glyph:herald'] }),
    warden: E('seats', 'open', () => t('coll.how.warden', 'Lead a company that holds a town’s palace seat. Your captain character wears it as “Warden of” the town.')),
    protector: E('seats', 'open', () => t('coll.how.protector', 'Lead a company that holds a kingdom’s crown seat. Your captain character wears it as “Protector of” the kingdom.')),
    crowned: E('seats', 'open', () => t('coll.how.crowned', 'Lead a company holding a crown seat at the end of Season 1 or later (Season 0 does not award crowns). Unlocked permanently with the Season number.')),
    keeper: E('seats', 'open', () => t('coll.how.keeper', 'Lead a company that holds a town seat for an entire Season, from Season 1 onward. Unlocked permanently as “Keeper of” that town.')),
    champion: E('seats', 'open', () => t('coll.how.champion', 'Win a kingdom\'s Royal Tourney, the week-long duel ladder held at its castle when the crown calls one. You earn it permanently as “Champion of” that kingdom.')),
    grandchampion: E('ranked', 'open', () => t('coll.how.grandchampion', 'Beat the champion of the Arena’s tenth and highest tier.')),
    arenachampion: E('ranked', 'ranked', arenaTop, { with: ['glyph:laurel'] }),
    aegis: E('bestowed', 'bestowed', bestowed, { with: ['aura:oblivionward', 'glyph:aegis'] }),
    primarch: E('bestowed', 'bestowed', bestowed, { with: ['aura:radiance', 'glyph:primarch'] }),
    crystalfist: E('bestowed', 'bestowed', bestowed, { with: ['aura:resonance', 'glyph:crystalfist'] }),
    hourbreaker: E('abyss', 'chance', remnant('hourbreaker')),
    hoursfirst: E('abyss', 'retired', hoursFirst, { with: ['aura:firsthour'] }),
    iliacchampion: E('ranked', 'ranked', () => t('coll.how.iliacchampion', 'Hold first place on the Iliac Hand ranked leaderboard this season, with at least {games} ranked games against {foes} different opponents.', TABLE_CHAMPION_FLOOR.iliacchampion)),
    chaptermaster: E('chapters', 'dormant', () => t('coll.how.chaptermaster', 'Hold the Master’s seat of a guild chapter.')),
    chapterofficer: E('chapters', 'dormant', () => t('coll.how.chapterofficer', 'Sit on a guild chapter’s council.')),
    formermaster: E('chapters', 'dormant', () => t('coll.how.formermaster', 'Lose a chapter’s Master seat. Held for the rest of that Season.')),
    highmaster: E('chapters', 'dormant', () => t('coll.how.highmaster', 'Replaces the Chapter Master title while your chapter is Ascendant.'), { via: 'chaptermaster' }),
    seasonmaster: E('chapters', 'dormant', () => t('coll.how.seasonmaster', 'Hold a chapter’s Master seat for a full Season. You keep it permanently.')),
    ilovelamp: E('world', 'open', () => t('coll.how.ilovelamp', 'Speak with a shopkeeper who is a lamp.')),
    grandmaster: E('ranked', 'ranked', () => t('coll.how.grandmaster', 'Hold first place on the ranked leaderboard for The King\'s Gambit this season, with at least {games} ranked games against {foes} different opponents.', TABLE_CHAMPION_FLOOR.grandmaster)),
    coilbreaker: E('serpent', 'chance', serpent('coilbreaker')),
    barmaster: E('world', 'open', () => t('coll.how.barmaster', 'Buy from the Bards’ Guild for 100 Favor Tokens.')),
    legendarybartender: E('world', 'open', () => t('coll.how.legendarybartender', 'Buy from the Bards’ Guild for 500 Favor Tokens.'), { with: ['aura:beaconlight'] }),
    furrowhand: E('world', 'open', () => t('coll.how.furrowhand', 'Complete 3,000 farm work on a Company farm by tending beds, harvesting, and carrying sacks to the wagon. Up to 400 counts per day.')),
    harvestwarden: E('world', 'open', () => t('coll.how.harvestwarden', 'Complete 15,000 farm work on a Company farm. Up to 400 counts per day.')),
    sheafsovereign: E('world', 'open', () => t('coll.how.sheafsovereign', 'Do 45,000 farm work on a Company farm. At most 400 counts a day.'), { with: ['aura:firstlight'] }),
    peddler: E('world', 'open', () => t('coll.how.peddler', 'Earn 10,000 gold selling at your own shop counter.')),
    shopkeeper: E('world', 'open', () => t('coll.how.shopkeeper', 'Earn 100,000 gold selling at your own shop counter.')),
    tradesmerchant: E('world', 'open', () => t('coll.how.tradesmerchant', 'Earn 500,000 gold selling at your own shop counter.')),
    merchantprince: E('world', 'open', () => t('coll.how.merchantprince', 'Earn 2,000,000 gold selling at your own shop counter.')),
    coinsovereign: E('world', 'open', () => t('coll.how.coinsovereign', 'Earn 10,000,000 gold selling at your own shop counter.')),
    unsealed: E('legend', 'open', () => t('coll.how.unsealed', 'Finish chapter 1 of The Legend of the Bay.')),
    lastverse: E('legend', 'open', () => t('coll.how.lastverse', 'Finish chapter 2 of The Legend of the Bay.')),
    starbreaker: E('legend', 'open', () => t('coll.how.starbreaker', 'Finish chapter 3 of The Legend of the Bay.'), { with: ['aura:orreryturning'] }),
    shorer: E('legend', 'open', () => t('coll.how.shorer', 'Finish chapter 4 of The Legend of the Bay.')),
    wabbajack: E('legend', 'open', () => t('coll.how.wabbajack', 'Finish chapter 5 of The Legend of the Bay.')),
    relief: E('legend', 'open', () => t('coll.how.relief', 'Finish chapter 6 of The Legend of the Bay.')),
    spellsworn: E('legend', 'open', () => t('coll.how.spellsworn', 'Finish chapter 7 of The Legend of the Bay.')),
    veilbreaker: E('legend', 'open', () => t('coll.how.veilbreaker', 'Finish chapter 8 of The Legend of the Bay.')),
    mourner: E('legend', 'open', () => t('coll.how.mourner', 'Finish chapter 9 of The Legend of the Bay.')),
    legendofthebay: E('legend', 'open', () => t('coll.how.legendofthebay', 'Finish chapter 10, the last, of The Legend of the Bay.')),
    spirewalker: E('spire', 'open', redoubt('spirewalker')),
    beaconlighter: E('spire', 'open', redoubt('beaconlighter')),
    kynbane: E('spire', 'open', redoubt('kynbane'), { with: ['aura:beaconlight'] }),
    unfallen: E('spire', 'open', () => t('coll.how.unfallen', 'Take Redoubt {n} of the Elite Breach without falling yourself, in a breach begun at Hall 1 (a Rehearsal does not count).', { n: REDOUBT_OF.unfallen })),
    lonebeacon: E('spire', 'open', () => t('coll.how.lonebeacon', 'Fell a Court alone while in a company of four or more in the Elite Breach (a Rehearsal does not count).')),
    battlemage: E('spire', 'open', redoubt('battlemage')),
    wellheadwalker: E('spire', 'open', redoubt('wellheadwalker'), { with: ['aura:burningstair'] }),
    mastergallery: E('spire', 'open', () => t('coll.how.mastergallery', 'Win every feat against the lords of the Galleries in the Elite Breach (a Rehearsal does not count).')),
    mastercairn: E('spire', 'open', () => t('coll.how.mastercairn', 'Win every feat against the lords of the Cairn in the Elite Breach (a Rehearsal does not count).')),
    mastershade: E('spire', 'open', () => t('coll.how.mastershade', 'Win every feat against the lords of the Shade in the Elite Breach (a Rehearsal does not count).')),
    masterwellhead: E('spire', 'open', () => t('coll.how.masterwellhead', 'Win every feat against the lords of the Wellhead in the Elite Breach (a Rehearsal does not count).')),
    spirechampion: E('spire', 'ranked', () => t('coll.how.spirechampion', 'End a season in the top {n} companies of a Descent bracket on the Elite Breach’s boards. It must be an unwagered breach started at Hall 1, not a Rehearsal.', { n: SPIRE_CHAMPIONS_TOP }), { note: () => t('coll.availLine.spirechampion', 'Held through the whole season after the one you earned it in.') }),
    lakewarden: E('world', 'open', () => t('coll.how.lakewarden', 'Lay to rest the drowned knight who keeps the water below the Eternal Beacon. Only your first victory over him counts.')),
    lampwarden: E('world', 'open', () => t('coll.how.lampwarden', 'Kill Ysolde the Lampkiller, who comes for a lit Hooded Lantern on the roads round Cromwark at night. Only your first victory over her counts.')),
    trailbreaker: E('world', 'open', () => t('coll.how.trailbreaker', 'Kill Harrow Greycoat, who comes for a lit Hooded Lantern on the roads round Cromwark at night. Only your first victory over him counts.')),
    nightwatcher: E('world', 'open', () => t('coll.how.nightwatcher', 'Kill Sister Maudrey, who comes for a lit Hooded Lantern on the roads round Cromwark at night. Only your first victory over her counts.')),
    bannerbearer: E('broker', 'open', () => t('coll.how.bannerbearer', 'Give {n} pieces of arms and armor to Sentinel’s envoy at the edge of the Cromwark reach.', { n: SENTINEL_DONOR_PIECES })),
    spirefirst: E('spire', 'retired', spireFirst, { with: ['aura:firstlight'] }),
    wikimaid: E('bestowed', 'bestowed', bestowed, { with: ['aura:lilacwarren', 'glyph:wikimaid'] }),
    doorwarden: E('questlines', 'open', questline('doorwarden')),
    covenbane: E('questlines', 'open', questline('covenbane')),
    weirwalker: E('questlines', 'open', questline('weirwalker')),
    hourwitness: E('questlines', 'open', questline('hourwitness')),
    satakalwitness: E('questlines', 'open', questline('satakalwitness')),
    starwarden: E('questlines', 'seasonal', questline('starwarden')),
    skyfarer: E('questlines', 'open', questline('skyfarer')),
    witchwarden: E('festival', 'seasonal', wyrd('title:witchwarden')),
    hearthkeeper: E('festival', 'seasonal', () => t('coll.how.hearthkeeper', 'Set a Hearth Offering at your home’s door during the Witches’ Festival, and have other players take {n} Soul Cakes from it.', { n: HEARTHKEEPER_GIVEN })),
    prospector: E('society', 'open', society('title:prospector')),
    delver: E('society', 'open', society('title:delver')),
    deepwarden: E('society', 'open', society('title:deepwarden')),
    masteroftheseam: E('society', 'open', society('title:masteroftheseam')),
    nirnrootsage: E('bestowed', 'bestowed', bestowed, { with: ['aura:sagesmoke', 'glyph:nirnrootsage'] }),
    bloodhound: E('hunt', 'open', hunt('bloodhound')),
    beastbane: E('hunt', 'open', hunt('beastbane')),
    grandhuntsman: E('hunt', 'open', hunt('grandhuntsman')),
    huntlegend: E('hunt', 'open', hunt('huntlegend')),
    ...MASTERS,
    serpenthunter: E('serpent', 'open', sea('serpenthunter')),
    deepbane: E('serpent', 'open', sea('deepbane')),
  }),
  aura: Object.freeze({
    dagonfire: E('broker', 'open', broker('aura:dagonfire'), { look: () => t('coll.look.dagonfire', 'A ring of Oblivion’s fire burning on the ground at your feet.') }),
    oblivionward: E('bestowed', 'bestowed', bestowed, { with: ['title:aegis', 'glyph:aegis'], look: () => t('coll.look.oblivionward', 'A ring of violet runes turning around your feet.') }),
    radiance: E('bestowed', 'bestowed', bestowed, { with: ['title:primarch', 'glyph:primarch'], look: () => t('coll.look.radiance', 'A column of golden light around you.') }),
    shadowcloak: E('bestowed', 'bestowed', bestowed, { with: ['title:shadowfang', 'glyph:shadowfang'], look: () => t('coll.look.shadowcloak', 'A hooded cloak of shadow and crimson light.') }),
    seraphwings: E('staff', 'staff', developer, { with: ['title:developer', 'glyph:dev'], look: () => t('coll.look.seraphwings', 'A halo of golden light over your head.') }),
    resonance: E('bestowed', 'bestowed', bestowed, { with: ['title:crystalfist', 'glyph:crystalfist'], look: () => t('coll.look.resonance', 'Tiny purple crystals rising and falling around your feet.') }),
    turninghour: E('abyss', 'chance', remnant('turninghour'), { look: () => t('coll.look.turninghour', 'A turning wheel of brass gears and gold light.') }),
    firsthour: E('abyss', 'retired', hoursFirst, { with: ['title:hoursfirst'], look: () => t('coll.look.firsthour', 'The Turning Hour’s wheel in the light of the first dawn.') }),
    maelstrom: E('serpent', 'chance', serpent('maelstrom'), { look: () => t('coll.look.maelstrom', 'A whirlpool of tide and foam around your feet.') }),
    beaconlight: E('world', 'open', () => t('coll.how.heartsfire', 'Included with Legendary Bartender, bought from the Bards’ Guild for 500 Favor Tokens.'), { with: ['title:legendarybartender'], look: () => t('coll.look.beaconlight', 'Gold-white motes rising like a beacon’s sparks.') }),
    burningstair: E('society', 'open', society('aura:burningstair'), { look: () => t('coll.look.burningstair', 'Embers falling around you as if down a burning stair.') }),
    firstlight: E('world', 'open', () => t('coll.how.firstlightFarm', 'Included with the Sovereign of the Sheaf title for completing 45,000 farm work on a Company farm. Previously awarded with First of the Spire.'), { with: ['title:sheafsovereign'], look: () => t('coll.look.firstlight', 'A dawn-white ring of light.') }),
    lilacwarren: E('bestowed', 'bestowed', bestowed, { with: ['title:wikimaid', 'glyph:wikimaid'], look: () => t('coll.look.lilacwarren', 'Rabbits hopping around your feet on a ring of lilac light.') }),
    nyxveil: E('broker', 'open', () => t('coll.how.nyxveil', 'Buy it from Nyx in the magical tavern for {price} Dusk Tokens.', { price: insigniaById('aura:nyxveil')?.price ?? 0 }), { look: () => t('coll.look.nyxveil', 'A purple haze drifting around you, with stars glinting in it.') }),
    hearthfire: E('broker', 'open', () => t('coll.how.hearthfire', 'Unlock it in the Honor Shop for 25 Honor.'), { look: () => t('coll.look.hearthfire', 'A low ring of warm embers at your feet.') }),
    sentinelbanner: E('broker', 'open', () => t('coll.how.sentinelbanner', 'Comes with the Bannerbearer title: give {n} pieces of arms and armor to Sentinel’s envoy.', { n: SENTINEL_DONOR_PIECES }), { look: () => t('coll.look.sentinelbanner', 'Dagon’s fire reforged in the garrison’s crimson and gold, gold sparks circling at your feet.') }),
    gildedledger: E('world', 'open', () => t('coll.how.gildedledger', 'Earn 2,000,000 gold selling at your own shop counter.'), { look: () => t('coll.look.gildedledger', 'A ring of flame at your feet, amber at its dark base and coin gold above, as if a lamp lit a heap of coins.') }),
    goldenscales: E('world', 'open', () => t('coll.how.goldenscales', 'Earn 10,000,000 gold selling at your own shop counter.'), { look: () => t('coll.look.goldenscales', 'A wider, paler ring of flame, bright gold shading to white, as if a merchant’s scales were weighing the air around you.') }),
    witchfire: E('festival', 'seasonal', wyrd('aura:witchfire'), { look: () => t('coll.look.witchfire', 'A coven’s green fire around your feet, with tallow candles burning in its ring.') }),
    sagesmoke: E('bestowed', 'bestowed', bestowed, { with: ['title:nirnrootsage', 'glyph:nirnrootsage'], look: () => t('coll.look.sagesmoke', 'Smoke billowing around you, nirnroots circling your waist, and small green runes glowing around your feet.') }),
    orreryturning: E('legend', 'open', () => t('coll.how.orreryturning', 'Finish chapter 3 of The Legend of the Bay.'), { with: ['title:starbreaker'], look: () => t('coll.look.orreryturning', 'Three thin brass rings turning slowly around your chest, each with a bead of light riding it.') }),
  }),
  icon: Object.freeze({
    tallowskull: E('festival', 'seasonal', wyrd('icon:tallowskull')),
    twinmoons: E('festival', 'seasonal', wyrd('icon:twinmoons')),
    wyrdcauldron: E('festival', 'seasonal', wyrd('icon:wyrdcauldron')),
    soulcake: E('festival', 'seasonal', () => t('coll.how.soulcake', 'Take {n} Soul Cakes from other players’ Hearth Offerings during the Witches’ Festival.', { n: SOULCAKE_TAKEN })),
  }),
  glyph: Object.freeze({
    sprout: E('account', 'auto', () => t('coll.how.sprout', 'Shown automatically on every new account for the first two weeks.')),
    dev: E('staff', 'staff', developer, { with: ['title:developer', 'aura:seraphwings'] }),
    mod: E('staff', 'staff', () => t('coll.how.moderator', 'The game’s moderators.')),
    dm: E('staff', 'staff', dungeonMaster, { with: ['title:dungeonmaster'] }),
    disciple: E('patrons', 'patron', patron('disciple'), { with: ['title:disciple'] }),
    apostle: E('patrons', 'dormant', apostle, { with: ['title:apostle'] }),
    hierophant: E('patrons', 'patron', patron('hierophant'), { with: ['title:hierophant'] }),
    shadowfang: E('bestowed', 'bestowed', bestowed, { with: ['title:shadowfang', 'aura:shadowcloak'] }),
    penitent: E('bestowed', 'bestowed', bestowed, { with: ['title:penitent'] }),
    herald: E('patrons', 'patron', patron('herald'), { with: ['title:herald'] }),
    tower: E('seats', 'open', () => t('coll.how.tower', 'Belong to a company that holds a town’s palace seat.'), PER_CHARACTER),
    crownDF: E('seats', 'open', crown, PER_CHARACTER),
    crownWR: E('seats', 'open', crown, PER_CHARACTER),
    crownSN: E('seats', 'open', crown, PER_CHARACTER),
    laurel: E('ranked', 'ranked', arenaTop, { with: ['title:arenachampion'] }),
    aegis: E('bestowed', 'bestowed', bestowed, { with: ['title:aegis', 'aura:oblivionward'] }),
    primarch: E('bestowed', 'bestowed', bestowed, { with: ['title:primarch', 'aura:radiance'] }),
    crystalfist: E('bestowed', 'bestowed', bestowed, { with: ['title:crystalfist', 'aura:resonance'] }),
    wikimaid: E('bestowed', 'bestowed', bestowed, { with: ['title:wikimaid', 'aura:lilacwarren'] }),
    nirnrootsage: E('bestowed', 'bestowed', bestowed, { with: ['title:nirnrootsage', 'aura:sagesmoke'] }),
  }),
});

export const wardrobeEntry = (/** @type {string} */ kind, /** @type {string} */ key) => {
  const of = /** @type {Record<string, WardrobeEntry> | undefined} */ (WARDROBE[kind]);
  return of && Object.hasOwn(of, key) ? of[key] : null;
};

export function wardrobeName(/** @type {string} */ kind, /** @type {string} */ key) {
  const table = /** @type {Record<string, string>} */ ({ title: TITLE_TEXT, aura: AURA_TEXT, icon: ICON_TEXT, glyph: GLYPH_LABEL }[kind] ?? {});
  return table[key] ?? key;
}

export function wardrobeEntries(/** @type {string} */ kind) {
  const keys = VOCABULARY[/** @type {keyof typeof VOCABULARY} */ (kind)] ?? [];
  return keys.map((key, i) => ({ kind, key, i, ...(/** @type {WardrobeEntry} */ (wardrobeEntry(kind, key))) }))
    .filter((e) => e.src)
    .sort((a, b) => SOURCE_IDS.indexOf(a.src) - SOURCE_IDS.indexOf(b.src) || a.i - b.i);
}

export function wardrobeHeld(/** @type {string} */ kind, /** @type {string} */ key, /** @type {any} */ wardrobe) {
  const e = wardrobeEntry(kind, key);
  if (e?.scope === 'character') return false;
  const via = e?.via;
  if (via) return wardrobeHeld(kind, via, wardrobe);
  const list = wardrobe?.[HELD_LIST[/** @type {keyof typeof HELD_LIST} */ (kind)]];
  return Array.isArray(list) && list.includes(key);
}
export function wardrobeWorn(/** @type {string} */ kind, /** @type {string} */ key, /** @type {any} */ wardrobe) {
  if (wardrobeEntry(kind, key)?.via || !wardrobeHeld(kind, key, wardrobe)) return false;
  if (kind === 'glyph') return !(Array.isArray(wardrobe?.glyphsOff) && wardrobe.glyphsOff.includes(key));
  return wardrobe?.[kind] === key;
}
export const wardrobeCounted = (/** @type {{ via?: string, scope?: string }} */ e) => !e.via && e.scope !== 'character';
export const wardrobeKnown = (/** @type {{ scope?: string }} */ e) => e.scope !== 'character';
export function wardrobeCount(/** @type {string} */ kind, /** @type {any} */ wardrobe) {
  const counted = wardrobeEntries(kind).filter(wardrobeCounted);
  return { held: counted.filter((e) => wardrobeHeld(kind, e.key, wardrobe)).length, total: counted.length };
}

export function wardrobeAvail(/** @type {{ avail: string }} */ e, nowMs = Date.now()) {
  if (e.avail !== 'seasonal') return e.avail;
  return festivalAt(nowMs) ? 'seasonal' : 'offseason';
}
export function festivalUntilText(nowMs = Date.now()) {
  const f = festivalAt(nowMs);
  if (!f) return '';
  try { return new Date(f.toMs - 1).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch { return new Date(f.toMs - 1).toISOString().slice(0, 10); }
}
export function availLine(/** @type {{ avail: string, note?: () => string }} */ e, nowMs = Date.now()) {
  if (typeof e.note === 'function') return e.note();
  const a = wardrobeAvail(e, nowMs);
  return a === 'seasonal' ? AVAIL_LINE.seasonal(festivalUntilText(nowMs)) : AVAIL_LINE[/** @type {Exclude<keyof typeof AVAIL_LINE, 'seasonal'>} */ (a)]();
}
