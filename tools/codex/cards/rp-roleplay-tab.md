---
slug: rp-roleplay-tab
title: "The Roleplay Tab of the Escape Menu"
domain: ui
kind: overview
files:
  - src/ui/rp/roleplayPane.js
  - src/rp/rpChat.js
  - src/ui/chatPanel.js
  - src/ui/enhancedMenu.js
  - src/ui/pauseDoor.js
  - src/net/onlineSessionWorld.js
routes: []
tables: []
related:
  - rp-talk
  - rp-profile-who-you-are
  - rp-rolls-checks-contests-fortunes
  - written-world-overview
  - rp-storyteller-tools
invariants:
  - "Every button sends the chat line its command would, through the chat box's own `onSend` (`rpRun`), so the tab and the chat box cannot disagree."
  - "The chat box binds its API with `bindRpChat` when it is made; before that (offline) the buttons are disabled and the tab says to go online."
  - "A section whose feature is switched off in `contentOff.js` is left out of the rail."
traps:
  - "`/rp <text>` is already the green roleplay line; the tab opens with `/roleplay`."
  - "A button whose answer is a chat line hands the menu off and opens the chat box; a window-opening one hands off only."
tags:
  - rp
  - pause-menu
  - social
---

# The Roleplay Tab of the Escape Menu

`PAUSE_TABS` in `enhancedMenu.js` carries `roleplay` between Family and Tutorials. `pauseRoleplay` draws
`roleplayPane.js` with the menu's `el`, `pxDivider`, and `handoff` door. In the Classic skin, `/roleplay` opens the
enhanced overlay at that tab (`pauseDoor.js` routes `at: 'roleplay'` like `quests`).

**Sections** (rail on the left): My character (story, RP status, voice and language, rumour opt-out), Gestures (every
`EMOTES` verb, aimed with an optional name, plus say, do, say quietly, shout, OOC), Dice and fate (`/check`,
`/contest`, `/roll`, fortune), Writing (notes, players' books), Scenes (`/beacon`), Friends and chat (the chat drawer's
Online, Friends, Party, and Letters through `showDrawer`, mailbox, find, block list, rules, help), and Storyteller
(`/npc`, `/scene`, `/sound`, `/music`, `/handout`).

`rpChat.js` holds the bound chat API: `run(line)` calls `onSend(log.active, line)`, and `showDrawer(tab)` opens the
drawer on a tab (or the Letters view).
