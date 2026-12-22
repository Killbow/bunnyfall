// @ts-check
import {
  recipeById, dishOf, dishMinutes, DISHES, DISH_TEMPLATES, DISH_ICON, HAND_CHEF, HAND_PROVISIONER, PROVENANCE_RE, makerMark, dishSpell,
} from '../net/recipeLaw.js';
import { setItemFields, mintCondition, registerItemUseHandler } from '../items/itemTemplates.js';
import { eatFood } from '../systems/survival/items.js';
import { isProvDish, provDishDef, provDishResists } from './provItems.js';
import { survivalOf } from '../systems/survival/needs.js';
import { DRINK_RELIEF } from '../systems/survival/food.js';
import { foodName } from '../systems/survival/food.js';
import { survivalOn, survivalRules } from '../systems/survival/switch.js';
import { SURVIVAL_RULES } from '../systems/survival/difficulty.js';
import { inflictDisease } from '../afflictions/diseases.js';
import { assignModBundle, rollDuration, settingsKeyOf } from '../magic/effects.js';
import { PROF_ITEM_GROUP } from './profTemplates.js';

export const DISH_STAMINA_KIND = 'dishStamina';
export const DISH_STAMINA_DIVISOR = 1.2;

/**
 * @param {{ recipe: string, maker?: string|null, hand?: number|null }} made
 * @param {string} provenance
 */
