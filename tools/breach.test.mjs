// The Breach's Long Shadow: the shadow rules (systems/breach/shadowLaw.js), the director on the client that runs the
// boss (systems/breach/longShadow.js), and the lane as a peer rebuilds it from the foe stream.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHADOW_BOSS_ID, SHADOW_BOSS_SLUG, SHADOW_LEN, SHADOW_FIRST_S, SHADOW_OVERSHOOT_M, SHADOW_LANE_HALF_W, SHADOW_SHADE_ID,
  shadowOf, shadowLane, shadowInLane, shadowPhase, shadowGap, shadowWindup, shadowMarks, shadowPick, shadowPlan, shadowFightStart,
} from '../src/systems/breach/shadowLaw.js';
import { longShadowDirector, SHADOW_LIGHT } from '../src/systems/breach/longShadow.js';
import { registry } from '../src/bestiary/registry.js';
import { phaseAt } from '../src/bestiary/arena.js';
import { makeBlow, bossifyBlow, inBlow, liveBlows, resetBlows } from '../src/ai/foeBlows.js';
import { blowWire, applyBlowRecord } from '../src/ai/puppetBlows.js';
import { LOCAL_TARGET } from '../src/ai/tactics.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('the boss file is the one the law names, and its phases are the law\'s', () => {
  const file = registry.bySlug(SHADOW_BOSS_SLUG);
  assert.equal(file.id, SHADOW_BOSS_ID);
  assert.equal(registry.byId(SHADOW_SHADE_ID).slug, 'lightless-shade');
  for (let share = 1; share >= 0; share -= 0.01) assert.equal(shadowPhase(share), phaseAt(file.boss, share), `share ${share}`);
  const moves = [...file.fight.combos, ...file.boss.phases.flatMap((p) => p.combos)].flatMap((c) => c.steps.map((s) => s.move));
  assert.equal(moves.includes('lunge'), false, 'every lunge it throws is a shadow strike');
});

test('a shadow points from the light through the feet, and grows with distance up to its cap', () => {
  const s = shadowOf([0, 0, 0], [5, 1, 0], 0);
  assert.deepEqual(s.dir, [1, 0]);
  assert.equal(s.len, SHADOW_LEN[0].min + SHADOW_LEN[0].k * 5);
  assert.deepEqual(s.end, [5 + s.len, 1, 0]);
  const away = shadowOf([10, 0, 10], [10, 0, 4], 0);
  assert.ok(near(away.dir[0], 0) && near(away.dir[1], -1), 'away from the light, whichever side');
  assert.equal(shadowOf([0, 0, 0], [0, 0, 1], 0).len, SHADOW_LEN[0].min + SHADOW_LEN[0].k);
  assert.equal(shadowOf([0, 0, 0], [0, 0, 100], 0).len, SHADOW_LEN[0].max, 'capped');
  assert.ok(near(shadowOf([0, 0, 0], [0, 0, 0.1], 0).len, SHADOW_LEN[0].min + SHADOW_LEN[0].k * 0.1), 'at the light\'s foot: the shortest');
  const at = shadowOf([0, 0, 0], [0, 0, 0], 0, Math.PI / 2);
  assert.ok(near(at.dir[0], 1) && near(at.dir[1], 0, 1e-12), 'on the light: the fallback way');
  assert.ok(shadowOf([0, 0, 0], [5, 0, 0], 2).len > shadowOf([0, 0, 0], [5, 0, 0], 0).len, 'the dimmed light throws longer shadows');
  assert.equal(shadowOf([0, 0, 0], [0, 0, 100], 2).len, SHADOW_LEN[2].max);
});

test('a lane runs from the shadow\'s end back through the feet, and a step sideways leaves it', () => {
  const feet = [5, 0, 0], s = shadowOf([0, 0, 0], feet, 0), lane = shadowLane(feet, s.dir, s.len);
  assert.deepEqual(lane.origin, s.end);
  assert.ok(near(lane.yaw, -Math.PI / 2), 'it faces the light');
  assert.equal(lane.len, s.len + SHADOW_OVERSHOOT_M);
  assert.ok(shadowInLane(lane, feet[0], feet[2]), 'standing still is inside');
  assert.ok(shadowInLane(lane, feet[0] - SHADOW_OVERSHOOT_M + 0.1, 0), 'a short step toward the light is still inside');
  assert.ok(!shadowInLane(lane, feet[0], SHADOW_LANE_HALF_W + 0.2), 'a step to the side is out');
  assert.ok(!shadowInLane(lane, feet[0] - SHADOW_OVERSHOOT_M - 0.5, 0), 'past the lane\'s end is out');
});

