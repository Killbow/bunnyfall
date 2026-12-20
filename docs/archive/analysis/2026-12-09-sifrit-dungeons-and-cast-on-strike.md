# Analysis: Sifrit dungeons and Cast When Strikes (2026-12-09)

Findings and recommendations for two player reports. One change shipped with this analysis (the portal counter, section
1.5). The rest are proposals that need the owner's approval.

**Labels.** *Measured* means read from code, or produced by running repo code against ARENA2. *Estimated* means
derived from stated assumptions. The scripts were throwaway and are not committed. The method is in the text.

---

## 1. Sifrit (elite) dungeons

### 1.1 How portal progress works today (measured)

| Rule | Value | Where |
|---|---|---|
| Who counts | Layout foes only (index < `layoutFoeCount`) with `entity.edFoe`. Her summons (`edSummon`) and allies do not count. | `src/systems/eliteDungeons/edFight.js` `tally` |
| Progress | Foes lying dead **now** (`f.dead`), not kills made | same |
| Requirement | `min(30, round(0.6 × total))` | `src/net/eliteDungeonLaw.js` `edKillsNeeded`, `ED_KILLS_MAX = 30` |
| Foes per marker | 3 (elite copies) | `dungeonContext.js` `expandEliteEnemies`. `world.js` `eliteDungeonMark` sets `dfLocation.elite` |
| Foe strength | ×2 health and damage (elite), then ×1.5 health and ×1.25 damage (elite dungeon). Three or four champions on top. | `spawnedDungeons.js`, `edFoes.js` |
| Respawn | 40 minutes per foe, timed from its own death | `src/world/dungeonRespawn.js` `ELITE_DUNGEON_RESPAWN_MS` |
| Effect of a respawn | `setFoeDead(f, false)` clears `f.dead`, so the foe **leaves the tally** | `dungeonContext.js` `setFoeDead` |
| Latch | `met` latches for the current visit only. Re-entering builds a new `run`, and `met` is computed again from the foes dead at that moment. | `edFight.js` `begin` |
| Rift | Opens near the player once `met`. Stays open 180 s and reopens every 200 s until she stands. | `sifritArenaLaw.js` `PORTAL_OPEN_MS`, `edFight.js` `PORTAL_REOPEN_MS` |
| Feedback before this change | Two chat lines (entering, and `met`). The requirement was never shown. | `edFight.js` |

### 1.2 Andynak Laboratory: worked example

Andynak Laboratory is Daggerfall, location 17:889.

**Population (measured).** Built with the game's own `layoutDungeon`, `collectDungeonEnemies`, `wildHallFoes` and
`expandEliteEnemies`:

- The dungeon has 12 blocks. Only 4 are interior blocks (N0000073, N0000064, W0000024, W0000007). The other 8 are
  B-series border caps.
- 94 enemy markers at build level 10 or higher (82 at level 1), so **282 portal foes**.
- **Requirement: 30**, which is 11% of the population.
- Two of the interior blocks are water blocks. About 15 markers sit below a water line.

**Walkability (estimated).** A 1 m walk grid over the static collision, with doors treated as open. Moving walls and
lifts block at rest, there is no climbing, and swimming is allowed below a water line.

- 58 of 94 markers (174 foes) can be reached on foot from the entrance. 50 of them have a path back.
- The rest sit behind lifts, moving walls, drops or water exits that the grid cannot model. This is a lower bound.
- Distinct packs: 51 groups of markers within 8 m walk of each other. Most packs are 3 foes (one marker); seven are 6.
  This matches the report of "groups of three or four".
- Greedy route from the entrance (nearest pack next): **30 kills after about 395 m** of walking.
  - Distance between packs: median 34 m, p90 86 m.
  - The median walk from the entrance to a marker is 190 m.

**Larger comparison (estimated).** Evelyrrya Cultus (17:431):

- 138 markers and 414 foes. 102 markers can be reached on foot.
- 30 kills after about 220 m. Distance between packs: median 25 m, p90 49 m.

**Grid limits.** The grid failed on The Citadel of Hawksly (17:486): only 6 of 148 markers were reachable, almost
certainly because a moving part gates its entrance. Treat the reachability numbers as indicative only.

