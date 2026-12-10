// The Legend fights' staging (chapters 1 to 3): the shared show, Odile's band and beat ring, the orrery's bar and songs,
// James's last stand and the arenas' lamp hook. Pure checks: no DOM, renderer or audio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { legendBarModel, createLegendShow, SHOW_OPEN_MS } from '../src/systems/legend/legendShow.js';
import { bandHits } from '../src/audio/legendBand.js';
import { beatRing, odileBarView, stageMood, beatPulse } from '../src/systems/legend/odileShow.js';
import { odileStart, odileStep, ODILE_BEAT_MS, ODILE_LEAD_BEATS, ODILE_VERSE_BEATS, ODILE_MARK_EVERY, ODILE_MARKS, ODILE_STAGE } from '../src/systems/legend/odileStageLaw.js';
import { orreryBarView, orrerySong } from '../src/systems/legend/orreryShow.js';
import { jamesStandWaves, jamesFling, JAMES_STAND_S } from '../src/systems/legend/jamesChaseLaw.js';
import { createLegendStages } from '../src/systems/legend/legendStages.js';
import { inZone } from '../src/systems/sifrit/sifritScript.js';
import { legendScoreSongs, LEGEND_SONGS } from '../src/audio/legendScore.js';

const SONG = { beatMs: ODILE_BEAT_MS, lead: ODILE_LEAD_BEATS, beats: ODILE_VERSE_BEATS, markEvery: ODILE_MARK_EVERY };
const ON_STAGE = [10, ODILE_STAGE.y, 4];

test('the boss bar has two phase ticks and counts the phases passed', () => {
  const m = legendBarModel({ name: 'X', title: 'Y', theme: 'sea', ring: '#fff', chapter: 2, frac: 0.5, now: 0 });
  assert.deepEqual(m.marks, [2 / 3, 1 / 3]);
  assert.equal(m.phase, 2);
  assert.equal(m.fightersLine.includes('II'), true);
});

test('the opening starts on the first frame drawn, not when the level stands', () => {
  const calls = [];
  const show = createLegendShow({ chapter: 1, name: 'James', epithet: 'E', theme: 'sea', ring: '#fff', bar: (m) => calls.push(['bar', m]), card: () => {}, score: () => {}, letterbox: () => ({ set() {}, dispose() {} }), sound: () => {}, flash: () => {} });
  show.open(0);
  assert.equal(show.opening(99999), true, 'still waiting for its first frame');
  show.frame(100000, { frac: 1 });
  assert.equal(show.opening(100000 + SHOW_OPEN_MS - 1), true);
  assert.equal(show.opening(100000 + SHOW_OPEN_MS), false);
  assert.equal(calls.filter(([, m]) => m).length, 0, 'no bar during the opening');
  show.frame(100000 + SHOW_OPEN_MS, { frac: 1 });
  assert.ok(calls.some(([, m]) => m), 'the bar after it');
});

test('the band lands a kick on every mark, and the weeping verse is only a heartbeat', () => {
  const dance = bandHits('dance', SONG);
  for (let k = 0; k < ODILE_MARKS; k++) {
    const at = (ODILE_LEAD_BEATS + k * ODILE_MARK_EVERY) * ODILE_BEAT_MS;
    assert.ok(dance.some((h) => h.kind === 'kick' && h.at === at), `kick on mark ${k}`);
  }
  const weep = bandHits('weep', SONG);
  assert.deepEqual([...new Set(weep.map((h) => h.kind))].sort(), ['clap', 'heart']);
  assert.ok(bandHits('final', SONG).filter((h) => h.kind === 'crash').length >= 2);
  for (const hits of [dance, weep]) for (let i = 1; i < hits.length; i++) assert.ok(hits[i].at >= hits[i - 1].at);
});

