// @ts-check
import { MINUTES_PER_DAY } from '../world/gameDate.js';
import { BOUNTY_POSE_MAX } from '../net/wire.js';
export { MINUTES_PER_DAY, BOUNTY_POSE_MAX };

export const BOUNTY_VENDOR = 'bountyBoard';
export const BOUNTIES_PER_DAY = 4;
export const BOUNTY_ACTIVE_MAX = 4;
export const BOUNTY_MIN_PX = 4;
export const BOUNTY_MAX_PX = 10;
export const BOUNTY_PACK_MIN = 4;
export const BOUNTY_PACK_MAX = 8;
export const BOUNTY_DUNGEON_PACK_MIN = 2;
export const BOUNTY_DUNGEON_PACK_MAX = 4;
export const BOUNTY_LIFETIME_MINUTES = MINUTES_PER_DAY;
export const BOUNTY_LEVEL_MAX = 99;

export const BOUNTY_TIERS = Object.freeze([
  Object.freeze({ min: 1, max: 3, foes: Object.freeze([0, 3, 6]) }),
  Object.freeze({ min: 4, max: 5, foes: Object.freeze([4, 5, 7]) }),
  Object.freeze({ min: 6, max: 10, foes: Object.freeze([8, 12, 13, 15, 17]) }),
  Object.freeze({ min: 11, max: 14, foes: Object.freeze([16, 19, 20, 21]) }),
  Object.freeze({ min: 15, max: Infinity, foes: Object.freeze([22, 23, 24, 27]) }),
]);

export const BOUNTY_PLURALS = Object.freeze({
  0: 'Rats', 3: 'Giant Bats', 6: 'Spiders', 4: 'Grizzly Bears', 5: 'Sabretooth Tigers', 7: 'Orcs',
  8: 'Centaurs', 12: 'Orc Sergeants', 13: 'Harpies', 19: 'Mummies', 15: 'Skeletal Warriors', 17: 'Zombies', 16: 'Giants', 20: 'Giant Scorpions',
  21: 'Orc Shamans', 22: 'Gargoyles', 23: 'Wraiths', 24: 'Orc Warlords', 27: 'Daedroths',
});
const KIND_OF = Object.freeze({
  0: 'vermin', 3: 'vermin', 6: 'vermin', 4: 'beast', 5: 'beast', 7: 'orc', 8: 'beast', 12: 'orc', 13: 'beast', 19: 'undead', 15: 'undead',
  17: 'undead', 16: 'giant', 20: 'vermin', 21: 'orc', 22: 'dread', 23: 'undead', 24: 'orc', 27: 'dread',
});

const clampLevel = (level) => Math.max(1, Math.min(BOUNTY_LEVEL_MAX, Math.trunc(Number(level) || 1)));

export function bountyTierFor(level) {
  const l = clampLevel(level);
  return BOUNTY_TIERS.find((t) => l >= t.min && l <= t.max) ?? BOUNTY_TIERS[BOUNTY_TIERS.length - 1];
}

// Purses were 50-100 (tiers 1-4) and 150-200 (15+); the owner asked for ten times that and Welkynd Shards on top (2026-12-12).
export const BOUNTY_FULL_PURSE = Object.freeze([500, 750, 900, 1000]);
export const BOUNTY_SHARDS_BASE = 2;
export const purseShare = (n) => 0.6 + 0.1 * (Math.max(BOUNTY_PACK_MIN, Math.min(BOUNTY_PACK_MAX, n | 0)) - BOUNTY_PACK_MIN);

/**
 * @param {number} level
 * @param {number} count
 * @param {number} mobileType
 * @param {boolean} [underground]
 */
