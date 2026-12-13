// @ts-check
// R5.1 (fix plan 13 WP-30; NET-01, NET-08, NET-13): THE OWNER'S PLAUSIBILITY CHECK ON A PEER'S BLOW. A shared foe lives on
// one client (its owner); a peer's blow on it arrives as a `hit` frame whose number is the striker's word. Before this,
// the owner took any 0..10000 from anywhere in the room. Now each frame meets, at the owner:
//   - reach: the striker's feet (the frame's `p`) and its body as the room streams it (the peer's pose) within its kind's
//     reach of the foe, with the foe's and the striker's movement while the blow was in flight;
//   - rate: the striker's actions a second, a swing or a cast (`q`, the striker's sequence) one action whatever number of
//     bodies it meets, so cleave, volley, area spells and multi-effect casts share one token;
//   - damage: a frame top and a (striker, foe) purse, both from the striker's SIGNED level (`cl`, which the relay stamps
//     on the frame it forwards) - the striker's strike spell level (`lv`) is tied to it too;
//   - boss traits the owner can judge (NET-13): a shaft on a blade-turning foe, any spell on the Magebreaker Sentinel;
//     F3 (M9): a swing by the weapons the relay saw in the striker's hands, a spell by the elements it saw it cast
//     (wire.js hitHandsOf / hitCastMask, bossTraits.js traitShareOf) - the share bounds the blow, not its strike spell.
// Every bound is set so an honest client - an older build that sends no `q` included - always meets it: the tops are
// several times the spellmaker's top at the level, the rate is the client's own HIT_HZ_MAX send gate with seconds of
// jitter, the reach the longest flight of a shaft plus the movement of both bodies. A cheat meets them too, but no longer
// one-shots a foe from across the cell or lands 10000 a frame at level 1.
// Modes: the relay says `pb: 1` on the frame when its `peerBlows` setting is 'enforce' (`/relay peerBlows enforce`);
// otherwise the judge only MEASURES - it counts and logs what enforcing would have refused or clipped and lands the blow
// as before. Pure: the hosts (exteriorFoes.js, dungeonContext.js) lend it positions, the clock and the trait share.
import { HIT_HZ_MAX, HIT_LEVEL_SLACK } from './wire.js';

/** The owner's bound on a frame's `dmg` before this check (exteriorFoes PEER_HIT_DMG_MAX, dungeonContext HIT_DMG_MAX). */
export const PEER_HIT_TOP = 10000;

export const PEER_BLOW = Object.freeze({
  // A striker without a signed level (an older relay, a character with no realm record) is judged as this level.
  levelUnknown: 100,
  // A frame (its blow and its strike spell's share) lands at most frameX spellmaker tops at the striker's level; the
  // (striker, foe) purse refills rateX tops a second and holds depthX. An honest top spell is 3 effects of one top.
  frameX: 4, rateX: 6, depthX: 10,
  // Actions a second (the client's own send gate), the bucket jitterS seconds deep; one action (`q`) is one token for
  // up to groupBodies bodies and bodyWrites writes on each, while its writes arrive within groupMs.
  hz: HIT_HZ_MAX, jitterS: 3, groupMs: 1000, groupBodies: 16, bodyWrites: 6,
  // Reach, metres: a swing (DEFAULT_WEAPON_REACH 2.25 + SPHERE_CAST_RADIUS 0.25, playerWeapon.js WEAPON_REACH); a shaft
  // or a spell (ARROW_FLIGHT_SPEED 33.75 m/s for MISSILE_LIFESPAN_S 8 s = flightS, a chain rider's 6 m on top). slackM
  // for the bodies' radii and a knock. While the blow travels the foe moves (its speed, at most foeMpsMax) for lagS
  // seconds, a shaft's or a spell's flightS more, and the striker runs (runMps): its streamed body lags it poseLagS,
  // and while a shaft flies it may run on from where it loosed.
  meleeM: 2.5, rangedM: 276, flightS: 8, slackM: 3, lagS: 2, poseLagS: 1, foeMpsMax: 30, runMps: 20,
  // A blow on its way through a companion (`al`): reach from the companion's body when the owner holds it, else from
  // the striker's with this leash.
  allyLeashM: 48,
  // Measure-mode console lines at most once in this many ms per reason.
  logMs: 10000,
});