test('the boss\'s lunge, as both ends build it, strikes exactly the lane', () => {
  const feet = [3, 0, -4], s = shadowOf([0, 0, 0], feet, 2), lane = shadowLane(feet, s.dir, s.len);
  const b = makeBlow('lunge', lane.origin, lane.yaw, 0);
  b.ahead = lane.len;
  bossifyBlow(b, SHADOW_BOSS_ID);
  assert.equal(b.dim.len, lane.len);
  assert.equal(b.dim.every, true);
  for (let x = -20; x <= 20; x += 0.7) for (let z = -20; z <= 20; z += 0.7) assert.equal(inBlow(b, x, z), shadowInLane(lane, x, z), `${x},${z}`);
  const other = makeBlow('lunge', [0, 0, 0], 0, 0);
  bossifyBlow(other, 3250);
  assert.equal(other.dim, undefined, 'another boss\'s lunge is untouched');
});

test('strike timing by phase, and how many players a strike marks', () => {
  assert.deepEqual([0, 1, 2].map(shadowGap), [12, 10, 7]);
  assert.ok([0, 1, 2].every((p) => shadowWindup(p) >= 1.6 && shadowWindup(p) <= 2));
  assert.equal(shadowMarks(0, 4), 1);
  assert.equal(shadowMarks(1, 1), 1, 'alone: one mark, even below 60%');
  assert.equal(shadowMarks(1, 2), 2);
  assert.equal(shadowMarks(2, 4), 2);
  assert.equal(shadowMarks(1, 0), 0);
});

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, feet: [i * 3, 0, 2] }));
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('target choice with one to four players: distinct, and the last marked waits a turn', () => {
  for (let n = 1; n <= 4; n++) {
    for (const phase of [0, 1, 2]) {
      const marks = shadowPick(players(n), shadowMarks(phase, n), [], Math.random);
      assert.equal(marks.length, shadowMarks(phase, n));
      assert.equal(new Set(marks).size, marks.length);
    }
  }
  assert.deepEqual(shadowPick(players(1), 1, ['p0'], Math.random), ['p0'], 'alone, you are marked every time');
  assert.deepEqual(shadowPick(players(2), 1, ['p0'], seq(0)), ['p1']);
  assert.deepEqual(shadowPick(players(3), 2, ['p1'], seq(0)), ['p0', 'p2']);
  assert.deepEqual(shadowPick(players(2), 2, ['p0', 'p1'], seq(0.9)).sort(), ['p0', 'p1']);
});

test('the plan: the first strike after the pull, then one every gap, two marks below 60%', () => {
  const st = shadowFightStart(100);
  assert.equal(shadowPlan(st, { now: 100 + SHADOW_FIRST_S - 0.1, phase: 0, players: players(4), rng: seq(0) }), null);
  const a = shadowPlan(st, { now: 100 + SHADOW_FIRST_S, phase: 0, players: players(4), rng: seq(0) });
  assert.equal(a.length, 1);
  assert.equal(st.nextAt, 100 + SHADOW_FIRST_S + 12);
  assert.equal(shadowPlan(st, { now: st.nextAt - 1, phase: 1, players: players(4), rng: seq(0) }), null);
  const b = shadowPlan(st, { now: st.nextAt, phase: 1, players: players(4), rng: seq(0) });
  assert.equal(b.length, 2);
  assert.ok(!b.includes(a[0]), 'the one marked last time is spared while others can be marked');
  const t = st.nextAt;
  shadowPlan(st, { now: t, phase: 2, players: players(4), rng: seq(0) });
  assert.equal(st.nextAt, t + 7);
  const empty = shadowFightStart(0);
  assert.equal(shadowPlan(empty, { now: 99, phase: 0, players: [], rng: seq(0) }), null, 'nobody near the light: no strike, and it stays due');
});

