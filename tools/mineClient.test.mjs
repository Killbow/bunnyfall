import assert from 'node:assert/strict';
import test from 'node:test';
import { createMineClient, mineKey, MINE_COLLAPSE_S, mineSurveyLine } from '../src/systems/mine/mineClient.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { createMineState, stepMine } from '../src/net/mine/mineBrain.js';

const L = mineLayout(398616, 0);
function rig({ stores = {}, spendOk = true } = {}) {
  const log = { said: [], sent: [], shakes: [], fades: [], closed: 0, left: 0, spent: [] };
  let now = 0;
  const client = createMineClient({
    layout: L, say: (x) => log.said.push(x), send: (k, f) => { log.sent.push({ k, ...f }); return true; },
    planks: (m) => stores[m] ?? 0, spend: async (m) => { log.spent.push(m); return spendOk; },
    shake: (k) => log.shakes.push(k), fade: (on) => log.fades.push(on), closeWindows: () => { log.closed++; }, leave: () => { log.left++; },
    nowMs: () => now,
  });
  return { client, log, tick: (ms) => { now += ms; client.frame(); } };
}
const fresh = () => createMineState(L, 1_800_000_000);

test('a collapse closes every window, shakes and fades, then leaves for the mouth exactly once', () => {
  const { client, log, tick } = rig();
  client.heard({ k: 'st', st: { ...fresh(), sealedUntil: 1_800_003_600 }, ev: ['collapse'] });
  assert.equal(log.closed, 1);
  for (let i = 0; i < 40; i++) tick(100);
  assert.equal(log.left, 1);
  assert.ok(log.fades.includes(true));
  assert.ok(Math.max(...log.shakes) > 0.2);
  assert.ok(log.said.some((x) => /reopens in about an hour/.test(x)));
  tick(1000);
  assert.equal(log.left, 1);
  assert.equal(MINE_COLLAPSE_S, 2.5);
});

test('a newcomer to a mine already sealed is put out too', () => {
  const { client, log, tick } = rig();
  client.heard({ k: 'st', st: { ...fresh(), sealedUntil: 1_800_003_600 } });
  for (let i = 0; i < 30; i++) tick(100);
  assert.equal(log.left, 1);
});

test('warnings shake harder each time and say what the rock is doing', () => {
  const { client, log } = rig();
  client.heard({ k: 'st', st: fresh(), ev: ['warn:dust'] });
  client.heard({ k: 'st', st: fresh(), ev: ['warn:creak'] });
  client.heard({ k: 'st', st: fresh(), ev: ['warn:rumble'] });
  assert.deepEqual(log.shakes, [0.02, 0.05, 0.1]);
  assert.equal(log.said.length, 3);
});

test('shoring with no planks in the Stores sends nothing and says so', async () => {
  const { client, log } = rig();
  client.heard({ k: 'st', st: fresh() });
  assert.equal(await client.press(mineKey('wall', 0, 0, 0)), true);
  assert.deepEqual(log.sent, []);
  assert.deepEqual(log.spent, []);
  assert.ok(/no planks/.test(log.said[0]));
});

test('shoring spends the strongest plank held and tells the room; a spend that fails sends nothing', async () => {
  const a = rig({ stores: { 'plank:pine': 5, 'plank:ironwood': 1, 'plank:oak': 2 } });
  a.client.heard({ k: 'st', st: fresh() });
  await a.client.press(mineKey('wall', 0, 0, 1));
  assert.deepEqual(a.log.spent, ['plank:ironwood']);
  assert.deepEqual(a.log.sent, [{ k: 'prop', s: 0, c: 0, w: 1, wood: 'ironwood' }]);
  const b = rig({ stores: { 'plank:oak': 2 }, spendOk: false });
  b.client.heard({ k: 'st', st: fresh() });
  await b.client.press(mineKey('wall', 0, 0, 1));
  assert.deepEqual(b.log.sent, []);
});

test('a wall already shored is named so and turns a plank away without spending it', async () => {
  const st = stepMine(fresh(), { op: 'prop', s: 0, c: 0, w: 2, wood: 'oak', by: 'x' }, 1_800_000_001).state;
  const { client, log } = rig({ stores: { 'plank:oak': 2 } });
  client.heard({ k: 'st', st });
  assert.equal(client.name(mineKey('wall', 0, 0, 2)).title, 'Shored');
  await client.press(mineKey('wall', 0, 0, 2));
  assert.deepEqual(log.spent, []);
});

test('a hole names its ore, its seam and how well the rock holds', async () => {
  const { client, log } = rig();
  client.heard({ k: 'st', st: { ...fresh(), stab: fresh().stab.map(() => 73) } });
  const h = L.sections[0].chambers[0].holes[0];
  await client.press(mineKey('hole', 0, 0, 0));
  assert.ok(log.said[0].includes('73 of 100'));
  assert.ok(log.said[0].toLowerCase().includes(h.ore.split(':')[1]));
});

