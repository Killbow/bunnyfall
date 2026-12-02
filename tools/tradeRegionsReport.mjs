// Prints the land-border region graph used by overland trade: its connected components, and whether High Rock and
// Hammerfell connect without the Wrothgarian Mountains. It writes nothing.
// Run: ARENA2_PATH=/path/to/arena2 node tools/tradeRegionsReport.mjs

import { readFileSync } from 'node:fs';
import { isMain } from './lib/isMain.mjs';
import { MapsFile } from '../src/formats/mapsFile.js';
import { REGION_NAMES } from '../src/formats/mapsTables.js';
import { buildRegionGraph } from '../src/trade/overland/regionGraph.js';

/** @param {Map<number, Set<number>>} graph @param {Set<number>} [skip] @returns {number[][]} */
export function components(graph, skip = new Set()) {
  const seen = new Set();
  const out = [];
  for (const start of [...graph.keys()].sort((a, b) => a - b)) {
    if (seen.has(start) || skip.has(start)) continue;
    const comp = [];
    const stack = [start]; seen.add(start);
    while (stack.length) {
      const r = /** @type {number} */ (stack.pop());
      comp.push(r);
      for (const nb of graph.get(r) ?? []) if (!seen.has(nb) && !skip.has(nb)) { seen.add(nb); stack.push(nb); }
    }
    out.push(comp.sort((a, b) => a - b));
  }
  return out;
}

const name = (r) => `${REGION_NAMES[r] ?? '?'} (${r})`;
const WROTHGARIAN = REGION_NAMES.indexOf('Wrothgarian Mountains');
// Anchors: Daggerfall region stands for High Rock, Sentinel region for Hammerfell.
const HIGH_ROCK = REGION_NAMES.indexOf('Daggerfall');
const HAMMERFELL = REGION_NAMES.indexOf('Sentinel');

if (isMain(import.meta.url)) {
  const A2 = process.env.ARENA2_PATH;
  if (!A2) { console.error('ARENA2_PATH is not set - point it at your own arena2 folder.'); process.exit(2); }
  const bytes = (n) => new Uint8Array(readFileSync(`${A2}/${n}`));
  const maps = new MapsFile(); maps.load(bytes('MAPS.BSA'), bytes('CLIMATE.PAK'), bytes('POLITIC.PAK'));
  const graph = buildRegionGraph((x, y) => maps.getPoliticIndex(x, y));
  const report = (title, comps) => {
    console.log(`${title}: ${comps.length} component(s)`);
    comps.forEach((c, i) => console.log(`  ${i + 1}. [${c.length}] ${c.map(name).join(', ')}`));
  };
  report('All regions', components(graph));
  const without = components(graph, new Set([WROTHGARIAN]));
  report(`Without ${REGION_NAMES[WROTHGARIAN]}`, without);
  const where = (r) => without.findIndex((c) => c.includes(r));
  const a = where(HIGH_ROCK), b = where(HAMMERFELL);
  console.log(`\nHigh Rock (${name(HIGH_ROCK)}) and Hammerfell (${name(HAMMERFELL)}) ` +
    `${a >= 0 && a === b ? 'connect' : 'do NOT connect'} without ${REGION_NAMES[WROTHGARIAN]}.`);
}
