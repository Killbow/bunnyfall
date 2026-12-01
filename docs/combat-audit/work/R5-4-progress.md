# R5.4 progress: ranged costs (13 C8, owner decision D22)

Worktree `.claude/worktrees/r5-4-ranged`, branch `combat/r5-4-ranged`, base `combat/integration` `6fb29d8f7` (R0-R4).
Closes RNG-04, RNG-05, RNG-06, RNG-07, RNG-08 (RNG-10 was retracted by XV-T1; RNG-02 closed in R1 S2.3; the ballista
mechanics of R1 S3b.1 are unchanged).

## Re-measured on the R4 base (before)

`node tools/combatAudit/rangedCore.mjs --n 4000` on `6fb29d8f7` (the committed `data/ranged-summary.txt` predated R3 and
was stale; `ranged.csv` was current). Long Bow / Longsword of the same metal, same build, same PCAAO core, no draw cost:

| | Iron | Elven | Daedric |
|---|---|---|---|
| A100 L30 tough, nominal (60 fps) | 1.19 (1.16) | 1.13 (1.11) | 1.04 (1.01) |
| A100 L30 armoured | 1.16 (1.13) | 1.13 (1.10) | 1.02 (1.00) |
| A140 L30 (tough = armoured) | 1.19 (1.17) | 1.13 (1.11) | 1.04 (1.01) |

Every rank A25-A140: 0.85-1.22x. DPS at A100 vs tough: Long Bow Iron / Elven / Daedric 20.60 / 22.59 / 28.10, crossbow
19.77 / 21.14 / 25.12 (0.87-1.02x the bow), ballista direct 11.36 / 12.32 / 14.69 (0.52-0.55x).

## What changed

