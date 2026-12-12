// @ts-check
// GRIMSBANE'S DEEP HALL (Legend chapter 4, src/quests/files/LG04.js): the numbers of the mine and the rules of the
// fight. Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.
//
// A round hall at the bottom of a mine, six bays cut into its wall, each held up by a shore post and lit by a lamp.
// Hulda Grimsbane, the Seam-Eater, moves through the rock behind the bays. Weapons cannot reach her there. Where she
// dwells she eats the rock, and that bay's footing (its stability) drains, faster when its lamp is out. Every second bay
// she visits, or at once where ore has been laid for her, she bursts out. A bay shored past STALL_AT holds: she is
// pinned in the timbers and picks can bite. A weaker bay caves in and she charges across the hall. Three bays down and
// the hall comes in on everyone; four stalls broken and she lets go of the seam. Players carry planks to shore the bays,
// ore to call her where they want her, and relight the lamps, because her brood swarms the dark. Every number marked
// "unplaytested" is a first guess for the owner's review.

// ---- ids of the made level (world/legendStage/legendStageLevel.js)
export const HULDA_IDS = Object.freeze({ stage: 'hulda', id: 0x7ffffa00, block: 'HULDAMNE.RDB', blockIndex: 901000, salt: 15, name: "Grimsbane's Deep Hall" });

// ---- the hall
export const HULDA_CENTRE = Object.freeze([32, 0, 32]);
/** The open floor's radius: the bays' mouths. */
export const HALL_R = 15;
/** The bays' back faces, where the rock is. */
export const BAY_R = 21;
export const CEIL_H = 7.5;
export const BAYS = 6;
/** Half a bay's width as an angle; the rest of each sixth is a rock buttress between bays. */
export const BAY_HALF = (20 * Math.PI) / 180;
export const POST_R = 17.5;
export const LAMP_R = 16.2;
export const LAMP_SIDE = 3;
export const LAMP_Y = 2.4;
export const POST_Y = 1.3;
export const FACE_Y = 1.6;
// Supplies on the floor by the hoist at the hall's middle: the timber stack and the ore heap.
export const TIMBER_AT = Object.freeze([HULDA_CENTRE[0] + 3.4, 0, HULDA_CENTRE[2] - 1.2]);
export const ORE_AT = Object.freeze([HULDA_CENTRE[0] - 3.4, 0, HULDA_CENTRE[2] - 1.2]);
// The way in and out: a tunnel in the buttress at the south (+z), between bays 1 and 2.
export const HULDA_ARRIVE = Object.freeze([HULDA_CENTRE[0], 0, HULDA_CENTRE[2] + HALL_R - 2.5]);
export const HULDA_ARRIVE_YAW = Math.PI;
/** Half the angle of a rock buttress between two bays. */
export const BUTTRESS_HALF = Math.PI / BAYS - BAY_HALF;
// The way out stands on the south buttress's inner face, a hand in front of it.
export const HULDA_EXIT_AT = Object.freeze([HULDA_CENTRE[0], 0, HULDA_CENTRE[2] + HALL_R * Math.cos(BUTTRESS_HALF) - 0.12]);
export const HULDA_EXIT = Object.freeze({ w: 2.8, h: 3.2 });
/** The bay whose back wall carries the crew's names, opposite the way in. */
export const NAMES_BAY = 4;

// ---- the bays' footing. Unplaytested.
export const STAB_START = 0.7;
export const STALL_AT = 0.6;
export const CRACK_AT = 0.3;
export const DRAIN = 0.035;
export const DARK_DRAIN_X = 1.6;
export const DRAIN_PER_WOUND = 0.2;
export const SHORE_PLANK = 0.3;
export const SHORE_KNOCK = 0.03;
// ---- the lamps. Each burns down over LAMP_BURN_S; they start staggered so they do not all go out together.
export const LAMP_BURN_S = 50;
export const LAMP_START = Object.freeze([1, 0.82, 0.64, 0.92, 0.74, 0.56]);
// ---- Hulda in the rock. Seconds; faster as she is wounded. Unplaytested.
export const MOVE_S = 3.5;
export const MOVE_PER_WOUND = 0.4;
export const DWELL_S = 8;
export const DWELL_PER_WOUND = 1;
export const DWELL_BAIT_S = 3;
export const BURST_AFTER = 2;
export const TELL_S = 3.2;
export const BAIT_S = 30;
// ---- out of the rock. Unplaytested.
export const STALL_S = 8;
export const HITS_TO_BREAK = 6;
export const TEAR_DROP = 0.35;
export const RECOIL_S = 2.5;
export const WOUNDS_TO_WIN = 4;
export const CAVED_TO_LOSE = 3;
// ---- what hurts. Shares of the player's health. Unplaytested.
export const LANE_HALF_W = 2.2;
export const LANE_HURT = 0.14;
export const CAVE_HURT = 0.2;
export const BROOD_HURT = 0.012;
export const BROOD_TICK_S = 1.5;
// ---- reach of a swing. Unplaytested.
export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;
// ---- the end. After the fourth stall her lines at DEATH_LINES_AT, her picture sinks over SINK_S, the way home at DONE_HOLD_S.
export const DEATH_LINES_AT = Object.freeze([1.5, 5.5, 9.5]);
export const SINK_S = 5;
export const DONE_HOLD_S = 15;
export const LOSE_HOLD_S = 7;

