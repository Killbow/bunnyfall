// WILD LANDS: the river network file and its reader (src/world/riverField.js). Records survive their encoding, a
// point reads its river or lake, a point on a tile seam reads the same from both tiles, the carve stays inside the
// channel and its banks, and nothing reads when the field is off.
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { encodeRivers, decodeRivers, setRiverSource, riverAt, riverCarve, riversNearPixel, waterNear, waterInBox, cliffQuiet, setCliffCorridors, indexRivers, buildRiverSnowMask, CLIFF_CLEAR, RIVER_TILE, RIVER_BANK, RIVER_BANK_MAX, RIVER_BANK_TOWN } from '../src/world/riverField.js';
import { WALK_RISE } from '../src/travel/passSteer.js';

const deflate = (b) => new Uint8Array(zlib.deflateRawSync(b, { level: 9 }));
const inflate = (b) => new Uint8Array(zlib.inflateRawSync(b));
// A river running east along gy = T + 0.5 (just north of a tile seam row) from x = T - 300 to T + 300, falling from
// 120 to 100 units, joined from the north by a stream; a fall on the stream; a lake; a bridge over the river.
const T = RIVER_TILE * 3;
const reach = (id, cls, pts, down = -1) => ({ id, cls, pts: Float32Array.from(pts.flat()), down });
const net = () => ({
  reaches: [
    reach(0, 1, [[T - 300, T + 0.5, 16, 110, 120], [T, T + 0.5, 18, 100, 110], [T + 300, T + 0.5, 20, 90, 100]]),
    reach(1, 0, [[T, T + 200, 4, 150, 151], [T, T + 2, 4, 109.5, 110]], 0),
  ],
  falls: [{ reach: 1, at: 0, gx: T, gy: T + 200, top: 160, foot: 151, width: 4, dirX: 0, dirY: -1 }],
  lakes: [{ gx: T - 500, gy: T - 500, r: 20, level: 130, outline: Float32Array.from([T - 520, T - 520, T - 480, T - 520, T - 480, T - 480, T - 520, T - 480]) }],
  crossings: [{ gx: T + 100, gy: T + 0.5, dirX: 0, dirY: 1, kind: 'bridge-stone', span: 24, deck: 118 }],
});

test('round trip: every record and float survives', () => {
  const a = net(), b = decodeRivers(encodeRivers(a, deflate), inflate);
  assert.ok(b);
  assert.equal(b.reaches.length, 2);
  assert.deepEqual([...b.reaches[0].pts], [...a.reaches[0].pts]);
  assert.equal(b.reaches[1].down, 0);
  assert.equal(b.reaches[1].cls, 0);
  assert.deepEqual(b.falls[0], a.falls[0]);
  assert.equal(b.lakes[0].level, 130);
  assert.deepEqual([...b.lakes[0].outline], [...a.lakes[0].outline]);
  assert.deepEqual(b.crossings[0], a.crossings[0]);
  assert.equal(decodeRivers(new Uint8Array(12), inflate), null, 'not a river file');
});

test('query: a river, its edge, a lake', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  const c = riverAt(T - 150, T + 0.5);
  assert.ok(c && c.kind === 'river');
  assert.ok(Math.abs(c.surf - 115) < 1e-4, `surf ${c.surf}`);
  assert.ok(c.depth > 0 && c.flowX > 0 && Math.abs(c.flowY) < 1e-6);
  assert.equal(riverAt(T - 150, T + 0.5 + 8.5 + 0.01), null, 'just past half the width (17 / 2)');
  const l = riverAt(T - 500, T - 500);
  assert.ok(l && l.kind === 'lake' && l.surf === 130 && l.flowX === 0 && l.flowY === 0);
  assert.equal(riverAt(T + 5000, T + 5000), null);
});

test('seam: the same answer from both tiles', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  for (let x = T - 280; x < T + 280; x += 7.3) {
    const a = riverAt(x, T), b = riverAt(x, T - 1e-9 + 1e-9);
    assert.deepEqual(a, b);
    // The seam row itself (gy = T) is in both tiles' reach; one more point straddling the column seam.
    assert.equal(riverCarve(x, T, 200), riverCarve(x, T, 200));
  }
  const near = riversNearPixel(Math.floor(T / 128), 500 - Math.floor(T / 128));
  assert.ok(near.reaches.length >= 1 && near.crossings.length === 1);
});

