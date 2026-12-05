// WILD LANDS PART 4: landmark siting (src/world/landmarks/landmarkSites.js) is a pure function of world data, keeps
// clear of places, roads, water and the relay's own hash-placed sites, and frames a road only where it is told to.
import assert from 'node:assert/strict';
import { siteLandmarks, sitesInPixel, placeSites, createLandmarkSites, GATE_GAP_M, NATURAL_SPACING } from '../src/world/landmarks/landmarkSites.js';
import { LANDMARKS } from '../src/world/landmarks/landmarkTable.js';
import { REGION_NAMES, CLIMATES } from '../src/formats/mapsTables.js';
import { TERRAIN_SIZE } from '../src/world/terrainSampler.js';
import { PATH_HALF_WIDTH, UNITS_PER_METRE } from '../src/world/roadClearance.js';

const N = 128, S = 8, E = 32, W = 2;
const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
const anchor = (id) => byId[id].anchor;

/** A fake bay: every landmark's region is a 41-pixel square round its anchor, everything else Glenpoint woodland. */
function fakeWorld(over = {}) {
  const regionOf = new Map();
  for (const l of LANDMARKS) {
    const [ax, ay] = l.anchor;
    for (let y = ay - 20; y <= ay + 20; y++) for (let x = ax - 20; x <= ax + 20; x++) if (!regionOf.has(`${x},${y}`)) regionOf.set(`${x},${y}`, REGION_NAMES.indexOf(l.region));
  }
  const glen = REGION_NAMES.indexOf('Glenpoint');
  const [bx, by] = anchor('bridge');
  const [gx, gy] = anchor('gates');
  const [cx, cy] = anchor('beacon');
  const w = {
    width: 1000, height: 500, salt: 1,
    regionIndexOf: (name) => REGION_NAMES.indexOf(name),
    regionAt: (x, y) => regionOf.get(`${x},${y}`) ?? glen,
    regionName: (i) => REGION_NAMES[i],
    climateAt: (x, y) => (x <= cx - 2 && Math.abs(y - cy) < 20 ? CLIMATES.Ocean : CLIMATES.Woodlands),
    dry: (x, y) => !(x <= cx - 2 && Math.abs(y - cy) < 20),
    hasLocation: () => false,
    roadBits: (x, y) => {
      if (y === gy && Math.abs(x - gx) <= 15) return E | W;   // a straight road through the Gates' pass
      for (const l of LANDMARKS) if (l.kind !== 'gates' && y === l.anchor[1] + 3 && Math.abs(x - l.anchor[0]) <= 15) return E | W;
      return 0;
    },
    spawnsDungeon: () => false,
    mineAt: () => false,
    holdPixel: [-9, -9],
    // A valley three pixels east of the Bridge's anchor: its east and west neighbours stand 60 units higher.
    horizonHeight: (x, y) => (Math.abs(y - by) <= 4 && Math.abs(x - (bx + 3)) === 1 ? 260 : 200),
    locationPixel: (region, name) => {
      const l = LANDMARKS.find((r) => r.place?.location === name && r.place.region === region);
      return l ? [l.anchor[0], l.anchor[1]] : null;
    },
    ...over,
  };
  return w;
}

const sites = siteLandmarks(fakeWorld());
assert.ok(sites, 'sites with a horizon');
const site = (id) => sites.find((s) => s.id === id);

// Pure: the same world gives the same sites, call after call.
assert.equal(JSON.stringify(siteLandmarks(fakeWorld())), JSON.stringify(sites));

// Every built landmark finds a site in its own region, inside its pixel with margin.
for (const l of LANDMARKS.filter((r) => r.kind !== 'place')) {
  const s = site(l.id);
  assert.ok(s, `${l.id} is sited`);
  assert.equal(REGION_NAMES[fakeWorld().regionAt(s.px, s.py)], l.region, `${l.id} stays in ${l.region}`);
  for (const v of [s.x, s.z]) assert.ok(v >= s.radius + 20 && v <= TERRAIN_SIZE - s.radius - 20, `${l.id} centre ${v} inside its pixel`);
  assert.ok(Number.isInteger(s.stone) && s.stone >= 0, `${l.id} has a stone`);
}

// Off roads: nothing but the Gates stands on a road pixel or next to one.
{
  const w = fakeWorld();
  for (const s of sites) {
    if (s.kind === 'gates') continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.equal(w.roadBits(s.px + dx, s.py + dy), 0, `${s.id} clear of the road`);
  }
}

// The Gates frame a straight road, with a gap wider than the road plus a margin each side.
{
  const g = site('gates');
  const bits = fakeWorld().roadBits(g.px, g.py);
  assert.ok(bits === (E | W) || bits === (N | S));
  assert.equal(g.axis, bits === (E | W) ? 'ew' : 'ns');
  assert.ok(g.gap >= 2 * PATH_HALF_WIDTH / UNITS_PER_METRE + 8, `gap ${g.gap}`);
  assert.equal(g.gap, GATE_GAP_M);
  // The road runs through the pixel's centre line, so the Gates' centre sits on it.
  if (g.axis === 'ew') assert.equal(g.z, TERRAIN_SIZE / 2); else assert.equal(g.x, TERRAIN_SIZE / 2);
}

