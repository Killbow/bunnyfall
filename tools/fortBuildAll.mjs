// Forts of Daggerfall: builds every fort layout in node (no game data) and reports the failures.
//   node tools/fortBuildAll.mjs [plan]   one plan prints its box, triangle and texture counts
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const repo = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const { FortLevel } = await import(pathToFileURL(repo + '/src/world/forts/fortLevel.js').href);
const { planShapes } = await import(pathToFileURL(repo + '/src/world/forts/fortPlanShapes.js').href);
const sites = JSON.parse(readFileSync(repo + '/vendor/fortsofdaggerfall/sites.json'));
const only = process.argv[2];
let ok = 0, bad = 0; const t0 = Date.now(); const errs = {};
for (const s of sites) {
  if (only && s.plan !== only) continue;
  const plan = planShapes(JSON.parse(readFileSync(`${repo}/vendor/fortsofdaggerfall/Layouts/${s.plan}.json`)));
  try {
    const L = new FortLevel({ plan, climate: 300, locationId: 0, dungeonType: s.dungeon, hasDungeon: s.dungeon !== 'NoDungeon', regionName: s.region, mapId: s.mapId }).build();
    const f = L.kit.finish(); ok++;
    if (only) console.log(s.plan, f.boxes, f.triangles, f.mesh?.subMeshes.map(m=>`${m.textureArchive}:${m.textureRecord}x${m.primitiveCount}`).join(' '), 'flats', L.kit.flats.length, 'models', L.kit.models.length);
  } catch (e) { bad++; const k = e.message.split('\n')[0]; (errs[k] ??= []).push(s.plan); if (only) console.log(e.stack); }
}
console.log(`built ${ok}, failed ${bad}, ${Date.now() - t0} ms`);
for (const [k, v] of Object.entries(errs)) console.log(k, v.length, v.slice(0, 5).join(' '));
