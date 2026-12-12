// @ts-check
// THE THRONE ROOM, the rules (Legend chapter 10, src/quests/files/LG10.js). Pure: no world, no renderer. The host
// (rodneyHost.js) steps them and draws what they say; the staging is rodneyShow.js.
//
// Rodney rules Cromwark from a throne room his staff, Nyxaratah, rebuilds every little while into the places the
// player has already been. Only the Wabbajack, his first weapon, can reach him through Nyxaratah's ward:
// - The ward stands round the throne in WARD hoops of light. A player holding the Wabbajack swings it at Rodney to
//   loose it; what it does is the Wabbajack's choice (LOOSE_TABLE): mostly it cracks a hoop, sometimes two, sometimes
//   it rebuilds the room early, turns his court into rats, laughs at its holder, or mends a hoop. Two loosings in a row
//   that crack nothing make the third a crack.
// - Holding the staff turns its holder: after TURN_S in hand it hurts them and goes back to Selantha. So it is passed
//   hand to hand: Selantha keeps it by the way in, and the ally of the room (Odile on her stage, a crossbowman of
//   Hale's Post at the gate) takes it too. Standing beside a holder for GIVE_S takes it or gives it back.
// - Rodney looses bolts down the hall at the player. His court of monsters comes out of the walls at them.
// - Every room brings its own danger back: the inn's tables fly, the stage's floor keeps the verse in rings, the orrery
//   turns overhead (do not look up), the mine's roof comes down, and at Hale's Post the garrison shoots his court.
// - With the last hoop gone, Nyxaratah is bare; one more loosing and the two staves meet. Nyxaratah cracks, and Rodney
//   is a man again. The player chooses what becomes of him by striking one of three things: the Guild's banner, the
//   reeve's lantern, or his own cracked throne (left to the castle).
// Every number here is unplaytested.
import { inZone } from '../sifrit/sifritScript.js';

export const RODNEY_IDS = Object.freeze({ stage: 'rodney', id: 0x7fffef00, block: 'THRONERM.RDB', blockIndex: 901600, salt: 21, name: 'The Throne Room' });

export const HALL_CENTRE = Object.freeze([32, 0, 32]);
export const HALL_R = 15;
/** How far from the middle the player may stand (the walls are just past it). */
export const WALK_R = 14;
export const THRONE = Object.freeze([32, 0, 20.6]);
export const DAIS_R = 3.4;
export const DAIS_H = 0.42;
/** Where Rodney stands before his throne, and where he kneels once he is a man again. */
export const RODNEY_AT = Object.freeze([32, DAIS_H, 22.2]);
export const KNEEL_AT = Object.freeze([32, 0, 25.4]);
export const HALL_ARRIVE = Object.freeze([32, 0, 43.6]);
export const HALL_ARRIVE_YAW = Math.PI;
export const HALL_EXIT_AT = Object.freeze([32, 0, 32 + HALL_R + 0.6]);
export const HALL_EXIT = Object.freeze({ w: 2.6, h: 3.4 });
export const SELANTHA_AT = Object.freeze([29.2, 0, 41.2]);

const C = HALL_CENTRE;
const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// ---- the rooms the staff rebuilds.
/** @typedef {'court'|'inn'|'stage'|'orrery'|'mine'|'gate'} Room */
export const ROOMS = Object.freeze(/** @type {Room[]} */ (['inn', 'stage', 'orrery', 'mine', 'gate']));
export const COURT_S = 14;
export const ROOM_S = 34;
export const REBUILD_S = 3;
/** Where each room's ally stands (none in the inn, the orrery or the mine). */
export const ALLIES = Object.freeze(/** @type {Partial<Record<Room, readonly number[]>>} */ ({
  stage: Object.freeze([40.4, 0, 30.4]),
  gate: Object.freeze([23.6, 0, 30.4]),
}));

