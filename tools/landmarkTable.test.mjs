// WILD LANDS PART 4: the landmark table (src/world/landmarks/landmarkTable.js) and natural wonders' names.
import assert from 'node:assert/strict';
import { LANDMARKS, NATURAL_KINDS, BUILT_KINDS } from '../src/world/landmarks/landmarkTable.js';
import { naturalName } from '../src/world/landmarks/landmarkNames.js';
import { REGION_NAMES } from '../src/formats/mapsTables.js';

const ids = LANDMARKS.map((l) => l.id);
assert.equal(new Set(ids).size, ids.length, 'ids are unique');
for (const l of LANDMARKS) {
  assert.match(l.id, /^[a-z][a-zA-Z]+$/, l.id);
  assert.ok(REGION_NAMES.includes(l.region), `${l.id}: region ${l.region}`);
  assert.ok(Array.isArray(l.anchor) && l.anchor.length === 2, `${l.id}: anchor`);
}

const built = LANDMARKS.filter((l) => l.kind !== 'place');
assert.deepEqual(built.map((l) => l.kind).sort(), [...BUILT_KINDS].sort(), 'each built kind once');
assert.equal(BUILT_KINDS.length, 10);
for (const l of built) assert.ok(l.radius > 0 && l.radius <= 350, `${l.id}: radius ${l.radius}`);
assert.deepEqual(built.filter((l) => l.frames === 'road').map((l) => l.kind), ['gates']);

const names = Object.fromEntries(LANDMARKS.map((l) => [l.kind === 'place' ? l.id : l.kind, l.name]));
assert.equal(names.sword, 'The Sword of the First Ansei');
assert.equal(names.leviathan, 'The Bones of the Sand Leviathan');
assert.equal(names.giants, 'The Giants of Ilessan');
assert.equal(names.gates, 'The Gates of the Mountain Father');
assert.equal(names.bridge, 'The Bridge of Kings');
assert.equal(names.crown, "The Raven's Crown");
assert.equal(names.beacon, 'The Eternal Beacon');
assert.equal(names.glass, 'The Black Glass Fields');
assert.equal(names.observatory, "The Stargazer's Observatory");
assert.equal(names.sails, 'The Graveyard of Sails');

const places = LANDMARKS.filter((l) => l.kind === 'place');
assert.equal(places.length, 5);
assert.deepEqual(places.map((l) => l.place.location).sort(),
  ['Cromwark Hamlet', 'Direnni Tower', 'Orsinium', "Privateer's Hold", 'Scourg Barrow']);
for (const l of places) assert.equal(l.place.region, l.region, `${l.id}: the place's region`);

assert.deepEqual([...NATURAL_KINDS], ['arch', 'splitPeak', 'monolith', 'balancedRock', 'seaStacks']);
assert.equal(naturalName('arch', 'Wayrest', 5), naturalName('arch', 'Wayrest', 5));
for (const region of ['Wayrest', "Alik'r Desert", 'Orsinium Area', 'Shalgora']) {
  for (const kind of NATURAL_KINDS) {
    const seen = new Set();
    for (let s = 0; s < 5; s++) {
      const n = naturalName(kind, region, s);
      assert.match(n, /^The [A-Z]/, `${kind} ${region}: ${n}`);
      seen.add(n);
    }
    assert.ok(seen.size >= 3, `${kind} ${region}: names vary (${[...seen].join(' / ')})`);
  }
}
console.log('landmarkTable: ok');

// The switch: an enhanced world row, on by default and forced online so every player's land holds the same wonders.
{
  const { FEATURES } = await import('../src/mods/features.js');
  const row = FEATURES.find((f) => f.id === 'landmarks');
  assert.ok(row, 'a landmarks feature row');
  assert.equal(row.group, 'world');
  assert.deepEqual([...row.kinds], ['enhanced']);
  assert.equal(row.control.key, 'landmarks');
  assert.equal(row.control.initial, true);
  assert.equal(row.control.online, true);
  console.log('landmarks switch: ok');
}

// Names read as English: an owner follows the noun ("The Bow of Saint Alessia"), never "The Saint Alessia's Bow".
for (const region of ['Wayrest', "Alik'r Desert", 'Orsinium Area']) {
  for (const kind of NATURAL_KINDS) {
    for (let s = 0; s < 40; s++) {
      const n = naturalName(kind, region, s);
      assert.doesNotMatch(n, /^The [A-Z][a-z]+ ?[A-Za-z]*'s /, n);
      assert.doesNotMatch(n, /^The the /i, n);
      assert.ok((n.match(/ of /g) ?? []).length <= 1, n);
    }
  }
}
console.log('landmark names read well: ok');
