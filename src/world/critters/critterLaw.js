// @ts-check
// Wilderness critters: small harmless creatures that wander outside towns and take food from the player's hand.
// This file is the pure part: the roster, where they stand on a given day, how they move, which picture shows and
// which food they take. critterArt.js loads their pictures, critterHost.js puts them in the world.
// Card: tools/codex/cards/wild-critters.md.

/** Texture archive the critters' frames are uploaded under (a free six-digit number, like the peers' 900000). */
export const CRITTER_ARCHIVE = 900700;

/** Frame order in each creature's strip (public/art/bunnyfall-critters/<kind>.png, written by tools/critterSprites.mjs). */
export const CRITTER_FRAMES = Object.freeze(['front-0', 'front-1', 'front-2', 'front-3', 'back-0', 'back-1', 'back-2', 'back-3',
  'idle-0', 'idle-1', 'eat-0', 'eat-1']);
export const FRAME = Object.freeze({ front: 0, back: 4, idle: 8, blink: 9, eat: 10 });

/** The strips were drawn with townsfolk at about 125px for the player's 1.8m. */
export const PX_METRES = 1.8 / 125;
export const NATIVE_PER_METRE = 40;

export const CELL_METRES = 160;        // one roll per cell of the world per day
export const CELL_CHANCE = 0.45;       // share of cells with a critter
export const ACTIVE_METRES = 200;      // critters further than this from the player are not kept
export const WANDER_METRES = 9;        // how far a walker strays from its spot
export const WALK_SPEED = 0.6;         // metres per second
export const FOLLOW_SPEED = 1.6;       // a fed walker keeps up with a walking player
export const NOTICE_METRES = 5;        // a walker stops and looks at a player this close
export const FORGET_METRES = 8;        // and goes back to wandering past this
export const SITTER_LOOK_METRES = 12;  // a sitter turns to a player this close
export const FOLLOW_SECONDS = 90;      // a fed walker follows the player this long
export const FOLLOW_NEAR_METRES = 2.5; // and stops this close
export const FOLLOW_LOST_METRES = 30;  // and gives up past this
export const EAT_SECONDS = 3;
export const WALK_FRAME_S = 0.18;
export const EAT_FRAME_S = 0.3;
export const TURN_RATE = 4;            // radians per second when turning to look at the player
export const BACK_IN = -0.15, BACK_OUT = 0.15; // facing dot at which the back picture shows, and stops showing

/**
 * Template indexes of foods. Survival foods (systems/survival/food.js TEMPLATE) and the foraging mod's
 * (professions/foragingLaw.js FT) are both listed, so a creature likes the apple whichever way it was got.
 */
const T = Object.freeze({ Apple: 532, Orange: 533, Bread: 534, RawFish: 535, CookedFish: 536, Meat: 537, RawMeat: 538,
  ForageFish: 1605, ForageApple: 1608, ForageOrange: 1609, Mushroom: 1610, Egg: 1611 });

/**
 * @typedef {{ name: string, sits: boolean, weight: number, likes: readonly number[], blurb: string }} CritterKind
 * `sits`: stays on its spot and turns to the player; its walk rows play as fidgets.
 */
/** @type {Readonly<Record<string, Readonly<CritterKind>>>} */
export const CRITTERS = Object.freeze({
  mosscap: Object.freeze({ name: 'Mosscap', sits: false, weight: 3, likes: Object.freeze([T.Mushroom]), blurb: 'A shy forest girl with a mushroom cap.' }),
  puddle: Object.freeze({ name: 'Puddle', sits: false, weight: 2, likes: Object.freeze([T.RawFish, T.CookedFish, T.ForageFish]), blurb: 'A girl made of clear water, humming to herself.' }),
  wooly: Object.freeze({ name: 'Wooly', sits: false, weight: 3, likes: Object.freeze([T.Bread]), blurb: 'A sleepy sheep girl in a cloud of wool.' }),
  fledge: Object.freeze({ name: 'Fledge', sits: false, weight: 2, likes: Object.freeze([T.Apple, T.ForageApple]), blurb: 'A harpy girl, more feathers than sense.' }),
  dumpling: Object.freeze({ name: 'Dumpling', sits: false, weight: 3, likes: Object.freeze([T.Bread]), blurb: 'A round little bird that waddles more than it flies.' }),
  tritail: Object.freeze({ name: 'Tritail', sits: true, weight: 2, likes: Object.freeze([T.RawFish, T.CookedFish, T.ForageFish, T.Meat, T.RawMeat]), blurb: 'A three-tailed fox cat, watching you closely.' }),
  puddling: Object.freeze({ name: 'Puddling', sits: false, weight: 3, likes: Object.freeze([T.Orange, T.ForageOrange, T.Apple, T.ForageApple]), blurb: 'A wobbly pudding slime. It smells of caramel.' }),
});
export const CRITTER_KINDS = Object.freeze(Object.keys(CRITTERS));

