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
export const ctx = () => ({ moves: new Set(['lunge', 'sweep', 'slam', 'ring', 'charge', 'leap', 'aimed', 'pyre', 'cleave', 'hurl']), patterns: new Set(['fan', 'spiral', 'ring', 'wall', 'volley']), hooks: new Set() });

test('a minimal poses-mode file passes', () => {
  assert.deepEqual(enemyProblems(minimalFile()), []);
  assert.deepEqual(enemyProblems(minimalFile(), ctx()), []);
});

test('ids and archives outside the kit ranges are refused', () => {
  assert.ok(enemyProblems({ ...minimalFile(), id: 3600 }).includes('id-range'));
  assert.ok(enemyProblems({ ...minimalFile(), id: KIT_ID_MIN - 1 }).includes('id-range'));
  assert.deepEqual(enemyProblems({ ...minimalFile(), id: KIT_ID_MAX, pictures: { mode: 'poses', scale: 0.7, archive: 9899 } }), []);
  assert.ok(enemyProblems({ ...minimalFile(), id: 3144 }).includes('id-range'));
  assert.ok(enemyProblems({ ...minimalFile(), id: 3144, legacyId: true }).includes('archive-range'), 'a legacy id names its archive');
  assert.deepEqual(enemyProblems({ ...minimalFile(), id: 3144, legacyId: true, pictures: { mode: 'poses', scale: 0.7, archive: 9650 } }), []);
  assert.ok(enemyProblems({ ...minimalFile(), id: 3501 }).includes('archive-range'), 'past 9899 a poses file must name an archive');
  const frames = { ...minimalFile(), pictures: { mode: 'frames', archive: 9949, dir: 'x', records: { 0: ['a'] } } };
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
  assert.deepEqual(Object.keys(MOVES), [...OLD_KEYS, 'cleave', 'hurl', 'cast']);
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

// ---- Task 3: combos and stances ----
import { nextComboStep, comboBroken, pickCombo } from '../src/bestiary/combos.js';
import { cornerPoint, stanceTarget, bracedFront } from '../src/bestiary/stances.js';
import { kitPick } from '../src/bestiary/kitTactics.js';
import { _registryFilesForTest } from '../src/bestiary/registry.js';
import { releaseTactics, resetTactics, noteLocalPlayer, tacticsStep, blowPool } from '../src/ai/tactics.js';
import { blowShapesOf } from '../src/ai/blowShapes.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { setPref, getPref } from '../src/ui/uiPrefs.js';

export function comboFile() {
  const f = minimalFile();
  f.slug = 'test-charger'; f.id = 3201; f.body.level = [10, 10]; f.body.health = [80, 100];
  f.fight = { stance: 'presses', tactics: 'always', combos: [
    { steps: [{ move: 'charge' }, { move: 'sweep' }, { move: 'sweep', gap: 0.2 }], recover: 1.5, weight: 1 },
  ] };
  return f;
}

test('a combo runs charge -> sweep -> sweep then recovers 1.5 s', () => {
  const f = comboFile(), st = { combo: null, step: 0 }, c = { dist: 7, health: 1, near: 0, roll: 0.5 };
  assert.deepEqual(nextComboStep(f, st, c), { move: 'charge', gap: 0 });
  assert.deepEqual(nextComboStep(f, st, c), { move: 'sweep', gap: 0 });
  assert.deepEqual(nextComboStep(f, st, c), { move: 'sweep', gap: 0.2 });
  assert.deepEqual(nextComboStep(f, st, c), { recover: 1.5 });
  assert.equal(st.combo, null);
});

test('a poise break ends the combo and starts recovery', () => {
  const f = comboFile(), st = { combo: null, step: 0 };
  nextComboStep(f, st, { dist: 7, health: 1, near: 0, roll: 0 });
  assert.equal(comboBroken(f, st), 1.5);
  assert.equal(st.combo, null);
  assert.equal(comboBroken(f, st), 0, 'nothing to break twice');
});

test('combo weights and `when` conditions pick the right combo', () => {
  const f = minimalFile();
  f.fight.combos = [
    { steps: [{ move: 'sweep' }], recover: 0, weight: 1, when: { range: [0, 3] } },
    { steps: [{ move: 'charge' }], recover: 0, weight: 3, when: { range: [5, 12] } },
    { steps: [{ move: 'slam' }], recover: 0, weight: 2, when: { healthBelow: 0.5 } },
    { steps: [{ move: 'cleave' }], recover: 0, weight: 1, when: { near: 2 } },
  ];
  assert.equal(pickCombo(f, { dist: 2, health: 1, near: 1, roll: 0.9 }), 0);
  assert.equal(pickCombo(f, { dist: 8, health: 1, near: 0, roll: 0 }), 1);
  assert.equal(pickCombo(f, { dist: 2, health: 0.4, near: 0, roll: 0.2 }), 0);   // weights 1 and 2: 0.2 * 3 < 1
  assert.equal(pickCombo(f, { dist: 2, health: 0.4, near: 0, roll: 0.5 }), 2);
  assert.equal(pickCombo(f, { dist: 2, health: 1, near: 2, roll: 0.9 }), 3);
  assert.equal(pickCombo(f, { dist: 4, health: 1, near: 0, roll: 0 }), null);
  assert.equal(pickCombo(f, { dist: 8, health: 1, near: 0, roll: 0, canThrow: (k) => k !== 'charge' }), null);
});

// An L of walls along x = 5 and z = 5.
const lWalls = { raycast: (from, dir, len) => {
  let t = Infinity;
  if (dir[0] > 1e-9) t = Math.min(t, (5 - from[0]) / dir[0]);
  if (dir[2] > 1e-9) t = Math.min(t, (5 - from[2]) / dir[2]);
  return t >= 0 && t <= len ? t : Infinity;
} };

test('corners picks a point with walls on two sides', () => {
  const p = cornerPoint(lWalls, [0, 0, 0]);
  assert.ok(p, 'a corner within 8 m');
  assert.ok(Math.abs(p[0] - p[2]) < 1e-6 && p[0] > 3 && p[0] < 5, `the diagonal toward the corner, got ${p}`);
  assert.equal(cornerPoint({ raycast: () => Infinity }, [0, 0, 0]), null, 'open ground has no corner');
  const ai = { feet: [0, 0, 0], collider: lWalls, yaw: 0 };
  assert.deepEqual(stanceTarget({ fight: { stance: 'corners' } }, ai, { target: [0, 0, -3], now: 0 }), p);
  const far = stanceTarget({ fight: { stance: 'keeps-distance' } }, { feet: [0, 0, 2] }, { target: [0, 0, 0], now: 0 });
  assert.ok(Math.abs(Math.hypot(far[0], far[2]) - 10.5) < 1e-9);
  const fl = stanceTarget({ fight: { stance: 'flanks' } }, { feet: [1, 0, 0] }, { target: [0, 0, 0], targetFwd: [0, 0, 1], now: 0 });
  assert.ok(Math.abs(fl[2]) < 1e-9 && Math.abs(Math.abs(fl[0]) - 3.5) < 1e-9, 'beside the target, off its facing');
  assert.equal(stanceTarget({ fight: { stance: 'presses' } }, ai, { target: [0, 0, -3], now: 0 }), null);
  const braced = { _kitBraced: true, yaw: 0 };
  assert.equal(bracedFront({ fight: { stance: 'corners' } }, braced, 0.2), 0.6);
  assert.equal(bracedFront({ fight: { stance: 'corners' } }, braced, Math.PI), 1);
});

test('an enemy with no kit file keeps today\'s random blow pick', () => {
  const ent = { mobileType: 36, level: 12, health: 100, maxHealth: 100, elite: true };
  assert.equal(kitPick({}, ent, { dist: 2, near: true, canThrow: () => true }), undefined);
  assert.deepEqual(blowPool({ feet: [0, 0, 0] }, ent, 2, true, 0, 2), blowShapesOf(ent.mobileType, ent).filter((k) => k !== 'charge' && k !== 'leap'));
});

test('the brain runs a kit combo through its chain: charge, sweep, sweep, then the recovery', () => {
  const previous = getPref('enhancedAI');
  setPref('enhancedAI', false);
  _registryFilesForTest([comboFile()]);
  let now = 0;
  setTacticsClock(() => now);
  const entity = { mobileType: 3201, level: 10, health: 100, maxHealth: 100 };
  const ai = { inSight: true, detected: true, canAct: true, yaw: 0, feet: [0, 0, 0], _dist: 7, stopDistance: 2.25, speed: 4, vitals: () => entity };
  const run = (until, done) => { for (let i = 0; i < 200 && !done(); i++) { now += 0.05; tacticsStep(ai, 0, 7); } assert.ok(done(), until); };
  try {
    noteLocalPlayer([0, 0, 7], [0, 0, -1]);
    tacticsStep(ai, 0, 7);
    assert.equal(ai._tac.blow?.kind, 'charge', 'an always-file fights with the switch off and opens with its charge');
    run('the charge dashes and lands', () => ai._tac.state === 'chain');
    assert.equal(ai._tac.chainShape, 'sweep');
    run('the first sweep winds up', () => ai._tac.state === 'windup');
    assert.equal(ai._tac.blow.kind, 'sweep');
    run('then the second', () => ai._tac.state === 'chain');
    assert.equal(ai._tac.chainShape, 'sweep');
    run('the second sweep winds up', () => ai._tac.state === 'windup');
    run('and lands', () => ai._tac.state !== 'windup');
    assert.equal(ai._tac.kc.combo, null, 'the combo is over');
    assert.ok(Math.abs(ai._tac.blowReady - (now + 1.5)) < 1e-9, 'its recovery is the combo\'s 1.5 s');
  } finally {
    releaseTactics(ai); resetTactics(); setTacticsClock(null); setPref('enhancedAI', previous);
    _registryFilesForTest(null);
  }
});

// ---- Task 4: one bullet pattern library ----
import { PATTERNS, PATTERN_KINDS, patternShots, shotPosition as kitShotPosition } from '../src/bestiary/patterns.js';
import { cromwarkPattern, shotPosition as cromShotPosition, CROMWARK_ORB_RADIUS } from '../src/world/wild/cromwarkPatterns.js';
import { CROMWARK_ROSTER } from '../src/world/wild/cromwarkRoster.js';

test('every pattern: the same seed gives the same shots, a different seed a different pattern', () => {
  assert.deepEqual(PATTERN_KINDS, ['fan', 'spiral', 'ring', 'wall', 'volley']);
  for (const kind of PATTERN_KINDS) {
    const o = { origin: [1, 2, 3], yaw: 0.4, seed: 1234 };
    const a = patternShots(kind, o), b = patternShots(kind, { ...o });
    assert.ok(a.length > 0, kind);
    assert.deepEqual(a, b, `${kind} is seeded`);
    for (const s of a) assert.ok(s.origin.every(Number.isFinite) && Number.isFinite(s.yaw) && s.speed > 0 && s.life > 0, kind);
    if (kind !== 'ring') assert.notDeepEqual(patternShots(kind, { ...o, seed: 99 }), a, `${kind} varies with its seed`);
  }
  assert.equal(patternShots('fan', { origin: [0, 0, 0], yaw: 0, count: 7 }).length, 7);
  assert.equal(patternShots('storm', { origin: [0, 0, 0], yaw: 0 }).length, 0);
  assert.ok(PATTERNS.ring.count > 0);
});

// The Cromwark judge's shots as cromwarkPatterns.js wrote them before the library, copied here to pin the move.
function oldJudgeShots(origin, yaw, elite) {
  const TAU = Math.PI * 2, shots = [];
  const point = (r, a) => [origin[0] + Math.sin(a) * r, origin[1], origin[2] + Math.cos(a) * r];
  const n = elite ? 18 : 14;
  for (let wave = 0; wave < 3; wave++) for (let i = 0; i < n; i++) {
    const a = yaw + i * TAU / n + wave * Math.PI / n;
    shots.push({ origin: point(1.8, a), yaw: a, start: 1.25 + wave * .75, speed: 3.2, life: 4.5, r: CROMWARK_ORB_RADIUS, damage: .045 });
  }
  for (const s of shots) { s.start *= .8; s.speed *= 1.4; s.life *= .8; }
  return shots;
}

test('every Cromwark pattern\'s shots equal the old code\'s, shot for shot', () => {
  for (const p of CROMWARK_ROSTER) for (const elite of [false, true]) for (const yaw of [0, 0.7, -2.1]) {
    const got = cromwarkPattern(p.id, [3, 1, -4], yaw, 2, elite, 8).shots;
    assert.deepEqual(got, p.key === 'judge' ? oldJudgeShots([3, 1, -4], yaw, elite) : [], `${p.key} elite ${elite} yaw ${yaw}`);
  }
  assert.equal(cromShotPosition, kitShotPosition, 'one shotPosition');
});

// ---- Task 5: kit moves and pattern seeds on the wire ----
import { validFoeRecord } from '../src/net/wire.js';
import { blowWire, applyBlowRecord, WIRE_KINDS } from '../src/ai/puppetBlows.js';
import { makeBlow } from '../src/ai/foeBlows.js';
import { kitStampBlow } from '../src/bestiary/kitWire.js';

const blowRec = (extra = {}) => ({ i: 1, wk: 1, wy: 0.5, wl: 400, wo: [1, 0, 2], wn: 3, ...extra });

test('wire.js keeps wm and wz in range and drops bad ones', () => {
  const ok = validFoeRecord(blowRec({ wm: 0, wz: 0xdeadbeef }));
  assert.equal(ok.wm, 0); assert.equal(ok.wz, 0xdeadbeef);
  assert.equal(validFoeRecord(blowRec({ wm: 63 })).wm, 63);
  for (const bad of [{ wm: 64 }, { wm: -1 }, { wm: 1.5 }, { wm: '0' }, { wz: -1 }, { wz: 2 ** 32 }, { wz: 0.5 }]) {
    assert.equal(validFoeRecord(blowRec(bad)), null, JSON.stringify(bad));
  }
  assert.equal(validFoeRecord({ i: 1, wm: 0 }), null, 'a kit move with no blow is refused');
  const old = validFoeRecord(blowRec());
  assert.equal(old.wm, undefined, 'a record without them is unchanged');
});

function patternFile() {
  const f = minimalFile();
  f.slug = 'test-cleaver'; f.id = 3202;
  f.fight.combos = [{ steps: [{ move: 'cleave', pattern: 'fan' }], recover: 1, weight: 1 }];
  return f;
}

test('an older reader without wm still applies wk (a cleave reads as a sweep)', () => {
  _registryFilesForTest([patternFile()]);
  try {
    const ent = { mobileType: 3202 };
    const b = kitStampBlow(makeBlow('cleave', [0, 0, 0], 0.5, 0, null, 'poise'), ent, () => 0.25);
    const ai = { _tac: { state: 'windup', blow: b } };
    const w = blowWire(ai, 0.1);
    assert.equal(WIRE_KINDS[w.wk & 7], 'sweep');
    assert.equal(w.wm, 0);
    assert.equal(w.wz, 0x40000000);
    const { wm, wz, ...older } = w;   // a relay or peer that does not know the fields drops them
    assert.ok(wm === 0 && wz > 0);
    const puppet = {};
    applyBlowRecord(puppet, older, { origin: [0, 0, 0], entity: ent, now: 0.1 });
    assert.equal(puppet._tac.blow.kind, 'sweep', 'the older peer still sees a blow, drawn as a sweep');
  } finally { _registryFilesForTest(null); }
});

test('a puppet given wm and wz draws the same pattern shots as the owner', () => {
  _registryFilesForTest([patternFile()]);
  try {
    const ent = { mobileType: 3202 };
    const b = kitStampBlow(makeBlow('cleave', [4, 0, -2], 1.1, 0, null, 'poise'), ent, () => 0.731);
    const w = blowWire({ _tac: { state: 'windup', blow: b } }, 0.1);
    const rec = validFoeRecord({ i: 9, ...w });
    const puppet = {};
    applyBlowRecord(puppet, rec, { origin: rec.wo, entity: ent, now: 0.1 });
    const pb = puppet._tac.blow;
    assert.equal(pb.kind, 'cleave');
    assert.equal(pb.pattern, 'fan');
    assert.equal(pb.seed, b.seed);
    const shots = (x) => patternShots(x.pattern, { origin: x.origin, yaw: x.yaw, seed: x.seed });
    assert.deepEqual(shots(pb), shots(b));
  } finally { _registryFilesForTest(null); }
});

test('a move fires one pattern wherever the file uses it', () => {
  const f = patternFile();
  f.fight.combos.push({ steps: [{ move: 'cleave', pattern: 'ring' }], recover: 1, weight: 1 });
  assert.ok(enemyProblems(f).includes('pattern'));
});

// ---- Task 6: pictures, frames and code motion ----
import { viewOfFacing, recordFor, pictureFrames, poseFiles, installPictures, picturesFallen, kitArchiveOf } from '../src/bestiary/pictures.js';
import { motionOf } from '../src/bestiary/motion.js';
import { isBackFacing } from '../src/characters/enemyMotor.js';

test('viewOfFacing matches the backstab zone', () => {
  // A viewer all round the enemy: the record the facing math picks shows `back` exactly when a backstab lands.
  for (let deg = 1; deg < 360; deg += 2) {
    const a = deg * Math.PI / 180, viewer = [Math.sin(a) * 5, 0, Math.cos(a) * 5];
    const d = Math.abs(((deg + 540) % 360) - 180), r = d / 45, base = Math.floor(r), frac = r - base;
    const o = frac > 0.5 ? base + 1 : frac < 0.5 ? base : (base % 2 === 0 ? base : base + 1);
    const facing = o > 4 ? 8 - o : o;
    assert.equal(viewOfFacing(facing) === 'back', isBackFacing(0, [0, 0, 0], viewer), `viewer at ${deg} degrees`);
  }
  assert.deepEqual([0, 1, 2, 3, 4].map(viewOfFacing), ['front', 'front', 'side', 'back', 'back']);
});

test('recordFor lays out poses like the Sentinel archive', () => {
  const f = minimalFile();
  assert.deepEqual([0, 1, 2, 3, 4].map((k) => recordFor(f, 'move', k)), [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 4].map((k) => recordFor(f, 'windup', k)), [5, 9]);
  assert.equal(recordFor(f, 'strike', 2), 7);
  assert.equal(recordFor(f, 'hurt', 0), 10);
  assert.equal(recordFor(f, 'idle', 3), 18);
  assert.deepEqual([recordFor(f, 'dead', 0), recordFor(f, 'dead', 4)], [20, 21]);
  const frames = pictureFrames(f);
  assert.equal(frames.length, 27);
  assert.ok(frames.some(([r, fr, p]) => r === 5 && fr === 1 && p === 'art/bestiary/test-brute/strike-front.png'));
  assert.ok(frames.some(([r, , p]) => r === 0 && p === 'art/bestiary/test-brute/idle-front.png'), 'walking is the idle pose');
  assert.equal(new Set(frames.map(([, , p]) => p)).size, 14, 'every pose but the side of the dead is drawn');
  assert.equal(poseFiles(f).length, 15);
  assert.equal(kitArchiveOf(f), 9600);
});

test('motionOf leans into a windup and travels along a charge', () => {
  _registryFilesForTest([minimalFile()]);
  try {
    const foe = (tac, extra = {}) => ({ entity: { mobileType: 3200 }, ai: { yaw: 0, _tac: tac, ...extra } });
    const w = motionOf(foe({ state: 'windup', blow: { start: 0, land: 1 } }), 0.5);
    assert.ok(w.lean < 0 && w.dz < 0 && w.sy < 1, 'the wind-up leans and draws back');
    const s = motionOf(foe({ state: 'engage', landed: { at: 1 } }), 1.05);
    assert.ok(s.dz > 0 && s.lean > 0, 'the strike lunges forward along its facing');
    const d = motionOf(foe({ state: 'dash' }), 2);
    assert.ok(d.lean > 0, 'a charge leans into its travel');
    const walk = motionOf(foe({ state: 'wait' }, { moving: true }), 0.1);
    assert.ok(walk.dy > 0, 'a walk bobs');
    assert.deepEqual(motionOf({ entity: { mobileType: 16 }, ai: { _tac: { state: 'windup', blow: { start: 0, land: 1 } } } }, 0.5),
      { dx: 0, dy: 0, dz: 0, lean: 0, sx: 1, sy: 1 }, 'an enemy with no kit file stays still');
  } finally { _registryFilesForTest(null); }
});

test('a missing image falls back to the base enemy archive', async () => {
  const f = { ...minimalFile(), slug: 'test-missing' };
  const entries = [];
  let fell = null;
  installPictures(f, {
    addVendorTextures: (e) => { entries.push(...e); return e.length; }, registerBillboardXml: () => {},
    root: 'http://local/', fetchBytes: async () => { throw new Error('404'); }, fallBack: (file) => { fell = file.slug; }, probe: false,
  });
  assert.equal(entries.length, 27);
  assert.ok(entries.every((e) => e.archive === 9600));
  await assert.rejects(entries[0].load());
  assert.equal(fell, 'test-missing');
  assert.ok(picturesFallen('test-missing'));
});

// ---- Task 7: seeded slot swaps, populations unchanged ----
import { readFileSync } from 'node:fs';
import { kitSwap, kitSpeciesFor } from '../src/bestiary/swaps.js';
import { collectDungeonEnemies } from '../src/characters/dungeonEnemies.js';
import { grantSpeciesOf } from '../src/net/grantHost.js';
import { GOLDEN_SEEDS, GOLDEN_TYPES, goldenCase, populationKey, populationHash } from './fixtures/dungeonPopulationBlocks.mjs';

/** Runs `fn` with only the Sentinel shipped (the files before the first new enemy). */
const sentinelOnly = (fn) => {
  _registryFilesForTest([registry.bySlug('magebreaker-sentinel')]);
  try { return fn(); } finally { _registryFilesForTest(null); }
};

test('golden: with only the Sentinel file, dungeon populations equal today\'s for 200 seeds x every dungeon type', () => sentinelOnly(() => {
  assert.deepEqual(registry.all().map((f) => f.slug), ['magebreaker-sentinel']);
  const golden = JSON.parse(readFileSync(new URL('./fixtures/dungeonPopulations.json', import.meta.url), 'utf8'));
  assert.equal(golden.rows.length, GOLDEN_SEEDS);
  let sentinels = 0;
  for (let seed = 1; seed <= GOLDEN_SEEDS; seed++) {
    const c = goldenCase(seed);
    const row = GOLDEN_TYPES.map((dungeonType) => {
      const e = collectDungeonEnemies(c.blocks, { locationId: c.locationId, dungeonType, playerLevel: c.playerLevel, alternate: c.alternate });
      sentinels += e.filter((x) => x.mobileType === 3144).length;
      return populationHash(populationKey(e));
    }).join('');
    assert.equal(row, golden.rows[seed - 1], `seed ${seed}`);
  }
  assert.equal(sentinels, golden.sentinels);
}));

test('the Sentinel file reproduces its rule: level >= 7, six species, 10%', () => sentinelOnly(() => {
  const ctx = (playerLevel) => ({ playerLevel, dungeonType: 1 });
  const die = (v) => () => () => v;
  for (const id of [15, 12, 22, 36, 144, 145]) {
    assert.equal(kitSwap(id, ctx(7), die(0.099)), 3144);
    assert.equal(kitSwap(id, ctx(7), die(0.1)), id);
    assert.equal(kitSwap(id, ctx(6), die(0)), id);
  }
  assert.equal(kitSwap(0, ctx(12), () => assert.fail('no die for a species no file names')), 0);
  assert.equal(kitSwap(12, { playerLevel: 12, wild: true }, () => assert.fail('no die outdoors')), 12);
  let salt = null;
  kitSwap(12, ctx(9), (s) => { salt = s; return () => 1; });
  assert.equal(salt, 0x92470a35, 'its old salt');
}));

test('a kit enemy appears only in its places and level band', () => {
  const f = minimalFile();
  f.appears = [{ from: [7], places: { dungeon: [3, 4], region: [17] }, level: [5, 12], chance: 0.5 },
    { from: [7], places: { wild: true, climate: [226] }, level: [5, 12], chance: 0.5, night: true }];
  const files = [f], hit = () => () => 0;
  assert.equal(kitSwap(7, { playerLevel: 6, dungeonType: 3, region: 17 }, hit, files), 3200);
  assert.equal(kitSwap(7, { playerLevel: 6, dungeonType: 5, region: 17 }, hit, files), 7, 'another dungeon type');
  assert.equal(kitSwap(7, { playerLevel: 6, dungeonType: 3, region: 2 }, hit, files), 7, 'another region');
  assert.equal(kitSwap(7, { playerLevel: 13, dungeonType: 3, region: 17 }, hit, files), 7, 'past its level band');
  assert.equal(kitSwap(7, { playerLevel: 6, wild: true, climate: 226, night: true }, hit, files), 3200);
  assert.equal(kitSwap(7, { playerLevel: 6, wild: true, climate: 226, night: false }, hit, files), 7, 'by night only');
  assert.equal(kitSwap(7, { playerLevel: 6, wild: true, climate: 227, night: true }, hit, files), 7, 'another climate');
  assert.equal(kitSwap(7, { playerLevel: 6, dungeonType: 3, region: 17 }, () => () => 0.6, files), 7, 'missed its die');
});

test('grantSpeciesOf includes a kit enemy that can swap into the climate', () => {
  const f = minimalFile();
  f.appears = [{ from: [0], places: { wild: true, climate: [226] }, level: [1, 99], chance: 0.1 }];
  assert.deepEqual(kitSpeciesFor(new Set([0, 3]), 226, [f]), [3200]);
  assert.deepEqual(kitSpeciesFor(new Set([0, 3]), 227, [f]), []);
  assert.deepEqual(kitSpeciesFor(new Set([5]), 226, [f]), []);
  _registryFilesForTest([f]);
  try {
    assert.ok(grantSpeciesOf(226).has(3200), 'a rat slot of that climate may be the kit enemy');
  } finally { _registryFilesForTest(null); }
  assert.ok(!grantSpeciesOf(231).has(3144), 'the Sentinel swaps only in dungeons');
});

// ---- Task 8: the Sentinel lives in the kit ----
import { installBestiary, kitRow } from '../src/bestiary/install.js';
import { blowCooldown } from '../src/ai/tells.js';
import { bossStrike } from '../src/characters/bossTraits.js';
import { corpseTextureOf } from '../src/characters/corpseMarker.js';
import { MobileUnit } from '../src/characters/mobileUnit.js';
import { chargeRecordOf } from '../src/bestiary/pictures.js';
import { foeStatsRefusal, FOE_BOUND_ROWS as BOUND_ROWS } from '../src/net/foeBounds.js';
import { STAFF_ENEMY_ROSTER } from '../src/net/staffEvent/staffEnemyRoster.js';
import { enemyDisplayName } from '../src/characters/enemyBasics.js';
import { throwsBlows } from '../src/ai/foeBlows.js';

test('each value the Sentinel\'s old code used equals what the kit gives', () => {
  installBestiary();
  const S = registry.bySlug('magebreaker-sentinel');
  assert.equal(S.id, 3144);
  assert.deepEqual(enemyProblems(S, ctx()), []);
  const row = ENEMY_BASICS[3144];
  assert.equal(enemyDisplayName(3144), 'Magebreaker Sentinel');
  assert.deepEqual([row.level, row.minHealth, row.maxHealth, row.minDamage, row.maxDamage, row.armorValue, row.weight, row.lootTableKey],
    [10, 85, 110, 7, 16, 2, 40, 'B']);
  assert.deepEqual([row.maleTexture, row.femaleTexture, row.corpseTexture.archive, row.corpseTexture.record, row.hasIdle], [9949, 9949, 9949, 22, true]);
  assert.deepEqual(row.primaryAttackAnimFrames, [0, 0, -1, 1, 1]);
  assert.deepEqual(kitRow(S).primaryAttackAnimFrames, [0, 0, -1, 1, 1]);
  const ent = { mobileType: 3144, level: 10 };
  assert.deepEqual([...blowShapesOf(3144, ent)], ['sweep', 'slam', 'ring', 'charge']);
  assert.ok(throwsBlows(ent));
  for (const r of [0, 0.25, 1]) assert.equal(blowCooldown(ent, r), 2.6 + 1.4 * r);
  assert.equal(bossStrike(ent, 40, { kind: 'spell', element: 2 }).damage, 12, 'spell share 0.5 and 50% Spell Armor, at the 70% cap');
  assert.equal(bossStrike(ent, 40, { kind: 'melee' }).damage, 40);
  assert.equal(chargeRecordOf(S, { state: 'windup', blow: { kind: 'charge' } }, 0), 20);
  assert.equal(chargeRecordOf(S, { state: 'dash' }, 0), 21);
  assert.equal(chargeRecordOf(S, { state: 'windup', blow: { kind: 'sweep' } }, 0), null);
  assert.equal(corpseTextureOf({ mobileType: 3144, ai: { yaw: 0 } }).record, 22);
  assert.equal(corpseTextureOf({ mobileType: 3144, ai: { yaw: Math.PI } }).record, 23);
  assert.equal(new MobileUnit(3144, row, () => 1, Math.random, 'male', {}).chargeMotor != null, true);
  assert.equal(MobileUnit.resolveGender('female', row, 3144), 'male');
  assert.deepEqual(BOUND_ROWS.get(3144), [110, 10, 10]);
  assert.equal(foeStatsRefusal({ t: 3144, k: 110 }, { lane: 'dungeon' }), null);
  assert.ok(STAFF_ENEMY_ROSTER.some((e) => e.id === 3144 && e.name === 'Magebreaker Sentinel' && e.family === 'Special'));
});

// ---- Task 9: ids, bounds and switches across client, relay and builder ----
import { poiDocProblems } from '../src/poi/poiLaw.js';
import { poiV2Example } from './poiV2Examples.mjs';
import { FOES as POI_DM_FOES, foeName } from '../src/poi/poiDmEdit.js';
import { GrantPart } from '../server/src/world/grant.js';
import { _registrySwitchForTest } from '../src/bestiary/registry.js';
import { KIT_NAME_TEXT, kitEnemyName } from '../src/bestiary/kitNames.js';

test('a POI accepts a kit id in the kit ranges, and refuses one outside them', () => {
  const foeCodes = (id) => { const d = poiV2Example(); d.encounters[0].spawns[0].foe = id; return poiDocProblems(d).filter((p) => p.code === 'foe'); };
  for (const id of [3144, 3200, 3583]) assert.deepEqual(foeCodes(id), [], `id ${id}`);
  for (const id of [3143, 3145, 3199, 3584]) assert.equal(foeCodes(id).length, 1, `id ${id}`);
  assert.ok(POI_DM_FOES.some((f) => f.id === 3144 && f.name === 'Magebreaker Sentinel'));
  assert.deepEqual(POI_DM_FOES.filter((f) => f.id >= 3200).map((f) => f.id), registry.all().filter((f) => f.id >= 3200 && registry.on(f) && !f.boss).map((f) => f.id), 'the DM picker lists only files that exist, are on, and are not hidden bosses');
  assert.equal(foeName(3144), 'Magebreaker Sentinel');
});

test('foe bounds and the relay hold a kit enemy to its file, and refuse what no file names', () => {
  assert.equal(foeStatsRefusal({ t: 3144, k: 110 }, { lane: 'street' }), null);
  assert.ok(foeStatsRefusal({ t: 3144, k: 1e7 }, { lane: 'any' }), 'refused above its bounds');
  assert.deepEqual(foeStatsRefusal({ t: 3300, k: 5 }), { t: 3300, k: 5, mx: 0 }, 'a kit id with no file');
  const room = Object.assign(Object.create(GrantPart.prototype), {});
  const data = { f: [{ i: 1, t: 3144, k: 110 }, { i: 2, t: 3144, k: 1e7 }, { i: 3, t: 3301, k: 4 }] };
  assert.deepEqual(room._foesBounded({ key: 'cell:1' }, data, 'own').f.map((r) => r.i), [1]);
  _registrySwitchForTest('magebreaker-sentinel', false);
  try {
    assert.ok(foeStatsRefusal({ t: 3144, k: 50 }), 'a switched-off file is no enemy');
    assert.deepEqual(room._foesBounded({ key: 'cell:1' }, { f: [{ i: 1, t: 3144, k: 50 }] }, 'own').f, []);
  } finally { _registrySwitchForTest('magebreaker-sentinel', null); }
});

test('a switched-off file never swaps in, nor stands in a wild slot', () => {
  const S = registry.bySlug('magebreaker-sentinel');
  const ctx0 = { playerLevel: 12, dungeonType: 0 };
  assert.equal(kitSwap(15, ctx0, () => () => 0), 3144);
  _registrySwitchForTest('magebreaker-sentinel', false);
  try {
    assert.equal(kitSwap(15, ctx0, () => () => 0), 3200, 'the next file in registry order rolls');
    _registrySwitchForTest('rattler', false);
    assert.equal(kitSwap(15, ctx0, () => () => 0), 15);
    assert.deepEqual(kitSpeciesFor(new Set(S.appears[0].from), 0, [{ ...S, appears: [{ ...S.appears[0], places: { wild: true } }] }]), []);
  } finally { _registrySwitchForTest('magebreaker-sentinel', null); _registrySwitchForTest('rattler', null); }
});

test('every kit file has its name line for the translators', () => {
  for (const f of registry.all()) {
    assert.ok(KIT_NAME_TEXT[f.slug], `${f.slug} needs a line in bestiary/kitNames.js`);
    assert.equal(kitEnemyName(f.id), f.name);
  }
  assert.equal(kitEnemyName(3300), null);
});

// ---- Task 11: the staff Bestiary page ----
import { bestiaryEntries } from '../src/bestiary/entries.js';
import { DEX_ENEMY_IDS } from '../src/mods/enemyExpansion/dexIds.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { monsterOf } from '../src/tools/staffCommandsHost.js';

test('the bestiary lists every classic, Expansion and kit enemy once each', () => {
  const entries = bestiaryEntries();
  const ids = entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'once each');
  for (const id of Object.values(MOBILE_TYPES)) if (ENEMY_BASICS[id]) assert.ok(ids.includes(id), `classic ${id}`);
  for (const id of DEX_ENEMY_IDS) assert.ok(ids.includes(id), `expansion ${id}`);
  for (const f of registry.all()) assert.ok(ids.includes(f.id), `kit ${f.slug}`);
  const S = entries.find((e) => e.id === 3144);
  assert.equal(S.source, 'kit');
  assert.equal(S.family, 'Monsters');
  assert.ok(S.pictures.length > 0 && S.combos.length === 4 && S.places.length === 1);
  assert.ok(entries.find((e) => e.id === 0).places.includes('Crypt'));
});

test('/spawn knows a kit enemy by its name', () => {
  assert.deepEqual(monsterOf('Magebreaker Sentinel'), ['MagebreakerSentinel', 3144]);
  assert.deepEqual(monsterOf('3144'), ['MagebreakerSentinel', 3144]);
});

// ---- Task 12: the Rattler ----
import { blowField } from '../src/render/foeTelegraph.js';
import { applyMotion } from '../src/bestiary/motion.js';
import { kitReaches, kitKeeps, isRangedMove } from '../src/bestiary/kitTactics.js';
import { CROMWARK_FOE_TINT } from '../src/world/wild/cromwark.js';

test('the Rattler passes the law and the check, on the Skeletal Warrior\'s own sprites', () => {
  const R = registry.bySlug('rattler');
  assert.equal(R.id, 3200);
  assert.deepEqual(enemyProblems(R, { moves: new Set(Object.keys(MOVES)), patterns: new Set(PATTERN_KINDS), hooks: new Set(['tarnishedSword']) }), []);
  const row = kitRow(R), skel = ENEMY_BASICS[15];
  assert.equal(row.maleTexture, skel.maleTexture);
  assert.deepEqual(row.corpseTexture, skel.corpseTexture);
  assert.deepEqual(row.primaryAttackAnimFrames, skel.primaryAttackAnimFrames);
  assert.ok(row.level > skel.level, 'slightly higher level than a Skeletal Warrior');
  assert.deepEqual([row.minHealth, row.maxHealth, row.lootTableKey], [30, 75, 'H']);
  assert.equal(kitArchiveOf(R), null);
  assert.deepEqual(pictureFrames(R), []);
  assert.equal(installPictures(R, { addVendorTextures: () => assert.fail('no art of its own'), registerBillboardXml: () => assert.fail('no scale'), root: 'http://x/', fallBack: () => assert.fail() }).frames, 0);
  assert.ok(enemyProblems({ ...R, pictures: { mode: 'base', wash: [0.5, 3, 1] } }).includes('pictures'));
  assert.ok(enemyProblems({ ...R, pictures: { mode: 'base', dye: 2 } }).includes('pictures'));
  assert.deepEqual(monsterOf('rattler'), ['Rattler', 3200]);
  assert.equal(kitEnemyName(3200), 'Rattler');
});

test('Rattlers stand only where Skeletal Warriors stood, and every other slot is as it was', () => {
  let rattlers = 0, warriors = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const c = goldenCase(seed);
    for (const dungeonType of GOLDEN_TYPES) {
      const run = () => collectDungeonEnemies(c.blocks, { locationId: c.locationId, dungeonType, playerLevel: c.playerLevel, alternate: c.alternate });
      const before = sentinelOnly(run), after = run();
      assert.equal(after.length, before.length);
      after.forEach((e, i) => {
        if (e.mobileType === 3200) { rattlers++; assert.equal(before[i].mobileType, 15, 'a Rattler takes a Skeletal Warrior\'s slot'); } else assert.deepEqual(e, before[i]);
      });
      warriors += before.filter((e) => e.mobileType === 15 && !e.fixed).length;
    }
  }
  assert.ok(rattlers > 0 && rattlers < warriors, `${rattlers} Rattlers of ${warriors} random Skeletal Warrior slots`);
});

