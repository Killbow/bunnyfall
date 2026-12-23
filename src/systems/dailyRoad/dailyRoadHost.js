// @ts-check
// The Daily Road in the client: keeps the account's day (server-account/src/dailyRoad.js), asks for it when Notices of
// the Realm opens and every few minutes while online, and draws its panel on the board (ui/realmPanels.js). Online
// only; installed once by the online world (src/net/onlineWorld.js). Card: tools/codex/cards/daily-road.md.

import { t } from '../../ui/textManager.js';
import { h, mountSheet, uiButton, uiChip, uiNote, uiPanel } from '../../ui/kit/kit.js';
import { registerRealmPanel } from '../../ui/realmPanels.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { marksText } from '../../net/marksLaw.js';
import { errandName, errandWhere, resetText, yourRoadText } from './dailyRoadWords.js';
import { ERRAND_HALLS, errandSpot, hallTownsOf } from './dailyRoadPins.js';
import { snapshotDiscovery } from '../../maps/discovery.js';
import { placePixelOf } from '../../ui/travelMapWindow.js';
import { engineMapMarksNow } from '../engineFall/engineFallHost.js';
import { addWaypoint, cleanWaypointName, listWaypoints, removeWaypoint, setWaypointFollowed } from '../../maps/mapWaypoints.js';

export const DAILY_POLL_MS = 5 * 60_000;
const STYLE_ID = 'bf-daily-road-style';
// Build only: kit panel and rows; colours and spacing come from the theme's tokens.
const CSS = `
.bf-daily { border-left: 4px solid var(--ui-accent); }
.bf-daily .bf-daily-errand { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 6px 0;
  border-top: 1px solid var(--ui-line-soft); }
.bf-daily .bf-daily-errand:first-of-type { border-top: 0; }
.bf-daily .bf-daily-main { flex: 1 1 240px; display: flex; flex-direction: column; gap: 2px; }
.bf-daily .bf-daily-name { font-weight: 600; }
.bf-daily .bf-daily-acts { display: flex; gap: 6px; align-items: center; }
.bf-daily .bf-daily-done .bf-daily-name { text-decoration: line-through; color: var(--ui-text-dim); }
.bf-daily .bf-daily-road { font-style: italic; }
`;

const PINNED = new Set(['engine', ...Object.keys(ERRAND_HALLS)]);

/**
 * Marks an errand's place as a followed personal waypoint, replacing the one this errand marked before.
 * @param {string} key
 * @param {{ maps: any, here: () => ({ x: number, y: number }|null) }} o
 * @returns {string} what to tell the player
 */
export function markErrand(key, { maps, here }) {
  const spot = errandSpot(key, {
    here: here(), towns: hallTownsOf(snapshotDiscovery()), engines: engineMapMarksNow(),
    pixelOf: (region, name) => placePixelOf(maps, maps?.getRegionName?.(region), name),
  });
  if ('why' in spot) {
    return spot.why === 'no-star' ? t('daily.map.noStar', 'No star is down right now. The next one falls within two hours.')
      : t('daily.map.noHall', 'You have not seen that hall in a town yet. Most cities have one: its plate shows on the town map once you visit.');
  }
  const name = cleanWaypointName(errandName(key));
  for (const w of listWaypoints()) if (w.mine && w.kind === 'personal' && w.name === name) removeWaypoint(w.id, { quiet: true });
  const r = addWaypoint({ kind: 'personal', mx: spot.x + 0.5, my: spot.y + 0.5, name, color: 'gold' });
  if (!r?.waypoint) return t('daily.map.fail', 'That place could not be marked.');
  setWaypointFollowed(r.waypoint.id, true);
  return spot.town ? t('daily.map.town', 'Marked {town} on your map and followed it.', { town: spot.town })
    : t('daily.map.star', 'Marked the star on your map and followed it.');
}

/**
 * @param {{ api: { state: () => Promise<any>, claim: (slot: number) => Promise<any>, reroll: (slot: number) => Promise<any> },
 *   online: () => boolean, legend: () => number|null, xp: () => number|null, running: () => string[],
 *   say: (text: string) => void, now?: () => number, every?: (fn: () => void, ms: number) => any,
 *   maps?: any, here?: () => ({ x: number, y: number }|null) }} o
 */
