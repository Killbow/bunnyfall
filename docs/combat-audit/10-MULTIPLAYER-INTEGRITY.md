# 10 - Multiplayer integrity

Audited tree: `main` @ 66b316864 (relay cell, party and new Honor files changed in the fast-forward; re-read).
Evidence: `work/NET-multiplayer.md`. Probe: `node tools/combatAudit/netProbe.mjs` imports the production validators and
referees, feeds out-of-range values, and exits 1 if any documented behaviour changes (all expectations currently hold).

Context: Bunnyfall is a friends-only server. "Serious" here means breaking shared or competitive state (relay bosses,
PvP, receipts, other players' kills and progression), not a player cheating on their own save.

## 1. Authority in one paragraph

The relay is a router. Enemies in shared cells, world rooms and dungeons belong to one **owner client** that streams
them; peers send `hit` frames that the relay forwards unread to the owner, who clamps and applies them. Relay-side health
exists only for Dagon's Breach gate, the spawned-dungeon remnant, elite gates, sky-ketch, the sea serpent, the arena and
all PvP (duel, wild zone, siege, royal ring). Player HP, XP, skills, cooldowns, resources and loot are decided by each
client; the account service checks ranges and every budget ships in measure mode. Full authority table:
`work/NET-multiplayer.md` section 1 and `01-COMBAT-ARCHITECTURE.md` section 2.

## 2. What holds

- **Relay bosses**: each fighter's purse caps a blow at `12 x dpsRef(level)`, bucket 15x, refill 3x per second, level
  from the signed token clamped 1..60; boss HP grows one share per fighter, so the gate's minimum TTK is 80 s whatever
  the party size or buffs (NET-09, probe: claiming level 9999 is clamped, 780 max blow, ~11.9k per minute at L60).
- **PvP referee**: 124 per blow max (by held weapon), 180 per 5 s per attacker, spells 60 each and 3 per 5 s, reach on
  relay-tracked poses with an 18 m/s step limit (NET-10). Caveat: crossbows and ballistas are unknown to the referee and
  deal 0 (RNG-02).
- **No double application**: the striker's copy of a puppet takes no damage; relayed hits are applied once with
  `peer:true` and never forwarded; `makeHitPend` sends each refused hit at most once; relay bosses dedupe by sequence
  number; kill credit is single and consumed (NET section 2).

## 3. What does not

| ID | Severity | Problem | Validator today |
|---|---|---|---|
| NET-01 | Medium | A modified client can send up to 10,000 damage per hit, ~20 Hz, from any range, to any foe another player owns (one-shot griefing, stolen kills) | relay: none; owner: `0 <= dmg <= 10000`; reach checked only for watch foes |
| NET-02 | Medium | The `z:1` "whole blow" flag is set by the attacker and trusted: skips party toughness, boss trait wards, Cromwark titanheart cap, Sifrit's kill immunity | none |
| NET-03 | Medium | The dungeon foe door lacks the staff-boss per-hit cap and divides by party toughness on top of Sifrit's per-player HP (344 per blow in her court vs 43 outdoors at 4 fighters) | per host (same root as ENM-06) |
| NET-05 | Medium | Ally `cast` frames allow magnitudes up to 255 base and 255 per level at level 30, far past spellmaker ranges: forged Shield / Fortify / Heal buffs on party mates | `validCastData` 0..255 only |
| NET-04 | Low | The new Sifrit guard caps each health write, not damage over time; no other boss has a guard | per write |
| NET-06 | Low | God mode, instant XP, skills, level, cooldowns: client-only; every account budget measure-only | ranges only |
| NET-07 | Low | Honor skill multiplier (up to x4.5) is client-applied; points farmable by two idle accounts (move 0.25 m every 120 s near a mate) | pose motion + proximity |
| NET-08 | Low | The relay silently drops hits above 60 Hz per target socket (~25% lost at 8 players x 10 Hz) | metric only |
| NET-11 | Low | Raid cleanse can be claimed by counting kills, not fighting | rate only |
| NET-12 | Low (suspected) | Elite-gate heal credit is reported by the healed client | |
| NET-13 | Low | Boss trait immunities are checked only on the striker's client | |

## 4. Group scaling

- Client-owned shared foes: toughness `1 + 0.5(n-1)` against n attackers, so 8 players kill a foe 8 / 4.5 = 1.78x faster
  than one (ENM-04), while enemies deal x1.7 to them. There is no cap on what buffs (honest or forged) do there.
- Relay bosses: one share of HP per fighter and a purse per fighter: party size and buffs cannot shorten the fight.
- Client bosses (staff mini-boss, Sifrit): per-blow caps per fighter; a party of four is slower than a strong solo player
  on Sifrit (SIM-06).

## 5. Recommendations (detail in 13)

In this order (NET section 5, confirmed against the cross-system picture):

1. **NET-02**: ignore `z` from peers; only the owner decides whether a blow is whole.
2. **NET-05**: clamp received ally casts to the spellmaker ranges and the caster's signed level.
3. **NET-03 / ENM-06**: one foe damage door shared by all hosts (see 13, phase 1) with the staff-boss cap and no double
   party scaling.
4. **NET-01**: owner-side reach and rate checks, measured first in a measure-only mode like the other budgets, then
   enforced. A plausibility bound per blow can come from the attacker's signed level (the relay purse already does this).
5. Leave player-side progression client-authoritative (it is a friends' server), but move the Honor multiplier to the
   hub and cap it (NET-07, STA-06).