test('a hurl is thrown from range down a clear line, strikes nothing itself and fires its fan', () => {
  assert.ok(isRangedMove('hurl') && !isRangedMove('aimed'));
  assert.equal(classicOf('hurl'), 'aimed');
  assert.equal(MOVE_WIRE.indexOf('hurl'), 1, 'appended after cleave');
  const ai = { feet: [0, 0, 0], inSight: true, collider: { raycast: () => Infinity } };
  assert.ok(kitReaches(ai, 'hurl', 10, 0, 10));
  assert.ok(!kitReaches(ai, 'hurl', 2, 0, 2) && !kitReaches(ai, 'hurl', 15, 0, 15), 'inside 3 m or past 14 m');
  assert.ok(!kitReaches({ ...ai, collider: { raycast: () => 4 } }, 'hurl', 10, 0, 10), 'a wall between');
  assert.ok(!kitReaches({ ...ai, inSight: false }, 'hurl', 10, 0, 10));
  assert.ok(!kitReaches(ai, 'sweep', 10, 0, 10));
  const b = makeBlow('hurl', [0, 0, 0], 0, 0, null, 'poise'); b.ahead = 10;
  assert.equal(inBlow(b, 0, 5), false, 'the lane is a warning, the shots do the harm');
  assert.ok(blowField('hurl', 0, 5, 10).inside && !blowField('hurl', 1, 5, 10).inside);
  assert.ok(kitKeeps({ mobileType: 3200 }) && !kitKeeps({ mobileType: 3144 }) && !kitKeeps({ mobileType: 15 }));
  const R = registry.bySlug('rattler');
  const s = kitStampBlow(makeBlow('hurl', [0, 0, 0], 0, 0, null, 'poise'), { mobileType: 3200 }, () => 0.5);
  assert.equal(s.pattern, 'fan');
  const w = blowWire({ _tac: { state: 'windup', blow: Object.assign(s, { ahead: 10 }) } }, 0.1);
  const puppet = {};
  applyBlowRecord(puppet, validFoeRecord({ i: 4, ...w }), { origin: [0, 0, 0], entity: { mobileType: R.id }, now: 0.1 });
  assert.equal(puppet._tac.blow.kind, 'hurl');
  assert.equal(puppet._tac.blow.ahead, 10);
  assert.equal(puppet._tac.blow.seed, s.seed);
});

