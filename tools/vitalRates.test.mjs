import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRate, canMove, createVitalRates, residualOf, MIN_SHOWN_RATE } from '../src/ui/vitalRates.js';
import { shieldSecondsLeft, shieldTime } from '../src/ui/hudShield.js';
import { SKILLS } from '../src/characters/skills.js';

const FM = 64;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const effectRecord = ({ lo = 1, hi = 1, levelBase = 0, levelHigh = 0, perLevel = 1 } = {}) => ({
  magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: levelBase, magnitudeLevelHigh: levelHigh, magnitudePerLevel: perLevel,
});

function makePlayer({ health = 60, maxHealth = 80, magicka = 40, maxMagicka = 100, strength = 50, endurance = 40,
  fatigueRaw = null, lastGameMinutes = 1000, career = { regeneration: 0 } } = {}) {
  return {
    isPlayer: true, maxHealth, health, magicka, maxMagicka, career, lastGameMinutes, activeEffects: [],
    stats: { strength, intelligence: 60, willpower: 50, agility: 50, endurance, personality: 50, speed: 50, luck: 50 },
    fatigue: fatigueRaw ?? (strength + endurance) * FM - 640,
  };
}

// A fake game: one classic minute is a round, 0.2 minutes pass per real second at timeScale 1.
function makeGame(entity, { rolls = seeded(7), timeScale = 1 } = {}) {
  const g = { entity, timeScale, classicMinutes: entity.lastGameMinutes + 0.5, perMinute: [], roundsRun: 0 };
  const maxRaw = () => (entity.stats.strength + entity.stats.endurance) * FM;
  const sinks = {
    hurt: (n) => { entity.health = Math.max(0, entity.health - n); },
    heal: (n) => { entity.health = Math.min(entity.maxHealth, entity.health + n); },
    drainMagicka: (n) => { entity.magicka = Math.max(0, entity.magicka - n); },
    restoreMagicka: (n) => { entity.magicka = Math.min(entity.maxMagicka, entity.magicka + n); },
    drainFatigue: (n) => { entity.fatigue = Math.max(0, Math.min(maxRaw(), entity.fatigue - n)); },
    restoreFatigue: (n) => { entity.fatigue = Math.max(0, Math.min(maxRaw(), entity.fatigue + n)); },
  };
  g.sinks = sinks;
  const range = (lo, hi) => lo + Math.floor(rolls() * (hi + 1 - lo));
  const roll = (e, level) => range(e.magnitudeBaseLow, e.magnitudeBaseHigh)
    + range(e.magnitudeLevelBase, e.magnitudeLevelHigh) * Math.floor(level / Math.max(1, e.magnitudePerLevel));
  const effectRound = (a) => {
    const n = roll(a.effect, a.casterLevel);
    if (a.kind === 'continuousDamage') {
      const c = a.caster;
      const m = c && !c.isPlayer && c.damageScale !== 1 ? Math.max(1, Math.round(n * c.damageScale)) : n;
      if (m > 0) sinks.hurt(m);
    } else if (a.kind === 'continuousDamageSpellPoints') sinks.drainMagicka(n);
    else if (a.kind === 'continuousDamageFatigue') sinks.drainFatigue(n * FM);
    else if (a.kind === 'regenerate') sinks.heal(n);
  };
  const prange = (lo, hi) => lo + Math.floor(rolls() * (hi - lo));
  const poisonMinute = (p) => {
    if (p.poison === 128) sinks.hurt(prange(2, 12));
    else if (p.poison === 132) sinks.drainFatigue(prange(10, 100) * FM);
    else if (p.poison === 134) sinks.drainMagicka(prange(5, 15));
    if (--p.minutesRemaining <= 0) p.state = 'complete';
  };
  const round = () => {
    for (const p of entity.activeEffects) if (p.kind === 'poison' && p.state === 'active' && p.minutesRemaining > 0) poisonMinute(p);
    entity.activeEffects = entity.activeEffects.filter((a) => {
      if (a.heldItem) {
        if (a.heldItem.equipSlot == null) return false;
        effectRound(a);
        return true;
      }
      if (a.kind === 'poison') return true;
      if (a.roundsRemaining <= 0) return false;
      effectRound(a);
      a.roundsRemaining--;
      return true;
    });
    if (entity.career?.regeneration === 8 && Math.floor(g.classicMinutes) % 4 === 0) sinks.heal(1);
    for (const fn of g.perMinute) fn(entity, sinks);
    g.roundsRun++;
  };
  g.frame = (dtSec) => {
    const next = g.classicMinutes + dtSec * 0.2 * g.timeScale;
    for (let m = Math.floor(g.classicMinutes) + 1; m <= Math.floor(next); m++) { g.classicMinutes = m; round(); }
    g.classicMinutes = next;
    entity.lastGameMinutes = Math.floor(next);
  };
  g.raiseMinutes = (minutes) => {
    for (let i = 0; i < minutes; i++) { g.classicMinutes += 1; round(); }
    entity.lastGameMinutes = Math.floor(g.classicMinutes);
  };
  const push = (entry) => {
    entity.activeEffects.push(entry);
    effectRound(entry);
    entry.roundsRemaining--;
    return entry;
  };
  g.castRegenerate = ({ lo = 2, hi = 4, rounds = 30, casterLevel = 5 } = {}) =>
    push({ kind: 'regenerate', effect: effectRecord({ lo, hi }), casterLevel, caster: entity, roundsRemaining: rounds });
  g.castDamage = ({ kind = 'continuousDamage', lo = 1, hi = 10, rounds = 30, casterLevel = 5, caster = null, ...rest } = {}) =>
    push({ kind, effect: effectRecord({ lo, hi, ...rest }), casterLevel, caster, roundsRemaining: rounds });
  g.poison = (poison, { minutesRemaining = 1000 } = {}) => {
    const p = { kind: 'poison', poison, permanent: true, state: 'active', minutesRemaining, statMods: {} };
    entity.activeEffects.push(p);
    return p;
  };
  g.hit = (n) => sinks.hurt(n);
  return g;
}