// ---- Nyxaratah's ward and the Wabbajack.
export const WARD = 6;
export const TAKE_R = 1.9;
export const GIVE_S = 0.8;
export const TURN_S = 16;
export const TURN_WARN = 11;
export const TURN_DECAY = 2;
export const TURN_HURT = 0.15;
export const LOOSE_R = 17;
export const LOOSE_CONE = 0.86;
export const LOOSE_COOL = 4.5;
export const LOOSE_READY = 1.5;
/** What a loosing does, by weight. */
export const LOOSE_TABLE = Object.freeze([
  Object.freeze({ what: 'crack', w: 40 }),
  Object.freeze({ what: 'deep', w: 18 }),
  Object.freeze({ what: 'rebuild', w: 12 }),
  Object.freeze({ what: 'rats', w: 12 }),
  Object.freeze({ what: 'laugh', w: 10 }),
  Object.freeze({ what: 'mend', w: 8 }),
]);
export const PITY = 2;
export const LAUGH_TURN = 6;

// ---- Rodney's bolts.
export const BOLT = Object.freeze({ every: 5.5, faster: 0.5, min: 3.5, bare: 3.2, warn: 1.3, halfW: 1.0, len: 30, hurt: 0.1, slayers: 0.6 });

// ---- his court.
export const COURT = Object.freeze({ first: 8, every: 14, gate: 7, max: 3, speed: 2.0, biteR: 1.3, biteS: 1.5, hurt: 0.05, hits: 2, spawnR: 13 });
export const ARCHER_S = 3.5;

// ---- each room's danger.
export const FLING = Object.freeze({ every: 3.2, r: 1.7, warn: 1.4, hurt: 0.08, spread: 4 });
export const VERSE = Object.freeze({ every: 2.6, bands: Object.freeze([3, 6, 9, 12]), half: 1.5, warn: 1.6, hurt: 0.09 });
export const SKY = Object.freeze({ every: 9, warn: 1.6, turn: 3.5, up: 0.35, tick: 0.5, hurt: 0.04, starEvery: 2.5, starR: 2, starWarn: 1.5, starHurt: 0.08 });
export const CAVE = Object.freeze({ every: 3.4, halfArc: 0.38, warn: 1.7, hurt: 0.12 });

// ---- the end.
export const MEET_S = 9;
export const ABOVE_AT = 4;
export const FATES = Object.freeze(/** @type {const} */ (['guild', 'city', 'left']));
/** What is struck to choose each fate: the Guild's banner, the reeve's lantern, his cracked throne. */
export const FATE_AT = Object.freeze({
  guild: Object.freeze([28.2, 0, 24.2]),
  city: Object.freeze([35.8, 0, 24.2]),
  left: Object.freeze([THRONE[0], 0, THRONE[2] + 0.6]),
});
export const END_S = 26;
export const END_LINES_AT = Object.freeze([1, 6, 11, 16, 21]);

export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

/** @typedef {'court'|'bare'|'meet'|'fate'|'end'|'done'} Phase */
/** @typedef {'selantha'|'me'|'ally'} Holder */
/**
 * @typedef {{ id: string, shape: 'circle'|'donut'|'cone'|'line', at: number[], yaw?: number, r?: number, rIn?: number, rOut?: number,
 *   halfArc?: number, len?: number, halfW?: number, show: number, land: number, hurt: number, kind: string }} Warning
 * @typedef {{ p: number[], hits: number, biteAt: number, k: number }} Courtier
 * @typedef {{ phase: Phase, t: number, at: number, room: Room, roomAt: number, prevRoom: Room, rooms: number, ward: number,
 *   holder: Holder, turn: number, heldS: number, give: number, looseAt: number, dry: number, loosed: number,
 *   warnings: Warning[], boltAt: number, hazardAt: number, starAt: number, skyAt: number, turning: number, upAt: number,
 *   court: Courtier[], courtAt: number, archerAt: number, made: number, fate: string | null, slayers: boolean,
 *   lastLoose: string | null, n: number }} Throne
 * @typedef {{ kind: string, at?: number[], n?: number, hurt?: number, room?: string, what?: string, warning?: Warning, fate?: string, k?: number, why?: string }} ThroneEvent
 */

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH, cone = STRIKE_CONE) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= cone ? d : Infinity;
}

/** A new fight. `slayers` is whether Veyl's Mageslayers came (they blunt Rodney's bolts). */
export function newThrone({ slayers = false } = {}) {
  /** @type {Throne} */
  const f = {
    phase: 'court', t: 0, at: 0, room: 'court', roomAt: -99, prevRoom: 'court', rooms: 0, ward: WARD,
    holder: 'selantha', turn: 0, heldS: 0, give: 0, looseAt: -99, dry: 0, loosed: 0,
    warnings: [], boltAt: 3, hazardAt: 0, starAt: 0, skyAt: 0, turning: 0, upAt: 0,
    court: [], courtAt: COURT.first, archerAt: ARCHER_S, made: 0, fate: null, slayers, lastLoose: null, n: 0,
  };
  return f;
}

