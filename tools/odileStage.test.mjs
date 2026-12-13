// Tests for Odile's stage (src/systems/legend/odileStageLaw.js), Legend chapter 2: the marks, judging a strike, the
// verses won, lost and restarted, the crowd's jostle and the shove, the song and the stage's bounds.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ODILE_STAGE, ODILE_AT, ODILE_ARRIVE, ODILE_BEAT_MS, ODILE_LEAD_BEATS, ODILE_MARKS, ODILE_PERFECT_MS, ODILE_GOOD_MS,
  ODILE_SPOIL_MS, ODILE_VERSE_WIN, ODILE_VERSES, ODILE_LOSE_MAX, ODILE_REST_MS, ODILE_VERSE_MS, ODILE_MOODS, ODILE_TEXT,
  ODILE_VERSE_TEXT, CROWD_N, CROWD_CONTACT_M, JOSTLE_COOL_MS, SHOVE_REACH_M, SHOVE_STUN_MS,
  onOdileStage, odileStart, odileStep, odileStrike, odileShove, odileMarkOffset, odileVerseTune, odileMood, isRusher,
  crowdHomes, crowdFloorY,
} from '../src/systems/legend/odileStageLaw.js';

const ON = [10, ODILE_STAGE.y, 5];
const OFF = [10, 0, 20];

/** A state in its first verse, started at t = 1000. */
function playing() {
  const st = odileStart();
  const ev = odileStep(st, 1000, 0.016, { me: ON });
  assert.deepEqual(ev.map((e) => e.kind), ['verse']);
  return st;
}

/** Strike `n` marks of the verse on time, then run the verse to its judging. */
function playVerse(/** @type {any} */ st, /** @type {number} */ n) {
  const t0 = st.t0;
  for (let k = 0; k < n; k++) assert.equal(odileStrike(st, st.marks[k].at, true), 'perfect');
  return odileStep(st, t0 + ODILE_VERSE_MS + 1, 0.016, { me: ON });
}

/** Wait out the rest between verses and start the next one. */
function nextVerse(/** @type {any} */ st) {
  const ev = odileStep(st, st.restUntil + 1, 0.016, { me: ON });
  assert.equal(ev[0]?.kind, 'verse');
}

test('the stage: its rect at stage height counts, the hall floor does not', () => {
  assert.ok(onOdileStage(ON));
  assert.ok(!onOdileStage(OFF));
  assert.ok(!onOdileStage(ODILE_ARRIVE));
  assert.ok(!onOdileStage(null));
  assert.equal(crowdFloorY(10, 4), ODILE_STAGE.y);
  assert.equal(crowdFloorY(1, 20), 0);
  assert.ok(ODILE_AT[2] < ODILE_STAGE.z1 && ODILE_AT[2] > ODILE_STAGE.z0, 'Odile stands on her stage');
});

test('the song waits for the player on the stage, then lays out eight marks after the count-in', () => {
  const st = odileStart();
  assert.deepEqual(odileStep(st, 0, 0.016, { me: OFF }), []);
  assert.equal(st.phase, 'idle');
  odileStep(st, 1000, 0.016, { me: ON });
  assert.equal(st.phase, 'verse');
  assert.equal(st.marks.length, ODILE_MARKS);
  assert.equal(st.marks[0].at, 1000 + ODILE_LEAD_BEATS * ODILE_BEAT_MS);
  assert.equal(st.marks[1].at - st.marks[0].at, 2 * ODILE_BEAT_MS);
  assert.equal(odileMarkOffset(0), ODILE_LEAD_BEATS * ODILE_BEAT_MS);
});

test('a strike is judged against the nearest open mark', () => {
  const st = playing();
  const m = st.marks[0].at;
  assert.equal(odileStrike(st, m + ODILE_PERFECT_MS - 1, true), 'perfect');
  assert.equal(st.hits, 1);
  assert.equal(st.marks[0].got, 'perfect');
  assert.equal(odileStrike(st, st.marks[1].at - ODILE_GOOD_MS + 1, true), 'good');
  assert.equal(st.hits, 2);
  assert.equal(odileStrike(st, st.marks[2].at + ODILE_GOOD_MS + 1, true), 'off');
  assert.equal(st.marks[2].got, 'miss', 'an off strike near a mark spends it');
  const between = (st.marks[3].at + st.marks[4].at) / 2;
  assert.ok(between - st.marks[3].at > ODILE_SPOIL_MS);
  assert.equal(odileStrike(st, between, true), 'off');
  assert.equal(st.marks[3].got, null, 'a swing between the marks spends nothing: it is free for shoving');
  assert.equal(st.marks[4].got, null);
  assert.equal(st.hits, 2);
});