const TAU = Math.PI * 2;
const wrap = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU;
const angDiff = (/** @type {number} */ a, /** @type {number} */ b) => { const d = wrap(a - b); return d > Math.PI ? TAU - d : d; };

/** Bay k's bearing round the hall (radians from +x towards +z). */
export const bayAngle = (/** @type {number} */ k) => (k * TAU) / BAYS;
/** A point `r` out from the centre along bay k's axis, `side` metres along its tangent, at height y. */
export function bayPoint(/** @type {number} */ k, /** @type {number} */ r, y = 0, side = 0) {
  const a = bayAngle(k), c = Math.cos(a), s = Math.sin(a);
  return [HULDA_CENTRE[0] + c * r - s * side, y, HULDA_CENTRE[2] + s * r + c * side];
}
export const postAt = (/** @type {number} */ k) => bayPoint(k, POST_R, POST_Y);
export const lampAt = (/** @type {number} */ k) => bayPoint(k, LAMP_R, LAMP_Y, LAMP_SIDE);
export const faceAt = (/** @type {number} */ k) => bayPoint(k, BAY_R - 1.4, FACE_Y);
/** Where she stands pinned: torn out past the shore post, between its raking shores, where picks reach her. */
export const pinnedAt = (/** @type {number} */ k) => bayPoint(k, POST_R - 1.3, FACE_Y);

/** Which bay feet at `at` stand in (past the hall's open floor and within a bay's width), or -1. */
export function bayOf(/** @type {number[]} */ at) {
  const dx = at[0] - HULDA_CENTRE[0], dz = at[2] - HULDA_CENTRE[2];
  if (Math.hypot(dx, dz) < HALL_R - 3) return -1;
  const a = Math.atan2(dz, dx);
  for (let k = 0; k < BAYS; k++) if (angDiff(a, bayAngle(k)) <= BAY_HALF + 0.05) return k;
  return -1;
}

/** The lane Hulda charges along when a bay caves: from its face, through the middle, to the far face. As a zone. */
export function laneOf(/** @type {number} */ k) {
  const from = faceAt(k), to = faceAt((k + BAYS / 2) % BAYS);
  return { at: [from[0], from[2]], yaw: Math.atan2(to[0] - from[0], to[2] - from[2]), len: Math.hypot(to[0] - from[0], to[2] - from[2]), halfW: LANE_HALF_W };
}
/** Whether feet at `at` are in bay k's lane. */
export function inLane(/** @type {number} */ k, /** @type {number[]} */ at) {
  const l = laneOf(k), fx = Math.sin(l.yaw), fz = Math.cos(l.yaw), dx = at[0] - l.at[0], dz = at[2] - l.at[1];
  const along = dx * fx + dz * fz, across = -dx * fz + dz * fx;
  return along >= -0.3 && along <= l.len + 0.3 && Math.abs(across) <= l.halfW && at[1] < 2.5;
}

