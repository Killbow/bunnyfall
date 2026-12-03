import test from 'node:test';
import assert from 'node:assert/strict';
import { horizonFog, TV_HAZE_END, TV_EXP_KEEP } from '../src/travel/travelHorizon.js';
import { FOG_SETTINGS } from '../src/world/weather.js';

const up = { blend: 1 };

test('on the ground the weather fog is left alone', () => {
  assert.equal(horizonFog(FOG_SETTINGS.rainy, null), FOG_SETTINGS.rainy);
  assert.equal(horizonFog(FOG_SETTINGS.sunny, { blend: 0 }), FOG_SETTINGS.sunny);
});

test('up in the travel view clear haze reaches the rim and weather fog thins', () => {
  assert.equal(horizonFog(FOG_SETTINGS.sunny, up).end, TV_HAZE_END);
  const rain = horizonFog(FOG_SETTINGS.rainy, up);
  assert.ok(Math.abs(rain.density - FOG_SETTINGS.rainy.density * TV_EXP_KEEP) < 1e-12);
  assert.equal(FOG_SETTINGS.rainy.density, 0.003, 'the table itself is untouched');
  // the view's ground about 330 m from the traveller: rain hazes it, no longer greys it out
  assert.ok(1 - Math.exp(-rain.density * 330) < 0.25);
  assert.ok(1 - Math.exp(-horizonFog(FOG_SETTINGS.heavy, up).density * 330) > 0.9, 'heavy fog still hides the ground');
  const half = horizonFog(FOG_SETTINGS.snowy, { blend: 0.5 }).density;
  assert.ok(half < FOG_SETTINGS.snowy.density && half > FOG_SETTINGS.snowy.density * TV_EXP_KEEP, 'it eases with the rise');
});
