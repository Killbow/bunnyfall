#!/usr/bin/env node
// Combat audit (EQP): writes the equipment datasets from the production tables, never by hand.
// Run: node tools/combatAudit/itemDatasets.mjs [outDir]   (default docs/archive/combat-audit/data)
// Reads only; it changes no production state.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import '../../src/items/itemLaw.js'; // registers the custom templates (crossbow, ballista, gems) headless
import { templateByIndex } from '../../src/items/itemTemplates.js';
import {
  WEAPONS, WEAPON_MATERIALS, weaponMinDamage, weaponMaxDamage, weaponSkillUsed, weaponMaterialModifier, weaponToHit,
  weightMultipliersByMaterial, valueMultipliersByMaterial, conditionMultipliersByMaterial, WEAPON_CONDITION_POOL, weightForMaterial,
} from '../../src/characters/weapons.js';
import { WEAPON_MATERIAL_MODIFIER } from '../../src/combat/formulas.js';
import { WEAPON_HANDS } from '../../src/characters/equipRules.js';
import { WEAPON_POWER, FAMILY } from '../../src/combat/meleeRework.js';
import { CROSSBOW_TEMPLATE } from '../../src/characters/crossbowIds.js';
import { BALLISTA_TEMPLATE } from '../../src/characters/heavyGearIds.js';
import { ARMOR_MATERIAL, materialArmorValue, SHIELD_VALUES, SHIELD_PARTS } from '../../src/items/armorMaterials.js';
import { WEAPON_ENCHANTMENT_MULTIPLIER, ARMOR_ENCHANTMENT_MULTIPLIER } from '../../src/magic/enchanting.js';
import { SKILL_NAMES } from '../../src/characters/skills.js';
import {
  RARITY_ORDER, RARITIES, AFFIX_RANGES, AFFIX_COUNTS, AFFIX_KINDS, AFFIX_WORTH, SOCKET_PER_MILLE, WEAPON_SOCKET_PER_MILLE,
  MORE_SOCKET_PER_MILLE, EXALTED_PER_MILLE, CURSE_IN, PROC_PER_MILLE, GEM_GRADE_LINES, GEM_GRADES, allLegendaries, powerOf,
  REFORGES_MAX, RESIST_CAP,
} from '../../src/items/lootRarity.js';
import { GILDED_RECORDS } from '../../src/items/gilded.js';
import { AETHERIC_RECORDS } from '../../src/items/aetheric.js';
import { QUALITY_EFFECTS, QUALITY_NAMES } from '../../src/net/recipeLaw.js';
import { CRAFT_SWING, CRAFTWORK_SWING } from '../../src/net/craft/craftLaw.js';
import { ENCHANTMENT_COSTS, ITEM_MAKER_EFFECT_FLAGS } from '../../src/magic/enchantmentCatalogue.js';
import * as ENCH from '../../src/magic/enchantments.js';
import { SIGIL_SETS, SET_STAGE_MAX } from '../../src/items/sigilSets.js';
import { SIGIL_BANDS, SIGIL_STAGES } from '../../src/items/sigil.js';
import { SALVAGE_SHARDS, REFORGE_PRICE, IMBUE_PRICE } from '../../src/items/reforge.js';

