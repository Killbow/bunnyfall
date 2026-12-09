// The Shield bar (src/ui/hudShield.js): stacking, the "+N" tier, soak-adjusted points, and how a stack ended.
// The bar's frames are checked too: fill, held strip, chunks, shatter on a break, and fade on a lapse or Dispel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shieldTiers, shieldView, shieldEnding, shieldText, shieldTime, shieldSecondsLeft, createShieldBar, SHIELD_LAPSE_MS } from '../src/ui/hudShield.js';
import { damageSpellShieldPool, damageAbilityShieldPool, registerShieldSoakMod, shieldAbsorbsLeft } from '../src/characters/playerEntity.js';
import { shieldGateTakes } from '../src/combat/shieldGate.js';
import { VITALS_CSS } from '../src/ui/enhancedPlusStyle.js';
import { readFileSync } from 'node:fs';

const spell = (left, start = left, rounds = 10, extra = {}) => ({ kind: 'shield', shieldRemaining: left, startingShield: start, roundsRemaining: rounds, ...extra });
const ability = (left, start = left, rounds = 10) => spell(left, start, rounds, { abilityPool: start });

test('tiers: spell shields stack, ability shields are counted separately, ended and spent ones count for nothing', () => {
  const e = { activeEffects: [spell(40, 100, 5), ability(30), spell(60, 60, 2), spell(0, 50), spell(20, 20, 3, { ended: true }), { kind: 'regenerate' }] };
  const t = shieldTiers(e);
  assert.equal(t.spell.entries.length, 2);
  assert.deepEqual([t.spell.remaining, t.spell.starting, t.spell.rounds], [100, 160, 3]);
  assert.deepEqual([t.ability.remaining, t.ability.rounds], [30, 11]);
  const v = shieldView(e);
  assert.deepEqual([v.tier, v.remaining, v.extra], ['spell', 100, 30], 'the spell stack, and the ability shield behind it as +N');
  assert.equal(shieldView({ activeEffects: [ability(30, 50)] }).tier, 'ability', 'an ability shield alone is shown');
  assert.equal(shieldView({ activeEffects: [] }), null);
  assert.equal(shieldView({}), null);
  const pinned = shieldTiers({ activeEffects: [spell(10, 10, 5, { heldItem: {} }), spell(10, 10, 0, { permanent: true })] });
  assert.equal(pinned.spell.rounds, null, 'an item\'s pinned shield and a permanent one have no end to show');
});

test('Option B: one blow through two stacked spell shields reads as one stack draining, and the ability shield waits', () => {
  const e = { activeEffects: [spell(50, 50), spell(80, 80), ability(40, 40)] };
  const before = shieldView(e);
  assert.deepEqual([before.remaining, before.starting, before.extra], [130, 130, 40]);
  const left = damageSpellShieldPool(e, 70);
  assert.equal(left, 0, 'the second spell shield took the first one\'s overflow');
  const after = shieldView(e);
  assert.deepEqual([after.tier, after.remaining, after.extra], ['spell', 60, 40]);
  shieldGateTakes(e, 1);
  assert.equal(damageSpellShieldPool(e, 100), 40, 'the stack broke while the gate rested; 40 went on');
  assert.equal(shieldView(e).tier, 'ability', 'the ability shield is shown once no spell shield is active');
  assert.equal(damageAbilityShieldPool(e, 100), 60);
  assert.equal(shieldView(e), null);
});

test('soak: a Shieldweaver-style mod shows the damage the shield will still take, as the tooltip does', () => {
  const undo = registerShieldSoakMod('test-soak', (_entity, a) => (a.abilityPool == null ? 2 : 1));
  try {
    const e = { activeEffects: [spell(30, 50), ability(10)] };
    assert.equal(shieldAbsorbsLeft(e, e.activeEffects[0]), 60);
    const v = shieldView(e);
    assert.deepEqual([v.remaining, v.starting, v.extra], [60, 100, 10]);
    assert.equal(damageSpellShieldPool(e, 60), 0, 'and it does take 60');
  } finally { if (typeof undo === 'function') undo(); else registerShieldSoakMod('test-soak', null); }
});

