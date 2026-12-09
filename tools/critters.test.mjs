// Wilderness critters (src/world/critters/): the day's spots, wandering, the sitter, the pictures shown, feeding, the
// host's targets and the strips on disk. Run: node --test tools/critters.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import {
  CELL_CHANCE, CRITTERS, CRITTER_KINDS, CRITTER_FRAMES, FRAME, NATIVE_PER_METRE, WANDER_METRES, SITTER_LOOK_METRES,
  spotsNear, kindOfRoll, critterOf, stepCritter, seenFromBehind, critterFrame, pickFood, takeOne, feedCritter, yawTo,
} from '../src/world/critters/critterLaw.js';
import { stripFrame } from '../src/world/critters/critterArt.js';
import { createCritters, freshFood } from '../src/world/critters/critterHost.js';
import { kitTargetList, kitHoverName, activateKitTarget } from '../src/bestiary/kitTargets.js';
import { contentOn } from '../src/mods/contentOff.js';

const N = NATIVE_PER_METRE;
const spot = (kind, x = 0, z = 0) => ({ cell: '0,0', day: 1, kind, x, z, yaw: 0, seed: 42 });

test('the switch is on', () => { assert.equal(contentOn('critters'), true); });

test('spots are the same for everyone on a day, change with the day, and stay in reach', () => {
  const here = { x: 123456, z: -654321 };
  const a = spotsNear(here, 10), b = spotsNear(here, 10), c = spotsNear(here, 11);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((s) => s.cell + s.kind + s.x), c.map((s) => s.cell + s.kind + s.x));
  for (const s of a) { assert.ok(Math.hypot(s.x - here.x, s.z - here.z) <= 200 * N); assert.ok(CRITTERS[s.kind]); }
  // About CELL_CHANCE of the cells hold one.
  let cells = 0, held = 0;
  for (let i = 0; i < 40; i++) { const all = spotsNear({ x: i * 400000, z: 0 }, 3, 2000); held += all.length; cells += 1; }
  const perCell = held / (cells * Math.PI * (2000 / 160) ** 2);
  assert.ok(Math.abs(perCell - CELL_CHANCE) < 0.08, `share ${perCell}`);
});

test('every kind can be rolled', () => {
  const seen = new Set();
  for (let r = 0; r < 1; r += 0.001) seen.add(kindOfRoll(r));
  assert.deepEqual([...seen].sort(), [...CRITTER_KINDS].sort());
  assert.equal(kindOfRoll(0.99999), CRITTER_KINDS[CRITTER_KINDS.length - 1]);
});

test('a walker wanders near its spot and never steps where it cannot walk', () => {
  const c = critterOf(spot('mosscap'));
  // A pond inside its range: a straight walk to a dry spot past it would cross water.
  const dry = (x, z) => Math.hypot(x - 4 * N, z) > 2.5 * N;
  const walkable = dry;
  let moved = 0;
  for (let i = 0; i < 20000; i++) {
    const was = c.x;
    stepCritter(c, 0.05, { player: null, walkable });
    if (c.x !== was) moved++;
    assert.ok(dry(c.x, c.z), 'stepped into the water');
    assert.ok(Math.hypot(c.x - c.hx, c.z - c.hz) <= WANDER_METRES * N + 1);
  }
  assert.ok(moved > 1000, 'it should wander');
});

test('a walker stops and looks at a player close by, then goes back to wandering', () => {
  const c = critterOf(spot('wooly'));
  const player = { x: 3 * N, z: 0 };
  for (let i = 0; i < 40; i++) stepCritter(c, 0.05, { player, walkable: () => true });
  assert.equal(c.act, 'watch');
  assert.ok(Math.abs(c.yaw - yawTo(c.x, c.z, player.x, player.z)) < 1e-6);
  const x = c.x;
  stepCritter(c, 0.05, { player, walkable: () => true });
  assert.equal(c.x, x);
  stepCritter(c, 0.05, { player: { x: 50 * N, z: 0 }, walkable: () => true });
  assert.notEqual(c.act, 'watch');
});

