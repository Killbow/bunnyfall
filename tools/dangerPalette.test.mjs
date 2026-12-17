// R2 (READ-04): the Accessibility "Danger colors" and "Danger fill" choices reach every attack warning: ordinary enemy
// telegraphs (FoeTelegraphPass) and gate bosses (GateTelegraphRenderer), checked on the uniforms each pass sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOW_PALETTES, BLOW_COLOR, IRON_COLOR, blowColorOf, dangerOf, gateColorOf } from '../src/render/dangerPalette.js';
import { BLOW_COLOR as AI_BLOW, IRON_COLOR as AI_IRON, makeBlow } from '../src/ai/foeBlows.js';
import { egCvdDistance, EG_DANGER_PALETTE_KEYS } from '../src/ui/eliteGates/egAccess.js';
import { FoeTelegraphPass } from '../src/render/foeTelegraph.js';
import { GateTelegraphRenderer, gateShapeColor, TELEGRAPH_POOL, TELEGRAPH_EDGE_SAFE, TORMENT_COLOR } from '../src/render/gateTelegraph.js';
import { setPref } from '../src/ui/uiPrefs.js';

test('the blow colours the AI paints are the palette\'s standard pair', () => {
  assert.equal(AI_BLOW, BLOW_COLOR); assert.equal(AI_IRON, IRON_COLOR);
  assert.equal(BLOW_PALETTES.standard.poise, BLOW_COLOR);
  assert.equal(BLOW_PALETTES.standard.iron, IRON_COLOR);
  assert.deepEqual(Object.keys(BLOW_PALETTES), [...EG_DANGER_PALETTE_KEYS], 'one blow pair for every Danger colors choice');
});

test('every palette but standard keeps the two meanings apart under each colour vision', () => {
  assert.ok(egCvdDistance(BLOW_COLOR, IRON_COLOR, 'deutan') < 10, 'why: orange and red merge under deutan vision');
  for (const [key, p] of Object.entries(BLOW_PALETTES)) {
    if (key === 'standard') continue;
    for (const v of [null, 'protan', 'deutan', 'tritan']) assert.ok(egCvdDistance(p.poise, p.iron, v) >= 50, `${key} under ${v ?? 'normal'}: ${egCvdDistance(p.poise, p.iron, v).toFixed(1)}`);
  }
});

test('a blow keeps its meaning in the chosen palette; a signature keeps its own colour', () => {
  const poise = makeBlow('lunge', [0, 0, 0], 0, 0, BLOW_COLOR, 'poise');
  const iron = makeBlow('slam', [0, 0, 0], 0, 0, IRON_COLOR, 'iron');
  const sig = makeBlow('ring', [0, 0, 0], 0, 0, [0.3, 0.9, 0.2], 'poise');
  for (const p of Object.values(BLOW_PALETTES)) {
    assert.equal(blowColorOf(poise, p), p.poise);
    assert.equal(blowColorOf(iron, p), p.iron);
    assert.equal(blowColorOf(sig, p), sig.color);
  }
  assert.equal(blowColorOf({ color: BLOW_COLOR, guard: 'iron' }, BLOW_PALETTES.deutan), BLOW_PALETTES.deutan.iron, 'an iron blow painted orange reads as iron');
});

test('the prefs are read safely', () => {
  const prefs = (o) => (k) => o[k];
  assert.equal(dangerOf(prefs({})).key, 'standard');
  assert.equal(dangerOf(prefs({ dangerPalette: 'nope' })).blows, BLOW_PALETTES.standard);
  assert.equal(dangerOf(prefs({ dangerPalette: 'tritan' })).blows, BLOW_PALETTES.tritan);
  assert.equal(dangerOf(prefs({ telegraphFill: 0.1 })).fill, 0.5);
  assert.equal(dangerOf(prefs({ telegraphFill: 'x' })).fill, 1);
  assert.equal(dangerOf(prefs({ telegraphFill: 0.7 })).fill, 0.7);
});

// A WebGL2 stand-in that records each uniform by name.
function recordingGl() {
  const sent = [];
  const gl = new Proxy({ sent }, {
    get(target, k) {
      if (k in target) return target[k];
      if (k === 'getUniformLocation') return (_p, name) => name;
      if (typeof k === 'string' && k.startsWith('uniform')) return (loc, ...v) => sent.push([loc, v.length === 1 && ArrayBuffer.isView(v[0]) ? [...v[0]] : v.length === 1 && Array.isArray(v[0]) ? v[0] : v]);
      if (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k)) return 1;
      return () => ({});
    },
  });
  return gl;
}
const lastOf = (gl, name) => gl.sent.filter(([n]) => n === name).map(([, v]) => v);

