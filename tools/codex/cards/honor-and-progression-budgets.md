---
slug: honor-and-progression-budgets
title: "Honor and Progression Budgets: Skill XP Cap, Honor Day Budget, Relay-Seen Raid Kills, Mender Credit (R5.2)"
domain: multiplayer
kind: subcard
parent: online-coop-overview
files:
  - src/party/honorLaw.js
  - src/party/partyWorld.js
  - src/characters/skills.js
  - src/net/wire.js
  - server/src/social/honor.js
  - server/src/social/accounts.js
  - src/net/raidLaw.js
  - server/src/world/raid.js
  - server/src/message/frames/foes.js
  - src/net/eliteGates/egTally.js
  - src/net/eliteGates/egBrain.js
  - tools/combatAudit/netProbe.mjs
  - tools/combatAudit/staProbes.mjs
  - tools/partyHonorProbe.mjs
routes: []
tables: []
replacesBible: []
related:
  - online-party-honor
  - raiding-parties-relay-ledger-and-receipts
  - elite-breach-landed-word-damage-numbers
invariants:
  - "`honorSkillMultiplier(n)` counts at most `HONOR_MATES_COUNTED` (2) teammates, so the multiplier tops out at x`HONOR_SKILL_MULT_MAX` (2.0) instead of growing as 1 + 0.5 n (STA-06)."
  - "The hub sends its own figure as `m` on the `honor` social frame; the client applies the smaller of `m` and its own count. A frame without `m` (an older hub) falls back to the client's capped count."
  - "The Honor bonus adds whole uses to `skillUses`; its fraction carries in `skillUseFrac` (NET-07)."
  - "`withHonorCredit` credits at most `HONOR_POINTS_DAY_MAX` (48) points per account per UTC day (`honorDay`, `honorDayN`); the balance and partial minutes are never lowered."
  - "A raid ledger credits kills only up to `sk`, the raider corpses (raid-tagged `d: 1` records) the relay saw in this cell room's enemy frames, one per `<sender>:<seq>`, at most `RAID_SEEN_MAX` (NET-11). Corpses seen before a ledger opens wait in `_raidEarly`. A ledger saved without `sk` is limited by the rate bound alone."
  - "Elite-gate mender credit (`ht`, the chart's heal column) counts only healers whose cast at the healed member the relay saw within `EG_HEAL_CAST_MS`; an unbacked claim drains nothing (NET-12)."
traps:
  - "A socket reconnect without a reload re-sends old corpses under a new sender id, so `sk` can overcount up to twice; it never undercounts an honest kill."
dfu: []
tags:
  - honor
  - raids
  - elite-breach
  - budget
  - r5
---

# Honor and Progression Budgets

Fix plan R5.2 (13 WP-31) bases the party progression bonuses on what the hub and relay see themselves.

- **Skill XP:** with seven teammates nearby, ten uses used to count as 45; now they count as 20.
- **Honor points:** two idle accounts used to earn 144 points a day; now 48.
- **Raids:** one client could close a raid by reporting kill counts alone; now each counted kill needs a corpse the relay saw.
- **Mender credit:** the healed client's report alone no longer credits a healer.
