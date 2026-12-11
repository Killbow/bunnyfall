// @ts-check
// THE STAFF'S HAND (Legend chapter 5, src/quests/files/LG05.js): the numbers of Sifrit's grey hall and the rules of the
// fight. Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.
//
// Aldous Vane has carried the Wabbajack for Sifrit for years, and the staff is the boss: it turns him into whatever it
// laughs at next, four forms in a new order each time, each announced a moment before. A swarm of rats to herd into
// the sigil; a giant to trip with the hall's chains; a copy of the player that does whatever the player does, a beat
// late; a small frightened man to keep from Sifrit's mummies for thirty seconds. Between forms it turns the party into
// something harmless for a moment, to remind them whose staff it is. After the fourth form it lets go of him. Every
// number marked "unplaytested" is a first guess for the owner's review.

// ---- ids of the made level (world/legendStage/legendStageLevel.js)
export const ALDOUS_IDS = Object.freeze({ stage: 'aldous', id: 0x7ffffb00, block: 'ALDOUSGR.RDB', blockIndex: 901100, salt: 16, name: "Sifrit's Grey Hall" });

// ---- the hall
export const ALDOUS_CENTRE = Object.freeze([32, 0, 32]);
export const HALL_R = 15;
export const ALDOUS_ARRIVE = Object.freeze([32, 0, 32 + HALL_R - 3.5]);
export const ALDOUS_ARRIVE_YAW = Math.PI;
export const ALDOUS_EXIT_AT = Object.freeze([32, 0, 32 + HALL_R - 0.1]);
export const ALDOUS_EXIT = Object.freeze({ w: 2.8, h: 3.2 });
/** Sifrit's rift, the crack Aldous flees into: the north wall (-z). */
export const RIFT_AT = Object.freeze([32, 0, 32 - HALL_R + 0.4]);
/** The pillars round the hall. */
export const PILLARS = 8;
export const PILLAR_R = 12.6;

// ---- the forms
/** @typedef {'rats'|'giant'|'copy'|'man'} Form */
export const FORMS = Object.freeze(/** @type {Form[]} */ (['rats', 'giant', 'copy', 'man']));
/** The staff's warning before each form: Aldous stands with the staff raised and the card names what comes. */
export const TURN_S = 3.5;

// ---- rats: herd them into the sigil on the west side. Unplaytested.
export const PEN_AT = Object.freeze([32 - 10.5, 0, 32]);
export const PEN_R = 3.2;
export const RATS = 12;
export const RAT_NEED = 10;
export const RAT_WANDER = 1.2;
export const RAT_RUN = 3.4;
export const RAT_FLEE_R = 4.5;
export const RAT_SCATTER_R = 3.2;
export const RAT_SCATTER_M = 2.2;
export const RAT_BITE_R = 0.7;
export const RAT_BITE = 0.008;
export const RAT_BITE_S = 1;

// ---- the giant: lure him across a chain and raise it. Unplaytested.
export const GIANT_SPEED = 1.5;
export const STOMP_EVERY = 5;
export const STOMP_TELL = 1.4;
export const STOMP_R = 3.2;
export const STOMP_AHEAD = 1.6;
export const STOMP_HURT = 0.12;
/** Two chains across the hall, each between two anchors at ANCHOR_R, raised for CHAIN_S by a blow on either anchor. */
export const ANCHOR_R = 13.2;
export const CHAIN_ANGLES = Object.freeze([Math.PI / 6, (5 * Math.PI) / 6]);
export const CHAIN_S = 3.5;
export const CHAIN_COOL = 2;
export const CHAIN_TRIP_M = 0.7;
export const DOWN_S = 6;
export const DOWN_HITS = 4;
export const TRIPS = 3;

// ---- the copy: it stands mirrored through the middle and repeats every swing a beat late. Its reach is longer than
// the player's (STRIKE_REACH), so there is no place to stand and trade: a hit has to be followed by a step back out of
// the ring it marks round the middle (radius COPY_REACH / 2, since the gap between player and copy is twice the
// player's distance from the middle). Unplaytested.
export const COPY_DELAY = 1;
export const COPY_REACH = 4.4;
export const COPY_HURT = 0.08;
export const COPY_HITS = 6;

