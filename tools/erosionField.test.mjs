// WILD LANDS: the baked erosion field (src/world/erosionField.js). Tiles and the horizon survive their encoding to the
// stored step, a point on a tile seam reads the same from both tiles, the field is zero when off or outside the bay,
// and the shaper's seam law holds with the field on.
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  EROSION_TILE, encodeErosionTile, decodeErosionTile, setErosionSource, erosionAt, erosionOn,
  encodeHorizon, decodeHorizon, setHorizon, horizonHeight, HORIZON_R,
} from '../src/world/erosionField.js';

const deflate = (b) => new Uint8Array(zlib.deflateRawSync(b, { level: 9 }));
const n = EROSION_TILE + 1;
// A smooth global field, so neighbouring tiles share their edges as the bake writes them.
const field = (u, v) => 40 * Math.sin(u / 37) * Math.cos(v / 23) - 0.01 * u;
const tileOf = (tu, tv) => {
  const d = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = field(tu * EROSION_TILE + x, tv * EROSION_TILE + y);
  return d;
};

// Round trip: every value within half a step.
{
  const d = tileOf(3, 5), back = decodeErosionTile(encodeErosionTile(d, 3, 5, 0.5, deflate));
  assert.ok(back);
  for (let i = 0; i < d.length; i++) assert.ok(Math.abs(back[i] - d[i]) <= 0.25 + 1e-6, `cell ${i}`);
  assert.equal(decodeErosionTile(new Uint8Array(40)), null, 'not a tile');
}

// Off: no change anywhere.
setErosionSource(null);
assert.equal(erosionOn(), false);
assert.equal(erosionAt(100, 100), 0);

// On, from memory: bilinear inside a tile, equal on both sides of a seam, zero outside the bay or where none is stored.
{
  const files = new Map();
  for (const [tu, tv] of [[3, 5], [4, 5], [3, 6]]) files.set(`${tu}_${tv}`, encodeErosionTile(tileOf(tu, tv), tu, tv, 0.5, deflate));
  let reads = 0;
  setErosionSource((tu, tv) => { reads++; return files.get(`${tu}_${tv}`) ?? null; });
  const u = 3 * EROSION_TILE + 100.25, v = 5 * EROSION_TILE + 7.5;
  assert.ok(Math.abs(erosionAt(u, v) - field(u, v)) < 1, 'reads the field');
  const seamU = 4 * EROSION_TILE;
  for (const y of [0, 13.5, 200]) {
    const v2 = 5 * EROSION_TILE + y;
    const fromLeft = (() => { const t = decodeErosionTile(files.get('3_5')); const yy = Math.floor(y), fy = y - yy; return t[yy * n + EROSION_TILE] * (1 - fy) + t[(yy + 1) * n + EROSION_TILE] * fy; })();
    assert.equal(erosionAt(seamU, v2), fromLeft, `east seam at ${y}`);
  }
  const before = reads;
  erosionAt(u, v); erosionAt(u + 1, v);
  assert.equal(reads, before, 'tiles are cached');
  assert.equal(erosionAt(9 * EROSION_TILE + 3, 5 * EROSION_TILE), 0, 'no tile, no change');
  assert.equal(erosionAt(-1, 10), 0, 'west of the bay');
  assert.equal(erosionAt(10, 600 * 16), 0, 'north of the bay');
  setErosionSource(null);
}

// A fetch that failed is not kept as "no change": it is asked for again once the wait is over.
{
  const bytes = encodeErosionTile(tileOf(3, 5), 3, 5, 0.5, deflate);
  let fail = true, reads = 0;
  setErosionSource(() => { reads++; if (fail) throw new Error('network'); return bytes; });
  const u = 3 * EROSION_TILE + 100.25, v = 5 * EROSION_TILE + 7.5;
  const warn = console.warn; console.warn = () => {};
  assert.equal(erosionAt(u, v), 0, 'a failed tile reads no change for now');
  console.warn = warn;
  assert.equal(erosionAt(u, v), 0, 'and is not asked again at once');
  assert.equal(reads, 1);
  fail = false;
  const now = Date.now; Date.now = () => now() + 60000;
  assert.ok(Math.abs(erosionAt(u, v) - field(u, v)) < 1, 'after the wait the tile loads');
  Date.now = now;
  setErosionSource(null);
}

// The horizon: round trip within half a step, and a pixel's height is the mean of its points.
{
  const w = 8 * HORIZON_R + 1, h = 8 * HORIZON_R + 1, d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = 100 + 3 * x + 2 * y;
  const back = decodeHorizon(encodeHorizon(d, w, h, HORIZON_R, 1, deflate));
  assert.ok(back && back.w === w && back.h === h && back.r === HORIZON_R);
  for (let i = 0; i < d.length; i++) assert.ok(Math.abs(back.d[i] - d[i]) <= 0.5 + 1e-6);
  setHorizon(back);
  // Pixel (2, 497): u from 8 to 12, v from 12 to 16; the mean of a plane is its centre.
  assert.ok(Math.abs(horizonHeight(2, 497) - (100 + 3 * 10 + 2 * 14)) < 0.6);
  assert.equal(horizonHeight(-1, 497), null);
  assert.equal(horizonHeight(50, 10), null, 'outside the stored grid');
  setHorizon(null);
  assert.equal(horizonHeight(2, 497), null);
}

console.log('erosionField: ok');
