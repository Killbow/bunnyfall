# F3 progress (signed weapon class and spell element; M9, closes NET-13)

PR #299. Worktree `.claude/worktrees/f3-signed`, branch `combat/f3-signed`, base `combat/integration` `e4b0b505a0` (R0-R5, R6.1,
R6.2).

## Where the relay learns the striker's equipment

- The identity token signs `wa` = [best lawful weapon top, owns a bow] from the last save upload (`realm.js
  realmMintFacts`): what the character owns, not what it holds, and no blade/blunt split. Not used.
- The room holds the striker's **look** (`hello`/`look` frames, `this._looks`, storage `lookKey`): every equipped item
  with its `equipSlot`, the hands (RightHand 19, LeftHand 21) included. Siege and duels already read the held weapon
  from it (`siegeHeld`). An honest client sends it today (on hello and on change, `LOOK_HZ_MAX`).
- The room holds the striker's **pose** (attachment `a.pose`): `ce` is the element of its last cast (bumped when the
  cast animation starts, `weaponRig.castSpellAnim`, before the spell releases), `wb` a beast form. An honest client sends
  it today.

So no new client field: the relay stamps from these two records, which older clients already send.

## Done

- `src/net/wire.js`: `hitHandsOf(look, pose)` (the weapon template of each hand, the first item a hand slot lists; -1
  when no hand holds a weapon or in a beast form), `castSeen` / `hitCastMask` (a room's in-memory record of each
  striker's pose `ce` times; a spell frame's mask = elements seen within `HIT_CAST_WINDOW_MS` 60 s, the pose's own `ce`,
  and the mask the first frame of its cast id `q` had, kept for `HIT_CAST_IDS_MAX` 32 ids, so a DoT's late rounds keep
  their element). `hitViaOf` reads `hw` and `ce` beside `cl`/`pb`, never from the body. `RELAY_VERSION` world281.
- Relay: `server/src/message/pose.js` notes each pose's `ce` in cell and world rooms (`_castNote`); `room/foes.js
  _hitFunnel` stamps `hw` on a swing and `ce` on a spell (not on a companion's `al`/`fb` frame, not on a shaft);
  a woken room loads the look from storage on the first swing (that swing unstamped); `frameShapes.js hitFanOut`
  carries them (size allowance grows by these fields only); `lifecycle.js` forgets the record on leave.
- Owner: `bossTraits.js traitShareOf(entity, kind, via)`: a swing's share is the most any stamped hand lands
  (blade/blunt by `weaponSkillUsed`, -1 blunt), a spell's the most any stamped element lands; unstamped (older relay,
  no look/pose record yet) or a companion's blow: R5.1's share by kind. Hosts (`exteriorFoes.js applyHit`,
  `dungeonContext.js landPeerBlow`) pass `data.al === 1 ? null : via` (one expression each, no new lines).
- `peerBlowLaw.js`: the share bounds the blow alone. The blow is capped at frame top x share and costs blow / share of an
  unshared purse; the frame's strike spell keeps the unshared frame top less the blow and spends at face (it meets its
  own element at the sink). Identical to R5.1 at share 1; for a shaft on blade-turning the strike spell now keeps its
  budget (R5.1 cut it with the shaft's share).
- `netProbe.mjs` 1e (new), the NET-01 fan row prints only `cl`/`pb` as before. Cards
  `peer-blow-plausibility-and-hit-funnel`, `boss-traits-striker-and-owner-halves`. One CHANGELOG line.

## Results

`netProbe.mjs` (exit 0, every expectation holds). NET-13, enforced, a level-30 cheat skipping the trait with 10000:
- sword on blade-turning: 10000 -> 5000; mace on stoneskin: 10000 -> 5000; fire spell on flameproof: 10000 -> 2500
  (shaft on blade-turning 5000, as R5.1). Unstamped (older relay): 10000 as R5.1.
- shares: blade-turning sword 0.5 / mace 1 / sword+mace 1 / fist 1; stoneskin mace 0.5 / fist 0.5 / sword+claws 1;
  flameproof fire 0.25 / fire+frost 1 / frost 1; unstamped 1.
- honest, enforced, stamped (extreme tier halved on blade-turning with a top 3-effect strike spell each second; fire+frost
  and fire-only casters' top writes on flameproof): 0 refused, 0 clipped.
- every other netProbe row unchanged (diffed against the base). `foeDoorCases.mjs --check`: identical.
  `xvItemsNet.mjs`: pass. `golden.mjs --check`: every probe identical. lint, types, worldBudgetCheck, routesCheck, codex:check: pass. `npx vite build`: EMFILE (known).
- Relay smoke (a FoesPart with stub storage): unstamped swing in a woken room, then `hw [124]` after the look loads;
  `ce` after a pose; none on a companion's spell or a shaft.

## Not closed / for review

- The stamps are what the room holds of the striker (its look and poses), not a cryptographic signature: a modified
  client can still lie in its look or pose, but then every player sees that weapon / cast colour, and the lie buys only
  what an honest player gets by carrying that weapon or casting that element. A token-signed class was not possible:
  the token knows the weapons owned at the last save, not the one in hand.
- Honest edge (clip, never refusal): the first writes of a cast of a new element can reach a halo room before the
  striker's pose there (halo poses are thinned, `haloPoseDue`); only matters when every element the room saw in 60 s
  is the one the foe resists and a write passes frame top x 0.25 (3,600 at L30). A client that flushed its pose down
  the blow's socket before a spell hit would close it (online.js, outside this lane).
- Abilities (R6.3) that divert elemental damage as `kind: 'spell'` without the cast animation leave no pose `ce`: the
  stamp then names the last cast's element. R6.3 should send such damage with a pose `ce` or as melee.
- Relay redeploy required (pose record, stamps, `RELAY_VERSION` world281). Clients take the stamps on the next build
  (an older client ignores them). Browser testing not possible here.
