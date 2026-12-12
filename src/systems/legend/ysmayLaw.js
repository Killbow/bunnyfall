// @ts-check
// INSIDE THE VEIL, the rules (Legend chapter 8, src/quests/files/LG08.js). Pure: no world, no renderer. The host
// (ysmayHost.js) steps them and draws what they say; the staging is ysmayShow.js.
//
// Through the door Nyx wove from Dusk Tokens, at the barrier's anchor: Ysmay Arden, Cromwark's court mage, bound into
// the veil by Rodney and standing in a ring of light at its heart. She never moves. The barrier fights for her:
// - Spirals of light out of her ring, rings of light with one gap in them, lanes shown across the floor and struck,
//   and the verdict: the barrier marks false safe ground in violet, and Ysmay's own faint voice marks true safe ground
//   in gold; everything outside the gold is struck. Before the flood, pieces of the city rise as cover; only the far
//   side of one is safe.
// - Six threads bind her to anchors round the floor. One at a time burns bright; ANCHOR_HITS blows on its anchor cut
//   it. Rodney's creatures come through to mend cut threads: one that reaches an anchor and stands there MEND_S mends
//   it. The more threads cut, the harder the barrier fights.
// - All six cut, she remembers her name, and chooses to stay: as a door, not a wall.
// Every number here is unplaytested.

export const YSMAY_IDS = Object.freeze({ stage: 'ysmay', id: 0x7ffffe00, block: 'VEILCORE.RDB', blockIndex: 901400, salt: 19, name: 'The Veil' });

export const YSMAY_CENTRE = Object.freeze([32, 0, 32]);
export const ARENA_R = 15;
export const RING_R = 2.2;
export const YSMAY_ARRIVE = Object.freeze([32, 0, 45]);
export const YSMAY_ARRIVE_YAW = Math.PI;
export const YSMAY_EXIT_AT = Object.freeze([32, 0, 32 + ARENA_R + 0.9]);
export const YSMAY_EXIT = Object.freeze({ w: 2.6, h: 3 });
export const ORB_Y = 1.1;

// ---- the threads and their anchors, round the floor (none on the south axis, where the players come in).
export const THREADS = 6;
export const ANCHOR_R = 10.5;
export const ANCHOR_H = 1.4;
export const ANCHORS = Object.freeze(Array.from({ length: THREADS }, (_, k) => {
  const a = ((-90 + 30 + k * 60) * Math.PI) / 180;
  return Object.freeze([YSMAY_CENTRE[0] + Math.cos(a) * ANCHOR_R, ANCHOR_H, YSMAY_CENTRE[2] + Math.sin(a) * ANCHOR_R]);
}));
export const ANCHOR_HITS = 5;
/** The order the threads burn bright in: round the floor from the north-east. */
export const THREAD_ORDER = Object.freeze([0, 1, 2, 3, 4, 5]);

// ---- the city's pieces raised as cover before the flood.
export const COVER_R = 6.5;
export const COVER_HALF_W = 1.4;
export const COVERS = Object.freeze([45, 135, 225, 315].map((d) => {
  const a = (d * Math.PI) / 180;
  return Object.freeze([YSMAY_CENTRE[0] + Math.cos(a) * COVER_R, 0, YSMAY_CENTRE[2] + Math.sin(a) * COVER_R]);
}));

// ---- the barrier's patterns.
export const PATTERN_GAP = 1.4;
export const PATTERN_SEQ = Object.freeze(['spiral', 'lanes', 'verdict', 'walls', 'spiral', 'flood', 'verdict', 'lanes']);
export const ORBS_MAX = 110;
export const ORB_HIT_R = 0.75;
export const ORB_HURT = 0.04;
export const ORB_GRACE = 0.6;
export const SPIRAL = Object.freeze({ s: 6, every: 0.17, arms: 3, speed: 3.6, turn: 0.33 });
export const WALLS = Object.freeze({ rings: 3, every: 2, orbs: 28, gap: 4, speed: 3 });
export const LANES = Object.freeze({ sets: 2, show: 1.3, apart: 1.6, halfW: 1.2, offsets: Object.freeze([-6, 0, 6]), hurt: 0.1 });
export const VERDICT = Object.freeze({ show: 2.6, r: 2.2, gold: 2, violet: 2, near: 5.5, far: 8.5, hurt: 0.16 });
export const FLOOD = Object.freeze({ rise: 1.2, show: 2.6, hold: 1.6, hurt: 0.18 });

