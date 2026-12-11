// Tests for the throne room (src/systems/legend/rodneyLaw.js), Legend chapter 10, and its host.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HALL_CENTRE, HALL_R, WALK_R, HALL_ARRIVE, HALL_EXIT_AT, THRONE, RODNEY_AT, SELANTHA_AT, ALLIES, ROOMS, COURT_S, ROOM_S, REBUILD_S,
  WARD, TAKE_R, GIVE_S, TURN_S, TURN_HURT, LOOSE_READY, LOOSE_COOL, LOOSE_TABLE, PITY, BOLT, COURT, SKY, MEET_S, END_S, FATE_AT, FATES,
  RODNEY_TEXT, newThrone, throneStep, swing, skipTo, looseOutcome, nextRoom, boltEvery, turnFrac,
} from '../src/systems/legend/rodneyLaw.js';

const C = HALL_CENTRE;
const fixed = (v) => () => v;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const run = (f, secs, me, rand = fixed(0.5), pitch = 0, dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...throneStep(f, dt, typeof me === 'function' ? me(f) : me, rand, pitch)); return ev; };
/** A spot in the hall away from every holder, where the staff is neither taken nor given. */
const MIDDLE = [C[0], 0, C[2] + 3];
/** A swing from feet `me` at Rodney. */
const atRodney = (f, me, rand = fixed(0.1)) => { const eye = [me[0], 1.6, me[2]]; return swing(f, eye, [RODNEY_AT[0] - eye[0], RODNEY_AT[1] + 1 - eye[1], RODNEY_AT[2] - eye[2]], rand); };
/** Takes the staff from Selantha and walks to the middle with it. */
const takeStaff = (f) => { run(f, GIVE_S + 0.1, [...SELANTHA_AT]); run(f, LOOSE_READY + 0.1, MIDDLE); };

test('the hall: arrival, way out, throne to the north, Selantha by the way in, allies inside the walls', () => {
  assert.ok(flat(HALL_ARRIVE, C) < WALK_R);
  assert.ok(flat(HALL_EXIT_AT, C) > HALL_R);
  assert.ok(THRONE[2] < C[2] && RODNEY_AT[2] < C[2], 'the throne stands north, across from the way in');
  assert.ok(flat(SELANTHA_AT, HALL_ARRIVE) < 4, 'Selantha waits by the way in');
  for (const p of Object.values(ALLIES)) assert.ok(flat(p, C) < WALK_R - 1);
  assert.deepEqual([...ROOMS], ['inn', 'stage', 'orrery', 'mine', 'gate']);
  assert.equal(nextRoom('gate'), 'inn');
});

test('the staff rebuilds the hall after the court, then room after room', () => {
  const f = newThrone();
  assert.equal(f.room, 'court');
  const ev = run(f, COURT_S + 0.1, MIDDLE);
  assert.ok(ev.some((e) => e.kind === 'rebuild' && e.room === 'inn'));
  run(f, ROOM_S, MIDDLE);
  assert.equal(f.room, 'stage');
  assert.equal(f.rooms, 2);
});

test('the Wabbajack: taken from Selantha by standing beside her, given back the same way, and it turns whoever holds it too long', () => {
  const f = newThrone();
  run(f, GIVE_S + 0.1, [...SELANTHA_AT]);
  assert.equal(f.holder, 'me');
  run(f, 0.5, [...SELANTHA_AT]);
  assert.equal(f.holder, 'me', 'one stand is one hand-over');
  run(f, 0.3, MIDDLE);
  run(f, GIVE_S + 0.1, [...SELANTHA_AT]);
  assert.equal(f.holder, 'selantha');
  run(f, 0.3, MIDDLE);
  run(f, GIVE_S + 0.1, [SELANTHA_AT[0] + TAKE_R - 0.2, 0, SELANTHA_AT[2]]);
  assert.equal(f.holder, 'me');
  const ev = run(f, TURN_S + 0.5, MIDDLE);
  const turned = ev.find((e) => e.kind === 'turned');
  assert.ok(turned && turned.hurt === TURN_HURT);
  assert.equal(f.holder, 'selantha');
  assert.ok(ev.some((e) => e.kind === 'turning'), 'it warns before it turns');
});