// ---- the frightened man: keep the mummies off him. Unplaytested.
export const MAN_S = 30;
export const MUMMY_GATES = 4;
export const MUMMY_EVERY = 3;
export const MUMMY_EVERY_LATE = 2;
export const MUMMY_SPEED = 1.3;   // about ten seconds from a gate to him
export const MUMMY_HITS = 3;
export const MUMMY_GRAB_R = 1.1;
export const MUMMY_GRAB = 0.25;
export const MUMMIES_MAX = 10;

// ---- the staff's jokes, between forms: harmless. Unplaytested.
export const PRANK_CHANCE = 0.6;

// ---- reach of a swing.
export const STRIKE_REACH = 3;
export const STRIKE_CONE = 0.55;

// ---- the end: the staff drops and he stands staring; at his second line he backs away (BACK_AT, BACK_M), at FLEE_AT he
// runs for the rift over FLEE_S, his last line as it takes him; home at DONE_HOLD_S.
export const ALDOUS_LINES_AT = Object.freeze([1, 4, 8.5]);
export const BACK_AT = 4;
export const BACK_M = 1.5;
export const FLEE_AT = 6.5;
export const FLEE_S = 2.5;
export const DONE_HOLD_S = 14;

const TAU = Math.PI * 2;
const C = ALDOUS_CENTRE;
const flat = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Keeps a point inside the hall, `pad` from the wall. */
export function keepIn(/** @type {number[]} */ p, pad = 0.8) {
  const dx = p[0] - C[0], dz = p[2] - C[2], r = Math.hypot(dx, dz), max = HALL_R - pad;
  if (r > max) { p[0] = C[0] + (dx / r) * max; p[2] = C[2] + (dz / r) * max; }
  return p;
}

/** The order of the forms for one attempt: a shuffle by `rand`. */
export function formOrder(/** @type {() => number} */ rand) {
  const o = [...FORMS];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}

/** Chain k's two anchors. */
export function anchorsOf(/** @type {number} */ k) {
  const a = CHAIN_ANGLES[k], c = Math.cos(a), s = Math.sin(a);
  return [[C[0] + c * ANCHOR_R, 1, C[2] + s * ANCHOR_R], [C[0] - c * ANCHOR_R, 1, C[2] - s * ANCHOR_R]];
}
/** How far a point is from chain k's line. */
export function chainDistance(/** @type {number} */ k, /** @type {readonly number[]} */ p) {
  const a = CHAIN_ANGLES[k], c = Math.cos(a), s = Math.sin(a);
  return Math.abs(-(p[0] - C[0]) * s + (p[2] - C[2]) * c);
}
/** Mummy gate g: a dark doorway in the wall between the arrival and the rift. */
export function gateAt(/** @type {number} */ g) {
  const a = TAU / 8 + (g * TAU) / MUMMY_GATES;
  return [C[0] + Math.cos(a) * (HALL_R - 0.6), 0, C[2] + Math.sin(a) * (HALL_R - 0.6)];
}
/** Where the copy stands: the player mirrored through the hall's middle. */
export const copyAt = (/** @type {readonly number[]} */ me) => [2 * C[0] - me[0], 0, 2 * C[2] - me[2]];

/** Whether a swing from `eye` facing `fwd` reaches point p; the distance, or Infinity. */
export function reaches(/** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {readonly number[]} */ p, reach = STRIKE_REACH) {
  const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
  if (d > reach) return Infinity;
  const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
  const cos = d < 1e-3 ? 1 : (v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]) / (d * fl);
  return cos >= STRIKE_CONE ? d : Infinity;
}

/**
 * @typedef {{ p: number[], caught: boolean, goal: number[], next: number }} Rat
 * @typedef {{ p: number[], hp: number }} Mummy
 * @typedef {{ order: Form[], idx: number, phase: 'turning'|'form'|'fleeing'|'done', t: number, done: number,
 *   rats: Rat[], biteAt: number,
 *   giant: { p: number[], yaw: number, down: number, hits: number, trips: number, stompAt: number, stomp: number[] | null, stompLand: number },
 *   chains: Array<{ up: number, cool: number }>,
 *   copy: { hits: number, swings: number[] },
 *   man: { nerve: number, t: number, mummies: Mummy[], spawnAt: number, gate: number, breaks: number } }} Staff
 * @typedef {{ kind: string, form?: Form, n?: number, k?: number, at?: number[], hurt?: number, inside?: boolean }} StaffEvent
 */

