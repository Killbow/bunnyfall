# NET: multiplayer integrity and server authority for combat

Investigator: NET. Audited commit: `main` @ 66b316864 (2026-11-30; started on a7a848ee4, line refs re-checked against 66b316864). Read-only audit; no production file changed.
Status: DONE (phase 2). Probe: `node tools/combatAudit/netProbe.mjs` (imports production validators and referees,
feeds out-of-range values, exits 1 if any behaviour documented here changes). Findings marked *verified-by-script*
reproduce there.

## 0. Architecture in one paragraph (verified by reading)

The relay (`server/src`, re-exporting `src/net/wire.js` through `server/src/relay.js`) is mostly a *router*: the world
simulates on clients. Shared enemies in outdoor cells, world rooms and shared dungeons belong to one **owner client**
(spawner owner, room host or dungeon seat) that streams them on `foes`/`own` frames. Peers send `hit` frames, which the
relay forwards **without reading them** (`server/src/message/frames/hit.js:3-15` -> `server/src/room/foes.js:130`
`_hitFunnel`: a 60 Hz per-target token bucket and a byte bucket). The owner clamps the number and applies it. A small
set of fights keep **relay-side health**, driven by pure brains in `src/net/`: Dagon's Breach gate (`gateBrain.js`),
spawned-dungeon remnant (`sdRemnant.js`), elite gates (`eliteGates/egBrain.js`), sky-ketch (`ketch/ketchBrain.js`),
sea serpent (`serpentBrain.js`), arena (`arenaBrain.js`), and all PvP (`siegeRef.js` used by `duelRef.js`,
`wildRef.js`, siege, royal ring). Raids, starfall and rites are client-run, and the relay keeps only a kill/claim
ledger. Progression (XP, skills, level, loot) is client-side. The account service checks ranges and shapes, and
every rate budget ships in measure mode.

## 1. Authority map

Legend: **C** = a client computes it, **O** = the enemy's owner client, **R** = relay, **A** = account service.

