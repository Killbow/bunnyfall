// @ts-check
// Frames are `{ t: 'mn', k }` in a mine's dungeon room. Client to relay: hi, strike, take, drill, lamp, prop, smash,
// reach.
// Relay to clients: st, rc, no. This file imports no law, so tools/mineWire.test.mjs checks its salt and bounds.

import { DUNGEON_TAG_SRC } from '../dungeonRoomTags.js';   // the room key's size tag, itself import-free

export const MINE_WIRE_SALT = 7;
export const MINE_WIRE_WOODS = Object.freeze(['pine', 'oak', 'cherry', 'teak', 'mahogany', 'ironwood', 'ghostwood']);
export const MINE_WIRE_MAX = Object.freeze({ s: 8, c: 6, w: 12, reset: 99999, props: 400 });
// BUNNYFALL (2026-12-12, mine traits batch B): an Abandoned dig's rotten shoring (mineBrain.js MINE_ROT_WOOD) rides the
// state's props beside the planks - at most one a wall - and the spent gas pockets ride `blasts`
export const MINE_WIRE_ROT = 'rotten';
const ROT_MAX = MINE_WIRE_MAX.s * MINE_WIRE_MAX.c * MINE_WIRE_MAX.w;
export const MINE_RELAY_MIN = 278;
export const relaySupportsMine = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_RELAY_MIN; };
export const MINE_HZ = 6;
export const MINE_DRILL_RELAY_MIN = 279;
export const relaySupportsDrill = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_DRILL_RELAY_MIN; };

// BUNNYFALL (2026-12-03, deep caverns): rock walls (`smash`) and reached halls (`reach`), and the state's `rocks` and
// `reached`, from world286. BUNNYFALL (2026-12-03, cavern shapes): from world287, whose relay builds the hall kit's plan;
// from world288, whose plan is engine-independent with walkable ramps (review I1/I2) and which checks MINE_CAVERN_PLAN.
// BUNNYFALL (2026-12-03, cavern boss): from world289, whose relay builds plan 2 (the den as Vaskarra's arena).
// BUNNYFALL (2026-12-12, depth tiers): from world301, whose relay builds plan 3 (Society seals and tier ores).
export const MINE_CAVERN_RELAY_MIN = 301;
export const relaySupportsCaverns = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_CAVERN_RELAY_MIN; };
export const MINE_WIRE_CAVERN = Object.freeze({ rocks: 32, halls: 30, materials: 10, hp: 1000 });
// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's words (`den`, `bp`) and her fight in the state (`boss`), from world289,
// whose relay runs her (server/src/world/mineWidow.js).
export const MINE_WIDOW_RELAY_MIN = 289;
// BUNNYFALL (2026-12-04, kit ladder): from world290 the relay judges a socket's rung (`mk`) on props, walls and drills.
// The page sends nothing new, so it gates nothing on it.
export const MINE_LADDER_RELAY_MIN = 290;
// BUNNYFALL (2026-12-12, mine traits): from world300 the relay plays a mine by its traits (mineTraits.js). The page sends
// nothing new; it shows and plays the traits only through a relay that keeps them, so what it says is what happens.
// From world302, batch B: new traits change every mine's roll, and the `blast` word.
export const MINE_TRAITS_RELAY_MIN = 302;
export const relaySupportsMineTraits = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_TRAITS_RELAY_MIN; };
// BUNNYFALL (2026-12-12, mine situations): from world303 the relay plays a cavern's situation - the `sit` word, `sit` in
// the state, and the find receipts it signs (mineSituations.js, mineFindReceipt.js)
export const MINE_SITUATIONS_RELAY_MIN = 303;
export const relaySupportsMineSituations = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_SITUATIONS_RELAY_MIN; };
// BUNNYFALL (2026-12-12, something big wakes): from world304 the relay wakes it and takes the `big` word (mineBig.js)
export const MINE_BIG_RELAY_MIN = 304;
// BUNNYFALL (2026-12-12, surveyor escort): from world305 the relay plays the trapped surveyor (`sit` lead, home, lost)
export const MINE_SURVEYOR_RELAY_MIN = 305;
export const relaySupportsMineSurveyor = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_SURVEYOR_RELAY_MIN; };
export const relaySupportsMineBig = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_BIG_RELAY_MIN; };
export const relaySupportsWidow = (/** @type {any} */ v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= MINE_WIDOW_RELAY_MIN; };
const WIDOW_PHASES = Object.freeze(['sleep', 'wake', 'roam', 'windup', 'charge', 'stuck', 'free', 'spit', 'dead']);
const WIDOW_NAMES_MAX = 32;
// BUNNYFALL (2026-12-03, cavern shapes; review I5): the cavern plan this page builds (src/net/mine/cavernLayout.js), said in
// its hello (`cv`). A page left open from before builds another plan, whose numbers name other holes, walls, rocks and
// halls, so the relay works a cavern mine's words only from a page whose plan is its own (server/src/world/mine.js).
// Bump it with every change to the plan's output. 2 (cavern boss): the den is Vaskarra's arena and the last hall.
// 3 (depth tiers): Society seals on rocks (`seal`), the den's seal, and tier ores.
export const MINE_CAVERN_PLAN = 3;

