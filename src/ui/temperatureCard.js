import { survivalOn } from '../systems/survival/switch.js';
import { feltNow } from '../systems/survival/env.js';
import { temperatureBreakdown, signedDegrees } from '../systems/survival/temperature.js';
import { temperatureReadout, HUD_BOON_WORDS, boonEffect, restedLeft, levelSaid } from '../systems/survival/status.js';
import { survivalRules } from '../systems/survival/switch.js';
import { equipTableOf, isEquipped } from '../characters/equip.js';
import { modsForSlots } from './armourCard.js';
import { t } from './textManager.js';

const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export const COMFORT = Object.freeze({ low: -10, high: 10 });
export const discomfort = (felt) => Math.max(0, COMFORT.low - felt, felt - COMFORT.high);
const BAND_TEXT = `comfortable from ${signedDegrees(COMFORT.low)} to ${signedDegrees(COMFORT.high)}`;

export function packTemperature(entity) {
  if (!survivalOn() || !entity) return null;
  const t = feltNow(entity);
  if (t) {
    const r = temperatureReadout(entity, t.felt, { rules: survivalRules(), env: t.env });
    return r ? { ...r, rows: temperatureBreakdown(t.env, t), live: true } : null;
  }
  const r = temperatureReadout(entity, undefined, { rules: survivalRules() });
  return r ? { ...r, rows: [], live: false } : null;
}

export const breakdownLines = (rows) => rows.map((r) => `${r.label} ${signedDegrees(r.value)}${r.note ? ` (${r.note})` : ''}`);

export function temperaturePlaque(entity) {
  const r = packTemperature(entity);
  if (!r) return null;
  const n = el('div', 'worntemp-total');
  n.dataset.side = r.side;
  n.dataset.level = r.level;
  n.append(el('span', 'k', t('temp.card.felt', 'Felt')), el('span', 'v', r.text));
  const sum = breakdownLines(r.rows);
  n.title = `Felt temperature ${r.text}: ${levelSaid(r.label.toLowerCase(), r.level)} (${BAND_TEXT})${sum.length ? `\n${sum.join('\n')}` : ''}`;
  n.setAttribute('aria-label', `Felt temperature ${r.text}, ${levelSaid(r.label, r.level)}`);
  return n;
}

export function temperatureWear(entity, item, wear = null) {
  if (!survivalOn() || !entity || !item) return null;
  const before = feltNow(entity);
  if (!before) return null;
  let slots, label;
  if (isEquipped(item)) {
    slots = [...equipTableOf(entity)].map((it) => (it === item ? null : it));
    label = 'Without it';
  } else {
    if (!wear?.worn) return null;
    slots = wear.worn;
    label = 'Wearing it';
  }
  const after = feltNow(entity, { worn: slots, mods: modsForSlots(entity, slots) });
  if (!after || Math.round(after.felt) === Math.round(before.felt)) return null;
  return { label, before, after };
}

export function temperatureCompareBlock(entity, item, wear = null) {
  const w = temperatureWear(entity, item, wear);
  if (!w) return null;
  const a = temperatureReadout(entity, w.before.felt), b = temperatureReadout(entity, w.after.felt);
  const box = el('div', 'cmp tcmp');
  box.append(el('p', 'cmp-head', t('temp.card.head', 'Temperature')));
  const dl = el('dl', 'stats cmp-rows');
  const g = el('div', 'pair');
  const dd = el('dd');
  dd.append(el('span', 'cmp-v', `${a.text} ${a.label} → ${b.text} ${b.label}`));
  const change = Math.round(w.after.felt) - Math.round(w.before.felt);
  const better = discomfort(w.after.felt) < discomfort(w.before.felt), worse = discomfort(w.after.felt) > discomfort(w.before.felt);
  dd.append(el('span', `cmp-d ${better ? 'up' : worse ? 'down' : 'same'}`, signedDegrees(change)));
  g.append(el('dt', null, w.label), dd);
  dl.append(g);
  box.append(dl);
  box.title = `The temperature you feel here, now and ${w.label === 'Without it' ? t('temp.card.withItOff', 'with it off') : t('temp.card.wearingIt', 'wearing it')} (${BAND_TEXT}).`;
  return box;
}

export function temperatureStatRows(entity) {
  const r = packTemperature(entity);
  if (!r || !r.rows.length) return [];
  return [
    ...r.rows.map((x) => [x.label, `${signedDegrees(x.value)}${x.note ? ` (${x.note})` : ''}`, null]),
    [`= Felt (${r.label.toLowerCase()})`, r.text, `The lines above added together (${BAND_TEXT}).`],
  ];
}

export function boonStatRows(entity) {
  if (!survivalOn() || !survivalRules()?.boons) return [];
  const s = entity?.survival;
  const ids = Array.isArray(s?.boons) ? s.boons : [];
  return ids.filter((id) => HUD_BOON_WORDS[id]).map((id) => [HUD_BOON_WORDS[id][0], `${boonEffect(id)}${id === 'rested' && restedLeft(s) ? ` (${restedLeft(s)} left)` : ''}`]);
}

