// The rock paint GLSL chunk carries the law's numbers, and both terrain programs paint rock after the snow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rockPaintGlsl, ROCK_UNIT } from '../src/render/rockPaintGlsl.js';
import { ROCK_PAINT } from '../src/world/rockPaint.js';

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

test('the chunk carries the law', () => {
  const g = rockPaintGlsl();
  for (const v of [ROCK_PAINT.face.from, ROCK_PAINT.face.full, ROCK_PAINT.scree.from, ROCK_PAINT.strata.period, ROCK_PAINT.snowHold.from]) {
    assert.ok(g.includes(f(v)), `missing ${f(v)}`);
  }
  for (const name of ['uniform sampler2DArray uRockArr', 'uRockPick', 'uniform float uRockOn', 'vec3 rockPaint(', 'float snowSlopeHold(']) {
    assert.ok(g.includes(name), `missing ${name}`);
  }
});
test('the decode wraps every rock fetch', () => {
  assert.ok(rockPaintGlsl('elDecode').includes('elDecode(textureGrad(uRockArr'));
});
test('both terrain programs paint rock after the snow', () => {
  for (const file of ['src/render/renderer.js', 'src/render/enhancedLighting.js']) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const snow = src.indexOf('tex = snowGround(tex'), rock = src.indexOf('tex = rockPaint(tex');
    assert.ok(snow > 0 && rock > snow, `${file}: rockPaint after snowGround`);
  }
});
test('the rock unit is one no other pass claims', () => {
  assert.equal(ROCK_UNIT, 20);
});
