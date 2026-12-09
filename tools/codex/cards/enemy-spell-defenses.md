---
slug: enemy-spell-defenses
title: "Enemy Spell Defenses: Spell Armor, Attunement, and Innate Wards"
domain: combat
kind: subcard
parent: boss-traits-overview
files:
  - src/combat/balance/spellArmor.js
  - src/characters/bossTraits.js
  - src/characters/foeTraitsHost.js
  - src/combat/core/foeDoor.js
  - src/ui/hudFoeTarget.js
routes: []
tables: []
replacesBible: []
related:
  - boss-traits-overview
  - boss-traits-striker-and-owner-halves
  - damage-packet-and-foe-door
  - combat-log-tab
invariants:
  - "Classic career immunities cancel a spell in the saving throw first; immune elements carry 0% Spell Armor."
  - "One 70% cap covers Spell Armor, Attunement, element traits, and a kit spell share: a spell always lands at least 30%."
  - "Ward and Barrier rates sit outside the cap and apply only to the ward pool."
  - "Innate wards never set target.warded, so weapon powers stay active."
  - "A player's allies (team PlayerAlly) take none of these defenses."
  - "A spell blow sent to the enemy's owner carries `el` (its element), `rd` (a DoT round), and `ks` (keeps stacks), so party casts build Attunement and meet ward rates."
  - "The owner holds a peer's `pr: 1` proc pending until that striker's swing with the same `q` answers it; unanswered after 3 s it counts as a direct cast."
  - "The owner answers each peer blow on a hit frame's `an` field (net/blowAnswer.js): health lost after the Ward and the split between fighters, what the Ward took, resistance, and Attunement changes. The striker shows nothing for that blow until the answer arrives."
traps:
  - "The enemy's owner holds Attunement and sends it as the `at` record field (element * 4 + stacks); copies only show it."
  - "A random 'warded' trait keeps 1.0x for every blow; an enemy with an innate ward re-rolls that trait."
  - "Weapon procs and Transfer Health carry keepStacks: they meet Attunement but never change it. A proc sent to another player's enemy carries `pr: 1`."
dfu: []
tags:
  - combat
  - magic
  - elites
---

# Enemy Spell Defenses

Three layers apply to a spell after the classic saving throw.

- **Spell Armor (`spellArmor.js`):** a percent per element (Fire, Frost, Poison, Shock, Magic) for each mobile type, plus 10 on elites. The Magebreaker Sentinel takes 50% on top of its kit spell share.
- **Adaptive Attunement:** Daedra always, and elite Liches and human casters, gain 15% against an element per direct cast, up to 3 stacks. Each (caster, cast) counts once per enemy. Another element resets it, a weapon strike sheds a stack, and it falls away 10 seconds after the last cast. Procs and DoT ticks do not change it, but DoT ticks meet it.
- **Innate Wards and Barriers:** 25% of health on normal enemies (one-shot) and 30% on elites (regrows after 10 seconds untouched). Weapons hit every kind at 2x. Arcane Wards take spells at 0.5x; a Flame, Frost, or Iron Barrier takes Frost, Fire, or Magic at 2x and other elements at 0.5x. The blow that breaks one carries its remainder to health.

The HUD names the ward and shows `Attuned: <element> n/3`. The door tells each blow to `combatNotes.js`, which feeds the floating defense words and the chat's Combat tab (`combat-log-tab`).
