// @ts-check
// CORVIN'S ORRERY (Legend chapter 3, src/quests/files/LG03.js): the numbers of the orrery and the rules of the fight.
// Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.
//
// A round floor of stars under an open dome. Three brass hoops hang from arms off the hub and sweep the floor around
// it, each in its own orbit; a hoop stands in the plane of its path, so it slices through whoever stands on that
// orbit and passes beside whoever stands off it. Each hoop has two joins low on either side; both struck within a
// short window crack it. Above the dome something pays attention: a view raised past a line builds a measure that
// becomes a mark, and marks hurt. Shards fall, telegraphed only on the floor. Every number marked "unplaytested" is a
// first guess for the owner's review.

// ---- ids of the made level (world/legendStage/legendStageLevel.js)
export const ORRERY_IDS = Object.freeze({ stage: 'orrery', id: 0x7ffff900, block: 'ORRERYCV.RDB', blockIndex: 900900, salt: 14, name: "Corvin's Orrery" });

// ---- the floor
export const ORRERY_CENTRE = Object.freeze([32, 0, 32]);
export const ORRERY_R = 24;
export const ORRERY_RIM_H = 1.1;
export const HUB_R = 2.6;
export const HUB_H = 0.5;
export const AXLE_R = 0.35;
// Arrival on the rim's south side, facing the hub (yaw pi looks down -z), and the way out behind it.
export const ORRERY_ARRIVE = Object.freeze([32, 0, 32 + ORRERY_R - 2.5]);
export const ORRERY_ARRIVE_YAW = Math.PI;
export const ORRERY_EXIT_AT = Object.freeze([32, 0, 32 + ORRERY_R - 0.35]);
export const ORRERY_EXIT = Object.freeze({ w: 3, h: 3.4 });

// ---- the rings. A hoop of radius RING_R stands with its low point LIFT over the floor; its joins sit JOIN_DEG either
// side of the low point. `speed` is radians a second round the hub (sign: the way it turns). Unplaytested.
export const RING_R = 3.2;
export const RING_TUBE = 0.18;
export const RING_LIFT = 0.15;
export const JOIN_DEG = 48;
export const ORRERY_RINGS = Object.freeze([
  Object.freeze({ orbit: 8, speed: 0.3, phase: 0 }),
  Object.freeze({ orbit: 13.5, speed: -0.21, phase: 2.1 }),
  Object.freeze({ orbit: 19, speed: 0.15, phase: 4.2 }),
]);
export const ARM_Y = 2 * RING_R + RING_LIFT + 0.35;
export const AXLE_TOP = ARM_Y + 0.9;

// A swing reaches a join within JOIN_REACH of the eye inside a cone (cosine JOIN_CONE). Unplaytested.
export const JOIN_REACH = 2.8;
export const JOIN_CONE = 0.6;
// Both joins of one ring struck within this crack it: one player can, two together more easily. Unplaytested.
export const JOIN_WINDOW_S = 2.5;
// A hoop slicing through a player: within SLICE_SIDE of its plane and SLICE_ALONG of its low point. Unplaytested.
export const SLICE_SIDE = 0.5;
export const SLICE_ALONG = 2.8;
export const SLICE_HURT = 0.1;
export const SLICE_COOL_S = 1.2;
// A cracked ring falls flat over this long.
export const RING_FALL_S = 1.4;

// ---- eyes down. Unplaytested.
export const LOOK_UP_RAD = (30 * Math.PI) / 180;
export const WATCH_RATE = 0.45;
export const WATCH_RATE_PER_RING = 0.5;
export const WATCH_DECAY = 0.2;
export const MARK_HURT = 0.05;
export const MARK_HURT_MAX = 0.3;
// The dimming eases in and out this fast (per second).
export const DIM_EASE = 3;

// ---- shards. `every` is seconds between shards by rings broken (0 to 3). Unplaytested.
export const SHARD_FIRST_S = 6;
export const SHARD_EVERY = Object.freeze([7, 5, 3.6, 2.6]);
export const SHARD_TELL_S = 1.6;
export const SHARD_R = 1.7;
export const SHARD_HURT = 0.08;
export const SHARD_FALL_S = 0.9;
export const SHARD_FALL_Y = 22;
export const SHARD_LIE_S = 2;
export const SHARD_NEAR = Object.freeze([1.5, 4]);