/** Whether a swing from `eye` facing `fwd` reaches a point. */
export function reaches(/** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/**
 * @typedef {'rock'|'moving'|'dwelling'|'telling'|'stalled'|'recoil'|'dying'} HuldaMode
 * @typedef {{ mode: HuldaMode, bay: number, from: number, t: number, dur: number, hits: number, dwells: number, baited: boolean }} Hulda
 * @typedef {{ stab: number[], fuel: number[], caved: boolean[], bait: number[], hulda: Hulda, wounds: number,
 *   carry: null|'plank'|'ore', won: boolean, lost: boolean }} Mine
 * @typedef {{ kind: string, k?: number, lane?: boolean, holds?: boolean, n?: number, from?: number }} MineEvent
 */

/** A fresh mine: every bay at STAB_START, the lamps staggered, Hulda in the rock behind bay `first`. */
export function newMine(first = 0) {
  return /** @type {Mine} */ ({
    stab: Array(BAYS).fill(STAB_START), fuel: [...LAMP_START], caved: Array(BAYS).fill(false), bait: Array(BAYS).fill(0),
    hulda: { mode: 'rock', bay: first, from: first, t: 0, dur: 0, hits: 0, dwells: 0, baited: false },
    wounds: 0, carry: null, won: false, lost: false,
  });
}

export const cavedCount = (/** @type {Mine} */ m) => m.caved.filter(Boolean).length;
export const isDark = (/** @type {Mine} */ m, /** @type {number} */ k) => !m.caved[k] && m.fuel[k] <= 0;
export const moveSeconds = (/** @type {number} */ wounds) => Math.max(1.5, MOVE_S - MOVE_PER_WOUND * wounds);
export const dwellSeconds = (/** @type {number} */ wounds) => Math.max(4, DWELL_S - DWELL_PER_WOUND * wounds);

/** Where Hulda goes next: the freshest ore laid for her, else a bay drawn by weight, darker and weaker bays more likely. */
export function pickBay(/** @type {Mine} */ m, /** @type {() => number} */ rand) {
  const here = m.hulda.bay, open = [...Array(BAYS).keys()].filter((k) => !m.caved[k] && k !== here);
  if (!open.length) return here;
  const baited = open.filter((k) => m.bait[k] > 0).sort((a, b) => m.bait[b] - m.bait[a]);
  if (baited.length) return baited[0];
  const w = open.map((k) => 1 + (isDark(m, k) ? 2 : 0) + (1 - m.stab[k]));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < open.length; i++) { r -= w[i]; if (r <= 0) return open[i]; }
  return open[open.length - 1];
}

/** Bay k caves in: no footing, no lamp, no ore. `lane` when Hulda charged out of it. */
function cave(/** @type {Mine} */ m, /** @type {number} */ k, /** @type {boolean} */ lane, /** @type {MineEvent[]} */ ev) {
  if (m.caved[k]) return;
  m.caved[k] = true; m.stab[k] = 0; m.fuel[k] = 0; m.bait[k] = 0;
  ev.push({ kind: 'cave', k, lane });
  if (cavedCount(m) >= CAVED_TO_LOSE && !m.won) { m.lost = true; ev.push({ kind: 'lost' }); }
}

/** Hulda leaves her bay for the next, through the rock. */
function setOff(/** @type {Mine} */ m, /** @type {() => number} */ rand, /** @type {MineEvent[]} */ ev) {
  const h = m.hulda, to = pickBay(m, rand);
  ev.push({ kind: 'move', from: h.bay, k: to });
  Object.assign(h, { mode: 'moving', from: h.bay, bay: to, t: 0, dur: moveSeconds(m.wounds), hits: 0 });
}

/**
 * The mine's step: lamps burn, ore spoils, Hulda moves, dwells, warns, bursts, stalls or tears free.
 * @param {Mine} m @param {number} dt seconds @param {() => number} rand @returns {MineEvent[]}
 */