// A boss as dutyHost hands it to the director: its brain's state (ai/tactics.js `_tac`) and the run's layout.
function rig({ health = 1, peers = [] } = {}) {
  resetBlows();
  const T = { now: 0 }, said = [], spawned = [];
  const boss = {
    mobileType: SHADOW_BOSS_ID,
    entity: { mobileType: SHADOW_BOSS_ID, dutyBoss: SHADOW_BOSS_SLUG, maxHealth: 1000, health: 1000 * health, kitPhase: shadowPhase(health), dutyN: 1 },
    ai: { feet: [0, 0, 0], yaw: 0, _tac: { state: 'engage', blow: null, puppet: false } },
  };
  const ctx = { enemies: [{ dutyBoss: SHADOW_BOSS_SLUG, x: 0, y: 0, z: 0 }], foes: [boss], spawnLooseFoe: (type, at) => { spawned.push([type, at]); return null; } };
  const dir = longShadowDirector({ say: (s) => said.push(s), peers: () => peers, rng: seq(0), clock: () => T.now, wall: () => T.now, fx: () => {} });
  return { T, said, spawned, boss, ctx, dir };
}

test('the runner\'s strike: the boss rises at the shadow\'s end, winds up the lane, then runs down it', () => {
  const { T, boss, ctx, dir, said } = rig();
  const me = [6, 0, 0];
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  assert.equal(boss.ai._tac.state, 'engage', 'nothing before the first gap');
  T.now = SHADOW_FIRST_S;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  const s = shadowOf([0, 0, 0], me, 0);
  assert.deepEqual(boss.ai.feet, s.end, 'moved to the far end of my shadow');
  const b = boss.ai._tac.blow;
  assert.equal(boss.ai._tac.state, 'windup');
  assert.equal(liveBlows().get(boss.ai), b);
  assert.equal(b.kind, 'lunge');
  assert.equal(b.dim.len, s.len + SHADOW_OVERSHOOT_M);
  assert.equal(b.key, LOCAL_TARGET, 'judged at whoever the boss hunts when it lands');
  assert.ok(inBlow(b, me[0], me[2]));
  assert.ok(said.some((l) => /Step aside/.test(l)), 'the marked player is told');
  assert.equal(boss.ai._blowWind, true, 'it holds its wind-up pose instead of attacking');
  // the brain lands it (ai/tactics.js resolveLanding), then the boss runs down the lane
  boss.ai._tac.landed = { blow: b, at: T.now + 2 };
  boss.ai._tac.blow = null; boss.ai._tac.state = 'overreach';
  T.now += 2;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  T.now += 0.25;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  assert.ok(Math.hypot(boss.ai.feet[0] - me[0], boss.ai.feet[2] - me[2]) < 1, 'it ends at my feet');
  assert.equal(dir.fight(boss).strike, null);
});

test('below 60% with two players: two marks, the second after the first lands, and a shade rises', () => {
  const peer = { id: 'peer-1', feet: [-5, 0, 3] };
  const { T, boss, ctx, dir, spawned } = rig({ health: 0.5, peers: [peer] });
  const me = [6, 0, 0];
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  T.now = SHADOW_FIRST_S;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  const first = boss.ai._tac.blow;
  assert.ok(first);
  assert.equal(dir.fight(boss).queue.length, 1);
  boss.ai._tac.landed = { blow: first, at: T.now }; boss.ai._tac.blow = null; boss.ai._tac.state = 'engage';
  T.now += 1.8;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0][0], SHADOW_SHADE_ID);
  T.now += 0.3; dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);   // the run down the lane ends
  T.now += 0.7; dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);   // the second mark's tell
  const second = boss.ai._tac.blow;
  assert.ok(second && second !== first);
  const marked = [me, peer.feet].filter((p) => inBlow(second, p[0], p[2]));
  const firstMarked = [me, peer.feet].filter((p) => inBlow(first, p[0], p[2]));
  assert.equal(marked.length, 1);
  assert.notDeepEqual(marked[0], firstMarked[0], 'two different players');
  // the marked player becomes the boss's target, so whoever is marked takes the full blow (dungeonContext shadowTarget)
  const targets = { '.': { me: true }, 'peer-1': { peer: true } };
  const { T: T2, boss: b2, ctx: c2, dir: d2 } = rig({ health: 0.5, peers: [peer] });
  c2.shadowTarget = (id) => targets[id] ?? null;
  d2.frame(b2, SHADOW_BOSS_SLUG, c2, me, false);
  T2.now = SHADOW_FIRST_S;
  d2.frame(b2, SHADOW_BOSS_SLUG, c2, me, false);
  const hit = inBlow(b2.ai._tac.blow, me[0], me[2]) ? targets['.'] : targets['peer-1'];
  assert.equal(b2.ai.target, hit, 'the boss hunts the player it marked');
});

