// @ts-check
import { busyUntil } from '../net/accountClient.js';
import { arenaSeasonOf } from '../net/arenaLaw.js';

export const SEASON_BOARD_FRESH_MS = 60_000;
export const SEASON_BOARDS = Object.freeze({ spire: 'eg', iliac: 'iliac', gambit: 'gambit' });
const SIGNED_OUT = new Set(['no-session', 'auth']);

export const boardSeasonOf = (/** @type {any} */ data) => {
  const s = data?.season, n = typeof s === 'number' ? s : s?.n;
  return Number.isSafeInteger(n) ? n : null;
};

/**
 * @param {() => any} world
 * @param {{ now?: () => number, hidden?: () => boolean, busy?: () => boolean }} [o]
 */
export function createSeasonBook(world, {
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  hidden = () => !!globalThis.document?.hidden,
  busy = () => busyUntil() > Date.now(),
} = {}) {
  // Read under a try: the pause door is built before the world host's last declarations.
  const held = () => { try { return world?.() ?? null; } catch { return null; } };
  /** @type {Record<string, { state: 'asking' | 'ok' | 'failed', data: any, at: number, out: boolean, askedFor: number|null }>} */
  let reads = {};
  let arena = { board: null, who: /** @type {string|null} */ (null), state: 'asking', at: -Infinity, out: false, askedFor: /** @type {number|null} */ (null) };
  let whose = /** @type {string|null|undefined} */ (undefined);
  const fresh = () => ({ state: /** @type {'asking'} */ ('asking'), data: null, at: -Infinity, out: false, askedFor: null });
  const wants = (/** @type {any} */ r, /** @type {number} */ season, /** @type {boolean} */ opening) =>
    !r.out && (r.askedFor !== season || (opening && now() - r.at >= SEASON_BOARD_FRESH_MS));
  const quiet = () => { try { return !!hidden() || !!busy(); } catch { return false; } };
  function ask(/** @type {any} */ w, /** @type {string} */ id, /** @type {number} */ season) {
    const r = reads[id] ?? (reads[id] = fresh());
    r.out = true;
    r.at = now();
    r.askedFor = season;
    let p;
    try { p = w?.[SEASON_BOARDS[id]]?.board?.(); } catch { p = null; }
    Promise.resolve(p).then((a) => {
      // A failed ask keeps the last good answer; only a signed-out error drops it.
      if (a?.ok && a.data) { r.data = a.data; r.state = 'ok'; }
      else if (SIGNED_OUT.has(a?.error)) { r.data = null; r.state = 'failed'; }
      else if (!r.data) r.state = 'failed';
    }, () => { if (!r.data) r.state = 'failed'; }).finally(() => { r.out = false; });
  }
  const view = (/** @type {any} */ r, /** @type {number} */ season) => {
    const s = boardSeasonOf(r.data);
    if (r.data && (s == null || s === season)) return { state: 'ok', data: r.data };
    return { state: r.out || r.state === 'asking' ? 'asking' : 'failed', data: null };
  };
  function arenaView(/** @type {any} */ a, /** @type {string} */ who, /** @type {number} */ season, /** @type {boolean} */ may, /** @type {boolean} */ opening) {
    const board = a.board?.() ?? null;
    if (board && board !== arena.board) { arena.board = board; arena.who = who; }
    const s = boardSeasonOf(board);
    const mine = board && arena.who === who && (s == null || s === season);
    if (may && !arena.out && (wants(arena, season, opening) || (board && !mine))) {
      arena.out = true;
      arena.at = now();
      arena.askedFor = season;
      let p;
      try { if (board) a.refresh?.(); p = board ? null : a.fetchBoard?.(); } catch { p = null; }
      Promise.resolve(p).then((b) => { if (b) arena.state = 'ok'; else if (!a.board?.()) arena.state = 'failed'; }, () => { arena.state = 'failed'; })
        .finally(() => { arena.out = false; });
    }
    if (mine) return { state: 'ok', data: board };
    return { state: arena.out || arena.state === 'asking' ? 'asking' : 'failed', data: null };
  }
  return {
    source({ opening = false, now: nowMs = Date.now() } = {}) {
      const w = held();
      const season = arenaSeasonOf(Math.floor(Number(nowMs) / 1000) || 0);
      let who = null, guest = false;
      try { who = w?.eg?.me?.() ?? null; guest = !!w?.eg?.guest?.(); } catch { who = null; }
      // Another account's reads go; the arena board stays bound to the account it landed under.
      if (who !== whose) { whose = who; reads = {}; arena = { ...fresh(), board: arena.board, who: arena.who }; }
      let sea = null;
      try { sea = w?.ledger?.season?.() ?? null; } catch { sea = null; }
      if (!who || guest) return { signedIn: !!who, guest, boards: {}, sea };
      const asking = !quiet();
      const boards = {};
      for (const id of Object.keys(SEASON_BOARDS)) {
        const r = reads[id] ?? (reads[id] = fresh());
        if (asking && wants(r, season, opening)) ask(w, id, season);
        boards[id] = view(r, season);
      }
      let live = false;
      try { live = !!w?.arena?.live?.(); if (live) boards.arena = arenaView(w.arena, who, season, asking, opening); } catch { live = false; }
      if (!live) boards.arena = null;
      return { signedIn: true, guest: false, boards, sea };
    },
  };
}
