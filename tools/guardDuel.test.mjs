// F3 (D-3 b) against real telegraphing foes (tools/tellDuel.mjs --guard, a small sample): a held guard and a timed
// parry each change what a telegraphed blow does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureGuard } from './tellDuel.mjs';

test('a held guard and a timed parry each cut the damage of telegraphed blows, and a parry holds its attacker', () => {
  const g = measureGuard({ fights: 12, seconds: 20 });
  for (const [k, v] of Object.entries(g.verdict)) assert.ok(v.held, `${k} ${JSON.stringify(v)}`);
  for (const x of g.rows.filter((r) => r.stand.taken > 0)) assert.ok(x.guard.taken < x.stand.taken && x.parry.taken < x.guard.taken, JSON.stringify(x));
});
