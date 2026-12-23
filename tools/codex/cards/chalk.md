---
slug: chalk
title: "Chalk: Words Players Write on Walls and Floors"
domain: multiplayer
kind: subcard
parent: written-world-overview
files:
  - src/net/chalkLaw.js
  - server-account/src/chalk.js
  - server-account/src/routes/chalkRoutes.js
  - server-account/migrations/0278_chalk.sql
  - src/written/chalk.js
  - src/written/chalkArt.js
  - src/written/chalkCommand.js
routes:
  - "/v1/chalk/here"
  - "/v1/chalk/write"
  - "/v1/chalk/rub"
  - "/v1/chalk/report"
tables:
  - chalk_marks
  - chalk_reports
replacesBible: []
related:
  - written-world-overview
invariants:
  - "A mark is kept by relay room (the note rooms: `noteRoomOk`, so no town:, duty, dusk or other private rooms) with its spot in that room's wire frame; its normal and turn are in scene axes, since every room's wire frame is the scene's shifted and scaled, never turned."
  - "Outdoors the read asks the room and up to three neighbouring world cells near the player (chalkRoomsHere), at most four rooms; the service answers the CHALK_READ_MAX marks nearest the reader."
  - "Past CHALK_PER_PLAYER a write rubs out the writer's oldest in the same batch; marks lapse after CHALK_KEEP_S and are swept on writes."
  - "Writing needs a linked, unmuted account; the words pass textCaught. Keepers (staff, /dm roles) rub out any mark and see hidden ones; CHALK_REPORTS_HIDE credible reports hide a mark (chalk_reports, not written_reports)."
  - "Each host draws chalk with drawChalk(renderer) right after its blood marks (sceneFrame.js, worldModes.js dungeon and interior)."
traps:
  - "Wire x/z outdoors are native units (40 to a metre) while y is metres: never carry a direction through onlineToScene."
  - "A mark's texture is uploaded as archive 'chalk', record = its id; free() releases it when the mark leaves draw range."
dfu: []
tags:
  - rp
  - chalk
---

# Chalk

`/chalk [colour] [big] <words>` writes where the crosshair meets a wall or the ground within CHALK_REACH_M (collider `surfaceHit`). On a wall the words stand upright; on a floor their top points away from the writer, on a ceiling toward them (`chalkFrame`). The picture is the italic text face on a canvas, grained (chalkArt.js), drawn as a decal picture lit like its surface. Others see it on their next read (every CHALK_REFRESH_MS). `/chalk who`, `/chalk rub`, `/chalk report` act on the mark under the crosshair (`rayQuad`). Switch: `chalk` in contentOff.
