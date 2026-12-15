# F3 Active defence: design note

Decision D-3 (b), 2026-12-14: a held shield guard and a short timed parry that staggers the attacker. No directional
guard. Built after E1 (every creature telegraphs) and E2 (spells wind up), so there is something to answer.

## Controls

- A new action, `Guard`, held. Default: the mouse's back side button (`Mouse3`). Every letter key already has an
  action, and Left Ctrl is not used because Ctrl with W, S or D is taken by the browser. Rebind it in Controls.
- The guard is up while the key is held and the player can guard: a shield in the left hand with condition left, the
  weapon drawn, no swing or cast in progress, not climbing, not paralyzed or knocked down, not broken, and enough
  fatigue for one blocked blow. Swinging lowers it.

## Held guard

- A foe's blow on a raised guard keeps a share set by the shield: Buckler 0.55, Round 0.45, Kite 0.35, Tower 0.25.
  It is a guard registrant (`registerBlowTakenMod(..., { guard: true })`), so it composes with armour, the classic
  shield block share and the kits, and passes the R4.1 guard floor like every other guard. Spells are not guarded.
- Each guarded blow costs fatigue (three swings' worth) and guard poise. The poise cost is the damage that got through,
  as a share of maximum health, times 400 (a blow that takes a quarter of your health would cost the full 100); a
  telegraphed blow costs its multiplier more and a red hatched (iron) one twice as much. Poise refills at 30 a second
  after a second without a guarded blow.
- At zero poise the guard breaks: it drops and cannot be raised for 1.5 s.
- Holding the guard drains two swings' worth of fatigue a second.

## Timed parry

- Raising the guard opens a 0.2 s parry window, if the guard had been down for at least 0.5 s (so tapping the key
  does not keep it open).
- A foe's blow that lands in the window does no damage, costs no poise or fatigue, and holds the attacker for 1 s
  (the stagger timer every enemy motor obeys, the one Riposte uses) and breaks any wind-up it had started.
- Red hatched (iron) blows cannot be parried; they are guarded.

## Online

- The defender's client decides its own guard and parry, as it already decides the telegraph verdict of a puppet
  foe's blow on it: a puppet's blow on the local player is resolved locally (`resolveFoeMelee` with `_pupMine`).
- A parried puppet foe is not held: holding a foe another client owns needs a message to its owner, which is left
  for later. The parry still takes the whole blow.

## Numbers

All in `src/combat/balance/defence.js` `DEFENCE.SHIELD_GUARD`.

## Checks

- `tools/shieldGuard.test.mjs`: the state machine, the keep through the real blow-taken registry, the parry through
  the real player door, poise break, fatigue, iron blows.
- `tools/tellDuel.mjs --guard`: against real telegraphing foes, a held guard takes less damage than standing, and
  raising the guard on the tell parries and holds the attacker.
