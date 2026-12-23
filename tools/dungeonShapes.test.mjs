// Dungeon shapes (src/world/dungeonShapes.js): the layouts a world-sized 'medium' dungeon may take.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DUNGEON_SHAPES, shapeRows, shapeForMapId, turnForMapId, isNewShape } from '../src/world/dungeonShapes.js';
import {
  dungeonLocationFor, dungeonSizeFor, worldDungeonSize, onlineDungeonSize, generateMediumDungeon, builtDungeonSize,
  smallerDungeonsStamp, needsStartWarp, MEDIUM_DISTINCT_STAMP, MEDIUM_LAYOUT, MEDIUM_DUNGEONS_STATE, ONLINE_DUNGEONS_STATE,
} from '../src/world/smallerDungeons.js';
import { DUNGEON_ROOM_TAGS, isWorldRoom, dungeonRoomTag } from '../src/net/wire.js';
import { dungeonSizeClass } from '../src/world/dungeonLabel.js';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, z) => `${x},${z}`;

function assertClosed(rows, what) {
  const at = new Map(rows.map(([x, z, border]) => [key(x, z), border]));
  assert.equal(at.size, rows.length, `${what}: two blocks on one cell`);
  assert.deepEqual(rows[0].slice(0, 3), [0, 0, false], `${what}: the starting block is first, at 0,0`);
  const inner = rows.filter((r) => !r[2]);
  for (const [x, z] of inner) for (const [dx, dz] of SIDES) assert.ok(at.has(key(x + dx, z + dz)), `${what}: ${x},${z} opens onto nothing`);
  for (const [x, z] of rows.filter((r) => r[2])) {
    assert.ok(SIDES.some(([dx, dz]) => at.get(key(x + dx, z + dz)) === false), `${what}: border ${x},${z} closes no interior`);
  }
  const seen = new Set([key(0, 0)]);
  const todo = [[0, 0]];
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [dx, dz] of SIDES) {
      const k = key(x + dx, z + dz);
      if (at.get(k) === false && !seen.has(k)) { seen.add(k); todo.push([x + dx, z + dz]); }
    }
  }
  assert.equal(seen.size, inner.length, `${what}: an interior block is cut off from the start`);
}

test('every shape, at every turn, is one connected piece closed by border blocks', () => {
  for (const shape of DUNGEON_SHAPES) for (let turn = 0; turn < 4; turn++) assertClosed(shapeRows(shape, turn), `${shape.name} turn ${turn}`);
});

test('the pair entry covers the cells of MEDIUM_LAYOUT, which still lays the pair out in its own order', () => {
  const pair = DUNGEON_SHAPES.find((s) => s.name === 'medium');
  const cells = (rows) => rows.map(([x, z, b]) => `${x},${z},${b}`).sort();
  assert.deepEqual(cells(shapeRows(pair, 0)), cells(MEDIUM_LAYOUT));
});

test('names, stamps and room tags are unique, and every room tag is a room the relay admits', () => {
  assert.equal(new Set(DUNGEON_SHAPES.map((s) => s.name)).size, DUNGEON_SHAPES.length);
  const stamps = DUNGEON_SHAPES.filter((s) => isNewShape(s.name)).map((s) => s.stamp);
  assert.equal(new Set(stamps).size, stamps.length);
  for (const st of stamps) assert.ok(st > MEDIUM_DISTINCT_STAMP && st !== ONLINE_DUNGEONS_STATE, `stamp ${st} collides with an older stamp`);
  assert.equal(new Set(Object.values(DUNGEON_ROOM_TAGS)).size, Object.keys(DUNGEON_ROOM_TAGS).length);
  for (const s of DUNGEON_SHAPES) {
    const tag = dungeonRoomTag(s.name);
    assert.match(tag, /^\.[a-z]$/, `${s.name} has no room tag`);
    assert.ok(isWorldRoom(`dungeon:m123${tag}`));
  }
  assert.ok(isWorldRoom('dungeon:m123'));
  assert.ok(!isWorldRoom('dungeon:m123.q'));
});

test('the draw is fixed by the map id (pinned, so a reorder or reweight shows here)', () => {
  assert.deepEqual([1, 2, 3, 1000, 1 << 20].map((id) => `${shapeForMapId(id).name}/${turnForMapId(id)}`),
    ['bend/2', 'hook/3', 'line/1', 'zigzag/2', 'bend/3']);
  const counts = Object.fromEntries(DUNGEON_SHAPES.map((s) => [s.name, 0]));
  for (let id = 1; id <= 8000; id++) counts[shapeForMapId(id).name]++;
  for (const [name, n] of Object.entries(counts)) assert.ok(n > 700 && n < 1300, `${name} drawn ${n} of 8000`);
});

