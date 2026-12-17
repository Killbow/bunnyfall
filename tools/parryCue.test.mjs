// F3: the parry window is told by shape, not by colour alone. Found in the validation lane's accessibility pass: the
// guard bars only changed colour (1.3 to 1.8 to 1 between the two, on the blue and yellow axis). Now both reticles
// turn the bars into brackets while the window is open.
import assert from 'node:assert/strict';
import test from 'node:test';
import { guardBarQuads } from '../src/ui/hudCrosshair.js';
import { ENHANCED_CSS } from '../src/ui/enhancedStyle.js';

const shape = (quads) => quads.map(([x, y, w, h]) => [x, y, w, h].map((v) => +v.toFixed(3)).join(',')).sort().join(' ');

test('the canvas reticle: no bars with the shield down', () => {
  assert.deepEqual(guardBarQuads(100, 100, 2, { up: false, parry: false }), []);
});

test('the canvas reticle: the parry window changes the shape, not only the colour', () => {
  const guard = guardBarQuads(100, 100, 2, { up: true, parry: false });
  const parry = guardBarQuads(100, 100, 2, { up: true, parry: true });
  assert.equal(guard.length, 2, 'two bars');
  assert.ok(parry.length > guard.length, 'caps added: brackets');
  assert.notEqual(shape(parry), shape(guard));
  const thick = (q) => Math.min(...q.map(([, , w, h]) => Math.min(w, h)));
  assert.ok(thick(parry) > thick(guard), 'the brackets are thicker than the bars');
});

test('the canvas reticle: the caps point inward and stay inside the bars\' reach', () => {
  for (const [x, , w] of guardBarQuads(100, 100, 2, { up: true, parry: true })) {
    assert.ok(x >= 100 - 7 * 2 - 2 && x + w <= 100 + 7 * 2 + 2, `quad x ${x}..${x + w}`);
  }
});

// The rules for a selector in the real stylesheet, joined.
const rules = (sel) => {
  const out = [];
  for (const m of ENHANCED_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)) if (m[1].split(',').map((s) => s.trim()).includes(sel)) out.push(m[2]);
  return out.join(';');
};
const props = (text) => new Set(text.split(';').map((d) => d.split(':')[0].trim()).filter(Boolean));
const COLOUR_ONLY = new Set(['background', 'background-color', 'color', 'box-shadow']);

test('the enhanced reticle: the parry rules change more than colour', () => {
  const box = props(rules('.hud-reticle.parry .hud-guardbars'));
  const bars = props(rules('.hud-reticle.parry .hud-guardbars::before'));
  const shapeProps = [...box, ...bars].filter((p) => !COLOUR_ONLY.has(p));
  assert.ok(shapeProps.length > 0, `parry sets only ${[...box, ...bars].join(', ')}`);
  assert.ok(bars.has('border') || bars.has('width'), 'the bars become brackets');
});