| Quantity | Who computes | Carried by (sender -> receiver) | Validator / bound actually enforced |
|---|---|---|---|
| Enemy HP, solo | C | none | none |
| Enemy HP, shared outdoor cell / world room / wilds | O | `foes`/`own`: owner -> `_foesFan` (`server/src/room/foes.js:8`) -> peers. Peer blows: striker `damageFoe` divert (`src/characters/exteriorFoes.js:567-592`) -> `hitFrame` -> `_hitFunnel` -> owner `applyHit` (`exteriorFoes.js:1957`) | Relay: `parseClient` only checks that `data` is an object (`src/net/wire.js:993-997`). Rate: 60 Hz per target (`HIT_ROOM_HZ_MAX`, `wire.js:209`) and the sender's **pose** meter, 20 Hz (`server/src/room/meters.js:15`, `POSE_HZ_MAX`). Owner: `0 <= dmg`, `<= PEER_HIT_DMG_MAX = 10000` (`exteriorFoes.js:126,1975-1976`). Reach is checked **only** for watch foes (`:1989-1995`). Streamed records are bounded by `foeStatsRefusal` (`src/net/foeBounds.js`, through `server/src/world/grant.js:36 _foesBounded`). |
| Enemy HP, shared dungeon / interior (room foes, own lane, quest foes) | O (seat holder or own-lane runner) | `hit` (striker `onFoeHit`, `src/scenes/dungeonContext.js:6936-6943`) -> `applyOwnHit` / host arm (`:5811-5830`, `:5936-5945`) -> `landPeerBlow` (`:5955-5976`) | `0 <= dmg <= HIT_DMG_MAX = 10000` (`dungeonContext.js:404`), position clamped to `HIT_POS_MAX`. No reach check and no rate limit beyond the relay funnel. |
| Party toughness on shared foes | O | fighters are counted at the owner from every blow (`noteFighter`, `exteriorFoes.js:609`, `dungeonContext.js:6979`) | `partyFoeLoses` divides damage by `1+0.5(n-1)` (`src/party/partyScale.js:81`) **unless the blow is whole**, and whole is the peer-asserted `z:1`. |
| Staff boss / Sifrit HP | O | as above | Exterior: `staffBossHit`, 1% of max divided by fighters, per blow (`exteriorFoes.js:557-561`, `src/characters/eliteFoes.js:209`), then `sifritTitanDamage`, 2% (`src/systems/sifrit/sifritLaw.js:41`). Dungeon: **only** `sifritTitanDamage` (`dungeonContext.js:6983`). Sifrit's own copy also has `guardSifritHealth`, applied per write (`sifritLaw.js:49`, commit 36da77dff). |
| Relay boss HP (gate, sd remnant/echoes/hearts, eg lords/adds/objects, ketch) | **R** | `gate`/`sd`/`eg`/`kt` frames `{k:'hit', d, r, q, i}` -> `applyHit` (`src/net/gateBrain.js:397`), `applyRemnantHit/EchoHit/HeartHit` (`src/net/sdRemnant.js:267,289,313`), `egBlow` (`src/net/eliteGates/egBrain.js:1384`) -> `egHitBody` (`egBodies.js:325`), `KETCH_SEAM.hit` (`ketchBrain.js:325`) | `spendBlow`: 4 Hz per fighter, and a seq groups at most 8 *distinct* bodies (`gateBrain.js:1456`). `spendPurse`: a blow is at most `12*dpsRef(lv)`, the bucket is 15x deep and refills at 3x ref/s (`gateBrain.js:1468`). `dpsRef = 5 + clamp(lv,1,60)`, and lv comes from the **signed identity token** (`server/src/message/frames/hello.js:108-117`). The pose must be on the floor and in the court, and melee within 2.5+3 m. Boss HP grows by one share per joined fighter (`gateBrain.js:354-358`). *verified-by-script* |
| Relay boss HP: sea serpent | **R** | `serpent` frame -> `applySerpentHit` (`src/net/serpentBrain.js:331`) | Its own bucket: 14x cap, 20x depth, 1.5x refill, 6 Hz, 300 m reach (`serpentBrain.js:84-87,312-322`). |
| Arena bouts | **R** | `arena` -> `arenaBrain.js:167-180` | `ARENA_HIT_HZ_MAX`, `ARENA_BUCKET_*`, melee reach. |
| Player HP, PvE | C (`hurtPlayer`) | party pose `h/hm` (display only: `wire.js:1513-1522`, `src/net/partyBuffs.js:28 partyHealOf` -> `src/ui/partyPanel.js`) | None. Boss blows on relay fights are checked afterwards by `bossBody` with `BODY_DEFAULT.enforce:false` (`src/net/bossBody.js:13`): measured only. |
| Player HP, PvP (duel, wild zone, siege, royal ring) | **R** referee vitality | `duel` (`server/src/pvp/duel.js:39 _duelBlow`), `wild` (`server/src/world/wild.js:153`), `siege` (`server/src/pvp/siege.js`) | `refereeBlow`/`refereeCast` (`src/net/siegeRef.js:108-160`): 4 blows/s. A blow is capped by the held weapon (`siegeBlowMax`, at most 124). The weapon must be in the hello `look` (`siegeHeld`, `siegeRef.js:78`) and under the signed arms `wa`. Spells: at most 60 each, 3 per 5 s. Harm ceiling: 180 per 5 s per attacker. Reach is measured on relay-tracked poses with an 18 m/s step limit. Vitality comes from the token level. *verified-by-script* |
| Damage numbers | C (striker) | inside `hit`, boss `d`, duel `d` | see the rows above |
| Hit validation ("did it connect") | C (striker) | - | Relay bosses: pose and reach only. Client-owned foes: nothing at the owner except for watch foes. |
| Boss trait immunities (`strikeTraits` -> `bossStrikeAt`, `src/characters/foeTraitsHost.js:38`) | C (**striker**, `exteriorFoes.js:554`, `dungeonContext.js` same door) | not on the wire | The owner re-applies only `bossTakeAt` (the ward bar, `src/characters/bossTraits.js:218`), and skips it for whole blows. |
| Cooldowns, magicka, fatigue, abilities | C | No ability activation frame exists. `act` frames are world acts (`server/src/message/frames/act.js`). | None. The relay purse is the only ceiling, and only on relay bosses. |
| Buffs on self | C | party pose `fx` (icons only, `src/net/partyBuffs.js:6`) | none |
| Buffs and heals on another player | C (the caster builds the record), applied by C (the receiver) | `cast` -> `castFrame` (`server/src/message/frames/cast.js:4`) -> `onCast` (`src/net/onlineSessionWorld.js:188-209`) | `validCastData` (`wire.js:1895`): effect type 0..44, every setting 0..255, level 1..30. The receiver keeps ally types only (`src/magic/allyCast.js:16,62`). Strangers need the opt-in and proximity. **Magnitudes are not clamped to the spellmaker ranges.** |
| Equipment stats | C | hello `look`, token `wa` | PvP: `siegeHeld` + `armsOk`. Account: `judgeSave` item-law findings -> holds (`server-account/src/judge.js:127-149`). |
| XP, level, skills, attributes | C | save upload | Range checks only (`characterFindings`, `judge.js:72-96`). `PROGRESS_LINE.enforce:false` (`server-account/src/progress.js:16`). |
| Skill-gain multiplier (Honor) | C, gated on a hub word | `social {k:'honor', nearby}` (`server/src/social/honor.js:46-48`) | Client only (`src/party/partyWorld.js:205-213`, `src/characters/skills.js:103`). |
| Renown XP | C reports it | `POST /v1/renown/xp` | 5000 per report, 15000 per player-hour (`server-account/src/renownTracks.js:41-62`, `src/net/renown.js:71-72`). The relay-side renown level changes only through a signed order (`server/src/message/frames/renown.js:11-16`). |
| Kill credit | O tells the striker (`slain:1`, `exteriorFoes.js:1962-1969,2017`). Assists through `renownFoeStruck/Died`. | `hit` back-channel | The striker must have hit that puppet within `SLAIN_WINDOW_MS`, and the credit is used once (`_struckAt = null`). |
| Loot | C (the owner rolls the corpse, `exteriorFoes.js:637-640`) | body-loot claims judged by the owner | Kill grants (`server/src/world/grant.js`) default to **measure** (`grantModeOf`, `src/net/grantLaw.js:220`; `selfhost/relay.toml` sets no `GRANT_MODE`). Item law, ledger and wealth budget at the account service (`BUDGET_DEFAULT.enforce:false`, `server-account/src/budget.js:6`). |
| Relay boss rewards | R mints signed receipts from its own ledger (`topDealers`, `earned`) | gate/sd/eg/serpent receipts | `dealt` totals are built from the capped `got`. |
| Raid cleanse | C counts kills | `raid` word `{n}` | Cumulative per account, `raidCap = 3 + 1/s` (`src/net/raidLaw.js:78,84-100`), 6 claims a day at the account. |
| Party Honor points | R (hub) | party pose `ho/hr` | The pose must move at least 0.25 m (or turn) within 120 s, within 30 m of an active party mate (`server/src/social/honor.js:13-50`, `src/party/honorLaw.js`). |

