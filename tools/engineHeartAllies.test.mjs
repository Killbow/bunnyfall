// BUNNYFALL (2026-12-09): the Orrery Heart as the player's own companions and summons meet it
// (src/systems/engineFall/engineBossHits.js engineHeartFoe, src/combat/allyExtraTargets.js): only a local ally may pick
// it, its blows go out as the allies' word and never as the player's, and only a shaft an ally aimed at it meets it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setEngineTarget, engineHeartFoe } from '../src/systems/engineFall/engineBossHits.js';
import { allyExtraTargets, allyOnlyArrowTargets, allyOnlyBodies } from '../src/combat/allyExtraTargets.js';
import { getTargets } from '../src/characters/enemyTargets.js';
import { applyDamageToNonPlayer } from '../src/combat/hostCombat.js';
import { ArrowFlight } from '../src/combat/arrowFlight.js';

const HEART = [0, 0, 12];
function aim() {
  const sent = { player: [], ally: [] };
  setEngineTarget({
    body: () => ({ feet: [...HEART], height: 3.4, radius: 1.4 }),
    land: (n) => { sent.player.push(n); return true; },
    landAlly: (n) => { sent.ally.push(n); return true; },
    share: () => 1, collider: () => null, audio: () => null, hitEffects: () => null,
  });
  return sent;
}
const body = (team, o = {}) => ({
  entity: { team, mobileTeam: team, health: 50, maxHealth: 50 }, dead: false,
  ai: { feet: [0, 0, 0], yaw: 0, height: 1.8, isHostile: true, collider: { raycast: () => Infinity }, target: null }, ...o,
});

test('the Heart is offered only while blows may reach it, and only to the page\'s own allies', () => {
  setEngineTarget(null);
  assert.deepEqual(allyOnlyBodies(), []);
  assert.equal(engineHeartFoe.dead, true);
  assert.equal(engineHeartFoe.entity.health, 0, 'a target machine lets go of it');
  aim();
  const ally = body('PlayerAlly', { companion: 1 }), summon = body('PlayerAlly'), puppet = body('PlayerAlly', { puppet: true }), foe = body('PlayerEnemy');
  assert.deepEqual(allyExtraTargets(ally), [engineHeartFoe]);
  assert.deepEqual(allyExtraTargets(summon), [engineHeartFoe]);
  assert.deepEqual(allyExtraTargets(puppet), [], 'a peer\'s ally is fought on its own page');
  assert.deepEqual(allyExtraTargets(foe), [], 'hostile foes never see it');
  assert.equal(engineHeartFoe.dead, false);
  assert.ok(engineHeartFoe.entity.health > 0);
  assert.deepEqual(engineHeartFoe.ai.feet, HEART);
  setEngineTarget(null);
});

test('an ally picks the Heart as a target and its blow goes out as the allies\' word', () => {
  const sent = aim();
  const ally = body('PlayerAlly');
  for (const infighting of [false, true]) assert.equal(getTargets(ally, [...allyExtraTargets(ally)], null, { infighting }).target, engineHeartFoe);
  // a companion (a hired one, `companion` set) picks it too
  assert.equal(getTargets(body('PlayerAlly', { companion: 1 }), [engineHeartFoe], null, { infighting: false }).target, engineHeartFoe);
  // a swing, through the pools' own door
  const d = applyDamageToNonPlayer(ally, engineHeartFoe, {
    calculateAttackDamage: () => 37, dealDamage: (t, n) => t.hurtFromFoe(n, null, ally), rolls: () => 0.5,
  });
  assert.equal(d, 37);
  assert.deepEqual(sent.ally, [37]);
  assert.deepEqual(sent.player, [], 'never the player\'s word');
  // anything but a local ally sends nothing
  engineHeartFoe.hurtFromFoe(40, null, body('PlayerEnemy'));
  engineHeartFoe.hurtFromFoe(40, null, body('PlayerAlly', { puppet: true }));
  engineHeartFoe.hurtFromFoe(40, null, null);
  assert.deepEqual(sent.ally, [37]);
  setEngineTarget(null);
  engineHeartFoe.hurtFromFoe(40, null, ally);
  assert.deepEqual(sent.ally, [37], 'nothing once the Heart cannot be hurt');
});

test('only a shaft an ally aimed at the Heart meets it; the player\'s and a foe\'s shafts pass as before', () => {
  aim();
  const targets = allyOnlyArrowTargets();
  assert.equal(targets.length, 1);
  assert.equal(targets[0].allyOnly, true);
  const shooter = body('PlayerAlly');
  const fly = (meta) => {
    const flight = new ArrowFlight({ getGpuMesh: () => null });
    flight.fire([0, 1, 10], [0, 0, 1], meta);
    const foeHits = [], playerHits = [];
    for (let i = 0; i < 30 && !flight.arrows[0].dead; i++) {
      flight.update(1 / 60, { foeTargets: allyOnlyArrowTargets(), onFoeHit: (m, t) => foeHits.push(t), onPlayerArrowHitFoe: (m, t) => playerHits.push(t) });
    }
    return { foeHits, playerHits, dead: flight.arrows[0].dead };
  };
  const aimed = fly({ enemy: true, shooterFoe: shooter, aimFoe: engineHeartFoe });
  assert.deepEqual(aimed.foeHits, [engineHeartFoe]);
  assert.equal(aimed.dead, true);
  const stray = fly({ enemy: true, shooterFoe: body('PlayerEnemy'), aimFoe: null });
  assert.deepEqual(stray.foeHits, []);
  assert.equal(stray.dead, false, 'a foe\'s shaft aimed elsewhere flies on through it');
  const mine = fly({ fromPlayer: true });
  assert.deepEqual(mine.playerHits, [], 'the player\'s shaft keeps the Heart\'s box (engineBossBoxes)');
  assert.equal(mine.dead, false);
  setEngineTarget(null);
});
