// Tests for the Causeway (src/systems/legend/veylLaw.js), Legend chapter 7.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VEYL_CENTRE, CIRCLE_R, PLATFORM_R, VEYL_ARRIVE, VEYL_EXIT_AT, STAKES, STAKES_FIRST, STAKES_MAX, SENTINELS, MEN, MOVES, BOUTS,
  POISE, OPEN_S, STAGGER_S, BREATH_S, RECOVER_S, RETURN_AT, PARRY_BREATH, REST_RESET_S, DARK_S, BEASTS_TOTAL, MEN_LOST_MAX, MAN_HP,
  BITE_S, FALL_S, YIELD_S, VEYL_TEXT,
  newCauseway, causewayStep, swing, skipTo, inCircle, onStone, inMove, chooseMove, circleRefuses, menStanding, beastsLeft, lightFrac,
} from '../src/systems/legend/veylLaw.js';

const C = VEYL_CENTRE;
const fixed = (v) => () => v;
const run = (f, secs, me, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...causewayStep(f, dt, typeof me === 'function' ? me(f) : me, rand)); return ev; };
const eyeAt = (p) => [p[0], 1.6, p[2]];
const toward = (eye, p) => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
const strikeVeyl = (f, me) => { const eye = eyeAt(me); return swing(f, eye, toward(eye, [f.veyl.p[0], 1.1, f.veyl.p[2]])); };
/** Stands 1.5 m south of Veyl, inside the circle. */
const besideVeyl = (f) => [f.veyl.p[0], 0, Math.min(C[2] + CIRCLE_R - 0.5, f.veyl.p[2] + 1.5)];

test('the causeway: arrival and way out on the stone, the circle on the platform, stakes round it, sentinels outside it', () => {
  assert.ok(onStone(VEYL_ARRIVE) && onStone([VEYL_EXIT_AT[0], 0, VEYL_EXIT_AT[2] - 0.2]));
  assert.ok(!inCircle(VEYL_ARRIVE), 'the players arrive outside the circle');
  assert.ok(CIRCLE_R < PLATFORM_R);
  for (let i = 0; i < STAKES_FIRST; i++) { const d = Math.hypot(STAKES[i][0] - C[0], STAKES[i][2] - C[2]); assert.ok(d > CIRCLE_R && d < PLATFORM_R); }
  for (let i = STAKES_FIRST; i < STAKES_MAX; i++) assert.ok(onStone(STAKES[i]));
  for (const s of SENTINELS) { assert.ok(!inCircle(s) && onStone(s)); assert.ok(Math.abs(s[0] - C[0]) > 2, 'no sentinel stands in a causeway lane'); }
  for (const m of MEN) assert.ok(onStone(m) && !inCircle(m));
});

test('his moves: a cut in front, a lunge along a line, a sweep all round, each judged where it was shown', () => {
  const cut = { name: 'cut', at: [C[0], 0, C[2]], yaw: 0, land: 1 };
  assert.ok(inMove(cut, [C[0], 0, C[2] + 2]) && !inMove(cut, [C[0], 0, C[2] - 2]) && !inMove(cut, [C[0], 0, C[2] + MOVES.cut.r + 0.5]));
  const lunge = { name: 'lunge', at: [C[0], 0, C[2]], yaw: Math.PI / 2, land: 1 };
  assert.ok(inMove(lunge, [C[0] + 5, 0, C[2]]) && !inMove(lunge, [C[0] + 5, 0, C[2] + 1.5]) && !inMove(lunge, [C[0] - 3, 0, C[2]]));
  const sweep = { name: 'sweep', at: [C[0], 0, C[2]], yaw: 0, land: 1 };
  assert.ok(inMove(sweep, [C[0] - 1.5, 0, C[2] - 1.5]) && !inMove(sweep, [C[0] + 3, 0, C[2]]));
  assert.equal(chooseMove(1.5, 0.1), 'sweep'); assert.equal(chooseMove(1.5, 0.9), 'cut'); assert.equal(chooseMove(4, 0.9), 'lunge'); assert.equal(chooseMove(2.6, 0.9), 'cut');
});

