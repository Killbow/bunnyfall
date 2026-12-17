// WORLD-04: reaching a landmark tells something about it. Every built landmark and every natural wonder has a line,
// said with its name on the first reach; so has each named-only place. The rest spot's Info target tells it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARKS, NATURAL_KINDS } from '../src/world/landmarks/landmarkTable.js';
import { landmarkLore } from '../src/world/landmarks/landmarkLore.js';
import { createLandmarkFinder, siteMapPos, landmarkFoundText } from '../src/world/landmarks/landmarkMarks.js';

test('every landmark, named places included, and every natural wonder has a line', () => {
  for (const l of LANDMARKS) {
    const lore = landmarkLore(l);
    assert.ok(typeof lore === 'string' && lore.length > 20 && /\.$/.test(lore), `${l.id}: ${lore}`);
  }
  assert.ok(LANDMARKS.filter((l) => l.kind === 'place').length >= 5);
  for (const kind of NATURAL_KINDS) assert.ok(landmarkLore({ id: `nat:1:${kind}`, kind })?.length > 15, kind);
});

test('the first reach says the name and the line, once', () => {
  const site = { id: 'beacon', name: 'The Eternal Beacon', kind: 'beacon', px: 3, py: 4, x: 100, z: 100, yaw: 0, radius: 120 };
  const c = siteMapPos(site);
  const said = [];
  let feet = { x: c.x - 900, z: c.z };
  const find = createLandmarkFinder({ sites: () => [site], feet: () => feet, today: () => 1, say: (s) => said.push(s) });
  find(1000);
  feet = { x: c.x, z: c.z };
  find(2000);
  find(3000);
  assert.deepEqual(said, [landmarkFoundText(site.name, landmarkLore(site))]);
  assert.match(said[0], /^The Eternal Beacon\. A tall lighthouse/);
  assert.equal(landmarkFoundText('Orsinium', null), 'Orsinium');
});

test('the rest spot by a built landmark names it, and a press tells its line and marks it', async () => {
  const { createLandmarkRestInfo, restHoverText } = await import('../src/world/landmarks/landmarkRestInfo.js');
  const { kitTargetList, kitHoverName, activateKitTarget } = await import('../src/bestiary/kitTargets.js');
  const { isMarked } = await import('../src/world/landmarks/landmarkMarks.js');
  const { newGameModSaveRecords } = await import('../src/saves/modSaveData.js');
  newGameModSaveRecords();
  const site = LANDMARKS.find((l) => l.id === 'crown');
  const stood = { site: { ...site, px: 5, py: 6 }, y: 10, fire: [400, 12, 300] };
  const built = new Map([['5,6', { landmarks: [stood] }], ['7,7', { landmarks: [{ site: { ...site, id: 'x', px: 7, py: 7 }, y: 0 }] }]]);
  const said = [];
  let eye = [1000 + 400, 13, 2000 + 310], outdoors = true;
  const info = createLandmarkRestInfo({ built, state: { pixelTranslation: (px, py, o) => { o[0] = 1000; o[1] = 0; o[2] = 2000; return o; } },
    eye: () => eye, outdoors: () => outdoors, say: (s) => said.push(s), today: () => 4 });
  try {
    const mine = kitTargetList().filter((t) => t.key.startsWith('kit:rest:'));
    assert.equal(mine.length, 1, 'one rest spot: the other landmark stood no fire');
    assert.deepEqual(mine[0].aabb.min.map(Math.round), [1399, 12, 2299]);
    assert.equal(kitHoverName(mine[0].key)?.title, restHoverText(site.name));
    assert.equal(isMarked('crown'), false);
    assert.equal(activateKitTarget(mine[0].key, 'info'), true);
    assert.deepEqual(said, [landmarkFoundText(site.name, landmarkLore(site))]);
    assert.equal(isMarked('crown'), true, 'the press marks it too');
    outdoors = false;
    assert.equal(kitTargetList().filter((t) => t.key.startsWith('kit:rest:')).length, 0, 'none indoors');
    outdoors = true; eye = [0, 0, 0];
    assert.equal(kitTargetList().filter((t) => t.key.startsWith('kit:rest:')).length, 0, 'none from afar');
  } finally { info.dispose(); }
});

test('a stood landmark carries its rest spot\'s fire', async () => {
  const { standLandmarks } = await import('../src/world/landmarks/landmarkPixel.js');
  const site = { ...LANDMARKS.find((l) => l.id === 'crown'), px: 5, py: 6, x: 400, z: 400, yaw: 0 };
  const solid = { positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), indices: new Uint16Array([0, 1, 2]) };
  const fires = [];
  const { stood } = await standLandmarks({
    sites: [site], px: 5, py: 6, models: async () => ({ near: { positions: solid.positions, solid }, meta: {}, rest: { x: 30, z: 0 } }),
    addStatic() {}, late: { add() {} }, key: 'k', pixelRocks: [], translation: () => [0, 0, 0], groundAt: () => 2,
    footprint: () => null, addFire: (x, y, z) => fires.push([x, y, z]),
  });
  assert.equal(stood.length, 1);
  assert.deepEqual(stood[0].fire, fires[0]);
});
