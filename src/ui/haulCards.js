// @ts-check
import { t } from './textManager.js';
import { xpForRank, rankOfXp, professionName, PROF_RANK_MAX } from '../net/professionLaw.js';
import { material } from '../net/nodeLaw.js';
import { materialCountLabel, mintMaterialItem } from '../professions/profItems.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { lootRarityOn } from '../items/lootRarity.js';

export const haulCappedText = () => t('haul.capped', 'Daily Imperial Argents cap reached');
export const HAUL_HOLD_MS = 3200;
export const LODE_HOLD_MS = 5000;

export const TIER_RARITY = Object.freeze([null, null, null, 'magic', 'rare', 'legendary', 'artifact']);
export const tierRarity = (tier, on = lootRarityOn()) => (on && Number.isSafeInteger(tier) ? TIER_RARITY[tier] ?? null : null);

export function rankProgress(xp) {
  const x = Math.max(0, Number(xp) || 0);
  const r = rankOfXp(x);
  if (r >= PROF_RANK_MAX) return 1;
  const lo = xpForRank(r), hi = xpForRank(r + 1);
  return hi > lo ? Math.max(0, Math.min(1, (x - lo) / (hi - lo))) : 1;
}

export function materialImage(key) {
  try {
    const item = mintMaterialItem(key);
    return item ? inventoryItemImage(item) ?? null : null;
  } catch { return null; }
}

const heldOf = (store) => (store && typeof store === 'object' ? Number(store.own ?? 0) + Number(store.bought ?? 0) + Number(store.gold ?? 0) : null);

export function storesHaul(key, qty, { held = null, name = null, sub = null, where = 'Stores' } = {}) {
  const n = Math.trunc(Number(qty) || 0);
  if (typeof key !== 'string' || n <= 0) return null;
  const m = material(key);
  return {
    key: `stores\u0002${key}${name ? `\u0002${name}` : ''}`, haul: 'stores', material: key, count: n, name, sub,
    rarity: tierRarity(m?.tier ?? null), image: materialImage(key), held: Number.isSafeInteger(held) ? held : null,
    where: where === 'Carried' ? t('haul.where.carried', 'Carried') : t('haul.where.stores', 'Stores'),
    hold: HAUL_HOLD_MS, adds: ['count'], latest: ['held'],
  };
}

/**
 * @param {any} d
 * @param {{ name?: string|null, note?: string|null }} [o]
 */
export function harvestHauls(d, { name = null, note = null } = {}) {
  if (!d || typeof d !== 'object' || typeof d.material !== 'string') return [];
  const carried = d.carry === true;
  const where = carried ? t('haul.where.carried', 'Carried') : t('haul.where.stores', 'Stores');
  const lost = (k) => (carried && Array.isArray(d.put?.lost) ? d.put.lost.reduce((n, x) => n + (x?.key === k ? Number(x.n) || 0 : 0), 0) : 0);
  const came = (k, n) => Math.max(0, (Number(n) || 0) - lost(k));
  const mainCame = came(d.material, d.qty);
  const main = storesHaul(d.material, mainCame > 0 ? mainCame : d.qty, { held: heldOf(carried ? d.carried : d.store), name, sub: name ? `as ${materialCountLabel(d.material, Number(d.qty) || 1)}` : null, where });
  if (!main) return [];
  if (mainCame < 1) { main.count = 0; main.sub = t('haul.leftNoRoom', 'left where gathered - no room'); }
  const profession = d.track?.profession ?? null;
  const xp = Math.trunc(Number(d.xp) || 0);
  if (profession && xp > 0) {
    Object.assign(main, { profession, xp, rank: Number(d.track?.rank) || 0, progress: rankProgress(d.track?.xp) });
    main.adds = [...main.adds, 'xp'];
    main.latest = [...main.latest, 'rank', 'progress'];
  }
  const head = typeof note === 'string' ? note.replace(/^\s*\(|\)\s*$/g, '').trim() : '';
  main.head = head;
  main.latest = [...main.latest, 'head'];
  if (d.motherlode) {
    main.key = `lode\u0002${d.node ?? d.material}`;
    main.lode = true;
    main.head = head ? t('haul.motherlodeHead', 'Motherlode - {head}', { head }) : t('haul.motherlode', 'Motherlode');
    main.silver = Number.isSafeInteger(d.marks?.struck) && d.marks.struck > 0 ? d.marks.struck : 0;
    main.balance = Number.isSafeInteger(d.marks?.balance) ? d.marks.balance : null;
    main.miners = Number.isSafeInteger(d.lode?.struck) ? `${d.lode.struck} / ${d.lode.strikers ?? 20} miners` : null;
    main.hold = LODE_HOLD_MS;
  }
  const out = /** @type {any[]} */ ([main]);
  if (!d.motherlode) { const f = findHaul(d.marks, 'gather'); if (f) out.push(f); }
  if (d.gem) { const g = storesHaul(d.gem, came(d.gem, 1), { held: heldOf(carried ? d.gemCarried : d.gemStore), sub: material(d.gem)?.family === 'gems' ? t('haul.gemSub', 'a gem') : null, where }); if (g) out.push(g); }
  if (d.extra) { const x = storesHaul(d.extra, came(d.extra, Number(d.extraQty) || 1), { held: heldOf(carried ? d.extraCarried : d.extraStore), where }); if (x) out.push(x); }
  return out;
}

