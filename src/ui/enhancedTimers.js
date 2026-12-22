// @ts-check
import { eventTimerRows, timerText, localWhenText, timerGroups } from '../worldEvents/eventTimers.js';
import { t } from './textManager.js';
import { zoomOf } from './windowScale.js';

export const TIMER_DOOR_TEXT = Object.freeze({ board: 'Boards' });

export const TIMER_KINDS = Object.freeze(['gate', 'serpent', 'super', 'engine', 'ketch', 'elite', 'raid', 'battle', 'seat', 'reset']);

export const timerGroupTitle = (id) => ({
  world: () => t('timers.group.world', 'World events'),
  spire: () => t('timers.group.spire', 'The Battlespire'),
  raids: () => t('timers.group.raids', 'Town raids'),
  seats: () => t('timers.group.seats', 'Seats and battles'),
  resets: () => t('timers.group.resets', 'Resets'),
})[id]?.() ?? '';
export const timerGroupChip = (id) => ({
  all: () => t('timers.chip.all', 'All'),
  world: () => t('timers.chip.world', 'World'),
  spire: () => t('timers.chip.spire', 'Spire'),
  raids: () => t('timers.chip.raids', 'Raids'),
  seats: () => t('timers.chip.seats', 'Seats'),
  resets: () => t('timers.chip.resets', 'Resets'),
})[id]?.() ?? '';
let shownGroup = 'all';

/**
 * @param {Document} doc
 * @param {{ onOpen: () => void, open?: boolean }} o
 */
export function timersMark(doc, { onOpen, open = false }) {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'px-timersmark';
  b.setAttribute('aria-label', t('timers.mark.label', 'Timers: gates, the sea serpent, the Abyss Dungeon, the Starfall, the Sky-Ketch, raids, battles and resets'));
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.title = t('timers.title', 'Timers');
  const glass = doc.createElement('span');
  glass.className = 'px-hourglass';
  glass.setAttribute('aria-hidden', 'true');
  b.append(glass);
  b.addEventListener('click', () => onOpen());
  return b;
}

export function placeBeside(mark, profile, host, gap = 10) {
  if (!mark || !profile || !host?.getBoundingClientRect) return;
  const p = profile.getBoundingClientRect(), h = host.getBoundingClientRect();
  if (!p.width) return;
  const k = zoomOf(host);   // the rects are in page pixels; right/top and offsetHeight are in the zoomed window's own
  mark.style.right = `${Math.round((h.right - p.left) / k + gap)}px`;
  mark.style.top = `${Math.round((p.top - h.top) / k + (p.height / k - (mark.offsetHeight || p.height / k)) / 2)}px`;
}

export function anchorBeside(mark, profile, host, gap = 10) {
  const place = () => placeBeside(mark, profile, host, gap);
  globalThis.requestAnimationFrame?.(place);
  const RO = globalThis.ResizeObserver;
  const ro = RO ? new RO(place) : null;
  ro?.observe?.(profile); ro?.observe?.(host);
  globalThis.addEventListener?.('resize', place);
  globalThis.document?.fonts?.ready?.then?.(place).catch?.(() => {});
  return () => { ro?.disconnect?.(); globalThis.removeEventListener?.('resize', place); };
}

/**
 * @param {Document} doc
 * @param {{ read: () => any, onClose: () => void, every?: number, door?: (fn: () => any) => any, group?: string, focus?: boolean }} o
 */