// ---- the menders.
export const MENDER_EVERY = 14;
export const MENDERS_MAX = 2;
export const MENDER_HITS = 3;
export const MENDER_SPEED = 1.8;
export const MEND_R = 1.2;
export const MEND_S = 6;

// ---- the end.
export const REMEMBER_S = 26;
export const REMEMBER_LINES_AT = Object.freeze([1, 6, 11, 16, 21]);

export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

/** @typedef {'weave'|'remember'|'done'} Phase */
/** @typedef {'spiral'|'lanes'|'verdict'|'walls'|'flood'|'rest'} PatternName */

const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/** Whether feet stand on the floor inside the veil. */
export const onFloor = (/** @type {readonly number[]} */ p) => flat(p, YSMAY_CENTRE) <= ARENA_R;

/** Whether feet p stand behind cover c, from Ysmay's ring: on its far side, within its width. */
export function behindCover(/** @type {readonly number[]} */ c, /** @type {readonly number[]} */ p) {
  const cx = c[0] - YSMAY_CENTRE[0], cz = c[2] - YSMAY_CENTRE[2], px = p[0] - YSMAY_CENTRE[0], pz = p[2] - YSMAY_CENTRE[2];
  const cl = Math.hypot(cx, cz), ux = cx / cl, uz = cz / cl, along = px * ux + pz * uz, off = Math.abs(-px * uz + pz * ux);
  return along > cl + 0.2 && off <= COVER_HALF_W * (along / cl);
}

/** Whether feet p lie on a lane: a line across the floor through `at` along yaw, halfW wide. */
export function onLane(/** @type {{ at: number[], yaw: number }} */ l, /** @type {readonly number[]} */ p) {
  const ux = Math.sin(l.yaw), uz = Math.cos(l.yaw), dx = p[0] - l.at[0], dz = p[2] - l.at[2];
  return Math.abs(dx * uz - dz * ux) <= LANES.halfW;
}

/**
 * @typedef {{ p: number[], v: number[] }} Orb
 * @typedef {{ p: number[], hp: number, k: number, mend: number }} Mender
 * @typedef {{ at: number[], yaw: number, land: number }} Lane
 * @typedef {{ at: number[], gold: boolean }} Mark
 * @typedef {{ name: PatternName, t: number, end: number, n: number, spin: number, lanes: Lane[], marks: Mark[], land: number, gapAt: number }} Pattern
 * @typedef {{ phase: Phase, t: number, at: number, cut: boolean[], hits: number[], orbs: Orb[], graceTo: number,
 *   pattern: Pattern, seq: number, menders: Mender[], menderAt: number, raised: number, cuts: number, mends: number }} Veil
 * @typedef {{ kind: string, k?: number, n?: number, at?: number[], to?: number[], hurt?: number, inside?: boolean, name?: PatternName,
 *   lanes?: Lane[], marks?: Mark[], yaw?: number, gold?: boolean, why?: string }} VeilEvent
 */

const restPattern = (/** @type {number} */ t) => /** @type {Pattern} */ ({ name: 'rest', t, end: t + PATTERN_GAP, n: 0, spin: 0, lanes: [], marks: [], land: 0, gapAt: 0 });