export function bountyGold(level, count, mobileType, underground = false) {
  const l = clampLevel(level);
  const n = underground
    ? BOUNTY_PACK_MIN + 2 * (Math.max(BOUNTY_DUNGEON_PACK_MIN, Math.min(BOUNTY_DUNGEON_PACK_MAX, count | 0)) - BOUNTY_DUNGEON_PACK_MIN)
    : Math.max(BOUNTY_PACK_MIN, Math.min(BOUNTY_PACK_MAX, count | 0));
  const tier = BOUNTY_TIERS.indexOf(bountyTierFor(l));
  if (tier < BOUNTY_FULL_PURSE.length) return Math.round(BOUNTY_FULL_PURSE[tier] * purseShare(n));
  const foes = bountyTierFor(l).foes;
  const rank = Math.max(0, foes.indexOf(mobileType));
  const strength = foes.length > 1 ? rank / (foes.length - 1) : 1;
  return 1500 + 100 * (n - BOUNTY_PACK_MIN) + Math.round(100 * strength);
}
/** A bounty's Welkynd Shards: 2 at tier 1 up to 6 at tier 15+. */
export const bountyShards = (/** @type {number} */ level) => BOUNTY_SHARDS_BASE + BOUNTY_TIERS.indexOf(bountyTierFor(clampLevel(level)));

/**
 * @param {number} level
 * @returns {{ condition: number, magicChance: number }}
 */
export function bountyItemRule(level) {
  const l = clampLevel(level);
  if (l <= 3) return { condition: 0.5, magicChance: 0 };
  if (l <= 5) return { condition: 0.75, magicChance: 0.5 };
  return { condition: 1, magicChance: 0.5 };
}

export function bountyHash(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    let v = Math.trunc(Number(p) || 0) >>> 0;
    for (let k = 0; k < 4; k++) { h ^= v & 0xff; h = Math.imul(h, 0x01000193) >>> 0; v >>>= 8; }
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}
const SALT = Object.freeze({ site: 0x51, beast: 0xbe, count: 0xc0, story: 0x57, poster: 0x9a });

export const bountyDay = (classicMinutes) => Math.floor(Math.max(0, Number(classicMinutes) || 0) / MINUTES_PER_DAY);

export const bountySlotKey = (day, px, py, slot) => `${day}.${px}.${py}.${slot}`;
export const bountyId = (day, px, py, slot, level) => `${bountySlotKey(day, px, py, slot)}.${clampLevel(level)}`;
export const BOUNTY_ID_RE = /^(\d{1,7})\.(\d{1,3})\.(\d{1,3})\.([0-3])\.(\d{1,2})$/;
export const bountyTierIndex = (level) => BOUNTY_TIERS.indexOf(bountyTierFor(level));
export function bountyHuntKey(id) {
  const b = parseBountyId(id);
  return b ? `${b.slotKey}.t${bountyTierIndex(b.level)}` : null;
}
export const bountyTierFits = (id, level) => { const b = parseBountyId(id); return !!b && bountyTierIndex(b.level) === bountyTierIndex(level); };

export function bountyTierLabel(level) {
  const t = bountyTierFor(level);
  const n = BOUNTY_TIERS.indexOf(t) + 1;
  return `Tier ${n} (levels ${Number.isFinite(t.max) ? `${t.min}\u2013${t.max}` : `${t.min}+`})`;
}

export function parseBountyId(id) {
  const m = BOUNTY_ID_RE.exec(String(id ?? ''));
  if (!m) return null;
  const [day, px, py, slot, level] = m.slice(1).map(Number);
  if (px >= 1000 || py >= 500 || level < 1) return null;
  return { day, px, py, slot, level, slotKey: bountySlotKey(day, px, py, slot) };
}

/**
 * @param {number} px
 * @param {number} py
 * @param {(x:number, y:number) => boolean} siteOk
 */
export function bountySites(px, py, siteOk) {
  const out = [];
  for (let dy = -BOUNTY_MAX_PX; dy <= BOUNTY_MAX_PX; dy++) {
    for (let dx = -BOUNTY_MAX_PX; dx <= BOUNTY_MAX_PX; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < BOUNTY_MIN_PX) continue;
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= 1000 || y >= 500) continue;
      let ok = false;
      try { ok = !!siteOk(x, y); } catch { ok = false; }
      if (ok) out.push([x, y]);
    }
  }
  return out;
}