test('the sitter never leaves its spot, fidgets, and turns to a player', () => {
  const c = critterOf(spot('tritail'));
  assert.equal(c.sits, true);
  let fidgets = 0;
  const player = { x: 0, z: -(SITTER_LOOK_METRES - 2) * N };
  for (let i = 0; i < 4000; i++) {
    stepCritter(c, 0.05, { player, walkable: () => true });
    assert.equal(c.x, 0); assert.equal(c.z, 0);
    if (c.act === 'fidget') fidgets++;
  }
  assert.ok(fidgets > 0);
  assert.ok(Math.abs(Math.abs(c.yaw) - Math.PI) < 1e-6, `yaw ${c.yaw}`);
});

test('a fed walker eats, then follows the player for a while', () => {
  const c = critterOf(spot('puddling'));
  feedCritter(c);
  assert.equal(c.act, 'eat');
  assert.equal(critterFrame(c), FRAME.eat);
  for (let i = 0; i < 70; i++) stepCritter(c, 0.05, { player: { x: 1 * N, z: 0 }, walkable: () => true });
  assert.notEqual(c.act, 'eat');
  const player = { x: 20 * N, z: 0 };
  for (let i = 0; i < 400; i++) stepCritter(c, 0.05, { player, walkable: () => true });
  assert.ok(Math.hypot(player.x - c.x, player.z - c.z) / N < 3, 'it should keep up');
});

test('front and back pictures switch with a margin, and frames come from the right rows', () => {
  assert.equal(seenFromBehind(0, [0, 0, 0], [0, 0, 5], false), false);
  assert.equal(seenFromBehind(0, [0, 0, 0], [0, 0, -5], false), true);
  // Side on: keeps whichever it showed.
  assert.equal(seenFromBehind(0, [0, 0, 0], [5, 0, 0.1], false), false);
  assert.equal(seenFromBehind(0, [0, 0, 0], [5, 0, 0.1], true), true);
  const c = critterOf(spot('mosscap'));
  c.act = 'walk'; c.anim = 0; c.back = false; assert.equal(critterFrame(c), FRAME.front);
  c.back = true; c.anim = 0.2; assert.equal(critterFrame(c), FRAME.back + 1);
  c.act = 'idle'; c.back = false; c.anim = 1; assert.equal(critterFrame(c), FRAME.idle);
  c.anim = 3.9; assert.equal(critterFrame(c), FRAME.blink);
  assert.equal(CRITTER_FRAMES[FRAME.eat], 'eat-0');
});

test('food: a favourite first, never a quest item, spoiled food named', () => {
  const fresh = (it) => (it.food ? it.food === 'fresh' : null);
  const items = [{ templateIndex: 1, food: 'fresh' }, { templateIndex: 1610, food: 'fresh', questItem: true }, { templateIndex: 1610, food: 'fresh' }];
  assert.deepEqual(pickFood(items, 'mosscap', fresh), { item: items[2], liked: true });
  assert.deepEqual(pickFood(items, 'wooly', fresh), { item: items[0], liked: false });
  assert.deepEqual(pickFood([{ templateIndex: 532, food: 'rotten' }, { templateIndex: 9 }], 'fledge', fresh), { item: null, spoiled: true });
  assert.deepEqual(pickFood([], 'fledge', fresh), { item: null, spoiled: false });
  const stack = { templateIndex: 534, stackCount: 2 }, list = [stack];
  assert.ok(takeOne(list, stack)); assert.equal(stack.stackCount, 1); assert.equal(list.length, 1);
  assert.ok(takeOne(list, stack)); assert.equal(list.length, 0);
  assert.equal(takeOne(list, stack), false);
  // The real foods: a fresh apple, a rotten apple, a foraged mushroom, a sword.
  assert.equal(freshFood({ templateIndex: 532, group: 'UselessItems2' }), true);
  assert.equal(freshFood({ templateIndex: 532, group: 'UselessItems2', foodStage: 3 }), false);
  assert.equal(freshFood({ templateIndex: 1610 }), true);
  assert.equal(freshFood({ templateIndex: 120, group: 'Weapons' }), null);
});