test('the Rattler circles its target at the keep-distance ring, and a wall turns it about', () => {
  const R = registry.bySlug('rattler');
  const ai = { feet: [10, 0, 0], collider: { raycast: () => Infinity } };
  const p = stanceTarget(R, ai, { target: [0, 0, 0], now: 0 });
  assert.ok(Math.abs(Math.hypot(p[0], p[2]) - 10.5) < 1e-9, 'on the ring');
  const a0 = Math.atan2(10, 0), a1 = Math.atan2(p[0], p[2]);
  assert.ok(Math.abs(Math.abs(a1 - a0) - 0.45) < 1e-9, 'a step round it');
  const dir = ai._kitOrbit.dir;
  const walled = { feet: [10, 0, 0], collider: { raycast: () => 1 }, _kitOrbit: { dir, flipAt: -Infinity } };
  stanceTarget(R, walled, { target: [0, 0, 0], now: 5 });
  assert.equal(walled._kitOrbit.dir, -dir);
  stanceTarget(R, walled, { target: [0, 0, 0], now: 5.5 });
  assert.equal(walled._kitOrbit.dir, -dir, 'not again so soon');
  const near = { feet: [2, 0, 0], collider: { raycast: () => Infinity } };
  const q = stanceTarget(R, near, { target: [0, 0, 0], now: 0 });
  assert.ok(Math.hypot(q[0], q[2]) > 10, 'a target that closes in is walked away from');
});

