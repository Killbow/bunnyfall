// @ts-check
// ODILE'S STAGE (Legend chapter 2, src/quests/files/LG02.js): the numbers of the empty tavern hall and the rules of the
// duel. A leaf with no imports, so the level, the host, the HUD and the tests read the same figures.
//
// Odile Thrane sings her unfinished song to an empty hall that is not empty: the townsfolk the song has taken fill
// it. The fight is a performance. Five verses of sixteen beats; on every other beat there is a mark, and a strike
// (a press of the swing button, judged at the press) made near a mark while standing on the stage wins it. A verse is won with enough
// marks. Each verse turns the crowd another way: they dance, they weep (the marks cannot be seen, only heard), then
// they rush the stage, and a rusher who reaches the player jostles a mark away. A swing shoves the crowd back without
// hurting anyone. Lose three verses and the song starts over; play all five with fewer lost and the player sings its
// last line with her. Every client runs its own hall from the same rules; peers on the stage only draw the crowd.
//
// Every number below is unplaytested balance, for the owner's review.

// The hall, in dungeon metres: the stage across the north end (low z), the way in at the south end.
export const ODILE_HALL = Object.freeze({ x0: 0, x1: 20, z0: 0, z1: 30, h: 7.5 });
export const ODILE_STAGE = Object.freeze({ x0: 2.5, x1: 17.5, z0: 0.4, z1: 7, y: 1.1 });
// The stair up to the stage, at its front middle: its foot on the floor at zFoot, its top at the stage's edge.
export const ODILE_STAIR = Object.freeze({ x0: 8, x1: 12, zTop: 7, zFoot: 9.6, steps: 4 });
export const ODILE_AT = Object.freeze([10, ODILE_STAGE.y, 2.4]);
export const ODILE_ARRIVE = Object.freeze([10, 0, 26.5]);
export const ODILE_ARRIVE_YAW = Math.PI;
export const ODILE_EXIT_AT = Object.freeze([10, 0, 29.6]);
export const ODILE_EXIT = Object.freeze({ w: 2.6, h: 3.2 });

/** Whether feet stand on the stage. */
export const onOdileStage = (/** @type {readonly number[] | null | undefined} */ at) => !!at
  && at[0] >= ODILE_STAGE.x0 && at[0] <= ODILE_STAGE.x1 && at[2] >= ODILE_STAGE.z0 && at[2] <= ODILE_STAGE.z1 && at[1] >= ODILE_STAGE.y - 0.35;

// The song (unplaytested): 96 beats a minute, a count-in, sixteen beats a verse, a mark on every other beat.
export const ODILE_BEAT_MS = 625;
export const ODILE_LEAD_BEATS = 4;
export const ODILE_VERSE_BEATS = 16;
export const ODILE_MARK_EVERY = 2;
export const ODILE_MARKS = ODILE_VERSE_BEATS / ODILE_MARK_EVERY;
export const ODILE_PERFECT_MS = 85;
export const ODILE_GOOD_MS = 170;
/** A strike this far from a mark but outside GOOD spends that mark as a miss, so swinging without pause does not win a verse (unplaytested). */
export const ODILE_SPOIL_MS = 420;
export const ODILE_VERSE_WIN = 5;
export const ODILE_VERSES = 5;
export const ODILE_LOSE_MAX = 3;
export const ODILE_REST_MS = 4000;
export const ODILE_DONE_HOLD_S = 12;

// The crowd (unplaytested): how many, how fast a rusher comes, what a jostle and a shove do.
export const CROWD_N = 12;
export const CROWD_HOME_SPEED = 1.5;
export const CROWD_SWAY_M = 0.45;
export const CROWD_STOP_M = 0.75;
export const CROWD_CONTACT_M = 0.95;
export const JOSTLE_COOL_MS = 1500;
export const JOSTLE_PAUSE_MS = 900;
export const JOSTLE_PUSH = 3;
export const SHOVE_REACH_M = 2.8;
export const SHOVE_CONE = 0.5;
export const SHOVE_SPEED = 8;
export const SHOVE_MS = 550;
export const SHOVE_STUN_MS = 2500;

