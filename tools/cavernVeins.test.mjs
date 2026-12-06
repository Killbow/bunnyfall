// BUNNYFALL (2026-12-03, deep caverns): a cavern's walls wander off its plan, so its vein glints are snapped onto the
// built rock - in front of the real wall, on the real floor. Without a ray (or on a miss) a glint keeps its plan spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { standCaveVeins } from '../src/professions/mineHost.js';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { cavernField } from '../src/world/mine/cavernField.js';
import { mineVeins } from '../src/net/mine/mineVeins.js';

const L = cavernLayout(101, 1000), field = cavernField(L);
// A ray against the rock field, marched: as the collider answers, the distance to the first rock, else Infinity.
const ray = (o, d, max) => { for (let t = 0; t <= max; t += 0.02) if (field.sample(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) >= 0) return t; return Infinity; };

test('snapped glints stand in open air on the floor, about a reach off the wall', () => {
  const plain = standCaveVeins({ mine: 101, reset: 1000 });
  const snapped = standCaveVeins({ mine: 101, reset: 1000, ray });
  const veins = mineVeins(L);
  assert.equal(snapped.length, plain.length);
  let moved = 0;
  snapped.forEach((n, i) => {
    assert.equal(n.key, plain[i].key);
    const [x, y, z] = n.local;
    assert.ok(field.sample(x, y + 0.3, z) < 0, `${n.key} sunk`);
    assert.ok(field.sample(x, y - 0.3, z) > 0, `${n.key} floats`);
    const v = veins[i], wall = ray([x, v.at[1] + 0.2, z], [-v.n[0], 0, -v.n[2]], 4);
    assert.ok(Math.abs(wall - 1.35) < 0.1, `${n.key} ${wall} from the wall`);
    if (Math.hypot(x - plain[i].local[0], y - plain[i].local[1], z - plain[i].local[2]) > 0.05) moved++;
  });
  assert.ok(moved > 0);
});

test('a ray that misses leaves the plan spot', () => {
  assert.deepEqual(standCaveVeins({ mine: 101, reset: 1000, ray: () => Infinity }), standCaveVeins({ mine: 101, reset: 1000 }));
});
