# Design notes: Combat

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/combat/core/playerDoor.js`

R2 (fix plan R2.4, 13 WP-20): THE PLAYER DAMAGE DOOR - the arithmetic between a blow's number and the player's
health, lifted verbatim out of playerEntity.js hurtPlayer: a foe blow's evasion, the player's guard registries
(playerDamageMods, inside the guard ceiling) and the Shield pool. hurtPlayer keeps the gates before (the door-open
listeners, a withheld frame) and the events after (spare, the one-shot guard, death saves, the write, death). Not to
be confused with src/player/playerDoor.js, which is the pool door riders strike foes through. The host lends the
registries (`deps`), so this leaf imports only the defence numbers. R4.1 (13 WP-21, owner decision D2, STA-03): the
guards compose into one keep that passes the smooth guard floor (src/combat/balance/defence.js guardComposite: never
under 15% of the mitigated blow). The keep counts the formula tail's guards (shield-block share and racial guard,
noted by formulas.js through noteTailGuard), the guard registries and Bulwark (what playerDamageMods let through) and
the evasions as expected value (their chance, so a blow that is not evaded carries the floor's share for the ones
that are). The hit cap (Unyielding) and the Shield pool apply after the floor.

## `src/combat/noMercy.js`

BUNNYFALL (2026-12-09): NO MERCY. A per-character switch, on the `NoMercy` key (ui/noMercyKey.js; Controls > Combat,
Numpad7 by default), that suspends the language skills' pacification: while it is on, an enemy met for the first time
is never calmed by Etiquette, Streetwise or a monster tongue (hostCombat.js tryLanguagePacification), so it stays
hostile and every active ability, targeted or area, can reach it without a plain blow first (abilities skip foes
that are not hostile: combat/abilities/previewHits.js abilityMayStrike). Switched off, encounters roll as before.
- Enemies already calmed stay calm when it is switched on: it changes encounters from then on, never a peace made
  before. A blow still turns a calmed enemy hostile, as it always has.
- The meeting still practises the tongue as a failed roll does (1 for a monster tongue, nothing for Etiquette or
  Streetwise), and every other use of the language skills is untouched.
While it is on, the HUD status row shows a warning tile (ui/hudStatus.js statusTiles `noMercy`, drawn by
ui/enhancedHud.js drawStatus). The save keeps it per character; a new character starts with it off.

## `src/combat/balance/balanceConfig.js`

R2 (fix plan R2.3, 13 A8): THE BALANCE TABLE - the combat caps and shares in one frozen place, read from the
modules that hold them, so the table cannot drift from the code.
R3 (fix plan R3.1-R3.4, 13 WP-21, owner decisions D1-D4, D11): `enforce.offence` is on. The offence numbers (the
sustained composite x2.0, the opening pool x3.0, the critical channel, the low-skill to-hit floor, beast form by
level, Hand-to-Hand past 100, the skill curve, Dodging past 100, the pacify bound) are `OFFENCE` below; they are
written in the leaf ./offence.js, because pcaao.js, skills.js, openingPool.js and powerCeiling.js read them and sit
under modules this table imports (an import here would be a cycle).
R4 (fix plan R4.1-R4.2, D2): `enforce.defence` is on. The player's guard floor (src/combat/core/playerDoor.js), the
armour curve (pcaao.js) and the glance (src/combat/glance.js) read `DEFENCE` from the leaf ./defence.js and always
apply; like `enforce.offence`, the flag records that the side is a rule, not a switch the code reads.

## `src/combat/shortBlades/seals.js`

SEALS: the short blade's combo meter. Plain blows with a short blade build seals (up to SEALS.max): with a pair of
short blades each blow from the other hand than the last one builds a seal, with a single short blade every second
blow does. Seals fade when no blow lands for SEALS.fadeSeconds. The next short blade ability spends them all
(rig.js release): it hits SEALS.powerPerSeal harder per seal, and its last beat's first landed blow sets off the
weapon's seal finish around the foe it struck (sealFinish). The HUD shows the seals held (ui/hudOpportunist.js).
  dagger     smoke: the foes around lose the player (vanish.js)
  tanto      fire: a share of the blow burns the foes around the target
  shortsword lightning: a share of the blow jumps to the nearest foes
  wakizashi  caltrops: the foes around the player are slowed
Every number here is a placeholder for the owner's balance review.