- **The draw is the price (RNG-05, D22).** `src/combat/balance/ranged.js` (new leaf, `RANGED`, re-exported by
  `balanceConfig.js`) and `src/combat/bowDraw.js` (new): a Short or Long Bow shot is priced by its draw whenever RR
  advanced archery is on (`drawPriced`; forced on online, default on offline).
  - RR's damage ramp, x(ms / 800), ends at `RANGED.DRAW.fullDrawMs` 500 ms (`rrRealism.js RR_FULL_DRAW_MS`), where the
    mod's own -10 accuracy band ends; the accuracy bands are Hazelnut's (-40 under 200 ms, -10 under 500, +10 from 1 to
    2 s, -10 past 5 s). Kept at 800 ms the bow fell to 0.72-0.86x (too far under D22).
  - A draw-priced bow keeps `RANGED.DRAW.recovery` 0.9 of the classic recovery (`bowRecovery`, `PlayerWeapon._tuneClassic`,
    the Weapon Widget's sprite timing).
  - BowDrawback is on by default (`settings.js PORT_DEFAULTS`; DFU ships it off). Off, the bow rests drawn after its
    recovery and that rest is its draw (`restedDrawMs`, up to `restedMaxMs` 1500); a held button (or a press made during
    the recovery) looses at the full draw. Both modes pay the same price: 1.70-1.73 s a full-draw cycle at Speed 80, 60 fps
    (`rangedSwingState.mjs`), against 1.50 s before.
  - Crossbow: `CROSSBOW_COOLDOWN_MULT` 2 -> 2.4 (it pays no draw; without this it would be 1.14-1.2x the priced bow).
    Ballista unchanged.
- **Priced at release (RNG-04).** `PlayerWeapon._release` notes the draw (`noteRelease`); the shaft takes it when it is
  fired (`ArrowFlight.fire` and the dungeon `fireArrow` -> `shaftRelease` -> `m.drawMs`), and `playerArrowHitFoe` reads
  `m.drawMs` with no swing modifier (`SHAFT_SWING` 0/0) instead of the bow machine's state and last draw at impact. The
  duel / siege / wild lane sends the shaft's draw and no swing (`combatFrame.js`); `resolveDuelStrike` prices an arrow
  without a swing unless one is named (a client before R5.4 still names StrikeDown and is accepted). Technique and
  ability shafts keep reading the bow at impact (techniques retire in R6.2).
- **Weak point reachable (RNG-06).** `autoaim.js shotAimToward`: a shot whose ability pays a weak-point bonus keeps the
  crosshair's height on the locked body (plus the 0.11 m shaft drop); others lock to the chest as before (`rig.js`).
- **Torch fire bounded (RNG-07).** `Throwing.Magnitude` gets `min 0, max 10, range`; `coerce` clamps bounded tuples
  and keeps a range's high end at or above its low end. Online, `ONLINE_ROOM_MOD_KEYS['handheld-torches']` forces
  Accuracy 50, Duration 3, Magnitude [1, 2]; the rest of the mod stays each player's. `onlineSync` compares tuple
  values by value.
- **Swept body test (RNG-08).** `arrowFlight.js shaftMeetsBody` / `shaftStrikePoint`: a player's shaft meets bodies
  along each step, nearest first, in `ArrowFlight` and the dungeon lane (foes, boss, rival, crystals, host bodies), with
  each body's own radius. It strikes at the step's end when that is inside the body (unchanged from the point test, so
  a ballista bolt bursts where it did: `ballistaBurst.mjs` all PASS), else mid-way through the body. Missed passes:
  arrow 1.6 / 7.0 / 17.7 / 58.1 % at 60 / 30 / 20 / 10 fps -> 0 % at every rate. Enemy shafts keep the point test.
  Foes still have no sprite-sized `ai.radius` (0.45 m unless set): not done here.

## Acceptance (after)

`node tools/combatAudit/rangedCore.mjs --n 4000`, "Bow vs melee" (cost on = the DPS-best release of 500 / 1000 ms):

| | Iron | Elven | Daedric |
|---|---|---|---|
| A100 L30 tough, nominal (60 fps) | 1.02 (0.99) | 0.97 (0.94) | 0.89 (0.86) |
| A100 L30 armoured | 0.99 (0.96) | 0.97 (0.94) | 0.88 (0.85) |
| A140 L30 | 1.03 (1.00) | 0.97 (0.94) | 0.89 (0.87) |

- D22 band 0.85-1.0 at A100/A140: **60 fps 0.850-0.995 (in band)**; nominal 0.877-1.027 (Elven and Daedric in band,
  Iron 1.02-1.03 over). The Iron-to-Daedric spread (1.17x) is as wide as the band (1.18x), so no single price fits every
  metal in both columns; the 60 fps column is the game's framed cadence (XV X5).
- Every rank A25-A140: 0.76-1.78x. The top is A50 vs the armoured foe with Daedric (0.71 per blow, ~3% to hit): RR's
  +10 accuracy band at a 1 s draw lifts the bow from ~3% to ~13%. Below A100 tough rows are 0.89-1.06x.
- DPS at A100 vs tough (default lane): Long Bow Iron / Elven / Daedric 17.69 / 19.41 / 24.19 (-14%), crossbow
  16.98 / 18.15 / 21.57, ballista direct unchanged.
- Crossbow vs the cost-on bow (A100/A140, nominal and 60 fps): **0.89-1.02x**; Royal Ballista direct **0.60-0.68x** on
  one body, plus a full blow on up to 3 other bodies inside 3.5 m.
- `pvpRangedRef.mjs`: unchanged and sane (crossbow `siegeBlowMax` 142 / arena 122, ballista 136 / 122, shafts dealt 30).
- `rangedSwingState.mjs` (rewritten: drives the real `PlayerWeapon`): the shafts carry 500 / 1000 / 514 ms (on, on +10,
  off) whatever range they fly. `weakPointAutoaim.mjs`: head aim reaches the weak point (0.79-1.12 of the height) at
  every range and eye height; the chest lock is unchanged (0.56-0.62 level).
- `benchmarks.mjs` bow rows now use the production bow (full draw, recovery x0.9, no swing modifier).

## Golden (`golden.mjs --check`, not rewritten)

`node tools/combatAudit/golden.mjs --check` (6 min): three probes moved, every other probe the same (meleeCore,
magicSustain, magicSpellmaker, staEhp, bossDatasets, maxHitChain --online, enemyDatasets both, gapAllies).
- rangedCore (stdout, ranged.csv): the draw cost, the bow recovery, the crossbow reload, no swing on a shaft, the swept
  body test column. `ranged.csv` byte-identical over two runs; `data/ranged-summary.txt` regenerated.
- benchmarks (stdout, benchmarks.csv): the Long Bow rows (end 60 s DPS 31.6 -> 23.6, opt 94.9 -> 68.3, extreme
  136.7 -> 97.3; period 1.5 -> 1.733 s at end) and the party row (370.6 -> 345.4). The bench used to price every
  shaft as a StrikeDown release (+4 damage, -10 to hit), which in PvE only arrows landing at 2-4 m or 40-50 m got, so its
  bow fell further than rangedCore's (-14%). Against the bench's Claymore the end-tier bow is 0.72x (was 0.96x).
- abilityDps (ability_dps.csv, rotation_dps.csv): the 39 rows each of short-bow, long-bow, crossbow and ballista
  abilities (offline only until R6). With BowDrawback on by default the bow idles undrawn, so an ability shot from
  rest takes the 3 draw ticks first (lastHitS +0.2 s); the bow recovery is x0.9 and the crossbow x2.4. No other row moved.
golden.json is not rewritten (the lead does after merging the lanes).

## Checks

- `npm run lint`, `npm run types`: clean. `node tools/worldBudgetCheck.mjs`: within budget. `node tools/routesCheck.mjs`: ok
  (no route). `npm run codex:check` (after `sed -i 's/$//' tools/codex/cards/*.md`): PASS, no card content diff
  beyond the four cards touched. `node tools/plainText.mjs --check`: no new OVER line (identical to the base).
- `npx vite build`: fails with EMFILE (too many open files) as on the base; not a code error.
- `ballistaBurst.mjs`: every case PASS (the swept test keeps the burst point). `pvpRangedRef.mjs` unchanged.
- Cards: new `ranged-draw-cost-and-release-pricing`; updated `arrow-flight-and-conjured-arrows`,
  `combat-abilities-autoaim-and-leaps`, `pcaao-hit-damage-and-condition-bands`. CHANGELOG: six lines (2026-12-01).
- No relay or account-service change: nothing to redeploy on the box beyond the client.

## Not verified

- Browser: not possible here. Untested in game: the draw-and-release feel (mouse, pad, touch), the BowDrawback-off
  auto draw, the Weapon Widget sprite timing with the shorter recovery, a duel arrow.
- Players who saved "Draw and release bows" off keep it off (they pay through the rested draw).

## Decisions for the owner

- The acceptance column: 60 fps (in band) vs nominal (Iron 1.03 over). Tightening Iron needs a weapon-material change,
  not a ranged cost.
- RR's +10 accuracy band makes a long draw strong at low Archery against armour (A50: up to 1.78x a Longsword that
  barely hits). Keep (RR's design) or cap the band below A75.