export function mineStep(m, dt, rand) {
  /** @type {MineEvent[]} */ const ev = [];
  if (m.won || m.lost) { if (m.hulda.mode === 'dying') m.hulda.t += dt; return ev; }
  for (let k = 0; k < BAYS; k++) {
    if (m.caved[k]) continue;
    const was = m.fuel[k];
    m.fuel[k] = Math.max(0, was - dt / LAMP_BURN_S);
    if (was > 0 && m.fuel[k] <= 0) ev.push({ kind: 'dark', k });
    m.bait[k] = Math.max(0, m.bait[k] - dt);
  }
  const h = m.hulda;
  h.t += dt;
  // Eating the rock where she dwells. While she breaks out she eats nothing, so the warning's "holds" stays true
  // unless the players change it.
  if (h.mode === 'dwelling') {
    const k = h.bay;
    m.stab[k] = Math.max(0, m.stab[k] - dt * DRAIN * (1 + DRAIN_PER_WOUND * m.wounds) * (isDark(m, k) ? DARK_DRAIN_X : 1));
    if (m.stab[k] <= 0) { cave(m, k, false, ev); if (!m.lost) setOff(m, rand, ev); return ev; }
  }
  if (h.mode === 'rock' && h.t >= h.dur) setOff(m, rand, ev);
  else if (h.mode === 'moving' && h.t >= h.dur) {
    if (m.caved[h.bay]) { setOff(m, rand, ev); return ev; }
    h.baited = m.bait[h.bay] > 0;
    Object.assign(h, { mode: 'dwelling', t: 0, dur: h.baited ? DWELL_BAIT_S : dwellSeconds(m.wounds) });
    ev.push({ kind: 'arrive', k: h.bay });
  } else if (h.mode === 'dwelling' && h.t >= h.dur) {
    h.dwells += 1;
    if (h.baited || h.dwells >= BURST_AFTER) {
      h.dwells = 0;
      Object.assign(h, { mode: 'telling', t: 0, dur: TELL_S });
      ev.push({ kind: 'tell', k: h.bay, holds: m.stab[h.bay] >= STALL_AT });
    } else setOff(m, rand, ev);
  } else if (h.mode === 'telling' && h.t >= h.dur) {
    const k = h.bay;
    m.bait[k] = 0; h.baited = false;
    ev.push({ kind: 'burst', k, holds: m.stab[k] >= STALL_AT });
    if (m.stab[k] >= STALL_AT) { Object.assign(h, { mode: 'stalled', t: 0, dur: STALL_S, hits: 0 }); ev.push({ kind: 'stall', k }); }
    else { cave(m, k, true, ev); if (!m.lost) setOff(m, rand, ev); }
  } else if (h.mode === 'stalled' && h.t >= h.dur) {
    const k = h.bay;
    m.stab[k] = Math.max(0, m.stab[k] - TEAR_DROP);
    ev.push({ kind: 'tear', k });
    if (m.stab[k] <= 0) cave(m, k, false, ev);
    if (!m.lost) setOff(m, rand, ev);
  } else if (h.mode === 'recoil' && h.t >= h.dur) setOff(m, rand, ev);
  return ev;
}

/** A blow on Hulda while she is pinned: the HITS_TO_BREAK-th counts the stall as a wound. */
export function strikeHulda(/** @type {Mine} */ m) {
  /** @type {MineEvent[]} */ const ev = [];
  const h = m.hulda;
  if (h.mode !== 'stalled' || m.won || m.lost) return ev;
  h.hits += 1;
  ev.push({ kind: 'bite', k: h.bay, n: h.hits });
  if (h.hits < HITS_TO_BREAK) return ev;
  m.wounds += 1;
  ev.push({ kind: 'wound', k: h.bay, n: m.wounds });
  if (m.wounds >= WOUNDS_TO_WIN) { m.won = true; Object.assign(h, { mode: 'dying', t: 0, dur: SINK_S }); ev.push({ kind: 'won', k: h.bay }); }
  else Object.assign(h, { mode: 'recoil', t: 0, dur: RECOIL_S });
  return ev;
}

/** Take a plank or a chunk of ore from the middle; one thing carried at a time. */
export function take(/** @type {Mine} */ m, /** @type {'plank'|'ore'} */ what) { if (m.carry === what) return false; m.carry = what; return true; }

/** A blow on bay k's post: carrying ore lays it for her; carrying a plank shores the bay; bare hands knock it tight. */
export function workPost(/** @type {Mine} */ m, /** @type {number} */ k) {
  if (m.caved[k] || m.won || m.lost) return null;
  if (m.carry === 'ore') { m.bait[k] = BAIT_S; m.carry = null; return 'bait'; }
  const add = m.carry === 'plank' ? SHORE_PLANK : SHORE_KNOCK;
  const was = m.stab[k];
  m.stab[k] = Math.min(1, was + add);
  const plank = m.carry === 'plank';
  if (plank) m.carry = null;
  return was < STALL_AT && m.stab[k] >= STALL_AT ? 'holds' : plank ? 'plank' : 'knock';
}

/** A blow on bay k's lamp relights it. */
export function relight(/** @type {Mine} */ m, /** @type {number} */ k) {
  if (m.caved[k] || m.won || m.lost) return false;
  const was = m.fuel[k];
  m.fuel[k] = 1;
  return was < 0.999;
}

/**
 * What a swing meets, nearest first: Hulda when she is out, a lamp, a post, the timber stack or the ore heap.
 * @param {Mine} m @param {number[]} eye @param {number[]} fwd
 * @returns {{ kind: 'hulda'|'lamp'|'post'|'timber'|'ore', k: number } | null}
 */
