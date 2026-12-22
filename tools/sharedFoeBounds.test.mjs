import assert from 'node:assert/strict';
import test from 'node:test';
import { CROMWARK_ROSTER } from '../src/world/wild/cromwarkRoster.js';
import { standCromwark } from '../src/world/wild/cromwarkIndoors.js';
import { edFoeStood } from '../src/systems/eliteDungeons/edFoes.js';
import { foeStatsRefusal } from '../src/net/foeBounds.js';
import { staffBossBoundOf } from '../src/net/staffEvent/staffEventLaw.js';
import { GrantPart } from '../server/src/world/grant.js';

const elite = { eliteDungeon: { key: 'ed1' } };

// Builds the creature the way a dungeon does: roster health after the elite mark, then the elite dungeon's multiplier.
function dungeonCromwark(id, { eliteFoe = true, where = elite } = {}) {
  const entity = { eliteFoe, maxHealth: 1, health: 1, stats: { speed: 50 } };
  standCromwark(entity, id);
  edFoeStood(where, entity, { mobileType: id });
  return entity.maxHealth;
}

test('every Cromwark kind built in an elite dungeon passes the client and relay bounds, and one more does not', () => {
  for (const p of CROMWARK_ROSTER) {
    const k = dungeonCromwark(p.id);
    for (const lane of /** @type {const} */ (['dungeon', 'any'])) {
      assert.equal(foeStatsRefusal({ t: p.id, k, h: k }, { lane }), null, `${p.name} at ${k} on ${lane}`);
      assert.ok(foeStatsRefusal({ t: p.id, k: k + 1 }, { lane }), `${p.name} at ${k + 1} on ${lane}`);
    }
  }
});

test('the Judge stands at 284 in an elite dungeon, and the street bound for an unmarked one is unchanged', () => {
  assert.equal(dungeonCromwark(3136), 284);
  assert.equal(dungeonCromwark(3136, { eliteFoe: false, where: null }), 118);
  assert.ok(foeStatsRefusal({ t: 3136, k: 119 }), 'street, no elite mark');
  assert.equal(foeStatsRefusal({ t: 3136, k: 118 }), null);
});

const event = { id: 'abc123', hp: 0, bh: 10 };
const room = (book = [event]) => Object.assign(Object.create(GrantPart.prototype), { _sevBook: book, key: 'd:1' });
const bishop = (k, i = 7) => ({ i, t: 3140, z: 1, k, h: k, d: 0 });
const frame = (r, { rz = [[r.i, 's.abc123']], sb = [[r.i, 200]] } = {}) => ({ f: [r], ...(rz ? { rz } : {}), ...(sb ? { sb } : {}) });

test('the relay keeps a staff event boss its event allows, as the client does', () => {
  const k = 1750, normal = foeStatsRefusal(bishop(k), { lane: 'any' });
  assert.ok(normal, 'a plain elite Bishop at 1750 is past its kind bound');
  assert.ok(k <= staffBossBoundOf(event, normal.mx));
  assert.equal(room()._foesBounded({ id: 'a' }, frame(bishop(k)), 'own').f.length, 1);
});

test('the relay still drops a boss with no boss tag, no raid tag, an unknown event, or health past its event', () => {
  const k = 1750;
  assert.equal(room()._foesBounded({ id: 'a' }, frame(bishop(k), { sb: null }), 'own').f.length, 0);
  assert.equal(room()._foesBounded({ id: 'a' }, frame(bishop(k), { rz: null }), 'own').f.length, 0);
  assert.equal(room([])._foesBounded({ id: 'a' }, frame(bishop(k)), 'own').f.length, 0);
  const mx = foeStatsRefusal(bishop(k), { lane: 'any' }).mx;
  assert.equal(room()._foesBounded({ id: 'a' }, frame(bishop(staffBossBoundOf(event, mx) + 1)), 'own').f.length, 0);
});

test('a typed event health allows exactly that much', () => {
  const typed = { id: 'abc123', hp: 5000, bh: 1 };
  assert.equal(room([typed])._foesBounded({ id: 'a' }, frame(bishop(5000)), 'own').f.length, 1);
  assert.equal(room([typed])._foesBounded({ id: 'a' }, frame(bishop(5001)), 'own').f.length, 0);
});

test('the grant-strip path keeps the same staff boss', () => {
  assert.equal(room()._grantStripped({ id: 'a' }, frame(bishop(1750)), 'own', 0).f.length, 1);
});
