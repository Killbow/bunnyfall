// @ts-check
// THE CAUSEWAY, the rules (Legend chapter 7, src/quests/files/LG07.js). Pure: no world, no renderer. The host
// (veylHost.js) steps them and draws what they say; the staging is veylShow.js.
//
// The one road from Hale's Post to the barrier runs on a causeway over the marsh, and the Mageslayers hold it. Their
// First, Brannoc Veyl, fights inside a null circle of iron stakes where no spell can be cast, one challenger at a time,
// while his Magebreaker Sentinels stand round it. Three parts:
// - The duel. Veyl guards, then winds up a cut, a lunge or a sweep, each shown on the ground before it lands. A blow
//   on him while he guards or winds up is parried, and he answers it at once; a blow while he recovers from a move
//   lands. POISE blows break a bout. Inside the circle the challenger tires: at no breath their blows do nothing and
//   the Sentinels push them out until they have it back. Veyl rests too: with nobody in the circle for a while, the
//   bout in hand starts over. BOUTS bouts won, and the sky goes wrong.
// - The dark. The light goes and sound thins; the Mageslayers ring their bells and drive more stakes. Nobody explains
//   it. Out of the marsh come Rodney's creatures, at Veyl's men on the causeway. The men must be kept standing until
//   every creature is down; the light comes back with every stake driven. MEN_LOST_MAX men down, and it begins again.
// - The yield. Veyl lowers his sword: not beaten, only stopped.
// Every number here is unplaytested.

export const VEYL_IDS = Object.freeze({ stage: 'veyl', id: 0x7ffffd00, block: 'CAUSEWAY.RDB', blockIndex: 901300, salt: 18, name: 'The Causeway' });

// ---- the causeway: a stone road running north over the marsh, widening to a round platform with the circle on it.
export const VEYL_CENTRE = Object.freeze([32, 0, 32]);
export const CAUSE_HALF = 3.5;
export const CAUSE_NORTH_Z = -6;
export const CAUSE_SOUTH_Z = 62;
export const PLATFORM_R = 9.5;
export const CIRCLE_R = 6;
export const MARSH_Y = -0.3;
export const MARSH_HALF = 26;
export const VEYL_ARRIVE = Object.freeze([32, 0, 55]);
export const VEYL_ARRIVE_YAW = Math.PI;
export const VEYL_EXIT_AT = Object.freeze([32, 0, CAUSE_SOUTH_Z - 0.1]);
export const VEYL_EXIT = Object.freeze({ w: 2.6, h: 3 });
/** The circle's stakes, each with a bell: STAKES_FIRST stand from the start, the rest are driven in the dark. */
export const STAKES_FIRST = 12;
export const STAKES_MAX = 20;
export const STAKES = Object.freeze(Array.from({ length: STAKES_MAX }, (_, i) => {
  // Half a step round, so the causeway's two lanes come into the circle between two stakes, not onto one.
  const first = i < STAKES_FIRST, a = first ? ((i + 0.5) / STAKES_FIRST) * Math.PI * 2 : ((i - STAKES_FIRST + 0.5) / (STAKES_MAX - STAKES_FIRST)) * Math.PI * 2;
  const r = first ? CIRCLE_R + 0.35 : PLATFORM_R - 0.6;
  return Object.freeze([VEYL_CENTRE[0] + Math.cos(a) * r, 0, VEYL_CENTRE[2] + Math.sin(a) * r]);
}));
/** The Sentinels round the circle, leaving the causeway's two lanes open. */
export const SENTINEL_R = 8;
export const SENTINELS = Object.freeze([0, 40, 140, 180, 220, 320].map((d) => {
  const a = (d * Math.PI) / 180;
  return Object.freeze([VEYL_CENTRE[0] + Math.cos(a) * SENTINEL_R, 0, VEYL_CENTRE[2] + Math.sin(a) * SENTINEL_R]);
}));
/** Veyl's men, on the causeway either side of the platform, driving stakes. */
export const MEN = Object.freeze([Object.freeze([29.7, 0, 17]), Object.freeze([34.3, 0, 12]), Object.freeze([34.3, 0, 47]), Object.freeze([29.7, 0, 52])]);

