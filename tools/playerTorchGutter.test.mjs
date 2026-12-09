// The guttering light's swell keeps the same pace at any frame rate (playerTorch.js GUTTER_STEP_FPS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickPlayerTorch, GUTTER_STEP_FPS } from '../src/player/playerTorch.js';

function phaseAfter(hz, seconds) {
  const e = { lightSource: { templateIndex: 253, group: 'UselessItems2', currentCondition: 2 }, items: [] };
  for (let k = 0; k < hz * seconds; k++) tickPlayerTorch(e, 1 / hz, { fromItems: true, rolls: () => 0.5 });
  return e._torch.guttering;
}

test('a guttering candle advances by the frame time, not by the frame count', () => {
  const at60 = phaseAfter(60, 4), at300 = phaseAfter(300, 4);
  // At 60 frames a second each step is DFU's own (mean 0.02 a frame).
  assert.ok(Math.abs(at60 - 4 * 60 * 0.02) < 1e-9);
  assert.ok(Math.abs(at300 - at60) < 1e-9, `${at300} vs ${at60}`);
  assert.equal(GUTTER_STEP_FPS, 60);
});

test('a candle in good condition does not gutter', () => {
  const e = { lightSource: { templateIndex: 253, group: 'UselessItems2', currentCondition: 10 }, items: [] };
  const r = tickPlayerTorch(e, 1 / 300, { fromItems: true, rolls: () => 0.5 });
  assert.equal(e._torch.guttering, 0);
  assert.ok(r.range > 0);
});
