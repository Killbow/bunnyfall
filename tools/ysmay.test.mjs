// Tests for the Veil (src/systems/legend/ysmayLaw.js), Legend chapter 8, its host, and the Dusk Token door
// (`legend weave`, src/systems/legend/legendActions.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  YSMAY_CENTRE, ARENA_R, RING_R, YSMAY_ARRIVE, YSMAY_EXIT_AT, ANCHORS, ANCHOR_HITS, THREADS, COVERS, PATTERN_SEQ, ORBS_MAX, ORB_GRACE,
  LANES, VERDICT, FLOOD, MENDER_EVERY, MEND_S, MENDER_HITS, REMEMBER_S, YSMAY_TEXT,
  newVeil, veilStep, swing, skipTo, cutCount, tier, exposed, onLane, behindCover, onFloor, reaches,
} from '../src/systems/legend/ysmayLaw.js';

const C = YSMAY_CENTRE;
const fixed = (v) => () => v;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const run = (f, secs, me, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...veilStep(f, dt, typeof me === 'function' ? me(f) : me, rand)); return ev; };
/** Feet beside anchor k, on the side toward the centre. */
const beside = (k) => { const a = ANCHORS[k], d = flat(a, C); return [a[0] + ((C[0] - a[0]) / d) * 1.4, 0, a[2] + ((C[2] - a[2]) / d) * 1.4]; };
const strike = (f, k) => { const me = beside(k), eye = [me[0], 1.6, me[2]], a = ANCHORS[k]; return swing(f, eye, [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]]); };
/** Steps the fight to the next pattern of this name. */
const toPattern = (f, name, me = null) => { for (let i = 0; i < 4000 && !(f.pattern.name === name); i++) veilStep(f, 0.05, me, fixed(0.5)); assert.equal(f.pattern.name, name); };

test('the veil: arrival and way out on the floor, anchors round it and none on the way in, cover between ring and rim', () => {
  assert.ok(onFloor(YSMAY_ARRIVE));
  assert.ok(flat(YSMAY_EXIT_AT, C) > ARENA_R, 'the way out is at the rim');
  assert.equal(ANCHORS.length, THREADS);
  for (const a of ANCHORS) {
    assert.ok(onFloor(a) && flat(a, C) > RING_R + 4);
    assert.ok(!(Math.abs(a[0] - C[0]) < 2 && a[2] > C[2]), 'no anchor on the south axis, where the players come in');
  }
  for (const c of COVERS) assert.ok(onFloor(c) && flat(c, C) > RING_R + 2);
  assert.ok(PATTERN_SEQ.includes('verdict') && PATTERN_SEQ.includes('flood'));
});

test('only the bright thread cuts; the others are warded; ANCHOR_HITS blows cut it and the next burns bright', () => {
  const f = newVeil();
  const k = exposed(f);
  assert.equal(k, 0);
  const other = (k + 2) % THREADS;
  const w = strike(f, other);
  assert.equal(w[0]?.kind, 'warded');
  assert.equal(f.hits[other], 0);
  for (let i = 0; i < ANCHOR_HITS - 1; i++) assert.equal(strike(f, k)[0].kind, 'anchorHit');
  const ev = strike(f, k);
  assert.ok(ev.some((e) => e.kind === 'cut' && e.n === 1));
  assert.equal(cutCount(f), 1);
  assert.equal(exposed(f), 1);
  // A swing at nothing does nothing.
  assert.deepEqual(swing(f, [C[0], 1.6, C[2] + 13], [0, 0, 1]), []);
});

test('the barrier fights harder as threads are cut', () => {
  const f = newVeil();
  assert.equal(tier(f), 0);
  skipTo(f, 'cut'); skipTo(f, 'cut');
  assert.equal(tier(f), 1);
  skipTo(f, 'cut'); skipTo(f, 'cut');
  assert.equal(tier(f), 2);
});

test('the spiral throws orbs out of her ring; an orb hurts once, then grace', () => {
  const f = newVeil();
  toPattern(f, 'spiral');
  run(f, 2, null);
  assert.ok(f.orbs.length > 6 && f.orbs.length <= ORBS_MAX);
  for (const o of f.orbs) assert.ok(flat(o.p, C) >= RING_R - 0.01);
  const o = f.orbs[0], me = [o.p[0] + o.v[0] * 0.05, 0, o.p[2] + o.v[2] * 0.05];
  const ev = veilStep(f, 0.05, me, fixed(0.5));
  const hits = ev.filter((e) => e.kind === 'orbHit');
  assert.equal(hits.length, 1, 'one hurt, however many orbs overlap');
  assert.ok(f.graceTo - f.t <= ORB_GRACE + 1e-9);
});

