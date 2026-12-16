// @ts-check
import { garrisonsRead, garrisonRecruit, garrisonOrders, garrisonDismiss } from '../net/accountClient.js';

export const GARRISON_REFRESH_MS = 2 * 60_000;
export const GARRISON_RETRY_MS = 30_000;

/** The watch rings the account service reports for garrisons with crossbowmen on patrol, at their towns. */
export function garrisonWatches(all, townOf) {
  const out = [];
  for (const g of all ?? []) {
    const tw = g?.reach > 0 ? townOf(g.mapId) : null;
    if (tw) out.push({ x: tw.px + 0.5, y: tw.py + 0.5, r: Number(g.reach) });
  }
  return out;
}

/**
 * @param {{ io: () => any, character: () => (string | null), sectorOf?: (mapId: number) => (number | null),
 *   nowMs?: () => number, }} deps
 */
export function createGarrisonBook({ io, character, sectorOf = () => null, nowMs = Date.now }) {
  /** @type {any[]} */
  let all = [];
  /** @type {any} */
  let mine = null;
  let nextAt = 0;
  /** @type {Promise<any>|null} */
  let asking = null;
  let version = 0;
  let whose = '';
  let loaded = false;

  function refresh(force = false) {
    const t = nowMs();
    const ch = character?.() ?? null;
    if (ch !== whose) { whose = ch ?? ''; force = true; loaded = false; mine = null; }
    if (asking) return asking;
    if (!force && t < nextAt) return Promise.resolve(null);
    const door = io?.();
    if (!door) { nextAt = t + GARRISON_RETRY_MS; return Promise.resolve(null); }
    asking = garrisonsRead(door, ch).then((r) => {
      if (r?.ok && Array.isArray(r.data?.all)) { all = r.data.all; mine = r.data.mine ?? null; loaded = true; version++; nextAt = nowMs() + GARRISON_REFRESH_MS; }
      else nextAt = nowMs() + GARRISON_RETRY_MS;
      return r;
    }, () => { nextAt = nowMs() + GARRISON_RETRY_MS; return null; }).finally(() => { asking = null; });
    return asking;
  }

  async function act(fn, body) {
    const door = io?.();
    const ch = character?.() ?? null;
    if (!door || !ch) return { ok: false, error: 'offline' };
    const r = await fn(door, { character: ch, ...body });
    if (r?.ok) await refresh(true);
    return r?.ok ? { ok: true, ...(r.data ?? {}) } : r;
  }

  return {
    refresh,
    all: () => { refresh(); return all; },
    mine: () => { refresh(); return mine; },
    recruit: (which, type, n) => act(garrisonRecruit, { which, type, n }),
    dismiss: (which, type, n) => act(garrisonDismiss, { which, type, n }),
    orders: (which, orders) => {
      const g = mine?.[which];
      const sector = g ? sectorOf(g.mapId) : null;
      return act(garrisonOrders, { which, routes: orders.routes, march: orders.march, ...(Number.isSafeInteger(sector) ? { sector } : {}) });
    },
    sig: () => `${version}|${whose}`,
    loaded: () => loaded,
  };
}