export const BOUNTY_DUNGEON_SLOTS_MAX = 2;
/**
 * @param {number} px
 * @param {number} py
 * @param {(x:number, y:number) => (string|null)} dungeonAt
 * @param {(x:number, y:number) => unknown} [graveyardAt]
 * @returns {Array<{px:number, py:number, name:string, graveyard:boolean}>}
 */
export function bountyDungeons(px, py, dungeonAt, graveyardAt) {
  const out = [];
  if (typeof dungeonAt !== 'function') return out;
  for (let dy = -BOUNTY_MAX_PX; dy <= BOUNTY_MAX_PX; dy++) {
    for (let dx = -BOUNTY_MAX_PX; dx <= BOUNTY_MAX_PX; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < BOUNTY_MIN_PX) continue;
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= 1000 || y >= 500) continue;
      let name = null;
      try { name = dungeonAt(x, y); } catch { name = null; }
      let grave = false;
      if (name && typeof graveyardAt === 'function') { try { grave = !!graveyardAt(x, y); } catch { grave = false; } }
      if (name) out.push({ px: x, py: y, name: String(name), graveyard: grave });
    }
  }
  return out;
}
export const dungeonSlotsFor = (n) => (n >= 2 ? [2, 3] : n === 1 ? [3] : []).slice(0, BOUNTY_DUNGEON_SLOTS_MAX);

export function compassWord(dx, dy) {
  if (!dx && !dy) return 'nearby';
  const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const words = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  return words[((Math.round(a / 45) % 8) + 8) % 8];
}
export function distanceWord(d) {
  if (d <= 3) return 'a short walk';
  if (d <= 5) return 'half a day\'s walk';
  if (d <= 7) return 'a long walk';
  return 'a day\'s ride';
}

export const BOUNTY_POSTERS = Object.freeze([
  'the Captain of the Guard', 'the town Reeve', 'a worried farmer', 'the Fighters Guild', 'the local magistrate',
  'the shepherds\' guild', 'a traveling merchant', 'the temple\'s steward',
]);
export const BOUNTY_STORIES = Object.freeze({
  vermin: Object.freeze([
    'The granaries {dir} of {town} are overrun. {count} {foes} have made a nest out there, and the next harvest will not survive them. Clear them out.',
    'Travelers on the road {dir} of {town} come back bitten and feverish. Some {count} {foes} have taken the ditches there. Put an end to it.',
    'Something has been stripping the orchards {dir} of town at night. The hands say {foes} - a great many of them. We want them gone.',
  ]),
  beast: Object.freeze([
    'I have seen {foes} out there, {far} {dir} of {town}. {count} of them at least. Get rid of them before they attack our children.',
    'Two shepherds went up into the hills {dir} of {town} and only one came back. He speaks of {foes}, {count} or more. Hunt them down.',
    'Our cattle are being taken {dir} of the walls, and the tracks are not wolves\'. {count} {foes}, the hunters reckon. The town will pay for their pelts.',
  ]),
  orc: Object.freeze([
    'A band of {foes} has made camp {dir} of {town}, {far} out. {count} of them, bold enough to light fires. Break the camp before they come for the gates.',
    'Merchants will not use the road {dir} of {town} since the {foes} took it, {count} blades at the last count. Clear the road.',
  ]),
  undead: Object.freeze([
    'The old barrows {dir} of {town} are restless. {count} {foes} have been seen walking the fields at dusk. Lay them to rest, for good this time.',
    'Our dead will not stay buried. The gravediggers fled when {foes} came up out of the ground {dir} of town, {count} of them. End this.',
  ]),
  giant: Object.freeze([
    'The earth shakes {dir} of {town}. {count} {foes} have come down from the high country and are tearing up the farmsteads. We need a hero, and we will pay like it.',
  ]),
  dread: Object.freeze([
    'Something wicked has come to the land {dir} of {town}. {count} {foes}, the scouts swear it, and none of them came back unmarked. Only the bravest need answer this.',
    'The temple speaks of a stain upon the wilds {dir} of {town}: {foes}, {count} strong. Burn it out before it spreads to our streets.',
  ]),
});
export const BOUNTY_DUNGEON_STORIES = Object.freeze([
  '{count} {foes} have made their lair in {place}, {far} {dir} of {town}. They come up at night and are growing bolder. Go down there and put an end to them.',
  'The last patrol sent into {place} did not come back. The one survivor found crawling out speaks of {foes}, {count} of them, deep inside. Clear the place.',
  'Whatever sleeps in {place} has woken: {count} {foes} now roam its halls, and the farms {dir} of {town} lie in their shadow. Descend and cleanse it.',
  'A reward is offered to any blade willing to enter {place}, {dir} of {town}, and slay the {foes} nesting there, {count} strong by the trappers\' count.',
]);
export const FARM_STORY_RE = /granar|orchard|harvest|cattle|shepherd|farm/i;
export const BOUNTY_MAP_LINE = 'Take a look at your map: the place is marked with a black circle.';
export const BOUNTY_GRAVEYARD_STORIES = Object.freeze([
  '{count} {foes} have been seen at {place}, {far} {dir} of {town}. They stir among the stones after dark. Hunt them down before they reach the road.',
  'The gravedigger at {place} refuses to work after dusk: {foes}, {count} of them, have taken to the place. Put an end to them, {dir} of {town}, for good.',
  'Mourners were driven from {place}, {dir} of {town}, by {count} {foes}. Rid the graveyard of them.',
  'A reward is offered to any blade willing to stand watch at {place}, {dir} of {town}, and slay the {foes} haunting it, {count} strong by the sexton\'s count.',
]);
export const bountyDungeonMapLine = (place) => `Take a look at your map: ${place} is marked with a black circle.`;

