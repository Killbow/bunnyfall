# Design notes: Characters

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/characters/martialPaths.js`

BUNNYFALL R6.2b (fix plan, owner decision M15): martial paths are retired in favour of the ability system, for
everyone, online and offline: no choice, no passive, no signature technique, no Weapon Technique key. This leaf keeps
only what an old save needs: the fifteen path ids (save data, never renamed), their names for the one notice, and the
conversion save.js runs on load (both lanes load the same snapshot).

What a holder put into a path, and what comes back:
- two mastered weapon skills: they stay mastered (mastery is not the path's), and their weapon abilities now carry
  what the path gave (src/combat/abilities/);
- nothing else: choosing a path was free, and the only gold it ever took was a reset (200000), which no save or
  ledger records, so there is no sum to refund;
- in place of the passive and the signature: a free respec, one Psijic Seal for every account and offline character
  through PSIJIC_SEAL_EPOCH 2 (src/systems/psijicSealsLaw.js), spent at Master Celarus in the Bazaar Betwixt to choose
  other masteries. The epoch grants it once, by the existing law, on both lanes; no account-service route is new.
