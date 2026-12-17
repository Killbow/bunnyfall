// LOOP-07 / D-6 b: Starfall is retired. No Starfall module is left: Engine Fall keeps the crater, sky pass and sounds
// it used under its own names, the relay hears no `star` frame, and a claim answers 410. Saved records stay: the
// stars_held count on the profile, the Starfall Glass item, and the questline steps already made.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROUTES } from '../server-account/src/service.js';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const walk = (dir, out = []) => {
  for (const f of readdirSync(join(ROOT, dir))) {
    const p = join(dir, f);
    if (statSync(join(ROOT, p)).isDirectory()) walk(p, out); else if (/\.(m?js)$/.test(f)) out.push(p);
  }
  return out;
};
const code = [...walk('src'), ...walk('server/src'), ...walk('server-account/src')];

test('no Starfall module or import is left', () => {
  assert.deepEqual(code.filter((p) => p.split('/').includes('starfall')), []);
  const importers = code.filter((p) => /from '[^']*\/starfall\/|import\('[^']*\/starfall\//.test(read(p)));
  assert.deepEqual(importers, []);
});

test('the relay and the client say no star frame', async () => {
  const { parseClient } = await import('../src/net/wire.js');
  assert.doesNotMatch(read('server/src/message/frames/index.js'), /'star'/);
  assert.doesNotMatch(read('src/net/onlineFrames/index.js'), /'star'/);
  assert.doesNotMatch(read('src/net/online.js'), /t: 'star'/);
  const r = parseClient(JSON.stringify({ t: 'star', n: 1, k: 0, px: 1, py: 1, lv: 1, s: 0, o: 0, mf: 0, kw: 0, kn: 0, wc: 0, hb: 0 }), { hasHello: true });
  assert.notEqual(r?.t, 'star');
  assert.ok(r?.error, 'an old client\'s star frame is refused as any unknown frame is');
});

test('a star claim pays nothing; the route stays listed and the saved record readers stay', async () => {
  assert.ok(ROUTES.has('/v1/star/claim'));
  assert.match(read('server-account/src/routes/playRoutes.js'), /'\/v1\/star\/claim' && request\.method === 'POST'\) return json\(\{ error: 'retired' \}, 410/);
  const stars = await import('../server-account/src/stars.js');
  assert.deepEqual(await stars.starRecordOf({ db: { prepare: () => ({ bind: () => ({ first: async () => ({ n: 3 }) }) }) } }, 'acct'), { held: 3 });
  const { starRecordText } = await import('../src/net/starRecord.js');
  assert.equal(starRecordText({ held: 3 }), '3');
  assert.equal(starRecordText({ held: -1 }), null);
});

test('an old save\'s Starfall Glass still reads as the item it was', async () => {
  const { isStarglass, STARGLASS_TEMPLATE } = await import('../src/items/starglass.js');
  assert.equal(isStarglass({ templateIndex: STARGLASS_TEMPLATE, group: 'UselessItems2' }), true);
  const { STARGLASS_LAW_ROW } = await import('../src/items/starglassRow.js');
  assert.equal(STARGLASS_LAW_ROW.index, STARGLASS_TEMPLATE);
  const { ITEM_LAW } = await import('../src/items/itemLaw.js').catch(() => ({}));
  if (ITEM_LAW) assert.ok(JSON.stringify(ITEM_LAW).includes(String(STARGLASS_TEMPLATE)));
});

test('Engine Fall keeps the crater, sky pass and sounds under its own names', async () => {
  const crater = await import('../src/world/engineFall/craterModel.js');
  assert.equal(typeof crater.buildStarModel, 'function');
  const sounds = await import('../src/systems/engineFall/engineSounds.js');
  assert.equal(typeof sounds.playStarSound, 'function');
  assert.match(read('src/systems/engineFall/engineFallHost.js'), /render\/engineFall\/fallPass\.js/);
  const { engineWaveSize } = await import('../src/net/engineFall/engineFallLaw.js');
  assert.equal(engineWaveSize(1, 1), 4);
});

test('an old save holding Starfall Glass loads with the glass in the pack', async () => {
  const { starglass, isStarglass } = await import('../src/items/starglass.js');
  const { snapshotPlayer, restorePlayer } = await import('../src/saves/save.js');
  const body = (items) => ({
    isPlayer: true, name: 'Tester', characterId: 'char_test_01', level: 10, goldPieces: 0, magicka: 100, maxMagicka: 100,
    health: 100, maxHealth: 100, stats: { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 },
    skills: Array(35).fill(50), skillUses: Array(35).fill(0), career: {}, items, wagonItems: [], bagItems: [], furnishings: [],
    otherItems: [], activeEffects: [], spells: [],
  });
  const glass = starglass(3);
  const snap = JSON.parse(JSON.stringify(snapshotPlayer(body([glass]), { classicMinutes: 100 })));
  const loaded = body([]);
  restorePlayer(loaded, snap, new Map());
  const kept = loaded.items.filter(isStarglass);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].stackCount ?? kept[0].count ?? 3, glass.stackCount ?? glass.count ?? 3);
});
