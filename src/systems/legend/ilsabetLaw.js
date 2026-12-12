// @ts-check
// THE HEART, the rules (Legend chapter 9, src/quests/files/LG09.js). Pure: no world, no renderer. The host
// (ilsabetHost.js) steps them and draws what they say; the staging is ilsabetShow.js.
//
// Inside the veil, in the square at the heart of the dead city, Ilsabet Corrow, the reeve who signed the plea James
// carried, has hidden the last of her people from Rodney's monsters for years. Warped by the staff, she is the heavy,
// watching presence travellers speak of, and she believes anyone who comes is Rodney's. Nobody strikes her:
// - Boarded houses ring the square. Two blows open a door, and a lantern stands behind it. Carry it to one of the
//   eight posts round the Heart's ring and stand there to light it; each lantern lit shows, for a moment, one of the
//   people hiding, who says who they are.
// - Lanterns burn down, faster as the haze clock runs; standing by one tops it up, and one that went out is lit again.
// - Ilsabet sends her frightened people at the light: one walks to a lit lantern and puts it out, unless a player
//   stands still beside them until they are calm.
// - Rodney's creatures come out of the haze toward the cellars where the people hide. A blow staggers one but does
//   not hurt it; one that comes near a player follows them, and one led away to the edge of the square, clear of every
//   cellar, loses the scent. One left at a cellar finds the people there.
// - All eight lit at once, she can be seen. A player stands before her and reads James's plea aloud while the light
//   holds. A blow on her or on one of her people puts every lantern out.
// - The plea read, she remembers her name and her people come out of the haze.
// Every number here is unplaytested.

export const ILSABET_IDS = Object.freeze({ stage: 'ilsabet', id: 0x7fffff00, block: 'HEARTRNG.RDB', blockIndex: 901500, salt: 20, name: 'The Heart' });

export const HEART_CENTRE = Object.freeze([32, 0, 32]);
export const SQUARE_R = 16;
export const HEART_ARRIVE = Object.freeze([32, 0, 45]);
export const HEART_ARRIVE_YAW = Math.PI;
export const HEART_EXIT_AT = Object.freeze([32, 0, 32 + SQUARE_R + 0.9]);
export const HEART_EXIT = Object.freeze({ w: 2.4, h: 3 });

const C = HEART_CENTRE;
const ring = (/** @type {number} */ r, /** @type {number} */ deg, y = 0) => { const a = (deg * Math.PI) / 180; return Object.freeze([C[0] + Math.cos(a) * r, y, C[2] + Math.sin(a) * r]); };

// ---- the boarded houses round the square, their doors facing the Heart (none across the way in, on the south).
export const HOUSE_R = 18.2;
export const DOOR_R = 15.8;
export const HOUSE_ANGLES = Object.freeze([22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]);
export const DOORS = Object.freeze(HOUSE_ANGLES.map((d) => ring(DOOR_R, d)));
export const DOOR_HITS = 2;
export const TAKE_R = 2;
export const CARRY_MAX = 2;

// ---- the lanterns round the Heart's ring.
export const LAMPS = 8;
export const LAMP_R = 7;
export const LAMP_H = 2.1;
export const LAMP_POSTS = Object.freeze(Array.from({ length: LAMPS }, (_, k) => ring(LAMP_R, k * 45)));
export const TEND_R = 1.7;
export const TEND_S = 1.5;
export const OIL_S = 75;
export const TOPUP_S = 2;
export const HAZE_STEP_S = 60;
export const HAZE_STEP = 0.25;
export const HAZE_TIERS = 4;
export const SEEN_DRAIN = 1.5;

// ---- the cellars where her people hide.
export const HIDE_R = 11;
export const HIDES = Object.freeze([30, 150, 270].map((d) => ring(HIDE_R, d)));

