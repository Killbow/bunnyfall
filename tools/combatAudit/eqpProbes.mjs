#!/usr/bin/env node
// Combat audit (EQP): reproduces the equipment findings against production modules. Reads only.
// Run: node tools/combatAudit/eqpProbes.mjs
// Each probe prints PASS when the finding reproduces (the defect is present) and FIXED when it no longer does.

import { setPref } from '../../src/ui/uiPrefs.js';
import { LOOT_RARITY_KEY, legendaryById } from '../../src/items/lootRarity.js';
try { setPref(LOOT_RARITY_KEY, true); } catch { /* no pref store in node */ }

const { itemFindings } = await import('../../src/items/itemLaw.js');
const { createWeapon } = await import('../../src/combat/enemyEquipment.js');
const { itemMaxDamage } = await import('../../src/characters/weapons.js');
const { itemArmorValue, ARMOR_MATERIAL } = await import('../../src/items/armorMaterials.js');
const { itemEnchantmentPower, enchantDecision } = await import('../../src/magic/enchanting.js');
const { enchantmentSettings } = await import('../../src/magic/enchantmentCatalogue.js');
const { aethericById, mintAetheric } = await import('../../src/items/aetheric.js');
const { equipItem } = await import('../../src/characters/equip.js');
const { computeEntityMods, entityResistMod } = await import('../../src/characters/entityMods.js');
const { savingChance, EFFECT_FLAGS } = await import('../../src/magic/spellcast.js');
const { RARE_FLAVOURS } = await import('../../src/items/lootRarity.js');
const { REFORGES_MAX } = await import('../../src/items/lootRarity.js');

const say = (id, ok, detail) => console.log(`${id} ${ok ? 'PASS (reproduces)' : 'FIXED'}  ${detail}`);

// EQP-01: craftMods is no declared field and no law reads it, yet it scales weapon damage, armour and enchant power.
// S1.3: the law refuses mods outside the recipe's lawful range (and a piece with no provenance); xvItemsNet.mjs S1.3 runs the judge.
{
  const w = createWeapon(123, 9);
  const forged = { ...w, craftMods: { h: 1000, t: 0, l: 0, a: 1000 } };
  const law = itemFindings(forged);
  const armour = { group: 'Armor', templateIndex: 102, material: ARMOR_MATERIAL.Daedric, flags: 0, craftMods: { h: 1000 } };
  say('EQP-01', law.length === 0, `findings=${JSON.stringify(law)} maxDamage ${itemMaxDamage(w)} -> ${itemMaxDamage(forged)}; `
    + `Daedric chest AV ${itemArmorValue({ ...armour, craftMods: undefined })} -> ${itemArmorValue(armour)}; enchant power ${itemEnchantmentPower(w)} -> ${itemEnchantmentPower(forged)}; `
    + `armour findings=${JSON.stringify(itemFindings(armour))}`);
  const heir = { ...w, heirloom: { line: 'forged', gen: 99 } };
  // S1.3 declares the field with gen 0..HEIRLOOM_GEN_TOP, which must equal heirloom.js HEIRLOOM_GEN_MAX or honest heirlooms are held.
  const { HEIRLOOM_GEN_TOP } = await import('../../src/items/itemFields.js');
  const { HEIRLOOM_GEN_MAX } = await import('../../src/systems/legacy/heirloom.js');
  const honest = { ...w, heirloom: { line: 'L1', house: 'Vos', of: 2, from: 'Ana', gen: HEIRLOOM_GEN_MAX, base: 'Longsword' } };
  say('EQP-01b', itemFindings(heir).length === 0, `forged gen 99 findings=${JSON.stringify(itemFindings(heir))}; honest gen ${HEIRLOOM_GEN_MAX} findings=${JSON.stringify(itemFindings(honest))}; `
    + `HEIRLOOM_GEN_TOP ${HEIRLOOM_GEN_TOP} === HEIRLOOM_GEN_MAX ${HEIRLOOM_GEN_MAX}: ${HEIRLOOM_GEN_TOP === HEIRLOOM_GEN_MAX}`);
}

