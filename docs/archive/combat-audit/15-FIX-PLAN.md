# 15 - Combat fix plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan item by item. Items use checkbox (`- [ ]`) syntax for tracking.
> **Status: decisions answered by the owner on 2026-11-30 (`DECISIONS.md`, folded into section 11 and the items).
> Nothing is implemented. Do not start until the owner gives the go-ahead to implement.**

**Goal:** fix every combat finding of the audit and its cross-validation, in an order that is safe for live saves,
then rebalance on one damage path, and take the combat-revolution abilities live online.

**Architecture:** this plan schedules the work packages of `13-COMBAT-RECONSTRUCTION-PLAN.md` (WP-01..13, WP-20..21,
C1..C11, WP-30..31; same IDs, same Part A targets and A5/A6 formulas), adds the items the cross-validation found
(`work/XV-*.md`), adds a release that takes the 145 abilities live, and splits everything into releases R0..R7 and
file-disjoint lanes so separate sessions can work in parallel. Document 13 stays the design reference: where this plan
says "as 13 WP-xx", the change, acceptance probe and risk written there apply unless this plan overrides them.

**Tech stack:** browser client (`src/`, Vite, ESM, JSDoc types checked by `tsc`), relay (`server/`, wrangler local
runtime) and account service (`server-account/`, D1/SQLite, migrations in `server-account/migrations/`, latest `0230`).
Diagnostic harness: `tools/combatAudit/*.mjs` (imports production code; deterministic, seeded).

**Spec (read with this plan):** `13-COMBAT-RECONSTRUCTION-PLAN.md` (targets, formulas, packages),
`12-BUG-AND-EXPLOIT-REGISTER.md` / `data/findings.csv` (139 findings), the area notes `work/*.md` (new IDs live only
there until the register is regenerated), the verdict files `work/XV-items-net.md`, `XV-stats-skills.md`,
`XV-magic-bosses.md`, `XV-tools-bench.md`, `XV-tools-probes.md`.

## Global constraints

- **Line numbers.** Production code at today's checkout (`audit/cross-validation`, = `main` `f7bff1fac` + docs) is
  byte-identical to the audited tree `66b316864` (`git diff 66b316864 f7bff1fac -- src server server-account selfhost`
  is empty). Every `file:line` in 13 and in the area notes is therefore current. The two external specs cite
  `345d284e85` (32 commits older): never copy their line numbers; re-locate the symbol (this plan already did for the
  items below).
- **External specs are design input, not fact.** A spec proposal is used only where an XV verdict confirms the problem
  (marked "spec A/B, confirmed by XV-x" below). Anything resting on their 330-save / 9,718-row corpus is unverified here.
- One item (or one tightly coupled group) per branch and PR. Never on `main` directly.
- Host files stay small (`CLAUDE.md`, `tools/worldBudgetCheck.mjs`, `tools/worldBudget.json`): no new static imports or
  `bootWorld` bindings in `src/scenes/world.js`; frame bytecode of `world.js` 36,500 / `worldModes.js` 40,000 /
  `exterior.js` 57,000 must not grow. New logic goes into leaf modules under `src/combat/`, `src/characters/`,
  `src/magic/`, `src/net/`, wired by `bootWorld`, `createWorldModes`, `buildDungeonContext`, `bootExterior` or `Room`.
- New account-service route: `ROUTES` in `server-account/src/service.js` and `index.js`; `node tools/routesCheck.mjs`.
  (No item in this plan needs a new route; if one does, this applies.)
- Every player-visible change gets a plain-words `CHANGELOG.md` line (newest day first).
- Every PR updates the codex card it touches (named per item), runs `npm run codex -- diff main HEAD`, `npm run check`.
- Combat probes that assert the *old* behaviour (`netProbe.mjs`, `eqpProbes.mjs`, `staProbes.mjs`, the `xv*.mjs`
  probes) are updated in the same PR so they guard the *new* behaviour.
- Saves are never edited in place by a fix. Items stay lawful unless an item-law version bump says otherwise, and a
  bump happens only where this plan says, after the law knows every live template (R1 item S1.1).
- Content switches live in `src/mods/contentOff.js` (client and relay read the one list).

## Review focus (failure modes no single item's probe exercises)

1. **Honest live items convicted by a law change.** Any `ITEM_LAW_VERSION` bump or new `judgeProducts` rule can put
   honest players on `held = 'law'` (`server-account/src/verdict.js:23-28`). S1.1 and S1.3 carry the check: run
   `judgeSave` over a save holding every shop/reward/crafted/tempered item kind before and after; findings must not rise.
2. **Online vs offline lanes diverge.** Several fixes touch `isOnlinePage()` branches (`spellcost.js:13`,
   `shopStock.js:500`, `weaponMastery.js:26`, abilities `progress.js:8`). Each such item's probe runs both lanes
   (`globalThis.location = { search: '?online' }` and unset), as XV-T1 fixed in `benchmarks.mjs`.
3. **A peer on an older client.** Relay/owner validation must accept frames from a not-yet-updated client that is
   honest. Wire changes (S2.1, R5, R6) tighten bounds only to values an honest client can produce today.
4. **Party of mixed power vs bosses.** Every boss change (S2.4, S2.5, C6) is checked at n = 1, 2, 4, 8 with a weak
   (melee 44-128 per blow) and a strong (3-effect spell) fighter: party never slower than its fastest member.
5. **Ability multi-beat hits vs per-blow bounds.** Once abilities are live (R6), multi-beat abilities, cleave and volley
   must not have legitimate beats dropped by per-blow or per-second bounds (WP-30). R6.4 carries the test.

---

## 1. Inputs and their state at writing (2026-11-30)