/** @typedef {{ mood: 'dance'|'weep'|'rush'|'laugh', rush: number, speed: number, hide: boolean }} OdileMood */
/** @type {readonly OdileMood[]} */
export const ODILE_MOODS = Object.freeze([
  Object.freeze({ mood: 'dance', rush: 0, speed: 0, hide: false }),
  Object.freeze({ mood: 'weep', rush: 0, speed: 0, hide: true }),
  Object.freeze({ mood: 'rush', rush: 0.5, speed: 2.2, hide: false }),
  Object.freeze({ mood: 'laugh', rush: 0.75, speed: 2.6, hide: false }),
  Object.freeze({ mood: 'rush', rush: 1, speed: 3.0, hide: false }),
]);

// Odile's song, an original air in D dorian: one melody a verse (sixteen beats, 0 a rest) and the low note under each
// mark, so the beat can be played by ear when the crowd's weeping hides the marks.
export const ODILE_MELODY = Object.freeze([
  Object.freeze([62, 65, 69, 67, 65, 64, 62, 0, 60, 62, 64, 65, 67, 65, 64, 0]),
  Object.freeze([69, 67, 65, 64, 65, 67, 69, 0, 72, 71, 69, 67, 65, 64, 62, 0]),
  Object.freeze([62, 62, 69, 69, 71, 72, 71, 69, 67, 67, 65, 65, 64, 62, 64, 0]),
  Object.freeze([74, 72, 71, 69, 71, 72, 74, 76, 74, 72, 71, 69, 67, 69, 71, 0]),
  Object.freeze([69, 72, 74, 72, 69, 67, 65, 67, 69, 65, 64, 62, 64, 65, 62, 0]),
]);
export const ODILE_BASS = Object.freeze([
  Object.freeze([38, 38, 41, 41, 36, 36, 38, 38]),
  Object.freeze([41, 41, 38, 38, 43, 43, 38, 38]),
  Object.freeze([38, 38, 45, 45, 43, 43, 38, 38]),
  Object.freeze([43, 43, 45, 45, 41, 41, 45, 45]),
  Object.freeze([45, 41, 38, 43, 45, 41, 38, 38]),
]);
const TICK_PITCH = 88;

/** Verse n's tune for the bard synth (trade/tavern/bardSynth.js), timed from the verse's start: the count-in ticks,
 * the melody and the bass under every mark. */
export function odileVerseTune(/** @type {number} */ n) {
  const v = Math.max(0, Math.min(ODILE_VERSES - 1, n | 0));
  /** @type {Array<{ t: number, d: number, p: number }>} */
  const notes = [];
  for (let b = 0; b < ODILE_LEAD_BEATS; b++) notes.push({ t: b * ODILE_BEAT_MS, d: 60, p: TICK_PITCH });
  ODILE_MELODY[v].forEach((p, b) => { if (p) notes.push({ t: (ODILE_LEAD_BEATS + b) * ODILE_BEAT_MS, d: ODILE_BEAT_MS - 60, p }); });
  ODILE_BASS[v].forEach((p, k) => notes.push({ t: odileMarkOffset(k), d: ODILE_BEAT_MS * 1.6, p }));
  notes.sort((a, b) => a.t - b.t);
  return { title: `The Unfinished Song, verse ${v + 1}`, notes };
}

/** Milliseconds from a verse's start to its mark k. */
export const odileMarkOffset = (/** @type {number} */ k) => (ODILE_LEAD_BEATS + k * ODILE_MARK_EVERY) * ODILE_BEAT_MS;
/** Milliseconds from a verse's start to its judging: past the last beat and the last mark's window. */
export const ODILE_VERSE_MS = (ODILE_LEAD_BEATS + ODILE_VERSE_BEATS) * ODILE_BEAT_MS + ODILE_GOOD_MS;

/**
 * @typedef {{ i: number, rec: number, home: number[], at: number[], stunUntil: number, pushUntil: number, push: number[] }} CrowdMember
 * @typedef {{ at: number, got: null|'perfect'|'good'|'miss' }} OdileMark
 * @typedef {{ phase: 'idle'|'verse'|'rest'|'done', verse: number, won: number, lost: number, hits: number, t0: number,
 *   restUntil: number, marks: OdileMark[], crowd: CrowdMember[], jostleUntil: number, judged: { grade: string, at: number } | null,
 *   rounds: number }} OdileState
 * @typedef {{ kind: 'verse'|'miss'|'won'|'lost'|'restart'|'finished'|'jostle', verse?: number, from?: number[] }} OdileEvent
 */

