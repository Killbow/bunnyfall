import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFoeDamage, FOE_DOOR_DUNGEON, FOE_DOOR_EXTERIOR, FOE_DOOR_GUARD } from '../src/combat/core/foeDoor.js';

// The three doors as their hosts build them: the street pool's fighter clock offline is Date.now, the dungeon's
// performance.now, and the city watch's door has none.
const doors = {
  street: { mode: FOE_DOOR_EXTERIOR, now: () => Date.now(), between: () => false, foes: () => [] },
  dungeon: { mode: FOE_DOOR_DUNGEON, now: () => performance.now(), between: () => false },
  guard: { mode: FOE_DOOR_GUARD, between: () => false },
};
const foe = () => ({ mobileType: 0, entity: { level: 10, health: 1e6, maxHealth: 1e6 }, ai: { feet: [0, 0, 0] } });

test('an ally\'s damage budget keeps refilling whichever door its blows go through', (t) => {
  let ms = 5_000_000;
  t.mock.method(performance, 'now', () => ms);
  t.mock.method(Date, 'now', () => 1_800_000_000_000 + ms);
  const ally = { companion: 0, entity: { level: 10, metLevel: 10, team: 'PlayerAlly' }, ai: { feet: [0, 0, 0] } };
  const targets = { street: foe(), dungeon: foe(), guard: foe() };
  const order = ['street', 'guard', 'dungeon'];
  const dealt = [];
  for (let i = 0; i < 45; i++) {
    const door = order[i % 3], f = targets[door], before = f.entity.health;
    applyFoeDamage(f, 5, { fromPlayer: false, bypassShield: false, kind: 'arrow', striker: ally }, doors[door]);
    dealt.push({ door, n: before - f.entity.health });
    ms += 1000;
  }
  const late = dealt.slice(-15);
  for (const door of order) assert.ok(late.filter((d) => d.door === door).every((d) => d.n > 0), `${door} blows late in the fight: ${late.filter((d) => d.door === door).map((d) => d.n)}`);
});