test('a move is shown, keeps its ground while it winds, and lands only on feet inside it', () => {
  const f = newCauseway();
  const me = [C[0], 0, C[2] + 1.5];
  let ev = run(f, 1.6, me);
  const wind = ev.find((e) => e.kind === 'wind');
  assert.ok(wind, 'he winds up a move at a challenger');
  const ground = JSON.stringify(f.veyl.move);
  run(f, 0.2, [C[0] + 3, 0, C[2]]);
  if (f.veyl.move) assert.equal(JSON.stringify(f.veyl.move), ground, 'the shown ground does not follow the player');
  ev = run(f, MOVES.lunge.wind, [C[0], 0, C[2] - 4]);
  const land = ev.find((e) => e.kind === 'land');
  assert.ok(land && land.inside === false, 'stepping out of the shown ground dodges it');
  assert.equal(f.veyl.stance, 'open');
});

test('a blow while he guards is parried, costs breath and is answered; a blow while he is open lands', () => {
  const f = newCauseway();
  const me = [C[0], 0, C[2] + 1.5];
  run(f, 0.1, me);
  assert.equal(f.veyl.stance, 'guard');
  const b0 = f.breath;
  let ev = strikeVeyl(f, me);
  assert.ok(ev.some((e) => e.kind === 'parry') && ev.some((e) => e.kind === 'wind' && e.move === 'riposte'));
  assert.ok(f.breath <= b0 - PARRY_BREATH + 1e-9);
  assert.equal(f.veyl.poise, POISE);
  f.veyl.stance = 'open'; f.veyl.until = f.t + OPEN_S; f.veyl.move = null;
  ev = strikeVeyl(f, me);
  assert.ok(ev.some((e) => e.kind === 'hit'));
  assert.equal(f.veyl.poise, POISE - 1);
});

test('POISE blows while he is open win a bout; BOUTS bouts bring the dark', () => {
  const f = newCauseway();
  const me = [C[0], 0, C[2] + 1.5];
  for (let b = 0; b < BOUTS; b++) {
    for (let i = 0; i < POISE; i++) { f.veyl.stance = 'open'; f.veyl.until = f.t + OPEN_S; f.veyl.move = null; strikeVeyl(f, me); }
    assert.equal(f.bouts, b + 1);
    assert.equal(f.veyl.stance, 'stagger');
    const ev = run(f, STAGGER_S + 0.1, null);
    if (b < BOUTS - 1) { assert.ok(ev.some((e) => e.kind === 'bout')); assert.equal(f.veyl.poise, POISE); }
    else { assert.ok(ev.some((e) => e.kind === 'dark')); assert.equal(f.phase, 'dark'); }
  }
});

test('the circle tires the challenger; spent, their blows do nothing and the sentinels push them out; outside the breath comes back', () => {
  const f = newCauseway();
  const me = [C[0] + 4, 0, C[2]];
  f.veyl.until = 1e9;   // he holds his guard, so only the breath is tested
  let ev = run(f, BREATH_S + 0.5, me);
  assert.ok(f.spent && ev.some((e) => e.kind === 'spent'));
  ev = run(f, 2, me);
  assert.ok(ev.some((e) => e.kind === 'shove'), 'pushed out while spent inside the circle');
  f.veyl.stance = 'open'; f.veyl.until = f.t + 99;
  ev = strikeVeyl(f, [f.veyl.p[0] + 1.5, 0, f.veyl.p[2]]);
  assert.ok(ev.some((e) => e.kind === 'weary') && f.veyl.poise === POISE, 'a spent blow does nothing');
  ev = run(f, RECOVER_S * RETURN_AT + 0.5, VEYL_ARRIVE);
  assert.ok(!f.spent && ev.some((e) => e.kind === 'breath'));
});