test('a strike is told to the room by its section and chamber, but not during a collapse', () => {
  const { client, log } = rig();
  client.struck({ s: 1, c: 2 });
  assert.deepEqual(log.sent, [{ k: 'strike', s: 1, c: 2 }]);
  client.heard({ k: 'st', st: { ...fresh(), sealedUntil: 1 }, ev: ['collapse'] });
  client.struck({ s: 1, c: 2 });
  assert.equal(log.sent.length, 1);
});

test('a placed lamp hides its floor marker and supplies a stable point light', async () => {
  const { createMineHost } = await import('../src/systems/mine/mineHost.js');
  const { mineLocation, MINE_LAMP_M } = await import('../src/world/mine/mineLocation.js');
  const { MINE_LAMP_MARK_RECORD } = await import('../src/world/mine/mineDrillModel.js');
  const host = createMineHost({ renderer: { createMesh: (model) => model } });
  const teardown = [];
  const ctx = { dynamicDraws: [], addTeardown: (fn) => teardown.push(fn) };
  host.stand(ctx, mineLocation({ px: 100, py: 100 }));
  const [x, y, z] = host.layout().sections[0].chambers[0].c;
  const eye = [x, y + 1, z];
  assert.deepEqual(host.lampLights(eye), []);

  const state = { k: 'st', st: { reset: 0, lamps: [{ s: 0, c: 0 }] } };
  const marker = ctx.dynamicDraws.find((draw) => draw.gpu.subMeshes[0].textureRecord === MINE_LAMP_MARK_RECORD);
  assert.ok(Math.abs(marker.object.matrix[12] - (x + 1.2)) < 0.001);
  assert.equal(marker.hidden, false);
  host.heard(state);
  assert.equal(marker.hidden, true);
  const [light] = host.lampLights(eye);
  assert.equal(light.range, MINE_LAMP_M);
  assert.ok(Math.abs(light.x - (x + 1.56)) < 0.001);
  assert.ok(Math.abs(light.y - (y + 1.59)) < 0.001);
  assert.deepEqual(host.lampLights([x + 100, y, z]), []);

  host.heard(state);
  assert.deepEqual(host.lampLights(eye), [light]);
  assert.equal(host.lampLights(eye)[0], light);
  teardown[0]();
  assert.deepEqual(host.lampLights(eye), []);
});

test('an exhausted deposit is only targetable while its drill hopper remains', () => {
  const { client } = rig();
  const st = { ...fresh(), oreWork: { '0:0:0': 15 } };
  client.heard({ k: 'st', st: { ...st, drills: [{ s: 0, c: 0, k: 0, by: 'miner' }] } });
  assert.equal(client.holeAvailable(0, 0, 0), true);
  assert.equal(client.name(mineKey('hole', 0, 0, 0)).title, 'Drill hopper');
  client.heard({ k: 'st', st });
  assert.equal(client.holeAvailable(0, 0, 0), false);
  assert.equal(client.name(mineKey('hole', 0, 0, 0)), null);
});

test('a Surveyor’s survey names every ore the mine holds once, the rich seam last', () => {
  const ores = new Set(L.sections.flatMap((s) => s.chambers.flatMap((c) => c.holes.map((h) => h.ore))));
  const line = mineSurveyLine(L);
  for (const o of ores) assert.ok(line.includes(o.split(':')[1][0].toUpperCase() + o.split(':')[1].slice(1)), line);
  assert.equal(line.split(' ').filter((w) => w === 'Iron').length <= 1, true);
  assert.equal(mineSurveyLine({ sections: [] }), '');
});

// BUNNYFALL (2026-12-03, deep caverns): rock walls.
test('a smash sends its word; a broken rock says a line and sounds once', () => {
  const sounds = [];
  const log = { said: [], sent: [] };
  const client = createMineClient({
    layout: L, say: (x) => log.said.push(x), send: (k, f) => { log.sent.push({ k, ...f }); return true; },
    planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {}, sound: (n) => sounds.push(n),
  });
  client.heard({ k: 'st', st: fresh() });
  assert.equal(client.smash(2, 7), true);
  assert.deepEqual(log.sent.at(-1), { k: 'smash', r: 2, m: 7 });
  client.heard({ k: 'st', st: fresh(), ev: ['rock:2'] });
  assert.ok(log.said.some((x) => /rock/i.test(x)));
  assert.deepEqual(sounds, ['rock-break']);
  const said = log.said.length;
  client.heard({ k: 'no', e: 'slow' });
  client.heard({ k: 'no', e: 'broken' });
  assert.equal(log.said.length, said);
});

// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's receipts (b1.) go to her route; a haul's to the haul's.
test('the page claims a b1 receipt at the widow route and a haul at the haul route', async () => {
  const claimed = /** @type {string[]} */ ([]), said = /** @type {string[]} */ ([]);
  const client = createMineClient({
    layout: L, say: (x) => said.push(x), send: () => true, planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {},
    claim: async (r) => { claimed.push(`haul ${r}`); return { ok: true, data: { paid: 3, ore: 'metal:iron' } }; },
    claimWidow: async (r) => { claimed.push(`widow ${r}`); return { ok: true, data: { paid: 12, ore: 'metal:silver', xp: 300, mech: 1 } }; },
  });
  client.heard({ k: 'rc', r: 'b1.abc.def' });
  client.heard({ k: 'rc', r: 'm1.abc.def' });
  await new Promise((go) => setTimeout(go, 0));
  assert.deepEqual(claimed, ['widow b1.abc.def', 'haul m1.abc.def']);
  assert.ok(said.some((x) => x.includes('12') && x.includes('Vaskarra')), said.join(' | '));
  assert.ok(said.some((x) => /mechanism/i.test(x)), said.join(' | '));
});

// 2026-12-09: the hover plaque draws a namer's `subs` (src/player/worldHover.js); the mine's namers gave `sub`, so a
// hole read only "Minable Ore" and the ore under it showed nowhere until a drill was set.
test('a drillable hole names its ore in the hover plaque before a drill is set, the ore the drill hauls', async () => {
  const { resolveHover } = await import('../src/player/worldHover.js');
  for (const cavern of [false, true]) {
    const layout = mineLayout(398616, cavern ? 1000 : 0);
    const holes = layout.sections.flatMap((sec, s) => sec.chambers.flatMap((ch, c) => ch.holes.map((h, k) => ({ s, c, k, h }))));
    assert.ok(holes.length > 0);
    const client = createMineClient({ layout, say: () => {}, send: () => true, planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {}, drillOk: () => true, me: () => 'acct-me-0001' });
    const st = createMineState(layout, 1_800_000_000);
    client.heard({ k: 'st', st });
    for (const { s, c, k, h } of holes) {
      const key = mineKey('hole', s, c, k);
      const shown = resolveHover({ key, distance: 1, reach: 3 }, { name: (x) => client.name(x) });
      const word = String(h.ore).split(':')[1];
      assert.match(shown.subs.join(' '), new RegExp(`^${word[0].toUpperCase()}${word.slice(1)} - Set your drill here$`));
      // the drill on that hole hauls the very ore the plaque named
      const set = stepMine(st, { op: 'drill', s, c, k, by: 'acct-me-0001' }, 1_800_000_000);
      const took = stepMine(set.state, { op: 'take', s, c, k, by: 'acct-me-0001' }, 1_800_000_060);
      assert.equal(took.haul.ore, h.ore);
    }
  }
  // the walls and lamps say their line too
  const { client } = rig({ stores: { 'plank:oak': 2 } });
  client.heard({ k: 'st', st: fresh() });
  assert.deepEqual(client.name(mineKey('wall', 0, 0, 0)).subs, ['Shore this wall with Oak']);
  assert.deepEqual(client.name(mineKey('lamp', 0, 0, 0)).subs, ['Set a Mine Lamp here']);
});

// BUNNYFALL (2026-12-09): your own running drill with an empty hopper is taken up by a second press within the window.
test('a second press on your own drill’s empty hopper takes the drill up; one press only asks', () => {
  const sent = [], said = [];
  let ms = 0;
  const client = createMineClient({ layout: L, say: (x) => said.push(x), send: (k, f) => { sent.push({ k, ...f }); return true; }, planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {}, drillOk: () => true, me: () => 'acct-me-0001', nowMs: () => ms });
  const hole = L.sections.flatMap((sec, s) => sec.chambers.flatMap((ch, c) => ch.holes.map((_, k) => ({ s, c, k }))))[0];
  const key = mineKey('hole', hole.s, hole.c, hole.k), nowS = Math.floor(Date.now() / 1000);
  const drill = (took, by = 'acct-me-0001') => client.heard({ k: 'st', st: { ...fresh(), drills: [{ ...hole, by, crew: ['acct-you-002'], from: nowS - 30, until: nowS + 150, took, rich: 1 }] } });
  // two whole runs in the hopper: a press empties it, as before
  drill(0);
  assert.ok(client.name(key).subs.includes('Press twice on an empty hopper to take the drill up'));
  void client.press(key);
  assert.deepEqual(sent.map((x) => x.k), ['take']);
  // empty: the first press asks, a second within the window takes it up, a late one asks again
  drill(1000);
  void client.press(key);
  assert.equal(sent.length, 1);
  assert.match(said.at(-1), /Press again to stop your drill/);
  ms += 6000;
  void client.press(key);
  assert.equal(sent.length, 1);
  ms += 2000;
  void client.press(key);
  assert.deepEqual(sent.at(-1), { k: 'stop', s: hole.s, c: hole.c, h: hole.k });
  assert.match(said.at(-1), /take it up/);
  // a crewman's press on the same empty hopper never takes it up
  sent.length = 0;
  client.heard({ k: 'st', st: { ...fresh(), drills: [{ ...hole, by: 'acct-boss-003', crew: ['acct-me-0001'], from: nowS - 30, until: nowS + 150, took: 1000, rich: 1 }] } });
  void client.press(key); void client.press(key);
  assert.deepEqual(sent.map((x) => x.k), ['take', 'take']);
});
