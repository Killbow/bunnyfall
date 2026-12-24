// The sneak attack as an after-curve x2, the combat log's opening tags, and the boss fixes that go with them (2026-12-17):
// afterimages take a boss's landed mechanic, Vanish moves Sifrit's aim off the player, the Orrery Heart has no back and
// the abilities may aim at it, and a boss fight refuses rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newOpening, openingBlow, criticalOpening, abilityOpening, OPENING } from '../src/combat/openingPool.js';
import { noteOpeningTags, takeOpeningTags } from '../src/combat/core/openingTags.js';
import { combatLines, openingWords } from '../src/ui/combatLog.js';
import { applyPlayerDamage } from '../src/combat/core/playerDoor.js';
import { createSifritDirector } from '../src/systems/sifrit/sifritDirector.js';
import { SIFRIT_ID } from '../src/systems/sifrit/sifritLaw.js';
import { vanishAround, clearVanish } from '../src/combat/shortBlades/vanish.js';
import { resetBlows } from '../src/ai/foeBlows.js';
import { setEngineTarget } from '../src/systems/engineFall/engineBossHits.js';
import { huntableFoes } from '../src/combat/abilities/autoaim.js';
import { previewDamage } from '../src/combat/abilities/previewHits.js';
import { registerBossFight, bossFightOn } from '../src/combat/bossFight.js';

const TEXTS = { backstab: () => 'b', sneak: () => 's' };
/** One blow of 100 through the core's opening step, then a critical and an ability as the swing applies them. */
function blow({ unaware = false, back = false, crit = 1, ability = null, after = 1 } = {}) {
  const o = newOpening(unaware);
  if (after > 1) o.after = after;
  const said = [];
  let d = openingBlow(100, back ? 100 : 0, () => 0, (l) => said.push(l), o, TEXTS);
  if (crit > 1) d *= criticalOpening(crit, o);
  if (ability) d *= abilityOpening(ability, 0, o);
  return { x: d / 100 / (ability ?? 1), o, said };
}
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('a sneak attack doubles the final number, on a plain blow and on an ability alike', () => {
  assert.ok(near(blow({ unaware: true }).x, 2));
  for (const mult of [1.3, 1.8, 2.5, 9.4]) assert.ok(near(blow({ unaware: true, ability: mult }).x, 2), `ability x${mult} keeps the whole x2`);
});

test('the sneak attack stacks with a backstab and a critical instead of being replaced', () => {
  const back = blow({ back: true }).x, both = blow({ back: true, unaware: true });
  assert.ok(near(both.x, back * OPENING.STEALTH), `backstab x${back} on an unaware foe: x${both.x}`);
  assert.deepEqual(both.said, ['b', 's'], 'both are told');
  assert.equal(both.o.sneak && both.o.backstab, true);
  const crit = blow({ crit: 2, back: true }).x;
  assert.ok(near(blow({ crit: 2, back: true, unaware: true }).x, crit * 2));
  assert.ok(near(blow({ crit: 2, unaware: true }).x, 4), 'a critical (x2) on a sneak attack (x2) is x4');
  assert.equal(blow({ crit: 2 }).o.critical, true);
});

test('the combat log names the blow\'s sneak attack, backstab and critical on the hit line', () => {
  const foe = {};
  noteOpeningTags(foe, { sneak: true, backstab: true, critical: false });
  const tags = takeOpeningTags(foe);
  assert.deepEqual(tags, { sneak: true, backstab: true, critical: false });
  assert.equal(takeOpeningTags(foe), null, 'taken once');
  noteOpeningTags(foe, newOpening(false));
  assert.equal(takeOpeningTags(foe), null, 'a plain blow leaves no tag');
  assert.equal(openingWords({ sneak: true, critical: true }), 'sneak attack, critical');
  const lines = combatLines({ type: 'hit', dealt: 324, kind: 'melee', name: 'Knight', opening: tags });
  assert.deepEqual(lines, ['You hit Knight for 324 (sneak attack, backstab).']);
  assert.deepEqual(combatLines({ type: 'hit', dealt: 90, kind: 'melee', name: 'Knight' }), ['You hit Knight for 90.']);
});