test('the Rattler is washed blue, unless the host washed it already', () => {
  const R = registry.bySlug('rattler');
  const f = { entity: { mobileType: 3200 }, ai: { yaw: 0, _tac: { state: 'wait' } } };
  const batch = { origin: [1, 2, 3] };
  applyMotion(batch, f, 0);
  assert.deepEqual(batch.tint, R.pictures.wash);
  assert.equal(batch.dye, 0.65);
  assert.deepEqual(batch.origin, [1, 2, 3], 'no code motion in base mode');
  const blighted = { origin: [0, 0, 0], tint: CROMWARK_FOE_TINT };
  applyMotion(blighted, f, 0);
  assert.equal(blighted.tint, CROMWARK_FOE_TINT);
  const plain = { origin: [0, 0, 0] };
  applyMotion(plain, { entity: { mobileType: 15 } }, 0);
  assert.equal(plain.tint, undefined);
});

test('the brain: a Rattler at 10 m hurls without closing in, never overreaches, then circles', () => {
  let now = 1000;   // past every blow the tests before it left live
  setTacticsClock(() => now);
  const entity = { mobileType: 3200, level: 11, health: 60, maxHealth: 60 };
  const ai = { inSight: true, detected: true, canAct: true, yaw: 0, feet: [0, 0, 0], _dist: 10, stopDistance: 2.25, speed: 4, vitals: () => entity,
    collider: { raycast: () => Infinity } };
  const step = () => { now += 0.05; tacticsStep(ai, 0, 10); };
  try {
    noteLocalPlayer([0, 0, 10], [0, 0, -1]);
    tacticsStep(ai, 0, 10);
    assert.equal(ai._tac.blow?.kind, 'hurl', 'thrown from 10 m');
    assert.equal(ai._tac.blow.ahead, 10, 'its lane runs to the target');
    assert.equal(ai._tac.blow.pattern, 'fan');
    const states = new Set();
    for (let i = 0; i < 200 && (ai._tac.state === 'windup' || ai._tac.state === 'chain'); i++) { step(); states.add(ai._tac.state); }
    assert.ok(!states.has('overreach'), `no overreach after a hurl (${[...states]})`);
    assert.ok(ai._tac.landed?.blow?.kind === 'hurl');
    for (let i = 0; i < 20 && !ai.moving; i++) step();   // it turns toward its path first
    assert.ok(ai.moving && ai._tacDir, 'it walks between hurls');
    assert.ok(ai._tac.state !== 'windup', 'and waits out its cooldown');
    const [dx, dz] = ai._tacDir;
    assert.ok(Math.abs(dz) < 0.5, `round the target, not toward it (dir ${dx.toFixed(2)}, ${dz.toFixed(2)})`);
    // A swing's recovery does not walk it in to the melee ring: it keeps circling.
    ai._tac.state = 'recover'; ai._tac.until = now + 5; ai._tacDir = null; ai.moving = false;
    for (let i = 0; i < 20 && !ai.moving; i++) step();
    assert.equal(ai._tac.state, 'recover');
    assert.ok(ai.moving && ai._tacDir && Math.abs(ai._tacDir[1]) < 0.5, `it circles while it recovers (${ai._tacDir})`);
  } finally {
    releaseTactics(ai); resetTactics(); setTacticsClock(null);
  }
});

test('a kit enemy\'s career carries its own name (the foe bar reads it); its base\'s keeps its own', async (t) => {
  const { existsSync, readFileSync } = await import('node:fs');
  const bsa = `${process.env.ARENA2_PATH ?? '/home/claude/dfdata/arena2'}/MONSTER.BSA`;
  if (!existsSync(bsa)) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const { customCareerTemplate } = await import('../src/characters/customEnemies.js');
  const { loadMonsterCareer } = await import('../src/characters/enemyEntity.js');
  installBestiary();
  const fetchBytes = async () => new Uint8Array(readFileSync(bsa));
  const career = await customCareerTemplate(3200).load(fetchBytes);
  const base = await loadMonsterCareer(15, fetchBytes);
  assert.equal(career.name, 'Rattler');
  assert.notEqual(base.name, 'Rattler');
});

test('a kit enemy is a monster or a class by its file, never by its id\'s bit 128', async () => {
  const { isClassEnemyId, enemyEntityType, enemyLevelOf } = await import('../src/characters/enemyBasics.js');
  installBestiary();
  assert.equal(3200 & 128, 128, 'the Rattler\'s id carries the classic class bit');
  assert.equal(isClassEnemyId(3200), false);
  assert.equal(enemyEntityType(3200), 'monster');
  assert.equal(enemyLevelOf(3200, 1), 11, 'its own level, not the player\'s');
  assert.equal(isClassEnemyId(141), true, 'classic classes keep their bit');
  assert.equal(isClassEnemyId(384), true, 'and the Expansion\'s');
  assert.equal(isClassEnemyId(270), false);
});

test('a pattern\'s orb loads during the wind-up, so a fan\'s first shots are drawn', async () => {
  const { createKitShots, KIT_SHOT_ARCHIVE } = await import('../src/bestiary/kitShots.js');
  const textures = new Set(), made = [];
  const renderer = { textures, createBillboardBatch: (a) => { const b = { archive: a }; made.push(b); return b; } };
  let asked = 0;
  const kit = createKitShots({ collider: { raycast: () => Infinity }, hurt: () => {}, renderer,
    getTexture: async () => { asked++; return { getSize: () => ({ width: 24 }) }; },
    uploadRecordFrame: (a, r, fr) => textures.add(`${a}_${r}#${fr}`) });
  const blow = { kind: 'hurl', pattern: 'fan', seed: 7, origin: [0, 0, 0], yaw: 0, key: 'other' };
  const f = { ai: { _tac: { state: 'windup', blow } }, dead: false };
  kit.begin(0.05, [f]); kit.frame(f, [0, 0, 30]);
  assert.equal(asked, 1, 'the wind-up asks for the orb');
  await new Promise((r) => setTimeout(r, 0));
  f.ai._tac = { state: 'engage', blow: null, landed: { blow, at: 0 } };
  kit.begin(0.05, [f]); kit.frame(f, [0, 0, 30]);
  assert.equal(kit.batches().length, 5, 'the landing frame draws all five orbs');
  assert.ok(made.every((b) => b.archive === KIT_SHOT_ARCHIVE));
});

// ---- Part C: hidden bosses ----
import { wakingHolds, wakingOk, wakingNames, WAKING_WEATHER, hourIn, moonShows } from '../src/bestiary/waking.js';
import { inArena, atSite, phaseAt, hazardsDue, siteDistance, NATIVE_PER_M } from '../src/bestiary/arena.js';
import { phasedFile, kitFileOf } from '../src/bestiary/registry.js';

export function hiddenBoss(over = {}) {
  return {
    ...minimalFile(), slug: 'test-boss', id: 3456, name: 'Test Boss', appears: [],
    body: { level: [20, 20], health: [3000, 3000], damage: [20, 60], armor: 0, weight: 2000 },
    boss: {
      kind: 'hidden',
      site: { dungeon: { mapId: 1234, block: 'N0000005.RDB', at: [10, 0, 20] } },
      waking: { all: [{ atSite: true }, { hour: [22, 3] }, { any: [{ weather: ['rain', 'thunder'] }, { moon: 'full' }] }] },
      clues: [{ kind: 'rumour', ref: 'Daggerfall', text: 'They say the bells ring under the lake at night.' }],
      arena: { r: 14, hazards: [{ kind: 'water', every: 10 }, { kind: 'rocks', every: 15, r: 3 }] },
      phases: [{ below: 0.66, stance: 'circles' }, { below: 0.33, combos: [{ steps: [{ move: 'hurl', pattern: 'ring' }], recover: 1, weight: 1 }], adds: [{ slug: 'rattler', n: 2 }] }],
      rewards: { item: 'testBossItem', trophy: 'test-boss-skull', title: 'Bell-Breaker', plaque: 'First to silence the bells' },
      ...over,
    },
  };
}
const bossCtx = () => ({ ...ctx(), hooks: new Set(['testBossItem']), slugs: new Set(['rattler', 'test-boss']) });

test('a hidden boss file passes, and each of its parts is checked', () => {
  assert.deepEqual(enemyProblems(hiddenBoss(), bossCtx()), []);
  const refused = (over, code) => assert.ok(enemyProblems(hiddenBoss(over), bossCtx()).includes(code), `${JSON.stringify(over)} -> ${code}`);
  refused({ kind: 'roaming' }, 'boss');
  refused({ site: { dungeon: { mapId: 0, block: 'N0000005.RDB', at: [0, 0, 0] } } }, 'boss-site');
  refused({ site: { wild: { at: [10, 10] } } }, 'boss-site');
  refused({ waking: { hour: [22, 25] } }, 'boss-waking');
  refused({ waking: { weather: ['acid'] } }, 'boss-waking');
  refused({ waking: { all: [] } }, 'boss-waking');
  refused({ clues: [] }, 'boss-clues');
  refused({ clues: [{ kind: 'dream', ref: 'x' }] }, 'boss-clues');
  refused({ arena: { r: 2 } }, 'boss-arena');
  refused({ arena: { r: 10, hazards: [{ kind: 'lava', every: 5 }] } }, 'boss-arena');
  refused({ phases: [{ below: 0.3 }, { below: 0.6 }] }, 'boss-phases');
  refused({ phases: [{ below: 0.5, adds: [{ slug: 'nobody', n: 1 }] }] }, 'boss-phases');
  refused({ rewards: { item: 'testBossItem', trophy: 'x-y', title: '' } }, 'boss-rewards');
  refused({ rewards: { item: 'unknownHook', trophy: 'x-y', title: 'T' } }, 'boss-rewards');
  assert.ok(enemyProblems({ ...hiddenBoss(), appears: minimalFile().appears }, bossCtx()).includes('appears'), 'a hidden boss never swaps in');
  assert.deepEqual(enemyProblems(hiddenBoss({ site: { wild: { at: [500 * 32768, 200 * 32768], r: 40 } } }), bossCtx()), []);
});

test('waking: every condition, and all/any combined', () => {
  const ctxAt = (o = {}) => ({ atSite: true, hour: 23.5, weather: 'rain', moon: 2, carries: (k) => k === 'bell-rope', uses: (k) => k === 'altar', questStep: (s) => s === 'heard-bells', ...o });
  assert.equal(wakingHolds({ atSite: true }, ctxAt()), true);
  assert.equal(wakingHolds({ atSite: true }, ctxAt({ atSite: false })), false);
  assert.equal(wakingHolds({ hour: [22, 3] }, ctxAt()), true, 'wraps past midnight');
  assert.equal(wakingHolds({ hour: [22, 3] }, ctxAt({ hour: 2.9 })), true);
  assert.equal(wakingHolds({ hour: [22, 3] }, ctxAt({ hour: 4 })), false);
  assert.equal(wakingHolds({ hour: [9, 17] }, ctxAt({ hour: 17.99 })), true, 'whole hours, both ends');
  assert.equal(wakingHolds({ hour: [9, 17] }, ctxAt({ hour: 8.99 })), false);
  assert.equal(wakingHolds({ weather: ['rain', 'thunder'] }, ctxAt()), true);
  assert.equal(wakingHolds({ weather: ['snow'] }, ctxAt()), false);
  assert.equal(wakingHolds({ weather: ['snow'] }, ctxAt({ weather: null })), false);
  for (const [face, yes, no] of [['full', 4, 3], ['new', 0, 1], ['waxing', 2, 4], ['waning', 6, 0]]) {
    assert.equal(wakingHolds({ moon: face }, ctxAt({ moon: yes })), true, face);
    assert.equal(wakingHolds({ moon: face }, ctxAt({ moon: no })), false, face);
  }
  assert.equal(moonShows('full', -1), false, 'no moon (LUNAR_PHASES.None)');
  assert.equal(wakingHolds({ carries: 'bell-rope' }, ctxAt()), true);
  assert.equal(wakingHolds({ carries: 'lute' }, ctxAt()), false);
  assert.equal(wakingHolds({ uses: 'altar' }, ctxAt()), true);
  assert.equal(wakingHolds({ uses: 'altar' }, { atSite: true }), false, 'no reader, no use');
  assert.equal(wakingHolds({ questStep: 'heard-bells' }, ctxAt()), true);
  assert.equal(wakingHolds({ questStep: 'other' }, ctxAt()), false);
  const tree = hiddenBoss().boss.waking;
  assert.equal(wakingHolds(tree, ctxAt()), true);
  assert.equal(wakingHolds(tree, ctxAt({ weather: 'sunny' })), false, 'any: neither branch');
  assert.equal(wakingHolds(tree, ctxAt({ weather: 'sunny', moon: 4 })), true, 'any: the other branch');
  assert.equal(wakingHolds(tree, ctxAt({ hour: 12 })), false, 'all: one fails');
  assert.equal(wakingHolds({ all: [] }, ctxAt()), false, 'an empty all never holds');
  assert.equal(wakingHolds({ bogus: 1 }, ctxAt()), false);
  assert.equal(wakingOk({ atSite: true, hour: [1, 2] }), false, 'one condition a node');
  assert.equal(wakingOk({ all: [{ all: [{ all: [{ all: [{ all: [{ atSite: true }] }] }] }] }] }), false, 'too deep');
  assert.deepEqual(wakingNames({ all: [{ uses: 'altar' }, { any: [{ uses: 'bell' }, { carries: 'rope' }] }] }, 'uses'), ['altar', 'bell']);
  assert.equal(hourIn([0, 23], 23.99), true);
});

