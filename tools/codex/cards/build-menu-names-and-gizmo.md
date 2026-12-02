---
slug: build-menu-names-and-gizmo
title: "Build Menu: Piece Names, Groups, the Gizmo Hold and the Home Pieces"
domain: world
kind: subcard
parent: homes-camps-guilds-and-territories
files:
  - src/homes/decorNames.js
  - src/homes/decorNameRows.js
  - src/homes/decorGizmo.js
  - src/homes/decorHold.js
  - src/homes/decorHoldHost.js
  - src/homes/decorPlacer.js
  - src/homes/decorTool.js
  - src/ui/decorPanel.js
  - src/world/homeDecorModels.js
  - src/world/homeDecorArt.js
  - src/world/homeDecorMore.js
  - src/world/homeDecorMoreArt.js
  - src/world/redLanternDecor.js
  - src/homes/decorWallStop.js
  - src/world/decorMeshKit.js
routes: []
tables: []
replacesBible: []
related:
  - home-decorator-lists-writes-and-doorways
  - royal-caravan-furnishing
invariants:
  - "Every offered piece is named by hand in `DECOR_NAME_ROWS` ([name, group, also]); a key without a row keeps its numbered name and a group from its kind. A player's own rename still wins. Groups are menu-only: `kind` keeps every rule."
  - "`decor.name.*` and `decor.group.*` rows are seeded in Port_Strings.csv; l10nExtract keeps them though the keys are built."
  - "Interact places at once and never holds the cursor. A left click holds the piece under the gizmo: gold arrows slide, the violet ring turns, the teal arrow raises, the rune sizes (half rate). Snap is the grid toggle, Shift is fine. Drags stop at walls (`decorWallStop.js`), wall pieces too."
  - "Every way out of the hold (place, Escape, Back, blur, ending) releases the cursor once; Escape needs a click to look again."
  - "Home pieces are models `991850`..`991862` (archive `99185`) and `991863`..`991886` (archive `99186`, as are the Red Lantern pieces `991887`..`991892`), registered at boot (`registerBuiltDecor`), at the size price. The canopy and linen beds sleep, the hearth is a fire (`decorUse.js`), the chest stores."
traps:
  - "The projection is mirrored in x: world +x is screen left. A drag test along +x reads backwards."
  - "Mount pieces slide by the nudge along `placer.mountFrame().right`; number keys still skip mounts."
dfu: []
tags:
  - decorator
  - build-menu
---

The build menu leads with groups (Seating, Hearths and fires...), searches names and `also` words, and shows each
piece's size. Placing is aim, click, drag: the hold draws in the interior pass (`worldModes.js`) and for yards in
`airFrame.js`. Touch enters the hold with Preview; a finger on a handle drags.
