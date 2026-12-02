// @ts-check
// BUNNYFALL RP suite: scene beacons as held-map marks. The storyteller host (storytellerHost.js) fills the list from
// /v1/beacons/list; the held map reads beaconMarks() beside the festivals' pennants (scenes/world.js), and the ink map
// paints a `beacon:` mark in BEACON_MARK_CSS (ui/inkMap.js paintFestivalMark).
import { t } from '../../ui/textManager.js';
import { beaconStanding, beaconMinutesLeft, BEACON_TEXT_MAX, BEACON_PLACE_MAX } from '../../net/storytellerLaw.js';

export const BEACON_MARK_CSS = '#c2452d';
export const BEACON_KEY = 'beacon:';
export const isBeaconMark = (/** @type {{ key?: unknown } | null | undefined} */ m) => String(m?.key ?? '').startsWith(BEACON_KEY);
export const beaconLegendText = () => t('story.beacon.legend', 'Open scene');
// Matches TIP_TEXT_MAX in ui/eventMapMarks.js, which cuts longer card lines.
const CARD_LINE = 80;

/** @typedef {{ id: number, host: string, px: number, py: number, place: string, text: string, startsAt: number, endsAt: number, mine: boolean }} Beacon */
/** @type {Beacon[]} */
let list = [];
const hidden = new Set();
const nowS = () => Math.floor(Date.now() / 1000);
const cut = (/** @type {unknown} */ v, /** @type {number} */ max) => String(v ?? '').slice(0, max);

/** The account service's answer, read as this build trusts it. @param {unknown} raw */
export function takeBeacons(raw) {
  if (!Array.isArray(raw)) return;
  list = raw.filter((b) => Number.isSafeInteger(b?.id) && Number.isSafeInteger(b?.px) && Number.isSafeInteger(b?.py) && Number.isFinite(b?.endsAt))
    .map((b) => ({ id: b.id, host: cut(b.host, 40), px: b.px, py: b.py, place: cut(b.place, BEACON_PLACE_MAX), text: cut(b.text, BEACON_TEXT_MAX),
      startsAt: Number(b.startsAt) || 0, endsAt: Number(b.endsAt), mine: b.mine === true }));
}
export const beaconsStanding = () => list.filter((b) => beaconStanding(b, nowS()));
export const hideBeacon = (/** @type {number} */ id) => { const had = list.some((b) => b.id === id); if (had) hidden.add(id); return had; };
export const dropBeacon = (/** @type {number} */ id) => { list = list.filter((b) => b.id !== id); };
export const addBeacon = (/** @type {Beacon} */ b) => { list = [...list.filter((x) => x.id !== b.id && !(b.mine && x.mine)), b]; };
export const dropMine = () => { list = list.filter((b) => !b.mine); };

function cardLines(/** @type {string} */ text) {
  const out = [];
  let rest = text;
  while (rest && out.length < 2) {
    if (rest.length <= CARD_LINE) { out.push(rest); break; }
    let at = rest.lastIndexOf(' ', CARD_LINE);
    if (at < 20) at = CARD_LINE;
    out.push(rest.slice(0, at));
    rest = rest.slice(at).trim();
  }
  return out;
}

/** The held map's marks: one pennant a standing beacon this player has not hidden. */
export function beaconMarks() {
  const out = [];
  for (const b of beaconsStanding()) {
    if (hidden.has(b.id)) continue;
    out.push({
      key: `${BEACON_KEY}${b.id}`, px: b.px, py: b.py, label: `${beaconLegendText()} · ${b.place || b.host}`.slice(0, CARD_LINE),
      tip: { title: beaconLegendText(), lines: [...cardLines(b.text), ...(b.place ? [b.place] : []),
        t('story.beacon.by', 'Opened by {name} · {min} minutes left', { name: b.host, min: beaconMinutesLeft(b, nowS()) }),
        t('story.beacon.hide', '/beacon hide {id} hides it', { id: b.id })].slice(0, 5) },
    });
  }
  return out;
}