// ---- the duel.
export const BOUTS = 3;
export const POISE = 4;
export const GUARD_S = 1.4;
export const GUARD_S_LATE = 1;
export const VEYL_STEP = 1.5;
export const OPEN_S = 1.3;
export const STAGGER_S = 2.6;
export const REST_RESET_S = 2.5;
/** His moves: how long each is shown before it lands, and its shape. */
export const MOVES = Object.freeze({
  cut: Object.freeze({ wind: 1, r: 3.2, halfArc: 0.75, hurt: 0.08 }),
  lunge: Object.freeze({ wind: 1.2, len: 7, halfW: 0.8, hurt: 0.1 }),
  sweep: Object.freeze({ wind: 1.1, r: 2.7, hurt: 0.07 }),
  riposte: Object.freeze({ wind: 0.55, r: 2.6, halfArc: 0.6, hurt: 0.05 }),
});
export const SWEEP_IN = 2;
export const LUNGE_OUT = 3.4;
export const BREATH_S = 45;
export const RECOVER_S = 8;
export const RETURN_AT = 0.6;
export const PARRY_BREATH = 0.1;
export const HIT_BREATH = 0.08;
export const SHOVE_S = 1.5;
export const SHOVE_HURT = 0.02;

// ---- the dark and the creatures.
export const DARK_S = 9;
export const BELLS_AT = Object.freeze([1.5, 3.5, 5.5, 7.5]);
export const STAKES_DARK_AT = Object.freeze([2.5, 4.5, 6.5]);
export const STAKE_EVERY = 4.5;
export const BEASTS_TOTAL = 12;
export const BEASTS_ALIVE_MAX = 6;
export const BEAST_EVERY = 3;
export const BEAST_SIDE_X = 15;
export const BEAST_KINDS = Object.freeze({
  spider: Object.freeze({ hp: 2, speed: 2.2 }),
  gargoyle: Object.freeze({ hp: 3, speed: 1.6 }),
});
export const MAN_HP = 3;
export const MEN_LOST_MAX = 2;
export const MAN_BITE_R = 1.1;
export const BITE_R = 1.3;
export const BITE_S = 1.6;
export const BITE_HURT = 0.04;
export const VEYL_RUN = 2.6;
export const VEYL_KILL_R = 2.4;
export const VEYL_KILL_S = 7;
export const FALL_S = 6;

// ---- the yield.
export const YIELD_S = 22;
export const YIELD_LINES_AT = Object.freeze([1, 6, 11, 16]);

export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

/** @typedef {'duel'|'dark'|'beasts'|'fallen'|'yield'|'done'} Phase */
/** @typedef {'guard'|'wind'|'open'|'stagger'} Stance */
/** @typedef {'cut'|'lunge'|'sweep'|'riposte'} MoveName */
/** @typedef {'spider'|'gargoyle'} BeastKind */

const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/** Whether feet stand inside the null circle. */
export const inCircle = (/** @type {readonly number[] | null | undefined} */ p) => !!p && flat(p, VEYL_CENTRE) <= CIRCLE_R;
/** Whether a point is on the causeway or its platform (not in the marsh). */
export const onStone = (/** @type {readonly number[]} */ p) => flat(p, VEYL_CENTRE) <= PLATFORM_R || (Math.abs(p[0] - VEYL_CENTRE[0]) <= CAUSE_HALF && p[2] >= CAUSE_NORTH_Z && p[2] <= CAUSE_SOUTH_Z);

/**
 * A move's ground, as the zones draw it: a cone, a line from its foot, or a circle round Veyl.
 * @typedef {{ name: MoveName, at: number[], yaw: number, land: number }} Swing
 */
/** Whether feet p are inside a move's ground. */
export function inMove(/** @type {Swing} */ m, /** @type {readonly number[]} */ p) {
  const M = MOVES[m.name], dx = p[0] - m.at[0], dz = p[2] - m.at[2], d = Math.hypot(dx, dz);
  if (m.name === 'sweep') return d <= /** @type {any} */ (M).r;
  if (m.name === 'lunge') {
    const ux = Math.sin(m.yaw), uz = Math.cos(m.yaw), along = dx * ux + dz * uz, off = Math.abs(dx * uz - dz * ux);
    return along >= -0.5 && along <= /** @type {any} */ (M).len && off <= /** @type {any} */ (M).halfW;
  }
  if (d > /** @type {any} */ (M).r) return false;
  if (d < 0.4) return true;
  let a = Math.atan2(dx, dz) - m.yaw;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return Math.abs(a) <= /** @type {any} */ (M).halfArc;
}