test('how a stack ended: a broken pool is a break, one ended with rounds left a Dispel, else a lapse', () => {
  const broke = spell(0, 50, 4), dispelled = spell(20, 50, 4, { ended: true }), ran = spell(5, 50, 0, { ended: true });
  assert.equal(shieldEnding([broke, dispelled], []), 'break', 'the strongest ending wins');
  assert.equal(shieldEnding([dispelled], [dispelled]), 'dispel');
  assert.equal(shieldEnding([spell(20, 50, 4)], []), 'dispel', 'gone from the list with rounds left');
  assert.equal(shieldEnding([ran], [ran]), 'lapse');
  assert.equal(shieldEnding([], []), 'lapse');
});

test('text and time: points with the other tier, seconds from the round rate', () => {
  assert.equal(shieldText(41.2), '42');
  assert.equal(shieldText(41.2, 29.5), '42 +30');
  assert.equal(shieldText(-3), '0');
  assert.equal(shieldTime(11.2), '12s');
  assert.equal(shieldTime(0.2), '1s');
  assert.equal(shieldTime(150), '3m');
  assert.equal(shieldTime(null), '');
  assert.equal(shieldSecondsLeft(10, 2, 1000), 4);
  assert.equal(shieldSecondsLeft(10, null), null);
  assert.equal(shieldSecondsLeft(null, 2), null);
});

function fakeDoc() {
  const el = (tag) => {
    const n = { tagName: tag, className: '', textContent: '', children: [], style: {}, removed: false,
      setAttribute() {}, append: (...k) => { n.children.push(...k); }, addEventListener() {}, remove() { n.removed = true; } };
    return n;
  };
  return { createElement: el, defaultView: { matchMedia: () => ({ matches: false }) } };
}
const shards = (track) => track.children.filter((c) => c.className === 'hud-shatter' && !c.removed);

test('the bar: shows the stack, holds the loss strip, drops a chunk, shatters on a break and fades on a lapse', () => {
  const doc = fakeDoc();
  const track = doc.createElement('div');
  const bar = createShieldBar(doc, track, 'Shield');
  const root = track.children[0];
  const [ghost, fill, c1, c2, word, time, num] = root.children;
  assert.equal(word.textContent, 'Shield');
  const e = { activeEffects: [spell(50, 50, 4), spell(50, 50, 9), ability(20)] };
  bar.draw(shieldView(e), e.activeEffects, 0, 0.016, 1, 0);
  assert.equal(root.className, 'hud-shield on');
  assert.equal(bar.on(), true);
  assert.equal(fill.style.width, '100.0%');
  assert.equal(num.textContent, '100 +20');
  assert.equal(time.textContent, '5s', 'the soonest spell shield to lapse, at one round a second');
  damageSpellShieldPool(e, 70);
  bar.draw(shieldView(e), e.activeEffects, 16, 0.016, 1, 0);
  assert.equal(fill.style.width, '30.0%', 'measured against the most the stack held, not what is left of it');
  assert.equal(ghost.style.width, '100.0%', 'the loss strip holds where the bar was');
  assert.ok([c1, c2].some((c) => / f[ab]$/.test(c.className)), 'a chunk falls');
  assert.equal(shards(track).length, 0, 'one pool breaking inside the stack is no shatter');
  damageSpellShieldPool(e, 30);
  bar.draw(shieldView(e), e.activeEffects, 32, 0.016, 1, 0);
  assert.equal(shards(track).length, 1, 'the spell stack broke while the ability shield is active: shards, then the ability bar');
  assert.equal(num.textContent, '20');
  damageAbilityShieldPool(e, 20);
  bar.draw(shieldView(e), e.activeEffects, 48, 0.016, 1, 0);
  assert.equal(shards(track).length, 2, 'the last shield broke: shards');
  assert.equal(root.className, 'hud-shield', 'and the health bar shows at once');

  const lapsing = spell(10, 10, 0);
  const f = { activeEffects: [lapsing] };
  bar.draw(shieldView(f), f.activeEffects, 100, 0.016, 1, 0);
  lapsing.ended = true;
  bar.draw(shieldView(f), f.activeEffects, 116, 0.016, 1, 0);
  assert.equal(root.className, 'hud-shield on lapse', 'a lapse fades');
  assert.equal(shards(track).length, 2, 'without shards');
  bar.draw(null, [], 116 + SHIELD_LAPSE_MS, 0.016);
  assert.equal(root.className, 'hud-shield', 'and is gone once the fade has run');
  assert.equal(bar.on(), false);
});