| Input | State | Used for |
|---|---|---|
| Audit (PR #232): 139 findings, plan 13 | merged | every R1-R7 item |
| XV-A items/net (`XV-items-net.md`) | done | NET-14, EQP-13, EQP-14, EQP-15, EQP-16; EQP-12 Medium -> High |
| XV-B stats/skills (`XV-stats-skills.md`) | done | STA-14 (critical), STA-15 (high), STA-16..19, MEL-20; MEL-06 Medium -> High |
| XV-C magic/bosses (`XV-magic-bosses.md`) | done | ENM-16 (high), MAG-20, MAG-21, ENM-17, ENM-18, ENM-19; MAG-05 Critical -> High; ENM-06 corrected |
| XV-T1 bench tools (`XV-tools-bench.md`) | done; datasets regenerated | R0 harness; RNG-10 deleted (crossbow 0.80-1.24x a Long Bow); bow/longsword 1.03-1.12x at A100 L30 (0.85-1.23x across ranks), not 0.71x; the online lane was never on in `benchmarks.mjs`: online opt tier Fireball 408, custom 1,202, DoT 2,026 DPS vs Claymore 245 (spell/weapon gap ~2x wider than 00/11 say); the old "Claymore" rows measured a Staff |
| XV-T2 probe tools (`XV-tools-probes.md`) | done (all reruns byte-identical) | R0 harness; ENM-01 3.5x not 4.6x; ENM-02 cap 22; ENM-03 now High (level-1 pool 34 -> 89 types, kill cost 43% -> 114%; interim S2.8); ENM-07 staff boss 79-89 s at the measured 0.833 s swing; GAP-01 Ancient Lich ally 52.0 vs owner 19.6 DPS (2.7x); reference swing 0.83 s with RRI, not 1.1 s (earlier TTKs up to 1.32x long; boss TTK for ENM-07/SIM-01 being regenerated: R4.4's band check uses the new rows); lawful Daedric `craftMods.h` 18 weapons / 15 plate |
| Register regeneration (`buildRegister.mjs`) | in progress (lead's step; the lead updates 00/11/14) | new IDs are cited from the area notes |
| Combat revolution (abilities) | 145 abilities on `main`, offline only (`progress.js:8`); the 3 PR #153 tuning commits are dropped (D15) | R6 |

All five cross-validation workers are done and their final numbers are in the items below. The owner's answers are
recorded in `DECISIONS.md` and folded into section 11 and every item that depends on them.

## 2. Release map and dependencies

```
R0 Harness baseline (tools only) -----------+
R1 Security + bug fixes (lanes S1..S4) ------+--> R2 One damage path (identical numbers) --> R3 Offence rebalance --+
R6.1 Abilities offline fixes (lane S6) -----+                                                                       |
     R4 Defence + enemies + bosses (atomic) <-----------------------------------------------------------------------+
     R5 Multiplayer hardening + item / ranged / consumable budgets (parallel lanes, after R4)
     R6 Abilities live online, techniques retired   [needs R2, R3, R5.1 (WP-30) and R6.1]
     R7 Cleanup (any time after R2)
```

| Release | Contents (13 IDs + new) | Players notice | Ships when |
|---|---|---|---|
| R0 | tool fixes, golden baseline | nothing | before R1 PRs need their before/after rows |
| R1 | WP-01..13 + NET-14, EQP-12..16, STA-14 interim, STA-15..19, MEL-07/08/20, MAG-20/21, ENM-16 interim, ENM-18/19, ENM-03 interim | exploits gone; skill stacking clipped; some fixes to wrong signs | each lane PR independently, S1.1 before S1.3 |
| R2 | WP-20 | nothing (proved byte-identical) | after R1 lanes S2, S3a, S4 merged (they edit the doors R2 extracts) |
| R3 | WP-21 offence half, C1, C2, C3, skill curves (D1), crit channel, MAG-16, ABL-20 | end-game damage down, low-level hit chance up, spells near weapon parity; free respec | one release, announced |
| R4 | WP-21 defence floor, C4, C5, C6, C10, ENM-03 | light armour works; enemies grow past 22; bosses take 2-4 min for any build | one release (never cut defence before enemy bounds) |
| R5 | WP-30, WP-31, C7, C8, C11 | item budgets, ranged cost, multiplayer validation | lanes independently |
| R6 | C9 + abilities online (combat revolution) + legacy techniques retired | 145 weapon/combination/racial/utility abilities online; weapon techniques gone, their item lines become passives | after R3 and WP-30; R6.2 and R6.4 in one deploy |
| R7 | Phase 4 cleanup of 13 + ENM-17 | little | any time after R2 |

Why R4 is separate from R3 and atomic: cutting offence (R3) only makes fights longer, which the current flat enemy curve
tolerates; cutting defence (the 15% floor) while 20-40x wild elites (ENM-05) and level-22 monsters at encounter level 1
(ENM-03 under DEX, XV-T2) still exist would kill players. So the defence floor ships only together with C4 (avoidance
that works) and C5 (enemy bounds). This is spec A's "never strip survival before C5/C4" rule, kept for the defence half.

---

## 3. R0 - Harness baseline (tools only; lane S5)

No production code. Owner: the session running cross-validation (it owns `tools/combatAudit/`).

- [x] **R0.1 Finish and commit the XV tool fixes** (XV-T1 B1-B6, M1-M3, A1; XV-T2 2.3, 2.4a-d) on
  `audit/cross-validation`. Accept: `npx eslint tools/combatAudit/`; each fixed script run twice, outputs byte-identical.
- [x] **R0.2 Apply the remaining spec A section 2 items the XV verdicts confirm**: `rangedCore.mjs` (melee rework, RRI
  anim time on the Longsword reference, Archery 140 unclamped online), `meleeCore.mjs` (`p.skills`, `strength` inside
  `statsO`, `updateEquippedArmorValues` on `class_daedric`, Speed sweep 50/80/100), `itemProgression.mjs:99` and
  `maxHitChain.mjs:52` (lawful `craftMods.h`), `bossDatasets.mjs:48-53` (drop the dead "elite dungeon hall" Sifrit row),
  `staEhp.mjs` default `--n`. Only where XV-T2's table says CONFIRMED or PARTIAL.
- [x] **R0.3 Regenerate the register** (`node tools/combatAudit/buildRegister.mjs`) and 00/11/13/14 (lead's step).
- [x] **R0.4 Golden baseline.** New `tools/combatAudit/golden.mjs`: runs every deterministic probe that imports the
  combat core (`meleeCore`, `rangedCore`, `magicSustain`, `magicSpellmaker`, `benchmarks --n 100`, `abilityDps`,
  `staEhp`, `bossDatasets`, `healthWrites`, `maxHitChain --online`, `enemyDatasets`, `gapAllies`) and writes
  `docs/archive/combat-audit/data/golden.json` = `{ script: sha256(output CSV/JSON) }`; `--check` recomputes and prints the
  scripts that differ. Accept: `node tools/combatAudit/golden.mjs --check` passes twice in a row on an unchanged tree.
  R2 depends on it.

---

## 4. R1 - Security and bug fixes

Lanes are file-disjoint (section 12). Inside a lane, items run in the order listed. Each item: **Closes / Files /
Change / Migration / Accept / Risk / Depends**.

### Lane S1 - Item law, crafting records, Item Maker

- [ ] **S1.1 Teach the item law every live template and shop record**
  - Closes: EQP-12 (now High, XV-A A1.3).
  - Files: new leaf `src/items/lawShopRows.js` (UI-free) holding the rows now registered only by UI/world modules:
    template 2100 Dusk Token (`src/world/wild/nyxShop.js:12-18`), 6666 Humanoid Corpse
    (`src/systems/necromancy/necromancy.js:23-30`), 6680 Vial of Vitae (`src/systems/vampire/thralls.js:117-120`), the 6
    Nyx Legendaries (`nyxShop.js:78`), the 11 Sentinel pieces (`src/items/sentinelShop.js:96`), the 2 Hoper's Hold
    imprints (`src/world/wild/hopersHold.js:10-12`). The three modules import their rows from the leaf instead of
    defining them. `src/items/itemLaw.js:66` `LAW_ONLY` appends the three templates; the legendary/imprint lookups
    (`legendaryById` and the imprint table) include the leaf's records.
  - Change: data move only; no rule changes. `ITEM_LAW_VERSION` stays 16.
  - Migration: none. Existing `law` holds whose findings were only these records lift at the next judge run; confirm by
    reading `verdict.js:77-99` at implementation, else staff excuse them (`lawExcused`).
  - Accept: `node tools/combatAudit/xvItemsNet.mjs` probe 1.3: unknown-to-worker templates 3 -> 0; `judgeSave` on the
    all-items save 21 findings -> 0; `eqpProbes.mjs` EQP-12 prints FIXED.
  - Risk: low. Card: `rehomed-item-prints-and-craft-limit` (check), new card `item-law-shop-rows`.
- [ ] **S1.2 Temper and market keep a crafted piece's signed mods and look**
  - Closes: EQP-13.
  - Files: `server-account/src/profCraft.js:539` (temper re-sign), `src/professions/smithItems.js:188-216`
    (`TEMPER_MINTED`, `temperItem`), `server-account/src/marketShared.js:88-95` (`pieceOf`), `src/trade/marketWorld.js:206-209`.
  - Change: re-sign passes `x: c.x ?? null, g: c.g ?? null` (spec A 1.2 step 1, confirmed XV-A A1.2-a); `temperItem`
    re-mints with `mods: modsOf(record)` so `tMul`/`lMul` (`smithItems.js:146-150`) apply; `pieceOf` adds
    `...(modsOf(p.record) ? { mods } : {})` and the look the same way.
  - Migration: none (claims are additive; `productRecordValid` already accepts `x`, `g`).
  - Accept: `xvItemsNet.mjs` probe 1.2: tempered dagger t+20/l+15 condition 2880 -> 3312 (not 2760), weight 0.40 kg;
    resale re-mint keeps `craftMods`.
  - Risk: low. Depends: none.
- [ ] **S1.3 Validate `craftMods` and heirloom fields (13 WP-01, amended)**
  - Closes: EQP-01, EQP-01b.
  - Files: `src/items/itemFields.js` (declare `craftMods` `{h,t,l,a}` and `heirloom`; neither is declared today),
    `src/net/craft/craftLaw.js:156 craftModRange` (the legal range, with `CRAFTWORK_SWING` 40, `:122`),
    `src/items/itemLaw.js:116 itemFindings`, `server-account/src/judge.js:170 judgeProducts`.
  - Change: the law refuses any axis outside `craftModRange(plan, CRAFTWORK_SWING)`. The judge: a product row whose
    record has `g` must match `modsOf(record)` exactly; a row whose record lacks `g` (every piece tempered before S1.2)
    is accepted when each axis lies inside `craftModRange` for `row.recipe`/`row.material` (spec A 1.2 step 2; XV-A
    A1.2-c proved 13's "absent g = no mods" would convict every honest tempered piece).
  - Migration: bump `ITEM_LAW_VERSION` 16 -> 17 (`itemLaw.js:62`; `JUDGE_VERSION` follows, `judge.js:16`) in this PR,
    deployed only after S1.1 and S1.2 are live. `WEALTH_VERSION` unchanged (no `itemWorth` change).
  - Accept: `eqpProbes.mjs` EQP-01 and EQP-01b FIXED; `xvItemsNet.mjs` 1.2 compare: honest tempered pieces MATCH,
    forged `h: 1000` refused, the lawful Daedric tops accepted (`h` 18 on weapons, 15 on plate, XV-T2) and one point
    over refused; Review focus 1 check (all-items save findings do not rise).
  - Risk: low-medium (the judge). Card: new `craft-mods-and-heirloom-fields`. Depends: S1.1, S1.2.
- [ ] **S1.4 Vampiric Effect leech (13 WP-02)**
  - Closes: EQP-02.
  - Files: `src/magic/enchantmentCatalogue.js:30,128,290` (Item Maker rows), `src/magic/enchantments.js:270-283`
    (payload), `src/items/lootPowers.js:44 LEECH_CAP`.
  - Change (D8, decided): stop selling "when strikes" (keep "at range" priced as today) and route every
    VampiricEffect heal through `min(pct, LEECH_CAP)`; never heal from a player target. Item law refuses a new
    VampiricEffect-strikes row on items minted at law >= 17 (existing pieces keep the row, at the capped rate).
  - Migration: grandfather by law version (`ITEM_LAW_VERSION` 17 from S1.3; add `MAKER_ERA_LEECH = 17` next to the
    existing `MAKER_ERA_AETHERIC`, `itemLaw.js:277`).
  - Accept: `eqpProbes.mjs` EQP-02 FIXED (heal <= 10% of damage). Risk: low. Depends: S1.3 (version).
- [ ] **S1.5 Armour-value enchantment signs**
  - Closes: EQP-14 (Medium, XV-A B1-B3).
  - Files: `src/magic/enchantments.js:54-56 setDecreasedArmorValueModifier` (lane S1); `src/combat/pcaao.js:217
    pcaaoArmorToHit` (one line, done by lane S3a as S3a.5).
  - Change: max-set as DFU (`DaggerfallEntity.cs:410-417`: keep the larger penalty); `pcaaoArmorToHit` uses the
    enchant armour mod with the stock core's sign (`formulas.js:186`).
  - Accept: `xvItemsNet.mjs` B1-3: WeakensArmor attacker delta 0 -> +5; StrengthensArmor -5 under PCAAO (today +5);
    BadReactionsFrom no longer helps the wearer. Risk: low.
- [ ] **S1.6 Item Maker duplicates**
  - Closes: EQP-16 (Low, DFU parity), and the hand-built duplicate XV-B found: an amulet with two
    `EnhancesSkill(CriticalStrike)` rows passes the law today because `itemLaw.js:406` counts by kind (XV-B s.1; the
    picker hides the second row, `enchantmentCatalogue.js:357`, but a modified client sends it). Part of STA-14's reach.
  - Files: `src/magic/enchantmentCatalogue.js:234-249 pickEnchantment`, `:346` early return, `:356-359` filter;
    `src/items/itemLaw.js:383-406 validEnchantedProduct`; runtime `src/magic/enchantments.js:307-309`.
  - Change: the `(type, param)` collision check includes forced SoulBound children and runs before the
    `params.length === 1` return; the law refuses a same-`(type, param)` duplicate on items minted at law >= 17; the
    runtime EnhancesSkill fold counts one row per `(item, param)`. Older pieces keep their copies (the law's documented
    rule, `itemLaw.js:400-405`), but the runtime dedup applies to them too (D9, decided).
  - Accept: `xvItemsNet.mjs` B4: EnhancesSkill(22) + SoulBound Lich gives `skillMods[22]` 15 (today 30) and a law
    finding on a new item; RepairsObjects offered once. Risk: low. Depends: S1.3.
- [ ] **S1.7 HealthLeech "whenever used" as free budget**
  - Closes: EQP-15 (Medium, DFU parity). D9 decided (option a).
  - Files: `src/magic/enchantmentCatalogue.js:279` (flags), `src/ui/itemMakerWindow.js` (picker), `itemLaw.js`.
  - Change: refuse HealthLeech(0) on new items unless the item is a weapon or carries CastWhenUsed;
    existing pieces untouched.
  - Accept: `xvItemsNet.mjs` B2: Daedric cuirass can no longer take 5x EnhancesSkill via HealthLeech(0). Risk: medium
    (players' builds). Depends: S1.3.
- [ ] **S1.8 ExtraSpellPts counts the player's allies**
  - Closes: MAG-21. Files: `src/magic/enchantments.js:421-425 anyNearbyOfAffinity` (fed by
    `src/magic/hostEnchant.js:105-115`). Change: skip `team === 'PlayerAlly'` and spared foes (BadReactionsFrom shares
    the helper and gets the same fix). Accept: new case in `xvMagicBosses.mjs`: a necromancy minion of the affinity
    within 18 m gives +0 magicka. Risk: low.

### Lane S2 - Network trust, damage doors, bosses

- [ ] **S2.1 Bound a peer's strike spell**
  - Closes: NET-14 (Medium, XV-A A1.1-c..f), part of NET-02.
  - Files: `src/net/wire.js:462 hitSpellOf` (keep `CAST_LEVEL_MAX` 30, `:1845`; spec A's "clamp to 1..45" would loosen
    it), `src/magic/spellMaker.js:91 SPINNER_RANGES`; owner doors `src/characters/exteriorFoes.js:467` (peer sinks),
    `:553` (Sifrit immunity), `:2015-2016`; `src/scenes/dungeonContext.js:5955 landPeerBlow`, `:5984-5990`, `:6849`.
  - Change: `hitSpellOf` drops a spell whose effect settings exceed `SPINNER_RANGES` (allow-list Fenrik's Door Jam,
    `durationPerLevel` 25, and any Vampire Discipline record found over range at implementation); the owner clamps `lv`
    to the striker's signed level; peer writes are never `whole` unless the owner itself rolled the whole-kind effect;
    `sifritImmuneToKill` runs for peers (drop `!peer` at `exteriorFoes.js:553`, `dungeonContext.js:6849`); spell damage
    counts into the same per-frame bound as `dmg` (`dmg + spell <= PEER_HIT_DMG_MAX`, spec A 1.1 wrapper).
  - Accept: `xvItemsNet.mjs` 1.1c: forged 3x DH 255/255 frame 23,715 -> dropped (a legal top spell still 9,300);
    1.1d: forged Disintegrate on titanheart 8000/8000 -> capped share; Sifrit 6% per frame -> 0; `netProbe.mjs` NET-02
    expectation flips (update it).
  - Risk: low. Card: `damage-and-hit-resolution-across-modes`.
- [ ] **S2.2 Ally casts and the whole flag (13 WP-11)**
  - Closes: NET-02 (rest), NET-05. Files: `src/magic/allyCast.js` (`allyCastSpell`, used at
    `src/net/onlineSessionWorld.js:194`). Change: clamp received settings to `SPINNER_RANGES` and the caster's signed
    level, as S2.1. Accept: `netProbe.mjs` NET-05 flips. Risk: low.
- [ ] **S2.3 Crossbow and ballista in refereed PvP**
  - Closes: RNG-02. Files: `src/net/siegeRef.js:32 SIEGE_WEAPON_MAX`, `:75 siegeIsBow` (spec A missed this one, XV-A
    A1.3-f). Change: add 563 and 564 to both, with a blow top scaled from the Long Bow's by the templates' damage ratio.
  - Accept: `pvpRangedRef.mjs` crossbow and ballista > 0; `xvItemsNet.mjs` 1.3c `siegeBlowMax(563)` > 0. Risk: low.
- [ ] **S2.4 Sifrit's court: one party scaling (13 WP-9, amended)**
  - Closes: ENM-06 (both regimes, XV-C A6), NET-03, spec B bug 11 spell share.
  - Files: `src/scenes/dungeonContext.js:6839-6983 damageFoe`; reference `exteriorFoes.js:556-560`;
    `src/systems/sifrit/sifritLaw.js:41 sifritTitanDamage`.
  - Change: in the court, apply `SIFRIT_SPELL_TAKEN` to spells as outdoors; drop `partyFoeLoses` for Sifrit (her HP is
    already `sifritHpFor(n)`); compute her 2% cap from her **solo** max so it does not grow with n.
  - Accept: `xvMagicBosses.mjs` s4b: party of 4 / solo time ratio between 1.0 and 2.0 for both a weak (100/blow) and a
    strong (3-effect) fighter (today: slower for weak, 4x faster for strong); `bossDatasets.mjs` court rows = open-world
    rows per player. Risk: low. Depends: none; superseded by C6 in R4.
- [ ] **S2.5 Boss caps per cast, not per health write (interim)**
  - Closes: ENM-16 (High, XV-C B6/A3) until C6.
  - Files: doors `dungeonContext.js:6983`, `exteriorFoes.js:556-560,614`; `src/characters/eliteFoes.js:209-210
    staffBossHit`; `sifritLaw.js:49-65 guardSifritHealth`. Producer side `src/magic/effects.js:325,475,498,550` is
    lane S4 (S4.5).
  - Change: the doors keep, per target, a running total keyed by the `cast` id that `applySpell` passes in its `hurt`
    options, and cap the sum per cast instead of per write (DoT rounds and riders get their own ids).
  - Accept: `xvMagicBosses.mjs` s4: 3-effect court spell TTK 10.5 s -> within 5% of the single-effect 32.2 s; outdoor
    22.4 -> ~67.9 s; staff boss 19.6 -> ~58.8 s. Risk: medium (every door). Depends: S4.5.
- [ ] **S2.6 Enemy melee timer stops following the player past level 30 (13 WP-08)**
  - Closes: ENM-01 (corrected by XV-T2: live max 75.3 swings/min at L45 = 3.5x, not 4.6x).
  - Files: `src/characters/enemyAttack.js:23-25 resetMeleeTimer`. Change: `min(playerLevel, 30)`; C5 (R4) revisits.
  - Accept: `enemyAnalysis.mjs` cadence grid flat from L30 (L45 = L30 value). Risk: low.
- [ ] **S2.7 Bosses cannot be talked or charmed out of a fight**
  - Closes: ENM-18. Files: `src/characters/eliteFoes.js:216 promoteStaffBoss`, `:51 promoteEliteFoe`. Change:
    `entity.pacifyImmune = true` (staff bosses and wild/raid elites, D11c decided). The sway
    paths already read the flag (`effects.js:754`, `hostMagic.js:602`, `hostCombat.js:459`).
  - Accept: node check as XV-C B8: language and Pacify refuse a staff boss over ids 31/33/24. Risk: low.
- [ ] **S2.8 Interim: no level-15+ monsters in a low encounter's early slots (Enemy Expansion tables)**
  - Closes: ENM-03 for R1 (XV-T2 proposes Medium -> High: DEX/MUDEX, on by default, put 22 monsters of level 15-22,
    Ancient Lich, Daedra Lord, Ancient Vampire among them, in slots 0-5 of tables reachable from encounter level 1;
    level-1 native pool 34 -> 89 types, median 1v1 kill cost 43% -> 114% of the player's health, final XV-T2 numbers). D21 decided: interim in R1.
  - Files: `src/characters/encounterTableDoor.js:14-34` (`encounterTable`, `encounterTableChoices`); the DEX selector
    registered by `src/mods/enemyExpansion/dexInstall.js:146-148` is read, not edited.
  - Change: when the door draws from a DEX/MUDEX table at encounter level < 15, a drawn monster whose level exceeds
    `max(8, encounterLevel + 6)` is replaced by the classic table's entry for the same index and slot. Encounter level
    15 and above unchanged. R4.3 (C5) replaces this with the real enemy curve.
  - Accept: `enemyDatasets.mjs` (DEX scan, XV-T2 fix): level-1 median kill cost 114% -> <= 45% (the classic-table
    value); no monster of level >= 15 native below encounter level 9. Risk: low-medium (some early dungeons lose their
    signature foe until R4).

### Lane S3a - Combat numbers (PCAAO core, skills, stats, opening pool)

- [ ] **S3a.1 Clamp the latent cliffs (13 WP-04)**: Closes MEL-05, STA-11, MEL-06 (now High via STA-15). Files:
  `src/combat/pcaao.js:281-284` (clamp `luckTerm` to -2..2 as the C#, so the divisor is 2..6),
  `:743-748 pcaaoNaturalDamageResistance` (clamp to +-0.2), mirror `src/combat/combatStats.js:72-84`. Accept:
  `meleeCore.mjs` probes `critVsLuck` monotonic, `naturalResist` within +-0.2; `xvOver100.mjs` Molag case daedric part
  keeps > 0 (today -29 of 100). Risk: low.
- [ ] **S3a.2 Mace of Molag Bal Strength**: Closes STA-15. Files: `src/items/artifactEffects.js:120-127`. Change: add
  only the Strength the target actually lost, total bonus <= +30 (D11a, decided). Accept: `xvOver100.mjs`: STR after 200
  strikes 530 -> <= 135. Risk: low.
- [ ] **S3a.3 Hardened armour row (13 WP-05)**: Closes MEL-01. Files: `pcaao.js:393-395`, `:609-614`. Change: row from
  the unhardened material value, clamped 1..10; hardness applies as its own factor. Accept: `meleeCore.mjs`
  `hardenedArmourCliff` monotonic. Risk: low.
- [ ] **S3a.4 Career rules for class foes and silver**: Closes MEL-20, MEL-07, MEL-08 (MEL-07/08 moved here from 13 C1:
  they are bugs, not tuning). Files: `pcaao.js:329 SILVER_DOUBLED_CAREERS` (append 30, Vampire Ancient; not 32/33: no
  reference doubles them, XV-B row 13), `:335-341` (gate the Skeletal Warrior and silver rules on `isMonster(target)`),
  `pcaao.js:312-327` / `src/combat/formulas.js:197` (unarmed class foe uses the fist roll). Accept: `meleeCore.mjs`
  silver vs Vampire Ancient 9.23 -> 18.45; Barbarian not treated as Skeletal Warrior; unarmed class foe damage > 0.
  Risk: low.
- [ ] **S3a.5 PCAAO enchant armour sign** (S1.5's PCAAO half): `pcaao.js:217`.
- [ ] **S3a.6 Interim bound on gear skill bonuses**
  - Closes: STA-14 (Critical) for R1; STA-17.
  - Files: `src/characters/skills.js:62-74 skillValue`, `:83-87 displaySkillValue`.
  - Change: `skillValue = effectiveSkill(...) + min(bonusSum, SKILL_BONUS_MAX)` where `bonusSum` is enchant +
    racialOverride + `_mods.skills`; `SKILL_BONUS_MAX` = 40 (D1, decided), so the ceiling is 180.
    `displaySkillValue` reads the same getter and shows "permanent / effective". Keep `climbedSkill` gear-free (XV-B
    row 5: feeding gear into potency/mastery before this lands would import the runaway).
  - Migration: none (items stay lawful, effect clipped). Changelog line ("skill bonuses from gear now top out at +40").
  - Accept: `xvOver100.mjs measureCeiling`: 25-piece build 975 -> 180 for every skill; crit chance at LUC 100 < 100%;
    `xv_skill_ceiling.csv` Dodging foe hit chance at max >= 70% (today 3%); pacify < 100%. Risk: high for stackers.
  - R3 replaces the hard bound with the chosen curve (R3.4).
- [ ] **S3a.7 Bow, crossbow, ballista cooldown floor**: Closes STA-16. Files: `src/characters/weaponStates.js:89-91
  getBowCooldownTime`. Change: `max(0.35, ...)` before the crossbow x2 / ballista x3 multipliers. Accept:
  `xvOver100.mjs` bow row cooldown >= 0.35 s at Speed 193. Risk: low.
- [ ] **S3a.8 One opening pool, interim (13 WP-13)**
  - Closes: MEL-03, ABL-03, RNG-09, MEL-10.
  - Files: `src/combat/playerWeapon.js:406-410` (sneak double), `pcaao.js:272-275` (backstab x3; return a flag in
    `info`), `src/combat/meleeRework.js:126` (short-blade unaware), unaware lines `src/items/lootPowers.js:147`,
    `src/items/sigilSetPowers.js:149`, `src/characters/martialPowers.js:98,239-263`, `firmamentPowers.js:85`,
    `src/combat/arrowFlight.js:335-347`.
  - Change: take `max(backstab x3, sneak x2)` (never both); the unaware lines add into one additive pool capped at
    x4 over the plain landed hit; martial riders (Cutthroat, Bloodletter) read the pre-sneak landed number; the HUD
    shows the final number (MEL-10).
  - Accept: `meleeCore.mjs` `sneakStack` <= x4; `maxHitChain.mjs --online` <= 5x (today 11.95x with Cutthroat).
  - Risk: medium (stealth builds). Card: `martial-passives-signatures-and-riders`. Superseded by the R3 opening cap.

### Lane S3b - Strike side effects (ballista, cleave)

- [ ] **S3b.1 Ballista: one hit per body, walls block, burst cap (13 WP-06)**: Closes RNG-01, RNG-03. Files:
  `src/combat/ballista/ballistaFlight.js:39-82 ballistaBurst` (exclude the direct target, collider LOS for plain bolts,
  `burstCap` for plain bolts), `src/combat/techniques.js` (no Volley/Pierce line on template 564). Accept:
  `ballistaBurst.mjs` direct-only `A=[direct]`, wall case empty, crowd capped. Risk: low. New card
  `royal-ballista-flight-and-burst`.
- [ ] **S3b.2 Cleave once per swing, through armour (13 WP-07)**: Closes MEL-02. Files: `src/combat/meleeCleave.js:17-20`
  (and `cleaveNear` in `sigilSetPowers.js` only after S3a.8 merges, which also edits that file). Change: once per swing
  keyed by a swing id, skip foes already struck, each secondary takes its share through its own armour reduction.
  Accept: new `meleeCore.mjs` probe (3 foes, war axe: each 1.0x + own share once). Risk: medium (pack feel).

### Lane S3c - Player survival and cooldown persistence

- [ ] **S3c.1 One-shot guard cooldown; clear buffs on death; persist cooldowns (13 WP-10)**: Closes STA-04, STA-08,
  STA-07, ABL-17, MAG-19. Files: `src/characters/playerEntity.js:202-208` (full-health one-shot guard once per 60 s,
  stamp `entity._oneShotAt`), `src/player/deathRespawn.js` (clear shields, fortifies, Regenerate), `src/saves/save.js`
  (death-save, proc, technique and Discipline cooldowns as game-time stamps), `src/combat/techniques.js stepTechnique`
  (stop zeroing `_s.wait` on restore; edit after S3b.1 merges; this ABL-17 part may be skipped if R6.2 is near, since
  it retires techniques). Accept: `staProbes.mjs` one-shot probe survives 1 of 50
  (today 50 of 50); reload keeps cooldowns. Risk: low.

### Lane S4 - Magic and offline economy

- [ ] **S4.1 Resist after the immunity test (13 WP-03)**: Closes STA-01, EQP-03, STA-13. Files: `src/magic/spellcast.js:56-97
  savingChance` (`:92` immunity). Change: immunity only from career/racial immunity flags; item/fold resist applied
  after the test as a percentage, summed fold resist clamped at 45 per element (`RESIST_CAP`, D10 decided). Accept:
  `staProbes.mjs` STA-resist-immunity: resist 50 -> not immune; `eqpProbes.mjs` EQP-03 FIXED; `staEhp.mjs` magic table
  shows IMMUNE only from racial flags. Risk: medium (Breton/Nord builds lose immunity). Card:
  `loot-ii-resist-cap-luck-and-wardrobe`.
- [ ] **S4.2 Crafted Disintegrate and Paralyze (13 WP-12)**: Closes MAG-05 (now High), MAG-06. Files:
  `src/magic/effects.js:490-498` (Disintegrate), `:632` (Paralyze), `src/magic/spellMaker.js:91-96`. Change:
  Disintegrate refuses targets above the caster's level and anything flagged boss, elite, champion, raid leader or
  Hunter's Mark; Paralyze holds at most 2 rounds on elites and cannot be renewed inside its own duration. Accept:
  `magicSpellmaker.mjs` Disintegrate no longer kills an elite; `magicParalyze.mjs` 100 s hold gone. Risk: medium.
- [ ] **S4.3 Free casts cannot feed absorption**: Closes MAG-20. Files: `src/magic/hostMagic.js:805,857,886` (`newCast`,
  `lastCastCost`; carry `free: true`), `src/magic/effects.js:430,861-866`, `src/magic/absorption.js:43`. Change: a
  self-hit from a free cast drinks 0 (`drink = free ? 0 : paid > 0 ? min(cost, paid) : cost`). Accept:
  `xvMagicBosses.mjs` s3: free Fireball refund +35/+23/+13/+3 sp -> 0 at every Destruction. Risk: low.
- [ ] **S4.4 Enemy spell price**: Closes ENM-19 (DFU parity). D12 decided. Files: `src/characters/enemyCasting.js:115`.
  Price with the caster's own skills (`f.entity`) after a node check that monster careers carry skill
  rows (fallback: fixed reference skill 50). Accept: `xvMagicBosses.mjs` s3 price column identical whatever the local
  player's Destruction. Risk: low-medium (enemy cast frequency).
- [ ] **S4.5 Cast id on spell damage** (producer for S2.5): `effects.js:325,475,498,550` pass `cast: <id>` (one per
  `applySpell` call; each DoT round its own). No behaviour change alone. Accept: `golden.mjs --check` unchanged.
- [ ] **S4.6 Offline cost and haggle parity**: Closes STA-19, STA-18, MAG-17. Files: `src/magic/spellcost.js:13-17
  skillScaledCost` (offline: floor each effect at 0 before summing; keeps DFU parity up to 100), `src/trade/shopStock.js:500-503`
  (clamp Mercantile/Personality at 100 offline as online). Accept: `xvOver100.mjs` rows 15-16: Destruction 200 +
  Restoration 50 spell offline 5 sp -> its Restoration price; buy price at Mercantile 1,004 = the 100 price. Risk: low.

### R1 items not scheduled (decided as "no change" or deferred)

- ENM-17 (Info): the court's magic zones lose their flag and `hurtPlayer` has no magic arm. D19 decided: leave the zones raw
  until R7; passing `{ magic }` alone does nothing, XV-C B7).
- Spec B bug 6 (Luck divisor) is covered by S3a.1 but not live (Luck ceiling 115, XV-B).
- Spec B bug 5 second half (price absorbed spells at reference skill 100): not a defect (XV-C B4, DFU on purpose).
- Spec B bug 8 second half (`climbed + 0.5 (eff - climbed)` into potency/mastery): rejected until R3 (XV-B row 5).

---

## 5. R2 - One damage path, identical numbers (13 WP-20)

Closes MEL-04 (structure), NET-03 (structure), ENM-14 (order), MEL-18, MAG-18, EQP-04 (structure); is the structural
fix for ENM-16. Depends on R0.4 and on lanes S2, S3a, S4 being merged (they edit the code R2 moves). Two PRs.

Key constraint found by XV-A: the foe doors are closures inside `dungeonContext.js` and `exteriorFoes.js`, so today's
probes restate their arithmetic instead of running it. R2 therefore extracts first, then unifies.

- [ ] **R2.1 Extract the exterior door verbatim** into `src/combat/core/foeDoor.js`
  `applyFoeDamage(foe, amount, opts, deps)` (deps: `partyFoeLoses`, `bossTakeAt`, `staffBossHit`, `sifritTitanDamage`,
  `strikeTraits`, circle ward, titanheart, `cromwarkWardSource`, clock, say). `exteriorFoes.js:545-616 damageFoe`
  becomes a wrapper. New probe `tools/combatAudit/foeDoorCases.mjs`: a case table (melee/spell/whole/peer/round x
  plain/staff boss/Sifrit/titanheart/ward x n = 1, 4) run through the real door, written to `data/foe_door_cases.csv`.
- [ ] **R2.2 Extract the dungeon door** (`dungeonContext.js:6839-6983`) into the same module with a mode flag; after
  R1 S2.4 the two doors differ only in declared mode arms. `foeDoorCases.mjs` output for the exterior mode unchanged
  from R2.1; dungeon mode recorded as its baseline.
- [ ] **R2.3 Damage packet and modifier registry**: `src/combat/core/damagePacket.js` (`resolveDamage(packet)`, the A5
  packet of 13: base, flats, rollPct, categories gear/sets/firmament/mastery/martial/spellPower/situational, ability,
  guards, tail, flags `secondary`, `whole`, `peer`, `cast`), `src/combat/core/modifiers.js` (each registrant declares its
  category; order = today's registration order), `src/combat/balance/balanceConfig.js` (frozen table of today's
  numbers: `BLOW_TOPS`, `GUARD_TOPS`, `LEECH_CAP`, `RESIST_CAP`, caps; `enforce: false`).
- [ ] **R2.4 Route every source through packet + door**: melee (`pcaao.js:750 pcaaoAttackDamage` tail,
  `playerWeapon.js`), arrows (`arrowFlight.js`), spells (`effects.js` sinks), riders/echo/splash (`lootPowers.js:165
  lootStrike`, set listeners), cleave, DoT rounds, `src/characters/cityGuards.js hurtGuard`, `src/combat/duelCombat.js`,
  `src/net/bossBody.js`; player side: `src/combat/core/playerDoor.js` from `playerEntity.js:181 hurtPlayer` and the
  enemy-to-player tail `formulas.js:388-410`, same order.
- Accept (both PRs): `node tools/combatAudit/golden.mjs --check` identical; `foeDoorCases.mjs` identical to its
  baseline; `node tools/worldBudgetCheck.mjs` passes with no new static import in `world.js`/`worldModes.js`/
  `exterior.js` and frame bytecode not grown; browser: one dungeon, one exterior fight, one Sifrit court, one online
  co-op foe (two clients), numbers match a pre-R2 recording of the same seed.
- Risk: high (every host) but mechanical. Cards: `combat-formulas-and-power-ceiling`, `power-ceiling-overview`,
  `damage-and-hit-resolution-across-modes`; new `damage-packet-and-foe-door`.

---

## 6. R3 - Offence rebalance (one release)

Switches `balanceConfig.enforce` on for the offence side. All numbers live in `balanceConfig.js`. Targets: 13 Part A
A1/A2/A4. Depends: R2. Ships with a free respec (D16) and changelog announcement.

- [ ] **R3.1 Composite offence ceiling (13 WP-21, offence half)**: Closes MEL-04, ABL-02 (for techniques; abilities in
  R6), EQP-04, MAG-10, ABL-20. Change: categories add within, multiply across, the composite passes through a smooth
  curve (D2 decided): `1 + hyperbolicAboveKnee(sumBonus, knee, span)` with
  `hyperbolicAboveKnee(b, k, s) = b <= k ? b : k + s (b - k) / (s + (b - k))` (spec A 3.1, problem confirmed by MEL-04).
  Knee +60%, span +40% (asymptote x2.0, 13's sustained cap) and the opening pool knee +100%, span +100%
  (asymptote x3.0). Riders/echo/splash are `secondary` packets, each <= 50% of the parent. Accept: `meleeCore.mjs`
  `blowCeiling` `compositeEverBinds: true`; `maxHitChain.mjs --online` <= 3x; `benchmarks.mjs` online endgame layers
  x4.67 -> <= x2.0.
- [ ] **R3.2 Crit as its own channel**: Closes the crit half of STA-14 and spec A RT-01. D3 decided. Files:
  `pcaao.js:280-285` (chance), `:796-801` (multiplier). Chance `min(60, ...)` with the luck term continuous;
  multiplier `1 + hyperbolicAboveKnee(0.01 crit, 1.0, 0.8)` (<= x2.8), counted inside the composite. Accept:
  `xv_skill_ceiling.csv` crit multiplier at max <= 2.8 (today 11.1).
- [ ] **R3.3 Offence curve (13 C1)**: Closes SIM-04, MEL-16, SIM-03, SIM-05 (check). Change per 13 C1 (low-skill to-hit
  floor term for players only, spec A RT-04 gate on `isPlayer(attacker)`; beast-form bonuses scale with level).
  Hand-to-Hand (D4 decided): past-100 growth on the same bounded curve as the weapon families, +20-40%, not zero. Accept: `benchmarks.mjs` new-tier TTK 4-8 s; werewolf within 1.3x of a fighter per tier.
- [ ] **R3.4 Skill curves past 100 (the over-100 option)**: Closes STA-14 final, spec B s.2 RUNAWAY rows confirmed by
  XV-B (crit, Dodging, Hand-to-Hand, languages, Running, offline Mercantile). D1 decided: **Option A**, one curve in `skillValue` plus per-consumer bounds. Files:
  `skills.js:62-74` (replace S3a.6's hard bound by the curve), per-consumer: `pcaao.js:238` Dodging
  (`-round(eff x 0.28)`-style slope, boss hit floor), `formulas.js:476-488` language pacify capped at 65% against
  non-bosses (D11d). **Running gets no cap and no bound of its own** (D11b decided): `motor.js:179-184` sees only the
  Option A curve through `skillValue`. The "dead above 100" rows (Backstabbing, Lockpicking, Mercantile) stay as they
  are: Option A bounds, it adds no new rewards. Accept: re-run
  `xvOver100.mjs`; every RUNAWAY row bounded, no row decreasing with skill.
- [ ] **R3.5 Spell economy (13 C2)**: Closes MAG-01, MAG-02, MAG-03, MAG-04, MAG-07, MAG-11, MAG-17, SIM-02, the
  3-slot duplicate nuke (XV-T1 M2: 2.95x biggest cast). D5, D6, D7 decided: per-level magnitude priced at the caster's
  current level, recomputed per cast; repeated `(type, subType)` effects weighted 0.5^i (about 1.75x for three). Files: `src/magic/spellcost.js:149-173`
  (`_costMods` before the floor, `CAST_COST_FLOOR` 5 applied after mods, prices rounded up), `spellMaker.js`,
  `effects.js` (duplicate weights). Leave `SPELLS.STD` and enemy level scaling untouched (spec A RT-03). Accept:
  `magicSpellmaker.mjs` (1-3 slot search) best damage/sp at L30 <= 2x Fireball's; `benchmarks.mjs` mage/melee 60 s
  0.8-1.3 at end and opt tiers, **on both lanes** (today online opt tier: custom 1,202 and DoT 2,026 vs Claymore 245
  DPS, 4.9-8.3x; offline L30 custom mage 99.1 vs 31.8, XV-T1). Risk: high for mages.
- [ ] **R3.6 Magicka sustain (13 C3)**: Closes MAG-08, MAG-09, MAG-12, MAG-15. As 13 C3. Accept: Soul Lance sim
  refunds <= 25%; `magicSustain.mjs` Renown + ExtraSpellPts profile (XV-T1 S2) inside the same budget.
- [ ] **R3.7 Spell pierce cap**: Closes MAG-16 (moved from 13 Phase 4: it gates S2.5/C6 boss math). Cap pierce at 25.
- Migration for R3: `PSIJIC_SEAL_EPOCH` 0 -> 1 (`src/systems/psijicSealsLaw.js:4`) so every character gets the free
  Firmament/path reset (D16); custom spells reprice at cast (cost is computed per cast), so no spell is deleted; refund
  of the scribe gold for every spell whose price rose (D7). No `ITEM_LAW_VERSION` bump (no item rule changes). `WEALTH_VERSION` only if `itemWorth` changes (it does not here).

## 7. R4 - Defence, enemies, bosses (one release)

Depends: R3. Targets: 13 Part A A1, A3.

- [ ] **R4.1 Defence floor (13 WP-21, defence half)**: Closes STA-03. The guard categories multiply; the composite keep
  passes `guardKeep = max(FLOOR, ...)` smoothly (D2 decided: floor 15% of mitigated, as 13). Shield pool and Unyielding apply after the percentage guards (spec A RT-02). Accept: `staEhp.mjs`
  composite keep >= 0.15.
- [ ] **R4.2 Defence (13 C4)**: Closes STA-02, STA-10, EQP-07, STA-12. Glance for Dodging/AGI, weight-gated (spec A
  RT-05: `1 - wornArmourKg / 28`, confirmed problem by XV-B row 40). Accept: `sta_ehp_physical.csv` light build avoids
  ~25%; heavy keeps 35% from armour.
- [ ] **R4.3 Enemy curve (13 C5)**: Closes ENM-02 (cap 22, XV-T2), ENM-03 (DEX/MUDEX tables put level 15-22 monsters
  in slots 0-5 from encounter level 1; now High, interim S2.8), ENM-05, ENM-12, ENM-13, ENM-10. Adds to 13 C5: the DEX/MUDEX
  encounter tables (`src/mods/enemyExpansion/dexInstall.js:146-148`, `src/characters/encounterTableDoor.js:14-34`) get the same early-slot rule; same commit
  updates `src/net/foeBounds.js` (`FOE_BOUND.hero`, rows for DEX ids; verify spec A's "Rat bound" claim at
  implementation, unverified here) and redeploys the relay. Accept: `enemyDatasets.mjs` (DEX tables, XV-T2 fix) kill
  cost 10-25% at encounter levels 1-40; elite wild ring <= x10 HP.
- [ ] **R4.4 Bosses on budgets (13 C6)**: Closes SIM-01, SIM-06, ENM-07, ENM-08, ENM-04, NET-04, ENM-16 (final). Port
  the relay purse (`src/net/gateBrain.js:1456-1468`) to client bosses as a per-fighter per-second budget in the foe
  door (replaces S2.5's per-cast cap); HP from `balanceConfig` dpsRef measured by `benchmarks.mjs`; party HP `H1 x (1 + 0.75 (n - 1))`
  (D13 decided: 3.25x at 4 players).
  Accept: `benchmarks.mjs` boss TTK 120-240 s (today staff boss 79-89 s at the measured 0.833 s swing, set by the
  per-blow caps), differing by build power within the band; Review focus 4 matrix.
- [ ] **R4.5 Allies on the same budget (13 C10)**: Closes GAP-01, GAP-02, GAP-03, GAP-07. Each ally counts 0.5 of a fighter
  in party toughness (D17 decided). Accept: `gapAllies.mjs` one ally 0.3-0.6x its owner at every level (today the
  Ancient Lich ally does 52.0 vs its owner's 19.6 DPS, 2.7x).
- Migration: none (no save shape changes). Relay redeploy with R4.3.

## 8. R5 - Multiplayer hardening and remaining budgets (parallel lanes)

- [ ] **R5.1 Owner-side plausibility (13 WP-30)**: Closes NET-01, NET-08, NET-13. Measure-only first, then enforce.
  Also (moved from S2.1, 2026-12-01): tie a peer strike spell's `lv` to the striker's signed level. Needs the relay to
  forward the signed level (`cl`, today kept only in world-cell room attachments) or to validate `lv` itself; S2.1
  keeps today's bound (1..`CAST_LEVEL_MAX` 30).
  Adds (spec A RT-13, design input): an incrementing per-swing/per-cast sequence `q` on outgoing `hit`/`own` frames so
  cleave, volley and multi-seeker spells share one bound. Accept: `netProbe.mjs` NET-01 flips. Needed by R6.
- [ ] **R5.2 Honor and progression budgets (13 WP-31)**: Closes STA-06, NET-07, NET-06 (partly), NET-11, NET-12.
- [ ] **R5.3 Item power budget (13 C7)**: Closes EQP-05, EQP-06, EQP-09, EQP-10, EQP-12 (worker side already S1.1),
  EQP-08. Bumps `ITEM_LAW_VERSION` 17 -> 18 for new-mint budgets; `WEALTH_VERSION` 2 -> 3 if `itemWorth` changes.
- [ ] **R5.4 Ranged costs (13 C8)**: Closes RNG-04..08 (RNG-10 deleted by XV-T1). XV-T1 measured bows at 1.03-1.12x
  a longsword at A100 L30 (0.85-1.23x across ranks), not 0.71x, with no draw, movement or range cost, so this item
  is a real nerf, not a polish. D22 decided: bow/melee 0.85-1.0x with the draw-time cost on by default. Accept:
  `rangedCore.mjs` (XV fixes) bow/melee 0.85-1.0 with the cost on.
- [ ] **R5.5 Consumables and non-foe damage (13 C11)**: Closes GAP-04, GAP-05, GAP-06.

---

## 9. R6 - Take the combat-revolution abilities live

The "combat revolution" is the ability system: 145 abilities (92 weapon, 30 combination, 12 racial, 11 utility),
rank ladders, capstones, the spellbook Abilities page and weapon-following hotbar. Its code is on `main`
(`src/combat/abilities/`, merged through PRs #134/#135, #162, #175, #197) but runs **offline only**: 
`src/combat/abilities/progress.js:8 abilitiesEnabled = !isOnlinePage() && (pageHas('abilities') || test=combat-preview)`,
`engine.js:5 blockedActor` refuses `ctx.online`, duel, peer, mentor and beast form (ABL-01). This release is 13's C9,
everything going online needs, and the retirement of legacy weapon techniques (D14a).

Owner decisions that shape it: the three PR #153 tuning commits on `origin/playtest/combat-revolution` (`2cab5f89c`,
`5119c4758`, `be15b63f3`) are **dropped** (D15): ability numbers start from `main` and are set by R6.1 against the R3
limits. Legacy weapon techniques are **retired for good on every weapon** (D14a). They are the only burst layer online
today (ABL-01), so the retirement (R6.2) and the switch-on (R6.4) ship in one deploy. Consequence to know: with
techniques gone, turning `combatAbilities` off (D14e) leaves online play with plain swings and martial paths only.

Lane S6 (R6.1, offline) can start its mechanical fixes (timing, buffs, procs, tools) during R1 because nothing it
does reaches online play; its number tuning (the Budgets group and the acceptance bands) waits for R3, since the
abilities are tuned against R3's offence limits (D15). R6.2 onwards needs R2, R3 and R5.1.

- [ ] **R6.1 Ability fixes (13 C9), offline**: one PR per group. Abilities' numbers are tuned against the R3 offence
  limits, not against the dropped playtest commits (D15).
  - Timing: ABL-04 (`rig.js:641-656 requestHotbarAbility`: a queued press waits for `cast.phase === 'done'`), ABL-13
    (`utility.js:53-54`: every utility gets a cooldown; Field Antidote, Lockbreaker at least 30 s).
  - Buffs and shields: ABL-05 (`effects.js:665-679`: a self shield on a live shield refreshes duration only),
    ABL-06 + STA-05 (`effects.js:505-508`: key combat-percent fortifies by stat, take the max; `statMods.js:32-48`).
  - Budgets: ABL-07 (`milestones.js:156-160`: the /3 fatigue and +0.35 potency post-pass also for combinations and
    racials), ABL-08 (capstones re-budgeted to 2.0-2.5x over their lock, 13 A7), ABL-09 (`playerWeapon.js:29`
    neutral swing mod for ability strikes), ABL-12 (`previewHits.js:80-88` Edge Ritual: refund <= cost; stand variant
    inside the ability multiplier), ABL-18 (`capstones.js:13`: the Renown term becomes live online; budget it or drop it).
  - Procs and openings: ABL-10 (`arrowFlight.js:335-341` same unaware rule for ability arrows), ABL-11
    (`arrowFlight.js:350-351` the axe opening adds, not multiplies), ABL-19 (on-strike procs once per use per target).
  - Tools: ABL-14 (`tools/matchedCombat.mjs:92-94` use production multipliers and `ablRig.mjs` timings).
  - Accept: `abilityDps.mjs` ladder abilities 1.2-1.6x of swing DPS while in use, capstones 2.0-2.5x over their lock,
    no ability below 1.0x; `ablChainCancel.mjs` shows no recovery cancel; `shieldSustain.mjs` refill <= one pool per
    duration; `node tools/combatAbilities.test.mjs` and `node tools/combatAbilityMilestones.test.mjs` updated and pass.
- [ ] **R6.2 Retire legacy weapon techniques; their item lines become passives** (D14a, D14c)
  - Closes: ABL-16; also closes for good RNG-03 (Volley/Pierce on the ballista), RNG-13 (Volley tallies Archery per
    arrow), MEL-11 (technique tempo after the frame floor), ABL-17 (technique cooldowns on restore).
  - Files: `src/combat/techniques.js` (runner, `:345` gate, `stepTechnique`), `src/combat/technique/` (blow shafts),
    `src/combat/weaponRig.js:697-701` (legacy/ability busy weaving), the `WeaponTechnique` key and hotbar entries
    (quickslots), the loot roll of the technique line in `src/items/lootRarity.js` (new drops stop rolling it), new leaf
    `src/items/techniqueLegacy.js` (conversion table), `src/combat/formulas.js:388 previewPhysicalActor` (+20% removed,
    ABL-15, D14c), `src/combat/abilities/racialIdentity.js:11` (racial passives keep their own guard and pace only).
  - Change: techniques no longer run for anyone, online or offline. An existing item's technique line stays in the save
    and stays lawful (no item-law change, no `ITEM_LAW_VERSION` bump); at runtime the affix fold reads it through
    `techniqueLegacy.js` as a passive of equal budget: each technique id and band maps to one passive line whose
    sustained gain equals the technique's measured sustained gain (`abilityCatalogue.mjs` legacy rows, 12 techniques x
    3 bands), inside the R3 gear category. The item card shows the passive instead of the technique.
  - Migration: none in saves; hotbar slots holding a technique are cleared on load (as the firearm removal did).
  - Accept: `ballistaBurst.mjs`/`maxHitChain.mjs --online` show no technique path; a new `techniqueLegacy` case in
    `itemProgression.mjs`: every converted line's sustained value within 5% of the technique it replaces; `eqpProbes.mjs`
    unchanged law findings on an all-technique-lines save. Risk: medium (players lose a button they used; announce it).
  - Ships in the same deploy as R6.4.
- [ ] **R6.3 Abilities on the damage packet** [R2, R3]: ability multiplier is packet category 6 (13 A6): one
  multiplier (techniques are gone after R6.2); opening bonuses inside R3's opening pool; capstone `ability x opening`
  bounded jointly (spec A 3.1). Closes ABL-02 (High once online). Accept: `maxHitChain.mjs --online` with abilities on
  <= 3x a neutral swing.
- [ ] **R6.4 Online enablement behind a content switch**: add `combatAbilities` to `src/mods/contentOff.js` (client and
  relay read it); `progress.js:8` becomes `contentOn('combatAbilities') && (isOnlinePage() || pageHas('abilities') ||
  preview)`; `engine.js:5` drops `ctx.online` (keeps duel, mentor, beast form; peer stays blocked: a peer's abilities run
  on its own client and arrive as hits); `previewHits.js:146 localAbilityActor`, `rig.js:642`, `racialIdentity.js:11`
  follow the same switch. Hard prerequisite: R6.1's ABL-06/STA-05 fix. The stacking combat-percent fortifies come
  only from abilities (`milestones.js:35-50`, `combinationLadders.js:6-114`, `racialProfiles.js:76`), so they are
  offline today; online they would take Speed to 150-173, and Speed 50 -> 100 alone is x1.54 median melee DPS (XV-T2).
  Ability hits on shared foes leave as ordinary `hit`/`own` frames with R5.1's sequence `q` (one
  `q` per ability use, all beats) so per-blow and per-second bounds count a multi-beat use as one. PvP: keep
  `abilityMayStrike` excluding players (D14b decided; revisit after R6). Leaps and dashes: no relay speed check exists
  outside the arena (`arenaLaw.js:209`, XV-B row 19); no displacement bound is added (D14d decided, risk accepted).
  The switch ships on for a playtest week with the off switch ready (D14e).
- [ ] **R6.5 Ability progress in online saves**: `src/saves/save.js:158,401` already writes/restores
  `combatAbilities`. Online restore recomputes the learned set from the character's skills (`progress.js trainedFor`)
  and drops ids the skills do not reach, so a forged list unlocks nothing; check the save judge's size bound accepts
  the block (512 ids max, `progress.js` `MAX_LEARNED`). No D1 migration.
- [ ] **R6.6 Cards, UI, changelog**: update `combat-abilities-overview` (the trap "abilities never reach players" no
  longer holds online), `combat-abilities-unlocks-combinations-and-racial-traits`, `spellbook-abilities-page`,
  `weapon-techniques-overview` and the other `weapon-technique-*` cards (mark retired), `martial-*` cards unchanged;
  changelog lines announcing abilities online and techniques retired (their item lines now passives).
- Accept for R6: the R6.1/R6.3 probes; `golden.mjs` re-baselined with an abilities-on online tier in `benchmarks.mjs`;
  browser: two clients online in one party, each uses a weapon, combination, racial and utility ability on a shared
  foe and on a staff boss; no "unavailable here" refusal; the foe's health agrees on both clients; a reload keeps the
  learned set and cooldowns; the Review focus 5 check (no legitimate beat dropped).
- Risk: high (new online power layer). Content switch lets the owner turn it off without a deploy of code.

## 10. R7 - Cleanup (any order, after R2)

13 Phase 4 list (MEL-09, MEL-12, MEL-13/14, MEL-15, MEL-17, STA-09, MAG-13, MAG-14, ENM-09, ENM-11, ENM-14,
ENM-15, RNG-11, RNG-14) plus ENM-17 (D19: zones stay raw until here) and every stale card. MAG-16 moved to R3.7, ABL-14 to R6.1, MEL-11 and RNG-13 close with the technique retirement (R6.2).

---

## 11. Decisions (answered by the owner, 2026-11-30)

Source of record: `docs/archive/combat-audit/DECISIONS.md`. Every answer took this plan's recommendation except the three
marked **changed**; the items above already carry each answer.

| # | Decision | Owner's answer | Sets |
|---|---|---|---|
| D1 | Over-100 skill handling (STA-14) | Interim: gear/fold skill bonus <= +40 (ceiling 180). Final: **Option A**, one curve in `skillValue` plus per-consumer bounds | S3a.6, R3.4 |
| D2 | Cap shape and values | Smooth curves with 13's endpoints: sustained offence -> x2.0, opening -> x3.0, guard floor 15% | R3.1, R4.1 |
| D3 | Crit placement | Own channel inside the composite: chance <= 60%, multiplier <= x2.8 | R3.2 |
| D4 | Hand-to-Hand past 100 | Curved growth on the weapon families' bounded curve (+20-40%) | R3.3 |
| D5 | Custom spell per-level price | Caster's current level, recomputed per cast; `SPELLS.STD` untouched | R3.5 |
| D6 | Duplicate effects in one spell | Weight 0.5^i for repeated `(type, subType)` (about 1.75x for three) | R3.5 |
| D7 | Existing custom spells after R3 | Reprice; refund the scribe gold where the price rose; nothing deleted | R3 migration |
| D8 | Vampiric Effect "when strikes" | Stop selling; cap existing items at `LEECH_CAP` 10%; players keep the items | S1.4 |
| D9 | HealthLeech(0), duplicate rows | Refuse HealthLeech(0) on new non-weapon / non-used items, existing untouched; dedup duplicate rows at runtime on old items too | S1.6, S1.7 |
| D10 | Resist cap per element | 45 per element for fold resist; immunity only from career/racial flags | S4.1 |
| D11 | Runaway mechanics | a) Molag Bal Strength <= +30. b) **changed:** Running gets no speed cap and no Running-specific bound; only the D1 curve applies through `skillValue`. c) Staff bosses and elites immune to pacify/charm. d) Language pacify <= 65% against non-bosses | S3a.2, R3.4, S2.7 |
| D12 | Enemy spell price (ENM-19) | Caster's own skills, fallback reference 50 | S4.4 |
| D13 | Boss HP by party size | `1 + 0.75 (n - 1)` (3.25x at 4) with a per-fighter damage budget | R4.4 |
| D14 | Abilities online | a) **changed:** abilities replace legacy techniques and techniques are retired for good on **every** weapon; `WeaponTechnique` lines on existing items become an equal-budget passive. b) PvP off in R6, revisit. c) +20% preview factor removed. d) No relay displacement bound (risk accepted). e) Switch on for a playtest week, off switch ready | R6.2, R6.4 |
| D15 | PR #153 tuning commits | **changed:** dropped; R6.0 removed; ability numbers start from `main` and the R3 limits | R6 intro, R6.1 |
| D16 | Respec after R3 | Free reset: `PSIJIC_SEAL_EPOCH` 0 -> 1 in R3 | R3 migration |
| D17 | Ally weight in party toughness | 0.5 per ally | R4.5 |
| D18 | Cleave semantics | Once per swing, through armour | S3b.2 |
| D19 | Sifrit magic zones (ENM-17) | Leave raw until R7 | R7 |
| D20 | Enemy melee timer | `min(playerLevel, 30)` now; revisit with C5 in R4 | S2.6, R4.3 |
| D21 | Enemy Expansion early-slot traps (ENM-03) | Interim bound in R1 (S2.8); C5 replaces it in R4 | S2.8, R4.3 |
| D22 | Ranged parity | 0.85-1.0x melee with the draw-time cost on by default | R5.4 |

Follow-on of the changed answers, recorded so nobody re-asks: with D14a and D14e together, switching `combatAbilities`
off after R6 leaves online play without any burst layer (plain swings and martial paths); with D11b, sprint speed is
whatever `((SPD + 150) / 39.5) (1.35 + s / 200)` (`motor.js:179-184`) gives at the bounded skill: about 14.2 m/s at
Speed 100 under R1's interim ceiling of 180 effective Running, up to about 17.4 m/s (Speed 100) or 18.4 m/s (Speed 115)
if R3's Option A curve tops out near 280 as spec B proposes (today: 40.2 m/s at 999). No other limit applies.

---

## 12. Parallel lanes (separate sessions, no shared files)

| Lane | Release | Owns (only it edits these during R1 / R6.1) | Waits for |
|---|---|---|---|
| S1 items/law | R1 | `src/items/itemLaw.js`, `itemFields.js`, new `lawShopRows.js`, `src/net/craft/craftLaw.js`, `server-account/src/{profCraft,judge,marketShared}.js`, `src/professions/smithItems.js`, `src/trade/marketWorld.js`, `src/magic/{enchantmentCatalogue,enchanting,enchantments,hostEnchant}.js`, `src/ui/itemMakerWindow.js`, `nyxShop.js`, `sentinelShop.js`, `wild/hopersHold.js`, `necromancy.js`, `thralls.js` | - |
| S2 doors/net/bosses | R1 | `src/net/{wire,siegeRef}.js`, `src/magic/allyCast.js`, `src/characters/{exteriorFoes,eliteFoes,enemyAttack,encounterTableDoor}.js`, `src/scenes/dungeonContext.js`, `src/systems/sifrit/sifritLaw.js` | S2.5 waits for S4.5 |
| S3a combat numbers | R1 | `src/combat/{pcaao,combatStats,formulas,playerWeapon,meleeRework,arrowFlight}.js`, `src/characters/{skills,weaponStates,martialPowers,firmamentPowers}.js`, `src/items/{artifactEffects,lootPowers,sigilSetPowers}.js` | - |
| S3b strike effects | R1 | `src/combat/ballista/ballistaFlight.js`, `src/combat/techniques.js`, `src/combat/meleeCleave.js` | `cleaveNear` change after S3a.8 |
| S3c survival | R1 | `src/characters/playerEntity.js`, `src/player/deathRespawn.js`, `src/saves/save.js` | techniques cooldown after S3b.1 |
| S4 magic/economy | R1 | `src/magic/{spellcast,effects,absorption,hostMagic,spellcost,spellMaker}.js`, `src/characters/enemyCasting.js`, `src/trade/shopStock.js` | - |
| S5 harness | R0 | `tools/combatAudit/`, `docs/archive/combat-audit/` | - |
| S6 abilities prep | R6.1 | `src/combat/abilities/`, `tools/combatAbility*.test.mjs`, `tools/matchedCombat.mjs` | R6.1's edits in `effects.js` (S4), `playerWeapon.js`, `arrowFlight.js` (S3a) and `statMods.js` land after S3a and S4 merge. R6.2-R6.6 are one lane after R3 (they touch `techniques.js`, `weaponRig.js`, `lootRarity.js`, `formulas.js`) |

`CHANGELOG.md` and `tools/codex/cards/` are shared: each lane adds its own lines/cards; merge conflicts there are
trivial and resolved at merge. R2, R3 and R4 are single-lane (they touch every host). In R5 the five items are
file-disjoint except R5.3 (item law) vs S1, which is finished by then.

## 13. Verification gate per release

| Release | Gate (all must pass before merge to `main`) |
|---|---|
| Every PR | `npm run check` (lint, `worldBudgetCheck.mjs`, `routesCheck.mjs`, `codex:check`, `tsc`, `vite build`); `node tools/plainText.mjs --check` adds no new OVER line (it already fails on `main` for Sentinel and render comments; it scans `src/` and `bible/` only); `npm run codex -- diff main HEAD` cards updated; the item's acceptance probe before/after pasted into the PR; changelog line if players notice |
| R0 | `npx eslint tools/combatAudit/`; every regenerated CSV byte-identical over two runs with `ARENA2_PATH` set; `golden.mjs --check` passes |
| R1 | each lane's probes flip as listed; `eqpProbes.mjs`, `staProbes.mjs`, `netProbe.mjs`, `xvItemsNet.mjs`, `xvMagicBosses.mjs`, `xvOver100.mjs` updated to assert the fixed behaviour; Review focus 1 (judge) for S1.x; browser: forge-free crafting + temper + market resale of a crafted piece online; Sifrit court solo and 2 players; a sneak attack and a backstab; Item Maker refusing the new duplicates |
| R2 | `golden.mjs --check` identical, `foeDoorCases.mjs` identical; browser recording comparison (dungeon, exterior, court, online co-op); world budget unchanged |
| R3 | `benchmarks.mjs --n 100` against 13 Part A A1/A2/A4 (table in the PR); `magicSpellmaker.mjs`, `magicSustain.mjs`, `meleeCore.mjs blowCeiling`, `maxHitChain.mjs --online`, `xvOver100.mjs`; both lanes (online/offline); browser: L1, L20 and L45 characters of melee, archer and mage fight a representative foe, an elite and a staff boss |
| R4 | `staEhp.mjs`, `enemyDatasets.mjs` (DEX), `bossDatasets.mjs`, `gapAllies.mjs`, `benchmarks.mjs` boss rows; Review focus 4 matrix; relay redeployed and `foeBounds` in step; browser: a wild ring elite and Sifrit with 1 and 3 players |
| R5 | `netProbe.mjs` (measure-only, then enforce), `itemProgression.mjs`, `rangedCore.mjs`, `pvpRangedRef.mjs`, `gapPeripheral.mjs` |
| R6 | `combatAbilities.test.mjs`, `combatAbilityMilestones.test.mjs`, `abilityDps.mjs`, `ablChainCancel.mjs`, `shieldSustain.mjs`, `maxHitChain.mjs --online` (abilities on); browser two-client test in R6 |

## 14. Coverage index (finding -> item)

- Security/law: EQP-01/01b S1.3; EQP-02 S1.4; EQP-12 S1.1, R5.3; EQP-13 S1.2; EQP-14 S1.5/S3a.5; EQP-15 S1.7;
  EQP-16 S1.6; NET-01 R5.1; NET-02 S2.1/S2.2; NET-03 S2.4, R2; NET-04 R4.4; NET-05 S2.2; NET-06/07/11/12 R5.2;
  NET-08/13 R5.1; NET-14 S2.1; NET-09/10 info (no change).
- Melee: MEL-01 S3a.3; MEL-02 S3b.2; MEL-03 S3a.8, R3.1; MEL-04 R2, R3.1; MEL-05/06 S3a.1; MEL-07/08/20 S3a.4;
  MEL-10 S3a.8; MEL-11 R6.2; MEL-16 R3.3; MEL-18 R2; MEL-09/12/13/14/15/17 R7; MEL-19 info.
- Stats/defence: STA-01/13 S4.1; STA-02/10/12 R4.2; STA-03 R4.1; STA-04/07/08 S3c.1; STA-05 R6.1; STA-06 R5.2;
  STA-09 R7; STA-11 S3a.1; STA-14 S3a.6, R3.2, R3.4; STA-15 S3a.2; STA-16 S3a.7; STA-17 S3a.6; STA-18/19 S4.6.
- Magic: MAG-01/02/03/04/07/11/17, SIM-02 R3.5 (MAG-17 offline part S4.6); MAG-05/06 S4.2; MAG-08/09/12/15 R3.6;
  MAG-10 R3.1; MAG-13/14 R7; MAG-16 R3.7; MAG-18 R2; MAG-19 S3c.1; MAG-20 S4.3; MAG-21 S1.8.
- Enemies/bosses: ENM-01 S2.6; ENM-03 S2.8, R4.3; ENM-02/05/10/12/13 R4.3; ENM-04/07/08, SIM-01/06 R4.4; ENM-06 S2.4; ENM-16 S2.5,
  R4.4; ENM-17 R7 (D19); ENM-18 S2.7; ENM-19 S4.4; ENM-09/11/14/15 R7.
- Ranged: RNG-01 S3b.1; RNG-03 S3b.1, R6.2; RNG-02 S2.3; RNG-04..08 R5.4 (RNG-10 deleted); RNG-09 S3a.8; RNG-11 R7; RNG-13 R6.2; RNG-00/12/14 info.
- Abilities: ABL-01 R6.4 (flips); ABL-02 R3.1, R6.3; ABL-03 S3a.8; ABL-04..13, 15, 18, 19 R6.1/R6.2; ABL-14 R6.1;
  ABL-16 R6.2; ABL-17 S3c.1 (closed for good by R6.2); ABL-20 R3.1.
- Allies/peripheral: GAP-01/02/03/07 R4.5; GAP-04/05/06 R5.5. SIM-03/04/05 R3.3.
- Equipment budgets: EQP-03 S4.1; EQP-04 R2, R3.1; EQP-05/06/08/09/10 R5.3; EQP-07 R4.2; EQP-11 info (R5.1 context).

## 15. Follow-ups from the owner's morning decisions (2026-12-01, DECISIONS.md M1-M16)

Built on `combat/integration` like the releases, each its own PR. M1-M3, M6, M8, M10-M14 confirm what is already built
(no work). New work:

- [ ] **F1 Defence follow-ups (R4)**: M4 fold/enchant armour points add to the item's own armour value and go through
  the 15% floor (STA-10, EQP-07); M5 Renown health and Firmament +75 scale by `career.hitPointsPerLevel / 13`,
  clamped 0.5-1.5x, custom classes by their own value; the even-health floor is unchanged (STA-12). Accept:
  `staEhp.mjs`, `characterScaling.mjs` warrior:mage online HP ratio moves toward the offline 2.57x; keep >= 0.15.
- [ ] **F2 Offline in-fight magicka (M16)**: offline gets the online in-fight magicka regeneration, so offline pure
  casters finish staff boss / Sifrit inside 120-240 s (R4.4 miss). Accept: `benchmarks.mjs` offline caster boss TTK.
- [ ] **F3 Signed weapon class and spell element (M9, NET-13)**: the relay signs the striker's equipped weapon class
  and the strike spell's element into the token the owner checks (R5.1 `peerBlowLaw.js`), so NET-13 closes fully.
  Relay redeploy. Accept: `netProbe.mjs` NET-13 row fully fixed, honest older clients still accepted.
- [ ] **R6.2b Retire martial paths (M15)**: martial paths (choice, powers, signatures, passives) are retired in favour
  of the ability system, like techniques in R6.2: nothing a player owns is lost (path investment refunded or converted;
  the path's passive value moves into an equivalent passive or a free respec token), old saves load, cards marked
  retired, changelog. Ships in the same deploy as R6.4. Builds on R6.2.
- [ ] **F4 Affix range rebanding (M7, 13 A7)**: after R8.