/** A new fight. */
export function newVeil() {
  /** @type {Veil} */
  const f = {
    phase: 'weave', t: 0, at: 0, cut: ANCHORS.map(() => false), hits: ANCHORS.map(() => 0), orbs: [], graceTo: 0,
    pattern: restPattern(0), seq: 0, menders: [], menderAt: MENDER_EVERY, raised: 0, cuts: 0, mends: 0,
  };
  f.pattern.end = 2;
  return f;
}

export const cutCount = (/** @type {Veil} */ f) => f.cut.filter(Boolean).length;
/** How hard the barrier fights: one step for every two threads cut. */
export const tier = (/** @type {Veil} */ f) => Math.floor(cutCount(f) / 2);
/** The thread that burns bright now: the first uncut in the order, or -1. */
export const exposed = (/** @type {Veil} */ f) => THREAD_ORDER.find((k) => !f.cut[k]) ?? -1;

function emit(/** @type {Veil} */ f, /** @type {number} */ a, /** @type {number} */ speed) {
  if (f.orbs.length >= ORBS_MAX) return;
  const c = YSMAY_CENTRE, ux = Math.cos(a), uz = Math.sin(a);
  f.orbs.push({ p: [c[0] + ux * RING_R, ORB_Y, c[2] + uz * RING_R], v: [ux * speed, 0, uz * speed] });
}

/** Starts the next pattern in the sequence. */
function nextPattern(/** @type {Veil} */ f, /** @type {() => number} */ rand, /** @type {VeilEvent[]} */ ev) {
  const name = /** @type {PatternName} */ (PATTERN_SEQ[f.seq % PATTERN_SEQ.length]);
  f.seq += 1;
  const tr = tier(f), c = YSMAY_CENTRE;
  /** @type {Pattern} */ const p = { name, t: f.t, end: f.t, n: 0, spin: rand() < 0.5 ? 1 : -1, lanes: [], marks: [], land: 0, gapAt: rand() * Math.PI * 2 };
  if (name === 'spiral') p.end = f.t + SPIRAL.s + tr;
  else if (name === 'walls') p.end = f.t + WALLS.rings * WALLS.every + 0.5;
  else if (name === 'lanes') {
    const yaw = rand() * Math.PI;
    for (let s = 0; s < LANES.sets + (tr >= 2 ? 1 : 0); s++) {
      const shift = s % 2 ? 3 : 0, land = f.t + LANES.show + s * LANES.apart, ux = Math.cos(yaw), uz = -Math.sin(yaw);
      for (const o of LANES.offsets) p.lanes.push({ at: [c[0] + ux * (o + shift), 0, c[2] + uz * (o + shift)], yaw, land });
    }
    p.end = Math.max(...p.lanes.map((l) => l.land)) + 0.3;
    ev.push({ kind: 'lanes', lanes: p.lanes.map((l) => ({ ...l, at: [...l.at] })) });
  } else if (name === 'verdict') {
    // Gold where Ysmay's voice says, violet where the barrier lies: spaced round the floor at two depths so none
    // overlap, the golds never side by side, so reaching one means passing a lie.
    const n = VERDICT.gold + VERDICT.violet + (tr >= 2 ? 1 : 0), a0 = rand() * Math.PI * 2, g0 = Math.floor(rand() * n);
    const golds = Array.from({ length: VERDICT.gold }, (_, i) => (g0 + i * 2) % n);
    /** @type {Mark[]} */ const marks = Array.from({ length: n }, (_, i) => {
      const a = a0 + (i / n) * Math.PI * 2, r = i % 2 ? VERDICT.near : VERDICT.far;
      return { at: [c[0] + Math.cos(a) * r, 0, c[2] + Math.sin(a) * r], gold: golds.includes(i) };
    });
    p.marks = marks; p.land = f.t + VERDICT.show - (tr >= 2 ? 0.4 : 0); p.end = p.land + 0.4;
    ev.push({ kind: 'verdict', marks: marks.map((m) => ({ ...m, at: [...m.at] })), at: [p.land - f.t] });
  } else if (name === 'flood') {
    p.land = f.t + FLOOD.rise + FLOOD.show; p.end = p.land + FLOOD.hold;
    f.raised = 1;
    ev.push({ kind: 'raise' }, { kind: 'flood', at: [p.land - f.t] });
  }
  f.pattern = p;
  ev.push({ kind: 'pattern', name });
}