/** A small seeded generator (mulberry32) over the given integers. @param {...number} parts */
export function rollsOf(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x85ebca6b); h = (h ^ (h >>> 13)) >>> 0; }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} r 0..1 */
export function kindOfRoll(r) {
  let total = 0;
  for (const k of CRITTER_KINDS) total += CRITTERS[k].weight;
  let at = r * total;
  for (const k of CRITTER_KINDS) { at -= CRITTERS[k].weight; if (at < 0) return k; }
  return CRITTER_KINDS[CRITTER_KINDS.length - 1];
}

/**
 * @typedef {{ cell: string, day: number, kind: string, x: number, z: number, yaw: number, seed: number }} CritterSpot
 * x and z are world coordinates (native units).
 */

/**
 * The critters of the cells around a world point on a day: the same for every player on the same day.
 * @param {{ x: number, z: number }} here world coordinates
 * @param {number} day
 * @param {number} [reach] metres
 * @returns {CritterSpot[]}
 */
export function spotsNear(here, day, reach = ACTIVE_METRES) {
  const cellN = CELL_METRES * NATIVE_PER_METRE, reachN = reach * NATIVE_PER_METRE;
  const cx0 = Math.floor((here.x - reachN) / cellN), cx1 = Math.floor((here.x + reachN) / cellN);
  const cz0 = Math.floor((here.z - reachN) / cellN), cz1 = Math.floor((here.z + reachN) / cellN);
  /** @type {CritterSpot[]} */
  const out = [];
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) {
      const r = rollsOf(cx, cz, day, 0x63726974);
      if (r() >= CELL_CHANCE) continue;
      const kind = kindOfRoll(r());
      const x = (cx + 0.1 + 0.8 * r()) * cellN, z = (cz + 0.1 + 0.8 * r()) * cellN;
      if (Math.hypot(x - here.x, z - here.z) > reachN) continue;
      out.push({ cell: `${cx},${cz}`, day, kind, x, z, yaw: r() * Math.PI * 2, seed: (r() * 4294967296) >>> 0 });
    }
  }
  return out;
}

/**
 * @typedef {{
 *   cell: string, day: number, kind: string, sits: boolean, x: number, z: number, hx: number, hz: number, yaw: number,
 *   act: 'idle' | 'walk' | 'watch' | 'eat' | 'fidget', t: number, tx: number, tz: number, anim: number, follow: number,
 *   back: boolean, roll: () => number,
 * }} Critter
 */

/** @param {CritterSpot} s @returns {Critter} */
export function critterOf(s) {
  const roll = rollsOf(s.seed, 7);
  return { cell: s.cell, day: s.day, kind: s.kind, sits: !!CRITTERS[s.kind]?.sits, x: s.x, z: s.z, hx: s.x, hz: s.z, yaw: s.yaw,
    act: 'idle', t: 1 + roll() * 4, tx: s.x, tz: s.z, anim: roll() * 10, follow: 0, back: false, roll };
}

/** @param {number} a */
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
/** Turns `from` toward `to` by at most `step`. @param {number} from @param {number} to @param {number} step */
export function turnToward(from, to, step) {
  const d = wrap(to - from);
  return Math.abs(d) <= step ? to : wrap(from + Math.sign(d) * step);
}
/** The yaw that faces from a to b; facing is (sin yaw, cos yaw) on x and z. */
export const yawTo = (/** @type {number} */ ax, /** @type {number} */ az, /** @type {number} */ bx, /** @type {number} */ bz) => Math.atan2(bx - ax, bz - az);

/**
 * One step of a critter. Positions are world coordinates; `player` is null when there is none to react to.
 * @param {Critter} c
 * @param {number} dt seconds
 * @param {{ player: { x: number, z: number } | null, walkable: (x: number, z: number) => boolean }} o
 */