const freshRats = (/** @type {() => number} */ rand) => Array.from({ length: RATS }, () => {
  const a = rand() * TAU, r = 2 + rand() * 4;
  return { p: [C[0] + Math.cos(a) * r, 0, C[2] + Math.sin(a) * r], caught: false, goal: [C[0], 0, C[2]], next: 0 };
});
const freshGiant = () => ({ p: [C[0], 0, C[2]], yaw: 0, down: 0, hits: 0, trips: 0, stompAt: STOMP_EVERY, stomp: null, stompLand: 0 });
const freshMan = () => ({ nerve: 1, t: 0, mummies: [], spawnAt: 1.5, gate: 0, breaks: 0 });

/** A new fight: the forms shuffled, the staff about to announce the first. */
export function newStaff(/** @type {() => number} */ rand) {
  return /** @type {Staff} */ ({
    order: formOrder(rand), idx: 0, phase: 'turning', t: 0, done: 0,
    rats: freshRats(rand), biteAt: 0, giant: freshGiant(), chains: CHAIN_ANGLES.map(() => ({ up: 0, cool: 0 })),
    copy: { hits: 0, swings: [] }, man: freshMan(),
  });
}

export const formNow = (/** @type {Staff} */ f) => f.order[Math.min(f.idx, f.order.length - 1)];
export const ratsCaught = (/** @type {Staff} */ f) => f.rats.filter((r) => r.caught).length;

/** How far through the current form: 0 to 1. */
export function formProgress(/** @type {Staff} */ f) {
  if (f.phase !== 'form') return 0;
  const form = formNow(f);
  if (form === 'rats') return Math.min(1, ratsCaught(f) / RAT_NEED);
  if (form === 'giant') return f.giant.trips / TRIPS;
  if (form === 'copy') return f.copy.hits / COPY_HITS;
  return Math.min(1, f.man.t / MAN_S);
}

/** One form finished: the next is announced, or the staff lets go. */
function finish(/** @type {Staff} */ f, /** @type {StaffEvent[]} */ ev, /** @type {() => number} */ rand) {
  ev.push({ kind: 'formDone', form: formNow(f), n: f.idx + 1 });
  f.done += 1; f.idx += 1; f.t = 0;
  if (f.idx >= f.order.length) { f.phase = 'fleeing'; ev.push({ kind: 'drop' }); return; }
  f.phase = 'turning';
  if (rand() < PRANK_CHANCE) ev.push({ kind: 'prank', n: Math.floor(rand() * 6) });
}

/** Rats: wander, run from the player, slide along the wall, and stay once in the sigil. */
function ratStep(/** @type {Staff} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {StaffEvent[]} */ ev) {
  for (const r of f.rats) {
    if (r.caught) continue;
    let vx = 0, vz = 0;
    const d = me ? flat(r.p, me) : Infinity;
    if (me && d < RAT_FLEE_R) { const k = RAT_RUN / Math.max(0.2, d); vx = (r.p[0] - me[0]) * k; vz = (r.p[2] - me[2]) * k; }
    else {
      r.next -= dt;
      if (r.next <= 0) { const a = rand() * TAU, rr = rand() * (HALL_R - 3); r.goal = [C[0] + Math.cos(a) * rr, 0, C[2] + Math.sin(a) * rr]; r.next = 1.5 + rand() * 2; }
      const g = flat(r.goal, r.p) || 1;
      vx = ((r.goal[0] - r.p[0]) / g) * RAT_WANDER; vz = ((r.goal[2] - r.p[2]) / g) * RAT_WANDER;
    }
    r.p[0] += vx * dt; r.p[2] += vz * dt;
    keepIn(r.p);
    if (flat(r.p, PEN_AT) <= PEN_R) { r.caught = true; ev.push({ kind: 'caught', n: ratsCaught(f) }); }
  }
  if (me && f.t - f.biteAt >= RAT_BITE_S && f.rats.some((r) => !r.caught && flat(r.p, me) < RAT_BITE_R)) { f.biteAt = f.t; ev.push({ kind: 'bite', hurt: RAT_BITE }); }
  if (ratsCaught(f) >= RAT_NEED) finish(f, ev, rand);
}