function run(game, model, { seconds, fps = 60, t0 = 0, each = null, beforeFrame = null, clock = false } = {}) {
  const dt = 1 / fps;
  let t = t0;
  let state = null;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    t += dt * 1000;
    beforeFrame?.(i, t);
    game.frame(dt);
    state = clock ? model.update(game.entity, t, game.classicMinutes) : model.update(game.entity, t);
    each?.(state, t);
  }
  return { state, t };
}

test('formatRate: any nonzero rate shows; two decimals below 0.1/s, one below 10/s, whole from 10/s', () => {
  const cases = [
    [0, ''], [-0, ''], [1e-9, ''], [NaN, ''], [Infinity, ''], [undefined, ''], [null, ''],
    [0.0004, '+0.01/s'], [-0.003, '-0.01/s'], [0.05, '+0.05/s'], [-0.0625, '-0.06/s'], [0.094, '+0.09/s'],
    [0.0996, '+0.1/s'], [0.1, '+0.1/s'], [0.25, '+0.3/s'], [-1.14, '-1.1/s'], [9.94, '+9.9/s'], [9.96, '+10/s'],
    [10, '+10/s'], [16.4, '+16/s'], [-123.6, '-124/s'],
  ];
  for (const [v, want] of cases) assert.equal(formatRate(v), want, String(v));
});

test('canMove: a gain needs room, a loss needs something to lose, and a zero max hides everything', () => {
  assert.equal(canMove(1, 5, 10), true);
  assert.equal(canMove(1, 10, 10), false);
  assert.equal(canMove(-1, 5, 10), true);
  assert.equal(canMove(-1, 0, 10), false);
  assert.equal(canMove(1, 0, 0), false);
  assert.equal(canMove(-1, 0, 0), false);
  assert.equal(canMove(0, 5, 10), false);
  assert.equal(canMove(null, 5, 10), false);
  assert.equal(canMove(1, null, 10), false);
  assert.equal(canMove(1, 5, null), false);
  assert.equal(canMove(NaN, 5, 10), false);
});

