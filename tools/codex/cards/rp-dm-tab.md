---
slug: rp-dm-tab
title: "DM Tab in the Chat Box, and Chat Tabs Players Open and Close"
domain: multiplayer
kind: subcard
parent: rp-storyteller-tools
files:
  - src/rp/storyteller/dmPanel.js
  - src/rp/storyteller/dmLines.js
  - src/rp/rpChat.js
  - src/ui/chatPanel.js
  - src/ui/chatTabs.js
  - src/net/chat.js
  - src/ui/uiPrefs.js
  - tools/dmTools.test.mjs
  - tools/chatTabLast.test.mjs
  - tools/dmNotesServerProbe.mjs
routes: []
tables: []
related:
  - rp-storyteller-tools
  - written-world-overview
  - community-chat-channels-dice-and-emotes
invariants:
  - "The DM tab sends only chat commands, built by `dmLine` and `dmHandoutLine` (dmLines.js), so it can never do more than a storyteller could type. tools/dmTools.test.mjs runs each line back through `parseStoryCommand`."
  - "A handout from the tab is never shortened: over STORY_HANDOUT_MAX the count turns red and the host refuses it."
  - "The chat box holds one extra tab, set by `setChatExtraTab` (rpChat.js). The storyteller host sets it and unsets it on stop. It shows while `storytellerHeld()`: the `storyteller` switch, and the `dev`/`dm` glyph or a grant reported by the beacons list."
  - "ChatLog tabs show when the game wants them (`setShown`) and the player has not closed them (`setClosed`). `setClosed` refuses to close the last shown tab, and the active tab moves off a closed one."
  - "A new chat log opens on the tab in the `chatTabLast` preference, else Local (`openOnLastTab`), never World. Only a tab the player clicks is remembered (`keepLastTab`); tabs the game selects are not."
  - "Closed tabs persist in the `chatTabsClosed` preference. The tab's mode and recent names and sounds persist in `dmMode`, `dmNames` and `dmSounds`."
traps:
  - "The tab's CSS is appended to the chat's own style sheet, also in the popout window. A new style element would trip uiCheck."
tags:
  - rp
  - storyteller
  - chat
  - tabs
---

# DM Tab and Chat Tabs

The + button in the chat box lists Tabs (with ticks, and the DM tab for storytellers) above Channels (`tabMenuRows` in chatTabs.js). In the DM tab, Enter sends in the chosen mode: Narrate, NPC (a Speaker field), Scene, or Note (a Signed field). Handout has To, From and Title fields, a letter box and a button, and the chat input rests. Folding sections play sounds and music and list the notes nearby, from `writtenNotesDesk()`, with Read and Remove buttons.