**All 2,874 eligible sites (measured).**

| Measure | Smallest | Median | Largest |
|---|---|---|---|
| Portal foes | 96 | 243 | 453 |
| Interior blocks | 2 | 3 | 4 |

- The requirement is 30 at every site.
- Andynak is larger than about 71% of sites by marker count.

### 1.3 What explains the report

| Hypothesis | Verdict |
|---|---|
| Impossible spawn: too few foes for the requirement | **Ruled out (measured).** Every site has at least 96 foes against 30 needed, and Andynak has 282. |
| Kills fail to count | Not found. Every layout foe gets `edFoe` on the owner's and the puppet's copy. Deaths by any player count. |
| **Progress resets** | **Confirmed mechanism (measured).** A foe that respawns after 40 minutes leaves the tally. Leaving and re-entering recomputes `met`. A player who gets fewer than 30 kills inside any 40-minute window never opens the rift, and nothing tells them so. |
| **Slow pace and no feedback** | **Likely (estimated).** Packs are spread out (median 34 m apart) and the foes are elite. The bench time to kill an ×5-health elite with a Claymore is 18 to 27 s for new to end-tier builds (`docs/archive/combat-audit/11-NUMERICAL-BENCHMARKS.md` section 2). Thirty kills plus healing can take longer than 40 minutes for a mid-tier solo player, and the player could not see the target. |

The player's own timeline (kills made, deaths, leaving to restock) is not in any log we hold. We cannot say which of
the last two rows was decisive for that run.

### 1.4 Small-dungeon restriction

**Existing gate.** `edSiteOk` requires at least 8 blocks (`ED_SITE_MIN_BLOCKS`). It counts border caps, so an
8-block site can have only 2 interior blocks.

**Two options compared.**

- **Interior-block rule** (for example at least 3). This drops 965 of 2,874 sites (34%). It would **not** exclude
  Andynak, which has 4 interior blocks, the maximum.
- **Population rule** (enough foes for a normal clear). Every site already passes on raw count. A walkable-population
  rule needs a better offline nav pass than the grid above. It would belong in `tools/eliteDungeonSites.mjs`, which
  already reads MAPS.BSA.

**Recommendation.** No eligibility change is needed to make the portal possible. If the owner wants one for feel,
filter on interior blocks ≥ 3 in the generator.

**Effect on frequency.** None. Frequency comes from the window timer (1 to 2 dungeons every 6 h, at most 16 standing),
not from the size of the site pool.

**Already-active encounters.** None is provably impossible today. If a rule change makes a live row ineligible, retire
it the way `server-account/migrations/0227_reset_active_crystal_dungeons.sql` did. Rows never expire on their own, and
an uncleansed row spreads corruption after 2 days.

### 1.5 Progress visibility (shipped on this branch)

**Counter.** A line at the top of the screen reads "12 defenders left to open Sifrit's rift (18 / 30)", then "Sifrit's
rift is open".

- It is hidden in her court, while she stands, once the dungeon is cleansed, while the game is paused, and when the HUD
  is hidden.
- Code: `edPortalText` in `edFight.js`, and `drawEliteDungeonBanner` in `src/ui/gateBanner.js` (its own slot, because
  `gatesWorld.js` clears the gate banner every frame indoors).
- Test: `tools/eliteDungeonBanner.test.mjs`.

**Respawns.** The counter shows the rule as it stands, so a respawn makes the count go **up**. That is honest, but
players will read it as a bug. Section 1.6 proposes the fix.

### 1.6 Recommended smallest gameplay change (needs approval)

1. **Make progress monotonic.** Count each layout foe that has died since the run began, and keep it counted after it
   respawns. Persist the count per dungeon key, so re-entering does not lose it. The room host can stream it with the
   foes frame. This removes the 40-minute treadmill without touching respawn, so the elite farm keeps its value.
2. **Hint the last stretch.** When 5 or fewer defenders are left, mark the nearest living pack on the compass. Do this
   only if testers still struggle with the counter alone.