test('an ally takes the staff in their own room, and it goes back to Selantha when their room is gone', () => {
  const f = newThrone();
  skipTo(f, 'stage');
  takeStaff(f);
  const odile = ALLIES.stage;
  run(f, GIVE_S + 0.1, [odile[0] - 1, 0, odile[2]]);
  assert.equal(f.holder, 'ally');
  const ev = skipTo(f, 'orrery');
  assert.equal(f.holder, 'selantha');
  assert.ok(ev.some((e) => e.kind === 'staffBack'));
});

test('loosing: only with the staff held a moment, at Rodney, once per cool-down; bare hands are warded', () => {
  const f = newThrone();
  assert.ok(atRodney(f, [C[0], 0, RODNEY_AT[2] + 4]).some((e) => e.kind === 'warded'), 'bare hands are turned by the ward');
  run(f, GIVE_S + 0.1, [...SELANTHA_AT]);
  assert.ok(!atRodney(f, [...SELANTHA_AT]).some((e) => e.kind === 'loose'), 'not the moment it is taken');
  run(f, LOOSE_READY + 0.1, MIDDLE);
  const ev = atRodney(f, MIDDLE);
  assert.ok(ev.some((e) => e.kind === 'loose'));
  assert.ok(!atRodney(f, MIDDLE).some((e) => e.kind === 'loose'), 'the cool-down holds');
  run(f, LOOSE_COOL, MIDDLE);
  assert.ok(atRodney(f, MIDDLE).some((e) => e.kind === 'loose'));
});

test('what the Wabbajack does is drawn from its table, and two dry loosings make the third a crack', () => {
  const f = newThrone();
  const total = LOOSE_TABLE.reduce((s, o) => s + o.w, 0);
  let at = 0;
  for (const o of LOOSE_TABLE) { assert.equal(looseOutcome(f, fixed((at + o.w / 2) / total)), o.what); at += o.w; }
  f.dry = PITY;
  assert.equal(looseOutcome(f, fixed(0.99)), 'crack');
  const g = newThrone();
  takeStaff(g);
  atRodney(g, MIDDLE, fixed(0.99));
  assert.equal(g.lastLoose, 'mend');
  assert.equal(g.ward, WARD, 'a mend on a whole ward changes nothing');
  run(g, LOOSE_COOL, MIDDLE); atRodney(g, MIDDLE, fixed(0.99));
  run(g, LOOSE_COOL, MIDDLE); atRodney(g, MIDDLE, fixed(0.99));
  assert.equal(g.lastLoose, 'crack');
  assert.equal(g.ward, WARD - 1);
});

test('rats clear his court; a rebuild moves on a room; a laugh turns the holder', () => {
  const pick = (what) => { let at = 0; const total = LOOSE_TABLE.reduce((s, o) => s + o.w, 0); for (const o of LOOSE_TABLE) { if (o.what === what) return fixed((at + o.w / 2) / total); at += o.w; } return fixed(0); };
  const f = newThrone();
  takeStaff(f);
  skipTo(f, 'courtier'); run(f, 0.1, [...HALL_ARRIVE]);
  assert.equal(f.court.length, 1);
  atRodney(f, MIDDLE, pick('rats'));
  assert.equal(f.court.length, 0);
  run(f, LOOSE_COOL, MIDDLE);
  const room = f.room;
  atRodney(f, MIDDLE, pick('rebuild'));
  assert.notEqual(f.room, room);
  run(f, LOOSE_COOL, MIDDLE);
  f.dry = 0; f.turn = 2;
  const turn = f.turn;
  atRodney(f, MIDDLE, pick('laugh'));
  assert.equal(f.lastLoose, 'laugh');
  assert.ok(f.turn > turn + 5);
});

test('the last hoop bares Nyxaratah; one more loosing meets the staves, then the fate, then the end', () => {
  const f = newThrone();
  takeStaff(f);
  skipTo(f, 'bare');
  assert.equal(f.phase, 'bare');
  assert.equal(f.ward, 0);
  run(f, LOOSE_COOL, MIDDLE);
  const ev = atRodney(f, MIDDLE);
  assert.ok(ev.some((e) => e.kind === 'meet'));
  assert.equal(f.phase, 'meet');
  const meet = run(f, MEET_S + 0.1, MIDDLE);
  assert.ok(meet.some((e) => e.kind === 'above'), 'something above turns away');
  assert.equal(f.phase, 'fate');
  // Rodney's fate: the throne, struck from the dais's foot.
  const me = [FATE_AT.left[0], 0, FATE_AT.left[2] + 2.6], eye = [me[0], 1.6, me[2]];
  const chosen = swing(f, eye, [FATE_AT.left[0] - eye[0], 1.2 - eye[1], FATE_AT.left[2] - eye[2]]);
  assert.ok(chosen.some((e) => e.kind === 'chosen' && e.fate === 'left'));
  assert.equal(f.phase, 'end');
  const end = run(f, END_S + 0.1, MIDDLE);
  assert.ok(end.some((e) => e.kind === 'done'));
});