/** One effect at the spellmaker's top at caster level `lv` (magnitude 100 + 100 per level, spellMaker.js SPINNER_RANGES). */
export const spellTopAt = (lv) => 100 + 100 * Math.max(1, Math.trunc(Number(lv) || 1));
/** The striker's level the bounds use: its signed level plus HIT_LEVEL_SLACK (levels gained since the room's hello), or
 *  null when the relay stamped none. @param {unknown} cl */
export const signedLevelTop = (cl) => (Number.isSafeInteger(cl) && /** @type {number} */ (cl) >= 1 ? /** @type {number} */ (cl) + HIT_LEVEL_SLACK : null);
/** The top of one frame's damage for a striker of signed level `cl`. @param {unknown} cl @param {number} [share] */
export const peerFrameTop = (cl, share = 1) => Math.max(1, Math.round(Math.min(PEER_HIT_TOP, PEER_BLOW.frameX * spellTopAt(signedLevelTop(cl) ?? PEER_BLOW.levelUnknown)) * share));
/** A strike spell's level, tied to the striker's signed level. @param {number} lv @param {unknown} cl */
export const peerSpellLevel = (lv, cl) => { const top = signedLevelTop(cl); return top == null ? lv : Math.min(lv, top); };
/** The reach of a blow of `kind` from a body. @param {string} kind */
export const peerReachM = (kind) => (kind === 'melee' ? PEER_BLOW.meleeM : PEER_BLOW.rangedM) + PEER_BLOW.slackM;

const SEQ_BASE = 0x20000000, SEQ_SPAN = 0x1fffffff;
let _seqN = 0, _seqOpen = null;
/**
 * THE BLOW SEQUENCE an outgoing frame carries as `q` when it is not a cast's (a cast keeps its cast id, ENM-16): one
 * number for every frame this client sends in one synchronous run - a swing's every body, its cleave and its riders -
 * and the next run a new one. Drawn far above the cast engine's ids, so the two never meet.
 * @returns {number}
 */
export function blowSeqNow() {
  if (_seqOpen == null) {
    _seqOpen = SEQ_BASE + (_seqN++ % SEQ_SPAN);
    void Promise.resolve().then(() => { _seqOpen = null; });
  }
  return _seqOpen;
}

/** R6.4: a fresh sequence from the same span, kept by one ability use for every beat and arrow it lands. */
export const newBlowSeq = () => SEQ_BASE + (_seqN++ % SEQ_SPAN);
/**
 * R6.4 (Review focus 5): this synchronous run's frames carry `q` - a beat or arrow of the ability use that owns it - so
 * the owner's rate counts a multi-beat use as one action (its later beats ride the same token while they fit the group).
 * @param {unknown} q
 */