3. **Leave the requirement and pack layout alone for now.**
   - In Andynak, one pass from the entrance reaches 30 kills in about 395 m (estimated), with no respawn waits.
   - Grouping markers into larger packs would multiply elite ×3 groups. That risks overwhelming players and blocking
     corridors, for little gain.
   - Revisit lowering 30 (for example to 24) only with clear-time data from playtests.

### 1.7 After the boss (measured)

**Sequence.**

1. Sifrit dies, and every client in the court sends a claim (`edFight.js` `claim`).
2. The server marks the dungeon cleared. The first claim to land wins (`eliteDungeonClear`, `cleared_at IS NULL`).
3. The client runs `cleansed`. It drops the book entry, deletes `loc.eliteDungeon` and calls `won()`.
4. After `ARENA_WIN_HOLD_MS` (12 s), the rift home carries everyone **out of the dungeon** to the world outside
   (`sifritArenaHost.js` `leave` sets `pendingDungeonExit`).

**Reward timing.** The reward is paid on the server at step 2, before the teleport. It cannot be lost by the
teleport. It cannot be paid twice: `event_pay` uses INSERT OR IGNORE with a per-dungeon nonce.

**Who is paid.** Only the claimant whose update wins gets `ED_REWARD_ARGENTS` (5 Imperial Argents). Everyone else in
the court gets `repeat: true, argents: 0`.

**Sifrit's corpse.** Her elite loot (`grantEliteLoot` on the owner's copy) can be looted for 12 s. After that the court
is gone, and the cleansed hall never opens it again.

**Re-entry.** The hall is an ordinary dungeon again:

- native foes instead of the Cromwark series (hence "the Daedra are gone");
- 20-minute respawns;
- no elite health or loot multipliers.

**This is by design.** Cleansing ends the elite farm: 282 elite foes in Andynak, with ×1.2 drop and quality and a cap
of 5 items per foe. Players are paid 5 Argents to destroy it. **Value is inverted, so groups gain by not killing her.**

**History** (git, after unshallowing).

| Date | Change |
|---|---|
| 2026-11-18 | Elite dungeons added (b6d30acb72). Cleanse paid 50 to `players.nyx_found` only. |
| 2026-11-29 | The court behind a rift, and the exit 12 s after her fall (f7a4080bc2). Reward changed to 5 Argents, and fewer dungeons appear (CHANGELOG 11-29). |
| 2026-11-30 | The tally counts layout foes only, `ED_KILLS_MIN` removed, all live rows retired (15c8d31f56, migration 0227). |
| 2026-12-01 | The rift opens in open floor in small dungeons (3fb44a8c68). |

**The old reward was never spendable.**

- The 2026-11-18 reward of "+50 Dusk Tokens" went only to the server ledger `players.nyx_found`. The client never
  added token items.
- Both Nyx shops check tokens in the pack first (`nyxShop.js` `nyxSale`; `cromwarkHost.js` insignia buy).
- So that reward could not be spent.

### 1.8 Reward proposal: 30 to 50 Dusk Tokens, and shards through Nyx

**Supply (measured).**

- Elite dungeons: 1 to 2 per 6 h, so at most about 8 a day server-wide, each cleansed once.
- Token sources:
  - Cromwark zone kills: a chance per kill of 1, 3, 6 or 12% by ring, +1% with nyxluck (`cromwark.js` `NYX_COIN_CHANCE`).
  - Blight kills: 1%.
  - Cannon donations: 1 token per 20 points.
  - Staff gifts.
- Token sinks: Nyx gear at 75 to 240, garments at 20 (`lawShopRows.js` `NYX_GEAR`, `nyxShop.js`), and insignia.

**Rates (estimated).**

- Assume 60 to 120 wild kills an hour. Cromwark then pays about 4 to 7 tokens an hour in ring 3 and 7 to 14 in ring 4.
- A Sifrit run takes about 25 to 35 minutes: the hall, plus the court fight tuned to about 2.75 to 4 minutes
  (CHANGELOG 12-01).
- At 30 tokens per participant, that is about 50 to 70 tokens an hour. This is about 5 times Cromwark, but capped by
  scarcity: a full four-player group that takes every dungeon earns at most 240 a day each.

