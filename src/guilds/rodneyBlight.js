// @ts-check
// The client book of the blight slices as the account service reports them, held back by company and charter
// territories. Online only; offline the book stays empty.
import { blightRead, blightPush } from '../net/accountClient.js';
import { BLIGHT_SECTORS, BLIGHT_PUSH_REACH, sectorAngle, sectorOf, blightEdge, blightDepth } from '../net/blightLaw.js';
import { wildInside } from '../world/wildZone.js';
import { TERRITORY_FULL_XP } from '../net/territoryLaw.js';

export const BLIGHT_REFRESH_MS = 10 * 60_000;
export const BLIGHT_RETRY_MS = 60_000;
const ZONE_REACH_PX = 160;

/**
 * @param {{ io: () => any, mask: () => any, territory: () => any, here: () => ({ x: number, y: number } | null),
 *   townPixel: (region: number, location: number) => ({ x: number, y: number } | null), nowMs?: () => number,
 *   watches?: () => { x: number, y: number, r: number }[] }} deps
 */
export function createRodneyBlight({ io, mask, territory, here, townPixel, watches = () => [], nowMs = Date.now }) {
  /** @type {number[]|null} */
  let extras = null;
  let nextAt = 0;
  /** @type {Promise<any>|null} */
  let asking = null;
  let version = 0;
  /** @type {{ centre: { x: number, y: number }, zone: number[] }|null} */
  let geo = null;
  let edgeKey = '';
  /** @type {any[]|null} */
  let edge = null;

  function refresh(force = false) {
    const t = nowMs();
    if (asking) return asking;
    if (!force && t < nextAt) return Promise.resolve(null);
    const door = io?.();
    if (!door) { nextAt = t + BLIGHT_RETRY_MS; return Promise.resolve(null); }
    asking = blightRead(door).then((r) => {
      if (r?.ok && Array.isArray(r.data?.extras)) { extras = r.data.extras; version++; nextAt = nowMs() + BLIGHT_REFRESH_MS; }
      else nextAt = nowMs() + BLIGHT_RETRY_MS;
      return r;
    }, () => { nextAt = nowMs() + BLIGHT_RETRY_MS; return null; }).finally(() => { asking = null; });
    return asking;
  }

  function geometry() {
    if (geo) return geo;
    const m = mask?.();
    const bx = m?.box;
    if (!bx) return null;
    const centre = { x: (bx.x0 + bx.x1 + 1) / 2, y: (bx.y0 + bx.y1 + 1) / 2 };
    const zone = [];
    for (let i = 0; i < BLIGHT_SECTORS; i++) {
      const a = sectorAngle(i), ux = Math.cos(a), uy = Math.sin(a);
      let last = 0;
      for (let d = 0; d <= ZONE_REACH_PX; d += 0.5) {
        if (wildInside(m, Math.floor(centre.x + ux * d), Math.floor(centre.y + uy * d))) last = d;
      }
      zone.push(last);
    }
    geo = { centre, zone };
    return geo;
  }

  function patches() {
    const T = territory?.();
    if (!T) return [];
    return [...T.marks(), ...T.charterMarks()].map((p) => ({ x: p.x, y: p.y, r: p.r, strength: p.strength ?? 0 }));
  }
  // Crossbowmen on patrol hold a ring round their garrison's town at full strength; the account service reports its reach.
  const rings = () => (watches?.() ?? []).filter((w) => w.r > 0).map((w) => ({ x: w.x, y: w.y, r: w.r, strength: TERRITORY_FULL_XP }));
  const ringKey = () => rings().map((w) => `${w.x},${w.y},${w.r}`).join(';');

  function edgeNow() {
    refresh();
    const g = geometry();
    if (!g || !extras) return null;
    const key = `${version}|${territory?.()?.sig?.() ?? ''}|${ringKey()}`;
    if (key !== edgeKey || !edge) { edgeKey = key; edge = blightEdge(g.centre, g.zone, extras, [...patches(), ...rings()]); }
    return edge;
  }

  function depthAt(x, y) {
    const e = edgeNow(), g = geo;
    if (!e || !g) return null;
    const m = mask?.();
    if (m && wildInside(m, Math.floor(x), Math.floor(y))) return -1;
    return blightDepth(g.centre, e, x, y);
  }

  return {
    refresh,
    shape: () => { const e = edgeNow(); return e && geo ? { centre: geo.centre, edge: e } : null; },
    here: () => { const p = here?.(); const d = p ? depthAt(p.x + 0.5, p.y + 0.5) : null; return d != null && d > 0; },
    raidCleared: async (raid) => {
      const m = /^(\d+):(\d+):\d+$/.exec(String(raid ?? ''));
      const door = io?.();
      if (!m || !door) return null;
      const p = townPixel(Number(m[1]), Number(m[2]));
      const g = geometry();
      if (!p || !g) return null;
      const d = depthAt(p.x + 0.5, p.y + 0.5);
      if (d == null || d < -BLIGHT_PUSH_REACH) return null;
      const r = await blightPush(door, raid, sectorOf(p.x + 0.5 - g.centre.x, p.y + 0.5 - g.centre.y));
      if (r?.ok && r.data?.pushed) { await refresh(true); return { pushed: true }; }
      return null;
    },
    sectorAt: (x, y) => { const g = geometry(); return g ? sectorOf(x + 0.5 - g.centre.x, y + 0.5 - g.centre.y) : null; },
    sig: () => `${version}|${territory?.()?.sig?.() ?? ''}|${ringKey()}`,
  };
}