test('a rate below 0.04/s is not shown; a career\'s +0.05/s and a slow drain are', () => {
  assert.equal(MIN_SHOWN_RATE, 0.04);
  for (const r of [0.01, -0.01, 0.02, -0.03, 0.0399]) assert.equal(canMove(r, 5, 10), false, String(r));
  for (const r of [0.04, -0.04, 0.05, -0.2]) assert.equal(canMove(r, 5, 10), true, String(r));
  const p = makePlayer({ health: 10, maxHealth: 1000, career: { regeneration: 8 } });
  const { state } = run(makeGame(p), createVitalRates(), { seconds: 60 });
  assert.equal(canMove(state.rates.health, p.health, p.maxHealth), true);
  assert.equal(canMove(state.rates.fatigue, p.fatigue / FM, 90), false);
});

test('an entity without the expected shape answers null', () => {
  const m = createVitalRates();
  assert.equal(m.update(null, 0), null);
  assert.equal(m.update({}, 0), null);
  assert.equal(m.update({ isPlayer: true, health: '50', maxHealth: 80 }, 0), null);
  assert.equal(m.update({ isPlayer: true, health: 50, maxHealth: 80, activeEffects: { length: 0 } }, 0), null);
  assert.equal(m.update({ isPlayer: false, health: 50, maxHealth: 80, activeEffects: [] }, 0), null);
  assert.equal(m.update(makePlayer(), NaN), null);
  const weird = makePlayer();
  Object.defineProperty(weird, 'activeEffects', { get() { throw new Error('gone'); } });
  assert.equal(m.update(weird, 0), null);
});

test('a fresh character with no activeEffects field is read', () => {
  const p = makePlayer();
  delete p.activeEffects;
  const s = createVitalRates().update(p, 0);
  assert.ok(s);
  assert.equal(s.roundsPerSecond, null);
  assert.equal(s.resting, false);
});

test('no rate before the round clock is measured, then the rate is per real second', () => {
  const p = makePlayer();
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 4, rounds: 60 });
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 1 });
  assert.equal(state.roundsPerSecond, null);
  assert.equal(state.rates.health, null);
  ({ state } = run(g, m, { seconds: 12, t0: t }));
  assert.ok(near(state.roundsPerSecond, 0.2, 0.01), String(state.roundsPerSecond));
  assert.ok(near(state.rates.health, 0.6, 0.03), String(state.rates.health));
  assert.equal(formatRate(state.rates.health), '+0.6/s');
  assert.ok(state.lastRoundAt > 0);
});

test('a random amount shows its steady average: Continuous Damage 1-10 reads its expected value', () => {
  const p = makePlayer({ health: 5000, maxHealth: 9000 });
  const g = makeGame(p, { rolls: seeded(42) });
  g.castDamage({ lo: 1, hi: 10, rounds: 400 });
  const m = createVitalRates();
  const { t } = run(g, m, { seconds: 15 });
  const shown = [];
  run(g, m, { seconds: 600, t0: t, each: (s) => shown.push(formatRate(s.rates.health)) });
  const counts = {};
  for (const x of shown) counts[x] = (counts[x] ?? 0) + 1;
  assert.ok(counts['-1.1/s'] / shown.length > 0.9, JSON.stringify(counts));
});

