# F2 offline in-fight magicka (owner decision M16), branch `combat/f2-offline-mp`, base `combat/integration`

## What online gives back in a fight

Online, the only magicka a caster regains each magic round (5 s) without a hit or a kill is the Firmament's `mpRegen`
(`firmamentPowers.js firmamentRound`), at most `STAT_DEFS.mpRegen.max` = 10 per mille of max magicka a round (1%).
That is the "1% mp per round" the online kit carries in `benchmarks.mjs` and `magicSustain.mjs`. Everything else is a
refund (`refundMana`, R3.6 budget), a kill restore (`killMana`, 15% cap), or loot Wellspring attune, which both lanes
already have. Offline there is no Firmament (`firmamentInForce` needs the online page), so offline got nothing.

## Done

- `src/magic/offlineManaRegen.js` (new leaf): `offlineManaRound(entity)`, a magic-round hook (`registerMagicRoundHook`)
  wired by a side-effect import in `src/magic/hostMagic.js` next to `firmamentPowers.js` (no host file touched). Offline,
  the local player (not a peer, not a foe, alive) regains `OFFLINE_MANA_REGEN_PER_MILLE` (read from
  `statDef('mpRegen').max`, so the two lanes cannot drift) of max magicka every round, through `manaMine` (whole points,
  fraction carried). A class with Inability To Regen Spell Points gets none offline, where that disadvantage still buys
  class points (MAG-15). Online it returns at once: online numbers do not move.
- Like the Firmament's, it runs every round, in a fight or not (the rule is identical, not limited to combat).
- `benchmarks.mjs`: offline casters call the production `offlineManaRound` each round (online keeps the kit's 1%);
  the offline caster note says so. `magicSustain.mjs`: offline profiles do the same; their regen carry is reset per
  fight (online rows are byte-identical).
- Card `magicka-refund-budget-and-kill-restore-cap` (invariant, trap, files); `CHANGELOG.md` line.

## Acceptance

`magicSustain.mjs` (1000 seeds), `income_share_60s`: offline profiles 0 -> 0.104-0.139 (max L1 Ice Bolt 0.139);
online kit profiles unchanged 0.107-0.173. **Inside the 25% budget.**

`benchmarks.mjs --n 100`, online rows (opt, extreme) byte-identical. Offline (end, L30), before -> after:

| build | dps 300 s | TTK staff boss | TTK Sifrit |
|---|---|---|---|
| Destruction mage (Fireball) | 6.3 -> 10.2 | >300 -> >300 | >300 -> >300 |
| Destruction mage (custom efficient / DoT + efficient) | 5.3 -> 6.9 | >300 -> >300 | >300 -> >300 |
| Battlemage (Longsword + custom spells) | 32 -> 34.2 | 168.4 -> 163.2 | 172.6 -> 163.2 |

**TTK acceptance missed.** The online rule (1% a round) is far too little offline: the offline L30 mage's pool is 200
(INT 100 x2) at about 8-10 damage per sp, so 300 s of casting gives about 3,000 damage against Sifrit's 6,105 (offline
`bossDpsRef` 37 x 165 s). Online mages reach the band through the online kit (pool 375, spell power 80, skill 140, about
16 damage per sp), not through the regen: their pool alone nearly kills the boss.

Measured with a trial rate in both probes (not shipped):

| offline regen a round | Fireball staff / Sifrit | custom efficient | worst `income_share_60s` |
|---|---|---|---|
| 1% (shipped, = online) | >300 / >300 | >300 | 0.139 |
| 2.75% | >300 / >300 | >300 | 0.40 (nuke 0.33) |
| 4% | 255 / 265 | >300 | - |
| 5% | 205 / 215 | >300 | 0.73 (efficient 0.375-0.42) |
| 6% | 170 / 180 | 250 | 0.83 (efficient 0.45) |

A magicka-bound caster's 60 s share at r% a round is about 0.12 r / (1 + 0.12 r), so the 25% budget allows at most
about 2.3-2.7% a round; the band needs 5% (Fireball) to more than 6% (made spells). No flat regen meets both.

## Owner decision needed (M16 follow-up)

The two acceptance lines conflict for any flat regeneration. Options:
1. Keep 1% (shipped, identical to online) and accept that offline pure casters do not solo staff bosses / Sifrit
   in the band (the Battlemage, which mixes spells and steel, does: 163 s).
2. Give offline a bigger base (about 6% a round) and relax the 25% income budget offline only (offline has no refunds,
   Firmament or kill-restore stacking to compound it).
3. Leave regen at 1% and close the gap elsewhere for offline casters (offline caster pool or damage per sp, or size
   offline client bosses for the weakest build including casters, R4.4 territory).

## Checks

`npm run lint` (files touched), `npm run types`, `node tools/worldBudgetCheck.mjs` ok, `node tools/routesCheck.mjs` ok,
`npm run codex:check` PASS. Browser testing not possible here. No relay or account-service change: no redeploy.
`golden.mjs --check`: only `magicSustain` and `benchmarks` move (expected; `golden.json` not rewritten). `npx vite build`
fails here with EMFILE (too many open files on `vendor/layered-armor`), as on the other worktrees.

## M20 follow-up (owner, 2026-12-01): offline 6% a round

Owner decision M20: offline gets 6% of max magicka a magic round, offline only; the 25% income budget is relaxed
offline (single player). Online stays at the Firmament's 1%.

- `SPELL_ECONOMY.OFFLINE_REGEN_PCT` 6 in `src/combat/balance/spells.js`; `offlineManaRegen.js` reads it (no longer the
  Firmament cap). Probes, card, changelog updated.
- `benchmarks.mjs --n 100`, end (offline L30), staff boss / Sifrit: Fireball **185.2 / 190.2 s (in band)**; custom
  efficient and DoT + efficient **270.2 / 285.2 s (miss)**; Battlemage 162.3 / 162.3. dps 300 s: Fireball 28.9, custom
  22.7. Online (opt, extreme) rows byte-identical.
- `magicSustain.mjs`: offline `income_share_60s` 0.42-0.83 (relaxed budget); online 0.052-0.173 unchanged.
- Trial (n = 30, not shipped): 7% puts made spells at 230 / 260 s, 8% at 200 / 225 s (both in band; Fireball 166 s).
  Made spells sit lower than Fireball offline because the probe's "efficient" pick (best damage per sp at most a fifth
  of the pool) is less efficient than Fireball at L30 offline. Owner: keep 6% (Fireball-users in band) or 8% (every
  offline caster build in band).

## Owner follow-up: 8% a round

The owner chose 8% (`OFFLINE_REGEN_PCT` 8). `benchmarks.mjs --n 100`, end (offline L30), staff boss / Sifrit: Fireball
**165.8 / 165.8 s**, custom efficient and DoT + efficient **200.2 / 215.2 s**, Battlemage 162.5 / 162.5: **every offline
caster in 120-240 s**. Online rows byte-identical. `magicSustain.mjs` offline `income_share_60s` 0.49-0.96 (relaxed
offline); online 0.052-0.173 unchanged.