// EQP-02: the Item Maker still sells Vampiric Effect (when strikes), retired from Rare flavours; it heals the whole blow.
// S1.4 (D8): the picker no longer offers it, the law refuses a row laid at law 17+, and every strike heals <= LEECH_CAP %.
{
  const { primaryPick, pickEnchantment } = await import('../../src/magic/enchantmentCatalogue.js');
  const { applyEnchantments } = await import('../../src/magic/enchanting.js');
  const ench = await import('../../src/magic/enchantments.js');
  const { LEECH_CAP } = await import('../../src/items/lootPowers.js');
  const v = enchantmentSettings('VampiricEffect', 1);
  const w = createWeapon(123, 9);
  const d = enchantDecision(w, [v], [], { gold: 1e9 });
  const retired = RARE_FLAVOURS.Weapons.find((f) => f.type === 6 && f.param === 1)?.retired === true;
  const pick = primaryPick('VampiricEffect', {});
  const offered = pick?.options?.map((o) => o.param) ?? (pick?.settings ? [pick.settings.param] : []);
  const picked = pickEnchantment('VampiricEffect', 1)?.kind ?? null;
  const made = applyEnchantments(createWeapon(123, 9), [v]);   // as the Item Maker lays it today (stamped)
  const old = { ...made, enchantments: made.enchantments.map(({ law, ...e }) => e) };   // laid before law 17
  const strike = (target, damage = 200) => {
    const e = { health: 100, maxHealth: 10_000, items: [] };
    ench.doItemEnchantmentPayloads(ench.PAYLOAD.Strikes, made, { entity: e, target, damage, ctx: {} });
    return e.health - 100;
  };
  const healFoe = strike({ mobileType: 1 }), healPlayer = strike({ isPlayer: true });
  say('EQP-02', offered.includes(1) || picked != null || healFoe > 200 * LEECH_CAP / 100 || healPlayer > 0,
    `picker offers params ${JSON.stringify(offered)} (1 = when strikes), pickEnchantment(1)=${picked}; decision on Daedric Dai-katana if forced ${d.kind} cost ${v?.enchantCost}/${itemEnchantmentPower(w)}; `
    + `heal on a 200 blow: monster ${healFoe}, player ${healPlayer} (cap ${ench.VAMPIRIC_LEECH_PCT}% = LEECH_CAP ${LEECH_CAP}: ${ench.VAMPIRIC_LEECH_PCT === LEECH_CAP}); `
    + `law: new row ${JSON.stringify(itemFindings(made))}, row laid before law 17 ${JSON.stringify(itemFindings(old))}; Rare flavour retired=${retired}`);
}

// EQP-03: an Aetheric line of 50 in one element reaches the saving-throw immunity the rolled cap (45) is meant to prevent.
{
  const shield = mintAetheric(aethericById('ruhn-gate-shield'));
  const e = { isPlayer: true, items: [shield], stats: { willpower: 50 }, career: {}, activeEffects: [] };
  equipItem(e, shield);
  computeEntityMods(e);
  const sc = savingChance(5, EFFECT_FLAGS.Magic, e);
  say('EQP-03', sc.immune === true, `Ruhn's Gate-Shield resist magic ${entityResistMod(e, ['magic'])} -> savingChance ${JSON.stringify(sc)}`);
}

// EQP-05: an imprint ignores the Legendary record's templates, so a dagger power sits on a Dai-katana lawfully.
{
  const w = createWeapon(123, 9);
  const rare = { ...w, rarity: 'rare', isIdentified: true, imprint: 'nightwhisper', enchantments: [{ type: 2, param: 7 }],
    affixes: [{ id: 'damage', value: 25 }, { id: 'stat', param: 'strength', value: 10 }, { id: 'stat', param: 'agility', value: 10 }, { id: 'skill', param: 29, value: 20 }] };
  const rec = legendaryById('nightwhisper');
  say('EQP-05', itemFindings(rare).length === 0 && !rec.templates.includes(123), `nightwhisper templates ${rec.templates} on 123: findings=${JSON.stringify(itemFindings(rare))}`);
  const d = enchantDecision(rare, [enchantmentSettings('VampiricEffect', 1), enchantmentSettings('PotentVs', 2)], [], { gold: 1e9 });
  say('EQP-06', d.kind === 'enchant', `same imprinted Rare then takes Vampiric Effect + Potent Vs at the Item Maker: ${d.kind} (${d.cost}/${d.power})`);
}

// EQP-10: REFORGES_MAX is a counter clamp; the refusal never reads it.
{
  const { reforgeRefusal } = await import('../../src/items/reforge.js');
  const src = reforgeRefusal.toString();
  say('EQP-10', !/REFORGES_MAX|reforgeCount|reforges/.test(src), `reforgeRefusal reads no reforge count; REFORGES_MAX=${REFORGES_MAX}`);
}

// EQP-12: shop-only Legendary records register only in client modules, so the account worker's law flags them.
{
  const banner = { group: 'Weapons', templateIndex: 120, name: "Banner's Edge", rarity: 'legendary', legendary: 'banners-edge', isIdentified: true, bound: true,
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: 29, value: 25 }], enchantments: [{ type: 4, param: 2 }], material: 9, flags: 0 };
  const known = !!legendaryById('banners-edge');
  say('EQP-12', !known && itemFindings(banner).includes('legendary'), `worker-side law (no sentinelShop.js import): record known=${known}, findings=${JSON.stringify(itemFindings(banner))}`);
}