export function mintDish({ recipe, maker = null, hand = null }, provenance) {
  const r = recipeById(recipe);
  if (!r || r.kind !== 'dish' || typeof provenance !== 'string' || !PROVENANCE_RE.test(provenance)) return null;
  /** @type {any} */
  const item = mintCondition(setItemFields({ group: PROF_ITEM_GROUP, templateIndex: r.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  item.name = dishOf(r.id)?.name ?? item.name;
  item.recipe = r.id;
  item.provenance = provenance;
  const mark = makerMark(maker);
  if (mark) item.maker = mark;
  if (hand === HAND_PROVISIONER) item.noRot = true;
  if (hand === HAND_CHEF && dishOf(r.id)?.effect.party === true) item.chef = true;
  return item;
}
export const isDish = (item) => !!item && DISH_TEMPLATES.includes(item.templateIndex) && recipeById(item.recipe)?.kind === 'dish';
export const handOfDish = (item) => (item?.chef === true ? HAND_CHEF : item?.noRot === true ? HAND_PROVISIONER : null);

/**
 * @param {any} entity
 * @param {any} d
 * @param {number|null} [hand]
 */
export function feedEffect(entity, d, hand = null, rolls = Math.random) {
  if (!entity || !d) return [];
  const rounds = dishMinutes(d, hand);
  if (!renewDish(entity, d.name, rounds)) return [];
  const stats = Object.entries(d.effect.stats ?? {});
  if (!stats.length) {
    const e = assignModBundle(entity, { name: d.name, kind: DISH_STAMINA_KIND, rounds, sinks: {}, rolls });
    e.bundleIcon = DISH_ICON;
    return [e];
  }
  const out = [];
  for (const [stat, magnitude] of stats) {
    if (!out.length) {
      const e = assignModBundle(entity, { name: d.name, kind: 'fortifyAttribute', rounds, sinks: {}, rolls });
      Object.assign(e, { stat, magnitude, bundleIcon: DISH_ICON });
      out.push(e);
      continue;
    }
    const first = out[0];
    // Later entries share the first entry's bundle tags and start one round in, as effects.js pushActive does.
    const e = { kind: 'fortifyAttribute', stat, magnitude, roundsRemaining: rounds - 1, bundleId: first.bundleId, bundleName: first.bundleName,
      bundleType: first.bundleType, bundleIcon: DISH_ICON, bundleSelfCast: true };
    (entity.activeEffects ??= []).push(e);
    out.push(e);
  }
  return out;
}
export const dishStaminaFactor = (entity) => ((entity?.activeEffects ?? []).some((a) => a.kind === DISH_STAMINA_KIND && !a.ended && a.roundsRemaining > 0) ? 1 / DISH_STAMINA_DIVISOR : 1);

export const isPartyDishSpell = (name) => typeof name === 'string' && DISHES.some((d) => d.effect.party === true && d.name === name);

// If a live bundle has as many rounds left, the new dish is skipped;
// otherwise its bundles are replaced, never stacked.
export function renewDish(entity, name, rounds) {
  const mine = (entity?.activeEffects ?? []).filter((a) => a.bundleId != null && !a.ended && a.bundleName === name && dishEntry(a, name));
  if (mine.some((a) => a.roundsRemaining >= rounds)) return false;
  const ids = new Set(mine.map((a) => a.bundleId));
  if (ids.size) entity.activeEffects = entity.activeEffects.filter((a) => !ids.has(a.bundleId));
  return true;
}
const recordKey = (spell) => (spell?.effects ?? []).map((e) => `${e?.type}/${e?.subType}/${settingsKeyOf(e ?? {})}`).join('|');
const FEAST_FORMS = new Map(DISHES.filter((d) => d.effect.party === true).map((d) => {
  const recs = [null, HAND_CHEF].map((h) => dishSpell(d, h)).filter(Boolean);
  const stats = Object.keys(d.effect.stats ?? {});
  return [d.name, { records: new Set(recs.map(recordKey)), entries: new Set(recs.flatMap((sp) => sp.effects.map((e, i) => `${stats[i]}/${settingsKeyOf(e)}`))) }];
}));
// A feast is identified by its effect record, never by name, since a look-alike spell once displaced a real feast.
export const isFeastRecord = (spell) => FEAST_FORMS.get(spell?.name)?.records.has(recordKey(spell)) === true;
function dishEntry(a, name) {
  if (a.kind !== 'fortifyAttribute' && a.kind !== DISH_STAMINA_KIND) return false;
  if (a.settingsKey == null) return a.bundleAlly !== true;
  return a.bundleAlly === true && FEAST_FORMS.get(name)?.entries.has(`${a.stat}/${a.settingsKey}`) === true;
}
// Only feasts from party mates land. A stranger's feast is dropped.
// A mate's feast renews mine unless mine has as many rounds left.
export function takeFeastGift(entity, spell, level, mate) {
  if (!isPartyDishSpell(spell?.name)) return true;
  if (!mate) return false;
  if (!isFeastRecord(spell)) return false;
  return renewDish(entity, spell.name, Math.max(0, ...(spell.effects ?? []).map((e) => rollDuration(e, level))));
}

export const dishStandsLine = (d) => (d?.effect?.party === true ? 'The feast you already enjoy lasts longer.' : `The ${d?.name ?? 'dish'} you already enjoy lasts longer.`);

let _share = /** @type {((spell: any, name: string) => string[])|null} */ (null);
export function setFeastShare(fn) { _share = typeof fn === 'function' ? fn : null; }
/**
 * @param {Iterable<{ id: string }>|null|undefined} peers
 * @param {{ isMate: (id: string) => boolean, send: (id: string) => any, nameOf: (id: string) => string|null|undefined }} host
 */
export function shareFeastWith(peers, { isMate, send, nameOf }) {
  const out = [];
  for (const peer of peers ?? []) {
    if (!isMate(peer.id)) continue;
    if (send(peer.id)) out.push(nameOf(peer.id) ?? 'a party member');
  }
  return out;
}
export function feastSharedLine(names) {
  const list = [...new Set((names ?? []).filter(Boolean))];
  if (!list.length) return null;
  return `The feast is shared with ${list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`}.`;
}

/**
 * @param {any} item
 * @param {any[]} collection
 * @param {{ entity?: any, nowMinute?: number, rolls?: () => number, drinkPotion?: any }} [opts]
 */
export function dishUse(item, collection, { entity = null, nowMinute = 0, rolls = Math.random, drinkPotion = null } = {}) {
  const prov = isProvDish(item);
  if (!prov && !isDish(item)) return null;
  const d = prov ? provDishDef(item) : dishOf(item.recipe);
  if (!d) return null;
  let out;
  if (survivalOn()) {
    out = eatFood(item, collection, { entity, now: nowMinute, rolls, currentDay: Math.trunc(nowMinute / 1440), inflict: inflictDisease, rules: survivalRules() ?? SURVIVAL_RULES.casual });
    if (!out || out.kind !== 'ate') return out ?? { kind: 'none' };
  } else {
    const i = Array.isArray(collection) ? collection.indexOf(item) : -1;
    if (i >= 0) collection.splice(i, 1);
    out = { kind: 'ate', text: `You eat the ${foodName(item)}.` };
  }
  const hand = prov ? null : handOfDish(item);
  const laid = prov && !d.effect.stats && !d.effect.stamina ? [] : feedEffect(entity, d, hand, rolls);
  if (prov) {
    if (d.effect.stats && d.effect.stamina) feedEffect(entity, { ...d, name: `${d.name} (rest)`, effect: { stamina: d.effect.stamina, minutes: d.effect.minutes } }, null, rolls);
    for (const p of provDishResists(item)) drinkPotion?.(p.key, item.prov.r);
    if (item.prov.t.includes('refreshing') && entity) {
      const s = survivalOf(entity, nowMinute);
      if (s && Number.isFinite(s.thirst)) s.thirst = Math.max(0, s.thirst - DRINK_RELIEF * (item.prov.drink ? 3 : 2));
    }
  }
  // A dish with a resistance of its own (recipeLaw.js DISHES, the Watch Fire Stew) drinks that potion's plain effect.
  const resist = prov ? null : /** @type {any} */ (d.effect).resist;
  if (resist) drinkPotion?.(resist, 0);
  const lines = [out.text];
  if (entity && !laid.length && !prov) lines.push(dishStandsLine(d));
  if (d.effect.party === true) {
    const sp = dishSpell(d, hand);
    const line = feastSharedLine(sp && _share ? _share(sp, d.name) : []);
    if (line) lines.push(line);
  }
  return { ...out, text: lines.join(' '), dish: prov ? 'prov' : d.id };
}

export function installCooking() {
  for (const t of DISH_TEMPLATES) registerItemUseHandler(t, dishUse);
}