// The crowd's pictures (TEXTURE.182, standing townsfolk) and their heights in metres.
export const CROWD_RECORDS = Object.freeze([4, 7, 8, 10, 12, 15, 19, 20, 26, 27, 37, 45]);
const RECORD_PX = Object.freeze({ 4: 119, 7: 118, 8: 120, 10: 128, 12: 127, 15: 130, 19: 127, 20: 126, 26: 119, 27: 125, 37: 128, 45: 127, 50: 125 });
export const PEOPLE_ARCHIVE = 182;
export const ODILE_RECORD = 50;
/** A picture's height in metres at the classic scale (TEXTURE.182 draws 128 px at about 1.95 m). */
export const personHeight = (/** @type {number} */ rec) => ((/** @type {Record<number, number>} */ (RECORD_PX))[rec] ?? 125) * (1.95 / 128);

/** The crowd's places on the floor, in front of the stair, between the side tables. */
export function crowdHomes() {
  /** @type {number[][]} */
  const out = [];
  for (let k = 0; k < CROWD_N; k++) {
    const col = k % 4, row = Math.floor(k / 4);
    const jx = Math.sin(k * 12.9898) * 0.6, jz = Math.cos(k * 78.233) * 0.6;
    out.push([5.5 + col * 3 + jx, 0, 12 + row * 4 + jz]);
  }
  return out;
}

/** @returns {OdileState} */
export function odileStart() {
  return {
    phase: 'idle', verse: 0, won: 0, lost: 0, hits: 0, t0: 0, restUntil: 0, marks: [], jostleUntil: 0, judged: null, rounds: 0,
    crowd: crowdHomes().map((home, i) => ({ i, rec: CROWD_RECORDS[i % CROWD_RECORDS.length], home, at: [...home], stunUntil: 0, pushUntil: 0, push: [0, 0] })),
  };
}

const beginVerse = (/** @type {OdileState} */ st, /** @type {number} */ t) => {
  st.phase = 'verse'; st.t0 = t; st.hits = 0; st.judged = null;
  st.marks = Array.from({ length: ODILE_MARKS }, (_, k) => ({ at: t + odileMarkOffset(k), got: null }));
};

/** The mood of the verse being sung (or the next one, between verses). */
export const odileMood = (/** @type {OdileState} */ st) => ODILE_MOODS[Math.max(0, Math.min(ODILE_VERSES - 1, st.verse))];

// Who rushes in a verse: the first `rush` share of a fixed order, so every client picks the same people.
const RUSH_ORDER = Object.freeze([3, 8, 1, 10, 5, 0, 11, 6, 2, 9, 4, 7]);
export const isRusher = (/** @type {OdileState} */ st, /** @type {number} */ i) => {
  const m = odileMood(st);
  return st.phase === 'verse' && m.rush > 0 && RUSH_ORDER.indexOf(i % CROWD_N) < Math.ceil(m.rush * CROWD_N);
};

const inStageRect = (/** @type {number} */ x, /** @type {number} */ z) => x >= ODILE_STAGE.x0 && x <= ODILE_STAGE.x1 && z >= ODILE_STAGE.z0 && z <= ODILE_STAGE.z1;
const stairY = (/** @type {number} */ x, /** @type {number} */ z) => (x >= ODILE_STAIR.x0 && x <= ODILE_STAIR.x1 && z > ODILE_STAIR.zTop && z < ODILE_STAIR.zFoot
  ? ODILE_STAGE.y * (ODILE_STAIR.zFoot - z) / (ODILE_STAIR.zFoot - ODILE_STAIR.zTop) : 0);
/** The floor height under a crowd member: the stage, the stair or the hall's floor. */
export const crowdFloorY = (/** @type {number} */ x, /** @type {number} */ z) => (inStageRect(x, z) ? ODILE_STAGE.y : stairY(x, z));

/**
 * One frame of the duel at time t (ms). `me` is this player's feet (null when dead), `others` the peers' feet.
 * Mutates and returns the state with what happened.
 * @param {OdileState} st @param {number} t @param {number} dt seconds
 * @param {{ me: number[] | null, others?: Array<number[]> }} who
 * @returns {OdileEvent[]}
 */
