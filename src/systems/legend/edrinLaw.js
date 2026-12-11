// @ts-check
// HALE'S POST, the rules (Legend chapter 6, src/quests/files/LG06.js). Pure: no world, no renderer. The host
// (edrinHost.js) steps them and draws what they say; the staging is edrinShow.js.
//
// The ruined fort on the road out of Cromwark, held by its dead. Two parts:
// - The test at the gate. Edrin Hale watches from the wall over the gate while his dead come out of the barracks at
//   the players, and a crossbowman on each of the four corner steps looses at them on a shown line. A crossbowman
//   beaten with BEAT_HITS blows kneels and shoots no more; a blow on one who kneels kills him, and Edrin calls the
//   whole garrison to arms again, every crossbowman back on his feet. All four kneeling at once ends the test.
// - The night. With James's name between them, Edrin comes down to the gate and his dead hold it beside the players
//   until dawn, while Rodney's creatures come down the road out of the blight. Braziers along the road hold the
//   blight's edge back while they burn; a creature passing a lit one snuffs it, and a blow lights it again, which
//   pushes the edge back if it was close. A creature that reaches the gate is cut down by Edrin if he is ready, and
//   otherwise costs the gate some of its hold. At no hold, or the blight at the gate, the night begins again.
// At dawn Edrin asks who holds the road now. A blow on the Guild's standard or on his offered shield answers him.
// Every number here is unplaytested.

export const EDRIN_IDS = Object.freeze({ stage: 'edrin', id: 0x7ffffc00, block: 'HALEPOST.RDB', blockIndex: 901200, salt: 17, name: "Hale's Post" });

// ---- the fort: a walled yard, the gate in the north wall, the road running north out of it to the blight.
export const EDRIN_CENTRE = Object.freeze([32, 0, 35]);
export const YARD_HALF_W = 12;
export const NORTH_Z = 24;
export const SOUTH_Z = 46;
export const WALL_H = 4.5;
export const GATE_HALF = 2.5;
export const ROAD_HALF = 3;
export const ROAD_END_Z = 2;
export const EDRIN_ARRIVE = Object.freeze([32, 0, 42]);
export const EDRIN_ARRIVE_YAW = Math.PI;
export const EDRIN_EXIT_AT = Object.freeze([32, 0, SOUTH_Z - 0.1]);
export const EDRIN_EXIT = Object.freeze({ w: 2.6, h: 3 });
export const BARRACKS = Object.freeze([Object.freeze([20.2, 0, 36]), Object.freeze([43.8, 0, 36])]);
export const POST_H = 1.2;
export const POST_HALF = 1.1;
export const POSTS = Object.freeze([Object.freeze([22.8, POST_H, 26.8]), Object.freeze([41.2, POST_H, 26.8]), Object.freeze([22.8, POST_H, 43.2]), Object.freeze([41.2, POST_H, 43.2])]);
export const EDRIN_ON_WALL = Object.freeze([32, WALL_H - 0.9, NORTH_Z + 0.9]);
export const EDRIN_AT_GATE = Object.freeze([32, 0, NORTH_Z + 1.6]);
export const BRAZIERS = Object.freeze([Object.freeze([30, 0, 21]), Object.freeze([34, 0, 16]), Object.freeze([30, 0, 11]), Object.freeze([34, 0, 6])]);
export const STANDARD_AT = Object.freeze([28.4, 0, NORTH_Z + 2.2]);

// ---- the test at the gate.
export const SOLDIER_EVERY = 4.5;
export const SOLDIERS_MAX = 5;
export const SOLDIER_SPEED = 1.5;
export const SOLDIER_REACH = 1.6;
export const SOLDIER_WIND_S = 0.8;
export const SOLDIER_HURT = 0.05;
export const SOLDIER_COOL = 1.2;
export const SOLDIER_HITS = 3;
export const BOLT_FIRST = Object.freeze([2, 3.5, 5, 6.5]);
export const BOLT_EVERY = 6;
export const AIM_S = 1.6;
export const BOLT_HALF_W = 0.6;
export const BOLT_HURT = 0.1;
export const BEAT_HITS = 4;

