---
slug: boss-traits-striker-and-owner-halves
title: "Boss Traits: Striker Half vs Owner Half"
domain: combat
kind: subcard
parent: boss-traits-overview
files:
  - src/characters/bossTraits.js
  - src/characters/foeTraitsHost.js
  - src/characters/exteriorFoes.js
  - src/scenes/dungeonContext.js
  - src/combat/core/foeDoor.js
  - src/worldEvents/standInSpell.js
  - src/ui/hitNumbers.js
routes: []
tables: []
replacesBible:
  - "05-Combat/Boss-Traits.md"
related:
  - boss-traits-overview
  - boss-traits-carriers-wire-and-hud
  - online-coop-cell-enemies-halo-and-hits
invariants:
  - "The striker machine runs bossStrike (element and weapon resistances, thorns) before a blow is sent to a puppet's owner."
  - "The owner machine runs bossTake (curb, then ward, then the wrath clock) where the enemy's health lives."
  - "NET-13 (R5.1, F3): the owner bounds a peer's blow by `traitShareOf(entity, kind, via)` inside `peer-blow-plausibility-and-hit-funnel`: an arrow on bladeturning, a spell on the Magebreaker Sentinel, and with the relay's stamps a swing by the weapons in the striker's hands (`hw`) and a spell by the elements it cast lately (`ce`)."
  - "Only the player's own blows (mine) start or extend the wrath clock. Curb and ward apply to any blow (when `fromPlayer` is true, `striker` is set, or `kind` is not `melee`), and non-blows such as falls are exempt."
  - "Spells keep their element through to the owner (peer spell sinks pass o.element). Stand-in spell rounds resist per tick by element. Open Hand's owed blow is resisted like the swing it follows."
  - "tagHit and retellHit attach a label to my last floating hit number only within TAG_JOIN_MS of the blow on the same target, because the damage formula reports the number first and the enemy damage entry point reports the resistance label after it."
traps:
  - "Wrath is permanent once it triggers. markBossWrath scales damageScale by WRATH_X once, and only a fight that has not turned yet cools after WRATH_COOL_S."
  - "A resisted blow's floating number is redrawn with retellHit and tagged 'Resisted' (bossTraits.tag.resisted)."
  - "showNumber also removes its node on a timer of RISE_MS plus 250 ms, because a background tab runs no animations and animationend would never fire."
dfu: []
tags:
  - boss-traits
  - damage-pipeline
  - authority
  - multiplayer
---

# Boss Traits: Striker Half vs Owner Half

The boss-trait damage pipeline splits across the striking client and the authority owner so resistances, thorns, damage caps, wards, and wrath work cleanly in single-player and cooperative rooms.

- **Striker Half (`src/characters/bossTraits.js`, `src/characters/foeTraitsHost.js`, `src/worldEvents/standInSpell.js`, `src/ui/hitNumbers.js`):** Before sending a hit to a puppet owner, the striker runs `bossStrike` via `bossStrikeAt` and `strikeTraits`. Resisted spells deal `0.3` damage (`RESIST_SHARE` `0.25` under the 70% spell cap, see `enemy-spell-defenses`) and resisted weapons deal `0.5` (`bladeturning` halves blades and arrows; `stoneskin` halves `SKILLS.BluntWeapon` and unarmed fists), rounded with a floor of `1`. Resisted hits redraw their floating number via `retellHit` with `resistedTag(share)` (`bossTraits.tag.resistedPct`). `thorned` reflects `max(1, round(landed * 0.2))` on melee or arrow blows. Peer spell sinks preserve `o.element`, stand-in spell rounds resist per tick by element, and Open Hand follow-up blows inherit the swing resistance.
- **Owner Half (`src/characters/bossTraits.js`, `src/characters/foeTraitsHost.js`, `src/characters/exteriorFoes.js`, `src/scenes/dungeonContext.js`):** Where the enemy health resides, the foe door (`applyFoeDamage` in `src/combat/core/foeDoor.js`) invokes `bossTake` through `bossTakeAt`. For any blow (`fromPlayer`, `striker` set, or `kind` not `melee`, excluding non-blows like falls), `curbing` caps incoming damage at `max(1, round(maxHealth * 0.05))`, and `warded` absorbs damage first, regrowing `10` s after the last ward hit and refilling over `4` s.
- **Wrath Lifecycle (`src/characters/bossTraits.js`, `src/characters/foeTraitsHost.js`):** Only the player's own blows (`mine`) start or extend the wrath clock. `traitsFrame` ticks the clock each frame and triggers due wrath on the authority client. Once triggered, `markBossWrath` multiplies `damageScale` by `WRATH_X` permanently; only an unturned fight cools after `WRATH_COOL_S`.
