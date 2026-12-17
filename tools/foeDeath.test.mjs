// L3 (LOOP-09): one foe death arm (src/combat/core/foeDeath.js) for the street and dungeon pools. Each branch with
// recording deps, the order of a death's steps, and a real kill through the street pool (characters/exteriorFoes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { foeDeathArm } from '../src/combat/core/foeDeath.js';
import { createExteriorFoes } from '../src/characters/exteriorFoes.js';
import { makeEnemyEntity } from '../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { registerPlayerKillListener } from '../src/player/playerKills.js';

const SOUL_GEM = { group: 'MiscItems', templateIndex: 274 };   // mysticism.js SOUL_TRAP_TEMPLATE

function deps(o = {}) {
  const log = [];
  const rec = (name, ret) => (...a) => { log.push(name); return ret; };
  return {
    log, d: {
      player: { isPlayer: true, items: [], name: 'P' }, say: (l) => log.push(`say:${l}`), fates: true, fateMine: () => true,
      subdue: rec('subdue', false), lastStand: rec('lastStand'), tearAway: rec('tearAway'), yieldFoe: rec('yield'),
      markDead: (f) => log.push(`markDead:${f.dead === true}`), targetedMe: () => true, scatterBand: rec('scatter'), archive: () => 0,
      corpse: (f) => log.push(`corpse:${f.dead === true}`), rolls: () => 0, ...o,
    },
  };
}
const foe = (o = {}) => ({ mobileType: 7, ai: { detected: false }, ...o, entity: { health: 0, maxHealth: 30, activeEffects: [], items: [], ...(o.entity ?? {}) } });
const blow = (o = {}) => ({ fromPlayer: true, peer: false, kind: 'melee', ...o });

test('a bout fighter is held at the floor, a companion knocked out: nothing else runs', () => {
  const { d, log } = deps();
  const floors = [];
  const f = foe({ entity: { bout: { out: false, hooks: { floor: (x, w) => floors.push(w) } } } });
  assert.equal(foeDeathArm(f, blow(), d), 'bout');
  assert.equal(f.entity.health, 1); assert.equal(f.entity.bout.out, true); assert.deepEqual(floors, [{ fromPlayer: true, striker: null }]);
  assert.equal(foeDeathArm(f, blow(), d), 'bout'); assert.equal(floors.length, 1, 'once out, once told');
  const striker = {};
  const c = foe({ companion: 1 });
  assert.equal(foeDeathArm(c, blow({ striker }), d), 'knocked-out');
  assert.equal(c.entity.health, 1); assert.equal(c._knockedBy, striker);
  assert.deepEqual(log, []);
  assert.equal(f.dead, undefined);
});

test('a revenant\'s stand and yield are decided only where its fate is this client\'s', () => {
  const rev = () => foe({ entity: { revenant: { id: 'r1' } } });
  const rules = (o) => ({ lastStandDue: () => false, mayYield: () => false, willHolds: () => false, ...o });
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ lastStandDue: () => true }) }).d), 'last-stand');
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ lastStandDue: () => true }), fateMine: () => false }).d), 'dead', 'a room\'s shared revenant: no stand of mine');
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ mayYield: () => true, willHolds: () => true }) }).d), 'tore-away');
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ mayYield: () => true }) }).d), 'yielded');
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ mayYield: () => true }), fateMine: () => false }).d), 'dead', 'nor a yield');
  assert.equal(foeDeathArm(rev(), blow(), deps({ rules: rules({ mayYield: () => true }), fates: false }).d), 'dead', 'fates off: no yield');
  assert.equal(foeDeathArm(rev(), blow({ whole: true }), deps({ rules: rules({ lastStandDue: () => true, mayYield: () => true, willHolds: () => true }) }).d), 'yielded',
    'my whole kill passes its stand and its will, and it kneels');
  assert.equal(foeDeathArm(foe(), blow(), deps({ rules: rules({ lastStandDue: () => true }) }).d), 'dead', 'only a revenant stands');
});

test('a subdued foe is taken alive with the blow in hand', () => {
  let seen = null;
  const { d } = deps({ subdue: (f, o) => { seen = o; return true; } });
  const f = foe();
  assert.equal(foeDeathArm(f, blow({ peer: true }), d), 'subdued');
  assert.equal(seen.peer, true); assert.equal(f.dead, undefined);
});

