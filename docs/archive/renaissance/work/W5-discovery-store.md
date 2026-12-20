# W5: one discovery store; POIs shown once found (design note)

Roadmap W5, audit WORLD-05. Status: design; nothing built yet. W1 (landmarks on the 3D map) is done.

## What the code does today (checked 2026-12-15)

| What | Store | Read by |
|---|---|---|
| Classic locations, and dungeons found on foot | Core save `snap.discovery`, a map keyed `mapId & 0xfffff` (`src/maps/discovery.js:124-156`, `src/saves/save.js:259,627`). The map data's own discovered flag is also checked (`travelMapWindow.js:248`). | Travel map, Land View |
| Landmarks | Mod vendor `Landmarks`, `{ id: day }` (`src/world/landmarks/landmarkMarks.js`) | Travel map, held map, 3D map, Land View |
| Hidden bosses | Mod vendor `BestiaryFound`, a list of slugs (`src/bestiary/bossFound.js`), merged into the landmark feed as `boss:<slug>` | Travel, held and 3D maps; **not** the Land View |
| Hideouts heard of | `relations.marks.heard` inside mod vendor `LivingWorld` (`src/systems/livingWorld/relations.js`) | Land View only |
| POIs | No found state. Shown when the author set `marker.show` (`src/poi/poiHost.js:544`), else never | Travel, held and 3D maps |

- Mod save data restores per registered vendor only, and drops a vendor's record once it stops registering (`src/saves/modSaveData.js:8-23`).
- No test reads across the stores.

## Proposal

One module, `src/world/discovery/discoveryStore.js`, holds every "found" record as `kind:id → day`:
- `loc:<mapId>`
- `landmark:<id>`
- `boss:<slug>`
- `hideout:<band>`
- `poi:<docId>`

It offers `found(kind, id)`, `markFound(kind, id, day)`, `listFound(kind)` and a version counter. It is saved as a new mod vendor `Discovery`.

1. **Migration without loss.** The old vendors (`Landmarks`, `BestiaryFound`) stay registered as read-through shims.
   - On restore they fold their records into the store.
   - On save they write their kinds back out of the store, so an older client still reads its marks.
   - `snap.discovery` stays the core field for classic locations: the store reads and writes it through `discovery.js`, so classic saves are unchanged.
   - The hideouts stay in `LivingWorld`, mirrored the same way.
2. **One map feed.** `mapFinds()` returns every found place with its kind, name, map point and colour. The travel, held and 3D maps and the Land View all read it. That ends the boss and hideout gaps and the risk of a landmark and its boss drawn twice at one spot (merged by point).
3. **POIs shown once found.** A POI with `marker.show` keeps today's behaviour; it is shown from the start, as its author chose. A new `marker.show: 'found'` value shows it only after the player has stood within its reach once. The reach is checked by the same quarter-second finder as landmarks, generalised to take a list of circles. `poiLaw.js:183-189` accepts the new value.

## Tests

- `tools/discoveryStore.test.mjs`:
  - an old save with `Landmarks` and `BestiaryFound` records restores into the store;
  - a save written by the store reads back in an old client's vendors;
  - `mapFinds` merges a boss and a landmark at the same point;
  - a `found` POI appears only after the finder crosses its circle;
  - the save survives a reload.

## Risks

- Saves are progression data. The shims keep old saves loading, and nothing is deleted.
- The POI law change needs the account service and the editor to accept `'found'`; old clients ignore it, so the marker stays hidden for them.
