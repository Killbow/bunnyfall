# Cross-validation brief (2026-11-30)

Two external audit specs were received after the combat audit merged (PR #232):

- `C:\Users\emanu\Downloads\adversarial_combat_audit_implementation_spec.md` (spec A: security blockers, audit-tool
  bugs, reconstruction formulas)
- `C:\Users\emanu\Downloads\player_capabilities_audit_implementation_spec.md` (spec B: over-100 skills/stats,
  enchantment slot stacking, mandatory bug table, rebalance options)

Both were written against `345d284e85`, which is **32 commits older** than the audited tree (`66b316864`) and current
`main` (`f7bff1fac`). Line numbers in the specs may be stale: always re-locate the symbol in today's checkout.

The specs also quote a "realm calibration corpus" (330 exported live saves, 9,718 D1 product rows). We do not have it.
Claims that rest only on that corpus are **UNVERIFIABLE-HERE**; the code mechanism behind them can still be checked.

## Rules for every cross-validation worker

1. **Do not modify production code** (`src/`, `server/`, `server-account/`, `selfhost/`, `vendor/`). Only
   `docs/archive/combat-audit/`, `tools/combatAudit/` (and new probe scripts there) may change.
2. Every verdict cites today's `file:line` and says how it was checked: **script** (production code imported and run in
   node, script in `tools/combatAudit/`), or **read** (traced, not run). Prefer script for anything numeric.
3. Verdict words: **CONFIRMED** (as stated), **PARTIAL** (mechanism real, numbers/scope differ: say how),
   **REFUTED** (say why, with evidence), **ALREADY-KNOWN** (give the existing audit ID), **UNVERIFIABLE-HERE**.
4. Probe scripts: deterministic (seeded mulberry32, and `Math.random` swapped for the seeded source while production
   code runs), ARENA2 from `process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2'`, plain ESM `.mjs`, must pass
   `npx eslint tools/combatAudit/`.
5. Write your verdict table to your own `work/XV-*.md` file **as you go** (one row per claim, never batch at the end),
   so a fresh session can resume.
6. Confirmed **new** findings go into the area note you own (below), in that note's existing heading format, with the
   next free ID for that area, and the standard fields: severity, affected systems, file and function, root cause,
   expected vs actual, reproduction, numbers, recommended fix, regression risk, verification status, plus a line
   `Source: cross-validation of external spec A|B, 2026-11-30.` Severity scale: critical / high / medium / low / info.
7. Reclassifying an existing finding: edit its severity in place and add one line
   `Reclassified 2026-11-30 (cross-validation): <old> -> <new>, because ...`.
8. Do **not** run `tools/combatAudit/buildRegister.mjs` and do not edit `00..14-*.md`; the lead does both.

## Ownership (no two workers edit the same file)

| Worker | Own verdict file | May edit area notes | Scope |
|---|---|---|---|
| XV-A items/net | `work/XV-items-net.md` | `work/NET-multiplayer.md`, `work/EQP-equipment.md` | spec A s.1; spec B bugs 1-4 (enchant signs, HealthLeech(0), SoulBound, RepairsObjects) |
| XV-B stats/skills | `work/XV-stats-skills.md` | `work/STA-stats-defense.md`, `work/MEL-core-melee.md` | spec B s.1.1, 2.1, 2.2, bugs 6-10 and 12 (crit, luck, speed, dodging, display, Molag Bal, silver, offline cost/mercantile); spec A 3.1/3.2 bug claims |
| XV-C magic/bosses | `work/XV-magic-bosses.md` | `work/MAG-magic.md`, `work/ENM-enemies.md` | spec B bugs 5, 11, 12 (absorption loop, Sifrit court, pacifyImmune, ally ExtraSpellPts); spec A 3.3 bug claims (enemyCasting, absorption), 3-slot nuke, cast floor order |
| XV-T1 bench tools | `work/XV-tools-bench.md` | `work/RNG-ranged.md` | spec A 2.1, 2.2, 2.6 items for benchmarks/rangedCore/magicSpellmaker/magicSustain; RNG-10 retraction |
| XV-T2 probe tools | `work/XV-tools-probes.md` | none | spec A 2.3, 2.4, 2.5, 2.6 items for abilityDps/enemyDatasets/meleeCore/itemProgression/maxHitChain/bossDatasets/staEhp |
