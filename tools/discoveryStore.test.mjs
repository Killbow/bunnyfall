// W5: one discovery store. Old saves keep what they found (the `Landmarks` and `BestiaryFound` records fold in), a
// save still writes those records for older clients, the maps draw a boss at its landmark once, and a place whose
// marker waits to be found joins the maps only after the player has stood within its reach.
import test from 'node:test';
import assert from 'node:assert/strict';

const { found, markFound, listFound, discoveryVersion, readDiscovery, DISCOVERY_VENDOR } = await import('../src/world/discovery/discoveryStore.js');
const { LANDMARK_VENDOR, isMarked, markLandmark, readMarks, createLandmarkFinder, siteMapPos } = await import('../src/world/landmarks/landmarkMarks.js');
const { BOSS_FOUND_VENDOR, bossFound, markBossFound } = await import('../src/bestiary/bossFound.js');
const { modSaveRecords, restoreModSaveRecords, newGameModSaveRecords, registeredModSaveVendors } = await import('../src/saves/modSaveData.js');
const { mergeFinds, findLocal, MERGE_PX } = await import('../src/world/discovery/mapFinds.js');
const { poiDocProblems } = await import('../src/poi/poiLaw.js');
const { newPoiDoc, newPart } = await import('../src/poi/poiEdit.js');
const { createPoiFeed } = await import('../src/poi/poiFeed.js');
const { createPoiHost } = await import('../src/poi/poiHost.js');
const { TERRAIN_SIZE } = await import('../src/world/terrainSampler.js');

// A whole save's mod records as the save file carries them, through JSON like the real one.
const saveNow = () => JSON.parse(JSON.stringify(modSaveRecords()));

test('the store is restored before the older records that fold into it', () => {
  const v = registeredModSaveVendors();
  assert.ok(v.indexOf(DISCOVERY_VENDOR) >= 0);
  assert.ok(v.indexOf(DISCOVERY_VENDOR) < v.indexOf(LANDMARK_VENDOR));
  assert.ok(v.indexOf(DISCOVERY_VENDOR) < v.indexOf(BOSS_FOUND_VENDOR));
});

test('a save from before the store keeps its landmarks and bosses', () => {
  newGameModSaveRecords();
  restoreModSaveRecords({ [LANDMARK_VENDOR]: { beacon: 12, 'nat:3:1': 40 }, [BOSS_FOUND_VENDOR]: ['old-king'] });
  assert.equal(isMarked('beacon'), true);
  assert.equal(found('landmark', 'nat:3:1'), true);
  assert.equal(bossFound('old-king'), true);
  assert.deepEqual(listFound('landmark'), { beacon: 12, 'nat:3:1': 40 });
  const saved = saveNow();
  assert.deepEqual(saved[DISCOVERY_VENDOR], { 'landmark:beacon': 12, 'landmark:nat:3:1': 40, 'boss:old-king': 0 });
});

test('a new save still reads in an older client\'s records', () => {
  newGameModSaveRecords();
  markLandmark('crown', 7);
  markBossFound('sea-witch');
  markFound('poi', 'poi-0123456789ab', 9);
  const saved = saveNow();
  assert.deepEqual(readMarks(saved[LANDMARK_VENDOR]), { crown: 7 }, 'the old landmark record, as the old client reads it');
  assert.deepEqual(saved[BOSS_FOUND_VENDOR], ['sea-witch']);
  assert.equal(saved[DISCOVERY_VENDOR]['poi:poi-0123456789ab'], 9);
});

test('discovery survives a save and a reload, and a second character starts with nothing', () => {
  newGameModSaveRecords();
  markLandmark('crown', 7);
  markBossFound('sea-witch');
  markFound('poi', 'poi-0123456789ab', 9);
  const saved = saveNow();
  newGameModSaveRecords();
  assert.equal(isMarked('crown'), false, 'a new game forgets the last one');
  restoreModSaveRecords({});
  assert.equal(found('poi', 'poi-0123456789ab'), false, 'a save with no records restores none');
  const v = discoveryVersion();
  restoreModSaveRecords(saved);
  assert.ok(discoveryVersion() > v, 'the maps redraw after a restore');
  assert.equal(isMarked('crown'), true);
  assert.equal(bossFound('sea-witch'), true);
  assert.equal(found('poi', 'poi-0123456789ab'), true);
  assert.deepEqual(saveNow(), saved, 'saved again, nothing doubles or drifts');
});

test('a save an older client wrote over keeps the store\'s finds and adds the older client\'s', () => {
  newGameModSaveRecords();
  restoreModSaveRecords({ [DISCOVERY_VENDOR]: { 'landmark:crown': 7 }, [LANDMARK_VENDOR]: { crown: 30, beacon: 31 } });
  assert.deepEqual(listFound('landmark'), { crown: 7, beacon: 31 }, 'the first day found stays');
});