// ---- between: Edrin's words, and his walk down to the gate.
export const TRUCE_S = 15;
export const TRUCE_LINES_AT = Object.freeze([0.8, 5, 10]);
export const EDRIN_DOWN_AT = 6;

// ---- the night.
export const DAWN_S = 150;
export const BURN_S = 75;
export const PRESS_DRAIN = 0.1;
export const HOLD_GAP = 1;
export const CREEP = 0.25;
export const EDGE_START = 3.5;
export const EDGE_MIN = 2.5;
export const EDGE_FALL_Z = NORTH_Z - 1;
export const PUSH_R = 5;
export const PUSH_M = 5;
export const BLIGHT_HURT = 0.03;
export const SPAWN_S = 4;
export const SPAWN_S_LATE = 2.6;
export const CREATURES_MAX = 10;
export const CREATURE_SPEED = 1.7;
export const CREATURE_HITS = 2;
export const SNUFF_R = 1.3;
export const BITE_R = 1.3;
export const BITE_S = 1.5;
export const BITE_HURT = 0.04;
export const EDRIN_GUARD_S = 7;
export const VOLLEY_S = 9;
export const VOLLEY_FROM_Z = 12;
export const LEAK = 0.15;
export const FALL_S = 7;

// ---- dawn: the question, and rest.
export const ANSWER_S = 30;
export const REST_S = 13;
export const REST_LINES_AT = Object.freeze([1, 5.5, 9.5]);

export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

/** @typedef {'test'|'truce'|'night'|'fallen'|'ask'|'rest'|'done'} Phase */
/** @typedef {'guild'|'me'} Answer */

const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/** Whether a point is on the yard's floor (inside the walls). */
export const inYard = (/** @type {readonly number[]} */ p) => Math.abs(p[0] - EDRIN_CENTRE[0]) < YARD_HALF_W && p[2] > NORTH_Z && p[2] < SOUTH_Z;
/** Whether a point is on the road outside the gate. */
export const onRoad = (/** @type {readonly number[]} */ p) => Math.abs(p[0] - EDRIN_CENTRE[0]) < ROAD_HALF && p[2] > ROAD_END_Z && p[2] <= NORTH_Z;
/** How far a point is from a crossbowman's line, and whether it is along it (past him, toward the target and on). */
export function offLine(/** @type {readonly number[]} */ from, /** @type {readonly number[]} */ to, /** @type {readonly number[]} */ p) {
  const dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  const along = (p[0] - from[0]) * ux + (p[2] - from[2]) * uz;
  return { off: Math.abs(-(p[0] - from[0]) * uz + (p[2] - from[2]) * ux), along };
}

/**
 * @typedef {{ p: number[], hp: number, wind: number, cool: number }} Soldier
 * @typedef {{ kneel: boolean, hits: number, next: number, aim: { to: number[], land: number } | null }} Crossbow
 * @typedef {{ p: number[], hp: number, snuffed: number[], biteAt: number }} Creature
 * @typedef {{ phase: Phase, t: number, at: number,
 *   soldiers: Soldier[], soldierAt: number, door: number, fallen: number, rallies: number, crossbows: Crossbow[],
 *   fuel: number[], edge: number, creatures: Creature[], spawnAt: number, guardAt: number, volleyAt: number, hold: number,
 *   dawn: number, nights: number, answer: Answer | null }} Post
 * @typedef {{ kind: string, k?: number, n?: number, at?: number[], to?: number[], from?: number[], hurt?: number, inside?: boolean,
 *   answer?: Answer, why?: string }} PostEvent
 */

const freshCrossbows = () => BOLT_FIRST.map((t) => ({ kneel: false, hits: 0, next: t, aim: null }));

