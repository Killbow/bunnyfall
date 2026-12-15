import { BODY_PARTS, NUMBER_BODY_PARTS } from '../items/armorMaterials.js';
import { t } from './textManager.js';
import {
  getEquipSlot, wearLeavers, equipTableOf, armorValuesOf, updateEquippedArmorValues, armorBodyParts,
  isEquipped, isBrokenItem, isForbiddenEquip, EQUIP_SLOTS,
} from '../characters/equip.js';
import { createEquipTable } from '../characters/equipTable.js';
import { computeEntityMods, entityArmorDisplayMod } from '../characters/entityMods.js';
import { struckBodyPartTable } from '../combat/formulas.js';
import { itemDamageLine } from '../items/itemInfo.js';
import { shownWeaponRange } from './weaponDamageShown.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { armorLabelValue } from './nativeInventory.js';
import { lineComparison, lootRarityOn } from '../items/lootRarity.js';

export const PART_NAMES = Object.freeze(Object.keys(BODY_PARTS)
  .sort((a, b) => BODY_PARTS[a] - BODY_PARTS[b])
  .map((k) => k.replace(/([a-z])([A-Z])/g, (_, lo, up) => `${lo} ${up.toLowerCase()}`)));

export const dollArmour = (entity) => Array.from({ length: NUMBER_BODY_PARTS },
  (_, part) => armorLabelValue(entity?.armorValues?.[part] ?? 100, entityArmorDisplayMod(entity, part)));

export function struckCounts(table = struckBodyPartTable()) {
  const out = new Array(NUMBER_BODY_PARTS).fill(0);
  for (const part of table) out[part]++;
  return out;
}

export function overallArmour(parts, table = struckBodyPartTable()) {
  const counts = struckCounts(table);
  return parts.reduce((sum, v, part) => sum + v * counts[part], 0) / table.length;
}
export const tenth = (x) => Math.round(x * 10) / 10;

function foldedPoints(entity, slots) {
  return modsForSlots(entity, slots).armorParts;
}
export const asKnown = (item) => (itemIsIdentified(item) ? item : { ...item, affixes: [], legendary: null, imprint: null, gilded: null });
export function modsForSlots(entity, slots) {
  const eq = createEquipTable();
  slots.forEach((it, i) => { eq.slots[i] = it ?? null; });
  const standIn = Object.create(entity);
  standIn.equip = eq;
  return computeEntityMods(standIn);
}

export function wearComparison(entity, item) {
  if (!entity || !item || isEquipped(item)) return null;
  if (isBrokenItem(item) || isForbiddenEquip(entity.career, item)) return null;
  const slot = getEquipSlot(entity, item);
  if (slot === EQUIP_SLOTS.None) return null;
  const table = equipTableOf(entity);
  const leavers = wearLeavers(entity, item, slot);
  const replaces = [];
  for (const s of leavers) { const it = table[s]; if (it && !replaces.includes(it)) replaces.push(it); }
  const now = armorValuesOf(entity);
  const then = { armorValues: [...now] };
  for (const it of replaces) updateEquippedArmorValues(then, it, false);
  updateEquippedArmorValues(then, item, true);
  const slotsThen = [...table];
  for (const s of leavers) slotsThen[s] = null;
  slotsThen[slot] = asKnown(item);
  const pointsNow = foldedPoints(entity, table);
  const pointsThen = foldedPoints(entity, slotsThen);
  const before = dollArmour(entity);
  const after = before.map((v, p) => v + armorLabelValue(then.armorValues[p]) - armorLabelValue(now[p]) + pointsThen[p] - pointsNow[p]);
  const covered = new Set(armorBodyParts(item));
  const parts = [];
  for (let part = 0; part < NUMBER_BODY_PARTS; part++) {
    if (covered.has(part) || after[part] !== before[part]) parts.push({ part, before: before[part], after: after[part] });
  }
  let damage = null, hands = null;
  if (itemDamageLine(item) != null) {
    const rival = [table[slot], ...replaces].find((it) => it && itemDamageLine(it) != null);
    if (rival) damage = { against: rival, before: shownWeaponRange(entity, rival), after: shownWeaponRange(entity, item) };
    hands = [[t('cards.armour.rightHand', 'Right hand'), EQUIP_SLOTS.RightHand], [t('cards.armour.leftHand', 'Left hand'), EQUIP_SLOTS.LeftHand]].map(([label, s]) => {
      const held = table[s];
      return { label, held, before: held && itemDamageLine(held) != null ? shownWeaponRange(entity, held) : null, after: shownWeaponRange(entity, item) };
    });
  }
  const tableNow = struckBodyPartTable();
  return {
    slot, replaces, parts, damage, hands,
    worn: slotsThen,
    overall: parts.length ? { before: overallArmour(before, tableNow), after: overallArmour(after, tableNow) } : null,
  };
}