function patternStep(/** @type {Veil} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {VeilEvent[]} */ ev) {
  const p = f.pattern, tr = tier(f), prev = f.t - dt;
  if (p.name === 'spiral') {
    const every = Math.max(0.1, SPIRAL.every - 0.02 * tr), arms = SPIRAL.arms + (tr >= 2 ? 1 : 0);
    while (p.t + p.n * every <= f.t && p.t + p.n * every < p.end) {
      const base = p.spin * p.n * SPIRAL.turn;
      for (let a = 0; a < arms; a++) emit(f, base + (a / arms) * Math.PI * 2, SPIRAL.speed + 0.3 * tr);
      p.n += 1;
    }
  } else if (p.name === 'walls') {
    while (p.n < WALLS.rings && p.t + p.n * WALLS.every <= f.t) {
      const gapAt = p.gapAt + p.n * 1.9 * p.spin, gap = Math.max(3, WALLS.gap - tr);
      for (let i = 0; i < WALLS.orbs; i++) {
        const a = gapAt + (i / WALLS.orbs) * Math.PI * 2;
        if (i < gap) continue;
        emit(f, a, WALLS.speed + 0.25 * tr);
      }
      ev.push({ kind: 'wall', yaw: gapAt + (gap / 2 / WALLS.orbs) * Math.PI * 2 });
      p.n += 1;
    }
  } else if (p.name === 'lanes') {
    for (const l of p.lanes) if (prev < l.land && f.t >= l.land) {
      const inside = !!me && onLane(l, me);
      ev.push({ kind: 'lane', at: [...l.at], yaw: l.yaw, inside, hurt: LANES.hurt });
    }
  } else if (p.name === 'verdict' && prev < p.land && f.t >= p.land) {
    const safe = !!me && p.marks.some((m) => m.gold && flat(m.at, me) <= VERDICT.r);
    const fooled = !!me && p.marks.some((m) => !m.gold && flat(m.at, me) <= VERDICT.r);
    ev.push({ kind: 'judged', inside: !!me && !safe, hurt: VERDICT.hurt, why: fooled ? 'violet' : safe ? 'gold' : 'open' });
  } else if (p.name === 'flood') {
    if (prev < p.land && f.t >= p.land) {
      const covered = !!me && COVERS.some((c) => behindCover(c, me));
      ev.push({ kind: 'flooded', inside: !!me && !covered, hurt: FLOOD.hurt });
    }
    if (f.t >= p.end && f.raised) { f.raised = 0; ev.push({ kind: 'lower' }); }
  }
  if (f.t >= p.end) {
    if (p.name === 'rest') nextPattern(f, rand, ev);
    else { f.raised = 0; f.pattern = restPattern(f.t); }
  }
}

function orbsStep(/** @type {Veil} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {VeilEvent[]} */ ev) {
  const c = YSMAY_CENTRE;
  f.orbs = f.orbs.filter((o) => {
    o.p[0] += o.v[0] * dt; o.p[2] += o.v[2] * dt;
    if (flat(o.p, c) > ARENA_R + 1) return false;
    if (me && f.t >= f.graceTo && flat(o.p, me) <= ORB_HIT_R) {
      f.graceTo = f.t + ORB_GRACE;
      ev.push({ kind: 'orbHit', at: [...o.p], hurt: ORB_HURT });
      return false;
    }
    return true;
  });
}