const int = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const spot = (/** @type {any} */ v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100000;
const ROOM_RE = new RegExp(`^dungeon:m([1-9]\\d{0,9})${DUNGEON_TAG_SRC}?$`);

/**
 * @param {string} key
 * @returns {{ px: number, py: number, id: number } | null}
 */
export function mineRoomOf(key) {
  const m = ROOM_RE.exec(String(key ?? ''));
  if (!m) return null;
  const mapId = Number(m[1]);
  if (!Number.isSafeInteger(mapId) || mapId > 0xffffffff || (mapId >>> 20) !== MINE_WIRE_SALT) return null;
  const id = mapId & 0xfffff, px = id % 1000, py = Math.floor(id / 1000);
  return { px, py, id };
}

/** @param {any} m */
export function validMineIn(m) {
  if (!m || typeof m !== 'object' || m.t !== 'mn') return null;
  if (m.k === 'hi') return int(m.r, 0, MINE_WIRE_MAX.reset) && (m.cv === undefined || int(m.cv, 0, 999)) ? { k: 'hi', r: m.r, cv: m.cv ?? 0 } : null;
  if (m.k === 'smash') return int(m.r, 0, MINE_WIRE_CAVERN.rocks - 1) && int(m.m, 0, MINE_WIRE_CAVERN.materials - 1) ? { k: 'smash', r: m.r, m: m.m } : null;
  if (m.k === 'reach') return int(m.h, 0, MINE_WIRE_CAVERN.halls - 1) ? { k: 'reach', h: m.h } : null;
  if (m.k === 'den') return spot(m.x) && spot(m.z) ? { k: 'den', x: m.x, z: m.z } : null;
  // an act at tier 5 scores 7 or 8 (WIDOW.hitMax)
  if (m.k === 'bp') return int(m.p, 0, 4) && int(m.n, 1, 8) ? { k: 'bp', p: m.p, n: m.n } : null;
  // BUNNYFALL (2026-12-12, mine situations): a press at the cavern's one situation, which names no chamber
  if (m.k === 'sit') return ['fix', 'take', 'lead', 'home', 'lost'].includes(m.a) ? { k: 'sit', a: m.a } : null;
  if (m.k === 'big') return m.a === 'slain' || m.a === 'take' ? { k: 'big', a: m.a } : null;
  if (!int(m.s, 0, MINE_WIRE_MAX.s - 1) || !int(m.c, 0, MINE_WIRE_MAX.c - 1)) return null;
  if (m.k === 'strike') return { k: 'strike', s: m.s, c: m.c };
  if (m.k === 'take') return int(m.h, 0, 9) ? { k: 'take', s: m.s, c: m.c, h: m.h } : null;
  // BUNNYFALL (2026-12-09): a drill taken up by its setter before its shift ends (mineBrain.js `stopped`)
  if (m.k === 'stop') return int(m.h, 0, 9) ? { k: 'stop', s: m.s, c: m.c, h: m.h } : null;
  if (m.k === 'drill') {
    if (!int(m.h, 0, 9)) return null;
    const crew = m.crew === undefined ? [] : m.crew;
    if (!Array.isArray(crew) || crew.length > 7 || !crew.every((/** @type {any} */ x) => typeof x === 'string' && x.length >= 1 && x.length <= 64)) return null;
    return { k: 'drill', s: m.s, c: m.c, h: m.h, crew };
  }
  if (m.k === 'lamp') return { k: 'lamp', s: m.s, c: m.c };
  // BUNNYFALL (2026-12-12, mine traits batch B): fire went off in a Gassy cavern's pocket at chamber (s, c)
  if (m.k === 'blast') return int(m.s, 0, MINE_WIRE_MAX.s - 1) && int(m.c, 0, MINE_WIRE_MAX.c - 1) ? { k: 'blast', s: m.s, c: m.c } : null;
  if (m.k === 'prop') return int(m.w, 0, MINE_WIRE_MAX.w - 1) && MINE_WIRE_WOODS.includes(m.wood) ? { k: 'prop', s: m.s, c: m.c, w: m.w, wood: m.wood } : null;
  return null;
}

const nums = (/** @type {any} */ a, /** @type {number} */ max, /** @type {(v: any) => boolean} */ ok) => Array.isArray(a) && a.length >= 1 && a.length <= max && a.every(ok);

/** @param {any} m */
export function validMineOut(m) {
  if (!m || typeof m !== 'object' || m.t !== 'mn') return null;
  if (m.k === 'no') return typeof m.e === 'string' && m.e.length <= 16 ? m : null;
  if (m.k === 'rc') return typeof m.r === 'string' && m.r.length <= 480 ? m : null;
  if (m.k !== 'st') return null;
  const st = m.st;
  if (!st || typeof st !== 'object' || !int(st.reset, 0, MINE_WIRE_MAX.reset) || !(st.sealedUntil >= 0) || !(st.born >= 0)) return null;
  const n = Array.isArray(st.stab) ? st.stab.length : 0;
  const level = (/** @type {any} */ v) => typeof v === 'number' && v >= 0 && v <= 1000;
  if (!nums(st.stab, MINE_WIRE_MAX.s, level) || !nums(st.cap, MINE_WIRE_MAX.s, level) || st.cap.length !== n) return null;
  if (!Array.isArray(st.props) || st.props.length > MINE_WIRE_MAX.props + ROT_MAX) return null;
  if (!st.props.every((/** @type {any} */ p) => p && int(p.s, 0, n - 1) && int(p.c, 0, MINE_WIRE_MAX.c - 1) && int(p.w, 0, MINE_WIRE_MAX.w - 1) && (MINE_WIRE_WOODS.includes(p.wood) || p.wood === MINE_WIRE_ROT))) return null;
  if (st.sit !== undefined && !(st.sit && int(st.sit.fix, 0, 9) && Number.isSafeInteger(st.sit.until) && st.sit.until >= 0 && Array.isArray(st.sit.took) && st.sit.took.length <= 32 && st.sit.took.every((/** @type {any} */ x) => typeof x === 'string' && x.length <= 64)
    && (st.sit.lead === undefined || (typeof st.sit.lead === 'string' && st.sit.lead.length <= 64)) && (st.sit.leadAt === undefined || (Number.isSafeInteger(st.sit.leadAt) && st.sit.leadAt >= 0))
    && (st.sit.home === undefined || int(st.sit.home, 0, 1)) && (st.sit.lost === undefined || int(st.sit.lost, 0, 1)))) return null;
  if (st.deep !== undefined && !int(st.deep, 0, 9999)) return null;
  if (st.big !== undefined && !(st.big && int(st.big.s, 0, n - 1) && int(st.big.c, 0, MINE_WIRE_MAX.c - 1) && int(st.big.t, 1, 2) && int(st.big.dead, 0, 1) && Array.isArray(st.big.took) && st.big.took.length <= 32 && st.big.took.every((/** @type {any} */ x) => typeof x === 'string' && x.length <= 64))) return null;
  if (st.blasts !== undefined && !(Array.isArray(st.blasts) && st.blasts.length <= MINE_WIRE_MAX.s * MINE_WIRE_MAX.c && st.blasts.every((/** @type {any} */ b) => typeof b === 'string' && /^\d:\d$/.test(b)))) return null;
  if (st.drills !== undefined && !(Array.isArray(st.drills) && st.drills.length <= 24 && st.drills.every((/** @type {any} */ d) => d && int(d.s, 0, n - 1) && int(d.c, 0, MINE_WIRE_MAX.c - 1) && int(d.k, 0, 9) && typeof d.by === 'string' && d.by.length <= 64 && Number.isSafeInteger(d.from) && Number.isSafeInteger(d.until) && int(d.took, 0, 1e6) && (d.dh === undefined || d.dh === 1)
    && (d.crew === undefined || (Array.isArray(d.crew) && d.crew.length <= 7 && d.crew.every((/** @type {any} */ x) => typeof x === 'string' && x.length <= 64)))))) return null;
  if (st.lamps !== undefined && !(Array.isArray(st.lamps) && st.lamps.length <= MINE_WIRE_MAX.s * MINE_WIRE_MAX.c && st.lamps.every((/** @type {any} */ l) => l && int(l.s, 0, n - 1) && int(l.c, 0, MINE_WIRE_MAX.c - 1)))) return null;
  if (st.rocks !== undefined && !(Array.isArray(st.rocks) && st.rocks.length <= MINE_WIRE_CAVERN.rocks && st.rocks.every((/** @type {any} */ v) => typeof v === 'number' && v >= 0 && v <= MINE_WIRE_CAVERN.hp))) return null;
  if (st.reached !== undefined && !(Array.isArray(st.reached) && st.reached.length <= MINE_WIRE_CAVERN.halls && st.reached.every((/** @type {any} */ h) => int(h, 0, MINE_WIRE_CAVERN.halls - 1)))) return null;
  if (st.oreWork !== undefined) {
    if (!st.oreWork || typeof st.oreWork !== 'object' || Array.isArray(st.oreWork)) return null;
    const work = Object.entries(st.oreWork);
    if (work.length > MINE_WIRE_MAX.s * MINE_WIRE_MAX.c * 10 || !work.every(([key, value]) => /^[0-7]:[0-5]:[0-9]$/.test(key) && int(value, 1, 15))) return null;
  }
  if (st.boss !== undefined && !widowOk(st.boss)) return null;
  if (m.ev !== undefined && !(Array.isArray(m.ev) && m.ev.length <= 8 && m.ev.every((/** @type {any} */ e) => typeof e === 'string' && e.length <= 16))) return null;
  return m;
}

/**
 * BUNNYFALL (2026-12-03, cavern boss): the mine's state as the relay sends it - Vaskarra's receipts (`boss.rc`, each an
 * account's own) left out, the relay's clock (`boss.now`) put in, so a page plays her timeline at the relay's time.
 * @param {any} st @param {number} now
 */
export function mineWireState(st, now) {
  if (!st?.boss) return st;
  const { rc: _rc, ...boss } = st.boss;
  return { ...st, boss: { ...boss, now } };
}

/** BUNNYFALL (2026-12-03, cavern boss): her fight as the relay fans it - never with her receipts (`rc`). */
function widowOk(/** @type {any} */ b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.rc !== undefined || !WIDOW_PHASES.includes(b.ph)) return false;
  if (!['a', 'u', 'x', 'z', 'yaw', 'fx', 'fz', 'tx', 'tz', 'brood', 'np', 'seen', 'now'].every((k) => typeof b[k] === 'number' && Number.isFinite(b[k]))) return false;
  if (!(Array.isArray(b.hp) && b.hp.length === 5 && b.hp.every((/** @type {any} */ v) => typeof v === 'number' && v >= 0 && v <= 1000))) return false;
  if (b.party !== undefined && !int(b.party, 1, 16)) return false;
  const names = (/** @type {any} */ a) => Array.isArray(a) && a.length <= WIDOW_NAMES_MAX && a.every((x) => typeof x === 'string' && x.length >= 1 && x.length <= 64);
  if (!names(b.hit) || !names(b.paid) || !(b.tg === null || (typeof b.tg === 'string' && b.tg.length <= 64))) return false;
  if (!b.pm || typeof b.pm !== 'object' || Array.isArray(b.pm)) return false;
  const pm = Object.entries(b.pm);
  return pm.length <= WIDOW_NAMES_MAX && pm.every(([k, v]) => k.length <= 64 && int(v, 1, 31));
}
