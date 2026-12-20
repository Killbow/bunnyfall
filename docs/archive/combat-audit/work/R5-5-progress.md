# R5.5 progress (consumables and non-foe damage, 13 C11)

Worktree `.claude/worktrees/r5-5-consumables`, branch `combat/r5-5-consumables`, base `combat/integration` `6fb29d8f7`
(R0-R4). Closes GAP-04, GAP-05, GAP-06 (`work/GAP-peripheral.md`).

## Done

- **GAP-04, a kind for every hurt at the player door.** `DEFENCE.KINDS` (`src/combat/balance/defence.js`): `blow` (a
  marked foe blow, or a champion's thorns), `spell` (the default: hostile magic, Rodney's barrage, anything unmarked),
  `env` (the world's harm). `src/combat/core/playerDoor.js`: `withPlayerDamageKind(kind, fn)` for sources whose sink
  the host lends, `hurtPlayer(..., { kind })` for callers, `playerDamageKind()` for the registries; `hurtPlayer` keeps
  the kind open for the guard registries, death saves and hurt listeners. Booked `env`: falls (`shared.js
  applyFallLanding`, the dungeon's own landing), traps (the dungeon's `damagePlayer` sink), poison ticks
  (`poisons.js`), survival bites (`needs.js`: thirst, heat, cold, naked cold, sunburn), sun and holy ground
  (`passiveSpecials.js`). What each kind meets:
  - guard registries and the R4.1 guard floor: every kind (each power keeps to its own words: the blow-only guards
    already read the blow mark; Last Stand, Unbroken, oath hold and the set wards say "damage" and keep applying);
  - hit caps (Unyielding, "no single hit can take more than 25% of your health"): `blow` and `spell` only;
  - one-shot guard: `blow` only (unchanged for foe blows; new for thorns, GAP-06);
  - death saves: every kind, as before (not harsher);
  - Firmament: `env` has its own rounding ledger; `spellTaken` ("damage from spells and other harm") still applies, as
    the stat's words say (owner decision below).
  - Drowning and resting in water / spent ashore stay `bypassShield` writes (classic SetHealth): a guard that made a
    drowning tick survivable would only spend death saves frame after frame.
- **GAP-05, potions.** `src/combat/balance/consumables.js` `CONSUMABLES.RESTORE_WAIT_S` `{ health: 10, magicka: 10 }`;
  `src/items/restoreCooldown.js`: a restoring draught starts its kind's wait (Healing, Heal True, Purification ->
  health; Restore Power -> magicka; a cauldron brew -> each trait's kinds; the Welkynd Stone -> magicka). `useItem`
  refuses while the wait runs and keeps the bottle (like the arena sand and Spire refusals); the waits outlive a reload
  (`registerSavedCooldowns('restore')`, lengthen only). Both lanes (online and offline). `prov` is now a declared item
  field: `provMarkOk` / `PROV_MARK` in `src/net/provision/provisionLaw.js` read off `provPlan`'s corners (brew potency
  -35..+115, dish magnitude 1..19, resist -74..+88, minutes 60..1,440, at most 6 known traits, no repeats);
  `ITEM_FIELDS.prov` (`itemFields.js`) so the wire clamp and the item law refuse a forged brew; `provPotency` clamps a
  brew when drunk (scaleEffect alone allowed +200%). No `ITEM_LAW_VERSION` bump.
- **GAP-06, thorns.** `src/combat/core/foeTaken.js` (leaf): after the foe door writes this player's weapon blow
  (`applyFoeDamage` wraps the old body, now `doorWrite`), it tells the health taken (never more than the foe had; a
  puppet's divert tells the number handed to the owner). `champions.js`: the strike arms the thorns, the notice pays a
  seventh of the taken health as a `blow` (one-shot guard).
- Probes: `gapPeripheral.mjs` rows `GAP-04-*`, `GAP-05-*`, `GAP-06-*` (FIXED / REGRESSED, exit 1 on REGRESSED); the
  kept door rows say what stays by design. Cards: new `consumables-and-world-harm`; `defence-guard-floor-and-glance`,
  `player-survival-guard-death-boons-and-saved-cooldowns`, `damage-packet-and-foe-door`. Changelog: three lines.

## Acceptance (`node tools/combatAudit/gapPeripheral.mjs`, before = base `6fb29d8f7` with the new probe)

| row | before | after |
|---|---|---|
| GAP-04-kind-booked | REGRESSED (no kind: null, null, null) | FIXED (env, spell, blow) |
| GAP-04-env-no-hit-cap | REGRESSED (200 fall through a 25% hit cap -> 75) | FIXED (fall -> 0; spell -> 75) |
| GAP-04-env-guard-floor | FIXED (53 / 53) | FIXED (53 / 53) |
| GAP-06-thorns-post-door | REGRESSED (2,000 on a 50 HP champion -> striker 0) | FIXED (-> 93) |
| GAP-06-thorns-oneshot | REGRESSED (-> 0) | FIXED (-> 1) |
| GAP-05-restore-wait | REGRESSED (second Heal True at once drunk) | FIXED (refused, bottle kept; magicka unaffected; 10 s later drunk) |
| GAP-05-prov-field | REGRESSED (forged +200% brew passes) | FIXED (26,400 honest marks pass, forged refused: field + item law `shape`) |
| GAP-05-prov-potency | REGRESSED (+200%) | FIXED (+115%) |

`gap_peripheral.csv` content unchanged (the measured rows do not move). `staProbes.mjs`, `staEhp.mjs` (stdout and
both CSVs) and `foeDoorCases.mjs --check` byte-identical to base: the default kinds are the old behaviour.
`healthWrites.mjs` unchanged.

Review focus 1 (the item law): `judgeSave` over a save of 3,879 distinct honest provisioning marks (every rank step,
simmer, base, 2-4 keys, feasts) + every classic potion + a Potent brew: 0 findings before, 0 after; `itemFindings`
per item 0 / 0.

## Decisions needed (owner)

- Firmament `spellTaken` and the world's harm: the stat reads "damage from spells and other harm", so it still softens
  falls, traps, poison and survival (booked in their own ledger). Narrowing it to spells would change the stat's words.
- Whether traps (dungeon Hurt actions, magnitude x level) should be `blow`-like (one-shot guard, Unyielding) instead of
  the world's harm. Today: `env`, like falls.
- The wait: 10 s per kind, both lanes. Classic Daggerfall has none; offline could be exempted.

## Not verified

Browser testing was not possible in this session (falls, traps, potion refusal in the inventory and quick slots,
thorned champion). No relay file changes (the relay imports none of these modules). The account service imports
`itemFields.js` through the item law, so the server-side `prov` check (vault, market, judge) needs the account service
redeployed on the box; until then only the clients refuse a forged brew.