export function holdBlowSeq(q) {
  if (!Number.isSafeInteger(q)) return;
  if (_seqOpen == null) void Promise.resolve().then(() => { _seqOpen = null; });
  _seqOpen = /** @type {number} */ (q);
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const v3ok = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

/**
 * @typedef {object} PeerBlow  one frame, as the owner reads it
 * @property {string} from  the striker's id
 * @property {object} foe  the foe record (a key: the purse lives per striker and foe)
 * @property {string} kind  'melee' | 'arrow' | 'spell'
 * @property {number} dmg  the frame's blow
 * @property {unknown} [q]  the striker's action sequence (a cast id or blowSeqNow), absent from older clients
 * @property {unknown} [cl]  the striker's signed level, as the relay stamped it
 * @property {boolean} [enforce]  the relay said `pb: 1`
 * @property {number} now  ms
 * @property {number[]|null} [foeAt]  the foe's feet here
 * @property {number} [foeMps]  the foe's speed
 * @property {number[]|null} [at]  the striker's feet as the frame says (`p`)
 * @property {number[]|null} [pose]  the striker's body as the room streams it
 * @property {number[]|null} [allyAt]  a companion's body, for a blow it struck (`al`)
 * @property {boolean} [ally]  a companion's blow
 * @property {number} [share]  the foe's trait share for this blow (1 none): it scales the blow's top and its cost to the purse
 */
/**
 * @typedef {object} PeerVerdict
 * @property {boolean} ok  false: the frame is refused (enforced reach or rate)
 * @property {number} blow  what the frame's `dmg` lands at
 * @property {(n: number, o?: { round?: boolean }) => number} budget  the frame's strike spell writes (peerFrameBudget's
 *   shape): the frame top less the blow, a damage-over-time round alone; each write also spends the purse
 * @property {(lv: number) => number} level  the strike spell's level
 * @property {string|null} why  the first bound the frame broke (counted in either mode)
 */

/** A purse: refills `rate` a second, holds `depth`. */
function purseSpend(p, n, rate, depth, now) {
  p.left = Math.min(depth, p.left + Math.max(0, now - p.at) / 1000 * rate);
  p.at = now;
  const got = Math.max(0, Math.min(n, p.left));
  p.left -= got;
  return got;
}

/**
 * One owner pool's judge (a pool's foes and its strikers). `log` takes a measure-mode line.
 * @param {{ log?: ((line: string) => void) | null }} [o]
 */
export function createPeerBlowJudge({ log = null } = {}) {
  /** @type {WeakMap<object, Map<string, { left: number, at: number }>>} */
  const purses = new WeakMap();
  /** @type {Map<string, { tokens: number, at: number, q: unknown, qAt: number, bodies: Map<object, number> }>} */
  const meters = new Map();
  const stats = { frames: 0, enforced: 0, refused: 0, clipped: 0, clippedDamage: 0, levelTied: 0, by: /** @type {Record<string, number>} */ ({}) };
  const logged = new Map();
  const note = (why, line, now) => {
    stats.by[why] = (stats.by[why] ?? 0) + 1;
    if (!log) return;
    const last = logged.get(why);
    if (last != null && now - last < PEER_BLOW.logMs) return;
    logged.set(why, now);
    log(line);
  };

  /** The striker's rate: true when its action may land. */
  function rateOk(from, foe, q, now) {
    let m = meters.get(from);
    const cap = PEER_BLOW.hz * PEER_BLOW.jitterS;
    if (!m) { m = { tokens: cap, at: now, q: null, qAt: -Infinity, bodies: new Map() }; meters.set(from, m); if (meters.size > 512) meters.delete(meters.keys().next().value); }
    m.tokens = Math.min(cap, m.tokens + Math.max(0, now - m.at) / 1000 * PEER_BLOW.hz);
    m.at = now;
    const seq = Number.isSafeInteger(q) && /** @type {number} */ (q) > 0 ? q : null;
    if (seq != null && seq === m.q && now - m.qAt <= PEER_BLOW.groupMs) {
      const w = m.bodies.get(foe) ?? 0;
      if ((w > 0 || m.bodies.size < PEER_BLOW.groupBodies) && w < PEER_BLOW.bodyWrites) { m.bodies.set(foe, w + 1); return true; }
    }
    if (m.tokens < 1) return false;
    m.tokens -= 1;
    m.q = seq; m.qAt = now; m.bodies = new Map([[foe, 1]]);
    return true;
  }

  /** The farthest the striker's blow of `kind` may land from where it stood: its reach, the foe's movement while the
   *  blow travels, and a shaft's or spell's flight (the striker running on meanwhile). */
  const reachOf = (kind, foeMps) => {
    const foe = Math.min(PEER_BLOW.foeMpsMax, Math.max(0, Number(foeMps) || 0));
    const flight = kind === 'melee' ? 0 : PEER_BLOW.flightS;
    return peerReachM(kind) + foe * (PEER_BLOW.lagS + flight) + PEER_BLOW.runMps * flight;
  };

  /** @param {PeerBlow} b @returns {PeerVerdict} */
  function judge(b) {
    const { from, foe, kind, now } = b;
    const enforce = b.enforce === true;
    stats.frames++;
    if (enforce) stats.enforced++;
    const dmg = Math.max(0, Number(b.dmg) || 0);
    const share = Number.isFinite(b.share) && /** @type {number} */ (b.share) > 0 ? Math.min(1, /** @type {number} */ (b.share)) : 1;
    const lvTop = signedLevelTop(b.cl);
    const lv = lvTop ?? PEER_BLOW.levelUnknown;
    let why = null;
    // Reach: from the frame's feet and from the body the room streams (either may be absent: an older relay's room, a
    // spell sink that knew no feet); a companion's blow from the companion, else from the striker with a leash.
    const foeAt = v3ok(b.foeAt) ? b.foeAt : null;
    /** @type {[number[], number][]} */
    const anchors = [];
    if (b.ally) {
      if (v3ok(b.allyAt)) anchors.push([/** @type {number[]} */ (b.allyAt), PEER_BLOW.poseLagS * PEER_BLOW.runMps]);
      else if (v3ok(b.pose)) anchors.push([/** @type {number[]} */ (b.pose), PEER_BLOW.poseLagS * PEER_BLOW.runMps + PEER_BLOW.allyLeashM]);
    } else {
      if (v3ok(b.at)) anchors.push([/** @type {number[]} */ (b.at), 0]);
      if (v3ok(b.pose)) anchors.push([/** @type {number[]} */ (b.pose), PEER_BLOW.poseLagS * PEER_BLOW.runMps]);
    }
    if (foeAt) for (const [p, extra] of anchors) {
      const d = /** @type {number} */ (dist(p, foeAt)), top = reachOf(kind, b.foeMps) + extra;
      if (d > top) { why = 'reach'; note('reach', `[peer blows] ${enforce ? 'refused' : 'measure'}: ${from}'s ${kind} from ${d.toFixed(1)} m (reach ${top.toFixed(1)} m)`, now); break; }
    }
    if (!why && !rateOk(from, foe, b.q, now)) { why = 'rate'; note('rate', `[peer blows] ${enforce ? 'refused' : 'measure'}: ${from} past ${PEER_BLOW.hz} actions a second`, now); }
    const refused = enforce && why != null;
    if (refused) stats.refused++;
    // Damage: the frame top, then the purse of this striker on this foe. F3: the trait share bounds the blow alone - the
    // frame's strike spell meets its own element at the sink - so the purse counts a blow at its unresisted worth
    // (blow / share; R5.1's purse of rate x share for a blow) and a strike spell's write at its face.
    const spellTop = spellTopAt(lv);
    const frameTop = peerFrameTop(b.cl), blowTop = peerFrameTop(b.cl, share);
    const rate = PEER_BLOW.rateX * spellTop, depth = PEER_BLOW.depthX * spellTop;
    let byFoe = purses.get(foe);
    if (!byFoe) { byFoe = new Map(); purses.set(foe, byFoe); }
    let purse = byFoe.get(from);
    if (!purse) { purse = { left: depth, at: now }; byFoe.set(from, purse); }
    const plain = Math.min(PEER_HIT_TOP, dmg);
    const capped = Math.min(plain, blowTop);
    const worth = capped / share, spent = refused ? 0 : purseSpend(purse, worth, rate, depth, now);
    const paid = refused ? 0 : spent >= worth ? capped : spent * share;
    if (!refused && paid < plain) {
      const kindWhy = capped < plain ? 'frame' : 'purse';
      why ??= kindWhy;
      stats.clipped++; stats.clippedDamage += plain - paid;
      note(kindWhy, `[peer blows] ${enforce ? 'clipped' : 'measure'}: ${from}'s ${kind} of ${Math.round(plain)} -> ${Math.round(paid)} (level ${lvTop ?? 'unsigned'}, ${kindWhy})`, now);
    }
    const blow = enforce ? paid : plain;
    // The frame's strike spell: inside what the frame top leaves (enforce) or today's PEER_HIT_TOP (measure); each write
    // spends the purse, a damage-over-time round only its own top.
    let left = Math.max(0, (enforce ? frameTop : PEER_HIT_TOP) - blow);
    const budget = (n, o) => {
      const want = Math.max(0, Number(n) || 0);
      if (o?.round) return Math.min(want, enforce ? frameTop : PEER_HIT_TOP);
      const d = Math.min(want, left);
      left -= d;
      const spent = purseSpend(purse, d, rate, depth, now);
      if (spent < d) { stats.clipped++; stats.clippedDamage += d - spent; note('purse', `[peer blows] ${enforce ? 'clipped' : 'measure'}: ${from}'s strike spell write of ${Math.round(d)} -> ${Math.round(spent)}`, now); }
      return enforce ? spent : d;
    };
    const level = (sent) => {
      const tied = peerSpellLevel(sent, b.cl);
      if (tied < sent) { stats.levelTied++; note('level', `[peer blows] ${enforce ? 'tied' : 'measure'}: ${from}'s strike spell at level ${sent}, signed ${lvTop}`, now); }
      return enforce ? tied : sent;
    };
    return { ok: !refused, blow, budget, level, why };
  }
  return { judge, stats, reset: () => { meters.clear(); logged.clear(); Object.assign(stats, { frames: 0, enforced: 0, refused: 0, clipped: 0, clippedDamage: 0, levelTied: 0, by: {} }); } };
}
