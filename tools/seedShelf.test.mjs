import test from 'node:test';
import assert from 'node:assert/strict';
import { STRAINS_MAX, addStrain, validStrains, strainName, crossRoll, crossChance } from '../src/net/farm/strainLaw.js';
import { emptyGarden, validGarden, gardenStage, stepFarmGarden, stepFarmGardenAction, stepFarmBurn } from '../src/net/farmGardenLaw.js';
import { FARM_SEED_IDS } from '../src/net/farm/cropLaw.js';
import { CARE_MAX } from '../src/net/farm/careLaw.js';

const strains = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, crop: 'grain', name: strainName('grain', i + 1), traits: ['quick'] }));

test('the shelf holds 24 cross seeds and a stored 12-seed shelf stays valid', () => {
  assert.equal(STRAINS_MAX, 24);
  assert.equal(validStrains({ strains: strains(12), nextStrain: 13 }, FARM_SEED_IDS), true);
  assert.equal(validStrains({ strains: strains(24), nextStrain: 25 }, FARM_SEED_IDS), true);
  assert.equal(validStrains({ strains: strains(25), nextStrain: 26 }, FARM_SEED_IDS), false);
  const next = { strains: strains(23), nextStrain: 24 };
  assert.ok(addStrain(next, 'grain', []));
  assert.equal(addStrain(next, 'grain', []), null);
});

function ripePair(nowS) {
  let g = emptyGarden();
  for (const bed of [0, 1]) {
    for (const op of ['hoe', 'plant']) {
      const r = stepFarmGarden(g, { op, bed, crop: 'grain' }, nowS - 3600);
      assert.ok(!('error' in r), JSON.stringify(r));
      g = r.garden;
    }
    g.beds[bed].care = CARE_MAX;
    g.beds[bed].grown = 1e9;
  }
  assert.equal(gardenStage(g.beds[0], nowS), 'ripe');
  return g;
}

function crossingTime() {
  for (let s = 1_800_000_000; s < 1_800_000_000 + 5000; s++) if (crossRoll(0, 0, s) < crossChance(CARE_MAX, CARE_MAX) * 0.5) return s;
  throw new Error('no crossing second found');
}

test('a cross on a full shelf is reported as lost; with room it becomes a strain', () => {
  const nowS = crossingTime();
  const room = ripePair(nowS);
  const made = stepFarmGardenAction(room, { op: 'harvest', bed: 0, partner: 1, mapId: 0 }, nowS);
  assert.ok(!('error' in made), JSON.stringify(made));
  assert.ok(made.strain, 'a strain is made when the shelf has room');
  assert.equal(made.crossLost, false);

  const full = ripePair(nowS);
  full.strains = strains(STRAINS_MAX); full.nextStrain = STRAINS_MAX + 1;
  assert.equal(validGarden(full), true);
  const lost = stepFarmGardenAction(full, { op: 'harvest', bed: 0, partner: 1, mapId: 0 }, nowS);
  assert.equal(lost.strain, null);
  assert.equal(lost.crossLost, true);
  assert.equal(lost.garden.strains.length, STRAINS_MAX);
});

test('burning a seed frees a place on a full shelf', () => {
  const g = { ...emptyGarden(), strains: strains(STRAINS_MAX), nextStrain: STRAINS_MAX + 1 };
  const r = stepFarmBurn(g, 3);
  assert.equal(r.garden.strains.length, STRAINS_MAX - 1);
  assert.ok(addStrain(r.garden, 'grain', []));
});