**Recommendation.**

- Pay **30 Dusk Tokens to every account with presence** (`elite_dungeon_presence`), not only the claimant.
  - Make it once per (key, account), like `event_pay`.
  - Return the amount in the clear reply. Have the client add the token items, following the cannon's pattern
    (`server-account/src/cannon.js` updates the ledger; `cannonHost.js` gives the tokens).
- Grant the tokens in the `run !== r` branch of `claim` as well. Today that branch only drops the book entry, so a
  player who left the court before the claim returned would lose a client-side grant.
- Keep the 5 Argents or drop them. They are negligible either way.
- Give the cleanse a reason to happen despite the lost farm. The token payout is that reason.

**Welkynd Shards to Dusk Tokens (estimated).**

- Shards are effectively unlimited: salvage gives 1, 3, 8 or 15 per item; shops sell 5 for 10 Favor or 10 Garrison
  Tokens (`reforge.js` `SALVAGE_SHARDS`, `tavernFavorLaw.js`, `sentinelLaw.js`).
- An open exchange would turn salvage into tokens without limit.
- If approved, price it at **5 to 6 shards per token, with a weekly cap of about 20 to 30 tokens**. That keeps shard
  income at or below Cromwark's rate.

**Integrity risk (pre-existing).** `/v1/nyx/found` accepts any 1 to 5 per call with no proof
(`server-account/src/nyx.js` `nyxFound`). The server ledger cannot cap token income today.

### 1.9 Missing data

- Real clear times and death counts per elite-dungeon run. There is no telemetry; the D1 tables hold `summoned_at` and
  `cleared_at`, which give only the boss phase.
- Daily cleanses and group sizes (`elite_dungeons`, `elite_dungeon_presence`).
- Real Cromwark token income: `players.nyx_found` over time, minus cannon and staff grants.
- Shard income per hour from salvage.
- A nav pass that understands lifts, moving walls and climbing, for true reachable counts.

---

## 2. Cast When Strikes

### 2.1 Current behaviour (measured, file:line)

**Call site.** There is one: `src/combat/formulas.js:413-420`. It runs on a player strike even at 0 damage, and on
an enemy strike only above 0. A blow with weight below 1 (off hand 0.8, later beats of an ability) runs only on a roll.

**Order.** `doItemEnchantmentPayloads` (`src/magic/enchantments.js:447-480`) walks `item.enchantments` in stored
order, unsorted.

**Every row fires.** Each CWS row casts its own spell (`enchantments.js:239-246`). There is no cooldown, chance, cap or
magicka cost.

**Duplicates.** The once-per-(type, param) guard covers only Held and MagicRound rows. Strikes rows are not covered,
so legacy duplicate rows each fire.

**Wear.** A flat **10 condition per proc** (`DURABILITY_LOSS_ON_STRIKE`, `enchantments.js:39`), whatever the spell
costs.

**Caster level: the wielder's raw `level`.**

- Local foes: `src/magic/hostEnchant.js:96,102-103`.
- It is not `effectiveLevel`, so a mentored player procs at their own level while their cast spells use the party
  level.
- A foe another player runs gets the level clamped to 30 (`CAST_LEVEL_MAX`, `src/net/wire.js`). A player above 30 procs
  harder on their own foes than on a peer's.

**No item stores a spell level.** Enchantment rows are `{type, param}`, plus `enchantCost` and `law` on Item Maker
rows. There is no level field on loot, shop, maker or legacy items.

**Magnitude.** `base + plus × floor(level / perLevel)` (`src/magic/spellcast.js:125-131`). It is linear in level for
every CWS spell (perLevel = 1).

**Multi-hit.**

- A plain swing procs on **every target** in the attack box.
- The paired-blade flurry runs at tempo 1.30.
- The off hand procs on 80% of blows.
- Abilities proc once per use per foe (ABL-19).
- Cleave splash does not proc.
- PvP strikes do not proc: the weapon is rebuilt without enchantments (`duelCombat.js`, `wildWorld.js`). The subagent
  reported this and it was not re-checked.

