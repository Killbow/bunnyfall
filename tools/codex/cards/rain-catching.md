---
slug: rain-catching
title: "Rain Catching: the Rain Bucket and Distilling Pure Water"
domain: economy
kind: subcard
parent: professions-arc-overview
files:
  - src/net/rainLaw.js
  - src/professions/rainHost.js
  - src/professions/rainArtLaw.js
  - src/professions/rainArt.js
  - server-account/src/profHarvest.js
  - src/net/professionLaw.js
  - server-account/migrations/0277_rain_catching.sql
routes:
  - /v1/prof/harvest
  - /v1/prof/smelt
tables:
  - node_harvests
related:
  - professions-gathering-nodes-and-motherlodes
invariants:
  - "A bucket node is `rain:<x>:<y>:<day>:<id>`, kind `water`, profession `provisioning`, and earns no experience."
  - "The service empties one node once per account, accepts a key day up to `RAIN_KEEP_DAYS` (7) old, and caps `RAIN_CATCHES_PER_DAY` (10) buckets an account a UTC day."
  - "`act.units` must be 1 to `RAIN_BUCKET_HOLDS` (4); the client fills one unit each `RAIN_UNIT_S` (60) s of rain near the bucket."
  - "`distil:water` turns `DISTIL_IN` (2) Rain Water into 1 Pure Water at an alchemy station with no experience."
traps:
  - "node_harvests.kind has a CHECK list: a new harvest kind needs a table rebuild migration like 0277."
  - "The bucket stays in the pack; only its place and fill are kept in app storage, so nothing is minted or removed."
  - "The placed bucket's pictures are stand-in records of archive 38411 (`RAIN_ART_ARCHIVE`): records 0-4 per fill, 5-8 the full bucket's rain loop. The kind swaps its own batch's record through the flat's `pictured` callback, so every record is uploaded when the flat stands."
tags:
  - rain
  - alchemy
  - gathering
  - distilling
---

# Rain Catching

The Rain Bucket (template 604) is sold online beside the Skinning Knife. Used from the pack outdoors, `rainHost.js` sets
it out ahead of the player and keeps its place and fill per character in app storage. The `rain` gather kind stands it
as a node in its pixel and fills it while the player's weather is rain or a storm and the player stays within one map
pixel (not in a dungeon). Emptying it claims `/v1/prof/harvest`; the service in `profHarvest.js` skips every yield
bonus, levy and silver find for `water`. An empty bucket is picked up with no claim.

Distilling is a work recipe (`DISTIL_RECIPES`) on `/v1/prof/smelt`, shown on the Alchemy Station page for everyone and
usable by brew chains. The bucket's art (generated for the project, `public/art/bunnyfall-rain/`) shows its fill and
is also the item's picture (`registerOwnItemImage`). Background: `docs/notes/rain-catching.md`.
