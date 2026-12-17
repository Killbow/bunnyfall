// READ-05: status tiles say time in seconds, not rounds; a debuff is decided by what the effect does as well as who
// cast it; a debuff carries a shape (a corner notch), not colour alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statusTiles, bundleHarmful } from '../src/ui/hudStatus.js';
import { statusTip } from '../src/ui/statusTips.js';
import { roundsShort, ROUND_SECONDS, CLASSIC_MINUTES_PER_SECOND } from '../src/world/clockRate.js';
import { ONLINE_MINUTES_PER_MS } from '../src/net/wire.js';
import { ROUND_SECONDS as BUFF_ROUND } from '../src/combat/abilities/buffDuration.js';
import { ROUND_SECONDS as SIGIL_ROUND } from '../src/items/sigilSets.js';

test('a round is five real seconds on both clocks, defined once', () => {
  assert.equal(ROUND_SECONDS, 5);
  assert.equal(CLASSIC_MINUTES_PER_SECOND / 1000, ONLINE_MINUTES_PER_MS);
  assert.equal(BUFF_ROUND, ROUND_SECONDS);
  assert.equal(SIGIL_ROUND, ROUND_SECONDS);
  assert.deepEqual([0, 1, 4, 11, 12, 30, 720].map(roundsShort), ['0s', '5s', '20s', '55s', '1m', '3m', '1h']);
});

test('a spell tile shows seconds left, and its tip says so', () => {
  const [tile] = statusTiles({ spells: [{ name: 'Shield', rounds: 4, self: true, icon: 1, bundleId: 7 }] });
  assert.equal(tile.foot, '20s');
  assert.equal(tile.kind, 'buff');
  assert.match(statusTip(tile, null, {}).foot, /20s/);
  const [held] = statusTiles({ spells: [{ name: 'Ring', rounds: 4, self: true, item: true }] });
  assert.equal(held.foot, null, 'a worn item lasts while worn');
});

test('a harmful effect is a debuff whoever cast it', () => {
  const drain = { entries: [{ kind: 'drainAttribute' }] }, ward = { entries: [{ kind: 'shield' }] };
  assert.equal(bundleHarmful(drain), true);
  assert.equal(bundleHarmful(ward), false);
  const [self] = statusTiles({ spells: [{ name: 'Drain', rounds: 3, self: true, harmful: true }] });
  assert.equal(self.kind, 'debuff', 'self-cast, but harmful');
  const [foe] = statusTiles({ spells: [{ name: 'Curse', rounds: 3 }] });
  assert.equal(foe.kind, 'debuff', 'cast by another, as before');
  const [ally] = statusTiles({ spells: [{ name: 'Blessing', rounds: 3, ally: true }] });
  assert.equal(ally.kind, 'buff');
});

test('a debuff tile has a shape cue in the HUD sheet', () => {
  const css = readFileSync(new URL('../src/ui/enhancedStyle.js', import.meta.url), 'utf8');
  assert.match(css, /\.hst-cell\.debuff \.hst-tile::before \{[^}]*border-width/);
  const hud = readFileSync(new URL('../src/ui/enhancedHud.js', import.meta.url), 'utf8');
  assert.match(hud, /harmful: bundleHarmful\(b\)/);
});

test('status tips reach the pad\'s cursor and a touch screen, never under a window (R4)', async () => {
  const { statusTipsReach } = await import('../src/ui/statusTips.js');
  assert.equal(statusTipsReach({ cursor: true, overlay: false, touch: false }), true, 'a freed mouse or the pad\'s freed cursor');
  assert.equal(statusTipsReach({ cursor: false, overlay: false, touch: true }), true, 'a touch screen');
  assert.equal(statusTipsReach({ cursor: false, overlay: false, touch: false }), false, 'the mouse held by the camera');
  assert.equal(statusTipsReach({ cursor: true, overlay: true, touch: true }), false, 'a window stands over the game');
  const hud = readFileSync(new URL('../src/ui/enhancedHud.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/ui/enhancedStyle.js', import.meta.url), 'utf8');
  assert.match(hud, /bindTapTips\(stat, pick, 'stat:'\)/, 'a tap on a status tile shows its tip');
  assert.match(hud, /statusTipsReach\(\{ cursor: cursorActive\(\), overlay: overlayOpen\(\), touch: FOE_TOUCH \}\)/);
  assert.doesNotMatch(hud, /classList\.contains\('ending'\)\) return null;\n    const cell = target\?\.closest\?\.\('\.hst-cell'\)/, 'the tips are not held to the mouse alone');
  assert.match(css, /\.hud-stat\.tips \.hst-cell \{ pointer-events: auto; \}/, 'the pad\'s cursor and a finger can reach the tiles');
});

test('a tap shows a tile\'s tip for a few seconds and holds back the mouse-out that follows it', async () => {
  const { bindTapTips, TAP_TIP_MS } = await import('../src/ui/hudTip.js');
  const ls = {};
  const host = { addEventListener: (k, fn) => { ls[k] = fn; }, removeEventListener: (k) => { delete ls[k]; } };
  let clock = 0, shown = null, timer = null;
  const off = bindTapTips(host, (t) => (t === 'tile' ? { node: 'n', tip: 'tip', key: 'stat:x' } : null), 'stat:', {
    now: () => clock, later: (fn) => { timer = fn; return 1; }, cancel: () => {},
    show: (_n, _t, key) => { shown = key; }, hide: () => { shown = null; }, showing: () => shown,
  });
  ls.pointerdown({ pointerType: 'mouse', target: 'tile' });
  assert.equal(shown, null, 'a mouse press is the hover\'s business');
  ls.pointerdown({ pointerType: 'touch', target: 'tile' });
  assert.equal(shown, 'stat:x');
  let stopped = false;
  ls.mouseout({ stopImmediatePropagation: () => { stopped = true; } });
  assert.equal(stopped, true, 'the browser\'s mouse-out after a touch does not close it');
  clock += TAP_TIP_MS + 1;
  stopped = false;
  ls.mouseout({ stopImmediatePropagation: () => { stopped = true; } });
  assert.equal(stopped, false);
  timer();
  assert.equal(shown, null, 'gone after a few seconds');
  off();
  assert.deepEqual(Object.keys(ls), []);
});
