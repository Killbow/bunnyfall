// Dungeon Systems (src/mods/dungeonSystems/): the pure rules ported from the mod's C# and its self-tests.
// Run: node --test tools/dungeonSystems.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  motionConfig, motionState, motionOpen, motionOpenPermanently, motionMoveTo, motionToggle, motionStep, motionStop,
  delayState, delayStart, delayCancel, delayStep, breakableState, breakableDamage, triggerTry,
  combinationConfig, combinationState, combinationTurn, chargeState, fountainDrink, hazardStep, checkSessionData,
} from '../src/mods/dungeonSystems/dsLaw.js';
import {
  barricadeSpellChance, barricadeStrengthChance, barricadePry, barricadeOpens, PULL_FATIGUE_FLOOR,
  explosionDamage, explosionHits, ladderSnapAt, ladderClimb, ladderInReach, ladderOnLanding,
  ballistaAim, ballistaTurn, ballistaInArc, ballistaDirection, BALLISTA, flagEdge,
} from '../src/mods/dungeonSystems/dsChecks.js';
import { Builder, paving, windowShards, paint, PROPS, eulerMatrix, applyMatrix } from '../src/mods/dungeonSystems/dsMesh.js';

const run = (cfg, s, seconds, steps = 1, blocked = false) => { for (let i = 0; i < steps; i++) motionStep(cfg, s, seconds / steps, blocked); return s; };

test('a door opens, holds, closes on its own, and reopens on a body in the way', () => {
  const cfg = motionConfig({ start: 0, end: 2, speed: 1, hold: 3, autoReturn: true });
  const s = motionState(cfg);
  motionOpen(cfg, s);
  run(cfg, s, 2, 20);
  assert.equal(s.value, 2); assert.equal(s.moving, false); assert.equal(s.wait, 3);
  run(cfg, s, 2.9, 29); assert.equal(s.value, 2);
  run(cfg, s, 0.5, 5); assert.ok(s.value < 2 && s.moving, 'started closing');
  const closing = s.value;
  motionStep(cfg, s, 0.1, true); // someone stepped into the doorway
  assert.equal(s.target, 2); assert.equal(s.value, closing, 'turned round without moving');
  run(cfg, s, 3, 30); assert.equal(s.value, 2);
});

test('an opening door keeps opening past a body; a commanded move waits for it', () => {
  const cfg = motionConfig({ start: 0, end: 1, speed: 1 });
  const s = motionState(cfg); motionOpen(cfg, s);
  motionStep(cfg, s, 0.5, true); assert.equal(s.value, 0.5);
  motionMoveTo(cfg, s, 0, 2); motionStep(cfg, s, 0.1, true); assert.equal(s.value, 0.5);
  motionStep(cfg, s, 0.1); assert.ok(Math.abs(s.value - 0.3) < 1e-9);
});

test('toggle, stay open, stop, reverse on blocked outbound', () => {
  const cfg = motionConfig({ start: 0, end: 4, speed: 1 });
  const s = motionState(cfg);
  motionToggle(cfg, s); run(cfg, s, 4, 8); assert.equal(s.value, 4);
  motionToggle(cfg, s); run(cfg, s, 1, 2); assert.equal(s.value, 3);
  motionStop(cfg, s); run(cfg, s, 2, 4); assert.equal(s.value, 3);
  const p = motionConfig({ start: 0, end: 1, speed: 1, autoReturn: true, hold: 1 });
  const o = motionState(p); motionOpenPermanently(p, o); run(p, o, 5, 10); assert.equal(o.value, 1);
  const r = motionConfig({ start: 0, end: 1, speed: 1, reverseOnBlockedOutbound: true });
  const q = motionState(r); motionOpen(r, q); motionStep(r, q, 0.3); motionStep(r, q, 0.1, true);
  assert.equal(q.target, 0);
});

test('saved motion out of range is refused; a fresh state can start at the end', () => {
  const cfg = motionConfig({ start: 0, end: 1, speed: 1, initiallyAtEnd: true });
  assert.equal(motionState(cfg).value, 1);
  assert.throws(() => motionState(cfg, { initialized: true, value: 3, target: 1, wait: 0, moveSpeed: 0 }));
  assert.throws(() => motionConfig({ start: 1, end: 1, speed: 1 }));
});

test('a delay counts down once and ignores a second start', () => {
  const s = delayState(3);
  delayStart(3, s); assert.equal(delayStep(s, 2), false);
  delayStart(3, s); assert.equal(s.remaining, 1);
  assert.equal(delayStep(s, 1), true); assert.equal(s.running, false);
  delayStart(3, s); delayCancel(s); assert.equal(delayStep(s, 5), false);
  assert.throws(() => delayState(3, { remaining: 0, running: true }));
});

