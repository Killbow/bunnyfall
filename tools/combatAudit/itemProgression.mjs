#!/usr/bin/env node
// Combat audit (EQP): the itemization ladder, layer by layer, computed with the production item functions.
// Run: node tools/combatAudit/itemProgression.mjs [--csv docs/archive/combat-audit/data/item_progression.csv]
// Offense: average damage of one swing (every roll of the weapon range enumerated), Strength 50 unless a step says
// otherwise, no backstab, no swing-direction modifier, neutral target. Defense: hit-chance points one body part
// takes off an enemy's swing, and the share of a hurt kept after the percentage guards.
// Crafted steps use the largest craftMods.h a lawful Daedric craft can roll (craftCeiling.mjs over the production craft
// law: Craftwork swing 40 gives h +18 on a Daedric weapon and +15 on a Daedric cuirass, the plain swing 20 gives +9 / +8),
// not the swing itself (+40 / +20 are reachable only with steel-like leans).
// Reads only.

import { writeFileSync } from 'node:fs';
import { setPref } from '../../src/ui/uiPrefs.js';
import { LOOT_RARITY_KEY, affixWeaponDamage, AFFIX_RANGES } from '../../src/items/lootRarity.js';
import { heirloomWeaponDamage, HEIRLOOM_DAMAGE_PER_GEN, HEIRLOOM_GEN_MAX, HEIRLOOM_ARMOR_PER_GEN } from '../../src/systems/legacy/heirloom.js';
import { itemMinDamage, itemMaxDamage } from '../../src/characters/weapons.js';
import { WEAPON_MATERIAL_MODIFIER, damageModifier } from '../../src/combat/formulas.js';
import { WEAPON_POWER } from '../../src/combat/meleeRework.js';
import { BLOW_TOPS, GUARD_TOPS, BLOW_MOST, GUARD_LEAST } from '../../src/characters/powerCeiling.js';
import { itemArmorValue, ARMOR_MATERIAL } from '../../src/items/armorMaterials.js';
import { CRAFT_SWING, CRAFTWORK_SWING } from '../../src/net/craft/craftLaw.js';
import { craftStatMax } from './craftCeiling.mjs';
import { POTENT_VS_DAMAGE } from '../../src/magic/enchantments.js';
import { SIGIL_SETS, stageValue, SET_STAGE_MAX } from '../../src/items/sigilSets.js';
import { readLines } from '../../src/items/lootRarity.js';
import { ITEMS } from '../../src/combat/balance/items.js';

try { setPref(LOOT_RARITY_KEY, true); } catch { /* the pref store may be absent in node */ }

const csvAt = process.argv.indexOf('--csv');
const rows = [];
const avgSwing = (weapon, { str = 50, flat = 0, layerMult = 1 } = {}) => {
  const lo = itemMinDamage(weapon), hi = itemMaxDamage(weapon);
  let sum = 0;
  for (let r = lo; r <= hi; r++) {
    let d = affixWeaponDamage(weapon, r);
    d = heirloomWeaponDamage(weapon, d);
    d += damageModifier(str) + (WEAPON_MATERIAL_MODIFIER[weapon.material] ?? 0);
    d = Math.max(0, d) * layerMult + flat;
    sum += d;
  }
  return sum / (hi - lo + 1);
};

