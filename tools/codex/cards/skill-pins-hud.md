---
slug: skill-pins-hud
title: "Pinned Skills: Up to Three Skills or Professions on the HUD"
domain: ui
kind: overview
parent: null
files:
  - src/characters/skillPins.js
  - src/ui/skillPinCard.js
  - src/ui/skillPinToggle.js
  - src/ui/hud.js
  - src/ui/enhancedMenu.js
  - src/ui/profPages.js
  - src/ui/hudLayout.js
  - src/characters/advancement.js
routes: []
tables: []
replacesBible: []
related:
  - classic-skill-advancement-and-leveling-order
  - event-board-hud-overview
invariants:
  - "At most `SKILL_PIN_MAX` (3) pins. Keys are `s<skill id>` or `p:<craft track>`; a discipline pins its craft (`trackOf`)."
  - "Pins are kept per save in the `SkillPins` mod save record. A record that is missing or bad restores as an empty or cleaned list."
  - "A skill row reads `skillAdvanceProgress`, the same count as the sheet's tick line, so the card and the sheet never disagree. The wait shown is `skillCheckWait` rounded up to hours."
  - "A profession row reads `profBookNow()?.track(p)`; offline it says it is shown when online."
traps:
  - "`drawSkillPins` runs from `drawHud` and `hideHudTextSurfaces` in `src/ui/hud.js`. The card is removed, not hidden, when nothing is pinned, so the HUD layout piece `skillPins` can only be moved while a pin exists."
  - "A kit toast can sit under the pause window, so a full list is also said on the Skills page note and the dimmed toggles' titles."
dfu: []
tags:
  - ui
  - hud
  - skills
  - professions
---

# Pinned Skills: Up to Three Skills or Professions on the HUD

Players pin a character skill with the diamond toggle on the Stats > Skills page (`statsSkills` in `src/ui/enhancedMenu.js`) or a profession with the toggle beside its name on the Professions page (`src/ui/profPages.js`). Both use `skillPinToggle` (`src/ui/skillPinToggle.js`).

- **Model:** `src/characters/skillPins.js` holds the list, its save record and `pinRow`, which builds each row: name, value (trained skill value or profession rank), a 0..1 fill, a tone (`count`, `ready`, `later`, `held`) and the words: uses still needed with have/need, "Ready. Rest to raise it", or the hours to rest when the six-hour check gap has not passed.
- **Card:** `src/ui/skillPinCard.js` draws `.skpin` in the bottom-right corner past the hotbar, styled in `enhancedStyle.js` with tokens only and scaled with the HUD.
