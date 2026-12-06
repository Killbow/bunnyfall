// @ts-check
// BUNNYFALL WRITTEN WORLD: notes left in the world. A note is kept on the account service by the relay room its author
// stood in and their wire pose there; every client in that room draws Daggerfall's own parchment flat (the Parchment
// item's world picture, TEXTURE.209 record 8) at that pose through the same wire-to-scene mapping its peers use, and
// reads it on the activate press (activateGate.js claimActivation).
import { billboardSize } from '../world/rmbFlats.js';
import { rayAabb, DEFAULT_ACTIVATION_DISTANCE } from '../player/activate.js';
import { t } from '../ui/textManager.js';

export const NOTE_FLAT = Object.freeze({ archive: 209, record: 8 });
export const NOTES_REFRESH_MS = 60_000;
export const NOTES_DRAW_M = 120;
export const NOTES_DRAWN_MAX = 30;
export const NOTE_DROP_AHEAD_M = 0.7;
const BOX_HALF = 0.35, BOX_H = 0.45;

/** @param {{ renderer: any, getTexture: any, uploadRecordFrame: any, api: any, now?: () => number }} deps */
export function createWrittenNotes({ renderer, getTexture, uploadRecordFrame, api, now = () => Date.now() }) {
  /** @type {Array<any>} */
  let notes = [];
  let room = /** @type {string|null} */ (null);
  let fetchedAt = -Infinity, fetching = false, staff = false, gen = 0;
  /** @type {any} */
  let tex = null, texAsked = false;
  const out = [];

  const free = (/** @type {any} */ n) => { if (n.batch) { try { renderer.destroyBillboardBatch?.(n.batch); } catch { } n.batch = null; } };
  const clear = () => { for (const n of notes) free(n); notes = []; };

  async function fetchRoom() {
    if (fetching || !room) return;
    fetching = true;
    const asked = room, g = gen;
    try {
      const r = await api.notesHere(asked);
      if (g !== gen || asked !== room) return;
      fetchedAt = now();
      if (!r?.ok) return;
      staff = !!r.data.staff;
      const keep = new Map(notes.map((n) => [n.id, n]));
      const next = [];
      for (const d of r.data.notes ?? []) {
        if (!Number.isSafeInteger(d?.id) || !Array.isArray(d.pos) || d.pos.length !== 3 || typeof d.text !== 'string') continue;
        const was = keep.get(d.id);
        keep.delete(d.id);
        next.push({ ...d, batch: was?.batch ?? null, scene: null });
      }
      for (const n of keep.values()) free(n);
      notes = next;
    } finally { fetching = false; }
  }

  function ensureTex() {
    if (tex || texAsked || !getTexture) return;
    texAsked = true;
    Promise.resolve(getTexture(NOTE_FLAT.archive)).then((x) => {
      try { uploadRecordFrame?.(NOTE_FLAT.archive, NOTE_FLAT.record, 0); tex = x ?? null; } catch { tex = null; }
    }, () => { texAsked = false; });
  }

  /**
   * Each frame: follow the room, refresh now and then, place the nearest notes' flats.
   * @param {string|null} here @param {(p: any) => number[]} toScene @param {number[]|null} eye
   */
  function sync(here, toScene, eye) {
    const r = typeof here === 'string' ? here : null;
    if (r !== room) { gen++; clear(); room = r; fetchedAt = -Infinity; staff = false; }
    if (!room) return;
    if (now() - fetchedAt > NOTES_REFRESH_MS) void fetchRoom();
    ensureTex();
    const near = [];
    for (const n of notes) {
      const s = toScene({ x: n.pos[0], y: n.pos[1], z: n.pos[2] });
      n.scene = Array.isArray(s) && s.every(Number.isFinite) ? s : null;
      const d = n.scene && eye ? Math.hypot(n.scene[0] - eye[0], n.scene[1] - eye[1], n.scene[2] - eye[2]) : Infinity;
      if (d <= NOTES_DRAW_M) near.push({ n, d }); else free(n);
    }
    near.sort((a, b) => a.d - b.d);
    near.forEach(({ n }, i) => {
      if (i >= NOTES_DRAWN_MAX) { free(n); return; }
      if (!n.batch && tex) {
        try {
          n.batch = renderer.createBillboardBatch(NOTE_FLAT.archive, `${NOTE_FLAT.record}#0`, billboardSize(tex, NOTE_FLAT.record), [[0, 0, 0]]);
          n.batch.origin = [0, 0, 0];
        } catch { n.batch = null; }
      }
      if (n.batch) { n.batch.origin[0] = n.scene[0]; n.batch.origin[1] = n.scene[1]; n.batch.origin[2] = n.scene[2]; }
    });
  }

  function batches() {
    out.length = 0;
    for (const n of notes) if (n.batch) out.push(n.batch);
    return out;
  }

  /** The note under the crosshair within reach and nearer than any wall. @param {number[]} eye @param {number[]} dir @param {(e: number[], d: number[], m: number) => number} wall */
  function pick(eye, dir, wall) {
    let best = null, bestD = DEFAULT_ACTIVATION_DISTANCE;
    for (const n of notes) {
      if (!n.scene || !n.batch) continue;
      const s = n.scene;
      const d = rayAabb(eye, dir, { min: [s[0] - BOX_HALF, s[1] - 0.05, s[2] - BOX_HALF], max: [s[0] + BOX_HALF, s[1] + BOX_H, s[2] + BOX_HALF] });
      if (d != null && d <= bestD) { best = n; bestD = d; }
    }
    if (!best) return null;
    const w = wall(eye, dir, bestD);
    return Number.isFinite(w) && w < bestD - 0.05 ? null : best;
  }

  return {
    sync, batches, pick, refresh: () => { fetchedAt = -Infinity; },
    room: () => room, staff: () => staff, list: () => notes.slice(),
    forget: (/** @type {number} */ id) => { const n = notes.find((x) => x.id === id); if (n) { free(n); notes = notes.filter((x) => x !== n); } },
    destroy: () => { gen++; clear(); room = null; },
  };
}