// Offense ladder on the Dai-katana (123), the top two-hander, and the Longsword (120).
const FORM_OF = { 120: 'longsword', 123: 'daikatana' };
function ladder(t) {
  const rework = WEAPON_POWER[t]?.[0] ?? 1;
  const hTop = craftStatMax({ ingot: 'ingot:daedric', forms: [FORM_OF[t]], swing: CRAFTWORK_SWING }).value;
  const base = { group: 'Weapons', templateIndex: t, material: 0 };
  const steps = [];
  const push = (step, item, opt = {}, layer = '') => {
    const v = avgSwing(item, opt);
    steps.push({ side: 'offense', template: t, step, layer, value: +v.toFixed(2) });
    return v;
  };
  push('0 Iron, common, Str 50', base, {}, 'template + material -1');
  const daedric = { ...base, material: 9 };
  push('1 Daedric material', daedric, {}, 'material +6 flat (to-hit +60)');
  push('2 + Str 100 from gear stat lines', daedric, { str: 100 }, `damageModifier +${damageModifier(100)} flat`);
  const magic = { ...daedric, affixes: [{ id: 'damage', value: AFFIX_RANGES.damage.magic[1] }] };
  push('3a Magic, damage line at top (honed)', magic, { str: 100 }, `+${AFFIX_RANGES.damage.magic[1]}% roll`);
  const rare = { ...daedric, affixes: [{ id: 'damage', value: AFFIX_RANGES.damage.rare[1] }] };
  push('3b Rare, damage line at top (honed)', rare, { str: 100 }, `+${AFFIX_RANGES.damage.rare[1]}% roll`);
  const leg = { ...daedric, rarity: 'legendary', affixes: [{ id: 'damage', value: 38 }] };
  push('3c Legendary damage line 38% (Warp-Edge record)', leg, { str: 100 }, '+38% roll');
  const sockets = t === 123 || t === 122 ? 3 : 2;
  const gems = Array.from({ length: sockets }, () => ({ id: 'damage', value: 12, gem: 'diamond-perfect' }));
  const legGems = { ...leg, affixes: [...leg.affixes, ...gems] };
  const read = readLines(legGems).reduce((n, a) => n + (a.id === 'damage' ? a.value : 0), 0);
  push(`4 + ${sockets} perfect diamonds (read ${read - 38}% after the per-piece gem cap)`, legGems, { str: 100 }, `+${read}% roll total`);
  const heir = { ...legGems, heirloom: { line: 'x', gen: HEIRLOOM_GEN_MAX } };
  push('5 + Heirloom gen 5', heir, { str: 100 }, `x${1 + (HEIRLOOM_DAMAGE_PER_GEN * HEIRLOOM_GEN_MAX) / 100} roll`);
  const v6 = push('6 + melee-rework weapon row', heir, { str: 100, layerMult: rework }, `x${rework}`);
  // Crafted path for comparison: Masterwork Daedric with craftwork craftMods h at its top (no sockets, no sigil, no heirloom ban).
  const master = { ...daedric, rarity: 'legendary', provenance: '0123456789abcdef', craftMods: { h: hTop, t: 0, l: 0, a: 0 }, affixes: [{ id: 'damage', value: AFFIX_RANGES.damage.legendary[1] }] };
  push(`6c Crafted Masterwork alt: h +${hTop}% (lawful Daedric top), damage 40, Str 100, rework`, master, { str: 100, layerMult: rework }, 'craftMods.h scales template min/max');
  push('6d Crafted Masterwork alt + heirloom gen 5', { ...master, heirloom: { line: 'x', gen: HEIRLOOM_GEN_MAX } }, { str: 100, layerMult: rework }, 'best legit pre-blow');
  const craftedRare = { ...daedric, rarity: 'rare', provenance: '0123456789abcdef', craftMods: { h: hTop, t: 0, l: 0, a: 0 }, affixes: [{ id: 'damage', value: AFFIX_RANGES.damage.rare[1] }], heirloom: { line: 'x', gen: HEIRLOOM_GEN_MAX } };
  push(`6e Crafted Rare alt: h +${hTop}, damage 25, heirloom (then an imprint or the Item Maker, not both: R5.3)`, craftedRare, { str: 100, layerMult: rework }, 'Rare path');
  // A sigil piece can never be an heirloom (heirloomEligible), so the sigil path drops step 5.
  const sigil = 1 + BLOW_TOPS.sigil / 100;
  const noHeir = avgSwing(legGems, { str: 100, layerMult: rework }) * sigil;
  steps.push({ side: 'offense', template: t, step: '7 alt: step 4 + rework + weapon sigil Ascendant 12 (no heirloom)', layer: 'x' + sigil, value: +noHeir.toFixed(2) });
  const best = Math.max(v6, noHeir);
  // R6.2b (M15): the martial registry has no feeder since the martial paths were retired.
  const always = best * (1 + BLOW_TOPS.firmament / 100) * (1 + BLOW_TOPS.mastery / 100);
  steps.push({ side: 'offense', template: t, step: '8 + firmament 50, mastery 80 (caps; martial paths retired)', layer: 'x1.5 x1.8', value: +always.toFixed(2) });
  // BLOW_MOST holds the sigil top once; the heirloom path has no sigil and the sigil path already counted it.
  const all = (best * BLOW_MOST) / sigil;
  steps.push({ side: 'offense', template: t, step: '9 + sets 200 and loot 240 at their caps (conditional)', layer: `x${BLOW_MOST.toFixed(2)} total blow`, value: +all.toFixed(2) });
  steps.push({ side: 'offense', template: t, step: '10 + PotentVs flat after blow', layer: `+${POTENT_VS_DAMAGE}`, value: +(all + POTENT_VS_DAMAGE).toFixed(2) });
  // Forged craftMods (not validated by the item law, finding EQP-01).
  const forged = { ...heir, craftMods: { h: 1000, t: 0, l: 0, a: 0 } };
  push('X forged craftMods.h 1000 on step-5 piece (law: crafted)', forged, { str: 100, layerMult: rework }, 'x11 template min/max');
  // R5.3 (13 C7, A4 gear x1.6-2.0): the item-side budget. Each piece against the plain Daedric piece of its tier, with the
  // same wielder and the same melee-rework row: the roll stage alone (template roll -> rolled, before the flats), and the
  // whole swing at Strength 100 (an end-game wielder's own) and at Strength 50 (flats smaller, so the ratio larger).
  const exalted = { ...daedric, rarity: 'legendary', exalted: true, affixes: [{ id: 'damage', value: AFFIX_RANGES.damage.legendary[1] }, ...gems], heirloom: { line: 'x', gen: HEIRLOOM_GEN_MAX } };
  const pieces = [['3a Magic 12', magic], ['3b Rare 25', rare], ['3c Legendary 38', leg], ['4 Legendary 38 + gems', legGems], ['5/6 + heirloom gen 5', heir],
    ['6c Masterwork h+' + hTop + ' damage 40', master], ['6d Masterwork + heirloom', { ...master, heirloom: { line: 'x', gen: HEIRLOOM_GEN_MAX } }],
    ['6e crafted Rare + heirloom', craftedRare], ['B exalted 40 + gems + heirloom (top found roll)', exalted]];
  const plain = (str) => avgSwing(daedric, { str, layerMult: rework });
  for (const [name, item] of pieces) {
    const roll = rollMultiple(item);
    steps.push({ side: 'budget', template: t, step: `${name}: roll stage over the template roll`, layer: `<= x${ITEMS.ROLL_MOST}`, value: +roll.toFixed(3) });
    for (const str of [100, 50]) steps.push({ side: 'budget', template: t, step: `${name}: swing over plain Daedric, Str ${str}`, layer: `<= x${ITEMS.ROLL_MOST}`, value: +(avgSwing(item, { str, layerMult: rework }) / plain(str)).toFixed(3) });
  }
  return steps;
}
// The roll stage of one weapon: every template roll through the production roll mods (affix and gem damage, heirloom),
// with the hardened template, over the plain template's mean roll.
function rollMultiple(weapon) {
  const plainLo = itemMinDamage({ ...weapon, craftMods: undefined }), plainHi = itemMaxDamage({ ...weapon, craftMods: undefined });
  const lo = itemMinDamage(weapon), hi = itemMaxDamage(weapon);
  let sum = 0;
  for (let r = lo; r <= hi; r++) sum += heirloomWeaponDamage(weapon, affixWeaponDamage(weapon, r * 1000)) / 1000;
  return (sum / (hi - lo + 1)) / ((plainLo + plainHi) / 2);
}
rows.push(...ladder(123), ...ladder(120));

