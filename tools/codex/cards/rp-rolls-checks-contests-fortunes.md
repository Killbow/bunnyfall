---
slug: rp-rolls-checks-contests-fortunes
title: "RP Rolls: /check, /contest, and Fortunes"
domain: multiplayer
kind: subcard
parent: community-arc-overview
files:
  - src/rp/rolls/rollLaw.js
  - src/rp/rolls/rpRolls.js
  - src/rp/rolls/rollHelp.js
  - src/rp/rolls/arcana.js
  - src/rp/rolls/fortunes.js
  - src/ui/rp/fortuneWindow.js
  - src/ui/rp/contestPrompt.js
  - server/src/message/frames/rpr.js
  - src/ui/guildServiceWindow.js
  - src/guilds/bunnyServices.js
routes: []
tables: []
related:
  - community-chat-channels-dice-and-emotes
invariants:
  - "The relay rolls every d100 (rollD100 over rand32 with drawBelow); the value rolled against is the value the client reports, read live (liveStat, skillValue), bounded 0..RP_VALUE_MAX = 250, modifier -100..+100."
  - "Stats travel as an index: the 8 attributes (STAT_KEYS_ORDER) then the 35 skills in SKILLS order. Reordering either list breaks old clients."
  - "1-5 always succeeds, 96-100 always fails. A contest ranks critical success > success > failure > critical failure, then the margin (target - roll); equal is a stand-off."
  - "A contest is stored on the room (`_rpContests`, one per challenger, RP_CONTESTS_MAX = 64) for RP_CONTEST_MS = 60 s; only the one asked can answer; a refusal goes to the challenger alone."
  - "The relay stamps account ids on contest frames: `sub` (challenger) and `bsub` (the one asked) on ask and res, `sub` on no. A client that blocked either side shows nothing (RP1 D3; tools/rpBlock.test.mjs, tools/rpSocialRelayProbe.mjs)."
  - "Fortunes: FORTUNE_PRICE = 10 gold, one spread per in-game day per character, saved under mod vendor RpFortunes. Fortunes have no effect on play."
traps:
  - "The `rpr` frame needs relay world282 (RP_ROLL_RELAY_MIN): an older relay closes the socket on it, so the client sends only when `rprOk`."
  - "Checks share /roll's per-socket bucket (rollGate, 1 Hz) on both ends."
dfu: []
tags:
  - chat
  - dice
  - roleplay
  - fortune
---

# RP Rolls: /check, /contest, and Fortunes

**Checks.** `/check <stat> [+/-mod]` (rpRolls.js `parseCheck`, aliases and unique prefixes) sends `{t:'rpr', k:'check', s, v, md}`. `server/src/message/frames/rpr.js` rolls and says it to the room in range through `_sayLine`; listeners print it as an action line in Local.

**Contests.** `/contest <player> <stat> [their stat]` sends `ask`; the relay checks the target is in the room and in range, stores the ask, and says it in range. The one asked gets a card (`contestPrompt.js`) or types `/contest accept|decline`; `ans` carries their live value, and the relay rolls both dice into one `res` line.

**Fortunes.** `fortunes.js` adds row O to the tavern keeper (`bunnyTavernRows`) and a `fortune` hook to every temple (HolyOrder) service popup. `fortuneWindow.js` draws three of the 22 arcana (`arcana.js`) as Past, Present and Future. `/fortune` reopens today's spread and `/fortune share` posts it as a `/me` line.

**Switches.** `rpRolls` and `fortunes` in `src/mods/contentOff.js`.
