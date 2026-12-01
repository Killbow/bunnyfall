#!/usr/bin/env node
// Combat audit (STA): small production probes that back the STA findings. Diagnostic only; prints PASS/FAIL lines.
// Run: node tools/combatAudit/staProbes.mjs
import { isMain } from '../lib/isMain.mjs';
import { liveStat } from '../../src/characters/statMods.js';
import { applySpell } from '../../src/magic/effects.js';
import { savingChance, savingThrow, ELEMENTS, EFFECT_FLAGS } from '../../src/magic/spellcast.js';
// S4.1 block: a fire saving throw whose first roll decides the ward and the rest the save (fixed 0.0 = always lands).
const savingThrowProbe = (t, wardRoll) => { let first = true; return savingThrow(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t, 0, () => (first ? ((first = false), wardRoll()) : 0.99)); };
import { hurtPlayer, setFoeBlowProbe, registerPlayerDamageMod } from '../../src/characters/playerEntity.js';
import { effectiveSkill } from '../../src/characters/skillSoftcap.js';
import { honorSkillMultiplier } from '../../src/party/honorLaw.js';
import { tallySkill } from '../../src/characters/skills.js';

const out = [];
const check = (id, ok, detail) => { out.push({ id, result: ok ? 'CONFIRMED' : 'NOT REPRODUCED', detail }); };
const eff = (o) => ({ type: 9, subType: 6, durationBase: 2, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: 10, magnitudeBaseHigh: 10, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1, ...o });

export function probes() {
  // 1. combatPercent fortifies with distinct values stack, and the sum lands after the 100 clamp.
  {
    const e = { isPlayer: true, stats: { speed: 100 }, activeEffects: [], maxHealth: 100, health: 100 };
    for (const pct of [8, 12, 14, 10, 6]) applySpell({ name: `a${pct}`, rangeType: 0, effects: [eff({ combatPercent: pct })] }, 10, e, {}, () => 0.5, { entity: e });
    applySpell({ name: 'dup8', rangeType: 0, effects: [eff({ combatPercent: 8 })] }, 10, e, {}, () => 0.5, { entity: e });
    const entries = e.activeEffects.filter((a) => a.kind === 'fortifyAttribute').length;
    const v = liveStat(e, 'speed');
    check('STA-combatPercent-stack', entries === 5 && v > 100, `5 distinct pcts -> ${entries} entries, a 2nd +8% merged; live Speed ${v} from base 100 (cap 100)`);
  }
  // 2. Same-magnitude Fortify from two different spells (different settings) stack; cap holds at 100.
  {
    const e = { isPlayer: true, stats: { strength: 60 }, activeEffects: [], maxHealth: 100, health: 100 };
    applySpell({ name: 'f1', rangeType: 0, effects: [eff({ subType: 0, magnitudeBaseLow: 30, magnitudeBaseHigh: 30 })] }, 10, e, {}, () => 0.5, { entity: e });
    applySpell({ name: 'f2', rangeType: 0, effects: [eff({ subType: 0, magnitudeBaseLow: 31, magnitudeBaseHigh: 31 })] }, 10, e, {}, () => 0.5, { entity: e });
    check('STA-fortify-stack-cap', liveStat(e, 'strength') === 100, `60 + 30 + 31 -> live ${liveStat(e, 'strength')} (two entries: ${e.activeEffects.length})`);
  }
  // 3. (S4.1, magic lane) Fold resist lands after the immunity test, capped at 45 per element; only racial and career
  // Immune flags make a body immune. Reports FIXED when the fixed behaviour holds, REGRESSED otherwise.
  {
    const fixed = (id, ok, detail) => { out.push({ id, result: ok ? 'FIXED' : 'REGRESSED', detail }); };
    // A fire-intolerant career (-25) keeps the sum under the 95 clamp, so the 45 cap shows in the chance.
    const t = { isPlayer: true, raceId: 2, race: 'Redguard', career: { lowToleranceFlags: EFFECT_FLAGS.Fire }, stats: { willpower: 50 }, activeEffects: [], _mods: { resist: { fire: 45 } } };
    const a = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    t._mods.resist.fire = 50;
    const b = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    t._mods.resist.fire = 200;
    const c = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    fixed('STA-resist-immunity', !b.immune && !c.immune && b.chance === a.chance && c.chance === a.chance,
      `WIL 50, fire-intolerant career: resist 45 -> chance ${a.chance}; resist 50 -> immune=${b.immune} chance ${b.chance}; resist 200 -> immune=${c.immune} chance ${c.chance}`);
    const career = { immunityFlags: EFFECT_FLAGS.Fire };
    const d = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, { ...t, career, _mods: { resist: {} } });
    const ward = { kind: 'elementalResistance', element: ELEMENTS.Fire, chance: 60 };
    const held = { ...t, career: {}, _mods: { resist: {} }, stats: { willpower: 50 }, activeEffects: [ward, { ...ward }] };
    let landed = 0;
    for (let i = 0; i < 100; i++) { const r = i / 100; if (savingThrowProbe(held, () => r) > 0) landed++; }
    fixed('STA-resist-flags-and-wards', d.immune && landed > 0, `career Immune fire flag -> immune=${d.immune}; two held 60% fire wards -> ${landed}/100 rolls get past the ward (cap 95)`);
  }
  // 4. One-shot guard: a foe blow at full health that would kill leaves 1 HP, every time health is full again.
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    setFoeBlowProbe(() => true);
    let lived = 0;
    for (let i = 0; i < 50; i++) { e.health = e.maxHealth; hurtPlayer(e, 10_000); if (e.health === 1) lived++; }
    setFoeBlowProbe(null);
    check('STA-oneshot-loop', lived === 50, `50 lethal blows (10000 dmg) each from full health: survived ${lived}/50 at 1 HP`);
  }
  // 5. Player damage mods may return 0: a registered guard can floor a blow to nothing (no minimum 1 there).
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    registerPlayerDamageMod('audit-probe', (_e, d) => Math.floor(d * 0.4));
    hurtPlayer(e, 1);
    registerPlayerDamageMod('audit-probe', null);
    check('STA-zero-floor', e.health === 100, `a 1-damage blow through a 60% registered guard leaves health ${e.health} (playerDamageMods floors at 0, not 1: whole-point guards can erase small blows)`);
  }
  // 6. Overcap effective skill and Honor multiplier.
  check('STA-overcap-effective', effectiveSkill(200) === 140, `raw 125/150/175/200 -> effective ${[125, 150, 175, 200].map(effectiveSkill).join('/')}`);
  {
    const e = { skillUses: new Array(35).fill(0), skills: new Array(35).fill(50), _honorSkillMultiplier: () => honorSkillMultiplier(7) };
    tallySkill(e, 29, 10);
    check('STA-honor-xp', e.skillUses[29] === 45, `10 Long Blade uses with 7 teammates near -> ${e.skillUses[29]} counted (x${honorSkillMultiplier(7)})`);
  }
  return out;
}

if (isMain(import.meta.url)) console.table(probes());
