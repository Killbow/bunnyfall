# Dungeon Traps 1.2.1 - GoatBoy-11 (rules ported; ten of twenty traps)

**Dungeon Traps 1.2.1** for Daggerfall Unity 1.1.1, by **GoatBoy-11** (the shipped archive is
`Dungeon Traps 1.2.1 1464 1.2.1`, Nexus mod 1464 by its name; GUID `22dbd59e-57f0-4d29-a650-3fca43a9c1a1`). The
manifest's ContactInfo names `https://github.com/GoatBoy-11/dungeon_traps`, which was not public on 2026-12-02.

**Licence: not stated in the archive, and the repository it names could not be read. Record the author's terms or
permission here before this ships to anyone beyond the owner's group.** The port re-implements the mod's rules in
JavaScript and ships none of its pictures or sounds (the mimic's sprites and voice were dropped from this folder).

## What is here

Imported with `node tools/importDfmod.mjs <dungeon_traps.dfmod> --name dungeon-traps`, then trimmed:

- `*.cs`: the mod's C# source, kept as the reference the port cites (`TrapRules.cs` is the rules, `DungeonTrapsMod.cs`
  the placement, `Traps.cs`, `NewTraps.cs`, `MoreTraps.cs`, `MovingTraps.cs` the traps).
- `modsettings.json`, `dungeon-traps.dfmod.json`, `inventory.json`: the mod's settings, manifest and bundle listing.

## The port

`src/systems/dungeonTraps/`: `trapLaw.js` (the rules: spacing, noticing, disarming, damage, the seeded site pick),
`trapArt.js` (textures and meshes made at run time, pseudo-archive 112396), `dungeonTraps.js` (layout, triggers, each
trap's run), `dungeonTrapsHost.js` (the seam `scenes/dungeonContext.js` calls, marked `TRAPS1`).

Ported: spikes, arrows, poison darts, swinging blades, bear traps, rockfall, glyphs (fire, frost, shock, paralysis,
silence, curse, blindness, teleport), gas vents (poison, sleep), alarm plates, flame jets. Hidden triggers, noticing
(Stealth, Luck, sneaking), Grab to press, Steal to disarm (Lockpicking; Mysticism for glyphs), Info to describe.

Not ported, and why:

- Crushers, boulders, swinging logs, descending ceilings, closing walls: they move solid geometry and two of them lock
  rooms; online that needs every client to agree on the collider at once.
- Nets, spear walls, trip wires struck by arrows: left for a later pass.
- Trapped chests and mimics: a new enemy and a change to the loot piles' shared claims.
- Trapped doors: a hook in the door's own opening.

Differences from the mod:

- Monsters neither set traps off nor are hurt by them (online, foes are simulated by one client and their health is
  the room's). An alarm plate still sends hostile monsters within 40 m to look.
- Each client runs its own traps for its own player. The layout is the same for everyone (seeded by the map id, laid on
  the static dungeon mesh only), but a trap one player springs or disarms stays armed for the others.
- Online the settings are the room's (the mod's defaults: density 30%, damage 100%, hidden triggers).
- No camera shake, red flash or pain voice; the game's own hurt feedback plays.
