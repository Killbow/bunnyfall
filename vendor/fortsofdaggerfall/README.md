# Forts of Daggerfall

Forts across High Rock and western Hammerfell, with exterior dungeons, fortified towns, native interiors, and climate-matched masonry.

- Author: ojgoat11
- Version: 1.3.0
- Source file: `fortsofdaggerfall.dfmod`, imported 2026-12-12 with `tools/importDfmod.mjs`
- Licence: open question. The mod ships no licence file and its manifest names none; the owner should check the
  mod's Nexus page (and ask the author if it says nothing) and add the terms here, with a LICENSE file, before the
  setting is turned on for everyone.

## What the bundle holds

- TextAsset: 802
- Texture2D: 4
- AssetBundle: 1

## Folder layout

- `WorldData/`: the world-data door's files (`src/mods/modWorldData.js`): 258 `locationnew-*.json` places and the
  135 `FOD_*.RMB.json` blocks (each fort town's own block and `FOD_BLANK.RMB`, the filler round a city fort).
- `Layouts/<site>.json`: the fort plans the builder reads (the C#'s FortPlan), one per site.
- `sites.json`: one row per fort (name, files, plan, region, type, dungeon, block, map pixel, and `cityGapM`, the
  measured gap to the nearest classic town), written by `node tools/fortSitesCheck.mjs --write`.
- `*.cs`: the mod's C#, kept as the reference for the port. `Textures/`: the two portraits (later phases).

## Port status

Phase 1 (setting `fortsofdaggerfall` / Enabled, off by default and off online):

- The places and blocks come through the world-data door; the fit rules (`src/mods/forts/fortSites.js`) hold back
  10 city forts within 40 m of a city, the 19 Wrothgarian Mountains forts and 7 forts on rivers. 224 are served.
- Fort places pick up no town-wide features (grand-city pieces, magic taverns, merchant yards, guild halls; mod
  places are already outside bounties, Charters, hubs and trade).
- The fort builder (`src/world/forts/`) ports FortLevel.cs and its parts and is placed by the pixel build
  (`fortPixel.js`). `node tools/fortBuildAll.mjs` builds every plan in node.
- Not ported: FortRmb.cs (it needs the RMB Resource Pack), people, soldiers, fort lords, ballistas, ladders, moving
  gates, traps, quests and the main quest. Their places are kept as hooks (`fortHooks.js`, `FortLevel.hooks`).