/** A new fight, at the gate's test, or straight into the night (`night`, for a return after a lost one). */
export function newPost(/** @type {'test'|'night'} */ from = 'test') {
  /** @type {Post} */
  const f = {
    phase: 'test', t: 0, at: 0,
    soldiers: [], soldierAt: 1.5, door: 0, fallen: 0, rallies: 0, crossbows: freshCrossbows(),
    fuel: BRAZIERS.map(() => 1), edge: EDGE_START, creatures: [], spawnAt: 2, guardAt: 0, volleyAt: VOLLEY_S, hold: 1,
    dawn: 0, nights: 0, answer: null,
  };
  if (from === 'night') startNight(f);
  return f;
}

/** The night from its start: braziers lit, the edge far up the road, the gate whole. */
function startNight(/** @type {Post} */ f) {
  f.phase = 'night'; f.t = 0; f.soldiers = [];
  f.fuel = BRAZIERS.map(() => 1); f.edge = EDGE_START; f.creatures = []; f.spawnAt = 2; f.guardAt = 0; f.volleyAt = VOLLEY_S; f.hold = 1; f.dawn = 0;
  f.nights += 1;
}

export const kneeling = (/** @type {Post} */ f) => f.crossbows.filter((c) => c.kneel).length;
export const isLit = (/** @type {Post} */ f, /** @type {number} */ k) => f.fuel[k] > 0;
/** Whether brazier k stands in the blight (north of its edge): it cannot be lit there. */
export const inBlight = (/** @type {Post} */ f, /** @type {number} */ k) => BRAZIERS[k][2] <= f.edge + 0.3;
export const dawnFrac = (/** @type {Post} */ f) => (f.phase === 'night' || f.phase === 'fallen' ? Math.min(1, f.dawn / DAWN_S) : f.phase === 'ask' || f.phase === 'rest' || f.phase === 'done' ? 1 : 0);

// ---- the test.
function testStep(/** @type {Post} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {PostEvent[]} */ ev) {
  if (f.t >= f.soldierAt && f.soldiers.length < SOLDIERS_MAX) {
    const d = BARRACKS[f.door];
    f.soldiers.push({ p: [d[0] + (f.door ? -0.6 : 0.6), 0, d[2] + (rand() - 0.5) * 1.2], hp: SOLDIER_HITS, wind: 0, cool: 0 });
    ev.push({ kind: 'soldier', k: f.door });
    f.door = 1 - f.door; f.soldierAt = f.t + SOLDIER_EVERY;
  }
  for (const s of f.soldiers) {
    s.cool = Math.max(0, s.cool - dt);
    if (!me) continue;
    const d = flat(s.p, me);
    if (s.wind > 0) {
      s.wind -= dt;
      if (s.wind <= 0) { s.wind = 0; s.cool = SOLDIER_COOL; ev.push({ kind: 'blow', at: [...s.p], inside: d <= SOLDIER_REACH + 0.4, hurt: SOLDIER_HURT }); }
      continue;
    }
    if (d <= SOLDIER_REACH) { if (s.cool <= 0) { s.wind = SOLDIER_WIND_S; ev.push({ kind: 'wind', at: [...s.p] }); } continue; }
    s.p[0] += ((me[0] - s.p[0]) / d) * SOLDIER_SPEED * dt; s.p[2] += ((me[2] - s.p[2]) / d) * SOLDIER_SPEED * dt;
  }
  f.crossbows.forEach((c, k) => {
    if (c.kneel) { c.aim = null; return; }
    if (c.aim && f.t >= c.aim.land) {
      const { off, along } = me ? offLine(POSTS[k], c.aim.to, me) : { off: Infinity, along: -1 };
      ev.push({ kind: 'bolt', k, from: [...POSTS[k]], to: c.aim.to, inside: off <= BOLT_HALF_W && along > 0, hurt: BOLT_HURT });
      c.aim = null; c.next = f.t + BOLT_EVERY;
    } else if (!c.aim && me && f.t >= c.next) {
      c.aim = { to: [me[0], 0, me[2]], land: f.t + AIM_S };
      ev.push({ kind: 'aim', k, from: [...POSTS[k]], to: [me[0], 0, me[2]] });
    }
  });
}