export function installDailyRoad({ api, online, legend, xp, running, say, maps = null, here = () => null, now = () => Date.now(), every = (fn, ms) => globalThis.setInterval?.(fn, ms) }) {
  /** @type {any} */ let day = null;
  /** @type {string|null} */ let error = null;
  let asking = false;

  const ask = async () => {
    if (asking || !online()) return;
    asking = true;
    try {
      const r = await api.state();
      if (r?.ok && Array.isArray(r.data?.errands)) { day = r.data; error = null; } else if (!day) error = r?.error ?? 'server';
    } finally { asking = false; }
  };
  const adopt = (/** @type {any} */ r) => { if (r?.ok && r.data?.state) day = r.data.state; };

  const claim = async (/** @type {number} */ slot) => {
    const r = await api.claim(slot);
    if (!r?.ok) { say(accountRefusalText(r?.error)); void ask(); return false; }
    adopt(r);
    const paid = Number(r.data?.paid) || 0, bonus = Number(r.data?.bonus) || 0;
    if (!paid) { say(t('daily.claim.full', 'Your Imperial Argents are full, so the errand was not paid.')); return false; }
    say(bonus ? t('daily.claim.all', 'All three errands done: {pay} and {bonus} more.', { pay: marksText(paid), bonus: marksText(bonus) })
      : t('daily.claim.one', 'Errand done: {pay}.', { pay: marksText(paid) }));
    return true;
  };
  const reroll = async (/** @type {number} */ slot) => {
    const r = await api.reroll(slot);
    if (!r?.ok) { say(accountRefusalText(r?.error)); return false; }
    adopt(r);
    return true;
  };

  const style = () => mountSheet(STYLE_ID, CSS);

  const errandRow = (/** @type {any} */ e) => {
    const acts = h('div', { class: 'bf-daily-acts' });
    if (e.paid) acts.append(uiChip(t('daily.paid', 'Paid'), 'ok'));
    else if (e.done && !day.held) acts.append(uiButton({ label: t('daily.claim', 'Claim'), title: t('daily.claimTitle', 'Take {pay} for this errand.', { pay: marksText(day.pay.errand) }), onPress: () => claim(e.slot) }));
    else acts.append(uiChip(`${e.have} / ${e.need}`));
    if (maps && !e.done && PINNED.has(e.key)) acts.append(uiButton({ label: t('daily.map', 'Show on map'), title: t('daily.mapTitle', 'Mark the nearest place for this errand and follow it.'), onPress: () => say(markErrand(e.key, { maps, here })) }));
    if (e.swap && !e.paid) acts.append(uiButton({ label: t('daily.swap', 'Swap'), title: t('daily.swapTitle', 'Trade this errand for another of its kind. Once a day.'), onPress: () => reroll(e.slot) }));
    return h('div', { class: ['bf-daily-errand', e.paid ? 'bf-daily-done' : ''] },
      h('div', { class: 'bf-daily-main' }, h('span', { class: 'bf-daily-name' }, errandName(e.key)), uiNote(errandWhere(e.key))), acts);
  };

  const build = () => {
    if (!online()) return null;
    style();
    const panel = uiPanel({ className: 'bf-daily', heading: t('daily.title', 'Today\'s errands') });
    let road = null;
    try { road = yourRoadText({ legend: legend(), xp: xp(), running: running() }); } catch { road = null; }
    if (road) panel.append(h('p', { class: 'bf-daily-road' }, t('daily.road', 'Your road: {step}', { step: road })));
    if (!day) {
      panel.append(uiNote(error ? accountRefusalText(error) : t('daily.reading', 'Reading today\'s errands...')));
      return panel;
    }
    for (const e of day.errands) panel.append(errandRow(e));
    const left = day.errands.filter((/** @type {any} */ e) => !e.paid).length;
    panel.append(uiNote(day.allPaid ? t('daily.allPaid', 'All three paid today.')
      : t('daily.bonus', 'Each errand pays {pay}. Finish all three for {all} more. {left} to go.', { pay: marksText(day.pay.errand), all: marksText(day.pay.all), left })));
    if (day.held) panel.append(uiNote(accountRefusalText(day.held), 'warn'));
    panel.append(uiNote(resetText(day.resetsAt, Math.floor(now() / 1000))));
    // A new UTC day: ask again so the old errands do not stay up.
    if (Math.floor(now() / 1000) >= day.resetsAt) void ask();
    return panel;
  };

  registerRealmPanel({ id: 'daily-road', order: 0, build, onOpen: () => { void ask(); } });
  every(() => { void ask(); }, DAILY_POLL_MS);
  void ask();
  return { ask, claim, reroll, state: () => day };
}
