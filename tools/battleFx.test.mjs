// BUNNYFALL (2026-12-21, battle FX): the baked sheets (tools/battleFxBake.mjs) and what plays them (src/combat/battleFx.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { readPng } from './pngIO.mjs';
import { BATTLE_FX_SHEETS } from '../src/combat/battleFxSheets.js';
import { BATTLE_FX, spellBurstFx } from '../src/combat/battleFx.js';
import { FX_LOOK } from '../src/render/spellImpactFx.js';

test('every sheet is on disk at the size its table says', () => {
  for (const [name, d] of Object.entries(BATTLE_FX_SHEETS)) {
    const p = readPng(readFileSync(new URL(`../public/art/bunnyfall-battle-fx/${name}.png`, import.meta.url)));
    assert.equal(p.width, d.cell[0] * d.cols, name);
    assert.equal(p.height, d.cell[1] * Math.ceil(d.frames / d.cols), name);
    assert.ok(d.pivot[0] >= 0 && d.pivot[0] < d.cell[0] && d.pivot[1] >= 0 && d.pivot[1] < d.cell[1], `${name} pivot ${d.pivot}`);
    assert.ok(d.frames > 1 && d.fps > 0 && d.m > 0);
  }
});

test('each spell element plays a sheet that exists, recoloured unless it keeps its own colours', () => {
  const kinds = ['fire', 'frost', 'poison', 'shock', 'magic'];
  for (let el = 0; el < 5; el++) {
    const fx = spellBurstFx(el);
    assert.ok(BATTLE_FX_SHEETS[fx.sheet], fx.sheet);
    assert.deepEqual(fx.tint, FX_LOOK[kinds[el]].main);
  }
  assert.equal(BATTLE_FX_SHEETS[spellBurstFx(0).sheet].keep, true);
  assert.deepEqual(spellBurstFx(99), spellBurstFx(4));
  assert.ok(BATTLE_FX_SHEETS[BATTLE_FX.heavy]);
});