/** The room after `room` in the staff's order. */
export const nextRoom = (/** @type {Room} */ room) => ROOMS[(ROOMS.indexOf(room) + 1) % ROOMS.length];
/** Who stands with the room's ally, if any. */
export const allyAt = (/** @type {Throne} */ f) => ALLIES[f.room] ?? null;
/** How far through its turning the holder is (0 to 1). */
export const turnFrac = (/** @type {Throne} */ f) => Math.min(1, f.turn / TURN_S);
/** How long between Rodney's bolts now. */
export const boltEvery = (/** @type {Throne} */ f) => (f.phase === 'bare' ? BOLT.bare : Math.max(BOLT.min, BOLT.every - BOLT.faster * Math.floor((WARD - f.ward) / 2)));
/** Whether the sky is turning (the orrery). */
export const skyTurning = (/** @type {Throne} */ f) => f.room === 'orrery' && f.turning > 0;
const fighting = (/** @type {Throne} */ f) => f.phase === 'court' || f.phase === 'bare';

function warn(/** @type {Throne} */ f, /** @type {Omit<Warning, 'id'|'show'|'land'> & { warn: number }} */ w, /** @type {ThroneEvent[]} */ ev) {
  const { warn: lead, ...rest } = w;
  f.n += 1;
  /** @type {Warning} */ const z = { ...rest, id: `rodney-${rest.kind}-${f.n}`, show: f.t, land: f.t + lead };
  f.warnings.push(z);
  ev.push({ kind: 'warn', warning: z });
}

/** The staff rebuilds the hall into `room`. */
function rebuild(/** @type {Throne} */ f, /** @type {Room} */ room, /** @type {ThroneEvent[]} */ ev) {
  f.prevRoom = f.room; f.room = room; f.roomAt = f.t; f.rooms += 1;
  f.hazardAt = f.t + REBUILD_S + 0.5; f.skyAt = f.t + REBUILD_S + 2; f.starAt = f.t + REBUILD_S + 1; f.turning = 0;
  f.archerAt = f.t + REBUILD_S + ARCHER_S;
  // A room's ally cannot hold the staff once their room is gone: it goes back to Selantha.
  if (f.holder === 'ally' && !ALLIES[room]) { f.holder = 'selantha'; ev.push({ kind: 'staffBack', why: 'room' }); }
  ev.push({ kind: 'rebuild', room });
}

function roomsStep(/** @type {Throne} */ f, /** @type {ThroneEvent[]} */ ev) {
  if (f.phase !== 'court') return;
  const due = f.room === 'court' ? COURT_S : f.roomAt + ROOM_S;
  if (f.t >= due) rebuild(f, f.room === 'court' ? ROOMS[0] : nextRoom(f.room), ev);
}

function staffStep(/** @type {Throne} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {ThroneEvent[]} */ ev) {
  if (f.holder === 'me') {
    f.turn += dt; f.heldS += dt;
    if (f.turn >= TURN_WARN && f.turn - dt < TURN_WARN) ev.push({ kind: 'turning' });
    if (f.turn >= TURN_S) {
      f.holder = 'selantha'; f.turn = 0; f.heldS = 0; f.give = 0;
      ev.push({ kind: 'turned', hurt: TURN_HURT });
      return;
    }
  } else f.turn = Math.max(0, f.turn - TURN_DECAY * dt);
  // Standing beside a holder for a moment takes the staff, or gives it back.
  const ally = allyAt(f);
  const near = me && (flat(me, SELANTHA_AT) <= TAKE_R ? 'selantha' : ally && flat(me, ally) <= TAKE_R ? 'ally' : null);
  if (!near || (f.holder !== 'me' && f.holder !== near)) { f.give = 0; return; }
  f.give += dt;
  if (f.give < GIVE_S) return;
  f.give = -Infinity;
  if (f.holder === 'me') { f.holder = /** @type {Holder} */ (near); f.heldS = 0; ev.push({ kind: 'gave', why: near }); }
  else { f.holder = 'me'; f.heldS = 0; ev.push({ kind: 'took', why: near }); }
}