test('the waking\'s weather names are the game\'s', async () => {
  const { WEATHER_TYPES } = await import('../src/world/weather.js');
  assert.deepEqual([...WAKING_WEATHER], [...WEATHER_TYPES]);
});

test('phaseAt at each threshold', () => {
  const b = hiddenBoss().boss;
  assert.equal(phaseAt(b, 1), 0);
  assert.equal(phaseAt(b, 0.66), 0, 'at the threshold is not below it');
  assert.equal(phaseAt(b, 0.659), 1);
  assert.equal(phaseAt(b, 0.33), 1);
  assert.equal(phaseAt(b, 0.32), 2);
  assert.equal(phaseAt(b, 0), 2);
  assert.equal(phaseAt({}, 0.1), 0, 'no phases');
});

test('inArena and atSite: a dungeon block, one floor, and the wilds in native units', () => {
  const b = hiddenBoss().boss;
  const here = (at, mapId = 1234) => ({ mapId, at });
  assert.equal(inArena(b.site, b.arena, here([10, 0, 20])), true);
  assert.equal(inArena(b.site, b.arena, here([10 + 13.9, 1, 20])), true);
  assert.equal(inArena(b.site, b.arena, here([10 + 14.1, 0, 20])), false);
  assert.equal(inArena(b.site, b.arena, here([10, 5, 20])), false, 'a floor above');
  assert.equal(inArena(b.site, b.arena, here([10, 0, 20], 999)), false, 'another dungeon');
  assert.equal(inArena(b.site, b.arena, null), false);
  const w = { wild: { at: [1000, 2000], r: 40 } };
  assert.equal(siteDistance(w, { at: [1000 + 20 * NATIVE_PER_M, 2000] }), 20);
  assert.equal(inArena(w, b.arena, { at: [1000 + 13 * NATIVE_PER_M, 2000] }), true);
  assert.equal(inArena(w, b.arena, { at: [1000 + 15 * NATIVE_PER_M, 2000] }), false);
  assert.equal(atSite(w, b.arena, { at: [1000 + 39 * NATIVE_PER_M, 2000] }), true, 'the site\'s own radius');
  assert.equal(atSite(b.site, b.arena, here([10, 0, 33])), true, 'a dungeon site is its arena');
});

test('hazards fall due on their beat', () => {
  const a = hiddenBoss().boss.arena;
  assert.deepEqual(hazardsDue(a, 9.9, 10.1).map((h) => h.kind), ['water']);
  assert.deepEqual(hazardsDue(a, 29.9, 30.0).map((h) => h.kind), ['water', 'rocks']);
  assert.deepEqual(hazardsDue(a, 10.1, 11), []);
  assert.deepEqual(hazardsDue(a, 5, 5), []);
});

test('a boss fights as its phase: the phase\'s stance and combos over its own', () => {
  const f = hiddenBoss();
  _registryFilesForTest([f]);
  try {
    assert.equal(kitFileOf({ mobileType: 3456 }).fight.stance, 'presses');
    assert.equal(kitFileOf({ mobileType: 3456, kitPhase: 1 }).fight.stance, 'circles');
    const p2 = kitFileOf({ mobileType: 3456, kitPhase: 2 });
    assert.equal(p2.fight.stance, 'presses', 'phase 2 names no stance');
    assert.equal(p2.fight.combos[0].steps[0].move, 'hurl');
    assert.equal(phasedFile(f, 2), p2, 'one view a phase');
    assert.equal(kitFileOf(3456), f, 'a type alone is the file');
  } finally { _registryFilesForTest(null); }
});

test('the boss host: looks, wakes when the waking holds, stands the boss as owner, phases, adds, hazards, the kill', async () => {
  const { createBossHost } = await import('../src/bestiary/bossHost.js');
  const boss = hiddenBoss({ site: { dungeon: { mapId: 77, block: 'N0000005.RDB', at: [10, 0, 20] } } });
  let clock = 1_000_000;
  const sent = [], said = [], spawned = [], hurt = [], found = [];
  let feet = [100 + 10, 0, 200 + 20], holds = true;
  const host = createBossHost({
    files: () => [boss], now: () => clock,
    place: () => ({ mode: 'dungeon', mapId: 77, blockOrigin: (b) => (b === 'N0000005.RDB' ? [100, 0, 200] : null),
      toSite: (p) => ({ mapId: 77, at: [p[0] - 100, p[1], p[2] - 200] }), toScene: () => null }),
    feet: () => feet,
    wakingCtx: () => ({ hour: holds ? 23 : 12, weather: 'rain', moon: 0 }),
    send: (w) => { sent.push(w); return true; }, me: () => 'peer-a',
    spawn: async (id, at) => { const f = { mobileType: id, ai: { feet: at }, entity: { mobileType: id, health: 3000, maxHealth: 3000 }, dead: false }; spawned.push(f); return f; },
    hurt: (s) => hurt.push(s), say: (s) => said.push(s), found: (slug) => found.push(slug),
  });
  _registryFilesForTest([boss, ...registry.all()]);
  try {
    host.tick();
    assert.deepEqual(sent.shift(), { t: 'bw', s: 'test-boss', w: 0, c: [110, 0, 220] }, 'first a look, with the arena centre');
    assert.deepEqual(found, ['test-boss'], 'standing in the arena finds the site');
    host.heard({ t: 'bw', s: 'test-boss', st: 'asleep' });
    holds = false; clock += 600; host.tick();
    assert.equal(sent.length, 0, 'no wake while the waking does not hold');
    holds = true; clock += 600; host.tick();
    assert.equal(sent.shift()?.w, 1, 'a wake ask once it holds');
    clock += 600; host.tick();
    assert.equal(sent.length, 0, 'not again inside BOSS_WAKE_MS');
    host.heard({ t: 'bw', s: 'test-boss', ok: true, owner: 'peer-a', ag: 0 });
    assert.match(said.pop(), /wakes/);
    clock += 600; host.tick(); await Promise.resolve(); await Promise.resolve();
    assert.equal(spawned.length, 1, 'the owner stands the boss');
    assert.deepEqual(spawned[0].ai.feet, [110, 0, 220]);
    clock += 600; host.tick();
    assert.equal(sent.length, 0, 'no number yet: nothing to tell');
    spawned[0]._ownSeq = 7; clock += 600; host.tick();
    assert.deepEqual(sent.shift(), { t: 'bw', s: 'test-boss', w: 2, i: 7 }, 'the boss\'s number, once it has one');
    clock += 600; host.tick();
    assert.equal(sent.length, 0, 'told once');
    const e = spawned[0].entity;
    e.health = 1500; clock += 600; host.tick();
    assert.equal(e.kitPhase, 1, 'below 0.66: phase 1');
    e.health = 900; clock += 600; host.tick(); await Promise.resolve();
    assert.equal(e.kitPhase, 2);
    assert.deepEqual(spawned.slice(1).map((f) => f.mobileType), [3200, 3200], 'phase 2 calls two Rattlers');
    clock = 1_000_000 + 1800 + 10_000; host.tick();
    assert.ok(hurt.length >= 1 && said.some((s) => /water/.test(s)), 'the water hazard on its beat');
    spawned[0].dead = true; clock += 600; host.tick();
    assert.deepEqual(sent.pop(), { t: 'bk', s: 'test-boss' }, 'the owner tells the kill');
    assert.equal(host.siteState('test-boss').state, 'asleep');
    assert.equal(host.heard({ t: 'bk', s: 'test-boss', rc: 'z1.x.y' }), 'z1.x.y', 'a receipt is handed back to claim');
    feet = [500, 0, 500]; host.heard({ t: 'bw', s: 'test-boss', why: 'awake', owner: 'peer-b', ag: 4000 });
    const before = sent.length; clock += 600; host.tick();
    assert.equal(sent.length, before, 'away from the site, nothing is asked');
    assert.equal(spawned.length, 3, 'another\'s boss is never stood here');
  } finally { _registryFilesForTest(null); host.dispose(); }
});

// ---- Task 14: the relay's boss sites, tally and receipts ----
import { installParts } from '../server/src/room/install.js';
import { BossPart, bossRoomOk, BOSS_FAR_SLACK_M } from '../server/src/world/bossSite.js';
import { mintBossReceipt, readBossReceipt, verifyBossReceipt, BOSS_RECEIPT_V } from '../src/net/bestiary/bossReceipt.js';
import { validBossIn, validBossOut, relaySupportsBosses, BOSS_RELAY_MIN } from '../src/net/bestiary/bossWire.js';
import { parseClient, RELAY_VERSION } from '../src/net/wire.js';

class BossStorage {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.has(k) ? structuredClone(this.m.get(k)) : undefined; }
  async put(k, v) { this.m.set(k, structuredClone(v)); }
  async delete(k) { this.m.delete(k); }
}
class BossRoom {
  constructor(key) { this.state = { storage: new BossStorage() }; this.socks = new Map(); this.sent = []; this.key = null; this.roomKey = key; }
  _all() { return this.socks; }
  _attach(ws) { return this.socks.get(ws) ?? {}; }
  _send(ws, s) { const m = JSON.parse(s); assert.ok(validBossOut(m), `the relay sent a frame its validator refuses: ${s}`); this.sent.push([ws, m]); return true; }
  _spend() { return true; }
  async _receiptKeyOf() { return this.key; }
  join(id, o = {}) { const ws = { id }; this.socks.set(ws, { key: this.roomKey, id, sub: `acct-${id}`, name: `Hero ${id}`, pose: { x: 110, y: 0, z: 220 }, ...o }); return ws; }
  to(ws) { return this.sent.filter(([w]) => w === ws).map(([, m]) => m); }
}
installParts(BossRoom, BossPart);

const DUNGEON_ROOM = 'dungeon:m77';
const bossOn = (fn) => async () => {
  _registryFilesForTest([hiddenBoss({ site: { dungeon: { mapId: 77, block: 'N0000005.RDB', at: [10, 0, 20] } } }), ...registry.all()]);
  _registrySwitchForTest('test-boss', true);
  try { await fn(); } finally { _registrySwitchForTest('test-boss', null); _registryFilesForTest(null); }
};
const wake = (room, ws, w = 1, extra = {}) => room._bwFrame(ws, room._attach(ws), { t: 'bw', s: 'test-boss', w, c: [110, 0, 220], ...extra });

test('the boss frames on the wire, both ways, and only to a relay that knows them', () => {
  assert.ok(Number(RELAY_VERSION.replace(/^world/, '')) >= BOSS_RELAY_MIN);
  assert.equal(relaySupportsBosses('world292'), false);
  assert.equal(relaySupportsBosses('world293'), true);
  assert.deepEqual(parseClient(JSON.stringify({ t: 'bw', s: 'test-boss', w: 1, c: [1, 2, 3] }), { hasHello: true }), { t: 'bw', s: 'test-boss', w: 1, c: [1, 2, 3] });
  assert.ok(parseClient(JSON.stringify({ t: 'bw', s: 'test-boss', w: 1 }), { hasHello: false }).error);
  assert.ok(parseClient(JSON.stringify({ t: 'bw', s: 'Bad Slug', w: 1 }), { hasHello: true }).error);
  assert.equal(validBossIn({ t: 'bw', s: 'test-boss', w: 2 }), null, 'stood names the foe');
  assert.deepEqual(validBossIn({ t: 'bk', s: 'test-boss', extra: 1 }), { t: 'bk', s: 'test-boss' });
  assert.equal(validBossOut({ t: 'bw', s: 'test-boss', ok: true }), null, 'a wake names its owner');
  assert.equal(validBossOut({ t: 'bk', s: 'test-boss', rc: 'b1.abc.def' }), null, 'only z1 receipts');
  assert.equal(BOSS_RECEIPT_V, 'z1');
});