function mendersStep(/** @type {Veil} */ f, /** @type {number} */ dt, /** @type {() => number} */ rand, /** @type {VeilEvent[]} */ ev) {
  if (cutCount(f) > 0 && f.t >= f.menderAt && f.menders.length < MENDERS_MAX) {
    const k = f.cut.findIndex((x, i) => x && !f.menders.some((m) => m.k === i));
    if (k >= 0) {
      const a = rand() * Math.PI * 2, at = [YSMAY_CENTRE[0] + Math.cos(a) * ARENA_R, 0, YSMAY_CENTRE[2] + Math.sin(a) * ARENA_R];
      f.menders.push({ p: at, hp: MENDER_HITS, k, mend: 0 });
      ev.push({ kind: 'mender', k, at: [...at] });
    }
    f.menderAt = f.t + MENDER_EVERY;
  }
  for (const m of f.menders) {
    if (!f.cut[m.k]) { const k = f.cut.findIndex((x) => x); if (k < 0) continue; m.k = k; m.mend = 0; }
    const goal = ANCHORS[m.k], d = flat(m.p, goal);
    if (d > MEND_R) { m.p[0] += ((goal[0] - m.p[0]) / d) * MENDER_SPEED * dt; m.p[2] += ((goal[2] - m.p[2]) / d) * MENDER_SPEED * dt; continue; }
    if (m.mend === 0) ev.push({ kind: 'mending', k: m.k, at: [...goal] });
    m.mend += dt;
    if (m.mend >= MEND_S) {
      f.cut[m.k] = false; f.hits[m.k] = 0; f.mends += 1;
      ev.push({ kind: 'mended', k: m.k, at: [...goal], n: cutCount(f) });
      f.menders = f.menders.filter((x) => x !== m);
    }
  }
}

/** A player's blow: on the bright thread's anchor, on another (warded), or on a mender. */
export function swing(/** @type {Veil} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  /** @type {VeilEvent[]} */ const ev = [];
  if (f.phase !== 'weave') return ev;
  /** @type {Array<{ d: number, m?: Mender, k?: number }>} */
  const hits = [];
  for (const m of f.menders) { const d = reaches(eye, fwd, [m.p[0], 0.8, m.p[2]]); if (d < Infinity) hits.push({ d, m }); }
  ANCHORS.forEach((a, k) => { if (f.cut[k]) return; const d = reaches(eye, fwd, a, STRIKE_REACH + 0.3); if (d < Infinity) hits.push({ d: d + 0.1, k }); });
  const hit = hits.sort((a, b) => a.d - b.d)[0];
  if (!hit) return ev;
  if (hit.m) {
    hit.m.hp -= 1;
    ev.push({ kind: 'menderHit', at: [...hit.m.p] });
    if (hit.m.hp <= 0) { f.menders = f.menders.filter((x) => x !== hit.m); ev.push({ kind: 'menderDown', at: [...hit.m.p], k: hit.m.k }); }
    return ev;
  }
  const k = /** @type {number} */ (hit.k);
  if (k !== exposed(f)) { ev.push({ kind: 'warded', k, at: [...ANCHORS[k]] }); return ev; }
  f.hits[k] += 1;
  ev.push({ kind: 'anchorHit', k, at: [...ANCHORS[k]], n: f.hits[k] });
  if (f.hits[k] >= ANCHOR_HITS) {
    f.cut[k] = true; f.cuts += 1;
    ev.push({ kind: 'cut', k, at: [...ANCHORS[k]], n: cutCount(f) });
    if (cutCount(f) >= THREADS) remember(f, ev);
  }
  return ev;
}

function remember(/** @type {Veil} */ f, /** @type {VeilEvent[]} */ ev) {
  f.phase = 'remember'; f.t = 0; f.orbs = []; f.menders = []; f.raised = 0; f.pattern = restPattern(0);
  ev.push({ kind: 'remember' });
}

/**
 * The fight's step.
 * @param {Veil} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand @returns {VeilEvent[]}
 */