// Defense ladder: one body part (chest), hit-chance points removed from an enemy swing.
const piece = (material, extra = {}) => ({ group: 'Armor', templateIndex: 102, material, ...extra });
const chestTop = (swing) => craftStatMax({ ingot: 'ingot:daedric', forms: ['cuirass'], swing }).value;
const H_PLAIN = chestTop(CRAFT_SWING), H_WORK = chestTop(CRAFTWORK_SWING);
const defSteps = [
  ['0 Leather', itemArmorValue(piece(ARMOR_MATERIAL.Leather)) * 5, 'AV 3 x5'],
  ['1 Iron plate', itemArmorValue(piece(ARMOR_MATERIAL.Iron)) * 5, 'AV 7 x5'],
  ['2 Daedric plate', itemArmorValue(piece(ARMOR_MATERIAL.Daedric)) * 5, 'AV 21 x5'],
  [`3 Crafted Daedric, craftMods.h +${H_PLAIN} (lawful top, swing ${CRAFT_SWING})`, itemArmorValue(piece(ARMOR_MATERIAL.Daedric, { craftMods: { h: H_PLAIN } })) * 5, `AV x${1 + H_PLAIN / 100}`],
  [`3b Crafted Daedric, craftwork h +${H_WORK} (lawful top, swing ${CRAFTWORK_SWING})`, itemArmorValue(piece(ARMOR_MATERIAL.Daedric, { craftMods: { h: H_WORK } })) * 5, `AV x${1 + H_WORK / 100}`],
];
let pts = defSteps[4][1];
const addDef = (step, add, layer) => { pts += add; defSteps.push([step, pts, layer]); };
addDef(`4 + armor affix (legendary/masterwork top ${AFFIX_RANGES.armor.legendary[1]})`, AFFIX_RANGES.armor.legendary[1], 'points 1:1 (tooltip shows rating)');
addDef(`5 + heirloom gen 5 (+${HEIRLOOM_ARMOR_PER_GEN * HEIRLOOM_GEN_MAX})`, HEIRLOOM_ARMOR_PER_GEN * HEIRLOOM_GEN_MAX, 'points 1:1');
const mal = stageValue(SIGIL_SETS.malacath.tiers[0].values.armor, SET_STAGE_MAX);
addDef(`6 + Malacath 2-piece Ascendant (+${mal} every part)`, mal, 'points 1:1');
for (const [step, value, layer] of defSteps) rows.push({ side: 'defense-armor', template: 102, step, layer, value });
rows.push({ side: 'defense-guard', template: '', step: 'percentage guards at every registry cap', layer: Object.entries(GUARD_TOPS).map(([k, v]) => `${k} ${v}`).join(' '), value: +GUARD_LEAST.toFixed(4) });
rows.push({ side: 'defense-forged', template: 102, step: 'forged craftMods.h 1000 Daedric chest', layer: 'AV x11', value: itemArmorValue(piece(ARMOR_MATERIAL.Daedric, { craftMods: { h: 1000 } })) * 5 });