// ---- her frightened people.
export const FRIGHT_FROM = 2;
export const FRIGHT_GRACE = 6;
export const FRIGHT_EVERY = 18;
export const FRIGHT_EVERY_MIN = 10;
export const FRIGHT_SEEN_EVERY = 8;
export const FRIGHT_MAX = 2;
export const FRIGHT_SPEED = 1.6;
export const SNUFF_R = 0.9;
export const CALM_R = 2.6;
export const CALM_S = 2.5;
/** Faster than this (metres a second) and a player is not standing still. */
export const STILL_SPEED = 0.45;

// ---- Rodney's creatures.
export const CREATURE_FIRST = 12;
export const CREATURE_EVERY = 22;
export const CREATURE_EVERY_MIN = 12;
export const CREATURES_MAX = 2;
export const CREATURE_SPEED = 1.7;
export const FOLLOW_SPEED = 2.2;
export const LURE_R = 5;
export const LET_GO_R = 12.5;
export const LOSE_R = 13;
export const SAFE_R = 6;
export const FIND_R = 1.5;
export const FIND_S = 6;
export const FOUND_HAZE = 30;
export const FOUND_DARK = 2;
export const BITE_R = 1.3;
export const BITE_S = 1.6;
export const BITE_HURT = 0.05;
export const STAGGER_S = 1.2;

// ---- the plea, and the end.
export const READ_R = 3;
export const READ_S = 8;
export const FADE_AT = 3;
export const PLEA_PARTS = 4;
export const ANSWER_S = 26;
export const ANSWER_LINES_AT = Object.freeze([1, 6, 11, 16, 21]);

export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

/** @typedef {'light'|'seen'|'answer'|'done'} Phase */

const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/** Whether feet stand in the square. */
export const inSquare = (/** @type {readonly number[]} */ p) => flat(p, C) <= SQUARE_R;

/**
 * @typedef {{ lit: boolean, placed: boolean, oil: number, tend: number }} Lamp
 * @typedef {{ p: number[], k: number, calm: number, hide: number }} Fright
 * @typedef {{ p: number[], hide: number, follow: boolean, find: number, stun: number, biteAt: number, inside: boolean }} Creature
 * @typedef {{ phase: Phase, t: number, at: number, haze: number, hits: number[], open: boolean[], taken: boolean[], carry: number,
 *   lamps: Lamp[], shown: boolean[], frights: Fright[], frightAt: number, creatures: Creature[], creatureAt: number,
 *   read: number, part: number, readS: number, last: number[] | null, speed: number, struck: number, found: number, calmed: number, lost: number }} Heart
 * @typedef {{ kind: string, k?: number, n?: number, at?: number[], hurt?: number, first?: boolean, why?: string }} HeartEvent
 */

/** A new fight. `readS` is how long the plea takes to read (shorter when Ilsabet knows the reader's badge). */
export function newHeart({ readS = READ_S } = {}) {
  /** @type {Heart} */
  const f = {
    phase: 'light', t: 0, at: 0, haze: 0, hits: DOORS.map(() => 0), open: DOORS.map(() => false), taken: DOORS.map(() => false), carry: 0,
    lamps: LAMP_POSTS.map(() => ({ lit: false, placed: false, oil: 0, tend: 0 })), shown: LAMP_POSTS.map(() => false),
    frights: [], frightAt: 0, creatures: [], creatureAt: CREATURE_FIRST, read: 0, part: 0, readS, last: null, speed: 0,
    struck: 0, found: 0, calmed: 0, lost: 0,
  };
  return f;
}

export const litCount = (/** @type {Heart} */ f) => f.lamps.filter((l) => l.lit).length;
/** How thick the haze is: one step a minute on its clock, up to HAZE_TIERS. */
export const hazeTier = (/** @type {Heart} */ f) => Math.min(HAZE_TIERS, Math.floor(f.haze / HAZE_STEP_S));
/** How fast a lantern burns: faster as the haze thickens, and faster again while she is seen. */
export const drainRate = (/** @type {Heart} */ f) => (1 + HAZE_STEP * hazeTier(f)) * (f.phase === 'seen' ? SEEN_DRAIN : 1);
/** How much of Ilsabet shows: a glimpse with every lantern lit, all of her once she is seen. */
export const seenFrac = (/** @type {Heart} */ f) => (f.phase === 'light' ? 0.6 * (litCount(f) / LAMPS) : 1);
/** Whether the player is standing still this step. */
export const standingStill = (/** @type {Heart} */ f) => f.speed < STILL_SPEED;

