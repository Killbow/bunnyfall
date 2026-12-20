#!/usr/bin/env node
// COMBAT AUDIT (ENM): every boss-like enemy's health, damage multiplier, phases and party scaling, read from the
// production constants, with time-to-kill at stated per-player DPS and party sizes. Diagnostic only.
// Run: node tools/combatAudit/bossDatasets.mjs   -> docs/archive/combat-audit/data/bosses.csv
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as SL from '../../src/systems/sifrit/sifritLaw.js';
import * as EF from '../../src/characters/eliteFoes.js';
import { bossBudgetTake, bossDpsRef, FOES } from '../../src/combat/balance/foes.js';
import { partyToughness, partyDamageFactor } from '../../src/party/partyScale.js';
import { dpsRef, BOSS_TTK_S, HIT_CAP_X, BUCKET_RATE_X } from '../../src/net/gateBrain.js';
import { SERPENT_TTK_S, SHIP_REF, SERPENT_HIT_CAP_X, SERPENT_PHASE_AT } from '../../src/net/serpentBrain.js';
import { egTtkRef } from '../../src/net/eliteGates/egLords.js';
import { REVENANT_HEALTH_PER_RANK, REVENANT_DAMAGE_PER_RANK, REVENANT_MAX_RANK } from '../../src/revenants/revenant.js';
import { FESTER, WRATH_MAX } from '../../src/revenants/revenantFeud.js';
import { DREAD } from '../../src/revenants/revenantUnquiet.js';
import { WILD_GIANT_HEALTH_MULT, WILD_GIANT_DAMAGE_MULT, WILD_FOE_HEALTH_MULT, WILD_RING_LOOT } from '../../src/world/wildZone.js';
import { CROMWARK_ROSTER, cromwarkHealth } from '../../src/world/wild/cromwarkRoster.js';
import { CONTENT } from '../../src/mods/contentOff.js';

// A fighter's swing period turns a per-hit cap into a dps ceiling. It is the reference player's plain Longsword swing at
// level 30 (heroMeasure anchors, also used past 30), measured on the production PlayerWeapon machine with RRI's anim
// time (playerSwingPeriod.mjs, own process): 0.833 s. Until 2026-11-30 this was a fixed 1.1 s (matchedCombat cadence).
const SWING_REF_LEVEL = 30;
const SWING_S = JSON.parse(execFileSync(process.execPath, [path.join(import.meta.dirname, 'playerSwingPeriod.mjs'), String(SWING_REF_LEVEL)], { encoding: 'utf8' }))[SWING_REF_LEVEL];
const DPS = [14, 35, 55, 110];  // Sifrit's old measured fighter, gate dpsRef(30), matched sustained, matched burst/strong
const PARTY = [1, 2, 4, 8];
const rows = [];
const on = (k) => (CONTENT[k] === false ? 'OFF' : 'on');
// Per-hit cap per fighter turns into a dps ceiling at the matched swing cadence.
const capDps = (cap) => cap / SWING_S;
function push(o) { rows.push(o); }

