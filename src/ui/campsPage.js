// @ts-check
import { accountDecor, storedSession } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { ensureHoldingsStyle } from './holdingsPages.js';
import { keptMaps, staffPlaces } from '../net/staffPlaces.js';
import { campMapPoint, CAMPS_MAX } from '../net/campLaw.js';
import { addWaypoint, listWaypoints, removeWaypoint, setWaypointFollowed, cleanWaypointName } from '../maps/mapWaypoints.js';
import { t } from './textManager.js';

export const CAMPS_PAGE_SECTIONS = Object.freeze([Object.freeze(['camps', 'Camps'])]);
export const campsPageShown = () => { try { return !!storedSession(appStorage()); } catch { return false; } };
const READ_KEEP_MS = 20_000;

/** @type {{ status: 'idle'|'loading'|'ready'|'fail', camps: any[], at: number, error: string }} */
let _read = { status: 'idle', camps: [], at: 0, error: '' };
let _api = /** @type {any} */ (null);
const api = () => (_api ??= accountDecor({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }));
let _asking = '', _packing = false, _note = '';
let _packer = /** @type {((c: any) => Promise<any>) | null} */ (null);
export function resetCampsPage() { _read = { status: 'idle', camps: [], at: 0, error: '' }; _api = null; _asking = ''; _note = ''; }
/** @param {((c: any) => Promise<any>) | null} fn */
export function setCampPacker(fn) { _packer = fn; }

export function campPlace(maps, c) {
  if (!maps?.getRegionIndexAt) return { region: '', town: '', pixels: 0 };
  const r = maps.getRegionIndexAt(c.px, c.py);
  if (!Number.isInteger(r) || r < 0) return { region: '', town: '', pixels: 0 };
  const region = String(maps.getRegionName?.(r) ?? '');
  let best = null;
  for (const p of staffPlaces(maps, r).list) {
    if (p.kind !== 'town') continue;
    const d = Math.hypot(p.px - c.px, p.py - c.py);
    if (!best || d < best.d) best = { name: p.name, d };
  }
  return { region, town: best?.name ?? '', pixels: best ? Math.round(best.d) : 0 };
}

export function campPlaceLine(maps, c) {
  const p = campPlace(maps, c);
  const where = [p.town ? (p.pixels ? t('camps.page.near', 'near {town}', { town: p.town }) : p.town) : '', p.region].filter(Boolean).join(', ');
  return where || t('camps.page.pixel', 'map square {px}, {py}', { px: c.px, py: c.py });
}

const markName = (c) => cleanWaypointName(t('camps.page.markName', 'Camp: {name}', { name: c.name }), 'Camp');
const markOf = (c) => { const n = markName(c), p = campMapPoint(c); return listWaypoints().find((w) => w.mine && w.kind === 'personal' && w.name === n && Math.abs(w.mx - p.mx) < 0.01 && Math.abs(w.my - p.my) < 0.01) ?? null; };

function ask(rerender) {
  _read = { ..._read, status: 'loading' };
  Promise.resolve(api().campsMine()).then((r) => {
    _read = r?.ok && Array.isArray(r.data?.camps) ? { status: 'ready', camps: r.data.camps, at: Date.now(), error: '' } : { status: 'fail', camps: [], at: Date.now(), error: r?.error ?? 'offline' };
  }, () => { _read = { status: 'fail', camps: [], at: Date.now(), error: 'offline' }; }).finally(() => rerender());
}

