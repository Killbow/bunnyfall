---
slug: shadow-hunts
title: "Shadow hunts: roaming hunters round Cromwark, the Hooded Lantern, tracks and repeat spoils"
domain: combat
kind: subcard
parent: bestiary-hidden-bosses
files:
  - src/bestiary/roams.js
  - src/bestiary/huntSpots.js
  - src/bestiary/enemies/shadow-hunter-ysolde.js
  - src/bestiary/enemies/shadow-hunter-harrow.js
  - src/bestiary/enemies/shadow-hunter-maudrey.js
  - src/bestiary/enemies/lightless-shade.js
  - src/bestiary/hooks/shadowHunts.js
  - src/systems/shadowHunts/huntLantern.js
  - src/items/hoodedLantern.js
  - src/net/bestiary/bossRoom.js
  - server/src/world/bossSite.js
  - server-account/src/bestiary.js
  - src/world/wild/nyxShop.js
  - tools/shadowHunts.test.mjs
routes:
  - /v1/bestiary/claim
tables:
  - boss_kills
related:
  - bestiary-hidden-bosses
  - bestiary-boss-receipts
  - bestiary-boss-rewards
invariants:
  - "A hidden boss with `boss.roams` ({ spots, slot }) stands each day at spot `roamOrder(spots.length, day)[slot]`; the day turns at 12:00 UTC (`roamDay`). The three hunters share HUNT_SPOT_POINTS in slots 0-2, so they never share a day's spot."
  - "Client and relay read the day's site through `bossSiteNow(file, nowMs)`; the relay keeps the site in the woken record (`rec.site`), the client in `s.site`, so a fight that crosses the turn stays where it began. `bossRoomOk` accepts today's or yesterday's cell room for a roaming boss."
  - "A roaming boss has no plaque stone and no map mark, and its file may not name `site.wild.plaque` (`boss-roams`)."
  - "The hunters wake at their spot, 20:00 to 04:59, on `uses: 'hooded-lantern'`: huntLantern.js notes the use every exterior tick while the player's light source is a Hooded Lantern (bestiaryKey `hooded-lantern`, minted only by `mintHoodedLantern`)."
  - "`rewards.againS` sets a boss's own repeat lock (1 h to 30 days; the hunters 20 h); the account service's claim reads it through `bossLockOf`, else the week."
  - "First-kill rewards carry no power: the garment (bound, dyed clothing by body) and the keepsake; the hook is shared, so `item(rolls, { slug, gender })`."
traps:
  - "Every spot must stay on a road pixel in rings 1-2, 2 to 6.5 map pixels from a town CROMWARK_REMOVED_SETTLEMENT_IDS keeps; the ARENA2 test checks it. Town names repeat across regions."
  - "Hunt numbers (lantern 5 Dusk Tokens, health 650-800 at level 15, 20 h lock) are placeholders for the owner's review."
tags:
  - bestiary
  - boss
  - cromwark
  - hunts
---

The lantern's words (flame lean, far/near/close, the spot's town) and the tracks (kit orbs every 7 m along a seeded
140 m trail into the spot, by night within 160 m) are drawn through kitDraws, so no host file grows.
