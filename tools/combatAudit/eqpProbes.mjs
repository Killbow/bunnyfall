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
// R5.3 (law 18): the Reforge offers only the record's pieces and the law refuses a stamped imprint off them; an imprint
// laid before law 18 (no `imprintLaw`) keeps its piece (grandfathered, Review focus 1).
{
  const { ITEM_LAW_VERSION } = await import('../../src/items/itemLaw.js');
  const { imprintChoices, noteFind } = await import('../../src/items/lootCodex.js');
  const w = createWeapon(123, 9);
  const rare = { ...w, rarity: 'rare', isIdentified: true, imprint: 'nightwhisper', enchantments: [{ type: 2, param: 7 }],
    affixes: [{ id: 'damage', value: 25 }, { id: 'stat', param: 'strength', value: 10 }, { id: 'stat', param: 'agility', value: 10 }, { id: 'skill', param: 29, value: 20 }] };
  const rec = legendaryById('nightwhisper');
  noteFind({ rarity: 'legendary', legendary: 'nightwhisper' }, { quiet: true });
  noteFind({ rarity: 'legendary', legendary: 'warp-edge' }, { quiet: true });
  const offered = imprintChoices({ ...rare, imprint: undefined }).some((r) => r.id === 'nightwhisper');
  const stamped = { ...rare, imprintLaw: ITEM_LAW_VERSION };
  const dagger = { ...stamped, ...createWeapon(113, 9), rarity: 'rare', isIdentified: true, imprint: 'nightwhisper', imprintLaw: ITEM_LAW_VERSION, affixes: rare.affixes, enchantments: rare.enchantments };
  say('EQP-05', offered || itemFindings(stamped).length === 0, `nightwhisper templates ${rec.templates} on 123: offered=${offered}, `
    + `law ${ITEM_LAW_VERSION} imprint findings=${JSON.stringify(itemFindings(stamped))}, on a dagger (113) ${JSON.stringify(itemFindings(dagger))}, laid before law 18 ${JSON.stringify(itemFindings(rare))}`);
  const { imprintRefusal } = await import('../../src/items/lootCodex.js');
  // A one-hander (Broadsword 118) keeps the one-power rule; a two-handed melee weapon holds both (holdsTwoPowers).
  const one = { ...rare, ...createWeapon(118, 9), rarity: 'rare', isIdentified: true, imprint: 'warp-edge', affixes: rare.affixes, enchantments: rare.enchantments };
  const d = enchantDecision(one, [enchantmentSettings('VampiricEffect', 0), enchantmentSettings('PotentVs', 2)], [], { gold: 1e9 });
  const { applyEnchantments } = await import('../../src/magic/enchanting.js');
  const made = applyEnchantments({ ...createWeapon(118, 9), rarity: 'rare', isIdentified: true, enchantments: [{ type: 2, param: 7 }], affixes: rare.affixes }, [enchantmentSettings('PotentVs', 2)]);
  const made2 = applyEnchantments({ ...createWeapon(123, 9), rarity: 'rare', isIdentified: true, enchantments: [{ type: 2, param: 7 }], affixes: rare.affixes }, [enchantmentSettings('PotentVs', 2)]);
  const twoPair = { ...made2, imprint: 'warp-edge', imprintLaw: ITEM_LAW_VERSION };
  const d2 = enchantDecision({ ...twoPair, enchantments: [{ type: 2, param: 7 }] }, [enchantmentSettings('PotentVs', 2)], [], { gold: 1e9 });
  say('EQP-06b', d2.kind !== 'enchant' || imprintRefusal(made2, 'warp-edge', { items: [] }) === 'enchanted' || itemFindings(twoPair).length !== 0,
    `two-handed Rare (123): imprinted at the Item Maker ${d2.kind}; enchanted at the imprint ${imprintRefusal(made2, 'warp-edge', { items: [] })}; both together ${JSON.stringify(itemFindings(twoPair))} (expected enchant / not 'enchanted' / [])`);
  const forgedPair = { ...made, imprint: 'warp-edge' };
  const oldPair = { ...forgedPair, enchantments: forgedPair.enchantments.map(({ law, ...e }) => e) };
  say('EQP-06', d.kind === 'enchant' || imprintRefusal(made, 'warp-edge', { items: [] }) !== 'enchanted' || itemFindings(forgedPair).length === 0,
    `imprinted Rare at the Item Maker: ${d.kind}${d.text ? ` ("${d.text}")` : ''}; enchanted Rare at the Reforge's imprint: ${imprintRefusal(made, 'warp-edge', { items: [] })}; `
    + `law: row laid at ${made.enchantments.at(-1).law} beside an imprint ${JSON.stringify(itemFindings(forgedPair))}, the same pair laid before law 18 ${JSON.stringify(itemFindings(oldPair))}`);
}

