import assert from 'node:assert/strict';
import test from 'node:test';
import { validMineIn, validMineOut, mineRoomOf, MINE_WIRE_SALT, MINE_WIRE_WOODS, MINE_WIRE_MAX, MINE_RELAY_MIN, relaySupportsMine, MINE_DRILL_RELAY_MIN, relaySupportsDrill, MINE_CAVERN_RELAY_MIN, relaySupportsCaverns, MINE_WIDOW_RELAY_MIN, MINE_LADDER_RELAY_MIN, relaySupportsWidow, mineWireState } from '../src/net/mine/mineWire.js';
import { MINE_SALT, mineRoomKey, mineIdOf } from '../src/net/mine/mineSites.js';
import { MINE_WOOD_STRENGTH, MINE_PROPS_MAX, createMineState, stepMine } from '../src/net/mine/mineBrain.js';
import { MINE_SECTIONS, MINE_CHAMBERS, MINE_WALLS, mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_RESET_MAX } from '../src/net/mine/mineVeins.js';
import { RELAY_VERSION, parseClient } from '../src/net/wire.js';

test('the wire pins the laws it does not import', () => {
  assert.equal(MINE_WIRE_SALT, MINE_SALT);
  assert.deepEqual([...MINE_WIRE_WOODS].sort(), Object.keys(MINE_WOOD_STRENGTH).sort());
  assert.ok(MINE_WIRE_MAX.s >= MINE_SECTIONS[1] && MINE_WIRE_MAX.c >= MINE_CHAMBERS[1] && MINE_WIRE_MAX.w >= MINE_WALLS[1]);
  assert.equal(MINE_WIRE_MAX.reset, MINE_RESET_MAX);
  assert.equal(MINE_WIRE_MAX.props, MINE_PROPS_MAX);
  // the relay keeps mines from world278, drills from world279, caverns (rocks, reached, the hall kit) from world288 and
  // Vaskarra from world289, the kit ladder's rung from world290; today's relay is at least the ladder's
  assert.ok(Number(RELAY_VERSION.slice(5)) >= MINE_LADDER_RELAY_MIN);
  assert.ok(MINE_LADDER_RELAY_MIN > MINE_WIDOW_RELAY_MIN);
  // caverns rose to world301 with the depth tiers' plan, past Vaskarra's words (world289), which a page meets only in one
  assert.ok(MINE_CAVERN_RELAY_MIN >= MINE_WIDOW_RELAY_MIN && relaySupportsWidow(RELAY_VERSION) && !relaySupportsWidow('world288'));
  assert.ok(MINE_CAVERN_RELAY_MIN > MINE_DRILL_RELAY_MIN && relaySupportsCaverns(RELAY_VERSION) && !relaySupportsCaverns(`world${MINE_DRILL_RELAY_MIN}`));
  assert.ok(MINE_DRILL_RELAY_MIN > MINE_RELAY_MIN && relaySupportsDrill(RELAY_VERSION) && !relaySupportsDrill(`world${MINE_RELAY_MIN}`));
  assert.ok(relaySupportsMine(RELAY_VERSION) && !relaySupportsMine('world277') && !relaySupportsMine(null));
});

// BUNNYFALL (2026-12-03, cavern shapes): the hall kit changes what a cavern's plan holds (its holes, walls and halls), and
// the relay builds the same plan, so a page with the kit meets only a relay with it. world288 (review I1/I2/I5): the plan
// from engine-independent maths with walkable ramps, and the relay works only a page that builds it (MINE_CAVERN_PLAN).
// BUNNYFALL (2026-12-03, cavern boss): the den changed the plan (MINE_CAVERN_PLAN 2), which a world288 relay does not build:
// a page meets caverns only at world289.
// BUNNYFALL (2026-12-12, depth tiers): Society seals and tier ores changed the plan again (MINE_CAVERN_PLAN 3): from world301.
test('cavern shapes: caverns need world301, whose relay builds the seals and tier ores', () => {
  assert.equal(relaySupportsCaverns('world288'), false);
  assert.equal(relaySupportsCaverns('world300'), false);
  assert.equal(relaySupportsCaverns('world301'), true);
  assert.ok(relaySupportsCaverns(RELAY_VERSION));
});

// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's words - a player in the den says where (`den`), a finished mining
// act on one of her parts says which and its score (`bp`) - and her fight in the state, from world289.
test('cavern boss: the den and bp words, and their refusals', () => {
  assert.equal(MINE_WIDOW_RELAY_MIN, 289);
  assert.equal(relaySupportsWidow('world288'), false);
  assert.equal(relaySupportsWidow('world289'), true);
  assert.deepEqual(validMineIn({ t: 'mn', k: 'den', x: -12.5, z: 300 }), { k: 'den', x: -12.5, z: 300 });
  for (const bad of [{ x: NaN, z: 0 }, { x: 0 }, { x: 100001, z: 0 }, { x: 0, z: '1' }]) assert.equal(validMineIn({ t: 'mn', k: 'den', ...bad }), null);
  // an honest act at tier 5 scores 7 or 8 (strikesFor(5) points, a glint's 2 overshooting by one): never more
  assert.deepEqual(validMineIn({ t: 'mn', k: 'bp', p: 4, n: 8 }), { k: 'bp', p: 4, n: 8 });
  for (const bad of [{ p: 5, n: 7 }, { p: -1, n: 7 }, { p: 0, n: 0 }, { p: 0, n: 9 }, { p: 0.5, n: 7 }, { p: 0 }]) assert.equal(validMineIn({ t: 'mn', k: 'bp', ...bad }), null);
});

test('cavern boss: a state with her passes the wire; a broken one does not, and her receipts never ride it', () => {
  const L = mineLayout(101, 1000);
  const st = { ...createMineState(L, 1_800_000_000) };
  const boss = /** @type {any} */ (mineWireState(st, 1_800_000_000_000)).boss;   // as the relay fans it
  assert.equal(boss.rc, undefined);
  assert.equal(boss.now, 1_800_000_000_000);
  assert.ok(boss.ph === 'sleep');
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: { ...st, boss }, ev: ['w:charge', 'brood:4', 'part:4'] }));
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: { ...st, boss: { ...boss, party: undefined } } }));
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: { ...st, boss: { ...boss, party: 16, hp: [800, 800, 640, 640, 987] } } }));
  for (const bad of [{ ph: 'nap' }, { hp: [1, 2, 3] }, { party: 0 }, { party: 17 }, { party: 1.5 }, { x: NaN }, { u: 'soon' }, { hit: Array(33).fill('a') }, { paid: [7] }, { now: null }, { rc: { a: 'b1.x.y' } }]) {
    assert.equal(validMineOut({ t: 'mn', k: 'st', st: { ...st, boss: { ...boss, ...bad } } }), null, JSON.stringify(bad));
  }
});

test('a mine room reads back its pixel, with or without its size tag; another room reads as none', () => {
  const key = mineRoomKey(616, 398);
  assert.deepEqual(mineRoomOf(key), { px: 616, py: 398, id: mineIdOf(616, 398) });
  assert.deepEqual(mineRoomOf(`${key}.s`), { px: 616, py: 398, id: mineIdOf(616, 398) });
  assert.equal(mineRoomOf(`dungeon:m${(1 << 20) | 398616}`), null);   // a spawned dungeon's (salt 1)
  assert.equal(mineRoomOf('interior:m5.3'), null);
  assert.equal(mineRoomOf('dungeon:m007'), null);
});

test('a client word is projected, and one out of shape is refused', () => {
  assert.deepEqual(validMineIn({ t: 'mn', k: 'hi', r: 3 }), { k: 'hi', r: 3, cv: 0 });
  assert.deepEqual(validMineIn({ t: 'mn', k: 'strike', s: 2, c: 1, extra: 1 }), { k: 'strike', s: 2, c: 1 });
  assert.deepEqual(validMineIn({ t: 'mn', k: 'prop', s: 0, c: 0, w: 4, wood: 'oak' }), { k: 'prop', s: 0, c: 0, w: 4, wood: 'oak' });
  for (const bad of [
    { t: 'mn', k: 'strike', s: 9, c: 0 }, { t: 'mn', k: 'prop', s: 0, c: 0, w: -1, wood: 'oak' }, { t: 'mn', k: 'prop', s: 0, c: 0, w: 1, wood: 'balsa' },
    { t: 'mn', k: 'hi', r: -1 }, { t: 'mn', k: 'dance' }, { t: 'kt', k: 'strike', s: 0, c: 0 }, null,
  ]) assert.equal(validMineIn(bad), null);
  assert.deepEqual(parseClient(JSON.stringify({ t: 'mn', k: 'strike', s: 1, c: 2 }), { hasHello: true }), { t: 'mn', k: 'strike', s: 1, c: 2 });
  assert.ok(parseClient(JSON.stringify({ t: 'mn', k: 'strike', s: 1, c: 99 }), { hasHello: true }).error);
});

test('a relay word carries a real mine state and its events', () => {
  const st = createMineState(mineLayout(398616, 2), 1_800_000_000);
  assert.ok(validMineOut({ t: 'mn', k: 'st', st }));
  const r = stepMine(st, { op: 'prop', s: 0, c: 0, w: 0, wood: 'teak', by: 'a' }, 1_800_000_001);
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: r.state, ev: r.events }));
  assert.ok(validMineOut({ t: 'mn', k: 'no', e: 'taken' }));
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: { ...st, stab: [] } }), null);
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: { ...st, props: [{ s: 0, c: 0, w: 0, wood: 'balsa' }] } }), null);
});
