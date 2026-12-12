// Writes or checks vendor/fortsofdaggerfall/questFacts.json: what the fort quests need to know about each fort without
// building it (FortQuests.cs Facts), read once from its layout, its WorldData location and the fit rules.
//   node tools/fortQuestFacts.mjs           check the file is current (exit 1 if not)
//   node tools/fortQuestFacts.mjs --write   rewrite it
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdersOf, planHasLord } from '../src/mods/forts/people/fortPeopleLaw.js';
import { fortHeldBack } from '../src/mods/forts/fortSites.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendor = path.join(root, 'vendor/fortsofdaggerfall');
const out = path.join(vendor, 'questFacts.json');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));

// FortBatch200.cs: the city forts' location ids.
const FIRST_CITY_FORT = 51521, LAST_CITY_FORT = 51924;
// FortMod.cs FortKey: the C#'s own fort numbers (the main quest names its forts by them).
function fortKey(dfuId) {
  if (dfuId >= 47000 && dfuId <= 47039) return dfuId - 47000 + 62010;
  if (dfuId >= 47040 && dfuId <= 47099) return dfuId - 47040 + 62063;
  if (dfuId >= 47100 && dfuId <= 47187) return dfuId - 47100 + 62365;
  return dfuId;
}

export function buildFacts() {
  const sites = read(path.join(vendor, 'sites.json'));
  return sites.map((s) => {
    const plan = read(path.join(vendor, 'Layouts', `${s.plan}.json`));
    const loc = read(path.join(vendor, 'WorldData', s.file));
    const locationId = loc.Exterior.ExteriorData.LocationId;
    const surface = plan.SurfaceType || s.dungeon;
    const undead = surface === 'Crypt' || surface === 'VampireHaunt';
    const special = plan.Special || '';
    return {
      mapId: s.mapId, locationId, key: fortKey(locationId), name: s.name, region: s.region, regionIndex: s.regionIndex, px: s.px, py: s.py,
      served: !fortHeldBack(s),
      lord: planHasLord(plan, surface),
      orcs: holdersOf(plan) === 'orcs',
      timber: plan.Scenario === 'Timber' || plan.Scenario === 'OrcHold',
      // A beast's lair: a ruined or undead fort (not a town, not a special or conjurer fort).
      lair: !plan.Town && !special && plan.KeepStyle !== 'Conjurer' && (undead || !!plan.Ruin || !!plan.DesertRuin),
      town: !!plan.Town && !special,
      conjurer: plan.KeepStyle === 'Conjurer',
      enemy: !plan.Town,
      city: locationId >= FIRST_CITY_FORT && locationId <= LAST_CITY_FORT,
      special,
    };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = `${JSON.stringify(buildFacts()).replace(/\},\{/g, '},\n{')}\n`;
  if (process.argv.includes('--write')) { fs.writeFileSync(out, text); console.log(`wrote ${path.relative(root, out)}`); }
  else {
    const have = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') : '';
    if (have !== text) { console.error('questFacts.json is stale: run node tools/fortQuestFacts.mjs --write'); process.exit(1); }
    console.log('questFacts.json is current');
  }
}