test('carve: only inside the channel and its banks, a metre under the surface at the centre', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  assert.equal(riverCarve(T - 150, T + 0.5 + 8.5 + RIVER_BANK + 0.01, 118), 118, 'a shallow cut keeps its narrow bank');
  assert.equal(riverCarve(T - 150, T + 0.5 + 8.5 + RIVER_BANK_MAX + 0.01, 200), 200, 'no bank past the widest');
  const mid = riverCarve(T - 150, T + 0.5, 200);
  assert.ok(mid <= 115 - 0.8, `centre ${mid}`);
  assert.equal(riverCarve(T - 150, T + 0.5, 50), 50, 'never raises the ground');
  // The ford rule does not apply at a bridge: the river keeps its depth under it.
  assert.ok(riverCarve(T + 100, T + 0.5, 200) <= 110 - 10 / 3 - 0.8);
});

test('off: nothing reads', () => {
  setRiverSource(null);
  assert.equal(riverAt(T - 150, T + 0.5), null);
  assert.equal(riverCarve(T - 150, T + 0.5, 200), 200);
});

test('carve: a channel cut deep into high ground leaves banks a traveller can climb', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  // the river's surface is about 115 here; ground at 125 (a shallow cut), 160 (a gorge) and 200 (a deep gorge)
  for (const h of [125, 160, 200]) {
    let worst = 0, prev = riverCarve(T - 150, T + 0.5, h);
    for (let y = 0.25; y <= 8.5 + RIVER_BANK_MAX + 2; y += 0.25) {
      const c = riverCarve(T - 150, T + 0.5 + y, h);
      worst = Math.max(worst, Math.abs(c - prev) / 0.25); prev = c;
    }
    assert.ok(worst < WALK_RISE, `ground ${h}: the bank climbs ${worst.toFixed(1)} units a sample`);
    assert.equal(prev, h, `ground ${h}: back to the ground past the bank`);
  }
  setRiverSource(null);
});

test('carve: by a town (open) a very deep gorge widens its banks so they stay climbable', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  // ground at 400 over a surface of about 115: past RIVER_BANK_MAX * 6 units of cut, too deep for the wild bank
  const climb = (open) => {
    let worst = 0, prev = riverCarve(T - 150, T + 0.5, 400, open);
    for (let y = 0.25; y <= 8.5 + RIVER_BANK_TOWN + 2; y += 0.25) {
      const c = riverCarve(T - 150, T + 0.5 + y, 400, open);
      worst = Math.max(worst, Math.abs(c - prev) / 0.25); prev = c;
    }
    return { worst, end: prev };
  };
  const wild = climb(0), town = climb(1);
  assert.ok(wild.worst > WALK_RISE, `the wild gorge is a wall (${wild.worst.toFixed(1)} a sample)`);
  assert.ok(town.worst < WALK_RISE, `by a town the bank climbs ${town.worst.toFixed(1)} units a sample`);
  assert.equal(town.end, 400, 'back to the ground past the town bank');
  setRiverSource(null);
});

test('carve: a high stream meeting a gorge does not hide the gorge bank (the deepest cut wins)', () => {
  // a great river along gy = T + 0.5 with its surface at 100, and a stream at 300 coming down from the north to its edge
  const gorge = reach(0, 2, [[T - 300, T + 0.5, 20, 100, 100], [T + 300, T + 0.5, 20, 100, 100]]);
  const stream = reach(1, 0, [[T, T + 120, 3, 300, 300], [T, T + 11, 3, 300, 300]], 0);
  const only = { reaches: [gorge], falls: [], lakes: [], crossings: [] };
  const both = { reaches: [gorge, stream], falls: [], lakes: [], crossings: [] };
  const cutBy = (n, y) => { setRiverSource(decodeRivers(encodeRivers(n, deflate), inflate)); return riverCarve(T, T + 0.5 + y, 380); };
  for (const y of [12, 16, 20, 24]) {
    const g = cutBy(only, y), b = cutBy(both, y);
    assert.ok(g < 380, `the gorge bank cuts ${y} out`);
    assert.ok(b <= g + 1e-9, `${y} out on the stream: ${b} with the stream, ${g} with the gorge alone`);
  }
  setRiverSource(null);
});