/** Resets the stand-beside timer once the player steps away, so one stand does one hand-over. */
function giveReset(/** @type {Throne} */ f, /** @type {number[] | null} */ me) {
  const ally = allyAt(f);
  const near = me && (flat(me, SELANTHA_AT) <= TAKE_R || (ally && flat(me, ally) <= TAKE_R));
  if (!near && f.give === -Infinity) f.give = 0;
}

function boltsStep(/** @type {Throne} */ f, /** @type {number[] | null} */ me, /** @type {ThroneEvent[]} */ ev) {
  if (!fighting(f) || f.t < f.boltAt) return;
  f.boltAt = f.t + boltEvery(f);
  const from = RODNEY_AT, to = me ?? HALL_ARRIVE;
  const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
  warn(f, { kind: 'bolt', shape: 'line', at: [from[0], from[2]], yaw, len: BOLT.len, halfW: BOLT.halfW, hurt: BOLT.hurt * (f.slayers ? BOLT.slayers : 1), warn: BOLT.warn }, ev);
}

function hazardsStep(/** @type {Throne} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {number} */ pitch, /** @type {ThroneEvent[]} */ ev) {
  if (!fighting(f) || f.t - f.roomAt < REBUILD_S) return;
  const p = me ?? HALL_ARRIVE;
  if (f.room === 'inn' && f.t >= f.hazardAt) {
    f.hazardAt = f.t + FLING.every;
    warn(f, { kind: 'fling', shape: 'circle', at: [p[0], p[2]], r: FLING.r, hurt: FLING.hurt, warn: FLING.warn }, ev);
    const a = rand() * Math.PI * 2, d = 1.5 + rand() * (FLING.spread - 1.5);
    warn(f, { kind: 'fling', shape: 'circle', at: [p[0] + Math.cos(a) * d, p[2] + Math.sin(a) * d], r: FLING.r, hurt: FLING.hurt, warn: FLING.warn + 0.3 }, ev);
  } else if (f.room === 'stage' && f.t >= f.hazardAt) {
    f.hazardAt = f.t + VERSE.every;
    // The verse's ring falls on the band the player stands in, or the next one out on every other verse.
    const d = flat(p, C);
    let k = 0;
    VERSE.bands.forEach((b, i) => { if (Math.abs(b - d) < Math.abs(VERSE.bands[k] - d)) k = i; });
    if (rand() < 0.35) k = (k + 1) % VERSE.bands.length;
    const r = VERSE.bands[k];
    warn(f, { kind: 'verse', shape: 'donut', at: [C[0], C[2]], rIn: r - VERSE.half, rOut: r + VERSE.half, hurt: VERSE.hurt, warn: VERSE.warn }, ev);
  } else if (f.room === 'orrery') {
    if (f.turning <= 0 && f.t >= f.skyAt) {
      f.skyAt = f.t + SKY.every;
      f.turning = SKY.warn + SKY.turn; f.upAt = f.t + SKY.warn;
      ev.push({ kind: 'skyWarn' });
    }
    if (f.turning > 0) {
      const before = f.turning;
      f.turning -= dt;
      if (before > SKY.turn && f.turning <= SKY.turn) ev.push({ kind: 'skyTurns' });
      if (f.turning <= 0) ev.push({ kind: 'skyStill' });
      // Looking up while it turns: it looks back.
      if (f.turning > 0 && f.turning <= SKY.turn && pitch > SKY.up && f.t >= f.upAt) { f.upAt = f.t + SKY.tick; ev.push({ kind: 'lookedUp', hurt: SKY.hurt }); }
    }
    if (f.t >= f.starAt) {
      f.starAt = f.t + SKY.starEvery;
      warn(f, { kind: 'star', shape: 'circle', at: [p[0], p[2]], r: SKY.starR, hurt: SKY.starHurt, warn: SKY.starWarn }, ev);
    }
  } else if (f.room === 'mine' && f.t >= f.hazardAt) {
    f.hazardAt = f.t + CAVE.every;
    const mine = Math.atan2(p[0] - C[0], p[2] - C[2]);
    warn(f, { kind: 'cave', shape: 'cone', at: [C[0], C[2]], yaw: mine, r: HALL_R, halfArc: CAVE.halfArc, hurt: CAVE.hurt, warn: CAVE.warn }, ev);
    const other = mine + Math.PI * (0.5 + rand());
    warn(f, { kind: 'cave', shape: 'cone', at: [C[0], C[2]], yaw: other, r: HALL_R, halfArc: CAVE.halfArc, hurt: CAVE.hurt, warn: CAVE.warn + 0.4 }, ev);
  }
}

