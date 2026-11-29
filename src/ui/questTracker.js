import { isEnhanced } from './uiSkin.js';
import { getPref } from './uiPrefs.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { isTouchDevice } from './touchDevice.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { entryOpening, timeLeftWords } from './questRail.js';
import { marksOn } from './questMarks.js';
import { guidanceTier } from '../systems/quest/questGuidance.js';
import { noteFirstUse } from './tutorials.js';

export const TRACKER_PREF = 'questTracker';
export const TRACKER_ID = 'enhanced-questtracker';
export const TRACKER_SAVE = 'QuestTracker';
export const TRACKER_OPENING_MAX = 64;
export const TRACKER_HEIGHT_VAR = '--dfquest-h';
export const TRACKER_GAP = 8;

export const TRACKER_WORDS = Object.freeze({
  left: timeLeftWords,
  track: 'Track',
  trackLabel: (title) => `Track ${title} on screen`,
  onHud: 'On screen',
  onCompass: 'On the compass',
  main: 'Main Quest',
});

export const trackerOn = () => isEnhanced() && !!getPref(TRACKER_PREF) && typeof document !== 'undefined';

export const followOn = () => trackerOn() || marksOn() || guidanceTier() !== 'journal';

function latestOf(views) {
  let best = null;
  for (const v of views) if (!best || (v.updatedAt ?? -Infinity) > (best.updatedAt ?? -Infinity)) best = v;
  return best;
}

export class QuestTracker {
  constructor() {
    this.views = [];
    this.follow = null;
    this.pinned = null;
  }

  hear(seen) {
    this.views = seen?.quests ?? [];
    for (const e of seen?.events ?? []) {
      if (e.type === 'started' || e.type === 'updated' || e.type === 'urgent') this.follow = e.id;
      else if (e.type === 'completed' || e.type === 'ended') {
        if (this.follow === e.id) this.follow = null;
        if (this.pinned === e.id) this.pinned = null;
      }
    }
  }

  forget() { this.views = []; this.follow = null; }

  tracked() {
    const byId = (id) => (id == null ? null : this.views.find((v) => v.id === id) ?? null);
    return byId(this.pinned) ?? byId(this.follow) ?? latestOf(this.views);
  }
  shown() {
    return this.pinned == null ? null : (this.views.find((v) => v.id === this.pinned) ?? null);
  }

  isPinned(id) { return id != null && this.pinned === String(id); }

  toggle(id) {
    if (id != null) noteFirstUse('quest-guide');
    this.pinned = this.isPinned(id) || id == null ? null : String(id);
    return this.pinned;
  }

  frame() {
    const v = this.shown();
    if (!v) return null;
    return {
      id: v.id,
      title: v.title ?? '',
      main: !!v.main,
      pinned: this.isPinned(v.id),
      opening: v.objective ? entryOpening([v.objective], TRACKER_OPENING_MAX) : entryOpening(v.latest?.lines, TRACKER_OPENING_MAX),
      where: v.words?.where ?? '',
      note: v.words?.note ?? '',
      time: [v.main ? TRACKER_WORDS.main : '', Number.isFinite(v.clockSeconds) ? TRACKER_WORDS.left(v.clockSeconds) : ''].filter(Boolean).join(' - '),
      urgent: !!v.urgent,
    };
  }
}

export const questTracker = new QuestTracker();

const validPin = (r) => (typeof r?.pinned === 'string' && r.pinned.length ? r.pinned : null);
registerModSaveData(TRACKER_SAVE, {
  newSaveData: () => ({ pinned: null }),
  getSaveData: () => ({ pinned: questTracker.pinned }),
  restoreSaveData: (r) => { questTracker.pinned = validPin(r); questTracker.forget(); },
});

export function trackButton(doc, id, title) {
  const box = doc.createElement('span');
  box.className = 'qtrack-pinbox';
  box.setAttribute('data-quest', String(id));
  const b = doc.createElement('button');
  b.type = 'button';
  b.textContent = TRACKER_WORDS.track;
  const label = TRACKER_WORDS.trackLabel(title);
  b.title = label;
  b.setAttribute('aria-label', label);
  const note = doc.createElement('span');
  note.className = 'qtrack-on';
  box.append(b, note);
  paintTrackBox(box);
  b.onclick = () => {
    questTracker.toggle(id);
    paintTrackBox(box);
    syncTrackButtons(doc);
  };
  return box;
}