// EQP-08: the per-wearer caps were never shown; an unidentified worn piece's lines work unseen.
// R5.3: the item card names each capped kind's worn-together top, and an unidentified piece says its lines work.
{
  const { rarityLines, wearerCapLine } = await import('../../src/items/lootRarity.js');
  const { THORNS_CAP } = await import('../../src/items/lootPowers.js');
  const plate = { group: 'Armor', templateIndex: 102, material: 9, rarity: 'rare', isIdentified: true, affixes: [{ id: 'thorns', value: 6 }, { id: 'armor', value: 10 }, { id: 'stat', param: 'endurance', value: 8 }] };
  const shown = rarityLines(plate);
  const hidden = rarityLines({ ...plate, isIdentified: false, enchantments: [{ type: 2, param: 1 }] });
  const capLine = wearerCapLine(plate);
  say('EQP-08', !capLine || !shown.includes(capLine) || hidden.length <= 2, `THORNS_CAP ${THORNS_CAP}: card line ${JSON.stringify(capLine)}; unidentified card ${JSON.stringify(hidden)}`);
}

// EQP-09: classic artifacts bypassed every cap: the Ring of Namira reflected 100% (200% vs undead), lethal; Mehrunes'
// Razor slew any target that failed its save. R5.3: the reflection is at most ITEMS.REFLECT_MOST of the blow and never
// the last point; the Razor slays no player, boss or elite.
{
  const art = await import('../../src/items/artifactEffects.js');
  const { ITEMS } = await import('../../src/combat/balance/items.js');
  const { MOBILE_TYPES } = await import('../../src/characters/mobileTypes.js');
  const ring = { group: 'Jewellery', templateIndex: 135, artifact: true, enchantments: [{ type: 26, param: art.ARTIFACTS.RingOfNamira }] };
  const wearer = { isPlayer: true, equip: { slots: [ring] }, items: [ring] };
  const reflect = (mobileType, hp, damage) => { const a = { mobileType, health: hp }; art.onPlayerStruckByEnemy(a, wearer, damage); return hp - a.health; };
  const undead = reflect(MOBILE_TYPES.Lich, 1000, 100), weak = reflect(MOBILE_TYPES.Lich, 30, 100), human = reflect(MOBILE_TYPES.Knight ?? 141, 1000, 100);
  const razor = art.SPECIAL_ARTIFACT_HANDLERS.get(art.ARTIFACTS.MehrunesRazor).strikes;
  const fail = () => 0.999;   // the target fails its Magic save
  const onBoss = razor({ target: { health: 5000, staffBoss: true, pacifyImmune: true, stats: { willpower: 0 } }, item: ring, rolls: fail });
  const onFoe = razor({ target: { health: 500, stats: { willpower: 0 } }, item: ring, rolls: fail });
  say('EQP-09', undead > 100 * ITEMS.REFLECT_MOST || weak >= 30 || onBoss != null,
    `Namira on a 100 blow: undead back ${undead}, human back ${human}, undead at 30 HP back ${weak} (cap ${ITEMS.REFLECT_MOST * 100}%, never the last point); `
    + `Razor on a failed save: staff boss ${JSON.stringify(onBoss)}, plain foe ${JSON.stringify(onFoe)}`);
}

// EQP-10: REFORGES_MAX was a counter clamp; the refusal never read it. R5.3: a piece reforged REFORGES_MAX times takes no more.
{
  const { reforgeRefusal } = await import('../../src/items/reforge.js');
  const { reforgeAffix, reforgeChoices } = await import('../../src/items/lootRarity.js');
  const piece = { ...createWeapon(120, 9), rarity: 'magic', isIdentified: true, reforges: REFORGES_MAX, affixes: [{ id: 'damage', value: 8 }] };
  const why = reforgeRefusal(piece, 0, { items: [], goldPieces: 1e9 });
  const choice = reforgeChoices(piece, 0)[0];
  const line = reforgeAffix({ ...piece }, 0, choice);
  say('EQP-10', why !== 'spent' || line != null, `piece at REFORGES_MAX ${REFORGES_MAX}: reforgeRefusal=${why}, reforgeAffix gives ${JSON.stringify(line)}`);
}