export const BOUNTY_REWARD_STORIES = Object.freeze([
  'An unknown rider approaches you at a gallop, throws you a heavy sack and is gone as fast as he came. Inside you find {gold} gold pieces and {item}.',
  'A boy from {town} comes running up the road, red-faced and out of breath. "From the Captain," he gasps, pressing a pouch into your hands, and dashes off before you can thank him. It holds {gold} gold pieces and {item}.',
  'A hooded courier steps out of the brush, nods once at the bodies, and hands you a bundle wrapped in oilcloth. Before you can ask a thing, the stranger has vanished. Inside: {gold} gold pieces and {item}.',
  'A gray-haired huntsman whistles low at the carnage. "The town will sleep easier," he says, tossing you a purse of {gold} gold pieces and {item}, and walks off whistling.',
  'A raven lands on the nearest carcass with a small satchel tied to its leg. It lets you take it, croaks once, and flies back toward {town}. Inside are {gold} gold pieces and {item}.',
]);
export const BOUNTY_REWARD_TITLE = 'Bounty Fulfilled';

export const fillStory = (text, words) => String(text).replace(/\{(\w+)\}/g, (all, k) => (words[k] != null ? String(words[k]) : all));

const pick = (list, h) => list[h % list.length];
const capital = (s) => String(s).split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('-');

