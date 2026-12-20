# Wave 6 brief (R6.3-R6.6, R6.2b, F1, F2, F3), shared by five parallel workers, 2026-12-01

Plan: `docs/archive/combat-audit/15-FIX-PLAN.md` section 9 (R6) and section 15 (follow-ups F1-F3, R6.2b; added 2026-12-01, so
read it from the audit checkout `C:\Users\emanu\Documents\Codex\bunnyfall\docs\combat-audit\15-FIX-PLAN.md` if your
worktree's copy lacks section 15). Owner decisions: `C:\Users\emanu\Documents\Codex\bunnyfall\docs\combat-audit\DECISIONS.md`
(D1-D22 and the morning M1-M16). Each worker owns one worktree under
`C:\Users\emanu\Documents\Codex\bunnyfall\.claude\worktrees\` (branch `combat/<name>`, cut from `combat/integration`,
which holds R0-R5, R6.1 and R6.2). Windows; Bash tool with POSIX syntax; always `cd` into your worktree first; never
bare `git stash`. `ARENA2_PATH=C:/Users/emanu/Documents/Codex/bunnyfall-data/ARENA2` for every probe. The disk is
nearly full (about 49 GB free): delete scratch output you create, do not copy node_modules again.

Read in your worktree: the plan's "Global constraints" and "Review focus", your item, section 13, the evidence notes in
`docs/archive/combat-audit/work/` for your finding IDs, the progress files of earlier releases (`work/R2-progress.md`,
`R3-progress.md`, `R4-defence-progress.md`, `R4-foes-progress.md`, `R5-*-progress.md`, `R6-1-progress.md`,
`R6-2-progress.md`), `CLAUDE.md`, `docs/GUIDE.md`.

Domains (stay inside yours; another worker owns the rest; if you must touch a file outside, keep it minimal and report it):
- **r6-3-online** (R6.3, R6.4, R6.5, R6.6): `src/combat/abilities/**`, `src/mods/contentOff.js`, the ability save
  block in `src/saves/save.js`, ability cards. Abilities on the damage packet, the content switch on for a playtest
  week (D14e), PvP off (D14b), no relay leap bound (D14d), progress in online saves, cards/UI/changelog.
- **r6-2b-martial** (R6.2b, M15): `src/characters/martialPaths.js`, `martialPowers.js`, the martial path UI and cards,
  the technique runner where martial signatures still use it (`src/combat/techniques.js`, `src/combat/technique/`).
- **f1-defence** (F1, M4 + M5): fold/enchant armour points (`src/magic/enchantments.js` armour fold, `src/combat/pcaao.js`
  armour row, `src/combat/core/playerDoor.js` only if needed), `src/characters/renownLayer.js`, `firmamentPowers.js`
  health term, `levelEven.js` (read only).
- **f2-offline-mp** (F2, M16): offline in-fight magicka regeneration (`src/magic/**` regen, the offline lane in
  `src/platform/onlineLane.js` consumers, magicka tick in hosts via leaf modules only).
- **f3-signed** (F3, M9): relay token for the striker's weapon class and spell element (`server/src/**`,
  `src/net/wire.js`, `src/net/peerBlowLaw.js`), `netProbe.mjs`.

Rules: implement exactly your item; update the probes that asserted old behaviour; regenerate your datasets; `npm run
lint`, `npm run types`, `node tools/worldBudgetCheck.mjs` (host files must not grow), `node tools/routesCheck.mjs`,
`npm run codex:check` (first `sed -i 's/\r$//' tools/codex/cards/*.md`; no git diff). `npx vite build` may fail with
EMFILE here; try once, report. Codex cards; `CHANGELOG.md` plain-words lines when players notice. Do not rewrite
`golden.json`; `golden.mjs --check --only <probes>` to list what moved is fine. Item-law-touching changes: Review focus 1
evidence. Relay or account-service changes: say the box must redeploy. Browser testing is not possible here; say so.

Git: one PR per item or tightly coupled group, base `combat/integration` (or stacked on your own previous branch),
`gh pr create --repo Killbow/bunnyfall`. Never merge, never push to main or combat/integration. Commits end with
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; PR bodies end with
`🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Progress file `docs/archive/combat-audit/work/<name>-progress.md`.
If something needs an owner decision, do the rest, document it, continue. Final reply under 250 words: PR links, branch
names, before/after numbers, acceptance pass/miss, decisions needed, redeploy needs, unverified.