export function timersWindow(doc, { read, onClose, every = 1000, door = (fn) => fn(), group = shownGroup, focus = true }) {
  const el = (tag, cls, text) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const classes = (...names) => names.filter(Boolean).join(' ');
  const win = el('div', 'px-win px-timerswin');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  win.setAttribute('aria-labelledby', 'tm-title');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));
  const body = el('div', 'px-body');
  const head = el('div', 'tm-head');
  const title = el('h3', 'tm-title', t('timers.title', 'Timers'));
  title.id = 'tm-title';
  head.append(title);
  const close = el('button', 'act tm-close', t('timers.close', 'Close'));
  /** @type {any} */ (close).type = 'button';
  close.addEventListener('click', () => onClose());
  head.append(close);
  body.append(head);
  body.append(el('p', 'tm-lead', t('timers.lead', 'Times are shown in your local time. The countdowns update live.')));
  const bar = el('div', 'tm-groups');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', t('timers.groups', 'Which timers to show'));
  body.append(bar);
  const list = el('div', 'tm-list');
  body.append(list);
  win.append(body);

  let showing = group;
  /** @type {Map<string, any>} */
  let cells = new Map();
  /** @type {Map<string, { b: any, count: any }>} */
  let chips = new Map();
  let shape = null;
  let barIds = null;
  const chipSay = ({ b, count }, id, n, live) => {
    const on = id === showing;
    b.className = classes('act', 'tm-chip', `tm-chip-${id}`, on && 'on', live && 'live');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', `${timerGroupChip(id)} ${n}${live ? `, ${t('timers.underWay', '{n} under way', { n: live })}` : ''}`);
    if (count.textContent !== String(n)) count.textContent = String(n);
  };
  const draw = () => {
    const src = read();
    const rows = src ? eventTimerRows(src) : [];
    const now = Number(src?.now) || Date.now();
    const offset = now - Date.now();
    const groups = timerGroups(rows);
    if (showing !== 'all' && !groups.some((g) => g.id === showing)) { showing = 'all'; shownGroup = 'all'; }
    const counts = [{ id: 'all', n: rows.length, live: groups.reduce((a, g) => a + g.live, 0) }, ...groups.map((g) => ({ id: g.id, n: g.rows.length, live: g.live }))];
    const ids = groups.length ? counts.map((c) => c.id).join(' ') : '';
    if (ids !== barIds) {
      barIds = ids;
      const had = [...chips].find(([, c]) => c.b === doc.activeElement)?.[0] ?? null;
      chips = new Map();
      bar.textContent = '';
      if (groups.length) {
        for (const { id } of counts) {
          const b = el('button', 'act tm-chip');
          /** @type {any} */ (b).type = 'button';
          b.setAttribute('data-focus', `timers-${id}`);
          const count = el('span', 'tm-chip-n', '');
          b.append(el('span', 'tm-chip-name', timerGroupChip(id)), count);
          b.addEventListener('click', () => {
            if (showing !== id) list.scrollTop = 0;
            showing = id; shownGroup = id; draw();
          });
          bar.append(b);
          chips.set(id, { b, count });
        }
      }
      if (had) /** @type {any} */ (chips.get(had) ?? chips.get('all'))?.b?.focus?.({ preventScroll: true });
    }
    for (const { id, n, live } of counts) { const c = chips.get(id); if (c) chipSay(c, id, n, live); }
    const shown = showing === 'all' ? groups : groups.filter((g) => g.id === showing);
    const nextShape = JSON.stringify([showing, shown.map((g) => [g.id, g.live, g.rows.map((r) => [r.id, r.live, r.title, r.where, r.detail, r.door ?? null])])]);
    if (nextShape !== shape) {
      shape = nextShape;
      cells = new Map();
      list.textContent = '';
      if (!rows.length) list.append(el('p', 'tm-empty', t('timers.empty', 'Timers could not load right now. Try again in a moment.')));
      for (const g of shown) {
        const h = el('h4', classes('tm-section', `tm-g-${g.id}`));
        h.append(el('span', 'tm-section-name', timerGroupTitle(g.id)));
        if (g.live) h.append(el('span', 'tm-section-live', t('timers.underWay', '{n} under way', { n: g.live })));
        list.append(h);
        for (const r of g.rows) {
          const row = el('div', `tm-row tm-${r.kind}${r.live ? ' live' : ''}`);
          const text = el('div', 'tm-text');
          text.append(el('span', 'tm-name', r.title));
          if (r.where) text.append(el('span', 'tm-where', r.where));
          if (r.detail) text.append(el('span', 'tm-detail', r.detail));
          const clock = el('div', 'tm-clock');
          const count = el('span', 'tm-count');
          const when = el('span', 'tm-when');
          if (r.live) clock.append(el('span', 'tm-badge', t('timers.now', 'Now')));
          clock.append(count, when);
          row.append(text, clock);
          if (TIMER_DOOR_TEXT[r.door]) {
            const go = el('button', 'act tm-door', TIMER_DOOR_TEXT[r.door]);
            /** @type {any} */ (go).type = 'button';
            const which = r.door;
            go.addEventListener('click', () => { const fn = read()?.doors?.[which]; if (typeof fn === 'function') door(fn); });
            row.append(go);
          }
          list.append(row);
          cells.set(r.id, { count, when });
        }
      }
    }
    for (const r of rows) {
      const c = cells.get(r.id);
      if (!c) continue;
      const left = timerText(r.at - now);
      if (c.count.textContent !== left) c.count.textContent = left;
      const at = localWhenText(r.at - offset), when = r.live ? t('timers.ends', 'ends {when}', { when: at }) : t('timers.at', 'at {when}', { when: at });
      if (c.when.textContent !== when) c.when.textContent = when;
    }
  };
  let tick = null;
  const step = () => { if (win.isConnected === false && tick) { clearInterval(tick); tick = null; return; } draw(); };
  draw();
  tick = setInterval(step, every);
  if (focus) globalThis.requestAnimationFrame?.(() => { if (!win.contains?.(doc.activeElement)) close.focus?.({ preventScroll: true }); });
  return { root: win, stop: () => { if (tick) clearInterval(tick); tick = null; }, draw, close };
}