test('an afterimage takes a boss\'s landed mechanic as it takes a marked foe blow', () => {
  let charges = 1;
  const deps = { foeBlow: () => false, evaded: () => false, afterimage: () => (charges > 0 ? (charges--, true) : false), mods: (_e, d) => d };
  const entity = { health: 100 };
  assert.equal(applyPlayerDamage(entity, 30, { kind: 'env', bossBlow: true }, /** @type {any} */ (deps)), null, 'the charge takes it');
  assert.equal(charges, 0);
  charges = 1;
  assert.ok(applyPlayerDamage(entity, 30, { kind: 'env' }, /** @type {any} */ (deps))?.dmg > 0, 'a hazard that is no boss blow goes through');
  assert.equal(charges, 1, 'and spends no charge');
});

/** A director in her court with the player at `feet` (changed through the returned setter). */
function court() {
  let t = 0, feet = [10, 0, 0];
  const boss = { mobileType: SIFRIT_ID, entity: { sifrit: true, health: 1000, maxHealth: 1000 }, ai: { feet: [0, 0, 0], target: {}, inSight: true } };
  const d = createSifritDirector({ foes: () => [boss], feet: () => feet, hurt: () => {}, say: () => {}, now: () => t, rng: () => 0.3125 });
  const seen = new Set();
  const look = () => { for (const z of d.timeline()) seen.add(`${z.id}@${z.land.toFixed(1)}:${z.at.map((v) => v.toFixed(1)).join(',')}/${(z.yaw ?? 0).toFixed(2)}`); };
  return { boss, d, seen, move: (f) => { feet = f; }, run: (s) => { for (; t < s; t += 0.05) { d.frame('court'); look(); } } };
}
// Every zone she has played so far, by name, landing, place and heading.
const aims = (c) => [...c.seen].sort();

test('Vanish: Sifrit aims her next mechanic where she lost the player, not where they stand', () => {
  resetBlows();
  const stay = court();
  stay.run(1); stay.run(60);
  const there = aims(stay);
  resetBlows();
  const moved = court();
  moved.run(1); moved.move([-10, 0, 4]); moved.run(60);
  assert.notDeepEqual(aims(moved), there, 'her aim follows a player she sees');
  resetBlows();
  const hid = court();
  hid.run(1);
  vanishAround([hid.boss], hid.boss.ai.feet, 5, 600);
  hid.run(1.1);   // she loses the player where Vanish left them; then they move
  hid.move([-10, 0, 4]); hid.run(60);
  try {
    assert.deepEqual(aims(hid), there, 'a player she has lost is aimed at where she lost them');
  } finally {
    clearVanish(hid.boss.ai);
    for (const c of [stay, moved, hid]) c.d.clear();
    resetBlows();
  }
});

test('the Orrery Heart has a back on every side only while it lies crashed, and the abilities may aim at it', () => {
  setEngineTarget(null);
  assert.equal(huntableFoes().some((f) => f.engineHeart), false);
  let open = true;
  setEngineTarget({ body: () => ({ feet: [0, 0, 6], height: 3.4, radius: 1.4 }), land: () => true, share: () => 1, collider: () => null, audio: () => null, hitEffects: () => null, open: () => open });
  const heartNow = () => huntableFoes().find((f) => f.engineHeart);
  assert.ok(heartNow(), 'Kidney Step and Phantom Grip can lock on to it');
  // A strike from its front (yaw 0 faces +z; the player stands at +z) and one from its -z side.
  const strike = { mult: 1, rearBonus: 0.55, beatShare: 1, feet: [0, 0, 9] };
  const behind = { ...strike, feet: [0, 0, 3] };
  const faced = { entity: { health: 10, maxHealth: 10 }, ai: { feet: [0, 0, 6], yaw: 0 } };
  assert.equal(previewDamage(strike, 100, faced), 100, 'a foe that faces you gives no bonus');
  assert.equal(heartNow().ai.allBack, true);
  assert.equal(previewDamage(strike, 100, heartNow()), 155, 'the crashed Heart gives it from every side');
  open = false;
  const ground = heartNow();
  assert.equal(ground.ai.allBack, false);
  assert.equal(previewDamage(strike, 100, ground), 100, 'out of the crash it gives none from the front');
  assert.equal(previewDamage(behind, 100, ground), 100, 'nor from the side its fixed yaw would call its back');
  setEngineTarget(null);
});

test('a boss fight the foe pools do not hold refuses rest', () => {
  let on = true;
  registerBossFight('test', () => on);
  assert.equal(bossFightOn(), true);
  on = false;
  assert.equal(bossFightOn(), false);
  registerBossFight('test', null);
  const { d } = court();
  d.frame('court');
  assert.equal(bossFightOn(), true, 'Sifrit\'s fight, once begun');
  d.clear();
  assert.equal(bossFightOn(), false);
  resetBlows();
});