/** A swing in the test: the nearest soldier or crossbowman in front of it. */
function testSwing(/** @type {Post} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {PostEvent[]} */ ev) {
  /** @type {Array<{ d: number, s?: Soldier, k?: number }>} */
  const hits = [];
  for (const s of f.soldiers) { const d = reaches(eye, fwd, [s.p[0], 1, s.p[2]]); if (d < Infinity) hits.push({ d, s }); }
  POSTS.forEach((p, k) => { const d = reaches(eye, fwd, [p[0], p[1] + (f.crossbows[k].kneel ? 0.5 : 1), p[2]], STRIKE_REACH + 0.4); if (d < Infinity) hits.push({ d, k }); });
  const hit = hits.sort((a, b) => a.d - b.d)[0];
  if (!hit) return;
  if (hit.s) {
    hit.s.hp -= 1; hit.s.wind = 0;
    ev.push({ kind: 'soldierHit', at: [...hit.s.p] });
    if (hit.s.hp <= 0) { f.soldiers = f.soldiers.filter((x) => x !== hit.s); f.fallen += 1; ev.push({ kind: 'soldierDown', at: [...hit.s.p], n: f.fallen }); }
    return;
  }
  const k = /** @type {number} */ (hit.k), c = f.crossbows[k];
  if (c.kneel) {
    // A blow on a man who has yielded: Edrin calls them all up again.
    f.rallies += 1;
    f.crossbows = freshCrossbows().map((x) => ({ ...x, next: f.t + x.next }));
    ev.push({ kind: 'slain', k, at: [...POSTS[k]] }, { kind: 'rally', n: f.rallies });
    return;
  }
  c.hits += 1; c.aim = null; c.next = Math.max(c.next, f.t + 1.2);
  ev.push({ kind: 'crossbowHit', k, at: [...POSTS[k]], n: c.hits });
  if (c.hits >= BEAT_HITS) {
    c.kneel = true;
    ev.push({ kind: 'kneel', k, at: [...POSTS[k]], n: kneeling(f) });
    if (kneeling(f) === POSTS.length) { f.phase = 'truce'; f.t = 0; f.soldiers = []; ev.push({ kind: 'truce' }); }
  }
}