// R6.2 (D14a), case techniqueLegacy: a retired technique line reads as a passive (src/items/techniqueLegacy.js). Every
// lawful value of every technique is measured afresh (techniquePeriods.mjs: the production attack period of the
// family's weapon, in its own process; techniqueGain.mjs: the sustained gain) and the passive must sit within 5% of it,
// through the table and through the live blow registry (lootPowers.js techniquePassivePctOf).
{
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { TECHNIQUES, TECHNIQUE_BANDS } = await import('../../src/combat/technique/techniqueRoster.js');
  const { techniquePassivePct, techniqueLinePct } = await import('../../src/items/techniqueLegacy.js');
  const { techniquePassivePctOf } = await import('../../src/items/lootPowers.js');
  const { EQUIP_SLOTS } = await import('../../src/characters/equip.js');
  const { sustainedGainPct } = await import('./techniqueGain.mjs');
  const periods = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./techniquePeriods.mjs', import.meta.url))], { encoding: 'utf8' }).trim().split('\n').pop());
  let worstAll = 0;
  for (const [id, t] of Object.entries(TECHNIQUES)) {
    const T = periods[t.families[0]];
    for (const [band, [lo, hi]] of Object.entries(TECHNIQUE_BANDS)) {
      let worst = 0, at = lo;
      for (let v = lo; v <= hi; v++) {
        const measured = sustainedGainPct(t, v, T);
        const piece = { group: t.families[0] === 'handToHand' ? 'Armor' : 'Weapons', templateIndex: t.families[0] === 'handToHand' ? 103 : 120, affixes: [{ id: 'technique', param: id, value: v }] };
        const hero = { isPlayer: true, equip: { slots: [] } };
        if (piece.group === 'Armor') hero.equip.slots[EQUIP_SLOTS.Gloves] = piece;
        const live = techniquePassivePctOf(hero, piece.group === 'Weapons' ? piece : null);
        const err = Math.max(...[techniquePassivePct(id, v), techniqueLinePct(piece.affixes[0], piece), live].map((p) => Math.abs(p / measured - 1)));
        if (err > worst) { worst = err; at = v; }
      }
      worstAll = Math.max(worstAll, worst);
      rows.push({ side: 'technique-legacy', template: '', step: `${id} ${band} ${lo}-${hi}: passive +${techniquePassivePct(id, lo).toFixed(2)}% .. +${techniquePassivePct(id, hi).toFixed(2)}% damage (T ${T} s, cooldown ${t.cooldown} s)`,
        layer: `worst ${(worst * 100).toFixed(2)}% off the measured gain (value ${at})`, value: +(worst * 100).toFixed(3) });
    }
  }
  rows.push({ side: 'technique-check', template: '', step: 'every converted technique line against its measured sustained gain (table, card and blow registry)',
    layer: worstAll <= 0.05 ? 'within 5%' : 'OVER 5%', value: +(worstAll * 100).toFixed(3) });
}

const budget = rows.filter((r) => r.side === 'budget');
const most = Math.max(...budget.map((r) => r.value));
rows.push({ side: 'budget-check', template: '', step: 'largest item-side multiple of any lawful new mint', layer: most <= ITEMS.ROLL_MOST + 1e-9 ? `within x${ITEMS.ROLL_MOST}` : `OVER x${ITEMS.ROLL_MOST}`, value: +most.toFixed(3) });
for (const r of rows) console.log(`${r.side.padEnd(15)} ${String(r.template).padEnd(4)} ${r.step.padEnd(78)} ${String(r.value).padStart(9)}  ${r.layer}`);
if (csvAt > 0) {
  const path = process.argv[csvAt + 1];
  const head = ['side', 'template', 'step', 'layer', 'value'];
  writeFileSync(path, [head.join(','), ...rows.map((r) => head.map((h) => `"${String(r[h]).replace(/"/g, '""')}"`).join(','))].join('\n') + '\n');
  console.log(`wrote ${path}`);
}