/** A swing among the rats scatters the ones in front of it, away from the swinger. */
export function scatterRats(/** @type {Staff} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  let n = 0;
  for (const r of f.rats) {
    if (r.caught || reaches(eye, fwd, [r.p[0], eye[1], r.p[2]], RAT_SCATTER_R) === Infinity) continue;
    const d = flat(r.p, eye) || 1;
    r.p[0] += ((r.p[0] - eye[0]) / d) * RAT_SCATTER_M; r.p[2] += ((r.p[2] - eye[2]) / d) * RAT_SCATTER_M;
    keepIn(r.p); n++;
  }
  return n;
}

/** The giant: walks at the player, stomps on a warning, trips on a raised chain, and lies down a while. */
function giantStep(/** @type {Staff} */ f, /** @type {number} */ dt, /** @type {number[] | null} */ me, /** @type {() => number} */ rand, /** @type {StaffEvent[]} */ ev) {
  const g = f.giant;
  for (const c of f.chains) { c.up = Math.max(0, c.up - dt); c.cool = Math.max(0, c.cool - dt); }
  if (g.down > 0) {
    g.down -= dt;
    if (g.down <= 0) { g.down = 0; g.hits = 0; g.stompAt = f.t + STOMP_EVERY; ev.push({ kind: 'rise' }); }
    return;
  }
  if (g.stomp && f.t >= g.stompLand) {
    ev.push({ kind: 'stomp', at: g.stomp, inside: !!me && flat(me, g.stomp) <= STOMP_R, hurt: STOMP_HURT });
    g.stomp = null; g.stompAt = f.t + STOMP_EVERY;
  }
  if (me && !g.stomp) {
    const d = flat(me, g.p);
    g.yaw = Math.atan2(me[0] - g.p[0], me[2] - g.p[2]);
    if (d > 1.5) {
      const was = [...g.p];
      g.p[0] += Math.sin(g.yaw) * GIANT_SPEED * dt; g.p[2] += Math.cos(g.yaw) * GIANT_SPEED * dt;
      keepIn(g.p, 1.5);
      for (let k = 0; k < f.chains.length; k++) {
        if (f.chains[k].up <= 0) continue;
        const crossed = Math.sign(sideOf(k, was)) !== Math.sign(sideOf(k, g.p));
        if (crossed || chainDistance(k, g.p) < CHAIN_TRIP_M) {
          g.down = DOWN_S; g.hits = 0; f.chains[k].up = 0;
          ev.push({ kind: 'trip', k, at: [...g.p] });
          return;
        }
      }
    }
    if (f.t >= g.stompAt) {
      g.stomp = [g.p[0] + Math.sin(g.yaw) * STOMP_AHEAD, 0, g.p[2] + Math.cos(g.yaw) * STOMP_AHEAD];
      g.stompLand = f.t + STOMP_TELL;
      ev.push({ kind: 'stompTell', at: g.stomp });
    }
  }
  void rand;
}
const sideOf = (/** @type {number} */ k, /** @type {readonly number[]} */ p) => {
  const a = CHAIN_ANGLES[k];
  return -(p[0] - C[0]) * Math.sin(a) + (p[2] - C[2]) * Math.cos(a);
};

/** A blow on a chain's anchor raises the chain. */
export function raiseChain(/** @type {Staff} */ f, /** @type {number} */ k) {
  const c = f.chains[k];
  if (!c || c.cool > 0 || f.phase !== 'form' || formNow(f) !== 'giant') return false;
  c.up = CHAIN_S; c.cool = CHAIN_S + CHAIN_COOL;
  return true;
}

/** The copy: its swings fall due a beat after the player's, and land if the player is still in its reach. */
function copyStep(/** @type {Staff} */ f, /** @type {number[] | null} */ me, /** @type {StaffEvent[]} */ ev) {
  const due = f.copy.swings.filter((t) => t <= f.t);
  if (!due.length) return;
  f.copy.swings = f.copy.swings.filter((t) => t > f.t);
  for (let i = 0; i < due.length; i++) {
    const inside = !!me && flat(me, copyAt(me)) <= COPY_REACH;
    ev.push({ kind: 'echo', inside, hurt: COPY_HURT, at: me ? copyAt(me) : [...C] });
  }
}

/** The frightened man: mummies come from the gates; any that reach him shake his nerve; thirty seconds and he is spared. */
function manStep(/** @type {Staff} */ f, /** @type {number} */ dt, /** @type {() => number} */ rand, /** @type {StaffEvent[]} */ ev) {
  const m = f.man;
  m.t += dt;
  if (m.t >= m.spawnAt && m.mummies.length < MUMMIES_MAX) {
    m.gate = Math.floor(rand() * MUMMY_GATES);
    m.mummies.push({ p: gateAt(m.gate), hp: MUMMY_HITS });
    m.spawnAt = m.t + (m.t > MAN_S / 2 ? MUMMY_EVERY_LATE : MUMMY_EVERY);
    ev.push({ kind: 'mummy', k: m.gate });
  }
  for (const mu of m.mummies) {
    const d = flat(mu.p, C) || 1;
    mu.p[0] += ((C[0] - mu.p[0]) / d) * MUMMY_SPEED * dt; mu.p[2] += ((C[2] - mu.p[2]) / d) * MUMMY_SPEED * dt;
  }
  const grabbed = m.mummies.filter((mu) => flat(mu.p, C) <= MUMMY_GRAB_R);
  if (grabbed.length) {
    m.mummies = m.mummies.filter((mu) => flat(mu.p, C) > MUMMY_GRAB_R);
    m.nerve = Math.max(0, m.nerve - MUMMY_GRAB * grabbed.length);
    ev.push({ kind: 'grab', n: grabbed.length });
    if (m.nerve <= 0) {
      const breaks = m.breaks + 1;
      f.man = freshMan(); f.man.breaks = breaks;
      ev.push({ kind: 'break', n: breaks });
      return;
    }
  }
  if (m.t >= MAN_S) finish(f, ev, rand);
}

/** A blow on the nearest mummy in front of the swing. */
export function strikeMummy(/** @type {Staff} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  /** @type {StaffEvent[]} */ const ev = [];
  if (f.phase !== 'form' || formNow(f) !== 'man') return ev;
  const hit = f.man.mummies.map((mu) => ({ mu, d: reaches(eye, fwd, [mu.p[0], 1.1, mu.p[2]]) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d)[0];
  if (!hit) return ev;
  hit.mu.hp -= 1;
  ev.push({ kind: 'mummyHit', at: [...hit.mu.p] });
  if (hit.mu.hp <= 0) { f.man.mummies = f.man.mummies.filter((m) => m !== hit.mu); ev.push({ kind: 'mummyDown', at: [...hit.mu.p] }); }
  return ev;
}

/** A blow on the copy where it stands; every swing, landed or not, the copy repeats a beat later. */
export function swingAtCopy(/** @type {Staff} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {number[]} */ me) {
  /** @type {StaffEvent[]} */ const ev = [];
  if (f.phase !== 'form' || formNow(f) !== 'copy') return ev;
  f.copy.swings.push(f.t + COPY_DELAY);
  const at = copyAt(me);
  if (reaches(eye, fwd, [at[0], 1.2, at[2]]) < Infinity) {
    f.copy.hits += 1;
    ev.push({ kind: 'copyHit', n: f.copy.hits, at });
  }
  return ev;
}

/** A blow on the downed giant. */
export function strikeGiant(/** @type {Staff} */ f, /** @type {number[]} */ eye, /** @type {number[]} */ fwd, /** @type {() => number} */ rand) {
  /** @type {StaffEvent[]} */ const ev = [];
  const g = f.giant;
  if (f.phase !== 'form' || formNow(f) !== 'giant' || g.down <= 0) return ev;
  if (reaches(eye, fwd, [g.p[0], 0.8, g.p[2]], STRIKE_REACH + 1) === Infinity) return ev;
  g.hits += 1;
  ev.push({ kind: 'giantHit', n: g.hits, at: [...g.p] });
  if (g.hits >= DOWN_HITS) {
    g.trips += 1; g.down = 0; g.hits = 0; g.stompAt = f.t + STOMP_EVERY;
    ev.push({ kind: 'tripped', n: g.trips });
    if (g.trips >= TRIPS) finish(f, ev, rand);
    else ev.push({ kind: 'rise' });
  }
  return ev;
}

/**
 * The fight's step.
 * @param {Staff} f @param {number} dt @param {number[] | null} me the player's feet @param {() => number} rand @returns {StaffEvent[]}
 */
export function staffStep(f, dt, me, rand) {
  /** @type {StaffEvent[]} */ const ev = [];
  f.t += dt;
  if (f.phase === 'turning' && f.t >= TURN_S) {
    f.phase = 'form'; f.t = 0;
    const form = formNow(f);
    if (form === 'rats') f.rats = freshRats(rand);
    if (form === 'giant') { f.giant = freshGiant(); f.chains.forEach((c) => { c.up = 0; c.cool = 0; }); }
    if (form === 'copy') f.copy = { hits: 0, swings: [] };
    if (form === 'man') f.man = freshMan();
    ev.push({ kind: 'form', form, n: f.idx + 1 });
  } else if (f.phase === 'form') {
    const form = formNow(f);
    if (form === 'rats') ratStep(f, dt, me, rand, ev);
    else if (form === 'giant') giantStep(f, dt, me, rand, ev);
    else if (form === 'copy') { copyStep(f, me, ev); if (f.copy.hits >= COPY_HITS) finish(f, ev, rand); }
    else manStep(f, dt, rand, ev);
  } else if (f.phase === 'fleeing' && f.t >= DONE_HOLD_S) { f.phase = 'done'; ev.push({ kind: 'done' }); }
  return ev;
}

/** For the probe: ends the staff's warning now, or answers the current form as if the players had. */
export function skipForm(/** @type {Staff} */ f, /** @type {() => number} */ rand) {
  /** @type {StaffEvent[]} */ const ev = [];
  if (f.phase === 'turning') f.t = TURN_S;
  else if (f.phase === 'form') finish(f, ev, rand);
  return ev;
}

/** Whether a point is on the hall's floor. */
export const onAldousFloor = (/** @type {readonly number[]} */ at) => flat(at, C) < HALL_R;

// The template form `legend.aldous.${...}` lets tools/l10nExtract.mjs read the keys' prefix.
export const ALDOUS_TEXT = Object.freeze({
  enter: Object.freeze(['Beyond Sifrit\'s court, the crack opens onto a grey hall. A young man in a good coat stands in the middle of it, holding a staff that is laughing.', 'legend.aldous.enter']),
  hint: Object.freeze(['The staff keeps changing what he is. Watch what it turns him into, and deal with that.', 'legend.aldous.hint']),
  rats: Object.freeze(['Aldous falls apart into rats. Drive them into the sigil on the west side. A swing scatters the ones in front of you.', 'legend.aldous.rats']),
  giant: Object.freeze(['Aldous swells into a giant. Lure him across a chain, and strike its anchor as he steps over it.', 'legend.aldous.giant']),
  copy: Object.freeze(['Aldous turns into you, on the far side of the hall. It copies what you do, a beat late. Strike, then step back.', 'legend.aldous.copy']),
  man: Object.freeze(['Aldous is a small, frightened man on the floor, and Sifrit\'s mummies are coming for him. Keep them off him.', 'legend.aldous.man']),
  tripped: Object.freeze(['The giant goes down on the chain with a crash. Strike before he gets up!', 'legend.aldous.tripped']),
  rose: Object.freeze(['The giant heaves himself up again.', 'legend.aldous.rose']),
  chain: Object.freeze(['The chain snaps up off the floor, taut across the hall.', 'legend.aldous.chain']),
  broke: Object.freeze(['The little man screams, the staff laughs, and it all starts over.', 'legend.aldous.broke']),
  echo: Object.freeze(['Your copy swings, a beat late, exactly as you did.', 'legend.aldous.echo']),
  prank0: Object.freeze(['For a moment you are a pig. Then you are not. The staff laughs.', 'legend.aldous.prank0']),
  prank1: Object.freeze(['For a moment you are a very small cow.', 'legend.aldous.prank1']),
  prank2: Object.freeze(['For a moment you are a cat, and everything is beneath you.', 'legend.aldous.prank2']),
  prank3: Object.freeze(['For a moment you are a dog, and the staff is the best thing you have ever seen.', 'legend.aldous.prank3']),
  prank4: Object.freeze(['For a moment you are a horse. Nobody mentions it.', 'legend.aldous.prank4']),
  prank5: Object.freeze(['For a moment you are a wheel of cheese, rolling. Then you are not.', 'legend.aldous.prank5']),
  drop: Object.freeze(['The staff tires of him. It drops out of his hand and clatters on the grey floor, and Aldous Vane is only a man.', 'legend.aldous.drop']),
  line1: Object.freeze(['"I carried it for her," Aldous says, staring at his own hands. "She would not touch it. I could not put it down."', 'legend.aldous.line1']),
  line2: Object.freeze(['"I followed him, you know. Rodney. All the way to Cromwark. I ran when the city fell, and she found me running." He backs away from the staff, and from you.', 'legend.aldous.line2']),
  line3: Object.freeze(['He runs. Sifrit\'s rift takes him and closes. The Wabbajack lies on the floor, laughing quietly to itself.', 'legend.aldous.line3']),
  wayOut: Object.freeze(['The way back', 'legend.aldous.wayOut']),
});
