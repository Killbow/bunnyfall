# R5.2 progress: Honor and progression budgets (13 WP-31)

Worktree `.claude/worktrees/r5-2-budgets`, branch `combat/r5-2-budgets`, base `combat/integration` `6fb29d8f7` (R0-R4).
Closes STA-06, NET-07, NET-11, NET-12; NET-06 partly. Probes run with `ARENA2_PATH` set.

## Done

- **Honor skill XP (STA-06, NET-07).** `src/party/honorLaw.js`: `honorSkillMultiplier(n) = 1 + 0.5 min(n, 2)`, top
  x2.0 (`HONOR_SKILL_MULT_MAX`), was `1 + 0.5 n` (x4.5 at seven teammates). The hub (`server/src/social/honor.js`)
  computes the figure from its own `nearby` list and sends it as `m` on the `honor` social frame (`wire.js` accepts
  an optional `m` in 1..2); the client (`partyWorld.js`) applies `min(own count, hub m)`. An older hub (no `m`) or an
  older client (drops `m`) both land on the capped law. `skills.js tallySkill`: the Honor bonus adds whole uses and
  carries its fraction in `skillUseFrac` (saved), so `skillUses` no longer turns fractional (NET-07 note).
- **Honor points (NET-07).** `withHonorCredit(rec, pending, now)` credits at most `HONOR_POINTS_DAY_MAX` 48 points
  per account per UTC day (`honorDay`, `honorDayN` on the hub account record; `_truced` carries them with the
  balance). Balance and partial minutes are never lowered. 48 = eight hours of party time; two scripted alts used to
  earn 144 a day.
- **Raid cleanse (NET-11).** `raidLaw.js`: a ledger holds `sk`, the raider corpses the relay saw (raid-tagged `d: 1`
  records in the cell room's `foes` frames, `raidCorpsesOf`, one per `<sender id>:<seq>`, at most 64); `foldRaidWord`
  credits kills only up to `sk.length`. Relay: `server/src/message/frames/foes.js` calls `_raidCorpses`
  (`server/src/world/raid.js`) for a cell frame carrying `rz`; corpses seen before a ledger loads wait in
  `_raidEarly` and seed or merge into it. A ledger stored before this deploy has no `sk` and keeps the rate bound
  alone, so a raid open at deploy still closes. The client already counts a kill only when the raider leaves a
  corpse (`raidingParties.js tallyDeaths`), and a corpse rides the owner's foes frames, so honest raids need no client
  change. A late frame delays the last credit by at most one raid word (5 s).
- **Elite-gate mender credit (NET-12).** `egTally.js egTallyHeal` takes the relay's cast check (`_egCastSaw`, already
  used for `hh` and the lifeline): a healer's tally (`ht`, the chart's heal column) grows only for a cast the relay
  saw at the healed member within `EG_HEAL_CAST_MS`, and an unbacked claim no longer drains the healed member's heal
  bucket. Traced: credit per healed member was and stays bounded by that bucket (`HEAL_DEPTH_X` 2 refs deep, one ref
  per 3 s).
- **NET-06 (partly).** The Honor multiplier is now the hub's figure (bounded), and raid and mender credit come from
  the relay's view. Player HP, cooldowns, skill gain and loot rolls stay client-side (design, unchanged).

## Probes (before -> after)

- `staProbes.mjs` `STA-honor-xp`: CONFIRMED (10 uses with 7 near -> 45, x4.5) -> **FIXED** (-> 20, x2).
- `netProbe.mjs` section 7 (was a bare row `[1,1.5,...,4.5]`): NET-07 multiplier `[1,1.5,2,2,2,2,2,2]`, 24 h farming
  144 -> 48 points with the balance kept; 7b NET-11: 20 kills claimed with no corpse seen 20 -> 0, with 20 corpses
  (frame sent twice) 20, legacy ledger 20; 7c NET-12: unbacked heal credit 300 -> 0, backed 300. All expectations
  hold.
- `tools/partyHonorProbe.mjs` (node:test): updated for whole uses and the cap; new tests for the day budget and the
  hub's `m`. 8/8 pass.
- `staBuffs.mjs` regenerated `buffs.csv` (Honor row only).

## Checks

- `npx eslint` on changed files clean; `npm run types` clean; `worldBudgetCheck.mjs` ok; `routesCheck.mjs` ok (no new
  route); `npm run codex:check` PASS (new card `honor-and-progression-budgets`, `online-party-honor` and
  `raiding-parties-relay-ledger-and-receipts` updated).
- `golden.mjs --check`: see the PR.
- Browser testing not possible here.

## Deploy

The relay/hub (`server/`) must be redeployed: the Honor cap and day budget live on the hub, the raid corpse count on
the cell rooms. `RELAY_VERSION` is not bumped in this branch (R5.1 owns `wire.js`'s version; bump once at merge).
No account-service change.

## Decisions for the owner

- `HONOR_POINTS_DAY_MAX` 48 (eight hours) is a recommendation; WP-31 named no figure.