// ---- the night.
function nightStep(/** @type {Post} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {PostEvent[]} */ ev) {
  f.dawn += dt;
  // Braziers burn, faster where the blight presses on them; the edge creeps down the road to the next lit one.
  const holdK = BRAZIERS.map((b, k) => k).filter((k) => isLit(f, k) && BRAZIERS[k][2] > f.edge).sort((a, b) => BRAZIERS[a][2] - BRAZIERS[b][2])[0];
  const holdZ = holdK == null ? Infinity : BRAZIERS[holdK][2] - HOLD_GAP;
  f.edge = Math.min(f.edge + CREEP * dt, holdZ);
  BRAZIERS.forEach((b, k) => {
    if (!isLit(f, k)) return;
    const pressed = k === holdK && f.edge >= holdZ - 0.05;
    f.fuel[k] = Math.max(0, f.fuel[k] - dt / BURN_S - (pressed ? PRESS_DRAIN * dt : 0));
    if (f.fuel[k] <= 0) ev.push({ kind: 'out', k, at: [...b], why: pressed ? 'blight' : 'burnt' });
  });
  if (me && onRoad(me) && me[2] < f.edge) ev.push({ kind: 'chill', hurt: BLIGHT_HURT * dt });
  // Creatures out of the edge.
  if (f.t >= f.spawnAt && f.creatures.length < CREATURES_MAX) {
    f.creatures.push({ p: [EDRIN_CENTRE[0] + (rand() - 0.5) * 3.2, 0, f.edge], hp: CREATURE_HITS, snuffed: [], biteAt: 0 });
    f.spawnAt = f.t + (f.dawn > DAWN_S / 2 ? SPAWN_S_LATE : SPAWN_S);
    ev.push({ kind: 'creature', at: [EDRIN_CENTRE[0], 0, f.edge] });
  }
  for (const c of f.creatures) {
    const near = me && flat(c.p, me) < BITE_R && me[2] <= NORTH_Z + 3;
    if (near) {
      if (f.t - c.biteAt >= BITE_S) { c.biteAt = f.t; ev.push({ kind: 'bite', at: [...c.p], hurt: BITE_HURT }); }
      continue;
    }
    c.p[2] += CREATURE_SPEED * dt;
    c.p[0] += (EDRIN_CENTRE[0] - c.p[0]) * Math.min(1, dt * 0.4);
    BRAZIERS.forEach((b, k) => {
      if (isLit(f, k) && !c.snuffed.includes(k) && flat(c.p, b) < SNUFF_R) { f.fuel[k] = 0; c.snuffed.push(k); ev.push({ kind: 'snuff', k, at: [...b] }); }
    });
  }
  // At the gate: Edrin, when ready; otherwise the gate takes it.
  for (const c of f.creatures.filter((x) => x.p[2] >= NORTH_Z)) {
    f.creatures = f.creatures.filter((x) => x !== c);
    if (f.t >= f.guardAt) { f.guardAt = f.t + EDRIN_GUARD_S; ev.push({ kind: 'guard', at: [...c.p] }); }
    else { f.hold = Math.max(0, f.hold - LEAK); ev.push({ kind: 'leak', at: [...c.p], n: Math.round(f.hold * 100) }); }
  }
  // The dead on the wall loose at whatever is nearest the gate.
  if (f.t >= f.volleyAt) {
    f.volleyAt = f.t + VOLLEY_S;
    const lead = f.creatures.filter((c) => c.p[2] > VOLLEY_FROM_Z).sort((a, b) => b.p[2] - a.p[2])[0];
    if (lead) { f.creatures = f.creatures.filter((x) => x !== lead); ev.push({ kind: 'volley', at: [...lead.p] }); }
  }
  if (f.hold <= 0 || f.edge >= EDGE_FALL_Z) {
    f.phase = 'fallen'; f.t = 0;
    ev.push({ kind: 'fall', why: f.hold <= 0 ? 'hold' : 'blight' });
    return;
  }
  if (f.dawn >= DAWN_S) {
    f.phase = 'ask'; f.t = 0; f.creatures = [];
    ev.push({ kind: 'sunrise' });
  }
}

/** Light brazier k, or stoke it; a light near the edge pushes the blight back up the road. */
export function lightBrazier(/** @type {Post} */ f, /** @type {number} */ k) {
  /** @type {PostEvent[]} */ const ev = [];
  if (f.phase !== 'night' || !BRAZIERS[k] || inBlight(f, k)) return ev;
  const was = isLit(f, k);
  f.fuel[k] = 1;
  ev.push({ kind: was ? 'stoke' : 'lit', k, at: [...BRAZIERS[k]] });
  if (!was && BRAZIERS[k][2] - f.edge < PUSH_R) {
    f.edge = Math.max(EDGE_MIN, f.edge - PUSH_M);
    ev.push({ kind: 'push', k, at: [EDRIN_CENTRE[0], 0, f.edge] });
  }
  return ev;
}

