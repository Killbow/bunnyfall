// BUNNYFALL (2026-12-04, mech companion review): every code-built mine model shares MINE_ART_ARCHIVE, and a renderer
// keeps the first picture uploaded under a record, so no two of them may use the same record number.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MINE_DRILL_RECORDS, MINE_LAMP_MARK_RECORD, MINE_WALL_MARK_RECORD } from '../src/world/mine/mineDrillModel.js';
import { MINE_ROCK_CRACK_RECORDS } from '../src/world/mine/mineRockModel.js';
import { MINE_ROPE_RECORD } from '../src/world/mine/mineRopeModel.js';
import { MINE_WAY_OUT_RECORD } from '../src/world/mine/mineWayOut.js';
import { WIDOW_RECORDS } from '../src/world/mine/widowModel.js';
import { MECH_RECORDS } from '../src/world/mine/mechModel.js';
import { MINE_VENT_RECORD } from '../src/systems/mine/mineTraitStand.js';
import { mineTextures } from '../src/world/mine/mineSurfaces.js';
import { MINE_TRACK_RECORDS } from '../src/world/mine/mineTrack.js';
import { CLIMATES } from '../src/formats/mapsTables.js';

// tinted ores take records from 1000 (MINE_ORE_TINT_FROM, mineArt.js)
const MINE_ORE_TINT_FROM = 1000;

test('the mine archive\'s records never collide', () => {
  const surf = (/** @type {number} */ c) => { const t = mineTextures(c); return [t.wall, t.floor, t.ceiling]; };
  const sets = {
    drill: Object.values(MINE_DRILL_RECORDS), marks: [MINE_LAMP_MARK_RECORD, MINE_WALL_MARK_RECORD], rock: [...MINE_ROCK_CRACK_RECORDS],
    rope: [MINE_ROPE_RECORD], wayOut: [MINE_WAY_OUT_RECORD], widow: [WIDOW_RECORDS.body, WIDOW_RECORDS.legs, WIDOW_RECORDS.mark, ...WIDOW_RECORDS.parts],
    mech: Object.values(MECH_RECORDS), vent: [MINE_VENT_RECORD], track: [...MINE_TRACK_RECORDS], lowland: surf(CLIMATES.Woodlands), mountain: surf(CLIMATES.Mountain), frozen: (() => { const t = mineTextures(0, true); return [t.wall, t.floor, t.ceiling]; })(),
  };
  const seen = new Map();
  for (const [name, recs] of Object.entries(sets)) for (const r of recs) {
    assert.ok(r < MINE_ORE_TINT_FROM, `${name} ${r} reaches the tinted ores`);
    assert.ok(!seen.has(r), `${name} and ${seen.get(r)} both use ${r}`);
    seen.set(r, name);
  }
});