/**
 * @typedef {{ p: number[], stance: Stance, until: number, move: Swing | null, poise: number, yaw: number, killAt: number }} Veyl
 * @typedef {{ p: number[], kind: BeastKind, hp: number, man: number, biteAt: number }} Beast
 * @typedef {{ hp: number, biteAt: number }} Man
 * @typedef {{ phase: Phase, t: number, at: number, veyl: Veyl, bouts: number, moves: number, breath: number, spent: boolean,
 *   shoveAt: number, away: number, stakes: number, stakeAt: number, men: Man[], beasts: Beast[], spawned: number,
 *   spawnAt: number, side: number, darks: number }} Causeway
 * @typedef {{ kind: string, k?: number, n?: number, at?: number[], yaw?: number, move?: MoveName, inside?: boolean, hurt?: number,
 *   beast?: BeastKind, why?: string, of?: number }} CausewayEvent
 */

const freshMen = () => MEN.map(() => ({ hp: MAN_HP, biteAt: 0 }));

/** A new fight from the duel, or (`dark`, for a return after the dark was lost) from the dark. */
export function newCauseway(/** @type {'duel'|'dark'} */ from = 'duel') {
  /** @type {Causeway} */
  const f = {
    phase: 'duel', t: 0, at: 0,
    veyl: { p: [...VEYL_CENTRE], stance: 'guard', until: GUARD_S, move: null, poise: POISE, yaw: 0, killAt: 0 },
    bouts: 0, moves: 0, breath: 1, spent: false, shoveAt: 0, away: 0,
    stakes: STAKES_FIRST, stakeAt: 0, men: freshMen(), beasts: [], spawned: 0, spawnAt: 0, side: 0, darks: 0,
  };
  if (from === 'dark') startDark(f);
  return f;
}

function startDark(/** @type {Causeway} */ f) {
  f.phase = 'dark'; f.t = 0; f.darks += 1;
  f.veyl.stance = 'guard'; f.veyl.move = null; f.veyl.p = [...VEYL_CENTRE];
  f.stakes = STAKES_FIRST; f.men = freshMen(); f.beasts = []; f.spawned = 0; f.spawnAt = 1.5; f.stakeAt = STAKE_EVERY;
}

export const menStanding = (/** @type {Causeway} */ f) => f.men.filter((m) => m.hp > 0).length;
/** How far the light has come back: none at the dark's height, whole with every stake driven. */
export const lightFrac = (/** @type {Causeway} */ f) => {
  if (f.phase === 'duel') return 1;
  if (f.phase === 'yield' || f.phase === 'done') return 1;
  if (f.phase === 'dark' || f.phase === 'fallen') return Math.max(0, 1 - f.t / 2.5) * 0.6;
  // The creatures come at the dark's height; the stakes driven after it bring the light back.
  return Math.max(0, Math.min(1, (f.stakes - STAKES_FIRST - STAKES_DARK_AT.length) / (STAKES_MAX - STAKES_FIRST - STAKES_DARK_AT.length)));
};
export const beastsLeft = (/** @type {Causeway} */ f) => BEASTS_TOTAL - f.spawned + f.beasts.length;

// ---- the duel.
/** The move Veyl chooses at a distance d from the challenger. */
export function chooseMove(/** @type {number} */ d, /** @type {number} */ r) {
  if (d <= SWEEP_IN) return r < 0.45 ? 'sweep' : 'cut';
  if (d >= LUNGE_OUT) return 'lunge';
  return r < 0.2 ? 'sweep' : 'cut';
}

function windUp(/** @type {Causeway} */ f, /** @type {MoveName} */ name, /** @type {number[]} */ me, /** @type {CausewayEvent[]} */ ev) {
  const v = f.veyl, yaw = Math.atan2(me[0] - v.p[0], me[2] - v.p[2]);
  v.yaw = yaw; v.stance = 'wind';
  v.move = { name, at: [v.p[0], 0, v.p[2]], yaw, land: f.t + MOVES[name].wind };
  v.until = v.move.land;
  ev.push({ kind: 'wind', move: name, at: [...v.move.at], yaw });
}

