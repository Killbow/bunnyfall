// WILD LANDS: boats on rivers and lakes (src/systems/naval/riverBoats.js): a hull floats where the channel is deeper than
// its draft by 0.3 m, never near a fall's lip or over its drop, never on land; the river's current runs downstream,
// capped so a rowboat rowing upstream keeps 40% of its way, nothing near a fall and nothing on a lake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { indexRivers, setRiverSource } from '../src/world/riverField.js';
import { hullWaterAtGround, riverCurrentAtGround, CURRENT_MAX } from '../src/systems/naval/riverBoats.js';
import { HULL_DRAFTS } from '../src/systems/naval/comeSailAwayHulls.js';

const reach = (id, cls, pts, down = -1) => ({ id, cls, pts: Float32Array.from(pts.flat()), down });
const X0 = 30000, Y0 = 40000;
// a great river running east, a stream running north into it, a fall on the great river at X0 + 300 (lip), dropping
// east; a lake to the west
const outline = [];
for (let k = 0; k < 32; k++) outline.push(X0 - 400 + 20 * Math.cos((k / 32) * 2 * Math.PI), Y0 + 20 * Math.sin((k / 32) * 2 * Math.PI));
setRiverSource(indexRivers({
  reaches: [
    reach(0, 2, [[X0, Y0, 12, 190, 200], [X0 + 300, Y0, 12, 189, 199]]),
    reach(1, 2, [[X0 + 302, Y0, 12, 170, 180], [X0 + 600, Y0, 12, 169, 179]]),
    reach(2, 0, [[X0 + 100, Y0 - 200, 3, 210, 211], [X0 + 100, Y0 - 5, 3, 198.8, 199.8]], 0),
  ],
  falls: [{ reach: 0, at: 1, gx: X0 + 300, gy: Y0, top: 199, foot: 180, width: 12, dirX: 1, dirY: 0 }],
  lakes: [{ gx: X0 - 400, gy: Y0, r: 20, level: 220, outline: Float32Array.from(outline) }],
  crossings: [],
}));
const CARRACK = HULL_DRAFTS[4], ROWBOAT = HULL_DRAFTS[0];

test('a great river floats a deep-draft hull; a stream does not', () => {
  assert.deepEqual(hullWaterAtGround(X0 + 100, Y0, CARRACK).ok, true);
  const s = hullWaterAtGround(X0 + 100, Y0 - 100, CARRACK);
  assert.equal(s.ok, false); assert.equal(s.why, 'shallow');
  assert.equal(hullWaterAtGround(X0 + 100, Y0 - 100, ROWBOAT).ok, true);
});

test('a fall stops a boat: before its lip and over its drop', () => {
  const lip = hullWaterAtGround(X0 + 300 - 5 / 6.4, Y0, ROWBOAT);
  assert.equal(lip.ok, false); assert.equal(lip.why, 'fall');
  assert.equal(hullWaterAtGround(X0 + 301, Y0, ROWBOAT).why, 'fall');
  assert.equal(hullWaterAtGround(X0 + 300 - 20 / 6.4, Y0, ROWBOAT).ok, true, '20 m upstream is open water');
  assert.equal(hullWaterAtGround(X0 + 320, Y0, ROWBOAT).ok, true, 'the pool below is open water');
});

test('land is land', () => {
  const l = hullWaterAtGround(X0 + 100, Y0 + 300, ROWBOAT);
  assert.equal(l.ok, false); assert.equal(l.why, 'land');
});

test('the current runs downstream, capped, and stills near a fall and on a lake', () => {
  const c = riverCurrentAtGround(X0 + 100, Y0);
  assert.ok(c[0] > 0 && Math.abs(c[1]) < 1e-9);
  assert.ok(Math.hypot(...riverCurrentAtGround(X0 + 100, Y0 - 100)) <= CURRENT_MAX + 1e-9);
  assert.ok(CURRENT_MAX <= 0.6 * 2, 'a rowboat at 2 m/s keeps 40% upstream');
  assert.deepEqual(riverCurrentAtGround(X0 + 300 - 10 / 6.4, Y0), [0, 0]);
  assert.deepEqual(riverCurrentAtGround(X0 - 400, Y0), [0, 0]);
  assert.equal(hullWaterAtGround(X0 - 400, Y0, CARRACK).ok, true, 'a lake floats a carrack');
});