export function silverHaul(marks, { source = '', combat = false, cappedText = null, day = null } = {}) {
  if (!marks || typeof marks !== 'object') return null;
  const n = Math.trunc(Number(marks.struck) || 0);
  if (n <= 0) {
    return marks.why === 'cap' && cappedText ? { key: 'silver\u0002capped', haul: 'note', text: cappedText, count: 1, hold: HAUL_HOLD_MS } : null;
  }
  const c = combat && Number.isSafeInteger(marks.combat?.earned) && marks.combat.max > 0 ? { earned: marks.combat.earned, max: marks.combat.max, text: COMBAT_BAR_TEXT }
    : day && Number.isSafeInteger(day.earned) && day.max > 0 ? day : null;
  return {
    key: `silver\u0002${source}`, haul: 'silver', count: n, source, balance: Number.isSafeInteger(marks.balance) ? marks.balance : null,
    ...(c ? { earned: c.earned, max: c.max, bar: c.text } : {}),
    hold: HAUL_HOLD_MS, adds: ['count'], latest: ['balance', 'earned', 'max'],
  };
}

export const COMBAT_BAR_TEXT = 'Combat today';
export const FIND_SOURCE = Object.freeze({ corpse: 'Found on the body', pile: 'Found in the treasure', search: 'Found in the search', gather: 'Found while gathering' });
export const FIND_BAR_TEXT = Object.freeze({ find: 'Finds today', gather: 'Gathering finds today' });
/**
 * @param {any} found
 * @param {'corpse'|'pile'|'search'|'gather'} kind
 */
export function findHaul(found, kind) {
  if (!found || typeof found !== 'object' || !(Number(found.struck) > 0)) return null;
  const faucet = kind === 'gather' ? 'gather' : 'find';
  const t = found.today;
  return silverHaul(found, {
    source: FIND_SOURCE[kind] ?? FIND_SOURCE.pile,
    day: Number.isSafeInteger(t?.found) && t.max > 0 ? { earned: t.found, max: t.max, text: FIND_BAR_TEXT[faucet] } : null,
  });
}

export const CLAIM_SOURCE = Object.freeze({ gate: 'Breach closed', raid: 'Town defended', serpent: 'Serpent slain', eg: 'Redoubt taken', get star() { return t('starfall.haul.source', 'Star held'); } });
/**
 * @param {any} data
 * @param {'raid'|'gate'|'serpent'|'eg'|'star'} kind
 */
export function claimHauls(data, kind = 'gate') {
  if (!data || typeof data !== 'object') return [];
  const out = [];
  const strike = silverHaul(data.marks, { source: CLAIM_SOURCE[kind] ?? CLAIM_SOURCE.gate, combat: true, cappedText: haulCappedText() });
  if (strike) out.push(strike);
  const deed = data.deed;
  if (deed && Number.isSafeInteger(deed.struck) && deed.struck > 0) {
    out.push({ key: `deed\u0002${deed.guild?.name ?? ''}`, haul: 'silver', tone: 'treasury', count: deed.struck, source: `Guild deed: to ${deed.guild?.name ?? t('haul.yourGuild', 'your guild')}`, hold: HAUL_HOLD_MS, adds: ['count'] });
  }
  for (const c of Array.isArray(data.contracts) ? data.contracts : []) {
    if (!c || !Number.isSafeInteger(c.pay) || c.pay <= 0) continue;
    const tag = c.guild?.tag ? `[${c.guild.tag}]` : (c.guild?.name ?? t('haul.aGuild', 'a guild'));
    out.push({ key: `contract\u0002${c.contract ?? tag}`, haul: 'silver', count: c.pay, source: `Contract${c.tax > 0 ? ` (${num(c.tax)} tax)` : ''} - ${tag}`, hold: HAUL_HOLD_MS, adds: ['count'] });
  }
  return out;
}

const num = (n) => Number(n).toLocaleString('en-US');
export const HAUL_ICON_BOX = 32;
export const LODE_ICON_BOX = 38;
export function haulWords(l) {
  if (l.haul === 'note') return { note: String(l.text ?? '') };
  if (l.haul === 'silver') {
    const row = Number.isSafeInteger(l.earned) && l.max > 0 ? { text: l.bar ?? COMBAT_BAR_TEXT, fill: Math.max(0, Math.min(1, l.earned / l.max)), end: `${num(l.earned)} / ${num(l.max)}` } : null;
    return { head: '', plus: `+${num(l.count)}`, name: 'Argents', sub: l.source || '', tag: '', end: Number.isSafeInteger(l.balance) ? num(l.balance) : '', row, lode: null };
  }
  const name = l.name ?? materialCountLabel(l.material, l.count);
  const row = l.xp > 0 ? { text: `+${num(l.xp)} ${professionName(l.profession)} XP`, fill: Math.max(0, Math.min(1, Number(l.progress) || 0)), end: l.rank ? `${l.rank}` : '' } : null;
  return {
    head: l.head ?? '', plus: `+${num(l.count)}`, name, sub: l.sub ?? '', tag: Number.isSafeInteger(l.held) ? `${l.where ?? t('haul.where.stores', 'Stores')} ${num(l.held)}` : (l.where ?? t('haul.where.stores', 'Stores')), end: '', row,
    lode: l.lode ? { silver: l.silver > 0 ? `+${num(l.silver)} Imperial Argents` : '', held: l.silver > 0 && Number.isSafeInteger(l.balance) ? `you hold ${num(l.balance)}` : '', miners: l.miners ?? '' } : null,
  };
}