test('each fate can be struck, and nothing else ends the fate', () => {
  for (const fate of FATES) {
    const f = newThrone();
    skipTo(f, 'meet');
    run(f, MEET_S + 0.1, MIDDLE);
    const p = FATE_AT[fate], me = fate === 'left' ? [p[0], 0, p[2] + 2.6] : [p[0], 0, p[2] + 2], eye = [me[0], 1.6, me[2]];
    assert.equal(swing(f, eye, [1, 0, 0]).length, 0, 'a swing at nothing');
    swing(f, eye, [p[0] - eye[0], 1.2 - eye[1], p[2] - eye[2]]);
    assert.equal(f.fate, fate);
  }
});

test('Rodney\'s bolts: aimed at the player, quicker as the ward falls, thinner with the Mageslayers', () => {
  const f = newThrone();
  const ev = run(f, BOLT.every + 3.5, MIDDLE);
  const bolt = ev.find((e) => e.kind === 'warn' && e.warning.kind === 'bolt');
  assert.ok(bolt);
  const landed = ev.find((e) => e.kind === 'land' && e.warning.kind === 'bolt');
  assert.ok(landed && landed.hurt === BOLT.hurt, 'standing still in its line is a hit');
  f.ward = 2;
  assert.ok(boltEvery(f) < BOLT.every);
  const g = newThrone({ slayers: true });
  const gev = run(g, BOLT.every + 3.5, MIDDLE);
  assert.ok(gev.find((e) => e.kind === 'land' && e.warning.kind === 'bolt').hurt < BOLT.hurt);
});

test('every room brings its own danger: tables, verse rings, the turning sky, the roof, the garrison\'s bolts', () => {
  const kinds = (room) => { const f = newThrone(); f.boltAt = Infinity; f.courtAt = Infinity; skipTo(f, room); return run(f, REBUILD_S + 10, MIDDLE).filter((e) => e.kind === 'warn').map((e) => e.warning.kind); };
  assert.ok(kinds('inn').includes('fling'));
  assert.ok(kinds('stage').includes('verse'));
  assert.ok(kinds('orrery').includes('star'));
  assert.ok(kinds('mine').includes('cave'));
  // The orrery: looking up while it turns hurts, looking down does not.
  const up = newThrone(); up.boltAt = Infinity; skipTo(up, 'orrery');
  assert.ok(run(up, REBUILD_S + SKY.every, MIDDLE, fixed(0.5), 0.8).some((e) => e.kind === 'lookedUp'));
  const down = newThrone(); down.boltAt = Infinity; skipTo(down, 'orrery');
  assert.ok(!run(down, REBUILD_S + SKY.every, MIDDLE, fixed(0.5), -0.3).some((e) => e.kind === 'lookedUp'));
  // The gate: the garrison shoots his court down.
  const g = newThrone(); g.boltAt = Infinity; skipTo(g, 'gate'); skipTo(g, 'courtier');
  const gev = run(g, REBUILD_S + 8, [...HALL_ARRIVE]);
  assert.ok(gev.some((e) => e.kind === 'shot'));
});

test('his court comes at the player, bites, and falls to blows', () => {
  const f = newThrone();
  f.boltAt = Infinity;
  skipTo(f, 'courtier');
  run(f, 0.1, MIDDLE);
  assert.equal(f.court.length, 1);
  assert.ok(flat(f.court[0].p, C) > 12, 'out of the walls');
  const ev = run(f, 12, MIDDLE);
  assert.ok(ev.some((e) => e.kind === 'bite' && e.hurt === COURT.hurt));
  const c = f.court[0], eye = [MIDDLE[0], 1.6, MIDDLE[2]];
  for (let i = 0; i < COURT.hits; i++) swing(f, eye, [c.p[0] - eye[0], 1 - eye[1], c.p[2] - eye[2]]);
  assert.ok(!f.court.includes(c));
});