test('a saved record is read safely', () => {
  const r = readDiscovery({ 'landmark:ok': 1, 'nope:x': 1, 'boss:bad id': 1, 'poi:p': -1, 'boss:fine': 2.5, landmark: 3 });
  assert.deepEqual([...r], [['landmark:ok', 1]]);
  assert.deepEqual([...readDiscovery(['landmark:ok'])], []);
  assert.equal(markFound('nope', 'x'), false);
});

test('the maps draw a boss at its landmark once, with both names', () => {
  const lm = [{ x: 100.5, y: 200.5, name: 'Beacon', id: 'beacon' }, { x: 120, y: 210, name: 'Crown', id: 'crown' }];
  assert.equal(mergeFinds(lm, []), lm);
  const near = { x: 100.5 + MERGE_PX / 2, y: 200.5, name: 'Old King', id: 'boss:old-king' };
  const far = { x: 300, y: 300, name: 'Sea Witch', id: 'boss:sea-witch' };
  const out = mergeFinds(lm, [near, far]);
  assert.equal(out.length, 3);
  assert.equal(out[0].name, 'Beacon: Old King');
  assert.deepEqual(out[0].ids, ['beacon', 'boss:old-king']);
  assert.equal(lm[0].name, 'Beacon', 'the landmark list itself is untouched');
  assert.equal(out[2], far);
  const at = findLocal({ x: 100.25, y: 200.75 });
  assert.deepEqual([at.px, at.py], [100, 200]);
  assert.ok(Math.abs(at.x - TERRAIN_SIZE / 4) < 1e-6 && Math.abs(at.z - TERRAIN_SIZE / 4) < 1e-6);
});

const POI_ID = 'poi-00000000beef';
const foundPoi = (show) => {
  const d = newPoiDoc({ id: POI_ID, px: 100, py: 200, x: 400, z: 400, name: 'Hermit\'s cairn' });
  d.parts.push(newPart(d, { mesh: 'ab'.repeat(32), submeshes: 1, name: 'cairn' }));
  d.marker = { show, label: 'Cairn' };
  return d;
};

test('the law takes a marker shown once found, and nothing else new', () => {
  assert.deepEqual(poiDocProblems(foundPoi('found')), []);
  assert.deepEqual(poiDocProblems(foundPoi(true)), []);
  assert.deepEqual(poiDocProblems(foundPoi('maybe')).map((p) => p.path), ['marker.show']);
});

test('a place shown once found joins the maps after the player stands within its reach', async () => {
  newGameModSaveRecords();
  const doc = foundPoi('found');
  const fetch = async (u) => (new URL(String(u)).pathname === '/v1/poi/live'
    ? new Response(JSON.stringify({ v: 1, pois: [{ id: doc.id, rev: 1, doc }] }), { headers: { etag: '"poi-1"' } })
    : new Response('{}', { status: 404 }));
  const feed = createPoiFeed({ base: () => 'http://store.invalid', fetch, cache: null, log: { warn() {} } });
  await feed.refresh();
  const host = createPoiHost({
    renderer: new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => ({})) }), feed, decodeImage: async () => null,
    pixels: () => [], translation: (px, py, out = [0, 0, 0]) => out, groundAt: () => 0, clock: () => 0, log: { warn() {} },
  });
  assert.deepEqual(host.marks(), [], 'not on the map before it is found');
  assert.equal(host.findSites().length, 1);
  const said = [];
  let feet = null, now = 0;
  const finder = createLandmarkFinder({
    sites: () => host.findSites(), feet: () => feet, today: () => 5, say: (t) => said.push(t),
    marked: (id) => found('poi', id), mark: (s, day) => (markFound('poi', s.id, day) ? `found ${s.name}` : null),
  });
  const c = siteMapPos(host.findSites()[0]);
  feet = { x: c.x + 400, z: c.z }; finder(now += 300);
  feet = { x: c.x + 300, z: c.z }; finder(now += 300);
  assert.equal(found('poi', POI_ID), false, 'still too far');
  feet = { x: c.x + 20, z: c.z }; finder(now += 300);
  assert.equal(found('poi', POI_ID), true);
  assert.deepEqual(said, ['found Cairn']);
  assert.equal(listFound('poi')[POI_ID], 5);
  assert.deepEqual(host.marks().map((m) => m.id), [POI_ID], 'on the map once found');
  assert.equal(host.findSites().length, 0, 'and the finder looks for it no more');
});
