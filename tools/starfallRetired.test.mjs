// LOOP-07 / D-6 b: Starfall is retired. No night runs whatever the festival switch says, the relay hears no star, no
// client host is built, and a claim pays nothing; saved records (stars_held, starglass, the profile's star line) stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { starfallRuns, starHeard, starMayMake, starNightAt, STARFALL_RETIRED, starWaveSize } from '../src/net/starfall/starfallLaw.js';
import { ROUTES } from '../server-account/src/service.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('no star night runs, and the relay hears none, even inside the old festival window', () => {
  assert.equal(STARFALL_RETIRED, true);
  const at = Date.UTC(2026, 9, 25, 21, 0, 0);
  assert.equal(starfallRuns(at), false);
  const n = starNightAt(at);
  for (let k = 0; k < 3; k++) { assert.equal(starHeard(n, k, at), false); assert.equal(starMayMake(n, k, at), false); }
  assert.doesNotMatch(read('src/net/starfall/starfallLaw.js'), /festivalLaw/, 'no longer tied to the festival switch');
  assert.equal(typeof starWaveSize, 'function', 'Engine Fall keeps the law\'s numbers');
});

test('no Starfall host is built or drawn', () => {
  for (const f of ['src/scenes/world.js', 'src/scenes/frame/airFrame.js', 'src/scenes/frame/hudFrame.js', 'src/scenes/frame/sceneFrame.js', 'src/net/onlineSessionWorld.js']) {
    assert.doesNotMatch(read(f), /\bstarfall\b|createStarfallHost/, f);
  }
});

test('a star claim pays nothing; the route stays listed and the saved record readers stay', async () => {
  assert.ok(ROUTES.has('/v1/star/claim'));
  assert.match(read('server-account/src/routes/playRoutes.js'), /'\/v1\/star\/claim' && request\.method === 'POST'\) return json\(\{ error: 'retired' \}, 410/);
  const stars = await import('../server-account/src/stars.js');
  assert.equal(typeof stars.starRecordOf, 'function', 'the profile still reads stars_held');
  const { starRecordText } = await import('../src/net/starfall/starClaims.js');
  assert.equal(typeof starRecordText, 'function');
});
