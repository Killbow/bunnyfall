// @ts-check
// The arena law that the relay, the account service, and the game all read. It imports nothing and does no I/O.

export const ARENA_HALL = 'arena:hall';
export const ARENA_BOUT_ID_RE = /^[0-9a-f]{16}$/;
export const ARENA_BOUT_ROOM_RE = /^arena:b[0-9a-f]{16}$/;
export const isArenaHall = (key) => key === ARENA_HALL;
export const isArenaBoutRoom = (key) => ARENA_BOUT_ROOM_RE.test(String(key ?? ''));
export const ARENA_EX_ROOM_RE = /^arena:x(0|[1-9]\d{0,8})$/;
export const isArenaExhibitionRoom = (key) => ARENA_EX_ROOM_RE.test(String(key ?? ''));
export const arenaExhibitionRoom = (hour) => `arena:x${Math.max(0, Math.floor(Number(hour) || 0))}`;
export const arenaExhibitionHourOf = (key) => { const m = ARENA_EX_ROOM_RE.exec(String(key ?? '')); return m ? Number(m[1]) : null; };
export const ARENA_PRIVATE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ARENA_PRIVATE_CODE_LEN = 6;
export const ARENA_PRIVATE_CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
export const ARENA_PRIVATE_ROOM_RE = /^arena:p[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;
export const isArenaPrivateRoom = (key) => ARENA_PRIVATE_ROOM_RE.test(String(key ?? ''));
export const arenaPrivateRoom = (code) => `arena:p${code}`;
export const arenaPrivateCodeOf = (key) => (isArenaPrivateRoom(key) ? String(key).slice(7) : null);
export const privateCodeTyped = (s) => String(s ?? '').toUpperCase().replace(/[\s-]/g, '').slice(0, 12);
// Bytes of 248 or more are discarded so no letter is likelier than another.
export function arenaPrivateCode(bytes) {
  const A = ARENA_PRIVATE_CODE_ALPHABET;
  let out = '';
  for (let tries = 0; out.length < ARENA_PRIVATE_CODE_LEN && tries < 64; tries++) {
    for (const b of bytes(ARENA_PRIVATE_CODE_LEN)) if (b < A.length * 8 && out.length < ARENA_PRIVATE_CODE_LEN) out += A[b % A.length];
  }
  return out;
}
export const isArenaFloorRoom = (key) => isArenaBoutRoom(key) || isArenaExhibitionRoom(key) || isArenaPrivateRoom(key);
export const isArenaRoom = (key) => isArenaHall(key) || isArenaFloorRoom(key);
export const arenaBoutRoom = (id) => `arena:b${id}`;
export const arenaBoutIdOf = (key) => (isArenaBoutRoom(key) ? String(key).slice(7) : null);
export const arenaFloorRoomOf = (o) => (ARENA_BOUT_ID_RE.test(String(o ?? '')) ? arenaBoutRoom(o) : isArenaExhibitionRoom(`arena:${o}`) || isArenaPrivateRoom(`arena:${o}`) ? `arena:${o}` : null);

export const ARENA_SEASON_EPOCH_S = 1_790_553_600;
export const ARENA_SEASON_S = 8 * 7 * 24 * 3600;
export const arenaSeasonOf = (nowS) => Math.max(1, Math.floor((Math.floor(Number(nowS) || 0) - ARENA_SEASON_EPOCH_S) / ARENA_SEASON_S) + 1);
export const arenaSeasonEndsS = (season) => ARENA_SEASON_EPOCH_S + Math.max(1, Math.floor(season)) * ARENA_SEASON_S;
export const ARENA_WEEK_S = 7 * 24 * 3600;
export const arenaWeekOf = (nowS) => Math.max(0, Math.floor((Math.floor(Number(nowS) || 0) - ARENA_SEASON_EPOCH_S) / ARENA_WEEK_S));
export const arenaSeasonDay = (nowS) => Math.floor(((Math.floor(Number(nowS) || 0) - ARENA_SEASON_EPOCH_S) % ARENA_SEASON_S + ARENA_SEASON_S) % ARENA_SEASON_S / 86400) + 1;

export const ARENA_ELO_START = 1000;
export const ARENA_ELO_K = 32;
export const ARENA_ELO_MIN = 100;
export const ARENA_ELO_MAX = 4000;
export const eloExpected = (ra, rb) => 1 / (1 + 10 ** ((rb - ra) / 400));
/** @returns {[number, number]} */
export function eloAfter(ra, rb, score) {
  const d = Math.round(ARENA_ELO_K * (score - eloExpected(ra, rb)));
  return [Math.max(ARENA_ELO_MIN, ra + d), Math.max(ARENA_ELO_MIN, rb - d)];
}
export const arenaRatingOk = (r) => (Number.isSafeInteger(r) && r >= ARENA_ELO_MIN && r <= ARENA_ELO_MAX ? r : ARENA_ELO_START);

export const MATCH_BAND_START = 100;
export const MATCH_BAND_STEP = 100;
export const MATCH_WIDEN_MS = 10_000;
export const MATCH_BAND_MAX = ARENA_ELO_MAX;
export const MATCH_ACCEPT_MS = 20_000;
export const MATCH_QUEUE_MAX = 256;
export const MATCH_REPAIR_MS = 60_000;
export const matchBand = (waitMs) => Math.min(MATCH_BAND_MAX, MATCH_BAND_START + MATCH_BAND_STEP * Math.floor(Math.max(0, Number(waitMs) || 0) / MATCH_WIDEN_MS));
/**
 * @param {ReadonlyArray<{ sub: string, rating: number, at: number, casual?: boolean }>} queue
 * @param {number} now
 * @param {(a: string, b: string) => boolean} [apart]
 * @returns {Array<[any, any]>}
 */
export function pairQueue(queue, now, apart = () => false) {
  const list = [...queue].sort((x, y) => x.at - y.at || (x.sub < y.sub ? -1 : 1));
  const taken = new Set();
  const out = [];
  for (const a of list) {
    if (taken.has(a.sub)) continue;
    let best = null, gap = Infinity;
    for (const b of list) {
      if (b === a || b.sub === a.sub || taken.has(b.sub) || apart(a.sub, b.sub) || !!a.casual !== !!b.casual) continue;
      const d = Math.abs(a.rating - b.rating);
      if (d > Math.min(matchBand(now - a.at), matchBand(now - b.at))) continue;
      if (d < gap || (d === gap && best && b.at < best.at)) { best = b; gap = d; }
    }
    if (!best) continue;
    taken.add(a.sub); taken.add(best.sub);
    out.push([a, best]);
  }
  return out;
}

export const ARENA_BANNERS = Object.freeze(['red', 'blue']);
// Cosmetic only: the token does not sign the banner, so the relay bills the claim and counts no points from it.
export const bannerClaim = (b) => (ARENA_BANNERS.includes(b) ? b : null);
export const ARENA_EX_BANNERS = Object.freeze(['red', 'blue']);
// The bout, champion, and grand values equal TEAM_POINTS in src/arena/arenaLeague.js; pvp is added here.
export const ARENA_TEAM_POINTS = Object.freeze({ bout: 1, champion: 3, grand: 10, pvp: 2 });

export const ARENA_TIERS = 10;
export const ARENA_TIER_BOUTS = 3;
// Matches LADDER_TIERS in src/arena/arenaLadder.js row for row, so the relay and the game fight the same ladder.
export const ARENA_LADDER_SPEC = Object.freeze([
  [[[138, 1]], [[136, 2]], [[143, 3]], [[143, 3]]],
  [[[144, 3]], [[140, 4]], [[141, 5]], [[145, 5]]],
  [[[129, 5]], [[133, 6]], [[142, 7]], [[130, 7]]],
  [[[145, 7]], [[143, 8]], [[132, 9]], [[139, 9]]],
  [[[130, 9]], [[131, 10]], [[144, 11]], [[144, 11], [144, 11]]],
  [[[4, null]], [[5, null]], [[20, null]], [[2, null]]],
  [[[145, 13]], [[129, 14]], [[133, 15]], [[24, null]]],
  [[[139, 15]], [[130, 16]], [[140, 17]], [[29, null]]],
  [[[145, 17], [132, 17]], [[144, 18], [128, 18]], [[145, 19], [128, 19]], [[28, null]]],
  [[[145, 20], [144, 20], [132, 20]], [[139, 21], [130, 21], [140, 21]], [[28, null], [29, null], [24, null]], [[36, null]]],
].map((t) => Object.freeze(t.map((b) => Object.freeze(b.map((o) => Object.freeze(o)))))));
export const ARENA_FREE_TIER = 9;
export const ARENA_BEAST_TIER = 5;
// Each row is [level, minHealth, maxHealth, minDamage, maxDamage], equal to src/characters/enemyBasics.js.
export const ARENA_BEASTS = Object.freeze({
  2: Object.freeze([3, 12, 26, 1, 8]), 4: Object.freeze([4, 13, 34, 1, 8]), 5: Object.freeze([4, 13, 34, 1, 10]),
  20: Object.freeze([12, 18, 74, 15, 25]), 24: Object.freeze([16, 20, 90, 5, 50]), 28: Object.freeze([19, 28, 154, 20, 50]),
  29: Object.freeze([19, 27, 146, 15, 50]), 36: Object.freeze([16, 25, 130, 5, 15]),
});
export const CLASS_HP_BASE = 10;
export const CLASS_HP_PER_LEVEL = 8;
export const ARENA_CLASS_SPEED = 5.0;
export const ARENA_BEAST_SPEED = 6.0;
// Equal to ELITE_FOE_HEALTH_MULT and ELITE_FOE_DAMAGE_MULT in src/characters/eliteFoes.js.
export const ARENA_ELITE_HP_MULT = 5;
export const ARENA_ELITE_DMG_MULT = 3;
export function arenaFoeStats(mobile, level, { elite = false } = {}) {
  const beast = ARENA_BEASTS[mobile] ?? null;
  const hm = elite ? ARENA_ELITE_HP_MULT : 1, dm = elite ? ARENA_ELITE_DMG_MULT : 1;
  if (beast) {
    const [lv, minH, maxH, minD, maxD] = beast;
    return { mobile, level: lv, hp: Math.round((minH + maxH) / 2) * hm, dmg: [minD * dm, maxD * dm], speed: ARENA_BEAST_SPEED, every: 1300, windup: 350, reach: 2.4, beast: true, elite };
  }
  const lv = Math.max(1, Math.floor(level ?? 1));
  return { mobile, level: lv, hp: (CLASS_HP_BASE + CLASS_HP_PER_LEVEL * lv) * hm, dmg: [(1 + Math.floor(lv / 4)) * dm, (6 + lv) * dm], speed: ARENA_CLASS_SPEED, every: 1500, windup: 450, reach: 2.3, beast: false, elite };
}
export function arenaLadderBout(tier, bout) {
  const t = ARENA_LADDER_SPEC[tier];
  const list = t?.[bout];
  if (!list) return null;
  const champion = bout === ARENA_TIER_BOUTS;
  return { tier, bout, champion, grand: champion && tier === ARENA_TIERS - 1, free: tier === ARENA_FREE_TIER && bout < ARENA_TIER_BOUTS, foes: list.map(([m, l]) => arenaFoeStats(m, l, { elite: champion })) };
}

// Equals BLOW_TIER_LEVEL in src/ai/foeBlows.js.
export const ARENA_BLOW_TIER_LEVEL = 10;
export const ARENA_BLOW_CHANCE = 0.35;
// Equals BLOW_COOLDOWN_MIN in src/ai/foeBlows.js, which is in seconds.
export const ARENA_BLOW_COOLDOWN_MIN_MS = 8000;
export const ARENA_BLOW_COOLDOWN_MAX_MS = 15000;
export const ARENA_BLOW_SHAPES = Object.freeze(['lunge', 'sweep', 'slam']);

export const LADDER_JUDGES_SHARE = 0.5;

export const ARENA_TICKET_RE = /^[0-9a-f]{16}$/;
// Equals ARENA_KEEP_MS in seconds: the relay forgets a finished bout then and would open another in the same
// room.
export const ARENA_ATTEMPT_LIFE_S = 600;
export const ladderKey = (tier, bout) => tier * (ARENA_TIER_BOUTS + 1) + bout;
export function arenaLadderOf(won, record = {}) {
  const have = new Set((won ?? []).map((r) => ladderKey(r.tier, r.bout)));
  let k = 0;
  while (k < ARENA_TIERS * (ARENA_TIER_BOUTS + 1) && have.has(k)) k++;
  const grand = k >= ARENA_TIERS * (ARENA_TIER_BOUTS + 1);
  const tier = grand ? ARENA_TIERS - 1 : Math.floor(k / (ARENA_TIER_BOUTS + 1));
  const champs = Array.from({ length: ARENA_TIERS }, (_, i) => have.has(ladderKey(i, ARENA_TIER_BOUTS)) && ladderKey(i, ARENA_TIER_BOUTS) < k);
  const int = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  return {
    v: 1, tier, won: grand ? ARENA_TIER_BOUTS : k % (ARENA_TIER_BOUTS + 1), champs, grand,
    record: { wins: int(record.wins), losses: int(record.losses), yields: int(record.yields), falls: int(record.falls), ringouts: int(record.ringouts), purses: 0, streak: int(record.streak), best: int(record.best) },
  };
}
export function arenaNextOf(won) {
  const L = arenaLadderOf(won);
  return L.grand ? null : { tier: L.tier, bout: L.won };
}

export const ARENA_LV_MIN = 1;
export const ARENA_LV_MAX = 60;
export const arenaLv = (lv) => Math.max(ARENA_LV_MIN, Math.min(ARENA_LV_MAX, Number.isFinite(lv) ? Math.floor(lv) : ARENA_LV_MIN));
export const pvpVitality = (lv) => 300 + 2 * arenaLv(lv);
export const PVE_HP_MIN = 10;
export const PVE_HP_MAX = 2000;
export const ladderVitalityAt = (level) => Math.max(PVE_HP_MIN, Math.min(PVE_HP_MAX, 25 + 30 * Math.max(1, Math.floor(Number(level) || 1))));
// Equal to CHARACTER_LEVEL_MIN and CHARACTER_LEVEL_MAX in src/net/identityToken.js.
export const ARENA_CL_MIN = 1;
export const ARENA_CL_MAX = 1000;
export const LADDER_LV_MARGIN = 5;
export function ladderLevelCap(tier) {
  let top = 1;
  for (const b of ARENA_LADDER_SPEC[tier] ?? []) for (const [m, l] of b) top = Math.max(top, l ?? ARENA_BEASTS[m]?.[0] ?? 1);
  return top + LADDER_LV_MARGIN;
}
// Both levels are capped by ladderLevelCap: the token's signature says whose the level is, not that it is true.
export function ladderVitality(cl, lv, tier) {
  const level = Number.isSafeInteger(cl) && cl >= ARENA_CL_MIN && cl <= ARENA_CL_MAX ? cl : arenaLv(lv);
  return ladderVitalityAt(Math.min(level, ladderLevelCap(tier)));
}
export const ARENA_HIT_HZ_MAX = 4;
export const ARENA_BUCKET_RATE = 40;
export const ARENA_BUCKET_DEPTH = 120;
export const ARENA_MELEE_REACH = 2.5;
export const ARENA_POSE_SLACK = 3;
export const ARENA_BOW_REACH = 60;
export const ARENA_HIT = Object.freeze({ Melee: 0, Shaft: 1, Spell: 2 });
export const ARENA_SPELLS_IN = 3;
export const ARENA_SPELL_WINDOW_MS = 5000;
export const ARENA_SPELL_MAX = 60;
export const ARENA_SPEED_MAX = 12.5;
export const ARENA_SPEED_SLACK = 0.5;
// Equal to MAX_DAMAGE by template in src/characters/weapons.js, bows included (Short Bow 17, Long Bow 19).
export const ARENA_WEAPON_MAX = Object.freeze({ 113: 6, 114: 8, 115: 8, 116: 8, 117: 10, 118: 12, 119: 12, 120: 16, 121: 16, 122: 18, 123: 21, 124: 12, 125: 14, 126: 18, 127: 12, 128: 16, 129: 17, 130: 19 });
// Equals WEAPON_MATERIAL_MODIFIER in src/combat/formulas.js.
export const ARENA_MATERIAL_MOD = Object.freeze([-1, 0, 0, 1, 2, 3, 3, 4, 5, 6]);
export const ARENA_HAND_MAX = 41;
export const ARENA_MOD_MAX = 20;
// Equals ARMS_TOP_MAX in src/net/siegeRef.js.
export const ARENA_ARMS_TOP_MAX = 32;
export const arenaArmsOk = (wa) => Array.isArray(wa) && wa.length === 2 && Number.isInteger(wa[0]) && wa[0] >= 0 && wa[0] <= ARENA_ARMS_TOP_MAX && (wa[1] === 0 || wa[1] === 1);
/** @param {{ r: number, w?: number, m?: number, wa?: any }} blow */
export function arenaBlowCap({ r, w = -1, m = 0, wa = null }) {
  if (r === ARENA_HIT.Spell) return ARENA_SPELL_MAX;
  const wmax = ARENA_WEAPON_MAX[/** @type {any} */ (w)];
  const mat = Number.isInteger(m) && m >= 0 && m < ARENA_MATERIAL_MOD.length ? ARENA_MATERIAL_MOD[m] : 0;
  const reach = wmax != null ? (arenaArmsOk(wa) ? Math.min(wmax + mat, wa[0]) : wmax + mat) : ARENA_HAND_MAX;
  return 2 * (reach + ARENA_MOD_MAX);
}

// Matches floorCentre in src/world/arenaFloor.js to within float rounding.
export const ARENA_FLOOR_CENTRE = Object.freeze([50.625, 0.245, 42.975]);
export const ARENA_RING_R = 14;
export const ARENA_PVP_MARKS = Object.freeze([Object.freeze([-6, 0]), Object.freeze([6, 0])]);

export const ARENA_PUPPET_OWNER = 'arena-relay';
export const ARENA_SPECTATORS_MAX = 60;
export const ARENA_JOIN_WAIT_MS = 45_000;
export const ARENA_GONE_MS = 15_000;
export const ARENA_TICK_MS = 250;
export const ARENA_CHEER_MS = 1500;
export const ARENA_KEEP_MS = 10 * 60_000;
export const ARENA_PAIR_DAY_MAX = 5;
export const ARENA_CHAMPION_MIN_BOUTS = 10;
export const ARENA_CHAMPION_MIN_FOES = 5;
export const ARENA_PAIR_SEASON_MAX = 10;
export const ARENA_LIVE_MAX = 24;
export const ARENA_HOW = Object.freeze(['yield', 'fall', 'ringout', 'judges', 'forfeit']);
export const ARENA_KINDS = Object.freeze(['pvp', 'pve', 'ex']);
export const ARENA_HOUR_MAX = 999_999_999;
export const ARENA_EX_KEEP_MS = 2 * 3600_000;

export const ARENA_PRIVATE_MEMBERS_MAX = ARENA_SPECTATORS_MAX + 2;
export const ARENA_PRIVATE_HOST_GONE_MS = 15 * 60_000;
export const ARENA_PRIVATE_LIFE_MS = 8 * 3600_000;
export const ARENA_PRIVATE_HIST_MAX = 20;
export const ARENA_PRIVATE_KEEP_MS = 5_000;
export const ARENA_PRIVATE_JOIN_HZ = 1;
export const ARENA_PRIVATE_KICKED_MAX = 256;
export const ARENA_PRIVATE_VITALITY = 360;
export const ARENA_MEMBER_ID_RE = /^m[1-9]\d{0,2}$/;
export const ARENA_PS_ACTS = Object.freeze(['open', 'join', 'pick', 'go', 'void', 'kick', 'close', 'lock']);
export function privateSessionOver(S, now) {
  if (!S) return null;
  if (now - S.at >= ARENA_PRIVATE_LIFE_MS) return 'life';
  if (S.hostGoneAt != null && now - S.hostGoneAt >= ARENA_PRIVATE_HOST_GONE_MS) return 'host';
  return null;
}
export const privateSessionDeadline = (S) => Math.min(S.at + ARENA_PRIVATE_LIFE_MS, S.hostGoneAt != null ? S.hostGoneAt + ARENA_PRIVATE_HOST_GONE_MS : Infinity);

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const num = (v, lim) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? v : null);
const FID_RE = /^(p0|p1|a[0-3])$/;
export const ARENA_FIGHTER_RE = FID_RE;
export const ARENA_IN_KINDS = Object.freeze(['q', 'x', 'y', 'n', 'ls', 'in', 'hit', 'yd', 'ch', 'out', 'ps']);
/** @param {any} m */
export function validArenaIn(m) {
  if (!m || typeof m !== 'object' || !ARENA_IN_KINDS.includes(m.k)) return null;
  switch (m.k) {
    case 'q': return { k: 'q', ...(int(m.lv, 1, 999) != null ? { lv: m.lv } : {}), ...(bannerClaim(m.b) ? { b: m.b } : {}), ...(m.u === 1 ? { u: 1 } : {}) };
    case 'x': case 'ls': case 'yd': case 'out': return { k: m.k };
    case 'y': case 'n': return typeof m.o === 'string' && ARENA_BOUT_ID_RE.test(m.o) ? { k: m.k, o: m.o } : null;
    case 'in': {
      if (m.r !== 'f' && m.r !== 's') return null;
      const out = { k: 'in', r: m.r };
      if (m.tier !== undefined || m.bout !== undefined) {
        if (int(m.tier, 0, ARENA_TIERS - 1) == null || int(m.bout, 0, ARENA_TIER_BOUTS) == null) return null;
        Object.assign(out, { tier: m.tier, bout: m.bout });
      }
      if (m.lv !== undefined) { if (int(m.lv, 1, 999) == null) return null; out.lv = m.lv; }
      if (m.mh !== undefined) { if (int(m.mh, 1, 99999) == null) return null; out.mh = m.mh; }
      if (bannerClaim(m.b)) out.b = m.b;
      if (m.z !== undefined) { if (typeof m.z !== 'string' || !ARENA_TICKET_RE.test(m.z)) return null; out.z = m.z; }
      return out;
    }
    case 'hit': {
      if (typeof m.i !== 'string' || !FID_RE.test(m.i)) return null;
      const d = num(m.d, 10000), r = int(m.r, 0, 2);
      if (d == null || d < 0 || r == null) return null;
      const out = { k: 'hit', i: m.i, d, r };
      if (m.w !== undefined) { if (int(m.w, -1, 9999) == null) return null; out.w = m.w; }
      if (m.m !== undefined) { if (int(m.m, 0, 15) == null) return null; out.m = m.m; }
      if (m.q !== undefined) { if (int(m.q, 0, 0x7fffffff) == null) return null; out.q = m.q; }
      return out;
    }
    case 'ch': return m.c === 1 || m.c === -1 ? { k: 'ch', c: m.c } : null;
    case 'ps': {
      if (!ARENA_PS_ACTS.includes(m.a)) return null;
      const out = { k: 'ps', a: m.a };
      if (m.a === 'open' || m.a === 'join') { if (bannerClaim(m.bn)) out.bn = m.bn; return out; }
      const mid = (v) => typeof v === 'string' && (v === '' || ARENA_MEMBER_ID_RE.test(v));
      if (m.a === 'pick') {
        if (m.r === undefined && m.b === undefined) return null;
        if (m.r !== undefined) { if (!mid(m.r)) return null; out.r = m.r; }
        if (m.b !== undefined) { if (!mid(m.b)) return null; out.b = m.b; }
        return out;
      }
      if (m.a === 'kick') return typeof m.m === 'string' && ARENA_MEMBER_ID_RE.test(m.m) ? { k: 'ps', a: 'kick', m: m.m } : null;
      if (m.a === 'lock') return m.l === 0 || m.l === 1 ? { k: 'ps', a: 'lock', l: m.l } : null;
      return out;
    }
    default: return null;
  }
}