const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
function delta(d, digits = 0) {
  const r = digits ? tenth(d) : d;
  return el('span', `cmp-d ${r > 0 ? 'up' : r < 0 ? 'down' : 'same'}`, `${r > 0 ? '+' : r < 0 ? '-' : '±'}${Math.abs(r).toFixed(digits)}`);
}

export function armourBadge(entity, part) {
  const v = dollArmour(entity)[part];
  const b = el('span', `wornac${v ? '' : ' nil'}`, String(v));
  b.title = `${PART_NAMES[part]}: armor ${v}`;
  b.setAttribute('aria-label', b.title);
  return b;
}

export function armourPlaque(entity) {
  const table = struckBodyPartTable();
  const fig = tenth(overallArmour(dollArmour(entity), table)).toFixed(1);
  const n = el('div', 'wornac-total');
  n.append(el('span', 'k', t('cards.armour.armor', 'Armor')), el('span', 'v', fig));
  const counts = struckCounts(table);
  const weights = PART_NAMES.map((name, p) => `${name.toLowerCase()} ${counts[p]}`).join(', ');
  n.title = `Armor ${fig}: the average armor a blow meets, with each part weighted by how often it is hit (${weights} in ${table.length})`;
  n.setAttribute('aria-label', `Armor ${fig}`);
  return n;
}

export const LINES_HEAD = 'Compared with what it replaces';
export function lineCompareBlock(entity, item, wear = undefined) {
  if (!lootRarityOn()) return null;
  const cmp = wear === undefined ? wearComparison(entity, item) : wear;
  if (!cmp || !cmp.replaces.length) return null;
  const lines = lineComparison(entity, item, cmp.replaces);
  if (!lines || (!lines.rows.length && !lines.lost.length)) return null;
  const box = el('div', 'cmp cmp-lines');
  box.append(el('p', 'cmp-head', LINES_HEAD));
  const ul = el('ul', 'cmp-linelist');
  for (const r of lines.rows) {
    const li = el('li', 'cmp-line');
    li.append(el('span', 'cmp-v', r.text));
    li.append(r.delta == null ? el('span', 'cmp-d new', t('cards.armour.new', 'new')) : el('span', `cmp-d ${r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : 'same'}`, r.delta > 0 ? `▲${r.delta}` : r.delta < 0 ? `▼${-r.delta}` : '='));
    if (r.resist) li.append(el('span', 'cmp-note', `${r.resist.now}% → ${r.resist.then}% counts`));
    ul.append(li);
  }
  for (const t of lines.lost) {
    const li = el('li', 'cmp-line lost');
    li.append(el('span', 'cmp-v', t), el('span', 'cmp-d down', 'lost'));
    ul.append(li);
  }
  box.append(ul);
  return box;
}

export function compareBlock(entity, item, nameOf = (it) => String(it?.name ?? 'piece'), wear = undefined) {
  const cmp = wear === undefined ? wearComparison(entity, item) : wear;
  if (!cmp) return null;
  if (!cmp.parts.length && !cmp.damage && item.group !== 'Armor' && itemDamageLine(item) == null) return null;
  const box = el('div', 'cmp');
  box.append(el('p', 'cmp-head', cmp.replaces.length ? `Replaces ${cmp.replaces.map(nameOf).join(', ')}` : t('cards.armour.replacesNothing', 'Replaces nothing')));
  const dl = el('dl', 'stats cmp-rows');
  const row = (key, text, ...deltas) => {
    const dd = el('dd');
    dd.append(el('span', 'cmp-v', text));
    deltas.forEach((d, i) => { if (i) dd.append(el('span', 'cmp-sep', '/')); dd.append(d); });
    const g = el('div', 'pair');
    g.append(el('dt', null, key), dd);
    dl.append(g);
  };
  // a damage range wraps whole, never as "1 -" over "6": a break after a hyphen before a no-break space is still allowed
  const span = (lo, hi) => `${lo}\u00a0-\u2060\u00a0${hi}`;
  if (cmp.hands) {
    for (const h of cmp.hands) {
      const [a0, a1] = h.after;
      if (h.before) { const [b0, b1] = h.before; row(`vs ${h.label}`, `${span(b0, b1)} → ${span(a0, a1)}`, delta(a0 - b0), delta(a1 - b1)); }
      else row(`vs ${h.label}`, `${h.held ? nameOf(h.held) : 'empty'} → ${span(a0, a1)}`);
    }
  } else if (cmp.damage) {
    const [b0, b1] = cmp.damage.before, [a0, a1] = cmp.damage.after;
    row('Damage', `${span(b0, b1)} → ${span(a0, a1)}`, delta(a0 - b0), delta(a1 - b1));
  }
  if (cmp.overall) {
    const b = tenth(cmp.overall.before), a = tenth(cmp.overall.after);
    row('Overall', `${b.toFixed(1)} → ${a.toFixed(1)}`, delta(a - b, 1));
  }
  for (const { part, before, after } of cmp.parts) row(PART_NAMES[part], `${before} → ${after}`, delta(after - before));
  box.append(dl);
  return box;
}
