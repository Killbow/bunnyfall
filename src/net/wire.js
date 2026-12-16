// @ts-check
import { honorRewardOf, honorUnlocksOf } from '../homes/honorShopLaw.js';
import { HONOR_SKILL_MULT_MAX } from '../party/honorLaw.js';
import { validMineIn } from './mine/mineWire.js';
import { validBossIn, BOSS_HZ_MAX, BOSS_RELAY_BURST } from './bestiary/bossWire.js';   // the bestiary kit's hidden bosses
import { isRetiredItem } from '../items/retiredItems.js';
import { dmColourOf } from './dmLaw.js';
import { storyIn } from './storytellerLaw.js';   // BUNNYFALL RP: the storyteller's tools
import { FACE_INDEX_MAX } from '../characters/roxArgonians.js';
import { validStaffEventIn } from './staffEvent/staffEventLaw.js';
import { validRprIn } from '../rp/rolls/rollLaw.js';   // BUNNYFALL RP-ROLLS
import { validStaffTeleportIn } from './staffTeleport.js';
import { validRelayCfgIn } from './relayCfg.js';
import { HUB_SHARD_ROOMS, isHubShard, HUB_FIND_Q_MAX, REGION_SHARD_ROOMS } from './hubShards.js';
// JSON text frames, one message each. The relay (server/src/relay.js) re-exports this file and net/online.js
// imports it, so both ends apply the same bounds. No I/O.
// A hello with an id the room already holds must carry the secret its first hello minted, or it is refused.

// Every import below is a leaf module, so the relay's worker graph stays flat.
import { wrapAngle } from '../world/mat4.js';
import { TITLES, GLYPHS, GLYPHS_MAX, AURAS, ICONS, titleClaimed, seatTitleClaimOk, renownIssuable } from './identityToken.js';
import { contentOn } from '../mods/contentOff.js';
import { nameAllowed, maskText, textCaught } from './nameFilter.js';
import { validRollSpec, validRoll, rollDice, ROLL_DICE_MAX, ROLL_SIDES_MAX, ROLL_MOD_MAX } from './dice.js';
import { ribbonClaimOk } from './heraldryLaw.js';
import { GUILD_TAG_RE } from './guildLaw.js';
import { homeMapIdOk, homeBuildingKeyOk, HOME_ORDER_KEYS_MAX } from './homeLaw.js';
import { RAID_KEY_RE, RAID_SIG_RE, RAID_TARGET_MIN, RAID_TARGET_MAX, RAID_TYPES, RAID_WORD_KILLS_MAX, RAID_ACCOUNTS_MAX, RAID_TOP_MAX, RAID_TOWNS_SHA_RE, RAID_TOWNS_CHUNK, RAID_TOWNS_CHUNKS_MAX } from './raidLaw.js';
import { SIEGE_HAND_SLOTS, SIEGE_HIT, SIEGE_WORK_IDS, SIEGE_RAMS_MAX, SIEGE_WORK_TIER_MAX, siegeGateVitality, siegeRamVitality, isSiegeNpcId, SIEGE_NPC_MAX, SIEGE_NPC_KINDS, isBattleRoom } from './siegeRef.js';
import { privateInteriorOf } from './privateInterior.js';
import { validSdMarks, SD_ELEMENTS } from './sdMarks.js';
import { validArenaIn, validArenaOut } from './arenaLaw.js';
import { readHouse } from './houseLaw.js';
import { validHoldemIn, validHoldemOut } from './holdemTable.js';
import { validIliacIn, validIliacOut } from './iliacTable.js';
import { validGambitIn, validGambitOut } from './gambit/gambitTable.js';
import { GATE_COURTS_MAX } from './gateCourts.js';
import { validGateMods, GATE_FEEDS_MAX, validGatePortents } from './gateMods.js';
import { egStampOk } from './eliteGates/egShape.js';
import { KT_WATCH_WAVES } from './ketch/ketchLaw.js';
import { validWireAppearance } from './appearanceLaw.js';
import { skinIdOk } from './skinLaw.js';
import { conjuredOf, conjuredChanged } from './conjuredLaw.js';
import { talkPoseOf, talkPoseChanged, talkChatOf, isTalkGroup } from './talk/talkLaw.js';   // BUNNYFALL RP-TALK
import { rpStatusPose } from './rpProfileLaw.js';   // BUNNYFALL RP suite: the pose's RP status
import { isPalKind } from '../world/critters/palLaw.js';   // BUNNYFALL: critter friends, the look's `pa`
export { validRollSpec, validRoll, rollDice, ROLL_DICE_MAX, ROLL_SIDES_MAX, ROLL_MOD_MAX };
export { validHoldemIn, validHoldemOut };
export { validIliacIn, validIliacOut };
export { validGambitIn, validGambitOut };

// The instant the online world is at the classic game start, 2026-09-14T00:00:00Z.
export const ONLINE_EPOCH_MS = Date.UTC(2026, 8, 14, 0, 0, 0);
// Equals CLASSIC_GAME_START_TIME in world/gameDate.js.
export const ONLINE_EPOCH_MINUTES = 523530;
// Equals CLASSIC_MINUTES_PER_SECOND / 1000 in world/worldTick.js.
export const ONLINE_MINUTES_PER_MS = 12 / 60 / 1000;
export const sharedClassicMinutes = (nowMs) => ONLINE_EPOCH_MINUTES + (nowMs - ONLINE_EPOCH_MS) * ONLINE_MINUTES_PER_MS;
export const wallMsForClassicMinutes = (classicMinutes) => ONLINE_EPOCH_MS + (classicMinutes - ONLINE_EPOCH_MINUTES) / ONLINE_MINUTES_PER_MS;

export const WORLD_CELL = 16;
export const RANGE_PIXELS = 3;
export const POSE_HZ_MAX = 20;
export const HELLO_HZ_MAX = 10;
export const GATE_HELLO_HZ_MAX = 48;
export const SOCKETS_MAX = 256;
export const HELLO_WAIT_MS = 10_000;
export const ROSTER_MAX = 64;
export const DROP_STRIKES_MAX = 200;
export const MAX_FRAME_BYTES = 16 * 1024;
export const MAX_LOOK_ITEMS = 27;
export const LOOK_ITEM_FIELDS = Object.freeze(['templateIndex', 'group', 'material', 'dye', 'variant', 'equipSlot']);
export const LOOK_GROUPS = Object.freeze(['MensClothing', 'WomensClothing', 'Armor', 'Weapons', 'Jewellery']);
export const LOOK_GLOW_RE = /^(?:(?:fire|frost|shock)[123]|arcane2)$/;
export const LOOK_GLOW_SLOTS = SIEGE_HAND_SLOTS;
export const lookGlowOk = (it) => it?.group === 'Weapons' && LOOK_GLOW_SLOTS.includes(it.equipSlot) && typeof it.glow === 'string' && LOOK_GLOW_RE.test(it.glow);
export const WORN_PIECES_MAX = 27;
export const NAME_MAX = 24;
// DFU's WeaponStates order, as STATE_INDEX in combat/fpsWeapon.js: the pose's as indexes it.
export const POSE_STRIKES = Object.freeze(['Idle', 'StrikeDown', 'StrikeDownLeft', 'StrikeLeft', 'StrikeRight', 'StrikeDownRight', 'StrikeUp']);
// DFU's TargetTypes order, as TARGET_TYPES in magic/spellcast.js: the pose's cr indexes it.
export const POSE_CAST_RANGES = 5;
// The classic element index (fire, frost, poison, shock, magic): the pose's ce indexes it.
export const POSE_CAST_ELEMENTS = 5;
// Equals NATIVE_PIXEL in world/streamingWorld.js.
export const PIXEL_UNITS = 32768;
// A fixed bound: the fit is read off the player's own picture, and the relay knows no picture.
export const WORLD_PIXEL_BOUND = 8192;
export const worldPixelOk = (v) => Number.isInteger(v) && Math.abs(v) < WORLD_PIXEL_BOUND;
export const POSE_BOUND = WORLD_PIXEL_BOUND * PIXEL_UNITS;
export const POSE_Y_BOUND = 1e5;
// A pose's send time in ms, modulo POSE_TS_MOD: it orders the copies of one pose and spaces waypoints. Older
// clients omit it.
export const POSE_TS_MOD = 2 ** 24;
export const poseTsDiff = (a, b) => { const d = ((((a - b) % POSE_TS_MOD) + POSE_TS_MOD) % POSE_TS_MOD); return d > POSE_TS_MOD / 2 ? d - POSE_TS_MOD : d; };
// CLOSE_REPLACED: another socket said hello with this id and its secret.
export const CLOSE_REPLACED = 4000;
// CLOSE_POLICY: a frame the relay refused, after an error frame says why.
export const CLOSE_POLICY = 1008;
// CLOSE_BUSY: the room is full or its hello gate is shut, so the client tries again later.
export const CLOSE_BUSY = 1013;
export const CLOSE_SAME_ROOM = 4002;
export const CLOSE_REPARTITION = 4003;
export const HALO_OF_PARAM = 'of';
export const HALO_OF_MAX = 9;
// A room's hello gate runs before the token is read, so a busy refusal leaves the token unspent; the close
// reason says so.
export const BUSY_TOKEN_UNREAD = 'busy, token unread';
export const CHAT_MAX = 240;
export const CHAT_ITEM_MAX = 6 * 1024;
export const CHAT_ITEMS_MAX = 4;
export const CHAT_ITEMS_BYTES = 8 * 1024;
// Shape only: the relay is pure and cannot import the item law, so the client projects through validLootItem.
export function validChatItem(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Object.keys(v);
  if (!keys.length || keys.length > 48) return null;
  for (const k of keys) if (!k || k.length > 128 || k === '__proto__') return null;
  try { if (JSON.stringify(v).length > CHAT_ITEM_MAX) return null; } catch { return null; }
  return v;
}
export function validChatItems(v) {
  if (!Array.isArray(v) || v.length < 1 || v.length > CHAT_ITEMS_MAX) return null;
  const out = [];
  let bytes = 0;
  for (const raw of v) {
    const one = validChatItem(raw);
    if (!one) return null;
    try { bytes += JSON.stringify(one).length; } catch { return null; }
    if (bytes > CHAT_ITEMS_BYTES) return null;
    out.push(one);
  }
  return out;
}
export const CHAT_HZ_MAX = 2;
export const NEW_VOICE_GAP_MS = 4000;
export const SAFE_LAW_PATH = '/v1/law';

// A server line is its own frame type, so a client never recognizes one by a field or by the string 'Server'.
export const RED_HZ_MAX = 1;
export const MUTE_HZ_MAX = 1;
export const DM_HZ_MAX = 1;
export const RENOWN_HZ_MAX = 1;
export const RENOWN_ROOM_HZ_MAX = 4;
export const RENOWN_RESEND_MS = 3_000;
// A literal, not (ORDER_TTL_S - 10) * 1000: identityToken.js imports this file, so its constant is not made
// yet here.
export const RENOWN_ORDER_KEEP_MS = 50_000;
export const GUILD_ORDER_HZ_MAX = 1;
export const GUILD_ROOM_HZ_MAX = 4;
export const GUILD_ORDER_KEEP_MS = 50_000;
export const HOME_ORDER_HZ_MAX = 1;
export const HOME_ORDER_KEEP_MS = 50_000;
export const HOME_WORDS_KEEP_MS = 10 * 60_000;
export const HOME_WORDS_MAX = 128;
// The prefix stays apart from every prefix the hub's drain or sweep deletes.
export const HOME_WORDS_KEY = 'homewords:held';
export const HOME_IN_HZ_MAX = 4;
export function validHomeWord(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w) || !homeMapIdOk(w.m) || !Number.isSafeInteger(w.i) || w.i <= 0) return null;
  if (!Array.isArray(w.u) || !Array.isArray(w.d)) return null;
  const all = [...w.u, ...w.d];
  if (!all.length || all.length > HOME_ORDER_KEYS_MAX || !all.every(homeBuildingKeyOk) || new Set(all).size !== all.length) return null;
  return { m: w.m, u: [...w.u], d: [...w.d], i: w.i };
}
export function validHomeFrame(m) {
  if (!m || !Array.isArray(m.l) || !m.l.length || m.l.length > HOME_WORDS_MAX) return null;
  const words = m.l.map(validHomeWord);
  return words.every(Boolean) ? words : null;
}
// Appended, never reordered or renamed: a client that does not know a word shows no event.
export const LIVE_EVENTS = Object.freeze(['dread', 'sunbaby']);
export const EVENT_HZ_MAX = 1;
// The prefix stays apart from every prefix the hub's drain or sweep deletes.
export const EVENT_KEY = 'event:live';
export { restartFrameIn, RESTART_KEY } from './restartLaw.js';
export const validLiveEvent = (e) => e != null && typeof e === 'object' && !Array.isArray(e) && LIVE_EVENTS.includes(e.kind) && Number.isSafeInteger(e.at) && e.at > 0;
export const CHAT_STRIKES_MAX = 20;
export const CHAT_SOCKETS_MAX = 2048;
export const CHAT_HELLO_HZ_MAX = 50;
// A channel welcome names at most this many players; its n is the true count, so a cut roster still says how
// many are online.
export const CHAT_ROSTER_MAX = 512;
export const CHAT_ROOM_HZ_MAX = 20;
export const CHAT_WORLD_ROOM = 'chat:world';
export const WORLD_FRAME_MAX = 512 * 1024;
// An interior room stores this much and no more, at both ends: the namespace of building rooms is unbounded.
export const WORLD_FRAME_MAX_INTERIOR = 64 * 1024;
export const worldFrameMaxFor = (key) => (String(key ?? '').startsWith('interior:') ? WORLD_FRAME_MAX_INTERIOR : WORLD_FRAME_MAX);
export const mintSharedStamp = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
export const WORLD_MIN_MS = 5000;
// A world's storage chunk stays under 128 KiB, the most a key-value-backed Durable Object stores for one value.
export const WORLD_CHUNK = 96 * 1024;
export const WORLD_PREFIX = '{"t":"world"';
export const WORLD_TTL_MS = 30 * 24 * 3600 * 1000;
export const worldTtlMsFor = () => WORLD_TTL_MS;
export const RESPAWN_MS = 30 * 60 * 1000;
export const respawnDue = (stampMs, nowMs) => Number.isFinite(stampMs) && Number.isFinite(nowMs) && nowMs - stampMs >= RESPAWN_MS;
export const FOES_FRAME_MAX = 64 * 1024;
export const FOES_HZ_MAX = 12;
export const FOES_PREFIX = '{"t":"foes"';
export const OWN_PREFIX = '{"t":"own"';
// The prefix earns the cap before any parse, and the frame's type keeps that cap after the parse.
export function frameCap(text) { return text.startsWith(WORLD_PREFIX) ? WORLD_FRAME_MAX : text.startsWith(FOES_PREFIX) || text.startsWith(OWN_PREFIX) ? FOES_FRAME_MAX : text.startsWith(QUEST_PREFIX) ? QUEST_FRAME_MAX : MAX_FRAME_BYTES; }
export const FOES_ROOM_BYTES_PER_S = 4 * 1024 * 1024;
export const FOES_FULL_RESERVE = FOES_ROOM_BYTES_PER_S / 4;

// The quest share is its own top-level frame: the social act validator is a closed set with no payload field.
export const QUEST_FRAME_MAX = 64 * 1024;
export const QUEST_PREFIX = '{"t":"quest"';
export const QUEST_HZ_MAX = 0.1;
export const QUEST_ROOM_HZ_MAX = 8;
export const QUEST_NAME_MAX = 80;
export const HIT_HZ_MAX = 10;
// NET-08 (R5.1): the relay meters blows per (striker, owner) pair, so an owner's strikers never share one funnel. An
// honest striker sends at most HIT_HZ_MAX a second (its own hitGate, HIT_HZ_MAX deep), so a pair bucket that rate and
// HIT_PAIR_DEPTH_S seconds deep (the line's jitter) never drops one of its blows; one striker's flood stays its own.
// HIT_ROOM_HZ_MAX is all of an owner's strikers together: HIT_HZ_MAX x PARTY_MAX x 2 (it was 60, which a party of 8 at
// full rate passed by a quarter, every drop silent).
export const HIT_PAIR_DEPTH_S = 3;
export const HIT_ROOM_HZ_MAX = 160;
export const hitPairGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HIT_HZ_MAX, HIT_HZ_MAX * HIT_PAIR_DEPTH_S);
// R5.1 (13 WP-30, NET-01): the relay stamps a forwarded blow with its striker's SIGNED level (`cl`, the hello token's
// character level) and, while its `peerBlows` setting is 'enforce', with `pb: 1`; the owner bounds the blow by them
// (net/peerBlowLaw.js). HIT_LEVEL_SLACK is the levels a character may have gained since its room's hello.
export const HIT_LEVEL_SLACK = 5;
export const HIT_LEVEL_WIRE_MAX = 1000;
// F3 (M9, NET-13 closed): beside `cl` the relay stamps what the striker's blow could have been struck with, from what the
// room already holds of it - never from the frame: a swing (`hw`) the weapons in its look's hands (RightHand 19,
// LeftHand 21; -1 a bare hand, a beast's claws), a spell (`ce`) a mask of the elements its poses' `ce` (the element of
// its last cast) said within HIT_CAST_WINDOW_MS, and for a cast id (`q`) the mask its first frame had (a DoT's later
// rounds). The owner bounds the blow by the share the foe's traits let the most favoured of them land (bossTraits.js
// traitShareOf); a frame without a stamp (an older relay, a room that holds no look or pose of the striker yet) keeps
// R5.1's share, by kind alone.
export const HIT_HAND_SLOTS = Object.freeze([19, 21]);
export const HIT_HANDS_MAX = 3;
export const HIT_CAST_WINDOW_MS = 60_000;
export const HIT_CAST_IDS_MAX = 32;
const HIT_ELEMENTS_MASK = (1 << POSE_CAST_ELEMENTS) - 1;
const handsOk = (hw) => Array.isArray(hw) && hw.length >= 1 && hw.length <= HIT_HANDS_MAX && hw.every((t) => Number.isInteger(t) && t >= -1 && t <= 65535);
/** The relay's stamps on a forwarded `hit` (never the striker's own `data`). @param {any} m */
export const hitViaOf = (m) => ({ cl: Number.isSafeInteger(m?.cl) && m.cl >= 1 && m.cl <= HIT_LEVEL_WIRE_MAX ? m.cl : null, pb: m?.pb === 1,
  hw: handsOk(m?.hw) ? /** @type {number[]} */ ([...m.hw]) : null, ce: Number.isInteger(m?.ce) && m.ce >= 1 && m.ce <= HIT_ELEMENTS_MASK ? m.ce : null });
/** F3: the weapons a swing could be struck with, from the striker's look in the room and its pose (`wb`, a beast form):
 *  the template of each hand's weapon (the first item a hand slot lists), -1 when no hand holds one (a fist) or the
 *  striker is in a beast's shape; null without a look. @param {any} look @param {any} pose @returns {number[]|null} */
export function hitHandsOf(look, pose) {
  if (!look || typeof look !== 'object' || !Array.isArray(look.items)) return null;
  const out = [], slots = new Set();
  for (const it of look.items) {
    if (it?.group !== 'Weapons' || !HIT_HAND_SLOTS.includes(it.equipSlot) || slots.has(it.equipSlot) || !Number.isInteger(it.templateIndex) || it.templateIndex < 0 || it.templateIndex > 65535) continue;
    slots.add(it.equipSlot);
    out.push(it.templateIndex);
  }
  if (!out.length || (pose?.wb | 0) > 0) out.push(-1);
  return out;
}
/** F3: the relay's record of a striker's casts in one room: when each element was last its pose's `ce`, and the masks
 *  of its recent cast ids. @param {any} rec @param {unknown} ce @param {number} now */
export function castSeen(rec, ce, now) {
  const r = rec ?? { seen: Array(POSE_CAST_ELEMENTS).fill(-Infinity), qs: new Map() };
  if (Number.isInteger(ce) && /** @type {number} */ (ce) >= 0 && /** @type {number} */ (ce) < POSE_CAST_ELEMENTS) r.seen[/** @type {number} */ (ce)] = now;
  return r;
}
/** F3: the elements a spell frame could carry: those the record saw within HIT_CAST_WINDOW_MS, the pose's own `ce`, and
 *  what its cast id's first frame was stamped; null without a record. @param {any} rec @param {unknown} ce @param {unknown} q @param {number} now */
export function hitCastMask(rec, ce, q, now) {
  if (!rec) return null;
  let mask = 0;
  for (let e = 0; e < POSE_CAST_ELEMENTS; e++) if (now - rec.seen[e] <= HIT_CAST_WINDOW_MS) mask |= 1 << e;
  if (Number.isInteger(ce) && /** @type {number} */ (ce) >= 0 && /** @type {number} */ (ce) < POSE_CAST_ELEMENTS) mask |= 1 << /** @type {number} */ (ce);
  if (Number.isSafeInteger(q) && /** @type {number} */ (q) > 0) {
    const had = rec.qs.get(q);
    if (had != null) mask |= had;
    else { rec.qs.set(q, mask); if (rec.qs.size > HIT_CAST_IDS_MAX) rec.qs.delete(rec.qs.keys().next().value); }
  }
  return mask || null;
}
/** A strike spell level past the striker's signed level and its slack (the relay's measure). @param {any} data @param {unknown} cl */
export const hitLevelOver = (data, cl) => Number.isSafeInteger(cl) && Number.isInteger(data?.lv) && data.lv > /** @type {number} */ (cl) + HIT_LEVEL_SLACK;
export const ACT_ROOM_HZ_MAX = 30;
export const ACT_ROOM_BYTES_PER_S = 1024 * 1024;
// Each sender is charged to its own borrowing bucket before the room bucket, so one sender cannot put the room
// in debt.
export const ACT_SENDER_BYTES_PER_S = ACT_ROOM_BYTES_PER_S / 16;
export const HIT_ROOM_BYTES_PER_S = 256 * 1024;
export const ACT_HZ_MAX = 5;
// With borrow, a frame passes while the bucket is not in debt and may take it negative; a stream must not borrow.
export function byteGate(bucket, nowMs, cost, rate, borrow = false) {
  const b = bucket ?? { bytes: rate, at: nowMs };
  const bytes = Math.min(rate, b.bytes + Math.max(0, ((nowMs - b.at) / 1000) * rate));
  if (borrow ? bytes < 0 : bytes < cost) return { bucket: { bytes, at: nowMs }, pass: false };
  return { bucket: { bytes: bytes - cost, at: nowMs }, pass: true };
}
export function floorGate(bucket, nowMs, cost, rate, floor) {
  const held = byteGate(bucket, nowMs, 0, rate).bucket;
  if (held.bytes - cost < floor) return { bucket: held, pass: false };
  return { bucket: { bytes: held.bytes - cost, at: nowMs }, pass: true };
}
export const CHAT_REGION_PREFIX = 'chat:region.';
export const CHAT_REGION_COUNT = 62;
export const chatRegionRoom = (index) => (Number.isInteger(index) && index >= 0 && index < CHAT_REGION_COUNT ? `${CHAT_REGION_PREFIX}${index}` : null);
export const CHAT_LANG_PREFIX = 'chat:lang.';
export const CHAT_LANGS = Object.freeze({
  en: 'English', de: 'Deutsch', fr: 'Fran\u00e7ais', es: 'Espa\u00f1ol', pt: 'Portugu\u00eas', it: 'Italiano', nl: 'Nederlands',
  pl: 'Polski', ru: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', fi: 'Suomi', sv: 'Svenska', tr: 'T\u00fcrk\u00e7e', ja: '\u65e5\u672c\u8a9e', zh: '\u4e2d\u6587', ko: '\ud55c\uad6d\uc5b4',
});
export const chatLangRoom = (code) => (typeof code === 'string' && Object.hasOwn(CHAT_LANGS, code) ? `${CHAT_LANG_PREFIX}${code}` : null);
export const CHAT_TRADE_ROOM = 'chat:trade';
export const CHAT_LFG_ROOM = 'chat:lfg';
// A whitelist, not a prefix: a prefix would let anyone mint a room with a channel's privileges.
export const CHAT_ROOMS = Object.freeze(new Set([CHAT_WORLD_ROOM, ...Array.from({ length: CHAT_REGION_COUNT }, (_, i) => chatRegionRoom(i)), ...HUB_SHARD_ROOMS, ...REGION_SHARD_ROOMS, ...Object.keys(CHAT_LANGS).map(chatLangRoom), CHAT_TRADE_ROOM, CHAT_LFG_ROOM]));
// A line naming any other channel is refused whole, so a party line never falls through to the room's own fan.
export const CHAT_LINE_CHANNELS = Object.freeze(['party', 'guild', 'staff', 'whisper']);
export const WHISPER_TO_MAX = 48;
// The client gates incoming party lines on this same number (partyChatInGate).
export const PARTY_CHAT_ROOM_HZ_MAX = 40;
// The client gates incoming guild lines on this same number (guildChatInGate).
export const GUILD_CHAT_ROOM_HZ_MAX = 40;

// The hub is the world channel's room: friendships, requests, presence, and parties live in its storage alone.
// One tab per account is online: a hub hello with cl 1 claims the seat and closes its other tabs (CLOSE_REPLACED).
// A hello without cl is refused while another tab holds the seat.
export const SEAT_ELSEWHERE = 'online in another tab, window or device';
// The words are shown by older builds as sent, and a close reason is at most 123 bytes.
export const REALM_DOOR_WORD = 'this game is out of date. Update it to play online (restart the app, or reload the page)';
export const SOCIAL_ROOM = CHAT_WORLD_ROOM;
export const isSocialRoom = (key) => String(key ?? '') === SOCIAL_ROOM || isHubShard(key);
export const SOCIAL_HZ_MAX = 2;
export const SOCIAL_ROOM_HZ_MAX = 64;
export const PARTY_HZ_MAX = 2;
export const PARTY_SEND_MS = 1000;
// A mark carries exactly {px, py, fx, fy, h, m, tv}: the name is the relay's, read off the verified token.
export const TRAV_SEND_MIN_MS = 10_000;
export const TRAV_KEEPALIVE_MS = 120_000;
export const TRAV_STALE_MS = 300_000;
// Set to half the floor the client keeps, so an honest frame is never dropped on clock skew.
export const TRAV_HUB_MIN_MS = TRAV_SEND_MIN_MS / 2;
export const TRAV_ROOM_HZ_MAX = 20;
export const TRAV_IN_HZ_MAX = TRAV_ROOM_HZ_MAX;
export const TRAV_WELCOME_MAX = 256;
export const TRAV_MODES = Object.freeze(['foot', 'horse', 'cart', 'ship']);
export const QUEST_SEND_MS = 10_000;
export const FRIENDS_MAX = 64;
export const PENDING_MAX = 32;
// The rates derived from this size move with it, and so does the relay version: an older client refuses a
// larger party.
export const PARTY_MAX = 8;
export const PARTY_INVITES_MAX = 8;
export const INVITE_TTL_MS = 120_000;
export const PARTY_OFFLINE_MS = 5 * 60 * 1000;
export const ACCOUNT_TABS_MAX = 8;
export const PARTY_LOC_MAX = 32;
// The wire keeps its own copy of the bounty id law (bountyId in guilds/bountyBoard.js), so the relay bundle
// imports no game system.
export const BOUNTY_POSE_MAX = 8;
export const BOUNTY_POSE_LV_MAX = 99;
export const BOUNTY_POSE_ID_RE = /^\d{1,7}\.\d{1,3}\.\d{1,3}\.[0-3]\.\d{1,2}$/;
export const BOUNTY_POSE_KILLS_MAX = 99;
export const BOUNTY_POSE_MINUTE_MAX = 0x7fffffff;
export const PARTY_FX_MAX = 8;
export const PARTY_FX_NAME_MAX = 24;
export const PARTY_FX_ROUNDS_MAX = 9999;
export const SOCIAL_ERROR_MAX = 120;
export const MAP_PIXELS_X = 1000;
export const MAP_PIXELS_Y = 500;
export const SOCIAL_ACTS = Object.freeze({
  'friend.request': 'target', 'friend.accept': 'acct', 'friend.decline': 'acct', 'friend.cancel': 'acct', 'friend.remove': 'acct',
  'party.invite': 'target', 'party.accept': 'party', 'party.decline': 'party', 'party.leave': '', 'party.kick': 'acct',
  'party.lead': 'acct', 'honor.buy': 'reward', 'honor.friends': '',
});
// Every note is a code the client puts words to (net/social.js noteText); the relay writes no chat line.
export const NOTE_CODES = Object.freeze(['friend.requested', 'friend.accepted', 'party.invited', 'party.declined', 'party.joined', 'party.left', 'party.kicked', 'party.leader', 'party.lapsed']);
export const SOCIAL_KINDS = Object.freeze(['state', 'presence', 'party', 'invite', 'note', 'error', 'honor', 'honor-shop', 'honor-friends']);

export const SOCIAL_REPEAT_MS = 60_000;
export const ACCOUNT_IDLE_MS = 30 * 24 * 3600 * 1000;
export const ACCOUNT_SWEEP_MS = 6 * 3600 * 1000;
export const SWEEP_STEP_MS = 60_000;
export const SWEEP_PAGE = 128;
export const SOCIAL_IN_HZ_MAX = SOCIAL_ROOM_HZ_MAX;
export const socialInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SOCIAL_IN_HZ_MAX);
export const NOTE_IN_HZ_MAX = 10;
export const noteInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, NOTE_IN_HZ_MAX);
export const PARTY_IN_HZ_MAX = PARTY_HZ_MAX * (PARTY_MAX - 1);
export const partyInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PARTY_IN_HZ_MAX);
export const QUEST_ROOM_BYTES_PER_S = 4 * 1024 * 1024;
export const questInGate = (at, nowMs) => (at != null && nowMs - at < QUEST_HUB_MIN_MS ? { at, pass: false } : { at: nowMs, pass: true });

export const INBOUND_FRAME_MAX = WORLD_FRAME_MAX + ROSTER_MAX * MAX_FRAME_BYTES;

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const uint = (v, max) => (finite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : null);
const worldPixelIn = (v) => (finite(v) ? Math.max(1 - WORLD_PIXEL_BOUND, Math.min(WORLD_PIXEL_BOUND - 1, Math.floor(v))) : null);
const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{8,64}$/;
// The body bound equals TOKEN_BODY_MAX in identityToken.js, which also owns the version prefix, so it is not
// spelled here.
const TOKEN_RE = /^[A-Za-z0-9]{1,8}\.[A-Za-z0-9_-]{1,864}\.[A-Za-z0-9_-]{1,128}$/;

export const FALLBACK_NAME = 'Traveller';

// INVISIBLE is declared below, so this runs only after the module has loaded. The relay and the client both run it.
// Idempotent: a name the filter allows comes out unchanged.
export function sanitizeName(name) {
  let s = '';
  for (const ch of String(name ?? '')) {
    const c = ch.codePointAt(0);
    if (c < 32 || (c >= 0x7f && c <= 0x9f) || (c >= 0xd800 && c <= 0xdfff) || INVISIBLE.test(ch)) continue;
    s += ch;
  }
  s = s.trim().slice(0, NAME_MAX);
  if (!s) return FALLBACK_NAME;
  return nameAllowed(s) ? s : FALLBACK_NAME;
}

const INVISIBLE = /[\p{Cf}\uFE00-\uFE0E\u{E0100}-\u{E01EF}]/u;
const EMOJI_PICTO = /\p{Extended_Pictographic}/u;
const EMOJI_TAIL = /[\uFE0F\u20E3\u{1F3FB}-\u{1F3FF}]/u;

export function visibleText(text) {
  let s = '';
  const cps = [...String(text ?? '')];
  let inEmoji = false;
  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const c = ch.codePointAt(0);
    // A zero width joiner is left only between two pictographs; anywhere else it is invisible and goes.
    if (c === 0x200d) {
      if (inEmoji && i + 1 < cps.length && EMOJI_PICTO.test(cps[i + 1])) s += ch;
      continue;
    }
    if (c < 32 || (c >= 0x7f && c <= 0x9f) || (c >= 0xd800 && c <= 0xdfff) || INVISIBLE.test(ch)) continue;
    s += ch;
    inEmoji = EMOJI_PICTO.test(ch) || (inEmoji && EMOJI_TAIL.test(ch));
  }
  return s.replace(/(\p{M}{3})\p{M}+/gu, '$1');
}

// Idempotent, and run by both the client and the relay, so a line from a modified client is cleaned anyway.
export function sanitizeChat(text) {
  let s = visibleText(text).replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
  // Cutting at the bound can leave a tail a second pass would take, so it is trimmed here to stay idempotent.
  while (/[\uD800-\uDBFF]$/.test(s) || s.endsWith('\u200d')) s = s.slice(0, -1);
  return contentOn('chatFilter') ? maskText(s.trim()) : s.trim();
}

export const wordsLine = (line) => maskText(visibleText(String(line ?? '').replace(/\t/g, ' ')).replace(/\s+/g, ' ').trim());

export function foldBlankLines(lines) {
  const out = [];
  for (const line of lines) {
    if (!line && (!out.length || out[out.length - 1] === '')) continue;
    out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

export const isChatRoom = (key) => CHAT_ROOMS.has(String(key ?? ''));
export const isRegionRoom = (key) => isChatRoom(key) && String(key).startsWith(CHAT_REGION_PREFIX);

// The key is a map id, not a prefix: a client can name any room, and a world room stores up to WORLD_FRAME_MAX for
// WORLD_TTL_MS. Ten digits is the unsigned 32-bit bound of a real map id.
// Room keys: dungeon:m<mapId> with an optional .m or .s size tag, and interior:m<mapId>.<buildingKey>, with no
// zeros first.
const WORLD_ROOM = new RegExp(`^(?:dungeon:m[1-9]\\d{0,9}(?:\\.[ms])?|interior:m[1-9]\\d{0,9}\\.[1-9]\\d{0,7})$`);
export const isWorldRoom = (key) => WORLD_ROOM.test(String(key ?? ''));
// One home for both ends: roomKeyFor mints the tag and WORLD_ROOM admits it.
export const DUNGEON_ROOM_TAGS = Object.freeze({ medium: '.m', small: '.s' });
export const dungeonRoomTag = (size) => (Object.hasOwn(DUNGEON_ROOM_TAGS, size) ? DUNGEON_ROOM_TAGS[size] : '');
// A cell has no host: the player who spawned an enemy streams it, and a blow on that enemy goes to its owner
// as a hit.
const CELL_ROOM = /^world:-?\d{1,3},-?\d{1,3}$/;
export const isCellRoom = (key) => CELL_ROOM.test(String(key ?? ''));
export const streamsFoes = (key) => isWorldRoom(key) || isCellRoom(key);
// Poses in these rooms are in MapsFile's frame (40 units to the meter); other rooms use scene meters, and
// heights always do.
export const POSE_NATIVES_PER_M = 40;
export const nativePoseRoom = (key) => isCellRoom(key) || isBattleRoom(key) || !!privateInteriorOf(key);
// A hello in a ground room says its ground number (gl), and the relay refuses less or none while groundGate is on.
// A change to the ground moves this number, and RELAY_VERSION with it. 2: the baked river carving (world/erosionField.js).
// 3: cliffs and pass lanes (world/cliffForms.js). 4: the walked floor on the drawn surface's triangles, not a bilinear
// blend (world/terrainHeightWorld.js). 5: the river rebake and graded bridge approaches (world/terrainGen.js).
// 6: rock formations seated on the ground past the map pixel's edge (world/pixelBuild.js).
export const GROUND_LAW = 6;
export const GROUND_LAW_WIRE_MAX = 65535;
export const groundRoom = (key) => isLayered(key) || nativePoseRoom(key);
// A close reason is at most 123 bytes, so the words for the player ride the error frame before it.
export const GROUND_OLD_REASON = 'old ground';
// A room that streams enemies takes gv in the hello, and the relay vouches for it on every enemy frame it fans
// (g 1).
export const GRANT_HELLO_LAW = 1;
export const GRANT_HELLO_LAW_WIRE_MAX = 65535;
export const LEASE_WIRE_MAX = 256;
export const GRANT_OLD_REASON = 'old grants';
// A coarse node refuses a cell hello that says less or none for cv: a page without halos would open one into
// its own object.
export const CELL_HELLO_LAW = 1;
export const CELL_HELLO_LAW_WIRE_MAX = 65535;
export const CELL_OLD_REASON = 'old cells';
// This number moves, and RELAY_VERSION with it, when the item law takes a piece an older law refuses.
export const LOOT_HELLO_LAW = 1;
export const LOOT_HELLO_LAW_WIRE_MAX = 65535;
export const lootRoom = (key) => streamsFoes(key);
export const LOOT_OLD_REASON = 'old loot';
// A room is still its key everywhere; the Worker picks the object, key#n for a copy, up to LAYERS_MAX.
// The object learns its layer from the Worker's header, never from the page.
export const LAYERS_MAX = 8;
export const LAYER_HEADER = 'x-df-layer';
export const LAYER_FULL_HEADER = 'x-df-full';
export const LAYER_ASK_HEADER = 'x-df-ask';
export const LAYER_EMPTY_HEADER = 'x-df-empty';
export const LAYER_LAST_HEADER = 'x-df-last';
export const isLayered = (key) => isCellRoom(key) || isWorldRoom(key);
export const layerOf = (v) => { const s = String(v ?? ''); return /^[1-9]$/.test(s) && Number(s) < LAYERS_MAX ? Number(s) : 0; };
export const layerName = (key, ly) => (ly > 0 ? `${key}#${ly}` : key);
export const hitOwnerOf = (data) => (data && typeof data.to === 'string' && ID_RE.test(data.to) ? data.to : null);
// The range equals POISON_START_VALUE and its variants in afflictions/poisons.js, so the relay bundle imports
// no system.
export const HIT_POISON_MIN = 128;
export const HIT_POISON_MAX = 139;
export const hitPoisonOf = (data) => (data && Number.isInteger(data.pt) && data.pt >= HIT_POISON_MIN && data.pt <= HIT_POISON_MAX ? data.pt : null);
export const HIT_CLASS_K_MAX = 175;
export function hitClassField({ k = 0, back = false, weak = false } = {}) {
  const kk = Math.max(0, Math.min(HIT_CLASS_K_MAX, Math.round((Number(k) || 0) * 100)));
  return kk + (back ? 1000 : 0) + (weak ? 2000 : 0);
}
export function hitClassOf(data) {
  const v = data?.wc;
  if (!Number.isInteger(v) || v < 0 || v >= 4000 || v % 1000 > HIT_CLASS_K_MAX) return null;
  return { k: (v % 1000) / 100, back: Math.floor(v / 1000) % 2 === 1, weak: v >= 2000 };
}
const HIT_SPELL_RANGE_TYPES = Object.freeze([0, 1, 2, 3, 4]);
// A strike spell is at most what the spellmaker makes: these are the tops of SPINNER_RANGES (magic/spellMaker.js; the
// relay bundle imports no system, and netProbe.mjs checks the two agree). The *PerLevel fields are divisors, so a
// larger one only weakens a spell (Fenrik's Door Jam carries 25) and they keep the wire's own bound.
export const HIT_SPELL_SETTING_TOPS = Object.freeze({
  durationBase: 120, durationMod: 60, chanceBase: 100, chanceMod: 100,
  magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 100, magnitudeLevelHigh: 100,
});
export const MAX_SCALING_LEVEL_WIRE_MAX = 100;
export const validMaxScalingLevel = (v) => v === undefined || v === null || v === 0
  || (Number.isInteger(v) && v >= 1 && v <= MAX_SCALING_LEVEL_WIRE_MAX);
const DUR_BASE_CAP_WIRE_KEYS = new Set(['0,255', '1,0', '1,1', '1,2', '18,255', '19,255', '52,255', '53,255']);
const isClassicMagWireEffect = (type, sub) => type === 7 || type === 9 || (type === 11 && sub <= 7) || (type >= 56 && type <= 63);
export const withinSpellmaker = (spell) => !!spell && validMaxScalingLevel(spell.maxScalingLevel)
  && Array.isArray(spell.effects)
  && spell.effects.length > 0
  && spell.effects.every((e) => {
    if (!e || !Object.entries(HIT_SPELL_SETTING_TOPS).every(([k, top]) => (e[k] ?? 0) >= 0 && (e[k] ?? 0) <= top)) return false;
    if ((e.magnitudeBaseLow ?? 0) > (e.magnitudeBaseHigh ?? 0)) return false;
    if ((e.magnitudeLevelBase ?? 0) > (e.magnitudeLevelHigh ?? 0)) return false;
    const sub = (e.subType ?? -1) & 0xff;
    const key = `${e.type},${sub}`;
    if ((e.durationBase ?? 0) + (e.durationMod ?? 0) > 120) return false;
    if (DUR_BASE_CAP_WIRE_KEYS.has(key) && (e.durationBase ?? 0) > 60) return false;
    if (e.ramp && (e.type !== 1 || sub > 2 || (e.durationBase ?? 0) < 5)) return false;
    if (key === '20,255' && (e.chanceBase ?? 0) > 50) return false;
    if (isClassicMagWireEffect(e.type, sub)) return (e.magnitudeBaseLow ?? 0) <= 100 && (e.magnitudeBaseHigh ?? 0) <= 100;
    return (e.magnitudeBaseHigh ?? 0) + 4 * (e.magnitudeLevelHigh ?? 0) <= 500;
  });
export function hitSpellOf(data) {
  if (!data || data.sp == null) return null;
  const spell = castSpellOf(data.sp, HIT_SPELL_RANGE_TYPES);
  const level = Number.isInteger(data.lv) && data.lv >= 1 && data.lv <= CAST_LEVEL_MAX ? data.lv : null;
  if (!spell || level === null || !withinSpellmaker(spell)) return null;
  const capped = spell.maxScalingLevel ? Math.min(level, spell.maxScalingLevel) : level;
  return { spell, level: capped };
}
/**
 * One bound per peer hit frame: its blow (`dmg`) and its strike spell's damage share `max`, which an honest top spell
 * (9,300 at level 30) fits. A damage-over-time round comes later and is one write bounded alone. A peer's kill
 * (Disintegrate) is no kill at the owner: its write counts here like any other, and the door takes it as a blow.
 * @param {number} blow
 * @param {number} max
 * @returns {(n: number, o?: { round?: boolean }) => number}
 */
export function peerFrameBudget(blow, max) {
  let left = Math.max(0, max - Math.max(0, Number(blow) || 0));
  return (n, o) => {
    if (o?.round) return Math.min(n, max);
    const d = Math.min(Math.max(0, n), left);
    left -= d;
    return d;
  };
}
export function hitSpellFields(record, level) {
  if (!record || typeof record !== 'object' || !validMaxScalingLevel(record.maxScalingLevel)) return null;
  const cap = Number.isInteger(record.maxScalingLevel) && record.maxScalingLevel >= 1 ? record.maxScalingLevel : null;
  const sp = castSpellOf({
    name: String(record.name ?? ''), element: record.element, rangeType: record.rangeType, icon: 0,
    ...(cap !== null ? { maxScalingLevel: cap } : {}),
    effects: (Array.isArray(record.effects) ? record.effects : []).filter((e) => e && Number.isInteger(e.type) && e.type >= 0),
  }, HIT_SPELL_RANGE_TYPES);
  if (!sp) return null;
  const rawLv = Math.max(1, Math.trunc(Number(level) || 1));
  return { sp, lv: Math.min(CAST_LEVEL_MAX, cap !== null ? Math.min(rawLv, cap) : rawLv) };
}
export const whoIdOf = (m) => (m && typeof m.id === 'string' && ID_RE.test(m.id) ? m.id : null);
// A cell frame comes from anyone and mints an enemy per record, so it carries at most CELL_FRAME_RECORDS_MAX
// records.
export const CELL_FRAME_RECORDS_MAX = 64;
export const CELL_LOOSE_PUPPETS = 4;
export const CELL_PUPPETS_MAX = 8 + CELL_LOOSE_PUPPETS;
export const CELL_WATCH_PUPPETS_MAX = 10;
export const FOE_SEQ_MAX = 1e9;
export const FOE_HEALTH_MAX = 1e5;
export const SHARED_EFFECTS_MAX = 64;
export const FOE_LEVEL_MAX = 100;
export const CHAMPION_TRAIT_MAX = 15;
export const REVENANT_NAME_MAX = 64;
// Matches mintResident in systems/livingWorld/census.js: L<mapId>.<roll><slot>, with ~<cycle> after it for a
// newcomer.
export const LIVING_ID_RE = /^L\d{1,10}\.[tw]?\d{1,6}(?:~\d{1,9})?$/;
// Equals WIRE_LAND_MS in ai/puppetBlows.js.
export const FOE_WINDUP_MS = 3000;
export const FOE_WINDUP_REACH = 64;
// This file names none of the adaptations; FOE_ADAPT_MAX follows ADAPT_MAX in revenants/revenantFeud.js.
export const FOE_ADAPT_MASK_MAX = 0xffff;
export const FOE_ADAPT_MAX = 3;
export const FOE_WEAK_MAX = 13;
export const FOE_KIT_MOVE_MAX = 63;   // bestiary/moves.js MOVE_WIRE_MAX
export const FOE_BLOWS_MIN = 1000;
// A mask over BOSS_TRAITS in characters/bossTraits.js, held equal to its BOSS_TRAIT_MASK_MAX; the relay bundle
// carries no game system.
export const FOE_TRAITS_MAX = 0x7ff;
export const FOE_BLOWS_MAX = 4000;
const bitsOf = (v) => { let n = 0; for (let x = v; x; x &= x - 1) n++; return n; };
// A u16 in MobileTypes' own space, where a mod's enemies join the classic 0-42 and 128-146.
export const FOE_TYPE_MAX = 0xffff;
export const SPELL_INDEX_MAX = 0xffff;
/** An enemy's Attunement, element * 4 + stacks (combat/balance/spellArmor.js ATTUNE_WIRE_MAX). */
export const FOE_ATTUNE_MAX = 19;
// A record with any present field outside its law is refused whole, never half landed.
export function validFoeRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  if (!Number.isInteger(r.i) || r.i < 0 || r.i > FOE_SEQ_MAX) return null;
  const out = { i: r.i };
  if (r.t !== undefined) { if (!Number.isInteger(r.t) || r.t < 0 || r.t > FOE_TYPE_MAX) return null; out.t = r.t; }
  // wrc is the Wererat's spent call; sm marks a summoned body.
  for (const k of ['x', 'd', 'm', 'z', 'bw', 'rl', 'cth', 'wrc', 'sm']) if (r[k] !== undefined) { if (r[k] !== 0 && r[k] !== 1) return null; out[k] = r[k]; }
  if (r.cwa !== undefined) { if (!intIn(r.cwa, 1, 4)) return null; out.cwa = r.cwa; }
  if (r.crs !== undefined) { if (!intIn(r.crs, 0, 24)) return null; out.crs = r.crs; }
  if (r.bt !== undefined) { if (!Number.isInteger(r.bt) || r.bt < 0 || r.bt > FOE_TRAITS_MAX) return null; out.bt = r.bt; }
  if (r.bv !== undefined) { if (!Number.isInteger(r.bv) || r.bv < 0 || r.bv > 100) return null; out.bv = r.bv; }
  if (r.at !== undefined) { if (!intIn(r.at, 0, FOE_ATTUNE_MAX)) return null; out.at = r.at; }
  if (r.f !== undefined) {
    if (!Array.isArray(r.f) || r.f.length !== 3 || !r.f.every(Number.isFinite)) return null;
    if (Math.abs(r.f[0]) > POSE_BOUND || Math.abs(r.f[2]) > POSE_BOUND || Math.abs(r.f[1]) > POSE_Y_BOUND) return null;
    out.f = [r.f[0], r.f[1], r.f[2]];
  }
  if (r.y !== undefined) { if (!Number.isFinite(r.y)) return null; out.y = wrapAngle(r.y); }
  if (r.h !== undefined) { if (!Number.isFinite(r.h) || r.h < 0 || r.h > FOE_HEALTH_MAX) return null; out.h = r.h; }
  if (r.k !== undefined) { if (!Number.isFinite(r.k) || r.k < 1 || r.k > FOE_HEALTH_MAX) return null; out.k = r.k; }
  if (r.a !== undefined) { if (!Number.isInteger(r.a) || r.a < 0 || r.a >= 2 ** 31) return null; out.a = r.a; }
  if (r.g !== undefined) { if (typeof r.g !== 'string' || !(r.g === '' || r.g === '.' || ID_RE.test(r.g))) return null; out.g = r.g; }
  if (r.l !== undefined) { if (!Number.isInteger(r.l) || r.l < 0 || r.l > FOE_LEVEL_MAX) return null; out.l = r.l; }
  if (r.c !== undefined) { if (!Number.isInteger(r.c) || r.c < 0 || r.c > 0xffff) return null; out.c = r.c; }
  if (r.s !== undefined) { if (!Number.isInteger(r.s) || r.s < 0 || r.s > SPELL_INDEX_MAX) return null; out.s = r.s; }
  for (const k of ['u', 'b']) if (r[k] !== undefined) { if (typeof r[k] !== 'string' || !(r[k] === '' || r[k] === '.' || ID_RE.test(r[k]))) return null; out[k] = r[k]; }
  if (r.o !== undefined) { if (!Number.isInteger(r.o) || r.o < 0 || r.o > 255) return null; out.o = r.o; }
  if (r.cp !== undefined) { if (!Number.isInteger(r.cp) || r.cp < 0 || r.cp > CHAMPION_TRAIT_MAX) return null; out.cp = r.cp; }
  if (r.gr !== undefined) { if (!Array.isArray(r.gr) || r.gr.length !== 2 || !Number.isSafeInteger(r.gr[0]) || r.gr[0] < 0 || r.gr[0] > 0x7fffffff || !Number.isInteger(r.gr[1]) || r.gr[1] < 0 || r.gr[1] > 23) return null; out.gr = [r.gr[0], r.gr[1]]; }
  if (r.gg !== undefined) { if (!Number.isInteger(r.gg) || r.gg < 0 || r.gg > 7) return null; out.gg = r.gg; }
  if (r.nm !== undefined) { if (typeof r.nm !== 'string' || !r.nm.length || r.nm.length > REVENANT_NAME_MAX || /[\u0000-\u001f\u007f]/.test(r.nm)) return null; out.nm = r.nm; }
  if (r.yd !== undefined) { if (r.yd !== 1) return null; out.yd = 1; }
  if (r.ex !== undefined) { if (r.ex !== 1) return null; out.ex = 1; }
  if (r.sp !== undefined) { if (r.sp !== 1) return null; out.sp = 1; }
  if (r.n !== undefined) { if (!Number.isInteger(r.n) || r.n < 2 || r.n > PARTY_MAX) return null; out.n = r.n; }
  if (r.e !== undefined) { if (typeof r.e !== 'string' || !ID_RE.test(r.e)) return null; out.e = r.e; }
  if (r.it !== undefined) {
    if (!out.e || r.d !== 0 || !Array.isArray(r.it) || r.it.length > 64) return null;
    out.it = r.it;
  }
  if (r.v !== undefined) { if (typeof r.v !== 'string' || !ID_RE.test(r.v) || r.d !== 1) return null; out.v = r.v; }
  if (r.bg !== undefined) { if ((r.bg !== 1 && r.bg !== 2) || r.d !== 1) return null; out.bg = r.bg; }
  if (r.j !== undefined || r.q !== undefined) {
    if (typeof r.j !== 'string' || !ID_RE.test(r.j) || r.d !== 1 || !Number.isInteger(r.q) || r.q < 0 || r.q > 100) return null;
    out.j = r.j; out.q = r.q;
  }
  if (r.w !== undefined) {
    if (r.w === null) out.w = null;
    else if (Array.isArray(r.w) && r.w.length === 2 && Number.isInteger(r.w[0]) && r.w[0] >= 0 && r.w[0] <= 1023 && Number.isInteger(r.w[1]) && r.w[1] >= 0 && r.w[1] <= 255) out.w = [r.w[0], r.w[1]];
    else return null;
  }
  if (r.ls !== undefined) { if (!Number.isInteger(r.ls) || r.ls < 0 || r.ls > 0xffffffff) return null; out.ls = r.ls; }
  if (r.lw !== undefined) {
    if (!Array.isArray(r.lw) || r.lw.length > WORN_PIECES_MAX) return null;
    const lw = [];
    for (const it of r.lw) {
      if (!Array.isArray(it) || it.length !== 6 || !it.every(Number.isInteger)) return null;
      const [slot, g, t, m, d, v] = it;
      if (slot < 0 || slot >= WORN_PIECES_MAX || g < 0 || g >= LOOK_GROUPS.length || t < 0 || t > 65535 || m < -1 || m > 4095 || d < -1 || d > 4095 || v < -1 || v > 4095) return null;
      lw.push([slot, g, t, m, d, v]);
    }
    out.lw = lw;
  }
  if (r.la !== undefined) {
    if (!out.lw || !Array.isArray(r.la) || r.la.length > out.lw.length) return null;
    const la = [];
    let last = -1;
    for (const it of r.la) {
      if (!Array.isArray(it) || it.length !== 4 || !it.every(Number.isInteger) || it[0] <= last || it[0] >= out.lw.length) return null;
      last = it[0];
      const piece = out.lw[it[0]];
      const ap = validWireAppearance({ templateIndex: piece[2], group: LOOK_GROUPS[piece[1]] }, it.slice(1));
      if (ap) la.push([it[0], ...ap]);
    }
    if (la.length) out.la = la;
  }
  if (r.wk !== undefined || r.wy !== undefined || r.wl !== undefined || r.wo !== undefined || r.wp !== undefined || r.wn !== undefined) {
    if (!Number.isInteger(r.wk) || r.wk < 0 || r.wk > 127 || (r.wk & 7) > 6) return null;
    if (!Number.isInteger(r.wn) || r.wn < 0 || r.wn > 255) return null;
    if (!Number.isFinite(r.wy) || !Number.isInteger(r.wl) || r.wl < 0 || r.wl > FOE_WINDUP_MS) return null;
    if (!Array.isArray(r.wo) || r.wo.length !== 3 || !r.wo.every(Number.isFinite)) return null;
    if (Math.abs(r.wo[0]) > POSE_BOUND || Math.abs(r.wo[2]) > POSE_BOUND || Math.abs(r.wo[1]) > POSE_Y_BOUND) return null;
    out.wk = r.wk; out.wy = wrapAngle(r.wy); out.wl = r.wl; out.wo = [r.wo[0], r.wo[1], r.wo[2]]; out.wn = r.wn;
    if (r.wp !== undefined) { if (!Number.isFinite(r.wp) || r.wp < 0 || r.wp > FOE_WINDUP_REACH) return null; out.wp = r.wp; }
    // The bestiary kit (ai/puppetBlows.js): a kit move's index (bestiary/moves.js MOVE_WIRE) and a pattern's seed. A
    // reader that does not know them still has `wk`, the classic shape the move stands for.
    if (r.wm !== undefined) { if (!Number.isInteger(r.wm) || r.wm < 0 || r.wm > FOE_KIT_MOVE_MAX) return null; out.wm = r.wm; }
    if (r.wz !== undefined) { if (!Number.isInteger(r.wz) || r.wz < 0 || r.wz > 0xffffffff) return null; out.wz = r.wz; }
  } else if (r.wm !== undefined || r.wz !== undefined) return null;
  if (r.ws !== undefined) { if (r.ws !== 1 && r.ws !== 2) return null; out.ws = r.ws; }
  if (r.ad !== undefined) { if (!Number.isInteger(r.ad) || r.ad < 1 || r.ad > FOE_ADAPT_MASK_MAX || bitsOf(r.ad) > FOE_ADAPT_MAX) return null; out.ad = r.ad; }
  if (r.wq !== undefined) { if (!Number.isInteger(r.wq) || r.wq < 0 || r.wq > FOE_WEAK_MAX) return null; out.wq = r.wq; }
  if (r.p2 !== undefined) { if (r.p2 !== 1) return null; out.p2 = 1; }
  if (r.rt !== undefined) { if (!Number.isInteger(r.rt) || r.rt < 0 || r.rt > FOE_SEQ_MAX) return null; out.rt = r.rt; }
  if (r.rb !== undefined) { if (!Number.isInteger(r.rb) || r.rb < FOE_BLOWS_MIN || r.rb > FOE_BLOWS_MAX) return null; out.rb = r.rb; }
  if (r.lr !== undefined) { if (typeof r.lr !== 'string' || !LIVING_ID_RE.test(r.lr)) return null; out.lr = r.lr; }
  // E4: Sifrit's beat (systems/sifrit/sifritBeat.js validBeat): step, start on the shared clock mod 2^30, seed, flags 0-3.
  if (r.sd !== undefined) { const v = r.sd; if (!Array.isArray(v) || v.length !== 4 || !v.every(Number.isInteger) || v[0] < 0 || v[0] > 1e6 || v[1] < 0 || v[1] >= 2 ** 30 || v[2] < 0 || v[2] > 0xffffffff || v[3] < 0 || v[3] > 3) return null; out.sd = [v[0], v[1], v[2], v[3]]; }
  return out;
}

// The relay serves a room's stored bytes back unparsed for WORLD_TTL_MS, so one bad record would poison every
// joiner.
// A field outside its law refuses the record whole.
/** @param {*} sf */
export const TEAM_NAME_MAX = 32;

export function validSharedFoe(sf) {
  if (!sf || typeof sf !== 'object' || Array.isArray(sf)) return null;
  const out = {};
  if (sf.feet !== undefined) {
    if (!Array.isArray(sf.feet) || sf.feet.length !== 3 || !sf.feet.every(finite)) return null;
    if (Math.abs(sf.feet[0]) > POSE_BOUND || Math.abs(sf.feet[2]) > POSE_BOUND || Math.abs(sf.feet[1]) > POSE_Y_BOUND) return null;
    out.feet = [sf.feet[0], sf.feet[1], sf.feet[2]];
  }
  if (sf.yaw !== undefined) { if (!finite(sf.yaw)) return null; out.yaw = wrapAngle(sf.yaw); }
  for (const k of ['health', 'maxHealth', 'magicka', 'fatigue']) {
    if (sf[k] === undefined) continue;
    if (!finite(sf[k]) || sf[k] < -FOE_HEALTH_MAX || sf[k] > FOE_HEALTH_MAX) return null;
    out[k] = sf[k];
  }
  if (sf.died !== undefined && sf.died !== null) { if (!finite(sf.died)) return null; out.died = sf.died; }
  if (sf.mobileType !== undefined) { if (!Number.isInteger(sf.mobileType) || sf.mobileType < 0 || sf.mobileType > FOE_TYPE_MAX) return null; out.mobileType = sf.mobileType; }
  if (sf.gender !== undefined && sf.gender !== null) { if (typeof sf.gender !== 'string' || sf.gender.length > 16) return null; out.gender = sf.gender; }
  for (const k of ['team', 'mobileTeam']) {
    if (sf[k] === undefined) continue;
    if (typeof sf[k] !== 'string' || sf[k].length > TEAM_NAME_MAX) return null;
    out[k] = sf[k];
  }
  for (const k of ['dead', 'hostile', 'encountered', 'wabbajackActive', 'specialTransformationCompleted', 'wereratCalled', 'summoned']) if (sf[k] !== undefined) out[k] = !!sf[k];
  if (sf.bg !== undefined) { if ((sf.bg !== 1 && sf.bg !== 2) || !sf.dead) return null; out.bg = sf.bg; }
  if (sf.anchor !== undefined) out.anchor = sf.anchor;
  if (sf.activeEffects !== undefined) {
    if (!Array.isArray(sf.activeEffects)) return null;
    out.activeEffects = sf.activeEffects.filter((a) => a && typeof a === 'object' && !Array.isArray(a)).slice(0, SHARED_EFFECTS_MAX);
  }
  return out;
}

export const POSE_FAN_MAX = 32;

// POSE_FAR_SHARE equals POSE_HZ_MIN * GAP_MAX_MS / 1000, the largest share that keeps far peers walking.
export const POSE_FAR_SHARE = 4;

// KEEPALIVE_FAN_MS is a fraction of this, so the two must never be tuned apart.
export const HEARTBEAT_MS = 20000;
export const PING_MS = HEARTBEAT_MS / 4;
export const FOES_FULL_MS = 2000;
export const FOES_STALE_MS = 3 * FOES_FULL_MS;
export const FOES_FIRST_MS = FOES_FULL_MS / 2;
export const FOES_UNHEARD_MS = FOES_STALE_MS - FOES_FULL_MS;
export const foesFrameFull = (data) => data?.full === 1 || Number.isInteger(data?.lc);
export const foesFrameHandsOn = (data) => Array.isArray(data?.f) && data.f.some((r) => typeof r?.e === 'string' && r.e !== '');
export const KEEPALIVE_FAN_MS = HEARTBEAT_MS / 2;

// Bump this with every relay-changing slice. The welcome carries it as v, and a client built against another
// version says so on the console.
// The mn frame exists only in a mine's own dungeon room, and a page enters a mine once its relay says
// MINE_RELAY_MIN.
// An `ef` frame (Engine Fall) is said only to a relay at ENGINE_RELAY_MIN.
// A parked royal wagon (kind code 3) and a sixth rider travel only to a relay at ROYAL_WAGON_RELAY_MIN.
// world282: RP-ROLLS' rpr frame. world284: the relay asks the account service who owns a Royal Caravan
// (server/src/world/royalDeed.js) and strips the royal kind of an account that owns none. world285: the royal ride,
// the `cw` frame (a guest asks where the royal caravan stands) and guests let back into a royal on the road.
// world286: a cavern mine's rock walls and reached halls (MINE_CAVERN_RELAY_MIN, src/net/mine/mineWire.js). world287: a
// cavern's hall kit (hall kinds, holes and wall slots at their floors' heights), which the relay builds the same plan
// from. world288: that plan from engine-independent maths, with walkable ramps, and a cavern's words worked only from a
// page that builds it (MINE_CAVERN_PLAN in its hello). world289: the relay runs Vaskarra, the cavern boss, in a cavern's
// den (`den` and `bp` words, `boss` in the state, `b1.` receipts; MINE_WIDOW_RELAY_MIN, server/src/world/mineWidow.js).
// world290: the Mining Society's kit ladder - a hello's `mk` (the rung, from the identity token) judged on props, rock
// walls and drills. world291: ground law 2, the bay carved by rivers (world/erosionField.js). world292: ground law 3,
// cliffs and pass lanes (world/cliffForms.js). world293: the bestiary kit (kit moves and seeds on foes, kit ids and
// bounds) and its hidden bosses' `bw` and `bk` frames (BOSS_RELAY_MIN, src/net/bestiary/bossWire.js,
// server/src/world/bossSite.js). world294: the `qf` frame, a party's word on
// a quest file (QF_RELAY_MIN).
// world295: Party and Company chat carry character voices and private typing activity.
// world296: Engine Fall's `ah` word, a fighter's companions and summons striking the Orrery Heart from their own purse
// (ENGINE_ALLY_RELAY_MIN, server/src/world/engineFall.js).
// world297: ground law 4, the walked floor on the drawn surface's triangles (world/terrainHeightWorld.js).
// world300: mine traits - the relay judges a mine's wear, shoring, alarm, strays, waves and lamp ward by the traits it
// rolls from (mine, reset) (MINE_TRAITS_RELAY_MIN, src/net/mine/mineTraits.js).
// world301: depth tiers - cavern plan 3 with Society seals, opened by a socket's rung (`mk`), and tier difficulty
// (MINE_CAVERN_RELAY_MIN, src/net/mine/mineTiers.js).
// world302: mine traits batch B - Gassy, Lava-veined and Abandoned dig, weighted by a mine's climate
// (src/net/mine/mineClimates.js), rotten shoring and the `blast` word (MINE_TRAITS_RELAY_MIN).
// world303: mine situations - the `sit` word and state, rival prospectors, and find receipts (MINE_SITUATIONS_RELAY_MIN).
// world304: something big wakes in a cavern's deep - its waking, and the `big` word (MINE_BIG_RELAY_MIN).
// world305: the trapped surveyor - the `sit` word's lead, home and lost (MINE_SURVEYOR_RELAY_MIN).
// GROUND_LAW 6: seat rock formations on the ground past the map pixel's edge.
// world307: the `coop` frame - a co-op throw asked of a party mate and its answer, routed to `to` (COOP_RELAY_MIN).
export const RELAY_VERSION = 'world307';

function nearSplit(list, from, poseOf, max) {
  const n = list.length;
  const d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = poseOf(list[i]);
    if (!p || !from || !finite(p.x) || !finite(p.z)) { d[i] = Infinity; continue; }
    const dx = p.x - from.x, dz = p.z - from.z;
    d[i] = dx * dx + dz * dz;
  }
  if (max >= n) {
    const idx = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y] || x - y);
    return { near: idx.map((i) => list[i]), far: [] };
  }
  const cut = kthSmallest(Float64Array.from(d), max - 1);
  const nearIdx = [];
  for (let i = 0; i < n; i++) if (d[i] < cut) nearIdx.push(i);
  for (let i = 0; i < n && nearIdx.length < max; i++) if (d[i] === cut) nearIdx.push(i);
  const inNear = new Uint8Array(n);
  for (const i of nearIdx) inNear[i] = 1;
  nearIdx.sort((x, y) => d[x] - d[y] || x - y);
  const far = [];
  for (let i = 0; i < n; i++) if (!inNear[i]) far.push(list[i]);
  return { near: nearIdx.map((i) => list[i]), far };
}
function kthSmallest(a, k) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const pivot = a[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return a[k];
  }
  return a[k];
}

export function nearestFan(list, from, poseOf, max = POSE_FAN_MAX) {
  if (!Array.isArray(list) || list.length <= max) return list;
  return nearSplit(list, from, poseOf, max).near;
}

export function hashKey(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export function poseFan(list, from, poseOf, turn = 0, keyOf = (x) => x?.id, max = POSE_FAN_MAX, share = POSE_FAR_SHARE) {
  if (!Array.isArray(list) || list.length <= max) return list;
  const { near: out, far } = nearSplit(list, from, poseOf, max);
  const bucket = (((turn | 0) % share) + share) % share;
  for (const x of far) if (hashKey(keyOf(x)) % share === bucket) out.push(x);
  return out;
}

export function poseChanged(a, b, eps = 0.01) {
  if (!a || !b) return true;
  return Math.abs(a.x - b.x) > eps || Math.abs(a.y - b.y) > eps || Math.abs(a.z - b.z) > eps
    // Yaw differences are wrapped: the relay keeps the pose wrapped into (-PI, PI], so a player at the seam would
// look moved.
    || Math.abs(wrapAngle(a.yaw - b.yaw)) > eps || Math.abs(a.pitch - b.pitch) > eps || (a.mv | 0) !== (b.mv | 0)
    || (a.wd | 0) !== (b.wd | 0) || (a.an | 0) !== (b.an | 0)
    || (a.am | 0) !== (b.am | 0) || (a.sr | 0) !== (b.sr | 0) || (a.cn | 0) !== (b.cn | 0)
    || (a.rd | 0) !== (b.rd | 0) || (a.rv | 0) !== (b.rv | 0) || (a.rc | 0) !== (b.rc | 0)
    || (a.hs | 0) !== (b.hs | 0)
    || (a.lh | 0) !== (b.lh | 0) || (a.wb | 0) !== (b.wb | 0)
    || (a.dd | 0) !== (b.dd | 0)
    || (a.lc | 0) !== (b.lc | 0)
    || (a.lt | 0) !== (b.lt | 0)
    || (a.hl | 0) !== (b.hl | 0)
    || (a.hk | 0) !== (b.hk | 0) || (a.hu | 0) !== (b.hu | 0)
    || (a.ef | 0) !== (b.ef | 0)
    || (a.cv | 0) !== (b.cv | 0)
    || (a.cl | 0) !== (b.cl | 0) || ((a.cl | 0) > 0 && Math.abs(wrapAngle((a.cw ?? 0) - (b.cw ?? 0))) > eps)
    || (a.ck | 0) !== (b.ck | 0) || (a.cy | 0) !== (b.cy | 0)
    || (a.st | 0) !== (b.st | 0)
    || (a.tq | 0) !== (b.tq | 0) || (a.bp | 0) !== (b.bp | 0) || (a.tn | 0) !== (b.tn | 0)
    || (a.ga | 0) !== (b.ga | 0) || (a.gb | 0) !== (b.gb | 0) || (a.gm | 0) !== (b.gm | 0)
    || talkPoseChanged(a, b)
    || (a.rs | 0) !== (b.rs | 0)
    || (a.gd | 0) !== (b.gd | 0)
    || conjuredChanged(a, b);
}

export const POSE_BATCH_MS = 50;
export const ROSTER_BATCH_MS = 1000;
export const WIRE2_BATCH_MAX = 2 * 256;
export const POSE_DEFAULTS = Object.freeze({ mv: 0, wd: 0, an: 0, as: 0, am: 0, sr: 0, cn: 0, cr: 0, ce: 4, ar: 0, fk: 0 });
export const SLIM_SCENE_STEPS = 100;
export function slimPose(p, key = null) {
  const native = nativePoseRoom(key);
  const out = {};
  for (const k of Object.keys(p)) {
    const v = p[k];
    if (POSE_DEFAULTS[k] === v) continue;
    // A rounding that overflows keeps the value: v * 1e4 is Infinity past about 1.8e304, which JSON writes as null.
    const r = native && (k === 'x' || k === 'z') ? Math.round(v) : k === 'x' || k === 'y' || k === 'z' ? Math.round(v * SLIM_SCENE_STEPS) / SLIM_SCENE_STEPS : k === 'yaw' || k === 'pitch' ? Math.round(v * 1e4) / 1e4 : v;
    out[k] = Number.isFinite(r) ? r : v;
  }
  return out;
}

export function wire2Batch(items) {
  let poses = true;
  for (const s of items) if (s.charCodeAt(0) !== 91) { poses = false; break; }
  if (poses) return `{"t":"poses","l":[${items.join(',')}]}`;
  const f = [];
  let run = [];
  for (const s of items) {
    if (s.charCodeAt(0) === 91) { run.push(s); continue; }
    if (run.length) { f.push(`{"t":"poses","l":[${run.join(',')}]}`); run = []; }
    f.push(s);
  }
  if (run.length) f.push(`{"t":"poses","l":[${run.join(',')}]}`);
  return f.length === 1 ? f[0] : `{"t":"fb","f":[${f.join(',')}]}`;
}

/**
 * @param {boolean} usingRightHand
 * @param {'R'|'L'|null} strikeHand
 */
export const poseHandsOf = (usingRightHand, strikeHand) => ({ ...(usingRightHand ? {} : { lh: 1 }), ...(strikeHand === 'L' ? { ah: 1 } : {}) });

export function validPose(p) {
  if (!p || typeof p !== 'object') return null;
  const { x, y, z, yaw, pitch, mv, wd, an, as, am, sr, cn, cr, ce, ar, bl, fk, rd, rv, rc, hs, lh, ah, wb, dd, hl, lt, lc, hk, hp, hb, hq, hu, uq, cv, cl, cw, ck, cy, cd, st, ga, gb, gm, ts, pl, ab, ef, tq, bp, tt, tn, tg, mt, ew, rs, gd } = p;
  if (![x, y, z, yaw, pitch].every(finite)) return null;
  if (Math.abs(x) > POSE_BOUND || Math.abs(z) > POSE_BOUND || Math.abs(y) > POSE_Y_BOUND) return null;
  // The yaw is wrapped into (-PI, PI], not refused, and a wrapped yaw is unchanged. Pitch is not wrapped.
  // Optional pose fields are left out at their default, so a pose without them serializes to its old bytes.
  return {
    x, y, z, yaw: wrapAngle(yaw), pitch, mv: mv === 2 ? 2 : mv ? 1 : 0,
    wd: wd === 2 ? 2 : wd ? 1 : 0, an: uint(an, 65535) ?? 0, as: uint(as, POSE_STRIKES.length - 1) ?? 0,
    am: am ? 1 : 0, sr: sr ? 1 : 0, cn: uint(cn, 65535) ?? 0, cr: uint(cr, POSE_CAST_RANGES - 1) ?? 0,
    ce: uint(ce, POSE_CAST_ELEMENTS - 1) ?? 4,
    ar: uint(ar, 65535) ?? 0,
    ...(uint(bl, 1) ? { bl: 1 } : {}),
    fk: uint(fk, 5) ?? 0,
    ...rideOf(rd, rv, hs, rc),
    ...(uint(lh, 1) ? { lh: 1 } : {}),
    ...(uint(ah, 1) ? { ah: 1 } : {}),
    ...(uint(wb, 2) ? { wb: uint(wb, 2) } : {}),
    ...(dd === 1 || dd === true ? { dd: 1 } : {}),
    ...(uint(hl, 1) ? { hl: 1 } : {}),
    ...(uint(lt, 127) > 1 ? { lt: uint(lt, 127) } : {}),
    ...(uint(lc, 1) ? { lc: 1 } : {}),
    ...peerFxOf(hk, hp, hb, hq, hu, uq),
    ...(uint(cv, 7) ? { cv: uint(cv, 7) } : {}),
    ...(uint(ef, 63) ? { ef: uint(ef, 63) } : {}),
    ...(Number.isInteger(gd) && gd >= 1 && gd <= 15 ? { gd } : {}),   // C2/C3: crouch, shield guard and its keep class (combat/coopStance.js)
    ...climbOf(cl, cw, ck, cy, cd),
    ...seatOf(st),
    ...riddenOf(pl),
    ...aboardOf(ab),
    ...gatherOf(ga, gb, gm),
    ...tavernOf(tq, bp, tt, tn, tg),
    ...conjuredOf(mt, ew, POSE_BOUND, POSE_Y_BOUND),
    ...talkPoseOf(p),   // BUNNYFALL RP-TALK: typing dots
    ...rpStatusPose(rs),
    ...(Number.isInteger(ts) && ts >= 0 && ts < POSE_TS_MOD ? { ts } : {}),
  };
}
export const POSE_TIP_MAX = 100;
function tavernOf(tq, bp, tt, tn, tg) {
  const out = {};
  const q = uint(tq, 255);
  if (q) out.tq = q;
  if (bp === 1) out.bp = 1;
  const to = typeof tt === 'string' ? idOf(tt) : null;
  const n = uint(tn, 255), g = uint(tg, POSE_TIP_MAX);
  if (to && n && g) { out.tt = to; out.tn = n; out.tg = g; }
  return out;
}
// Equal to the count of GATHER_POSE_ACTS in peerGather.js: the `ga` code is the index plus 1.
export const POSE_GATHER_ACTS = 11;
export const POSE_GATHER_BEAT_MIN = 16;
export const POSE_GATHER_BEAT_MAX = 255 * 16 + 15;
export const POSE_GATHER_THROW_MAX = 15;
function gatherOf(ga, gb, gm) {
  const act = Number.isInteger(ga) && ga >= 1 && ga <= POSE_GATHER_ACTS;
  return {
    ...(act ? { ga } : {}),
    ...(Number.isInteger(gb) && gb >= POSE_GATHER_BEAT_MIN && gb <= POSE_GATHER_BEAT_MAX ? { gb } : {}),
    ...(act && Number.isInteger(gm) && gm >= 1 && gm <= POSE_GATHER_THROW_MAX ? { gm } : {}),
  };
}
export const CLIMB_MOVE_KINDS = Object.freeze(['catch', 'reach', 'mantle', 'vault', 'lower', 'corner', 'leap', 'wallrun']);
export const CLIMB_MOVE_RISE_MAX = 600;
export const CLIMB_MOVE_TIME_MAX = 600;
function climbOf(cl, cw, ck, cy, cd) {
  const c = uint(cl, 3) ?? 0;
  if (!c) return {};
  const out = finite(cw) ? { cl: c, cw: wrapAngle(cw) } : { cl: c };
  if (c !== 3) return out;
  if (!(Number.isInteger(ck) && ck >= 1 && ck <= CLIMB_MOVE_KINDS.length)) return out;
  out.ck = ck;
  if (Number.isInteger(cy) && Math.abs(cy) <= CLIMB_MOVE_RISE_MAX) out.cy = cy;
  if (Number.isInteger(cd) && cd >= 1 && cd <= CLIMB_MOVE_TIME_MAX) out.cd = cd;
  return out;
}
function peerFxOf(hk, hp, hb, hq, hu, uq) {
  const out = {};
  const k = uint(hk, 65535) ?? 0;
  const pt = Array.isArray(hp) && hp.length === 3 && hp.every(finite) && Math.abs(hp[0]) <= POSE_BOUND && Math.abs(hp[2]) <= POSE_BOUND && Math.abs(hp[1]) <= POSE_Y_BOUND ? [hp[0], hp[1], hp[2]] : null;
  if (k && pt) { out.hk = k; out.hp = pt; out.hb = uint(hb, 63) ?? 0; out.hq = uint(hq, 100) ?? 0; }
  const u = uint(hu, 65535) ?? 0;
  if (u) { out.hu = u; out.uq = uint(uq, 100) ?? 20; }
  return out;
}
export const POSE_RIDE_OFF_MAX = 8;
const riddenOf = (pl) => (Array.isArray(pl) && pl.length === 4 && Number.isInteger(pl[0]) && pl[0] >= 0 && pl[0] <= 255 && pl.slice(1).every((v) => finite(v) && Math.abs(v) <= POSE_RIDE_OFF_MAX)
  ? { pl: [pl[0], Math.round(pl[1] * 100) / 100, Math.round(pl[2] * 100) / 100, Math.round(pl[3] * 100) / 100] } : {});
export const POSE_ABOARD_SLOTS = 8;
export const POSE_ABOARD_LOCAL_MAX = 100;
export const POSE_ABOARD_OWNER_MAX = 64;
export function validAboard(ab) {
  if (!Array.isArray(ab) || ab.length !== 5) return null;
  const [owner, slot, x, y, z] = ab;
  if (typeof owner !== 'string' || !owner || owner.length > POSE_ABOARD_OWNER_MAX) return null;
  if (!Number.isInteger(slot) || slot < 0 || slot >= POSE_ABOARD_SLOTS) return null;
  if (![x, y, z].every((v) => finite(v) && Math.abs(v) <= POSE_ABOARD_LOCAL_MAX)) return null;
  const cm = (v) => { const r = Math.round(v * 100) / 100; return r === 0 ? 0 : r; };
  return [owner, slot, cm(x), cm(y), cm(z)];
}
const aboardOf = (ab) => { const w = validAboard(ab); return w ? { ab: w } : {}; };
export const POSE_SEAT_TOP_MAX = 40;
const seatOf = (st) => (Number.isInteger(st) && st >= 1 && st <= POSE_SEAT_TOP_MAX ? { st } : {});
export const POSE_RIDE = Object.freeze({ Foot: 0, Horse: 1, Cart: 2 });
export const POSE_RIDE_SPRITES = 5;
const rideOf = (rd, rv, hs, rc) => {
  const r = uint(rd, POSE_RIDE.Cart) ?? 0;
  const c = Number.isInteger(rc) && rc >= 1 && rc <= HORSE_LOOK_MAX ? rc : 0;
  return r ? { rd: r, rv: uint(rv, POSE_RIDE_SPRITES - 1) ?? 0, ...(uint(hs, 1) ? { hs: 1 } : {}), ...(c ? { rc: c } : {}) } : {};
};

export function validLookItem(it) {
  if (!it || typeof it !== 'object' || isRetiredItem(it)) return null;
  const templateIndex = uint(it.templateIndex, 65535), equipSlot = uint(it.equipSlot, 1e6);
  if (templateIndex == null || equipSlot == null || equipSlot >= MAX_LOOK_ITEMS || !LOOK_GROUPS.includes(it.group)) return null;
  const out = { templateIndex, group: it.group, equipSlot };
  for (const k of ['material', 'dye', 'variant']) { const v = uint(it[k], 4095); if (v != null) out[k] = v; }
  if (lookGlowOk({ ...out, glow: it.glow })) out.glow = it.glow;
  const ap = validWireAppearance(out, it.ap);
  if (ap) out.ap = ap;
  return out;
}

export function validLook(look) {
  if (!look || typeof look !== 'object') return null;
  const race = typeof look.race === 'string' && /^[A-Za-z]{1,16}$/.test(look.race) ? look.race : 'Breton';
  const gender = look.gender === 'female' ? 'female' : 'male';
  const faceIndex = uint(look.faceIndex, FACE_INDEX_MAX) ?? 0;
  const klass = typeof look.class === 'string' && /^[A-Za-z0-9' -]{1,32}$/.test(look.class.trim()) && !textCaught(look.class) ? look.class.trim() : null;
  const items = Array.isArray(look.items) ? look.items.map(validLookItem).filter(Boolean).slice(0, MAX_LOOK_ITEMS) : [];
  // The key is omitted, not null, when the look names no class, so a look without one serializes to the bytes it
  // always had.
  const eo = uint(look.eo, FOOT_SKINS - 1);
  const lg = uint(look.lg, 2);
  const sk = skinIdOk(look.sk) ? look.sk : null;
  // dr: the race the paperdoll is drawn as when it has its own art (race stays the race it borrows art from).
  const dr = typeof look.dr === 'string' && /^[A-Za-z]{1,16}$/.test(look.dr) ? look.dr : null;
  // pa: the critter friend walking with the player (world/critters/palLaw.js), a kind's id.
  const pa = isPalKind(look.pa) ? look.pa : null;
  return { race, gender, faceIndex, ...(klass ? { class: klass } : {}), ...(eo != null ? { eo } : {}), ...(lg ? { lg } : {}), ...(sk ? { sk } : {}), ...(dr ? { dr } : {}), ...(pa ? { pa } : {}), items };
}
export const FOOT_SKINS = 36;

export function roomOf(pathname) {
  const m = /^\/room\/([A-Za-z0-9_.,:+-]{1,80})$/.exec(pathname);
  return m ? m[1] : null;
}
export const isRoomKey = (k) => typeof k === 'string' && /^[A-Za-z0-9_.,:+-]{1,80}$/.test(k);

export function relayUrl(url) {
  const s = String(url ?? '').trim().replace(/\/+$/, '');
  if (/^wss:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/.test(s)) return s;
  if (/^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/.test(s)) return s;
  return null;
}

export const worldRoom = (px, py) => `world:${Math.floor(px / WORLD_CELL)},${Math.floor(py / WORLD_CELL)}`;

export function cellHaloFor(px, py, { reach = RANGE_PIXELS, slack = 1, current = null } = {}) {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return [];
  const held = current ? new Set(current) : null;
  const cx = Math.floor(px / WORLD_CELL), cy = Math.floor(py / WORLD_CELL);
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = cx + dx, ny = cy + dy;
    if (Math.abs(nx) > 999 || Math.abs(ny) > 999) continue;
    const ddx = dx < 0 ? px - (cx * WORLD_CELL - 1) : dx > 0 ? (cx + 1) * WORLD_CELL - px : 0;
    const ddy = dy < 0 ? py - (cy * WORLD_CELL - 1) : dy > 0 ? (cy + 1) * WORLD_CELL - py : 0;
    const d = Math.max(ddx, ddy);
    const key = `world:${nx},${ny}`;
    if (d <= reach || (held?.has(key) && d <= reach + slack)) out.push(key);
  }
  return out;
}

export const pixelOf = (p) => [Math.floor(p.x / PIXEL_UNITS), Math.floor(p.z / PIXEL_UNITS)];

export function pixelDistance(a, b) {
  const [ax, ay] = pixelOf(a), [bx, by] = pixelOf(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export function inRange(roomKey, from, to) {
  if (!String(roomKey ?? '').startsWith('world:')) return true;
  if (!from || !to) return false;
  return pixelDistance(from, to) <= RANGE_PIXELS;
}

export function inRangeOf(roomKey, from) {
  if (!String(roomKey ?? '').startsWith('world:')) return () => true;
  if (!from) return () => false;
  const [fx, fy] = pixelOf(from);
  return (to) => !!to && Math.max(Math.abs(fx - Math.floor(to.x / PIXEL_UNITS)), Math.abs(fy - Math.floor(to.z / PIXEL_UNITS))) <= RANGE_PIXELS;
}

const GRANT_ASK_FIELDS = Object.freeze(['k', 'id', 'kind', 'n', 'gs', 'grs', 'hs', 'rows']);
export function parseClient(text, { hasHello = false } = {}) {
  if (typeof text !== 'string') return { error: 'text frames only' };
  if (text.length > frameCap(text)) return { error: 'frame too large' };
  let m;
  try { m = JSON.parse(text); } catch { return { error: 'not JSON' }; }
  if (!m || typeof m !== 'object') return { error: 'not an object' };
  if (m.t !== 'world' && m.t !== 'foes' && m.t !== 'own' && m.t !== 'quest' && text.length > MAX_FRAME_BYTES) return { error: 'frame too large' };
  if ((m.t === 'foes' || m.t === 'own') && text.length > FOES_FRAME_MAX) return { error: 'frame too large' };
  if (m.t === 'quest' && text.length > QUEST_FRAME_MAX) return { error: 'frame too large' };
  if (m.t === 'world') {
    if (!hasHello) return { error: 'world before hello' };
    if (!m.data || typeof m.data !== 'object' || Array.isArray(m.data)) return { error: 'bad world' };
    return { t: 'world', data: m.data, final: m.final === true };
  }
  if (m.t === 'foes' || m.t === 'hit' || m.t === 'act' || m.t === 'own') {
    if (!hasHello) return { error: `${m.t} before hello` };
    if (!m.data || typeof m.data !== 'object' || Array.isArray(m.data)) return { error: `bad ${m.t}` };
    return { t: m.t, data: m.data };
  }
  if (m.t === 'trade') {
    if (!hasHello) return { error: 'trade before hello' };
    if (text.length > TRADE_FRAME_MAX) return { error: 'frame too large' };
    const data = validTradeData(m.data);
    return data ? { t: 'trade', data } : { error: 'bad trade' };
  }
  if (m.t === 'cast') {
    if (!hasHello) return { error: 'cast before hello' };
    if (text.length > CAST_FRAME_MAX) return { error: 'frame too large' };
    const data = validCastData(m.data);
    return data ? { t: 'cast', data } : { error: 'bad cast' };
  }
  if (m.t === 'card') {
    if (!hasHello) return { error: 'card before hello' };
    if (text.length > CARD_FRAME_MAX) return { error: 'frame too large' };
    const data = validCardData(m.data);
    return data ? { t: 'card', data } : { error: 'bad card' };
  }
  if (m.t === 'page') {
    if (!hasHello) return { error: 'page before hello' };
    if (text.length > PAGE_FRAME_MAX) return { error: 'frame too large' };
    const data = validPageData(m.data);
    return data ? { t: 'page', data } : { error: 'bad page' };
  }
  if (m.t === 'bard') {
    if (!hasHello) return { error: 'bard before hello' };
    return { t: 'bard', n: m.n, d: m.d };
  }
  if (m.t === 'coop') {
    if (!hasHello) return { error: 'coop before hello' };
    if (text.length > COOP_FRAME_MAX) return { error: 'frame too large' };
    const data = validCoopData(m.data);
    return data ? { t: 'coop', data } : { error: 'bad coop' };
  }
  if (m.t === 'duel') {
    if (!hasHello) return { error: 'duel before hello' };
    if (text.length > DUEL_FRAME_MAX) return { error: 'frame too large' };
    const data = validDuelData(m.data);
    return data ? { t: 'duel', data } : { error: 'bad duel' };
  }
  if (m.t === 'wed') {
    if (!hasHello) return { error: 'wed before hello' };
    if (text.length > WED_FRAME_MAX) return { error: 'frame too large' };
    const data = validWedData(m.data);
    return data ? { t: 'wed', data } : { error: 'bad wed' };
  }
  if (m.t === 'wdun') {
    if (!hasHello) return { error: 'wdun before hello' };
    if (text.length > WDUN_FRAME_MAX) return { error: 'frame too large' };
    const w = validWdunIn(m);
    return w ? { t: 'wdun', ...w } : { error: 'bad wdun' };
  }
  if (m.t === 'wild') {
    if (!hasHello) return { error: 'wild before hello' };
    if (text.length > WILD_FRAME_MAX) return { error: 'frame too large' };
    const data = validWildData(m.data);
    return data ? { t: 'wild', data } : { error: 'bad wild' };
  }
  if (m.t === 'look') {
    if (!hasHello) return { error: 'look before hello' };
    const look = validLook(m.look);
    return look ? { t: 'look', look } : { error: 'bad look' };
  }
  if (m.t === 'park') {
    if (!hasHello) return { error: 'park before hello' };
    const data = validParkData(m.data);
    return data ? { t: 'park', data } : { error: 'bad park' };
  }
  if (m.t === 'caravan') {
    if (!hasHello) return { error: 'caravan before hello' };
    const data = validCaravanData(m.data);
    return data ? { t: 'caravan', data } : { error: 'bad caravan' };
  }
  if (m.t === 'cw') {
    if (!hasHello) return { error: 'cw before hello' };
    return { t: 'cw' };
  }
  if (m.t === 'gate') {
    if (!hasHello) return { error: 'gate before hello' };
    const g = validGateIn(m);
    return g ? { t: 'gate', ...g } : { error: 'bad gate' };
  }
  if (m.t === 'siege') {
    if (!hasHello) return { error: 'siege before hello' };
    const g = validSiegeIn(m);
    return g ? { t: 'siege', ...g } : { error: 'bad siege' };
  }
  if (m.t === 'arena') {
    if (!hasHello) return { error: 'arena before hello' };
    const g = validArenaIn(m);
    return g ? { t: 'arena', ...g } : { error: 'bad arena' };
  }
  if (m.t === 'raid') {
    if (!hasHello) return { error: 'raid before hello' };
    const r = validRaidIn(m);
    return r ? { t: 'raid', ...r } : { error: 'bad raid' };
  }
  if (m.t === 'sev') {
    if (!hasHello) return { error: 'sev before hello' };
    const r = validStaffEventIn(m);
    return r ? { t: 'sev', ...r } : { error: 'bad sev' };
  }
  if (m.t === 'serpent') {
    if (!hasHello) return { error: 'serpent before hello' };
    const r = validSerpentIn(m);
    return r ? { t: 'serpent', ...r } : { error: 'bad serpent' };
  }
  if (m.t === 'rite') {
    if (!hasHello) return { error: 'rite before hello' };
    const r = validRiteIn(m);
    return r ? { t: 'rite', ...r } : { error: 'bad rite' };
  }
  if (m.t === 'star') {
    if (!hasHello) return { error: 'star before hello' };
    const r = validStarIn(m);
    return r ? { t: 'star', ...r } : { error: 'bad star' };
  }
  if (m.t === 'ef') {
    if (!hasHello) return { error: 'ef before hello' };
    const r = validEngineIn(m);
    return r ? { t: 'ef', ...r } : { error: 'bad ef' };
  }
  if (m.t === 'bw' || m.t === 'bk') {
    if (!hasHello) return { error: `${m.t} before hello` };
    return validBossIn(m) ?? { error: `bad ${m.t}` };
  }
  if (m.t === 'mn') {
    if (!hasHello) return { error: 'mn before hello' };
    const r = validMineIn(m);
    return r ? { t: 'mn', ...r } : { error: 'bad mn' };
  }
  if (m.t === 'kt') {
    if (!hasHello) return { error: 'kt before hello' };
    const r = validKetchIn(m);
    return r ? { t: 'kt', ...r } : { error: 'bad kt' };
  }
  if (m.t === 'eg') {
    if (!hasHello) return { error: 'eg before hello' };
    const r = validEgIn(m);
    return r ? { t: 'eg', ...r } : { error: 'bad eg' };
  }
  if (m.t === 'sd') {
    if (!hasHello) return { error: 'sd before hello' };
    const r = validSdIn(m);
    return r ? { t: 'sd', ...r } : { error: 'bad sd' };
  }
  if (m.t === 'raidtowns') {
    if (!hasHello) return { error: 'raid towns before hello' };
    const r = validRaidTownsIn(m.data);
    return r ? { t: 'raidtowns', ...r } : { error: 'bad raid towns' };
  }
  if (m.t === 'ow') {
    if (!hasHello) return { error: 'ow before hello' };
    const o = validOwIn(m);
    return o ? { t: 'ow', ...o } : { error: 'bad ow' };
  }
  if (m.t === 'grant') {
    if (!hasHello) return { error: 'grant before hello' };
    const g = { t: 'grant' };
    for (const f of GRANT_ASK_FIELDS) if (m[f] !== undefined) g[f] = m[f];
    return g;
  }
  if (m.t === 'ping') return { t: 'ping' };
  if (m.t === 'lease') {
    if (!hasHello) return { error: 'lease before hello' };
    if (m.l === undefined) return { t: 'lease' };
    return typeof m.l === 'string' && m.l.length > 0 && m.l.length <= LEASE_WIRE_MAX ? { t: 'lease', l: m.l } : { error: 'bad lease' };
  }
  if (m.t === 'hello') {
    if (hasHello) return { error: 'hello twice' };
    const id = typeof m.id === 'string' && ID_RE.test(m.id) ? m.id : null;
    if (!id) return { error: 'bad id' };
    const secret = typeof m.secret === 'string' && SECRET_RE.test(m.secret) ? m.secret : null;
    if (!secret) return { error: 'bad secret' };
    const look = validLook(m.look);
    if (!look) return { error: 'bad look' };
    const pose = validPose(m.pose);
    const hello = { t: 'hello', id, secret, name: sanitizeName(m.name), look, pose };
    if (m.tok !== undefined) {
      if (typeof m.tok !== 'string' || !TOKEN_RE.test(m.tok)) return { error: 'bad token' };
      hello.tok = m.tok;
    }
    if (m.acct !== undefined || m.asecret !== undefined) {
      const acct = typeof m.acct === 'string' && ID_RE.test(m.acct) ? m.acct : null;
      const asecret = typeof m.asecret === 'string' && SECRET_RE.test(m.asecret) ? m.asecret : null;
      if (!acct || !asecret) return { error: 'bad account' };
      hello.acct = acct; hello.asecret = asecret;
    }
    if (m.ps !== undefined) { if (m.ps !== 1) return { error: 'bad account' }; hello.ps = 1; }
    if (m.cl !== undefined) {
      if (m.cl !== 1) return { error: 'bad claim' };
      hello.cl = 1;
    }
    if (m.sp !== undefined) {
      if (typeof m.sp !== 'string' || !TOKEN_RE.test(m.sp)) return { error: 'bad pass' };
      hello.sp = m.sp;
    }
    if (m.w2 === 1) hello.w2 = 1;
    if (m.hs === 1) hello.hs = 1;
    if (Number.isSafeInteger(m.gl) && m.gl >= 1 && m.gl <= GROUND_LAW_WIRE_MAX) hello.gl = m.gl;
    if (Number.isSafeInteger(m.gv) && m.gv >= 1 && m.gv <= GRANT_HELLO_LAW_WIRE_MAX) hello.gv = m.gv;
    if (Number.isSafeInteger(m.cv) && m.cv >= 1 && m.cv <= CELL_HELLO_LAW_WIRE_MAX) hello.cv = m.cv;
    if (Number.isSafeInteger(m.ll) && m.ll >= 1 && m.ll <= LOOT_HELLO_LAW_WIRE_MAX) hello.ll = m.ll;
    if (m.ls === 1) hello.ls = 1;
    if (m.sm === 1) hello.sm = 1;
    if (m.fv === 1) hello.fv = 1;
    return hello;
  }
  if (m.t === 'pose') {
    if (!hasHello) return { error: 'pose before hello' };
    const p = validPose(m.p);
    return p ? { t: 'pose', p } : { error: 'bad pose' };
  }
  if (m.t === 'chatTyping') {
    if (!hasHello || !isTalkGroup(m.ch) || typeof m.on !== 'boolean') return { error: 'bad chat typing' };
    return { t: 'chatTyping', ch: m.ch, on: m.on };
  }
  if (m.t === 'chat') {
    if (!hasHello) return { error: 'chat before hello' };
    const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
    if (!text) return { error: 'bad chat' };
    if (m.me !== undefined && m.me !== true) return { error: 'bad chat' };
    let items = null;
    if (m.items !== undefined) {
      items = validChatItems(m.items);
      if (!items) return { error: 'bad chat' };
    } else if (m.item !== undefined) {
      const one = validChatItem(m.item);
      if (!one) return { error: 'bad chat' };
      items = [one];
    }
    const me = m.me === true ? { me: true } : {};
    if (m.vol !== undefined && m.vol !== 'shout' && m.vol !== 'low') return { error: 'bad chat' };
    if (m.vol !== undefined) me.vol = m.vol;
    Object.assign(me, talkChatOf(m));   // BUNNYFALL RP-TALK: the speaker's voice and language
    const linked = items ? { items, item: items[0] } : {};
    if (m.ch === undefined) return { t: 'chat', text, ...me, ...linked };
    if (m.ch === 'whisper') {
      const to = typeof m.to === 'string' ? sanitizeName(m.to).slice(0, WHISPER_TO_MAX) : '';
      return to ? { t: 'chat', text, ch: 'whisper', to, ...me, ...linked } : { error: 'bad chat' };
    }
    return CHAT_LINE_CHANNELS.includes(m.ch) ? { t: 'chat', text, ch: m.ch, ...me, ...linked } : { error: 'bad chat' };
  }
  if (m.t === 'holdem') {
    if (!hasHello) return { error: 'holdem before hello' };
    if (text.length > HOLDEM_FRAME_MAX) return { error: 'frame too large' };
    const h = validHoldemIn(m);
    if (!h) return { error: 'bad holdem' };
    return { t: 'holdem', ...h };
  }
  if (m.t === 'iliac') {
    if (!hasHello) return { error: 'iliac before hello' };
    if (text.length > ILIAC_FRAME_MAX) return { error: 'frame too large' };
    const w = validIliacIn(m);
    if (!w) return { error: 'bad iliac' };
    return { t: 'iliac', ...w };
  }
  if (m.t === 'gambit') {
    if (!hasHello) return { error: 'gambit before hello' };
    if (text.length > GAMBIT_FRAME_MAX) return { error: 'frame too large' };
    const w = validGambitIn(m);
    if (!w) return { error: 'bad gambit' };
    return { t: 'gambit', ...w };
  }
  if (m.t === 'roll') {
    if (!hasHello) return { error: 'roll before hello' };
    const spec = { n: m.n, m: m.m, k: m.k };
    if (!validRollSpec(spec)) return { error: 'bad roll' };
    if (m.ch === undefined) return { t: 'roll', ...spec };
    return CHAT_LINE_CHANNELS.includes(m.ch) ? { t: 'roll', ...spec, ch: m.ch } : { error: 'bad roll' };
  }
  if (m.t === 'rpr') { if (!hasHello) return { error: 'rpr before hello' }; const r = validRprIn(m); return r ? { t: 'rpr', ...r } : { error: 'bad rpr' }; }   // BUNNYFALL RP-ROLLS
  if (m.t === 'say') {
    if (!hasHello) return { error: 'say before hello' };
    const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
    return text ? { t: 'say', text } : { error: 'bad say' };
  }
  if (m.t === 'narrate') {
    if (!hasHello) return { error: 'narrate before hello' };
    const text = typeof m.text === 'string' ? sanitizeChat(m.text) : '';
    const c = m.c == null ? null : dmColourOf(m.c);
    if (m.c != null && !c) return { error: 'bad narrate' };
    return text ? { t: 'narrate', text, ...(c ? { c } : {}) } : { error: 'bad narrate' };
  }
  if (m.t === 'story') return hasHello ? (storyIn(m) ?? { error: 'bad story' }) : { error: 'story before hello' };   // BUNNYFALL RP (net/storytellerLaw.js)
  if (m.t === 'stage') {
    if (!hasHello) return { error: 'stage before hello' };
    return m.kind === '' || LIVE_EVENTS.includes(m.kind) ? { t: 'stage', kind: m.kind } : { error: 'bad stage' };
  }
  if (m.t === 'mute') {
    if (!hasHello) return { error: 'mute before hello' };
    return typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024
      ? { t: 'mute', order: m.order } : { error: 'bad mute' };
  }
  if (m.t === 'ban') {
    if (!hasHello) return { error: 'ban before hello' };
    return typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024
      ? { t: 'ban', order: m.order } : { error: 'bad ban' };
  }
  if (m.t === 'renown') {
    if (!hasHello) return { error: 'renown before hello' };
    return typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024
      ? { t: 'renown', order: m.order } : { error: 'bad renown' };
  }
  if (m.t === 'guild' || m.t === 'guildout') {
    if (!hasHello) return { error: `${m.t} before hello` };
    return typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024
      ? { t: m.t, order: m.order } : { error: `bad ${m.t}` };
  }
  if (m.t === 'home') {
    if (!hasHello) return { error: 'home before hello' };
    return typeof m.order === 'string' && m.order.length > 0 && m.order.length <= 1024
      ? { t: 'home', order: m.order } : { error: 'bad home' };
  }
  if (m.t === 'stp') {
    if (!hasHello) return { error: 'stp before hello' };
    const f = validStaffTeleportIn(m);
    return f ? { t: 'stp', ...f } : { error: 'bad stp' };
  }
  if (m.t === 'find') {
    if (!hasHello) return { error: 'find before hello' };
    if (m.g === 1 && m.q === undefined) return { t: 'find', g: 1 };
    if (m.all === 1 && m.q === undefined && m.g === undefined) return { t: 'find', all: 1 };
    return typeof m.q === 'string' && m.q.length > 0 && m.q.length <= HUB_FIND_Q_MAX && m.g === undefined ? { t: 'find', q: m.q } : { error: 'bad find' };
  }
  if (m.t === 'cfg') {
    if (!hasHello) return { error: 'cfg before hello' };
    const f = validRelayCfgIn(m);
    return f ? { t: 'cfg', ...f } : { error: 'bad cfg' };
  }
  if (m.t === 'social') {
    if (!hasHello) return { error: 'social before hello' };
    const act = validSocialAct(m);
    return act ? { t: 'social', ...act } : { error: 'bad social' };
  }
  if (m.t === 'trav') {
    if (!hasHello) return { error: 'trav before hello' };
    if (m.p === null) return { t: 'trav', p: null };
    const p = validTravellerMark(m.p);
    const words = p ? validTravWords(m, p) : null;
    return p && words ? { t: 'trav', p, ...words } : { error: 'bad trav' };
  }
  if (m.t === 'party') {
    if (!hasHello) return { error: 'party before hello' };
    const p = validPartyPose(m.p);
    return p ? { t: 'party', p } : { error: 'bad party' };
  }
  if (m.t === 'quest') {
    if (!hasHello) return { error: 'quest before hello' };
    const questName = typeof m.quest?.questName === 'string' ? m.quest.questName.slice(0, QUEST_NAME_MAX) : '';
    const displayName = typeof m.quest?.displayName === 'string' ? m.quest.displayName.slice(0, QUEST_NAME_MAX) : '';
    const data = m.quest?.data;
    if (!questName || !data || typeof data !== 'object' || Array.isArray(data)) return { error: 'bad quest' };
    return { t: 'quest', quest: { questName, displayName, data } };
  }
  if (m.t === 'qf') {
    if (!hasHello) return { error: 'qf before hello' };
    const f = qfBody(m.f);
    return f ? { t: 'qf', f } : { error: 'bad qf' };
  }
  if (m.t === 'amap') {
    if (!hasHello) return { error: 'amap before hello' };
    const f = amapBody(m);
    return f ? { t: 'amap', ...f } : { error: 'bad amap' };
  }
  if (m.t === 'who') {
    if (!hasHello) return { error: 'who before hello' };
    const id = whoIdOf(m);
    return id ? { t: 'who', id } : { error: 'bad who' };
  }
  return { error: 'unknown message' };
}

// A rate below one a second never passes: a fresh bucket starts with rate tokens and a pass costs a whole one.
export function tokenGate(bucket, nowMs, rate = POSE_HZ_MAX, cap = rate) {
  const b = bucket ?? { tokens: cap, at: nowMs };
  const refill = ((nowMs - b.at) / 1000) * rate;
  const tokens = Math.min(cap, b.tokens + Math.max(0, refill));
  if (tokens < 1) return { bucket: { tokens, at: nowMs }, pass: false };
  return { bucket: { tokens: tokens - 1, at: nowMs }, pass: true };
}

export const poseGate = (bucket, nowMs) => tokenGate(bucket, nowMs, POSE_HZ_MAX);
export const foesGate = (bucket, nowMs) => tokenGate(bucket, nowMs, FOES_HZ_MAX);
export const hitGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HIT_HZ_MAX);
export const WHO_HZ_MAX = 5;
export const WHO_ROOM_HZ_MAX = SOCKETS_MAX * WHO_HZ_MAX;
export const WHO_RETRY_MS = 10_000;
export const HIT_ARROWS_MAX = 255;
export const whoGate = (bucket, nowMs) => tokenGate(bucket, nowMs, WHO_HZ_MAX);
export const actGate = (bucket, nowMs) => tokenGate(bucket, nowMs, ACT_HZ_MAX);
// A size refusal never heals, unlike a rate refusal, so a host must not retry it as a refused act.
export const actFrameFits = (data) => JSON.stringify({ t: 'act', data }).length <= MAX_FRAME_BYTES;

// Dungeon Systems (mods/dungeonSystems): an act's `ds` is { [sessionId]: { [recordId]: record } }, and the room's memory
// and a save carry the same shape whole. A record is plain state: booleans, finite numbers, short arrays of them, and
// objects of those, two deep. Anything else drops the frame. An act carries at most 8 sessions of 64 records each.
const DS_ID_MAX = 200, DS_KEY_RE = /^[A-Za-z][A-Za-z0-9]{0,23}$/;
function dsValue(v, depth) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (Array.isArray(v)) return v.length <= 16 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [...v] : undefined;
  if (!v || typeof v !== 'object' || depth >= 2) return undefined;
  const keys = Object.keys(v);
  if (keys.length > 12) return undefined;
  const out = {};
  for (const k of keys) {
    if (!DS_KEY_RE.test(k)) return undefined;
    const x = dsValue(v[k], depth + 1);
    if (x === undefined) return undefined;
    out[k] = x;
  }
  return out;
}
/** @returns {Record<string, Record<string, object>> | null} */
export function validDsActs(ds, { whole = false } = {}) {
  if (!ds || typeof ds !== 'object' || Array.isArray(ds)) return null;
  const sessions = Object.keys(ds);
  if (sessions.length > (whole ? 512 : 8)) return null;
  const out = {};
  for (const sid of sessions) {
    const recs = ds[sid];
    if (typeof sid !== 'string' || !sid.trim() || sid.length > DS_ID_MAX || !recs || typeof recs !== 'object' || Array.isArray(recs)) return null;
    const ids = Object.keys(recs);
    if (ids.length > (whole ? 4096 : 64)) return null;
    const o = {};
    for (const rid of ids) {
      if (!rid.trim() || rid.length > 120) return null;
      const r = dsValue(recs[rid], 0);
      if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
      o[rid] = r;
    }
    out[sid] = o;
  }
  return out;
}
export const chatGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CHAT_HZ_MAX);
export const redGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RED_HZ_MAX);
export const dmGate = (bucket, nowMs) => tokenGate(bucket, nowMs, DM_HZ_MAX);
export const eventGate = (bucket, nowMs) => tokenGate(bucket, nowMs, EVENT_HZ_MAX);
export const ROLL_HZ_MAX = 1;
export const HOLDEM_HZ_MAX = 4;
export const HOLDEM_FRAME_MAX = 1600;
export const holdemGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HOLDEM_HZ_MAX);
export const ILIAC_FRAME_MAX = 2400;
export const GAMBIT_FRAME_MAX = 1600;
export const HOLDEM_SIT_ROOM_HZ_MAX = 4;
export const holdemSitRoomGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HOLDEM_SIT_ROOM_HZ_MAX);
export const rollGate = (bucket, nowMs) => tokenGate(bucket, nowMs, ROLL_HZ_MAX);
export const muteGate = (bucket, nowMs) => tokenGate(bucket, nowMs, MUTE_HZ_MAX);
export const renownGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RENOWN_HZ_MAX);
export const renownRoomGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RENOWN_ROOM_HZ_MAX);
export const guildGate = (bucket, nowMs) => tokenGate(bucket, nowMs, GUILD_ORDER_HZ_MAX);
export const guildRoomGate = (bucket, nowMs) => tokenGate(bucket, nowMs, GUILD_ROOM_HZ_MAX);
export const homeGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HOME_ORDER_HZ_MAX);
export const homeInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, HOME_IN_HZ_MAX);
export const socialGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SOCIAL_HZ_MAX);
export const partyGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PARTY_HZ_MAX);
export const travHubGate = (at, nowMs) => (at != null && nowMs - at < TRAV_HUB_MIN_MS ? { at, pass: false } : { at: nowMs, pass: true });
export const travRoomGate = (bucket, nowMs) => tokenGate(bucket, nowMs, TRAV_ROOM_HZ_MAX);
// The gate takes twice the room's burst: the relay spaces its fan, and the network bunches what it spaced.
export const travInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, TRAV_IN_HZ_MAX, 2 * TRAV_IN_HZ_MAX);
export const QUEST_HUB_MIN_MS = QUEST_SEND_MS / 2;
export const questShareGate = (at, nowMs) => (at != null && nowMs - at < QUEST_HUB_MIN_MS ? { at, pass: false } : { at: nowMs, pass: true });

// The client gates incoming chat lines too, because the relay is the player's choice (?server=).
export const chatInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CHAT_ROOM_HZ_MAX);
export const partyChatInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PARTY_CHAT_ROOM_HZ_MAX);
export const guildChatInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, GUILD_CHAT_ROOM_HZ_MAX);

export const RELAY_VERSION_MAX = 32;
export const relayVersionOf = (v) => (typeof v === 'string' && v.length > 0 && v.length <= RELAY_VERSION_MAX ? v : null);

// Badges are read off the verified token alone, never off anything a client said; readBadge checks the same
// vocabulary.
/**
 * @param {any} row
 * @param {any} from
 */
export function badged(row, from) {
  const t = from?.title;
  if (typeof t === 'string' && t) row.title = t;
  if (typeof t === 'string' && titleClaimed(t) && seatTitleClaimOk(from?.ts)) row.ts = from.ts;
  const gx = Array.isArray(from?.gx) ? from.gx : [];
  const g = Array.isArray(from?.glyphs) ? from.glyphs.filter((x) => !gx.includes(x)) : null;
  if (g && g.length) row.glyphs = g;
  const lv = from?.lv;
  if (renownIssuable(lv)) row.lv = lv;
  const gt = from?.gt;
  if (typeof gt === 'string' && GUILD_TAG_RE.test(gt)) row.gt = gt;
  const au = from?.au;
  if (typeof au === 'string' && AURAS.includes(au)) row.au = au;
  const pi = from?.pi;
  if (typeof pi === 'string' && ICONS.includes(pi)) row.pi = pi;
  if (ribbonClaimOk(from?.rb)) row.rb = from.rb;
  const house = readHouse(from);
  if (house) Object.assign(row, house);
  if (from?.vn === 1) row.vn = 1;
  return row;
}

export const readVanished = (row) => row?.vn === 1;

export const readRenown = (row) => (renownIssuable(row?.lv) ? row.lv : null);
export const readGuildTag = (row) => (typeof row?.gt === 'string' && GUILD_TAG_RE.test(row.gt) ? row.gt : null);
export { readHouse };
export const readAura = (row) => (typeof row?.au === 'string' && AURAS.includes(row.au) ? row.au : null);
export const readIcon = (row) => (typeof row?.pi === 'string' && ICONS.includes(row.pi) ? row.pi : null);
export const readRibbon = (row) => (ribbonClaimOk(row?.rb) ? row.rb : null);

export function readBadge(row) {
  const t = row?.title;
  const title = typeof t === 'string' && TITLES.includes(t) ? t : null;
  const glyphs = [];
  if (Array.isArray(row?.glyphs)) {
    for (const g of row.glyphs) {
      if (typeof g !== 'string' || !GLYPHS.includes(g) || glyphs.includes(g)) continue;
      if (glyphs.length >= GLYPHS_MAX) break;
      glyphs.push(g);
    }
  }
  const ts = title && titleClaimed(title) && seatTitleClaimOk(row?.ts) ? [row.ts[0], row.ts[1]] : null;
  return ts ? { title, glyphs, ts } : { title, glyphs };
}

export function rosterFor(peers, meId, near = null) {
  const out = [];
  for (const p of peers) if (p && p.id && p.id !== meId) out.push(badged({ id: p.id, name: p.name, ...(typeof p.sub === 'string' && p.sub ? { sub: p.sub } : {}), look: p.look, pose: p.pose ?? null }, p));
  return near ? nearestFan(out, near, (p) => p.pose, ROSTER_MAX) : out.slice(0, ROSTER_MAX);
}

const idOf = (v) => (typeof v === 'string' && ID_RE.test(v) ? v : null);

export const subOf = (m) => idOf(m?.sub);

export const mutedUntilOf = (m) => (Number.isSafeInteger(m?.until) && m.until >= 0 ? m.until : null);

export function validSocialAct(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const needs = typeof m.k === 'string' && Object.prototype.hasOwnProperty.call(SOCIAL_ACTS, m.k) ? SOCIAL_ACTS[m.k] : null;
  if (needs == null) return null;
  const acct = m.acct === undefined ? undefined : idOf(m.acct), peer = m.peer === undefined ? undefined : idOf(m.peer), party = m.party === undefined ? undefined : idOf(m.party);
  if (acct === null || peer === null || party === null) return null;
  const out = { k: m.k };
  if (needs === 'reward') {
    if (!honorRewardOf(m.reward)) return null;
    out.reward = m.reward;
  }
  if (needs === 'acct' && !acct) return null;
  if (needs === 'party' && !party) return null;
  if (needs === 'target' && (!!acct === !!peer)) return null;
  if (acct && (needs === 'acct' || needs === 'target')) out.acct = acct;
  if (peer && needs === 'target') out.peer = peer;
  if (party && needs === 'party') out.party = party;
  return out;
}
const stampOf = (v) => (finite(v) && v >= 0 ? v : null);

export function sanitizeLabel(text, max = PARTY_LOC_MAX, { filter = true } = {}) {
  let s = '';
  for (const ch of String(text ?? '')) { const c = ch.charCodeAt(0); if (c >= 32 && c <= 126) s += ch; }
  s = s.replace(/\s+/g, ' ').trim().slice(0, max).trim();
  if (!s) return '';
  return !filter || labelAllowed(s) ? s : '';
}
const LABELS_KEPT = 512;
const labelVerdicts = new Map();
function labelAllowed(s) {
  let ok = labelVerdicts.get(s);
  if (ok === undefined) {
    ok = nameAllowed(s);
    if (labelVerdicts.size >= LABELS_KEPT) labelVerdicts.delete(labelVerdicts.keys().next().value);
    labelVerdicts.set(s, ok);
  }
  return ok;
}

export const mintPartyId = (rand = Math.random, nowMs = Date.now()) => 'q' + nowMs.toString(36) + rand().toString(36).slice(2, 10).padEnd(8, '0');

const PARTY_REST_HOURS_MAX = 99;
const PARTY_REST_MODES = Object.freeze([0, 1, 2]);
const PARTY_REST_KINDS = Object.freeze(['bed', 'camp', 'rough']);

export const PARTY_LEVEL_MAX = 200;
export const KEPT_KILL_POSE_MAX = 8;
export const KEPT_KILL_QUEST_RE = /^[\w$.-]{1,80}$/;
export const KEPT_KILL_SYMBOL_RE = /^[\w.#=-]{1,48}$/;
export const KEPT_KILL_SEQ_MAX = 0x7fffffff;

export function validPartyPose(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const px = worldPixelIn(p.px), py = worldPixelIn(p.py);
  if (px == null || py == null) return null;
  const out = { px, py, in: p.in === 1 ? 1 : p.in === 2 ? 2 : 0, loc: sanitizeLabel(p.loc) };
  for (const k of ['h', 'hm', 'f', 'fm', 'm', 'mm']) {
    const v = p[k];
    if (!finite(v) || v < 0 || v > FOE_HEALTH_MAX) return null;
    out[k] = Math.round(v);
  }
  out.race = typeof p.race === 'string' && /^[A-Za-z]{1,16}$/.test(p.race) ? p.race : 'Breton';
  out.gender = p.gender === 'female' ? 'female' : 'male';
  out.face = uint(p.face, 9) ?? 0;
  // The building key spans the full unsigned 32-bit range roomKeyFor uses; a smaller bound silently changes real
  // keys.
  out.bk = out.in === 2 ? uint(p.bk, 0xffffffff) : null;
  if (p.rest != null) {
    if (typeof p.rest !== 'object' || Array.isArray(p.rest)) return null;
    const mode = PARTY_REST_MODES.includes(p.rest.mode) ? p.rest.mode : null;
    const hoursRemaining = finite(p.rest.hoursRemaining) ? Math.min(PARTY_REST_HOURS_MAX, Math.max(0, Math.round(p.rest.hoursRemaining))) : null;
    const totalHours = finite(p.rest.totalHours) ? Math.min(PARTY_REST_HOURS_MAX, Math.max(0, Math.round(p.rest.totalHours))) : null;
    if (mode == null || hoursRemaining == null || totalHours == null) return null;
    if (p.rest.kind != null && !PARTY_REST_KINDS.includes(p.rest.kind)) return null;
    out.rest = { mode, hoursRemaining, totalHours, kind: p.rest.kind != null ? p.rest.kind : null };
  } else {
    out.rest = null;
  }
  if (p.restPending != null) {
    if (typeof p.restPending !== 'object' || Array.isArray(p.restPending)) return null;
    const mode = PARTY_REST_MODES.includes(p.restPending.mode) ? p.restPending.mode : null;
    const hours = finite(p.restPending.hours) ? Math.min(PARTY_REST_HOURS_MAX, Math.max(0, Math.round(p.restPending.hours))) : null;
    if (mode == null || hours == null) return null;
    out.restPending = { mode, hours };
  } else {
    out.restPending = null;
  }
  if (p.fm === 1) out.fm = 1;
  out.ready = p.ready === true;
  out.readyAt = finite(p.readyAt) ? Math.max(0, Math.round(p.readyAt)) : null;
  const rzTo = p.rz && typeof p.rz === 'object' && !Array.isArray(p.rz) ? idOf(p.rz.to) : null;
  if (rzTo && finite(p.rz.at)) out.rz = { to: rzTo, at: Math.max(0, Math.round(p.rz.at)) };
  const rsTo = p.rs && typeof p.rs === 'object' && !Array.isArray(p.rs) ? idOf(p.rs.to) : null;
  if (rsTo && finite(p.rs.at)) out.rs = { to: rsTo, at: Math.max(0, Math.round(p.rs.at)) };
  const dk = p.dd && typeof p.dd === 'object' && !Array.isArray(p.dd) && typeof p.dd.k === 'string' && p.dd.k.length <= 96 && /^[\w:.,\-]+$/.test(p.dd.k) ? p.dd.k : null;
  if (dk && [p.dd.x, p.dd.y, p.dd.z, p.dd.at].every(finite) && Math.abs(p.dd.x) <= POSE_BOUND && Math.abs(p.dd.z) <= POSE_BOUND && Math.abs(p.dd.y) <= POSE_Y_BOUND) {
    out.dd = { k: dk, x: p.dd.x, y: p.dd.y, z: p.dd.z, at: Math.max(0, Math.round(p.dd.at)) };
  }
  if (p.fg === 1) out.fg = 1;
  out.voteAt = finite(p.voteAt) ? Math.max(0, Math.round(p.voteAt)) : null;
  out.restEnemyAt = finite(p.restEnemyAt) ? Math.max(0, Math.round(p.restEnemyAt)) : null;
  out.restCancelFor = idOf(p.restCancelFor);
  out.restCancelAt = finite(p.restCancelAt) ? Math.max(0, Math.round(p.restCancelAt)) : null;
  out.restStartedAt = finite(p.restStartedAt) ? Math.max(0, Math.round(p.restStartedAt)) : null;
  // `o` is the trip bits (partyTravelLaw.js); 8 is the Homing star (TRIP_HOMING, ROYAL WAGON, world283).
  const tv = p.tv && typeof p.tv === 'object' && !Array.isArray(p.tv) ? p.tv : null;
  if (tv && worldPixelOk(tv.x) && worldPixelOk(tv.y)
    && Number.isInteger(tv.o) && tv.o >= 0 && tv.o <= 15 && finite(tv.at) && tv.at >= 0) {
    out.tv = { x: tv.x, y: tv.y, o: tv.o, at: Math.round(tv.at), go: finite(tv.go) && tv.go >= 0 ? Math.round(tv.go) : null };
  }
  if (Array.isArray(p.fx)) {
    const fx = [];
    for (const e of p.fx.slice(0, PARTY_FX_MAX)) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) continue;
      const i = Number.isInteger(e.i) && e.i >= 0 && e.i <= CAST_ICON_MAX ? e.i : null;
      const r = uint(e.r, PARTY_FX_ROUNDS_MAX);
      if (i == null || r == null) continue;
      const n = sanitizeLabel(e.n, PARTY_FX_NAME_MAX);
      fx.push(e.d === 1 ? { i, r, n, d: 1 } : { i, r, n });
    }
    if (fx.length) out.fx = fx;
  }
  if (p.rs === 1) out.rs = 1;
  const tw = p.tw && typeof p.tw === 'object' && !Array.isArray(p.tw) ? p.tw : null;
  const spotOk = tw && ((tw.sx == null && tw.sz == null) || (Number.isInteger(tw.sx) && Number.isInteger(tw.sz)
    && Math.abs(tw.sx) <= POSE_BOUND && Math.abs(tw.sz) <= POSE_BOUND));
  if (tw && spotOk && worldPixelOk(tw.x) && worldPixelOk(tw.y)
    && finite(tw.at) && tw.at >= 0 && finite(tw.go) && tw.go >= 0 && (tw.h == null || (finite(tw.h) && tw.h >= 0))) {
    out.tw = { x: tw.x, y: tw.y, at: Math.round(tw.at), go: Math.round(tw.go), h: tw.h == null ? null : Math.round(tw.h), ...(tw.sx != null ? { sx: tw.sx, sz: tw.sz } : {}) };
  }
  if (finite(p.ts) && p.ts >= 0) out.ts = Math.round(p.ts);
  if (p.nr === 1) out.nr = 1;
  if (Number.isSafeInteger(p.lv) && p.lv >= 1 && p.lv <= BOUNTY_POSE_LV_MAX) out.lv = p.lv;
  if (Array.isArray(p.bq)) {
    const bq = [];
    for (const r of p.bq.slice(0, BOUNTY_POSE_MAX)) {
      if (!r || typeof r !== 'object' || Array.isArray(r) || typeof r.i !== 'string' || !BOUNTY_POSE_ID_RE.test(r.i)) continue;
      const k = uint(r.k, BOUNTY_POSE_KILLS_MAX), t = uint(r.t, BOUNTY_POSE_MINUTE_MAX);
      bq.push({
        i: r.i, ...(r.s === 1 ? { s: 1 } : {}), ...(r.c === 1 ? { c: 1 } : {}),
        ...(k != null && k > 0 ? { k } : {}), ...(r.a === 1 ? { a: 1 } : {}), ...(r.c === 1 && t != null ? { t } : {}),
      });
    }
    if (bq.length) out.bq = bq;
  }
  if (finite(p.tr) && p.tr >= 0) out.tr = Math.round(p.tr);
  if (finite(p.td) && p.td >= 0) out.td = Math.round(p.td);
  if (out.in === 0 && finite(p.wx) && finite(p.wy) && finite(p.wz) && Math.abs(p.wx) <= POSE_BOUND
    && Math.abs(p.wz) <= POSE_BOUND && Math.abs(p.wy) <= POSE_Y_BOUND) {
    out.wx = Math.round(p.wx); out.wy = Math.round(p.wy * 100) / 100; out.wz = Math.round(p.wz);
  }
  if (Number.isInteger(p.cl) && p.cl >= 1 && p.cl <= PARTY_LEVEL_MAX) out.cl = p.cl;
  if (Array.isArray(p.qk)) {
    const qk = [];
    for (const r of p.qk.slice(0, KEPT_KILL_POSE_MAX)) {
      if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
      if (typeof r.q !== 'string' || !KEPT_KILL_QUEST_RE.test(r.q) || typeof r.s !== 'string' || !KEPT_KILL_SYMBOL_RE.test(r.s)) continue;
      if (!Number.isInteger(r.i) || r.i < 0 || r.i > KEPT_KILL_SEQ_MAX) continue;
      qk.push({ q: r.q, s: r.s, i: r.i });
    }
    if (qk.length) out.qk = qk;
  }
  if (Number.isInteger(p.ly) && p.ly >= 1 && p.ly < LAYERS_MAX) out.ly = p.ly;
  if (isWorldRoom(p.rk) || isCellRoom(p.rk) || privateInteriorOf(p.rk)) out.rk = p.rk;
  if (typeof p.hr === 'string' && /^(?:world|dungeon|interior|gate|sd|eg|kt|arena|siege|royal|owned|caravan):[A-Za-z0-9_.,:-]{1,112}$/.test(p.hr)
    && Array.isArray(p.ho) && p.ho.length === 8 && p.ho.every(finite)
    && [POSE_BOUND, POSE_Y_BOUND, POSE_BOUND, 100, 100, 0xffffffff, 0xffffffff, 0xffffffff].every((max, i) => Math.abs(p.ho[i]) <= max)) {
    out.hr = p.hr;
    out.ho = p.ho.map((n, i) => i < 5 ? Math.round(n * 100) / 100 : Math.round(n));
  }
  if (p.pg && typeof p.pg === 'object' && !Array.isArray(p.pg)
    && typeof p.pg.k === 'string' && /^[\w:.,-]{1,96}$/.test(p.pg.k)
    && [p.pg.x, p.pg.y, p.pg.z].every(finite)
    && Math.abs(p.pg.x) <= POSE_BOUND && Math.abs(p.pg.z) <= POSE_BOUND && Math.abs(p.pg.y) <= POSE_Y_BOUND
    && finite(p.pg.at) && p.pg.at >= 0) {
    out.pg = {
      k: p.pg.k,
      x: Math.round(p.pg.x * 100) / 100, y: Math.round(p.pg.y * 100) / 100, z: Math.round(p.pg.z * 100) / 100,
      at: Math.round(p.pg.at),
    };
    if (typeof p.pg.n === 'string' && /^[\w .'-]{1,48}$/.test(p.pg.n)) out.pg.n = p.pg.n;
    if (p.pg.e === 1) out.pg.e = 1;
  }
  return out;
}

export function validSocialRow(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const acct = idOf(r.acct);
  if (!acct) return null;
  const peers = [];
  if (Array.isArray(r.peers)) for (const v of r.peers) { const id = idOf(v); if (id && !peers.includes(id) && peers.length < ACCOUNT_TABS_MAX) peers.push(id); }
  return { acct, name: sanitizeName(r.name), online: !!r.online, seen: stampOf(r.seen), peers };
}
function validPendingRow(r) {
  const row = validSocialRow(r);
  if (!row) return null;
  const at = stampOf(r.at);
  if (at == null) return null;
  return { ...row, at };
}
function validMemberRow(r) {
  const row = validSocialRow(r);
  if (!row) return null;
  const p = r.p == null ? null : validPartyPose(r.p);
  if (r.p != null && !p) return null;
  return { ...row, p };
}
export function validPartyView(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const id = idOf(v.id), leader = idOf(v.leader);
  if (!id || !leader || !Array.isArray(v.members) || v.members.length > PARTY_MAX) return null;
  const members = [];
  for (const r of v.members) { const row = validMemberRow(r); if (!row) return null; members.push(row); }
  if (!members.some((m) => m.acct === leader)) return null;
  return { id, leader, members };
}
export function validInvite(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const party = idOf(v.party), from = validSocialRow(v.from), at = stampOf(v.at), expires = stampOf(v.expires);
  if (!party || !from || at == null || expires == null || !Array.isArray(v.members) || v.members.length > PARTY_MAX) return null;
  const members = [];
  for (const r of v.members) { const acct = idOf(r?.acct); if (!acct) return null; members.push({ acct, name: sanitizeName(r.name) }); }
  return { party, from: { acct: from.acct, name: from.name }, members, at, expires };
}

export function validSocialFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'social' || !SOCIAL_KINDS.includes(m.k)) return null;
  const list = (v, max, one) => { if (v == null) return []; if (!Array.isArray(v)) return null; const out = []; for (const r of v.slice(0, max)) { const row = one(r); if (!row) return null; out.push(row); } return out; };
  if (m.k === 'state') {
    const acct = idOf(m.acct);
    if (!acct) return null;
    const friends = list(m.friends, FRIENDS_MAX, validSocialRow), inbox = list(m.in, PENDING_MAX, validPendingRow), outbox = list(m.out, PENDING_MAX, validPendingRow), invites = list(m.invites, PENDING_MAX, validInvite);
    if (!friends || !inbox || !outbox || !invites) return null;
    const party = m.party == null ? null : validPartyView(m.party);
    if (m.party != null && !party) return null;
    return { t: 'social', k: 'state', acct, name: sanitizeName(m.name), honor: uint(m.honor, Number.MAX_SAFE_INTEGER) ?? 0, ...(m.honorShop ? { honorShop: honorUnlocksOf(m.honorShop) } : {}), peers: validSocialRow(m).peers, friends, in: inbox, out: outbox, party, invites };
  }
  if (m.k === 'honor-friends') {
    if (!Array.isArray(m.dots)) return null;
    const dots = m.dots.slice(0, FRIENDS_MAX).flatMap((row) => {
      const acct = idOf(row?.acct), px = worldPixelIn(row?.px), py = worldPixelIn(row?.py);
      return acct && px != null && py != null && px < MAP_PIXELS_X && py < MAP_PIXELS_Y ? [{ acct, px, py }] : [];
    });
    return { t: 'social', k: 'honor-friends', dots };
  }
  if (m.k === 'honor-shop') {
    const honor = uint(m.honor, Number.MAX_SAFE_INTEGER);
    return honor == null ? null : { t: 'social', k: 'honor-shop', honor, unlocks: honorUnlocksOf(m.unlocks) };
  }
  if (m.k === 'honor') {
    const party = idOf(m.party), honor = uint(m.honor, Number.MAX_SAFE_INTEGER);
    const nearby = Array.isArray(m.nearby) && m.nearby.length < PARTY_MAX ? m.nearby.map(idOf) : null;
    // WP-31: the hub's skill XP multiplier (optional: an older hub sends none and the client uses its own count).
    const mult = typeof m.m === 'number' && m.m >= 1 && m.m <= HONOR_SKILL_MULT_MAX ? m.m : null;
    return party && nearby && nearby.every(Boolean) && honor != null ? { t: 'social', k: 'honor', party, nearby, honor, ...(mult != null ? { m: mult } : {}) } : null;
  }
  if (m.k === 'presence') { const row = validSocialRow(m); return row ? { t: 'social', k: 'presence', ...row } : null; }
  if (m.k === 'party') { if (m.party == null) return { t: 'social', k: 'party', party: null }; const party = validPartyView(m.party); return party ? { t: 'social', k: 'party', party } : null; }
  if (m.k === 'invite') { const inv = validInvite(m); return inv ? { t: 'social', k: 'invite', ...inv } : null; }
  if (m.k === 'note') { if (!NOTE_CODES.includes(m.code)) return null; return { t: 'social', k: 'note', code: m.code, acct: idOf(m.acct), name: m.name == null ? null : sanitizeName(m.name) }; }
  const text = sanitizeLabel(m.m, SOCIAL_ERROR_MAX, { filter: false });
  return text ? { t: 'social', k: 'error', m: text } : null;
}

export function validPartyFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'party') return null;
  const acct = idOf(m.acct), p = validPartyPose(m.p);
  return acct && p ? { t: 'party', acct, p } : null;
}

export const TRAV_KEYS = Object.freeze(['px', 'py', 'fx', 'fy', 'h', 'm', 'tv']);
// Equals BANDS_WIRE_MAX in travel/travelBands.js, so the relay's graph stays flat.
export const TRAV_BANDS_MAX = 8;
export const TRAV_CHASE_NEAR_PX = 5;
export function validTravWord(v, idRe, p) {
  if (!Array.isArray(v) || v.length > TRAV_BANDS_MAX || !p) return null;
  const out = [], seen = new Set();
  for (const e of v) {
    if (!Array.isArray(e) || e.length !== 4) return null;
    const [id, x, z, flag] = e;
    if (typeof id !== 'string' || !idRe.test(id) || seen.has(id) || (flag !== 1 && flag !== 2)) return null;
    if (flag === 1) {
      if (!(Number.isInteger(x) && Number.isInteger(z))) return null;
      const cx = Math.floor(x / PIXEL_UNITS), cy = 499 - Math.floor(z / PIXEL_UNITS);
      if (!worldPixelOk(cx) || !worldPixelOk(cy) || Math.max(Math.abs(cx - p.px), Math.abs(cy - p.py)) > TRAV_CHASE_NEAR_PX) return null;
    }
    if (flag === 2 && (x !== 0 || z !== 0)) return null;
    seen.add(id);
    out.push([id, x, z, flag]);
  }
  return out;
}
export function validTravWords(m, p) {
  const out = {};
  for (const [k, re] of /** @type {Array<[string, RegExp]>} */ ([['bd', OW_BAND_ID_RE], ['sr', OW_RAIDER_ID_RE]])) {
    if (m?.[k] == null) continue;
    const w = validTravWord(m[k], re, p);
    if (!w) return null;
    if (w.length) out[k] = w;
  }
  return out;
}
export function validTravellerMark(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  for (const k of Object.keys(p)) if (!TRAV_KEYS.includes(k)) return null;
  const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
  const px = worldPixelOk(p.px) ? p.px : null, py = worldPixelOk(p.py) ? p.py : null;
  const fx = whole(p.fx, 255), fy = whole(p.fy, 255), h = whole(p.h, 255), m = whole(p.m, TRAV_MODES.length - 1);
  if (px == null || py == null || fx == null || fy == null || h == null || m == null) return null;
  const tv = p.tv == null || p.tv === 0 ? 0 : p.tv === 1 ? 1 : null;
  if (tv == null) return null;
  return { px, py, fx, fy, h, m, tv };
}
export function validTravellerFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'trav') return null;
  const id = idOf(m.id);
  if (!id) return null;
  const p = m.p === null ? null : validTravellerMark(m.p);
  if (m.p !== null && !p) return null;
  const words = p ? (validTravWords(m, p) ?? {}) : {};
  return { t: 'trav', id, name: sanitizeName(m.name), sub: idOf(m.sub), p, ...words, ...readBadge(m), lv: readRenown(m), gt: readGuildTag(m), rb: readRibbon(m) };
}

export function validQuestFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'quest') return null;
  const acct = idOf(m.acct);
  if (!acct) return null;
  const name = m.name == null ? null : sanitizeName(m.name);
  const q = m.quest;
  if (!q || typeof q !== 'object' || Array.isArray(q)) return null;
  const questName = typeof q.questName === 'string' ? q.questName.slice(0, QUEST_NAME_MAX) : '';
  const displayName = typeof q.displayName === 'string' ? q.displayName.slice(0, QUEST_NAME_MAX) : '';
  if (!questName || !q.data || typeof q.data !== 'object' || Array.isArray(q.data)) return null;
  return { t: 'quest', acct, name, quest: { questName, displayName, data: q.data } };
}

export const AMAP_KEYS_MAX = 128;
export const AMAP_SEND_MS = 6000;
export const AMAP_HUB_MIN_MS = AMAP_SEND_MS / 2;
export const amapShareGate = (at, nowMs) => (at != null && nowMs - at < AMAP_HUB_MIN_MS ? { at, pass: false } : { at: nowMs, pass: true });
export const AMAP_ROOM_HZ_MAX = 16;
export const AMAP_ROW_RE = /^(?:act:)?\d{1,5}:\d{1,10}$/;
export const AMAP_DUNGEON_RE = /^-?\d{1,4}\/[^\u0000-\u001f\u007f]{1,64}$/;
export const validAmapRow = (v) => (typeof v === 'string' && v.length <= 24 && AMAP_ROW_RE.test(v) ? v : null);
export const validAmapDungeon = (v) => (typeof v === 'string' && v.length <= 72 && AMAP_DUNGEON_RE.test(v) ? v : null);
export function amapBody(m) {
  const k = validAmapDungeon(m?.k);
  if (!k || !Array.isArray(m.r) || m.r.length < 1 || m.r.length > AMAP_KEYS_MAX) return null;
  const r = [];
  const seen = new Set();
  for (const v of m.r) {
    if (!validAmapRow(v)) return null;
    if (!seen.has(v)) { seen.add(v); r.push(v); }
  }
  return { k, r };
}
export function validAmapFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'amap') return null;
  const acct = idOf(m.acct);
  if (!acct) return null;
  const body = amapBody(m);
  if (!body) return null;
  return { t: 'amap', acct, name: m.name == null ? null : sanitizeName(m.name), ...body };
}

// BUNNYFALL (quest files, src/quests/partyCredit.js and groupTalk.js): a party's word on a quest file, `{ t: 'qf', f }`,
// fanned by the hub to the sender's party alone. `qo` credits an objective, `{ k: 'qo', q, o, s }` (quest, objective,
// stage); `cv` steps a group conversation, `{ k: 'cv', q, s, w, n, op, i?, h? }` (quest, stage, speaker, node, the op,
// a reply's index, and the opener's account for every op but the opener's own `open`; `next` carries the reply the
// opener's step took). Small and frequent, so it has its own gates,
// not the quest share's cooldown.
export const QF_RELAY_MIN = 294;
export const relaySupportsQuestFiles = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= QF_RELAY_MIN; };
export const QF_KINDS = Object.freeze(['qo', 'cv']);
export const QF_CV_OPS = Object.freeze(['open', 'pick', 'agree', 'next', 'close']);
export const QF_HZ_MAX = 4;
export const QF_BURST = 8;
export const qfGate = (bucket, nowMs) => tokenGate(bucket, nowMs, QF_HZ_MAX, QF_BURST);
export const QF_ROOM_HZ_MAX = 32;
export const QF_IN_ROOM_HZ = (PARTY_MAX - 1) * QF_HZ_MAX;
export const QF_REPLY_MAX = 15;
const QF_QUEST_RE = /^[A-Za-z0-9_]{1,32}$/;
const QF_ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const QF_SYMBOL_RE = /^_[A-Za-z0-9_.]{1,40}_$/;
/** The body of a `qf` frame, checked, or null. @param {any} f */
export function qfBody(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f) || !QF_KINDS.includes(f.k)) return null;
  if (typeof f.q !== 'string' || !QF_QUEST_RE.test(f.q) || typeof f.s !== 'string' || !QF_ID_RE.test(f.s)) return null;
  if (f.k === 'qo') return typeof f.o === 'string' && QF_ID_RE.test(f.o) ? { k: 'qo', q: f.q, o: f.o, s: f.s } : null;
  if (typeof f.w !== 'string' || !QF_SYMBOL_RE.test(f.w) || typeof f.n !== 'string' || !QF_ID_RE.test(f.n) || !QF_CV_OPS.includes(f.op)) return null;
  const out = { k: 'cv', q: f.q, s: f.s, w: f.w, n: f.n, op: f.op };
  if (f.op === 'pick' || f.op === 'agree' || f.op === 'next') { if (!intIn(f.i, 0, QF_REPLY_MAX)) return null; out.i = f.i; }
  // A joiner's `open` names the opener it joins; the opener's own names none.
  if (f.op !== 'open' || f.h != null) { const h = idOf(f.h); if (!h) return null; out.h = h; }
  return out;
}
/** A `qf` frame from the hub, `{ t: 'qf', acct, name, f }`, checked, or null. */
export function validQfFrame(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || m.t !== 'qf') return null;
  const acct = idOf(m.acct);
  const f = qfBody(m.f);
  if (!acct || !f) return null;
  return { t: 'qf', acct, name: m.name == null ? null : sanitizeName(m.name), f };
}

export const TRADE_KINDS = Object.freeze(['ask', 'yes', 'no', 'offer', 'lock', 'confirm', 'commit', 'cancel']);
export const TRADE_ITEMS_MAX = 16;
export const TRADE_GOLD_MAX = 1_000_000_000;
export const TRADE_FRAME_MAX = 12 * 1024;
export const TRADE_DATA_MAX = TRADE_FRAME_MAX - 64;
export const TRADE_HZ_MAX = 8;
export const TRADE_ROOM_HZ_MAX = 32;
export const TRADE_ROOM_BYTES_PER_S = 192 * 1024;
export const TRADE_WHY = Object.freeze(['declined', 'cancelled', 'left', 'busy', 'timeout', 'range', 'refused']);
const TRADE_SID_RE = /^[A-Za-z0-9]{6,16}$/;
export const TRADE_REV_MAX = 1_000_000;

export const tradeGate = (bucket, nowMs) => tokenGate(bucket, nowMs, TRADE_HZ_MAX);
export const TRADE_IN_HZ_MAX = TRADE_HZ_MAX * 2;
export const tradeInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, TRADE_IN_HZ_MAX);

export const CAST_FRAME_MAX = 2 * 1024;
export const CAST_HZ_MAX = 4;
export const CAST_DEST_SENDERS_MAX = 8;
export const CAST_IN_HZ_MAX = CAST_HZ_MAX * 2;
export const CAST_LEVEL_MAX = 45;
export const CAST_EFFECTS_MAX = 3;
export const CAST_SETTING_MAX = 500;
export const CAST_ICON_MAX = 222;
export const CAST_NAME_MAX = 32;
// A relay closes the socket on an unknown frame type, so each *_RELAY_MIN gates sending until the welcome's relay
// version reaches it.
export const CAST_RELAY_MIN = 97;
export const PARK_RELAY_MIN = 99;
export const LOOK_RELAY_MIN = 109;
export const PARTY_TRAVEL_RELAY_MIN = 112;
export const relaySupportsPartyTravel = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PARTY_TRAVEL_RELAY_MIN; };
export const REST_OPT_RELAY_MIN = 120;
export const PARTY_WALK_RELAY_MIN = 124;
export const relaySupportsPartyWalk = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PARTY_WALK_RELAY_MIN; };
export const relaySupportsRestOpt = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= REST_OPT_RELAY_MIN; };
export const PARTY_LEAD_RELAY_MIN = 164;
export const relaySupportsPartyLead = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PARTY_LEAD_RELAY_MIN; };
export const TRAVELLER_RELAY_MIN = 122;
export const relaySupportsTravellers = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= TRAVELLER_RELAY_MIN; };
export const PARTY_MAP_RELAY_MIN = 134;
export const relaySupportsPartyMap = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PARTY_MAP_RELAY_MIN; };
export const relaySupportsLook = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= LOOK_RELAY_MIN; };
export const EVENT_RELAY_MIN = 110;
export const OWN_RELAY_MIN = 118;
export const relaySupportsOwn = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= OWN_RELAY_MIN; };
export const relaySupportsEvent = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= EVENT_RELAY_MIN; };
export const LIVE_EVENT_RELAY_MIN = Object.freeze({ dread: EVENT_RELAY_MIN, sunbaby: 163 });
export const relayKnowsLiveEvent = (v, kind) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Object.hasOwn(LIVE_EVENT_RELAY_MIN, kind) && Number(m[1]) >= LIVE_EVENT_RELAY_MIN[kind]; };
export const relaySupportsPark = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PARK_RELAY_MIN; };
export const relaySupportsCast = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CAST_RELAY_MIN; };
export const ROLL_RELAY_MIN = 102;
export const EMOTE_RELAY_MIN = 102;
export const DM_RELAY_MIN = 104;
export const relaySupportsDm = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= DM_RELAY_MIN; };
export const relaySupportsEmote = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= EMOTE_RELAY_MIN; };
export const HOLDEM_RELAY_MIN = 178;
export const ILIAC_RELAY_MIN = 182;
export const relaySupportsIliac = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ILIAC_RELAY_MIN; };
export const GAMBIT_RELAY_MIN = 204;
export const relaySupportsGambit = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GAMBIT_RELAY_MIN; };
export const relaySupportsHoldem = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= HOLDEM_RELAY_MIN; };
export const relaySupportsRoll = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ROLL_RELAY_MIN; };
export const CHAN_RELAY_MIN = 102;
export const relaySupportsChannels = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CHAN_RELAY_MIN; };
export const CAST_BURST_MAX = PARTY_MAX - 1;
export const castGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CAST_HZ_MAX, CAST_BURST_MAX);
export const castInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CAST_IN_HZ_MAX);
const CAST_SETTINGS = Object.freeze(['durationBase', 'durationMod', 'durationPerLevel', 'chanceBase', 'chanceMod', 'chancePerLevel',
  'magnitudeBaseLow', 'magnitudeBaseHigh', 'magnitudeLevelBase', 'magnitudeLevelHigh', 'magnitudePerLevel']);
export function validCastData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  if (!to) return null;
  const level = Number.isInteger(d.level) && d.level >= 1 && d.level <= CAST_LEVEL_MAX ? d.level : null;
  if (level === null) return null;
  const spell = castSpellOf(d.spell, CAST_RANGE_TYPES);
  if (!spell) return null;
  const capped = spell.maxScalingLevel ? Math.min(level, spell.maxScalingLevel) : level;
  return { to, level: capped, spell };
}
const CAST_RANGE_TYPES = Object.freeze([1, 2]);
function castSpellOf(sp, rangeTypes) {
  if (!sp || typeof sp !== 'object' || Array.isArray(sp)) return null;
  if (!validMaxScalingLevel(sp.maxScalingLevel)) return null;
  const maxScalingLevel = Number.isInteger(sp.maxScalingLevel) && sp.maxScalingLevel >= 1 ? sp.maxScalingLevel : null;
  const element = Number.isInteger(sp.element) && sp.element >= 0 && sp.element <= 4 ? sp.element : null;
  const rangeType = rangeTypes.includes(sp.rangeType) ? sp.rangeType : null;
  if (element === null || rangeType === null) return null;
  const icon = sp.icon == null ? 0 : (Number.isInteger(sp.icon) && sp.icon >= 0 && sp.icon <= CAST_ICON_MAX ? sp.icon : null);
  if (icon === null) return null;
  if (!Array.isArray(sp.effects) || sp.effects.length < 1 || sp.effects.length > CAST_EFFECTS_MAX) return null;
  const effects = [];
  for (const e of sp.effects) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
    if (!Number.isInteger(e.type) || e.type < 0 || e.type > 44) return null;
    const subType = Number.isInteger(e.subType) && e.subType >= -1 && e.subType <= 255 ? e.subType : null;
    if (subType === null) return null;
    const out = { type: e.type, subType };
    for (const k of CAST_SETTINGS) {
      const v = e[k] ?? 0;
      if (!Number.isInteger(v) || v < 0 || v > CAST_SETTING_MAX) return null;
      out[k] = v;
    }
    if (e.ramp === true && e.type === 1) out.ramp = true;
    effects.push(out);
  }
  const name = typeof sp.name === 'string' ? sanitizeLabel(sp.name).slice(0, CAST_NAME_MAX) : '';
  return { name, element, rangeType, icon, effects, ...(maxScalingLevel !== null ? { maxScalingLevel } : {}) };
}

export const CARD_FRAME_MAX = 4 * 1024;
export const CARD_HZ_MAX = 4;
export const CARD_IN_HZ_MAX = CARD_HZ_MAX * 2;
export const CARD_LEVEL_MAX = 999;
// Equal to MAX_STAT_VALUE in src/characters/statMods.js, which clamps a live attribute.
export const CARD_STAT_MAX = 100;
export const CARD_VITAL_MAX = 99999;
// The count of STAT_KEYS_ORDER in src/characters/statMods.js, the sheet's attribute order.
export const CARD_ATTRS = 8;
export const CARD_VITALS = 3;
export const CARD_RELAY_MIN = 102;
export const relaySupportsCard = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CARD_RELAY_MIN; };
export const cardGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CARD_HZ_MAX);
export const cardInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, CARD_IN_HZ_MAX);
export function validCard(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const n = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
  const level = Number.isInteger(c.level) && c.level >= 1 && c.level <= CARD_LEVEL_MAX ? c.level : null;
  if (level === null) return null;
  if (!Array.isArray(c.attrs) || c.attrs.length !== CARD_ATTRS) return null;
  const attrs = c.attrs.map((v) => n(v, CARD_STAT_MAX));
  if (attrs.includes(null)) return null;
  if (!Array.isArray(c.vitals) || c.vitals.length !== CARD_VITALS) return null;
  const vitals = c.vitals.map((v) => n(v, CARD_VITAL_MAX));
  if (vitals.includes(null)) return null;
  if (!c.look || typeof c.look !== 'object' || Array.isArray(c.look)) return null;
  return { level, attrs, vitals, look: validLook(c.look) };
}
export function validCardData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  if (!to) return null;
  if (d.ask === true && d.card === undefined) return { to, ask: true };
  if (d.ask !== undefined || d.card === undefined) return null;
  const card = validCard(d.card);
  return card ? { to, card } : null;
}

export const PAGE_HEAD_MAX = 120;
export const PAGE_LINE_MAX = 80;
export const PAGE_LINES_MAX = 60;
export const PAGE_FRAME_MAX = 12 * 1024;
export const PAGE_HZ_MAX = 1;
export const PAGE_IN_HZ_MAX = PAGE_HZ_MAX * 2;
export const PAGE_RELAY_MIN = 102;
export const relaySupportsPage = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= PAGE_RELAY_MIN; };
export const pageGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PAGE_HZ_MAX);
export const pageInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, PAGE_IN_HZ_MAX);
/**
 * @param {unknown} p
 * @returns {{ page: { head: string, lines: string[] } } | { error: 'no-page' | 'head-long' | 'line-long' | 'no-words' | 'page-long' }}
 */
export function pageLaw(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { error: 'no-page' };
  const { head: rawHead, lines: rawLines } = /** @type {{ head?: unknown, lines?: unknown }} */ (p);
  if (typeof rawHead !== 'string' || !Array.isArray(rawLines) || rawLines.some((l) => typeof l !== 'string')) return { error: 'no-page' };
  const head = wordsLine(rawHead);
  if (head.length > PAGE_HEAD_MAX) return { error: 'head-long' };
  const cleaned = rawLines.map(wordsLine);
  if (cleaned.some((l) => l.length > PAGE_LINE_MAX)) return { error: 'line-long' };
  const lines = foldBlankLines(cleaned);
  if (!lines.length) return { error: 'no-words' };
  if (lines.length > PAGE_LINES_MAX) return { error: 'page-long' };
  return { page: { head, lines } };
}
export const validPage = (p) => { const r = pageLaw(p); return 'page' in r ? r.page : null; };
export function validPageData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  if (!to) return null;
  const page = validPage(d.page);
  return page ? { to, page } : null;
}

export function validTradeData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.k !== 'string' || !TRADE_KINDS.includes(d.k)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  const s = typeof d.s === 'string' && TRADE_SID_RE.test(d.s) ? d.s : null;
  if (!to || !s) return null;
  const out = { to, k: d.k, s };
  const rev = (v) => (Number.isInteger(v) && v >= 0 && v <= TRADE_REV_MAX ? v : null);
  const items = (v) => {
    if (!Array.isArray(v) || v.length > TRADE_ITEMS_MAX) return null;
    for (const it of v) if (!it || typeof it !== 'object' || Array.isArray(it)) return null;
    return v;
  };
  const gold = (v) => (Number.isInteger(v) && v >= 0 && v <= TRADE_GOLD_MAX ? v : null);
  switch (d.k) {
    case 'ask': case 'yes': case 'no': break;
    case 'offer': {
      const r = rev(d.r), it = items(d.items), g = gold(d.g ?? 0);
      if (r === null || it === null || g === null) return null;
      out.r = r; out.items = it; out.g = g; break;
    }
    case 'lock': {
      const r = rev(d.r), o = rev(d.o);
      if (r === null || o === null || (d.l !== 0 && d.l !== 1)) return null;
      out.r = r; out.o = o; out.l = d.l; break;
    }
    case 'confirm': {
      const r = rev(d.r), o = rev(d.o);
      if (r === null || o === null) return null;
      out.r = r; out.o = o; break;
    }
    case 'commit': {
      const r = rev(d.r), o = rev(d.o), it = items(d.items), g = gold(d.g ?? 0);
      if (r === null || o === null || it === null || g === null) return null;
      out.r = r; out.o = o; out.items = it; out.g = g; break;
    }
    case 'cancel': {
      if (d.why !== undefined) { if (typeof d.why !== 'string' || !TRADE_WHY.includes(d.why)) return null; out.why = d.why; }
      break;
    }
    default: return null;
  }
  if (JSON.stringify(out).length > TRADE_DATA_MAX) return null;
  return out;
}

export const mintTradeSid = (rand = Math.random) => {
  let s = '';
  while (s.length < 10) s += rand().toString(36).slice(2);
  return s.slice(0, 10).padEnd(10, '0');
};

export const TRADE_RELAY_MIN = 91;
export const relaySupportsTrade = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= TRADE_RELAY_MIN; };

export const parkKey = (k) => `park:${k}`;
export const parkRegistryRoom = (k) => `parkreg:${k}`;
export const PARK_KEY_RE = /^[0-9a-f]{24}$/;
export async function parkKeyOf(sub, c) {
  const bytes = new TextEncoder().encode(`${sub}\n${c}`);
  const d = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (let i = 0; i < 12; i++) hex += d[i].toString(16).padStart(2, '0');
  return hex;
}
export const PARK_CHAR_RE = /^[A-Za-z0-9-]{8,64}$/;
export const PARK_INTERNAL_REG = '/internal/park/registry';
// A registry room answers its `reg`, a cell room one owner's park record (server/src/world/royalRoomGate.js).
export const PARK_INTERNAL_READ = '/internal/park/read';
export const PARK_INTERNAL_DROP = '/internal/park/drop';
export const PARK_CELL_MAX = 32;
export const PARK_ACCOUNT_MAX = 4;
export const PARK_TTL_MS = 72 * 3600 * 1000;
export const PARK_REFRESH_MS = 10 * 60 * 1000;
export const PARK_HZ_MAX = 2;
export const PARK_REACH = 8192;
export const cellRoomOfWire = (x, z) => worldRoom(Math.trunc(x / PIXEL_UNITS), 499 - Math.trunc(z / PIXEL_UNITS));
const PARK_TIERS = new Set([0, 25, 50, 75, 90]);
const PARK_KIND_DEPLOYED = 2;
export const parkGate = (bucket, now) => tokenGate(bucket, now, PARK_HZ_MAX);

export const LOOK_HZ_MAX = 0.5;
export const LOOK_MIN_MS = 1000 / LOOK_HZ_MAX;
export const lookGate = (bucket, now) => tokenGate(bucket, now, LOOK_HZ_MAX, 1);

export const PARK_WAGON_KINDS_MAX = 3;
export const PARK_WAGON_LOOK_MAX = 1295;
export const HORSE_LOOK_MAX = 6881279;
// The last index of HOME_ENTRIES in homeLaw.js, which is the guild's entry.
export const PARK_WAGON_ENTRY_MAX = 3;
export const PARK_WAGON_ENTRY_GUILD = 3;
export function validParkData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.c !== 'string' || !PARK_CHAR_RE.test(d.c)) return null;
  const a = d.a;
  if (a === undefined || a === null) return d.r === undefined || d.r === null ? { c: d.c } : null;
  if (!Array.isArray(a) || a.length !== 2 || !a.every(finite) || a.some((v) => Math.abs(v) > POSE_BOUND)) return null;
  const out = { c: d.c, a: [a[0], a[1]] };
  if (d.r === undefined || d.r === null) return out;
  const r = d.r;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const near = (x, z) => Math.abs(x - a[0]) <= PARK_REACH && Math.abs(z - a[1]) <= PARK_REACH;
  const rec = {};
  if (r.w !== undefined) {
    const w = r.w;
    if (!Array.isArray(w) || w.length !== 10 || !w.every(finite) || w[0] !== PARK_KIND_DEPLOYED) return null;
    if (!near(w[1], w[3]) || Math.abs(w[2]) > POSE_Y_BOUND) return null;
    const len = Math.hypot(w[4], w[5], w[6], w[7]);
    if (!(len > 0.5 && len < 2) || !PARK_TIERS.has(w[8])) return null;
    rec.w = [PARK_KIND_DEPLOYED, w[1], w[2], w[3], w[4] / len, w[5] / len, w[6] / len, w[7] / len, w[8], 0];
    if (Number.isInteger(r.wk) && r.wk >= 1 && r.wk <= PARK_WAGON_KINDS_MAX) rec.wk = r.wk;
    if (r.wh === 1) rec.wh = 1;
    if (Number.isInteger(r.wl) && r.wl >= 1 && r.wl <= PARK_WAGON_LOOK_MAX) rec.wl = r.wl;
    if (Number.isInteger(r.we) && r.we >= 1 && r.we <= PARK_WAGON_ENTRY_MAX) rec.we = r.we;
    if (rec.we === PARK_WAGON_ENTRY_GUILD && typeof r.wg === 'string' && GUILD_TAG_RE.test(r.wg)) rec.wg = r.wg;
  }
  if (r.h !== undefined) {
    const h = r.h;
    if (!Array.isArray(h) || h.length !== 6 || !h.every(finite) || h[5] !== 0) return null;
    const fl = Math.hypot(h[3], h[4]);
    if (!near(h[0], h[2]) || Math.abs(h[1]) > POSE_Y_BOUND || !(fl > 1e-6)) return null;
    rec.h = [h[0], h[1], h[2], h[3] / fl, h[4] / fl, 0];
  }
  if (r.n !== undefined) {
    if (typeof r.n !== 'string' || r.n.length > 124) return null;
    const n = sanitizeLabel(r.n, 31);
    if (n && rec.h) rec.n = n;
  }
  if (!rec.w && !rec.h) return null;
  if (Number.isInteger(r.hc) && r.hc >= 1 && r.hc <= HORSE_LOOK_MAX) rec.hc = r.hc;
  const ly = r.ly, spot = rec.w ? [rec.w[1], rec.w[3]] : null;
  if (spot && Array.isArray(ly) && ly.length === 2 && ly.every(finite) && ly.every((v) => Math.abs(v) <= POSE_BOUND) && Math.abs(ly[0] - spot[0]) <= WARDEN_LAND_REACH && Math.abs(ly[1] - spot[1]) <= WARDEN_LAND_REACH) {
    rec.ly = [ly[0], ly[1]];
    if (Number.isInteger(r.tw) && r.tw >= 0 && r.tw <= WARDEN_TOWN_MAX) rec.tw = r.tw;
    if (r.rd === 1) rec.rd = 1;
  }
  out.r = rec;
  return out;
}

export const WARDEN_ROAD_MS = 10 * 60 * 1000;
export const WARDEN_TOWN_CAP = 4;
export const WARDEN_LAND_REACH = PIXEL_UNITS;
export const WARDEN_TOWN_MAX = 0xffffffff;
export const WARDEN_RELAY_MIN = 191;
export const WARDEN_SPOT_NATIVES = POSE_NATIVES_PER_M;
export const parkSpotOf = (r) => (Array.isArray(r?.w) ? [r.w[1], r.w[3]] : Array.isArray(r?.h) ? [r.h[0], r.h[2]] : null);
export function parkSameSpot(a, b) {
  const p = parkSpotOf(a), q = parkSpotOf(b);
  return !!p && !!q && Array.isArray(a.w) === Array.isArray(b.w) && Math.abs(p[0] - q[0]) <= WARDEN_SPOT_NATIVES && Math.abs(p[1] - q[1]) <= WARDEN_SPOT_NATIVES;
}
export function wardenVerdicts(list, now) {
  const due = new Set();
  let next = null;
  const live = (Array.isArray(list) ? list : []).filter((e) => e && typeof e.k === 'string' && !e.y && Array.isArray(e.r?.w) && Array.isArray(e.r?.ly));
  const since = (e) => (Number.isFinite(e.since) ? e.since : Number.isFinite(e.at) ? e.at : now);
  for (const e of live) {
    if (e.r.rd !== 1) continue;
    const at = since(e) + WARDEN_ROAD_MS;
    if (now >= at) due.add(e.k);
    else next = next === null ? at : Math.min(next, at);
  }
  const towns = new Map();
  for (const e of live) {
    const at = Number.isInteger(e.r.tw) && !due.has(e.k) ? parkSpotOf(e.r) : null;
    if (!at) continue;
    const town = `${e.r.tw}@${Math.floor(at[0] / PIXEL_UNITS)},${Math.floor(at[1] / PIXEL_UNITS)}`;
    if (!towns.has(town)) towns.set(town, []);
    towns.get(town).push(e);
  }
  for (const teams of towns.values()) {
    if (teams.length <= WARDEN_TOWN_CAP) continue;
    teams.sort((x, y) => since(x) - since(y) || (x.k < y.k ? -1 : x.k > y.k ? 1 : 0));
    const seen = new Set(), own = [], extra = [];
    for (const e of teams) { const who = typeof e.sub === 'string' && e.sub ? e.sub : e.k; (seen.has(who) ? extra : own).push(e); seen.add(who); }
    for (const e of [...extra, ...own].slice(0, teams.length - WARDEN_TOWN_CAP)) due.add(e.k);
  }
  return { due: [...due], next };
}
export const WARDEN_RETRY_MS = 30 * 1000;
export const wardenDue = (at, now) => at === undefined || (at !== null && now >= at);
export function validParkYeet(m) {
  const pt = (p) => Array.isArray(p) && p.length === 2 && p.every(finite) && p.every((v) => Math.abs(v) <= POSE_BOUND);
  if (!m || typeof m !== 'object' || !Number.isFinite(m.at) || !pt(m.from) || !pt(m.to)) return null;
  if (Math.abs(m.to[0] - m.from[0]) > WARDEN_LAND_REACH || Math.abs(m.to[1] - m.from[1]) > WARDEN_LAND_REACH) return null;
  if (m.k !== undefined && !(typeof m.k === 'string' && PARK_KEY_RE.test(m.k))) return null;
  return { at: m.at, from: [m.from[0], m.from[1]], to: [m.to[0], m.to[1]], k: m.k ?? null };
}

export const CARAVAN_DECOR_KEY = 'caravan:decor';
export const CARAVAN_DOC_MIN_MS = 1000;
export const CARAVAN_RELAY_MIN = 187;
export const relaySupportsCaravan = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CARAVAN_RELAY_MIN; };
export function validCaravanData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.c !== 'string' || !PARK_CHAR_RE.test(d.c)) return null;
  if (d.d !== null && (!d.d || typeof d.d !== 'object' || Array.isArray(d.d))) return null;
  return { c: d.c, d: d.d };
}

export const DUEL_KINDS = Object.freeze(['ask', 'yes', 'no', 'start', 'cancel', 'strike', 'spell', 'end']);
export const DUEL_WHY = Object.freeze(['declined', 'cancelled', 'busy', 'timeout', 'range', 'outdoors', 'left', 'dead', 'draw', 'fell', 'yield']);
export const DUEL_BLOWS = Object.freeze(['melee', 'arrow']);
export const DUEL_SWINGS = Object.freeze(['StrikeUp', 'StrikeDownRight', 'StrikeDownLeft', 'StrikeDown', 'StrikeLeft', 'StrikeRight']);
export const DUEL_FRAME_MAX = 4 * 1024;
export const DUEL_DATA_MAX = DUEL_FRAME_MAX - 96;
export const DUEL_HZ_MAX = 10;
export const DUEL_IN_HZ_MAX = DUEL_HZ_MAX * 2;
export const DUEL_LEVEL_MAX = CAST_LEVEL_MAX;
export const DUEL_STAT_MAX = 100;
export const DUEL_SKILL_MAX = 100;
export const DUEL_RACE_MAX = 8;
export const DUEL_TEMPLATE_MAX = 65535;
export const DUEL_MATERIAL_MAX = 15;
export const DUEL_DRAW_MS_MAX = 60_000;
export const DUEL_DMG_MAX = CARD_VITAL_MAX;
export const DUEL_SEQ_MAX = 1_000_000;
const DUEL_SID_RE = /^[A-Za-z0-9]{6,16}$/;
const DUEL_U32 = 0xFFFFFFFF;
export const DUEL_RELAY_MIN = 107;
export const relaySupportsDuel = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= DUEL_RELAY_MIN; };
export const RENOWN_RELAY_MIN = 111;
export const relaySupportsRenown = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= RENOWN_RELAY_MIN; };
export const GUILD_RELAY_MIN = 115;
export const relaySupportsGuild = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GUILD_RELAY_MIN; };
export const HOME_RELAY_MIN = 205;
export const relaySupportsHome = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= HOME_RELAY_MIN; };
export const BAN_RELAY_MIN = 215;
export const relaySupportsBan = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= BAN_RELAY_MIN; };
export const LANG_RELAY_MIN = 196;
export const relaySupportsLang = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= LANG_RELAY_MIN; };
export const TRADE_CHAN_RELAY_MIN = 201;
export const relaySupportsTradeChan = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= TRADE_CHAN_RELAY_MIN; };
export const duelGate = (bucket, nowMs) => tokenGate(bucket, nowMs, DUEL_HZ_MAX);
// Co-op moves (src/net/coopThrowHost.js): `throw` asks a party mate, `thrown` and `nothrow` answer; `cover` tells a
// shield holder the blow it covered (`n`, damage), `boost` tells a crouching mate they were leapt off. Each client
// decides for itself; the relay only routes to `to` with the sender's account.
export const COOP_KINDS = Object.freeze(['throw', 'thrown', 'nothrow', 'cover', 'boost']);
export const COOP_COVER_MAX = 10000;
export const COOP_FRAME_MAX = 256;
export const COOP_HZ_MAX = 4;
export const COOP_IN_HZ_MAX = COOP_HZ_MAX * 2;
export const COOP_RELAY_MIN = 307;
export const relaySupportsCoop = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= COOP_RELAY_MIN; };
export const coopGate = (bucket, nowMs) => tokenGate(bucket, nowMs, COOP_HZ_MAX);
export const coopInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, COOP_IN_HZ_MAX);
/** A coop frame's data, projected: `to`, `k`, and for a throw its ground direction `d` (a unit [x, z]). */
export function validCoopData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  if (!to || typeof d.k !== 'string' || !COOP_KINDS.includes(d.k)) return null;
  if (d.k === 'cover') return Number.isInteger(d.n) && d.n >= 0 && d.n <= COOP_COVER_MAX ? { to, k: 'cover', n: d.n } : null;
  if (d.k !== 'throw') return { to, k: d.k };
  const v = d.d;
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite) || Math.abs(Math.hypot(v[0], v[1]) - 1) > 0.01) return null;
  return { to, k: 'throw', d: [v[0], v[1]] };
}
export const duelInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, DUEL_IN_HZ_MAX);
const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function duelPoint(p) {
  if (!Array.isArray(p) || p.length !== 3 || !p.every(finite)) return null;
  if (Math.abs(p[0]) > POSE_BOUND || Math.abs(p[2]) > POSE_BOUND || Math.abs(p[1]) > POSE_Y_BOUND) return null;
  return [p[0], p[1], p[2]];
}
function duelWeapon(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
  if (!intIn(w.t, 0, DUEL_TEMPLATE_MAX) || !intIn(w.m, 0, DUEL_MATERIAL_MAX) || !intIn(w.c, 0, 100)) return null;
  return { t: w.t, m: w.m, c: w.c };
}
export function validDuelData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.k !== 'string' || !DUEL_KINDS.includes(d.k)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  const s = typeof d.s === 'string' && DUEL_SID_RE.test(d.s) ? d.s : null;
  if (!to || !s) return null;
  const out = { to, k: d.k, s };
  switch (d.k) {
    case 'ask': case 'yes': case 'no': break;
    case 'start': {
      const c = duelPoint(d.c);
      if (!c) return null;
      out.c = c; break;
    }
    case 'cancel': case 'end': {
      if (d.why === undefined) { if (d.k === 'end') return null; break; }
      if (typeof d.why !== 'string' || !DUEL_WHY.includes(d.why)) return null;
      out.why = d.why; break;
    }
    case 'strike': {
      const p = duelPoint(d.p);
      if (!intIn(d.n, 1, DUEL_SEQ_MAX) || !DUEL_BLOWS.includes(d.by) || !p || !intIn(d.d, 0, DUEL_DMG_MAX)) return null;
      out.n = d.n; out.by = d.by; out.p = p; out.d = d.d;
      if (d.w !== undefined && d.w !== null) { const w = duelWeapon(d.w); if (!w) return null; out.w = w; }
      if (d.sw !== undefined) { if (!DUEL_SWINGS.includes(d.sw)) return null; out.sw = d.sw; }
      if (d.at !== undefined) { if (!intIn(d.at, 0, DUEL_DRAW_MS_MAX)) return null; out.at = d.at; }
      break;
    }
    case 'spell': {
      const p = duelPoint(d.p);
      if (!intIn(d.n, 1, DUEL_SEQ_MAX) || !p || !intIn(d.d, 0, DUEL_DMG_MAX)) return null;
      out.n = d.n; out.p = p; out.d = d.d; break;
    }
    default: return null;
  }
  if (JSON.stringify(out).length > DUEL_DATA_MAX) return null;
  return out;
}

export const DUEL_REF_RELAY_MIN = 185;
export const relaySupportsDuelRef = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= DUEL_REF_RELAY_MIN; };
export const BOSS_REF_RELAY_MIN = 188;
export const relaySupportsBossRef = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= BOSS_REF_RELAY_MIN; };
export const DUEL_REF_KINDS = Object.freeze(['bout', 'hp', 'end', 'no']);
export const DUEL_REF_RECEIPT_MAX = 512;
function duelRefVitals(h) {
  if (!Array.isArray(h) || h.length !== 2) return null;
  const out = [];
  for (const v of h) {
    if (!Array.isArray(v) || v.length !== 3 || typeof v[0] !== 'string' || !ID_RE.test(v[0]) || !intIn(v[1], 0, CARD_VITAL_MAX) || !intIn(v[2], 1, CARD_VITAL_MAX)) return null;
    out.push([v[0], Math.min(v[1], v[2]), v[2]]);
  }
  return out[0][0] === out[1][0] ? null : out;
}
export function validDuelRefOut(m) {
  if (!m || typeof m !== 'object' || m.t !== 'dref' || typeof m.k !== 'string' || !DUEL_REF_KINDS.includes(m.k)) return null;
  const s = typeof m.s === 'string' && DUEL_SID_RE.test(m.s) ? m.s : null;
  if (!s) return null;
  switch (m.k) {
    case 'bout': {
      const h = duelRefVitals(m.h);
      if (typeof m.op !== 'string' || !ID_RE.test(m.op) || !intIn(m.ms, 0, 60_000) || !h) return null;
      return { k: 'bout', s, op: m.op, ms: m.ms, h };
    }
    case 'hp': {
      const h = duelRefVitals(m.h);
      if (typeof m.by !== 'string' || !ID_RE.test(m.by) || typeof m.to !== 'string' || !ID_RE.test(m.to) || !intIn(m.d, 0, CARD_VITAL_MAX) || !intIn(m.r, 0, 2) || !h) return null;
      return { k: 'hp', s, by: m.by, to: m.to, d: m.d, r: m.r, h };
    }
    case 'end': {
      if (typeof m.w !== 'string' || (m.w !== '' && !ID_RE.test(m.w)) || typeof m.why !== 'string' || !DUEL_WHY.includes(m.why)) return null;
      if (m.rc !== undefined && (typeof m.rc !== 'string' || !m.rc.length || m.rc.length > DUEL_REF_RECEIPT_MAX)) return null;
      return { k: 'end', s, w: m.w, why: m.why, ...(m.rc !== undefined ? { rc: m.rc } : {}) };
    }
    case 'no': {
      if (typeof m.why !== 'string' || !DUEL_WHY.includes(m.why)) return null;
      return { k: 'no', s, why: m.why };
    }
    default: return null;
  }
}

export const WED_KINDS = Object.freeze(['ask', 'yes', 'no', 'done']);
export const WED_WHY = Object.freeze(['declined', 'busy', 'temple', 'house', 'wed', 'timeout', 'cancelled', 'refused']);
export const WED_FRAME_MAX = 512;
export const WED_HZ_MAX = 2;
export const WED_IN_HZ_MAX = WED_HZ_MAX * 2;
export const WED_RELAY_MIN = 174;
export const relaySupportsWed = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WED_RELAY_MIN; };
export const wedGate = (bucket, nowMs) => tokenGate(bucket, nowMs, WED_HZ_MAX);
export const wedInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, WED_IN_HZ_MAX);
export function validWedData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.k !== 'string' || !WED_KINDS.includes(d.k)) return null;
  const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
  const s = typeof d.s === 'string' && DUEL_SID_RE.test(d.s) ? d.s : null;
  if (!to || !s) return null;
  const out = { to, k: d.k, s };
  if (d.why !== undefined) {
    if (d.k !== 'no' || typeof d.why !== 'string' || !WED_WHY.includes(d.why)) return null;
    out.why = d.why;
  }
  return out;
}

export const WILD_KINDS = Object.freeze(['strike', 'spell', 'worn', 'pick', 'zone', 'fall', 'take', 'helm', 'shot', 'board']);
export const WILD_DIRECTED = Object.freeze(['strike', 'spell', 'worn', 'shot']);
export const SEA_PVP_KINDS = Object.freeze(['helm', 'shot', 'board']);
export const SEA_PVP_RELAY_MIN = 246;
export const relaySupportsSeaPvp = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SEA_PVP_RELAY_MIN; };
export const SEA_SHOT_MAX = 8000;
export const SEA_TOUGH_WIRE_MAX = 240;
export const WILD_OUT_KINDS = Object.freeze(['ri', 'rm', 'got', 'no', 'gone', 'cr']);
// Equals WILD_RECEIPT_MAX in wildReceipt.js.
export const WILD_COLLECT_MAX = 512;
export const WILD_COLLECT_RELAY_MIN = 205;
export const relaySupportsWildCollect = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WILD_COLLECT_RELAY_MIN; };
export const WILD_FRAME_MAX = 12 * 1024;
export const WILD_DATA_MAX = WILD_FRAME_MAX - 96;
export const WILD_ITEMS_MAX = 16;
export const WILD_REMAINS_ITEMS_MAX = 96;
export const WILD_REMAINS_MS = 12 * 60_000;
export const WILD_ROOM_REMAINS_MAX = 24;
export const WILD_STACK_MAX = 1_000_000;
export const WILD_HZ_MAX = 12;
export const WILD_IN_HZ_MAX = WILD_HZ_MAX * 2;
export const WILD_RELAY_MIN = 177;
export const relaySupportsWild = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WILD_RELAY_MIN; };

export const WDUN_RELAY_MIN = 177;
export const WDUN_GIANTS_RELAY_MIN = 177;
export const relaySupportsWdunGiants = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WDUN_GIANTS_RELAY_MIN; };
export const relaySupportsWdun = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WDUN_RELAY_MIN; };
export const WDUN_SEA_RELAY_MIN = 246;
export const SEA_FLEET_PERIOD_MS = 3 * 3_600_000;
export const seaFleetSailing = (nowMs) => Math.floor(nowMs / SEA_FLEET_PERIOD_MS);
// FLEET_OFFSET_MS and FLEET_SAIL_MS are copies of the values in systems/naval/sea/seaEvents.js for the relay's
// bundle.
export const SEA_FLEET_OFFSET_MS = 60 * 60_000;
export const SEA_FLEET_SAIL_MS = 90 * 60_000;
export const SEA_FLEET_LATE_MS = 60_000;
export const relaySupportsWdunSea = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WDUN_SEA_RELAY_MIN; };
export const WDUN_DAY_MS = 24 * 3_600_000;
export const WDUN_LOCK_MS = 60 * 60_000;
export const WDUN_RESET_MS = 20 * 60_000;
export const WDUN_HERE_MS = 60_000;
export const WDUN_STALE_MS = 3 * 60_000;
export const WDUN_FRAME_MAX = 160;
export const WDUN_HZ_MAX = 2;
const WDUN_HALL = /^(\d{1,3}),(\d{1,3})$/;
// CELLS_W and CELLS_H are copies of the values in world/ethericSea.js for the relay's bundle.
const WDUN_SEA = /^e(\d{1,3}),(\d{1,3})$/;
export const WDUN_SEA_CELLS_W = 806;
export const WDUN_SEA_CELLS_H = 499;
export const seaVaultMapId = (cx, cy) => (((0xe7 << 20) | (500000 + cy * WDUN_SEA_CELLS_W + cx)) >>> 0);
export const seaVaultKey = (cx, cy) => `e${cx},${cy}`;
export const SEA_VAULT_LANE = 0xe8;
export const seaVaultRoomMapId = (cx, cy) => (((SEA_VAULT_LANE << 20) | (500000 + cy * WDUN_SEA_CELLS_W + cx)) >>> 0);
export function seaVaultRoomId(/** @type {unknown} */ mapId, /** @type {unknown} */ hall) {
  const sea = seaVaultCell(hall);
  return sea && Number(mapId) === seaVaultMapId(sea[0], sea[1]) ? seaVaultRoomMapId(sea[0], sea[1]) : mapId;
}
// A copy of ETHER_BOX in world/ethericSea.js, for the relay and account service bundles.
export const WILD_SEA_BOX = Object.freeze({ x0: 64, x1: 8128, y0: -7680, y1: -2688 });
const seaPlaceCell = (id) => {
  if (!Number.isSafeInteger(id) || id <= 0 || id > 0xffffffff || (id >>> 20 !== 0xe7 && id >>> 20 !== SEA_VAULT_LANE)) return null;
  const n = (id & 0xfffff) - 500000, cy = Math.floor(n / WDUN_SEA_CELLS_W);
  return n >= 0 && cy < WDUN_SEA_CELLS_H ? [n % WDUN_SEA_CELLS_W, cy] : null;
};
export function seaRoomOf(key) {
  if (typeof key !== 'string' || key.length > 96) return false;
  const w = /^world:(-?\d{1,4}),(-?\d{1,4})$/.exec(key);
  if (w) {
    const x = (Number(w[1]) + 0.5) * WORLD_CELL, y = (Number(w[2]) + 0.5) * WORLD_CELL;
    return x >= WILD_SEA_BOX.x0 && x < WILD_SEA_BOX.x1 && y >= WILD_SEA_BOX.y0 && y < WILD_SEA_BOX.y1;
  }
  const p = /^(?:dungeon|interior):m([1-9]\d{0,9})(?:\.|$)/.exec(key);
  return !!p && seaPlaceCell(Number(p[1])) != null;
}
export const seaRoomCell = (key) => {
  const m = typeof key === 'string' ? /^dungeon:m([1-9]\d{0,9})$/.exec(key) : null;
  return m ? seaPlaceCell(Number(m[1])) : null;
};
export function seaVaultCell(h) {
  const m = typeof h === 'string' ? WDUN_SEA.exec(h) : null;
  if (!m) return null;
  const cx = Number(m[1]), cy = Number(m[2]);
  return cx < WDUN_SEA_CELLS_W && cy < WDUN_SEA_CELLS_H ? [cx, cy] : null;
}
export function wdunHall(h) {
  const sea = seaVaultCell(h);
  if (sea) return seaVaultKey(sea[0], sea[1]);
  const m = typeof h === 'string' ? WDUN_HALL.exec(h) : null;
  if (!m) return null;
  const x = Number(m[1]), y = Number(m[2]);
  return x >= 0 && x < 1000 && y >= 0 && y < 500 ? `${x},${y}` : null;
}
const WDUN_IN = new Set(['hi', 'in', 'out', 'here', 'die', 'gk', 'fk']);
export function validWdunIn(m) {
  if (!m || typeof m !== 'object' || !WDUN_IN.has(m.k)) return null;
  if (m.k === 'hi') return { k: 'hi' };
  if (m.k === 'gk') return Number.isSafeInteger(m.g) && m.g >= 0 && m.g < 8 ? { k: 'gk', g: m.g } : null;
  if (m.k === 'fk') return fleetN(m.n) ? { k: 'fk', n: m.n } : null;
  const h = wdunHall(m.h);
  return h ? { k: m.k, h } : null;
}
const msOf = (v) => (Number.isFinite(v) && v >= 0 && v <= 7 * WDUN_DAY_MS ? Math.round(v) : null);
const giantPairs = (list) => (Array.isArray(list) ? list.slice(0, 8).filter((e) => Array.isArray(e) && Number.isSafeInteger(e[0]) && e[0] >= 0 && e[0] < 8 && msOf(e[1]) != null).map((e) => [e[0], msOf(e[1])]) : []);
const fleetN = (n) => Number.isSafeInteger(n) && n >= 0 && n < 1e8;
const fleetList = (list) => (Array.isArray(list) ? list.slice(0, 4).filter(fleetN) : []);
const pairs = (list, max = 64) => (Array.isArray(list) ? list.slice(0, max).map((e) => (Array.isArray(e) ? [wdunHall(e[0]), msOf(e[1])] : [null, null])).filter(([h, ms]) => h && ms != null) : []);
export function validWdunOut(m) {
  if (!m || typeof m !== 'object' || m.t !== 'wdun') return null;
  if (m.k === 'st') {
    const day = Number.isSafeInteger(m.day) && m.day >= 0 && m.day < 1e7 ? m.day : null;
    if (day == null) return null;
    return { k: 'st', day, now: Number.isFinite(m.now) ? m.now : null, locks: pairs(m.locks), crows: pairs(m.crows, 128), giants: giantPairs(m.giants), fleets: fleetList(m.fleets) };
  }
  if (m.k === 'ok') { const h = wdunHall(m.h); const ep = Number.isSafeInteger(m.ep) && m.ep >= 0 && m.ep < 1e9 ? m.ep : 0; return h ? { k: 'ok', h, ep } : null; }
  if (m.k === 'no') { const h = wdunHall(m.h); const left = msOf(m.left); return h && left != null ? { k: 'no', h, left } : null; }
  if (m.k === 'lk') { const h = wdunHall(m.h); const left = msOf(m.left); return h && left != null ? { k: 'lk', h, left } : null; }
  if (m.k === 'cr') return { k: 'cr', crows: pairs(m.crows, 128), ...(typeof m.who === 'string' && m.who.length > 0 && m.who.length <= 128 ? { who: m.who } : {}) };
  if (m.k === 'gd') return { k: 'gd', giants: giantPairs(m.giants) };
  if (m.k === 'fd') return { k: 'fd', fleets: fleetList(m.fleets) };
  return null;
}
export const WDUN_INTERNAL_RESET = '/internal/wdun/reset';
export const WDUN_INTERNAL_KIN = '/internal/wdun/kin';
export const WDUN_INTERNAL_GONE = '/internal/wdun/gone';
export const WILD_INTERNAL_VIT = '/internal/wild/vit';
export const WDUN_SALT = 7;
export const spawnedHallMapId = (x, y) => (((WDUN_SALT << 20) | (y * 1000 + x)) >>> 0);
export const wdunRoomKey = (h) => {
  const k = wdunHall(h);
  if (!k) return null;
  const sea = seaVaultCell(k);
  if (sea) return `dungeon:m${seaVaultRoomMapId(sea[0], sea[1])}`;
  const [x, y] = k.split(',').map(Number);
  return `dungeon:m${spawnedHallMapId(x, y)}`;
};
export const wdunHallOfRoom = (key) => {
  const m = typeof key === 'string' ? /^dungeon:m([1-9]\d{0,9})$/.exec(key) : null;
  const id = m ? Number(m[1]) : 0;
  if (!id || id > 0xffffffff || id >>> 20 !== WDUN_SALT) return null;
  const px = id & 0xfffff, h = wdunHall(`${px % 1000},${Math.floor(px / 1000)}`);
  return h && wdunRoomKey(h) === key ? h : null;
};
export const wildGate = (bucket, nowMs) => tokenGate(bucket, nowMs, WILD_HZ_MAX);
export const wildInGate = (bucket, nowMs) => tokenGate(bucket, nowMs, WILD_IN_HZ_MAX);
export const WILD_ID_RE = /^[A-Za-z0-9]{6,16}$/;
const WILD_BLOW_SID = 'wildzone';
export function wildPoint(p) {
  if (!Array.isArray(p) || p.length !== 3 || !p.every(finite)) return null;
  if (Math.abs(p[0]) > POSE_BOUND || Math.abs(p[2]) > POSE_BOUND || Math.abs(p[1]) > POSE_Y_BOUND) return null;
  return [p[0], p[1], p[2]];
}
function wildItems(v, min = 1) {
  if (!Array.isArray(v) || v.length < min || v.length > WILD_ITEMS_MAX) return null;
  for (const it of v) if (!it || typeof it !== 'object' || Array.isArray(it)) return null;
  return v;
}
export function validWildData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (typeof d.k !== 'string' || !WILD_KINDS.includes(d.k)) return null;
  let out = null;
  if (d.k === 'strike' || d.k === 'spell') {
    const b = validDuelData({ ...d, s: WILD_BLOW_SID });
    if (!b) return null;
    out = { ...b };
    delete out.s;
  } else if (d.k === 'worn') {
    const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
    const s = typeof d.s === 'string' && WILD_ID_RE.test(d.s) ? d.s : null;
    const it = wildItems(d.items, 0);
    if (!to || !s || !it) return null;
    out = { to, k: 'worn', s, items: it };
  } else if (d.k === 'zone') {
    if (d.z !== 0 && d.z !== 1) return null;
    out = { k: 'zone', z: d.z, ...(d.z === 0 && d.dd === 1 ? { dd: 1 } : {}) };
  } else if (d.k === 'helm') {
    if (!intIn(d.hl, -1, 4) || !intIn(d.t, 100, SEA_TOUGH_WIRE_MAX) || !intIn(d.u, d.hl >= 0 ? 1 : 0, 0x7fffffff) || !intIn(d.h, 0, 1000)) return null;
    out = { k: 'helm', hl: d.hl, t: d.t, u: d.u, h: d.h };
  } else if (d.k === 'shot') {
    const to = typeof d.to === 'string' && ID_RE.test(d.to) ? d.to : null;
    if (!to || !intIn(d.d, 0, SEA_SHOT_MAX) || !intIn(d.s, 0, SEA_SHOT_MAX) || (d.f !== 0 && d.f !== 1)) return null;
    out = { to, k: 'shot', d: d.d, s: d.s, f: d.f };
  } else if (d.k === 'board') {
    const r = typeof d.r === 'string' && WILD_ID_RE.test(d.r) ? d.r : null;
    if (!r) return null;
    out = { k: 'board', r };
  } else {
    const r = typeof d.r === 'string' && WILD_ID_RE.test(d.r) ? d.r : null;
    if (!r) return null;
    if (d.k === 'pick') {
      if (!intIn(d.w, -1, WILD_ITEMS_MAX - 1)) return null;
      out = { k: 'pick', r, w: d.w };
      if (d.t !== undefined || d.m !== undefined) {
        if (d.w < 0 || !intIn(d.t, 0, 65535) || !intIn(d.m, 0, 65535)) return null;
        out.t = d.t; out.m = d.m;
      }
    } else if (d.k === 'fall') {
      const p = wildPoint(d.p), items = wildItems(d.items);
      if (!p || !items || (d.last !== 0 && d.last !== 1)) return null;
      if (typeof d.o !== 'string' || !d.o.length || d.o.length > WILD_ORDER_MAX) return null;
      out = { k: 'fall', r, p, items, last: d.last, o: d.o };
    } else {
      if (!intIn(d.i, 0, WILD_REMAINS_ITEMS_MAX - 1) || !intIn(d.n, 1, WILD_STACK_MAX)) return null;
      out = { k: 'take', r, i: d.i, n: d.n };
    }
  }
  if (JSON.stringify(out).length > WILD_DATA_MAX) return null;
  return out;
}
// Equals TOKEN_MAX_CHARS in identityToken.js.
export const WILD_ORDER_MAX = 1024;
export const WILD_REF_RELAY_MIN = 185;
export const relaySupportsWildRef = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= WILD_REF_RELAY_MIN; };
export const WILD_REF_KINDS = Object.freeze(['hp', 'fell', 'rc', 'hull', 'wreck', 'wc', 'down']);
// Equal to WILD_REF.riseMs in wildRef.js, which this file does not import.
export const WILD_DOWN_MS_MAX = 120_000;
export function validWildRefOut(m) {
  if (!m || typeof m !== 'object' || m.t !== 'wref' || typeof m.k !== 'string' || !WILD_REF_KINDS.includes(m.k)) return null;
  const idOk = (x) => typeof x === 'string' && ID_RE.test(x);
  if (m.k === 'hp') {
    const h = duelRefVitals(m.h);
    if (!idOk(m.by) || !idOk(m.to) || !intIn(m.d, 0, CARD_VITAL_MAX) || !intIn(m.r, 0, 2) || !h) return null;
    return { k: 'hp', by: m.by, to: m.to, d: m.d, r: m.r, h };
  }
  if (m.k === 'hull') {
    if (!idOk(m.by) || !idOk(m.to) || !intIn(m.d, 0, 1000) || !intIn(m.s, 0, 1000) || (m.f !== 0 && m.f !== 1) || !intIn(m.h, 0, 1000)) return null;
    return { k: 'hull', by: m.by, to: m.to, d: m.d, s: m.s, f: m.f, h: m.h };
  }
  if (m.k === 'down') return validWildDown(m);
  const r = typeof m.r === 'string' && WILD_ID_RE.test(m.r) ? m.r : null;
  if (!r) return null;
  if (m.k === 'fell') return idOk(m.id) && idOk(m.by) ? { k: 'fell', id: m.id, by: m.by, r } : null;
  if (m.k === 'wreck') return idOk(m.id) && idOk(m.by) ? { k: 'wreck', id: m.id, by: m.by, r } : null;
  if (m.k === 'wc') return typeof m.rc === 'string' && m.rc.length && m.rc.length <= DUEL_REF_RECEIPT_MAX ? { k: 'wc', r, rc: m.rc } : null;
  return typeof m.rc === 'string' && m.rc.length && m.rc.length <= DUEL_REF_RECEIPT_MAX ? { k: 'rc', r, rc: m.rc } : null;
}
function validWildDown(/** @type {any} */ m) {
  if (!intIn(m.ms, 1, WILD_DOWN_MS_MAX)) return null;
  if (m.r === undefined && m.p === undefined) return { k: 'down', ms: m.ms };
  const r = typeof m.r === 'string' && WILD_ID_RE.test(m.r) ? m.r : null;
  if (!r) return null;
  if (m.p === undefined) return { k: 'down', ms: m.ms, r };
  const p = wildPoint(m.p);
  return p ? { k: 'down', ms: m.ms, r, p } : null;
}
export const wildDirected = (d) => !!d && WILD_DIRECTED.includes(d.k);
export function validWildOut(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || !WILD_OUT_KINDS.includes(m.k)) return null;
  const r = typeof m.r === 'string' && WILD_ID_RE.test(m.r) ? m.r : null;
  if (!r) return null;
  switch (m.k) {
    case 'ri': {
      const p = wildPoint(m.p);
      if (!p || !intIn(m.ttl, 0, WILD_REMAINS_MS) || !intIn(m.off, 0, WILD_REMAINS_ITEMS_MAX - 1) || (m.end !== 0 && m.end !== 1)) return null;
      if (!Array.isArray(m.items) || m.items.length > WILD_ITEMS_MAX || m.off + m.items.length > WILD_REMAINS_ITEMS_MAX) return null;
      for (const it of m.items) if (it !== null && (!it || typeof it !== 'object' || Array.isArray(it))) return null;
      const os = typeof m.os === 'string' && m.os.length <= 64 ? m.os : null;
      const oid = typeof m.oid === 'string' && ID_RE.test(m.oid) ? m.oid : null;
      const killer = typeof m.wk === 'string' && m.wk.length <= 64 && intIn(m.wi, 0, WILD_REMAINS_ITEMS_MAX - 1) ? { wk: m.wk, wi: m.wi } : {};
      return { k: 'ri', r, p, nm: typeof m.nm === 'string' ? sanitizeName(m.nm) : '', os, oid, ttl: m.ttl, off: m.off, items: m.items, end: m.end, ...killer };
    }
    case 'rm': return intIn(m.i, 0, WILD_REMAINS_ITEMS_MAX - 1) && intIn(m.n, 1, WILD_STACK_MAX) ? { k: 'rm', r, i: m.i, n: m.n } : null;
    case 'got': return intIn(m.i, 0, WILD_REMAINS_ITEMS_MAX - 1) && m.it && typeof m.it === 'object' && !Array.isArray(m.it) ? { k: 'got', r, i: m.i, it: m.it } : null;
    case 'no': return intIn(m.i, 0, WILD_REMAINS_ITEMS_MAX - 1) ? { k: 'no', r, i: m.i } : null;
    case 'cr': return intIn(m.i, 0, WILD_REMAINS_ITEMS_MAX - 1) && typeof m.cr === 'string' && m.cr.length > 0 && m.cr.length <= WILD_COLLECT_MAX ? { k: 'cr', r, i: m.i, cr: m.cr } : null;
    default: return { k: 'gone', r };
  }
}

export const GATE_KINDS = Object.freeze(['in', 'hit', 'spent', 'site', 'xhit', 'ahit', 'heal', 'vt']);
export const GATE_BRAIN_V = 7;
export const GATE_BRAIN_MIN = 7;
export const GATE_OUT_KINDS = Object.freeze(['st', 'mv', 'atk', 'hp', 'ph', 'wrath', 'fell', 'rcpt', 'no', 'fed', 'cx', 'cxh', 'cxb', 'stun', 'ad', 'amv', 'aatk', 'ah', 'adie', 'bd', 'vgw', 'sdh', 'kn', 'kr', 'rj', 'tithe', 'cpf', 'cpw', 'go', 'cf']);
export const GATE_LV_WIRE_MAX = 999;
export const GATE_DMG_WIRE_MAX = 100_000;
export const GATE_SEQ_MAX = 0x7fffffff;
export const GATE_HZ_MAX = 28;
export const BODY_WORD_MAX = 1000;
// The pace equals BODY_SAY_MS in bossBody.js, on a bucket apart from the fight blows.
export const BODY_WORD_HZ_MAX = 4;
export const bodyWordGate = (bucket, nowMs) => tokenGate(bucket, nowMs, BODY_WORD_HZ_MAX);
export const bodyWordRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, BODY_WORD_HZ_MAX, BODY_WORD_HZ_MAX + 4);
export const gateGate = (bucket, nowMs) => tokenGate(bucket, nowMs, GATE_HZ_MAX);
export const GATE_RELAY_MIN = 113;
export const relaySupportsGate = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GATE_RELAY_MIN; };
export const ARENA_HZ_MAX = 16;
export const arenaGate = (bucket, nowMs) => tokenGate(bucket, nowMs, ARENA_HZ_MAX);
export const ARENA_RELAY_MIN = 155;
export const relaySupportsArena = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ARENA_RELAY_MIN; };
export const readArenaOut = (m) => validArenaOut(m);
export const GATE_SPENT_RELAY_MIN = 116;
export const relaySupportsGateSpent = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GATE_SPENT_RELAY_MIN; };
export const GATE_SITE_RELAY_MIN = 123;
export const relaySupportsGateSite = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GATE_SITE_RELAY_MIN; };
export const GATE_HEAL_RELAY_MIN = 140;
export const relaySupportsGateHeal = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GATE_HEAL_RELAY_MIN; };
export const COURT_WATCH_RELAY_MIN = 222;
export const relaySupportsCourtWatch = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= COURT_WATCH_RELAY_MIN; };
export const GATE_PORTENTS_RELAY_MIN = 229;
export const relaySupportsPortents = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= GATE_PORTENTS_RELAY_MIN; };
export const GATE_HEAL_ROWS_MAX = 8;
export const GATE_HEAL_WIRE_MAX = 100_000;
export const GATE_PLACE_MAX = 64;
export const gatePlaceWire = (s) => String(s ?? '').replace(/[^A-Za-z0-9 ',-]/g, '').replace(/\s+/g, ' ').trim().slice(0, GATE_PLACE_MAX).trim();
export const GATE_INTERNAL_FELL = '/internal/gate/fell';
export const GATE_INTERNAL_SEAT = '/internal/gate/seat';
export const GATE_INTERNAL_COURT = '/internal/gate/court';
export const GATE_INTERNAL_PARTY = '/internal/gate/party';
export const GATE_TELL_RETRY_MS = 5000;
export const gateReceiptKey = (sub) => `gaterc:${sub}`;
export const GATE_HERE_HOLD_MS = 2 * 60 * 1000;
export const GATE_NO_WORDS = Object.freeze(['the gate is closed', 'the gate is sealed', 'the gate is closing', 'the court is full']);
export const GATE_COURT_BOUND = 160;
// Equals WALKS in gateBrain.js.
export const GATE_WALKS_MAX = 6;
// Equals COURTS in gateBrain.js: a court index on the wire is under it.
export const GATE_FLOORS_MAX = 6;
// Equals the larger entry of RECKON_CRYSTALS in gateBrain.js.
export const GATE_CRYSTALS_MAX = 8;
// Stays above HOST_STANDING_MAX (12) in gateBrain.js, so every list a word names fits.
export const GATE_HOST_MAX = 16;
// Equal to the count of HOST_KINDS in gateBrain.js.
export const GATE_HOST_KINDS = 8;
// Equal to the count of HOST_GONE in gateBrain.js.
export const GATE_HOST_GONE = 4;
export const GATE_HP_MAX = 1e9;
export const GATE_TARGETS_MAX = 10;
export const GATE_TOP_MAX = 3;
// Equals DAMAGE_CHART_MAX in gateBrain.js.
export const GATE_CHART_MAX = 32;
export const GATE_CHART_COUNT_MAX = 1_000_000;
// Equal to RECEIPT_MAX and RECEIPT_V in gateReceipt.js.
export const GATE_RECEIPT_MAX = 512;
const GATE_RECEIPT_RE = /^r1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const GATE_BOSS_RE = /^[a-z]{1,16}$/;

export function validGateIn(m) {
  if (!m || typeof m !== 'object' || !GATE_KINDS.includes(m.k)) return null;
  if (m.k === 'in') return Number.isSafeInteger(m.lv) && m.lv >= 1 && m.lv <= GATE_LV_WIRE_MAX ? { k: 'in', lv: m.lv, ...(Number.isSafeInteger(m.bv) && m.bv >= 0 && m.bv <= 999 ? { bv: m.bv } : {}) } : null;
  if (m.k === 'spent') return Number.isSafeInteger(m.d) && m.d >= 0 ? { k: 'spent', d: m.d } : null;
  if (m.k === 'vt') return intIn(m.v, 0, BODY_WORD_MAX) ? { k: 'vt', v: m.v } : null;
  if (m.k === 'heal') {
    if (!Array.isArray(m.h) || m.h.length < 1 || m.h.length > GATE_HEAL_ROWS_MAX) return null;
    const h = m.h.map((t) => (Array.isArray(t) && t.length === 2 && typeof t[0] === 'string' && ID_RE.test(t[0]) && intIn(t[1], 1, GATE_HEAL_WIRE_MAX) ? [t[0], t[1]] : null));
    return h.every(Boolean) && new Set(h.map((t) => t[0])).size === h.length ? { k: 'heal', h } : null;
  }
  if (m.k === 'site') {
    if (!Number.isSafeInteger(m.d) || m.d < 0 || !intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || typeof m.pl !== 'string') return null;
    return /^[A-Za-z]/.test(m.pl) && gatePlaceWire(m.pl) === m.pl ? { k: 'site', d: m.d, px: m.px, py: m.py, pl: m.pl } : null;
  }
  if (!Number.isSafeInteger(m.q) || m.q < 0 || m.q > GATE_SEQ_MAX) return null;
  if (!finite(m.d) || m.d <= 0 || m.d > GATE_DMG_WIRE_MAX) return null;
  if (m.r !== 0 && m.r !== 1 && m.r !== 2) return null;
  if (m.k === 'xhit') return intIn(m.c, 0, GATE_CRYSTALS_MAX - 1) ? { k: 'xhit', c: m.c, q: m.q, d: m.d, r: m.r } : null;
  if (m.k === 'ahit') return Number.isSafeInteger(m.i) && m.i >= 1 && m.i <= GATE_SEQ_MAX ? { k: 'ahit', i: m.i, q: m.q, d: m.d, r: m.r } : null;
  if (m.b !== undefined && m.b !== 0 && m.b !== 1) return null;
  return { k: 'hit', q: m.q, d: m.d, r: m.r, ...(m.b === 1 ? { b: 1 } : {}) };
}

export const SIEGE_KINDS = Object.freeze(['in', 'blow', 'cast', 'ask', 'yes']);
export const SIEGE_OUT_KINDS = Object.freeze(['st', 'hp', 'fell', 'up', 'back', 'no', 'f', 'end', 'ask', 'bout', 'bend', 'lad', 'won']);
export const SIEGE_DMG_WIRE_MAX = 10_000;
export const SIEGE_HZ_MAX = 8;
export const siegeGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SIEGE_HZ_MAX);
export const SIEGE_IN_MS = 3000;
export const SIEGE_RELAY_MIN = 146;
export const relaySupportsSiege = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SIEGE_RELAY_MIN; };
export const SIEGE_BATTLE_RELAY_MIN = 147;
export const relayFightsBattles = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SIEGE_BATTLE_RELAY_MIN; };
export const ROYAL_RELAY_MIN = 148;
export const relayRunsRoyal = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ROYAL_RELAY_MIN; };
export function validSiegeIn(m) {
  if (!m || typeof m !== 'object' || !SIEGE_KINDS.includes(m.k)) return null;
  if (m.k === 'in') return { k: 'in' };
  const work = m.to === SIEGE_WORK_IDS.gate || m.to === SIEGE_WORK_IDS.ram;
  const npc = isSiegeNpcId(m.to) && (m.k === 'blow' || m.k === 'cast');
  if (typeof m.to !== 'string' || !(ID_RE.test(m.to) || (work && m.k === 'blow') || npc)) return null;
  if (m.k === 'ask' || m.k === 'yes') return { k: m.k, to: m.to };
  if (!finite(m.d) || m.d <= 0 || m.d > SIEGE_DMG_WIRE_MAX) return null;
  if (m.k === 'cast') return { k: 'cast', to: m.to, d: m.d, h: m.h === 1 ? 1 : 0 };
  if (!(m.w === -1 || intIn(m.w, 0, 65535)) || !intIn(m.m, 0, 9)) return null;
  if (m.r !== SIEGE_HIT.Melee && m.r !== SIEGE_HIT.Shaft) return null;
  return { k: 'blow', to: m.to, w: m.w, m: m.m, d: m.d, r: m.r };
}

// Equals SIEGE_RESULTS in siegeReceipt.js: the wire imports no receipt law.
export const SIEGE_END_RESULTS = Object.freeze(['attack', 'defend', 'tie', 'forfeit', 'absent']);
export const SIEGE_ROLL_MAX = 48;
export const SIEGE_NPC_XZ_MAX = 2e9;
export const SIEGE_ROOM_MAX = 200;
const SIEGE_RC_RE = /^s1\.[A-Za-z0-9_-]{1,380}\.[A-Za-z0-9_-]{0,128}$/;
const ROYAL_RC_RE = /^t1\.[A-Za-z0-9_-]{1,380}\.[A-Za-z0-9_-]{0,128}$/;
// Equals ROYAL_LADDER_SHOWN in siegeRef.js.
export const ROYAL_LADDER_MAX = 10;
const siegeHp = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1000;
const siegeCode = (v) => v === 0 || v === 1 || v === 2;
export function validSiegeOut(m) {
  if (!m || typeof m !== 'object' || !SIEGE_OUT_KINDS.includes(m.k)) return null;
  const isId = (v) => typeof v === 'string' && ID_RE.test(v);
  const isBody = (v) => isId(v) || isSiegeNpcId(v);
  switch (m.k) {
    case 'st': {
      if (!Array.isArray(m.f) || m.f.length > SIEGE_ROLL_MAX) return null;
      const f = [];
      for (const r of m.f) {
        if (!Array.isArray(r) || (r.length !== 4 && r.length !== 5) || !isId(r[0]) || !siegeHp(r[1]) || !siegeHp(r[2]) || r[1] > r[2] || (r[3] !== 0 && r[3] !== 1)) return null;
        if (r.length === 5 && r[4] !== 1 && r[4] !== 2) return null;
        f.push(r.slice());
      }
      return { k: 'st', f };
    }
    case 'hp': return isBody(m.id) && siegeHp(m.h) && siegeHp(m.m) && m.h <= m.m ? { k: 'hp', id: m.id, h: m.h, m: m.m } : null;
    case 'fell': return isBody(m.id) && isBody(m.by) && (isId(m.id) || isId(m.by)) ? { k: 'fell', id: m.id, by: m.by } : null;
    case 'up': {
      if (!isId(m.id)) return null;
      if (m.p === undefined) return { k: 'up', id: m.id };
      const p = validPose(m.p);
      return p ? { k: 'up', id: m.id, p } : null;
    }
    case 'back': { const p = validPose(m.p); return p ? { k: 'back', p } : null; }
    case 'no': return typeof m.m === 'string' && m.m.length > 0 && m.m.length <= 120 ? { k: 'no', m: m.m } : null;
    case 'f': {
      if (m.v !== undefined && m.v !== 1) return null;
      if (!Array.isArray(m.b) || (m.v === 1 ? m.b.length !== 0 : m.b.length < 3 || m.b.length > 4)) return null;
      if (!m.b.every((x) => Array.isArray(x) && x.length === 3 && siegeCode(x[0]) && intIn(x[1], 0, 20) && siegeCode(x[2]))) return null;
      if (!intIn(m.th, 0, 180) || !Number.isSafeInteger(m.s) || !Number.isSafeInteger(m.e) || m.e <= m.s) return null;
      if (!Array.isArray(m.n) || m.n.length !== 3 || !m.n.every((v) => intIn(v, 0, SIEGE_ROOM_MAX))) return null;
      const gateMax = siegeGateVitality(SIEGE_WORK_TIER_MAX), ramMax = siegeRamVitality(true);
      if (m.g !== undefined && !(Array.isArray(m.g) && m.g.length === 2 && intIn(m.g[0], 0, gateMax) && intIn(m.g[1], 1, gateMax) && m.g[0] <= m.g[1])) return null;
      if (m.r !== undefined && !(Array.isArray(m.r) && m.r.length === 4 && intIn(m.r[0], 0, ramMax) && intIn(m.r[1], 0, ramMax) && m.r[0] <= m.r[1]
        && intIn(m.r[2], 0, 10) && intIn(m.r[3], 0, SIEGE_RAMS_MAX))) return null;
      if (m.w !== undefined && !intIn(m.w, 1, SIEGE_WORK_TIER_MAX)) return null;
      if (m.np !== undefined) {
        if (!Array.isArray(m.np) || m.np.length > SIEGE_NPC_MAX) return null;
        const ids = new Set();
        for (const r of m.np) {
          if (!Array.isArray(r) || r.length !== 10 || !isSiegeNpcId(r[0]) || ids.has(r[0]) || !intIn(r[1], 1, SIEGE_NPC_KINDS.length - 1)) return null;
          if (!siegeHp(r[2]) || !intIn(r[3], 1, 1000) || r[2] > r[3] || !r.slice(4, 8).every((v) => intIn(v, -SIEGE_NPC_XZ_MAX, SIEGE_NPC_XZ_MAX))) return null;
          if ((r[8] !== 0 && r[8] !== 1) || !(r[9] === 0 || (Number.isSafeInteger(r[9]) && r[9] > 0))) return null;
          ids.add(r[0]);
        }
      }
      return { k: 'f', b: m.b.map((x) => x.slice()), th: m.th, s: m.s, e: m.e, n: m.n.slice(),
        ...(m.g !== undefined ? { g: m.g.slice() } : {}), ...(m.r !== undefined ? { r: m.r.slice() } : {}), ...(m.w !== undefined ? { w: m.w } : {}),
        ...(m.v === 1 ? { v: 1 } : {}), ...(m.np !== undefined ? { np: m.np.map((r) => r.slice()) } : {}) };
    }
    case 'end': {
      if (!SIEGE_END_RESULTS.includes(m.r) || (m.a !== 0 && m.a !== 1)) return null;
      if (m.rc !== undefined && (typeof m.rc !== 'string' || !SIEGE_RC_RE.test(m.rc))) return null;
      return { k: 'end', r: m.r, a: m.a, ...(m.rc !== undefined ? { rc: m.rc } : {}) };
    }
    case 'ask': return isId(m.id) ? { k: 'ask', id: m.id } : null;
    case 'bout': return isId(m.a) && isId(m.b) && m.a !== m.b && intIn(m.n, 1, 1e9) && Number.isSafeInteger(m.s) && Number.isSafeInteger(m.e) && m.e > m.s
      ? { k: 'bout', a: m.a, b: m.b, n: m.n, s: m.s, e: m.e } : null;
    case 'bend': {
      if (!intIn(m.n, 1, 1e9) || (m.c !== 0 && m.c !== 1)) return null;
      const draw = m.w === '' && m.l === '';
      if (!draw && !(isId(m.w) && (isId(m.l) || m.l === '') && m.w !== m.l)) return null;
      return { k: 'bend', n: m.n, w: m.w, l: m.l, c: draw ? 0 : m.c };
    }
    case 'lad': {
      if (!Array.isArray(m.l) || m.l.length > ROYAL_LADDER_MAX) return null;
      if (!m.l.every((r) => Array.isArray(r) && r.length === 3 && (r[0] === '' || isId(r[0])) && intIn(r[1], 0, 1e6) && intIn(r[2], 0, 1e6))) return null;
      return { k: 'lad', l: m.l.map((r) => r.slice()) };
    }
    case 'won': return typeof m.rc === 'string' && ROYAL_RC_RE.test(m.rc) ? { k: 'won', rc: m.rc } : null;
    default: return null;
  }
}

const gateMs = (v) => Number.isSafeInteger(v) && v > 0;
const gateXZ = (v) => finite(v) && Math.abs(v) <= GATE_COURT_BOUND;
const gateHp = (v) => Number.isSafeInteger(v) && v >= 0 && v <= GATE_HP_MAX;
const gateMove = (mv) => (mv && typeof mv === 'object' && [mv.x, mv.z, mv.tx, mv.tz].every(gateXZ) && finite(mv.v) && mv.v >= 0 && mv.v <= 20 && gateMs(mv.at)
  ? { x: mv.x, z: mv.z, tx: mv.tx, tz: mv.tz, v: mv.v, at: mv.at } : null);
export const GATE_VG_WORDS = 6;
const gateVg = (v) => (Array.isArray(v) && v.length === 2 && intIn(v[0], 0, 2) && intIn(v[1], 0, 3) ? [v[0], v[1]] : null);
const gateHalves = (v, each) => Array.isArray(v) && v.length === 2 && v.every(each);
const gateHalf = (b) => b === 0 || b === 1;
const gateSd = (sd) => {
  if (!sd || typeof sd !== 'object' || !gateHalf(sd.two) || !gateHp(sd.m) || !gateHalves(sd.h, (h) => gateHp(h) && h <= sd.m)) return null;
  if (!gateHalves(sd.kn, msOrNone) || !gateHalves(sd.lo, gateHalf) || !msOrNone(sd.rj)) return null;
  const F = sd.fl;
  if (!F || typeof F !== 'object' || !gateXZ(F.x) || !gateXZ(F.z) || !finite(F.yw) || Math.abs(F.yw) > 8 || !Number.isSafeInteger(F.sh) || F.sh < 0) return null;
  if (!intIn(F.ct, 0, GATE_FLOORS_MAX - 1) || !msOrNone(F.su)) return null;
  const mv = F.mv == null ? null : gateMove(F.mv), atk = F.atk == null ? null : gateAtk(F.atk);
  if ((F.mv != null && !mv) || (F.atk != null && !atk)) return null;
  return { two: sd.two, m: sd.m, h: [...sd.h], kn: [...sd.kn], lo: [...sd.lo], rj: sd.rj, fl: { x: F.x, z: F.z, yw: F.yw, mv, atk, sh: F.sh, ct: F.ct, su: F.su } };
};
const gateCp = (c) => (Array.isArray(c) && c.length === 5 && msOrNone(c[0]) && intIn(c[1], 0, GATE_HOST_MAX) && msOrNone(c[2]) && Number.isSafeInteger(c[3]) && c[3] >= 0 && msOrNone(c[4]) ? [...c] : null);
export const GATE_ATK_ID_MAX = 31;
const gateAtk = (a) => {
  if (!a || typeof a !== 'object' || !Number.isSafeInteger(a.i) || a.i < 1 || !Number.isInteger(a.a) || a.a < 0 || a.a > GATE_ATK_ID_MAX) return null;
  if (!gateMs(a.at) || !gateXZ(a.x) || !gateXZ(a.z) || !finite(a.yw) || Math.abs(a.yw) > 8 || !Array.isArray(a.tg) || a.tg.length > GATE_TARGETS_MAX) return null;
  if (!a.tg.every((p) => Array.isArray(p) && p.length === 2 && gateXZ(p[0]) && gateXZ(p[1]))) return null;
  if (a.pk !== undefined && !(Array.isArray(a.pk) && a.pk.length === a.tg.length && a.pk.length >= 1 && a.pk.every((x) => typeof x === 'string' && ID_RE.test(x)))) return null;
  return { i: a.i, a: a.a, at: a.at, x: a.x, z: a.z, yw: a.yw, tg: a.tg.map((p) => [p[0], p[1]]), ...(a.pk !== undefined ? { pk: [...a.pk] } : {}) };
};
const gateTop = (top) => (Array.isArray(top) ? top.slice(0, GATE_TOP_MAX).filter((n) => typeof n === 'string' && n).map(sanitizeName) : []);
const gateXa = (xa) => (xa == null ? [] : Array.isArray(xa) && xa.length <= GATE_WALKS_MAX && xa.every((t) => t === null || gateMs(t)) && (!xa.length || xa[xa.length - 1] !== null) ? [...xa] : undefined);
const gateCx = (cx, withHp) => {
  if (!cx || typeof cx !== 'object' || !Number.isSafeInteger(cx.i) || cx.i < 1 || !gateHp(cx.m) || !Array.isArray(cx.c) || cx.c.length < 1 || cx.c.length > GATE_CRYSTALS_MAX) return null;
  if (!cx.c.every((q) => Array.isArray(q) && q.length === (withHp ? 3 : 2) && gateXZ(q[0]) && gateXZ(q[1]) && (!withHp || (gateHp(q[2]) && q[2] <= cx.m)))) return null;
  return { i: cx.i, m: cx.m, c: cx.c.map((q) => (withHp ? [q[0], q[1], q[2]] : [q[0], q[1]])) };
};
const gateChartRow = (r) => (r && typeof r === 'object' && typeof r.n === 'string' && intIn(r.l, 1, GATE_LV_WIRE_MAX) && gateHp(r.d) && gateHp(r.x) && r.x <= r.d
  && intIn(r.h, 0, GATE_CHART_COUNT_MAX) && gateHp(r.b) && r.b <= r.d && intIn(r.f, 0, GATE_CHART_COUNT_MAX)
  && (r.a === undefined || (gateHp(r.a) && r.a <= r.d))
  && (r.hl === undefined || gateHp(r.hl))
  ? { n: sanitizeName(r.n), l: r.l, d: r.d, x: r.x, h: r.h, b: r.b, f: r.f, ...(r.a !== undefined ? { a: r.a } : {}), ...(r.hl !== undefined ? { hl: r.hl } : {}) } : null);
const gateChart = (dm) => {
  if (!Array.isArray(dm) || dm.length > GATE_CHART_MAX) return null;
  const rows = dm.map(gateChartRow);
  return rows.every((r, i) => r && (i === 0 || r.d <= rows[i - 1].d)) ? rows : null;
};
const gateHostList = (v, each, min = 1) => (Array.isArray(v) && v.length >= min && v.length <= GATE_HOST_MAX && v.every((t) => Array.isArray(t) && each(t)) ? v.map((t) => [...t]) : null);
const hostId = (i) => Number.isSafeInteger(i) && i >= 1 && i <= GATE_SEQ_MAX;
const hostPace = (v) => finite(v) && v >= 0 && v <= 20;
const msOrNone = (v) => v === 0 || gateMs(v);
const gateHostState = (lg) => gateHostList(lg, (t) => t.length === 13 && hostId(t[0]) && intIn(t[1], 0, GATE_HOST_KINDS - 1) && gateHp(t[2]) && gateHp(t[3]) && t[2] <= t[3]
  && [t[4], t[5], t[6], t[7], t[11], t[12]].every(gateXZ) && hostPace(t[8]) && msOrNone(t[9]) && msOrNone(t[10]), 0);
const gateFell = (x) => {
  if (!(x && typeof x === 'object' && gateMs(x.at) && Number.isSafeInteger(x.n) && x.n >= 0 && x.n <= 4096)) return null;
  const dm = x.dm == null ? null : gateChart(x.dm);
  return { at: x.at, top: gateTop(x.top), n: x.n, ...(dm ? { dm } : {}) };
};

export function validGateOut(m) {
  if (!m || typeof m !== 'object' || !GATE_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'bd') return { k: /** @type {const} */ ('bd') };
  switch (m.k) {
    case 'st': {
      if (!Number.isSafeInteger(m.d) || m.d < 0 || typeof m.b !== 'string' || !GATE_BOSS_RE.test(m.b)) return null;
      if (!Number.isInteger(m.ph) || m.ph < 1 || m.ph > 3 || !gateHp(m.h) || !gateHp(m.m) || m.h > m.m) return null;
      if (!gateXZ(m.x) || !gateXZ(m.z) || !finite(m.yw) || Math.abs(m.yw) > 8 || !Number.isSafeInteger(m.sh) || m.sh < 0 || !gateMs(m.wr)) return null;
      if (!Number.isSafeInteger(m.n) || m.n < 0 || m.n > 4096) return null;
      const mv = m.mv == null ? null : gateMove(m.mv), atk = m.atk == null ? null : gateAtk(m.atk), fell = m.fell == null ? null : gateFell(m.fell);
      const md = validGateMods(m.md);
      const pt = validGatePortents(m.pt);
      if ((m.mv != null && !mv) || (m.atk != null && !atk) || (m.fell != null && !fell) || (m.wrath != null && !gateMs(m.wrath)) || md === undefined || pt === undefined) return null;
      const xa = gateXa(m.xa), cx = m.cx == null ? null : gateCx(m.cx, true);
      if (xa === undefined || (m.cx != null && !cx) || (m.ct != null && !intIn(m.ct, 0, GATE_FLOORS_MAX - 1))) return null;
      if ((m.su != null && !(m.su === 0 || gateMs(m.su))) || (m.rk != null && !(m.rk === 0 || gateMs(m.rk)))) return null;
      const lg = m.lg == null ? null : gateHostState(m.lg);
      if (m.lg != null && !lg) return null;
      if (m.op != null && !(m.op === 0 || gateMs(m.op))) return null;
      const vg = m.vg == null ? null : gateVg(m.vg);
      if (m.vg != null && !vg) return null;
      const sd = m.sd == null ? null : gateSd(m.sd);
      if (m.sd != null && !sd) return null;
      const cp = m.cp == null ? null : gateCp(m.cp);
      if (m.cp != null && !cp) return null;
      return { k: 'st', d: m.d, b: m.b, ph: m.ph, h: m.h, m: m.m, x: m.x, z: m.z, yw: m.yw, mv, atk, sh: m.sh, wr: m.wr, n: m.n, fell, wrath: m.wrath ?? null, md, ct: m.ct ?? 0, xa, cx, su: m.su ?? 0, rk: m.rk ?? 0, op: m.op ?? 0, ...(lg ? { lg } : {}), ...(pt ? { pt } : {}), ...(vg ? { vg } : {}), ...(sd ? { sd } : {}), ...(cp ? { cp } : {}), ...(m.me === 1 ? { me: 1 } : {}) };
    }
    case 'mv': { const mv = gateMove(m); return mv && (m.b === undefined || m.b === 1) ? { k: 'mv', ...mv, ...(m.b === 1 ? { b: 1 } : {}) } : null; }
    case 'atk': { const a = gateAtk(m); return a && (m.b === undefined || m.b === 1) ? { k: 'atk', ...a, ...(m.b === 1 ? { b: 1 } : {}) } : null; }
    case 'hp': return gateHp(m.h) && gateHp(m.m) && m.h <= m.m ? { k: 'hp', h: m.h, m: m.m } : null;
    case 'ph': return Number.isInteger(m.n) && m.n >= 2 && m.n <= 3 && gateMs(m.until) && (m.b === undefined || m.b === 1) ? { k: 'ph', n: m.n, until: m.until, ...(m.b === 1 ? { b: 1 } : {}) } : null;
    case 'sdh': return gateHalves(m.h, gateHp) && gateHp(m.m) && m.h.every((h) => h <= m.m) ? { k: 'sdh', h: [...m.h], m: m.m } : null;
    case 'kn': return gateHalf(m.b) && gateMs(m.at) ? { k: 'kn', b: m.b, at: m.at } : null;
    case 'kr': return gateHalf(m.b) && gateHp(m.h) && gateMs(m.at) ? { k: 'kr', b: m.b, h: m.h, at: m.at } : null;
    case 'rj': return gateMs(m.at) ? { k: 'rj', at: m.at } : null;
    case 'tithe': return Number.isSafeInteger(m.c) && m.c >= 0 && m.c <= 0xffffffff && gateMs(m.at) ? { k: 'tithe', c: m.c, at: m.at } : null;
    case 'cpf': return gateMs(m.at) ? { k: 'cpf', at: m.at } : null;
    case 'cpw': return Number.isSafeInteger(m.i) && m.i >= 1 && gateMs(m.at) ? { k: 'cpw', i: m.i, at: m.at } : null;
    case 'wrath': return gateMs(m.at) ? { k: 'wrath', at: m.at } : null;
    case 'fell': {
      const f = gateFell(m);
      if (!f || (m.d !== undefined && (!Number.isSafeInteger(m.d) || m.d < 0))) return null;
      if ((m.w !== undefined && !intIn(m.w, 0, GATE_COURTS_MAX)) || (m.cs !== undefined && !intIn(m.cs, 0, GATE_COURTS_MAX))) return null;
      return { k: 'fell', ...f, ...(m.d !== undefined ? { d: m.d } : {}), ...(m.w !== undefined ? { w: m.w } : {}), ...(m.cs !== undefined ? { cs: m.cs } : {}) };
    }
    case 'go': return Number.isSafeInteger(m.d) && m.d >= 0 && intIn(m.c, 0, GATE_COURTS_MAX - 1) ? { k: 'go', d: m.d, c: m.c } : null;
    case 'cf': {
      const f = gateFell(m);
      if (!f || !Number.isSafeInteger(m.d) || m.d < 0 || !intIn(m.c, 0, GATE_COURTS_MAX - 1) || (m.cs !== undefined && !intIn(m.cs, 1, GATE_COURTS_MAX))) return null;
      return { k: 'cf', ...f, d: m.d, c: m.c, ...(m.cs !== undefined ? { cs: m.cs } : {}) };
    }
    case 'rcpt': return typeof m.r === 'string' && m.r.length <= GATE_RECEIPT_MAX && GATE_RECEIPT_RE.test(m.r) ? { k: 'rcpt', r: m.r } : null;
    case 'no': return GATE_NO_WORDS.includes(m.m) ? { k: 'no', m: m.m } : null;
    case 'cx': { const cx = gateCx(m, false); return cx ? { k: 'cx', ...cx } : null; }
    case 'cxh': return Number.isSafeInteger(m.i) && m.i >= 1 && Array.isArray(m.h) && m.h.length >= 1 && m.h.length <= GATE_CRYSTALS_MAX && m.h.every(gateHp) ? { k: 'cxh', i: m.i, h: [...m.h] } : null;
    case 'cxb': return Number.isSafeInteger(m.i) && m.i >= 1 && intIn(m.c, 0, GATE_CRYSTALS_MAX - 1) && typeof m.n === 'string' && gateMs(m.at) ? { k: 'cxb', i: m.i, c: m.c, n: sanitizeName(m.n), at: m.at } : null;
    case 'stun': return gateMs(m.until) && gateMs(m.at) && m.until > m.at ? { k: 'stun', until: m.until, at: m.at } : null;
    case 'vgw': return intIn(m.e, 0, GATE_VG_WORDS - 1) && gateVg([m.s, m.w]) && (m.x === undefined || intIn(m.x, 0, GATE_WALKS_MAX - 1)) && gateMs(m.at) ? { k: 'vgw', e: m.e, s: m.s, w: m.w, ...(m.x !== undefined ? { x: m.x } : {}), at: m.at } : null;
    case 'fed': return Array.isArray(m.ns) && m.ns.length >= 1 && m.ns.length <= GATE_FEEDS_MAX && m.ns.every((n) => typeof n === 'string') && gateHp(m.h) && gateHp(m.m) && m.h <= m.m && gateMs(m.at) ? { k: 'fed', ns: m.ns.map(sanitizeName), h: m.h, m: m.m, at: m.at } : null;
    case 'ad': { const a = gateHostList(m.a, (t) => t.length === 3 && hostId(t[0]) && gateXZ(t[1]) && gateXZ(t[2])); return a && intIn(m.w, 0, GATE_HOST_KINDS - 1) && gateHp(m.m) && m.m >= 1 && gateMs(m.at) ? { k: 'ad', w: m.w, m: m.m, a, at: m.at } : null; }
    case 'amv': { const mv = gateHostList(m.m, (t) => t.length === 7 && hostId(t[0]) && [t[1], t[2], t[3], t[4]].every(gateXZ) && hostPace(t[5]) && gateMs(t[6])); return mv ? { k: 'amv', m: mv } : null; }
    case 'aatk': { const a = gateHostList(m.a, (t) => t.length === 4 && hostId(t[0]) && gateMs(t[1]) && gateXZ(t[2]) && gateXZ(t[3])); return a ? { k: 'aatk', a } : null; }
    case 'ah': { const h = gateHostList(m.h, (t) => t.length === 2 && hostId(t[0]) && gateHp(t[1])); return h ? { k: 'ah', h } : null; }
    case 'adie': {
      if (!Array.isArray(m.is) || m.is.length < 1 || m.is.length > GATE_HOST_MAX || !m.is.every(hostId) || !intIn(m.w, 0, GATE_HOST_GONE - 1) || !gateMs(m.at)) return null;
      const fed = m.h != null || m.m != null;
      if (fed && !(gateHp(m.h) && gateHp(m.m) && m.h <= m.m)) return null;
      return { k: 'adie', is: [...m.is], w: m.w, ...(typeof m.n === 'string' ? { n: sanitizeName(m.n) } : {}), ...(fed ? { h: m.h, m: m.m } : {}), at: m.at };
    }
    default: return null;
  }
}

export const RAID_KINDS = Object.freeze(['w']);
export const RAID_OUT_KINDS = Object.freeze(['st', 'cl', 'rc', 'cls', 'tw']);
export const RAID_HZ_MAX = 2;
export const raidGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RAID_HZ_MAX);
export const RAID_RELAY_MIN = 123;
export const relaySupportsRaid = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= RAID_RELAY_MIN; };
export const RAID_INTERNAL_CLEAN = '/internal/raid/clean';
export const RAID_TELL_RETRY_MS = 5000;
export const RAID_INTERNAL_DAY = '/internal/raid/day';
export const RAID_DAY_ASK_MS = 60 * 1000;
export const RAID_TOWNS_HZ_MAX = 4;
export const raidTownsGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RAID_TOWNS_HZ_MAX, RAID_TOWNS_CHUNKS_MAX);
export function validRaidTownsIn(d) {
  if (!d || typeof d !== 'object' || typeof d.h !== 'string' || !RAID_TOWNS_SHA_RE.test(d.h)) return null;
  if (!intIn(d.n, 1, RAID_TOWNS_CHUNKS_MAX) || !intIn(d.i, 0, d.n - 1)) return null;
  if (typeof d.c !== 'string' || !d.c.length || d.c.length > RAID_TOWNS_CHUNK) return null;
  return { h: d.h, n: d.n, i: d.i, c: d.c };
}
export const RAID_CLEANS_MAX = 64;
export const RAID_LEDGER_PREFIX = 'raid:';
export const raidLedgerKey = (id) => `${RAID_LEDGER_PREFIX}${id}`;
export const RAID_RC_PREFIX = 'raidrc:';
export const raidReceiptKeyOf = (acct) => `${RAID_RC_PREFIX}${acct}`;
export const RAID_RC_KEEP = 8;
export const RAID_RC_KEEP_MS = 24 * 60 * 60 * 1000;
// Equal to RAID_RECEIPT_MAX and RAID_RECEIPT_V in raidReceipt.js.
export const RAID_RECEIPT_WIRE_MAX = 512;
const RAID_RECEIPT_RE = /^w1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
export const mapPixelOfWire = (x, z) => [Math.trunc(x / PIXEL_UNITS), 499 - Math.trunc(z / PIXEL_UNITS)];

export function validRaidIn(m) {
  if (!m || typeof m !== 'object' || !RAID_KINDS.includes(m.k)) return null;
  if (typeof m.key !== 'string' || !RAID_KEY_RE.test(m.key) || !Number.isSafeInteger(m.st) || m.st < 0) return null;
  if (!intIn(m.tg, RAID_TARGET_MIN, RAID_TARGET_MAX) || !intIn(m.ty, 0, RAID_TYPES - 1)) return null;
  if (!intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || !intIn(m.n, 0, RAID_WORD_KILLS_MAX)) return null;
  if (m.s !== undefined && m.s !== 0 && m.s !== 1) return null;
  return { k: 'w', key: m.key, st: m.st, tg: m.tg, ty: m.ty, px: m.px, py: m.py, n: m.n, s: m.s === 1 ? 1 : 0 };
}

const raidMs = (v) => Number.isSafeInteger(v) && v > 0;
const raidSigOk = (g) => typeof g === 'string' && g.length <= 32 && RAID_SIG_RE.test(g);
const raidTopOut = (top) => (Array.isArray(top) ? top.slice(0, RAID_TOP_MAX).filter((n) => typeof n === 'string' && n).map(sanitizeName) : []);

export function validRaidOut(m) {
  if (!m || typeof m !== 'object' || !RAID_OUT_KINDS.includes(m.k)) return null;
  switch (m.k) {
    case 'st': {
      if (typeof m.key !== 'string' || !RAID_KEY_RE.test(m.key) || !intIn(m.tg, RAID_TARGET_MIN, RAID_TARGET_MAX) || !intIn(m.n, 0, m.tg)) return null;
      if (!Number.isSafeInteger(m.st) || m.st < 0 || !(m.c === 0 || raidMs(m.c)) || !raidSigOk(m.g)) return null;
      return { k: 'st', key: m.key, n: m.n, tg: m.tg, st: m.st, c: m.c, g: m.g };
    }
    case 'cl':
      if (typeof m.key !== 'string' || !RAID_KEY_RE.test(m.key) || !raidMs(m.at) || !intIn(m.n, 0, RAID_ACCOUNTS_MAX) || !raidSigOk(m.g)) return null;
      return { k: 'cl', key: m.key, at: m.at, top: raidTopOut(m.top), n: m.n, g: m.g };
    case 'rc': return typeof m.r === 'string' && m.r.length <= RAID_RECEIPT_WIRE_MAX && RAID_RECEIPT_RE.test(m.r) ? { k: 'rc', r: m.r } : null;
    case 'cls': {
      if (!Array.isArray(m.l)) return null;
      const l = [];
      for (const e of m.l) {
        if (l.length >= RAID_CLEANS_MAX) break;
        if (Array.isArray(e) && e.length === 3 && typeof e[0] === 'string' && RAID_KEY_RE.test(e[0]) && raidMs(e[1]) && raidSigOk(e[2])) l.push([e[0], e[1], e[2]]);
      }
      return { k: 'cls', l };
    }
    case 'tw': return typeof m.h === 'string' && RAID_TOWNS_SHA_RE.test(m.h) ? { k: 'tw', h: m.h } : null;
    default: return null;
  }
}

export const RITE_RELAY_MIN = 151;
export const relaySupportsRite = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= RITE_RELAY_MIN; };
export const CAGE_RELAY_MIN = 154;
export const relaySupportsCage = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CAGE_RELAY_MIN; };
export const FOE_INVENTORY_RELAY_MIN = 159;
export const relaySupportsFoeInventory = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= FOE_INVENTORY_RELAY_MIN; };
export const RITE_HZ_MAX = 2;
export const riteGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RITE_HZ_MAX);
export const RITE_RELAY_BURST = 4;
export const riteRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, RITE_HZ_MAX, RITE_RELAY_BURST);
export function validRiteIn(m) {
  if (!m || typeof m !== 'object' || !Number.isSafeInteger(m.d) || m.d < 0) return null;
  if (!intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || (m.s !== 0 && m.s !== 1) || (m.f !== 0 && m.f !== 1)) return null;
  const c = m.c === undefined ? 0 : m.c;
  if (c !== 0 && c !== 1) return null;
  return { d: m.d, px: m.px, py: m.py, s: m.s, f: m.f, c };
}
export const RITE_OUT_KINDS = Object.freeze(['br', 'cl']);
export const RITE_BY_MAX = 8;
// Equals RITE_HELPERS_MAX in gateRite.js: this module imports no law, the law imports it.
export const RITE_COUNT_MAX = 64;
export function validRiteOut(m) {
  if (!m || typeof m !== 'object' || !RITE_OUT_KINDS.includes(m.k)) return null;
  if (!Number.isSafeInteger(m.d) || m.d < 0 || !intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || !Number.isSafeInteger(m.at) || m.at <= 0) return null;
  if (m.k === 'cl') return { k: 'cl', d: m.d, px: m.px, py: m.py, at: m.at };
  const by = Array.isArray(m.by) ? m.by.filter((n) => typeof n === 'string' && n).slice(0, RITE_BY_MAX).map(sanitizeName) : [];
  const n = intIn(m.n, by.length, RITE_COUNT_MAX) ? m.n : by.length;
  return { k: 'br', d: m.d, px: m.px, py: m.py, at: m.at, by, n };
}
export const RITE_INTERNAL_BROKEN = '/internal/rite/broken';
export const RITE_INTERNAL_DAY = '/internal/rite/day';
export const RITE_TELL_RETRY_MS = 5000;
export const RITE_KEY = 'rite';
export const RITE_CIRCLES_MAX = 4;
export const RITE_HUB_CIRCLES_MAX = 8;
export const RITE_ASK_EVERY_MS = 15_000;
export const RITE_ASK_TIMEOUT_MS = 2_000;

// This module imports no law, so the bounds below are written again and held equal to starfallLaw.js.
export const STAR_RELAY_MIN = 235;
export const relaySupportsStar = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= STAR_RELAY_MIN; };
export const STAR_HZ_MAX = 2;
export const starGate = (bucket, nowMs) => tokenGate(bucket, nowMs, STAR_HZ_MAX);
export const STAR_RELAY_BURST = 4;
export const starRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, STAR_HZ_MAX, STAR_RELAY_BURST);
export const STAR_STARS_MAX = 3;
export const STAR_WAVES_MAX = 4;
export const STAR_LEVEL_WIRE_MAX = 60;
export const STAR_KILLS_MAX = 99;
// Equals STAR_WAVE_MAX in starfall/starfallLaw.js.
export const STAR_WAVE_SIZE_MAX = 24;
export const STAR_WAVE_SIZE_OLD_MAX = 9;
export const STAR_BLOWS_MAX = 9999;
export const STAR_TOP_WIRE_MAX = 3;
export const STAR_COUNT_MAX = 64;
export const STAR_LIGHT_MAX = 100;
export const STAR_PHASE_MAX = 6;
const STAR_NIGHT_MAX = 2 ** 31;
const nightOk = (n) => Number.isSafeInteger(n) && n > 0 && n < STAR_NIGHT_MAX;
const flag = (v) => v === 0 || v === 1;
export function validStarIn(m) {
  if (!m || typeof m !== 'object' || !nightOk(m.n) || !intIn(m.k, 0, STAR_STARS_MAX - 1)) return null;
  if (!intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || !intIn(m.lv, 1, STAR_LEVEL_WIRE_MAX)) return null;
  if (!flag(m.s) || !flag(m.o) || !flag(m.mf) || !intIn(m.kw, 0, STAR_WAVES_MAX) || !intIn(m.kn, 0, STAR_KILLS_MAX) || !intIn(m.wc, 0, STAR_WAVES_MAX) || !intIn(m.hb, 0, STAR_BLOWS_MAX)) return null;
  return { n: m.n, k: m.k, px: m.px, py: m.py, lv: m.lv, s: m.s, o: m.o, kw: m.kw, kn: m.kn, wc: m.wc, hb: m.hb, mf: m.mf };
}
export const STAR_OUT_KINDS = Object.freeze(['st', 'hd', 'rc', 'hds']);
// Equal to STAR_RECEIPT_MAX and STAR_RECEIPT_V in starfall/starReceipt.js.
export const STAR_RECEIPT_WIRE_MAX = 400;
const STAR_RECEIPT_RE = /^j1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
export const STAR_HELD_MAX = 12;
const starWhere = (m) => nightOk(m.n) && intIn(m.s, 0, STAR_STARS_MAX - 1) && intIn(m.px, 0, 999) && intIn(m.py, 0, 499);
const msOk = (v) => Number.isSafeInteger(v) && v >= 0;
const starTopOf = (top) => (Array.isArray(top) ? top.filter((x) => typeof x === 'string' && x).slice(0, STAR_TOP_WIRE_MAX).map(sanitizeName) : []);
export function validStarOut(m) {
  if (!m || typeof m !== 'object' || !STAR_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'rc') return typeof m.r === 'string' && m.r.length <= STAR_RECEIPT_WIRE_MAX && STAR_RECEIPT_RE.test(m.r) ? { k: 'rc', r: m.r } : null;
  if (m.k === 'hds') {
    if (!Array.isArray(m.l)) return null;
    const l = m.l.slice(0, STAR_HELD_MAX).filter((e) => Array.isArray(e) && e.length === 5 && starWhere({ n: e[0], s: e[1], px: e[2], py: e[3] }) && msOk(e[4]) && e[4] > 0);
    return { k: 'hds', l: l.map((e) => [e[0], e[1], e[2], e[3], e[4]]) };
  }
  if (!starWhere(m)) return null;
  if (m.k === 'hd') {
    if (!msOk(m.at) || m.at <= 0) return null;
    const top = starTopOf(m.top);
    return { k: 'hd', n: m.n, s: m.s, px: m.px, py: m.py, at: m.at, top, c: intIn(m.c, top.length, STAR_COUNT_MAX) ? m.c : top.length };
  }
  if (!intIn(m.p, 0, STAR_PHASE_MAX) || !intIn(m.w, 0, STAR_WAVES_MAX) || !intIn(m.wz, 0, STAR_WAVE_SIZE_MAX) || !intIn(m.kn, 0, STAR_KILLS_MAX)) return null;
  if (!(Number.isSafeInteger(m.wl) && m.wl >= -1) || !intIn(m.lt, 0, STAR_LIGHT_MAX) || !intIn(m.nd, 0, STAR_COUNT_MAX) || !intIn(m.b, 1, 3)) return null;
  if (!flag(m.ow) || !intIn(m.hc, 0, STAR_BLOWS_MAX) || !msOk(m.hd) || !msOk(m.lo) || !intIn(m.why, 0, 2)) return null;
  if (m.hm !== undefined && !intIn(m.hm, 0, STAR_BLOWS_MAX)) return null;
  if (m.wx !== undefined && !(m.wz === STAR_WAVE_SIZE_OLD_MAX && intIn(m.wx, STAR_WAVE_SIZE_OLD_MAX + 1, STAR_WAVE_SIZE_MAX))) return null;
  const st = { k: 'st', n: m.n, s: m.s, px: m.px, py: m.py, p: m.p, w: m.w, wz: m.wx ?? m.wz, kn: m.kn, wl: m.wl, lt: m.lt, nd: m.nd, b: m.b, ow: m.ow, hc: m.hc, hd: m.hd, lo: m.lo, why: m.why };
  return m.hm === undefined ? st : { ...st, hm: m.hm };
}
export const STAR_INTERNAL_HELD = '/internal/star/held';
export const STAR_TELL_RETRY_MS = 5000;
export const STAR_LEDGER_PREFIX = 'star:';
export const starLedgerKey = (id) => `${STAR_LEDGER_PREFIX}${id}`;
export const STAR_LEDGERS_MAX = 4;
export const STAR_LEDGERS_BY_MAX = 2;
export const STAR_IDLE_MS = 60_000;
export const STAR_SAVE_MS = 5_000;
export const STAR_KEEP_MS = 10 * 60 * 1000;
export const STAR_HELD_KEY = 'starheld';
export const STAR_RC_PREFIX = 'starrc:';
export const starReceiptKeyOf = (acct) => `${STAR_RC_PREFIX}${acct}`;
export const STAR_RC_KEEP = 9;
export const STAR_RC_KEEP_MS = 24 * 60 * 60 * 1000;

// BUNNYFALL (2026-12-01, engine fall): the `ef` frame. In the social room a client proposes the fall's site (`call`)
// and asks for it (`site?`); in the cell room it says its words to the fall's ledger and strikes the boss (`hit`).
// The relay sends `site`, `st`, `cast` and `rc`, and only to a socket that has said an `ef` frame itself.
// This module imports no law, so these bounds are written again and held equal to net/engineFall/.
export const ENGINE_RELAY_MIN = 282;
export const relaySupportsEngine = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ENGINE_RELAY_MIN; };
// An `ah` word (allies' blows on the Orrery Heart) is said only to a relay at ENGINE_ALLY_RELAY_MIN.
export const ENGINE_ALLY_RELAY_MIN = 296;
export const relaySupportsEngineAllies = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ENGINE_ALLY_RELAY_MIN; };
// ROYAL_RELAY_MIN already names the Royal Tourney's floor (148), so the wagon's floor carries the word wagon.
export const ROYAL_WAGON_RELAY_MIN = 283;
export const relaySupportsRoyal = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= ROYAL_WAGON_RELAY_MIN; };
// ROYAL RIDE: a guest in a royal caravan's room asks where it stands (`cw`) only of a relay at this version, at most
// CARAVAN_WHERE_HZ a second after CARAVAN_WHERE_BURST.
export const CARAVAN_WHERE_RELAY_MIN = 285;
export const relaySupportsCaravanWhere = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= CARAVAN_WHERE_RELAY_MIN; };
export const CARAVAN_WHERE_HZ = 0.5;
export const CARAVAN_WHERE_BURST = 3;
export const ENGINE_HZ_MAX = 8;
export const ENGINE_RELAY_BURST = 16;
export const engineRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, ENGINE_HZ_MAX, ENGINE_RELAY_BURST);
// A page's `ah` words (its companions' and summons' blows on the Orrery Heart) on their own bucket, at the relay's
// EF_ALLY_HIT_HZ_MAX (server/src/world/engineFall.js): more would be refused there, and they must not spend the bucket
// the player's own `hit` words pass through.
export const ENGINE_ALLY_HZ_MAX = 2;
export const engineAllyGate = (bucket, nowMs) => tokenGate(bucket, nowMs, ENGINE_ALLY_HZ_MAX);
export const bossRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, BOSS_HZ_MAX, BOSS_RELAY_BURST);
export { validBossOut, relaySupportsBosses, BOSS_RELAY_MIN } from './bestiary/bossWire.js';
export const ENGINE_IN_KINDS = Object.freeze(['call', 'site?', 'in', 'out', 'here', 'kill', 'clear', 'hit', 'ah']);
export const ENGINE_OUT_KINDS = Object.freeze(['site', 'st', 'cast', 'rc']);
// EF_WAVES and EF_LEVEL_MAX in engineFallLaw.js.
export const ENGINE_WAVES_WIRE_MAX = 4;
export const ENGINE_LEVEL_WIRE_MAX = 60;
export const ENGINE_HIT_WIRE_MAX = 100_000;
export const ENGINE_COUNT_MAX = 64;
export const ENGINE_KILLS_MAX = 9999;
export const ENGINE_HP_MAX = 1e9;
export const ENGINE_CASTS_MAX = 64;
// ENGINE_PATTERNS keys in enginePatterns.js; EF_NODES nodes; an aim lies within the circle's shard range.
export const ENGINE_CAST_KEYS = Object.freeze(['ring', 'spiral', 'lanes', 'aimed', 'slam']);
export const ENGINE_NODES = 8;
export const ENGINE_AIM_MAX_M = 64;
// EF_PHASES (8) and EF_BOSS_PHASES (5) in the ledger and boss laws.
export const ENGINE_PHASE_MAX = 7;
export const ENGINE_BOSS_PHASE_MAX = 4;
// ENGINE_RECEIPT_MAX and ENGINE_RECEIPT_V in engineFall/engineReceipt.js.
export const ENGINE_RECEIPT_WIRE_MAX = 512;
const ENGINE_RECEIPT_RE = /^n1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const engineN = (n) => Number.isSafeInteger(n) && n >= 0 && n < 2 ** 31;
const engineWhere = (m) => engineN(m.n) && intIn(m.px, 0, 999) && intIn(m.py, 0, 499);
const engineMs = (v) => Number.isSafeInteger(v) && v >= 0;
export function validEngineIn(m) {
  if (!m || typeof m !== 'object' || !ENGINE_IN_KINDS.includes(m.k)) return null;
  if (m.k === 'site?') return engineN(m.n) ? { k: 'site?', n: m.n } : null;
  if (!engineWhere(m)) return null;
  const at = { k: m.k, n: m.n, px: m.px, py: m.py };
  if (m.k === 'in') return intIn(m.lv, 1, ENGINE_LEVEL_WIRE_MAX) ? { ...at, lv: m.lv } : null;
  if (m.k === 'kill' || m.k === 'clear') return intIn(m.w, 1, ENGINE_WAVES_WIRE_MAX) ? { ...at, w: m.w } : null;
  if (m.k === 'hit' || m.k === 'ah') return intIn(m.d, 1, ENGINE_HIT_WIRE_MAX) ? { ...at, d: m.d } : null;
  return at;
}
const engineAim = (a) => a === null || (!!a && typeof a === 'object' && finite(a.x) && finite(a.z) && Math.abs(a.x) <= ENGINE_AIM_MAX_M && Math.abs(a.z) <= ENGINE_AIM_MAX_M);
function engineCastOut(c) {
  if (!c || typeof c !== 'object' || !ENGINE_CAST_KEYS.includes(c.key) || !engineMs(c.at) || !intIn(c.seed, 0, 2 ** 32 - 1) || !intIn(c.node, 0, ENGINE_NODES - 1)) return null;
  if (c.aim !== undefined && !engineAim(c.aim)) return null;
  const out = { key: c.key, at: c.at, seed: c.seed, node: c.node };
  return c.aim === undefined ? out : { ...out, aim: c.aim && { x: c.aim.x, z: c.aim.z } };
}
export function validEngineOut(m) {
  if (!m || typeof m !== 'object' || !ENGINE_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'rc') return typeof m.r === 'string' && m.r.length <= ENGINE_RECEIPT_WIRE_MAX && ENGINE_RECEIPT_RE.test(m.r) ? { k: 'rc', r: m.r } : null;
  if (!engineWhere(m)) return null;
  const at = { n: m.n, px: m.px, py: m.py };
  if (m.k === 'site') return { k: 'site', ...at };
  if (m.k === 'cast') {
    if (!Array.isArray(m.casts) || m.casts.length > ENGINE_CASTS_MAX) return null;
    const casts = m.casts.map(engineCastOut);
    return casts.every(Boolean) ? { k: 'cast', ...at, casts } : null;
  }
  if (!intIn(m.p, 0, ENGINE_PHASE_MAX) || !engineMs(m.at) || !intIn(m.w, 0, ENGINE_WAVES_WIRE_MAX) || !intIn(m.wz, 0, ENGINE_COUNT_MAX)) return null;
  if (!intIn(m.lv, 1, ENGINE_LEVEL_WIRE_MAX) || !intIn(m.kn, 0, ENGINE_KILLS_MAX) || !intIn(m.nf, 0, ENGINE_COUNT_MAX) || (m.me !== 0 && m.me !== 1) || (m.ow !== 0 && m.ow !== 1)) return null;
  const st = { k: 'st', ...at, p: m.p, at: m.at, w: m.w, wz: m.wz, lv: m.lv, kn: m.kn, nf: m.nf, me: m.me, ow: m.ow };
  if (m.bp === undefined) return st;
  if (!intIn(m.bp, 0, ENGINE_BOSS_PHASE_MAX) || !engineMs(m.ba) || !intIn(m.mx, 1, ENGINE_HP_MAX) || !intIn(m.hp, 0, m.mx) || !intIn(m.sky, 0, 99) || !intIn(m.sp, 0, 3) || !engineMs(m.ha)) return null;
  return { ...st, bp: m.bp, ba: m.ba, hp: m.hp, mx: m.mx, sky: m.sky, sp: m.sp, ha: m.ha };
}

export const OW_KINDS = Object.freeze(['sp', 'dg', 'gr']);
export const OW_WORD_IDS_MAX = 8;
export const OW_WORD_ROWS_MAX = 8;
export const OW_CELL_SPENT_MAX = 64;
export const OW_CELL_ROWS_MAX = 512;
// Equals BAND_ID_RE in travel/travelBands.js, which is not imported because it reaches the map files.
export const OW_BAND_ID_RE = /^b-?\d{1,4}\.-?\d{1,4}\.\d{1,9}$/;
export const OW_RAIDER_ID_RE = /^r-?\d{1,4}\.-?\d{1,4}\.\d{1,9}$/;
export const OW_HZ_MAX = 4;
export const OW_BURST_MAX = 8;
export const owGate = (bucket, nowMs) => tokenGate(bucket, nowMs, OW_HZ_MAX, OW_BURST_MAX);
export const OW_ROOM_HZ_MAX = 16;
export const owRoomGate = (bucket, nowMs) => tokenGate(bucket, nowMs, OW_ROOM_HZ_MAX);
export const OW_RELAY_MIN = 127;
export const relaySupportsOverworld = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= OW_RELAY_MIN; };
export const OW_LEDGER_KEY = 'ow:led';
export const OW_GRAVE_RELAY_MIN = 212;
export const relaySupportsOwGraves = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= OW_GRAVE_RELAY_MIN; };
export const OW_CELL_GRAVES_MAX = 128;
// Equals GRAVE_OWED_MAX in characters/searchPartyHost.js.
export const OW_GRAVE_ACCT_ROWS_MAX = 32;
export const OW_GRAVE_HZ_MAX = 1;
export const OW_GRAVE_BURST_MAX = 4;
export const owGraveGate = (bucket, nowMs) => tokenGate(bucket, nowMs, OW_GRAVE_HZ_MAX, OW_GRAVE_BURST_MAX);
export const OW_GRAVE_N_MAX = 4095;
export const OW_GRAVE_ACCT_MAX = 128;
/**
 * @param {unknown} r
 * @returns {number[]|null}
 */
export function owGraveIn(r) {
  if (!Array.isArray(r) || r.length !== 3) return null;
  const [px, py, n] = r;
  return intIn(px, 0, 999) && intIn(py, 0, 499) && intIn(n, 0, OW_GRAVE_N_MAX) ? [px, py, n] : null;
}
/**
 * @param {unknown} r
 * @returns {Array<number|string>|null}
 */
export function owGraveOut(r) {
  if (!Array.isArray(r) || r.length !== 6) return null;
  const g = owGraveIn(r.slice(0, 3));
  return g && finite(r[3]) && r[3] >= 0 && typeof r[4] === 'string' && r[4].length > 0 && r[4].length <= OW_GRAVE_ACCT_MAX && typeof r[5] === 'string' && r[5].length <= NAME_MAX ? [...g, r[3], r[4], r[5]] : null;
}
export const cellOfRoom = (key) => (isCellRoom(key) ? String(key).slice(6).split(',').map(Number) : null);
export const owWireId = (id) => typeof id === 'string' && (OW_BAND_ID_RE.test(id) || OW_RAIDER_ID_RE.test(id));
/**
 * @param {unknown} r
 * @returns {number[]|null}
 */
export function owWireRow(r) {
  if (!Array.isArray(r) || (r.length !== 3 && r.length !== 4)) return null;
  const [px, py, seen, cleared] = r;
  if (!intIn(px, 0, 999) || !intIn(py, 0, 499) || !finite(seen) || seen < 0) return null;
  if (r.length === 3 || cleared === null) return [px, py, seen];
  return finite(cleared) && cleared >= 0 ? [px, py, seen, cleared] : null;
}

export function validOwIn(m) {
  if (!m || typeof m !== 'object' || !OW_KINDS.includes(m.k)) return null;
  if (m.k === 'sp') {
    if (!Array.isArray(m.ids) || !m.ids.length || m.ids.length > OW_WORD_IDS_MAX || !m.ids.every(owWireId)) return null;
    return { k: 'sp', ids: [...new Set(m.ids)] };
  }
  if (!Array.isArray(m.rows) || !m.rows.length || m.rows.length > OW_WORD_ROWS_MAX) return null;
  if (m.k === 'gr') {
    const graves = m.rows.map(owGraveIn);
    return graves.every(Boolean) ? { k: 'gr', rows: [...new Map(graves.map((g) => [g.join(','), g])).values()] } : null;
  }
  const rows = m.rows.map(owWireRow);
  return rows.every(Boolean) ? { k: 'dg', rows } : null;
}

export function validOwOut(m) {
  if (!m || typeof m !== 'object' || !OW_KINDS.includes(m.k)) return null;
  if (m.k === 'sp') {
    if (!Array.isArray(m.ids)) return null;
    const ids = [...new Set(m.ids.slice(0, OW_CELL_SPENT_MAX).filter(owWireId))];
    return ids.length ? { k: 'sp', ids } : null;
  }
  if (!Array.isArray(m.rows)) return null;
  if (m.k === 'gr') { const graves = m.rows.slice(0, OW_CELL_GRAVES_MAX).map(owGraveOut).filter(Boolean); return graves.length ? { k: 'gr', rows: graves } : null; }
  const rows = m.rows.slice(0, OW_CELL_ROWS_MAX).map(owWireRow).filter(Boolean);
  return rows.length ? { k: 'dg', rows } : null;
}

export const SERPENT_KINDS = Object.freeze(['in', 'hit', 'held', 'esc', 'wr', 'site', 'vt']);
export const SERPENT_OUT_KINDS = Object.freeze(['st', 'sw', 'dv', 'atk', 'hp', 'ph', 'coil', 'ch', 'cb', 'cr', 'cx', 'mael', 'fell', 'gone', 'no', 'rcpt', 'bd']);
export const SERPENT_HZ_MAX = 10;
export const serpentGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SERPENT_HZ_MAX);
export const SERPENT_RELAY_MIN = 173;
export const relaySupportsSerpent = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SERPENT_RELAY_MIN; };
export const SERPENT_SITE_RELAY_MIN = 166;
export const relaySupportsSerpentSite = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SERPENT_SITE_RELAY_MIN; };
export const SERPENT_INTERNAL_FELL = '/internal/serpent/fell';
export const SERPENT_TELL_RETRY_MS = 5000;
export const SERPENT_FIGHT_KEY = 'serpent';
export const SERPENT_FIGHTS_KEY = 'serpents';
export const SERPENT_SITES_MAX = 3;
export const serpentFightId = (day, site) => `${day}@${site}`;
export const SERPENT_FELLS_KEY = 'serpentfells';
export const SERPENT_FELLS_MAX = 8;
export const SERPENT_RC_PREFIX = 'serpentrc:';
export const SERPENT_NO_WORDS = Object.freeze(['the serpent is gone', 'the storm has closed its waters', 'too far from its waters', 'the waters are full', 'it is already slain', 'reload']);
export const SERPENT_LV_WIRE_MAX = 999;
export const SERPENT_HULL_MAX = 4;
export const SERPENT_DMG_WIRE_MAX = 5000;
export const SERPENT_XZ_BOUND = 5000;
// Equal to LEGS_KEPT * 2 in serpentBody.js.
export const SERPENT_LEGS_MAX = 24;
// Equal to MODES_KEPT in serpentBody.js.
export const SERPENT_MODES_MAX = 4;
// Equal to the count of SERPENT_ATTACK_BY_ID in serpentBrain.js.
export const SERPENT_ATTACKS = 8;
// Equal to the count of MODE in serpentBody.js.
export const SERPENT_MODES = 6;
export const SERPENT_HP_MAX = 1e9;
export const SERPENT_TOP_MAX = 3;
// Equal to SERPENT_DAMAGE_CHART_MAX in serpentBrain.js.
export const SERPENT_CHART_MAX = 32;
// Equal to SERPENT_RECEIPT_MAX and SERPENT_RECEIPT_V in serpentReceipt.js.
export const SERPENT_RECEIPT_WIRE_MAX = 512;
const SERPENT_RECEIPT_RE = /^l1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const SERPENT_BOSS_RE = /^[a-z]{1,16}$/;
const spXZ = (v) => finite(v) && Math.abs(v) <= SERPENT_XZ_BOUND;
const spMs = (v) => Number.isSafeInteger(v) && v >= 0;
const spHp = (v) => Number.isSafeInteger(v) && v >= 0 && v <= SERPENT_HP_MAX;
const spYaw = (v) => finite(v) && Math.abs(v) <= 8;
const spSub = (v) => typeof v === 'string' && ID_RE.test(v);

export function validSerpentIn(m) {
  if (!m || typeof m !== 'object' || !SERPENT_KINDS.includes(m.k)) return null;
  if (m.k === 'in') {
    if (!Number.isSafeInteger(m.d) || m.d < 0 || !intIn(m.bv, 0, 999) || !intIn(m.lv, 1, SERPENT_LV_WIRE_MAX) || !intIn(m.hl, -1, SERPENT_HULL_MAX)) return null;
    if (!finite(m.sx) || !finite(m.sz) || Math.abs(m.sx) > POSE_BOUND || Math.abs(m.sz) > POSE_BOUND) return null;
    return { k: 'in', d: m.d, bv: m.bv, lv: m.lv, hl: m.hl, sx: m.sx, sz: m.sz };
  }
  if (m.k === 'hit') return finite(m.d) && m.d > 0 && m.d <= SERPENT_DMG_WIRE_MAX && intIn(m.z, 0, 2) && (m.r === undefined || m.r === 0 || m.r === 1) ? { k: 'hit', d: m.d, z: m.z, ...(m.r === 1 ? { r: 1 } : {}) } : null;
  if (m.k === 'wr') return m.w === 0 || m.w === 1 ? { k: 'wr', w: m.w } : null;
  if (m.k === 'vt') return intIn(m.v, 0, BODY_WORD_MAX) ? { k: 'vt', v: m.v } : null;
  if (m.k === 'site') {
    if (!Number.isSafeInteger(m.d) || m.d < 0 || !Number.isSafeInteger(m.sx) || !Number.isSafeInteger(m.sz) || Math.abs(m.sx) > POSE_BOUND || Math.abs(m.sz) > POSE_BOUND || typeof m.pl !== 'string') return null;
    return /^[A-Za-z]/.test(m.pl) && gatePlaceWire(m.pl) === m.pl ? { k: 'site', d: m.d, sx: m.sx, sz: m.sz, pl: m.pl } : null;
  }
  if (!Number.isSafeInteger(m.i) || m.i < 1) return null;
  if (m.k === 'esc') return { k: 'esc', i: m.i };
  return spXZ(m.x) && spXZ(m.z) ? { k: 'held', i: m.i, x: m.x, z: m.z } : null;
}

function spLeg(l) {
  if (!l || typeof l !== 'object' || (l.k !== 0 && l.k !== 1) || !spMs(l.at) || !spXZ(l.x) || !spXZ(l.z) || !spYaw(l.yw) || !finite(l.v) || l.v <= 0 || l.v > 100) return null;
  const o = { k: l.k, at: l.at, x: l.x, z: l.z, yw: l.yw, v: l.v };
  if (l.k === 1) { if (!finite(l.r) || l.r <= 0 || l.r > 1000 || (l.sd !== 1 && l.sd !== -1)) return null; o.r = l.r; o.sd = l.sd; }
  if (l.j === 1) o.j = 1;
  return o;
}
const spMode = (d) => (d && typeof d === 'object' && spMs(d.at) && intIn(d.m, 0, SERPENT_MODES - 1) ? { at: d.at, m: d.m } : null);
function spAtk(a) {
  if (!a || typeof a !== 'object' || !Number.isSafeInteger(a.i) || a.i < 1 || !intIn(a.a, 0, SERPENT_ATTACKS - 1) || !spMs(a.at)) return null;
  if (!spXZ(a.x) || !spXZ(a.z) || !spYaw(a.yw) || !Array.isArray(a.tg) || a.tg.length > 2) return null;
  const tg = a.tg.map((p) => (Array.isArray(p) && p.length === 2 && spXZ(p[0]) && spXZ(p[1]) ? [p[0], p[1]] : null));
  if (!tg.every(Boolean)) return null;
  if (a.s !== undefined && !spSub(a.s)) return null;
  return { i: a.i, a: a.a, at: a.at, x: a.x, z: a.z, yw: a.yw, tg, ...(a.s !== undefined ? { s: a.s } : {}) };
}
function spCoil(c) {
  if (!c || typeof c !== 'object' || !Number.isSafeInteger(c.i) || c.i < 1 || !(c.s === null || spSub(c.s)) || !spXZ(c.x) || !spXZ(c.z) || !spYaw(c.th)) return null;
  if (!spMs(c.at) || !spMs(c.until) || !spHp(c.h) || !spHp(c.m) || c.h > c.m) return null;
  if (c.off !== undefined && !spMs(c.off)) return null;
  if (c.w !== undefined && !spMs(c.w)) return null;
  return { i: c.i, s: c.s, x: c.x, z: c.z, th: c.th, at: c.at, ...(c.w !== undefined ? { w: c.w } : {}), until: c.until, off: c.off ?? 0, h: c.h, m: c.m };
}
const spTop = (top) => (Array.isArray(top) ? top.slice(0, SERPENT_TOP_MAX).filter((n) => typeof n === 'string' && n).map(sanitizeName) : []);
function spChart(dm) {
  if (!Array.isArray(dm)) return null;
  const rows = dm.slice(0, SERPENT_CHART_MAX).map((r) => (r && typeof r === 'object' && typeof r.n === 'string' && intIn(r.h, -1, SERPENT_HULL_MAX)
    && spHp(r.d) && spHp(r.c) && r.c <= r.d && intIn(r.x, 0, 1_000_000) && spHp(r.b)
    ? { n: sanitizeName(r.n), h: r.h, d: r.d, c: r.c, x: r.x, b: r.b } : null));
  return rows.every(Boolean) ? rows : null;
}
function spFell(f) {
  if (!f || typeof f !== 'object' || !spMs(f.at) || !intIn(f.n, 0, 100_000)) return null;
  const dm = f.dm !== undefined ? spChart(f.dm) : null;
  if (f.dm !== undefined && !dm) return null;
  return { at: f.at, top: spTop(f.top), n: f.n, ...(dm ? { dm } : {}) };
}

const spSite = (m) => (m.sx === undefined && m.sz === undefined ? {}
  : finite(m.sx) && finite(m.sz) && Math.abs(m.sx) <= POSE_BOUND && Math.abs(m.sz) <= POSE_BOUND ? { sx: m.sx, sz: m.sz } : null);

export function validSerpentOut(m) {
  if (!m || typeof m !== 'object' || !SERPENT_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'st' || m.k === 'no' || m.k === 'rcpt') return serpentOutOf(m);
  const at = spSite(m), w = at && serpentOutOf(m);
  return w ? { ...w, ...at } : null;
}
function serpentOutOf(m) {
  if (m.k === 'bd') return { k: /** @type {const} */ ('bd') };
  switch (m.k) {
    case 'st': {
      if (!Number.isSafeInteger(m.d) || m.d < 0 || typeof m.b !== 'string' || !SERPENT_BOSS_RE.test(m.b)) return null;
      if (!finite(m.sx) || !finite(m.sz) || Math.abs(m.sx) > POSE_BOUND || Math.abs(m.sz) > POSE_BOUND) return null;
      if (!intIn(m.ph, 1, 3) || !spHp(m.h) || !spHp(m.m) || m.h > m.m || !spMs(m.sh) || !spMs(m.su) || !spMs(m.sa) || !intIn(m.n, 0, 100_000) || !spMs(m.op)) return null;
      if (!Array.isArray(m.legs) || !m.legs.length || m.legs.length > SERPENT_LEGS_MAX || !Array.isArray(m.modes) || !m.modes.length || m.modes.length > SERPENT_MODES_MAX) return null;
      const legs = m.legs.map(spLeg), modes = m.modes.map(spMode);
      if (!legs.every(Boolean) || !modes.every(Boolean)) return null;
      const coil = m.coil == null ? null : spCoil(m.coil);
      if (m.coil != null && !coil) return null;
      const mael = m.mael == null ? null : spMs(m.mael.at) && spXZ(m.mael.x) && spXZ(m.mael.z) ? { at: m.mael.at, x: m.mael.x, z: m.mael.z } : undefined;
      if (mael === undefined) return null;
      const atk = m.atk == null ? null : spAtk(m.atk);
      if (m.atk != null && !atk) return null;
      const fell = m.fell == null ? null : spFell(m.fell);
      if (m.fell != null && !fell) return null;
      if (!(m.gone == null || spMs(m.gone))) return null;
      return { k: 'st', d: m.d, b: m.b, sx: m.sx, sz: m.sz, ph: m.ph, h: m.h, m: m.m, legs, modes, coil, mael, atk, sh: m.sh, su: m.su, sa: m.sa, n: m.n, op: m.op, fell, gone: m.gone ?? null };
    }
    case 'sw': { const l = spLeg(m.l); return l ? { k: 'sw', l } : null; }
    case 'dv': { const d = spMode(m); return d ? { k: 'dv', ...d } : null; }
    case 'atk': { const a = spAtk(m); return a ? { k: 'atk', ...a } : null; }
    case 'hp': return spHp(m.h) && spHp(m.m) && m.h <= m.m && (m.n === undefined || intIn(m.n, 0, 100_000)) ? { k: 'hp', h: m.h, m: m.m, ...(m.n !== undefined ? { n: m.n } : {}) } : null;
    case 'ph': return intIn(m.n, 1, 3) && spMs(m.until) ? { k: 'ph', n: m.n, until: m.until } : null;
    case 'coil': { const c = spCoil(m); return c ? { k: 'coil', ...c } : null; }
    case 'ch': return Number.isSafeInteger(m.i) && m.i >= 1 && spHp(m.h) ? { k: 'ch', i: m.i, h: m.h } : null;
    case 'cb': return Number.isSafeInteger(m.i) && m.i >= 1 && typeof m.n === 'string' && spMs(m.at) && spMs(m.su) ? { k: 'cb', i: m.i, n: sanitizeName(m.n), at: m.at, su: m.su } : null;
    case 'cr': case 'cx': return Number.isSafeInteger(m.i) && m.i >= 1 && spMs(m.at) ? { k: m.k, i: m.i, at: m.at } : null;
    case 'mael': return spMs(m.at) && spXZ(m.x) && spXZ(m.z) ? { k: 'mael', at: m.at, x: m.x, z: m.z } : null;
    case 'fell': {
      const f = spFell(m);
      if (!f) return null;
      if (m.d !== undefined && !(Number.isSafeInteger(m.d) && m.d >= 0)) return null;
      const near = typeof m.near === 'string' ? sanitizeName(m.near) : null;
      return { k: 'fell', ...f, ...(m.d !== undefined ? { d: m.d } : {}), ...(near ? { near } : {}) };
    }
    case 'gone': return spMs(m.at) ? { k: 'gone', at: m.at } : null;
    case 'no': return SERPENT_NO_WORDS.includes(m.m) ? { k: 'no', m: m.m } : null;
    case 'rcpt': return typeof m.r === 'string' && m.r.length <= SERPENT_RECEIPT_WIRE_MAX && SERPENT_RECEIPT_RE.test(m.r) ? { k: 'rcpt', r: m.r } : null;
    default: return null;
  }
}

export const SD_RELAY_MIN = 176;
export const relaySupportsSd = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= SD_RELAY_MIN; };

export const SD_PHASES = Object.freeze(['risen', 'found', 'fell', 'gone']);
export const SD_REGION_COUNT = CHAT_REGION_COUNT;
export const SD_SLOT_MAX = 999_999_999;
export const SD_FIGHTERS_MAX = 256;

/** @typedef {{ s:number, ph:string, r:number, at:number, until:number, next:number, foundAt?:number, fb?:string, inAt?:number, fellAt?:number, top?:string, n?:number }} SdRecord */

const sdMs = (t) => Number.isSafeInteger(t) && t >= 0;
/**
 * @param {unknown} v
 * @returns {SdRecord|null}
 */
export function validSdRecord(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = /** @type {any} */ (v);
  if (!Number.isSafeInteger(r.s) || r.s < 0 || r.s > SD_SLOT_MAX) return null;
  if (!SD_PHASES.includes(r.ph)) return null;
  if (!Number.isSafeInteger(r.r) || r.r < -1 || r.r >= SD_REGION_COUNT) return null;
  if (!sdMs(r.at) || !sdMs(r.until) || !sdMs(r.next)) return null;
  /** @type {SdRecord} */
  const out = { s: r.s, ph: r.ph, r: r.r, at: r.at, until: r.until, next: r.next };
  if (out.s === 0 && out.ph !== 'gone') return null;
  if (r.foundAt != null) { if (!sdMs(r.foundAt)) return null; out.foundAt = r.foundAt; }
  if (r.fb != null) out.fb = sanitizeName(r.fb);
  if (r.inAt != null) { if (!sdMs(r.inAt)) return null; out.inAt = r.inAt; }
  if (r.fellAt != null) { if (!sdMs(r.fellAt)) return null; out.fellAt = r.fellAt; }
  if (r.top != null) out.top = sanitizeName(r.top);
  if (r.n != null) { if (!Number.isSafeInteger(r.n) || r.n < 0 || r.n > SD_FIGHTERS_MAX) return null; out.n = r.n; }
  if ((out.ph === 'found' || out.ph === 'fell') && out.foundAt == null) return null;
  if (out.inAt != null && out.foundAt == null) return null;
  if (out.ph === 'fell' && out.fellAt == null) return null;
  return out;
}

export const SD_KINDS = Object.freeze(['found', 'pz', 'in', 'hit', 'ehit', 'xhit', 'spent', 'vt', 'rz']);
export const SD_OUT_KINDS = Object.freeze(['ev', 'pz', 'st', 'mv', 'atk', 'hp', 'ph', 'ec', 'cx', 'cxh', 'cxb', 'stun', 'fell', 'lost', 'no', 'rcpt', 'bd']);
export const SD_BRAIN_V = 1;
export const SD_BRAIN_MIN = 1;
export const SD_FIGHT_HZ = 16;
export const sdFightGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_FIGHT_HZ);
export const sdFightRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_FIGHT_HZ, SD_FIGHT_HZ + 4);
// Equal to SD_RECEIPT_MAX and SD_RECEIPT_V in sdReceipt.js, which this file does not import.
export const SD_RECEIPT_WIRE_MAX = 512;
const SD_RECEIPT_RE = /^h1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
export const SD_ARENA_BOUND = 40;
export const SD_BODIES = 4;
export const SD_FIGHT_BLOWS = 6;
export const SD_ECHOES = 2;
export const SD_HEARTS_MAX = 8;
export const SD_TARGETS_MAX = 7;
export const SD_NO_WORDS = Object.freeze(['the Hour has closed', 'the fight is over', 'the arena is full', 'an older Hour']);
export const SD_PZ_STONES = 6;
export const SD_PZ_HOURS = 12;
export const SD_PZ_FRAY_MAX = 48;
export const SD_PZ_Q_MAX = 2 ** 31 - 1;
export const SD_PZ_HZ = 3;
export const sdPzGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_PZ_HZ);
export const sdPzRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_PZ_HZ, SD_PZ_HZ + 1);
export const SD_HZ_MAX = 1;
export const sdGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_HZ_MAX);
export const SD_RELAY_BURST = 3;
export const sdRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, SD_HZ_MAX, SD_RELAY_BURST);
export function validSdIn(m) {
  if (!m || typeof m !== 'object' || !SD_KINDS.includes(m.k)) return null;
  if (m.k === 'pz') return intIn(m.i, 0, SD_PZ_STONES - 1) && (m.a === 1 || m.a === -1) && intIn(m.q, 0, SD_PZ_Q_MAX) ? { k: 'pz', i: m.i, a: m.a, q: m.q } : null;
  if (m.k === 'found') return intIn(m.s, 1, SD_SLOT_MAX) && intIn(m.px, 0, 999) && intIn(m.py, 0, 499) ? { k: 'found', s: m.s, px: m.px, py: m.py } : null;
  if (m.k === 'spent') return intIn(m.s, 1, SD_SLOT_MAX) ? { k: 'spent', s: m.s } : null;
  if (m.k === 'vt') return intIn(m.v, 0, BODY_WORD_MAX) ? { k: 'vt', v: m.v } : null;
  if (m.k === 'rz') return typeof m.to === 'string' && ID_RE.test(m.to) ? { k: 'rz', to: m.to } : null;
  if (m.k === 'in') return intIn(m.lv, 1, GATE_LV_WIRE_MAX) ? { k: 'in', lv: m.lv, ...(intIn(m.bv, 0, 999) ? { bv: m.bv } : {}) } : null;
  if (!intIn(m.q, 0, GATE_SEQ_MAX) || !finite(m.d) || m.d <= 0 || m.d > GATE_DMG_WIRE_MAX || (m.r !== 0 && m.r !== 1 && m.r !== 2)) return null;
  if (m.k === 'ehit') return intIn(m.e, 0, SD_ECHOES - 1) ? { k: 'ehit', e: m.e, q: m.q, d: m.d, r: m.r } : null;
  if (m.k === 'xhit') return intIn(m.c, 0, SD_HEARTS_MAX - 1) ? { k: 'xhit', c: m.c, q: m.q, d: m.d, r: m.r } : null;
  return { k: 'hit', d: m.d, q: m.q, r: m.r };
}
const sdXZ = (v) => finite(v) && Math.abs(v) <= SD_ARENA_BOUND;
const sdMove = (mv) => (mv && typeof mv === 'object' && [mv.x, mv.z, mv.tx, mv.tz].every(sdXZ) && finite(mv.v) && mv.v >= 0 && mv.v <= 20 && gateMs(mv.at)
  ? { x: mv.x, z: mv.z, tx: mv.tx, tz: mv.tz, v: mv.v, at: mv.at } : null);
const SD_SHAPE_BOUNDS = Object.freeze({ r: [1, 15], r1: [1, 40], wave: [1, 40], arc: [0.1, 2 * Math.PI], active: [0, 20_000], pr: [0.5, 10], pm: [0, 60_000], w: [0, 20_000], ps: [0, 0.2] });
const sdShape = (sh) => {
  if (!sh || typeof sh !== 'object' || Array.isArray(sh)) return null;
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(sh)) {
    if (k === 'el') { if (!SD_ELEMENTS.includes(v)) return null; out.el = v; continue; }
    const b = SD_SHAPE_BOUNDS[k];
    if (!b || !finite(v) || v < b[0] || v > b[1]) return null;
    out[k] = v;
  }
  return Object.keys(out).length ? out : null;
};
const sdAtk = (a) => {
  if (!a || typeof a !== 'object' || !intIn(a.b, 0, SD_BODIES - 1) || !Number.isSafeInteger(a.i) || a.i < 1 || !intIn(a.a, 0, SD_FIGHT_BLOWS - 1)) return null;
  if (!gateMs(a.at) || !sdXZ(a.x) || !sdXZ(a.z) || !finite(a.yw) || Math.abs(a.yw) > 8 || !Array.isArray(a.tg) || a.tg.length > SD_TARGETS_MAX) return null;
  if (!a.tg.every((p) => Array.isArray(p) && p.length === 2 && sdXZ(p[0]) && sdXZ(p[1]))) return null;
  if ((a.sw != null && a.sw !== 1 && a.sw !== -1) || (a.n != null && !intIn(a.n, 0, 9999))) return null;
  const sh = a.sh == null ? null : sdShape(a.sh);
  if (a.sh != null && !sh) return null;
  return { b: a.b, i: a.i, a: a.a, at: a.at, x: a.x, z: a.z, yw: a.yw, tg: a.tg.map((p) => [p[0], p[1]]), ...(a.sw != null ? { sw: a.sw } : {}), ...(a.n != null ? { n: a.n } : {}), ...(sh ? { sh } : {}) };
};
const sdBody = (B, b) => {
  if (!B || typeof B !== 'object' || !sdXZ(B.x) || !sdXZ(B.z) || !finite(B.yw) || Math.abs(B.yw) > 8) return null;
  const mv = B.mv == null ? null : sdMove(B.mv), atk = B.atk == null ? null : sdAtk(B.atk);
  if ((B.mv != null && !mv) || (B.atk != null && (!atk || atk.b !== b))) return null;
  return { x: B.x, z: B.z, yw: B.yw, mv, atk };
};
const sdEchoes = (e) => (Array.isArray(e) && e.length === SD_ECHOES && e.every((t) => Array.isArray(t) && t.length === 4 && gateHp(t[0]) && gateHp(t[1]) && t[0] <= t[1] && msOrNone(t[2]) && msOrNone(t[3]))
  ? e.map((t) => [t[0], t[1], t[2], t[3]]) : null);
const sdCx = (cx, withHp) => {
  if (!cx || typeof cx !== 'object' || !Number.isSafeInteger(cx.i) || cx.i < 1 || !gateHp(cx.m) || !Array.isArray(cx.c) || cx.c.length < 1 || cx.c.length > SD_HEARTS_MAX) return null;
  if (!cx.c.every((q) => Array.isArray(q) && q.length === (withHp ? 3 : 2) && sdXZ(q[0]) && sdXZ(q[1]) && (!withHp || (gateHp(q[2]) && q[2] <= cx.m)))) return null;
  return { i: cx.i, m: cx.m, c: cx.c.map((q) => (withHp ? [q[0], q[1], q[2]] : [q[0], q[1]])) };
};
function validSdFightOut(m) {
  switch (m.k) {
    case 'st': {
      if (!intIn(m.s, 1, SD_SLOT_MAX) || !Number.isSafeInteger(m.fi) || m.fi < 1 || !intIn(m.ph, 1, 3) || !gateHp(m.h) || !gateHp(m.m) || m.h > m.m) return null;
      if (!gateMs(m.op) || !msOrNone(m.ou) || !intIn(m.pu, 0, 9999) || !gateMs(m.pa) || !gateMs(m.ends) || !msOrNone(m.ended)) return null;
      if (!msOrNone(m.su) || !msOrNone(m.rk) || !intIn(m.n, 0, SD_FIGHTERS_MAX) || !msOrNone(m.lost)) return null;
      const rem = sdBody(m.rem, 0);
      if (!rem) return null;
      let ec = null;
      if (m.ec != null) {
        if (!Array.isArray(m.ec) || m.ec.length !== SD_ECHOES) return null;
        ec = m.ec.map((E, k) => { const B = sdBody(E, k + 1); return B && gateHp(E.h) && gateHp(E.m) && E.h <= E.m && msOrNone(E.up) && msOrNone(E.dn) ? { h: E.h, m: E.m, up: E.up, dn: E.dn, ...B } : null; });
        if (!ec.every(Boolean)) return null;
      }
      const clk = m.clk == null ? null : sdAtk(m.clk), cx = m.cx == null ? null : sdCx(m.cx, true), fell = m.fell == null ? null : gateFell(m.fell);
      if ((m.clk != null && (!clk || clk.b !== SD_BODIES - 1)) || (m.cx != null && !cx) || (m.fell != null && !fell)) return null;
      return { k: 'st', s: m.s, fi: m.fi, ph: m.ph, h: m.h, m: m.m, op: m.op, ou: m.ou, rem, ec, clk, pu: m.pu, pa: m.pa, ends: m.ends, ended: m.ended, cx, su: m.su, rk: m.rk, n: m.n, fell, lost: m.lost, ...(m.me === 1 ? { me: 1 } : {}), ...(validSdMarks(m.mk) ? { mk: [...m.mk] } : {}) };
    }
    case 'mv': { const mv = intIn(m.b, 0, SD_BODIES - 2) ? sdMove(m) : null; return mv ? { k: 'mv', b: m.b, ...mv } : null; }
    case 'atk': { const a = sdAtk(m); return a ? { k: 'atk', ...a } : null; }
    case 'hp': return gateHp(m.m) && gateHp(m.h) && m.h <= m.m ? { k: 'hp', h: m.h, m: m.m } : null;
    case 'ph': return intIn(m.n, 2, 3) && gateMs(m.at) && gateMs(m.up) ? { k: 'ph', n: m.n, at: m.at, up: m.up } : null;
    case 'ec': {
      const e = sdEchoes(m.e);
      if (!e || !gateMs(m.at) || (m.d != null && !intIn(m.d, 0, SD_ECHOES - 1)) || (m.r != null && !intIn(m.r, 0, SD_ECHOES - 1)) || (m.n != null && typeof m.n !== 'string')) return null;
      return { k: 'ec', e, at: m.at, ...(m.d != null ? { d: m.d } : {}), ...(m.n != null ? { n: sanitizeName(m.n) } : {}), ...(m.r != null ? { r: m.r } : {}) };
    }
    case 'cx': { const cx = sdCx(m, false); return cx ? { k: 'cx', ...cx } : null; }
    case 'cxh': return Number.isSafeInteger(m.i) && m.i >= 1 && Array.isArray(m.h) && m.h.length >= 1 && m.h.length <= SD_HEARTS_MAX && m.h.every(gateHp) ? { k: 'cxh', i: m.i, h: [...m.h] } : null;
    case 'cxb': return Number.isSafeInteger(m.i) && m.i >= 1 && intIn(m.c, 0, SD_HEARTS_MAX - 1) && typeof m.n === 'string' && gateMs(m.at) ? { k: 'cxb', i: m.i, c: m.c, n: sanitizeName(m.n), at: m.at } : null;
    case 'stun': return gateMs(m.at) && gateMs(m.until) && m.until > m.at ? { k: 'stun', until: m.until, at: m.at } : null;
    case 'fell': { const f = gateFell(m); return f ? { k: 'fell', ...f } : null; }
    case 'lost': return gateMs(m.at) ? { k: 'lost', at: m.at } : null;
    case 'no': return SD_NO_WORDS.includes(m.m) ? { k: 'no', m: m.m } : null;
    case 'rcpt': return typeof m.r === 'string' && m.r.length <= SD_RECEIPT_WIRE_MAX && SD_RECEIPT_RE.test(m.r) ? { k: 'rcpt', r: m.r } : null;
    default: return null;
  }
}
export function validSdOut(m) {
  if (!m || typeof m !== 'object' || !SD_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'bd') return { k: /** @type {const} */ ('bd') };
  if (m.k === 'pz') {
    if (!intIn(m.s, 1, SD_SLOT_MAX) || !Array.isArray(m.st) || m.st.length !== SD_PZ_STONES || !m.st.every((h) => intIn(h, 0, SD_PZ_HOURS - 1))) return null;
    if (!intIn(m.f, 0, SD_PZ_FRAY_MAX) || !intIn(m.lit, 0, SD_PZ_STONES) || typeof m.ok !== 'boolean') return null;
    /** @type {{ k: 'pz', s: number, st: number[], f: number, lit: number, ok: boolean, i?: number, a?: number, id?: string, q?: number, x?: 1, ls?: string[], w?: 1 }} */
    const out = { k: 'pz', s: m.s, st: [...m.st], f: m.f, lit: m.lit, ok: m.ok };
    if (m.i != null) { if (!intIn(m.i, 0, SD_PZ_STONES - 1) || (m.a !== 1 && m.a !== -1)) return null; out.i = m.i; out.a = m.a; }
    if (m.id != null) { if (typeof m.id !== 'string' || !ID_RE.test(m.id)) return null; out.id = m.id; }
    if (m.q != null) { if (!intIn(m.q, 0, SD_PZ_Q_MAX)) return null; out.q = m.q; }
    if (m.x === 1) {
      out.x = 1;
      out.ls = Array.isArray(m.ls) ? m.ls.filter((x) => typeof x === 'string' && ID_RE.test(x)).slice(0, SD_FIGHTERS_MAX) : [];
    }
    if (m.w === 1) out.w = 1;
    return out;
  }
  if (m.k !== 'ev') return validSdFightOut(m);
  const r = validSdRecord(m);
  return r && r.s > 0 ? { k: 'ev', ...r } : null;
}
export const SD_INTERNAL_CENSUS = '/internal/sd/census';
export const SD_INTERNAL_FOUND = '/internal/sd/found';
export const SD_INTERNAL_LIVE = '/internal/sd/live';
export const SD_INTERNAL_FELL = '/internal/sd/fell';
export const SD_INTERNAL_IN = '/internal/sd/in';
export const SD_TELL_RETRY_MS = 5000;
export const SD_KEY = 'sdev';
export const SD_FOUND_KEY = 'sdfound';
export const SD_REALM_KEY = 'sdrealm';
export const sdDeadKey = (sub) => `sddead:${sub}`;
export const SD_ORRERY_KEY = 'sdorrery';
export const SD_FIGHT_KEY = 'sdfight';
export const SD_SLOT_KEY = 'sdslot';
export const SD_HELD_KEY = 'sdheld';
export function validSdFellTell(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const b = /** @type {any} */ (v);
  if (!intIn(b.s, 1, SD_SLOT_MAX) || !gateMs(b.at) || typeof b.top !== 'string' || !intIn(b.n, 0, SD_FIGHTERS_MAX)) return null;
  const rc = [];
  for (const e of Array.isArray(b.rc) ? b.rc.slice(0, SD_FIGHTERS_MAX) : []) {
    if (Array.isArray(e) && typeof e[0] === 'string' && ID_RE.test(e[0]) && typeof e[1] === 'string' && e[1].length <= SD_RECEIPT_WIRE_MAX && SD_RECEIPT_RE.test(e[1])) rc.push([e[0], e[1]]);
  }
  const here = Array.isArray(b.here) ? b.here.filter((x) => typeof x === 'string' && ID_RE.test(x)).slice(0, SD_FIGHTERS_MAX) : [];
  return { s: b.s, at: b.at, top: sanitizeName(b.top), n: b.n, rc, here };
}
export function validSdInTell(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const b = /** @type {any} */ (v);
  return intIn(b.s, 1, SD_SLOT_MAX) ? { s: b.s } : null;
}
export const SD_RC_PREFIX = 'sdrc:';
export const sdReceiptKey = (sub) => `${SD_RC_PREFIX}${sub}`;
export const SD_HERE_HOLD_MS = 2 * 60 * 1000;
export function validSdFoundTell(b) {
  if (!b || typeof b !== 'object' || !intIn(b.s, 1, SD_SLOT_MAX) || !intIn(b.px, 0, 999) || !intIn(b.py, 0, 499)) return null;
  if (!Number.isFinite(b.x) || !Number.isFinite(b.z) || typeof b.fb !== 'string') return null;
  return { s: b.s, px: b.px, py: b.py, x: b.x, z: b.z, fb: sanitizeName(b.fb) };
}

export const EG_KINDS = Object.freeze(['open', 'in', 'down', 'home', 'hit', 'pick', 'surplus', 'vote', 'cant', 'buy', 'lping', 'ping', 'bequest', 'forsake', 'pz', 'fell', 'use', 'vt', 'clk', 'spec', 'void', 'claimed', 'heal', 'tonic', 'mast', 'wkpaid', 'yield', 'rz']);
export const EG_FIGHT_KINDS = Object.freeze(['efs', 'ead', 'emv', 'ehp', 'edie', 'efl', 'eb', 'ecut', 'etx', 'emk', 'eph', 'efell', 'eob', 'ez', 'esay', 'egust', 'edark', 'erail', 'tell', 'untell', 'ebridge']);
export const EG_SB_WIRE_MS = 10_000;
export const EG_GAP_WIRE_MAX = 999;
export const EG_RUN_KINDS = Object.freeze(['offer', 'ask', 'asked', 'tally', 'egot', 'run', 'rise', 'eping', 'pz', 'eheal', 'toll', 'eland', 'efair']);
// Equal to EG_FAIR_WORDS in eliteGates/egFair.js: wire.js imports no law of the Spire's.
export const EG_FAIR_WIRE_WORDS = Object.freeze(['blind', 'speed', 'air', 'void']);
// Equals EG_TOLL_QUARTERS in eliteGates/egLaw.js: wire.js imports no law of the Spire's.
export const EG_TOLL_WIRE_MAX = 4;
export const EG_OUT_KINDS = Object.freeze(['call', 'st', 'sg', 'co', 'fall', 'down', 'rd', 'rcpt', 'end', 'no', 'bd', 'clk', 'spec', ...EG_FIGHT_KINDS, ...EG_RUN_KINDS]);
export const EG_STAGES = Object.freeze(['wait', 'arrive', 'trial', 'closing', 'rest', 'end']);
export const EG_END_WORDS = Object.freeze(['tear', 'wipe', 'gone', 'last', 'empty', 'rehearsal', 'void', 'home', 'seal']);
export const EG_NO_WORDS = Object.freeze(['the breach is closed', 'the breach answers only to its company', 'the order is spent', 'you have fallen', 'you went home', 'the order is not yours', 'the road is shut', 'the breach took the key', 'the void is too old']);
export const EG_SAY_KEYS = Object.freeze(['wake', 'fury', 'covenant', 'covenantrest', 'stunned', 'scent', 'scorched', 'phase', 'images', 'examination', 'cage', 'passed', 'failed', 'challenge', 'challengewon',
  'challengeend', 'conquest', 'muster', 'tithe', 'bare', 'twinfell', 'twinraised', 'crossing', 'chaining', 'grounded', 'anchors', 'vanish', 'tether', 'tetherbroken', 'eclipse', 'mirrors', 'relit', 'landed',
  'broken', 'stirs', 'raised', 'raisebroken', 'door', 'recalled', 'home', 'goldrun', 'mimic', 'memento', 'relicbroken', 'silenced', 'orrerytrue', 'chamberdone', 'freed', 'desertertook', 'sapperfed',
  'reopened', 'cantrip', 'bargain', 'respite', 'ready', 'rezzed',
  'seam', 'engine', 'horn', 'hornwon', 'hornfoul', 'niche', 'hcache', 'lowroad',
  'storm', 'deadeye',
  'gateheld',
  'perches']);
export const EG_GOT_WORDS = Object.freeze(['shard', 'tonic', 'cant', 'lumen', 'rel', 'longstep', 'page']);
export const EG_ZONE_KINDS = Object.freeze(['burn', 'void', 'soul', 'haven']);
export const EG_BRAIN_V = 2;
export const EG_BRAIN_MIN = 2;
export const EG_HZ_MAX = 16;
export const egGate = (bucket, nowMs) => tokenGate(bucket, nowMs, EG_HZ_MAX);
export const EG_HUB_HZ_MAX = SOCIAL_HZ_MAX;
export const EG_HUB_BURST = 8;
export const egHubGate = (bucket, nowMs) => tokenGate(bucket, nowMs, EG_HUB_HZ_MAX, EG_HUB_BURST);
export const EG_HUB_KINDS = Object.freeze(['open', 'void', 'claimed']);
export const EG_RELAY_MIN = 213;
export const relaySupportsEg = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= EG_RELAY_MIN; };
export const EG_LAND_RELAY_MIN = 237;
export const relaySupportsEgLand = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= EG_LAND_RELAY_MIN; };
export const EG_INTERNAL_OPEN = '/internal/eg/open';
export const EG_KEY = 'egbreach';
export const egCallKey = (sub) => `egcall:${sub}`;
const EG_ORDER_RE = /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const EG_ORDER_MAX = 1024;
const EG_RECEIPT_RE = /^e1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
export const EG_CALL_SG_RE = /^[A-Za-z0-9_-]{86}$/;
const EG_RECEIPT_WIRE_MAX = 640;
const EG_B_RE = /^[0-9a-f]{16}$/;
export const EG_HALL_WIRE_MAX = 99_999;
const EG_COUNT_WIRE_MAX = 4 * 3600 * 1000;
const EG_COMPANY_MAX = 8;
const EG_XZ_MAX = 400;
const EG_HP_MAX = 1e8;
const EG_WIRE_BODIES_MAX = 64;
const EG_WIRE_BLOWS_MAX = 40;
const EG_WIRE_LIST_MAX = 32;
const egOrder = (z) => typeof z === 'string' && z.length <= EG_ORDER_MAX && EG_ORDER_RE.test(z);
const egMs = (v) => v === 0 || gateMs(v);
const egXZ = (v) => finite(v) && Math.abs(v) <= EG_XZ_MAX;
const egId = (s) => typeof s === 'string' && ID_RE.test(s);
const egText = (s, max = 64) => (typeof s === 'string' && s.length <= max ? sanitizeName(s) : null);
export function egSite(s) {
  if (!s || typeof s !== 'object' || !intIn(s.px, 0, 999) || !intIn(s.py, 0, 499)) return null;
  if (![s.x, s.y, s.z].every((v) => finite(v) && Math.abs(v) <= 1e7) || !finite(s.yaw) || Math.abs(s.yaw) > 8) return null;
  return { px: s.px, py: s.py, x: s.x, y: s.y, z: s.z, yaw: s.yaw };
}
function egCompany(co, full) {
  if (!Array.isArray(co) || co.length < 1 || co.length > EG_COMPANY_MAX) return null;
  const out = [];
  for (const t of co) {
    if (!Array.isArray(t) || !(full ? t.length === 10 || t.length === 11 : t.length === 3) || typeof t[0] !== 'string' || !ID_RE.test(t[0]) || typeof t[1] !== 'string' || !intIn(t[2], 1, EG_COMPANY_MAX)) return null;
    if (full && !(t.slice(3, 8).every((v) => v === 0 || v === 1) && intIn(t[8], 0, 2) && (t[9] === 0 || t[9] === 1) && (t.length === 10 || t[10] === 0 || t[10] === 1))) return null;
    out.push(full ? [t[0], sanitizeName(t[1]), ...t.slice(2)] : [t[0], sanitizeName(t[1]), t[2]]);
  }
  return new Set(out.map((t) => t[0])).size === out.length ? out : null;
}
function egStage(m) {
  if (!intIn(m.h, 0, EG_HALL_WIRE_MAX) || !EG_STAGES.includes(m.sg) || !egMs(m.sa) || !egMs(m.su)) return null;
  if (!intIn(m.cl, 0, EG_COUNT_WIRE_MAX) || !egMs(m.ca) || !egMs(m.hw) || !egMs(m.dn)) return null;
  return { h: m.h, sg: m.sg, sa: m.sa, su: m.su, cl: m.cl, ca: m.ca, hw: m.hw, dn: m.dn, ...(gateMs(m.tm) ? { tm: m.tm } : {}) };
}
export const EG_SIZE_WIRE_MIN = 500;
export const EG_SIZE_WIRE_MAX = 2000;
// Equals EG_OUTLINE_MAX_MS in eliteGates/egShape.js.
export const EG_OUTLINE_WIRE_MAX = 30_000;
export const EG_YAW_WIRE_MAX = 7;
const egYaw = (v) => finite(v) && Math.abs(v) <= EG_YAW_WIRE_MAX;
function egBody(t) {
  if (!Array.isArray(t) || t.length !== 19 || !intIn(t[0], 1, 1e9) || !intIn(t[1], 0, 2) || !intIn(t[2], 0, 99) || !intIn(t[3], 0, 99)) return null;
  if (!egXZ(t[4]) || !egXZ(t[5]) || !intIn(t[6], 0, EG_HP_MAX) || !intIn(t[7], 1, EG_HP_MAX) || !intIn(t[8], 0, 0xffff) || !egXZ(t[9]) || !egXZ(t[10]) || !finite(t[11]) || t[11] < 0 || t[11] > 30 || !egMs(t[12])) return null;
  if (!egXZ(t[13]) || !egXZ(t[14]) || !intIn(t[15], 0, 99) || !egMs(t[16])) return null;
  if (t[17] !== 0 && !intIn(t[17], EG_SIZE_WIRE_MIN, EG_SIZE_WIRE_MAX)) return null;
  if (!egYaw(t[18])) return null;
  return [...t];
}
const egBodies = (a, max = EG_WIRE_BODIES_MAX) => { if (!Array.isArray(a) || a.length > max) return null; const out = a.map(egBody); return out.every(Boolean) ? out : null; };
const egRadii = (r, n) => (r === undefined ? undefined : Array.isArray(r) && r.length === n && r.every((v) => finite(v) && v >= 0 && v <= EG_XZ_MAX) ? [...r] : null);
function egBlowW(m) {
  if (!m || !intIn(m.i, 1, 1e9) || !intIn(m.o, 0, 1e9) || !Array.isArray(m.s) || m.s.length < 1 || m.s.length > 10 || !m.s.every((s) => egStampOk(s, EG_XZ_MAX))) return null;
  if (!gateMs(m.at) || !intIn(m.wu, 0, 30_000) || !finite(m.p) || m.p < 0 || m.p > 10 || !finite(m.b) || m.b < 0 || m.b > 999) return null;
  if (m.el != null && !['fire', 'frost', 'shock', 'poison', 'magic'].includes(m.el)) return null;
  if (!(m.ch === 0 || m.ch === 1) || !finite(m.pu) || m.pu < 0 || m.pu > 20 || !intIn(m.sp, 0, 60_000)) return null;
  if (m.on != null && !(Array.isArray(m.on) && m.on.length >= 1 && m.on.length <= 8 && m.on.every(egId))) return null;
  if (m.ol != null && !intIn(m.ol, 1, EG_OUTLINE_WIRE_MAX)) return null;
  if (m.y != null && !egXZ(m.y)) return null;
  return { i: m.i, o: m.o, s: m.s.map((s) => [...s]), at: m.at, wu: m.wu, p: m.p, b: m.b, el: m.el ?? null, nm: egText(m.nm ?? '', 48) ?? '', ch: m.ch, pu: m.pu, sp: m.sp, ...(m.on != null ? { on: [...m.on] } : {}), ...(m.ol != null ? { ol: m.ol } : {}), ...(m.y != null ? { y: m.y } : {}) };
}
function egZone(m) {
  if (!m || !intIn(m.i, 1, 1e9) || !EG_ZONE_KINDS.includes(m.kind) || !egStampOk(m.s, EG_XZ_MAX) || !egMs(m.from) || !egMs(m.until)) return null;
  if (!finite(m.p) || m.p < 0 || m.p > 1 || !finite(m.b) || m.b < 0 || m.b > 99 || (m.el != null && !['fire', 'frost', 'shock', 'poison', 'magic'].includes(m.el))) return null;
  if (m.y != null && !egXZ(m.y)) return null;
  return { i: m.i, kind: m.kind, s: [...m.s], from: m.from, until: m.until, p: m.p, b: m.b, el: m.el ?? null, ...(m.y != null ? { y: m.y } : {}) };
}
const egTether = (t) => Array.isArray(t) && t.length === 4 && (intIn(t[0], 1, 1e9) || egId(t[0])) && (intIn(t[1], 1, 1e9) || egId(t[1])) && intIn(t[2], 0, 9) && intIn(t[3], 0, 99_999) ? [...t] : null;
const egMarkW = (t) => Array.isArray(t) && t.length === 4 && egId(t[0]) && intIn(t[1], 0, 15) && egMs(t[2]) && intIn(t[3], 0, 9) ? [...t] : null;
const egList = (a, fn, max = EG_WIRE_LIST_MAX) => { if (!Array.isArray(a) || a.length > max) return null; const out = a.map(fn); return out.every(Boolean) ? out : null; };
function egProgress(pg) {
  if (!pg || typeof pg !== 'object' || Array.isArray(pg)) return {};
  const out = {};
  for (const [k, v] of Object.entries(pg).slice(0, 16)) {
    if (!/^[a-z]{1,12}$/.test(k)) continue;
    if (typeof v === 'string' && v.length <= 16) out[k] = v;
    else if (finite(v) && Math.abs(v) <= 1e9) out[k] = v;
    else if (v === null) out[k] = null;
    else if (Array.isArray(v) && v.length <= 12 && v.every((x) => finite(x) && Math.abs(x) <= 1e9 || (Array.isArray(x) && x.length <= 3 && x.every(finite)))) out[k] = v.map((x) => (Array.isArray(x) ? [...x] : x));
  }
  return out;
}
export const EG_RUN_REL_MAX = 64;
function egRunW(t) {
  if (!Array.isArray(t) || (t.length !== 8 && t.length !== 9) || !egId(t[0]) || !intIn(t[1], 0, 999) || !intIn(t[2], 0, 99_999) || !intIn(t[3], 0, 999) || !intIn(t[4], 0, 9)) return null;
  if (!Array.isArray(t[5]) || t[5].length > 3 || !t[5].every((c) => intIn(c, 0, 9))) return null;
  if (!Array.isArray(t[6]) || t[6].length > 32 || !t[6].every((p) => Array.isArray(p) && p.length === 2 && intIn(p[0], 0, 99) && intIn(p[1], 1, 3))) return null;
  if (!intIn(t[7], -1, 199)) return null;
  if (t.length === 9 && (!Array.isArray(t[8]) || t[8].length > EG_RUN_REL_MAX || !t[8].every((w) => intIn(w, 1, 19_999)))) return null;
  return [t[0], t[1], t[2], t[3], t[4], [...t[5]], t[6].map((p) => [...p]), t[7], ...(t.length === 9 ? [[...t[8]]] : [])];
}
const egDecreesW = (a) => egList(a, (p) => (Array.isArray(p) && p.length === 2 && intIn(p[0], 0, 31) && intIn(p[1], 1, 2) ? [...p] : null), 9);
const EG_TALLY_WIRE_MAX = 1e9;
const egTallyN = (v) => intIn(v, 0, EG_TALLY_WIRE_MAX);
const egChartW = (a) => {
  const rows = egList(a, (t) => (Array.isArray(t) && t.length === 8 && egId(t[0]) && intIn(t[1], 1, GATE_LV_WIRE_MAX) && egTallyN(t[2]) && egTallyN(t[3]) && t[3] <= t[2]
    && intIn(t[4], 0, EG_TALLY_WIRE_MAX) && egTallyN(t[5]) && t[5] <= t[2] && intIn(t[6], 0, 99) && egTallyN(t[7]) ? [...t] : null), EG_COMPANY_MAX);
  return rows && rows.every((r, i) => i === 0 || r[2] <= rows[i - 1][2]) && new Set(rows.map((r) => r[0])).size === rows.length ? rows : null;
};
const egTalliesW = (a) => {
  const rows = egList(a, (t) => (Array.isArray(t) && t.length === 3 && egId(t[0]) && egTallyN(t[1]) && egTallyN(t[2]) ? [...t] : null), EG_COMPANY_MAX);
  return rows && new Set(rows.map((r) => r[0])).size === rows.length ? rows : null;
};

export function validEgIn(m) {
  if (!m || typeof m !== 'object' || !EG_KINDS.includes(m.k)) return null;
  switch (m.k) {
    case 'open': { const site = egSite(m.site); return egOrder(m.z) && site ? { k: 'open', z: m.z, site } : null; }
    case 'in': return egOrder(m.z) && intIn(m.lv, 1, GATE_LV_WIRE_MAX) ? { k: 'in', z: m.z, lv: m.lv, ...(intIn(m.bv, 0, 999) ? { bv: m.bv } : {}) } : null;
    case 'down': return intIn(m.h, 1, EG_HALL_WIRE_MAX) ? { k: 'down', h: m.h } : null;
    case 'home': return { k: 'home' };
    case 'forsake': return { k: 'forsake' };
    case 'fell': return { k: 'fell' };
    case 'yield': return { k: 'yield' };
    case 'rz': return egId(m.to) ? { k: 'rz', to: m.to } : null;
    case 'tonic': return { k: 'tonic' };
    case 'hit': return intIn(m.i, 1, 1e9) && intIn(m.q, 0, 0x7fffffff) && finite(m.d) && m.d >= 1 && m.d <= 1e6 && intIn(m.r, 0, 2) ? { k: 'hit', i: m.i, q: m.q, d: m.d, r: m.r } : null;
    case 'pick': return intIn(m.v, 0, 199) ? { k: 'pick', v: m.v } : null;
    case 'surplus': return m.use === 0 || m.use === 1 ? { k: 'surplus', use: m.use } : null;
    case 'vote': return typeof m.q === 'string' && /^[a-z:]{1,24}$/.test(m.q) && intIn(m.y, 0, 9) ? { k: 'vote', q: m.q, y: m.y } : null;
    case 'cant': return intIn(m.i, 0, 2) ? { k: 'cant', i: m.i } : null;
    case 'buy': return intIn(m.i, 0, 2) ? { k: 'buy', i: m.i } : null;
    case 'lping': case 'ping': return egXZ(m.x) && egXZ(m.z) && intIn(m.w, 0, 2) ? { k: m.k, x: m.x, z: m.z, w: m.w } : null;
    case 'bequest': return intIn(m.v, 0, 99) ? { k: 'bequest', v: m.v } : null;
    case 'pz': return intIn(m.i, 0, 5) && (m.a === 1 || m.a === -1) ? { k: 'pz', i: m.i, a: m.a } : null;
    case 'use': return intIn(m.i, 0, 7) ? { k: 'use', i: m.i } : null;
    case 'vt': return intIn(m.v, 0, BODY_WORD_MAX) ? { k: 'vt', v: m.v } : null;
    case 'clk': return intIn(m.c, 0, 0x7fffffff) ? { k: 'clk', c: m.c, ...(intIn(m.h, 0, 5000) ? { h: m.h } : {}) } : null;
    case 'spec': return intIn(m.h, 1, EG_HALL_WIRE_MAX) ? { k: 'spec', h: m.h } : null;
    case 'void': return egOrder(m.z) ? { k: 'void', z: m.z } : null;
    case 'claimed': return typeof m.b === 'string' && EG_B_RE.test(m.b) && ['w', 'x', 'v'].includes(m.q) && intIn(m.w ?? 0, 0, 19_999) ? { k: 'claimed', b: m.b, q: m.q, w: m.w ?? 0 } : null;
    case 'heal': { const g = validGateIn({ k: 'heal', h: m.h }); return g ? { k: 'heal', h: g.h } : null; }
    case 'mast': return { k: 'mast' };
    case 'wkpaid': return intIn(m.w, 1, 19_999) ? { k: 'wkpaid', w: m.w } : null;
    default: return null;
  }
}
export const EG_SPEC_WIRE_MAX = 32_768;
const egSpecW = (sp, h) => {
  if (!sp || typeof sp !== 'object' || Array.isArray(sp) || sp.h !== h || !intIn(sp.seed, 0, 0xffffffff) || !intIn(sp.geo ?? 0, 0, 8)) return null;
  let text = '';
  try { text = JSON.stringify(sp); } catch { return null; }
  return text.length <= EG_SPEC_WIRE_MAX ? JSON.parse(text) : null;
};

export function validEgOut(m) {
  if (!m || typeof m !== 'object' || !EG_OUT_KINDS.includes(m.k)) return null;
  switch (m.k) {
    case 'call': {
      const co = egCompany(m.co, false), site = egSite(m.site);
      if (typeof m.b !== 'string' || !EG_B_RE.test(m.b) || typeof m.o !== 'string' || typeof m.os !== 'string' || !ID_RE.test(m.os)) return null;
      if (!intIn(m.seed, 0, 0xffffffff) || !gateMs(m.op) || !(m.rh === 0 || m.rh === 1) || !co || !site) return null;
      const ew = intIn(m.ew, 0, 999) ? m.ew : 0, sg = typeof m.sg === 'string' && EG_CALL_SG_RE.test(m.sg) ? m.sg : '';
      const wg = Array.isArray(m.wg) && m.wg.length <= 3 && m.wg.every((x) => intIn(x, 0, 31)) ? [...m.wg] : [];
      return { k: 'call', b: m.b, o: sanitizeName(m.o), os: m.os, seed: m.seed, op: m.op, rh: m.rh, co, site, ew, wg, sg };
    }
    case 'st': {
      const st = egStage(m), co = egCompany(m.co, true);
      if (!st || !co || typeof m.b !== 'string' || !EG_B_RE.test(m.b) || !intIn(m.seed, 0, 0xffffffff) || !intIn(m.egv, 1, 999) || !gateMs(m.op) || !egMs(m.wk)) return null;
      if (!intIn(m.rd, 0, EG_HALL_WIRE_MAX) || !(m.rh === 0 || m.rh === 1) || !intIn(m.dg, 0, 0xffffffff) || (m.end != null && !EG_END_WORDS.includes(m.end))) return null;
      const dc = egDecreesW(m.dc ?? []), ms = egList(m.ms ?? [], egRunW, EG_COMPANY_MAX);
      const nx = egDecreesW(m.nx ?? []);
      const mm = egList(m.mm ?? [], (q) => (Array.isArray(q) && q.length === 5 && egId(q[0]) && intIn(q[1], 1, EG_HALL_WIRE_MAX) && egXZ(q[2]) && egXZ(q[3]) && (q[4] === '' || egId(q[4])) ? [...q] : null), 8);
      const as = egList(m.as ?? [], (a) => (Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && /^[a-z:]{1,24}$/.test(a[0]) && Array.isArray(a[1]) && a[1].length <= 4 && a[1].every((x) => intIn(x, 0, 99)) && gateMs(a[2]) ? [a[0], [...a[1]], a[2]] : null), 8);
      const ds = egTalliesW(m.ds ?? []);
      if (!dc || !nx || !ms || !mm || !as || !ds || !intIn(m.geo ?? 0, 0, 8) || !intIn(m.rp ?? 0, 0, 1e8) || !intIn(m.sp ?? 0, 0, 9)) return null;
      const words = (a) => (Array.isArray(a) && a.length <= 8 && a.every((x) => typeof x === 'string' && /^[a-z]{0,16}$/.test(x)) ? [...a] : null);
      const sr = words(m.sr ?? []);
      if (!sr || (m.pr != null && !/^[a-z]{0,16}$/.test(m.pr)) || (m.td != null && !/^[a-z]{0,16}$/.test(m.td)) || (m.ca2 != null && !/^[a-z]{0,8}$/.test(m.ca2))) return null;
      const wg = Array.isArray(m.wg) && m.wg.length <= 3 && m.wg.every((x) => intIn(x, 0, 31)) ? [...m.wg] : [];
      return { k: 'st', b: m.b, seed: m.seed, egv: m.egv, op: m.op, wk: m.wk, ...st, co, rd: m.rd, rh: m.rh, dg: m.dg, end: m.end ?? null,
        dc, nx, pr: m.pr ?? '', wg, td: m.td ?? '', sr, geo: m.geo ?? 0, ms, ca2: m.ca2 ?? '', mm, rp: m.rp ?? 0, sp: m.sp ?? 0, as, ds,
        site: egSite(m.site) };
    }
    case 'sg': { const st = egStage(m); return st ? { k: 'sg', ...st } : null; }
    case 'co': { const co = egCompany(m.co, true); return co ? { k: 'co', co } : null; }
    case 'fall': return egId(m.s) && typeof m.n === 'string' && gateMs(m.at) ? { k: 'fall', s: m.s, n: sanitizeName(m.n), at: m.at, fin: m.fin === 1 ? 1 : 0 } : null;
    case 'down': return egId(m.s) && typeof m.n === 'string' && gateMs(m.until) ? { k: 'down', s: m.s, n: sanitizeName(m.n), until: m.until } : null;
    case 'rd': {
      const dm = m.dm === undefined ? null : egChartW(m.dm);
      return intIn(m.w, 1, EG_HALL_WIRE_MAX) && intIn(m.h, 1, EG_HALL_WIRE_MAX) && gateMs(m.at) && intIn(m.cl, 0, EG_COUNT_WIRE_MAX) && intIn(m.g ?? 0, -EG_COUNT_WIRE_MAX, EG_COUNT_WIRE_MAX)
        ? { k: 'rd', w: m.w, h: m.h, at: m.at, cl: m.cl, g: m.g ?? 0, v: m.v === 1 ? 1 : 0, cov: m.cov === 1 ? 1 : 0, ...(dm?.length ? { dm } : {}) } : null;
    }
    case 'rcpt': return typeof m.r === 'string' && m.r.length <= EG_RECEIPT_WIRE_MAX && EG_RECEIPT_RE.test(m.r) ? { k: 'rcpt', r: m.r } : null;
    case 'end': {
      const ds = egTalliesW(m.ds ?? []) ?? [], dm = m.dm === undefined ? null : egChartW(m.dm);
      return EG_END_WORDS.includes(m.why) && gateMs(m.at) ? { k: 'end', why: m.why, at: m.at, ds, ...(dm?.length ? { dm } : {}) } : null;
    }
    case 'no': return EG_NO_WORDS.includes(m.m) ? { k: 'no', m: m.m } : null;
    case 'bd': return { k: 'bd' };
    case 'clk': return intIn(m.c, 0, 0x7fffffff) && gateMs(m.now) ? { k: 'clk', c: m.c, now: m.now } : null;
    case 'spec': { const sp = intIn(m.egv, 1, 999) && intIn(m.h, 1, EG_HALL_WIRE_MAX) ? egSpecW(m.sp, m.h) : null; return sp ? { k: 'spec', egv: m.egv, h: m.h, sp } : null; }
    case 'efs': {
      const b = egBodies(m.b), bl = egList(m.bl ?? [], egBlowW, EG_WIRE_BLOWS_MAX), tx = egList(m.tx ?? [], egTether), mk = egList(m.mk ?? [], egMarkW), zs = egList(m.zs ?? [], egZone);
      const r = b ? egRadii(m.r, b.length) : null;
      return b && r !== null && bl && tx && mk && zs && intIn(m.h, 1, EG_HALL_WIRE_MAX) && egMs(m.wk) ? { k: 'efs', h: m.h, wk: m.wk, b, ...(r ? { r } : {}), bl, tx, mk, pg: egProgress(m.pg), zs } : null;
    }
    case 'ead': { const a = egBodies(m.a, 24), r = a ? egRadii(m.r, a.length) : null; return a && r !== null && gateMs(m.at) ? { k: 'ead', a, ...(r ? { r } : {}), at: m.at } : null; }
    case 'emv': { const mv = egList(m.m, (t) => (Array.isArray(t) && t.length === 10 && intIn(t[0], 1, 1e9) && egXZ(t[1]) && egXZ(t[2]) && egXZ(t[3]) && egXZ(t[4]) && finite(t[5]) && t[5] >= 0 && t[5] <= 30 && gateMs(t[6]) && egXZ(t[7]) && egXZ(t[8]) && egYaw(t[9]) ? [...t] : null), EG_WIRE_BODIES_MAX); return mv ? { k: 'emv', m: mv } : null; }
    case 'ehp': { const h = egList(m.h, (t) => (Array.isArray(t) && t.length === 2 && intIn(t[0], 1, 1e9) && intIn(t[1], 0, EG_HP_MAX) ? [...t] : null), EG_WIRE_BODIES_MAX); return h ? { k: 'ehp', h } : null; }
    case 'edie': return Array.isArray(m.is) && m.is.length >= 1 && m.is.length <= EG_WIRE_BODIES_MAX && m.is.every((i) => intIn(i, 1, 1e9)) && intIn(m.w, 0, 2) && gateMs(m.at) ? { k: 'edie', is: [...m.is], w: m.w, n: egText(m.n ?? '', 48) ?? '', at: m.at } : null;
    case 'efl': return intIn(m.i, 1, 1e9) && intIn(m.fl, 0, 0xffff) ? { k: 'efl', i: m.i, fl: m.fl } : null;
    case 'eb': { const b = egBlowW(m); return b ? { k: 'eb', ...b } : null; }
    case 'ecut': return intIn(m.i, 1, 1e9) ? { k: 'ecut', i: m.i, ...(Number.isSafeInteger(m.at) && m.at >= 0 ? { at: m.at } : {}) } : null;
    case 'tell': { const b = egBlowW(m); return b && intIn(m.sh, 1, 400) ? { k: 'tell', ...b, sh: m.sh } : null; }
    case 'untell': return intIn(m.i, 1, 1e9) ? { k: 'untell', i: m.i } : null;
    case 'etx': { const t = egList(m.t, egTether); return t ? { k: 'etx', t } : null; }
    case 'emk': { const mk = egList(m.m, egMarkW); return mk ? { k: 'emk', m: mk } : null; }
    case 'eph': return intIn(m.i, 1, 1e9) && intIn(m.ph, 1, 3) ? { k: 'eph', i: m.i, ph: m.ph } : null;
    case 'efell': return intIn(m.i, 1, 1e9) && gateMs(m.at) ? { k: 'efell', i: m.i, at: m.at, n: egText(m.n ?? '', 48) ?? '' } : null;
    case 'eob': return intIn(m.i, 1, 1e9) && intIn(m.st, 0, 99) && gateMs(m.at) ? { k: 'eob', i: m.i, st: m.st, at: m.at } : null;
    case 'ez': { const z = egZone(m); return z ? { k: 'ez', ...z } : null; }
    case 'esay': {
      if (!EG_SAY_KEYS.includes(m.w)) return null;
      const s = Array.isArray(m.s) && m.s.length <= 8 && m.s.every(egId) ? [...m.s] : undefined;
      return { k: 'esay', w: m.w, n: egText(m.n ?? '', 48) ?? '', t: egText(m.t ?? '', 48) ?? '', ...(s ? { s } : {}) };
    }
    case 'egust': return gateMs(m.at) && finite(m.dx) && Math.abs(m.dx) <= 1 && finite(m.dz) && Math.abs(m.dz) <= 1 && finite(m.v) && m.v >= 0 && m.v <= 10 && intIn(m.ms, 0, 5000) ? { k: 'egust', at: m.at, dx: m.dx, dz: m.dz, v: m.v, ms: m.ms } : null;
    case 'edark': case 'erail': return gateMs(m.until) ? { k: m.k, until: m.until } : null;
    case 'ebridge': return intIn(m.h, 1, EG_HALL_WIRE_MAX) && intIn(m.g, 0, EG_GAP_WIRE_MAX) && gateMs(m.at) && gateMs(m.until) && m.until > m.at && m.until - m.at <= EG_SB_WIRE_MS && egId(m.s)
      ? { k: 'ebridge', h: m.h, g: m.g, at: m.at, until: m.until, s: m.s, n: egText(m.n ?? '', 48) ?? '' } : null;
    case 'offer': return Array.isArray(m.v) && m.v.length <= 6 && m.v.every((c) => intIn(c, 0, 199)) && intIn(m.n ?? 0, 0, 9) ? { k: 'offer', v: [...m.v], n: m.n ?? 0 } : null;
    case 'ask': return typeof m.q === 'string' && /^[a-z:]{1,24}$/.test(m.q) && Array.isArray(m.o) && m.o.length <= 4 && m.o.every((x) => intIn(x, 0, 99)) && gateMs(m.until) ? { k: 'ask', q: m.q, o: [...m.o], until: m.until } : null;
    case 'asked': return typeof m.q === 'string' && /^[a-z:]{1,24}$/.test(m.q) && intIn(m.r, -1, 9) ? { k: 'asked', q: m.q, r: m.r } : null;
    case 'tally': return typeof m.q === 'string' && /^[a-z:]{1,24}$/.test(m.q) && Array.isArray(m.v) && m.v.length <= 8 && m.v.every((x) => intIn(x, 0, 9)) ? { k: 'tally', q: m.q, v: [...m.v] } : null;
    case 'egot': return EG_GOT_WORDS.includes(m.w) ? (m.w === 'page' ? (intIn(m.p, 0, 29) ? { k: 'egot', w: 'page', p: m.p } : null) : { k: 'egot', w: m.w }) : null;
    case 'run': { const r = egRunW(m.r); return r ? { k: 'run', r } : null; }
    case 'rise': return egId(m.s) && finite(m.p) && m.p > 0 && m.p <= 1 && egXZ(m.x) && egXZ(m.z) && intIn(m.h, 1, EG_HALL_WIRE_MAX) ? { k: 'rise', s: m.s, p: m.p, x: m.x, z: m.z, h: m.h, ...(typeof m.by === 'string' && m.by ? { by: egText(m.by, 48) ?? '' } : {}) } : null;
    case 'eping': return egId(m.s) && egXZ(m.x) && egXZ(m.z) && intIn(m.w, 0, 2) ? { k: 'eping', s: m.s, x: m.x, z: m.z, w: m.w, wit: m.wit === 1 ? 1 : 0 } : null;
    case 'pz': return Array.isArray(m.st) && m.st.length === 6 && m.st.every((h) => intIn(h, 0, 11)) && intIn(m.f, 0, 99) && intIn(m.lit, 0, 6) ? { k: 'pz', st: [...m.st], f: m.f, lit: m.lit, ok: m.ok === 1 ? 1 : 0, x: m.x === 1 ? 1 : 0, by: egText(m.by ?? '', 48) ?? '' } : null;
    case 'eheal': return finite(m.p) && m.p >= -1 && m.p <= 1 ? { k: 'eheal', p: m.p, why: typeof m.why === 'string' && /^[a-z]{0,12}$/.test(m.why) ? m.why : '' } : null;
    case 'toll': return intIn(m.q, 1, EG_TOLL_WIRE_MAX) && intIn(m.h, 1, EG_HALL_WIRE_MAX) ? { k: 'toll', q: m.q, h: m.h } : null;
    case 'eland': return intIn(m.i, 1, 1e9) && intIn(m.d, 0, EG_HP_MAX) ? { k: 'eland', i: m.i, d: m.d } : null;
    case 'efair': return EG_FAIR_WIRE_WORDS.includes(m.w) ? { k: 'efair', w: m.w } : null;
    default: return null;
  }
}
export function validEgOpenTell(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const b = /** @type {any} */ (v), co = egCompany(b.co, false), site = egSite(b.site);
  if (typeof b.b !== 'string' || !EG_B_RE.test(b.b) || typeof b.ez !== 'string' || !/^[a-z0-9]{16,32}$/.test(b.ez)) return null;
  if (typeof b.s !== 'string' || !ID_RE.test(b.s) || typeof b.o !== 'string' || !intIn(b.ew, 0, 999) || !(b.rh === 0 || b.rh === 1)) return null;
  if (!intIn(b.seed, 0, 0xffffffff) || !gateMs(b.op) || !co || !site || !co.some((t) => t[0] === b.s)) return null;
  const wg = Array.isArray(b.wg) && b.wg.length <= 3 && b.wg.every((x) => intIn(x, 0, 31)) ? [...b.wg] : [];
  return { b: b.b, ez: b.ez, s: b.s, o: sanitizeName(b.o), ew: b.ew, rh: b.rh, seed: b.seed, op: b.op, co, site, wg };
}

export const KT_RELAY_MIN = 255;
export const relaySupportsKetch = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= KT_RELAY_MIN; };
export const KT_IN_KINDS = Object.freeze(['in', 'hit', 'pick', 'bank', 'drop', 'hurt', 'vt', 'spent', 'rz']);
export const KT_OUT_KINDS = Object.freeze(['st', 'nb', 'mv', 'bl', 'hp', 'dn', 'sg', 'cl', 'wave', 'wk', 'drop', 'pick', 'bank', 'wf', 'ws', 'whp', 'ph', 'ward', 'rs', 'fk', 'fkh', 'fkb', 'stun', 'sec', 'lost', 'wl', 'fell', 'rcpt', 'no', 'bd', 'rez']);
export const KT_BRAIN_V = 1;
export const KT_BRAIN_MIN = 1;
export const KT_HZ = 16;
export const ketchGate = (bucket, nowMs) => tokenGate(bucket, nowMs, KT_HZ);
export const ketchRelayGate = (bucket, nowMs) => tokenGate(bucket, nowMs, KT_HZ, KT_HZ + 4);
export const KT_XZ_MAX = 400;
export const KT_BODY_ID_MAX = 99_999;
export const KT_CELL_SPOT_MAX = 13;
export const KT_CREW_WIRE_MAX = 8;
export const KT_KIND_MAX = 4;
export const KT_HP_MAX = 99_999_999;
// Equals KT_RECEIPT_MAX in ketch/ketchReceipt.js.
export const KT_RECEIPT_WIRE_MAX = 560;
const KT_RECEIPT_RE = /^y1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
export const KT_NO_WORDS = Object.freeze(['gone', 'over', 'older']);
export function validKetchIn(m) {
  if (!m || typeof m !== 'object' || !KT_IN_KINDS.includes(m.k)) return null;
  if (m.k === 'vt') return intIn(m.v, 0, BODY_WORD_MAX) ? { k: 'vt', v: m.v } : null;
  if (m.k === 'in') return intIn(m.lv, 1, GATE_LV_WIRE_MAX) ? { k: 'in', lv: m.lv, ...(intIn(m.bv, 0, 999) ? { bv: m.bv } : {}) } : null;
  if (m.k === 'drop' || m.k === 'hurt') return { k: m.k };
  if (m.k === 'pick') return intIn(m.c, 0, KT_CELL_SPOT_MAX) ? { k: 'pick', c: m.c } : intIn(m.l, 1, 1e9) ? { k: 'pick', l: m.l } : null;
  if (m.k === 'bank') return intIn(m.s, 0, KT_CELL_SPOT_MAX) ? { k: 'bank', s: m.s } : null;
  if (m.k === 'spent') return intIn(m.n, 0, KT_VOYAGE_N_MAX) ? { k: 'spent', n: m.n } : null;
  if (m.k === 'rz') return typeof m.to === 'string' && ID_RE.test(m.to) ? { k: 'rz', to: m.to } : null;
  if (!intIn(m.o, 1, KT_BODY_ID_MAX) || !intIn(m.q, 0, GATE_SEQ_MAX) || !finite(m.d) || m.d <= 0 || m.d > GATE_DMG_WIRE_MAX || (m.r !== 0 && m.r !== 1 && m.r !== 2)) return null;
  return { k: 'hit', o: m.o, q: m.q, d: m.d, r: m.r };
}
const ktXZ = (v) => finite(v) && Math.abs(v) <= KT_XZ_MAX;
const ktMs = (v) => Number.isSafeInteger(v) && v >= 0;
const ktMv = (m) => (m && typeof m === 'object' && intIn(m.o, 1, KT_BODY_ID_MAX) && [m.x, m.z, m.tx, m.tz].every(ktXZ) && finite(m.v) && m.v >= 0 && m.v <= 20 && ktMs(m.at)
  ? { k: 'mv', o: m.o, x: m.x, z: m.z, tx: m.tx, tz: m.tz, v: m.v, at: m.at } : null);
const ktBlow = (m) => { const b = egBlowW(m); if (!b) return null; if (m.a != null && !intIn(m.a, 0, 15)) return null; return { ...b, ...(m.a != null ? { a: m.a } : {}), ...(m.jp === 1 ? { jp: 1 } : {}) }; };
const ktBody = (b) => (Array.isArray(b) && b.length >= 8 && intIn(b[0], 1, KT_BODY_ID_MAX) && intIn(b[1], 0, KT_KIND_MAX) && ktXZ(b[2]) && ktXZ(b[3]) && ktXZ(b[4]) && finite(b[5]) && Math.abs(b[5]) <= 8 && intIn(b[6], 0, KT_HP_MAX) && intIn(b[7], 0, KT_HP_MAX)
  ? [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8] === 0 ? 0 : 1, ktMs(b[9]) ? b[9] : 0] : null);
const ktCells = (m) => {
  const spots = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => v === 1 || ktMs(v));
  if (!m || typeof m !== 'object' || !spots(m.cr, 6) || !spots(m.br, 2) || !Array.isArray(m.lo) || m.lo.length > 32 || !Array.isArray(m.ca) || m.ca.length > KT_CREW_WIRE_MAX) return null;
  if (!m.lo.every((l) => Array.isArray(l) && l.length === 5 && intIn(l[0], 1, 1e9) && ktXZ(l[1]) && ktXZ(l[2]) && ktXZ(l[3]) && ktMs(l[4]))) return null;
  if (!m.ca.every((c) => Array.isArray(c) && typeof c[0] === 'string' && ID_RE.test(c[0]) && intIn(c[1], 1, 1e9))) return null;
  if (!intIn(m.bk, 0, 7) || !intIn(m.nd, 0, 7) || !Array.isArray(m.sk) || m.sk.length !== 7 || !m.sk.every((v) => v === 0 || v === 1)) return null;
  return { k: 'cl', cr: [...m.cr], br: [...m.br], lo: m.lo.map((l) => [...l]), ca: m.ca.map((c) => [c[0], c[1]]), bk: m.bk, nd: m.nd, sk: [...m.sk] };
};
const ktWardenState = (m) => {
  if (!m || typeof m !== 'object' || !intIn(m.fi, 1, 1e9) || !intIn(m.ph, 1, 3) || !intIn(m.h, 0, KT_HP_MAX) || !intIn(m.m, 0, KT_HP_MAX) || !ktMs(m.op)) return null;
  const W = m.wd;
  if (!W || !ktXZ(W.x) || !ktXZ(W.z) || !finite(W.yw)) return null;
  const mv = W.mv ? ktMv({ ...W.mv, o: 1 }) : null;
  const bl = Array.isArray(m.bl) && m.bl.length <= 32 ? m.bl.map(ktBlow) : null;
  if (!bl || !bl.every(Boolean) || !Array.isArray(m.rs) || m.rs.length !== 4 || !m.rs.every((v) => v === 0 || v === 1)) return null;
  const fk = m.fk == null ? null : (intIn(m.fk.i, 1, 1e9) && ktMs(m.fk.at) && intIn(m.fk.m, 0, KT_HP_MAX) && Array.isArray(m.fk.c) && m.fk.c.length <= 7 && m.fk.c.every((q) => Array.isArray(q) && ktXZ(q[0]) && ktXZ(q[1]) && intIn(q[2], 0, KT_HP_MAX)) ? { i: m.fk.i, at: m.fk.at, m: m.fk.m, c: m.fk.c.map((q) => [q[0], q[1], q[2]]) } : undefined);
  if (fk === undefined) return null;
  const sec = Array.isArray(m.sec) && m.sec.length <= 8 && m.sec.every((s) => Array.isArray(s) && intIn(s[0], 0, 7) && ktMs(s[1]) && ktMs(s[2])) ? m.sec.map((s) => [s[0], s[1], s[2]]) : null;
  if (!sec) return null;
  return {
    k: 'ws', fi: m.fi, ph: m.ph, h: m.h, m: m.m, op: m.op, ou: ktMs(m.ou) ? m.ou : 0, wd: { x: W.x, z: W.z, yw: W.yw, mv }, bl, ward: m.ward === 1 ? 1 : 0, rs: [...m.rs],
    da: ktMs(m.da) ? m.da : 0, su: ktMs(m.su) ? m.su : 0, sa: ktMs(m.sa) ? m.sa : 0, fk, sec, ends: ktMs(m.ends) ? m.ends : 0, ended: ktMs(m.ended) ? m.ended : 0,
    n: intIn(m.n, 0, KT_CREW_WIRE_MAX) ? m.n : 0, fell: m.fell && ktMs(m.fell.at) ? { at: m.fell.at, top: Array.isArray(m.fell.top) ? m.fell.top.filter((x) => typeof x === 'string').slice(0, 3).map(sanitizeName) : [], n: intIn(m.fell.n, 0, KT_CREW_WIRE_MAX) ? m.fell.n : 0 } : null,
    lost: ktMs(m.lost) ? m.lost : 0, ...(m.me === 1 ? { me: 1 } : {}),
  };
};
export function validKetchOut(m) {
  if (!m || typeof m !== 'object' || !KT_OUT_KINDS.includes(m.k)) return null;
  const name = (v) => (typeof v === 'string' && v.length <= 48 ? sanitizeName(v) : '');
  switch (m.k) {
    case 'bd': return { k: 'bd' };
    case 'rez': return typeof m.s === 'string' && ID_RE.test(m.s) && ktMs(m.at) ? { k: 'rez', s: m.s, n: name(m.n), by: name(m.by), at: m.at } : null;
    case 'no': return intIn(m.m, 0, KT_NO_WORDS.length - 1) ? { k: 'no', m: m.m } : null;
    case 'rcpt': return typeof m.r === 'string' && m.r.length <= KT_RECEIPT_WIRE_MAX && KT_RECEIPT_RE.test(m.r) ? { k: 'rcpt', r: m.r } : null;
    case 'nb': { const b = ktBody(m.b); return b && ktMs(m.up) ? { k: 'nb', b, up: m.up, wk: m.wk === 0 ? 0 : 1 } : null; }
    case 'mv': return ktMv(m);
    case 'bl': { const b = ktBlow(m.b); return b ? { k: 'bl', b } : null; }
    case 'hp': return Array.isArray(m.h) && m.h.length <= 64 && m.h.every((e) => Array.isArray(e) && intIn(e[0], 1, KT_BODY_ID_MAX) && intIn(e[1], 0, KT_HP_MAX)) ? { k: 'hp', h: m.h.map((e) => [e[0], e[1]]) } : null;
    case 'dn': return intIn(m.o, 1, KT_BODY_ID_MAX) && ktMs(m.at) ? { k: 'dn', o: m.o, n: name(m.n), at: m.at, ...(m.sw === 1 ? { sw: 1 } : {}) } : null;
    case 'wk': return intIn(m.o, 1, KT_BODY_ID_MAX) && ktMs(m.at) ? { k: 'wk', o: m.o, at: m.at } : null;
    case 'sg': return intIn(m.sg, 0, 5) && ktMs(m.at) ? { k: 'sg', sg: m.sg, at: m.at, ...(m.by != null ? { by: name(m.by) } : {}) } : null;
    case 'wave': return intIn(m.w, 1, KT_WATCH_WAVES) && ktMs(m.at) ? { k: 'wave', w: m.w, at: m.at } : null;
    case 'cl': return ktCells(m);
    case 'drop': case 'pick': case 'bank': return typeof m.s === 'string' && ID_RE.test(m.s) && ktMs(m.at) ? { k: m.k, s: m.s, n: name(m.n), at: m.at, ...(m.k === 'drop' && typeof m.why === 'string' && /^[a-z]{1,8}$/.test(m.why) ? { why: m.why } : {}), ...(m.k === 'bank' && intIn(m.sk, 0, KT_CELL_SPOT_MAX) ? { sk: m.sk } : {}) } : null;
    case 'wf': return intIn(m.fi, 1, 1e9) && ktMs(m.at) ? { k: 'wf', fi: m.fi, at: m.at } : null;
    case 'ws': return ktWardenState(m);
    case 'whp': return intIn(m.h, 0, KT_HP_MAX) && intIn(m.m, 0, KT_HP_MAX) ? { k: 'whp', h: m.h, m: m.m } : null;
    case 'ph': return intIn(m.n, 2, 3) && ktMs(m.at) && ktMs(m.up) ? { k: 'ph', n: m.n, at: m.at, up: m.up } : null;
    case 'ward': return (m.on === 0 || m.on === 1) && ktMs(m.at) ? { k: 'ward', on: m.on, at: m.at, ...(ktMs(m.stun) ? { stun: m.stun } : {}) } : null;
    case 'rs': return Array.isArray(m.rs) && m.rs.length === 4 && m.rs.every((v) => v === 0 || v === 1) && ktMs(m.at) ? { k: 'rs', rs: [...m.rs], at: m.at } : null;
    case 'fk': return intIn(m.i, 1, 1e9) && ktMs(m.at) && intIn(m.m, 0, KT_HP_MAX) && Array.isArray(m.c) && m.c.length <= 7 && m.c.every((q) => Array.isArray(q) && ktXZ(q[0]) && ktXZ(q[1])) ? { k: 'fk', i: m.i, at: m.at, m: m.m, c: m.c.map((q) => [q[0], q[1]]) } : null;
    case 'fkh': return intIn(m.i, 1, 1e9) && Array.isArray(m.h) && m.h.length <= 7 && m.h.every((v) => intIn(v, 0, KT_HP_MAX)) ? { k: 'fkh', i: m.i, h: [...m.h] } : null;
    case 'fkb': return intIn(m.i, 1, 1e9) && intIn(m.c, 0, 6) && ktMs(m.at) ? { k: 'fkb', i: m.i, c: m.c, n: name(m.n), at: m.at } : null;
    case 'stun': return ktMs(m.until) && ktMs(m.at) ? { k: 'stun', until: m.until, at: m.at } : null;
    case 'sec': return Array.isArray(m.s) && m.s.length <= 8 && m.s.every((s) => Array.isArray(s) && intIn(s[0], 0, 7) && ktMs(s[1]) && ktMs(s[2])) ? { k: 'sec', s: m.s.map((s) => [s[0], s[1], s[2]]) } : null;
    case 'lost': case 'wl': return ktMs(m.at) ? { k: m.k, at: m.at } : null;
    case 'fell': return ktMs(m.at) ? { k: 'fell', at: m.at, top: Array.isArray(m.top) ? m.top.filter((x) => typeof x === 'string').slice(0, 3).map(sanitizeName) : [], n: intIn(m.n, 0, KT_CREW_WIRE_MAX) ? m.n : 0 } : null;
    case 'st': {
      if (!intIn(m.n, 0, 0xffffffff) || !intIn(m.sg, 0, 5) || !ktMs(m.sga) || !Array.isArray(m.cr) || m.cr.length > KT_CREW_WIRE_MAX) return null;
      if (!m.cr.every((c) => Array.isArray(c) && typeof c[0] === 'string' && ID_RE.test(c[0]))) return null;
      const bd = Array.isArray(m.bd) && m.bd.length <= 64 ? m.bd.map(ktBody) : null;
      const mv = Array.isArray(m.mv) && m.mv.length <= 64 ? m.mv.map(ktMv) : null;
      const bl = Array.isArray(m.bl) && m.bl.length <= 64 ? m.bl.map(ktBlow) : null;
      const cl = ktCells(m.cl), ws = m.ws == null ? null : ktWardenState(m.ws);
      if (!bd || !bd.every(Boolean) || !mv || !mv.every(Boolean) || !bl || !bl.every(Boolean) || !cl || (m.ws != null && !ws)) return null;
      return {
        k: 'st', n: m.n, sg: m.sg, sga: m.sga, cr: m.cr.map((c) => [c[0], name(c[1])]), bd, mv, bl, wv: intIn(m.wv, 0, KT_WATCH_WAVES) ? m.wv : 0, cl,
        br: m.br && ktMs(m.br.at) ? { at: m.br.at, by: name(m.br.by) } : null, ws,
        fell: m.fell && ktMs(m.fell.at) ? { at: m.fell.at, top: Array.isArray(m.fell.top) ? m.fell.top.filter((x) => typeof x === 'string').slice(0, 3).map(sanitizeName) : [], n: intIn(m.fell.n, 0, KT_CREW_WIRE_MAX) ? m.fell.n : 0 } : null,
      };
    }
    default: return null;
  }
}
export const KT_VOYAGE_KEY = 'ktvoyage';
export const KT_RC_PREFIX = 'ktrc:';
export const ketchReceiptKey = (sub) => `${KT_RC_PREFIX}${sub}`;
export const KT_INTERNAL_RC = '/internal/ketch/rc';
export const KT_TELL_RETRY_MS = 30_000;
// Equals KT_RECEIPT_VOYAGE_MAX in ketch/ketchReceipt.js.
export const KT_VOYAGE_N_MAX = 0xffffffff;
export function validKtRcTell(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const b = /** @type {any} */ (v);
  if (!intIn(b.n, 0, KT_VOYAGE_N_MAX) || !Array.isArray(b.rc)) return null;
  const rc = b.rc.slice(0, KT_CREW_WIRE_MAX).filter((e) => Array.isArray(e) && typeof e[0] === 'string' && ID_RE.test(e[0]) && typeof e[1] === 'string' && e[1].length <= KT_RECEIPT_WIRE_MAX && KT_RECEIPT_RE.test(e[1])).map((e) => [e[0], e[1]]);
  return { n: b.n, rc };
}