test('with nobody in the circle he rests, and the bout in hand starts over; bouts already won stay won', () => {
  const f = newCauseway();
  const me = [C[0], 0, C[2] + 1.5];
  for (let i = 0; i < POISE; i++) { f.veyl.stance = 'open'; f.veyl.until = f.t + OPEN_S; strikeVeyl(f, me); }
  run(f, STAGGER_S + 0.1, me);
  f.veyl.stance = 'open'; f.veyl.until = f.t + OPEN_S; strikeVeyl(f, me);
  assert.equal(f.veyl.poise, POISE - 1);
  const ev = run(f, REST_RESET_S + 0.5, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'rested'));
  assert.equal(f.veyl.poise, POISE);
  assert.equal(f.bouts, 1);
});

test('the dark: bells and stakes, then the creatures; the light comes back with the stakes', () => {
  const f = newCauseway();
  skipTo(f, 'dark');
  assert.equal(f.phase, 'dark');
  assert.ok(lightFrac(f) < 0.7);
  let ev = run(f, DARK_S + 0.1, VEYL_ARRIVE);
  assert.ok(ev.filter((e) => e.kind === 'bell').length >= 3 && ev.some((e) => e.kind === 'stake'));
  assert.equal(f.phase, 'beasts');
  assert.ok(lightFrac(f) < 0.05, 'darkest as the creatures come');
  f.veyl.killAt = 0;
  for (const m of f.men) m.hp = 99;   // the men hold, so only the stakes and the light are tested
  ev = run(f, 12, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'beast'));
  assert.ok(lightFrac(f) > 0.3, 'more stakes, more light');
});

test('creatures go for the men; MEN_LOST_MAX men down loses the dark, which begins again with every man up', () => {
  const f = newCauseway('dark');
  run(f, DARK_S + 0.1, VEYL_ARRIVE);
  f.veyl.killAt = 1e9;   // Veyl does not help, for the test
  const target = 0;
  f.beasts.push({ p: [MEN[target][0] + 0.5, 0, MEN[target][2]], kind: 'spider', hp: 2, man: target, biteAt: -9 });
  const ev = run(f, BITE_S * MAN_HP + 0.2, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'manDown' && e.k === target));
  assert.ok(menStanding(f) <= MEN.length - 1);
  for (let k = 0; k < MEN_LOST_MAX; k++) f.men[k].hp = 0;
  run(f, 0.1, VEYL_ARRIVE);
  assert.equal(f.phase, 'fallen');
  run(f, FALL_S + 0.1, VEYL_ARRIVE);
  assert.equal(f.phase, 'dark');
  assert.equal(menStanding(f), MEN.length);
  assert.equal(f.darks, 2);
});

test('blows put creatures down, Veyl cuts some down himself, and the last one brings the yield, then done', () => {
  const f = newCauseway('dark');
  run(f, DARK_S + 0.1, VEYL_ARRIVE);
  const me = [C[0], 0, 14];
  f.beasts = [{ p: [C[0], 0, 12.6], kind: 'spider', hp: 2, man: 0, biteAt: 0 }];
  const eye = eyeAt(me), at = [C[0], 0.7, 12.6];
  let ev = swing(f, eye, toward(eye, at)).concat(swing(f, eye, toward(eye, at)));
  assert.ok(ev.some((e) => e.kind === 'beastDown'));
  // The rest: the men hold while the fight runs, for Veyl's kills and the probe's end.
  for (const m of f.men) m.hp = 99;
  ev = run(f, 20, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'veylKill'), 'Veyl fights beside them');
  skipTo(f, 'yield');
  ev = run(f, 0.2, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'yield'));
  assert.equal(f.phase, 'yield');
  assert.equal(beastsLeft(f), 0);
  ev = run(f, 10, VEYL_ARRIVE);
  assert.ok(Math.hypot(f.veyl.p[0] - C[0], f.veyl.p[2] - C[2]) < 0.2, 'he walks back to his circle to yield');
  ev = run(f, YIELD_S + 0.2, VEYL_ARRIVE);
  assert.ok(ev.some((e) => e.kind === 'done'));
});

test('the null circle refuses spells inside it, never outside, and not once the fight is done', () => {
  const f = newCauseway();
  assert.ok(circleRefuses(f, [C[0], 0, C[2]]));
  assert.ok(!circleRefuses(f, VEYL_ARRIVE));
  assert.ok(!circleRefuses(f, null));
  f.phase = 'done';
  assert.ok(!circleRefuses(f, [C[0], 0, C[2]]));
  assert.equal(BEASTS_TOTAL > 0, true);
});