test('lanes are shown before they land, and land only on feet inside them', () => {
  const f = newVeil();
  let shown = null;
  for (let i = 0; i < 4000 && !shown; i++) shown = veilStep(f, 0.05, null, fixed(0.5)).find((e) => e.kind === 'lanes');
  assert.ok(shown && shown.lanes.length >= LANES.offsets.length);
  const first = shown.lanes[0];
  assert.ok(first.land - f.t >= LANES.show - 0.06, 'the warning comes first');
  const on = [first.at[0], 0, first.at[2]];
  // A point well off every lane of the first set: halfway between two of them along the perpendicular.
  const ux = Math.cos(first.yaw), uz = -Math.sin(first.yaw), off = [C[0] + ux * 3, 0, C[2] + uz * 3];
  assert.ok(onLane(first, on) && !shown.lanes.filter((l) => l.land === first.land).some((l) => onLane(l, off)));
  const evOn = run(f, LANES.show + 0.1, on).filter((e) => e.kind === 'lane' && e.inside);
  assert.ok(evOn.length >= 1);
});

test('the verdict: gold is safe, violet is a lie, open ground is struck', () => {
  const f = newVeil();
  toPattern(f, 'verdict');
  const gold = f.pattern.marks.find((m) => m.gold), violet = f.pattern.marks.find((m) => !m.gold);
  assert.ok(gold && violet);
  assert.equal(f.pattern.marks.filter((m) => m.gold).length, VERDICT.gold);
  for (const m of f.pattern.marks) assert.ok(onFloor(m.at));
  for (const m of f.pattern.marks) for (const q of f.pattern.marks) if (m !== q) assert.ok(flat(m.at, q.at) > VERDICT.r * 2, 'no two marks overlap');
  const judge = (me) => { const g = JSON.parse(JSON.stringify(f)); return run(g, VERDICT.show + 0.2, me).find((e) => e.kind === 'judged'); };
  assert.equal(judge(gold.at).inside, false);
  const v = judge(violet.at);
  assert.ok(v.inside && v.why === 'violet');
  assert.equal(judge(null).inside, false, 'no feet, no hurt');
});

test('the flood: stones rise first, and only the far side of one is safe', () => {
  const f = newVeil();
  let ev = [];
  for (let i = 0; i < 4000 && !ev.some((e) => e.kind === 'raise'); i++) ev = veilStep(f, 0.05, null, fixed(0.5));
  assert.equal(f.raised, 1);
  const c = COVERS[0], u = [(c[0] - C[0]) / flat(c, C), (c[2] - C[2]) / flat(c, C)];
  const behind = [c[0] + u[0] * 1.2, 0, c[2] + u[1] * 1.2], before = [c[0] - u[0] * 1.2, 0, c[2] - u[1] * 1.2];
  assert.ok(behindCover(c, behind) && !behindCover(c, before));
  const judge = (me) => { const g = JSON.parse(JSON.stringify(f)); return run(g, FLOOD.rise + FLOOD.show + 0.2, me).find((e) => e.kind === 'flooded'); };
  assert.equal(judge(behind).inside, false);
  assert.equal(judge(before).inside, true);
  ev = run(f, FLOOD.rise + FLOOD.show + FLOOD.hold + 0.3, behind);
  assert.ok(ev.some((e) => e.kind === 'lower'));
  assert.equal(f.raised, 0);
});

test('a mender walks to a cut thread and mends it unless struck down', () => {
  const f = newVeil();
  skipTo(f, 'cut');
  skipTo(f, 'mender');
  let ev = veilStep(f, 0.05, null, fixed(0.5));
  const m = ev.find((e) => e.kind === 'mender');
  assert.ok(m && m.k === 0);
  const g = JSON.parse(JSON.stringify(f));
  ev = run(g, 30, null);
  assert.ok(ev.some((e) => e.kind === 'mending') && ev.some((e) => e.kind === 'mended'));
  assert.equal(g.cut[0], false, 'the thread is whole again');
  // The same mender, struck down on its way.
  const mm = f.menders[0], eye = [mm.p[0], 1.6, mm.p[2] + 1.2];
  for (let i = 0; i < MENDER_HITS; i++) swing(f, eye, [0, -0.6, -1]);
  assert.equal(f.menders.length, 0);
  run(f, MEND_S + 4, null);
  assert.equal(f.cut[0], true);
  assert.ok(f.menderAt > f.t - MENDER_EVERY);
});

