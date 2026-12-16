---
slug: questlines-script-authoring
title: "Questline Script Authoring Rules and Act Wiring"
domain: quests
kind: subcard
parent: questlines-arc-overview
files:
  - src/quests/files
  - src/systems/questlines/quests
  - src/systems/questlines/qlActions.js
  - src/systems/questlines/qlLayer.js
  - src/systems/questlines/qlLineRunner.js
  - src/systems/questlines/qlActs.js
routes: []
tables: []
replacesBible: []
related:
  - questlines-offers-couriers-and-line-runner
  - questlines-rewards-tiers-and-gear-offers
  - questlines-service-claims-titles-and-weir-key
invariants:
  - "A taken line's step 1 starts with `start task` and `get item` at start-up, with no courier clock and no courier words. Later steps send their letter with `give pc _letter_ notify`, which the runner paces."
  - "A Place the questlines add, such as `templeArkay`, needs a row in `QL_PLACE_ROWS` in `src/systems/questlines/qlActions.js`, or the place never resolves."
traps:
  - "A step that waits on an act answers an early visit with `_notyet_` (`when _clicked_ and not _act_`, then `clear _clicked_ _notyet_`), so the giver can be asked again; pay only on `_clicked_ and _act_`."
  - "A giver's Person is made fresh in each step's quest, so an unnamed giver in a later step is a new person. `ql name _p_ Given [female|male]` fixes a name and gender."
  - "Questline text names no weekday and counts no years since an event: the Ketch keeps the real week, and the online calendar runs a game year in about a real month."
  - "Act wording must match what `noteAct` counts: `piece-crafted` skips brews and cooked dishes, `revenant-knelt` counts a yield and never a kill, `arena-won` counts only a PvE ladder bout, and `heart-star-held` is a bonus, never a gate."
  - "`breach-closed` is said only for a kill, never for the rite alone, in `src/net/gateClaims.js`."
dfu: []
tags:
  - questlines
  - quest-scripts
  - authoring
  - acts-feed
---

The questlines are quest files, `src/quests/files/QL*.js` (switch `quests.questlines`), translated from the scripts in `src/systems/questlines/quests/`, which stay for reference: edit the file, whose stages keep the script's tasks in the machine's grammar (`quest-files-translator`). A step that waits on play in the world binds an act through `noteAct(kind, n)` in `src/systems/questlines/qlActs.js`.

## Act Wiring

Each act and the code that says it:

- `rite-broken`, `breach-closed` (QLBD03, QLBD04): `src/net/gateClaims.js`
- `elite-foe-slain` (QLCH01): `src/systems/questlines/qlEliteFoe.js` and `src/systems/festival/festivalClient.js`
- `redoubt-taken`, `valkynaz-felled` (QLWR01 to QLWR03): `src/systems/eliteGates/egClient.js`
- `hour-broken` (QLHR02): `src/net/sdClaims.js`
- `arena-won` (QLIA01, QLIA02): `src/arena/arenaBouts.js`
- `star-taken` (QLIF01, QLIF02): `src/net/firmament/firmamentBook.js`
- `gem-socketed`, `piece-reforged` (QLIG01, QLIG02): `src/items/reforge.js`
- `piece-crafted` (QLIP03): `src/net/profBook.js`
- `port-reached`, `cargo-delivered` (QLIS01, QLIS02, QLOC02): `src/systems/naval/harbourOffice.js`
- `ship-struck` (QLIS03): `src/systems/naval/navalHost.js`
- `raid-repelled` (QLIW01): `src/worldEvents/raidingParties.js`
- `revenant-knelt` (QLIW02): `src/revenants/revenantFate.js`
- `serpent-slain` (QLOC03): `src/net/serpentClaims.js`
- `ketch-boarded`, `ketch-cell-banked` (QLSK01, QLSK02): `src/systems/ketch/ketchClient.js`
- `warden-felled` (QLSK03): `src/net/ketch/ketchClaims.js`
- `wyrd-met` (QLTF01): `src/homes/witchesHost.js` and `src/systems/festival/festivalClient.js`
- `star-held`, `heart-star-held` (QLTF01, QLTF03): Starfall, retired (`starfall-retired`)

The vampire quests start from the game, not the runner: QLVA01 by courier from `src/systems/vampire/vitae.js`, and QLVA02 and QLVA03 from `src/systems/vampire/masquerade.js`.