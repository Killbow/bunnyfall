---
slug: "sifrit-forbidden-one-overview"
title: "Sifrit the Forbidden One: Necromancer Mini-Boss, Telegraph Blows, and Summons"
domain: "enemies"
kind: "overview"
parent: null
files:
  - "src/systems/sifrit/sifritLaw.js"
  - "src/systems/sifrit/sifritInstall.js"
  - "src/systems/sifrit/sifritFight.js"
  - "src/ai/blowShapes.js"
  - "src/ui/sifritBar.js"
  - "src/ui/gateBossBar.js"
  - "src/characters/foesWorld.js"
  - "src/scenes/frame/peopleFrame.js"
  - "src/characters/exteriorFoes.js"
  - "src/systems/eliteDungeons/edFoes.js"
  - "src/tools/staffCommandsHost.js"
  - "public/art/bunnyfall-sifrit/sifrit.png"
  - "public/art/bunnyfall-sifrit/sifrit-front-quarter.png"
  - "public/art/bunnyfall-sifrit/sifrit-side.png"
  - "public/art/bunnyfall-sifrit/sifrit-back-quarter.png"
  - "public/art/bunnyfall-sifrit/sifrit-back.png"
routes: []
tables: []
replacesBible:
  - "12-Enhanced-AI/Sifrit.md"
related:
  - "staff-events-packs-and-mini-boss"
  - "boss-traits-overview"
  - "boss-traits-carriers-wire-and-hud"
  - "arena-enemy-telegraph-blows"
invariants:
  - "`SIFRIT_ID = 3072` (`src/systems/sifrit/sifritLaw.js`, cloned from Mummy `SIFRIT_MUMMY = 19` at level `30` with `SIFRIT_ARCHIVE = 1700` across `SIFRIT_RECORDS = 25` records and `SIFRIT_PURPLE = [0.66, 0.22, 0.98]`) sets her health to `sifritHpFor(1)` (R4.4: 165 s of the reference budget `bossDpsRef(30)` on the lane, x(1 + 0.75 (n - 1)) for her court) via `promoteStaffBoss`, and `makeSifrit` runs idempotently inside `spawnFoe` for both owned enemies (`puppet` false) and peer puppets."
  - "`bossifyBlow` scales `BLOW[kind].mult` by `SIFRIT_BLOW_X = 4` across `SIFRIT_BLOWS` (lunge `26` m as a fan of `5` lanes `0.7` m half-wide, `11` deg apart, `1.2` s; sweep `9` m `110` deg / `1.0` s; ring `6.5..8.5` m / `1.5` s), each blow meets her per-fighter budget (R4.4, `bossBudgetTake`; no party toughness, spells land whole), `guardSifritHealth` caps any write past the doors at 2% of her health, and `sifritImmuneToKill` blocks instant-kill effects with `SIFRIT_IMMUNE_TEXT`."
  - "Owned living Sifrits summon `SIFRIT_SUMMON_N = 1` Mummy in `SIFRIT_SUMMON_RING` (`[4, 9]` m, first call `2` s after engagement, then every `SIFRIT_SUMMON_EVERY_S = 22` s or `0.75x` below half health, capped at `SIFRIT_SUMMONS_MAX = 3` and despawned when no owned Sifrit remains), while `sifritBarOf` and `sifritBarModel` (`src/ui/sifritBar.js`) drive `drawGateBossBar` within `120` m."