export function odileStep(st, t, dt, { me, others = [] }) {
  /** @type {OdileEvent[]} */
  const events = [];
  const onStage = onOdileStage(me);
  if (st.phase === 'idle' && onStage) { beginVerse(st, t); events.push({ kind: 'verse', verse: st.verse }); }
  else if (st.phase === 'rest' && t >= st.restUntil && onStage) { beginVerse(st, t); events.push({ kind: 'verse', verse: st.verse }); }
  else if (st.phase === 'verse') {
    for (const m of st.marks) if (m.got === null && t > m.at + ODILE_GOOD_MS) { m.got = 'miss'; events.push({ kind: 'miss' }); }
    if (t >= st.t0 + ODILE_VERSE_MS) {
      const won = st.hits >= ODILE_VERSE_WIN;
      if (won) st.won++; else st.lost++;
      events.push({ kind: won ? 'won' : 'lost', verse: st.verse });
      if (st.lost >= ODILE_LOSE_MAX) {
        st.verse = 0; st.won = 0; st.lost = 0; st.rounds++;
        st.phase = 'rest'; st.restUntil = t + ODILE_REST_MS;
        events.push({ kind: 'restart' });
      } else if (st.verse + 1 >= ODILE_VERSES) {
        st.phase = 'done';
        events.push({ kind: 'finished' });
      } else {
        st.verse++;
        st.phase = 'rest'; st.restUntil = t + ODILE_REST_MS;
      }
    }
  }
  const mood = odileMood(st);
  const targets = [...(me ? [me] : []), ...others.filter((p) => Array.isArray(p))];
  // Rushers start once the count-in is over, so the first mark is never lost to a jostle before it could be played.
  const rushing = st.phase === 'verse' && t >= st.t0 + odileMarkOffset(0) - ODILE_BEAT_MS;
  for (const c of st.crowd) {
    let gx, gz, speed;
    if (t < c.stunUntil) {
      if (t < c.pushUntil) { c.at[0] += c.push[0] * dt; c.at[2] += c.push[1] * dt; }
      gx = c.at[0]; gz = c.at[2]; speed = 0;
    } else if (rushing && isRusher(st, c.i) && targets.length) {
      let best = targets[0], bd = Infinity;
      for (const p of targets) { const d = Math.hypot(p[0] - c.at[0], p[2] - c.at[2]); if (d < bd) { bd = d; best = p; } }
      gx = best[0]; gz = best[2]; speed = mood.speed;
      if (me && best === me && bd <= CROWD_CONTACT_M && t >= st.jostleUntil) {
        st.jostleUntil = t + JOSTLE_COOL_MS;
        c.stunUntil = t + JOSTLE_PAUSE_MS; c.pushUntil = 0;
        if (st.hits > 0) st.hits--;
        events.push({ kind: 'jostle', from: [c.at[0], c.at[1], c.at[2]] });
      }
      if (bd <= CROWD_STOP_M) speed = 0;
    } else {
      const sway = st.phase === 'verse' && mood.mood === 'dance' || st.phase === 'verse' && !isRusher(st, c.i) && mood.mood !== 'weep';
      const k = t / 1000;
      gx = c.home[0] + (sway ? Math.sin(k * 2.1 + c.i) * CROWD_SWAY_M : 0);
      gz = c.home[2] + (sway ? Math.cos(k * 1.7 + c.i * 1.3) * CROWD_SWAY_M : 0);
      speed = CROWD_HOME_SPEED;
    }
    const dx = gx - c.at[0], dz = gz - c.at[2], d = Math.hypot(dx, dz);
    if (speed > 0 && d > 1e-3) { const s = Math.min(d, speed * dt); c.at[0] += (dx / d) * s; c.at[2] += (dz / d) * s; }
    c.at[0] = Math.max(ODILE_HALL.x0 + 0.6, Math.min(ODILE_HALL.x1 - 0.6, c.at[0]));
    c.at[2] = Math.max(ODILE_HALL.z0 + 0.8, Math.min(ODILE_HALL.z1 - 0.8, c.at[2]));
    c.at[1] = crowdFloorY(c.at[0], c.at[2]);
  }
  return events;
}

/**
 * A strike at time t: judged against the nearest open mark, only while on the stage in a verse.
 * A strike that is off but near a mark spends it.
 * @returns {'perfect'|'good'|'off'|null} null when nothing is being played
 */