export const ARENA_OUT_KINDS = Object.freeze(['qd', 'qx', 'of', 'go', 'live', 'st', 'ev', 'hp', 'mv', 'atk', 'blow', 'rc', 'cr', 'no', 'sp', 'pss']);
export const ARENA_ST_PHASES = Object.freeze(['wait', 'call', 'walk', 'count', 'fight', 'end', 'verdict', 'heal', 'done', 'void']);
const nameOk = (s) => typeof s === 'string' && s.length >= 1 && s.length <= 40 && !/[\u0000-\u001f\u007f]/.test(s);
const bannerOk = (b) => b == null || ARENA_BANNERS.includes(b);
function billOk(v) {
  if (!v || typeof v !== 'object' || !nameOk(v.n)) return null;
  const out = { n: v.n };
  if (v.r !== undefined) { if (int(v.r, 0, ARENA_ELO_MAX) == null) return null; out.r = v.r; }
  if (v.t !== undefined && v.t !== null) { if (typeof v.t !== 'string' || !/^[a-z]{1,24}$/.test(v.t)) return null; out.t = v.t; }
  if (v.b !== undefined && v.b !== null) { if (!bannerOk(v.b)) return null; out.b = v.b; }
  if (v.m !== undefined) { if (int(v.m, 0, 999) == null) return null; out.m = v.m; }
  return out;
}
function stFighterOk(f) {
  if (!Array.isArray(f) || f.length !== 11) return null;
  const [id, n, side, hp, max, out, ai, mob, tmp, home, ep] = f;
  if (typeof id !== 'string' || !FID_RE.test(id) || !nameOk(n) || int(side, 0, 3) == null || int(hp, 0, 99999) == null || int(max, 1, 99999) == null) return null;
  if (!(out === '' || ARENA_HOW.includes(out)) || (ai !== 0 && ai !== 1) || int(mob, -1, 999) == null || int(tmp, 0, 100) == null) return null;
  if (typeof home !== 'string' || home.length > 40 || typeof ep !== 'string' || ep.length > 40) return null;
  return [id, n, side, hp, max, out, ai, mob, tmp, home, ep];
}
const EV_KINDS = Object.freeze(['call', 'crier', 'walk', 'count', 'fight', 'hit', 'crit', 'miss', 'knockdown', 'comeback', 'stall', 'flee', 'yield', 'fall', 'ringout', 'timeout', 'end', 'verdict', 'heal', 'done', 'cheer']);
function evOk(e) {
  if (!e || typeof e !== 'object' || !EV_KINDS.includes(e.k) || num(e.at, 1e15) == null) return null;
  const out = { k: e.k, at: e.at };
  if (e.a !== undefined) { if (typeof e.a !== 'string' || !FID_RE.test(e.a)) return null; out.a = e.a; }
  if (e.b !== undefined) { if (typeof e.b !== 'string' || !FID_RE.test(e.b)) return null; out.b = e.b; }
  if (e.dmg !== undefined) { if (int(e.dmg, 0, 99999) == null) return null; out.dmg = e.dmg; }
  if (e.n !== undefined) { if (int(e.n, -1, 3) == null) return null; out.n = e.n; }
  if (e.side !== undefined) { if (e.side !== null && int(e.side, 0, 3) == null) return null; out.side = e.side; }
  if (e.how !== undefined) { if (typeof e.how !== 'string' || e.how.length > 12) return null; out.how = e.how; }
  return out;
}
/** @param {any} m */
export function validArenaOut(m) {
  if (!m || typeof m !== 'object' || !ARENA_OUT_KINDS.includes(m.k)) return null;
  switch (m.k) {
    case 'qd': return int(m.n, 0, MATCH_QUEUE_MAX) != null && int(m.band, 0, MATCH_BAND_MAX) != null ? { k: 'qd', n: m.n, band: m.band } : null;
    case 'qx': case 'no': return typeof m.m === 'string' && m.m.length <= 80 ? { k: m.k, m: m.m } : null;
    case 'of': case 'go': {
      if (typeof m.o !== 'string' || !ARENA_BOUT_ID_RE.test(m.o)) return null;
      const vs = billOk(m.vs);
      if (!vs) return null;
      const u = m.u === 1 ? { u: 1 } : {};
      if (m.k === 'of') return num(m.until, 1e15) != null ? { k: 'of', o: m.o, vs, until: m.until, ...u } : null;
      return int(m.side, 0, 1) != null ? { k: 'go', o: m.o, side: m.side, vs, ...u } : null;
    }
    case 'live': {
      if (!Array.isArray(m.l) || m.l.length > ARENA_LIVE_MAX) return null;
      const l = [];
      for (const b of m.l) {
        if (!b || typeof b.o !== 'string' || !ARENA_BOUT_ID_RE.test(b.o) || !ARENA_KINDS.includes(b.kind)) return null;
        const ex = b.kind === 'ex';
        if (ex && int(b.h, 0, ARENA_HOUR_MAX) == null) return null;
        const exBill = (v) => (bannerClaim(v?.b) ? { b: v.b } : null);
        const a = ex ? exBill(b.a) : billOk(b.a), z = ex ? exBill(b.b) : b.b ? billOk(b.b) : null;
        if ((!ex && !a) || (!ex && b.b && !z) || int(b.sp, 0, ARENA_SPECTATORS_MAX) == null || num(b.at, 1e15) == null) return null;
        if (b.tier !== undefined && int(b.tier, 0, ARENA_TIERS - 1) == null) return null;
        l.push({ o: b.o, kind: b.kind, ...(ex ? { h: b.h } : {}), ...(a ? { a } : {}), ...(z ? { b: z } : {}), ...(b.tier !== undefined ? { tier: b.tier } : {}), ...(b.u === 1 ? { u: 1 } : {}), sp: b.sp, at: b.at });
      }
      return { k: 'live', l };
    }
    case 'st': {
      if (typeof m.o !== 'string' || !ARENA_BOUT_ID_RE.test(m.o) || !ARENA_KINDS.includes(m.kind)) return null;
      if (m.kind === 'ex' && int(m.h, 0, ARENA_HOUR_MAX) == null) return null;
      if (!ARENA_ST_PHASES.includes(m.ph) || num(m.pa, 1e15) == null || num(m.lim, 1e9) == null) return null;
      if (!Array.isArray(m.f) || m.f.length > 4) return null;
      const f = m.f.map(stFighterOk);
      if (f.some((x) => !x)) return null;
      if (typeof m.me !== 'string' || (m.me !== '' && !FID_RE.test(m.me))) return null;
      /** @type {any} */
      const out = { k: 'st', o: m.o, kind: m.kind, ph: m.ph, pa: m.pa, fa: num(m.fa, 1e15) ?? null, lim: m.lim, f, me: m.me, sp: int(m.sp, 0, ARENA_SPECTATORS_MAX) ?? 0, ...(m.kind === 'ex' ? { h: m.h } : {}), ...(m.kind === 'pvp' && m.u === 1 ? { u: 1 } : {}) };
      if (m.tier !== undefined) { if (int(m.tier, 0, ARENA_TIERS - 1) == null || int(m.bout, 0, ARENA_TIER_BOUTS) == null) return null; Object.assign(out, { tier: m.tier, bout: m.bout }); }
      if (m.res !== undefined && m.res !== null) {
        const r = m.res;
        if (!r || typeof r !== 'object' || (r.side !== null && int(r.side, 0, 3) == null) || typeof r.how !== 'string' || r.how.length > 12) return null;
        out.res = { side: r.side, how: r.how };
      }
      return out;
    }
    case 'ev': {
      if (!Array.isArray(m.e) || m.e.length > 64) return null;
      const e = m.e.map(evOk);
      return e.some((x) => !x) ? null : { k: 'ev', e };
    }
    case 'hp': {
      if (!Array.isArray(m.h) || m.h.length > 4) return null;
      const h = [];
      for (const t of m.h) {
        if (!Array.isArray(t) || t.length !== 3 || typeof t[0] !== 'string' || !FID_RE.test(t[0]) || int(t[1], 0, 99999) == null || int(t[2], 1, 99999) == null) return null;
        h.push([t[0], t[1], t[2]]);
      }
      return { k: 'hp', h };
    }
    case 'mv': {
      const v = [m.x, m.z, m.tx, m.tz].map((q) => num(q, 1e5));
      if (typeof m.i !== 'string' || !/^a[0-3]$/.test(m.i) || v.some((q) => q == null) || num(m.v, 50) == null || m.v < 0 || num(m.at, 1e15) == null) return null;
      return { k: 'mv', i: m.i, x: m.x, z: m.z, tx: m.tx, tz: m.tz, v: m.v, at: m.at };
    }
    case 'atk': {
      if (typeof m.i !== 'string' || !/^a[0-3]$/.test(m.i) || num(m.at, 1e15) == null || num(m.x, 1e5) == null || num(m.z, 1e5) == null) return null;
      if (typeof m.tg !== 'string' || !FID_RE.test(m.tg)) return null;
      if (m.s !== undefined) {
        if (!ARENA_BLOW_SHAPES.includes(m.s) || num(m.yw, 10) == null || num(m.ox, 1e5) == null || num(m.oz, 1e5) == null) return null;
        return { k: 'atk', i: m.i, at: m.at, x: m.x, z: m.z, tg: m.tg, s: m.s, yw: m.yw, ox: m.ox, oz: m.oz };
      }
      return { k: 'atk', i: m.i, at: m.at, x: m.x, z: m.z, tg: m.tg };
    }
    case 'blow': return typeof m.i === 'string' && /^a[0-3]$/.test(m.i) && int(m.d, 0, 9999) != null && typeof m.to === 'string' && /^p[01]$/.test(m.to) ? { k: 'blow', i: m.i, d: m.d, to: m.to } : null;
    case 'rc': return typeof m.r === 'string' && m.r.length <= 640 ? { k: 'rc', r: m.r } : null;
    case 'cr': return (m.c === 1 || m.c === -1) && int(m.n, 1, ARENA_SPECTATORS_MAX) != null ? { k: 'cr', c: m.c, n: m.n } : null;
    case 'sp': return int(m.n, 0, ARENA_SPECTATORS_MAX) != null ? { k: 'sp', n: m.n } : null;
    case 'pss': {
      const mid = (v) => typeof v === 'string' && (v === '' || ARENA_MEMBER_ID_RE.test(v));
      if (typeof m.c !== 'string' || !ARENA_PRIVATE_CODE_RE.test(m.c) || !nameOk(m.hn) || (m.h !== 0 && m.h !== 1)) return null;
      if (!mid(m.hm) || !mid(m.me) || !mid(m.r) || !mid(m.b)) return null;
      if (!Array.isArray(m.m) || m.m.length > ARENA_PRIVATE_MEMBERS_MAX) return null;
      const members = [];
      for (const x of m.m) {
        if (!Array.isArray(x) || x.length !== 6) return null;
        const [id, n, g, here, t, bn] = x;
        if (typeof id !== 'string' || !ARENA_MEMBER_ID_RE.test(id) || !nameOk(n) || (g !== 0 && g !== 1) || (here !== 0 && here !== 1)) return null;
        if (typeof t !== 'string' || (t !== '' && !/^[a-z]{1,24}$/.test(t)) || !(bn === '' || ARENA_BANNERS.includes(bn))) return null;
        members.push([id, n, g, here, t, bn]);
      }
      if (typeof m.o !== 'string' || (m.o !== '' && !ARENA_BOUT_ID_RE.test(m.o))) return null;
      if (typeof m.ph !== 'string' || (m.ph !== '' && !ARENA_ST_PHASES.includes(m.ph))) return null;
      if (!Array.isArray(m.f) || !(m.f.length === 0 || (m.f.length === 2 && m.f.every((v) => typeof v === 'string' && ARENA_MEMBER_ID_RE.test(v))))) return null;
      if (!Array.isArray(m.hist) || m.hist.length > ARENA_PRIVATE_HIST_MAX) return null;
      const hist = [];
      for (const r of m.hist) {
        if (!Array.isArray(r) || r.length !== 4 || !nameOk(r[0]) || !nameOk(r[1]) || int(r[2], -1, 1) == null || typeof r[3] !== 'string' || r[3].length > 12) return null;
        hist.push([r[0], r[1], r[2], r[3]]);
      }
      if (m.lo !== 0 && m.lo !== 1) return null;
      return { k: 'pss', c: m.c, hn: m.hn, hm: m.hm, h: m.h, me: m.me, m: members, r: m.r, b: m.b, o: m.o, ph: m.ph, f: [...m.f], hist, lo: m.lo };
    }
    default: return null;
  }
}

