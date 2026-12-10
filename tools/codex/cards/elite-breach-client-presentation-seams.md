---
slug: "elite-breach-client-presentation-seams"
title: "Elite Breach Client Presentation Seams"
domain: "ui"
kind: "subcard"
parent: "elite-breach-clock-and-hall-rhythm"
files:
  - "src/ui/eliteGates/egBeats.js"
  - "src/ui/eliteGates/egParty.js"
  - "src/ui/eliteGates/egStartWindow.js"
routes: []
tables: []
replacesBible: []
related:
  - "elite-breach-clock-and-hall-rhythm"
invariants:
  - "`egFirstOver` ORs the account's first-breach flags, the device's flags, and the lines already shown on this screen. The device's flags are never dropped once the account responds, and a line shown stays set while its write to the service is on its way."
  - "The absent-member ring drains from the later of the member's last silence and the hall's wake (`hw`), as `src/net/eliteGates/egBrain.js` counts with `Math.max(m.seenAt, B.hw)`, so the ring and the relay's fall agree."
traps:
  - "Client-only Elite Breach text belongs in `EG_PRES_TEXT` and `EG_FALL_TEXT`, not in `EG_TEXT` in `src/net/eliteGates/egLaw.js`, because the relay imports `egLaw.js`."
  - "`egStartAsk` runs `onGone` once when its box is disposed unanswered, for example when another window takes the overlay slot, and marks the box done so it cannot answer afterward."
  - "The list picker closes itself on a pick, so a row that is not a start (the stake, the keyless line, the warning) calls `shut()` and `showMain()` to ask again. A bare return would leave no window open and the key would answer 'already asks'."
dfu: []
tags:
  - "elite-breach"
  - "presentation"
---

# Elite Breach Client Presentation Seams

The Elite Breach client keeps its own text, first-breach flags, party rings, and start window separate from the relay rules.

- **Text:** `src/ui/eliteGates/egBeats.js` holds client-only lines and the first-breach flag merge.
- **Party rows:** `src/ui/eliteGates/egParty.js` counts the absent ring the way the relay does.
- **Start window:** `src/ui/eliteGates/egStartWindow.js` asks, and asks again when needed, through a list picker that closes itself.