## 2. Duplication and race analysis

- **Local apply + echo:** none found. The striker's copy of a puppet takes no damage. `damageFoe` returns after the
  divert (`exteriorFoes.js:567-593`, `dungeonContext.js:6936-6945`), and the owner applies the hit once.
  Relayed hits are applied with `peer:true` and never forwarded again (card `damage-and-hit-resolution-across-modes` trap,
  confirmed at `exteriorFoes.js:578`). *verified-by-reading*
- **Two clients simulating one foe:** by design one owner per spawner or room seat. Orphan adoption
  (`pruneOwners`/`standKeptOrphan`, `exteriorFoes.js:2020-2060`) only runs once the old owner is gone or stale
  (`FOES_STALE_MS`). If a stale owner comes back within the window, both copies could briefly run. *suspected, low.*
- **Reconnect replay / frame resend:** `makeHitPend` (`src/net/hitPend.js:13-55`) holds a refused hit for up to
  2 s or 64 entries and sends each one at most once. A hit is never re-sent after a socket accepted it, and the queue
  clears on a room change. Relay bosses dedupe through `spendBlow` seq grouping: a reused seq cannot hit the same
  body twice (`gateBrain.js:1457`, probe `[true,false,true]`). Raid words are cumulative, so a resend is a no-op. Renown
  orders only move the level up. **No double application path found.** *verified-by-reading + script*
- **Many players on one target:** client-owned foes sum the blows at the owner, minus the toughness division. The relay
  **drops** hits beyond 60 Hz per *target socket* (an owner with many foes counts once): `room/foes.js:130-136` only
  counts `hitDrops` in metrics. 8 players at the client's 10 Hz = 80 Hz, so about 25% of the blows are lost silently
  (see NET-08). Relay bosses: each fighter has an independent purse, and the boss HP holds one share per fighter, so
  the blows sum and nothing is lost except clipping.
- **Death / kill double credit:** one `slain` per kill, consumed (`_struckAt = null`). Assist renown goes to each
  fighter by design. Relay bosses settle `fell` once (`gateBrain.js:425-432`). No double credit found.
