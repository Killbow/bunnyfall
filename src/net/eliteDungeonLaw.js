// @ts-check
// BUNNYFALL (2026-11-29, the owner: "slow down their spawn rate"): a window every six hours, one or two dungeons in it, and no more
// than sixteen standing (it was every two hours, three to five, thirty-two).
export const ED_BATCH_MIN = 1;
export const ED_BATCH_MAX = 2;
export const ED_BATCH_S = 6 * 3600;
export const ED_BATCHES_PER_DAY = 86400 / ED_BATCH_S;
export const ED_ACTIVE_MAX = 16;
export const ED_GRACE_DAYS = 2;
export const ED_SPREAD_START_PX = 1;
export const ED_SPREAD_PX_DAY = 0.75;
export const ED_SPREAD_MAX_PX = 6;
export const ED_CORRUPT_FOE_MULT = 1.15;
// The cleanser is paid Imperial Argents (the Marks), once a dungeon - it paid 50 Dusk Tokens to the counter before.
export const ED_REWARD_ARGENTS = 5;
// Every account that stood in her fight (a presence row) is paid this many Dusk Tokens once, the cleanser too; a claim
// is heard up to ED_TOKEN_CLAIM_S after the cleanse, from a presence no older than ED_TOKEN_PRESENCE_S before it.
export const ED_REWARD_TOKENS = 30;
export const ED_TOKEN_CLAIM_S = 3600;
export const ED_TOKEN_PRESENCE_S = 3600;
export const ED_FIGHT_MIN_S = 60;
export const ED_RESUMMON_S = 600;
export const ED_SITE_MIN_BLOCKS = 8;
// Interior blocks are the dungeon's blocks other than its border ("B") blocks. A dungeon with two interior blocks is
// too small to hold the fight (2026-12-09 analysis, decision 6).
export const ED_SITE_MIN_INTERIOR = 3;
// Online a dungeon is built at one size picked from its map id (world/smallerDungeons.js onlineDungeonSize). A 'small'
// one is five blocks with one interior block, whatever the full dungeon holds, so it is no site (2026-12-21, the owner:
// "cant we really just avoid small dungeons?").
export const ED_SITE_SIZES = Object.freeze(['medium', 'full']);
export const ED_SITE_TYPES = Object.freeze([4, 7, 10]);

export const ED_FOE_RING = 3;
export const ED_FOE_HEALTH_MULT = 1.5;
export const ED_FOE_DAMAGE_MULT = 1.25;
export const ED_KILL_SHARE = 0.6;
export const ED_KILLS_MAX = 30;

export const ED_SIFRIT_HEALTH_MULT = 1.25;
export const ED_SIFRIT_DAMAGE_MULT = 1.6;
export const ED_SIFRIT_RING_EVERY_S = 12;
export const ED_SIFRIT_RING_WINDUP_S = 2.0;
export const ED_SIFRIT_SUMMON_EVERY_S = 22;
export const ED_SIFRIT_SUMMON_N = 1;
export const ED_SIFRIT_SUMMONS_MAX = 3;
// What her called-up foes hit for: the fight is her mechanics, not her crowd.
export const ED_SIFRIT_SUMMON_DAMAGE_X = 0.5;
// Only Cromwark's lighter creatures answer her call: Judge, Horror Mite, Gazadar and Bishop (not the Hulk, Pain or Frozen).
export const ED_SIFRIT_HELPERS = Object.freeze([3136, 3137, 3138, 3140]);
export const ED_SIFRIT_SUMMON_RING = Object.freeze([4, 9]);

export const ED_SEEN_PX = 5;
export const ED_CSS = '#b05cff';
export const ED_RGB = Object.freeze([0.69, 0.36, 1.0]);