/** A swing in the night: the nearest creature or brazier in front of it. */
function nightSwing(/** @type {Post} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {PostEvent[]} */ ev) {
  /** @type {Array<{ d: number, c?: Creature, k?: number }>} */
  const hits = [];
  for (const c of f.creatures) { const d = reaches(eye, fwd, [c.p[0], 0.9, c.p[2]]); if (d < Infinity) hits.push({ d, c }); }
  BRAZIERS.forEach((b, k) => { const d = reaches(eye, fwd, [b[0], 1, b[2]]); if (d < Infinity) hits.push({ d: d + 0.2, k }); });
  const hit = hits.sort((a, b) => a.d - b.d)[0];
  if (!hit) return;
  if (hit.c) {
    hit.c.hp -= 1;
    ev.push({ kind: 'creatureHit', at: [...hit.c.p] });
    if (hit.c.hp <= 0) { f.creatures = f.creatures.filter((x) => x !== hit.c); ev.push({ kind: 'creatureDown', at: [...hit.c.p] }); }
    return;
  }
  ev.push(...lightBrazier(f, /** @type {number} */ (hit.k)));
}

/** Answer Edrin at dawn. */
export function answer(/** @type {Post} */ f, /** @type {Answer} */ a) {
  /** @type {PostEvent[]} */ const ev = [];
  if (f.phase !== 'ask') return ev;
  f.answer = a; f.phase = 'rest'; f.t = 0;
  ev.push({ kind: 'answer', answer: a });
  return ev;
}

/** A swing at dawn: the standard answers "the Guild", his shield "I do". */
function askSwing(/** @type {Post} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {PostEvent[]} */ ev) {
  const std = reaches(eye, fwd, [STANDARD_AT[0], 1.6, STANDARD_AT[2]]), shield = reaches(eye, fwd, [EDRIN_AT_GATE[0], 1.1, EDRIN_AT_GATE[2]]);
  if (std === Infinity && shield === Infinity) return;
  ev.push(...answer(f, std <= shield ? 'guild' : 'me'));
}

/** A player's blow, by phase. */
export function swing(/** @type {Post} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  /** @type {PostEvent[]} */ const ev = [];
  if (f.phase === 'test') testSwing(f, eye, fwd, ev);
  else if (f.phase === 'night') nightSwing(f, eye, fwd, ev);
  else if (f.phase === 'ask') askSwing(f, eye, fwd, ev);
  return ev;
}

/**
 * The fight's step.
 * @param {Post} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand @returns {PostEvent[]}
 */