**Bosses.** Sifrit and staff bosses meter every spell through `bossBudgetTake` (`foeDoor.js`). A burst there lands
over the following seconds, so multi-CWS burst matters for ordinary foes, not bosses.

**Tooltip.** One line per row: "Cast when strikes: <spell>" (`src/items/itemPowers.js:68`; `lootRarity.js:1747-1753`).
It shows no level or magnitude.

**Spells offered by the Item Maker** (`enchantmentCatalogue.js:66-72`). Per-level magnitudes come from SPELLS.STD:

| Spell | Magnitude |
|---|---|
| Wizard's Fire | 1–15 + 1–4/L |
| Ice Bolt | 1–35 + 1–5/L |
| Ice Storm | 1–30 + 1–5/L |
| Fire Storm | 1–20 + 1–5/L |
| Wildfire | DoT |
| Vampiric Touch | transfer |
| Energy Leech | transfer |
| Paralysis | chance 25 + 2L |
| Hand of Decay | Disintegrate, chance |
| Sphere of Negation | Disintegrate, chance |

**Which weapons carry several.**

- The Item Maker refuses duplicates (law 17) but allows several distinct CWS rows. An iron dagger took 7 distinct CWS
  plus side effects with no finding.
- Classic artifacts carry two or three: Volendrung, Ebony Blade, Auriel's Bow.

### 2.2 Damage now

**Method.** Real `doItemEnchantmentPayloads` and `applySpell`, 4,000 runs per cell, against a neutral foe with the
base-50 save. It leaves out host-only registries, the boss budget and online spell power.

**Measured, per hit:**

| Weapon | L5 | L15 | L30 | Dagger per second, L5/15/30 | Claymore per second, L5/15/30 |
|---|---|---|---|---|---|
| (a) Ice Bolt | 18 | 34 | 58 | 20 / 38 / 64 | 15 / 29 / 49 |
| (b) 3× Ice Bolt (legacy only) | 53 | 102 | 174 | 59 / 113 / 193 | 45 / 86 / 148 |
| (c) Ice Bolt + Ice Storm + Fire Storm | 48 | 96 | 170 | 53 / 107 / 188 | 40 / 82 / 144 |

**Assumptions for the per-second columns.** Swing times are measured from `weaponStates.js` with RRI balance at Speed
and Strength 50: dagger 0.90 s, claymore 1.18 s. Every swing is assumed to land.

**Other measured points.**

- Ice Storm and Fire Storm each give about 15, 31 and 56 per hit at L5, L15 and L30, derived from (c) − (a).
- Wear: 10, 30 and 40 condition per hit for 1, 3 and 4 rows.
- Iron weapons have 1,600 condition, so an iron weapon with 3 rows breaks in about 53 hits. Daedric has 12,800.
- Rarity pieces are not destroyed when they break.

### 2.3 The four proc rules (estimated from 2.2, L30)

| Rule | Burst per hit, (c) | Per second, dagger (c) | Readability | Existing weapons |
|---|---|---|---|---|
| Today | 170 | 188 | Fair | Full value |
| 1. **Cycle**: one spell per swing, then the next | 58 (the strongest single spell) | about 63 (average of the three, about 57 per hit) | Good: "casts in turn" | Every spell still used; about ⅓ of the stacked damage. Artifacts keep their character. |
| 2. First only | 58 | 64 | Poor: rows that never fire | Second and third spells become dead text. Hits artifacts hardest. |
| 3. All, with extra wear | 170 (unchanged) | 188 | Fair | Wear already 30/hit. Rarity pieces never break, so wear does not limit the weapons that matter. **Does not reduce burst.** |
| 4. Dampen duplicates | (b) 174 → about 100 with a 0.5ⁱ rule like D6; (c) **170 unchanged** | (c) unchanged | Fair | Fixes only legacy duplicates, which DECISIONS D9 already intends. **Distinct spells keep full burst.** |

**Recommended rule: cycle.**

- One cycle step per swing, not per target. Every foe struck by one swing takes the same spell.
- Order is the stored row order. Store the cursor on the item at runtime only; it does not need to be saved.
- Duplicate rows fold into one entry before cycling, which completes D9 for Strikes.
- Wear drops to 10 per swing.
- Tooltip: "Casts on strike, in turn: Ice Bolt, Ice Storm, Fire Storm".