// A posting is a pure function of the day, the town pixel, and the slot, plus the reader's level.
/** @param {{ day:number, px:number, py:number, name?:string, slot:number, level:number, sites:Array<[number,number]>, dungeons?:Array<{px:number, py:number, name:string}> }} o */
export function bountyPosting({ day, px, py, name = '', slot, level, sites, dungeons = [] }) {
  const underground = dungeonSlotsFor(dungeons?.length ?? 0).includes(slot);
  if (!underground && !sites?.length) return null;
  // Each slot replays the earlier slots' rolls, so a slot's spot never depends on the order slots are asked.
  const used = new Set();
  let site = null;
  let place = null;
  if (underground) {
    const dslots = dungeonSlotsFor(dungeons.length);
    const taken = new Set();
    for (const s of dslots) {
      let i = bountyHash(day, px, py, s, SALT.site) % dungeons.length;
      while (taken.has(i) && taken.size < dungeons.length) i = (i + 1) % dungeons.length;
      taken.add(i);
      if (s === slot) place = dungeons[i];
    }
    site = [place.px, place.py];
  }
  for (let s = 0; s <= slot && !underground; s++) {
    const start = bountyHash(day, px, py, s, SALT.site) % sites.length;
    let i = start;
    if (sites.length >= BOUNTIES_PER_DAY) while (used.has(i)) i = (i + 1) % sites.length;
    used.add(i);
    if (s === slot) site = sites[i];
  }
  const [tx, ty] = site;
  const tier = bountyTierFor(level);
  const mobileType = tier.foes[bountyHash(day, px, py, slot, SALT.beast) % tier.foes.length];
  const count = underground
    ? BOUNTY_DUNGEON_PACK_MIN + (bountyHash(day, px, py, slot, SALT.count) % (BOUNTY_DUNGEON_PACK_MAX - BOUNTY_DUNGEON_PACK_MIN + 1))
    : BOUNTY_PACK_MIN + (bountyHash(day, px, py, slot, SALT.count) % (BOUNTY_PACK_MAX - BOUNTY_PACK_MIN + 1));
  const foes = BOUNTY_PLURALS[mobileType] ?? 'beasts';
  const kind = KIND_OF[mobileType] ?? 'beast';
  const dir = compassWord(tx - px, ty - py);
  const far = distanceWord(Math.max(Math.abs(tx - px), Math.abs(ty - py)));
  const town = name || 'town';
  const graveyard = !!place?.graveyard;
  const template = pick(graveyard ? BOUNTY_GRAVEYARD_STORIES : place ? BOUNTY_DUNGEON_STORIES : BOUNTY_STORIES[kind], bountyHash(day, px, py, slot, SALT.story));
  const story = fillStory(template, { foes, count, town, dir, far, place: place?.name ?? '' });
  const lvl = clampLevel(level);
  return {
    id: bountyId(day, px, py, slot, lvl), slotKey: bountySlotKey(day, px, py, slot), day, slot, level: lvl,
    town: { px, py, name: town }, target: { px: tx, py: ty },
    mobileType, count, foes,
    kind: place ? 'dungeon' : 'field', place: place?.name ?? null, graveyard,
    tier: bountyTierIndex(lvl) + 1, tierLabel: bountyTierLabel(lvl),
    farm: !place && FARM_STORY_RE.test(template),
    title: place ? `${foes} in ${place.name}` : `${foes} ${dir === 'nearby' ? 'nearby' : `to the ${capital(dir)}`}`,
    story, mapLine: place ? bountyDungeonMapLine(place.name) : BOUNTY_MAP_LINE,
    poster: pick(BOUNTY_POSTERS, bountyHash(day, px, py, slot, SALT.poster)),
    dir, far,
    gold: bountyGold(lvl, count, mobileType, underground),
    shards: bountyShards(lvl),
    item: bountyItemRule(lvl),
  };
}

export function boardPostings({ day, px, py, name = '', level, sites, dungeons = [] }) {
  const out = [];
  for (let slot = 0; slot < BOUNTIES_PER_DAY; slot++) {
    const p = bountyPosting({ day, px, py, name, slot, level, sites, dungeons });
    if (p) out.push(p);
  }
  return out;
}

/**
 * @param {string} id
 * @param {{ name?:string, sites?:Array<[number,number]>, dungeons?:Array<{px:number, py:number, name:string}> }} [o]
 */
export function postingFromId(id, { name = '', sites = [], dungeons = [] } = {}) {
  const b = parseBountyId(id);
  if (!b) return null;
  return bountyPosting({ day: b.day, px: b.px, py: b.py, name, slot: b.slot, level: b.level, sites, dungeons });
}

/**
 * @param {{ held: Array<{ id: string }> }} ledger
 * @param {(id: string) => any} postingOf
 * @param {number} x
 * @param {number} y
 */