traps:
  - "`makeSifrit` sets `SIFRIT_SIZE_PCT = 56` after `promoteStaffBoss` to bypass the `150..300` boss scale clamp, and `sifritRow` `8400` health serves only table multipliers while `promoteStaffBoss` assigns `sifritHpFor(1)`. Her capsule uses `sifritBodyScale` (`0.56`), so the hitbox follows her drawn size; without it the box would follow the `5.35` m source picture."
  - "Buffs live in `sifritLaw.js`: `SIFRIT_SPELL_TAKEN` (retired by R4.4: `1`), `SIFRIT_SPEED_X`, `SIFRIT_BLOW_CHANCE`, `SIFRIT_COOLDOWN_X`, `SIFRIT_BLOW_RANGE`, and `SIFRIT_PLAYER_PRIORITY` in `getTargets`."
  - "Her art is one picture per facing (`SIFRIT_FACING_ART` in `sifritInstall.js`, record `r` loads facing `r % 5`: front, front three-quarter, side, back three-quarter, back, all turned to the viewer's left, 125x214 with the feet on row 206). `isBackFacing` (`src/characters/enemyMotor.js`) counts facings 3 and 4 as behind her, so her back shows exactly where a backstab can land; a redrawn facing 3 must still read as her back."
  - "`sifritFrame` lives in `src/characters/foesWorld.js` and runs from `src/scenes/frame/peopleFrame.js` prior to enemy movement rather than directly in `src/scenes/world.js`."
dfu: []
tags:
  - "sifrit"
  - "boss"
  - "staff-event"
  - "necromancy"
  - "telegraph"
---

# Sifrit the Forbidden One: Necromancer Mini-Boss, Telegraph Blows, and Summons

Sifrit the Forbidden One (`SIFRIT_ID = 3072`) is a staff-event and elite-dungeon necromancer mini-boss combining custom telegraph shapes, hit caps, mummy summons, and a boss bar.

- **Identity and Promotion:** `src/systems/sifrit/sifritLaw.js` and `src/systems/sifrit/sifritInstall.js` clone `SIFRIT_MUMMY = 19` at level `30` (`SIFRIT_ARCHIVE = 1700`, `SIFRIT_RECORDS = 25`, `SIFRIT_PURPLE = [0.66, 0.22, 0.98]`, `public/art/bunnyfall-sifrit/sifrit.png`). Inside `spawnFoe` (`src/characters/exteriorFoes.js`, `src/systems/eliteDungeons/edFoes.js`), `makeSifrit` promotes owned enemies to `sifritHpFor(1)` (R4.4: `bossSoloHealth(30)` x the party factor, `SIFRIT_FIGHTERS = 1`; `sifritRow` holds `8400` for table multipliers only) via `promoteStaffBoss` (`hp = 0` on peer puppets) and sets `SIFRIT_SIZE_PCT = 56` afterward to bypass the `150..300` boss scale clamp. `src/tools/staffCommandsHost.js` registers `["Sifrit", SIFRIT_ID]` in `MONSTERS` for `/spawn sifrit`.
- **Telegraphs and Defenses:** In `src/systems/sifrit/sifritFight.js` and `src/ai/blowShapes.js`, `bossifyBlow` multiplies `BLOW[kind].mult` by `SIFRIT_BLOW_X = 4` across `SIFRIT_BLOWS` (`lunge` `26` m as a fan of `5` thin lanes via `laneOffsets`, `sweep` `9` m `110` deg, and `ring` `6.5..8.5` m); `sifritFxPlan` draws the sheets small to match. each blow meets her budget (`bossBudgetTake`), and `sifritImmuneToKill` blocks instant-kill effects with `SIFRIT_IMMUNE_TEXT`.
- **Summons and HUD Bar:** Executed via `sifritFrame` (`src/characters/foesWorld.js`, called from `src/scenes/frame/peopleFrame.js`), owned living Sifrits summon `SIFRIT_SUMMON_N = 1` Mummy in `SIFRIT_SUMMON_RING` (`[4, 9]` m) `2` s after engagement and every `SIFRIT_SUMMON_EVERY_S = 22` s (`0.75x` below half health, capped at `SIFRIT_SUMMONS_MAX = 3`). Within `120` m, `sifritBarOf` and `sifritBarModel` (`src/ui/sifritBar.js`) drive `drawGateBossBar` (`src/ui/gateBossBar.js`).