test('breakables take hits, then break once', () => {
  const s = breakableState(3);
  assert.equal(breakableDamage(s), 'hit');
  assert.equal(breakableDamage(s, 5), 'broken');
  assert.equal(breakableDamage(s), null);
  assert.throws(() => breakableState(2, { initialized: true, remaining: 3 }));
});

test('triggers: once, locks and conditions', () => {
  const rec = {};
  assert.equal(triggerTry(rec, { once: true }), 'fire'); rec.used = true;
  assert.equal(triggerTry(rec, { once: true }), null);
  assert.equal(triggerTry({}, { lockedByDefault: true }), 'refused');
  assert.equal(triggerTry({ lock: { locked: false } }, { lockedByDefault: true }), 'fire');
  assert.equal(triggerTry({}, { condition: false }), 'refused');
});

test('a rune lock solves once and freezes', () => {
  const cfg = combinationConfig({ dials: 3, positions: 4, solution: [3, 0, 2] });
  const s = combinationState(cfg);
  for (let i = 0; i < 3; i++) combinationTurn(cfg, s, 0);
  combinationTurn(cfg, s, 2);
  assert.equal(combinationTurn(cfg, s, 2), 'solved');
  assert.equal(combinationTurn(cfg, s, 1), null);
  assert.deepEqual(s.positions, [3, 0, 2]);
  assert.throws(() => combinationConfig({ dials: 1, positions: 4, solution: [0] }), /start solved/);
  assert.throws(() => combinationState(cfg, { positions: [3, 0, 2], solved: false }));
});

test('a fountain spends no drink at full health and dries up', () => {
  const s = chargeState(2);
  assert.equal(fountainDrink(s, 15, 50, 50).result, 'full');
  assert.deepEqual(fountainDrink(s, 15, 40, 50), { result: 'drink', heal: 10, dried: false });
  assert.equal(fountainDrink(s, 15, 10, 50).dried, true);
  assert.equal(fountainDrink(s, 15, 10, 50).result, 'dry');
});

test('a hazard ticks while exposed and resets when left', () => {
  const h = {};
  assert.equal(hazardStep(h, 1, true, 0.6), 0);
  assert.equal(hazardStep(h, 1, true, 0.6), 1);
  assert.equal(hazardStep(h, 1, false, 0.1), 0); assert.equal(h.elapsed, 0);
  assert.equal(hazardStep(h, 1, true, 2.5), 2);
});

test('session data is checked', () => {
  assert.ok(checkSessionData({ id: 'dungeonsystems:demo-v1', records: { gate: {} } }));
  assert.throws(() => checkSessionData({ id: '', records: {} }));
});

test('barricade checks: chances, fatigue, one lock try per skill level', () => {
  assert.equal(barricadeSpellChance(0), 10); assert.equal(barricadeSpellChance(100), 95); assert.equal(barricadeSpellChance(50, 20), 40);
  assert.equal(barricadeStrengthChance(20), 5); assert.equal(barricadeStrengthChance(80), 50); assert.equal(barricadeStrengthChance(200), 90);
  const who = { strength: 80, fatigue: PULL_FATIGUE_FLOOR, lockpicking: 40, lockpickChance: () => 30 };
  assert.equal(barricadePry('grab', who, 10).result, 'pulled');
  assert.equal(barricadePry('grab', who, 60).result, 'strain');
  assert.equal(barricadePry('grab', { ...who, fatigue: 10 }, 0).result, 'tired');
  const miss = barricadePry('steal', who, 50); assert.equal(miss.result, 'nails'); assert.equal(miss.failedSkill, 40);
  assert.equal(barricadePry('steal', who, 0, { lastFailedSkill: 40 }).result, 'wait');
  assert.equal(barricadePry('steal', { ...who, lockpicking: 41 }, 0, { lastFailedSkill: 40 }).result, 'picked');
  assert.equal(barricadePry('info', who, 0).result, 'describe');
  assert.ok(barricadeOpens('picked') && !barricadeOpens('strain'));
});

test('explosions fall off with distance and walls shield', () => {
  assert.equal(explosionDamage(40, 4, 0), 40);
  assert.equal(explosionDamage(40, 4, 2), 20);
  assert.equal(explosionDamage(40, 4, 3.99), 1);
  assert.equal(explosionDamage(40, 4, 4), 0);
  const bodies = [
    { id: 'near', x: 1, y: 0, z: 0, r: 0.4, h: 1.8, alive: true },
    { id: 'far', x: 10, y: 0, z: 0, alive: true },
    { id: 'dead', x: 0, y: 0, z: 0, alive: false },
    { id: 'me', x: 0, y: 0, z: 0, alive: true, source: true },
    { id: 'walled', x: 0, y: 0, z: 2, alive: true },
  ];
  const hits = explosionHits({ x: 0, y: 1, z: 0 }, 4, 40, bodies, (a, b) => b.z > 1);
  assert.deepEqual(hits.map((h) => h.id), ['near']);
  assert.equal(hits[0].amount, Math.ceil(40 * (1 - 0.6 / 4)));
});