- **Latency:** hits in flight when the owner hands over (heir, seat change), or when the foe has already died, are
  dropped. The striker saw its own hit effects, so the damage is lost. Cell crossings route through the halo
  (`src/net/online.js:1640-1690`).

## 3. Client influence (what a modified client can make the server or peers accept)

Context: friends-only server, so "serious" means it breaks shared or competitive state (relay bosses, PvP, receipts,
other players' progression), not a player cheating on their own save.

| # | Lever | Accepted by | Validator (or its absence) | Rating |
|---|---|---|---|---|
| a | Arbitrary damage up to 10000 per hit, at 20 Hz, from any distance, on **any foe another client owns** | owner client | none at the relay; owner checks `<= 10000` only (NET-01) | medium (griefing, other players' kills/loot) |
| b | Whole-blow flag `z:1` on any hit | owner client | none (NET-02) | medium |
| c | Skip boss element and blade immunities on peer-owned bosses | owner client | immunities run only on the striker (NET-13) | low |
| d | Over-strength buffs on party mates (Shield, Fortify, Heal, Regenerate, Reflect/Resist/Absorb up to 255 base, 255/level, level 30) | receiving client | `validCastData` bounds 0..255, no spellmaker clamp (NET-05) | medium (group difficulty bypass) |
| e | God mode, instant XP, skills, level, cooldowns, resources | own client; account service range checks | only `characterFindings` ranges; all budgets measure-only (NET-06) | low (by design, recorded) |
| f | Relay boss damage | relay | purse caps per fighter; claiming lv 9999 is clamped by the token (probe: 780 max blow, ~11.9k per minute at lv 60) | safe |
| g | PvP damage | relay | referee caps (probe: 124 per blow, 180 per 5 s) | safe |
| h | Raid cleanse without fighting | relay ledger | rate only (NET-11) | low |
| i | Honor and Honor skill multiplier | hub (points) / client (multiplier) | pose motion + proximity (NET-07) | low |
| j | eg heal (mender) credit | relay | a cast must have been seen; the amount comes from the healed client (NET-12) | low, suspected |

**Group scaling.** Relay bosses scale HP per joined fighter, and every fighter's sustained damage is capped by its
purse, so the minimum TTK of the gate is `BOSS_TTK_S / BUCKET_RATE_X` = 240/3 = **80 s whatever the party size or
buffs**. The other relay bosses follow the same pattern. Client-owned shared foes: toughness `1+0.5(n-1)` against
`n` attackers, so a full party of 8 kills 8/4.5 = 1.78x faster than solo per foe (`partyDamageFactor` 1.7x hurts
players). There is no cap on what buffs (honest or forged) do there. Sifrit in her court gets **both** `sifritHpFor(n)`
HP scaling and party toughness (NET-03).

## 4. Findings

### NET-01: Relay forwards `hit` frames unvalidated, and owners accept 10000-damage blows from any range
- **Severity:** Medium (integrity High, practical impact Low-Medium on a friends server). **Systems:** shared foes in
  outdoor cells, world rooms, wilds/Cromwark, shared dungeons and interiors, world-quest foes, elites, champions,
  revenants.
- **Where:** `server/src/message/frames/hit.js:3-15` `hitFrame`; `server/src/room/foes.js:130-141` `_hitFunnel`;
  `src/net/wire.js:993-997` `parseClient`; `src/characters/exteriorFoes.js:1957-2019` `applyHit` (cap at `:1975`,
  reach only for watch foes at `:1989-1995`); `src/scenes/dungeonContext.js:5811-5830` `applyOwnHit`, `:5936-5945`,
  `:5955-5976` `landPeerBlow`.
- **Root cause:** the hit number is the striker's word and the owner trusts it without recomputing it. The
  `PEER_HIT_DMG_MAX`/`HIT_DMG_MAX` = 10000 bound (AUDIT FOES FOE5) is far above any legal blow. No per-striker budget,
  no reach check (except the city watch), and the sender's rate shares the 20 Hz pose meter.
- **Expected:** a peer's blow on my foe is bounded like a relay boss blow (per-blow cap and a sustained budget for the
  striker's level, reach from the striker's last pose). **Actual:** any value in 0..10000 lands, from anywhere in the
  room.
- **Repro:** modified client in a cell next to a peer's spawner: `online.sendHit({to:<owner>, k:<cell>, i:<seq>,
  dmg:10000, kind:'spell'})` once per foe. Each foe dies on the owner, and loot rolls on the owner. Probe section 1
  shows the relay accepting `dmg:1e308, z:1, p:1e9`.
- **Fix:** give each `(peerId, foe)` pair an owner-side purse that reuses `spendPurse`/`dpsRef` from `gateBrain.js`
  (lv from the relay-attached `cl` the peer roster already carries), plus the watch arm's reach test
  (`peerCandidate`, `WEAPON_REACH`/`MAX_RANGED_DISTANCE` + slack) for every foe. Optionally add a hit-specific meter at
  the relay (`HIT_HZ_MAX` = 10) instead of the pose bucket.
- **Regression risk:** medium. Legit burst skills (cleaves, ballista, overkill spells) need headroom, so measure first,
  the way `bossBody` does. **Status:** verified-by-reading + script (relay side).

### NET-02: Peer-asserted `z:1` (whole) is trusted, so it skips party toughness, trait wards, titanheart and the Sifrit immunity
- **Severity:** Medium. **Systems:** party scaling, boss traits, Cromwark titanhearts, Sifrit.
- **Where:** `exteriorFoes.js:2010` (`whole: data.z === 1`), `:552-553` (Sifrit's kill immunity checked only for
  `fromPlayer && !peer`), `:598` `bossTakeAt(..., _whole ...)` -> `bossTraits.js:119` returns early for whole,
  `:610` toughness skipped, `:614` titanheart cap skipped; `dungeonContext.js:5976`, `:6849`, `:6983`.
- **Root cause:** a whole blow is meant for real "set health to 0" kills: Mehrunes Razor (`src/items/artifactEffects.js:83`),
  Disintegrate and drains (`src/characters/statMods.js:74`, `src/magic/effects.js:498`). The flag is a client bit, and
  the owner cannot re-roll the save that justified it.
- **Expected:** the owner decides whether a blow is whole. **Actual:** any peer can mark any blow whole. Combined with
  NET-01, 10000 whole damage kills a titanheart in one hit, through its 25% cap. Before 36da77dff Sifrit was also open
  (her guard now caps each write at 2%, but a peer Disintegrate still lands 2% where the owner's own does nothing).
- **Fix:** let the owner accept `z:1` only when the hit carries a whole-kind spell record (`sp`, which the owner already
  lands through `spellOnFoe`) or an artifact strike it can re-roll. Otherwise drop the flag. Run `sifritImmuneToKill`
  for peers too.
- **Regression risk:** low. **Status:** verified-by-reading.

### NET-03: Dungeon foe door lacks the staff-boss cap and applies party toughness to staff bosses (Sifrit's court)
Corrected 2026-11-30 (cross-validation, carried from ENM-06): party toughness makes the court slower than solo only
while each blow stays under her 2% cap of the party-scaled maximum. Spell nukes (MAG-01) exceed it, so a geared party of
4 kills her 4x faster than solo and 8x faster than outdoors, with three capped writes per 3-effect cast (ENM-16). See
`work/ENM-enemies.md` ENM-06 and `work/XV-magic-bosses.md` row A6.
- **Severity:** Medium (balance and consistency). **Systems:** staff bosses and Sifrit in dungeon rooms (her court is
  room `dungeon:m<mapId>`, card `sifrit-arena-rift-and-court`), group scaling.
- **Where:** exterior `damageFoe` applies `staffBossHit(damage, max, fighters)` (`exteriorFoes.js:557-561`) and
  leaves staff bosses out of toughness (`_toughFoe`, `:535`). Dungeon `damageFoe` (`dungeonContext.js:6953-6983`) has
  no `staffBossHit` and applies `partyFoeLoses` to any `_sharedFoe` (`:6801-6804`), staff bosses included.
- **Expected:** one per-blow rule for a staff boss whichever pool holds it. **Actual:** with 4 fighters and Sifrit at
  `sifritHpFor(4)` = 17200, the cap per blow is 344 (2%) in the court, against `min(344, staffBossHit = 43)` in the
  open world (probe section 6). Her HP already scales by players, and the court divides by toughness 2.5 on top of that.
- **Fix:** move the staff-boss blow math into one helper (`eliteFoes.js`) called by both doors, and make one decision
  on whether toughness applies to bosses whose HP already scales.
- **Regression risk:** medium (changes the Sifrit TTK; coordinate with ENM). **Status:** verified-by-reading. That
  Sifrit passes `isRoomFoe`/`_sharedFoe` in the court is *suspected* (not traced through `edFoes.js:27`).

### NET-04: Sifrit guard is per write, owner-copy only (pattern note for other bosses)
- **Severity:** Low / info. **Where:** `sifritLaw.js:49-65`, `sifritFight.js:16` (`if (own)`).
- **Notes:** (1) The guard bounds each *write*, not damage over time: 50 writes of any size kill her (probe: 60 writes
  -> -3784). Against NET-01 a peer at 20 Hz needs about 2.5 s. (2) A puppet copy has no guard (fine, since the owner is
  authoritative), but if a puppet is adopted as owner (orphan adoption), nothing re-runs `makeSifrit(own:true)`.
  *suspected.* (3) No other client-owned boss has an equivalent property guard: Cromwark titanheart (25% cap, only in
  the `damageFoe` subtraction), raid staff bosses (`src/worldEvents/raidingParties.js:387`), staff-event bosses. Any
  direct health write that skips `damageFoe` (list in `tools/combatAudit/healthWrites.mjs`, e.g.
  `src/items/droppedTorches.js:214`, `src/mods/enemyExpansion/dexTroll.js:85`) skips their caps. Relay bosses need
  none, because their HP only moves through `spendPurse`.
- **Fix:** if wanted, generalise `guardSifritHealth` into `guardBossHealth(entity, capFn)` for staff bosses and
  titanhearts. **Status:** verified-by-script (per-write behaviour), suspected (adoption).

### NET-05: Ally `cast` frames carry magnitudes far past the spellmaker, and the receiver applies them
- **Severity:** Medium. **Systems:** party buffs, Shield, Fortify, Heal, Regenerate, Spell Reflection/Resistance/
  Absorption, stranger spells.
- **Where:** `src/net/wire.js:1845-1847,1893-1925` (`CAST_SETTING_MAX = 255`, `CAST_LEVEL_MAX = 30`);
  `src/magic/allyCast.js:62-68` (`allyCastSpell` filters types only); `src/net/onlineSessionWorld.js:188-209` (party
  mates need no reach check; level taken from the frame).
- **Expected:** a gift is bounded by `SPINNER_RANGES` (`src/magic/spellMaker.js:91-96`: magnitude base <= 100,
  per level <= 20, duration base <= 60, per level <= 20) and by the caster's real level (the relay knows `cl`).
  **Actual:** 255 / 255 per level at level 30 is accepted and kept (probe section 4).
- **Repro:** modified party member: `online.sendCast({to, level:30, spell:{element:4, rangeType:1, effects:[{type:35,
  subType:-1, magnitudeBaseHigh:255, magnitudePerLevel:255, durationBase:255, ...}]}})`.
- **Fix:** clamp each setting with `clampSetting` in `allyCastSpell`, cap `level` at the sender's relay `cl` (or
  `effectiveLevel` sent in the hello token), and give mates the same proximity test that strangers have.
- **Regression risk:** low. **Status:** verified-by-script (validator and filter), verified-by-reading (application).

### NET-06: Player-side combat state is client-authoritative and every budget is measure-only
- **Severity:** Low / info (design choice, recorded for the reconciler). **Where:** `src/net/bossBody.js:13`,
  `server-account/src/progress.js:16`, `server-account/src/budget.js:6`, `src/net/grantLaw.js:220`,
  `server-account/src/judge.js:72-96`.
- **Facts:** player HP, damage taken, cooldowns, magicka, skill/XP gain and loot rolls run on the client. The account
  service only range-checks (level <= 1000, stats <= `MAX_STAT_VALUE`, skills <= `SKILL_HARD_CAP`), plus item law. God
  mode on relay bosses is measured by `bossBody` but nobody falls by it while enforcement is off. Renown is bounded
  (5000 per report, 15000 per hour). Kill grants measure by default, and no `GRANT_MODE` is set in
  `selfhost/relay.toml`. The owner may have changed it at run time with `/relay grantMode`, which was not checked.
- **Fix:** none required for a friends server. Turning enforcement on is a config change once the measurements look
  clean (`/v1/mod/realm-bodies`). **Status:** verified-by-reading.

### NET-07: Honor skill multiplier (new, 66b316864) is client-applied, and its points are farmable by two idle accounts
- **Severity:** Low. **Systems:** party Honor, skill progression.
- **Where:** `src/party/honorLaw.js` (`honorSkillMultiplier = 1 + 0.5*nearby`, up to x4.5 with `PARTY_MAX` 8),
  `src/party/partyWorld.js:205-213`, `src/characters/skills.js:103-119`, `server/src/social/honor.js:13-50`,
  `server/src/social/honorShop.js` (cosmetic rewards only, proof-signed).
- **Notes:** the multiplier stacks multiplicatively with every other skill-gain source, and it also scales the overcap
  tallies. The normal path writes fractional `skillUses` (`amount * 1.5`), which is new: before, uses were integers.
  The hub awards points for any pose that moves 0.25 m within 120 s near a mate, so two scripted alts earn Honor
  (cosmetics only). Hand the multiplier's size and stacking to STA. **Status:** verified-by-reading (fractional
  `skillUses` effect on readers not traced).

### NET-08: Silent lost damage at the relay's per-target hit funnel
- **Severity:** Low. **Where:** `server/src/room/foes.js:130-141` (`HIT_ROOM_HZ_MAX` = 60, `HIT_ROOM_BYTES_PER_S`).
- **Notes:** the funnel is per *owner socket*, not per foe, so a party hitting several foes owned by one client
  shares 60 Hz. 8 players with multi-hit weapons, or AoE `cs` spell hits, exceed it, and the drops only increment
  `metrics.c.hitDrops`. Neither side tells the striker. Hits in flight to an owner that handed over or whose foe died
  are dropped too. **Fix:** raise it to `HIT_HZ_MAX * PARTY_MAX` or meter per sender. **Status:** verified-by-reading.

### NET-09 (positive): relay boss caps hold, and party size or buffs cannot shorten their TTK
- `spendPurse`/`spendBlow` are shared by gate, sd, eg and ketch, and the serpent has its own constants. Probe: a 1e12
  claim at lv 60 lands 780, and 60 s of maximum claims land 11895 (ceiling ~12675). eg follow-up strikes
  (`hostStrike`, `egBrain.js:1466-1475`) subtract `n` uncapped on adds, but `n` derives from the capped `got`
  (sweep, storm, deadeye) or the spillover `spendPurse`, so they stay bounded. *verified-by-script / reading*

### NET-10 (positive with caveats): PvP referee
- Relay-side vitality and caps hold (probe: 124 per blow, 180 per 5 s window). Caveats: (1) the held weapon is
  checked against the hello `look`, which the client supplies. When the token carries no `wa`, any weapon named in the
  look is allowed, still at most 124. (2) Harm caps are per attacker, so N gankers deal N x 36 DPS (intended).
  (3) The window is sliding, so two windows meet at the 5 s edge (probe note). *verified-by-script*

### NET-11: Raid cleanse can be claimed by counting, without fighting
- **Severity:** Low. `foldRaidWord` (`src/net/raidLaw.js:84-100`) trusts the cumulative `n` up to
  `3 + 1/s` and `tg`. One client cleanses a raid of `tg` raiders in about `tg` seconds and mints 7-day receipts for
  every account that struck a raider and spoke within 15 s (Renown, 6 claims a day). **Fix:** have the runner's kill
  claims ride the kill grants once `grantMode` is enforced. **Status:** verified-by-reading.

### NET-12: Elite-gate heal credit is reported by the healed client
- **Severity:** Low. `server/src/world/eg.js:291` -> `egHeal` (`egBrain.js:1795-1810`): amounts per healer come
  from the healed player, gated by "a cast from that healer was seen within `EG_HEAL_CAST_MS`" (`eg.js:226-234`). A
  colluding pair can inflate mender credit and lifeline triggers. `egTallyHeal`'s own bound was not traced.
  **Status:** suspected.

### NET-13: Boss trait immunities are enforced only on the striker
- **Severity:** Low. `strikeTraits` (`src/characters/foeTraitsHost.js:38`) runs at `exteriorFoes.js:554` (and the
  dungeon twin) only for `fromPlayer && !peer`, i.e. on the striker before the divert. The owner applies
  `bossTakeAt` (the ward bar) but not the element and blade immunities, so a modified striker ignores
  flameproof/bladeturning on peer-owned elites and staff bosses. **Fix:** run `bossStrikeAt` at the owner for peer
  blows (the hit already carries `kind`, `wc` and the spell record; the element would need a field).
  **Status:** verified-by-reading.

### NET-14: A peer's strike-spell record (`sp`, `lv`) lands outside the hit bound, at 2.5x the spellmaker, and carries its own whole kill
- **Severity:** Medium (same trust model as NET-01/NET-02: needs a modified client; practical impact on a friends server
  Low-Medium). **Systems:** shared foes in cells, world rooms and dungeons, quest foes, titanhearts, staff bosses in
  dungeon rooms, Sifrit.
- **Where:** `src/net/wire.js:462-467` `hitSpellOf` -> `:1905-1929` `castSpellOf` (settings `0..CAST_SETTING_MAX` 255,
  `lv` `1..CAST_LEVEL_MAX` 30); landed by `src/characters/exteriorFoes.js:2015-2016` (`spellOnFoe`,
  `src/net/onlineSessionWorld.js:160`) with the peer sink `exteriorFoes.js:467`, and by
  `src/scenes/dungeonContext.js:5984-5990` (`landPeerBlow`); spell engine `src/magic/effects.js:472-475` (Damage
  Health), `:490-498` (Disintegrate -> `sinks.hurt(left, { whole: true })`).
- **Root cause:** the owner re-rolls the striker's spell (STRIKE-SHARED) but takes its *record* on the striker's word.
  The record passes the same 255 bound as ally casts (NET-05), not `SPINNER_RANGES` (100, `src/magic/spellMaker.js:91-96`),
  and `lv` is not tied to the striker's level. The spell's damage is not counted against `PEER_HIT_DMG_MAX`/`HIT_DMG_MAX`
  (`exteriorFoes.js:126`, `dungeonContext.js:404`), which only bound `data.dmg`; honest strike spells also arrive as
  `dmg:0`. A Disintegrate in the record reaches the door as a whole write, so it skips party toughness, `bossTakeAt`,
  the circle ward and the titanheart cap (`exteriorFoes.js:598-614`) without any `z:1` flag.
- **Expected:** a peer's spell is at most what the spellmaker and the striker's level allow, and only the owner decides a
  whole kill. **Actual:** 3 x Damage Health 255/255 per level 1 at lv 30 lands 23,715 in one `dmg:0` frame (legal
  spinner top 9,300). 3 x Disintegrate (type 5, sub 255, chance 100, range 0 so no save) empties any non-staff foe or
  titanheart (8000/8000), a dungeon staff boss (2000/2000, no `staffBossHit` there, NET-03) and 6% of Sifrit per frame
  (17,200 -> 16,168; NET-02/NET-04). Exterior staff bosses hold (spell share 0.1 and `staffBossHit` at `:556`, `:560`:
  20 of 2000). Relay bosses (`spendPurse`) are not reachable this way.
- **Repro:** `node tools/combatAudit/xvItemsNet.mjs`, section 1.1 (real `hitSpellOf` and `applySpell`; door caps applied
  in the order the closures apply them). Modified client: `online.sendHit({to, k, i, dmg:0, kind:'spell', lv:30,
  sp:{element:4, rangeType:0, effects:[3 x {type:5, subType:255, chanceBase:100}]}})`.
- **Numbers:** spec A's "76,500 per frame" needs `lv 99`, which `hitSpellOf` rejects (the whole spell is dropped); the
  reachable ceiling is 23,715 (range 0) / 20,157 (range 2 on a plain foe). Continuous Damage with duration 255 re-rolls
  7,905 per round through the same sink.
- **Fix:** in `hitSpellOf`, clamp each setting with `SPINNER_RANGES` (as NET-05 does for `allyCastSpell`) and `lv` to the
  striker's relay `cl`; at the owner, force `whole = false` for every peer write unless the owner itself rolled the
  whole-kind effect, and run `sifritImmuneToKill` for peers (NET-02). Optionally count `sp` damage into the NET-01 purse.
  Keep `CAST_LEVEL_MAX` 30: spec A's "clamp to 1..45" would loosen today's bound.
- **Regression risk:** low for the clamp: of 112 classic, Bunnyfall and signature records only Fenrik's Door Jam
  (`durationPerLevel` 25 > 20, a Lock spell, not a strike) passes the spinner top (probe 1.1e); vampire Discipline records
  were not checked. Medium for the whole rule (an honest peer's Disintegrate on my
  foe must still kill it: re-roll it at the owner, which `applySpell` already does).
- **Status:** verified-by-script (validator, spell engine, cap helpers), verified-by-reading (door order).
- Source: cross-validation of external spec A, 2026-11-30.

## 5. Recommended order

1. NET-02 (cheap, owner-side, low risk). 2. NET-05 (one clamp). 3. NET-03 (with ENM, since it changes Sifrit's TTK).
4. NET-01 in measure mode first (count clipped damage the way `bossBody` does), then enforce. 5. NET-13, NET-08.
The rest are info for the reconciler.

## 6. Files

- Notes: `docs/archive/combat-audit/work/NET-multiplayer.md` (this file).
- Probe: `tools/combatAudit/netProbe.mjs` (run with `node`; exit code 1 when a documented behaviour changes).
