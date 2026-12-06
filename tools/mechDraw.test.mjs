// BUNNYFALL (2026-12-04, mech companion): the mech is drawn where its body stands (src/party/mechDraw.js), and its
// Archer sprite is not (combat/combatVisuals.js foeDraw).
import assert from 'node:assert/strict';
import test from 'node:test';
import { drawMechs, setMechFoes, mechMatrix } from '../src/party/mechDraw.js';
import { foeDraw } from '../src/combat/combatVisuals.js';
import { MECH_RECORDS } from '../src/world/mine/mechModel.js';
import { transformPoint } from '../src/world/mat4.js';

function fakeRenderer() {
  const r = { uploads: 0, glows: 0, meshes: 0, draws: 0,
    uploadTexture() { r.uploads++; }, uploadEmissionTexture() { r.glows++; },
    createMesh(/** @type {any} */ m) { r.meshes++; return { m }; }, drawMesh() { r.draws++; } };
  return r;
}
const foe = (/** @type {number} */ mech, dead = false) => ({ mech, dead, entity: {}, ai: { feet: [1, 0, 2], yaw: 0 } });

test('a mech\'s sprite is hidden; others are not', () => {
  assert.equal(foeDraw(/** @type {any} */ ({ entity: {}, mech: 3 }), true, 0).kind, 'hidden');
  assert.equal(foeDraw(/** @type {any} */ ({ entity: {} }), true, 0).kind, 'plain');
});

test('live mechs drawn: body and two segments a leg, pictures and meshes made once per renderer', () => {
  const r = fakeRenderer();
  setMechFoes(() => [foe(1), foe(8), foe(5, true), { entity: {}, ai: { feet: [0, 0, 0] } }]);
  assert.equal(drawMechs(r, 0), true);
  assert.equal(r.draws, 2 * 9);
  assert.equal(r.uploads, Object.keys(MECH_RECORDS).length);
  assert.equal(r.glows, 1);
  const made = r.meshes;
  assert.equal(made, 3, 'a body for step 1, one for step 8, one leg');
  drawMechs(r, 0.1);
  assert.equal(r.meshes, made);
  assert.equal(r.uploads, Object.keys(MECH_RECORDS).length);
  const r2 = fakeRenderer();
  drawMechs(r2, 0.2);
  assert.equal(r2.uploads, Object.keys(MECH_RECORDS).length);
});

test('nothing to draw', () => {
  const r = fakeRenderer();
  setMechFoes(() => []);
  assert.equal(drawMechs(r, 0), false);
  setMechFoes(() => { throw new Error('no pool'); });
  assert.equal(drawMechs(r, 0), false);
  assert.equal(r.draws, 0);
});

test('its matrix: at its feet, facing its yaw, scaled', () => {
  const m = mechMatrix([3, 1, 4], Math.PI / 2, 2);
  const p = transformPoint(m, 0, 0, 1);
  assert.ok(Math.abs(p[0] - 5) < 1e-6 && Math.abs(p[1] - 1) < 1e-6 && Math.abs(p[2] - 4) < 1e-6, String(p));
});