test('a strip frame is cut bottom row first', () => {
  const img = { width: 4, height: 2, data: new Uint8Array([1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0, 5, 0, 0, 0, 6, 0, 0, 0, 7, 0, 0, 0, 8, 0, 0, 0]) };
  const f = stripFrame(img, 1, 2);
  assert.deepEqual([f.width, f.height], [2, 2]);
  assert.deepEqual([...f.data].filter((_, i) => i % 4 === 0), [7, 8, 3, 4]);
});

test('every creature has a strip of 12 frames with only clear and solid pixels', () => {
  for (const kind of CRITTER_KINDS) {
    const png = PNG.sync.read(readFileSync(new URL(`../public/art/bunnyfall-critters/${kind}.png`, import.meta.url)));
    assert.equal(png.width % CRITTER_FRAMES.length, 0, kind);
    for (let i = 3; i < png.data.length; i += 4) assert.ok(png.data[i] === 0 || png.data[i] === 255, `${kind}: alpha ${png.data[i]}`);
  }
});

function fakeWorld(over = {}) {
  const batches = [];
  const renderer = {
    createBillboardBatch: (archive, record, size) => { const b = { archive, record, size, origin: null }; batches.push(b); return b; },
    destroyBillboardBatch: (b) => { b.destroyed = true; },
  };
  const art = { size: () => ({ w: 0.8, h: 1.6 }), dispose() {} };
  const said = [];
  const items = [{ templateIndex: 534, group: 'UselessItems2', name: 'Bread', stackCount: 2 }];
  let saved = 0;
  const w = {
    renderer, art, ready: () => true, here: () => ({ x: 0, z: 0 }), day: () => 5,
    sceneOf: (nx, nz) => [nx / N, 0, nz / N], inTown: () => false, wet: () => false,
    items: () => items, saved: () => { saved++; }, hint: (l) => said.push(l), ...over,
  };
  return { w, batches, said, items, saved: () => saved };
}

test('the host draws the day\'s critters, and feeding one takes a food and is remembered', () => {
  const f = fakeWorld();
  const host = createCritters(f.w);
  try {
    const out = [];
    host.exteriorPeople(out, null, { mwv: { eye: [0, 1.7, 0] } }, 0.05);
    const want = spotsNear({ x: 0, z: 0 }, 5).length;
    assert.ok(want > 0);
    assert.equal(out.length, want);
    for (const b of out) { assert.equal(b.archive, 900700); assert.match(b.record, /^[a-z]+:\d+$/); }
    const targets = kitTargetList().filter((t) => t.key.startsWith('kit:critter|'));
    assert.equal(targets.length, want);
    const key = targets[0].key;
    assert.equal(kitHoverName(key).actions[0].id, 'feed');
    assert.ok(activateKitTarget(key, 'info'));
    assert.equal(f.items[0].stackCount, 2);
    assert.ok(activateKitTarget(key, 'grab'));
    assert.equal(f.items[0].stackCount, 1);
    assert.equal(f.saved(), 1);
    assert.match(f.said.at(-1), /bread/);
    assert.deepEqual(kitHoverName(key).actions, []);
    activateKitTarget(key, 'grab');
    assert.equal(f.items[0].stackCount, 1, 'fed once a day');
    assert.match(f.said.at(-1), /already full/);
    // Out of the world (indoors, travel): the critters go.
    host.indoorFrame();
    assert.ok(out.every((b) => b.destroyed));
  } finally { host.dispose(); }
  assert.equal(kitTargetList().filter((t) => t.key.startsWith('kit:critter|')).length, 0);
});

test('no critters in towns, on water, or with the switch off', () => {
  for (const over of [{ inTown: () => true }, { wet: () => true }, { on: () => false }]) {
    const f = fakeWorld(over);
    const host = createCritters(f.w);
    try {
      const out = [];
      host.exteriorPeople(out, null, {}, 0.05);
      assert.equal(out.length, 0);
    } finally { host.dispose(); }
  }
});
