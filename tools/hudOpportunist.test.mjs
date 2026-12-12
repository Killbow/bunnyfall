// The short blade HUD counters (src/ui/hudOpportunist.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunistView } from '../src/ui/hudOpportunist.js';
import { noteSealHit, clearSeals, SEALS } from '../src/combat/shortBlades/seals.js';
import { grantAfterimages, clearAfterimages, STRIKE_IMAGES } from '../src/combat/abilities/afterimages.js';

test('the counters show only while seals or afterimages are held', () => {
  const me = {};
  assert.equal(opportunistView(me), null);
  assert.equal(opportunistView(null), null);
  noteSealHit(me, { paired: true, off: false });
  noteSealHit(me, { paired: true, off: true });
  assert.deepEqual(opportunistView(me), { seals: 2, sealMax: SEALS.max, images: 0, guard: false });
  grantAfterimages(me, 9, 10, 'load');
  assert.deepEqual(opportunistView(me), { seals: 2, sealMax: SEALS.max, images: STRIKE_IMAGES.cap, guard: false });
  clearSeals(me);
  assert.deepEqual(opportunistView(me), { seals: 0, sealMax: SEALS.max, images: STRIKE_IMAGES.cap, guard: false });
  clearAfterimages(me);
  assert.equal(opportunistView(me), null);
});