test('the beat ring lands on the next mark on the song clock and hides in the weeping verse', () => {
  const st = odileStart();
  odileStep(st, 1000, 0.016, { me: ON_STAGE });
  assert.equal(st.phase, 'verse');
  const t = st.marks[2].at - 300, tn = 50;
  const b = beatRing(st, t, tn);
  assert.ok(b);
  assert.ok(Math.abs(b.land - (tn + 0.3)) < 1e-9);
  assert.ok(Math.abs(b.land - b.start - (ODILE_MARK_EVERY * ODILE_BEAT_MS) / 1000) < 1e-9);
  assert.ok(beatPulse(st, st.marks[0].at) > 0.99);
  st.verse = 1;
  assert.equal(beatRing(st, t, tn), null, 'no ring while the crowd weeps');
  st.verse = 4;
  assert.equal(stageMood(st), 'final');
});

test("Odile's bar drains verse by verse", () => {
  const st = odileStart();
  assert.equal(odileBarView(st, 0).frac, 1);
  st.verse = 2; st.phase = 'rest';
  assert.ok(Math.abs(odileBarView(st, 0).frac - 0.6) < 1e-9);
  st.phase = 'done';
  assert.equal(odileBarView(st, 0).fallen, true);
});

test("the orrery's bar counts rings, its window and the watch; its songs step up", () => {
  const st = { phase: 'turning', broken: [true, false, false], watch: 0, struckAt: [[-Infinity, -Infinity], [10, -Infinity], [-Infinity, -Infinity]] };
  const v = orreryBarView(st, 11);
  assert.ok(Math.abs(v.frac - 2 / 3) < 1e-9);
  assert.ok(v.callout.t > 0 && v.callout.t < 1, 'the twin window counts down');
  assert.equal(orreryBarView({ ...st, watch: 0.5 }, 11).callout.t, 0.5);
  assert.deepEqual([3, 2, 1].map((n) => orrerySong(n, false)), ['orrery3', 'orrery2', 'orrery1']);
  assert.equal(orrerySong(0, true), 'orreryEnd');
  for (const key of ['orrery3', 'orrery2', 'orrery1', 'orreryEnd', 'odile', 'james1']) assert.ok(LEGEND_SONGS[key]);
  assert.equal(legendScoreSongs().length, Object.keys(LEGEND_SONGS).length);
});

test("James's last stand leaves a safe gap in every wave, and a fling is a line toward its mark", () => {
  const at = [50, 50], waves = jamesStandWaves(at, 0);
  assert.ok(waves.length >= 8);
  assert.ok(Math.max(...waves.map((z) => z.land)) < JAMES_STAND_S);
  const times = [...new Set(waves.map((z) => z.land))];
  for (const land of times) {
    const wave = waves.filter((z) => z.land === land);
    let safe = 0;
    for (let a = 0; a < 64; a++) for (const r of [1, 3, 5, 7, 9, 11]) {
      const x = at[0] + Math.cos((a / 64) * Math.PI * 2) * r, z = at[1] + Math.sin((a / 64) * Math.PI * 2) * r;
      if (!wave.some((w) => inZone(/** @type {any} */ (w), x, z))) safe++;
    }
    assert.ok(safe > 0, `wave landing at ${land} leaves somewhere to stand`);
  }
  const f = jamesFling([0, 0, 0], [0, 0, 10]);
  assert.equal(f.shape, 'line');
  assert.ok(inZone(/** @type {any} */ (f), 0, 5));
});

test('an arena lamp colours the point lights; without one the world keeps its own', () => {
  const lit = { data: new Float32Array(8), colors: new Float32Array([1, 0.5, 0.2, 0.8, 0.8, 0.8]) };
  const host = (lamp) => ({ name: 'a', isHere: () => true, hit: () => null, arriveYaw: 0, look: { ambient: [0, 0, 0], fog: null, night: false, sky: false, gazing: false, lamp }, ask: () => true, stand() {}, frame() {}, state: () => null });
  assert.equal(createLegendStages([host(null)]).lamps({}, lit), null);
  const out = createLegendStages([host([0.5, 1, 2])]).lamps({}, lit);
  assert.deepEqual([...out].map((v) => Math.round(v * 100) / 100), [0.5, 0.5, 0.4, 0.4, 0.8, 1.6]);
});