export function veilStep(f, dt, me, rand) {
  /** @type {VeilEvent[]} */ const ev = [];
  f.t += dt; f.at += dt;
  if (f.phase === 'weave') {
    patternStep(f, dt, me, rand, ev);
    orbsStep(f, dt, me, ev);
    mendersStep(f, dt, rand, ev);
  } else if (f.phase === 'remember' && f.t >= REMEMBER_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  return ev;
}

/** For the probe: `cut` cuts the bright thread, `all` all of them, `next` ends the pattern, a pattern's name starts
 * that pattern, `mender` sends one now. */
export function skipTo(/** @type {Veil} */ f, /** @type {string} */ part) {
  /** @type {VeilEvent[]} */ const ev = [];
  if (f.phase !== 'weave') return ev;
  if (part === 'cut' || part === 'all') {
    do {
      const k = exposed(f);
      if (k < 0) break;
      f.cut[k] = true; f.cuts += 1;
      ev.push({ kind: 'cut', k, at: [...ANCHORS[k]], n: cutCount(f) });
    } while (part === 'all');
    if (cutCount(f) >= THREADS) remember(f, ev);
  } else if (part === 'next') f.pattern.end = f.t;
  else if (PATTERN_SEQ.includes(part)) { f.raised = 0; f.seq = PATTERN_SEQ.indexOf(part); f.pattern = restPattern(f.t); f.pattern.end = f.t; }
  else if (part === 'mender') f.menderAt = f.t;
  return ev;
}

// The template form `legend.ysmay.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const YSMAY_TEXT = Object.freeze({
  enter: Object.freeze(['Through Nyx\'s door, the haze closes behind you. Towers of the old city crowd close, rising and sinking as if they can\'t settle. In the middle, a woman stands in a ring of light, with threads of it running from her into the ground.', 'legend.ysmay.enter']),
  hint: Object.freeze(['Cut the bright thread at its anchor. Stand in gold, never in violet. Hide behind the stones when the flood comes.', 'legend.ysmay.hint']),
  warded: Object.freeze(['That thread holds. Only the bright one will cut.', 'legend.ysmay.warded']),
  cut1: Object.freeze(['A thread parts. The woman in the light says something too faint to hear.', 'legend.ysmay.cut1']),
  cut2: Object.freeze(['"...a room in a tower... I had a room..."', 'legend.ysmay.cut2']),
  cut3: Object.freeze(['"...there was a court, and I stood in it, and someone said my name..."', 'legend.ysmay.cut3']),
  cut4: Object.freeze(['"...he asked me to hold it. Only until morning, he said..."', 'legend.ysmay.cut4']),
  cut5: Object.freeze(['"...Ysmay. That was it. Ysmay."', 'legend.ysmay.cut5']),
  mender: Object.freeze(['Something comes through the haze toward a cut thread, to mend it.', 'legend.ysmay.mender']),
  mended: Object.freeze(['A cut thread draws tight again.', 'legend.ysmay.mended']),
  verdict: Object.freeze(['Gold and violet light spreads across the floor. The gold is her voice: stand in it.', 'legend.ysmay.verdict']),
  flood: Object.freeze(['Stones of the old city rise out of the floor. The barrier is about to break over you.', 'legend.ysmay.flood']),
  remember1: Object.freeze(['The last thread parts. The light around the woman steadies, and for the first time she really looks at you.', 'legend.ysmay.remember1']),
  remember2: Object.freeze(['"I am Ysmay Arden. I was court mage of Cromwark. Rodney asked me to hold the veil one night, and I have held it ever since."', 'legend.ysmay.remember2']),
  remember3: Object.freeze(['"The veil holds because I hold it. If I step out, it falls, on Rodney and on everyone still alive inside."', 'legend.ysmay.remember3']),
  remember4: Object.freeze(['"So I will stay. But not as a wall." The light round her opens, like a door left ajar.', 'legend.ysmay.remember4']),
  remember5: Object.freeze(['"Anyone who has stood here may come through. Tell the people inside that someone is coming."', 'legend.ysmay.remember5']),
  wayOut: Object.freeze(['Nyx\'s door', 'legend.ysmay.wayOut']),
});