**Before and after** (L30, dagger, per second, estimated):

| Weapon | Before | After |
|---|---|---|
| (a) | 64 | 64 |
| (b) | 193 | 64 |
| (c) | 188 | about 63 |

Under the cycle rule, a seven-spell maker dagger stops multiplying.

### 2.4 Scaling (separate recommendation)

**No item stores a spell level today.** Item-level scaling therefore needs a new field and a rule for every item that
lacks it.

**Item-level scaling alone does not limit burst.** Three spells at an encoded level of 30 still do 170 per hit. A
proc rule is needed regardless.

**Twinking risk.** Pure item-level scaling lets a level-30 weapon do 58 per hit on a level-5 character, against 18 now
(3.2×).

**Recommended: `castLevel = min(item spell level, wielder level)`.**

- Mint the item level when the item is made:
  - loot and rarity rolls: the level the drop was rolled at;
  - Item Maker: the maker's level;
  - shops and legendaries: a fixed level per offer.
- Use the wielder's `effectiveLevel` rather than raw `level`, so mentor mode applies.
- Clamp to `CAST_LEVEL_MAX` (30) everywhere, so local and peer-owned foes agree.

**Migration.** An item with no level reads as level 30. Under the `min` rule it then behaves exactly as today for
anyone up to level 30, so nothing already owned is weakened. New drops carry their own level.

**Wielder-scaling affix.**

- A rarity affix "Attuned: strike spells grow with you" drops the item cap (`castLevel = wielder level`).
- It interacts with the proc rule only through magnitude; the cycle still applies.
- Tooltip: "Casts on strike, in turn: Ice Bolt (level 20), ..." on normal items, and "(your level)" on attuned ones.

### 2.5 Decisions that need approval

1. Elite dungeons: whether to make progress monotonic and persistent (1.6.1).
2. Elite dungeons: a payout of 30 Dusk Tokens per present account, and whether the 5 Argents stay.
3. Elite dungeons: a shard-to-token exchange (rate and weekly cap), or none.
4. Elite dungeons: an interior-block rule, or none.
5. Cast When Strikes: the cycle rule, with duplicates folded.
6. Cast When Strikes: a spell level on new items, the `min` rule, migration to level 30, `effectiveLevel`, and the
   clamp at 30.
7. Cast When Strikes: whether to add the Attuned affix.

## 3. Implemented (2026-12-09)

All seven decisions were approved and implemented on this branch.

- **Progress.** The fallen set only grows and is kept per dungeon key in localStorage (`edFight.js`, `ED_FALLEN_PREFIX`).
- **Tokens.** 30 Dusk Tokens per account with a presence row, paid once by its own claim into `players.nyx_found` and
  into the pack (`eliteDungeons.js` `payTokens`). The cleanser keeps the 5 Argents.
- **Exchange.** 5 Welkynd Shards per token, 25 tokens a week per account, the week turning Monday 00:00 UTC
  (`src/net/nyxExchangeLaw.js`, `/v1/nyx/exchange`, migration 0260).
- **Small dungeons.** `ED_SITE_MIN_INTERIOR` = 3 leaves 1,909 of 2,874 sites. Migration 0261 retires open rows at the
  965 removed sites, and picks now match taken sites by place (`edTakenSites`).
- **Cycle.** One spell per swing, from a runtime cursor; duplicates fold; wear once per swing (`enchantments.js`).
- **Spell level.** `src/items/strikeLevel.js`: stamped at mint (regular magic items at the player level, rarity loot at
  the roller level, the Item Maker at the maker's level); legendary shop offers and older items carry none and read as
  30.
- **Attuned.** An item mark (`attuned`), not an affix line, so no affix pool or crafted-record replay changes. A rare
  weapon carrying a strike spell rolls it at `ATTUNED_PER_MILLE` = 150 (estimated) in a pass that runs last in
  `rollLootRarity`, so earlier draws at a seeded door are unchanged. World-event spoils that skip `rollLootRarity` do
  not roll it.
