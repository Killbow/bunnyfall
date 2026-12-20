# R5 lane brief (shared by the five R5 workers, 2026-12-01)

Release R5 of `docs/archive/combat-audit/15-FIX-PLAN.md` (section 8): multiplayer hardening and the remaining budgets, as five
parallel lanes. Each lane works only in its own worktree under
`C:\Users\emanu\Documents\Codex\bunnyfall\.claude\worktrees\` (branch `combat/r5-<n>-<name>`, cut from
`combat/integration`, which holds R0-R4). Windows; Bash tool with POSIX syntax; always `cd` into your worktree first;
never bare `git stash`. `ARENA2_PATH=C:/Users/emanu/Documents/Codex/bunnyfall-data/ARENA2` for every probe.

Read in your worktree: the plan's "Global constraints", "Review focus", section 8 (your item), section 13 (R5 gate),
`docs/archive/combat-audit/DECISIONS.md`, `docs/archive/combat-audit/13-COMBAT-RECONSTRUCTION-PLAN.md` (your item's 13 work package),
the evidence notes in `docs/archive/combat-audit/work/` for the finding IDs your item closes, the R2-R4 progress files
(`work/R2-progress.md`, `R3-progress.md`, `R4-defence-progress.md`, `R4-foes-progress.md`: the damage packet, foe door,
balance files under `src/combat/balance/`), `CLAUDE.md`, `docs/GUIDE.md`.

Lane domains (stay inside yours; another lane owns the rest; if you must touch a file outside, keep the edit minimal
and say so in your final reply):
- R5.1 net: `src/net/wire.js`, relay `server/src/**`, owner-side hit validation in the foe door hosts, `hit`/`own`
  frame sequence `q`, `netProbe.mjs`.
- R5.2 budgets: Honor and progression (`src/party/honor*`, renown/progress budgets, `server-account/src/progress.js`,
  `budget.js`, `renownTracks.js`, the skill-XP paths STA-06 names).
- R5.3 items: item law and loot power budget (`src/items/itemLaw.js`, `lootRarity.js`, `lootPowers.js`, sigil/set
  files, artifacts, `server-account/src/judge.js` wealth), `eqpProbes.mjs`, `itemProgression.mjs`.
- R5.4 ranged: bows, crossbow, ballista, arrow flight, draw time (`src/combat/arrowFlight.js`, RR archery in
  `src/mods/rrRealism.js` / `rrInstall.js`, heavy gear), `rangedCore.mjs`, `pvpRangedRef.mjs`.
- R5.5 consumables: potions, alchemy, food/provisioning, falls, traps, drowning, survival/sunlight damage,
  `gapPeripheral.mjs`.

Rules: no production behaviour beyond your item; update the probes that asserted old behaviour; regenerate your
datasets; `npm run lint`, `npm run types`, `node tools/worldBudgetCheck.mjs`, `node tools/routesCheck.mjs` (a new
account route needs `ROUTES` in `server-account/src/service.js` plus `index.js`), `npm run codex:check` (first
`sed -i 's/\r$//' tools/codex/cards/*.md`; no git diff results). `npx vite build` fails here with EMFILE even on base:
try once, report. Codex cards updated; `CHANGELOG.md` plain-words lines if players notice. Do not rewrite `golden.json`
(the lead does after merging all lanes); `golden.mjs --check --only <probes>` to list what moved is fine. Item law
changes: Review focus 1 (no honest live item convicted) is mandatory evidence. Relay or account-service changes: say
the box must redeploy. Browser testing is not possible; say so.

Git: one PR per item or tightly coupled group, base `combat/integration`, `gh pr create --repo Killbow/bunnyfall`.
Never merge, never push to main or combat/integration. Commits end with
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; PR bodies end with
`🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Progress file:
`docs/archive/combat-audit/work/R5-<n>-progress.md` in your worktree. If a target needs a decision the owner has not made,
do the parts that do not, document the decision needed, and continue. Final reply under 250 words: PR links, branch
names, before/after numbers, acceptance pass/miss, decisions needed, redeploy needs, unverified.
