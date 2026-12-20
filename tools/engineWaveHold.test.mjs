import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngineWaves, EF_PUT_BACK_MS, EF_PUT_BACK_AT } from '../src/systems/engineFall/engineWaves.js';
import { engineSiteId } from '../src/systems/engineFall/engineFallClient.js';
import { EF_CIRCLE_R } from '../src/net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../src/net/engineFall/engineLedgerLaw.js';
import { EnemyAI } from '../src/characters/enemyMotor.js';

const N = 246_500, P = (name) => EF_PHASES.indexOf(name);
const settle = () => new Promise((r) => setTimeout(r, 0));
function owner({ ground = () => ({ y: 3, hitDist: 0.2 }) } = {}) {
  const spawned = [], clock = { t: 0 };
  const foes = {
    foes: [],
    spawnFoe(career, pos, o) { const f = { mobileType: career, site: o.site, dead: false, puppet: null, ai: { feet: [...pos] }, batch: {} }; spawned.push(f); foes.foes.push(f); return Promise.resolve(f); },
    removeFoe(f) { foes.foes.splice(foes.foes.indexOf(f), 1); },
    reclaimSite() {},
  };
  const waves = createEngineWaves({ foes, now: () => clock.t, grantOk: () => true, standOn: ground, camp: {}, say: () => true });
  return { spawned, clock, waves };
}
const site = engineSiteId(N, 1, 2), heart = [100, 0, 50];
const st = () => ({ n: N, px: 1, py: 2, p: P('wave'), w: 1, wz: 3, kn: 0, lv: 10, me: 1, ow: 1 });

test('a wave foe never flees and never fights its own wave', async () => {
  const O = owner(), tick = (dt = 100) => { O.clock.t += dt; O.waves.tick(site, heart, st(), true); };
  tick(); await settle(); tick();
  assert.equal(O.spawned.length, 3);
  for (const f of O.spawned) {
    assert.equal(f.ai.neverFlees, true);
    assert.equal(f.holdTogether, site, 'one kin per fall');
  }
  O.spawned[0].ai.fleeLeft = 6;
  tick();
  assert.equal(O.spawned[0].ai.fleeLeft, 0, 'a flight already begun is cut short');
});

test('a wave foe outside the circle for five seconds is put back inside on its own side', async () => {
  const O = owner(), tick = (dt) => { O.clock.t += dt; O.waves.tick(site, heart, st(), true); };
  tick(100); await settle(); tick(100);
  const f = O.spawned[0];
  f.ai.feet = [heart[0] + EF_CIRCLE_R + 15, 0, heart[2]];
  f.ai.fleeLeft = 0; f.ai.knockbackSpeed = 4;
  tick(100);
  tick(EF_PUT_BACK_MS - 200);
  assert.equal(f.ai.feet[0], heart[0] + EF_CIRCLE_R + 15, 'not yet');
  tick(200);
  assert.deepEqual(f.ai.feet, [heart[0] + EF_CIRCLE_R * EF_PUT_BACK_AT, 3, heart[2]]);
  assert.equal(f.ai.follow, null); assert.equal(f.ai.knockbackSpeed, 0);
  // Back inside in between: the clock starts again
  f.ai.feet = [heart[0], 0, heart[2] + EF_CIRCLE_R + 2];
  tick(100); tick(3000);
  f.ai.feet = [heart[0], 0, heart[2] + 5];
  tick(100);
  f.ai.feet = [heart[0], 0, heart[2] + EF_CIRCLE_R + 2];
  tick(100); tick(3000);
  assert.equal(f.ai.feet[2], heart[2] + EF_CIRCLE_R + 2, 'its time outside was counted again from 0');
});

test('with no ground on its side, the foe is put back at the heart', async () => {
  let heartOnly = false;
  const O = owner({ ground: (x, z) => (!heartOnly ? { y: 3, hitDist: 0.2 } : x === heart[0] && z === heart[2] ? { y: 7, hitDist: 0 } : null) });
  const tick = (dt) => { O.clock.t += dt; O.waves.tick(site, heart, st(), true); };
  tick(100); await settle(); tick(100);
  const f = O.spawned[0];
  heartOnly = true;
  f.ai.feet = [heart[0] - EF_CIRCLE_R - 30, 0, heart[2]];
  tick(100); tick(EF_PUT_BACK_MS);
  assert.deepEqual(f.ai.feet, [heart[0], 7, heart[2]]);
});

test('the motor refuses a flight to a foe that never flees, and tactics and the target pick honour the wave', () => {
  const ai = new EnemyAI(null, [0, 0, 0], 0);
  ai.flee([1, 0, 0], 8);
  assert.equal(ai.fleeLeft, 8, 'an ordinary foe still flees');
  ai.fleeLeft = 0; ai.neverFlees = true;
  ai.flee([1, 0, 0], 8);
  assert.equal(ai.fleeLeft, 0);
  assert.match(readFileSync(new URL('../src/ai/tactics.js', import.meta.url), 'utf8'), /const mayFlee = !s\.fled && !ai\.neverFlees && contentOn\('enemiesFlee'\);[^\n]*\n[^\n]*mayFlee && profileBreaks[\s\S]*mayFlee && share < TACT\.FLEE_SHARE/);
  assert.match(readFileSync(new URL('../src/characters/exteriorFoes.js', import.meta.url), 'utf8'), /g\.holdTogether !== kin/);
});
