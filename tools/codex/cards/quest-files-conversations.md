---
slug: quest-files-conversations
title: "Quest Conversations, Gates, and the Talk Door"
domain: quests
kind: subcard
parent: quest-system-overview
files:
  - src/quests/conversation.js
  - src/quests/talkDoor.js
  - src/quests/talkEnv.js
  - src/quests/portraits.js
routes: []
tables: []
replacesBible: []
related:
  - quest-files-party
  - quest-files-compile
invariants:
  - "A skill gate is shown with its skill and rolled once, seeded by the quest and the node (`seededRoll`), so reopening gives the same result; `gateChance` spreads over `GATE_SPREAD = 25` points."
  - "Standing, item and choice gates hide a reply while unmet."
  - "A character with nothing to say in the current stage opens Daggerfall's own talk directly."
traps:
  - "The quest talk opens first and Daggerfall's talk stays one reply away (Talk about something else), so a character keeps their rumours and directions."
dfu: []
tags:
  - quests
  - quest-files
  - conversation
---

A stage's `talk` holds a tree per speaker; its first node opens the conversation (`openConversation` in `src/quests/conversation.js`). A reply may carry a gate, effects (`choose`, `stage`, `give`, `take`, `gold`, `fight`, `shop`, `moment`) and the node it leads to.

`src/quests/talkDoor.js` is wired by one line where an NPC is clicked: it asks `questTalkFirst` and shows the quest window. `talkEnv.js` gathers what the door needs from the game beside the quest machine.

Portraits (`portraits.js`): a handcrafted character names its picture in the cast (`portrait: true` reads `public/art/quests/<slug>/<symbol>.png`); anyone else shows the face Daggerfall gives the clicked NPC. Every line goes through `t()`.