function landStep(/** @type {Throne} */ f, /** @type {number[] | null} */ me, /** @type {ThroneEvent[]} */ ev) {
  f.warnings = f.warnings.filter((z) => {
    if (f.t < z.land) return true;
    const inside = !!me && inZone(/** @type {any} */ (z), me[0], me[2]);
    ev.push({ kind: 'land', warning: z, hurt: inside ? z.hurt : 0, at: [z.at[0], 0, z.at[1]] });
    return false;
  });
}

function courtStep(/** @type {Throne} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {ThroneEvent[]} */ ev) {
  if (!fighting(f)) return;
  const every = f.room === 'gate' ? COURT.gate : COURT.every;
  if (f.t >= f.courtAt) {
    f.courtAt = f.t + every;
    if (f.court.length < COURT.max && f.phase === 'court') {
      // Out of the walls, anywhere but the way in.
      const a = Math.PI * (0.65 + rand() * 1.7) + Math.PI / 2, k = f.made % 2;
      const p = [C[0] + Math.sin(a) * COURT.spawnR, 0, C[2] + Math.cos(a) * COURT.spawnR];
      f.made += 1;
      f.court.push({ p, hits: 0, biteAt: 0, k });
      ev.push({ kind: 'courtier', at: [...p], k });
    }
  }
  // At Hale's Post the garrison fires on his court.
  if (f.room === 'gate' && f.t - f.roomAt >= REBUILD_S && f.t >= f.archerAt) {
    f.archerAt = f.t + ARCHER_S;
    const c = f.court[0];
    if (c) { c.hits += 1; ev.push({ kind: 'shot', at: [...c.p] }); if (c.hits >= COURT.hits) { f.court.shift(); ev.push({ kind: 'courtierDown', at: [...c.p] }); } }
  }
  if (!me) return;
  for (const c of f.court) {
    const d = flat(c.p, me);
    if (d <= COURT.biteR) { if (f.t >= c.biteAt) { c.biteAt = f.t + COURT.biteS; ev.push({ kind: 'bite', hurt: COURT.hurt, at: [...c.p] }); } continue; }
    const s = Math.min(d - COURT.biteR * 0.8, COURT.speed * dt);
    c.p[0] += ((me[0] - c.p[0]) / d) * s; c.p[2] += ((me[2] - c.p[2]) / d) * s;
  }
}

/** The staves meet: Nyxaratah cracks, and Rodney is a man again. */
function meet(/** @type {Throne} */ f, /** @type {ThroneEvent[]} */ ev) {
  f.phase = 'meet'; f.t = 0; f.warnings = []; f.court = []; f.holder = 'selantha'; f.turn = 0;
  ev.push({ kind: 'meet' });
}

/** What the Wabbajack does when loosed: drawn from LOOSE_TABLE, with a crack guaranteed after PITY dry loosings. */
export function looseOutcome(/** @type {Throne} */ f, /** @type {() => number} */ rand) {
  if (f.dry >= PITY) return 'crack';
  const total = LOOSE_TABLE.reduce((s, o) => s + o.w, 0);
  let x = rand() * total;
  for (const o of LOOSE_TABLE) { if (x < o.w) return o.what; x -= o.w; }
  return 'crack';
}