const nearestLamp = (/** @type {Heart} */ f, /** @type {readonly number[]} */ p, /** @type {(l: Lamp) => boolean} */ ok) => {
  let best = -1, bd = Infinity;
  f.lamps.forEach((l, k) => { const d = flat(LAMP_POSTS[k], p); if (ok(l) && d < bd) { bd = d; best = k; } });
  return best;
};

/** Every lantern goes out (a blow on Ilsabet or one of her people). */
function darken(/** @type {Heart} */ f, /** @type {HeartEvent[]} */ ev, /** @type {string} */ why) {
  for (const l of f.lamps) { l.lit = false; l.oil = 0; l.tend = 0; }
  f.read = 0; f.part = 0; f.frights = [];
  if (f.phase === 'seen') f.phase = 'light';
  f.struck += 1;
  ev.push({ kind: 'darkened', why });
}

function lampsStep(/** @type {Heart} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {HeartEvent[]} */ ev) {
  const rate = drainRate(f);
  for (const [k, l] of f.lamps.entries()) {
    if (!l.lit) continue;
    l.oil -= dt * rate;
    if (l.oil <= 0) { l.lit = false; l.oil = 0; ev.push({ kind: 'out', k, at: [...LAMP_POSTS[k]] }); }
  }
  // A player tends the nearest lantern within reach: lights a new one from what they carry, lights again one that
  // went out, or tops up one still burning.
  const k = me ? nearestLamp(f, me, () => true) : -1;
  f.lamps.forEach((l, j) => { if (j !== k) l.tend = 0; });
  if (k < 0 || !me || flat(LAMP_POSTS[k], me) > TEND_R) { if (k >= 0) f.lamps[k].tend = 0; return; }
  const l = f.lamps[k];
  if (l.lit) { l.oil = Math.min(OIL_S, l.oil + dt * (OIL_S / TOPUP_S)); return; }
  if (!l.placed && f.carry <= 0) { l.tend = 0; return; }
  if (l.tend === 0) ev.push({ kind: 'tending', k, at: [...LAMP_POSTS[k]] });
  l.tend += dt;
  if (l.tend < TEND_S) return;
  const first = !l.placed;
  if (first) { f.carry -= 1; l.placed = true; }
  l.lit = true; l.oil = OIL_S; l.tend = 0;
  const show = first && !f.shown[k];
  if (show) f.shown[k] = true;
  ev.push({ kind: 'lit', k, at: [...LAMP_POSTS[k]], first: show, n: litCount(f) });
}

function doorsStep(/** @type {Heart} */ f, /** @type {number[] | null} */ me, /** @type {HeartEvent[]} */ ev) {
  if (!me) return;
  DOORS.forEach((d, k) => {
    if (!f.open[k] || f.taken[k] || f.carry >= CARRY_MAX || flat(d, me) > TAKE_R) return;
    f.taken[k] = true; f.carry += 1;
    ev.push({ kind: 'take', k, at: [...d], n: f.carry });
  });
}