test('the probe parts and the turning meter', () => {
  const f = newThrone();
  skipTo(f, 'crack');
  assert.equal(f.ward, WARD - 1);
  skipTo(f, 'take');
  assert.equal(f.holder, 'me');
  run(f, TURN_S / 2, MIDDLE);
  assert.ok(Math.abs(turnFrac(f) - 0.5) < 0.05);
});

test('every text has an English line and a key under legend.rodney', () => {
  for (const [en, key] of Object.values(RODNEY_TEXT)) { assert.ok(en.length > 2); assert.ok(key.startsWith('legend.rodney.')); }
});

const hostDeps = async (extra = {}) => {
  const { createRodneyHost } = await import('../src/systems/legend/rodneyHost.js');
  const { createRodneyDressing } = await import('../src/systems/legend/rodneyShow.js');
  const { RODNEY_IDS } = await import('../src/systems/legend/rodneyLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  const where = legendStageLocation(RODNEY_IDS, { key: 't', px: 1, py: 1 });
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const out = { said: [], notes: [], moved: [], hurts: [], kept: [], left: 0, ms: 1000, where };
  out.host = createRodneyHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => out.moved.push([b, p]) },
    say: (x) => out.said.push(x), enter() {}, leave: () => { out.left++; }, loc: () => where, hurt: (k) => out.hurts.push(k), now: () => out.ms,
    note: (a) => out.notes.push(a), rand: () => 0.1, sound() {}, plate: () => ({ set() {} }),
    dress: () => createRodneyDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
    recall: (k) => ({ badge: 'kept', road: 'guild', slayers: 'asked' })[k] ?? null, remember: (k, v) => out.kept.push([k, v]), ...extra,
  });
  return out;
};

test('the host stands the hall and its rooms, raises a room, looses the staff, and keeps the fate the player strikes', async () => {
  const o = await hostDeps();
  const { host, where } = o;
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + ROOMS.length + WARD + 6, 'the hall, its dressing, its rooms and the movers');
  assert.equal(ctx.exitDoors.length, 1);
  assert.ok(host.state().figures.includes('sentinel'), 'the Mageslayers came');
  assert.ok(o.said.some((x) => /Mageslayers/.test(x)));
  const tick = (secs, at, pitch = 0) => { for (let t = 0; t < secs; t += 0.05) { o.ms += 50; host.frame(where, at, { yaw: 0, pitch, eye: [at[0], 1.6, at[2]] }); } };
  tick(0.1, HALL_ARRIVE);
  host.ask({ part: 'inn' });
  assert.ok(o.said.some((x) => /badge/.test(x)), 'the inn remembers the badge the character kept');
  tick(REBUILD_S + 0.2, MIDDLE);
  assert.equal(host.state().shown, 'inn');
  host.ask({ part: 'gate' });
  assert.ok(o.said.some((x) => /Guild's colours/.test(x)), 'the garrison remembers who holds the road');
  tick(0.3, MIDDLE);
  // Take the staff, loose it, crack a hoop.
  tick(GIVE_S + 0.2, [...SELANTHA_AT]);
  assert.equal(host.state().v.holder, 'me');
  tick(LOOSE_READY + 0.2, MIDDLE);
  const eye = [MIDDLE[0], 1.6, MIDDLE[2]];
  host.swing(eye, [RODNEY_AT[0] - eye[0], RODNEY_AT[1] + 1 - eye[1], RODNEY_AT[2] - eye[2]]);
  assert.equal(host.state().v.ward, WARD - 1);
  host.ask({ part: 'meet' });
  tick(MEET_S + 0.3, MIDDLE);
  assert.equal(host.state().v.phase, 'fate');
  const p = FATE_AT.city, me = [p[0], 0, p[2] + 2], e2 = [me[0], 1.6, me[2]];
  host.swing(e2, [p[0] - e2[0], 1.2 - e2[1], p[2] - e2[2]]);
  assert.deepEqual(o.kept, [['fate', 'city']]);
  assert.deepEqual(o.notes, ['rodney-fallen']);
  tick(END_S + 0.5, MIDDLE);
  assert.equal(o.left, 1);
  assert.ok(o.said.some((x) => /feed you/.test(x)), 'the city fate\'s lines');
  assert.ok(o.moved.some(([b, q]) => b.archive === 183 && q[0][1] > 0), 'Rodney stood before his throne');
  assert.ok(o.moved.some(([b, q]) => b.archive === 182 && b.record === 0 && q[0][1] > 0), 'Ilsabet\'s people came for him');
});