test('the soul trap: tethered at 1 by my own blow with no empty gem; a peer\'s blow kills; a peer\'s trap names its caster', () => {
  const trapped = () => foe({ entity: { activeEffects: [{ kind: 'soulTrap', chance: 100 }] } });
  const { d, log } = deps();
  const f = trapped();
  assert.equal(foeDeathArm(f, blow(), d), 'tethered');
  assert.equal(f.entity.health, 1); assert.equal(f.dead, undefined);
  assert.ok(log.some((l) => l.startsWith('say:')), 'its alert is said');
  const g = trapped();
  assert.equal(foeDeathArm(g, blow({ peer: true }), deps().d), 'dead', 'a peer\'s blow is not tethered');
  const h = foe({ entity: { activeEffects: [{ kind: 'soulTrap', chance: 140, by: 'peerB1' }] } });
  assert.equal(foeDeathArm(h, blow(), deps().d), 'dead');
  assert.deepEqual([h._trapBy, h._trapQ], ['peerB1', 100], 'the caster, its chance bounded');
  const plain = foe(); plain._trapBy = 'stale';
  foeDeathArm(plain, blow(), deps().d);
  assert.deepEqual([plain._trapBy, plain._trapQ], [null, 0], 'a death with no peer trap clears an old trapper');
});

test('a death runs its steps in order: marks, dead, report, notice, revenant, body', () => {
  const kills = [];
  registerPlayerKillListener('foeDeathTest', (e, i) => kills.push(i.kind));
  try {
    const { d, log } = deps({ targetedMe: () => true });
    const f = foe({ ai: { detected: true } });
    assert.equal(foeDeathArm(f, blow({ kind: 'arrow' }), d), 'dead');
    assert.equal(f.dead, true);
    assert.deepEqual(log.slice(0, 2), ['subdue', 'markDead:false'], 'not taken alive, then the marks before `dead`');
    assert.equal(log.at(-1), 'corpse:true', 'the body last');
    assert.ok(log.some((l) => l.startsWith('say:')), 'the death notice');
    assert.deepEqual(kills, ['arrow'], 'my kill reported with its kind');
    kills.length = 0;
    const p = deps();
    foeDeathArm(foe(), blow({ peer: true }), p.d);
    assert.deepEqual(kills, [], 'a peer\'s kill is not mine');
    assert.equal(p.log.some((l) => l.startsWith('say:')), false, 'nor its notice');
    const r = deps();
    foeDeathArm(foe({ entity: { revenant: { id: 'r9', rank: 0 } } }), blow(), { ...r.d, fates: false, fateMine: () => false });
    assert.ok(r.log.includes('scatter'), 'a revenant\'s band breaks');
  } finally { registerPlayerKillListener('foeDeathTest', null); }
});

// The street pool, as tools/blowAnswer.test.mjs builds it.
const any = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), construct: () => any() });
function street() {
  const said = [];
  const player = { isPlayer: true, level: 20, health: 500, maxHealth: 500, items: [], activeEffects: [], skills: Array(35).fill(50), career: {}, stats: {} };
  const pool = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => new Uint8Array(0), getTexture: any(), uploadRecordFrame: any(), playerEntity: player, audio: any(),
    onPlayerHurt: () => {}, currentMinute: () => 720, say: (l) => said.push(l), rolls: () => 0.5 });
  const entity = makeEnemyEntity(7, ENEMY_BASICS[7], null, 5, () => 0.5);
  entity.mobileType = 7; entity.maxHealth = entity.health = 20;
  const sized = { n: 0 }, tex = new Proxy(any(), { get: (t, k) => { if (k === 'getSize') sized.n++; return t[k]; } });   // mintCorpse sizes the body from it
  const f = { seq: 4, mobileType: 7, gender: 'male', entity, tex, sized, ai: { feet: [0, 0, 0], height: 2, radius: 0.5, speed: 0, yaw: 0, isHostile: true, moving: false } };
  pool.foes.push(f);
  return { pool, f, said, player };
}

test('a street kill runs the shared arm with the pool\'s own marks and body', () => {
  const { pool, f, said } = street();
  pool.damageFoe(f, 500, [0, 0, 0], null, { fromPlayer: true });
  assert.equal(f.dead, true);
  assert.equal(f.killedBy, 'player');
  assert.equal(f.corpse, true);
  assert.ok(Number.isFinite(f._diedAt));
  assert.equal(f._trapBy, null);
  assert.equal(f.sized.n, 1, 'its corpse is minted');
  assert.ok(said.length >= 1, `its death is said (${said.join(' | ')})`);
  pool.damageFoe(f, 500, [0, 0, 0], null, { fromPlayer: true });
  assert.equal(said.filter((l) => /died/i.test(l)).length <= 1, true, 'a corpse takes no second death');
});

test('a street foe soul-trapped by me with no empty gem is tethered, not killed; with a gem it dies and fills it', () => {
  const { pool, f, player } = street();
  f.entity.activeEffects = [{ kind: 'soulTrap', chance: 100 }];
  pool.damageFoe(f, 500, [0, 0, 0], null, { fromPlayer: true });
  assert.equal(f.dead, undefined); assert.equal(f.entity.health, 1);
  const gem = { ...SOUL_GEM, trappedSoulType: null };
  player.items.push(gem);
  pool.damageFoe(f, 500, [0, 0, 0], null, { fromPlayer: true });
  assert.equal(f.dead, true);
  assert.equal(gem.trappedSoulType, 7, 'the soul in the gem');
});