export const bountyHeldDungeonAt = (ledger, postingOf, x, y) => ledger.held.some((h) => {
  const p = postingOf(h.id);
  return p?.kind === 'dungeon' && !p.graveyard && p.target.px === x && p.target.py === y;
});

export function rewardStory({ town = 'town', gold, itemName }, h = 0) {
  return fillStory(pick(BOUNTY_REWARD_STORIES, h >>> 0), { town, gold, item: itemName || 'a small trinket' });
}

const boardOrder = (boards) => (Array.isArray(boards) ? boards : []).map((b, i) => [b?.box, i]).filter(([b]) => Array.isArray(b))
  .sort(([a], [b]) => (a[0] - b[0]) || (a[2] - b[2]) || (a[1] - b[1]));

/**
 * @param {Array<{box:number[]}>} boards
 * @returns {Set<number>}
 */
export function questBoardIndices(boards) {
  const out = new Set();
  const order = boardOrder(boards);
  // Boards sitting together are one place, so two pairs never interleave and leave one spot with both bounty
  // boards.
  const places = boardPlaces(order);
  const singles = [];
  for (const place of places) {
    if (place.length === 1) { singles.push(place[0]); continue; }
    for (let k = 0; k < place.length; k += 2) if (k + 1 < place.length || place.length % 2 === 0) out.add(place[k][1]);
  }
  const wantSingles = Math.floor(singles.length / 2);
  let took = 0;
  for (let k = 0; k < singles.length && took < wantSingles; k += 2) { out.add(singles[k][1]); took++; }
  return out;
}

const BOARD_PLACE_SPAN = 4;
function boardPlaces(order) {
  const mid = (b) => [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2];
  const width = Math.max(1, ...order.map(([b]) => Math.max(Math.abs(b[3] - b[0]), Math.abs(b[5] - b[2]))));
  const reach = width * BOARD_PLACE_SPAN;
  const places = [];
  for (const entry of order) {
    const [x, z] = mid(entry[0]);
    const place = places.find((p) => p.some(([b]) => { const [px, pz] = mid(b); return Math.hypot(px - x, pz - z) <= reach; }));
    if (place) place.push(entry); else places.push([entry]);
  }
  return places;
}

/**
 * @param {Array<{box:number[]}>} boards
 * @param {Set<number>} [bounty]
 * @param {number[]|null} [centre]
 * @returns {number}
 */
export function noticeBoardIndex(boards, bounty = questBoardIndices(boards), centre = null) {
  let best = -1, near = Infinity;
  for (const [box, i] of boardOrder(boards)) {
    if (bounty.has(i)) continue;
    const d = Array.isArray(centre) ? Math.hypot((box[0] + box[3]) / 2 - centre[0], (box[2] + box[5]) / 2 - centre[1]) : 0;
    if (d < near) { near = d; best = i; }
  }
  return best;
}

// Saved as `v`; a ledger without it is 1, whose rows may carry a `takenAt` from before bounties lapsed online.
/**
 * @typedef {{ id:string, takenAt:number, killed:number, shared?:boolean, from?:string }} HeldBounty
 * @typedef {{ held: HeldBounty[], paid: string[], dropped: string[], paidAt?: Record<string, number>, droppedKilled?: Record<string, number>, v?: number }} BountyLedger
 */
export const BOUNTY_LEDGER_VERSION = 2;
/** @returns {BountyLedger} */
export const newBountyLedger = () => ({ held: [], paid: [], dropped: [], paidAt: /** @type {Record<string, number>} */ ({}), droppedKilled: /** @type {Record<string, number>} */ ({}), v: BOUNTY_LEDGER_VERSION });