function duelStep(/** @type {Causeway} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {CausewayEvent[]} */ ev) {
  const v = f.veyl, inside = inCircle(me);
  // Breath: spent in the circle, got back outside it.
  if (inside) f.breath = Math.max(0, f.breath - dt / BREATH_S);
  else f.breath = Math.min(1, f.breath + dt / RECOVER_S);
  if (!f.spent && f.breath <= 0) { f.spent = true; f.shoveAt = f.t + 0.5; ev.push({ kind: 'spent' }); }
  if (f.spent && f.breath >= RETURN_AT) { f.spent = false; ev.push({ kind: 'breath' }); }
  if (f.spent && inside && f.t >= f.shoveAt) { f.shoveAt = f.t + SHOVE_S; ev.push({ kind: 'shove', hurt: SHOVE_HURT }); }
  // Nobody in the circle: he goes back to its middle, and after a while the bout in hand starts over.
  const challenger = inside && !f.spent ? me : null;
  if (!challenger) {
    f.away += dt;
    if (f.away >= REST_RESET_S && v.poise < POISE && v.stance !== 'stagger') { v.poise = POISE; ev.push({ kind: 'rested' }); }
  } else f.away = 0;
  if (v.stance === 'stagger') {
    if (f.t >= v.until) {
      v.poise = POISE; v.stance = 'guard'; v.until = f.t + GUARD_S;
      if (f.bouts >= BOUTS) { startDark(f); ev.push({ kind: 'dark', n: f.darks }); }
      else ev.push({ kind: 'bout', n: f.bouts });
    }
    return;
  }
  if (v.stance === 'wind' && v.move && f.t >= v.move.land) {
    const m = v.move, hit = !!me && inMove(m, me);
    if (m.name === 'lunge') { const len = MOVES.lunge.len; v.p = [m.at[0] + Math.sin(m.yaw) * len * 0.7, 0, m.at[2] + Math.cos(m.yaw) * len * 0.7]; clampToCircle(v.p); }
    if (hit) f.breath = Math.max(0, f.breath - HIT_BREATH);
    ev.push({ kind: 'land', move: m.name, at: [...m.at], yaw: m.yaw, inside: hit, hurt: MOVES[m.name].hurt });
    f.moves += 1;
    v.move = null; v.stance = 'open'; v.until = f.t + OPEN_S;
    return;
  }
  if (v.stance === 'open' && f.t >= v.until) { v.stance = 'guard'; v.until = f.t + (f.bouts >= 1 ? GUARD_S_LATE : GUARD_S); }
  if (v.stance !== 'guard') return;
  if (!challenger) {
    const d = flat(v.p, VEYL_CENTRE);
    if (d > 0.1) { const k = Math.min(1, (VEYL_STEP * dt) / d); v.p[0] += (VEYL_CENTRE[0] - v.p[0]) * k; v.p[2] += (VEYL_CENTRE[2] - v.p[2]) * k; }
    v.until = Math.max(v.until, f.t + 0.6);
    return;
  }
  const d = flat(v.p, challenger);
  v.yaw = Math.atan2(challenger[0] - v.p[0], challenger[2] - v.p[2]);
  if (d > 2.4 && d < LUNGE_OUT) { const k = Math.min(1, (VEYL_STEP * dt) / d); v.p[0] += (challenger[0] - v.p[0]) * k; v.p[2] += (challenger[2] - v.p[2]) * k; clampToCircle(v.p); }
  if (f.t >= v.until) windUp(f, chooseMove(d, rand()), challenger, ev);
}

function clampToCircle(/** @type {number[]} */ p) {
  const dx = p[0] - VEYL_CENTRE[0], dz = p[2] - VEYL_CENTRE[2], d = Math.hypot(dx, dz), lim = CIRCLE_R - 1;
  if (d > lim) { p[0] = VEYL_CENTRE[0] + (dx / d) * lim; p[2] = VEYL_CENTRE[2] + (dz / d) * lim; }
}