test('the bar: a Dispel fades, and reduced motion breaks without shards', () => {
  const doc = fakeDoc();
  doc.defaultView.matchMedia = () => ({ matches: true });
  const track = doc.createElement('div');
  const bar = createShieldBar(doc, track, 'Shield');
  const root = track.children[0];
  const a = spell(40, 40, 6);
  bar.draw(shieldView({ activeEffects: [a] }), [a], 0, 0.016);
  a.ended = true;
  bar.draw(null, [a], 16, 0.016);
  assert.equal(root.className, 'hud-shield on lapse', 'a Dispel (ended with rounds left) fades as a lapse does');
  const b = spell(40, 40, 6);
  bar.draw(shieldView({ activeEffects: [b] }), [b], 1000, 0.016);
  damageSpellShieldPool({ activeEffects: [b] }, 40);
  bar.draw(null, [b], 1016, 0.016);
  assert.equal(root.className, 'hud-shield');
  assert.equal(shards(track).length, 0, 'reduced motion: the reveal alone');
});

test('the Shield vial turns the magicka vial\'s blue violet and leaves the cork as it is', async () => {
  const { violetPixels } = await import('../src/ui/grimoireArt.js');
  const cork = [168, 140, 101, 255], blue = [66, 112, 196, 255], dark = [30, 52, 92, 255], grey = [120, 120, 120, 255], clear = [10, 200, 10, 0];
  const p = violetPixels(new Uint8ClampedArray([...cork, ...blue, ...dark, ...grey, ...clear]));
  assert.deepEqual([...p.slice(0, 4)], cork);
  assert.deepEqual([...p.slice(12, 20)], [...grey, ...clear]);
  for (const at of [4, 8]) {
    const [r, g, b] = p.slice(at, at + 3);
    assert.ok(b > g && r > g && r < b, `${r},${g},${b} is not violet`);
  }
});