export function readBountyLedger(rec) {
  const out = newBountyLedger();
  if (!rec || typeof rec !== 'object') return out;
  for (const h of Array.isArray(rec.held) ? rec.held : []) {
    if (!h || !parseBountyId(h.id) || out.held.some((x) => x.id === h.id)) continue;
    out.held.push({ id: h.id, takenAt: Number.isFinite(h.takenAt) ? h.takenAt : 0, killed: Math.max(0, h.killed | 0), ...(h.shared ? { shared: true } : {}), ...(typeof h.from === 'string' ? { from: h.from.slice(0, 24) } : {}) });
    if (out.held.length >= BOUNTY_ACTIVE_MAX) break;
  }
  for (const k of ['paid', 'dropped']) for (const s of Array.isArray(rec[k]) ? rec[k] : []) if (typeof s === 'string' && s.length <= 40) out[k].push(s);
  for (const k of /** @type {const} */ (['paidAt', 'droppedKilled'])) {
    const src = rec[k] && typeof rec[k] === 'object' && !Array.isArray(rec[k]) ? rec[k] : {};
    const into = /** @type {Record<string, number>} */ (out[k]);
    for (const [slot, v] of Object.entries(src)) if (slot.length <= 40 && Number.isSafeInteger(v) && v >= 0) into[slot] = v;
  }
  out.v = Number.isSafeInteger(rec.v) && rec.v >= 1 ? rec.v : 1;
  return out;
}

export function restampNeverLapsed(ledger, nowMinutes) {
  if ((ledger.v ?? 1) >= BOUNTY_LEDGER_VERSION) return [];
  for (const h of ledger.held) h.takenAt = nowMinutes;
  ledger.v = BOUNTY_LEDGER_VERSION;
  return ledger.held.slice();
}

const heldSlot = (ledger, slotKey) => ledger.held.find((h) => parseBountyId(h.id)?.slotKey === slotKey) ?? null;

/**
 * @param {BountyLedger} ledger
 * @param {{slotKey:string}} posting
 */
export function postingState(ledger, posting) {
  if (heldSlot(ledger, posting.slotKey)) return 'held';
  if (ledger.paid.includes(posting.slotKey)) return 'paid';
  if (ledger.held.length >= BOUNTY_ACTIVE_MAX) return 'full';
  return 'open';
}

export function takeBounty(ledger, id, nowMinutes, { shared = false, from = null } = {}) {
  const b = parseBountyId(id);
  if (!b) return { ok: false, reason: 'bad' };
  if (heldSlot(ledger, b.slotKey)) return { ok: false, reason: 'held' };
  if (ledger.paid.includes(b.slotKey)) return { ok: false, reason: 'paid' };
  if (ledger.held.length >= BOUNTY_ACTIVE_MAX) return { ok: false, reason: 'full' };
  // A notice given up and taken again goes on from the kills it had, never a fresh pack.
  const killed = Math.max(0, ledger.droppedKilled?.[b.slotKey] ?? 0);
  const row = { id, takenAt: nowMinutes, killed, ...(shared ? { shared: true } : {}), ...(from ? { from: String(from).slice(0, 24) } : {}) };
  ledger.held.push(row);
  ledger.dropped = ledger.dropped.filter((s) => s !== b.slotKey);
  if (ledger.droppedKilled) delete ledger.droppedKilled[b.slotKey];
  return { ok: true, row };
}

export function dropBounty(ledger, id) {
  const i = ledger.held.findIndex((h) => h.id === id);
  if (i < 0) return false;
  const [row] = ledger.held.splice(i, 1);
  const k = parseBountyId(row.id)?.slotKey;
  if (k && !ledger.dropped.includes(k)) ledger.dropped.push(k);
  if (k && row.killed > 0) (ledger.droppedKilled ??= {})[k] = row.killed;
  return true;
}

export function payBounty(ledger, id, nowMinutes = null) {
  const i = ledger.held.findIndex((h) => h.id === id);
  if (i < 0) return null;
  const [row] = ledger.held.splice(i, 1);
  const k = parseBountyId(row.id)?.slotKey;
  if (k && !ledger.paid.includes(k)) ledger.paid.push(k);
  if (k && Number.isSafeInteger(nowMinutes)) (ledger.paidAt ??= {})[k] = nowMinutes;
  return row;
}