test('an enemy\'s damage scale applies; fatigue and magicka damage over time drain their own bars in displayed points', () => {
  const p = makePlayer({ health: 5000, maxHealth: 9000, magicka: 3000, maxMagicka: 6000, strength: 100, endurance: 100, fatigueRaw: 150 * FM });
  const g = makeGame(p);
  g.castDamage({ lo: 4, hi: 4, rounds: 400, caster: { isPlayer: false, damageScale: 2 } });
  g.castDamage({ kind: 'continuousDamageFatigue', lo: 2, hi: 2, rounds: 400 });
  g.castDamage({ kind: 'continuousDamageSpellPoints', lo: 1, hi: 3, levelBase: 1, levelHigh: 1, perLevel: 5, casterLevel: 10, rounds: 400 });
  const { state } = run(g, createVitalRates(), { seconds: 20 });
  assert.ok(near(state.rates.health, -8 * 0.2, 1e-6), String(state.rates.health));
  assert.ok(near(state.rates.fatigue, -2 * 0.2, 1e-6), String(state.rates.fatigue));
  assert.ok(near(state.rates.magicka, -(2 + 1 * 2) * 0.2, 1e-6), String(state.rates.magicka));
});

test('fatigue is in displayed points: stored / 64, with the game\'s own ceiling', () => {
  const p = makePlayer({ strength: 100, endurance: 100, fatigueRaw: 199 * FM });
  p.activeEffects.push({ kind: 'poison', poison: 132, permanent: true, state: 'active', minutesRemaining: 5, statMods: {} });
  const g = makeGame(p);
  const { state } = run(g, createVitalRates(), { seconds: 20 });
  // Somnalius 10-99 a minute: an expected 54.5 displayed points a round, 0.2 rounds a second
  assert.ok(near(state.rates.fatigue, -54.5 * 0.2, 1e-6), String(state.rates.fatigue));
});

test('time acceleration reads 100 times faster at x100, and falls back when the scale does', () => {
  const p = makePlayer({ health: 100, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 100000 });
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 15 });
  assert.equal(formatRate(state.rates.health), '+0.6/s');
  g.timeScale = 100;
  ({ state, t } = run(g, m, { seconds: 1, t0: t }));
  assert.ok(near(state.roundsPerSecond, 20, 1.5), String(state.roundsPerSecond));
  assert.ok(near(state.rates.health, 60, 5), String(state.rates.health));
  ({ state, t } = run(g, m, { seconds: 3, t0: t }));
  assert.equal(formatRate(state.rates.health), '+60/s');
  g.timeScale = 1;
  ({ state, t } = run(g, m, { seconds: 1, t0: t }));
  assert.ok(state.rates.health < 6, String(state.rates.health));
  ({ state } = run(g, m, { seconds: 11, t0: t }));
  assert.equal(formatRate(state.rates.health), '+0.6/s');
});

test('a pause does not drag the rate down once play resumes', () => {
  const p = makePlayer({ health: 100, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 100000 });
  const m = createVitalRates();
  let { t } = run(g, m, { seconds: 15 });
  g.timeScale = 0;
  ({ t } = run(g, m, { seconds: 30, t0: t }));
  g.timeScale = 1;
  const seen = [];
  const { state } = run(g, m, { seconds: 12, t0: t, each: (s) => seen.push(s.rates.health) });
  assert.equal(formatRate(state.rates.health), '+0.6/s');
  assert.ok(seen.slice(-60).every((r) => near(r, 0.6, 0.05)));
});

const shieldSeconds = (state, rounds) => shieldSecondsLeft(rounds, state.roundsPerSecond, state.now - state.lastRoundAt);