// ---- the end. After the last crack the attention settles on everyone, Corvin speaks, then looks up on purpose at
// LOOK_UP_AT_S and the attention goes with him; his picture rises for RISE_S; the way home opens DONE_HOLD_S after the
// crack.
export const CORVIN_LINES_AT = Object.freeze([1.5, 5, 9]);
export const LOOK_UP_AT_S = 11;
export const RISE_S = 4;
export const DONE_HOLD_S = 14;

const TAU = Math.PI * 2;
const wrap = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU;

/** A ring's angle round the hub at wall-clock seconds `t`: every client reads the same clock, so a party sees one orrery. */
export const ringAngle = (/** @type {number} */ k, /** @type {number} */ t) => wrap(ORRERY_RINGS[k].phase + ORRERY_RINGS[k].speed * t);

/** The ring's frame at angle `a`: its low point on the floor, the way it moves (tangent) and the way out (radial). */
export function ringFrame(/** @type {number} */ k, /** @type {number} */ a) {
  const { orbit, speed } = ORRERY_RINGS[k];
  const c = Math.cos(a), s = Math.sin(a), dir = speed >= 0 ? 1 : -1;
  return {
    low: [ORRERY_CENTRE[0] + orbit * c, 0, ORRERY_CENTRE[2] + orbit * s],
    radial: [c, 0, s],
    // The hoop's plane holds the tangent (-sin, cos); `ahead` is the way it travels.
    tangent: [-s, 0, c],
    ahead: [-s * dir, 0, c * dir],
  };
}

const JOIN_ALONG = RING_R * Math.sin((JOIN_DEG * Math.PI) / 180);
export const JOIN_Y = RING_LIFT + RING_R * (1 - Math.cos((JOIN_DEG * Math.PI) / 180));

/** The two joins of ring k at angle a, in world space: [behind its low point, ahead of it] along the tangent. */
export function ringJoins(/** @type {number} */ k, /** @type {number} */ a) {
  const f = ringFrame(k, a);
  return [-1, 1].map((side) => [f.low[0] + f.tangent[0] * JOIN_ALONG * side, JOIN_Y, f.low[2] + f.tangent[2] * JOIN_ALONG * side]);
}

/** Whether the hoop of ring k at angle a is slicing through feet at `at`; null when not, else the push direction. */
export function ringSlices(/** @type {number} */ k, /** @type {number} */ a, /** @type {number[]} */ at) {
  const f = ringFrame(k, a), dx = at[0] - f.low[0], dz = at[2] - f.low[2];
  const side = dx * f.radial[0] + dz * f.radial[2], along = dx * f.tangent[0] + dz * f.tangent[2];
  if (Math.abs(side) >= SLICE_SIDE || Math.abs(along) >= SLICE_ALONG || at[1] > 2) return null;
  // Thrown ahead of the hoop and off its path, to whichever side the feet already lean.
  const out = side >= 0 ? 1 : -1;
  return [f.ahead[0] + f.radial[0] * out, f.ahead[2] + f.radial[2] * out];
}

/**
 * Which joins a swing meets: `[ring, join]` pairs, for rings not yet broken.
 * @param {number[]} eye @param {number[]} fwd @param {readonly boolean[]} broken @param {number} t wall-clock seconds
 */
