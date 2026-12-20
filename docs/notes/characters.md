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

## `src/player/moveFeel.js`

Camera weight for ordinary movement, added with Gradual start and stop (`Controls/MovementAcceleration`) turned on by
default in `PORT_DEFAULTS` (src/platform/settings.js). A landing after at least 0.3 s in the air dips the eye by
3.5 cm plus 2 cm per metre fallen, at most 14 cm, on a critically damped spring (k 160, lowest point about 0.08 s
after touching down, back at rest by about 0.4 s), with a nod of 18 degrees per metre of dip. Running on the ground
faster than 1.5 m/s widens the view by 4 degrees, eased in and out over a quarter second. Climbing, swimming and
levitating are not time in the air. Daggerfall Unity's own landing bounce (HeadBobber ApplySimpleBouncing) never runs
on land, because its Update returns while the player is not grounded; the port keeps that as it is. Both effects are
off with Head bobbing off or Reduced motion on. The numbers are a first pass, not playtested at a real frame rate.