function loose(/** @type {Throne} */ f, /** @type {() => number} */ rand, /** @type {ThroneEvent[]} */ ev) {
  f.looseAt = f.t; f.loosed += 1;
  if (f.phase === 'bare') { ev.push({ kind: 'loose', what: 'meet' }); meet(f, ev); return; }
  const what = looseOutcome(f, rand);
  f.lastLoose = what;
  ev.push({ kind: 'loose', what });
  if (what === 'crack' || what === 'deep') {
    const n = what === 'deep' ? 2 : 1;
    f.dry = 0;
    for (let i = 0; i < n && f.ward > 0; i++) { f.ward -= 1; ev.push({ kind: 'crack', n: f.ward }); }
    if (f.ward <= 0) { f.phase = 'bare'; f.boltAt = Math.min(f.boltAt, f.t + 2); ev.push({ kind: 'bare' }); }
    return;
  }
  f.dry += 1;
  if (what === 'rebuild') rebuild(f, f.room === 'court' ? ROOMS[0] : nextRoom(f.room), ev);
  else if (what === 'rats') { for (const c of f.court) ev.push({ kind: 'rat', at: [...c.p] }); f.court = []; }
  else if (what === 'laugh') f.turn = Math.min(TURN_S - 0.5, f.turn + LAUGH_TURN);
  else if (what === 'mend' && f.ward < WARD) { f.ward += 1; ev.push({ kind: 'mend', n: f.ward }); }
}

/**
 * The fight's step.
 * @param {Throne} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand
 * @param {number} [pitch] how far the player looks up (radians) @returns {ThroneEvent[]}
 */
