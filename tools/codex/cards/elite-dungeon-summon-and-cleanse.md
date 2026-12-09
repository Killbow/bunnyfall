---
slug: elite-dungeon-summon-and-cleanse
title: "Elite Dungeons: Summon, Kill Tally, and Cleanse Claim"
domain: multiplayer
kind: subcard
parent: sifrit-forbidden-one-overview
files:
  - src/systems/eliteDungeons/edFight.js
  - src/systems/eliteDungeons/edFoes.js
  - src/ui/gateBanner.js
  - src/net/eliteDungeonLaw.js
  - server-account/src/eliteDungeons.js
routes:
  - /v1/elite-dungeons
  - /v1/elite-dungeons/summon
  - /v1/elite-dungeons/clear
invariants:
  - "`eliteDungeonClear` refuses with `ed-not-present` unless the account has called `eliteDungeonSummon` for that key, so the client sends a summon request as soon as it sees a living elite Sifrit."
  - "The kill tally counts dead layout defenders whoever killed it, excluding `edSummon` and allied entities, against `edKillsNeeded(total)`."
  - "`edPortalText` is the top-of-screen line (`drawEliteDungeonBanner`, its own slot in `src/ui/gateBanner.js`): defenders left before the rift, then 'rift is open'; none in the court, while she stands, or once cleansed. It reads the same tally as `met`, so a respawn raises it again until `met` latches."
  - "`edLayoutFoes` seeds `wildHallFoes` from the dungeon's `locationId` (or `mapId`), so every client in a room builds the same enemy list."
traps:
  - "The server names one summoner per dungeon and replaces it only after `ED_RESUMMON_S`; any client whose kill tally is met asks again every `ASK_AGAIN_MS` (60 s) while no Sifrit is alive."
  - "A cleanse claim sent before `ED_FIGHT_MIN_S` after the summon returns `ed-too-soon`. The client retries every `CLAIM_RETRY_MS` (15 s) up to `CLAIM_TRIES` (30), even after leaving the court. It registers missing presence on `ed-not-present` and stops on `ed-unknown`."
  - "`edFoeStood` scales health only on the owner's copy (`puppet` false) and scales `damageScale` on every copy."
  - "The cleanser is paid `ED_REWARD_ARGENTS` (5) Imperial Argents through `eventStrikeStatement` in `marks.js`, which needs the claim's `event_pay` row. A guest, or `MARKS_OPEN` off, is paid nothing and the dungeon is cleansed all the same. The clear route must pass `env`."
  - "A window opens every `ED_BATCH_S` (6 h) with `ED_BATCH_MIN` to `ED_BATCH_MAX` (1 to 2) dungeons, at most `ED_ACTIVE_MAX` (16) standing. A window whose slots an older row holds raises nothing."
tags:
  - elite-dungeons
  - sifrit
  - account
---

# Elite Dungeons: Summon, Kill Tally, and Cleanse Claim

An elite dungeon is a daily site whose hall holds an elite Sifrit and a set of stronger enemies. `src/systems/eliteDungeons/edFoes.js` builds the enemy list and scales it, and `src/systems/eliteDungeons/edFight.js` runs the fight on the client.

The account service in `server-account/src/eliteDungeons.js` records who summoned the Sifrit and when, through `/v1/elite-dungeons/summon`. A cleanse is claimed through `/v1/elite-dungeons/clear` once enough enemies are dead, and `edKillsNeeded` in `src/net/eliteDungeonLaw.js` sets that count from the room's total.

The server checks the summon record and the minimum fight time before it pays a cleanse, so the client keeps the summon request and the claim retries within the limits below.