test('a boss wakes only in its own room, only for a player in its arena', bossOn(async () => {
  const f = registry.bySlug('test-boss');
  assert.equal(bossRoomOk(f, 'dungeon:m77'), true);
  assert.equal(bossRoomOk(f, 'dungeon:m77.s'), true, 'any size of its dungeon');
  assert.equal(bossRoomOk(f, 'dungeon:m78'), false);
  const other = new BossRoom('dungeon:m78'), w0 = other.join('aaaa');
  await wake(other, w0);
  assert.equal(other.to(w0)[0].why, 'off');
  const room = new BossRoom(DUNGEON_ROOM), far = room.join('bbbb', { pose: { x: 110 + 14 + BOSS_FAR_SLACK_M + 1, y: 0, z: 220 } });
  await wake(room, far);
  assert.equal(room.to(far)[0].why, 'far');
  _registrySwitchForTest('test-boss', false);
  await wake(room, far);
  assert.equal(room.to(far)[1].why, 'off', 'a switched-off boss never wakes');
}));

test('a second wake while awake is refused with awake', bossOn(async () => {
  const room = new BossRoom(DUNGEON_ROOM), a = room.join('aaaa'), b = room.join('bbbb');
  await wake(room, a);
  assert.deepEqual(room.to(b).pop(), { t: 'bw', s: 'test-boss', ok: true, owner: 'aaaa', ag: 0 }, 'the room hears it wake');
  await wake(room, b);
  const no = room.to(b).pop();
  assert.equal(no.why, 'awake');
  assert.equal(no.owner, 'aaaa');
  await wake(room, b, 0);
  assert.equal(room.to(b).pop().why, 'awake', 'a look says awake too');
  room.socks.delete(a);
  await wake(room, b, 0);
  assert.equal(room.to(b).pop().why, 'asleep', 'its owner left: it sleeps again');
}));

test('credit: dealt or healed inside the arena, plus party members inside; nobody else', bossOn(async () => {
  const room = new BossRoom(DUNGEON_ROOM);
  const owner = room.join('aaaa', { pi: 'party1' }), hitter = room.join('bbbb'), healer = room.join('cccc'), friend = room.join('dddd', { pi: 'party1' });
  const outsideHitter = room.join('eeee', { pose: { x: 110 + 30, y: 0, z: 220 } }), idle = room.join('ffff');
  const farFriend = room.join('gggg', { pi: 'party1', pose: { x: 110 + 40, y: 0, z: 220 } });
  await wake(room, owner);
  await wake(room, owner, 2, { i: 42 });
  room._bossHit(room._attach(hitter), { i: 42, dmg: 30 }, 'aaaa');
  room._bossHit(room._attach(outsideHitter), { i: 42, dmg: 30 }, 'aaaa');
  room._bossHit(room._attach(idle), { i: 7, dmg: 30 }, 'aaaa');
  room._bossCast(room._attach(healer), { to: 'aaaa', level: 5, spell: { effects: [{ type: 10, subType: 8 }] } });
  room._bossCast(room._attach(idle), { to: 'aaaa', level: 5, spell: { effects: [{ type: 3, subType: -1 }] } });
  await room._bkFrame(owner, room._attach(owner), { t: 'bk', s: 'test-boss' });
  const got = (ws) => room.to(ws).filter((m) => m.t === 'bk');
  for (const ws of [owner, hitter, healer, friend]) assert.equal(got(ws).length, 1, `${room._attach(ws).id} is credited`);
  for (const ws of [outsideHitter, idle, farFriend]) assert.equal(got(ws).length, 0, `${room._attach(ws).id} is not`);
  const c = readBossReceipt(got(hitter)[0].rc);
  assert.equal(c.b, 'test-boss');
  assert.equal(c.s, 'acct-bbbb');
  assert.equal(c.c, 'a:acct-bbbb', 'no realm character: the account');
  assert.deepEqual([...c.n].sort(), ['Hero aaaa', 'Hero bbbb', 'Hero cccc', 'Hero dddd']);
  assert.equal(room.to(idle).pop().why, 'asleep', 'the boss sleeps again');
  await room._bkFrame(owner, room._attach(owner), { t: 'bk', s: 'test-boss' });
  assert.equal(got(owner).length, 1, 'one kill, one receipt');
}));

test('a fighter who left after dealing damage keeps credit', bossOn(async () => {
  const room = new BossRoom(DUNGEON_ROOM);
  const owner = room.join('aaaa'), hitter = room.join('bbbb', { ci: 'r0123456789abcdef0123' });
  await wake(room, owner);
  await wake(room, owner, 2, { i: 9 });
  room._bossHit(room._attach(hitter), { i: 9, dmg: 50 }, 'aaaa');
  room.socks.delete(hitter);
  await room._bkFrame(owner, room._attach(owner), { t: 'bk', s: 'test-boss' });
  const back = room.join('bbbb', { ci: 'r0123456789abcdef0123' });
  await wake(room, back, 0);
  const rc = room.to(back).find((m) => m.t === 'bk')?.rc;
  assert.ok(rc, 'handed at the next look');
  assert.equal(readBossReceipt(rc).c, 'r0123456789abcdef0123', 'the realm character');
}));

test('a z1 receipt verifies with the relay key and fails when altered', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const nowS = Math.floor(Date.now() / 1000);
  const claims = { b: 'test-boss', c: 'a:acct-bbbb', s: 'acct-bbbb', k: Date.now(), n: ['Hero bbbb'], exp: nowS + 3600 };
  const rc = await mintBossReceipt(claims, pair.privateKey, { nowS });
  const ok = await verifyBossReceipt(rc, pair.publicKey, { subtle: crypto.subtle, nowS });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.claims, claims);
  const [v, body, sig] = rc.split('.');
  const forged = `${v}.${Buffer.from(JSON.stringify({ ...claims, c: 'a:acct-zzzz', s: 'acct-zzzz' })).toString('base64url')}.${sig}`;
  assert.equal((await verifyBossReceipt(forged, pair.publicKey, { subtle: crypto.subtle, nowS })).why, 'signature');
  assert.equal((await verifyBossReceipt(`b1.${body}.${sig}`, pair.publicKey, { subtle: crypto.subtle, nowS })).why, 'version');
  assert.equal((await verifyBossReceipt(rc, pair.publicKey, { subtle: crypto.subtle, nowS: claims.exp })).why, 'expired');
  const unsigned = await mintBossReceipt(claims, null, { nowS });
  assert.equal((await verifyBossReceipt(unsigned, pair.publicKey, { subtle: crypto.subtle, nowS })).why, 'unsigned');
  await assert.rejects(mintBossReceipt({ ...claims, n: [] }, null, { nowS }), /refused/);
});

// ---- Task 15: the account service's ledger, weekly lock and plaques (every real migration, in node:sqlite) ----
import { DatabaseSync } from 'node:sqlite';
import { readdirSync } from 'node:fs';
import { claimBoss, bossPlaques, BOSS_LOCK_S } from '../server-account/src/bestiary.js';

