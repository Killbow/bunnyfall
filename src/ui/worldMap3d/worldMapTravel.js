// @ts-check
// BUNNYFALL (2026-12-02, the owner: travel from the 3D map itself): the World Map's travel card. "Set out" on a place
// opens it in the journey panel: speed, passage and rest, the journey, its cost and the purse, then Begin journey, all
// reckoned by the Held Map's own law (travel/travelCard.js), and the trip handed to the same `onTravel` the Held Map
// hands it to. The choices are the Held Map's remembered ones (travel/travelMapState.js), both ways.
import { t } from '../textManager.js';
import { travelMapPopUpState, freshTravelMapPopUpState, setTravelMapPopUpState } from '../../travel/travelMapState.js';
import { enforceShipRestriction, ONLINE_TRAVEL_LINE } from '../travelPopUp.js';
import { travelTripOf, toggleTravelOpt, travelGoldRefusal, travelNeedsIllConfirm, travelBeginArgs } from '../../travel/travelCard.js';
import { TRAVEL_OPTIONS_TEXT as TO_TEXT, format as toFormat } from '../../travel/travelOptionsText.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';

const esc = (/** @type {any} */ s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

/** The pick `onTravel` takes for a World Map place (the Held Map's _pickOf). @param {any} p */
export function worldMapPick(p) {
  const s = p.summary ?? {};
  return { pixel: { x: p.x, y: p.y }, name: p.name, region: REGION_NAMES[s.regionIndex] ?? p.regionName ?? '', mapId: s.mapID, regionIndex: s.regionIndex, locationIndex: s.mapIndex };
}

/** The card's three choices, as the Held Map lays them out. */
export const TRAVEL_PAIRS = Object.freeze([
  Object.freeze({ key: 'speedCautious', name: () => t('worldMap.travel.speed', 'Speed'), on: () => t('worldMap.travel.cautious', 'Cautiously'), off: () => t('worldMap.travel.reckless', 'Recklessly') }),
  Object.freeze({ key: 'travelShip', name: () => t('worldMap.travel.passage', 'Passage'), on: () => t('worldMap.travel.byShip', 'By ship'), off: () => t('worldMap.travel.byLand', 'By land') }),
  Object.freeze({ key: 'sleepModeInn', name: () => t('worldMap.travel.rest', 'Rest'), on: () => t('worldMap.travel.atInns', 'At inns'), off: () => t('worldMap.travel.campOut', 'Camp out') }),
]);

/**
 * The card's state and choices for one place, with no page: `html()` draws it, the rest answer its buttons.
 * @param {any} deps the World Map's deps (the Held Map's, from scenes/world.js buildTravelMapWindow)
 * @param {any} place a World Map place ({ x, y, name, summary })
 */
export function createWorldMapTravel(deps, place) {
  const to = deps.travelOptions?.() ?? null, settings = to?.settings ?? null;
  const readOnce = (/** @type {any} */ v) => (typeof v === 'function' ? !!v() : !!v);
  const st = {
    opts: deps.immersiveSettings?.() && !to ? freshTravelMapPopUpState() : { ...travelMapPopUpState() },
    hasHorse: readOnce(deps.hasHorse), hasCart: readOnce(deps.hasCart), hasShip: readOnce(deps.hasShip),
    /** @type {any} */ trip: null, confirm: false, /** @type {string | null} */ notice: null,
  };
  const dest = { x: place.x, y: place.y };
  const shipCtx = () => ({
    currentLocationMapId: deps.currentLocationMapId?.() ?? null, isOnShip: !!deps.isOnShip?.(),
    destinationMapId: place.summary?.mapID ?? place.summary?.mapId ?? null, oceanPixels: st.trip?.oceanPixels ?? 0,
  });
  const refresh = () => { st.trip = travelTripOf({ deps, dest, opts: st.opts, hasHorse: st.hasHorse, hasCart: st.hasCart, hasShip: st.hasShip, settings }); };
  refresh();
  if (settings) { const was = st.opts.travelShip; enforceShipRestriction(settings, st.opts, shipCtx()); if (st.opts.travelShip !== was) refresh(); }
  const remember = () => setTravelMapPopUpState(st.opts); // the Held Map's _rememberPanel, outside its pop-ups and zone map

  return {
    state: () => st,
    /** Picks one side of a choice. @param {string} key @param {boolean} value */
    choose(key, value) {
      if (st.opts[key] === value) return;
      st.notice = toggleTravelOpt({ opts: st.opts, key, settings, shipCtx });
      if (!st.notice) refresh();
    },
    /**
     * Begin journey: the ill question first, then the purse, as DFU orders them.
     * @returns {{ ask: true } | { refused: string } | { go: { pick: any, opts: any, computed: any } }}
     */
    begin(ill = travelNeedsIllConfirm(deps)) {
      if (ill && !st.confirm) { st.confirm = true; return { ask: true }; }
      st.confirm = false;
      const broke = travelGoldRefusal(deps, st.trip);
      if (broke) { st.notice = broke; return { refused: broke }; }
      remember();
      return { go: { pick: worldMapPick(place), ...travelBeginArgs({ opts: st.opts, settings, trip: st.trip }) } };
    },
    stay() { st.confirm = false; },
    remember,
    html() {
      if (st.confirm) {
        return `<p class="wm-sub wm-tv-ask">${esc(t('heldMap.illTravel', 'You are ill. Are you sure you wish to travel?'))}</p>
          <div class="wm-acts"><button class="wm-act wm-primary" type="button" data-tv="anyway">${esc(t('heldMap.travelAnyway', 'Travel anyway'))}</button><button class="wm-act" type="button" data-tv="stay">${esc(t('heldMap.stay', 'Stay'))}</button></div>`;
      }
      let h = `<span class="wm-eyebrow">${esc(t('worldMap.travel.title', 'Travel'))}</span><h2>${esc(place.name)}</h2><div class="wm-tv">`;
      for (const p of TRAVEL_PAIRS) {
        h += `<div class="wm-tv-row"><span class="wm-tv-k">${esc(p.name())}</span><div class="wm-seg">`;
        for (const [label, value] of /** @type {[string, boolean][]} */ ([[p.on(), true], [p.off(), false]])) h += `<button type="button" data-tv-key="${p.key}" data-tv-val="${value ? 1 : 0}" aria-pressed="${st.opts[p.key] === value}">${esc(label)}</button>`;
        h += '</div></div>';
      }
      h += '</div>';
      const trip = st.trip, purse = `${deps.goldPieces?.() ?? 0} gold`;
      const row = (/** @type {string} */ k, /** @type {string} */ v) => `<div class="wm-tv-stat"><span class="wm-tv-k">${esc(k)}</span><span>${esc(v)}</span></div>`;
      h += '<div class="wm-box">';
      if (trip.walked) {
        h += row(t('worldMap.travel.journey', 'Journey'), toFormat(TO_TEXT.MsgTimeFormat, Math.trunc(trip.walkedMinutes / 60), trip.walkedMinutes % 60).trim());
        h += row(t('worldMap.travel.cost', 'Cost'), TO_TEXT.MsgPlayerControlled);
      } else {
        h += row(t('worldMap.travel.journey', 'Journey'), `${trip.days} ${trip.days === 1 ? 'day' : 'days'}${trip.online ? ' of your time' : ''}`);
        h += row(t('worldMap.travel.cost', 'Cost'), `${trip.totalCost} gold`);
      }
      h += `${row(t('worldMap.travel.purse', 'Purse'), purse)}</div>`;
      if (trip.online && !trip.walked) h += `<p class="wm-sub">${esc(ONLINE_TRAVEL_LINE)}</p>`;
      const fk = to?.followKeyText?.();
      if (fk && settings?.roadsIntegration) h += `<p class="wm-sub">${esc(`On the road, press ${fk} to follow it.`)}</p>`;
      if (st.notice) h += `<p class="wm-sub wm-tv-notice">${esc(st.notice)}</p>`;
      h += `<div class="wm-acts"><button class="wm-act wm-primary" type="button" data-tv="go">${esc(t('heldMap.beginJourney', 'Begin journey'))}</button><button class="wm-act" type="button" data-tv="back">${esc(t('worldMap.travel.back', 'Back'))}</button></div>`;
      return h;
    },
  };
}

/** The card's look, added to the World Map's style (worldMapStyle.js). */
export const WORLD_MAP_TRAVEL_CSS = `
.wm-tv { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.wm-tv-row { display: flex; flex-direction: column; gap: 4px; }
.wm-tv-row .wm-seg { display: grid; grid-template-columns: 1fr 1fr; }
.wm-tv-row .wm-seg button { white-space: nowrap; }
.wm-tv-k { color: var(--dim, var(--ui-text-dim)); font-size: 13px; letter-spacing: .06em; text-transform: uppercase; }
.wm-tv-stat { display: flex; justify-content: space-between; gap: 10px; font-size: var(--ui-fs-sm, 14px); }
.wm-tv-notice { color: #ff8d7d; }
.wm-tv-ask { margin-top: 10px; font-size: 15px; color: var(--bone, var(--ui-text)); }`;