test('bar.on stays true during 320ms lapse fade, hide clears st.prev and shatter nodes, and st.cap decays when a large shield lapses', () => {
  const doc = fakeDoc();
  const track = doc.createElement('div');
  const bar = createShieldBar(doc, track, 'Shield');
  const root = track.children[0];
  const [, fill, c1, c2] = root.children;

  // 1. bar.on() stays true during 320ms .lapse fade, then turns false.
  const s1 = spell(50, 50, 0);
  bar.draw(shieldView({ activeEffects: [s1] }), [s1], 0, 0.016, 1, 0);
  s1.ended = true;
  bar.draw(null, [s1], 10, 0.016, 1, 0);
  assert.equal(root.className, 'hud-shield on lapse');
  assert.equal(bar.on(), true);
  bar.draw(null, [], 10 + SHIELD_LAPSE_MS - 1, 0.016);
  assert.equal(bar.on(), true);
  bar.draw(null, [], 10 + SHIELD_LAPSE_MS, 0.016);
  assert.equal(bar.on(), false);

  // 2. hide() clears st.prev and .hud-shatter nodes; stow(true) stows shield chunks.
  const s2 = spell(100, 100, 5);
  const e2 = { activeEffects: [s2] };
  bar.draw(shieldView(e2), e2.activeEffects, 1000, 0.016, 1, 0);
  damageSpellShieldPool(e2, 50);
  bar.draw(shieldView(e2), e2.activeEffects, 1016, 0.016, 1, 0);
  assert.ok([c1, c2].some((c) => / f[ab]$/.test(c.className)), 'a chunk dropped');
  damageSpellShieldPool(e2, 50);
  bar.draw(null, e2.activeEffects, 1032, 0.016, 1, 0);
  assert.equal(shards(track).length, 1);
  bar.draw(shieldView({ activeEffects: [spell(100, 100, 5)] }), [], 1048, 0.016, 1, 0);
  bar.hide();
  assert.equal(shards(track).length, 0, 'hide() removes .hud-shatter DOM nodes');
  assert.equal(bar.on(), false);
  // After hide(), drawing null with the old list does not re-trigger lapse/shatter from stale st.prev.
  bar.draw(null, [s2], 1064, 0.016, 1, 0);
  assert.equal(bar.on(), false);
  assert.equal(shards(track).length, 0);

  // stow(true) stows active chunks and shatter nodes, and enhancedHud stowAllChunks calls shield.stow(true).
  const s3 = spell(100, 100, 5);
  const e3 = { activeEffects: [s3] };
  bar.draw(shieldView(e3), e3.activeEffects, 2000, 0.016, 1, 0);
  damageSpellShieldPool(e3, 40);
  bar.draw(shieldView(e3), e3.activeEffects, 2016, 0.016, 1, 0);
  assert.ok([c1, c2].some((c) => c.className !== 'hud-schunk'));
  bar.stow(true);
  assert.ok([c1, c2].every((c) => c.className === 'hud-schunk'));
  const hudSrc = readFileSync(new URL('../src/ui/enhancedHud.js', import.meta.url), 'utf8');
  assert.match(hudSrc, /p\.health\?\.shield\?\.stow\?\.\(true\)/);

  // 3. st.cap decays cleanly when a large shield lapses/is dispelled while a smaller shield stays active.
  const big = spell(3000, 3000, 1);
  const small = spell(100, 100, 10);
  const stack = { activeEffects: [big, small] };
  bar.draw(shieldView(stack), stack.activeEffects, 3000, 0.016, 1, 0);
  assert.equal(fill.style.width, '100.0%');
  big.roundsRemaining = 0;
  big.ended = true;
  bar.draw(shieldView(stack), stack.activeEffects, 3016, 0.016, 1, 0);
  assert.equal(fill.style.width, '100.0%', 'remaining 100/100 shield fills 100%, not 3.2%');
});

test('CSS rules: .hud-stime has no extra right padding, mobile .hud-snum zeroes padding, and Grimoire hides .hud-sghost', () => {
  assert.doesNotMatch(VITALS_CSS, /\.hud-shield\s*>\s*\.hud-stime[^{]*\{[^}]*padding-right:\s*10px/);
  assert.match(VITALS_CSS, /\.hud-num,\s*\.hud-shield\s*>\s*\.hud-snum\s*\{\s*padding-right:\s*10px;\s*\}/);
  assert.match(VITALS_CSS, /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*?\.hud-num,\s*\.hud-shield\s*>\s*\.hud-snum\s*\{\s*padding-right:\s*0;\s*\}/);
  const grimoireSrc = readFileSync(new URL('../src/ui/grimoireDress.js', import.meta.url), 'utf8');
  assert.match(grimoireSrc, /\.hud-shield\s*>\s*\.hud-schunk,\s*\$\{G\}\s*\.hud-shield\s*>\s*\.hud-sghost\s*\{\s*display:\s*none\s*!important;\s*\}/);
});