export function drawCampsPage(detail, rerender, { el, divider } = /** @type {any} */ ({})) {
  ensureHoldingsStyle();
  detail.append(divider(t('camps.page.title', 'Camps')));
  if (_read.status === 'idle' || (_read.status !== 'loading' && Date.now() - _read.at > READ_KEEP_MS)) ask(rerender);
  if (_read.status === 'loading' && !_read.at) { detail.append(el('p', 'px-note', t('camps.page.loading', 'Loading...'))); return; }
  if (_read.status === 'fail') { detail.append(el('p', 'px-note', t('camps.page.fail', 'Could not load your camps right now. Try again in a moment.'))); return; }
  const camps = _read.camps;
  detail.append(el('p', 'px-note', t('camps.page.intro', 'A tent pitched outdoors with the camping kit stays as a camp until you pack it up. You can have up to {max} camps at once. Mark one to track it on your map, or pack it up from here.', { max: CAMPS_MAX })));
  if (_note) detail.append(el('p', 'px-note', _note));
  if (!camps.length) { detail.append(el('p', 'px-note', t('camps.page.none', 'You have no active camps.'))); return; }
  const maps = keptMaps();
  const list = el('div', 'hld-list');
  camps.forEach((c) => {
    const card = el('div', 'hld-refit');
    const head = el('div', 'hld-head');
    head.append(el('span', 'hld-name', c.name), el('span', 'hld-state', `${camps.indexOf(c) + 1} / ${CAMPS_MAX}`));
    card.append(head, el('span', 'hld-sub', campPlaceLine(maps, c)));
    const bits = [t('camps.page.square', 'Map square {px}, {py}', { px: c.px, py: c.py }), t('camps.page.pieces', '{n} decorations', { n: c.pieceCount ?? 0 })];
    if (c.placedAt) bits.push(t('camps.page.placed', 'pitched {date}', { date: new Date(c.placedAt * 1000).toLocaleDateString() }));
    card.append(el('span', 'hld-sub', bits.join(' - ')));
    const acts = el('div', 'hld-acts');
    const mark = markOf(c);
    const b = el('button', mark ? 'act' : 'act primary', mark ? t('camps.page.unmark', 'Unmark on the map') : t('camps.page.mark', 'Mark on the map'));
    b.onclick = () => {
      if (mark) removeWaypoint(mark.id, { quiet: true });
      else { const p = campMapPoint(c); const got = addWaypoint({ kind: 'personal', mx: p.mx, my: p.my, name: markName(c), color: 'gold' }); if (got) setWaypointFollowed(got.waypoint.id, true); }
      rerender();
    };
    const pack = el('button', 'act', t('camps.page.pack', 'Pack up'));
    pack.onclick = () => { _asking = c.id; _note = ''; rerender(); };
    if (_asking === c.id) {
      card.append(el('span', 'hld-sub', t('camps.page.packAsk', 'Pack up this camp? Any decorations in it will be lost.')));
      const yes = el('button', 'act primary', t('camps.page.yes', 'Yes')), no = el('button', 'act', t('camps.page.no', 'No'));
      yes.disabled = no.disabled = _packing;
      yes.onclick = () => packUp(c, rerender);
      no.onclick = () => { _asking = ''; rerender(); };
      acts.append(yes, no);
    } else acts.append(b, pack);
    card.append(acts);
    list.append(card);
  });
  detail.append(list);
}

function packUp(c, rerender) {
  if (_packing) return;
  _packing = true;
  rerender();
  Promise.resolve((_packer ?? ((x) => api().campStrike(x.id)))(c)).catch(() => null).then((r) => {
    const done = r?.ok || r?.error === 'no-camp';
    if (done) {
      const m = markOf(c);
      if (m) removeWaypoint(m.id, { quiet: true });
      _read = { ..._read, camps: _read.camps.filter((x) => x.id !== c.id) };
    }
    _note = done ? '' : t('camps.page.packFail', 'That camp could not be packed up just now. Try again in a moment.');
    _asking = ''; _packing = false;
    rerender();
  });
}

export function campsSentence(camps, maps = keptMaps()) {
  return (camps ?? []).slice(0, CAMPS_MAX).map((c) => `${c.name} (${campPlaceLine(maps, c)})`).join('; ');
}

export async function campsWhereWords() {
  try {
    const r = await api().campsMine();
    const s = r?.ok ? campsSentence(r.data?.camps) : '';
    return s ? t('camps.page.whereMine', 'Your camps are at: {list}.', { list: s }) : '';
  } catch { return ''; }
}
