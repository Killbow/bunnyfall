---
slug: town-find-box
title: "Town Find Box and Legend: Finding Places by Name or Kind on the Town Map"
domain: world
kind: subcard
parent: town-click-to-go
files:
  - src/ui/townFind.js
  - src/ui/townSheet.js
  - src/ui/inkTown.js
  - src/ui/heldMap.js
routes: []
tables: []
replacesBible: []
related:
  - town-click-to-go
invariants:
  - "A sheet with `search` and `legend` (only the town sheet) gets the held map's find box and legend row through `_ownChrome`; leaving it empties the box, forgets the matches and restores the travel placeholder."
  - "`townFindRows` lists every named place under its shown name plus its kind words, and every shop, temple, tavern, guild hall or palace not named yet under its kind label alone (`known: false`). Residences are never found by kind."
  - "`townFind` keeps rows where each typed word starts some word of the row, nearest to the player first, at most `TOWN_FIND_MAX`."
  - "Picking a result pans without zooming, keeps a pulsing ring on it, and calls the sheet `pickBuilding`, so the click-to-go menu opens; a place not named yet is called `the <kind>`."
traps:
  - "Enter in the box presses the first result and must `preventDefault`: the menu takes focus at once and the same key would press its first row (Walk to)."
  - "Kind words live in `KINDS` in `townFind.js`; a new building type needs a row there to be found by kind."
  - "Matches are drawn in `TOWN_FIND_INK` (the water pen) so they read apart from quest rings and the teal tracking ring."
dfu: []
tags:
  - towns
  - navigation
  - search
  - legend
---

`src/ui/townFind.js` holds the pure index and matching. `townSheet.js` exposes `search(query)` (rows for the held map list, each with `pt` and `pick`), `clearFinds(all)` and `legend()`, and passes `finds` to `paintTownOverlay`, which rings each match and the picked place. `heldMap.js` routes the box input to the sheet when it has `search` and renders the legend rows as dots, filled for quarters and outlined for marks.
