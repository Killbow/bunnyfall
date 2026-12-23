---
slug: cromwark-creatures-indoors
title: "Cromwark Creatures in Dungeons: Sifrit's Summons"
domain: enemies
kind: subcard
parent: sifrit-forbidden-one-overview
files:
  - src/world/wild/cromwarkPatterns.js
  - src/world/wild/cromwarkIndoors.js
  - src/world/wild/cromwarkCombat.js
  - src/world/wild/cromwarkRoster.js
  - src/systems/eliteDungeons/edSummonSpot.js
  - src/systems/eliteDungeons/edFight.js
  - src/scenes/dungeonContext.js
  - src/scenes/worldModes.js
  - src/scenes/dungeon.js
  - src/scenes/world.js
routes: []
tables: []
related:
  - elite-dungeon-summon-and-cleanse
  - sifrit-arena-rift-and-court
  - classic-enemy-placement-scaling-and-corpses
invariants:
  - "`cromwarkInstall.js` registers the Cromwark ids (3136..3142) as copies of the Orc row (`ENEMY_BASICS[7]`, career 7), so a dungeon build must call `standCromwark` or the creature is named 'Orc'. Both `buildFoeAt` arms call it after the elite, progression and wild scaling and before `edFoeStood`, the street pool's order."
  - "The dungeon's foe-shot runtime is `createDungeonFoeShots` (`createCromwarkCombat` over the bestiary kit): `frame` returns a hold that pauses `ai.update`, and a Cromwark foe skips `attack.update`, the caster and plain melee. Puppet status is `isPuppetFoe(f, i)`, passed to `frame` as `puppet`, because dungeon foes carry no `f.puppet`."
  - "The stream writes a Cromwark foe's pattern with `_kitShots.wire` (`wk/wn/wy/wo/wp`, raw scene coordinates) and reads it with `_kitShots.hear`; `marks()` are drawn by `drawFoeTelegraphs` in `worldModes.js` and `dungeon.js`."
  - "Dungeon records carry no elite mark, so foeBounds bounds an indoor Cromwark at round(cromwarkHealth(id, true) x ED_FOE_HEALTH_MULT) on the dungeon and any lanes; a tighter bound freezes elite dungeon defenders for party peers."
  - "A pattern hit deals `cromwarkHitDamage`: `ceil(maxHP x share x damageScale)` capped to 1..32, where `damageScale` applies to Cromwark foes only, so a summon's `ED_SIFRIT_SUMMON_DAMAGE_X` holds."
  - "`edFight` stands each summon at `edSummonSpot`: `placeFoeFreely` from Sifrit's centre on any bearing within `ED_SIFRIT_SUMMON_RING`, clear of foes and the player, up to 12 tries; no spot skips that summon until her next call."
  - "A Cromwark disc is drawn `lead` pattern units before it lands (default 1.2, so 0.96 s); the Crystal Hulk's disc uses lead 2 (1.6 s), enough for a Speed 10 walk (3.16 m/s) to leave its 4 m radius from the centre."
traps:
  - "A summon spot picked by angle alone can fall outside the level: `floorLanding` returns the point unchanged when no floor lies below, and the foe falls out of the world."
tags:
  - sifrit
  - elite-dungeons
  - cromwark
---

# Cromwark Creatures in Dungeons: Sifrit's Summons

Sifrit calls Cromwark creatures (Judge, Horror Mite, Gazadar, Bishop) during her fight in an elite dungeon and in her court. The street pool runs these creatures through `src/characters/exteriorFoes.js`; a dungeon builds its foes in `src/scenes/dungeonContext.js`, and `src/world/wild/cromwarkIndoors.js` holds the pieces it reads: name, health and pace at the build, drawn size, aim and hit damage.

Their attacks are the same `createCromwarkCombat` patterns as outdoors. The owner of a foe starts a pattern; other clients play the pattern they receive on the room stream.

`tools/cromwarkIndoors.test.mjs` and `tools/edSummonSpot.test.mjs` cover the rules; `tools/cromwarkDungeonProbe.mjs` stands two creatures in a real dungeon and checks names, patterns and hits.
