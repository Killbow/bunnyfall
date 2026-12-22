// BUNNYFALL (2026-12-22, loot glow): the baked sheets (tools/lootGlowBake.mjs), which finds get one, and when they stop.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { readPng } from './pngIO.mjs';
import { LOOT_GLOW_SHEETS } from '../src/items/lootGlowSheets.js';
import { LOOT_GLOW, noteLootGlow, lootGlowSprites, _resetLootGlow, _lootGlowDrew } from '../src/items/lootGlow.js';
import { pickLootLines } from '../src/items/lootLines.js';
import { RARITIES } from '../src/items/lootRarity.js';

test('every sheet is on disk at the size its table says, one for each rarity from Rare up', () => {
  for (const [name, d] of Object.entries(LOOT_GLOW_SHEETS)) {
    const p = readPng(readFileSync(new URL(`../public/art/bunnyfall-loot-fx/${name}.png`, import.meta.url)));
    assert.equal(p.width, d.cell[0] * d.cols, name);
    assert.equal(p.height, d.cell[1] * Math.ceil(d.frames / d.cols), name);
    assert.ok(d.pivot[0] >= 0 && d.pivot[0] < d.cell[0] && d.pivot[1] >= 0 && d.pivot[1] < d.cell[1], `${name} pivot ${d.pivot}`);
    assert.ok(d.frames > 1 && d.fps > 0 && d.m > 0);
  }
  const wanted = Object.keys(RARITIES).filter((k) => RARITIES[k].rank >= RARITIES.rare.rank).sort();
  assert.deepEqual(Object.keys(LOOT_GLOW_SHEETS).sort(), wanted);
  assert.deepEqual(Object.keys(LOOT_GLOW.scale).sort(), wanted);
});

test('a picked line keeps its find\'s foot; a marked find and a find without a foot have none', () => {
  const eye = [0, 1.6, 0];
  const lines = pickLootLines([
    { root: [2, 1, 0], foot: [2, 0, 0], items: [{ rarity: 'legendary' }] },
    { root: [3, 1, 0], items: [{ rarity: 'rare' }] },
    { root: [4, 1, 0], foot: [4, 0, 0], items: [{ rarity: 'rare' }], mark: { colour: [1, 0, 0], h: 9 } },
  ], eye);
  assert.equal(lines.length, 3);
  assert.deepEqual(lines[0].foot, [2, 0, 0]);
  assert.equal(lines[1].foot, null);
  assert.equal('foot' in lines[2], false);
});

test('only picks with a foot and a baked rarity glow, and they lapse once the lines stop', () => {
  _resetLootGlow();
  noteLootGlow([{ foot: [1, 0, 1], tier: 'gilded' }, { foot: null, tier: 'rare' }, { foot: [2, 0, 2], tier: 'common' }]);
  const now = performance.now();
  const s = lootGlowSprites(now);
  assert.equal(s.length, 1);
  assert.match(s[0].url, /bunnyfall-loot-fx\/gilded\.png$/);
  assert.ok(s[0].frame >= 0 && s[0].frame < LOOT_GLOW_SHEETS.gilded.frames);
  // many draws in a moment (the pass runs more than once a frame) keep it
  for (let i = 0; i <= LOOT_GLOW.staleDraws + 3; i++) _lootGlowDrew();
  assert.equal(lootGlowSprites(now + 10).length, 1);
  // a long gap with few draws (a slow frame) keeps it
  _resetLootGlow();
  noteLootGlow([{ foot: [1, 0, 1], tier: 'rare' }]);
  _lootGlowDrew();
  assert.equal(lootGlowSprites(performance.now() + 5000).length, 1);
  // both: the lines stopped
  for (let i = 0; i <= LOOT_GLOW.staleDraws; i++) _lootGlowDrew();
  assert.equal(lootGlowSprites(performance.now() + LOOT_GLOW.staleMs + 50).length, 0);
  _resetLootGlow();
});