test('no strike counts off the stage or outside a verse', () => {
  const st = playing();
  assert.equal(odileStrike(st, st.marks[0].at, false), null);
  assert.equal(st.hits, 0);
  assert.equal(odileStrike(odileStart(), 5000, true), null);
});

test('a mark that passes unstruck is a miss', () => {
  const st = playing();
  const ev = odileStep(st, st.marks[0].at + ODILE_GOOD_MS + 1, 0.016, { me: ON });
  assert.deepEqual(ev.map((e) => e.kind), ['miss']);
  assert.equal(st.marks[0].got, 'miss');
});

test('five marks win a verse, four lose it', () => {
  const won = playing();
  assert.deepEqual(playVerse(won, ODILE_VERSE_WIN).map((e) => e.kind).filter((k) => k !== 'miss'), ['won']);
  assert.equal(won.won, 1);
  assert.equal(won.phase, 'rest');
  assert.equal(won.restUntil, won.t0 + ODILE_VERSE_MS + 1 + ODILE_REST_MS);
  const lost = playing();
  assert.deepEqual(playVerse(lost, ODILE_VERSE_WIN - 1).map((e) => e.kind).filter((k) => k !== 'miss'), ['lost']);
  assert.equal(lost.lost, 1);
});

test('the next verse waits for the player to stand on the stage', () => {
  const st = playing();
  playVerse(st, ODILE_VERSE_WIN);
  assert.deepEqual(odileStep(st, st.restUntil + 1, 0.016, { me: OFF }).filter((e) => e.kind === 'verse'), []);
  nextVerse(st);
  assert.equal(st.verse, 1);
});

test('three lost verses start the song over', () => {
  const st = playing();
  let ev = [];
  for (let v = 0; v < ODILE_LOSE_MAX; v++) {
    ev = playVerse(st, 0);
    if (v < ODILE_LOSE_MAX - 1) nextVerse(st);
  }
  assert.ok(ev.some((e) => e.kind === 'restart'));
  assert.equal(st.verse, 0);
  assert.equal(st.won, 0);
  assert.equal(st.lost, 0);
  assert.equal(st.rounds, 1);
});

test('five verses with fewer than three lost finish the song', () => {
  const st = playing();
  let ev = [];
  for (let v = 0; v < ODILE_VERSES; v++) {
    ev = playVerse(st, v < ODILE_LOSE_MAX - 1 ? 0 : ODILE_MARKS);
    if (v < ODILE_VERSES - 1) nextVerse(st);
  }
  assert.ok(ev.some((e) => e.kind === 'finished'));
  assert.equal(st.phase, 'done');
  assert.equal(st.lost, ODILE_LOSE_MAX - 1);
  assert.deepEqual(odileStep(st, st.t0 + 60000, 0.016, { me: ON }).filter((e) => e.kind !== 'jostle'), []);
});

test('the moods: dancing and weeping send nobody, then the rushers grow to the whole crowd', () => {
  assert.equal(ODILE_MOODS.length, ODILE_VERSES);
  assert.ok(ODILE_MOODS[1].hide, 'the weeping verse hides the marks');
  const st = playing();
  const count = () => Array.from({ length: CROWD_N }, (_, i) => isRusher(st, i)).filter(Boolean).length;
  const seen = [];
  for (let v = 0; v < ODILE_VERSES; v++) { st.verse = v; seen.push(count()); }
  assert.deepEqual(seen, [0, 0, 6, 9, 12]);
  assert.equal(odileMood(st).mood, 'rush');
  assert.equal(crowdHomes().length, CROWD_N);
});

test('a rusher who reaches the player jostles once per cooldown and takes a hit off the verse', () => {
  const st = playing();
  st.verse = 4;
  st.hits = 2;
  const c = st.crowd.find((m) => isRusher(st, m.i));
  assert.ok(c);
  c.at = [ON[0], ON[1], ON[2] + CROWD_CONTACT_M - 0.1];
  const t = st.t0 + odileMarkOffset(0);
  const ev = odileStep(st, t, 0.016, { me: ON });
  const j = ev.filter((e) => e.kind === 'jostle');
  assert.equal(j.length, 1);
  assert.equal(st.hits, 1);
  const again = odileStep(st, t + JOSTLE_COOL_MS - 10, 0.016, { me: ON }).filter((e) => e.kind === 'jostle');
  assert.equal(again.length, 0, 'the cooldown holds');
});