test('all six cut: she remembers, the barrier stops, and the fight ends after her lines', () => {
  const f = newVeil();
  run(f, 4, null);
  const ev = skipTo(f, 'all');
  assert.ok(ev.some((e) => e.kind === 'remember'));
  assert.equal(f.phase, 'remember');
  assert.equal(f.orbs.length, 0);
  assert.deepEqual(swing(f, [C[0], 1.6, C[2] + 3], [0, 0, -1]), [], 'nothing to strike');
  const end = run(f, REMEMBER_S + 0.2, [C[0], 0, C[2] + 4]);
  assert.ok(end.some((e) => e.kind === 'done'));
  assert.ok(!end.some((e) => e.kind === 'orbHit' || e.kind === 'judged'));
});

test('the probe can start any pattern by name', () => {
  for (const name of new Set(PATTERN_SEQ)) {
    const f = newVeil();
    skipTo(f, name);
    veilStep(f, 0.05, null, fixed(0.5));
    assert.equal(f.pattern.name, name);
  }
});

test('a swing reaches only in front and within reach', () => {
  assert.ok(reaches([0, 1.6, 0], [0, 0, 1], [0, 1.4, 2]) < Infinity);
  assert.equal(reaches([0, 1.6, 0], [0, 0, 1], [0, 1.4, -2]), Infinity);
  assert.equal(reaches([0, 1.6, 0], [0, 0, 1], [0, 1.4, 9]), Infinity);
});

test('every text has an English line and a key under legend.ysmay', () => {
  for (const [en, key] of Object.values(YSMAY_TEXT)) { assert.ok(en.length > 2); assert.ok(key.startsWith('legend.ysmay.')); }
});

const hostDeps = async (extra = {}) => {
  const { createYsmayHost } = await import('../src/systems/legend/ysmayHost.js');
  const { createYsmayDressing } = await import('../src/systems/legend/ysmayShow.js');
  const { YSMAY_IDS } = await import('../src/systems/legend/ysmayLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  const where = legendStageLocation(YSMAY_IDS, { key: 't', px: 1, py: 1 });
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const out = { said: [], notes: [], moved: [], hurts: [], left: 0, ms: 1000, where };
  out.host = createYsmayHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => out.moved.push([b, p]) },
    say: (x) => out.said.push(x), enter() {}, leave: () => { out.left++; }, loc: () => where, hurt: (k) => out.hurts.push(k), now: () => out.ms,
    note: (a) => out.notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createYsmayDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }), ...extra,
  });
  return out;
};

test('the host stands the veil, plays the barrier, cuts threads, and lets the players go after she remembers', async () => {
  const o = await hostDeps();
  const { host, where } = o;
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + ORBS_MAX + 1 + THREADS + COVERS.length + 1, 'the floor, its dressing and the movers');
  assert.equal(ctx.exitDoors.length, 1);
  assert.equal(host.state().figures.length, 2);
  const tick = (secs, at) => { for (let t = 0; t < secs; t += 0.05) { o.ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  tick(20, [C[0], 0, C[2] + 3]);
  assert.ok(o.hurts.length > 0, 'standing still near her ring gets struck');
  // A real blow on the bright anchor.
  const me = beside(0), eye = [me[0], 1.6, me[2]], a = ANCHORS[0];
  for (let i = 0; i < ANCHOR_HITS; i++) host.swing(eye, [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]]);
  assert.equal(host.state().v.cut.filter(Boolean).length, 1);
  assert.ok(o.said.some((x) => /thread parts/.test(x)));
  host.ask({ part: 'all' });
  assert.deepEqual(o.notes, ['ysmay-door']);
  tick(REMEMBER_S + 0.5, YSMAY_ARRIVE);
  assert.equal(o.left, 1);
  assert.ok(o.said.some((x) => /Ysmay Arden/.test(x)) && o.said.some((x) => /not as a wall/.test(x)));
  assert.ok(o.moved.some(([b, p]) => b.archive === 485 && p[0][1] > 0), 'Ysmay stood in her ring');
});

test('legend weave takes ten Dusk Tokens when the player has them, and chooses short when not', async () => {
  const { setLegendPurse } = await import('../src/systems/legend/legendBus.js');
  const { LegendWeave, LEGEND_GIVEN, LEGEND_SHORT } = await import('../src/systems/legend/legendActions.js');
  const { qsOf } = await import('../src/quests/questState.js');
  let coins = 7;
  setLegendPurse({ held: () => coins, spend: (n) => { if (coins < n) return false; coins -= n; return true; } });
  const quest = { slug: 'LG08' };
  const make = () => new LegendWeave(null).createNew('legend weave 10 tokens', quest);
  const a = make();
  assert.ok(a && a.count === 10 && a.branch === 'tokens');
  a.update(null);
  assert.equal(qsOf(quest).choices.tokens, LEGEND_SHORT);
  assert.equal(coins, 7, 'nothing taken when short');
  coins = 12;
  make().update(null);
  assert.equal(qsOf(quest).choices.tokens, LEGEND_GIVEN);
  assert.equal(coins, 2);
  setLegendPurse(null);
});
