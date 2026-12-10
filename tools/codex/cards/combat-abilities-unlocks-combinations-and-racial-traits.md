---
slug: "combat-abilities-unlocks-combinations-and-racial-traits"
title: "Combat Abilities: Unlocks, Combination Deliveries, and Racial Traits"
domain: "combat"
kind: "subcard"
parent: "combat-abilities-overview"
files:
  - "src/combat/abilities/progress.js"
  - "src/combat/abilities/utility.js"
  - "src/saves/savedCooldowns.js"
  - "src/characters/testRoom.js"
  - "src/combat/abilities/combinations.js"
  - "src/combat/abilities/racialIdentity.js"
routes: []
tables: []
related:
  - "combat-abilities-overview"
  - "spellbook-abilities-page"
invariants:
  - "abilitiesEnabled = contentOn('combatAbilities') && (online page || ?abilities || the combat-preview test character) (R6.4). Only the unlock sync is gated: every save restores and writes the learned block."
  - "The save block is { version: 1, learned: [ids] }: restore keeps at most MAX_LEARNED (512) valid IDs of at most 128 characters, and a block of another version is dropped. The account service's save check (judge) reads nothing in it; it is far inside SAVE_MAX_BYTES."
  - "Online (R6.5) restore and save keep only the IDs the character's skills and race reach today (trainedFor), then sync: a forged list unlocks nothing and a lowered skill relocks. Offline the saved list is used as is (unlocks are permanent in the preview)."
  - "Ability and utility cooldowns go into the save (savedCooldowns.js records 'abilities', with '*capstone' for the shared capstone recovery, and 'utilities'); a restored cooldown only lengthens a live one (for a utility, never past its own cooldownMs), and an unknown ID is ignored."
  - "Combat Preview starts outside Privateer's Hold and accepts any playable race. The power setting seeds skills and attributes at 1, at 50, or at their caps. Character level respects the level cap, and learned abilities are recalculated from the selected race and skills."
  - "A weapon or combination ability unlocks when every listed skill reaches its rank, a utility when any physical skill does, and a racial ability only for its own race."
  - "previewPhysicalActor refuses peer, mentored, beast-form and sigil-dueling actors (online players are accepted since R6.4), and racialGuardDamage ignores a player or peer attacker, so racial traits never touch PvP."
traps:
  - "combinationDelivery reshapes by the weapon in hand: any table melee combination used with empty hands shortens every stage to 85% reach, and Hunting Line and Predator's Crossing pick their stages from the held weapon."
  - "racialGuardDamage applies after armor and only to damage from a non-player, non-peer attacker."
tags:
  - "abilities"
  - "unlocks"
  - "racial"
  - "combinations"
---

# Combat Abilities: Unlocks, Combination Deliveries, and Racial Traits

`progress.js` owns the gate and the learned list. `syncAbilityUnlocks` adds every ability the trained ranks reach, and `saveAbilityProgress` syncs before it writes the block when the preview is on. `abilityLoad` counts restores, so the rig drops state that belongs to an earlier load.

`combinations.js` holds the two-skill abilities. `combinationDescription` gives the page text, and `combinationDelivery` builds the stages for the held weapon. Blade Weave, Thousand Cuts, Hunting Line, Predator's Crossing, Knockout Chain, and Titan's Hands are built in this file; the rest come from the `meleeCombinations` and `rangedCombinations` tables in `combinationLadders.js`.

Combat Preview uses the guard and movement conditions in `racialProfiles.js`. The Redguard guard reduces melee damage by 10%. The other conditional guards reduce matching damage by 15%. Only a timed active ability can grant racial weapon accuracy, and the bonus works with any weapon. Sword-Song's stance also adds flat weapon damage (`stanceDamage`: level / 3, at least 2) to weapon blows only, and an 8% Speed effect.
