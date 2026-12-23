---
slug: combat-log-tab
title: "Combat Tab and Defense Words"
domain: ui
kind: subcard
parent: enemy-spell-defenses
files:
  - src/combat/core/combatNotes.js
  - src/ui/combatLog.js
  - src/ui/defenseWords.js
  - src/ui/hitTextPlace.js
  - src/combat/core/foeDoor.js
routes: []
tables: []
replacesBible: []
related:
  - enemy-spell-defenses
  - damage-packet-and-foe-door
invariants:
  - "The damage door (foeDoor.js) tells a 'hit' note on the enemy's owner and a 'sent' note when it hands a blow to another player."
  - "Combat tab lines are pushed quiet, so they never raise the unread badge, and the tab is read-only."
  - "A strike spell (proc) on another player's enemy logs `'You cast at ...'` first, and the enemy's owner then sends back what the blow did to add the outcome lines to the Combat tab."
  - "A taken-blow line names the striker through `foeTitle` (Elite, champion word, band), the same title the target frame shows; the death screen's last blows reuse `takenLine` online and offline."
traps:
  - "The chat log exists only online, so the Combat tab does too."
  - "`wildWorld.js` mounts `src/ui/hitTextPlace.js` and clears its projector and locator on unmount; without them, rising hit text has no screen position."
  - "With the read-only Combat tab active the input is disabled; Escape and the open key close the panel."
dfu: []
tags:
  - combat
  - chat
  - ui
---

# Combat Tab and Defense Words

`combatNotes.js` is a leaf event feed. The damage door tells each player or ally blow after the ward: the resisted share,
the ward taken and its rate, a break, and the Attunement change. The magic host tells `immune` notes.

- **Defense words (`defenseWords.js`):** on the owner, `Resisted N%`, `Resisting n/3`, `x2` (a double-rate ward hit),
  `Shatter` (the blow that breaks a ward), and `Absorbed` float at the enemy, once per enemy and cast, stacked upward
  when several land together. None on a damage-over-time round. `broadcastFoeIndicator` has no sender registered, so
  the words show only on the client that runs the enemy.
- **Combat tab (`combatLog.js`):** a read-only chat tab added when the online chat starts. It writes one line per note
  and one per hurt the player takes, naming the attacker from the pending blow mark or the spell source scope.