function frightsStep(/** @type {Heart} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {HeartEvent[]} */ ev) {
  const every = f.phase === 'seen' ? FRIGHT_SEEN_EVERY : Math.max(FRIGHT_EVERY_MIN, FRIGHT_EVERY - 2 * hazeTier(f));
  // The first comes a little after the second lantern is lit; then one every so often, while fewer than the most.
  if (litCount(f) < FRIGHT_FROM) f.frightAt = Math.max(f.frightAt, f.t + FRIGHT_GRACE);
  else if (f.t >= f.frightAt) {
    const hide = Math.floor(rand() * HIDES.length) % HIDES.length, from = HIDES[hide];
    const k = nearestLamp(f, from, (l) => l.lit && !f.frights.some((x) => f.lamps[x.k] === l));
    if (k >= 0 && f.frights.length < FRIGHT_MAX) {
      f.frights.push({ p: [from[0], 0, from[2]], k, calm: 0, hide });
      ev.push({ kind: 'fright', k, at: [from[0], 0, from[2]] });
    }
    f.frightAt = f.t + every;
  }
  const still = standingStill(f);
  f.frights = f.frights.filter((x) => {
    if (!f.lamps[x.k].lit) { const k = nearestLamp(f, x.p, (l) => l.lit); if (k < 0) { ev.push({ kind: 'frightBack', at: [...x.p] }); return false; } x.k = k; }
    const near = !!me && flat(x.p, me) <= CALM_R;
    if (near) {
      // They stop to look at whoever stands in their way; only stillness calms them.
      x.calm = still ? x.calm + dt : 0;
      if (x.calm >= CALM_S) { f.calmed += 1; ev.push({ kind: 'calmed', at: [...x.p], n: f.calmed }); return false; }
      return true;
    }
    x.calm = 0;
    const goal = LAMP_POSTS[x.k], d = flat(x.p, goal);
    if (d <= SNUFF_R) {
      const l = f.lamps[x.k];
      l.lit = false; l.oil = 0;
      ev.push({ kind: 'snuffed', k: x.k, at: [...goal] });
      return false;
    }
    const s = Math.min(d, FRIGHT_SPEED * dt);
    x.p[0] += ((goal[0] - x.p[0]) / d) * s; x.p[2] += ((goal[2] - x.p[2]) / d) * s;
    return true;
  });
}

function creaturesStep(/** @type {Heart} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {HeartEvent[]} */ ev) {
  if (f.t >= f.creatureAt) {
    if (f.creatures.length < CREATURES_MAX) {
      // Out of the haze between two houses, toward the nearest cellar.
      const gap = Math.floor(rand() * 8) % 8, a = (gap * 45 * Math.PI) / 180;
      const p = [C[0] + Math.cos(a) * SQUARE_R, 0, C[2] + Math.sin(a) * SQUARE_R];
      let hide = 0;
      HIDES.forEach((h, i) => { if (flat(h, p) < flat(HIDES[hide], p)) hide = i; });
      f.creatures.push({ p, hide, follow: false, find: 0, stun: 0, biteAt: 0, inside: false });
      ev.push({ kind: 'creature', k: hide, at: [...p] });
    }
    f.creatureAt = f.t + Math.max(CREATURE_EVERY_MIN, CREATURE_EVERY - 2 * hazeTier(f));
  }
  f.creatures = f.creatures.filter((c) => {
    if (c.stun > 0) { c.stun -= dt; return true; }
    const dMe = me ? flat(c.p, me) : Infinity;
    if (!c.follow && dMe <= LURE_R) { c.follow = true; c.find = 0; ev.push({ kind: 'follow', at: [...c.p] }); }
    else if (c.follow && dMe > LET_GO_R) { c.follow = false; ev.push({ kind: 'letGo', at: [...c.p] }); }
    if (flat(c.p, C) < LOSE_R - 1) c.inside = true;
    if (c.follow && me) {
      // Only one led back out of the square loses the scent, not one that has only just come out of the haze.
      if (c.inside && flat(c.p, C) >= LOSE_R && HIDES.every((h) => flat(h, c.p) >= SAFE_R)) { f.lost += 1; ev.push({ kind: 'lost', at: [...c.p], n: f.lost }); return false; }
      if (dMe <= BITE_R) { if (f.t >= c.biteAt) { c.biteAt = f.t + BITE_S; ev.push({ kind: 'bite', at: [...c.p], hurt: BITE_HURT }); } return true; }
      const s = Math.min(dMe - BITE_R * 0.8, FOLLOW_SPEED * dt);
      c.p[0] += ((me[0] - c.p[0]) / dMe) * s; c.p[2] += ((me[2] - c.p[2]) / dMe) * s;
      return true;
    }
    const goal = HIDES[c.hide], d = flat(c.p, goal);
    if (d <= FIND_R) {
      if (c.find === 0) ev.push({ kind: 'sniffing', k: c.hide, at: [...goal] });
      c.find += dt;
      if (c.find < FIND_S) return true;
      // The people there are found: they scatter, the lanterns nearest go dark and the haze thickens.
      f.found += 1; f.haze += FOUND_HAZE;
      const near = f.lamps.map((_, k) => k).sort((a, b) => flat(LAMP_POSTS[a], goal) - flat(LAMP_POSTS[b], goal)).slice(0, FOUND_DARK);
      for (const k of near) { const l = f.lamps[k]; if (l.lit) { l.lit = false; l.oil = 0; } }
      ev.push({ kind: 'found', k: c.hide, at: [...goal], n: f.found });
      return false;
    }
    const s = Math.min(d, CREATURE_SPEED * dt);
    c.p[0] += ((goal[0] - c.p[0]) / d) * s; c.p[2] += ((goal[2] - c.p[2]) / d) * s;
    return true;
  });
}

