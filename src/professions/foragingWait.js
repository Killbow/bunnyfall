import { WaitWindow } from '../ui/waitWindow.js';

export const WAIT_PER_HOUR = 8;
export const waitRealSeconds = (minutes) => Math.round((minutes / 60) * WAIT_PER_HOUR * 100) / 100;

export const waitLine = (label) => `${label || 'Time passes'}...`;
// A saved wait is cut to eight game hours; a wait built in play is not cut.
export const FORAGING_WAIT_MAX_SECONDS = waitRealSeconds(8 * 60);
export const FORAGING_WAIT_HELD_MAX = 16;
export function saneWait(r) {
  if (!r || typeof r !== 'object') return null;
  const seconds = Number.isFinite(r.seconds) && r.seconds > 0 ? Math.min(FORAGING_WAIT_MAX_SECONDS, r.seconds) : 0;
  const held = (Array.isArray(r.held) ? r.held : []).filter((k) => k && typeof k === 'object' && !Array.isArray(k)).slice(0, FORAGING_WAIT_HELD_MAX);
  if (seconds <= 0 && !held.length) return null;
  return { seconds, label: typeof r.label === 'string' ? r.label.slice(0, 60) : null, held };
}

export function createForagingWait({ entity, showOverlay = null, overlayActive = () => false, enemiesNear = () => false, online = () => true, revive = null } = {}) {
  let _win = null;
  let _held = [];
  let _ours = null;
  let _gen = 0;

  const own = (r) => { if (entity) entity.foragingWait = r; _ours = r; return r; };
  const record = () => {
    if (!entity) return null;
    const r = entity.foragingWait ?? null;
    if (r === _ours) return r;
    _held = [];
    _gen++;
    const sane = saneWait(r);
    own(sane);
    for (const keep of sane?.held ?? []) _held.push({ fn: () => revive?.(keep), keep });
    return sane;
  };
  const pending = () => (record()?.seconds ?? 0) > 0;
  const write = (seconds) => {
    const r = record();
    const held = _held.map((h) => h.keep).filter(Boolean);
    if (seconds <= 0 && !held.length) { own(null); return null; }
    return own({ seconds: Math.max(0, seconds), label: r?.label ?? null, held });
  };

  let _releasing = false;
  // One release runs only the boxes held when it began, and a box it shows is not held again.
  function release() {
    _releasing = true;
    try {
      for (let n = _held.length; n > 0 && _held.length && !pending() && !_win && !overlayActive(); n--) {
        const { fn } = _held.shift();
        write(0);
        try { fn(); } catch (e) { console.warn('[foragingWait] a held box threw', e); }
      }
    } finally { _releasing = false; }
  }

  function add(gameSeconds, label = null) {
    if (!entity || !(gameSeconds > 0)) return 0;
    const real = waitRealSeconds(gameSeconds / 60);
    const r = record();
    if (r && r.seconds > 0) {
      _win?.extend(real);
      r.seconds += real;
    } else {
      own({ seconds: real, label: label ?? null, held: r?.held ?? [] });
    }
    return real;
  }

  function open() {
    const r = record();
    const gen = _gen;
    _win = new WaitWindow({
      busy: waitLine(r.label), seconds: r.seconds, interruptWhen: () => !!enemiesNear(),
      onClosed: () => {
        _win = null;
        if (gen === _gen) write(0);
      },
    });
    showOverlay?.(_win);
    return _win;
  }

  function tick() {
    if (!entity) return null;
    if (!online()) {
      // Offline has no waits, so a save made mid-wait online and loaded offline forgives the rest.
      if (pending()) write(0);
      release();
      return null;
    }
    if (_win) {
      if (!_win.done && record()) record().seconds = _win.remaining;
      return _win;
    }
    if (pending()) return overlayActive() ? null : open();
    release();
    return null;
  }

  return {
    add, tick,
    holds: () => !_releasing && (pending() || !!_win || _held.length > 0),
    hold(fn, keep = null) {
      if (typeof fn !== 'function') return;
      record();
      _held.push({ fn, keep: keep && typeof keep === 'object' ? keep : null });
      write(record()?.seconds ?? 0);
    },
    get window() { return _win; },
  };
}