test('a swing shoves and stuns whoever is in its cone and reach, and nobody behind', () => {
  const st = playing();
  const eye = [10, 2.7, 10];
  st.crowd.forEach((c, i) => { c.at = [50 + i, 0, 50]; });
  st.crowd[0].at = [10, 0, 11.5];
  st.crowd[1].at = [10, 0, 10 + SHOVE_REACH_M + 0.3];
  st.crowd[2].at = [10, 0, 8.5];
  const n = odileShove(st, eye, [0, 0, 1], 5000);
  assert.equal(n, 1);
  assert.equal(st.crowd[0].stunUntil, 5000 + SHOVE_STUN_MS);
  assert.equal(st.crowd[1].stunUntil, 0);
  assert.equal(st.crowd[2].stunUntil, 0);
  const z0 = st.crowd[0].at[2];
  odileStep(st, 5100, 0.1, { me: ON });
  assert.ok(st.crowd[0].at[2] > z0, 'the shove carries them back');
});

test('the tune: a count-in, a melody and a low note on each mark', () => {
  for (let v = 0; v < ODILE_VERSES; v++) {
    const tune = odileVerseTune(v);
    assert.ok(tune.notes.length > ODILE_MARKS);
    for (let k = 0; k < ODILE_MARKS; k++) assert.ok(tune.notes.some((n) => n.t === odileMarkOffset(k)), `verse ${v} mark ${k} has a note`);
    for (const n of tune.notes) assert.ok(n.t >= 0 && n.d > 0 && Number.isFinite(n.p));
  }
});

test('every line has its key', () => {
  for (const [en, key] of Object.values(ODILE_TEXT)) { assert.ok(en.length > 10); assert.match(key, /^legend\.odile\./); }
  assert.equal(ODILE_VERSE_TEXT.length, ODILE_VERSES);
});

// Playtest 2026-12-13: nothing the player pressed registered. The beat was judged on a swing's hit frame, which lands a
// few tenths of a second after the press (and never, with the weapon sheathed or the classic drag not made). The host
// now judges the press of the swing button, and the hit frame only shoves.
test('the host judges a beat on the press of the swing button, and a hit frame only shoves', async () => {
  const { createOdileStageHost } = await import('../src/systems/legend/odileStageHost.js');
  const { ODILE_IDS } = await import('../src/world/odileStage/odileStageLocation.js');
  const where = { legendStage: { stage: 'odile', key: 'solo' }, dungeon: { recordElement: { header: { locationId: ODILE_IDS.id } } } };
  let clock = 1000;
  const onStage = [10, ODILE_STAGE.y, 4];
  const plates = [];
  const plate = { set: (st, now, o) => plates.push({ phase: st?.phase, ...o }), hide() {} };
  const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
  const host = createOdileStageHost({
    renderer: null, say: () => {}, enter: () => {}, leave: () => {}, loc: () => where, feet: () => onStage, now: () => clock,
    synth: { play: () => false, stop() {} }, plate: () => plate, dress: () => null, keyName: () => 'RIGHT CLICK',
  });
  quiet(() => host.stand({ addTeardown() {}, exitDoors: [] }, where));
  host.frame(where, [10, 0, 20]);
  assert.equal(host.state().phase, 'idle');
  assert.deepEqual(plates.at(-1), { phase: 'idle', key: 'RIGHT CLICK', onStage: false }, 'the plate shows before the first verse, naming the button');
  host.frame(where, onStage);
  assert.equal(host.state().phase, 'verse');
  const mark0 = host.state().marks[0].at;
  // A press right on the first mark wins it; the swing it starts lands 400 ms later and judges nothing.
  clock = mark0; host.press();
  assert.equal(host.state().judged.grade, 'perfect');
  assert.equal(host.state().hits, 1);
  clock = mark0 + 400; host.swing([10, ODILE_STAGE.y + 1.6, 4], [0, 0, 1]);
  assert.equal(host.state().hits, 1);
  assert.equal(host.state().marks[1].got, null, 'the late hit frame spent nothing');
  // The same press reaching the host twice counts once.
  const mark1 = host.state().marks[1].at;
  clock = mark1 - 30; host.press();
  clock = mark1 - 10; host.press();
  assert.equal(host.state().hits, 2);
  assert.equal(host.state().marks[2].got, null);
});