function seenStep(/** @type {Heart} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {HeartEvent[]} */ ev) {
  const lit = litCount(f);
  if (f.phase === 'light') {
    if (lit >= LAMPS) { f.phase = 'seen'; f.frightAt = f.t + 2; ev.push({ kind: 'seen' }); }
    return;
  }
  if (lit <= LAMPS - FADE_AT) { f.phase = 'light'; f.read = 0; f.part = 0; ev.push({ kind: 'fade' }); return; }
  // The plea is read only while every lantern burns and the reader stands before her.
  if (lit < LAMPS || !me || flat(me, C) > READ_R) return;
  if (f.read === 0) ev.push({ kind: 'reading' });
  f.read += dt;
  const part = Math.min(PLEA_PARTS, Math.floor((f.read / f.readS) * PLEA_PARTS) + 1);
  while (f.part < part) { f.part += 1; ev.push({ kind: 'plea', n: f.part }); }
  if (f.read >= f.readS) answer(f, ev);
}

function answer(/** @type {Heart} */ f, /** @type {HeartEvent[]} */ ev) {
  f.phase = 'answer'; f.t = 0; f.frights = []; f.creatures = [];
  for (const l of f.lamps) { l.lit = true; l.placed = true; l.oil = OIL_S; }
  ev.push({ kind: 'answer' });
}

/**
 * The fight's step.
 * @param {Heart} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand @returns {HeartEvent[]}
 */