/** A blow on Veyl in the duel: parried and answered while he is ready, landed while he is open. */
function duelSwing(/** @type {Causeway} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {CausewayEvent[]} */ ev) {
  const v = f.veyl;
  if (reaches(eye, fwd, [v.p[0], 1.1, v.p[2]]) === Infinity) return;
  const me = [eye[0], 0, eye[2]];
  if (!inCircle(me)) return;
  if (f.spent) { ev.push({ kind: 'weary' }); return; }
  if (v.stance === 'stagger') return;
  if (v.stance === 'guard' || v.stance === 'wind') {
    f.breath = Math.max(0, f.breath - PARRY_BREATH);
    ev.push({ kind: 'parry', at: [...v.p] });
    windUp(f, 'riposte', me, ev);
    return;
  }
  v.poise -= 1;
  ev.push({ kind: 'hit', at: [...v.p], n: POISE - v.poise, of: POISE });
  if (v.poise <= 0) {
    f.bouts += 1; v.stance = 'stagger'; v.until = f.t + STAGGER_S; v.move = null;
    ev.push({ kind: 'boutWon', n: f.bouts, at: [...v.p] });
  }
}

// ---- the dark and the creatures.
function darkStep(/** @type {Causeway} */ f, /** @type {number} */ dt, /** @type {CausewayEvent[]} */ ev) {
  const prev = f.t - dt;
  BELLS_AT.forEach((t, k) => { if (prev < t && f.t >= t) ev.push({ kind: 'bell', k }); });
  STAKES_DARK_AT.forEach((t) => { if (prev < t && f.t >= t) driveStake(f, ev); });
  if (f.t >= DARK_S) { f.phase = 'beasts'; f.t = 0; f.spawnAt = 1; f.stakeAt = STAKE_EVERY; ev.push({ kind: 'beasts' }); }
}

function driveStake(/** @type {Causeway} */ f, /** @type {CausewayEvent[]} */ ev) {
  if (f.stakes >= STAKES_MAX) return;
  ev.push({ kind: 'stake', k: f.stakes, at: [...STAKES[f.stakes]] });
  f.stakes += 1;
}

/** The living man nearest a point, or -1. */
function nearestMan(/** @type {Causeway} */ f, /** @type {readonly number[]} */ p) {
  let best = -1, bd = Infinity;
  f.men.forEach((m, k) => { if (m.hp > 0) { const d = flat(MEN[k], p); if (d < bd) { bd = d; best = k; } } });
  return best;
}

function beastsStep(/** @type {Causeway} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {CausewayEvent[]} */ ev) {
  if (f.t >= f.stakeAt) { f.stakeAt = f.t + STAKE_EVERY; if (menStanding(f) > 0) driveStake(f, ev); }
  // Out of the marsh, at the men.
  if (f.spawned < BEASTS_TOTAL && f.t >= f.spawnAt && f.beasts.length < BEASTS_ALIVE_MAX) {
    const target = nearestMan(f, [VEYL_CENTRE[0], 0, f.spawned % 2 ? 50 : 14]);
    const side = f.side ? 1 : -1, z = (target >= 0 ? MEN[target][2] : VEYL_CENTRE[2]) + (rand() - 0.5) * 8;
    /** @type {BeastKind} */ const kind = f.spawned % 3 === 2 ? 'gargoyle' : 'spider';
    f.beasts.push({ p: [VEYL_CENTRE[0] + side * BEAST_SIDE_X, MARSH_Y, z], kind, hp: BEAST_KINDS[kind].hp, man: target, biteAt: 0 });
    f.side = 1 - f.side; f.spawned += 1; f.spawnAt = f.t + BEAST_EVERY;
    ev.push({ kind: 'beast', beast: kind, at: [VEYL_CENTRE[0] + side * BEAST_SIDE_X, 0, z] });
  }
  for (const b of f.beasts) {
    if (me && flat(b.p, me) < BITE_R) {
      if (f.t - b.biteAt >= BITE_S) { b.biteAt = f.t; ev.push({ kind: 'bite', at: [...b.p], hurt: BITE_HURT }); }
      continue;
    }
    if (b.man < 0 || f.men[b.man].hp <= 0) b.man = nearestMan(f, b.p);
    if (b.man < 0) continue;
    const goal = MEN[b.man], d = flat(b.p, goal);
    if (d <= MAN_BITE_R) {
      const m = f.men[b.man];
      if (f.t - b.biteAt >= BITE_S) {
        b.biteAt = f.t; m.hp -= 1;
        ev.push({ kind: 'manHurt', k: b.man, at: [...goal], n: m.hp });
        if (m.hp <= 0) ev.push({ kind: 'manDown', k: b.man, at: [...goal], n: menStanding(f) });
      }
      continue;
    }
    const sp = BEAST_KINDS[b.kind].speed * dt;
    b.p[0] += ((goal[0] - b.p[0]) / d) * sp; b.p[2] += ((goal[2] - b.p[2]) / d) * sp;
    b.p[1] = onStone(b.p) ? 0 : MARSH_Y;
  }
  // Veyl goes after the creature nearest his men and cuts it down when he can.
  const v = f.veyl, prey = f.beasts.slice().sort((a, b) => flat(a.p, v.p) - flat(b.p, v.p))[0];
  if (prey) {
    const d = flat(v.p, prey.p);
    v.yaw = Math.atan2(prey.p[0] - v.p[0], prey.p[2] - v.p[2]);
    if (d > VEYL_KILL_R * 0.8) { const k = Math.min(1, (VEYL_RUN * dt) / d); v.p[0] += (prey.p[0] - v.p[0]) * k; v.p[2] += (prey.p[2] - v.p[2]) * k; }
    else if (f.t >= v.killAt) { v.killAt = f.t + VEYL_KILL_S; f.beasts = f.beasts.filter((x) => x !== prey); ev.push({ kind: 'veylKill', at: [...prey.p], beast: prey.kind }); }
    v.p[1] = 0;
  }
  if (f.men.length - menStanding(f) >= MEN_LOST_MAX) {
    f.phase = 'fallen'; f.t = 0;
    ev.push({ kind: 'fall' });
    return;
  }
  if (f.spawned >= BEASTS_TOTAL && f.beasts.length === 0) {
    f.phase = 'yield'; f.t = 0; f.stakes = STAKES_MAX;
    ev.push({ kind: 'yield' });
  }
}