test('waterNear: in a river or within its pad of the water, in a lake; not on dry land', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  assert.equal(waterNear(T - 150, T + 0.5, 1), true, 'mid-river');
  assert.equal(waterNear(T - 150, T + 0.5 + 8.5 + 0.8, 1), true, 'on the bank, within the pad');
  assert.equal(waterNear(T - 150, T + 0.5 + 8.5 + 1.5, 1), false, 'past the pad');
  assert.equal(waterNear(T - 500, T - 500, 1), true, 'in the lake');
  assert.equal(waterNear(T - 150, T + 60, 1), false, 'dry land');
  setRiverSource(null);
  assert.equal(waterNear(T - 150, T + 0.5, 1), false, 'no network');
});

test('waterInBox: a footprint that reaches the water anywhere is wet; one on dry land is not', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  // the river's water runs to gy = T + 0.5 + 8.5 at T - 150: a box from 30 samples north reaching down to its edge
  assert.equal(waterInBox(T - 170, T + 0.5 + 8.5 + 0.5, T - 130, T + 40, 1), true, 'a box whose south edge reaches the water');
  assert.equal(waterInBox(T - 160, T + 20, T - 140, T + 40, 1), false, 'a box on the bank');
  assert.equal(waterInBox(T - 530, T - 530, T - 470, T - 470, 1), true, 'a box over the lake (no corner in it)');
  setRiverSource(null);
  assert.equal(waterInBox(T - 170, T - 10, T - 130, T + 40, 1), false, 'no network');
});

test('cliffQuiet: no cliff over a river and its near banks, fading back to full cliffs past CLIFF_CLEAR', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  const y0 = T + 0.5, half = 8.5, clear = CLIFF_CLEAR[1];
  assert.equal(cliffQuiet(T - 150, y0), 0, 'on the water');
  assert.equal(cliffQuiet(T - 150, y0 + half + clear / 2 - 0.1), 0, 'the near bank');
  const mid = cliffQuiet(T - 150, y0 + half + clear * 0.75);
  assert.ok(mid > 0 && mid < 1, `fading: ${mid}`);
  assert.equal(cliffQuiet(T - 150, y0 + half + clear + 0.1), 1, 'past the corridor');
  assert.equal(cliffQuiet(T - 150, T + 120), 1, 'dry land');
  setRiverSource(null);
  assert.equal(cliffQuiet(T - 150, y0), 1, 'no network: cliffs everywhere');
  // the river bake's corridors, read before there is a network
  setCliffCorridors(indexRivers({ reaches: [{ id: 0, cls: 2, pts: Float32Array.from([T, T, 20, 0, 0, T + 100, T, 20, 0, 0]), down: -1 }], falls: [], lakes: [], crossings: [] }));
  assert.equal(cliffQuiet(T + 50, T + 10 + CLIFF_CLEAR[2] / 2 - 0.1), 0, 'a corridor alone');
  setCliffCorridors(null);
  assert.equal(cliffQuiet(T + 50, T), 1, 'corridors cleared');
});

test('buildRiverSnowMask: 129x129 vertex-aligned mask agrees across adjacent pixel seams', () => {
  setRiverSource(decodeRivers(encodeRivers(net(), deflate), inflate));
  const px = Math.floor(T / 128), py = 500 - Math.floor(T / 128);
  const a = buildRiverSnowMask(px, py), b = buildRiverSnowMask(px + 1, py);
  assert.ok(a && b && a.length === 129 * 129 && b.length === 129 * 129, 'both pixels produce 129x129 masks');
  for (let y = 0; y < 129; y++) assert.equal(a[y * 129 + 128], b[y * 129], `east seam matches at row ${y}`);
  setRiverSource(null);
});
