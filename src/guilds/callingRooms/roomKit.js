// @ts-check
// BUNNYFALL: small pieces the calling rooms' definitions share (callingRooms/*.js): numbered dialog options, a paged
// region chooser, the log's lines and a model of state pieces built only when there is something to show.
import { MeshBench } from '../../world/galleonMesh.js';
import { meshOf } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE } from '../callingRoomArt.js';
import { t } from '../../ui/textManager.js';

/** Options 1..9 for `items`, each `{ label, action }`. */
export const numbered = (/** @type {{ label: string, action: () => void }[]} */ items) =>
  items.slice(0, 9).map((it, i) => ({ code: `Digit${i + 1}`, label: `${i + 1}: ${it.label}`, action: it.action }));

/**
 * A paged chooser over `regions`: eight a page, N for the next page. `pick(region)` is called with the choice.
 * @param {any} api @param {string[]} lines @param {readonly number[]} regions @param {(r: number) => void} pick
 */
export function chooseRegion(api, lines, regions, pick, page = 0) {
  const per = 8, pages = Math.max(1, Math.ceil(regions.length / per)), p = ((page % pages) + pages) % pages;
  const shown = regions.slice(p * per, p * per + per);
  const opts = numbered(shown.map((r) => ({ label: api.regionName(r), action: () => pick(r) })));
  if (pages > 1) opts.push({ code: 'KeyN', label: t('calling.pick.next', 'N: more ({page}/{pages})', { page: p + 1, pages }), action: () => chooseRegion(api, lines, regions, pick, p + 1) });
  api.dialog(lines, opts);
}

/** The Company's recent doings, newest first. @param {any} work @param {number} n */
export const logLines = (work, n = 5) => (Array.isArray(work?.log) ? work.log.slice(0, n).map((l) => `- ${l.line}`) : []);

/** A mesh of state pieces from `build(b)`, or null when it added nothing. @param {(b: MeshBench) => void} build */
export function stateMesh(build, name) {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE);
  build(b);
  try { return meshOf(b, name); } catch { return null; }
}

/** The work's state, or null for a visitor with no service (the room still stands, its pieces at rest). */
export const workOf = (/** @type {any} */ api) => api.data()?.work ?? null;

/** Lines for an offline room: the Company's books are kept online. */
export const offlineLines = () => [t('calling.offline.lines', 'The Company\'s books are kept online. Nothing to read here today.')];
