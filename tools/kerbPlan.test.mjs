// GRAND CITIES, Part 5: where a city's kerbs run (src/world/city/kerbPlan.js) and how they are laid (kerbBuild.js).
// Run: node --test tools/kerbPlan.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kerbPlan, KERB_LAW, EDGE_CORNER } from '../src/world/city/kerbPlan.js';
import { layRun } from '../src/world/city/kerbBuild.js';
import { RANK } from '../src/world/city/towerLaw.js';
import { MeshBench } from '../src/world/galleonMesh.js';

const T = 6.4, G = 2, P = 56;
/** A plan of a little map: rows of records (top row y = 0), `.` ground, `#` setts, `r` a road's paving (46), digits an
 *  edge (59) of that turn. */
function plan(rows, o = {}) {
  const h = rows.length, w = rows[0].length, rec = (x, y) => { const c = rows[y]?.[x]; return c === undefined ? -1 : c === '.' ? G : c === '#' ? P : c === 'r' ? 46 : 59; };
  return kerbPlan({ width: w, height: h, rank: RANK.city, recordAt: rec, turnAt: (x, y) => Number(rows[y]?.[x]) || 0, ...o });
}
/** A point of a run at offset `s` into the paving, at its start or end, mitred. */
const endAt = (r, end, s) => {
  const along = end ? r.len + r.k1 * s : -r.k0 * s;
  return [r.a[0] + r.d[0] * along + r.n[0] * s, r.a[1] + r.d[1] * along + r.n[1] * s];
};
/** Every run end meeting another run's end at the same corner, at every offset of the kerb: no gap, no overlap. */
function closes(runs) {
  const ends = runs.flatMap((r, i) => [[i, 0, r.a], [i, 1, r.b]]), open = [];
  for (const [i, e, p] of ends) {
    const others = ends.filter(([j, , q]) => j !== i && Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6);
    if (!others.length) { open.push(p); continue; }
    for (const s of [KERB_LAW.kerb, KERB_LAW.kerb + KERB_LAW.gutter]) {
      const at = endAt(runs[i], e, s);
      assert.ok(others.some(([j, f]) => { const q = endAt(runs[j], f, s); return Math.hypot(q[0] - at[0], q[1] - at[1]) < 1e-6; }), `run ${i}'s ${e ? 'end' : 'start'} at ${p} meets its neighbour at s ${s}`);
    }
  }
  return open;
}

test('a square of paving in the grass: four runs round it, their outside corners mitred shut', () => {
  const p = plan(['.....', '.###.', '.###.', '.###.', '.....']);
  assert.equal(p.runs.length, 4);
  assert.equal(p.seams, 12);
  for (const r of p.runs) {
    assert.equal(r.len, 3 * T);
    assert.equal(r.k0, -1); assert.equal(r.k1, -1);
    // Its normal points into the paving: a step in from its middle is on a paving tile.
    const m = [(r.a[0] + r.b[0]) / 2 + r.n[0], (r.a[1] + r.b[1]) / 2 + r.n[1]];
    assert.ok(m[0] > T && m[0] < 4 * T && m[1] > T && m[1] < 4 * T, `run from ${r.a} into the paving`);
    assert.equal(r.gutter, false);
  }
  assert.deepEqual(closes(p.runs), []);
});

test('a corner of grass into the paving is mitred from inside; the town\'s own border gets none', () => {
  const p = plan(['###', '###', '##.']);
  assert.equal(p.runs.length, 2);
  for (const r of p.runs) {
    // The two meet at the grass's inner corner (2, 2): both reach past it by s.
    const inner = Math.hypot(r.a[0] - 2 * T, r.a[1] - 2 * T) < 1e-6 ? r.k0 : r.k1;
    assert.equal(inner, 1);
  }
  assert.equal(closes(p.runs).length, 2, 'the ends at the town\'s border stay open');
});