function paintTrackBox(box) {
  const id = box.getAttribute?.('data-quest');
  const b = box.querySelector?.('.qtrack-pin') ?? box.children?.[0];
  const note = box.querySelector?.('.qtrack-on') ?? box.children?.[1];
  const on = questTracker.isPinned(id);
  const cls = on ? 'act qtrack-pin on' : 'act qtrack-pin';
  if (b && b.className !== cls) b.className = cls;
  if (b && b.getAttribute?.('aria-pressed') !== (on ? 'true' : 'false')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  const hud = questTracker.tracked()?.id;
  const words = hud != null && String(hud) === id ? (trackerOn() ? TRACKER_WORDS.onHud : TRACKER_WORDS.onCompass) : '';
  if (note && note.textContent !== words) note.textContent = words;
}

export function syncTrackButtons(doc) {
  for (const box of doc?.body?.querySelectorAll?.('.qtrack-pinbox') ?? []) paintTrackBox(box);
}

let card = null;

function build(doc) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const touch = isTouchDevice();
  const node = doc.createElement('div');
  node.id = TRACKER_ID;
  node.className = touch ? 'qtrack touch' : 'qtrack';
  node.setAttribute('aria-hidden', 'true');
  const row = (cls, tag = 'div') => { const n = doc.createElement(tag); n.className = cls; return n; };
  const head = row('qtrack-head');
  const mark = row('qtrack-mark', 'span');
  const title = row('qtrack-title', 'span');
  head.append(mark, title);
  const opening = row('qtrack-line');
  const where = row('qtrack-where');
  const note = row('qtrack-note');
  const time = row('qtrack-time');
  node.append(head, opening, where, note, time);
  doc.body.append(node);
  const c = { node, doc, touch, rows: { mark, title, opening, where, note, time }, last: {}, ro: null };
  const RO = doc.defaultView?.ResizeObserver ?? globalThis.ResizeObserver;
  if (typeof RO === 'function') {
    c.ro = new RO(() => { if (card === c && c.last.shown) publishCard(c); });
    c.ro.observe(node);
  }
  return c;
}

function publishCard(c) {
  const r = c.node.getBoundingClientRect?.();
  let px = 0;
  if (r && Number.isFinite(r.bottom) && r.bottom > 0) px = Math.ceil(r.bottom) - (c.touch ? PARTY_TOUCH_TOP : PARTY_TOP) + TRACKER_GAP;
  else { const h = Math.ceil(Number(c.node.offsetHeight) || 0); px = h ? h + TRACKER_GAP : 0; }
  publishHeight(c.doc, Math.max(0, px));
}
const PARTY_TOP = 92, PARTY_TOUCH_TOP = 76;

function setText(c, key, n, text) {
  if (c.last[key] === text) return false;
  c.last[key] = text;
  n.textContent = text;
  n.style.display = text ? '' : 'none';
  return true;
}

function publishHeight(doc, px) {
  const root = doc?.documentElement;
  if (!root?.style?.setProperty) return;
  root.style.setProperty(TRACKER_HEIGHT_VAR, `${px}px`);
}

function hideCard() {
  if (!card || card.last.shown === false) return;
  card.last.shown = false;
  card.node.style.display = 'none';
  publishHeight(card.doc, 0);
}

function dropCard() {
  if (!card) return;
  try { card.ro?.disconnect?.(); } catch { }
  try { card.node.remove(); } catch { }
  publishHeight(card.doc, 0);
  card = null;
}

export function drawQuestTracker({ hidden = false, doc = (typeof document === 'undefined' ? null : document) } = {}) {
  // Off removes the card only: the marks may still follow the same quest, so the model is kept.
  if (!trackerOn()) {
    dropCard();
    return null;
  }
  const f = questTracker.frame();
  if (!f || hidden || !doc) { hideCard(); return null; }
  if (!card || card.doc !== doc) { dropCard(); card = build(doc); }
  const c = card;
  let moved = setText(c, 'title', c.rows.title, f.title);
  moved = setText(c, 'mark', c.rows.mark, f.pinned ? '\u25c6' : '\u25c7') || moved;
  moved = setText(c, 'opening', c.rows.opening, f.opening) || moved;
  moved = setText(c, 'where', c.rows.where, f.where) || moved;
  moved = setText(c, 'note', c.rows.note, f.note) || moved;
  moved = setText(c, 'time', c.rows.time, f.time) || moved;
  const cls = `qtrack${c.touch ? ' touch' : ''}${f.main ? ' main' : ''}${f.urgent ? ' urgent' : ''}`;
  if (c.last.cls !== cls) { c.last.cls = cls; c.node.className = cls; moved = true; }
  if (c.last.shown !== true) { c.last.shown = true; c.node.style.display = ''; moved = true; }
  const hud = /** @type {any} */ (doc.querySelector?.('.hud'));
  const scale = hud?.style?.getPropertyValue?.('--hud-scale') || '1';
  const foe = /** @type {any} */ (doc.querySelector?.('.hud-foe.on'));
  // An enemy frame coming or going, or its poise track, moves the card's top, so both are in the signature.
  const sig = `${scale}|${foe ? (foe.classList?.contains?.('blade') ? 'blade' : 'bar') : ''}${foe?.classList?.contains?.('poised') ? '|poised' : ''}`;
  if (c.last.sig !== sig) { c.last.sig = sig; c.node.style.setProperty?.('--hud-scale', scale); moved = true; }
  if (moved) publishCard(c);
  return f;
}

export function _resetQuestTrackerForTests() {
  dropCard();
  questTracker.forget();
  questTracker.pinned = null;
}