test('the enemy telegraph pass draws in the chosen colours and fill', (t) => {
  t.after(() => { setPref('dangerPalette', 'standard'); setPref('telegraphFill', 1); setPref('telegraphContrast', false); });
  const list = [
    { blow: makeBlow('lunge', [0, 0, 0], 0, 0, BLOW_COLOR, 'poise'), phase: { t: 0.5, flash: 0 } },
    { blow: makeBlow('slam', [0, 0, 0], 0, 0, IRON_COLOR, 'iron'), phase: { t: 0.5, flash: 0 } },
  ];
  const draw = () => { const gl = recordingGl(); new FoeTelegraphPass(gl).draw(list, new Float32Array(16), new Float32Array(16)); return gl; };
  let gl = draw();
  assert.deepEqual(lastOf(gl, 'uColor'), [[...BLOW_COLOR], [...IRON_COLOR]], 'standard is the old orange and red');
  assert.deepEqual(lastOf(gl, 'uFillK'), [[1]]);
  assert.deepEqual(lastOf(gl, 'uContrast'), [[0]]);
  setPref('dangerPalette', 'deutan'); setPref('telegraphFill', 0.5);
  gl = draw();
  assert.deepEqual(lastOf(gl, 'uColor'), [[...BLOW_PALETTES.deutan.poise], [...BLOW_PALETTES.deutan.iron]]);
  assert.deepEqual(lastOf(gl, 'uFillK'), [[0.5]]);
  setPref('dangerPalette', 'contrast');
  assert.deepEqual(lastOf(draw(), 'uContrast'), [[1]], 'high contrast turns the contrast pattern on');
});

test('gate boss attacks take the palette\'s danger colour; safe ground and torment keep theirs', () => {
  const attack = [0.9, 0.5, 0.1];
  const std = dangerOf(() => undefined), deu = dangerOf((k) => (k === 'dangerPalette' ? 'deutan' : undefined));
  assert.equal(gateColorOf(attack, std), attack);
  assert.equal(gateShapeColor({ pool: TELEGRAPH_POOL.blow, color: attack }, deu), deu.gate.danger);
  assert.equal(gateShapeColor({ pool: TELEGRAPH_POOL.path, color: attack }, deu), deu.gate.danger);
  assert.equal(gateShapeColor({ pool: TELEGRAPH_POOL.path, color: TELEGRAPH_EDGE_SAFE }, deu), TELEGRAPH_EDGE_SAFE);
  assert.equal(gateShapeColor({ pool: TELEGRAPH_POOL.blow, color: TORMENT_COLOR }, deu), TORMENT_COLOR);
  assert.equal(gateShapeColor({ pool: TELEGRAPH_POOL.ground, color: attack }, deu), attack, 'ground pools are not attacks');
  assert.equal(typeof GateTelegraphRenderer, 'function');
});

test('the gate pass sends the mapped colour, and the spire pass its own', (t) => {
  t.after(() => setPref('dangerPalette', 'standard'));
  const attack = Object.freeze([0.9, 0.5, 0.1]);
  const shape = { kind: 0, origin: [0, 0], yaw: 0, r: 4, halfArc: 0.5, body: 1, end: [0, 0], halfW: 1, r0: 0, r1: 0, points: [], n: 0, t: 0.5, flash: 0, alpha: 1,
    color: attack, edge: [1, 1, 1], pool: TELEGRAPH_POOL.blow, court: 0, style: 0, since: 0, span: 1, after: -1, runS: 0 };
  const sentColour = (spire) => { const gl = recordingGl(); new GateTelegraphRenderer(gl, { spire }).draw(shape, new Float32Array(16), new Float32Array(16), [0, 0, 0], 0); return lastOf(gl, 'uColor')[0]; };
  assert.deepEqual(sentColour(false), [...attack]);
  setPref('dangerPalette', 'deutan');
  assert.deepEqual(sentColour(false), [...dangerOf((k) => (k === 'dangerPalette' ? 'deutan' : undefined)).gate.danger]);
  assert.deepEqual(sentColour(true), [...attack], 'the spire\'s shapes are painted by egAccess already');
});