export function postStep(f, dt, me, rand) {
  /** @type {PostEvent[]} */ const ev = [];
  f.t += dt; f.at += dt;
  if (f.phase === 'test') testStep(f, dt, me, rand, ev);
  else if (f.phase === 'truce' && f.t >= TRUCE_S) { startNight(f); ev.push({ kind: 'night', n: f.nights }); }
  else if (f.phase === 'night') nightStep(f, dt, me, rand, ev);
  else if (f.phase === 'fallen' && f.t >= FALL_S) { startNight(f); ev.push({ kind: 'night', n: f.nights }); }
  else if (f.phase === 'ask' && f.t >= ANSWER_S) ev.push(...answer(f, 'guild'));
  else if (f.phase === 'rest' && f.t >= REST_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  return ev;
}

/** For the probe: ends the current part as if the players had (`truce`, `night`, `dawn`, `fall`, `answer`). */
export function skipTo(/** @type {Post} */ f, /** @type {string} */ part) {
  /** @type {PostEvent[]} */ const ev = [];
  if (part === 'truce' && f.phase === 'test') { f.crossbows.forEach((c) => { c.kneel = true; c.aim = null; }); f.phase = 'truce'; f.t = 0; f.soldiers = []; ev.push({ kind: 'truce' }); }
  else if (part === 'night' && (f.phase === 'test' || f.phase === 'truce')) { startNight(f); ev.push({ kind: 'night', n: f.nights }); }
  else if (part === 'dawn' && f.phase === 'night') f.dawn = DAWN_S;
  else if (part === 'fall' && f.phase === 'night') f.hold = 0;
  else if (part === 'answer' && f.phase === 'ask') ev.push(...answer(f, 'guild'));
  return ev;
}

// The template form `legend.edrin.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const EDRIN_TEXT = Object.freeze({
  enter: Object.freeze(['Snow on a broken wall, a road running north into the dark, and a fort still keeping watch. On the wall over the gate, a captain in a frosted helm raises his hand, and his dead come out of the barracks.', 'legend.edrin.enter']),
  hint: Object.freeze(['Beat the crossbowmen on the corner steps until they kneel. Don\'t strike a man who is kneeling.', 'legend.edrin.hint']),
  call: Object.freeze(['"Hold the gate!" Edrin Hale calls from the wall. "Nothing out of the city passes!"', 'legend.edrin.call']),
  kneel: Object.freeze(['The crossbowman lowers his bow and kneels.', 'legend.edrin.kneel']),
  slain: Object.freeze(['"You kill my men on their knees?" Edrin roars. "To arms! All of you, to arms!"', 'legend.edrin.slain']),
  // His words when all four kneel, by what the player did with James's badge (src/quests/files/LG01.js).
  kept1: Object.freeze(['Edrin looks down at the badge you carry, and for one breath he does not move.', 'legend.edrin.kept1']),
  kept2: Object.freeze(['"That is James\'s. I gave it to him myself, the night I sent him out with our plea. He got through?"', 'legend.edrin.kept2']),
  returned1: Object.freeze(['"Stand down!" Edrin calls, and the yard goes still. "You fight like the Guild. Who sent you?"', 'legend.edrin.returned1']),
  returned2: Object.freeze(['You tell him the Fighters Guild ledger has a new line for James: round finished. "Finished," Edrin says. "Then the plea got out."', 'legend.edrin.returned2']),
  unknown1: Object.freeze(['"Stand down!" Edrin calls, and the yard goes still. "Who are you, that my men kneel to you?"', 'legend.edrin.unknown1']),
  unknown2: Object.freeze(['You say James\'s name, and Edrin is quiet for a long time. "I sent him out with our plea. He got through?"', 'legend.edrin.unknown2']),
  truce3: Object.freeze(['He comes down from the wall. "Then you\'re not one of the things from the city. Stand at the gate with us. They come down the road every night, and the braziers are all that keep the dark back."', 'legend.edrin.truce3']),
  night: Object.freeze(['Something comes down the road out of the blight. Keep the braziers lit, cut down what passes them, and hold until dawn.', 'legend.edrin.night']),
  out: Object.freeze(['A brazier on the road goes out, and the dark comes on.', 'legend.edrin.out']),
  push: Object.freeze(['The brazier catches, and the blight pulls back up the road.', 'legend.edrin.push']),
  leak: Object.freeze(['Something reaches the gate and the timbers groan.', 'legend.edrin.leak']),
  fall: Object.freeze(['The gate gives. Edrin\'s dead drag it shut again behind you, and the night starts over.', 'legend.edrin.fall']),
  sunrise: Object.freeze(['The sky over the east wall turns grey, then gold. The things on the road turn and run from the light, and the blight pulls back to where it came from.', 'legend.edrin.sunrise']),
  ask: Object.freeze(['Edrin Hale turns from the gate and holds out his shield to you. "My watch is done. Who holds the road now?" Strike the Guild\'s standard to answer, or take his shield.', 'legend.edrin.ask']),
  guild1: Object.freeze(['"The Adventurers Guild," Edrin says. "Selantha\'s people. Good. Tell them this: the barrier has an anchor, something that holds it up. I saw it the night the city closed."', 'legend.edrin.guild1']),
  me1: Object.freeze(['You take the shield. "You, then," Edrin says. "Good. Tell the Guild this: the barrier has an anchor, something that holds it up. I saw it the night the city closed."', 'legend.edrin.me1']),
  rest2: Object.freeze(['"Two winters," he says. "Two winters on half rations, and everyone who came out of that city got home." He lies down by the gate, and his garrison lies down with him.', 'legend.edrin.rest2']),
  rest3: Object.freeze(['The snow covers them. The post is quiet, and the road is yours.', 'legend.edrin.rest3']),
  wayOut: Object.freeze(['The way back', 'legend.edrin.wayOut']),
});
