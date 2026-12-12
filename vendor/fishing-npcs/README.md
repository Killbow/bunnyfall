# Fishing NPCs

Townsfolk fish at the lakes and ponds inside towns during the day, then pack up and head home in the evening.

- Author: makotojo10
- Version: 1.0.4
- Source file: `fishing npcs.dfmod`, imported 2026-12-12 with `tools/importDfmod.mjs`
- Licence: none stated in the release (Nexus Mods, standard version). The author's permission is not yet recorded.

## What the bundle holds

- TextAsset: 23
- AssetBundle: 1

## Port status

Ported by hand to `src/characters/fishers/`:

- `fishersLaw.js`: lake and dock spots, the daily schedule, who fishes (FishingTown.Setup, FindDockSpots, Update; FishingNPCs.PickPerson).
- `fishersSprites.js`: the `p<archive>.txt` sprite format (FishingNPCs.GetSprite).
- `fishersHost.js`: the fisher in the world (Fisher.Build, Update, Draw, GoHome; FishingTown.ClearSpot).
- `fishersInstall.js`: the switch (mod setting `Enabled`), the `fishers` console command, the sprite loader.

Differences: spots, days and people come from a seeded generator, the same for every player, instead of
System.Random; the line is drawn as a row of small billboards; the HD version's sprites are not used.
The `unused*.txt` assets are empty.
