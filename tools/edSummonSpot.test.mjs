// Where Sifrit's summons stand (src/systems/eliteDungeons/edSummonSpot.js): inside her room, on its floor, on her ring.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Collider } from '../src/player/collider.js';
import { identity } from '../src/world/mat4.js';
import { edSummonSpot } from '../src/systems/eliteDungeons/edSummonSpot.js';
import { ED_SIFRIT_SUMMON_RING } from '../src/net/eliteDungeonLaw.js';

// A floor of half-width `h` at y 0, and, with `walls`, four walls 4 m high around it.
function room(h, walls = true) {
  const c = new Collider(() => -Infinity);
  c.addMesh('floor', [-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h], [0, 1, 2, 0, 2, 3], identity());
  if (walls) {
    const quad = (a, b) => c.addMesh(`wall${a}${b}`, [a[0], 0, a[1], b[0], 0, b[1], b[0], 4, b[1], a[0], 4, a[1]], [0, 1, 2, 0, 2, 3], identity());
    quad([-h, -h], [h, -h]); quad([h, -h], [h, h]); quad([h, h], [-h, h]); quad([-h, h], [-h, -h]);
  }
  return c;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const [lo, hi] = ED_SIFRIT_SUMMON_RING;

test('in a walled room, every summon stands inside it, on its floor, on her ring', () => {
  const collider = room(8), rolls = seeded(7);
  for (let i = 0; i < 200; i++) {
    const at = edSummonSpot({ collider, centre: [0, 0, 0], lo, hi, rolls });
    assert.ok(at, `a spot on try ${i}`);
    assert.ok(Math.abs(at[0]) < 8 && Math.abs(at[2]) < 8, `inside the walls: ${at}`);
    assert.ok(Math.abs(at[1]) < 1e-6, `on the floor: ${at}`);
    const d = Math.hypot(at[0], at[2]);
    assert.ok(d >= lo - 1e-6 && d <= hi + 1e-6, `on the ring: ${d}`);
  }
});

test('no summon stands in the player', () => {
  const collider = room(8), rolls = seeded(5), player = [5, 0, 0];
  for (let i = 0; i < 200; i++) {
    const at = edSummonSpot({ collider, centre: [0, 0, 0], lo, hi, player, rolls });
    if (at) assert.ok(Math.hypot(at[0] - player[0], at[2] - player[2]) > 1, `clear of the player: ${at}`);
  }
});

test('on a ledge with no walls, no summon stands past its edge', () => {
  const collider = room(6, false), rolls = seeded(11);
  let found = 0;
  for (let i = 0; i < 200; i++) {
    const at = edSummonSpot({ collider, centre: [0, 0, 0], lo, hi, rolls });
    if (!at) continue;
    found++;
    assert.ok(Math.abs(at[0]) <= 6 && Math.abs(at[2]) <= 6, `over the floor: ${at}`);
  }
  assert.ok(found > 150, `most calls find a spot (${found} / 200)`);
});

test('a room too small for her ring stands no summon', () => {
  assert.equal(edSummonSpot({ collider: room(2), centre: [0, 0, 0], lo, hi, rolls: seeded(3) }), null);
});

test('no collider, no centre: no spot', () => {
  assert.equal(edSummonSpot({ collider: null, centre: [0, 0, 0], lo, hi }), null);
  assert.equal(edSummonSpot({ collider: room(8), centre: null, lo, hi }), null);
});
