// @ts-check
// The World Map's events list: which filter chip each kind of pin answers to, the list's three sections (your quests,
// near you, across the Bay), the chips' counts, and the grouping of pins that crowd one spot on screen. Pure, so the
// window only draws what these return.
import { t } from '../textManager.js';

export const EVENT_FILTERS = Object.freeze(['all', 'quest', 'trouble', 'trade', 'people']);
/** Map pixels (0.5 km each) within which an event counts as near you. */
export const NEAR_PX = 80;
/** Screen pixels within which separate pins join into one numbered pin. */
export const CLUSTER_PX = 30;

const GROUP = Object.freeze({
  quest: 'quest',
  party: 'people', trav: 'people', wagon: 'people',
  rumour: 'trade', trade: 'trade', shop: 'trade', lode: 'trade', company: 'trade',
  raid: 'trouble', engine: 'trouble', gate: 'trouble', elite: 'trouble', danger: 'trouble', bounty: 'trouble',
  blight: 'trouble', wild: 'trouble', march: 'trouble', zone: 'trouble',
});

/** @param {string} type a pin or feed row type @returns {string} its filter, or 'other' (shown under All only) */
export const eventGroup = (type) => GROUP[type] ?? 'other';
/** @param {string} filter @param {string} type */
export const filterShows = (filter, type) => filter === 'all' || eventGroup(type) === filter;

/**
 * How many rows each chip would show.
 * @param {{ type: string }[]} rows @returns {Record<string, number>}
 */
export function filterCounts(rows) {
  const out = Object.fromEntries(EVENT_FILTERS.map((k) => [k, 0]));
  for (const r of rows) { out.all++; const g = eventGroup(r.type); if (g in out) out[g]++; }
  return out;
}

/**
 * The list's sections, nearest first in each: your quests, then what is within NEAR_PX of you, then the rest.
 * Empty sections are left out.
 * @template {{ type: string, px: number, py: number }} R
 * @param {R[]} rows @param {{ x: number, y: number }} me @param {string} [filter] @param {number} [near]
 * @returns {{ k: string, rows: (R & { d: number })[] }[]}
 */
export function eventSections(rows, me, filter = 'all', near = NEAR_PX) {
  const secs = { quests: [], near: [], bay: [] };
  for (const r of rows) {
    if (!filterShows(filter, r.type)) continue;
    const d = Math.hypot(r.px - me.x, r.py - me.y), row = { ...r, d };
    (r.type === 'quest' ? secs.quests : d <= near ? secs.near : secs.bay).push(row);
  }
  return Object.entries(secs).filter(([, list]) => list.length).map(([k, list]) => ({ k, rows: list.sort((a, b) => a.d - b.d) }));
}

/**
 * Joins pins that stand within `radius` screen pixels of each other: each unit joins the first group whose first
 * unit is close enough, or starts its own. Returns the groups as lists of unit indices, in the units' order.
 * @param {{ sx: number, sy: number }[]} units @param {number} [radius]
 * @returns {number[][]}
 */
export function clusterUnits(units, radius = CLUSTER_PX) {
  /** @type {number[][]} */
  const groups = [];
  units.forEach((u, i) => {
    const g = groups.find((list) => Math.hypot(units[list[0]].sx - u.sx, units[list[0]].sy - u.sy) < radius);
    if (g) g.push(i); else groups.push([i]);
  });
  return groups;
}

export const filterLabel = (k) => ({
  all: t('worldMap.filter.all', 'All'), quest: t('worldMap.filter.quest', 'Quests'), trouble: t('worldMap.filter.trouble', 'Trouble'),
  trade: t('worldMap.filter.trade', 'Trade'), people: t('worldMap.filter.people', 'People'),
})[k] ?? k;
export const sectionLabel = (k) => ({
  quests: t('worldMap.section.quests', 'Your quests'), near: t('worldMap.section.near', 'Near you'), bay: t('worldMap.section.bay', 'Across the Bay'),
})[k] ?? k;
export const eventKindLabel = (type) => ({
  quest: t('worldMap.kind.quest', 'Your quest'), trouble: t('worldMap.kind.trouble', 'Trouble'), trade: t('worldMap.kind.trade', 'Trade'),
  people: t('worldMap.kind.people', 'People'),
})[eventGroup(type)] ?? t('worldMap.kind.event', 'Event');
