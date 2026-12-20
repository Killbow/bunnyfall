# WORLD audit: open world, exploration, discovery, dynamic activity, regional identity

Audit of `main` at `55d9f966ec` (2026-12-14). Read-only: no code was changed. Every claim cites a file and line; claims
not checked in a running game are marked **unverified**. Counts marked "(script)" come from a one-off node script run
against MAPS.BSA/CLIMATE.PAK (`ARENA2_PATH=/home/claude/dfdata/arena2`) using the game's own hash functions
(`spawnsDungeon`, `isEliteSpawn`, `mineAt`).

Scale used throughout: one map pixel is `TERRAIN_SIZE` = 32768 x 0.025 = 819.2 m (`src/world/terrainSampler.js:13`,
`src/world/meshReader.js:4`). The Bay has 319,741 land pixels in 46 regions and 15,048 classic locations (script).

---

## 1. Inventory of world content (as it runs by default)

"Online" below means `?online` (the live server). Several systems run only there.

### 1.1 Land, terrain, sky

| Piece | Default | Where the default lives | Notes |
|---|---|---|---|
| Real forests / Wild forests | on, forced online | `src/mods/features.js:540`, `:549` (`initial: true, online: true`) | Woods hide dungeons, ruins, shrines and camps (features note). |
| Landforms, rivers and waterfalls | on, forced online | `features.js:578`; `src/scenes/shared.js:520-524` (rivers need landforms) | Swim, boats, bridges, fords. |
| Rock paint, climate blend, road verges | on, forced online | `features.js:608` and neighbours | Each climate its own stone. |
| Bantha jungle | on, forced online | `features.js` `bantha-jungle` | One region set (Lainlyn to Mournoth). |
| Moving weather | on, forced online | `features.js` `weather-events` | |
| Life in the air (birds, shafts, petals, butterflies, fireflies) | **on** for the Enhanced sky | `features.js:367` (`airLife` initial true); `src/weather/atmosphereHost.js:21,34`; created in `src/weather/worldWeather.js:59`; CHANGELOG 2026-12-03 | The brief and `docs/GUIDE.md:183,206` say atmosphere is OFF. The code turns it on unless `?atmo=off` or the pref is off. See WORLD-09. |
| Seasons, heat haze, windfall, snowfall, low-poly trees | on (player's own) | `src/mods/modSettings.js` (each `Enabled: default true`); `src/platform/onlineLane.js:147-172` | |

### 1.2 Things placed in the wilds

| Piece | Default | How many / how often | Reason to explore? |
|---|---|---|---|
| **Landmarks** (10 built, up to 2 natural wonders per region, 5 named places) | on, forced online (`features.js:744`, `shared.js:616-620`) | 10 built (`src/world/landmarks/landmarkTable.js:22-39`), `NATURAL_PER_REGION = 2` (`landmarkSites.js:30`). Seen from afar: up to `FAR_MAX = 16` drawn on the horizon (`landmarkFar.js:16,20`). | Yes: visible kilometres away, name shown once, mark on travel map, held map and Land View (`landmarkMarks.js:1-4,85-100`). Nothing else at the site except a rest spot (card `wild-lands-landmarks`). |
| **World of Daggerfall sites** (bandit camps, trackside bandits, ruins, shrines, roadside shrines, rock fields) | on, room switch online (`onlineLane.js:95`) | Index entries: Bandits 5,000, Trackside_Bandits 2,000, Ruins 4,000, Shrines 3,000, Roadside_Shrines 2,000, Rocks 209,436 (`vendor/world-of-daggerfall/locations.json` totals by file; counts are index entries, **unverified** as one-site-each). Built from 65 prefabs, of which 9 bandit camps, 3 bandit forts, 6 ruins and **one** shrine (`WOD_Shrine_Dibella_01`). | Camps: a fight and a loot pile on roughly half the rolls (`src/world/wodSpawner.js:95-97`, random record 0..47). Shrines: no interaction code found under `src/world/wod*.js`; scenery only (**unverified** in play). |
| **Forts of Daggerfall** | on, room switch online (`modSettings.js:140-141`, `onlineLane.js:102`); switched on 2026-12-13 (CHANGELOG) | 258 sites listed, 224 stand (CHANGELOG). 144 DungeonKeep, 65 TownVillage, 49 TownHamlet; Daggerfall region has 32 (`vendor/fortsofdaggerfall/sites.json`). Dungeon keeps start undiscovered (`MapTableData.Discovered: False` in each `WorldData/locationnew-*.json`). | Yes: garrisons, named leaders (level = encounter + 2, `src/mods/forts/people/fortPeopleLaw.js:85-86`), heads for the Bounty Warden, prisoners, traps. Fort quests on (`contentOff.js:125`). |
| **Spawned dungeons** (online only) | on whenever online (`src/world/overworldSpawns.js:104-105`) | `SPAWN_CHANCE 0.30 + ELITE_CHANCE 0.10`, kept 0.75 (`src/world/spawnedDungeons.js:10-14,42-46`) on dry, road-free land pixels. Script: 91,210 candidate pixels (6x the classic location count), 22,721 of them Elite. Names are `<template name> (px,py)` (`spawnedDungeons.js:103-108`). Cleared ones vanish after 2 days, any after 7, reborn 12 days later (`:151-175`). | Yes, but generic: a clone of a small classic dungeon (`spawnTemplates`, `:122-129`). Announced only on entering that pixel: "You see a Dungeon N meters to the X!" (`:142-149`, `overworldSpawns.js:25-35`). |
| **Mines** (online only, `bunnyGuildsOn` = online, `src/guilds/bunnyGuilds.js:58`) | on; deep caverns, traits, situations, cavern boss all on (`contentOff.js:71-92`) | 2-4% of mountain/desert/haunted pixels (`src/net/mine/mineSites.js:8-26`). Script: 4,324 pixels. All of them drawn on the held map from the start (`src/ui/mineMapMark.js:14-33`). | Yes: shared, changing caverns. Not a discovery: every mine is known up front. |
| **Critters** | on (`contentOff.js:127,129`) | One roll per 160 m cell per day, 45% hold one (`src/world/critters/critterLaw.js:19-20`); kept within 200 m. Several in view on any walk outside town. | Small charm: feed, befriend, gathering pal. |
| **POIs (World Builder)** | on; streamed from `/v1/poi/live` (`src/poi/poiFeed.js`, card `poi-runtime-and-world-builder`) | Count lives on the server's database; **unverified** (none in the repo). | Authorable triggers, NPCs, trades, encounters, server-paid rewards (`src/poi/poiLawV2.js:57-74`). Map marker is all-or-nothing (`marker.show`, `src/poi/poiLaw.js:183-189`; `poiHost.js:541-548`). |
| **Hidden bestiary boss** (Sir Aldric the Drowned) | on (`contentOff.js:139`) | One boss in the whole Bay, at the Eternal Beacon (`src/bestiary/enemies/sir-aldric-the-drowned.js:9-11,36-45`). | The only full secret chain in the wilds: rumour, NPC line, book, carving at the landmark, waking at night with an item, unique sword, trophy, title, plaque of first killers. |
| **Outlaw hideouts** (Living World) | on (`features.js:778`, player's own online) | `BANDS_MAX 4`, one band per 40 towns (`src/systems/livingWorld/outlaws.js:10-11`). Revealed by rumour (`hideouts.js:80,349-372`). | Yes: the band's 14-day take from robbed travellers is at the hideout (`outlaws.js:25,227`). |
| **Underwater** (Iliac Puddle No More, Ocean Holes) | on, room switch online (`onlineLane.js:122-129`) | Ocean holes in about 1 in 48 sea squares (mod description, `modSettings.js:319`). | Shipwrecks, sunken loot, flooded dungeons with better loot. |
| **Roads** (Hazelnut roads, road verges, roadside inns) | on (`onlineLane.js:89-93`) | | Travellers, inns, patrols (card `living-world-ii-overview`). |
| **Player camps** | on online (`src/net/campLaw.js`, migration 0207) | Kept until packed. | Social, not exploration. |

### 1.3 Encounters and dynamic activity outdoors

| Piece | Default | Frequency |
|---|---|---|
| Classic wilderness spawns | on | Per game minute roll by climate table (`src/characters/encounters.js:2,50,97`); levels below party level (see 1.5). |
| Camps and packs on entering a map pixel | on (`features.js:1203`, player's own) | 50% per pixel entered, up to 3 groups, 100-150 m away (`src/characters/campEncounters.js:9-10,51-53`; `src/scenes/frame/streamFrame.js:158-177`). About one group every 1.6 km walked off-town. |
| Roaming bands during journeys | on | 75% (day) / 90% (night) per 2-pixel cell, 12 min life (card `travel-view-roaming-bands-and-threat`, `src/travel/travelBands.js:8-11`). |
| Overworld elites | on | 5% of wild spawns, only once the character has 5 Renown (`src/characters/eliteFoes.js:23,37,41,114`). |
| Raiding parties (town raids, raid camps marching in, smoke) | on, room switch online (`onlineLane.js:105`) | `round(regions x 2 h / 4 h)` raids a game day (`src/net/raidLaw.js:164`); about 22 across the Bay every two real hours. |
| Engine Fall | on (`contentOff.js:65`) | Every 2 real hours at :30, site voted near the players who call (`src/net/engineFall/engineFallLaw.js:6-9,21`; card `engine-fall-overview`). |
| Sea Serpent | on (`contentOff.js:15`) | Sea only. |
| Overland trade hold-ups | on with the trade | 0-12% per pixel by danger, 120 game min apart (`src/trade/overland/roadDanger.js:7-13`). |
| Rodney's blight, territories, garrisons | on online | Blight grows 1.5 px a day per sector (`src/net/blightLaw.js:5-13`). |
| Off by switch | | Starfall (follows the Witches' Festival, `src/net/starfall/starfallLaw.js:4`, festival off `contentOff.js:23`), Dagon gates (`:21`), Abyss dungeons (`:17`), Elite Breach (`:19`), Sky-Ketch (`:13`). |

### 1.4 Discovery and maps

- **Classic location discovery** works: dungeons and fort keeps start hidden and are revealed within `TV_DUNGEON_FIND_M` 1,000 m (`src/travel/travelViewWorld.js:806-815`, `src/maps/discovery.js:124-136`, `src/ui/travelMapWindow.js:246-249`).
- **Landmark marks** per character in a mod save record (`landmarkMarks.js:102-106`), deliberately with no tally (spec anti-goal, `docs/archive/superpowers/specs/2026-12-05-wild-lands-landmarks-design.md:36`).
- **Bestiary found set** (`BestiaryFound`); a found wild boss site joins the landmark marks (`src/scenes/world.js:4888` `withBossMarks`).
- **Hideouts heard** through rumours (Living World relations).
- **Mines, POIs**: shown without being found.
- **Maps.** The default first map is the 3D World Map (`features.js` `world-map-3d` initial true). Since 2026-12-12 it opens on an events list with chips All / Quests / Trouble / Trade / People (`src/ui/worldMap3d/worldMapEvents.js:7-19`), layers behind a button, villages, homes, temples and graveyards hidden at first. It draws raids, engines, gates, elite dungeons, bounties, revenants, lodes, POIs, wild remains, quests, party, blight (`worldMapMarks.js:20-110`) but **no landmarks and no mines** (no `landmark` in `src/ui/worldMap3d/`). The held parchment map draws about 25 overlay kinds (`src/ui/heldMap.js:708-754`); its key filters only the location groups and mines (`heldMap.js:1446-1500`, `src/travel/travelMapState.js:4`).

### 1.5 Fairness: what a low-level character meets

- Wild encounter level = party level + place offset; wild tiers day 5, night 7, road 4 (`src/characters/encounterLevel.js:8,32-48`), so offsets -2, -1, -2 (`round((tier - 9) x 0.4)`). Wild foes are built below the party.
- Road encounters far below the party are skipped (`world.js:3650-3652`).
- Elites wait for Renown 5 (`eliteFoes.js:37,114`). Elite spawned dungeons are announced as "an Elite Dungeon" (`spawnedDungeons.js:142-145`).
- Journeys slow before an alerted foe arrives (`travelThreat.js`, card `travel-view-roaming-bands-and-threat`).
- Exceptions: the reach of Cromwark (WORLD-01) and the Eltheric Ocean PvP zone (entry warning shown, `src/world/wild/etherWild.js:62,74`).

### 1.6 Persistence and multiplayer

| Layer | What | Where |
|---|---|---|
| Deterministic by hash (every client agrees, nothing stored) | landmark sites, natural wonders, spawned dungeons, mines, critters per cell and day, raid slate, star and Engine Fall schedules | `WORLD_SALT` (`spawnedDungeons.js:22`), `landmarkWorld.js:34-41`, `mineSites.js:20-26`, `raidLaw.js` |
| Relay, live | raid ledgers, Engine Fall site tally and fight, mines, spawned-dungeon cleared rows (`owSay`), WoD camp claims, band chases, hidden boss waking | `server/src/world/raid.js`, `engineFall.js`, `mine.js`, `overworld.js`, `bossSite.js`; `overworldSpawns.js:48-67` |
| Account service, durable | blight, territories, charters, garrisons, farms, camps, POI claims and kept variables, bestiary claims and plaques, Engine Fall and raid receipts | `server-account/src/service.js:217,397`; migrations 0194, 0197-0201, 0207, 0233, 0256 |
| Character save | classic discovery, landmark marks, bestiary found, hideouts heard, spawn ledger | `discovery.js`, `landmarkMarks.js:102`, mod save hooks |

Discovery is per character only. Nothing records that a party or the server has seen a place, except the hidden boss plaque (first killers).

---

## 2. What works (preserve)

1. **Landmarks as a sight, not a score.** Seen far off through the far ring (`landmarkFar.js:1-8`), marked once, no counter. This matches the owner's stated anti-goal (spec `:36`) and should stay the model for every discovery.
2. **Hash-placed, shared world.** Landmarks, mines, spawned dungeons and critters need no server storage and every player sees the same world (`spawnedDungeons.js:1-2`).
3. **Sir Aldric's clue chain** (`sir-aldric-the-drowned.js:36-45`; card `bestiary-clues`): rumour, NPC, book and a carving at a landmark lead to a timed waking and a unique reward, and the site joins the map only once found. This is the best existing template for secrets.
4. **POI DM runtime with server settlement**: triggers, conditions, kept per-character variables, `once_per_char` limits and rewards paid by `/v1/poi/event-claim` (`poiLawV2.js:67-74`, `poiDmCore.js:52,220-223`). Staff can add places without a deploy.
5. **Classic location discovery** still hides dungeons and fort keeps until found.
6. **Danger is mostly fair outside Cromwark**: level offsets below the party, Renown-gated elites, road skip, journey slow-down.
7. **Dynamic events come to the players**: Engine Fall picks a site near the callers; raids muster visibly outside towns; hideouts hold what outlaws actually took.
8. **Room switches** in `ONLINE_ROOM_MOD_KEYS` keep shared terrain and places identical for everyone (`onlineLane.js:87-140`).
9. **Tests for landmarks and critters pass** (`node --test tools/landmarkMarks.test.mjs tools/landmarkSites.test.mjs tools/critters.test.mjs`: 15/15). `node tools/worldBudgetCheck.mjs` is within budget.

---

## 3. Findings

Severity: High (wrong or harmful in normal play), Medium (a clear gap in the area's purpose), Low (clarity, drift).

### WORLD-01 Cromwark and Eltheric danger text does not match the rules
- **System:** wild zones (reach of Cromwark, Eltheric Ocean).
- **Files:** `src/world/wildZone.js:331,334,380,398-415`; `src/world/wild/cromwark.js:3-8,16-21,62`; `src/world/wild/cromwarkRoster.js:3-14,47-58`; `src/characters/exteriorFoes.js:306-309`; `src/world/wild/etherWild.js:62-65`.
- **Evidence:** The Cromwark entry line and chip tip say foes are "four times as strong, stronger toward the heart" and that from the Passes "a purple haze makes them hit harder every minute" (`wildZone.js:331,334,380`). In code, `applyWildFoe` returns before any multiplier when `cromwarkPeace` holds (`wildZone.js:402`), `CROMWARK_ON` is true (`cromwark.js:3`), the haze is disabled (`HAZE_ENABLED = false`, `cromwark.js:7`), and `foeDamageMult` returns 1 inside the reach (`cromwark.js:62`). Cromwark creatures carry fixed health 100-300, not scaled to level (`cromwarkRoster.js:3-14,52`), and Cromwark elites are promoted with `checkLevel: false` and no Renown check (`exteriorFoes.js:308-309`; chance 5-26%, `cromwarkBlight.js:6`). The Ether entry line says "four times as strong" while the ring tiers give x5 to x8 health within the bound (`wildZone.js:18,409`; `balance/foes.js` PLACE), and ring crossing lines name only the loot bonus (`wildZone.js:22`).
- **Player impact:** Players are told about a haze and a x4 rule that do not exist in Cromwark, while the real hazard (unscaled 100-300 HP creatures, packs up to 25, elites with no Renown gate, giants x10 health) is not described. For a low-level character this can be an unannounced wall (**unverified** in play).
- **Root-cause solution:** derive the words from the rules. Add a small pure function in `wildZone.js` (beside `wildRingBonus`) that reads `cromwarkPeace`, `HAZE_ENABLED` (export it), `WILD_FOE_HEALTH_MULT x wildRingTier` and the bound, and builds the enter, chip and ring texts from it; for Cromwark, say "Rodney's creatures do not weaken for newcomers" and the encounter cap. Separately decide whether Cromwark elites should respect `eliteRenownOpen()` (one condition in `exteriorFoes.js:308`).
- **Dependencies/risks:** `t()` keys change: run `node tools/l10nExtract.mjs`. Changing elite gating changes Cromwark difficulty; owner decision.
- **Verification:** unit test of the text builder against the switches; walk into ring 1 and ring 2 with a level 3 character and read the lines.
- **Severity:** High (wrong safety information).

### WORLD-02 The default world map does not show landmarks or found bosses
- **System:** 3D World Map.
- **Files:** `src/ui/worldMap3d/worldMapMarks.js:20-110`, `worldMapLayers.js:44,58,67,74,78`; `src/scenes/world.js:4888`; `src/ui/landmarkMapMark.js`.
- **Evidence:** The held map and travel map paint `landmarks` (`heldMap.js:749`, `travelMapWindow.js`), and the host already passes `landmarks: withBossMarks(...)` in the deps both maps share (`world.js:4888`; `worldMapDoor.js:46,67`). No file under `src/ui/worldMap3d/` reads it. The 3D map is what the travel key opens first by default (`features.js` `world-map-3d`).
- **Player impact:** The one reward a landmark gives (its mark) is missing from the map players open most. Sir Aldric's found site is also missing there.
- **Root-cause solution:** read `deps.landmarks` in `worldMapMarks.js` as a `landmark` mark type (not news, like `poi` in `NOT_NEWS`, `:29`), add its label, colour and icon in `worldMapLayers.js`, group it as `other` (or a new `places` chip) in `worldMapEvents.js`.
- **Dependencies/risks:** none beyond the 3D map; marks are already computed.
- **Verification:** reach a landmark (or set a mark in a save), open V, see the mark; `node tools/uiCheck.mjs`.
- **Severity:** Medium.

### WORLD-03 Off-road exploration is dominated by generic cloned dungeons
- **System:** spawned dungeons (online).
- **Files:** `src/world/spawnedDungeons.js:10-14,42-46,97-129,142-149`; `src/world/overworldSpawns.js:104-160`.
- **Evidence:** About 29% of dry, road-free land pixels hold a spawned dungeon; 91,210 candidate pixels against 15,048 classic locations (script). Each is a clone of a small classic dungeon picked by hash, named `<template name> (px,py)`, one in four "Elite". It is announced only once the player is already in its pixel.
- **Player impact:** Leaving the road almost always yields a dungeon, which makes dungeons common and anonymous, and the coordinate names read as debug text. Hand-placed places (landmarks, forts, POIs) are diluted (**unverified** as a player perception; the density is verified).
- **Root-cause solution:** give spawned dungeons a deterministic regional name (the pattern of `landmarkNames.js` `naturalName`, keyed by region and climate) and drop the coordinate suffix from the shown name; optionally lower `SPAWN_CHANCE` or pick templates by climate. Keep the hash, map id and ledger unchanged so saves and the relay keep working.
- **Dependencies/risks:** names may be read by quest placement or saved discovery rows (`discoverLocation` stores `locationName`); check readers of `loc.name` for spawned rows before changing. Density change alters mine and landmark siting, which exclude spawn pixels (`mineSites.js:24`, `landmarkSites.js:72`): changing `SPAWN_CHANCE` moves landmark and mine sites. Keep the chance; change only names in a first PR.
- **Verification:** node test over a few pixels: same name twice, no "(", region word present; online walk off road.
- **Severity:** Medium.

### WORLD-04 Landmarks carry no content past the sight, though their blockers are gone
- **System:** landmarks.
- **Files:** `landmarkTable.js:22-39`; `landmarkMarks.js:78,98`; spec `:27-30,87-92`.
- **Evidence:** On reaching a landmark the game says only its name (`landmarkFoundText` = `'{name}'`, `landmarkMarks.js:78`). There is no readable text, Info target or lore line except Sir Aldric's carving at the Beacon. The spec deferred "journals, ... hidden treasure, secret entrances, folklore encounters" and the landmarks that "need carved ground, rivers or waterfalls" or "forest work" (`:29-31,87-92`). Rivers, cliffs and wild forests have since shipped (GUIDE rows for `rivers`, `wild-forests`; `features.js:549,578`).
- **Player impact:** A rider turns off the road for a giant sword and learns its name and nothing else; the second visit has no reason.
- **Root-cause solution:** add a `lore` field per landmark row and show it with the name on first reach; add an Info target at the rest spot that reads it (the bestiary carving target is the precedent, `src/bestiary/kitTargets.js`, `plaque.js`). Then schedule the later-wave landmarks now that rivers and forests exist.
- **Dependencies/risks:** text through `t()`; spec anti-goal: no counter.
- **Verification:** `tools/landmarkTable.test.mjs` extended to require `lore`; reach the Bridge of Kings.
- **Severity:** Medium.

### WORLD-05 Discovery state is split across five stores and two kinds of place cannot be discovered
- **System:** discovery.
- **Files:** `src/maps/discovery.js:124-136`; `landmarkMarks.js:13,25-36,102-106`; `src/bestiary/bossFound.js`; `src/systems/livingWorld/hideouts.js:349-372`; `src/poi/poiLaw.js:183-189`, `poiHost.js:541-548`; `src/ui/mineMapMark.js:14-33`.
- **Evidence:** Classic locations, landmarks, bosses, hideouts each keep their own "known" set, with their own finder and their own map painter. POIs are either always marked or never (`marker.show` boolean); mines are all marked from the first frame.
- **Player impact:** No consistent rule for "what is on my map and why"; places made in the World Builder cannot reward finding them with a map mark.
- **Root-cause solution:** the framework in section 4: one mark store with namespaced ids, one finder, one mark painter used by all three maps, and `marker.reveal` for POIs.
- **Dependencies/risks:** save migration of the `Landmarks` record (read-compatible, ids gain a prefix); POI law change needs the account service to accept the new key (`poiLaw.js` is shared).
- **Verification:** node tests for the store and finder; an online POI with `reveal: 'found'` appears on all three maps only after reaching it.
- **Severity:** Medium.

### WORLD-06 Regional identity rests on climate; regional hooks exist but are unused
- **System:** encounters, quests, bestiary.
- **Files:** `src/characters/encounters.js:2,50`; `src/bestiary/swaps.js:14-20`, `bestiaryLaw.js:55,254-259`; `src/quests/files/RQ*.js`; `contentOff.js:98-102`.
- **Evidence:** Wild encounter tables are chosen by climate only (`encounters.js:2,50`). The bestiary swap rule supports `places.region` (`swaps.js:19`) but neither kit enemy uses it (`magebreaker-sentinel.js:49-53`, `rattler.js:27-31`). Regional quests exist for 4 of 46 land regions (40 files: RQAK, RQDF, RQSE, RQWR). Distinct regions beyond climate: Wrothgarian (Cromwark), Bantha (jungle), and the 8 regions holding a built landmark.
- **Player impact:** Two woodland regions play the same apart from names, levels and natural-wonder names.
- **Root-cause solution:** use the existing hooks: region-scoped bestiary swaps (data files only), region-themed loot or shrine blessings (WORLD-08), regional quests for the next regions through the same file format.
- **Dependencies/risks:** content work; each bestiary file is switchable in `BESTIARY`.
- **Verification:** `node tools/bestiaryCheck.mjs`; staff `/spawn`.
- **Severity:** Medium.

### WORLD-07 Hand-written quests never send players into the wilds' own places
- **System:** quests.
- **Files:** `src/quests/compile.js:13,119-123`; `src/quests/files/RQ*.js`, `LG*.js`.
- **Evidence:** Place kinds used by the regional and Legend files: `building` 40, `local` 34, `remote` 13 (of which `remote dungeon` 5). The compiler emits classic QBN `Place` lines (`compile.js:119`), which address towns, buildings and classic dungeons only. No quest can name a landmark, fort, mine, POI or hideout as a destination. The two regional quests that use the wilds ask for "five wild plants, anywhere" (`RQDF03.js:72-78`, `RQSE10.js:64-66`).
- **Player impact:** The 10 landmarks, 224 forts and the POIs are not woven into any story beyond the fort quests' own mod.
- **Root-cause solution:** a quest cast kind `site: 'landmark <id>'` (and later `poi <id>`) compiled to a quest-side action family (the `vamp` lines in `src/systems/vampire/vampireActions.js` are the precedent for custom lines) with a "reach site" objective fed by the shared finder of section 4.
- **Dependencies/risks:** touches the quest machine bridge; one regional quest as the proving case; `tools/questCheck.mjs`, `questWalk.mjs`.
- **Verification:** a test quest reaches the Eternal Beacon and completes.
- **Severity:** Medium.

### WORLD-08 Wild rewards are generic; shrines do nothing
- **System:** WoD sites, camps.
- **Files:** `src/world/wodSpawner.js:95-97`; `vendor/world-of-daggerfall/locations.json` (prefab list); `src/characters/campEncounters.js`.
- **Evidence:** WoD loot is a random pile record 0..47 on about half the rolls. One shrine prefab serves every shrine and roadside shrine entry; no activation code for it was found (`grep -i shrine src/world/wod*.js` returns nothing). The only place-bound unique in the wilds is Sir Aldric's sword (plus Duke Vocco's sword in the fort quests).
- **Player impact:** Wandering pays in fights and generic loot; little is memorable.
- **Root-cause solution:** give WoD shrines a once-a-day blessing through an existing service (temple blessing logic, `src/guilds/guildServices.js`) keyed by the region's deity, and let a WoD loot pile roll from a region or climate table.
- **Dependencies/risks:** WoD sites are shared in a room (`wodShared.js`); a blessing is per player and needs no relay.
- **Verification:** activate a roadside shrine twice in a day.
- **Severity:** Low.

### WORLD-09 Docs disagree with the code on world defaults
- **System:** documentation.
- **Files:** `docs/GUIDE.md:66,115,117,183,206`; `src/ui/worldMap3d/worldMapEvents.js:8`.
- **Evidence:** GUIDE says atmosphere is "OFF unless `?atmo=on`" (`:183,206`); the code turns it on for the Enhanced sky unless `?atmo=off` or the pref is off (`atmosphereHost.js:21,34`; `features.js:367`; CHANGELOG 2026-12-03). GUIDE says Forts of Daggerfall is "off by default" and its quests "off" (`:115,117`); `modSettings.js:141` defaults it on, `onlineLane.js:102` forces it on online, `contentOff.js:125` has the quests on (CHANGELOG 2026-12-13). GUIDE says `world.js` has 35k lines (`:66`); it has 9,240. `worldMapEvents.js:8` calls a map pixel 0.5 km; it is 819.2 m, so "near" (80 px) is about 65 km.
- **Player impact:** none directly; misleads anyone auditing or planning (this audit's brief listed atmosphere as off).
- **Root-cause solution:** correct the GUIDE rows and the comment.
- **Verification:** read-through.
- **Severity:** Low.

### WORLD-10 No frame probe scene covers the wilds, where most new cost lives
- **System:** performance verification.
- **Files:** `tools/frameProbe.mjs:21-26`; CHANGELOG 2026-12-11 to 2026-12-13.
- **Evidence:** The probe's scenes are four towns and a coast. Recent heavy additions are outdoors: forts with garrisons (2026-12-13), wild forests, rivers, rock formations, landmarks with a far pass, life in the air. CHANGELOG notes hitches crossing into new land (erosion tiles, 2026-12-11) and a river map freeze at startup, both fixed after the fact.
- **Player impact:** regressions in the wilds are found by players.
- **Root-cause solution:** add `wilds` (open woodland at noon), `fort` (next to a garrisoned fort) and `landmark` (Eternal Beacon at night, so its light and the far pass both run) to `SCENES`, using the same `?world&region=..&loc=..&shot&play&fps&tod=` form.
- **Dependencies/risks:** needs a `loc` near each target; Privateer's Hold is near the Beacon (`landmarkTable.js:34`, anchor 109,158 vs 88,166), **unverified** as close enough to be in view.
- **Verification:** `ARENA2_PATH=... node tools/frameProbe.mjs wilds fort landmark`, then `node tools/frameAb.mjs` against a later run.
- **Severity:** Medium.

### WORLD-11 The held map's event overlays cannot be filtered
- **System:** held parchment map.
- **Files:** `src/ui/heldMap.js:708-754,1446-1500`; `src/travel/travelMapState.js:4`.
- **Evidence:** About 25 overlay kinds (raids, stars, engines, festivals, POIs up to 256, bounties, revenants, lodes, quests, travellers, giants, remains, landmarks, court posts, crows, locks, flames, influence, blight, marches, elite dungeons). The key filters location groups and mines only. The 3D map gained chips and layers on 2026-12-12; the parchment map did not.
- **Player impact:** busy areas read as clutter on the parchment map (**unverified** visually).
- **Root-cause solution:** reuse the 3D map's `eventGroup` (`worldMapEvents.js:21-24`) as the held map's overlay filter, so both maps share one grouping.
- **Severity:** Low.

---

## 4. A discovery framework built from what exists

### 4.1 Principles (from the owner's landmark spec)

- A discovery is a **memory, not a score**: a mark, a name, a line of lore, the day it was found. No "x of y", no achievement bar (spec `:36`).
- The world is the same for everyone (hash or server data); what a character knows is theirs.
- Danger and reward are told before they hit.

### 4.2 The pieces, and where each already exists

| Piece | Exists as | Generalise to |
|---|---|---|
| **Site list** | `landmarkSites.now()` (hash-sited, `landmarkSites.js`), POI feed entries (`poiHost.marks()`), bestiary wild sites (`arena.js` `site.wild`), fort keeps (classic map rows), hideouts | A `Discoverable` shape: `{ id, kind, name, px, py, x, z, reach, lore?, reveal: 'reach' \| 'clue' \| 'always' }`, with namespaced ids `lm:sword`, `nat:3:1`, `poi:<id>`, `boss:<slug>`. |
| **Finder** | `createLandmarkFinder` (step-segment test every 250 ms, teleport guard, `landmarkMarks.js:85-100`) | Same function over the merged list. |
| **Store** | `Landmarks` mod save record `{ id: day }` with an id regex (`landmarkMarks.js:13,25-36,102-106`) | One record `Discoveries` reading the old `Landmarks` record on load (ids without a prefix become `lm:`), plus a second state `heard` for clue-revealed sites. |
| **Clues** | bestiary clue kinds `rumour`, `npc`, `book`, `landmark` carving (card `bestiary-clues`); hideout rumours (`hideouts.js:80`) | A clue sets `heard`; a heard site draws a faint "rumoured" ring on the maps; reaching it sets `found`. |
| **Map mark** | `paintLandmarkMarks` on held and travel maps (`landmarkMapMark.js`); `withBossMarks` (`world.js:4888`) | One mark list fed to all three maps (WORLD-02). |
| **Reward** | POI server settlement with `once_per_char` (`poiLawV2.js:70`, `/v1/poi/event-claim`); bestiary rewards and plaques (`/v1/bestiary/claim`, `/plaques`) | Optional per site, always server-settled; the framework itself grants nothing. |
| **Authoring** | World Builder (`tools/poi-editor/`) and approval flow; landmark table rows; bestiary data files | POI `marker.reveal: 'always' \| 'found'` and an action `mark_found` added to `POI_ACTION_KINDS` (`poiLawV2.js:73`), so a builder can make a hidden glade that appears on the map when entered (`enter_area` trigger, `:71`). |

New code would be one pure leaf (`src/world/discovery/discoveryLaw.js`: shapes, id rules, store read and migrate) and one host module wired by `bootWorld` in a line or two, per the host-size rule. Lore text through `t()`.

### 4.3 Representative slice: the Daggerfall region

Use **Daggerfall** (region index per `REGION_NAMES`) as the one region to build the framework on end to end:

- It is where characters start (Privateer's Hold is a named landmark place, `landmarkTable.js:34`).
- It already holds every ingredient: two built landmarks (the Bridge of Kings, `:28`, and the Eternal Beacon, `:31`), the only hidden boss and its full clue chain at the Beacon, ten regional quests switched on (`contentOff.js:98`), the most forts of any region (32, `sites.json`), WoD camps, ruins and shrines, raids and Engine Falls.
- Its size is workable: 13,775 land pixels, 1,331 classic locations, 52 mine pixels, about 3,800 spawned-dungeon candidates (script).
- The frame probe's `town` scene is already Daggerfall city (`frameProbe.mjs:22`), so a wilds scene nearby fits.

The slice: lore on both landmarks and Privateer's Hold; Beacon and Bridge on the 3D map; one World Builder POI with `reveal: 'found'`; one regional quest (an RQDF file) using a `site` cast to the Bridge of Kings; region-scoped bestiary swap for one Daggerfall wild foe; shrines blessing by Daggerfall's temples. The Alik'r Desert (two landmarks, 20 forts, 501 mine pixels, its own climate and regional quests) is the natural second slice to prove the framework is not Breton-specific.

---

## 5. Top 5 improvements (one PR each, ranked by benefit against complexity and risk)

1. **Landmarks and found bosses on the 3D World Map** (WORLD-02). Files: `src/ui/worldMap3d/worldMapMarks.js`, `src/ui/worldMap3d/worldMapLayers.js`, `src/ui/worldMap3d/worldMapEvents.js`. Uses the deps the host already passes (`world.js:4888`). Small, client only, no save or wire change. Check with `node tools/uiCheck.mjs` and a marked save. CHANGELOG line.
2. **Truthful danger text for Cromwark and the Eltheric Ocean** (WORLD-01). Files: `src/world/wildZone.js` (a text builder beside `wildRingBonus`, export of the haze switch from `src/world/wild/cromwark.js`), `src/world/wild/etherWild.js`, `locales/en/Port_Strings.csv` via `node tools/l10nExtract.mjs`; a node test in `tools/`. Elite gating in `src/characters/exteriorFoes.js:308` as a separate, owner-approved follow-up.
3. **Frame probe scenes for the wilds** (WORLD-10). File: `tools/frameProbe.mjs` (`SCENES`: `wilds`, `fort`, `landmark`). Tooling only, zero player risk; gives a baseline before items 4 and 5 add outdoor content.
4. **Landmark lore and an Info target at each rest spot** (WORLD-04). Files: `src/world/landmarks/landmarkTable.js` (a `lore` field), `src/world/landmarks/landmarkMarks.js` (found text with lore), `src/world/landmarks/landmarkPixel.js` (the Info target, following `src/bestiary/kitTargets.js` and `plaque.js`), `tools/landmarkTable.test.mjs`. Natural wonders get a short line from `landmarkNames.js`. Client only; text through `t()`.
5. **POI "found" markers on the shared discovery store** (WORLD-05, section 4). Files: new `src/world/discovery/discoveryLaw.js` (store, ids, migration from `Landmarks`), `src/world/landmarks/landmarkMarks.js` (delegate to it), `src/poi/poiLaw.js` (`MARKER_KEYS` gains `reveal`), `src/poi/poiHost.js` (`marks()` filters by found), `tools/poi-editor/` (the field), wiring line in `src/scenes/world.js`. Needs the account service to accept the key (shared law), so a server update; codex card `poi-runtime-and-world-builder` updated.

Next after these: regional names for spawned dungeons (WORLD-03, `src/world/spawnedDungeons.js`, names only), the quest `site` cast (WORLD-07), region-scoped bestiary swaps and shrine blessings (WORLD-06, WORLD-08), the GUIDE corrections (WORLD-09, a docs-only PR that can go any time).