for (const [name, framesWhilePaused] of [['the hidden HUD keeps drawing', true], ['no frames at all', false]]) {
  test(`with the game clock, a pause leaves the shown rate and Shield time as they were (${name})`, () => {
    const p = makePlayer({ magicka: 5000, maxMagicka: 100000 });
    const g = makeGame(p);
    g.castDamage({ kind: 'continuousDamageSpellPoints', lo: 9, hi: 9, rounds: 100000 });
    const m = createVitalRates();
    let { state, t } = run(g, m, { seconds: 21.3, clock: true });
    const rate = state.rates.magicka, left = shieldSeconds(state, 4);
    assert.equal(formatRate(rate), '-1.8/s');
    g.timeScale = 0;
    if (framesWhilePaused) ({ t } = run(g, m, { seconds: 45, t0: t, clock: true }));
    else t += 45000;
    g.timeScale = 1;
    // the first frame after the pause: a drawn frame, or the game's capped 0.1 s step after none
    const step = framesWhilePaused ? 1 / 60 : 0.1;
    t += step * 1000;
    g.frame(step);
    state = m.update(p, t, g.classicMinutes);
    assert.ok(near(state.rates.magicka, rate, 1e-9), `${state.rates.magicka} after, ${rate} before`);
    assert.ok(near(shieldSeconds(state, 4), left - step, 1e-6), `${shieldSeconds(state, 4)} after, ${left} before`);
    assert.equal(shieldTime(shieldSeconds(state, 4)), shieldTime(left - step));
    const seen = [];
    run(g, m, { seconds: 12, t0: t, clock: true, each: (s) => seen.push(s.rates.magicka) });
    assert.ok(seen.every((r) => near(r, -1.8, 0.05)), String(Math.min(...seen)));
  });
}

test('with the game clock, a running game reads the same round rate and rate as without it', () => {
  const p = makePlayer({ health: 100, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 100000 });
  const m = createVitalRates();
  const { state } = run(g, m, { seconds: 40, clock: true });
  assert.ok(near(state.roundsPerSecond, 0.2, 0.01), String(state.roundsPerSecond));
  assert.equal(formatRate(state.rates.health), '+0.6/s');
});

test('with the game clock, time acceleration still reads faster and falls back', () => {
  const p = makePlayer({ health: 100, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 100000 });
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 15, clock: true });
  g.timeScale = 100;
  ({ state, t } = run(g, m, { seconds: 4, t0: t, clock: true }));
  assert.equal(formatRate(state.rates.health), '+60/s');
  g.timeScale = 1;
  ({ state } = run(g, m, { seconds: 12, t0: t, clock: true }));
  assert.equal(formatRate(state.rates.health), '+0.6/s');
});

test('a long stall makes the round rate unknown', () => {
  const p = makePlayer({ health: 100, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 100000 });
  const m = createVitalRates();
  let { t } = run(g, m, { seconds: 15 });
  g.timeScale = 0;
  const { state } = run(g, m, { seconds: 70, t0: t });
  assert.equal(state.roundsPerSecond, null);
  assert.equal(state.rates.health, null);
});

test('the measured residual alone: running fatigue the entity does not carry shows from the vitals\' own change', () => {
  const p = makePlayer({ strength: 60, endurance: 60, fatigueRaw: 100 * FM });
  const g = makeGame(p);
  g.perMinute.push((e, sinks) => sinks.drainFatigue(Math.trunc(88 * 0.75)));
  const { state } = run(g, createVitalRates(), { seconds: 30 });
  assert.ok(near(state.rates.fatigue, -(66 / 64) * 0.2, 1e-6), String(state.rates.fatigue));
  assert.equal(formatRate(state.rates.fatigue), '-0.2/s');
  assert.equal(state.rates.health, 0);
  assert.equal(state.rates.magicka, 0);
});

test('an unmodelled every-4th-round source is measured at its average', () => {
  const p = makePlayer({ health: 10, maxHealth: 1000 });
  const g = makeGame(p);
  g.perMinute.push((e) => { if (Math.floor(g.classicMinutes) % 4 === 0) e.health += 1; });
  const { state } = run(g, createVitalRates(), { seconds: 60 });
  assert.ok(near(state.rates.health, 0.25 * 0.2, 0.01), String(state.rates.health));
  assert.equal(formatRate(state.rates.health), '+0.05/s');
});

