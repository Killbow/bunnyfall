---
slug: quest-files-party
title: "Quest Files in a Party: Credit and Group Talk"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/partyCredit.js
  - src/quests/groupTalk.js
  - src/quests/partyWire.js
  - src/net/wire.js
routes: []
tables: []
replacesBible: []
related:
  - quest-files-conversations
  - online-coop-party-quest-trade-and-ally-cast
invariants:
  - "Each member plays their own copy; an objective one member finishes is credited to every copy at that same stage (`qo` words in the hub's `qf` frame, `qfBody` in `src/net/wire.js`)."
  - "A protect objective is never credited from outside: each copy watches its own."
  - "A group conversation step moves on when every joined member has picked, or after `CONVERSATION_WAIT_S = 30` seconds, when a silent member takes the neutral reply."
  - "A reply marked `party` is taken only when every joined member agrees on it; then every copy records the same choice."
traps:
  - "Members join a conversation only within `CONVERSATION_JOIN_M = 10` m of the opener and holding the quest at that stage; a member who disconnects is dropped from the wait, and when the host goes silent the others go on alone `HOST_GRACE_S = 10` seconds past the wait."
dfu: []
tags:
  - quests
  - quest-files
  - party
---

`src/quests/partyWire.js` connects quest files to the party link once per link (`src/net/onlineWorld.js` calls `wireQuestParty`). Objective credit goes out when one of my copy's objectives latches and comes in for every copy at that stage (`partyCredit.js`).

`src/quests/groupTalk.js` holds a conversation for the party in one shared window: the member who opens it is its host, and each other member walks their own conversation on their own copy, so choices land in every copy's `quest.qs`.
