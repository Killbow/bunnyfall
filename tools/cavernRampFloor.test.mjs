// BUNNYFALL (2026-12-03, cavern shapes; review I1): a walk route's floor has no step. Every ramp of every hall and every
// tunnel is walked in eighths of a leg (about a quarter metre); the floor under each spot (cavernFloorAt, from 1.2 m over
// the plan's floor) must be there and must not jump more than MAX_STEP_M from the last - a foe's or a player's climb
// (a sinkhole's helix used to drop a metre where one turn's piece of the field met the next).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { cavernField, cavernFloorAt } from '../src/world/mine/cavernField.js';

const MAX_STEP_M = 0.35;
// the review's own (17, 7963322, 617757, 13), then a spread
const IDS = [17, 7963322, 617757, 13, ...Array.from({ length: 12 }, (_, i) => (i * 104729 + 7) % 1000000)];

/** The worst step and every missing floor along `pts`. */
function walk(/** @type {any} */ F, /** @type {number[][]} */ pts) {
  let prev = null, worst = { step: 0, at: '' };
  const missing = [];
  for (let i = 0; i + 1 < pts.length; i++) for (let e = 0; e < 8; e++) {
    const t = e / 8, p = pts[i].map((v, k) => v + (pts[i + 1][k] - v) * t);
    const f = cavernFloorAt(F, p[0], p[1] + 1.2, p[2]);
    if (f === null) { missing.push(`${i}+${t}`); prev = null; continue; }
    if (prev !== null && Math.abs(f - prev) > worst.step) worst = { step: Math.abs(f - prev), at: `${i}+${t} (${p.map((v) => v.toFixed(1))})` };
    prev = f;
  }
  return { worst, missing };
}

test('every ramp and every tunnel can be walked without a step', () => {
  const bad = [];
  for (const id of IDS) {
    const L = cavernLayout(id, 1000), F = cavernField(L);
    const runs = [
      ...L.sections.flatMap((s) => s.chambers).flatMap((c) => (c.ramps ?? []).map((r, k) => ({ name: `${c.id} (${c.shape}) ramp ${k}`, pts: r }))),
      ...L.tunnels.map((t) => ({ name: `tunnel ${t.from}->${t.to}`, pts: t.pts })),
    ];
    for (const run of runs) {
      const { worst, missing } = walk(F, run.pts);
      if (worst.step > MAX_STEP_M) bad.push(`${id} ${run.name}: a ${worst.step.toFixed(2)} m step at ${worst.at}`);
      if (missing.length) bad.push(`${id} ${run.name}: no floor at ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ` and ${missing.length - 4} more` : ''}`);
    }
  }
  assert.deepEqual(bad, []);
});
