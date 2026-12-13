// Forts of Daggerfall: builds every fort layout in node (no game data) and reports the failures.
//   node tools/fortBuildAll.mjs [plan]   one plan prints its box, triangle and texture counts
//   node tools/fortBuildAll.mjs --traps [plan]   every phase 5 trap group on (the map id stands in for the location id)
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const repo = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const { FortLevel } = await import(pathToFileURL(repo + '/src/world/forts/fortLevel.js').href);
const { planShapes } = await import(pathToFileURL(repo + '/src/world/forts/fortPlanShapes.js').href);
const sites = JSON.parse(readFileSync(repo + '/vendor/fortsofdaggerfall/sites.json'));
const trapsOn = process.argv.includes('--traps'), only = process.argv.slice(2).find((a) => !a.startsWith('--'));
const ALL = { ambush: true, gimmicks: true, secondWays: true, entrances: true, ladders: true }, tally = {};
let ok = 0, bad = 0; const t0 = Date.now(); const errs = {};
for (const s of sites) {
  if (only && s.plan !== only) continue;
  const plan = planShapes(JSON.parse(readFileSync(`${repo}/vendor/fortsofdaggerfall/Layouts/${s.plan}.json`)));
  try {
    const L = new FortLevel({ plan, climate: 300, locationId: trapsOn ? s.mapId : 0, dungeonType: s.dungeon, hasDungeon: s.dungeon !== 'NoDungeon', regionName: s.region, mapId: s.mapId, traps: trapsOn ? ALL : null }).build();
    for (const t of L.traps) tally[t.kind] = (tally[t.kind] ?? 0) + 1;
    if (only && trapsOn) console.log(L.traps.map((t) => t.kind).join(' '));
    const f = L.kit.finish(); ok++;
    if (only) console.log(s.plan, f.boxes, f.triangles, f.mesh?.subMeshes.map(m=>`${m.textureArchive}:${m.textureRecord}x${m.primitiveCount}`).join(' '), 'flats', L.kit.flats.length, 'models', L.kit.models.length);
  } catch (e) { bad++; const k = e.message.split('\n')[0]; (errs[k] ??= []).push(s.plan); if (only) console.log(e.stack); }
}
console.log(`built ${ok}, failed ${bad}, ${Date.now() - t0} ms`);
if (trapsOn) console.log('traps', JSON.stringify(tally));
for (const [k, v] of Object.entries(errs)) console.log(k, v.length, v.slice(0, 5).join(' '));
