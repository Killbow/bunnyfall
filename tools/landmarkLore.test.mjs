// WORLD-04: reaching a landmark tells something about it. Every built landmark and every natural wonder has a line,
// said with its name on the first reach; the named-only places keep their name alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARKS, NATURAL_KINDS } from '../src/world/landmarks/landmarkTable.js';
import { landmarkLore } from '../src/world/landmarks/landmarkLore.js';
import { createLandmarkFinder, siteMapPos, landmarkFoundText } from '../src/world/landmarks/landmarkMarks.js';

test('every built landmark and natural wonder has a line; places do not', () => {
  for (const l of LANDMARKS) {
    const lore = landmarkLore(l);
    if (l.kind === 'place') assert.equal(lore, null, l.id);
    else assert.ok(typeof lore === 'string' && lore.length > 20 && /\.$/.test(lore), `${l.id}: ${lore}`);
  }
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
