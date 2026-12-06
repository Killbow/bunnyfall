// The bestiary kit (src/bestiary/): the law, the registry, moves, combos, stances, patterns, the wire, pictures,
// slot swaps, the Sentinel's move into the kit, and bounds. Run: node --test tools/bestiary.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  enemyProblems, KIT_ID_MIN, KIT_ID_MAX, KIT_CEILINGS, KIT_LEVEL_MAX, slugSalt,
} from '../src/bestiary/bestiaryLaw.js';
import { registry } from '../src/bestiary/registry.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { FOE_BOUND_ROWS } from '../src/net/foeBounds.js';

export function minimalFile() {
  return {
    slug: 'test-brute', id: 3200, name: 'Test Brute', family: 'monsters', base: 7,
    body: { level: [5, 8], health: [30, 60], damage: [3, 10], armor: 5, weight: 400 },
    fight: { combos: [{ steps: [{ move: 'sweep' }], recover: 1, weight: 1 }], stance: 'presses', tactics: 'switch' },
    pictures: { mode: 'poses', scale: 0.7 },
    appears: [{ from: [7], places: { dungeon: 'any' }, level: [5, 12], chance: 0.05 }],
    drops: { table: 'A' },
  };
}
export const ctx = () => ({ moves: new Set(['lunge', 'sweep', 'slam', 'ring', 'charge', 'leap', 'aimed', 'pyre', 'cleave']), patterns: new Set(['fan', 'spiral', 'ring', 'wall', 'volley']), hooks: new Set() });

test('a minimal poses-mode file passes', () => {
  assert.deepEqual(enemyProblems(minimalFile()), []);
  assert.deepEqual(enemyProblems(minimalFile(), ctx()), []);
});

test('ids and archives outside the kit ranges are refused', () => {
  assert.ok(enemyProblems({ ...minimalFile(), id: 3600 }).includes('id-range'));
  assert.ok(enemyProblems({ ...minimalFile(), id: KIT_ID_MIN - 1 }).includes('id-range'));
  assert.deepEqual(enemyProblems({ ...minimalFile(), id: KIT_ID_MAX }), []);
  assert.ok(enemyProblems({ ...minimalFile(), id: 3144 }).includes('id-range'));
  assert.deepEqual(enemyProblems({ ...minimalFile(), id: 3144, legacyId: true }), []);
  const frames = { ...minimalFile(), pictures: { mode: 'frames', archive: 9949, records: {} } };
  assert.ok(enemyProblems(frames).includes('archive-range'));
  assert.deepEqual(enemyProblems({ ...frames, pictures: { ...frames.pictures, archive: 9600 } }), []);
});

test('an unknown move, pattern or hook is refused', () => {
  const f = minimalFile(); f.fight.combos[0].steps[0].move = 'teleport';
  assert.ok(enemyProblems(f, ctx()).includes('move'));
  assert.deepEqual(enemyProblems(f), [], 'without the real sets only the shape is checked');
  const g = minimalFile(); g.fight.combos[0].steps[0].pattern = 'storm';
  assert.ok(enemyProblems(g, ctx()).includes('pattern'));
  assert.ok(enemyProblems({ ...minimalFile(), hook: 'nope' }, ctx()).includes('hook'));
});

test('stats past foeBounds ceilings are refused', () => {
  const f = minimalFile();
  f.body.health = [30, 111];   // level 8: the classic ceiling is 110
  assert.ok(enemyProblems(f).includes('health-bound'));
  f.body.health = [30, 110];
  assert.deepEqual(enemyProblems(f), []);
  f.body.damage = [3, 16];
  assert.ok(enemyProblems(f).includes('damage-bound'));
});

test('the law\'s ceilings equal the classic rows they copy', () => {
  for (let L = 1; L <= KIT_LEVEL_MAX; L++) {
    let h = 0, d = 0;
    for (let i = 0; i <= 42; i++) {
      const r = FOE_BOUND_ROWS.get(i), b = ENEMY_BASICS[i];
      if (r && Math.min(r[1], r[2]) <= L) h = Math.max(h, r[0]);
      if (b && b.level <= L) d = Math.max(d, b.maxDamage);
    }
    assert.deepEqual([...KIT_CEILINGS[L - 1]], [h, d], `level ${L}`);
  }
});