export function joinsStruck(eye, fwd, broken, t) {
  /** @type {Array<[number, number]>} */ const out = [];
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  for (let k = 0; k < ORRERY_RINGS.length; k++) {
    if (broken[k]) continue;
    ringJoins(k, ringAngle(k, t)).forEach((j, i) => {
      const v = [j[0] - eye[0], j[1] - eye[1], j[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
      if (d > JOIN_REACH) return;
      const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
      if (cos >= JOIN_CONE) out.push([k, i]);
    });
  }
  return out;
}

/** A join struck at `t` (seconds): the ring cracks when its other join was struck within the window. */
export function strikeJoin(/** @type {number[][]} */ struckAt, /** @type {number} */ k, /** @type {number} */ i, /** @type {number} */ t) {
  struckAt[k][i] = t;
  const other = struckAt[k][1 - i];
  return Number.isFinite(other) && t - other <= JOIN_WINDOW_S;
}

/**
 * The watch's step: a raised view builds the measure (faster the more rings are broken); a full measure is a mark.
 * @param {{ watch: number, marks: number }} w @param {number} dt @param {number} pitch @param {number} broken
 * @returns {{ watch: number, marks: number, up: boolean, mark: boolean, hurt: number }}
 */
export function watchStep(w, dt, pitch, broken) {
  const up = pitch > LOOK_UP_RAD;
  let watch = up ? w.watch + dt * WATCH_RATE * (1 + WATCH_RATE_PER_RING * broken) : Math.max(0, w.watch - dt * WATCH_DECAY);
  let marks = w.marks, mark = false, hurt = 0;
  if (watch >= 1) { watch = 0; marks += 1; mark = true; hurt = Math.min(MARK_HURT_MAX, MARK_HURT * marks); }
  return { watch, marks, up, mark, hurt };
}

/** Seconds until the next shard, by rings broken. */
export const shardEvery = (/** @type {number} */ broken) => SHARD_EVERY[Math.max(0, Math.min(SHARD_EVERY.length - 1, broken | 0))];

/** Where a shard falls near feet `at`: `u`, `v` in 0..1 pick the bearing and the distance; kept on the floor, off the hub. */
export function shardSpot(/** @type {number[]} */ at, /** @type {number} */ u, /** @type {number} */ v) {
  const ang = u * TAU, d = SHARD_NEAR[0] + v * (SHARD_NEAR[1] - SHARD_NEAR[0]);
  let x = at[0] + Math.cos(ang) * d, z = at[2] + Math.sin(ang) * d;
  const dx = x - ORRERY_CENTRE[0], dz = z - ORRERY_CENTRE[2], r = Math.hypot(dx, dz) || 1;
  const keep = Math.max(HUB_R + SHARD_R, Math.min(ORRERY_R - SHARD_R, r));
  x = ORRERY_CENTRE[0] + (dx / r) * keep; z = ORRERY_CENTRE[2] + (dz / r) * keep;
  return [x, 0, z];
}

/** Whether feet at `at` are inside a landed shard's ring. */
export const shardHits = (/** @type {number[]} */ spot, /** @type {number[]} */ at) => Math.hypot(at[0] - spot[0], at[2] - spot[2]) <= SHARD_R && at[1] < 2;

/** Whether a point is on the floor (inside the rim, off the hub). */
export const onOrreryFloor = (/** @type {number[]} */ at) => {
  const r = Math.hypot(at[0] - ORRERY_CENTRE[0], at[2] - ORRERY_CENTRE[2]);
  return r < ORRERY_R && r > HUB_R;
};

// The template form `legend.orrery.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const ORRERY_TEXT = Object.freeze({
  enter: Object.freeze(['Brass rings the size of houses turn above a floor of stars. In the middle, an old man keeps them turning.', 'legend.orrery.enter']),
  hint: Object.freeze(['Strike both joins of a ring before it carries them away. Keep your eyes on the floor.', 'legend.orrery.hint']),
  struck: Object.freeze(['The join rings under your blow. Strike its twin.', 'legend.orrery.struck']),
  cracked: Object.freeze(['The ring cracks at its joins and falls.', 'legend.orrery.cracked']),
  sliced: Object.freeze(['A ring sweeps through you.', 'legend.orrery.sliced']),
  watched: Object.freeze(['Something above the dome is watching. You look down.', 'legend.orrery.watched']),
  mark: Object.freeze(['You feel marked.', 'legend.orrery.mark']),
  settle: Object.freeze(['The last ring falls, and whatever is above the dome turns its full attention on all of you.', 'legend.orrery.settle']),
  corvin1: Object.freeze(['"Corvin," the old man says. "Corvin Ashgale. I had forgotten I was anyone."', 'legend.orrery.corvin1']),
  corvin2: Object.freeze(['"I saw it. A staff that laughed, thrown up from the road, caught in the sky, and dropped again inside a falling engine, into the mountains."', 'legend.orrery.corvin2']),
  corvin3: Object.freeze(['"It is looking at you now. Let it look at me." He turns his face up.', 'legend.orrery.corvin3']),
  gone: Object.freeze(['Corvin does not come back down. The orrery is quiet.', 'legend.orrery.gone']),
  wayOut: Object.freeze(['The way back', 'legend.orrery.wayOut']),
});