const KEY_RE = /^(\d{1,6}):(\d{1,3})$/;
export const edKey = (/** @type {number} */ day, /** @type {number} */ slot) => `${day}:${slot}`;
/** @param {unknown} key */
export function edKeyOf(key) {
  const m = typeof key === 'string' ? KEY_RE.exec(key) : null;
  return m ? { day: Number(m[1]), slot: Number(m[2]) } : null;
}
export const edPlaceKey = (/** @type {number} */ region, /** @type {number} */ location) => `${region}:${location}`;

/**
 * @param {{ regionIndex: number, wildRegion: number, locationType: number,
 *  dungeonType: number, blocks: number, interior: number, mainStory: boolean, size: string }} s
 */
export function edSiteOk(s) {
  return !!s && s.regionIndex !== s.wildRegion && ED_SITE_TYPES.includes(s.locationType) && s.dungeonType !== 18 && s.blocks >= ED_SITE_MIN_BLOCKS
    && s.interior >= ED_SITE_MIN_INTERIOR && !s.mainStory && ED_SITE_SIZES.includes(s.size);
}

export function edHash(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul((c | 0) + 0x165667b1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * @param {number} batch
 * @param {number} seed
 * @param {number} siteCount
 * @param {Set<number>} taken
 * @param {number} [want]
 */
export function edPickSites(batch, seed, siteCount, taken, want = ED_BATCH_MAX) {
  const out = [];
  if (!(siteCount > 0)) return out;
  const used = new Set(taken);
  for (let slot = 0; slot < want && used.size < siteCount; slot++) {
    let i = edHash(batch, seed, slot) % siteCount;
    while (used.has(i)) i = (i + 1) % siteCount;
    used.add(i);
    out.push(i);
  }
  return out;
}
export function edBatchOf(/** @type {number} */ nowS) {
  const batch = Math.floor(nowS / ED_BATCH_S);
  return { batch, day: Math.floor(nowS / 86400), inDay: ((batch % ED_BATCHES_PER_DAY) + ED_BATCHES_PER_DAY) % ED_BATCHES_PER_DAY };
}
export const edBatchSize = (/** @type {number} */ batch, /** @type {number} */ seed) => ED_BATCH_MIN + (edHash(batch, seed, 1000) % (ED_BATCH_MAX - ED_BATCH_MIN + 1));
export const edWantBatch = (/** @type {number} */ batch, /** @type {number} */ seed, /** @type {number} */ standing) =>
  Math.max(0, Math.min(edBatchSize(batch, seed), ED_ACTIVE_MAX - Math.max(0, standing | 0)));
export const edBatchSlot0 = (/** @type {number} */ inDay) => inDay * ED_BATCH_MAX;

export function edSpreadPx(/** @type {number} */ pickDay, /** @type {number} */ today) {
  const past = today - pickDay - ED_GRACE_DAYS;
  if (!(past >= 0)) return 0;
  return Math.min(ED_SPREAD_MAX_PX, ED_SPREAD_START_PX + ED_SPREAD_PX_DAY * past);
}
export const edGraceLeft = (/** @type {number} */ pickDay, /** @type {number} */ today) => Math.max(0, pickDay + ED_GRACE_DAYS - today);

export function edKillsNeeded(/** @type {number} */ total) {
  const n = Math.max(0, total | 0);
  return Math.min(ED_KILLS_MAX, Math.round(n * ED_KILL_SHARE));
}

/**
 * @param {any} raw
 * @param {number} today
 */
export function edEntryOf(raw, today) {
  const k = edKeyOf(raw?.key);
  if (!k) return null;
  const int = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : null);
  const region = int(raw.region, 0, 255), location = int(raw.location, 0, 65535), px = int(raw.px, 0, 999), py = int(raw.py, 0, 499);
  if (region == null || location == null || px == null || py == null) return null;
  const name = typeof raw.name === 'string' ? raw.name.slice(0, 48) : '';
  return { key: raw.key, day: k.day, slot: k.slot, region, location, px, py, name, spread: edSpreadPx(k.day, today) };
}
