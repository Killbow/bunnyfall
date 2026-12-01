// @ts-check
// sigilSetPowers.js imports this module, so no host loads it directly.
import { registerPlayerStrikeListener } from './formulas.js';
import { registerPlayerSwingListener } from './playerWeapon.js';
import { getItemHands, ITEM_HANDS } from '../characters/equipTable.js';
import { weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { liveStat } from '../characters/statMods.js';
import { equipTableOf, slotForBodyPart, EQUIP_SLOTS } from '../characters/equip.js';
import { effectiveUnitWeightInKg } from '../items/inventory.js';
import { cleaveNear } from '../items/sigilSetPowers.js';
import { playerDoor } from '../player/playerDoor.js';
import {
  PCAAO_BODY_PARTS, pcaaoModules, pcaaoNaturalDamageResistance, pcaaoArmorMaterialIdentifier,
  pcaaoPercentageReductionCalculationWithWeapon, pcaaoPercentageReductionCalculationForMonsters,
} from './pcaao.js';
import { armorPierceShare } from './armorPierce.js';
import { secondaryPacket, addTerm, resolveDamage } from './core/damagePacket.js';
import { registerModifier } from './core/modifiers.js';
// This import registers the whole melee rework; formulas.js cannot import it while entityMods.js is mid-load.
import { MELEE_REWORK, cleaveOf } from './meleeRework.js';

export function cleaves(weapon) {
  if (!MELEE_REWORK.on || !weapon || !Number.isInteger(weapon.templateIndex)) return false;
  if (weaponSkillUsed(weapon.templateIndex) === SKILLS.Archery) return false;
  try { return getItemHands(weapon) === ITEM_HANDS.Both; } catch { return false; }
}

// The share of a blow a body's armour lets through, averaged over the PCAAO body-part roll; the stock core (armour as
// a to-hit term) lets the whole blow through.
const KEEP_PROBE = 1000;
export function armourKeep(attacker, target, weapon, modules = pcaaoModules()) {
  if (!modules.armorHitFormulaRedone || !target) return 1;
  const nat = pcaaoNaturalDamageResistance(target);
  const blunt = weaponSkillUsed(weapon?.templateIndex) === SKILLS.BluntWeapon;
  const weight = blunt ? Math.ceil(effectiveUnitWeightInKg(weapon)) : 1;
  const strength = liveStat(attacker, 'strength');
  const monster = !target.isPlayer && target.isClass === false;
  const pierce = armorPierceShare(attacker, target, weapon);
  const slots = equipTableOf(target);
  let sum = 0;
  for (const part of PCAAO_BODY_PARTS) {
    const slot = slotForBodyPart(part);
    const armor = slot !== EQUIP_SLOTS.None ? (slots?.[slot] ?? null) : null;
    let kept = armor
      ? pcaaoPercentageReductionCalculationWithWeapon(armor, pcaaoArmorMaterialIdentifier(armor), strength, KEEP_PROBE, blunt, weight, false, nat, modules)
      : monster ? pcaaoPercentageReductionCalculationForMonsters(attacker, target, KEEP_PROBE, blunt, nat)
        : KEEP_PROBE * (1 - nat);
    if (kept < KEEP_PROBE && pierce > 0) kept += (KEEP_PROBE - kept) * pierce;
    sum += Math.max(0, kept);
  }
  return sum / (PCAAO_BODY_PARTS.length * KEEP_PROBE);
}

// A primary's keep below this is read as this, so a cleave off a nearly immune body stays bounded.
const KEEP_FLOOR = 0.05;
// formulas.js hands the strike listeners the blow's opening pool (openingPool.js) when it carries one; without it a
// flagged backstab is the pool's x3 lead.
const BACKSTAB_MULT = 3;
// A critical pooled into the opening (openingPool.js criticalOpening, R3.2) stays in the share: a plain blow keeps its
// critical, so the cleave divides out only what the opening added, `factor / crit`.
const openingOf = (info) => {
  const f = info?.opening?.factor;
  if (!(Number.isFinite(f) && f >= 1)) return info?.backstab ? BACKSTAB_MULT : 1;
  const crit = info.opening.crit;
  return Number.isFinite(crit) && crit > 1 ? f / crit : f;
};

// One cleave per swing (audit MEL-02, fix plan S3b.2). resolveHit strikes every foe in reach synchronously and then
// calls the swing listeners, so a swing is the run of strikes before that call (or before the next microtask, for a
// strike that did not come from resolveHit). The cleave starts at the swing's first cleaving primary, skips every body
// the swing struck, and gives each other body its share of the blow through that body's own armour.
let _swing = null;
const CLEAVE = Object.freeze({
  bare: registerModifier('meleeCleave.primary-armour-off', 'armour', 'closeSwing: the primary blow before its target armour'),
  share: registerModifier('meleeCleave.share', 'secondary', 'closeSwing: the cleave share of the weapon (meleeRework cleaveOf)'),
  armour: registerModifier('meleeCleave.body-armour', 'armour', 'closeSwing: each cleaved body own armour'),
});
function openSwing() {
  const s = { struck: new Set(), first: null };
  _swing = s;
  Promise.resolve().then(() => { if (_swing === s) closeSwing(); });
  return s;
}
export function closeSwing() {
  const s = _swing;
  _swing = null;
  const p = s?.first;
  if (!p || !playerDoor()) return;
  const c = cleaveOf(p.weapon);
  const modules = pcaaoModules();
  // R2.4 (13 WP-20): the cleave is a secondary packet of the first primary's blow - its armour taken off, its share -
  // and each body's packet puts that body's own armour back on (cleaveNear rounds at the landing, as before)
  const parent = secondaryPacket(p.damage, 'cleave');
  addTerm(parent, { id: CLEAVE.bare, op: 'div', k: Math.max(KEEP_FLOOR, armourKeep(p.attacker, p.target, p.weapon, modules)) });
  addTerm(parent, { id: CLEAVE.share, op: 'ratio', k: c.share, den: 100 });
  const share = resolveDamage(parent);
  cleaveNear(p.target, (p.damage * c.share) / 100, p.weapon, {
    count: c.count, metres: c.metres, skip: s.struck,
    amountFor: (entity) => resolveDamage(addTerm(secondaryPacket(share, 'cleave'), { id: CLEAVE.armour, op: 'mul', k: armourKeep(p.attacker, entity, p.weapon, modules) })),
  });
}

// The two modules import each other through sigilSetPowers.js, so the swing hook is retried at the first strike if
// playerWeapon.js was still loading when this module ran.
let _swingHooked = false;
function hookSwing() {
  if (_swingHooked) return;
  try { registerPlayerSwingListener('melee-cleave', () => closeSwing()); _swingHooked = true; } catch { }
}
hookSwing();

registerPlayerStrikeListener('melee-cleave', (attacker, target, damage, weapon, info) => {
  if (!(damage > 0) || !target) return;
  hookSwing();
  const s = _swing ?? openSwing();
  s.struck.add(target);
  if (s.first || !cleaves(weapon) || target.warded || target.isPlayer) return;
  // The opening (backstab, sneak attack, unaware lines) belongs to the body caught off guard, not to the bodies beside it.
  s.first = { attacker, target, weapon, damage: damage / openingOf(info) };
});
