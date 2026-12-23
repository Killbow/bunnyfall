---
slug: foe-written-barks
title: "Foe Written Barks (Fight Lines Over Heads)"
domain: combat
kind: overview
files:
  - src/combat/foeBarks.js
  - src/combat/foeBarkLines.js
  - src/combat/foeBarkHud.js
  - src/combat/hostCombat.js
  - src/systems/naval/seasWorld.js
routes: []
tables: []
related: []
invariants:
  - "Only mobile types listed in BARK_VOICES talk: human classes 128-145, orcs, vampires, liches and daedra. The city watch (146), beasts, companions, revenants and staff bosses never bark."
  - "tryLanguagePacification calls foeBarks.spotted once per first-encounter edge; enemyPainVoice calls foeBarks.hurt on every landed blow, whether combat voices are on or not."
  - "One bark at a time across the scene for BARK_GAP_S, and one foe rests FOE_REST_S between lines; low health and last words skip both waits."
  - "step() clears every row when the scene token (shared._mode()) changes."
  - "Barks are local and cosmetic: nothing goes on the wire."
traps:
  - "The motor's first-encounter edge is skipped while armed targeting holds a non-player candidate, so step() also walks the scene's foe pool to meet detected hostile foes within SPOT_REACH_M."
  - "drawCrewLines is one layer per frame: outdoors the foe points join navalCrewLines' list, underground foeBarkLines (host.drawFoeBarks in the dungeon arm) is the only caller."
dfu: []
tags:
  - barks
  - combat
  - speech
---

# Foe Written Barks

Classic Daggerfall keeps human foes silent (`MUTE_HUMAN_SOUNDS` in `src/characters/enemySounds.js`). Bunnyfall gives talking foes written lines, drawn over their heads on the same speech layer as town talk (`drawCrewLines` in `src/ui/navalHud.js`), with the `shout` style.

`src/combat/foeBarkLines.js` holds seven voices (fighter, rogue, caster, orc, vampire, lich, daedra), each with lines for seven moments: `spot`, `hurt`, `low` (foe at or under 30% health, once), `taunt` (every 12-24 s in a fight within 16 m), `winning` (a taunt while the player is at or under 30% health), `pacified` (talked down by a language skill) and `death`.

`src/combat/foeBarks.js` owns the state (`foeBarks` singleton, `createFoeBarks` for tests). `src/combat/foeBarkHud.js` steps it and projects the lines; `src/systems/naval/seasWorld.js` passes the view, the foe pool for the mode and the player's health share. Tests: `tools/foeBarks.test.mjs`.