// R4.4 (13 C6, D13): a client boss takes each fighter's blows through the production purse (balance/foes.js
// bossBudgetTake): at most the budget a second per fighter, a burst banked, the party's toughness 1 + 0.75 (n-1) with
// each fighter weighted by the share of the budget it uses. `fightBoss` runs n fighters of `d` damage a second, each
// swinging every SWING_S, on a boss of `hp` and `budget`, and returns the seconds to kill (Infinity past an hour).
function fightBoss(hp, budget, n, d) {
  const e = { maxHealth: hp, health: hp, bossBudget: { ...budget } };
  let left = hp;
  for (let k = 1; k < 1e6; k++) {
    const at = k * SWING_S;
    for (let i = 0; i < n; i++) left -= bossBudgetTake(e, i, d * SWING_S, at * 1000);
    if (left <= 0) return at;
    if (at > 3600) return Infinity;
  }
  return Infinity;
}
// Sifrit, open world and her court alike since R4.4: health sized for the players in her court (sifritHpFor), the
// budget at her reference level on each lane; the court's party toughness (_sharedFoe) and her spell share are gone.
for (const online of [false, true]) for (const n of PARTY) {
  const hp = SL.sifritHpFor(n, online), budget = SL.sifritBudget(n, online);
  for (const d of DPS) {
    const ttk = fightBoss(hp, budget, n, d);
    push({ boss: `Sifrit (court or open world, ${online ? 'online' : 'offline'})`, status: `${on('eliteDungeons')} (elite dungeons, staff events)`, party: n, playerDps: d, maxHp: hp, effHpPerPlayer: +(hp / n).toFixed(0), perHitCap: `budget ${budget.dps.toFixed(1)}/s per fighter`, effDpsPerPlayer: +(hp / n / ttk).toFixed(1), ttkS: +ttk.toFixed(0), dmgMult: `${EF.STAFF_BOSS_DAMAGE_MULT} x blows x${SL.SIFRIT_BLOW_X}`, phases: 'script; iron gate <35%; hurt <50%', scaling: `hp x(1 + ${FOES.BOSS.partyStep} (n-1)); budget per fighter (R4.4)`, file: 'src/systems/sifrit/sifritLaw.js sifritHpFor/sifritBudget; src/combat/balance/foes.js bossBudgetTake' });
  }
}
// No "Sifrit in an elite dungeon hall" row: edFoes.js edFoeStood would give a hall Sifrit x1.25 health / x1.6 damage
// (ED_SIFRIT_*), but the hall never stands her. Once enough defenders fall, edFight.js:142-145 opens a rift to her court
// (the only live caller, world.js createEliteDungeonFight, always passes `portal`), and the court skips the hall
// multipliers. Only a staff spawn inside a hall reaches that branch.
// Staff mini boss over a base monster (x10 health, at most ttkS seconds of the reference budget at its level),
// online at level 30: health fixed (not sized for a party), budget per fighter (staffBossBudget); spells land whole.
for (const [name, base] of [['Orc Warlord', 114], ['Daedra Lord', 170], ['Ancient Lich', 145]]) for (const n of PARTY) for (const d of DPS) {
  const hp = Math.round(Math.min(base * EF.STAFF_BOSS_HEALTH_MULT, FOES.BOSS.ttkS * bossDpsRef(30, true))), budget = EF.staffBossBudget(hp, 30, true);
  const ttk = fightBoss(hp, budget, n, d);
  push({ boss: `Staff mini-boss (${name} x10, L30 online)`, status: 'on (staff events)', party: n, playerDps: d, maxHp: hp, effHpPerPlayer: +(hp / n).toFixed(0), perHitCap: `budget ${budget.dps.toFixed(1)}/s per fighter`, effDpsPerPlayer: +(hp / n / ttk).toFixed(1), ttkS: +ttk.toFixed(0), dmgMult: EF.STAFF_BOSS_DAMAGE_MULT, phases: 'none (elite + 1 trait)', scaling: `toughness 1 + ${FOES.BOSS.partyStep} (n-1), fighters weighted by budget used`, file: 'src/characters/eliteFoes.js promoteStaffBoss/staffBossBudget' });
}
// Gate boss (Dagon's Breach): each joiner adds 240 s x dpsRef(level) x hpX; bucket caps a fighter at 3 x dpsRef.
for (const L of [20, 30, 45]) for (const d of DPS) {
  const share = BOSS_TTK_S * dpsRef(L), eff = Math.min(d, BUCKET_RATE_X * dpsRef(L));
  push({ boss: `Gate boss L${L}`, status: on('dagonBreaches'), party: 'per joiner', playerDps: d, maxHp: share, effHpPerPlayer: share, perHitCap: HIT_CAP_X * dpsRef(L), effDpsPerPlayer: eff, ttkS: +(share / eff).toFixed(0), dmgMult: 'relay table', phases: 'relay phases', scaling: 'share per joiner', file: 'src/net/gateBrain.js joinFight:355' });
}
// Sea serpent: each fighter adds SERPENT_TTK_S x ship reference (hand fighter = galleon-less 150 x 10).
for (const [hull, ref] of SHIP_REF.entries()) if (ref > 0) for (const d of DPS) {
  const share = SERPENT_TTK_S * ref;
  push({ boss: `Sea serpent (hull ${hull})`, status: on('seaSerpent'), party: 'per fighter', playerDps: d, maxHp: share, effHpPerPlayer: share, perHitCap: `${SERPENT_HIT_CAP_X} x ref`, effDpsPerPlayer: d, ttkS: +(share / d).toFixed(0), dmgMult: 'hull/crew shares', phases: `3 (${SERPENT_PHASE_AT.join('/')})`, scaling: 'share per fighter', file: 'src/net/serpentBrain.js' });
}
// Elite Breach lords: health = egTtkRef(circle) x team reference dps x law.hpX (team dps is relay-side).
for (const c of [1, 5, 10, 20, 30, 40]) push({ boss: `Elite Breach lord, circle ${c}`, status: on('eliteBreach'), party: 'team', playerDps: 'team ref', maxHp: `${egTtkRef(c).toFixed(0)} s x teamDps x hpX`, effHpPerPlayer: '', perHitCap: '', effDpsPerPlayer: '', ttkS: +egTtkRef(c).toFixed(0), dmgMult: 'lord table', phases: '2 named per lord', scaling: 'team dps', file: 'src/net/eliteGates/egLords.js egTtkRef/egLordsNew:349' });
// Revenants: rank 1..5, wrath 0..3, dread at rank 5.
for (let r = 1; r <= REVENANT_MAX_RANK; r++) for (const w of [0, WRATH_MAX]) {
  const hm = (1 + REVENANT_HEALTH_PER_RANK * r) * (1 + FESTER.HEALTH * w) * (r === REVENANT_MAX_RANK ? DREAD.HEALTH : 1);
  const dm = (1 + REVENANT_DAMAGE_PER_RANK * r) * (1 + FESTER.BLOWS * w);
  push({ boss: `Revenant rank ${r} wrath ${w}${r === REVENANT_MAX_RANK ? ' (dread)' : ''}`, status: 'on', party: '', playerDps: '', maxHp: `base x ${hm.toFixed(2)} (x${(hm * EF.ELITE_FOE_HEALTH_MULT).toFixed(1)} if elite)`, effHpPerPlayer: '', perHitCap: '', effDpsPerPlayer: '', ttkS: '', dmgMult: `${dm.toFixed(2)} (x${(dm * EF.ELITE_FOE_DAMAGE_MULT).toFixed(2)} if elite)`, phases: 'last stand rank>=3, flee <20%', scaling: 'class level +3/rank', file: 'src/revenants/revenant.js applyRevenant' });
}
push({ boss: 'Raid leader', status: 'on (raids)', party: '', playerDps: '', maxHp: `base x ${EF.ELITE_FOE_HEALTH_MULT}`, effHpPerPlayer: '', perHitCap: '', effDpsPerPlayer: '', ttkS: '', dmgMult: EF.ELITE_FOE_DAMAGE_MULT, phases: 'none', scaling: 'party toughness', file: 'src/characters/eliteFoes.js promoteRaidLeader' });
push({ boss: 'Wild zone giant', status: 'on outside Cromwark peace', party: '', playerDps: '', maxHp: `base x ${WILD_GIANT_HEALTH_MULT} x ${WILD_FOE_HEALTH_MULT} x ring(${WILD_RING_LOOT.join('/')})`, effHpPerPlayer: '', perHitCap: '', effDpsPerPlayer: '', ttkS: '', dmgMult: `${WILD_GIANT_DAMAGE_MULT} x 4 x ring`, phases: 'none', scaling: 'party toughness', file: 'src/characters/exteriorFoes.js:320-323; src/world/wildZone.js applyWildFoe' });
for (const p of CROMWARK_ROSTER) push({ boss: `Cromwark ${p.name} (elite/titanheart)`, status: 'on', party: '', playerDps: '', maxHp: `${cromwarkHealth(p.id)} / elite ${cromwarkHealth(p.id, true)}`, effHpPerPlayer: '', perHitCap: 'titanheart: max/4', effDpsPerPlayer: '', ttkS: '', dmgMult: 'hazard: share of player max HP, 1..32 per hit', phases: `pattern, cooldown ${p.cooldown}s`, scaling: 'party toughness', file: 'src/world/wild/cromwarkRoster.js; cromwarkPatterns.js' });

const keys = Object.keys(rows[0]);
const esc = (v) => { const s = String(v ?? ''); return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
fs.writeFileSync('docs/archive/combat-audit/data/bosses.csv', [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n') + '\n');
console.log(`bosses.csv: ${rows.length} rows; swing ${SWING_S} s (L${SWING_REF_LEVEL} reference); partyToughness ${PARTY.map((n) => `${n}:${partyToughness(n)}`).join(' ')}; partyDamageFactor ${PARTY.map((n) => `${n}:${partyDamageFactor(n)}`).join(' ')}`);
