import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineMapMarks } from '../src/systems/engineFall/engineFallClient.js';
import { engineTimes } from '../src/net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../src/net/engineFall/engineLedgerLaw.js';
import { readRaidMarks } from '../src/ui/eventMapMarks.js';
import { paintEngineMark, ENGINE_RED_CSS } from '../src/ui/engineFall/engineMapMark.js';
import { collectMarks, feedRows } from '../src/ui/worldMap3d/worldMapMarks.js';
import { ALL_LAYERS, PRESETS, MARK_COLOUR, LAYER_ICON, iconSvg, layerLabel } from '../src/ui/worldMap3d/worldMapLayers.js';

const n = 4242, T = engineTimes(n);
const site = { n, px: 300, py: 200, near: 'Gothway Garrison' };
const P = (name, extra = {}) => ({ p: EF_PHASES.indexOf(name), at: T.fallAt, w: 2, lv: 10, kn: 3, wz: 8, nf: 4, ...extra });

test('the fall has no mark before its omen, without a site, or once decided or cold', () => {
  assert.deepEqual(engineMapMarks(T.omenAt - 1, site, null), []);
  assert.deepEqual(engineMapMarks(T.omenAt + 1000, null, null), []);
  assert.deepEqual(engineMapMarks(T.closeAt + 1, site, null), []);
  for (const ph of ['held', 'lost', 'faded']) assert.deepEqual(engineMapMarks(T.fallAt + 60_000, site, P(ph)), [], ph);
});

test('from the omen to the fight the fall stands at its site, named and phased', () => {
  const omen = engineMapMarks(T.omenAt + 1000, site, null);
  assert.equal(omen.length, 1);
  assert.equal(omen[0].px, 300); assert.equal(omen[0].py, 200);
  assert.equal(omen[0].tip.title, 'Engine Fall');
  assert.equal(omen[0].label, 'Engine Fall, Near Gothway Garrison');
  assert.equal(omen[0].tip.lines[0], 'Near Gothway Garrison');
  assert.match(omen[0].tip.lines[1], /^Falls in /);
  const open = engineMapMarks(T.fallAt + 1000, site, null);
  assert.equal(open.length, 1);
  const wave = engineMapMarks(T.closeAt + 60_000, site, P('wave'));
  assert.equal(wave.length, 1, 'a wave past the close time still stands');
  assert.ok(wave[0].tip.lines.length >= 2);
  assert.equal(readRaidMarks(() => wave).length, 1, 'eventMapMarks reads it');
  const wild = engineMapMarks(T.fallAt + 1000, { ...site, near: '' }, null);
  assert.equal(wild[0].tip.lines[0], 'In the wilds');
});

test('the World Map has an Engine Falls layer, on by default, in the red, with its own icon', () => {
  assert.ok(ALL_LAYERS.includes('engine'));
  for (const k of ['all', 'plan', 'now']) assert.ok(PRESETS.find((p) => p.k === k).on.includes('engine'), k);
  assert.equal(MARK_COLOUR.engine, ENGINE_RED_CSS);
  assert.equal(LAYER_ICON.engine, 'engine');
  assert.match(iconSvg('engine'), /<circle/);
  assert.equal(layerLabel('engine'), 'Engine Falls');
  // Hoper's Hold's event zone is always on the map (worldMapMarks.js), so only the engine's marks are counted.
  const marks = collectMarks({ engines: () => engineMapMarks(T.fallAt + 1000, site, null) }, { width: 1000, height: 500 }).filter((m) => m.type !== 'zone');
  assert.equal(marks.length, 1);
  assert.equal(marks[0].type, 'engine');
  assert.equal(marks[0].hot, true);
  assert.equal(feedRows(marks, { rumours: [] })[0].type, 'engine');
});

test('the parchment map paints a red cog in a ring, and reads the engines it is handed', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => calls.push([k, ...a])), set: (o, k, v) => { o[k] = v; calls.push(['set', k, v]); return true; } });
  paintEngineMark(/** @type {any} */ (ctx), { ox: 0, oy: 0, scale: 2 }, { x: 10, y: 20 }, (v, x, y) => [(x - v.ox) * v.scale, (y - v.oy) * v.scale], { line: '#111', pulse: 0 });
  assert.ok(calls.some((c) => c[0] === 'arc' && c[1] === 20 && c[2] === 40));
  assert.ok(calls.some((c) => c[0] === 'set' && c[1] === 'fillStyle' && c[2] === ENGINE_RED_CSS));
  const held = readFileSync(new URL('../src/ui/heldMap.js', import.meta.url), 'utf8');
  assert.match(held, /readRaidMarks\(this\.deps\.engines, this\._size\)/);
  assert.match(held, /engines: this\._engines/);
  assert.match(readFileSync(new URL('../src/ui/inkMap.js', import.meta.url), 'utf8'), /opts\.engines \?\? \[\]/);
  assert.match(readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8'), /engines: engineMapMarksNow/);
});