export function lapseBounties(ledger, nowMinutes) {
  const gone = ledger.held.filter((h) => nowMinutes - h.takenAt >= BOUNTY_LIFETIME_MINUTES);
  if (gone.length) ledger.held = ledger.held.filter((h) => !gone.includes(h));
  return gone;
}

export function pruneBountyLedger(ledger, today) {
  const keep = (s) => { const d = Number(String(s).split('.')[0]); return Number.isFinite(d) && d >= today - 1; };
  ledger.paid = ledger.paid.filter(keep);
  ledger.dropped = ledger.dropped.filter(keep);
  for (const k of ['paidAt', 'droppedKilled']) for (const slot of Object.keys(ledger[k] ?? {})) if (!keep(slot)) delete ledger[k][slot];
}

export const bountyMinutesLeft = (row, nowMinutes) => Math.max(0, BOUNTY_LIFETIME_MINUTES - (nowMinutes - (row?.takenAt ?? nowMinutes)));
export function bountyTimeText(minutes) {
  const m = Math.max(0, Math.ceil(minutes));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}

/**
 * @param {BountyLedger} ledger
 * @param {Map<string,string>} paidIds
 * @param {{ standing?: (id: string) => boolean }} [o]
 */
export function bountyPoseField(ledger, paidIds, { standing = () => false } = {}) {
  /** @type {Array<{ i:string, s?:number, c?:number, k?:number, a?:number, t?:number }>} */
  const rows = ledger.held.map((h) => ({ i: h.id, ...(h.shared ? { s: 1 } : {}), ...(h.killed > 0 ? { k: h.killed } : {}), ...(standing(h.id) ? { a: 1 } : {}) }));
  const paid = [...paidIds.entries()].map(([slot, id]) => ({ id, t: ledger.paidAt?.[slot] ?? -1 })).sort((a, b) => b.t - a.t);
  for (const { id, t } of paid) if (rows.length < BOUNTY_POSE_MAX) rows.push({ i: id, c: 1, ...(t >= 0 ? { t } : {}) });
  return rows.length ? { bq: rows.slice(0, BOUNTY_POSE_MAX) } : {};
}

export function bountyIdAtLevel(id, level) {
  const b = parseBountyId(id);
  return b ? bountyId(b.day, b.px, b.py, b.slot, level) : null;
}

/**
 * @param {string|null} me
 * @param {Array<{acct:string, p:any, online?:boolean}>} mates
 * @param {string} huntKey
 * @param {{px:number, py:number}} target
 * @param {number} [inside]
 */
export function bountyPackOwner(me, mates, huntKey, target, inside = 0) {
  if (!me) return me;
  const rowOf = (p) => (Array.isArray(p?.bq) ? p.bq.find((r) => !r.c && bountyHuntKey(r.i) === huntKey) : null);
  const live = (mates ?? []).filter((m) => m?.acct && m.p && m.online !== false && !(m.p.h === 0));
  const standing = live.filter((m) => rowOf(m.p)?.a === 1).map((m) => String(m.acct)).sort();
  if (standing.length) return standing[0];
  let owner = me;
  for (const m of live) {
    const p = m.p;
    if (p.px !== target.px || p.py !== target.py || (p.in ?? 0) !== inside) continue;
    if (rowOf(p) && String(m.acct) < String(owner)) owner = m.acct;
  }
  return owner;
}

export function bountyPartyKills(mates, huntKey) {
  let k = 0;
  for (const m of mates ?? []) for (const r of Array.isArray(m?.p?.bq) ? m.p.bq : []) {
    if (!r.c && Number.isSafeInteger(r.k) && bountyHuntKey(r.i) === huntKey) k = Math.max(k, r.k);
  }
  return k;
}
export function bountyClearPays(r, takenAt) {
  return r?.c === 1 && Number.isSafeInteger(r.t) && Number.isFinite(takenAt) && r.t >= takenAt;
}