test('broken shapes are refused with their codes', () => {
  assert.deepEqual(enemyProblems(null), ['shape']);
  assert.ok(enemyProblems({ ...minimalFile(), slug: 'Bad Slug' }).includes('slug'));
  assert.ok(enemyProblems({ ...minimalFile(), family: 'robots' }).includes('family'));
  assert.ok(enemyProblems({ ...minimalFile(), base: 3144 }).includes('base'));
  const f = minimalFile(); f.fight.stance = 'dances';
  assert.ok(enemyProblems(f).includes('stance'));
  const g = minimalFile(); g.appears[0].places = {};
  assert.ok(enemyProblems(g).includes('appears'));
  const h = minimalFile(); h.drops = { table: 'ab' };
  assert.ok(enemyProblems(h).includes('drops'));
});

test('registry ids and slugs are unique, and every file passes the law', () => {
  const ids = registry.all().map((f) => f.id), slugs = registry.all().map((f) => f.slug);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const f of registry.all()) assert.deepEqual(enemyProblems(f), [], f.slug);
  assert.equal(registry.byId(-1), null);
  assert.equal(registry.bySlug('nobody'), null);
});

test('slug salts are stable u32s', () => {
  assert.equal(slugSalt('test-brute'), slugSalt('test-brute'));
  assert.notEqual(slugSalt('test-brute'), slugSalt('test-brutf'));
  assert.ok(Number.isInteger(slugSalt('x')) && slugSalt('x') >= 0);
});

// ---- Task 2: the move library and cleave ----
import { MOVES, blowVerdicts, MOVE_WIRE, classicOf, strikesEvery } from '../src/bestiary/moves.js';
import { BLOW, inBlow } from '../src/ai/blowShapes.js';

const OLD_KEYS = ['lunge', 'sweep', 'slam', 'ring', 'charge', 'leap', 'aimed', 'pyre'];
// Copied from ai/blowShapes.js BLOW before the move into bestiary/moves.js.
const OLD_BLOW_SNAPSHOT = {
  lunge: { windup: 0.7, len: 4.5, halfW: 0.6, mult: 1.5 },
  sweep: { windup: 0.8, r: 3.2, halfArc: (65 * Math.PI) / 180, mult: 1.25 },
  slam: { windup: 0.9, r: 2.0, ahead: 1.0, mult: 1.75 },
  ring: { windup: 1.0, rIn: 1.6, rOut: 4.0, mult: 1.5 },
  charge: { windup: 0.9, len: 9.0, halfW: 0.8, mult: 1.5, cross: 0.45, from: 5, to: 12 },
  leap: { windup: 1.0, r: 1.8, mult: 1.6, from: 3, range: 9, arc: 0.35 },
  aimed: { windup: 0.6, halfW: 0.25, mult: 1.4, speed: 1.3 },
  pyre: { windup: 1.2, r: 2.2, mult: 1, range: 12 },
};
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, { ...o[k] }]));

test('the eight existing shapes are byte-identical, and BLOW is the library', () => {
  assert.deepEqual(pick(MOVES, OLD_KEYS), OLD_BLOW_SNAPSHOT);
  assert.equal(BLOW, MOVES);
  assert.deepEqual(Object.keys(MOVES), [...OLD_KEYS, 'cleave']);
});

test('cleave strikes every target in its arc, once per swing', () => {
  assert.equal(MOVES.cleave.r, 3.4);
  assert.ok(Math.abs(MOVES.cleave.halfArc - 80 * Math.PI / 180) < 1e-12);
  const b = { kind: 'cleave', origin: [0, 0, 0], yaw: 0, key: 'a' };
  const targets = [
    { key: 'a', feet: [0, 0, 2] },        // ahead
    { key: 'b', feet: [2.5, 0, 1] },      // to the right, inside 80 degrees
    { key: 'c', feet: [-1, 0, 0.5] },     // to the left
    { key: 'd', feet: [0, 0, -3] },       // behind: outside the arc
  ];
  assert.deepEqual(blowVerdicts(b, targets, inBlow), ['a', 'b', 'c']);
  assert.deepEqual(blowVerdicts(b, targets, inBlow), [], 'none repeated within the swing');
  assert.equal(inBlow({ kind: 'sweep', origin: [0, 0, 0], yaw: 0 }, 2.5, 1), false, 'a sweep is narrower than a cleave');
  const sweep = { kind: 'sweep', origin: [0, 0, 0], yaw: 0, key: 'a' };
  assert.deepEqual(blowVerdicts(sweep, targets, inBlow), ['a'], 'any other shape strikes only its own target');
});

test('kit moves stand for a classic shape', () => {
  assert.equal(MOVE_WIRE[0], 'cleave');
  assert.equal(classicOf('cleave'), 'sweep');
  assert.equal(classicOf('slam'), 'slam');
  assert.ok(strikesEvery('cleave') && !strikesEvery('sweep'));
});
