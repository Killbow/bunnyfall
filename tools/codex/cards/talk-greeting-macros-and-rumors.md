---
slug: "talk-greeting-macros-and-rumors"
title: "Talk Greetings, Macro Expansion, Rumor Lifetime, and the Town Overlay Stack"
domain: "world"
kind: "subcard"
parent: "world-arc-classic-port-overview"
files:
  - "src/talk/answerPipeline.js"
  - "src/talk/npcSession.js"
  - "src/talk/talkMacros.js"
  - "src/talk/rumorMill.js"
  - "src/talk/townTalk.js"
routes: []
tables: []
replacesBible: []
related:
  - "world-arc-towns-talk-and-crime"
  - "quests-macros-and-main-spine"
  - "questor-pool-and-nameless-quest-sites"
invariants:
  - "The tone reset (`resetToneSession`, run on click) and the question reset (`startNewConversation`, run when a conversation starts) are separate calls in `src/talk/answerPipeline.js`, and the host must make both."
  - "`greetingNameNPC` is set before the greeting record expands and cleared right after. Set late, the greeting draws a random name. Left set, later expansions inherit it."
  - "In `getNPCGreetingRecord` (`src/talk/npcSession.js`) at greeting index 8, faction rep 6 to 29 matches neither the warm nor the ordinary arm and falls through to the plain reaction ladder."
  - "The `greetingIndex` guard applies only to the reversed ally and enemy tests, as in classic."
  - "A macro named twice in one record evaluates once per `expandTalkMacros` call, so `%fn` names the same person twice. A `|` ends a macro and is swallowed."
  - "An `[undefined]` sentinel is dropped from spoken text only. The other sentinels speak."
  - "The non-quest rumor lifetime `NON_QUEST_RUMOR_TTL_MINUTES` is 43140 classic minutes, not 43200."
  - "`dropOverlay` (`src/talk/townTalk.js`) empties the slot before disposing the window, because dispose can re-enter `closeOverlay`."
traps:
  - "`alreadyRejectedOnce` is tested at the top of `talkToNpc` and again after `getNPCGreetingRecord`, which sets it. A rejection found mid-greeting shows that record's raw tokens in a message box and the window never opens."
  - "`maleName` in `src/talk/talkMacros.js` adds 3547 to the random seed before drawing and subtracts it after."
  - "A window opened by the dispose or callback in `dropOverlay` keeps its own close callback, and `pushOverlay` pushes a suspended entry only for a covered window."
dfu:
  - "Assets/Scripts/Game/TalkManager.cs"
tags:
  - "talk"
  - "greeting"
  - "macros"
  - "rumors"
---

# Talk Greetings, Macro Expansion, Rumor Lifetime, and the Town Overlay Stack

Talk sessions follow the classic order of greeting, macro expansion, and rumor lifetime, so small ordering changes alter what a player reads.

- **Greetings (`src/talk/npcSession.js`, `src/talk/answerPipeline.js`):** The greeting record is picked by `getNPCGreetingRecord` and expanded with `greetingNameNPC` set for that one expansion. Tone and question state reset through separate calls.
- **Macros (`src/talk/talkMacros.js`):** Each macro value is cached for one expansion call. Unknown macros leave an `[undefined]` sentinel that spoken text drops.
- **Rumors and overlays (`src/talk/rumorMill.js`, `src/talk/townTalk.js`):** Non-quest rumors expire after `NON_QUEST_RUMOR_TTL_MINUTES`. The town overlay slot keeps a stack of suspended close callbacks for covered windows.