const out = process.argv[2] ?? 'docs/archive/combat-audit/data';
mkdirSync(out, { recursive: true });
const q = (v) => {
  if (v == null) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function csv(name, header, rows) {
  const text = [header.join(','), ...rows.map((r) => header.map((h) => q(r[h])).join(','))].join('\n') + '\n';
  writeFileSync(join(out, name), text);
  console.log(`${name}: ${rows.length} rows`);
}
const familyOf = (t) => Object.entries(FAMILY).filter(([, list]) => list.includes(t)).map(([k]) => k).join('|');
const MAT_NAMES = Object.fromEntries(Object.entries(WEAPON_MATERIALS).map(([k, v]) => [v, k]));

// 1. Weapons ------------------------------------------------------------------------------------------------
const weaponIdx = [...Object.values(WEAPONS), CROSSBOW_TEMPLATE, BALLISTA_TEMPLATE];
csv('weapons.csv', ['templateIndex', 'name', 'minDamage', 'maxDamage', 'avgDamage', 'baseWeightKg', 'hands', 'skill', 'reworkBlowMult',
  'reworkFamilies', 'enchantmentPoints', 'basePrice', 'hitPoints', 'isBlunt', 'daedricAvgPerSwing', 'note'],
weaponIdx.map((i) => {
  const t = templateByIndex(i) ?? {};
  const min = weaponMinDamage(i), max = weaponMaxDamage(i);
  const mult = WEAPON_POWER[i]?.[0] ?? 1;
  return {
    templateIndex: i, name: t.name, minDamage: min, maxDamage: max, avgDamage: (min + max) / 2, baseWeightKg: t.baseWeight,
    hands: WEAPON_HANDS[i] ?? (t.isOneHanded ? 'Either' : 'Both'), skill: SKILL_NAMES[weaponSkillUsed(i)] ?? '',
    reworkBlowMult: mult, reworkFamilies: familyOf(i), enchantmentPoints: t.enchantmentPoints, basePrice: t.basePrice, hitPoints: t.hitPoints,
    isBlunt: t.isBluntWeapon,
    // Average roll + Daedric material +6, times the melee-rework weapon row, before strength and every other layer.
    daedricAvgPerSwing: +(((min + max) / 2 + WEAPON_MATERIAL_MODIFIER[9]) * mult).toFixed(2),
    note: i === WEAPONS.Arrow ? 'ammunition' : '',
  };
}));

// 2. Materials ----------------------------------------------------------------------------------------------
const matRows = [];
for (let m = 0; m <= 9; m++) {
  matRows.push({
    family: 'weapon', material: MAT_NAMES[m], code: m, damageMod: WEAPON_MATERIAL_MODIFIER[m], damageModWeapons: weaponMaterialModifier(m),
    toHit: weaponToHit(m), weightMult: weightMultipliersByMaterial[m] / 4, valueMult: valueMultipliersByMaterial[m],
    conditionMult: conditionMultipliersByMaterial[m] / 4, maxConditionWeapon: Math.trunc((WEAPON_CONDITION_POOL * conditionMultipliersByMaterial[m]) / 4),
    enchantMult: WEAPON_ENCHANTMENT_MULTIPLIER[m], armorValue: '', armorHitPoints: '', longswordWeightKg: weightForMaterial(templateByIndex(120).baseWeight, m),
  });
}
for (const [name, code] of Object.entries(ARMOR_MATERIAL)) {
  if (code < 0) continue;
  const av = materialArmorValue(code);
  matRows.push({ family: 'armor', material: name, code: `0x${code.toString(16).padStart(4, '0')}`, damageMod: '', damageModWeapons: '', toHit: '',
    weightMult: '', valueMult: '', conditionMult: '', maxConditionWeapon: '', enchantMult: ARMOR_ENCHANTMENT_MULTIPLIER[code] ?? 0,
    armorValue: av, armorHitPoints: av * 5, longswordWeightKg: '' });
}
for (const [t, v] of SHIELD_VALUES) {
  matRows.push({ family: 'shield', material: templateByIndex(t)?.name, code: t, armorValue: v, armorHitPoints: v * 5,
    enchantMult: 'by material', damageMod: '', toHit: '', note: `parts ${SHIELD_PARTS.get(t).join('|')}` });
}
csv('materials.csv', ['family', 'material', 'code', 'damageMod', 'damageModWeapons', 'toHit', 'weightMult', 'valueMult', 'conditionMult',
  'maxConditionWeapon', 'enchantMult', 'armorValue', 'armorHitPoints', 'longswordWeightKg', 'note'], matRows);

// 3. Rarity and quality ------------------------------------------------------------------------------------
const rq = RARITY_ORDER.map((r) => ({
  kind: 'rarity', id: r, rank: RARITIES[r].rank, label: RARITIES[r].label,
  affixCount: AFFIX_COUNTS[r] ? AFFIX_COUNTS[r].join('-') : r === 'legendary' ? 'record lines (+1 exalted)' : r === 'aetheric' || r === 'gilded' ? 'record lines' : r === 'artifact' ? 'classic' : '0',
  bandDamagePct: AFFIX_RANGES.damage[r]?.join('-') ?? '', bandArmor: AFFIX_RANGES.armor[r]?.join('-') ?? '', bandStat: AFFIX_RANGES.stat[r]?.join('-') ?? '',
  bandSkill: AFFIX_RANGES.skill[r]?.join('-') ?? '', bandResist: AFFIX_RANGES.resist[r]?.join('-') ?? '',
  socketPerMille: SOCKET_PER_MILLE[r] ?? '', weaponSocketPerMille: WEAPON_SOCKET_PER_MILLE[r] ?? '', moreSocketPerMille: MORE_SOCKET_PER_MILLE[r] ?? '',
  exaltedPerMille: r === 'legendary' ? EXALTED_PER_MILLE : '', sigilPowerBand: SIGIL_BANDS[r]?.join('-') ?? '',
  salvageShards: SALVAGE_SHARDS[r] ?? '', reforgePrice: REFORGE_PRICE[r] ? `${REFORGE_PRICE[r].shards}sh+${REFORGE_PRICE[r].gold}g` : '',
  imbuePrice: IMBUE_PRICE[r] ? `${IMBUE_PRICE[r].shards}sh+${IMBUE_PRICE[r].gold}g` : '',
  conditionMult: '', weightMult: '', note: '',
}));
rq.push({ kind: 'constant', id: 'exalted', note: `REFORGE ${REFORGE_PRICE.exalted.shards}sh+${REFORGE_PRICE.exalted.gold}g; salvage ${SALVAGE_SHARDS.exalted}; extra line in [mid,max] of legendary band` });
rq.push({ kind: 'constant', id: 'misc', note: `CURSE_IN=${CURSE_IN} PROC_PER_MILLE=${JSON.stringify(PROC_PER_MILLE)} REFORGES_MAX=${REFORGES_MAX} RESIST_CAP(rolled)=${RESIST_CAP}` });
QUALITY_EFFECTS.forEach((e, i) => rq.push({ kind: 'craftQuality', id: QUALITY_NAMES[i], rank: i, conditionMult: e.condition, weightMult: e.weight,
  affixCount: e.rarity ? `as ${e.rarity}${i === 4 ? ' (or Masterwork: 3 chosen lines in the legendary band)' : ''}` : '0',
  note: `craftMods h/t/l/a each within +-${CRAFT_SWING} (craftwork +-${CRAFTWORK_SWING}); h scales base weapon damage and armor value` }));
csv('rarity_quality.csv', ['kind', 'id', 'rank', 'label', 'affixCount', 'bandDamagePct', 'bandArmor', 'bandStat', 'bandSkill', 'bandResist',
  'socketPerMille', 'weaponSocketPerMille', 'moreSocketPerMille', 'exaltedPerMille', 'sigilPowerBand', 'salvageShards', 'reforgePrice',
  'imbuePrice', 'conditionMult', 'weightMult', 'note'], rq);

// 4. Equipment modifiers -----------------------------------------------------------------------------------
const mods = [];
for (const [id, k] of Object.entries(AFFIX_KINDS)) {
  const b = AFFIX_RANGES[id];
  mods.push({ source: 'affix', id, param: k.params ? (id === 'skill' ? 'any skill' : id === 'technique' ? 'technique id' : k.params.join('|')) : '',
    groups: k.groups.join('|'), proc: !!k.proc, magic: b.magic?.join('-'), rare: b.rare?.join('-'), legendary: b.legendary?.join('-'),
    worth: AFFIX_WORTH[id], label: k.label({ id, param: k.params?.[0], value: b.legendary?.[1] }) });
}
for (const [gem, rows] of Object.entries(GEM_GRADE_LINES)) {
  for (const [where, row] of Object.entries(rows)) {
    mods.push({ source: `gem:${where}`, id: row.id, param: row.param ?? '', groups: where === 'weapon' ? 'Weapons' : 'Armor|Jewellery', proc: '',
      magic: '', rare: '', legendary: '', worth: '', label: `${gem} ${GEM_GRADES.map((g, i) => `${g}=${row.values[i]}`).join(' ')}`,
      note: `summed gem lines per piece capped at rare max (${AFFIX_RANGES[row.id]?.rare[1]})` });
  }
}
for (const l of allLegendaries()) {
  const p = powerOf(l.id);
  mods.push({ source: `legendary:${l.group}`, id: l.id, param: l.templates?.join('|') ?? '', groups: l.group, proc: '',
    magic: '', rare: '', legendary: l.affixes.map((a) => `${a.id}${a.param != null ? `:${a.param}` : ''}=${a.value}`).join(' '),
    worth: '', label: p ? `${p.name} [${p.kind}] ${p.brief}` : '', note: JSON.stringify(p ?? {}) });
}
for (const g of GILDED_RECORDS) {
  mods.push({ source: 'gilded', id: g.id, param: `t${g.templateIndex} m${g.material}`, groups: g.group, legendary: g.affixes.map((a) => `${a.id}${a.param != null ? `:${a.param}` : ''}=${a.value}`).join(' '),
    label: powerOf(g.id)?.brief ?? '', note: JSON.stringify(powerOf(g.id) ?? {}) });
}
for (const r of AETHERIC_RECORDS) {
  mods.push({ source: `aetheric:${r.set}`, id: r.id, param: `t${r.templateIndex} ${r.make}`, groups: r.group, legendary: r.affixes.map((a) => `${a.id}${a.param != null ? `:${a.param}` : ''}=${a.value}`).join(' '),
    label: r.name, note: r.power != null ? `sigil power ${r.power}` : '' });
}
csv('equipment_modifiers.csv', ['source', 'id', 'param', 'groups', 'proc', 'magic', 'rare', 'legendary', 'worth', 'label', 'note'], mods);

// 5. Enchantments --------------------------------------------------------------------------------------------
const RUNTIME = {
  PotentVs: `+${ENCH.POTENT_VS_DAMAGE} flat damage after every multiplier (Strikes payload)`,
  LowDamageVs: `${ENCH.LOW_DAMAGE_VS} flat damage`,
  VampiricEffect: 'param0 at range: 1 hp/4 rounds from each foe within 2.25; param1 when strikes: heals 100% of final damage dealt, no cap',
  EnhancesSkill: `+${ENCH.ENHANCE_SKILL_MOD} skill per row, stacks across rows and items`,
  StrengthensArmor: `${ENCH.STRENGTHENS_ARMOR_VALUE} to enemy hit chance (min-set, never stacks)`,
  ExtraSpellPts: `+${ENCH.EXTRA_SPELL_PTS_MAX_INCREASE} max magicka while condition holds`,
  RegensHealth: `+1 health every ${ENCH.REGEN_PER_ROUNDS} magic rounds`,
  AbsorbsSpells: 'spell absorption flag',
  CastWhenStrikes: `casts the spell on the target; ${ENCH.DURABILITY_LOSS_ON_STRIKE} condition per strike`,
  CastWhenHeld: 'spell pinned while worn; equip bill in condition unless rewear inside 6 h; Legendary pays none',
  CastWhenUsed: `casts on use; ${ENCH.DURABILITY_LOSS_ON_USE} condition per use`,
  IncreasedWeightAllowance: '+25% / +50% (max-set)',
  HealthLeech: `user takes ${ENCH.LEECH_WEAPON_AMOUNT} per strike (param0) or 1 per 4 rounds unless used daily/weekly`,
  UserTakesDamage: '1 per 4 rounds in sunlight / holy places',
};
const enchRows = [];
for (const [type, row] of Object.entries(ENCHANTMENT_COSTS)) {
  const flags = ITEM_MAKER_EFFECT_FLAGS[type] ?? 0;
  const list = row.costs ? row.costs.map((c, i) => ({ param: i, label: row.labels?.[i] ?? '', cost: c }))
    : row.spells ? row.spells.map(([id, c, n]) => ({ param: id, label: n, cost: c }))
      : row.domain !== undefined ? [{ param: `0..${row.domain - 1}`, label: 'any skill', cost: row.cost }]
        : [{ param: -1, label: '', cost: row.cost }];
  for (const e of list) enchRows.push({ type, param: e.param, label: e.label, cost: e.cost, sideEffect: e.cost < 0, weaponOnly: (flags & 8) !== 0,
    multiple: (flags & 1) !== 0, runtime: RUNTIME[type] ?? '' });
}
csv('enchantments.csv', ['type', 'param', 'label', 'cost', 'sideEffect', 'weaponOnly', 'multiple', 'runtime'], enchRows);

// 6. Sigil sets ---------------------------------------------------------------------------------------------
const sigRows = [];
for (const s of Object.values(SIGIL_SETS)) {
  s.tiers.forEach((t, i) => {
    for (const [k, pair] of Object.entries(t.values)) {
      sigRows.push({ set: s.id, name: s.name, aetheric: s.aetheric, tier: i, pieces: t.at, power: t.key, value: k, faint: pair[0],
        ascendant: pair[1], text: t.text ? t.text(Object.fromEntries(Object.entries(t.values).map(([kk, p]) => [kk, p[1]]))) : '' });
    }
  });
}
sigRows.push({ set: 'sigil-weapon', name: 'weapon sigil blow', tier: '', value: 'power', faint: SIGIL_BANDS.magic.join('-'),
  ascendant: SIGIL_BANDS.legendary.join('-'), text: `blow % = power * stage share (${SIGIL_STAGES.map((x) => x.share).join('/')}) / 100; stages ${SET_STAGE_MAX + 1}` });
csv('sigil_sets.csv', ['set', 'name', 'aetheric', 'tier', 'pieces', 'power', 'value', 'faint', 'ascendant', 'text'], sigRows);