export function throneStep(f, dt, me, rand, pitch = 0) {
  /** @type {ThroneEvent[]} */ const ev = [];
  f.t += dt; f.at += dt;
  if (fighting(f)) {
    roomsStep(f, ev);
    giveReset(f, me);
    staffStep(f, dt, me, ev);
    boltsStep(f, me, ev);
    hazardsStep(f, dt, me, rand, pitch, ev);
    courtStep(f, dt, me, rand, ev);
    landStep(f, me, ev);
  } else if (f.phase === 'meet') {
    if (f.t >= ABOVE_AT && f.t - dt < ABOVE_AT) ev.push({ kind: 'above' });
    if (f.t >= MEET_S) { f.phase = 'fate'; f.t = 0; ev.push({ kind: 'fate' }); }
  } else if (f.phase === 'end' && f.t >= END_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  return ev;
}

/** Chooses Rodney's fate. */
function choose(/** @type {Throne} */ f, /** @type {string} */ fate, /** @type {ThroneEvent[]} */ ev) {
  f.fate = fate; f.phase = 'end'; f.t = 0;
  ev.push({ kind: 'chosen', fate });
}

/** A player's blow: loosing the Wabbajack at Rodney, on one of his court, on his ward, or (at the end) on a fate. */
export function swing(/** @type {Throne} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {() => number} */ rand = Math.random) {
  /** @type {ThroneEvent[]} */ const ev = [];
  if (f.phase === 'fate') {
    /** @type {Array<{ d: number, fate: string }>} */ const hits = [];
    for (const fate of FATES) { const p = FATE_AT[fate], r = reaches(eye, fwd, [p[0], 1.2, p[2]], STRIKE_REACH + 0.6); if (r < Infinity) hits.push({ d: r, fate }); }
    const hit = hits.sort((a, b) => a.d - b.d)[0];
    if (hit) choose(f, hit.fate, ev);
    return ev;
  }
  if (!fighting(f)) return ev;
  /** @type {Array<{ d: number, what: string, c?: Courtier }>} */
  const hits = [];
  for (const c of f.court) { const r = reaches(eye, fwd, [c.p[0], 1, c.p[2]]); if (r < Infinity) hits.push({ d: r, what: 'courtier', c }); }
  const him = [RODNEY_AT[0], RODNEY_AT[1] + 1, RODNEY_AT[2]];
  if (f.holder === 'me' && f.heldS >= LOOSE_READY && f.t - f.looseAt >= LOOSE_COOL) { const r = reaches(eye, fwd, him, LOOSE_R, LOOSE_CONE); if (r < Infinity) hits.push({ d: r, what: 'loose' }); }
  else { const r = reaches(eye, fwd, him, DAIS_R + STRIKE_REACH); if (r < Infinity) hits.push({ d: r, what: 'ward' }); }
  const hit = hits.sort((a, b) => a.d - b.d)[0];
  if (!hit) return ev;
  if (hit.what === 'courtier' && hit.c) {
    const c = hit.c;
    c.hits += 1;
    ev.push({ kind: 'courtierHit', at: [...c.p] });
    if (c.hits >= COURT.hits) { f.court = f.court.filter((x) => x !== c); ev.push({ kind: 'courtierDown', at: [...c.p] }); }
  } else if (hit.what === 'loose') loose(f, rand, ev);
  else ev.push({ kind: 'warded', at: [...RODNEY_AT], why: f.holder === 'me' ? 'gathering' : 'bare-hands' });
  return ev;
}

/**
 * For the probe: `room` rebuilds the next room now (or a room's name, that room), `take` puts the staff in the player's
 * hands ready to loose, `crack` cracks a hoop, `bare` cracks them all, `meet` meets the staves, `courtier` sends one,
 * and `guild`, `city` or `left` chooses his fate.
 */
export function skipTo(/** @type {Throne} */ f, /** @type {string} */ part, /** @type {() => number} */ rand = Math.random) {
  /** @type {ThroneEvent[]} */ const ev = [];
  if (fighting(f)) {
    if (part === 'room') rebuild(f, f.room === 'court' ? ROOMS[0] : nextRoom(f.room), ev);
    else if (/** @type {readonly string[]} */ (ROOMS).includes(part)) rebuild(f, /** @type {Room} */ (part), ev);
    else if (part === 'take') { f.holder = 'me'; f.heldS = LOOSE_READY; f.looseAt = -99; ev.push({ kind: 'took', why: 'selantha' }); }
    else if (part === 'crack' || part === 'bare') {
      const n = part === 'bare' ? f.ward : 1;
      for (let i = 0; i < n && f.ward > 0; i++) { f.ward -= 1; ev.push({ kind: 'crack', n: f.ward }); }
      if (f.ward <= 0 && f.phase === 'court') { f.phase = 'bare'; ev.push({ kind: 'bare' }); }
    } else if (part === 'meet') { if (f.phase === 'court') { f.ward = 0; f.phase = 'bare'; } loose(f, rand, ev); }
    else if (part === 'courtier') f.courtAt = f.t;
  } else if (f.phase === 'meet' && /** @type {readonly string[]} */ (FATES).includes(part)) { f.phase = 'fate'; choose(f, part, ev); }
  else if (f.phase === 'fate' && /** @type {readonly string[]} */ (FATES).includes(part)) choose(f, part, ev);
  return ev;
}

// The template form `legend.rodney.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const RODNEY_TEXT = Object.freeze({
  enter: Object.freeze(['Ilsabet\'s people lead you up the servants\' stair and into the throne room of Cromwark. His court are monsters dressed as nobles, and on the throne, smiling, Rodney waits with Nyxaratah across his knees. "At last," he says. "Someone came."', 'legend.rodney.enter']),
  hint: Object.freeze(['Take the Wabbajack from Selantha and swing it at Rodney to crack his ward. Hand it back before it changes you. Each room the staff builds brings back that place\'s danger.', 'legend.rodney.hint']),
  selantha: Object.freeze(['Selantha holds out the Wabbajack. "It still knows his name. Don\'t hold it for long."', 'legend.rodney.selantha']),
  took: Object.freeze(['The Wabbajack is warm in your hands, and it is laughing.', 'legend.rodney.took']),
  gave: Object.freeze(['You hand the staff on. Its laughter follows it.', 'legend.rodney.gave']),
  turning: Object.freeze(['The Wabbajack whispers your name backwards. Hand it on.', 'legend.rodney.turning']),
  turned: Object.freeze(['The staff twists in your grip, and for a moment you are something else. Selantha takes it back.', 'legend.rodney.turned']),
  staffBack: Object.freeze(['The room your ally stood in is gone, and the Wabbajack is back in Selantha\'s hands.', 'legend.rodney.staffBack']),
  warded: Object.freeze(['Nyxaratah\'s ward turns the blow aside. Only the Wabbajack can reach him.', 'legend.rodney.warded']),
  crack: Object.freeze(['A ring of the ward cracks and falls.', 'legend.rodney.crack']),
  deep: Object.freeze(['The Wabbajack bites deep: two rings fall at once.', 'legend.rodney.deep']),
  rebuild: Object.freeze(['The Wabbajack shrugs, and the hall changes early.', 'legend.rodney.rebuild']),
  rats: Object.freeze(['The Wabbajack decides his court would make better rats. It\'s right.', 'legend.rodney.rats']),
  laugh: Object.freeze(['The Wabbajack just laughs, and you feel it in your bones. Nothing else happens.', 'legend.rodney.laugh']),
  mend: Object.freeze(['The Wabbajack mends a ring of the ward, just for fun. Rodney laughs along with it.', 'legend.rodney.mend']),
  bare: Object.freeze(['The last ring falls, and nothing guards Nyxaratah now. Swing the Wabbajack at him once more.', 'legend.rodney.bare']),
  court: Object.freeze(['His court comes out of the walls: monsters in fine clothes.', 'legend.rodney.court']),
  rodney1: Object.freeze(['"Do you know what they called me at the Guild? The clerk. Now they\'ll call me something else."', 'legend.rodney.rodney1']),
  rodney2: Object.freeze(['"Every room you walked through, I was there first. I made them. You were only visiting."', 'legend.rodney.rodney2']),
  rodney3: Object.freeze(['"Say my name. Somebody, say my name!"', 'legend.rodney.rodney3']),
  inn: Object.freeze(['The hall turns into a coaching inn, and the tables lift off the floor.', 'legend.rodney.inn']),
  innBadge: Object.freeze(['A Fighters Guild badge like the one you carry hangs on the inn\'s board. James stopped here.', 'legend.rodney.innBadge']),
  stage: Object.freeze(['The hall turns into Odile\'s stage, and Odile Thrane is on it, singing against him. Rings spread across the floor in time with her song.', 'legend.rodney.stage']),
  orrery: Object.freeze(['The hall turns into Corvin\'s orrery, with the rings turning overhead. You remember his warning: don\'t look up while it turns.', 'legend.rodney.orrery']),
  mine: Object.freeze(['The hall turns into Hulda\'s deep hall, with her crew\'s names on the walls, and the roof starts to come down.', 'legend.rodney.mine']),
  gate: Object.freeze(['The hall turns into Hale\'s Post, with the garrison up on its wall. "Who holds the road?" they call, and their crossbows open up on his court.', 'legend.rodney.gate']),
  gateGuild: Object.freeze(['The crossbowmen wear the Guild\'s colours now. You told Edrin the Guild holds the road.', 'legend.rodney.gateGuild']),
  gateMe: Object.freeze(['The crossbowmen look to you. You told Edrin you hold the road.', 'legend.rodney.gateMe']),
  slayers: Object.freeze(['Veyl\'s Mageslayers stand around the edges of the hall with their Sentinels. With them smothering his magic, Rodney\'s bolts come weak and slow.', 'legend.rodney.slayers']),
  meet1: Object.freeze(['The Wabbajack and Nyxaratah meet. For a moment, both staves laugh.', 'legend.rodney.meet1']),
  meet2: Object.freeze(['Then Nyxaratah cracks from end to end.', 'legend.rodney.meet2']),
  above: Object.freeze(['For a moment the light above the castle dims, and something far overhead seems to turn away, disappointed. Then it\'s gone.', 'legend.rodney.above']),
  small: Object.freeze(['Rodney is only a man now, small, in clothes too fine for him. Nobody in the hall says his name.', 'legend.rodney.small']),
  fate: Object.freeze(['What happens to him is up to you. Strike the Guild\'s banner, the reeve\'s lantern, or his cracked throne.', 'legend.rodney.fate']),
  guild1: Object.freeze(['Selantha takes him by the arm. "The Guild will keep you, Rodney. You will write it all down, every room."', 'legend.rodney.guild1']),
  city1: Object.freeze(['Ilsabet\'s people come into the hall with their lanterns. The reeve looks at him for a long time. "We\'ll feed you. And you\'ll see us, every day."', 'legend.rodney.city1']),
  left1: Object.freeze(['You turn your back on him. The castle starts to come apart, and Rodney sits down on the steps of his throne to wait for it.', 'legend.rodney.left1']),
  end2: Object.freeze(['The barrier thins over Cromwark. Ysmay\'s door stands open on a grey morning.', 'legend.rodney.end2']),
  end3: Object.freeze(['Selantha puts the Wabbajack back in its case. It has stopped laughing, for now.', 'legend.rodney.end3']),
  end4: Object.freeze(['"Write the last page," she says. "The first true account of Cromwark should end with the one who finished it."', 'legend.rodney.end4']),
  end5: Object.freeze(['Outside, the Bay goes on. Somewhere out there, people are already telling the story wrong.', 'legend.rodney.end5']),
  wayOut: Object.freeze(['The way out of Cromwark', 'legend.rodney.wayOut']),
});