// EQP-12: shop-only Legendary records register only in client modules, so the account worker's law flags them.
{
  const banner = { group: 'Weapons', templateIndex: 120, name: "Banner's Edge", rarity: 'legendary', legendary: 'banners-edge', isIdentified: true, bound: true,
    affixes: [{ id: 'damage', value: 30 }, { id: 'stat', param: 'strength', value: 12 }, { id: 'skill', param: 29, value: 25 }], enchantments: [{ type: 4, param: 2 }], material: 9, flags: 0 };
  const known = !!legendaryById('banners-edge');
  say('EQP-12', !known && itemFindings(banner).includes('legendary'), `worker-side law (no sentinelShop.js import): record known=${known}, findings=${JSON.stringify(itemFindings(banner))}`);
}

// R6.2 (D14a, Review focus 1): techniques are retired, but a save may hold a technique line on any piece that could roll
// one. Every technique at both ends of every band, on its family's piece, must keep the law's findings unchanged: none
// from itemFindings, none from the account service's judgeSave (run in a clean process of this tree, as
// itemBudgetJudge.mjs does). The law is not touched by R6.2, so this prints the same on the tree before it.
{
  const { execFileSync } = await import('node:child_process');
  const { applyRarity, addTechniqueLine, AFFIX_RANGES } = await import('../../src/items/lootRarity.js');
  const { TECHNIQUES, TECHNIQUE_IDS } = await import('../../src/combat/technique/techniqueRoster.js');
  const { armorOfMaterial } = await import('../../src/combat/enemyEquipment.js');
  const BASE = { archery: 130, longBlade: 120, shortBlade: 113, axe: 127, blunt: 124, handToHand: 103 };
  let s = 11; const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pieces = [];
  for (const id of TECHNIQUE_IDS) {
    const t = BASE[TECHNIQUES[id].families[0]];
    for (const tier of ['magic', 'rare', 'legendary']) {
      for (const end of [0, 0.999999]) {
        const base = t === 103 ? { group: 'Armor', ...armorOfMaterial(103, 0x209) } : { group: 'Weapons', ...createWeapon(t, 9) };
        let it = null;
        try { it = applyRarity(base, tier, rng); } catch { it = null; }
        if (!it || it.rarity !== tier) continue;
        it.isIdentified = true;
        it.affixes = (it.affixes ?? []).filter((a) => a?.id !== 'technique');
        if (addTechniqueLine(it, () => end, { id })) pieces.push({ src: `${id} ${tier} ${AFFIX_RANGES.technique[tier][end ? 1 : 0]}`, it: JSON.parse(JSON.stringify(it)) });
      }
    }
  }
  const local = pieces.map(({ src, it }) => ({ src, findings: itemFindings(it) })).filter((x) => x.findings.length);
  const JUDGE = String.raw`
let buf = ''; for await (const c of process.stdin) buf += c; const items = JSON.parse(buf);
await import('./server-account/src/index.js');
const law = await import('./src/items/itemLaw.js'); const { judgeSave } = await import('./server-account/src/judge.js');
const j = judgeSave({ level: 30, goldPieces: 0, items: items.map((x) => x.it) }, null, { level: 30 });
console.log(JSON.stringify({ law: law.ITEM_LAW_VERSION, count: j.count, codes: [...new Set(j.findings.map((f) => f.code))].sort() }));`;
  const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const judged = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', JUDGE], { cwd: root, input: JSON.stringify(pieces), encoding: 'utf8', maxBuffer: 256 << 20 }).trim().split('\n').pop());
  const tiers = ['magic', 'rare', 'legendary'].map((tier) => `${tier} ${pieces.filter((p) => p.src.includes(` ${tier} `)).length}`).join(', ');
  console.log(`R6.2-legacy-lines ${local.length === 0 && judged.count === 0 ? 'OK' : 'FINDINGS'}  ${pieces.length} pieces with a technique line (${tiers}); `
    + `itemFindings flagged ${local.length}${local.length ? ' ' + JSON.stringify(local) : ''}; judgeSave (law ${judged.law}) findings ${judged.count} ${JSON.stringify(judged.codes)}`);
}