export function odileStrike(/** @type {OdileState} */ st, /** @type {number} */ t, /** @type {boolean} */ onStage) {
  if (st.phase !== 'verse' || !onStage) return null;
  let best = null, bd = Infinity;
  for (const m of st.marks) { if (m.got !== null) continue; const d = Math.abs(t - m.at); if (d < bd) { bd = d; best = m; } }
  const grade = !best || bd > ODILE_GOOD_MS ? 'off' : bd <= ODILE_PERFECT_MS ? 'perfect' : 'good';
  if (best && grade !== 'off') { best.got = grade; st.hits++; } else if (best && bd <= ODILE_SPOIL_MS) best.got = 'miss';
  st.judged = { grade, at: t };
  return grade;
}

/** A swing's cone from `eye` along `fwd`: every crowd member in reach is shoved back and stunned. Returns how many. */
export function odileShove(/** @type {OdileState} */ st, /** @type {readonly number[]} */ eye, /** @type {readonly number[]} */ fwd, /** @type {number} */ t) {
  const fl = Math.hypot(fwd[0], fwd[2]) || 1, fx = fwd[0] / fl, fz = fwd[2] / fl;
  let n = 0;
  for (const c of st.crowd) {
    const dx = c.at[0] - eye[0], dz = c.at[2] - eye[2], d = Math.hypot(dx, dz);
    if (d > SHOVE_REACH_M) continue;
    if (d > 0.6 && (dx * fx + dz * fz) / d < SHOVE_CONE) continue;
    const ux = d > 1e-3 ? dx / d : fx, uz = d > 1e-3 ? dz / d : fz;
    c.push = [ux * SHOVE_SPEED, uz * SHOVE_SPEED];
    c.pushUntil = t + SHOVE_MS;
    c.stunUntil = t + SHOVE_STUN_MS;
    n++;
  }
  return n;
}

// The words of the duel, English with their keys (tools/l10nExtract.mjs reads the `legend.odile.` prefix).
export const ODILE_TEXT = Object.freeze({
  enter: Object.freeze(['The hall is full of people who shouldn\'t be here. On the stage, Odile Thrane sings to none of them.', 'legend.odile.enter']),
  begin: Object.freeze(['Climb onto the stage to play along with her. Press your attack button each time a mark reaches the line.', 'legend.odile.begin']),
  verse1: Object.freeze(['"A staff fell laughing from a sorcerer\'s hand, and the road ran west to meet it." The crowd begins to dance, slow and wrong.', 'legend.odile.verse1']),
  verse2: Object.freeze(['"I picked it up, and it sang to me, and I\'ve sung it ever since." The crowd weeps, and the marks are lost under it. Play by ear.', 'legend.odile.verse2']),
  verse3: Object.freeze(['"Every town I sang it in gave up a little of itself." Half the crowd rushes the stage. Swing your weapon at them to push them back.', 'legend.odile.verse3']),
  verse4: Object.freeze(['"They laugh, they can\'t sleep, they forget the names of the people beside them." The crowd laughs and surges forward.', 'legend.odile.verse4']),
  verse5: Object.freeze(['"And the last verse, the one I never found..." The whole hall rushes the stage.', 'legend.odile.verse5']),
  won: Object.freeze(['The verse is yours. Odile turns toward you for the first time.', 'legend.odile.won']),
  lost: Object.freeze(['The verse slips away from you. The crowd sings it louder.', 'legend.odile.lost']),
  restart: Object.freeze(['The song falls apart, and Odile starts again from the top as if you were never there.', 'legend.odile.restart']),
  jostle: Object.freeze(['The crowd shoves into you and knocks you off the beat.', 'legend.odile.jostle']),
  finished: Object.freeze(['You sing the last line with her: "...and it rode the red star up." The hall is still.', 'legend.odile.finished']),
  wayOut: Object.freeze(['The doors to the street', 'legend.odile.wayOut']),
});
export const ODILE_VERSE_TEXT = Object.freeze([ODILE_TEXT.verse1, ODILE_TEXT.verse2, ODILE_TEXT.verse3, ODILE_TEXT.verse4, ODILE_TEXT.verse5]);

// The night inside: warm lamplight, a little smoke.
export const ODILE_AMBIENT = Object.freeze([0.32, 0.26, 0.22]);
export const ODILE_FOG = Object.freeze({ mode: 'exp', density: 0.02, color: Object.freeze([0.08, 0.06, 0.05]) });