export function stepCritter(c, dt, { player, walkable }) {
  c.anim += dt;
  const N = NATIVE_PER_METRE;
  const d = player ? Math.hypot(player.x - c.x, player.z - c.z) / N : Infinity;
  const face = () => { if (player && d > 0.05) c.yaw = turnToward(c.yaw, yawTo(c.x, c.z, player.x, player.z), TURN_RATE * dt); };
  if (c.act === 'eat') {
    face();
    c.t -= dt;
    if (c.t <= 0) { c.act = 'idle'; c.t = 2 + c.roll() * 3; }
    return;
  }
  if (c.sits) {
    if (d < SITTER_LOOK_METRES) face();
    c.t -= dt;
    if (c.t > 0) return;
    if (c.act === 'fidget') { c.act = 'idle'; c.t = 5 + c.roll() * 7; } else { c.act = 'fidget'; c.anim = 0; c.t = 8 * WALK_FRAME_S; }
    return;
  }
  if (c.follow > 0) {
    c.follow -= dt;
    if (d > FOLLOW_LOST_METRES) c.follow = 0;
    else if (player && d > FOLLOW_NEAR_METRES) { moveToward(c, player.x, player.z, FOLLOW_SPEED * dt, walkable); return; }
    else { if (c.act !== 'watch') c.act = 'watch'; face(); return; }
  }
  if (d < NOTICE_METRES || (c.act === 'watch' && d < FORGET_METRES)) { c.act = 'watch'; face(); return; }
  if (c.act === 'watch') { c.act = 'idle'; c.t = 1 + c.roll() * 2; }
  if (c.act === 'walk') {
    const left = Math.hypot(c.tx - c.x, c.tz - c.z) / N;
    if (left < 0.2 || !moveToward(c, c.tx, c.tz, WALK_SPEED * dt, walkable)) { c.act = 'idle'; c.t = 2 + c.roll() * 5; }
    return;
  }
  c.t -= dt;
  if (c.t > 0) return;
  const a = c.roll() * Math.PI * 2, r = (0.3 + 0.7 * c.roll()) * WANDER_METRES * N;
  const tx = c.hx + Math.sin(a) * r, tz = c.hz + Math.cos(a) * r;
  if (walkable(tx, tz)) { c.act = 'walk'; c.tx = tx; c.tz = tz; c.yaw = yawTo(c.x, c.z, tx, tz); } else c.t = 1;
}

/**
 * Moves a critter up to `metres` toward a point; false when the next spot is not walkable (it stays put).
 * @param {Critter} c @param {number} tx @param {number} tz @param {number} metres
 * @param {(x: number, z: number) => boolean} walkable
 */
export function moveToward(c, tx, tz, metres, walkable) {
  const dx = tx - c.x, dz = tz - c.z, l = Math.hypot(dx, dz);
  if (l < 1e-6) return true;
  const s = Math.min(l, metres * NATIVE_PER_METRE);
  const nx = c.x + (dx / l) * s, nz = c.z + (dz / l) * s;
  if (!walkable(nx, nz)) return false;
  if (c.act !== 'walk') { c.act = 'walk'; }
  c.x = nx; c.z = nz; c.yaw = Math.atan2(dx, dz);
  return true;
}

/**
 * Whether the viewer sees the critter's back, with a margin so it does not flicker at the side.
 * @param {number} yaw @param {number[]} feet scene @param {number[] | null} eye scene @param {boolean} was
 */
export function seenFromBehind(yaw, feet, eye, was) {
  if (!eye || eye.length !== 3) return was;
  const dx = eye[0] - feet[0], dz = eye[2] - feet[2], l = Math.hypot(dx, dz);
  if (l < 0.3) return was;
  const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / l;
  return was ? dot < BACK_OUT : dot < BACK_IN;
}

/** The strip frame to show. @param {Critter} c */
export function critterFrame(c) {
  if (c.act === 'eat') return FRAME.eat + (Math.floor(c.anim / EAT_FRAME_S) & 1);
  if (c.act === 'walk' || c.act === 'fidget') return (c.back ? FRAME.back : FRAME.front) + (Math.floor(c.anim / WALK_FRAME_S) & 3);
  if (c.back) return FRAME.back;
  return c.anim % 4 > 3.8 ? FRAME.blink : FRAME.idle;
}

/**
 * The food a critter takes from a list of items: one it likes first, else any fresh food. `fresh(item)` is true for
 * fresh food, false for spoiled food, null for anything that is not food.
 * @param {any[]} items
 * @param {string} kind
 * @param {(item: any) => boolean | null} fresh
 * @returns {{ item: any, liked: boolean } | { item: null, spoiled: boolean }}
 */
export function pickFood(items, kind, fresh) {
  const likes = CRITTERS[kind]?.likes ?? [];
  let any = null, spoiled = false;
  for (const it of items ?? []) {
    if (!it || it.questItem) continue;
    const f = fresh(it);
    if (f === false) spoiled = true;
    if (f !== true) continue;
    if (likes.includes(it.templateIndex)) return { item: it, liked: true };
    any ??= it;
  }
  return any ? { item: any, liked: false } : { item: null, spoiled };
}

/** Takes one of an item from its list (one off a stack). @param {any[]} list @param {any} item */
export function takeOne(list, item) {
  const i = list.indexOf(item);
  if (i < 0) return false;
  if ((item.stackCount ?? 1) > 1) item.stackCount--;
  else list.splice(i, 1);
  return true;
}

/** Starts the eating, and the following for a walker. @param {Critter} c */
export function feedCritter(c) {
  c.act = 'eat'; c.t = EAT_SECONDS; c.anim = 0;
  if (!c.sits) c.follow = FOLLOW_SECONDS + EAT_SECONDS;
}

/** The key a critter's day is remembered by (a fed critter is fed until the next day's roll). @param {Critter} c */
export const critterDayKey = (c) => `${c.cell}@${c.day}`;