test('a peer rebuilds the same lane from the foe stream and judges its own feet', () => {
  const { T, boss, ctx, dir } = rig({ health: 0.2 });
  const me = [2, 0, 9];
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  T.now = SHADOW_FIRST_S;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  const b = boss.ai._tac.blow;
  const r = blowWire(boss.ai, T.now, (p) => p, 1);
  assert.equal(r.wk & 7, 0, 'a lunge on the wire');
  assert.ok(near(r.wp, b.ahead, 0.006), 'its length rides as `wp`');
  const puppet = { feet: [0, 0, 0] };
  applyBlowRecord(puppet, r, { origin: r.wo, me: false, entity: { mobileType: SHADOW_BOSS_ID }, now: T.now, rate: 1 });
  const pb = puppet._tac.blow;
  assert.ok(pb, 'the peer holds the wind-up');
  assert.ok(near(pb.dim.len, b.dim.len, 0.006));
  assert.equal(pb.dim.every, true, 'everyone in the lane is judged (bestiary/kitShots.js)');
  for (let x = -20; x <= 20; x += 0.9) for (let z = -20; z <= 20; z += 0.9) {
    if (Math.abs(Math.abs(-(x - b.origin[0]) * Math.cos(b.yaw) + (z - b.origin[2]) * Math.sin(b.yaw)) - SHADOW_LANE_HALF_W) < 0.02) continue;
    assert.equal(inBlow(pb, x, z), inBlow(b, x, z), `${x},${z}`);
  }
});

test('a hand-over: a copy run elsewhere keeps no fight; the new runner picks up from the boss\'s health', () => {
  const { T, boss, ctx, dir } = rig({ health: 0.2 });
  const me = [6, 0, 0];
  T.now = 50;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, true);
  assert.equal(dir.fight(boss), null, 'a puppet decides nothing');
  T.now = 60;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  assert.equal(dir.fight(boss).nextAt, 60 + SHADOW_FIRST_S, 'the first strike a short while after taking over');
  T.now = 60 + SHADOW_FIRST_S;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  const b = boss.ai._tac.blow;
  assert.equal(b.dim.len, shadowOf([0, 0, 0], me, 2).len + SHADOW_OVERSHOOT_M, 'the dimmed light, read off its health');
  assert.equal(dir.fight(boss).nextAt, 60 + SHADOW_FIRST_S + 7);
});

test('a boss not yet pulled, a puppet, or another boss throws no strike', () => {
  const { T, boss, ctx, dir } = rig();
  boss.entity.dutyN = undefined;
  T.now = 99;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, [6, 0, 0], false);
  assert.equal(boss.ai._tac.state, 'engage');
  boss.entity.dutyN = 1;
  dir.frame(boss, 'breach-wall-warden', ctx, [6, 0, 0], false);
  assert.equal(boss.ai._tac.state, 'engage');
  boss.ai._tac.puppet = true;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, [6, 0, 0], false);
  assert.equal(boss.ai._tac.blow, null);
});

test('the cold light is a real light while the boss stands, dimmer below 25%, gone when it falls', () => {
  const { T, boss, ctx, dir } = rig();
  const me = [6, 0, 0];
  assert.deepEqual(dir.lights(), [], 'no light before the boss is drawn');
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, false);
  const [l] = dir.lights();
  assert.ok(l && l.x === 0 && l.z === 0 && l.y === SHADOW_LIGHT.up && l.range > 10 && l.color === SHADOW_LIGHT.color);
  boss.entity.kitPhase = 2;
  T.now += 0.1;
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, true);
  assert.ok(dir.lights()[0].range < l.range && dir.lights()[0].color === SHADOW_LIGHT.dim, 'a peer sees the same light, dimmed');
  T.now += 2;
  assert.equal(dir.lights().length, 1, 'a slow frame or two does not blink it');
  T.now += 2;
  assert.deepEqual(dir.lights(), [], 'out once the boss is no longer drawn');
  dir.frame(boss, SHADOW_BOSS_SLUG, ctx, me, true);
  boss.entity.health = 0;
  assert.deepEqual(dir.lights(), [], 'it goes out when the boss falls');
});
