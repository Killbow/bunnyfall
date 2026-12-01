# R5.1 progress (owner-side plausibility, 13 WP-30; NET-01, NET-08, NET-13)

Worktree `.claude/worktrees/r5-1-net`, branch `combat/r5-1-net`, base `combat/integration` `6fb29d8f7` (R0-R4).

## Done

- `src/net/peerBlowLaw.js` (new leaf): `createPeerBlowJudge().judge(blow)` - the owner's check on every peer blow, before
  the foe door, in both hosts (`exteriorFoes.js applyHit` for cells, interiors and the watch; `dungeonContext.js
  landPeerBlow` for `applyHit` and `applyOwnHit`):
  - reach from the frame's `p` and from the striker's streamed pose (`peerCandidate`), by kind (swing 2.5 m, shaft or
    spell 276 m and 8 s of flight), plus the foe's movement over 2 s and the striker's run (20 m/s) over its pose lag;
    a companion's blow (`al`) from the companion's puppet, else the striker with a 48 m leash;
  - rate: `HIT_HZ_MAX` actions a second, 3 s deep; one `q` is one token for up to 16 bodies and 6 writes each;
  - damage: frame top `min(10000, 4 x spellTopAt(L))`, a (striker, foe) purse of `6 x spellTopAt(L)` a second holding
    `10 x`, with `L = cl + HIT_LEVEL_SLACK` (5) or 100 when unsigned; `spellTopAt(L) = 100 + 100 L` (one spellmaker top);
  - the strike spell's `lv` tied to `L` (the part moved from S2.1);
  - NET-13: `traitShareOf(entity, kind)` (`bossTraits.js`): a shaft on blade-turning x0.5, any spell on the Magebreaker
    Sentinel; it scales the frame top and the purse.
- Modes: the relay stamps `pb: 1` on a forwarded blow while `/relay peerBlows enforce` (`PEER_BLOWS`, new relay setting,
  `RELAY_CFG_KEY_MIN` 280; `selfhost/relay.toml` sets `measure`). Measure lands every blow exactly as before (the spell
  budget equals the old `peerFrameBudget(blow, 10000)`) and only counts (`judge.stats`) and logs
  `[peer blows] measure: ...` at most once per 10 s per reason. Enforce refuses (reach, rate) or clips (frame, purse).
- Relay (`server/src/room/foes.js _hitFunnel`, `frameShapes.js hitFanOut`, `hello.js`): the forwarded hit carries the
  striker's signed level `cl` beside the body (world rooms keep it as `hl` on the attachment, so their grants still mint
  without a level); the relay logs a strike spell above the signed level + slack (`hitLevelOver`). Client reads only
  through `wire.js hitViaOf` (`roomWorld.js`) and passes it as `onHit`'s third argument.
- NET-08: per (striker, owner) bucket `hitPairGate` (10 Hz, 3 s deep), then the owner's room guard `HIT_ROOM_HZ_MAX`
  60 -> 160.
- Outgoing `q`: every diverted player blow (exterior and both dungeon lanes) carries `q` = its cast id or
  `blowSeqNow()` (one number per synchronous run: a swing's bodies, cleave, riders; drawn above `0x20000000`).
- `RELAY_VERSION` world279 -> world280. Card `peer-blow-plausibility-and-hit-funnel` (new);
  `damage-and-hit-resolution-across-modes` updated. Two CHANGELOG lines.

## Results

`netProbe.mjs` (all expectations hold; before = measure, the pre-R5.1 behaviour; after = enforce):
- NET-01 (a) level-1 striker, 10000 from 50 m: 10000 -> refused. (b) same at 2 m: 10000 -> 2,800. (c) level-30 striker
  claiming 10000 at 20 Hz for 10 s: 2,000,000 -> 249,840. (d) unsigned striker: 10000 -> 10000 (level-free top).
  (e) honest under enforce (extreme tier L45 60 s as an older client in 3 s bursts, a 16-body cleave, a top 3-effect
  cast each second at L30, a top strike spell each second): 0 refused, 0 clipped. (f) strike spell lv 30 from signed 3:
  30 -> 8.
- NET-08: 8 honest strikers at 10 Hz + one at 50 Hz, 10 s: honest landed/dropped 250/550 -> 800/0; the flood 408 -> 129.
- NET-13: a level-30 striker skipping blade-turning, 10000 shaft -> 5,000.
- All other netProbe rows unchanged. `foeDoorCases.mjs --check`: identical. `xvItemsNet.mjs`: pass.
- `golden.mjs --check`: see the PR (no probe in the golden set reads the hit path).
- lint, types, worldBudgetCheck, routesCheck, codex:check: pass. `npx vite build`: see the PR.

## Not closed / decisions

- NET-13 rest: a swing's weapon class and a spell's element are the striker's word (no signed source); the owner cannot
  re-apply element or blade/blunt traits without double-reducing honest blows. Decision needed: accept (friends server),
  or sign the held weapon class in the token.
- Volley grouping by release needs `arrowFlight.js` (R5.4's lane): each shaft is its own action today, inside the rate.
- The relay forwards a hit body unvalidated (as before); the owner validates. Enforcement is a runtime switch
  (`/relay peerBlows enforce`) after the measure logs look clean.
- Relay redeploy required (frames, cfg key, attachment, funnel). Browser testing not possible here.