export function heartStep(f, dt, me, rand) {
  /** @type {HeartEvent[]} */ const ev = [];
  f.t += dt; f.at += dt;
  f.speed = me && f.last && dt > 0 ? flat(me, f.last) / dt : 0;
  f.last = me ? [...me] : null;
  if (f.phase === 'light' || f.phase === 'seen') {
    f.haze += dt;
    doorsStep(f, me, ev);
    lampsStep(f, dt, me, ev);
    frightsStep(f, dt, me, rand, ev);
    creaturesStep(f, dt, me, rand, ev);
    seenStep(f, dt, me, ev);
  } else if (f.phase === 'answer' && f.t >= ANSWER_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  return ev;
}

/** A player's blow: on a boarded door, on a creature (it staggers), or on Ilsabet or one of her people (the dark). */
export function swing(/** @type {Heart} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  /** @type {HeartEvent[]} */ const ev = [];
  if (f.phase !== 'light' && f.phase !== 'seen') return ev;
  /** @type {Array<{ d: number, what: string, k?: number, c?: Creature }>} */
  const hits = [];
  DOORS.forEach((d, k) => { if (f.open[k]) return; const r = reaches(eye, fwd, [d[0], 1.2, d[2]], STRIKE_REACH + 0.4); if (r < Infinity) hits.push({ d: r, what: 'door', k }); });
  for (const c of f.creatures) { const r = reaches(eye, fwd, [c.p[0], 1, c.p[2]]); if (r < Infinity) hits.push({ d: r, what: 'creature', c }); }
  for (const x of f.frights) { const r = reaches(eye, fwd, [x.p[0], 0.9, x.p[2]]); if (r < Infinity) hits.push({ d: r, what: 'person' }); }
  if (seenFrac(f) > 0) { const r = reaches(eye, fwd, [C[0], 1.3, C[2]]); if (r < Infinity) hits.push({ d: r, what: 'ilsabet' }); }
  const hit = hits.sort((a, b) => a.d - b.d)[0];
  if (!hit) return ev;
  if (hit.what === 'door') {
    const k = /** @type {number} */ (hit.k);
    f.hits[k] += 1;
    ev.push({ kind: 'doorHit', k, at: [...DOORS[k]], n: f.hits[k] });
    if (f.hits[k] >= DOOR_HITS) { f.open[k] = true; ev.push({ kind: 'door', k, at: [...DOORS[k]] }); }
  } else if (hit.what === 'creature' && hit.c) {
    hit.c.stun = STAGGER_S;
    ev.push({ kind: 'stagger', at: [...hit.c.p] });
  } else darken(f, ev, hit.what);
  return ev;
}

/**
 * For the probe: `light` opens every door and lights every lantern but one, `seen` lights them all, `read` reads the
 * plea, `fright` and `creature` send one now, `out` puts every lantern out, `haze` runs the clock a minute.
 */
export function skipTo(/** @type {Heart} */ f, /** @type {string} */ part) {
  /** @type {HeartEvent[]} */ const ev = [];
  if (f.phase !== 'light' && f.phase !== 'seen') return ev;
  const lightAll = (/** @type {number} */ n) => {
    f.open = f.open.map(() => true); f.taken = f.taken.map(() => true); f.carry = 0;
    f.lamps.forEach((l, k) => { if (k < n) { l.placed = true; l.lit = true; l.oil = OIL_S; f.shown[k] = true; } });
  };
  if (part === 'light') lightAll(LAMPS - 1);
  else if (part === 'seen') { lightAll(LAMPS); seenStep(f, 0, null, ev); }
  else if (part === 'read') { lightAll(LAMPS); if (f.phase === 'light') seenStep(f, 0, null, ev); answer(f, ev); }
  else if (part === 'fright') f.frightAt = f.t;
  else if (part === 'creature') f.creatureAt = f.t;
  else if (part === 'out') for (const l of f.lamps) { l.lit = false; l.oil = 0; }
  else if (part === 'haze') f.haze += HAZE_STEP_S;
  return ev;
}

// The template form `legend.ilsabet.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const ILSABET_TEXT = Object.freeze({
  enter: Object.freeze(['Ysmay\'s door opens onto a square at the heart of the dead city. The houses around it are boarded up, and the haze lies on the stones like water. Something is watching you, and it isn\'t Rodney.', 'legend.ilsabet.enter']),
  hint: Object.freeze(['Break into the boarded houses for lanterns, and light the posts around the square. Stand still near her frightened people. Lead the creatures away from the cellars. Don\'t strike anyone who is hers.', 'legend.ilsabet.hint']),
  carry: Object.freeze(['A lantern stands just inside, as if someone left it for you.', 'legend.ilsabet.carry']),
  full: Object.freeze(['Your hands are full. Light the lanterns you\'re carrying first.', 'legend.ilsabet.full']),
  fright: Object.freeze(['Someone comes out of the haze toward the light, to put it out.', 'legend.ilsabet.fright']),
  calm1: Object.freeze(['"...you are not one of his?"', 'legend.ilsabet.calm1']),
  calm2: Object.freeze(['"She said the light would only bring them."', 'legend.ilsabet.calm2']),
  calm3: Object.freeze(['"You stood still. His never stand still."', 'legend.ilsabet.calm3']),
  snuffed: Object.freeze(['A lantern goes dark. Somewhere, someone breathes out.', 'legend.ilsabet.snuffed']),
  creature: Object.freeze(['Something comes out of the haze, nose to the stones, toward a cellar.', 'legend.ilsabet.creature']),
  lost: Object.freeze(['Out at the edge of the square, it loses the scent and slinks back into the haze.', 'legend.ilsabet.lost']),
  found: Object.freeze(['A scream comes from under the street: it has found a cellar. The nearest light goes out, and the haze thickens.', 'legend.ilsabet.found']),
  darkened: Object.freeze(['The dark comes down all at once, every lantern with it. She thinks you are his.', 'legend.ilsabet.darkened']),
  seen: Object.freeze(['Every lantern is burning, and now you can see her: a woman in a reeve\'s chain, made of haze, standing between you and her people.', 'legend.ilsabet.seen']),
  seenSay: Object.freeze(['"You are his. You are all his, in the end. Go back and tell him there is no one here."', 'legend.ilsabet.seenSay']),
  badgeKept: Object.freeze(['Her eyes go to the badge you carry. "That\'s a Fighters Guild badge. I gave one like it to a boy, with a letter."', 'legend.ilsabet.badgeKept']),
  badgeGiven: Object.freeze(['"The Guild sent you? I sent them a boy with a letter, long ago. Did it ever reach them?"', 'legend.ilsabet.badgeGiven']),
  read: Object.freeze(['Stand in front of her and read James\'s plea aloud while the lanterns hold.', 'legend.ilsabet.read']),
  fade: Object.freeze(['Too many lanterns are out. She is gone into the haze again.', 'legend.ilsabet.fade']),
  plea1: Object.freeze(['You read: "To anyone who holds this. Send soldiers. Send healers. Send anyone."', 'legend.ilsabet.plea1']),
  plea2: Object.freeze(['"The walls are up, and we are inside them, and the things in the streets were our neighbours."', 'legend.ilsabet.plea2']),
  plea3: Object.freeze(['"I am sending the fastest boy we have. His name is James. If he reaches you, believe him."', 'legend.ilsabet.plea3']),
  plea4: Object.freeze(['"We are still here. Ilsabet Corrow, reeve."', 'legend.ilsabet.plea4']),
  answer1: Object.freeze(['She says the last line with you. The haze around her thins, and she is only a tired woman in a reeve\'s chain.', 'legend.ilsabet.answer1']),
  answer2: Object.freeze(['"Ilsabet. That is my name. I wrote that. I sent him." She looks at the lanterns. "He reached you."', 'legend.ilsabet.answer2']),
  answer3: Object.freeze(['"I made myself the dark so they could hide in it. I forgot I was ever anything else."', 'legend.ilsabet.answer3']),
  answer4: Object.freeze(['Doors open round the square. People come out of the cellars, blinking at the light: the ones the lanterns showed you, and more.', 'legend.ilsabet.answer4']),
  answer5: Object.freeze(['"We know the servants\' ways into the castle. When you go for him, we will show you."', 'legend.ilsabet.answer5']),
  wayOut: Object.freeze(['Ysmay\'s door', 'legend.ilsabet.wayOut']),
});

/** What each person a lantern shows says: their name, and who they were. One for each post round the ring. */
export const ILSABET_PEOPLE = Object.freeze([
  Object.freeze(['"Pip. I am Pip. I am not scared of the dark. I am scared of what is in it."', 'legend.ilsabet.person0']),
  Object.freeze(['"Agna Fell. I carried water to the reeve\'s house for forty years. I still do."', 'legend.ilsabet.person1']),
  Object.freeze(['"Do not look at me. ...Tobin. It was Tobin."', 'legend.ilsabet.person2']),
  Object.freeze(['"Old Rusk. I kept the city clock. It stopped the night he raised the wall."', 'legend.ilsabet.person3']),
  Object.freeze(['"Corran, the smith\'s boy. The smith is gone. I kept his hammer."', 'legend.ilsabet.person4']),
  Object.freeze(['"Sister Maud. I kept the chapel lamps, until there was nothing left to light them for."', 'legend.ilsabet.person5']),
  Object.freeze(['"Herrick. I kept the inn on Tallow Street. Nobody has paid since."', 'legend.ilsabet.person6']),
  Object.freeze(['"Wil. Ilsabet found me in the street. She finds everyone."', 'legend.ilsabet.person7']),
]);