test('blows do not move the rate: between rounds they are never measured, and one in a round\'s frame is dropped', () => {
  const p = makePlayer({ health: 5000, maxHealth: 9000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 2, rounds: 100000 });
  let rounds = g.roundsRun;
  const shown = [];
  run(g, createVitalRates(), {
    seconds: 120,
    beforeFrame: (i) => { if (i % 37 === 0) g.hit(9); },
    each: (s) => {
      if (g.roundsRun !== rounds && g.roundsRun % 5 === 0) g.hit(25);
      rounds = g.roundsRun;
      if (s.rates.health !== null) shown.push(formatRate(s.rates.health));
    },
  });
  const tail = shown.slice(-3000);
  assert.ok(tail.every((x) => x === '+0.4/s'), JSON.stringify([...new Set(tail)]));
});

test('residualOf: too few samples is none, outliers are dropped, noise within the rolls\' band is none', () => {
  assert.equal(residualOf([1, 1], 0, 3), 0);
  assert.equal(residualOf([0.5, 0.5, 0.5, 0.5, 40, 0.5, 0.5, 0.5], 0, 3), 0.5);
  assert.equal(residualOf([0.4, -0.3, 0.2, -0.2, 0.3, -0.4], 4, 3), 0);
  assert.ok(near(residualOf([2, 2, 2, 2], 0, 3), 2));
});

test('a full bar clips the measurement: at full health a wound shows the full rate at once', () => {
  const p = makePlayer({ health: 80, maxHealth: 80 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 5, hi: 5, rounds: 100000 });
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 60 });
  assert.ok(near(state.rates.health, 1, 1e-6));
  g.hit(50);
  ({ state } = run(g, m, { seconds: 0.1, t0: t }));
  assert.ok(near(state.rates.health, 1, 1e-6), String(state.rates.health));
});

test('a cast shows at once, and an expired Regenerate stops counting', () => {
  const p = makePlayer({ health: 10, maxHealth: 1000 });
  const g = makeGame(p);
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 15 });
  assert.equal(state.rates.health, 0);
  g.castRegenerate({ lo: 4, hi: 4, rounds: 6 });
  ({ state, t } = run(g, m, { seconds: 1 / 60, t0: t }));
  assert.ok(near(state.rates.health, 0.8, 0.02), String(state.rates.health));
  ({ state } = run(g, m, { seconds: 40, t0: t }));
  assert.equal(p.activeEffects.length, 0);
  assert.equal(state.rates.health, 0);
});

test('a poison\'s active minute counts at its average; a waiting one does not', () => {
  const p = makePlayer({ health: 5000, maxHealth: 9000, magicka: 4000, maxMagicka: 9000 });
  const g = makeGame(p);
  g.poison(128);
  g.poison(134);
  const waiting = g.poison(130);
  waiting.state = 'waiting';
  const shown = [];
  run(g, createVitalRates(), { seconds: 400, each: (s) => { if (s.rates.health !== null) shown.push([formatRate(s.rates.health), formatRate(s.rates.magicka)]); } });
  const tail = shown.slice(-6000);
  // Nux Vomica 2-11 (6.5) and Magebane 5-14 (9.5) a minute, 0.2 minutes a second
  const good = tail.filter(([h, mg]) => h === '-1.3/s' && mg === '-1.9/s').length;
  assert.ok(good / tail.length > 0.85, `${good}/${tail.length}`);
});

test('a career\'s general Regenerate Health is +1 every 4th round', () => {
  const p = makePlayer({ health: 10, maxHealth: 1000, career: { regeneration: 8 } });
  const { state } = run(makeGame(p), createVitalRates(), { seconds: 60 });
  assert.ok(near(state.rates.health, 0.05, 1e-6), String(state.rates.health));
  assert.equal(formatRate(state.rates.health), '+0.05/s');
});

test('an item-pinned Regenerate acts every round while its item is worn', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const item = { equipSlot: 3, currentCondition: 100 };
  p.activeEffects.push({ kind: 'regenerate', effect: effectRecord({ lo: 1, hi: 1 }), casterLevel: 1, roundsRemaining: 0, heldItem: item });
  const g = makeGame(p);
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 15 });
  assert.ok(near(state.rates.health, 0.2, 1e-6), String(state.rates.health));
  item.equipSlot = null;
  ({ state } = run(g, m, { seconds: 1, t0: t }));
  assert.equal(state.rates.health, 0);
});

