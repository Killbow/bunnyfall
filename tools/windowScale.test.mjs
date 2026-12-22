// Interface size (src/ui/windowScale.js): Auto keeps 1080p and grows on larger screens; a choice is clamped; every
// window root is zoomed once and the HUD is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowScaleFor, nextWindowScale, zoomOf, pointInside, windowScaleLabel, WINDOW_ROOTS, WINDOW_SCALE_CSS, WINDOW_SCALE_CHOICES } from '../src/ui/windowScale.js';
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

test('measurements inside a zoomed window are turned back into its own pixels', () => {
  // A 300x200 canvas inside a window zoomed to 130%: the page sees it 390x260, 130 px from the left.
  const canvas = { offsetWidth: 300, offsetHeight: 200, getBoundingClientRect: () => ({ left: 130, top: 65, width: 390, height: 260 }) };
  assert.equal(zoomOf(canvas), 1.3);
  const p = pointInside(canvas, { clientX: 130 + 260, clientY: 65 + 130 });
  assert.ok(Math.abs(p.x - 200) < 1e-9 && Math.abs(p.y - 100) < 1e-9);
  const flat = { offsetWidth: 300, offsetHeight: 200, getBoundingClientRect: () => ({ left: 10, top: 20, width: 300, height: 200 }) };
  assert.deepEqual(pointInside(flat, { clientX: 60, clientY: 70 }), { x: 50, y: 50 });
  assert.equal(zoomOf({ offsetWidth: 0, getBoundingClientRect: () => ({ width: 0 }) }), 1);
});

test('the pause window marks line up beside the profile under any Interface size', async () => {
  const { placeBeside } = await import('../src/ui/enhancedTimers.js');
  const k = 1.3;
  const host = { offsetWidth: 1000, getBoundingClientRect: () => ({ left: 0, top: 0, right: 1000 * k, width: 1000 * k, height: 600 * k }) };
  // The profile stands 10 px from the top and 12 from the right, 48 px tall, in the window's own pixels.
  const profile = { getBoundingClientRect: () => ({ left: (1000 - 12 - 150) * k, top: 10 * k, width: 150 * k, height: 48 * k }) };
  const mark = { offsetHeight: 44, style: {} };
  placeBeside(mark, profile, host, 10);
  assert.equal(mark.style.top, '12px');   // centred on the profile: 10 + (48 - 44) / 2
  assert.equal(mark.style.right, '172px');   // 12 + 150 + 10
});