export const ARENA_NO_TEXT = Object.freeze({
  busy: 'You are already in a bout.',
  full: 'The hall is full. Try again in a moment.',
  declined: 'Your opponent declined the bout. Back in the queue.',
  lapsed: 'The bout was not accepted in time.',
  left: 'You left the queue.',
  guest: 'Only registered accounts can fight rated bouts.',
  'no bout': 'That bout is over.',
  'seats full': 'The stands are full.',
  'not yours': 'That bout is not yours to fight.',
  void: 'The bout is void. A fighter never came to the sand.',
  'no contest': 'The bout is void. Both fighters left the sand.',
  'host guest': 'Only a registered account can host a private session.',
  taken: 'That code is already in use. Host again for a new one.',
  'no session': 'No private session has that code.',
  removed: 'The host removed you from this session.',
  'session full': 'That private session is full.',
  locked: 'That private session is locked to new players.',
  'host only': 'Only the session\'s host can do that.',
  'not member': 'Join the session first.',
  'not here': 'That fighter is not here.',
  'guest fighter': 'A guest can watch, but only a registered account can fight.',
  'same fighter': 'Red and Blue must be two different fighters.',
  'bout on': 'A bout is under way. End it first.',
  'no picks': 'Pick a Red and a Blue first.',
  voided: 'The host ended the bout with no result.',
  'has result': 'That bout has its result and will end on its own.',
  closed: 'The host closed the session.',
  ended: 'The private session has ended.',
});