test('an edge tile: its kerb corner to corner, toward its turn\'s paving corner, joined to the street\'s', () => {
  for (let t = 0; t < 4; t++) {
    const p = plan(['...', `.${t}.`, '...']), [cx, cy] = EDGE_CORNER[t];
    const border = p.runs.find((r) => Math.abs(r.n[0]) > 0.1 && Math.abs(r.n[1]) > 0.1);
    assert.ok(border, `turn ${t} has its border`);
    assert.ok(Math.abs(border.len - T * Math.SQRT2) < 1e-9);
    assert.ok(border.n[0] * (cx - 0.5) > 0 && border.n[1] * (cy - 0.5) > 0, `turn ${t}'s kerb faces corner ${cx},${cy}`);
    assert.equal(p.borders, 1);
    assert.equal(p.seams, 2, `turn ${t}: its two paving sides meet grass`);
  }
  // A street running down a 45 degree slope: the edges' borders and the paving's sides close as one kerb.
  const p = plan(['##3...', '###3..', '.1###3', '..1###', '...1##']);
  assert.deepEqual(closes(p.runs).filter((q) => q[0] > 0 && q[1] > 0 && q[0] < 6 * T && q[1] < 5 * T), []);
});

test('a country road (Daggerfall\'s own paving, painted to the street) has no kerb along it, nor across its mouth', () => {
  const p = plan(['.....', '.###.', '.###.', '.###.', '..r..', '..r..']);
  // The street's square keeps its kerbs all round but where the road meets it; the road none.
  assert.equal(p.seams, 11);
  assert.ok(p.runs.every((r) => r.a[1] < 4 * T + 1e-6 && r.b[1] < 4 * T + 1e-6), 'no kerb beside the road');
  const south = p.runs.filter((r) => r.n[1] < -0.5);
  assert.deepEqual(south.map((r) => [Math.round(r.a[0] / T), Math.round(r.b[0] / T)].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]), [[1, 2], [3, 4]], 'the south kerb stops either side of the road');
});

test('a wall across the border takes a gutter alone; a town below a city lays none; the same plan every time', () => {
  const rows = ['.....', '.###.', '.###.', '.###.', '.....'];
  const p = plan(rows, { wallAt: (x, z) => z < T });   // a building along the north side
  const north = p.runs.find((r) => r.n[1] > 0.5), south = p.runs.find((r) => r.n[1] < -0.5);
  assert.equal(north.gutter, true);
  assert.equal(south.gutter, false);
  assert.equal(plan(rows, { rank: RANK.town }).runs.length, 0);
  assert.deepEqual(plan(rows), plan(rows));
});

test('a run laid on sloping ground: its stations on the ground, straight ground kept to its ends, a terrace wall cut', () => {
  const r = plan(['###', '...']).runs[0];
  const lay = (groundAt) => { const b = new MeshBench(0); const n = layRun(b, r, groundAt); return { n, b, ys: (() => { const g = b.finish(); return g ? g.positions.filter((_, i) => i % 3 === 1) : []; })() }; };
  const flat = lay(() => 0), slope = lay((x) => x * 0.05), bumpy = lay((x, z) => Math.sin(x) * 0.3), cliff = lay((x) => (x > 9 ? 3 : 0));
  assert.equal(flat.n, 5, 'one station to each end of flat ground: its five faces once');
  assert.equal(slope.n, 5, 'an even slope keeps to its ends too');
  assert.ok(bumpy.n > 5 * 4, 'uneven ground takes its stations');
  assert.ok(cliff.n < Math.ceil(r.len / KERB_LAW.step) * 5, 'the kerb stops at the wall');
  assert.ok(Math.max(...flat.ys) <= KERB_LAW.height + 1e-6 && Math.min(...flat.ys) >= -KERB_LAW.sink - 1e-6);
});