test('without lastGameMinutes, rounds per second come from the entries\' countdown', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 3, hi: 3, rounds: 1000 });
  const hidden = new Proxy(p, { get: (o, k) => (k === 'lastGameMinutes' ? undefined : Reflect.get(o, k, o)) });
  const m = createVitalRates();
  let t = 0;
  let state;
  for (let i = 0; i < 60 * 15; i++) { t += 1000 / 60; g.frame(1 / 60); state = m.update(hidden, t); }
  assert.ok(near(state.roundsPerSecond, 0.2, 0.01), String(state.roundsPerSecond));
  assert.equal(formatRate(state.rates.health), '+0.6/s');
});

test('with no clock at all the rates are unknown', () => {
  const p = makePlayer();
  const g = makeGame(p);
  const m = createVitalRates();
  let state;
  let t = 0;
  for (let i = 0; i < 60 * 20; i++) { t += 1000 / 60; g.frame(1 / 60); delete p.lastGameMinutes; state = m.update(p, t); }
  assert.equal(state.roundsPerSecond, null);
  assert.deepEqual({ ...state.rates }, { health: null, fatigue: null, magicka: null });
});

test('a rest shows no rates, and the clock jump afterwards does not pollute the reading', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 2, rounds: 100000 });
  const m = createVitalRates();
  let { state, t } = run(g, m, { seconds: 15 });
  assert.equal(formatRate(state.rates.health), '+0.4/s');
  p.isResting = true;
  for (let i = 0; i < 8; i++) {
    g.raiseMinutes(60);
    p.health += 30;
    t += 750;
    state = m.update(p, t);
    assert.equal(state.rates.health, null);
    assert.equal(state.resting, true);
  }
  p.isResting = false;
  ({ state, t } = run(g, m, { seconds: 15, t0: t }));
  assert.equal(formatRate(state.rates.health), '+0.4/s');
  assert.equal(state.resting, false);
});

test('a loiter counts as a rest', () => {
  const p = makePlayer();
  p.isLoitering = true;
  const s = createVitalRates().update(p, 0);
  assert.equal(s.resting, true);
  assert.deepEqual({ ...s.rates }, { health: null, fatigue: null, magicka: null });
});

test('a load (the clock steps back or leaps past the catch-up limit) or a new entity starts afresh', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 2, rounds: 100000 });
  const m = createVitalRates();
  const { t } = run(g, m, { seconds: 15 });
  g.classicMinutes -= 5000;
  p.lastGameMinutes -= 5000;
  let state = m.update(p, t + 16);
  assert.equal(state.roundsPerSecond, null);
  run(g, m, { seconds: 15, t0: t + 16 });
  p.lastGameMinutes += 3000;   // past MAX_CATCHUP_ROUNDS
  assert.equal(m.update(p, t + 20000).roundsPerSecond, null);
  state = m.update(makePlayer(), t + 20032);
  assert.equal(state.roundsPerSecond, null);
});

test('the model never writes to the entity', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 2, rounds: 100000 });
  const writes = [];
  const guarded = new Proxy(p, {
    set(o, k) { writes.push(String(k)); throw new Error('write'); },
    defineProperty(o, k) { writes.push(String(k)); throw new Error('define'); },
    deleteProperty(o, k) { writes.push(String(k)); throw new Error('delete'); },
  });
  const m = createVitalRates();
  let t = 0;
  let measured = 0;
  for (let i = 0; i < 60 * 30; i++) {
    t += 1000 / 60;
    g.frame(1 / 60);
    const s = m.update(guarded, t);
    assert.ok(s, 'answered null');
    if (s.rates.health !== null) measured++;
  }
  assert.deepEqual(writes, []);
  assert.ok(measured > 0);
});