/** A blow in the dark: the nearest creature in front of it. */
function beastsSwing(/** @type {Causeway} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {CausewayEvent[]} */ ev) {
  const hit = f.beasts.map((b) => ({ b, d: reaches(eye, fwd, [b.p[0], b.p[1] + 0.7, b.p[2]]) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d)[0];
  if (!hit) return;
  hit.b.hp -= 1;
  ev.push({ kind: 'beastHit', at: [...hit.b.p], beast: hit.b.kind });
  if (hit.b.hp <= 0) { f.beasts = f.beasts.filter((x) => x !== hit.b); ev.push({ kind: 'beastDown', at: [...hit.b.p], beast: hit.b.kind, n: beastsLeft(f) }); }
}

/** A player's blow, by phase. */
export function swing(/** @type {Causeway} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  /** @type {CausewayEvent[]} */ const ev = [];
  if (f.phase === 'duel') duelSwing(f, eye, fwd, ev);
  else if (f.phase === 'beasts') beastsSwing(f, eye, fwd, ev);
  return ev;
}

/**
 * The fight's step.
 * @param {Causeway} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand @returns {CausewayEvent[]}
 */
export function causewayStep(f, dt, me, rand) {
  /** @type {CausewayEvent[]} */ const ev = [];
  f.t += dt; f.at += dt;
  if (f.phase === 'duel') duelStep(f, dt, me, rand, ev);
  else if (f.phase === 'dark') darkStep(f, dt, ev);
  else if (f.phase === 'beasts') beastsStep(f, dt, me, rand, ev);
  else if (f.phase === 'fallen' && f.t >= FALL_S) { startDark(f); ev.push({ kind: 'dark', n: f.darks }); }
  else if (f.phase === 'yield') {
    // He walks back to his circle to say what he has to say, and faces the players there.
    const v = f.veyl, d = flat(v.p, VEYL_CENTRE);
    if (d > 0.1) { const k = Math.min(1, (VEYL_STEP * 1.5 * dt) / d); v.p[0] += (VEYL_CENTRE[0] - v.p[0]) * k; v.p[2] += (VEYL_CENTRE[2] - v.p[2]) * k; }
    v.stance = 'guard'; v.move = null;
    if (f.t >= YIELD_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  }
  return ev;
}

/** Why no spell can be cast here, or null: inside the null circle, while the Mageslayers hold it. */
export const circleRefuses = (/** @type {Causeway} */ f, /** @type {readonly number[] | null | undefined} */ me) => f.phase !== 'done' && inCircle(me);

/** For the probe: ends the current part as if the players had (`bout`, `dark`, `beasts`, `yield`, `fall`). */
export function skipTo(/** @type {Causeway} */ f, /** @type {string} */ part) {
  /** @type {CausewayEvent[]} */ const ev = [];
  if (part === 'bout' && f.phase === 'duel' && f.veyl.stance !== 'stagger') {
    f.bouts += 1; f.veyl.stance = 'stagger'; f.veyl.until = f.t + STAGGER_S; f.veyl.move = null;
    ev.push({ kind: 'boutWon', n: f.bouts, at: [...f.veyl.p] });
  } else if (part === 'dark' && f.phase === 'duel') { f.bouts = BOUTS; startDark(f); ev.push({ kind: 'dark', n: f.darks }); }
  else if (part === 'beasts' && f.phase === 'dark') f.t = DARK_S;
  else if (part === 'yield' && f.phase === 'beasts') { f.spawned = BEASTS_TOTAL; f.beasts = []; }
  else if (part === 'fall' && f.phase === 'beasts') { for (let k = 0; k < MEN_LOST_MAX; k++) f.men[k].hp = 0; }
  return ev;
}

// The template form `legend.veyl.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const VEYL_TEXT = Object.freeze({
  enter: Object.freeze(['A stone causeway over black water, iron stakes hung with bells, and shield-bearers standing in a ring. In the middle of the ring, a grey-haired soldier drives his sword into the stones and waits.', 'legend.veyl.enter']),
  rule: Object.freeze(['"One at a time," Brannoc Veyl says. "No spells. In the circle a sorcerer is only a man, and so are you."', 'legend.veyl.rule']),
  shield: Object.freeze(['His eyes go to the shield on your arm. "Hale\'s. He held his road two winters and never once asked a mage for help."', 'legend.veyl.shield']),
  hint: Object.freeze(['Strike Veyl only after his blow has landed. Step out of the circle to get your breath back.', 'legend.veyl.hint']),
  parry: Object.freeze(['Veyl turns your blow aside and answers it.', 'legend.veyl.parry']),
  spent: Object.freeze(['You\'re out of breath. The Sentinels push you out of the circle.', 'legend.veyl.spent']),
  breath: Object.freeze(['You have your breath back.', 'legend.veyl.breath']),
  rested: Object.freeze(['With nobody in the circle, Veyl gets his breath back too.', 'legend.veyl.rested']),
  bout1: Object.freeze(['Veyl staggers, plants his feet and raises his sword again. "Again."', 'legend.veyl.bout1']),
  bout2: Object.freeze(['"You learned that from a soldier," Veyl says. "Not from a book."', 'legend.veyl.bout2']),
  dark: Object.freeze(['The light over the causeway goes wrong. It dims, and every sound fades to nothing. Veyl looks up and shouts for the bells.', 'legend.veyl.dark']),
  bells: Object.freeze(['The Mageslayers ring their bells and drive more stakes into the stones. Nobody says what the dark is.', 'legend.veyl.bells']),
  beasts: Object.freeze(['Things climb out of the marsh at Veyl\'s men. Keep his men alive while they drive the stakes.', 'legend.veyl.beasts']),
  manDown: Object.freeze(['One of Veyl\'s men goes down on the causeway.', 'legend.veyl.manDown']),
  fall: Object.freeze(['Veyl\'s men are falling. "Back to the circle!" he roars, and the dark comes on again.', 'legend.veyl.fall']),
  passes: Object.freeze(['The last stake goes in, and the light comes back over the causeway as if it had never gone.', 'legend.veyl.passes']),
  yield1: Object.freeze(['Brannoc Veyl lowers his sword. He doesn\'t kneel. "You\'re not beaten, and neither am I. We\'re only stopped."', 'legend.veyl.yield1']),
  yield2: Object.freeze(['"You stood over my men when those things came out of the dark. Your Guild may pass."', 'legend.veyl.yield2']),
  yield3: Object.freeze(['"But hear me. Magic has to be starved out, all of it. That staff of yours, I\'ll come for it one day."', 'legend.veyl.yield3']),
  yield4: Object.freeze(['"One more thing, for the men you kept alive. The barrier\'s anchor isn\'t a stone. It\'s a person."', 'legend.veyl.yield4']),
  circle: Object.freeze(['Your spell fizzles. No magic works inside the circle.', 'legend.veyl.circle']),
  wayOut: Object.freeze(['The way back', 'legend.veyl.wayOut']),
});