test('terrace steps along cardinal and diagonal kerb borders never produce vertical profile spikes', () => {
  const maxTriDy = (runs, groundAt) => {
    const b = new MeshBench(0);
    for (const r of runs) layRun(b, r, groundAt);
    const g = b.finish();
    if (!g) return 0;
    let hi = 0;
    for (let i = 0; i < g.indices.length; i += 3) {
      const y0 = g.positions[g.indices[i] * 3 + 1];
      const y1 = g.positions[g.indices[i + 1] * 3 + 1];
      const y2 = g.positions[g.indices[i + 2] * 3 + 1];
      hi = Math.max(hi, Math.max(y0, y1, y2) - Math.min(y0, y1, y2));
    }
    return hi;
  };
  // Raised square of paving at +6.4 m surrounded by level-0 grass, plus a diagonal edge tile meeting +6.4 m neighbors.
  const sq = plan(['.....', '.###.', '.###.', '.###.', '.....']);
  const raisedSquare = (x, z) => (x >= T && x < 4 * T && z >= T && z < 4 * T ? 6.4 : 0);
  assert.ok(maxTriDy(sq.runs, raisedSquare) <= 0.4, 'cardinal terrace border stays flat across the kerb profile');
  const diag = plan(['...', '.0.', '...']);
  const raisedNeighbors = (x, z) => (Math.floor(x / T) === 1 && Math.floor(z / T) === 1 ? 0 : 6.4);
  assert.ok(maxTriDy(diag.runs, raisedNeighbors) <= 0.4, 'diagonal edge tile stays on its own terrace level');
});

test('in Daggerfall\'s own cities an edge\'s turn names the corner its neighbours pave, and the kerbs close', async (t) => {
  const { existsSync } = await import('node:fs');
  const A = process.env.ARENA2_PATH ?? '/home/claude/dfdata/arena2';
  if (!existsSync(`${A}/MAPS.BSA`)) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const { openTownData } = await import('./townQuestMarkers.mjs');
  const { setLocationTiles, getLocationTerrainTileOrigin } = await import('../src/world/terrainTiles.js');
  const { convertTile } = await import('../src/world/terrainSurface.js');
  const { paveTown } = await import('../src/world/city/townPaving.js');
  const { blocks, maps } = await openTownData(A);
  for (const [region, name] of [['Daggerfall', 'Daggerfall'], ['Wayrest', 'Wayrest'], ['Sentinel', 'Sentinel']]) {
    const loc = maps.getLocationByName(region, name), raw = new Uint8Array(128 * 128);
    setLocationTiles(loc, maps, blocks, raw);
    const bytes = raw.map((v) => (v ? convertTile(v) : 0));
    paveTown(loc, maps, blocks, bytes, { rank: RANK.city });
    const o = getLocationTerrainTileOrigin(loc), w = loc.exterior.exteriorData.width * 16, h = loc.exterior.exteriorData.height * 16;
    const byte = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : bytes[(o.x + x) + (o.y + y) * 128]);
    const rec = (x, y) => (byte(x, y) < 0 ? -1 : byte(x, y) >> 2), paved = (r) => [46, 56, 57].includes(r), ground = (r) => r >= 0 && !paved(r) && ![47, 55, 59, 60].includes(r);
    // The neighbours' vote: a corner whose two sides are paving and whose other two are ground.
    let told = 0, agree = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (![59, 60].includes(rec(x, y))) continue;
      const E = rec(x + 1, y), W = rec(x - 1, y), S = rec(x, y + 1), N = rec(x, y - 1);
      const votes = EDGE_CORNER.map(([cx, cy]) => {
        const [px, ox] = cx ? [E, W] : [W, E], [py, oy] = cy ? [S, N] : [N, S];
        return paved(px) && paved(py) && ground(ox) && ground(oy);
      });
      if (votes.filter(Boolean).length !== 1) continue;
      told++;
      if (votes[byte(x, y) & 3]) agree++;
    }
    assert.ok(told > 100 && agree / told > 0.95, `${name}: ${agree} of ${told} edges' turns name the paved corner`);
    const p = kerbPlan({ width: w, height: h, rank: RANK.city, recordAt: rec, turnAt: (x, y) => byte(x, y) & 3 });
    const open = closes(p.runs).filter((q) => q[0] > 0 && q[1] > 0 && q[0] < w * T && q[1] < h * T);
    assert.ok(p.runs.length > 200, `${name}: ${p.runs.length} kerbs`);
    console.log(`  ${name}: ${p.runs.length} runs, ${p.seams} seams, ${p.borders} borders, edges ${agree}/${told}, ${open.length} open ends inside the town`);
    assert.ok(open.length <= p.runs.length * 0.02, `${name}: ${open.length} kerb ends left open inside the town`);
  }
});