async function bossLedger() {
  const sql = new DatabaseSync(':memory:');
  const dir = new URL('../server-account/migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, dir), 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...values) => stmt(text, values),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => stmt(text, args).runNow(),
    runNow: () => { const s = sql.prepare(text); if (/^\s*SELECT/i.test(text)) return { results: s.all(...args), meta: { changes: 0 } }; const r = s.run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  const db = { prepare: stmt, batch: async (steps) => { sql.exec('BEGIN'); try { const out = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return out; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  for (const [p, handle] of [['acct-a', 'Ada'], ['acct-b', 'Bo'], ['acct-g', null]]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(p, handle, handle);
  }
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const mint = (o, nowS) => mintBossReceipt({ b: 'test-boss', c: 'a:acct-a', s: 'acct-a', k: nowS * 1000, n: ['Ada', 'Bo'], exp: nowS + 3600, ...o }, pair.privateKey, { nowS });
  const claim = (player, receipt, nowS) => claimBoss({ db, nowS, subtle: crypto.subtle }, player, { receipt }, pair.publicKey);
  const kills = () => sql.prepare('SELECT char_id, boss, first_at, last_at FROM boss_kills ORDER BY char_id').all().map((r) => ({ ...r }));
  return { sql, db, mint, claim, kills };
}
const ADA = { id: 'acct-a', handle: 'Ada' }, BO = { id: 'acct-b', handle: 'Bo' };
const T0 = 1_800_000_000, DAY = 86_400;
const withBoss = (fn) => async () => { _registryFilesForTest([hiddenBoss(), ...registry.all()]); try { await fn(); } finally { _registryFilesForTest(null); } };

test('a first kill gives the exclusive rewards and writes the plaque with the receipt\'s names', withBoss(async () => {
  const L = await bossLedger();
  const r = await L.claim(ADA, await L.mint({}, T0), T0);
  const rw = registry.bySlug('test-boss').boss.rewards;
  assert.deepEqual(r, { ok: true, boss: 'test-boss', first: true, spoils: 'exclusive', again: false, item: rw.item, trophy: rw.trophy, title: rw.title });
  assert.deepEqual(L.kills(), [{ char_id: 'a:acct-a', boss: 'test-boss', first_at: T0, last_at: T0 }]);
  assert.deepEqual(await bossPlaques(L, { bosses: ['test-boss', 'other-boss'] }), { plaques: [{ boss: 'test-boss', names: ['Ada', 'Bo'], at: T0 }] });
}));

test('a repeat inside the week gives nothing and keeps the lock where it was; after it, ordinary spoils', withBoss(async () => {
  const L = await bossLedger();
  await L.claim(ADA, await L.mint({}, T0), T0);
  const t1 = T0 + 6 * DAY;
  const inside = await L.claim(ADA, await L.mint({}, t1), t1);
  assert.equal(inside.spoils, 'none');
  assert.equal(inside.first, false);
  assert.equal(inside.item, undefined, 'no exclusive reward');
  assert.equal(L.kills()[0].last_at, T0, 'a kill that rewards nothing does not move the lock');
  const t2 = T0 + BOSS_LOCK_S;
  const after = await L.claim(ADA, await L.mint({}, t2), t2);
  assert.equal(after.spoils, 'ordinary');
  assert.deepEqual(L.kills()[0], { char_id: 'a:acct-a', boss: 'test-boss', first_at: T0, last_at: t2 });
  const t3 = t2 + DAY;
  assert.equal((await L.claim(ADA, await L.mint({}, t3), t3)).spoils, 'none', 'the lock runs from the last rewarded kill');
}));

test('a replayed receipt answers its own spoils again and changes nothing', withBoss(async () => {
  const L = await bossLedger();
  const rc = await L.mint({}, T0);
  await L.claim(ADA, rc, T0);
  const again = await L.claim(ADA, rc, T0 + 60);
  assert.equal(again.spoils, 'exclusive');
  assert.equal(again.again, true);
  assert.deepEqual(L.kills(), [{ char_id: 'a:acct-a', boss: 'test-boss', first_at: T0, last_at: T0 }]);
  assert.equal(L.sql.prepare('SELECT count(*) AS n FROM boss_claims').get().n, 1);
}));

test('the plaque is written once: a later first kill by someone else leaves it', withBoss(async () => {
  const L = await bossLedger();
  await L.claim(ADA, await L.mint({}, T0), T0);
  const t1 = T0 + DAY;
  const bo = await L.claim(BO, await L.mint({ c: 'r0123456789abcdef0123', s: 'acct-b', n: ['Bo', 'Cy'] }, t1), t1);
  assert.equal(bo.spoils, 'exclusive', 'every character has its own first kill');
  assert.deepEqual((await bossPlaques(L, { bosses: ['test-boss'] })).plaques[0], { boss: 'test-boss', names: ['Ada', 'Bo'], at: T0 });
  assert.deepEqual((await bossPlaques(L, { bosses: ['Bad Slug'] })), { error: 'bosses' });
}));

test('a guest, another account\'s receipt, a forged or a missing key take nothing', withBoss(async () => {
  const L = await bossLedger();
  const rc = await L.mint({}, T0);
  assert.deepEqual(await L.claim({ id: 'acct-g', handle: null }, await L.mint({ c: 'a:acct-g', s: 'acct-g' }, T0), T0), { ok: false, why: 'guest' });
  assert.deepEqual(await L.claim(BO, rc, T0), { error: 'not-yours' });
  const [v, , sig] = rc.split('.');
  const forged = `${v}.${Buffer.from(JSON.stringify({ b: 'test-boss', c: 'a:acct-b', s: 'acct-b', k: 1, n: ['Bo'], exp: T0 + 60 })).toString('base64url')}.${sig}`;
  assert.deepEqual(await L.claim(BO, forged, T0), { error: 'receipt', why: 'signature' });
  assert.deepEqual(await claimBoss({ db: L.db, nowS: T0, subtle: crypto.subtle }, ADA, { receipt: rc }, null), { error: 'no-gate-key' });
  assert.deepEqual(L.kills(), []);
}));

test('the client keeps a boss receipt until the service answers for good, and tells the spoils once', withBoss(async () => {
  const { createBossClaims, bossClaimVerdict } = await import('../src/bestiary/bossClaims.js');
  assert.equal(bossClaimVerdict({ ok: true, data: { ok: true } }), 'done');
  assert.equal(bossClaimVerdict({ ok: true, data: { ok: false, why: 'guest' } }), 'keep');
  assert.equal(bossClaimVerdict({ ok: false, error: 'offline' }), 'keep');
  assert.equal(bossClaimVerdict({ ok: false, error: 'receipt', why: 'expired' }), 'done');
  assert.equal(bossClaimVerdict({ ok: false, error: 'not-yours' }), 'done');
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const nowS = Math.floor(Date.now() / 1000);
  const rc = await mintBossReceipt({ b: 'test-boss', c: 'a:acct-a', s: 'acct-a', k: 5, n: ['Ada'], exp: nowS + 3600 }, pair.privateKey, { nowS });
  const box = new Map(), said = [];
  let answer = { ok: false, error: 'offline' }, clock = 0;
  const claims = createBossClaims({ claim: async () => answer, me: () => 'acct-a', store: { get: (k) => box.get(k), set: (k, v) => box.set(k, v) },
    say: (s) => said.push(s), nameOf: () => 'Test Boss', nowMs: () => clock });
  assert.equal(claims.add('z1.junk.'), false, 'an unreadable receipt is not kept');
  const settle = () => new Promise((r) => setTimeout(r, 0));
  assert.equal(claims.add(rc), true);
  await settle();
  assert.equal(claims.pending(), 1, 'offline: kept');
  assert.deepEqual(box.get('bestiary.claims'), [rc], 'kept in storage');
  answer = { ok: true, data: { ok: true, spoils: 'exclusive', first: true, again: false } };
  claims.tick(); await settle();
  assert.equal(claims.pending(), 1, 'not inside the retry beat');
  clock += 10 * 60 * 1000; claims.tick(); await settle();
  assert.equal(claims.pending(), 0);
  assert.deepEqual(said, ['Your first kill of Test Boss. Its rewards are yours.']);
}));

// ---- Part C: clues, plaques, and hidden sites off the maps (Task 16) ----
import { bossMapMarks, markBossFound, bossFound, withBossMarks, _bossFoundForTest, BOSS_FOUND_VENDOR } from '../src/bestiary/bossFound.js';
import { bossRumor, landmarkCarvings, CLUE_RUMOUR_CHANCE } from '../src/bestiary/clues.js';
import { kitStones, createKitStones, nameList, STONE_ARCHIVE } from '../src/bestiary/plaque.js';
import { kitTargetList, kitHoverName, activateKitTarget } from '../src/bestiary/kitTargets.js';
import { kitDrawBatches } from '../src/bestiary/kitDraws.js';
import { CLUE_BOOKS } from '../src/bestiary/clueBooks.js';
import { PORT_BOOK_IDS, portBookTitle } from '../src/items/portBooks.js';
import { BOOK_ID_TITLES } from '../src/items/booksData.js';
import { REGION_NAMES } from '../src/formats/mapsTables.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';

const SHORE = [2885464, 10928264], BEACON = [2895600, 10925060];
const wildBoss = (over = {}) => hiddenBoss({
  site: { wild: { at: SHORE, r: 40 } },
  clues: [
    { kind: 'rumour', ref: 'Daggerfall', text: 'They say a drowned knight walks the shore below the Beacon.' },
    { kind: 'landmark', ref: 'beacon', at: BEACON, text: 'Here Aldric swore. Here the water keeps him.' },
  ],
  arena: { r: 16 },
  ...over,
});
const withFiles = async (files, fn) => { _registryFilesForTest(files); try { return await fn(); } finally { _registryFilesForTest(null); _bossFoundForTest([]); } };

test('a hidden site is on no map until the character has found it, and then only its wild site', () => withFiles([wildBoss()], () => {
  _bossFoundForTest([]);
  assert.deepEqual(bossMapMarks(), [], 'not found: no mark');
  assert.equal(markBossFound('test-boss'), true);
  assert.equal(markBossFound('test-boss'), false, 'found once');
  const [m] = bossMapMarks();
  assert.equal(m.id, 'boss:test-boss');
  assert.ok(Math.abs(m.x - SHORE[0] / 32768) < 1e-9 && Math.abs(m.y - (500 - SHORE[1] / 32768)) < 1e-9, 'map pixels as the landmarks count them');
  _registryFilesForTest([hiddenBoss()]);
  assert.deepEqual(bossMapMarks(), [], 'a dungeon site is never marked');
  _registryFilesForTest([wildBoss()]);
  _registrySwitchForTest('bosses', false);
  try { assert.deepEqual(bossMapMarks(), [], 'every boss switched off: no mark'); } finally { _registrySwitchForTest('bosses', null); }
}));

test('the found set rides the character save, and the merged map list keeps its identity until it changes', () => withFiles([wildBoss()], () => {
  _bossFoundForTest([]);
  markBossFound('test-boss');
  const rec = modSaveRecords()[BOSS_FOUND_VENDOR];
  assert.deepEqual(rec, ['test-boss']);
  restoreModSaveRecords({ [BOSS_FOUND_VENDOR]: ['bad slug!', 'other-boss'] });
  assert.equal(bossFound('test-boss'), false, 'a restored save brings its own set');
  assert.equal(bossFound('other-boss'), true);
  const lm = [{ x: 1, y: 2, name: 'Beacon', id: 'beacon' }];
  const marks = withBossMarks(() => lm);
  const a = marks();
  assert.equal(a, lm, 'nothing found here: the landmarks themselves');
  assert.equal(marks(), a);
  markBossFound('test-boss');
  const b = marks();
  assert.notEqual(b, a, 'a find makes a new list');
  assert.deepEqual(b.map((m) => m.id), ['beacon', 'boss:test-boss']);
  assert.equal(marks(), b);
}));

test("a clue's rumour is told only in its region, on a roll, once per session's answers", () => withFiles([wildBoss()], () => {
  const dag = REGION_NAMES.indexOf('Daggerfall'), wayrest = REGION_NAMES.indexOf('Wayrest');
  const fresh = () => ({ numAnswersGivenTellMeAboutOrRumors: 0 });
  const yes = () => 0;
  assert.equal(bossRumor({ px: 88, py: 166, region: wayrest }, fresh(), { rolls: yes }), null, 'another region');
  const s = fresh();
  assert.match(bossRumor({ px: 88, py: 166, region: dag }, s, { rolls: yes }), /drowned knight/);
  assert.equal(s.numAnswersGivenTellMeAboutOrRumors, 1);
  assert.equal(bossRumor({ px: 88, py: 166, region: dag }, s, { rolls: yes }), null, 'the session has had its answer');
  assert.equal(bossRumor({ px: 88, py: 166, region: dag }, fresh(), { rolls: () => CLUE_RUMOUR_CHANCE }), null, 'a missed roll tells nothing');
  _registrySwitchForTest('test-boss', false);
  try { assert.equal(bossRumor({ px: 88, py: 166, region: dag }, fresh(), { rolls: yes }), null, 'a switched-off boss has no rumour'); } finally { _registrySwitchForTest('test-boss', null); }
}));

test("the landmark clue needs its spot, and the stones stand at the shore and by the landmark", () => withFiles([wildBoss()], () => {
  assert.ok(enemyProblems(wildBoss({ clues: [{ kind: 'landmark', ref: 'beacon', text: 'x' }] }), bossCtx()).includes('boss-clues'), 'a carving with no spot');
  assert.deepEqual(enemyProblems(wildBoss(), bossCtx()), []);
  assert.ok(enemyProblems(wildBoss({ site: { wild: { at: SHORE, r: 40, plaque: [SHORE[0] + 4000, SHORE[1]] } } }), bossCtx()).includes('boss-site'), 'a plaque 100 m off');
  assert.deepEqual(landmarkCarvings().map((c) => c.at), [BEACON]);
  const stones = kitStones();
  assert.deepEqual(stones.map((s) => s.kind), ['plaque', 'carving']);
  assert.deepEqual(stones[0].at, [SHORE[0], SHORE[1] + (16 + 3) * 40], 'no spot of its own: past the arena\'s north edge');
  assert.ok(stones.every((s) => s.key.startsWith('kit:')));
}));

test('a clue book is a port book whose low byte matches no other book', () => {
  const lows = new Set([...BOOK_ID_TITLES.keys()].map((id) => id & 255));
  for (const b of CLUE_BOOKS) {
    assert.ok(PORT_BOOK_IDS.includes(b.id), `${b.id} is on the shelves`);
    assert.equal(portBookTitle(b.id), b.book.title);
    assert.ok(!lows.has(b.id & 255), `${b.id}'s low byte is a classic book's`);
  }
  const portLows = PORT_BOOK_IDS.map((id) => id & 255);
  assert.equal(new Set(portLows).size, portLows.length, 'no two port books share a low byte');
});

test('the stones are drawn near the eye, pointed at through the kit, and read: the carving finds the boss', async () => withFiles([wildBoss()], async () => {
  _bossFoundForTest([]);
  const said = [], made = [];
  const tex = { recordCount: 30, getSize: () => ({ width: 32, height: 48 }), getScale: () => ({ width: 0, height: 0 }) };
  let asks = 0;
  const stones = createKitStones({
    renderer: { createBillboardBatch: (a, r) => { const b = { archive: a, record: r }; made.push(b); return b; } },
    getTexture: async () => tex, uploadRecord: () => {}, outdoors: () => true,
    toScene: (at) => [(at[0] - SHORE[0]) / 40, 0, (at[1] - SHORE[1]) / 40], eye: () => [0, 1.6, 0],
    say: (t) => said.push(t), plaques: async () => { asks++; return { ok: true, data: { plaques: [{ boss: 'test-boss', names: ['Ada', 'Bram', 'Cyr'] }] } }; },
    nameOf: () => 'Sir Test', markFound: markBossFound,
  });
  try {
    kitDrawBatches();
    await new Promise((r) => setTimeout(r, 0));
    const drawn = kitDrawBatches();
    assert.equal(drawn.length, 2, 'both stones within the draw distance (the carving 253 m off)');
    assert.ok(made.every((b) => b.archive === STONE_ARCHIVE));
    const keys = kitTargetList().map((t) => t.key);
    assert.equal(keys.length, 2);
    assert.match(kitHoverName(keys[0]).title, /Sir Test/);
    assert.equal(activateKitTarget(keys[1]), true);
    assert.deepEqual(said.slice(0, 2), ['Here Aldric swore. Here the water keeps him.', 'You know now where Sir Test waits. Your map marks the place.']);
    assert.equal(bossFound('test-boss'), true, 'reading the carving finds the boss');
    activateKitTarget(keys[1]);
    assert.equal(said.length, 3, 'read again: the words, and no second find');
    activateKitTarget(keys[0]);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(said.at(-1), 'Sir Test was laid to rest here by Ada, Bram and Cyr.');
    activateKitTarget(keys[0]);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(asks, 1, 'a fresh read is kept');
    assert.equal(activateKitTarget('kit:nobody'), false);
  } finally { stones.dispose(); }
  assert.deepEqual(kitTargetList(), [], 'disposed: no targets');
  assert.equal(nameList(['Ada']), 'Ada');
}));

// ---- Sir Aldric the Drowned: his file, the sword's drop, the spoils and the title (Task 17) ----
import aldric from '../src/bestiary/enemies/sir-aldric-the-drowned.js';
import { tarnishedDrop, mintTarnishedSword, TARNISHED_KEY, TARNISHED_FROM, TARNISHED_REGION, TARNISHED_CHANCE } from '../src/bestiary/hooks/tarnishedSword.js';
import { mintAldricSword, mintAldricHelm, ALDRIC_HELM_KEY } from '../src/bestiary/hooks/aldricSword.js';
import { bossSpoilItems, BOSS_REWARD_HOOKS } from '../src/bestiary/bossRewards.js';
import { bossTitlesFor } from '../server-account/src/bestiary.js';
import { titlesHeld } from '../server-account/src/titles.js';
import { itemFindings } from '../src/items/itemLaw.js';
import { isLootKept } from '../src/items/loot.js';
import { TITLES } from '../src/net/identityToken.js';
import { TITLE_TEXT, TITLE_RGBA } from '../src/ui/playerBadge.js';
import { wakingHolds as aldricWakes } from '../src/bestiary/waking.js';

test("Sir Aldric's file passes, is shipped, wakes only after midnight with his sword, and every reward has its maker", () => {
  assert.deepEqual(enemyProblems(aldric, { ...ctx(), hooks: new Set(['aldricSword', 'tarnishedSword']), slugs: new Set(registry.all().map((f) => f.slug)) }), []);
  assert.equal(registry.bySlug('sir-aldric-the-drowned'), aldric);
  assert.ok(registry.bossOn(aldric));
  const at = (hour, sword) => aldricWakes(aldric.boss.waking, { atSite: true, hour, carries: (k) => sword && k === TARNISHED_KEY });
  assert.equal(at(0, true), true);
  assert.equal(at(2, true), true);
  assert.equal(at(3, true), false, 'the third hour has struck');
  assert.equal(at(23, true), false);
  assert.equal(at(1, false), false, 'no sword, no knight');
  const r = aldric.boss.rewards, hook = BOSS_REWARD_HOOKS[r.item];
  assert.ok(hook && typeof hook.trophies[r.trophy] === 'function', 'the item and the trophy are minted');
  assert.ok(TITLES.includes(r.title) && TITLE_TEXT[r.title] && TITLE_RGBA[r.title], 'the title is in the vocabulary, with its words and colour');
  assert.ok(aldric.boss.clues.some((c) => c.kind === 'book' && CLUE_BOOKS.some((b) => b.ref === c.ref && b.slug === aldric.slug)), 'its book is on the shelves');
});

test('the tarnished sword drops only from a Rattler of the Daggerfall wilds, on a roll, and never to one who carries it', () => {
  const here = { wild: true, region: TARNISHED_REGION, carries: () => false };
  const drop = (o = {}, h = here, roll = 0) => { const items = []; const s = tarnishedDrop({ items, mobileType: TARNISHED_FROM, rolls: () => roll, ...o }, h); return { s, items }; };
  const { s, items } = drop();
  assert.equal(s?.bestiaryKey, TARNISHED_KEY);
  assert.deepEqual(items, [s]);
  assert.ok(isLootKept(s), 'kept through the plain foe thinning');
  assert.equal(drop({ mobileType: 15 }).s, null, 'a Skeletal Warrior');
  assert.equal(drop({}, { ...here, region: 23 }).s, null, 'Wayrest');
  assert.equal(drop({}, { ...here, wild: false }).s, null, 'in a town or a dungeon');
  assert.equal(drop({}, { ...here, carries: (k) => k === TARNISHED_KEY }).s, null, 'already carried');
  assert.equal(drop({}, here, TARNISHED_CHANCE).s, null, 'a missed roll');
  assert.equal(drop({}, null).s, null, 'nowhere known');
});

test("the boss's minted pieces pass the item law, and the spoils follow the claim's answer", () => {
  for (const it of [mintTarnishedSword(), mintAldricSword(), mintAldricHelm()]) assert.deepEqual(itemFindings(it), [], it.name);
  const sword = mintAldricSword();
  assert.equal(sword.rarity, 'legendary');
  assert.equal(sword.bound, true);
  assert.ok(sword.affixes.some((a) => a.id === 'elemental' && a.param === 'frost'), 'frost on every hit');
  assert.deepEqual(mintAldricHelm().bestiaryKey, ALDRIC_HELM_KEY);
  let n = 0;
  const rolls = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  const answer = (spoils) => ({ ok: true, boss: aldric.slug, spoils, item: aldric.boss.rewards.item, trophy: aldric.boss.rewards.trophy });
  const ex = bossSpoilItems(answer('exclusive'), { level: 16, rolls });
  assert.ok(ex.some((it) => it.name === "Aldric's Sword, Restored") && ex.some((it) => it.bestiaryKey === ALDRIC_HELM_KEY));
  const ord = bossSpoilItems(answer('ordinary'), { level: 16, rolls });
  assert.ok(!ord.some((it) => it.bound), 'ordinary spoils hold neither reward');
  assert.deepEqual(bossSpoilItems(answer('none'), { level: 16, rolls }), []);
  assert.deepEqual(bossSpoilItems({ boss: 'nobody', spoils: 'exclusive' }, { level: 16 }), []);
});

test("a first kill adds the boss's title to the account once, and titlesHeld reads it", async () => {
  _registryFilesForTest([hiddenBoss({ rewards: { item: 'aldricSword', trophy: 'aldric-helm', title: 'lakewarden' } }), ...registry.all()]);
  try {
    const L = await bossLedger();
    const col = () => L.sql.prepare("SELECT boss_titles FROM players WHERE id = 'acct-a'").get().boss_titles;
    const rc = await L.mint({}, T0);
    await L.claim(ADA, rc, T0);
    assert.equal(col(), 'lakewarden');
    await L.claim(ADA, rc, T0 + 60);
    const t2 = T0 + BOSS_LOCK_S;
    assert.equal((await L.claim(ADA, await L.mint({}, t2), t2)).spoils, 'ordinary');
    assert.equal(col(), 'lakewarden', 'a replay or an ordinary kill adds nothing more');
    assert.equal(L.sql.prepare("SELECT boss_titles FROM players WHERE id = 'acct-b'").get().boss_titles, '', 'only the claimer');
    assert.deepEqual(bossTitlesFor('lakewarden bogus founder'), ['lakewarden'], 'only titles a boss grants');
    assert.ok(titlesHeld({ id: 'acct-a', handle: 'Ada', registered_at: 2e9, created_at: 2e9, boss_titles: col() }, {}).includes('lakewarden'));
  } finally { _registryFilesForTest(null); }
});

// ---- Aldric's show: his theme and the sea he brings (bestiary/bossShow.js, audio/bossTheme.js) ----
import { createBossShow, showQuad, showSheets, SHOW_LOOP_MS, SHOW_SCALE } from '../src/bestiary/bossShow.js';
import { BOSS_FX_SHEETS } from '../src/bestiary/bossFxSheets.js';

test("a boss's show is checked: a theme's name, known events and baked sheets only", () => {
  const ok = { theme: 'test-theme', fx: { wake: ['drowned-geyser'], falls: ['drowned-soul', 'drowned-splash'] } };
  assert.deepEqual(enemyProblems(hiddenBoss({ show: ok }), bossCtx()), []);
  const refused = (show) => assert.ok(enemyProblems(hiddenBoss({ show }), bossCtx()).includes('boss-show'), JSON.stringify(show));
  refused({ theme: '../x' });
  refused({ fx: { dance: ['drowned-geyser'] } });
  refused({ fx: { wake: ['no-such-sheet'] } });
  refused({ fx: { wake: [] } });
  refused({ fx: { wake: ['drowned-geyser', 'drowned-geyser', 'drowned-geyser', 'drowned-geyser'] } });
  refused('loud');
  assert.ok(Object.keys(aldric.boss.show.fx).every((k) => showSheets(aldric, k).length > 0), 'every event of his plays a sheet');
  assert.equal(aldric.boss.show.theme, 'aldric-theme');
});

test('the show plays one-shot sheets upright and looping ones lying down, then lets them go', () => {
  let clock = 0;
  const show = createBossShow({ now: () => clock });
  show.cue('wake', aldric, [10, 2, 20]);
  show.cue('dance', aldric, [0, 0, 0]);
  show.cue('wake', aldric, null);
  assert.equal(show.alive(), 2, 'a geyser and a whirlpool, nothing for an unknown event or no point');
  const eye = [10, 3, 40];
  clock = 100;
  const [geyser, pool] = show.quads(eye);
  assert.equal(geyser.ay[1] > 0 && geyser.ay[0] === 0, true, 'the geyser stands up');
  assert.equal(pool.ay[1], 0, 'the whirlpool lies on the ground');
  assert.ok(Math.abs(Math.hypot(...geyser.ax) - (BOSS_FX_SHEETS['drowned-geyser'].cell[0] / 2) * SHOW_SCALE.wake) < 1e-9, 'drawn at the event\'s scale');
  assert.equal(geyser.c[1] > 2, true, 'its pivot on the point, the column above it');
  clock = SHOW_LOOP_MS + 10;
  assert.equal(show.quads(eye).length, 1, 'the whirlpool goes after its time, the geyser still plays');
  const d = BOSS_FX_SHEETS['drowned-geyser'];
  assert.equal(showQuad({ name: 'drowned-geyser', at: [0, 0, 0], m: 0.1, t0: 0 }, (d.frames / d.fps) * 1000 + 1, eye), null, 'a one-shot ends after its last frame');
  clock = 60_000; show.quads(eye);
  assert.equal(show.alive(), 0);
});

test('the boss host cues the show and asks for the theme while the boss is awake and the player is at its site', async () => {
  const { createBossHost } = await import('../src/bestiary/bossHost.js');
  const boss = hiddenBoss({ site: { dungeon: { mapId: 77, block: 'N0000005.RDB', at: [10, 0, 20] } },
    show: { theme: 'test-theme', fx: { wake: ['drowned-geyser'], phase: ['drowned-whirlpool'], adds: ['drowned-splash'], water: ['drowned-wave'], falls: ['drowned-soul'] } } });
  let clock = 1_000_000, feet = [110, 0, 220], me = 'peer-a';
  const cues = [], themes = [], spawned = [];
  const host = createBossHost({
    files: () => [boss], now: () => clock,
    place: () => ({ mode: 'dungeon', mapId: 77, blockOrigin: (b) => (b === 'N0000005.RDB' ? [100, 0, 200] : null),
      toSite: (p) => ({ mapId: 77, at: [p[0] - 100, p[1], p[2] - 200] }), toScene: () => null }),
    feet: () => feet, wakingCtx: () => ({ hour: 23, weather: 'rain', moon: 0 }),
    send: () => true, me: () => me,
    spawn: async (id, at) => { const f = { mobileType: id, ai: { feet: at }, entity: { health: 3000, maxHealth: 3000 }, dead: false, _ownSeq: 3 }; spawned.push(f); return f; },
    hurt: () => {}, say: () => {},
    show: { cue: (ev, f, at) => cues.push([ev, f.slug, at]), theme: (n) => themes.push(n) },
  });
  _registryFilesForTest([boss, ...registry.all()]);
  try {
    host.tick();
    assert.equal(themes.pop(), null, 'asleep: no theme');
    host.heard({ t: 'bw', s: 'test-boss', ok: true, owner: 'peer-a', ag: 0 });
    assert.deepEqual(cues.shift(), ['wake', 'test-boss', [110, 0, 220]], 'the waking at the arena\'s centre');
    clock += 600; host.tick(); await Promise.resolve(); await Promise.resolve();
    assert.equal(themes.pop(), 'test-theme', 'awake, at the site: his theme');
    spawned[0].entity.health = 1500; clock += 600; host.tick();
    assert.deepEqual(cues.shift()?.[0], 'phase');
    spawned[0].entity.health = 900; clock += 600; host.tick();
    assert.deepEqual(cues.splice(0).map((c) => c[0]), ['phase', 'adds', 'adds'], 'a phase, and a splash where each add rises');
    clock = 1_000_000 + 10_100; host.tick();
    assert.ok(cues.some((c) => c[0] === 'water' && c[2] === feet), 'the water surges at the player\'s feet');
    cues.length = 0;
    spawned[0].dead = true; clock += 600; host.tick();
    assert.deepEqual(cues.shift(), ['falls', 'test-boss', [110, 0, 220]], 'the owner sees him fall where he stood');
    clock += 600; host.tick();
    assert.equal(themes.pop(), null, 'asleep again: the theme fades');
    // a fighter who did not own him: the receipt, then the site put to sleep
    me = 'peer-b'; host.heard({ t: 'bw', s: 'test-boss', why: 'awake', owner: 'peer-a', ag: 1000 });
    cues.length = 0;
    host.heard({ t: 'bk', s: 'test-boss', rc: 'z1.x.y' });
    host.heard({ t: 'bw', s: 'test-boss', why: 'asleep' });
    assert.deepEqual(cues.map((c) => c[0]), ['falls'], 'they see the fall at the site');
    host.heard({ t: 'bw', s: 'test-boss', why: 'awake', owner: 'peer-a', ag: 1000 });
    cues.length = 0; clock += 60_000;
    host.heard({ t: 'bw', s: 'test-boss', why: 'asleep' });
    assert.deepEqual(cues, [], 'an owner who left puts him to sleep without a fall');
  } finally { _registryFilesForTest(null); host.dispose(); }
  assert.equal(themes.pop(), null, 'a host disposed lets the theme go');
});

test('a boss hit across two phases in one step stands the adds of both phases', async () => {
  const { createBossHost } = await import('../src/bestiary/bossHost.js');
  const boss = hiddenBoss({ site: { dungeon: { mapId: 77, block: 'N0000005.RDB', at: [10, 0, 20] } },
    phases: [{ below: 0.66, stance: 'circles', adds: [{ slug: 'rattler', n: 1 }] }, { below: 0.33, stance: 'circles', adds: [{ slug: 'rattler', n: 2 }] }] });
  let clock = 1_000_000;
  const spawned = [];
  const host = createBossHost({
    files: () => [boss], now: () => clock,
    place: () => ({ mode: 'dungeon', mapId: 77, blockOrigin: (b) => (b === 'N0000005.RDB' ? [100, 0, 200] : null),
      toSite: (p) => ({ mapId: 77, at: [p[0] - 100, p[1], p[2] - 200] }), toScene: () => null }),
    feet: () => [110, 0, 220], wakingCtx: () => ({ hour: 23, weather: 'rain', moon: 0 }),
    send: () => true, me: () => 'peer-a',
    spawn: async (id, at) => { const f = { mobileType: id, ai: { feet: at }, entity: { health: 3000, maxHealth: 3000 }, dead: false, _ownSeq: 3 }; spawned.push(f); return f; },
    hurt: () => {}, say: () => {},
  });
  _registryFilesForTest([boss, ...registry.all()]);
  try {
    host.heard({ t: 'bw', s: 'test-boss', ok: true, owner: 'peer-a', ag: 0 });
    clock += 600; host.tick(); await Promise.resolve(); await Promise.resolve();
    assert.equal(spawned.length, 1, 'the boss stood');
    spawned[0].entity.health = 500; clock += 600; host.tick();
    assert.equal(spawned[0].entity.kitPhase, 2);
    assert.equal(spawned.length - 1, 3, 'one add for the first phase and two for the second');
  } finally { _registryFilesForTest(null); host.dispose(); }
});

test('the boss theme player asks once per change and loads its music by name', async () => {
  const { bossThemeWant, bossThemeNow, bossThemeUrl } = await import('../src/audio/bossTheme.js');
  assert.match(bossThemeUrl('aldric-theme'), /sfx\/bestiary\/aldric-theme\.mp3$/);
  bossThemeWant('aldric-theme');
  assert.equal(bossThemeNow(), 'aldric-theme', 'wanted (no audio here, so nothing plays)');
  bossThemeWant(null);
  assert.equal(bossThemeNow(), null);
});
