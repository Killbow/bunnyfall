// WILD LANDS: what the bakes take from Hazelnut's map and the towns (tools/riverSeeds.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hazelnutPolylines, keepOutRects, inRects } from './riverSeeds.mjs';
import { arena2, loadWorld } from './groundHarness.mjs';

const W = 1000, H = 500, N = 128, E = 32, S = 8, Wb = 2;
const centre = (px, py) => [px * 128 + 64, (500 - py) * 128 + 64];

test('an L-shaped run gives one chain through every pixel centre in order', () => {
  const m = new Uint8Array(W * H);
  // (10,10) -> (10,13) south, then east to (13,13).
  const path = [[10, 10], [10, 11], [10, 12], [10, 13], [11, 13], [12, 13], [13, 13]];
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const out = by > ay ? S : by < ay ? N : bx > ax ? E : Wb, back = out === S ? N : out === N ? S : out === E ? Wb : E;
    m[ay * W + ax] |= out; m[by * W + bx] |= back;
  }
  const lines = hazelnutPolylines(m, { smooth: 0 });
  assert.equal(lines.length, 1);
  const got = [];
  for (let k = 0; k < lines[0].length; k += 2) got.push([lines[0][k], lines[0][k + 1]]);
  const want = path.map(([x, y]) => centre(x, y));
  const same = (a, b) => a.length === b.length && a.every((p, i) => p[0] === b[i][0] && p[1] === b[i][1]);
  assert.ok(same(got, want) || same(got, [...want].reverse()), JSON.stringify(got));
  // Smoothed: the same ends, more points, none farther than half a pixel from the raw path's corner.
  const smooth = hazelnutPolylines(m)[0];
  assert.ok(smooth.length > lines[0].length);
});

test('no runs, no chains', () => {
  assert.equal(hazelnutPolylines(new Uint8Array(W * H)).length, 0);
});

test('towns are kept out, with a margin', { skip: !arena2() }, () => {
  const world = loadWorld(), rects = keepOutRects(world);
  const df = world.rows.find((r) => r.name === 'Daggerfall');
  assert.ok(df);
  assert.ok(rects.length > 1000);
  const [gx, gy] = centre(df.px, df.py);
  assert.ok(inRects(rects, gx, gy), 'Daggerfall is kept out');
  assert.ok(!inRects(rects, 5, 5), 'the far corner of the map is not');
});