test('ladders: reach, climbing, the top, and the snap', () => {
  assert.ok(ladderInReach({ x: 0, y: 0, z: 0.5 }, 0.6, 4));
  assert.ok(!ladderInReach({ x: 0, y: 0, z: 2 }, 0.6, 4));
  assert.ok(ladderOnLanding({ x: 0, y: 4, z: -0.8 }, 0.6, 4));
  assert.deepEqual(ladderClimb(1, 4, 1, false, 0.4), { feet: 2, exit: null });
  assert.equal(ladderClimb(1, 4, 1, true, 1).exit, 'bottom');
  assert.equal(ladderClimb(3.9, 4, 1, false, 1).exit, 'top');
  assert.equal(ladderClimb(3.9, 4, 1, false, 1, -1, true).exit, null);
  assert.equal(ladderSnapAt(4, 0, { snappable: false }, 0, 0.5), -1);
  assert.equal(ladderSnapAt(4, 3, { snappable: true }, 0, 0.5), -1, 'starting high never snaps');
  assert.equal(ladderSnapAt(4, 0, { snappable: true, chance: 10 }, 50, 0.5), -1);
  const at = ladderSnapAt(4, 0, { snappable: true, chance: 10 }, 5, 1);
  assert.ok(Math.abs(at - 3.8) < 1e-9);
  assert.equal(ladderClimb(3, 4, 1, false, 1, at).exit, 'snap');
});

test('ballista aim allows for drop and turns within its arc', () => {
  const a = ballistaAim({ x: 0, y: 0, z: 35 });
  assert.equal(a.yaw, 0); assert.ok(a.pitch > 0 && a.pitch < 2);
  assert.ok(Math.abs(ballistaAim({ x: 10, y: 0, z: 10 }).yaw - 45) < 1e-9);
  const aim = { yaw: 0, pitch: 0 };
  assert.equal(ballistaTurn(aim, 90, 0, 45), false); assert.equal(aim.yaw, 45);
  ballistaTurn(aim, 90, 0, 45); assert.equal(aim.yaw, 60, 'held to half the arc');
  assert.ok(!ballistaInArc(70, 0) && ballistaInArc(70, 0, { ...BALLISTA, arc: 360 }));
  const d = ballistaDirection(0, 0); assert.deepEqual([d.x, d.y, d.z], [0, 0, 1]);
});

test('flags: the pole edge stays put', () => {
  const e = flagEdge(0, 3, 2, 1); assert.deepEqual([e.x, e.y, e.z].map((n) => n + 0), [0, 0, 0]);
  assert.equal(flagEdge(1, 0, 2, 1).x, 2);
});

test('meshes: boxes, rotation, props, paving and shards', () => {
  const b = new Builder().box([0, 0, 0], [1, 2, 3]);
  assert.equal(b.count, 24); assert.equal(b.t.length, 36);
  const ys = b.v.filter((_, i) => i % 3 === 1); assert.equal(Math.max(...ys), 1);
  const p = applyMatrix(eulerMatrix(0, 90, 0), [0, 0, 1]); assert.ok(Math.abs(p[0] - 1) < 1e-9);
  for (const [name, make] of Object.entries(PROPS)) {
    const prop = make();
    assert.ok(prop.parts.length > 0, name);
    for (const part of prop.parts) {
      assert.equal(part.v.length / 3, part.uv.length / 2, name);
      assert.ok(part.t.every((i) => i < part.v.length / 3), name);
    }
  }
  // An L of two slabs with a hole: one top face per filled grid cell, and walls only on exposed edges.
  const l = paving([{ x0: 0, z0: 0, x1: 4, z1: 2 }, { x0: 0, z0: 0, x1: 2, z1: 4 }], [{ x0: 0.5, z0: 0.5, x1: 1, z1: 1 }], 0, 0.3);
  assert.ok(l.v.length > 0);
  const tops = []; for (let i = 0; i < l.v.length; i += 12) if (l.v[i + 1] === 0 && l.v[i + 4] === 0 && l.v[i + 7] === 0 && l.v[i + 10] === 0) tops.push(i);
  assert.equal(tops.length, 16 - 1 - 1, 'grid cells minus the hole and the missing corner');
  const shards = windowShards(() => 0.25);
  assert.equal(shards.length, 24);
  const area = shards.reduce((sum, s) => { const [a, bb, c] = s.tri; return sum + Math.abs((bb[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (bb[1] - a[1])) / 2; }, 0);
  assert.ok(Math.abs(area - 2.16 * 2.56) < 1e-9, 'the shards tile the pane');
  const t = paint('wood'); assert.equal(t.rgba.length, 64 * 64 * 4); assert.equal(paint('gold', true).size, 256);
});
