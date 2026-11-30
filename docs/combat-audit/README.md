# Bunnyfall combat audit

A repository-wide audit of everything that decides combat numbers, done on `main` @ 66b316864 (2026-11-30). It changes
no gameplay: documents here, diagnostic scripts in `tools/combatAudit/`.

| File | What |
|---|---|
| [00-EXECUTIVE-SUMMARY.md](00-EXECUTIVE-SUMMARY.md) | The state of combat, the worst problems, their root causes |
| [01-COMBAT-ARCHITECTURE.md](01-COMBAT-ARCHITECTURE.md) | Layers, authority, sources of truth that disagree, damage doors, pipelines |
| [02-FORMULA-REFERENCE.md](02-FORMULA-REFERENCE.md) | Every live formula, in evaluation order, with file:line |
| [03-STAT-AND-SCALING-AUDIT.md](03-STAT-AND-SCALING-AUDIT.md) | Attributes, skills (incl. past 100), progression curve |
| [04-MELEE-AND-RANGED-AUDIT.md](04-MELEE-AND-RANGED-AUDIT.md) | Weapon families, ranged, the multiplicative stack, abilities, techniques, martial paths |
| [05-MAGIC-AUDIT.md](05-MAGIC-AUDIT.md) | Spell pricing, spellmaking, sustain, loops |
| [06-EQUIPMENT-AND-ENCHANTMENT-AUDIT.md](06-EQUIPMENT-AND-ENCHANTMENT-AUDIT.md) | Item pipeline, materials, rarity, ladder, enchantments |
| [07-BUFFS-AND-STATUS-EFFECTS.md](07-BUFFS-AND-STATUS-EFFECTS.md) | Modifier catalogue, recast rules, stacking matrix |
| [08-DEFENSE-AND-SURVIVABILITY.md](08-DEFENSE-AND-SURVIVABILITY.md) | Damage-taken order, EHP by build, immortality combos |
| [09-ENEMY-AND-ENCOUNTER-AUDIT.md](09-ENEMY-AND-ENCOUNTER-AUDIT.md) | Enemy stat build-up, progression gap, variants, bosses |
| [10-MULTIPLAYER-INTEGRITY.md](10-MULTIPLAYER-INTEGRITY.md) | Authority, what holds, what a modified client can do |
| [11-NUMERICAL-BENCHMARKS.md](11-NUMERICAL-BENCHMARKS.md) | Builds x tiers, TTK, max hits, sustain, EHP; simulation findings |
| [12-BUG-AND-EXPLOIT-REGISTER.md](12-BUG-AND-EXPLOIT-REGISTER.md) | Every finding with full evidence (generated) |
| [13-COMBAT-RECONSTRUCTION-PLAN.md](13-COMBAT-RECONSTRUCTION-PLAN.md) | Numerical foundation and implementable work packages |
| [14-AUDIT-COVERAGE.md](14-AUDIT-COVERAGE.md) | What was verified, run, read, or left open, and why (incl. the cross-validation) |
| [15-FIX-PLAN.md](15-FIX-PLAN.md) | The implementable fix plan: releases R0-R7, lanes, acceptance checks |
| [DECISIONS.md](DECISIONS.md) | The owner's answers to the plan's 22 decisions |
| [AUDIT_STATE.md](AUDIT_STATE.md) | How the audit was run and how to resume it |
| `work/` | The investigators' full notes: the single source of evidence the documents above cite; `work/XV-*.md` are the cross-validation verdicts |
| `data/` | Generated datasets (CSV/JSON); never edit by hand |

Regenerate the register after editing any note: `node tools/combatAudit/buildRegister.mjs`.
Re-measure after any combat change: `node tools/combatAudit/benchmarks.mjs --n 100`.