test('every text has an English line and a key under legend.veyl', () => {
  for (const [en, key] of Object.values(VEYL_TEXT)) { assert.ok(en.length > 2); assert.ok(key.startsWith('legend.veyl.')); }
});

const hostDeps = async (extra = {}) => {
  const { createVeylHost } = await import('../src/systems/legend/veylHost.js');
  const { createVeylDressing } = await import('../src/systems/legend/veylShow.js');
  const { VEYL_IDS } = await import('../src/systems/legend/veylLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  const where = legendStageLocation(VEYL_IDS, { key: 't', px: 1, py: 1 });
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const out = { said: [], notes: [], moved: [], pushes: [], left: 0, ms: 1000, where };
  out.host = createVeylHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => out.moved.push([b, p]) },
    say: (x) => out.said.push(x), enter() {}, leave: () => { out.left++; }, loc: () => where, hurt() {}, now: () => out.ms,
    note: (a) => out.notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createVeylDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
    recall: (k) => (k === 'road' ? 'me' : null), push: (d, k) => out.pushes.push([d, k]), ...extra,
  });
  return out;
};

test('the host stands the causeway, refuses spells in the circle, plays the duel, the dark and the yield, and leaves', async () => {
  const o = await hostDeps();
  const { host, where } = o;
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + (STAKES_MAX - STAKES_FIRST) + 1, 'the causeway, its dressing and the movers');
  assert.equal(ctx.exitDoors.length, 1);
  assert.equal(host.state().figures.length, 5);
  assert.ok(o.said.some((x) => /Hale's/.test(x)), 'he knows the shield of a player who took it in chapter 6');
  const tick = (secs, at) => { for (let t = 0; t < secs; t += 0.05) { o.ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  const inside = [C[0], 0, C[2] + 1.5];
  tick(0.2, inside);
  assert.equal(host.state().c.phase, 'duel');
  assert.ok(host.castRefusal() && /No magic works inside the circle/.test(host.castRefusal()));
  tick(0.1, VEYL_ARRIVE);
  assert.equal(host.castRefusal(), null);
  // A real blow while he guards is parried.
  tick(0.1, inside);
  const eye = eyeAt(inside);
  host.swing(eye, toward(eye, [C[0], 1.1, C[2]]));
  tick(0.05, inside);
  assert.ok(o.said.some((x) => /aside/.test(x)));
  host.ask({ part: 'dark' });
  tick(0.2, VEYL_ARRIVE);
  assert.equal(host.state().c.phase, 'dark');
  const lit = host.state().ambient[0];
  host.ask({ part: 'beasts' });
  tick(0.2, VEYL_ARRIVE);
  assert.ok(host.state().ambient[0] <= lit + 1e-6, 'darkest as the creatures come');
  host.ask({ part: 'yield' });
  tick(0.3, VEYL_ARRIVE);
  assert.deepEqual(o.notes, ['veyl-stopped']);
  tick(YIELD_S + 0.5, VEYL_ARRIVE);
  assert.equal(o.left, 1);
  assert.ok(o.said.some((x) => /anchor/.test(x) && /person/.test(x)));
  assert.ok(o.moved.some(([b, p]) => b.archive === 478 && p[0][1] > 0), 'Veyl stood on the causeway');
  assert.ok(o.moved.some(([b]) => b.archive === 9949), 'the Sentinels stood round the circle');
});

test('a spent challenger in the circle is pushed outward', async () => {
  const o = await hostDeps();
  const { host, where } = o;
  host.stand({ dynamicDraws: [], exitDoors: [], addTeardown() {}, addActivationNamer() {}, standProfFlats: async () => null }, where);
  const at = [C[0] + 4, 0, C[2]];
  for (let t = 0; t < BREATH_S + 3; t += 0.1) { o.ms += 100; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); }
  assert.ok(o.pushes.length > 0);
  assert.ok(o.pushes.every(([d]) => d[0] > 0), 'pushed away from the middle of the circle');
});