const CARD_ID = 'bf-note-card';
const CARD_CSS = `
#${CARD_ID} { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center;
  background: rgba(6, 7, 10, 0.55); font-family: var(--dfo-text-font, 'Alegreya', Georgia, serif); }
#${CARD_ID} .nc { width: min(380px, calc(100vw - 32px)); box-sizing: border-box; background: #e9dcc0; border: 2px solid #6b5432;
  padding: 18px 20px 14px; color: #2a2012; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
#${CARD_ID} .nc-text { white-space: pre-wrap; font-size: 17px; line-height: 1.45; margin: 0 0 12px; overflow-wrap: anywhere; }
#${CARD_ID} .nc-sign { text-align: right; font-style: italic; color: #4a3414; margin: 0 0 4px; }
#${CARD_ID} .nc-age { text-align: right; font-size: 13px; color: #6b5432; margin: 0 0 10px; }
#${CARD_ID} .nc-row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
#${CARD_ID} button { font: inherit; font-size: 15px; padding: 6px 14px; color: #f3e6c8; background: #6b5432; border: 0; cursor: pointer; }
#${CARD_ID} .nc-quiet { background: transparent; color: #4a3414; border: 1px solid #8a7048; }
`;
let _cardOpen = false;
export const noteCardOpen = () => _cardOpen;

/** How long ago, in plain words. @param {number} atS @param {number} nowS */
export function noteAge(atS, nowS) {
  const h = Math.max(0, Math.floor((nowS - atS) / 3600));
  if (h < 1) return t('written.note.ageNew', 'Left within the hour.');
  if (h < 48) return t('written.note.ageHours', 'Left {n} hours ago.', { n: h });
  return t('written.note.ageDays', 'Left {n} days ago.', { n: Math.floor(h / 24) });
}

/**
 * The note read: its words, who signed it, and Take back, Report, or Remove beside Close.
 * @param {any} note @param {{ staff: boolean, take: () => void, report: () => void, remove: () => void, doc?: Document }} acts
 */
export function showNoteCard(note, acts) {
  const doc = acts.doc ?? globalThis.document;
  if (!doc || _cardOpen) return;
  _cardOpen = true;
  try { doc.exitPointerLock?.(); } catch { }
  const root = doc.createElement('div');
  root.id = CARD_ID;
  root.innerHTML = `<style>${CARD_CSS}</style><div class="nc" role="dialog"><p class="nc-text"></p><p class="nc-sign"></p><p class="nc-age"></p><p class="nc-age nc-by"></p><div class="nc-row"></div></div>`;
  /** @type {any} */ (root.querySelector('.nc-text')).textContent = note.text;
  /** @type {any} */ (root.querySelector('.nc-sign')).textContent = note.signed || note.name
    ? `- ${note.name ?? ''}${note.signed ? '' : ` (${t('written.note.unsignedStaff', 'left unsigned')})`}`
    : t('written.note.unsigned', '- unsigned');
  /** @type {any} */ (root.querySelector('.nc-age')).textContent = noteAge(note.at, Math.floor(Date.now() / 1000));
  // A keeper (staff, Dungeon Masters) reads who really left a note signed with another name, and that it is hidden.
  const by = /** @type {any} */ (root.querySelector('.nc-by'));
  const keeperWords = [note.npc && note.by ? t('written.note.leftBy', 'Left by {name}.', { name: note.by }) : '', note.hidden ? t('written.note.hidden', 'Hidden from players after reports.') : ''].filter(Boolean).join(' ');
  if (keeperWords) by.textContent = keeperWords; else by.remove();
  const row = /** @type {HTMLElement} */ (root.querySelector('.nc-row'));
  const close = () => { _cardOpen = false; root.remove(); };
  const button = (/** @type {string} */ label, /** @type {() => void} */ fn, quiet = true) => {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; if (quiet) b.className = 'nc-quiet';
    b.addEventListener('click', () => { close(); fn(); });
    row.append(b);
  };
  if (note.mine) button(t('written.note.take', 'Take it back'), acts.take);
  else button(t('written.note.report', 'Report'), acts.report);
  if (acts.staff && !note.mine) button(t('written.note.remove', 'Remove (staff)'), acts.remove);
  button(t('written.note.close', 'Close'), () => {}, false);
  for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown' && ['Escape', 'Enter', 'KeyE'].includes(/** @type {KeyboardEvent} */ (e).code)) close(); });
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  doc.body.append(root);
  /** @type {any} */ (row.lastElementChild)?.focus?.();
}
