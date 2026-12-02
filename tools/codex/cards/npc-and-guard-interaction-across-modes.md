---
slug: npc-and-guard-interaction-across-modes
title: "NPC and Guard Interaction Across Modes"
domain: world
kind: overview
parent: null
files:
  - src/player/activate.js
  - src/player/mobileEnemyActivate.js
  - src/talk/townTalk.js
  - src/talk/talk.js
  - src/justice/theftAct.js
  - src/ui/theftChallenge.js
  - src/justice/crimes.js
  - src/justice/arrestFlow.js
  - src/characters/cityGuards.js
  - src/characters/exteriorNpcs.js
  - src/characters/interiorPeople.js
  - src/poi/poiNpcs.js
  - src/scenes/exterior.js
  - src/scenes/world.js
  - src/scenes/worldModes.js
  - src/scenes/dungeonContext.js
routes: []
tables: []
replacesBible: []
related:
  - world-arc-towns-talk-and-crime
  - theft-glint-challenge
  - guild-rank-faction-rep-and-crime-guilds
  - poi-runtime-and-world-builder
  - plain-words-talk-regard-badge
invariants:
  - "`src/player/activate.js` enforces `MOBILE_NPC_ACTIVATION_DISTANCE`, `STATIC_NPC_ACTIVATION_DISTANCE`, and `PICKPOCKET_DISTANCE` inside the `RAY_DISTANCE` activation ray."
  - "`createCityGuards` (`src/characters/cityGuards.js`) caps active watchmen at `MAX_ACTIVE_GUARD_SPAWNS` (`5`), never spawns in dungeons, and converts witnesses within `GUARD_NPC_SPAWN_RANGE` (`77.5`)."
  - "Indoors, `spawnCityGuardsInside` (`src/scenes/worldModes.js`) routes crimes to `interiorGuards` at the building's outer door for open shops, taverns, and residences, or rings around the player elsewhere."
  - "`createArrestFlow` (`src/justice/arrestFlow.js`) intercepts the first guard blow via `onGuardHit` to open the surrender, warning, or lycanthrope frighten prompt."
  - "A pickpocket's skill roll decides the lift, while the theft glint challenge alone decides whether town watch is called."
traps:
  - "Never fall back to the street `cityGuards` pool while `mode === 'interior'`; spawning on the frozen exterior collider strands guards outside the building."
  - "Clear `entity.pickpocketAttempted` when rebuilding dungeon enemy pools (`src/scenes/dungeonContext.js`) so same-dungeon reloads do not keep stale latches."
  - "POI NPCs (`createPoiNpcs` in `src/poi/poiNpcs.js`) refuse `steal` mode with a flavor line instead of rolling `pickpocket` or setting `CRIMES`."
dfu: []
tags:
  - npc
  - guard
  - talk
  - pickpocket
  - crime
  - arrest
  - poi
  - interiors
  - dungeons
---

# NPC and Guard Interaction Across Modes

Player click activation, talk windows, pickpocketing, witness checks, and watchman pursuit split across street, interior, POI, and dungeon hosts.

- **Click activation and talk:** Street walkers (`collectExteriorNpcs` in `src/characters/exteriorNpcs.js`) resolve via `createTownTalk` (`tryActivate` -> `openTalkWindow` in `src/talk/townTalk.js`). Indoor patrons, clerks, and guild contacts (`src/characters/interiorPeople.js`) route through `activateStaticNpc` and `openStaticNpc` (`src/scenes/worldModes.js`) to `openTradeWindow` or `townTalk.openTalkWindow`. Custom POI figures (`createPoiNpcs` in `src/poi/poiNpcs.js`) register `poinpc:` boxes in `world.js`.
- **Pickpocket and witness reporting:** Street walkers run the glint challenge within `PICKPOCKET_DISTANCE`, then roll `pickpocket` for the item independently. A miss triggers `onCrime`; roadside walkers retain their no-watch exception. Class enemies become hostile on a miss. Shelves and stranger cupboards challenge before reporting `CRIMES.Theft` and calling `spawnCityGuards(true)`.
- **Guard spawn and arrest:** `createCityGuards` (`src/characters/cityGuards.js`) converts street witnesses within `GUARD_NPC_SPAWN_RANGE` (`immediate` or `95` degree sight) up to `MAX_ACTIVE_GUARD_SPAWNS` (`5`), or spawns a `12.8..51.2` unit ring. Indoors, `spawnCityGuardsInside` (`worldModes.js`) populates `makeInteriorGuards` at the outer door or an indoor ring. Guard blows run `arrestFlow.onGuardHit` (`src/justice/arrestFlow.js`) across `world.js`, `exterior.js`, and `worldModes.js`.

## Invariants

- `peacefulFoePass` (`src/player/activate.js`) yields to doors within `DOOR_ACTIVATION_DISTANCE` outside `steal` mode so passive NPCs never block doorways.
- Transformed lycanthropes suppress talk in `openTalkWindow` and open the frighten prompt in `arrestFlow.onGuardHit`.

## Traps

- Roadside walkers restore `playerEntity.crimeCommitted` after failed pickpockets in `townTalk.js` so wilderness roads do not summon watchmen.
- Omitting `currentMinute` on `createCityGuards` throws because guard poison ticks anchor to the classic minute clock.
