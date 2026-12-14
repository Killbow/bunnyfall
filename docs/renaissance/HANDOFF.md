# Handoff

Where the gameplay renaissance stands. Read first; update before a session ends or the context is compacted.
Branch: `claude/peaceful-fermi-tbhh80` (pushed; no pull request; nothing merged to main).

## Completed

| Item | What changed | Verified by |
|---|---|---|
| P1 opener quests over chargen | `mainSpine.js openersOwed` owes nothing while `chargenDone !== true` | `tools/mainSpine.test.mjs`; `tools/introOrderProbe.mjs` passes in the browser |
| P2 chargen confirm key | The race card and the tavern pages mark their default button (`data-chargen-default`), and Enter presses it; the classic gender step confirms on Enter | `tools/chargenKeys.test.mjs`; first-hour probe passes race and gender in the browser |
| P3 dodge cancelled swing recovery | `owedRecoverySeconds` (weaponStates.js) is kept as a lockout by `PlayerWeapon.endLoadoutAttack` | `tools/swingRecovery.test.mjs` and the bench check `tools/benchDodge.test.mjs` (a real double tap through the motor and rig; both fail without the fix) |
| F5 dodge sound and setting (D-2 b) | `dodgeTap` preference, `stats.dodged` whoosh | `tools/dodgeSetting.test.mjs`, `tools/benchDodge.test.mjs` |
| READ-07 spell damage sign | Foe damage shows a plain number, not "+N" | Code review only |
| READ-08 event boss compass mark | `eventBoss` now reaches `drawEnhancedHud` | Code review only |
| Test preset names | `applyTestCharacter` sets first and last names on both sides of headless chargen; before, every `?test=` start opened the modal name window and paused the world | `tools/combatPreview.test.mjs` (fails without the fix); browser screenshot shows no name window |
| Docs | README, DIRECTION, AUDIT (baseline and scorecard), ROADMAP, DECISIONS (D-1..D-7 answered), TESTING, six area audits in `work/` | |

## Active tasks

1. **Test bench (T3).** Done: `tools/lib/bench.mjs` (node, fake clock, scripted input; the real character, motor and
   weapon rig) and `tools/lib/probe.mjs` (shared browser runner; `introOrderProbe` moved onto it and passes). The
   reason and the limits are in TESTING.md. Next: foes and `resolveHit` in the bench.
2. **First-hour probe stalls at the class step.** Race and gender pass; the flow stays on `class` after the probe's
   Enters. Not yet known whether the game or the probe is at fault. Screenshots: run `tools/firstHourProbe.mjs`.
3. **Roleplay and Storyforge, Phase 0 audit.** The owner gave two further briefs that continue this initiative: "The
   Living Roleplay World" (identity, social actions, in-character chat, authored documents, letters, noticeboards,
   contracts, establishments, organizations, scenes, dice, props, events, chronicles, creator permissions, five
   vertical slices) and "Storyforge" (its flagship: player-authored adventures in a hybrid world/anchor/instance model
   with a shared When/If/Then/Remember narrative runtime). Storyforge is the roleplay brief's adventure framework, not
   a second one. Six area audits are being written to `work/`: SF-NARRATIVE, SF-WORLD, SF-AUTHORING, SF-SOCIAL,
   RP-PRESENCE, RP-COMMS. They are reconciled into `ROLEPLAY.md` (direction, audit, shared architecture, backlog)
   and `STORYFORGE.md`, with rows in ROADMAP.md and questions in DECISIONS.md.

## Important decisions

- D-1 c: Favor legendaries left as they are. D-2 b: dodge sound and setting. D-3 b: shield guard plus timed parry
  (after E1/E2). D-4 a: garrison roles. D-5 a: territory credit from harvest, craft and farm work, capped per member per
  day. D-6 b: retire Starfall. D-7 a: raid leader and species by encounter level.
- The roleplay brief and Storyforge continue this initiative and share its documents, handoff and decisions file.
  Approval boundaries of all three briefs apply (DECISIONS.md lists them once the audits are reconciled).

## Test status

- Full suite at baseline: 3339 tests, 3301 pass, 2 fail (`cavernBudget.test.mjs`, `royalRelay.test.mjs:180`, both
  wall-clock tests that fail under parallel load and pass alone; roadmap T2), 36 skipped.
- New tests in this initiative pass: mainSpine, swingRecovery, chargenKeys, dodgeSetting, combatPreview.
- The browser dodge probe was removed: at 1.47 s a frame the double tap never fell in the motor's 250 ms window (it
  reads `performance.now()`). `tools/benchDodge.test.mjs` replaces it.

## Unresolved blockers

- Browser timing tests are not possible at the container's frame rate; use the bench.
- The codex MCP server does not connect in this session; `npm run codex -- <cmd>` works.

## Next steps

1. Reconcile the Storyforge audits into `STORYFORGE.md`, the roadmap and the decisions file; pick the first
   independently verifiable Storyforge milestone.
2. Diagnose the class step in the first-hour probe.
3. Continue the ready roadmap items (T1, T2, U2, W2, R3, E1, E3, E5, F1, F2, F4, L3, L5).
