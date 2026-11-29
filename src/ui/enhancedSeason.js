// @ts-check
import { seasonBookModel } from './seasonBook.js';
import { localWhenText } from '../worldEvents/eventTimers.js';
import { placeBeside } from './enhancedTimers.js';
import { t, intlLocale } from './textManager.js';

export const SEASON_TICK_MS = 1000;

const SEASON_DOOR_TEXT = Object.freeze({
  arena: () => t('season.book.door.arena', 'Arena'),
  spire: () => t('season.book.door.spire', 'Boards'),
});

/** @param {any} hooks */
export function seasonSource(hooks, { opening = false } = {}) {
  const clock = hooks?.timers?.({ ask: opening }) ?? null;
  if (!clock) return null;
  const reads = hooks.season?.({ opening, now: clock.now }) ?? null;
  const arena = hooks.arenaJoined?.() && typeof hooks.openArena === 'function' ? () => hooks.openArena() : null;
  return { ...reads, now: clock.now, seatsOpen: clock.seatsOpen, zero: clock.zero, doors: { arena, spire: clock.doors?.board ?? null } };
}

export function seasonLeftText(/** @type {number} */ ms) {
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return t('season.book.leftDays', '{d}d {h}h', { d, h: two(h) });
  if (h > 0) return `${h}:${two(m)}:${two(sec)}`;
  return `${m}:${two(sec)}`;
}
/** @type {{ loc: string, fmt: Intl.DateTimeFormat|null }|null} */
let _when = null;
export function seasonWhenText(/** @type {number} */ wallMs) {
  const loc = intlLocale();
  if (_when?.loc !== loc) {
    let fmt = null;
    try { fmt = new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch { fmt = null; }
    _when = { loc, fmt };
  }
  return _when.fmt ? _when.fmt.format(wallMs) : localWhenText(wallMs);
}

/**
 * @param {Document} doc
 * @param {{ onOpen: () => void, open?: boolean }} o
 */
export function seasonMark(doc, { onOpen, open = false }) {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'px-seasonmark';
  b.setAttribute('aria-label', t('season.book.title', 'Season'));
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.title = t('season.book.title', 'Season');
  const wreath = doc.createElement('span');
  wreath.className = 'px-laurel';
  wreath.setAttribute('aria-hidden', 'true');
  b.append(wreath);
  b.addEventListener('click', () => onOpen());
  return b;
}

export function anchorSeason(/** @type {any} */ mark, /** @type {any[]} */ chain, /** @type {any} */ profile, /** @type {any} */ host, gap = 10) {
  const marks = [...chain.filter(Boolean), mark];
  const place = () => { let at = profile; for (const m of marks) { placeBeside(m, at, host, gap); at = m; } };
  globalThis.requestAnimationFrame?.(place);
  const RO = globalThis.ResizeObserver;
  const ro = RO ? new RO(place) : null;
  for (const n of [profile, ...marks, host]) if (n) ro?.observe?.(n);
  globalThis.addEventListener?.('resize', place);
  globalThis.document?.fonts?.ready?.then?.(place).catch?.(() => {});
  return () => { ro?.disconnect?.(); globalThis.removeEventListener?.('resize', place); };
}

const shapeOf = (/** @type {any} */ model) => JSON.stringify(model?.sections?.map((s) => [s.id, !!s.lead, !!s.foot, s.rows.map((r) => [r.id, r.door ?? null])]) ?? null);

/**
 * @param {Document} doc
 * @param {{ read: (opening: boolean) => any, onClose: () => void, every?: number, door?: (fn: () => any) => any, focus?: boolean, when?: (ms: number) => string }} o
 */
export function seasonWindow(doc, { read, onClose, every = SEASON_TICK_MS, door = (fn) => fn(), focus = true, when = seasonWhenText }) {
  const el = (/** @type {string} */ tag, /** @type {string|null} */ cls, /** @type {string|null} */ text = null) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const set = (/** @type {any} */ n, /** @type {string} */ text) => { if (n && n.textContent !== text) n.textContent = text; };
  const win = el('div', 'px-win px-seasonwin');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  win.setAttribute('aria-labelledby', 'sb-title');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', 'px-gem px-corner px-' + c));
  const body = el('div', 'px-body');
  const head = el('div', 'sb-head');
  const title = el('h3', 'sb-title', t('season.book.title', 'Season'));
  title.id = 'sb-title';
  const close = el('button', 'act sb-close', t('season.book.close', 'Close'));
  /** @type {any} */ (close).type = 'button';
  close.addEventListener('click', () => onClose());
  head.append(title, close);
  const list = el('div', 'sb-list');
  body.append(head, list);
  win.append(body);

  /** @type {Map<string, any>} */
  let drawn = new Map();
  let shape = null;
  let first = true;
  const build = (/** @type {any} */ model) => {
    const had = doc.activeElement;
    let kept = null;
    for (const [sid, s] of drawn) for (const [rid, r] of s.rows) if (r.door && r.door === had) kept = `${sid}:${rid}`;
    drawn = new Map();
    list.textContent = '';
    if (!model) list.append(el('p', 'sb-empty', t('season.book.noClock', 'The world\'s clock can\'t be read right now.')));
    for (const s of model?.sections ?? []) {
      const sec = el('section', 'sb-section sb-' + s.id);
      const shead = el('div', 'sb-shead');
      const stext = el('div', 'sb-stext');
      const stitle = el('h4', 'sb-stitle'), ssub = el('span', 'sb-ssub');
      stext.append(stitle, ssub);
      const clock = el('div', 'sb-clock');
      const count = el('span', 'sb-count'), whenAt = el('span', 'sb-when');
      clock.append(count, whenAt);
      shead.append(stext, clock);
      sec.append(shead);
      const lead = s.lead ? el('p', 'sb-lead') : null;
      if (lead) sec.append(lead);
      const rows = new Map();
      for (const r of s.rows) {
        const row = el('div', 'sb-row sb-' + r.id);
        const text = el('div', 'sb-text');
        const line = el('div', 'sb-line');
        const name = el('span', 'sb-name'), standing = el('span', 'sb-standing'), about = el('p', 'sb-about');
        line.append(name, standing);
        text.append(line, about);
        row.append(text);
        const words = r.door ? SEASON_DOOR_TEXT[r.door] : null;
        let go = null;
        if (words) {
          go = el('button', 'act sb-door', words());
          /** @type {any} */ (go).type = 'button';
          const which = r.door;
          go.addEventListener('click', () => { const fn = read(false)?.doors?.[which]; if (typeof fn === 'function') door(fn); });
          row.append(go);
        }
        sec.append(row);
        rows.set(r.id, { name, standing, about, door: go });
      }
      const foot = s.foot ? el('p', 'sb-foot') : null;
      if (foot) sec.append(foot);
      list.append(sec);
      drawn.set(s.id, { title: stitle, sub: ssub, lead, foot, count, when: whenAt, rows });
    }
    if (kept) {
      const [sid, rid] = kept.split(':');
      drawn.get(sid)?.rows.get(rid)?.door?.focus?.({ preventScroll: true });
    }
  };
  const draw = () => {
    const src = read(first);
    first = false;
    const model = src ? seasonBookModel(src) : null;
    const now = Number(src?.now) || Date.now();
    const offset = now - Date.now();
    const nextShape = shapeOf(model);
    if (nextShape !== shape) { shape = nextShape; build(model); }
    for (const s of model?.sections ?? []) {
      const d = drawn.get(s.id);
      if (!d) continue;
      set(d.title, s.title);
      set(d.sub, s.sub);
      if (d.lead) set(d.lead, s.lead);
      if (d.foot) set(d.foot, s.foot);
      for (const r of s.rows) {
        const n = d.rows.get(r.id);
        if (!n) continue;
        set(n.name, r.name);
        set(n.about, r.about);
        set(n.standing, r.standing ?? '');
        if (n.standing.hidden !== !r.standing) n.standing.hidden = !r.standing;
      }
      set(d.count, seasonLeftText(s.at - now));
      const at = when(s.at - offset);
      set(d.when, s.atLabel === 'opens' ? t('season.book.opens', 'opens {when}', { when: at }) : t('season.book.ends', 'ends {when}', { when: at }));
    }
  };
  let tick = null;
  const step = () => { if (win.isConnected === false && tick) { clearInterval(tick); tick = null; return; } draw(); };
  draw();
  tick = setInterval(step, every);
  if (focus) globalThis.requestAnimationFrame?.(() => close.focus?.({ preventScroll: true }));
  return { root: win, stop: () => { if (tick) clearInterval(tick); tick = null; }, draw, close };
}