// The Bridge spans the valley east-west, its deck at the lower bank in metres.
{
  const b = site('bridge');
  const [bx, by] = anchor('bridge');
  assert.equal(b.px, bx + 3);
  assert.ok(Math.abs(b.py - by) <= 4);
  assert.equal(b.axis, 'ew');
  assert.equal(b.deck, 260 * 1.25);
  assert.equal(b.rise, 60 * 1.25, 'the deck stands this far over the valley floor');
}
// With no valley near, the Bridge is left out, never stood on flat ground.
{
  const flat = siteLandmarks(fakeWorld({ horizonHeight: () => 200 }));
  assert.equal(flat.find((s) => s.id === 'bridge'), undefined);
}

// The Beacon stands on dry land beside the sea and faces it.
{
  const c = site('beacon');
  const w = fakeWorld();
  assert.ok(w.dry(c.px, c.py));
  let wet = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!w.dry(c.px + dx, c.py + dy)) wet++;
  assert.ok(wet > 0, 'a wet neighbour');
}

// Refusals: a place, a hash-spawned dungeon, a mine or Privateer's Hold under the anchor moves the landmark off it.
{
  const [sx, sy] = anchor('sword'), [gx, gy] = anchor('giants'), [cx, cy] = anchor('crown'), [ox, oy] = anchor('observatory');
  const w = fakeWorld({
    hasLocation: (x, y) => x === sx && y === sy,
    spawnsDungeon: (x, y) => x === gx && y === gy,
    mineAt: (x, y) => x === cx && y === cy,
    holdPixel: [ox, oy],
  });
  const moved = siteLandmarks(w);
  const at = (id) => moved.find((s) => s.id === id);
  assert.ok(Math.max(Math.abs(at('sword').px - sx), Math.abs(at('sword').py - sy)) >= 2, 'a place and its margin');
  assert.ok(at('giants').px !== gx || at('giants').py !== gy, 'a spawned dungeon');
  assert.ok(at('crown').px !== cx || at('crown').py !== cy, 'a mine');
  assert.ok(at('observatory').px !== ox || at('observatory').py !== oy, "the Hold's pixel");
}

// Water: a wet anchor moves to dry ground.
{
  const [sx, sy] = anchor('sails');
  const w = fakeWorld({ dry: (x, y) => !(Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1) });
  const s = siteLandmarks(w).find((r) => r.id === 'sails');
  assert.ok(w.dry(s.px, s.py));
}

// Natural wonders: at most two per region, none within NATURAL_SPACING pixels of a built landmark, named, off roads.
{
  const nat = sites.filter((s) => s.id.startsWith('nat:'));
  assert.ok(nat.length > 0, 'some natural wonders');
  const per = new Map();
  for (const s of nat) {
    per.set(s.region, (per.get(s.region) ?? 0) + 1);
    assert.match(s.name, /^The /);
    for (const b of sites.filter((r) => !r.id.startsWith('nat:'))) assert.ok(Math.max(Math.abs(b.px - s.px), Math.abs(b.py - s.py)) >= NATURAL_SPACING, `${s.id} far from ${b.id}`);
  }
  for (const [, n] of per) assert.ok(n <= 2);
}

// No horizon yet: no answer, rather than a different one.
assert.equal(siteLandmarks(fakeWorld({ horizonHeight: () => null })), null);

// sitesInPixel and the named-only places.
assert.deepEqual(sitesInPixel(sites, site('sword').px, site('sword').py).map((s) => s.id), ['sword']);
{
  const places = placeSites(fakeWorld());
  assert.equal(places.length, 5);
  const hold = places.find((p) => p.id === 'privateersHold');
  assert.deepEqual([hold.px, hold.py], anchor('privateersHold'));
  assert.equal(hold.x, TERRAIN_SIZE / 2);
}

// The session's sites: computed once the world is ready, and only a whole answer is kept.
{
  let horizon = false, calls = 0;
  const w = fakeWorld({ horizonHeight: (x, y) => { calls++; return horizon ? 200 + (Math.abs(x - anchor('bridge')[0] - 3) === 1 && Math.abs(y - anchor('bridge')[1]) <= 4 ? 60 : 0) : null; } });
  const live = createLandmarkSites({ world: w, ready: async () => {} });
  assert.equal(live.now(), null);
  assert.equal(await live.ready(), null, 'no horizon: nothing kept');
  horizon = true;
  const got = await live.ready();
  assert.ok(got && got.length > 10);
  const n = calls;
  assert.equal(await live.ready(), got, 'cached');
  assert.equal(calls, n);
  assert.equal(live.now(), got);
}
// Not ready (no roads yet): nothing sited, nothing kept, and siting is not even tried.
{
  let calls = 0;
  const w = fakeWorld({ horizonHeight: () => { calls++; return 200; } });
  const live = createLandmarkSites({ world: w, ready: async () => false });
  assert.equal(await live.ready(), null);
  assert.equal(calls, 0, 'not sited before the world is ready');
}
// A horizon fetch that hangs never holds the world: after `wait` ms the build goes on without landmarks, nothing is
// kept, and a later call sites them once the world is ready.
{
  let release, calls = 0;
  const gate = new Promise((r) => { release = r; });
  const w = fakeWorld({ horizonHeight: () => { calls++; return 200; } });
  const live = createLandmarkSites({ world: w, ready: () => gate, wait: 30 });
  const t0 = Date.now();
  assert.equal(await live.ready(), null, 'gave up waiting');
  assert.ok(Date.now() - t0 < 1000, 'within the wait');
  assert.equal(calls, 0);
  release();
  const got = await live.ready();
  assert.ok(got && got.length > 0, 'sited once the world came in');
}
console.log('landmarkSites: ok');