export function swingTarget(m, eye, fwd) {
  /** @type {Array<{ kind: 'hulda'|'lamp'|'post'|'timber'|'ore', k: number, d: number }>} */ const hits = [];
  const h = m.hulda;
  if (h.mode === 'stalled') { const d = reaches(eye, fwd, pinnedAt(h.bay), STRIKE_REACH + 0.6); if (d < Infinity) return { kind: 'hulda', k: h.bay }; }
  for (let k = 0; k < BAYS; k++) {
    if (m.caved[k]) continue;
    hits.push({ kind: 'lamp', k, d: reaches(eye, fwd, lampAt(k)) }, { kind: 'post', k, d: reaches(eye, fwd, postAt(k)) });
  }
  hits.push({ kind: 'timber', k: -1, d: reaches(eye, fwd, [TIMBER_AT[0], 0.8, TIMBER_AT[2]]) }, { kind: 'ore', k: -1, d: reaches(eye, fwd, [ORE_AT[0], 0.6, ORE_AT[2]]) });
  const best = hits.filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d)[0];
  return best ? { kind: best.kind, k: best.k } : null;
}

/** Whether a point is on the hall's floor (inside the bays' faces). */
export const onHuldaFloor = (/** @type {number[]} */ at) => Math.hypot(at[0] - HULDA_CENTRE[0], at[2] - HULDA_CENTRE[2]) < BAY_R;

// The template form `legend.hulda.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const HULDA_TEXT = Object.freeze({
  enter: Object.freeze(['The survey ends in a round hall cut deep under the mountain: six bays, six shore posts, six lamps. Something is moving in the rock.', 'legend.hulda.enter']),
  hint: Object.freeze(['Carry planks from the stack to shore up a bay. Ore from the heap, laid at a post, draws her to that bay. Keep the lamps lit.', 'legend.hulda.hint']),
  plank: Object.freeze(['You shoulder a plank.', 'legend.hulda.plank']),
  ore: Object.freeze(['You take up a chunk of ore. It is warm.', 'legend.hulda.ore']),
  shored: Object.freeze(['You wedge the plank in. The bay creaks and holds.', 'legend.hulda.shored']),
  holds: Object.freeze(['The bay is braced. If she comes out here, she\'ll get stuck in the timbers.', 'legend.hulda.holds']),
  bait: Object.freeze(['You lay the ore at the foot of the post. Somewhere in the rock, something turns toward it.', 'legend.hulda.bait']),
  relit: Object.freeze(['The lamp catches again.', 'legend.hulda.relit']),
  dark: Object.freeze(['A lamp gutters out. Something small moves in the dark there.', 'legend.hulda.dark']),
  tell: Object.freeze(['The rock groans. She is coming out.', 'legend.hulda.tell']),
  stall: Object.freeze(['She tears out of the rock into the timbers, and they hold her fast. Strike now!', 'legend.hulda.stall']),
  tear: Object.freeze(['She wrenches free and sinks back into the rock, splintering the shoring.', 'legend.hulda.tear']),
  wound: Object.freeze(['The pick bites. She screams and pulls back into the stone.', 'legend.hulda.wound']),
  cave: Object.freeze(['The bay caves in with a roar and she charges out across the hall!', 'legend.hulda.cave']),
  caveQuiet: Object.freeze(['A bay gives way and fills with rock.', 'legend.hulda.caveQuiet']),
  rock: Object.freeze(['Your weapon rings off bare rock. She is in the stone, where steel cannot follow.', 'legend.hulda.rock']),
  collapse: Object.freeze(['The hall comes down. You are dragged out through the dust, coughing, alive.', 'legend.hulda.collapse']),
  death1: Object.freeze(['Hulda Grimsbane lets go of the seam. The rock gives her back, and she is only a tired woman in a miner\'s coat.', 'legend.hulda.death1']),
  death2: Object.freeze(['"We dug where the survey said not to," she says. "It was the staff. It was laughing under the rock." She sinks back into the stone and is still.', 'legend.hulda.death2']),
  death3: Object.freeze(['On the far wall, names are cut into the rock: her whole crew, with hers at the bottom. Below them is an empty hollow the shape of a staff, with Sifrit\'s mark pressed into it.', 'legend.hulda.death3']),
  wayOut: Object.freeze(['The way back up', 'legend.hulda.wayOut']),
});