// A made-up dungeon of nine blocks: four interiors and five borders.
function fakeDungeon(mapId) {
  const names = ['N0000001.RDB', 'N0000002.RDB', 'N0000003.RDB', 'N0000004.RDB', 'B0000001.RDB', 'B0000002.RDB', 'B0000003.RDB', 'B0000004.RDB', 'B0000005.RDB'];
  return {
    name: 'Test', hasDungeon: true, mapTableData: { mapId },
    dungeon: { blocks: names.map((blockName, i) => ({ blockName, x: i, z: 0, isStartingBlock: i === 0 })) },
  };
}
const idOf = (name) => { for (let id = 1; id < 1e6; id++) if (onlineDungeonSize(fakeDungeon(id)) === 'medium' && shapeForMapId(id).name === name) return id; return 0; };

test('online, a medium dungeon is built in its shape; small and full are as they were', () => {
  for (const s of DUNGEON_SHAPES) {
    const id = idOf(s.name);
    assert.ok(id, s.name);
    const loc = fakeDungeon(id);
    assert.equal(dungeonSizeFor(loc, { online: true }), s.name);
    assert.equal(worldDungeonSize(loc), s.name);
    const built = dungeonLocationFor(loc, { online: true });
    assert.equal(builtDungeonSize(built), s.name);
    const rows = built.dungeon.blocks.map((b) => [b.x, b.z, /^b/i.test(b.blockName)]);
    assertClosed(rows, s.name);
    assert.equal(rows.filter((r) => !r[2]).length, s.cells.length);
    assert.equal(built.dungeon.blocks.filter((b) => b.isStartingBlock).length, 1);
    assert.deepEqual(dungeonLocationFor(loc, { online: true }).dungeon.blocks, built.dungeon.blocks, `${s.name} draws the same twice`);
    assert.equal(dungeonSizeClass(built), s.cells.length <= 4 ? 'medium' : 'large');
    if (s.name === 'medium') {
      assert.deepEqual(built.dungeon.blocks, generateMediumDungeon(loc).dungeon.blocks);
    } else {
      assert.equal(smallerDungeonsStamp(built), s.stamp);
      assert.ok(needsStartWarp(MEDIUM_DUNGEONS_STATE, built), `${s.name}: a save from the old pair warps to the start`);
      assert.ok(!needsStartWarp(s.stamp, built));
    }
  }
});

test('offline, the Medium Dungeons setting still builds the pair', () => {
  const id = idOf('cross');
  const built = dungeonLocationFor(fakeDungeon(id), { setting: false, medium: true, world: false });
  assert.equal(builtDungeonSize(built), 'medium');
  assert.equal(built.dungeon.blocks.length, 8);
});

test('a dungeon of eight blocks or fewer is never laid anew into a shape', () => {
  const id = idOf('line');
  const loc = fakeDungeon(id);
  loc.dungeon.blocks = loc.dungeon.blocks.slice(0, 8);
  const built = dungeonLocationFor(loc, { online: true });
  assert.equal(built, loc);
  assert.equal(builtDungeonSize(built), 'full');
});

test('with the game data, every dungeon built online is closed, and the size classes are unchanged', { skip: !process.env.ARENA2_PATH && 'needs ARENA2_PATH' }, async () => {
  const { MapsFile } = await import('../src/formats/mapsFile.js');
  const A = process.env.ARENA2_PATH;
  const m = new MapsFile();
  m.load(readFileSync(`${A}/MAPS.BSA`), readFileSync(`${A}/CLIMATE.PAK`), readFileSync(`${A}/POLITIC.PAK`));
  const shapes = new Set();
  for (let r = 0; r < m.regionCount; r++) {
    const reg = m.getRegion(r);
    if (!reg) continue;
    for (let l = 0; l < Math.min(m.baseLocationCount(r), reg.locationCount); l++) {
      const loc = m.getLocation(r, l);
      if (!loc?.hasDungeon) continue;
      const built = dungeonLocationFor(loc, { online: true });
      const size = builtDungeonSize(built);
      if (size === 'full') continue;
      if (isNewShape(size)) assert.equal(onlineDungeonSize(loc), 'medium', loc.name);
      shapes.add(size);
      assertClosed(built.dungeon.blocks.map((b) => [b.x, b.z, /^b/i.test(b.blockName)]), loc.name);
    }
  }
  for (const s of DUNGEON_SHAPES) assert.ok(shapes.has(s.name), `no dungeon is built as ${s.name}`);
});