test('reset() forgets the measurement', () => {
  const p = makePlayer({ health: 10, maxHealth: 100000 });
  const g = makeGame(p);
  g.castRegenerate({ lo: 2, hi: 2, rounds: 100000 });
  const m = createVitalRates();
  const { t } = run(g, m, { seconds: 15 });
  m.reset();
  assert.equal(m.update(p, t + 16).roundsPerSecond, null);
});

test('predict applies dupWeight, lowLevelMagCap, and schoolMult cleanly', () => {
  const prevLoc = globalThis.location;
  globalThis.location = { search: '?online' };
  try {
    const skills = Array(35).fill(50);
    skills[SKILLS.Restoration] = 150;
    const p = makePlayer({ health: 500, maxHealth: 5000, magicka: 500, maxMagicka: 5000 });
    p.skills = skills;
    p.masterSkills = true;
    p.masteredSkills = [SKILLS.Restoration];
    const g = makeGame(p);
    // 3-slot DoT with dupWeight 1, 0.5, 0.25 -> 1.75x * 40 = 70/round -> -14/s at 0.2 rps.
    p.activeEffects.push(
      { kind: 'continuousDamage', effect: effectRecord({ lo: 40, hi: 40 }), casterLevel: 10, roundsRemaining: 50, dupWeight: 1 },
      { kind: 'continuousDamage', effect: effectRecord({ lo: 40, hi: 40 }), casterLevel: 10, roundsRemaining: 50, dupWeight: 0.5 },
      { kind: 'continuousDamage', effect: effectRecord({ lo: 40, hi: 40 }), casterLevel: 10, roundsRemaining: 50, dupWeight: 0.25 },
    );
    // Regenerate with lowLevelMagCap=200 on [300..300] and schoolMult=1.5 -> 200 * 1.5 = +300/round -> +60/s.
    p.activeEffects.push({
      kind: 'regenerate',
      effect: effectRecord({ lo: 300, hi: 300 }),
      casterLevel: 1,
      caster: p,
      school: SKILLS.Restoration,
      lowLevelMagCap: 200,
      roundsRemaining: 50,
    });
    // Expected net health rate: (300 - 70) * 0.2 = +46/s (predicted from activeEffects even with zero residual).
    const m = createVitalRates();
    let t = 0;
    let state = m.update(p, t);
    for (let i = 0; i < 3; i++) {
      p.lastGameMinutes += 1;
      p.health += 230;
      t += 5000;
      state = m.update(p, t);
    }
    assert.ok(near(state.rates.health, 46, 1e-6), `expected +46/s, got ${state.rates.health}`);
  } finally {
    globalThis.location = prevLoc;
  }
});

test('predict reads rampDone, excludes exhausted ramps at 60 rounds, and uses saved casterDamageScale', () => {
  const p = makePlayer({ health: 500, maxHealth: 5000 });
  p.activeEffects.push(
    { kind: 'continuousDamage', effect: effectRecord({ lo: 100, hi: 100 }), casterLevel: 10, roundsRemaining: 5, casterIsPlayer: false, casterDamageScale: 2, ramp: true, rampDone: 3, totalRunRounds: 3, rampRounds: 6 },
    { kind: 'continuousDamage', effect: effectRecord({ lo: 100, hi: 100 }), casterLevel: 10, roundsRemaining: 1, ramp: true, rampDone: 60, totalRunRounds: 60, rampRounds: 60 },
  );
  const m = createVitalRates();
  let t = 0;
  let state = m.update(p, t);
  for (let i = 0; i < 3; i++) {
    p.lastGameMinutes += 1;
    p.health -= 200;
    t += 5000;
    state = m.update(p, t);
  }
  // Tick at rampDone = 3 of rampRounds = 6 (peak tick = 4 -> share = 1.0) with damageScale = 2 -> -200/rd = -40/s; second entry exhausted.
  assert.ok(near(state.rates.health, -40, 1e-6), `expected -40/s, got ${state.rates.health}`);
});
