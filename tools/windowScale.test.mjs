// Interface size (src/ui/windowScale.js): Auto keeps 1080p and grows on larger screens; a choice is clamped; every
// window root is zoomed once and the HUD is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowScaleFor, nextWindowScale, windowScaleLabel, WINDOW_ROOTS, WINDOW_SCALE_CSS, WINDOW_SCALE_CHOICES } from '../src/ui/windowScale.js';
import { PREF_DEFAULTS } from '../src/ui/uiPrefs.js';

test('auto: 1080p and smaller stay at 100%, 1440p and 4K grow', () => {
  assert.equal(windowScaleFor(1920, 1080), 1);
  assert.equal(windowScaleFor(1366, 768), 1);
  assert.equal(windowScaleFor(2560, 1440), 1.3);
  assert.equal(windowScaleFor(3840, 2160), 2);
  assert.equal(windowScaleFor(3440, 1440), 1.3, 'an ultrawide grows by its height');
  assert.equal(windowScaleFor(0, 0), 1);
});

test('a chosen size is used as it is, inside the bounds', () => {
  assert.equal(windowScaleFor(1920, 1080, 1.25), 1.25);
  assert.equal(windowScaleFor(1920, 1080, 9), 2);
  assert.equal(windowScaleFor(1920, 1080, 0.1), 0.8);
});

test('the setting steps through the choices and stops at the ends', () => {
  assert.equal(nextWindowScale('auto', 1), 0.8);
  assert.equal(nextWindowScale(2, 1), 2);
  assert.equal(nextWindowScale('auto', -1), 'auto');
  assert.equal(nextWindowScale('junk', 1), 0.8);
  assert.match(windowScaleLabel('auto', 2560, 1440), /^Auto \(130%\)$/);
  assert.equal(windowScaleLabel(1.25, 1920, 1080), '125%');
});

test('auto is the default, and the sheet zooms window roots once and never the HUD or the page', () => {
  assert.equal(PREF_DEFAULTS.windowScale, 'auto');
  assert.ok(WINDOW_SCALE_CHOICES.includes('auto'));
  assert.ok(WINDOW_ROOTS.includes('.ui-layer') && WINDOW_ROOTS.includes('#enhanced-inventory'));
  assert.ok(!WINDOW_ROOTS.some((r) => /hud|html|body|canvas/i.test(r)), 'no HUD, page or canvas root');
  assert.ok(!WINDOW_ROOTS.includes('#enhanced-travelmap'), 'the held map maps clicks onto its own canvases and has its own size');
  assert.match(WINDOW_SCALE_CSS, /zoom: var\(--ui-window-scale, 1\)/);
  assert.match(WINDOW_SCALE_CSS, /zoom: 1;/, 'a root inside a root is not zoomed twice');
});
