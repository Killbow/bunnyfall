---
slug: bestiary-boss-receipts
title: "Bestiary kit: relay boss sites, kill tally and z1 receipts"
domain: multiplayer
kind: subcard
parent: bestiary-hidden-bosses
files:
  - server/src/world/bossSite.js
  - server/src/message/frames/bw.js
  - server/src/message/frames/bk.js
  - src/net/bestiary/bossWire.js
  - src/net/bestiary/bossRoom.js
  - src/net/bestiary/bossReceipt.js
  - src/net/onlineFrames/boss.js
  - src/bestiary/bossWiring.js
  - src/bestiary/bossClaims.js
  - server-account/src/bestiary.js
  - server-account/migrations/0256_bestiary_bosses.sql
routes:
  - /v1/bestiary/claim
  - /v1/bestiary/plaques
tables:
  - boss_kills
  - boss_claims
  - boss_plaques
related:
  - bestiary-hidden-bosses
  - engine-fall-relay-and-receipts
invariants:
  - "`BossPart` is installed on the relay `Room`. Frames are `{t:'bw', s, w}` (0 look, 1 wake, 2 sends the boss's enemy number) and `{t:'bk', s}` (the owner's kill report); a client speaks them only to a relay at world293 or later (`kitBossOk`) and only from the boss's own room (`bossRoomOk`)."
  - "One woken boss per slug per room, kept in the room's storage (`bossmem`) so a hibernation does not end the fight or a hunter's rest: a second wake is refused `awake`; a wake beyond the arena's edge plus 2 m is `far`; a switched-off or misplaced boss is `off`. The boss sleeps again on the kill, when its owner leaves, or after 45 minutes."
  - "The tally counts a hit on the boss's number (through the shared hit handler) and a Heal cast (effect 10) only while the fighter is in the arena. The owner is credited, and so are party members in the arena at the kill."
  - "Receipts are `z1.<body>.<sig>` (not `b1`, which the cavern boss uses) with exactly `{b, c, s, k, n, exp}`, signed with the relay's receipt key, for 7 days. A credited fighter not in the room has it saved under `bossrc:<account>` and given to them at their next look."
  - "The account service's claim gives a character's first kill `exclusive` spoils (the file's item, trophy and title), a kill a week after its last rewarded one `ordinary`, and `none` inside the week; a replay returns the first spoils, and the plaque keeps the names of its first killers."
traps:
  - "A dungeon's arena center comes from the waker in the room's pose frame (`sceneToOnline`). A wild site's arena center comes from its native spot."
  - "A dungeon boss is numbered by `_ownSeq`, an outdoor one by `seq`: the owner sends `w: 2` once the enemy has one."
tags:
  - bestiary
  - boss
  - relay
  - receipts
---

The client keeps each receipt it is handed (bossClaims.js, `bestiary.claims`) until the account service gives a final response (`/v1/bestiary/claim`, server-account/src/bestiary.js).
