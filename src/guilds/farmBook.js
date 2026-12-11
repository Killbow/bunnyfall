// @ts-check
import { farmsRead, farmBuy, farmCrop, farmRelease, farmChore, farmPalAct, farmGardenAct, farmMarketAct } from '../net/accountClient.js';
import { marketToday, saleOf } from '../net/farm/marketLaw.js';
import { walletReserve } from '../net/realmGoldLaw.js';
import { inTerritory } from '../net/territoryLaw.js';
import { farmsOpenToAll } from '../net/callingLaw.js';

export const FARM_REFRESH_MS = 2 * 60_000;
export const FARM_RETRY_MS = 30_000;
export const FARM_OFFERS_MAX = 8;

/** @param {{ io: () => any, character: () => (string | null), territory: () => any, places: () => { mapId: number, px: number, py: number, name: string, region: number }[], climateAt: (px: number, py: number) => number, here: () => ({ x: number, y: number } | null), realm?: () => (((o: any) => Promise<any>) | null), wallet?: (region: number) => any, nowMs?: () => number, }} deps */
export function createFarmBook({ io, character, territory, places, climateAt, here, nowMs = Date.now, realm = null, wallet = null }) {
  /** @type {any[]} */
  let all = [];
  /** @type {any} */
  let mine = null;
  let nextAt = 0;
  /** @type {Promise<any>|null} */
  let asking = null;
  let version = 0;
  let whose = '';
  /** @type {Map<number, any>|null} */
  let placeOf = null;
  const place = (mapId) => { if (!placeOf) placeOf = new Map(places().map((p) => [p.mapId >>> 0, p])); return placeOf.get(mapId >>> 0) ?? null; };

  function patches() {
    const T = territory?.();
    return T ? [T.mine(), T.myCharter()].filter(Boolean) : [];
  }
  const inside = (p, ps) => ps.some((t) => inTerritory(p.px + 0.5, p.py + 0.5, t));
  const patchesOf = (T, gid) => [T.marks().find((m) => m.id === gid), T.charterMarks().find((c) => c.members.some((m) => m.id === gid))];
  const pixelOf = (m) => (m ? [Math.floor(m.x), Math.floor(m.y)] : null);
  const placesOf = (p, t, c) => ({ at: [p.px, p.py], hall: pixelOf(t), hallMap: t ? Number(t.mapId) : null, capital: pixelOf(c), capMap: c ? Number(c.mapId) : null });
  const reported = new Set();
  let reports = [];
  const refused = new Map();

  function lapse() {
    const T = territory?.();
    if (!mine?.farms?.length || !T?.loaded?.()) return;
    // The owner comes from the farms read: the guild book may be unread or another character's.
    const owner = new Map(all.map((f) => [f.mapId >>> 0, f.guildId]));
    for (const f of mine.farms) {
      const p = place(f.mapId), gid = owner.get(f.mapId >>> 0), ps = p && gid ? patchesOf(T, gid) : null;
      if (!ps) continue;
      const id = f.mapId >>> 0, sig = T.sig?.();
      if (!inside(p, ps)) {
        if (refused.get(id) !== sig) act(farmRelease, { mapId: f.mapId, lapsed: true }).then((r) => { if (r?.error === 'farm-in-reach') refused.set(id, sig); }).catch(() => {});
      } else if (f.placed === false && !reported.has(id)) {
        reported.add(id);
        reports.push({ mapId: id, ...placesOf(p, ps[0], ps[1]) });
      }
    }
  }

  function refresh(force = false) {
    const t = nowMs();
    const ch = character?.() ?? null;
    if (ch !== whose) { whose = ch ?? ''; force = true; }
    if (asking) return asking;
    if (!force && t < nextAt) return Promise.resolve(null);
    const door = io?.();
    if (!door) { nextAt = t + FARM_RETRY_MS; return Promise.resolve(null); }
    const sent = reports;
    reports = [];
    asking = farmsRead(door, ch, sent).then((r) => {
      if (r?.ok && Array.isArray(r.data?.all)) { all = r.data.all; mine = r.data.mine ?? null; version++; nextAt = nowMs() + FARM_REFRESH_MS; lapse(); }
      else { nextAt = nowMs() + FARM_RETRY_MS; reports.push(...sent); }
      return r;
    }, () => { nextAt = nowMs() + FARM_RETRY_MS; reports.push(...sent); return null; }).finally(() => { asking = null; });
    return asking;
  }

  async function act(fn, body) {
    const door = io?.();
    const ch = character?.() ?? null;
    if (!door || !ch) return { ok: false, error: 'offline' };
    const r = await fn(door, { character: ch, ...body });
    if (r?.ok) { asking = null; await refresh(true); }
    return r?.ok ? { ok: true, ...(r.data ?? {}) } : r;
  }
  const atFarm = (mapId) => { const p = place(mapId), me = here?.(); return !!p && !!me && Math.abs(me.x - p.px) <= 0 && Math.abs(me.y - p.py) <= 0; };

  return {
    refresh,
    marks: () => { refresh(); return all.map((f) => { const p = place(f.mapId); return p ? { ...f, x: p.px + 0.5, y: p.py + 0.5 } : null; }).filter(Boolean); },
    mine: () => { refresh(); return mine; },
    offers: () => {
      const ps = patches();
      if (!ps.length) return [];
      const held = new Set(all.map((f) => f.mapId >>> 0));
      const me = here?.();
      return places().filter((p) => !held.has(p.mapId >>> 0) && inside(p, ps))
        .sort((a, b) => (me ? Math.hypot(a.px - me.x, a.py - me.y) - Math.hypot(b.px - me.x, b.py - me.y) : 0))
        .slice(0, FARM_OFFERS_MAX);
    },
    atFarm,
    mineHere: (mapId) => {
      // Every building door calls this, so check for a farm before refresh() can ask the account service.
      if (!place(mapId)) return null;
      refresh();
      const f = mine?.farms?.find((x) => (x.mapId >>> 0) === (mapId >>> 0));
      return f && atFarm(mapId) ? f : null;
    },
    marketHere: (mapId) => {
      if (!place(mapId) || !atFarm(mapId) || !marketToday(mapId >>> 0, nowMs() / 1000)) return null;
      refresh();
      const f = all.find((x) => (x.mapId >>> 0) === (mapId >>> 0));
      return f ? { ...f, name: place(mapId)?.name ?? 'A farm', visitor: true } : null;
    },
    // BUNNYFALL: another Company's farm whose calling lets anyone do the daily chore (net/callingLaw.js).
    openHere: (mapId) => {
      if (!place(mapId) || !atFarm(mapId)) return null;
      refresh();
      if (mine?.farms?.some((x) => (x.mapId >>> 0) === (mapId >>> 0))) return null;
      const f = all.find((x) => (x.mapId >>> 0) === (mapId >>> 0));
      return f && farmsOpenToAll(f.tag) ? { ...f, name: place(mapId)?.name ?? 'A farm', visitor: true, open: true } : null;
    },
    // Buy and collect move gold on the realm record: the purse is reserved first and given back on a refusal.
    market: async (mapId, body = {}) => {
      const door = io?.(), ch = character?.();
      if (!door) return { ok: false, error: 'offline' };
      if (body.op !== 'buy' && body.op !== 'collect') return farmMarketAct(door, { ...body, mapId, character: ch });
      const act = realm?.(), w = wallet?.(place(mapId)?.region ?? 0);
      if (!act || !w || !ch) return { ok: false, error: 'realm-needed' };
      if (body.op === 'buy') {
        const cost = saleOf(body.material, body.qty).cost, have = typeof w.gold === 'function' ? w.gold() : w.gold;
        if (!(cost > 0) || have < cost) return { ok: false, error: 'gold' };
        return act({ reserve: walletReserve(w, cost).reserve, call: (at) => farmMarketAct(door, { ...body, mapId, character: ch, realm: at }) });
      }
      return act({ apply: (r) => { if (r?.data?.gold) w.credit(r.data.gold); }, call: (at) => farmMarketAct(door, { ...body, mapId, character: ch, realm: at }) });
    },
    hereKey: () => { const me = here?.(); return me ? `${me.x},${me.y}` : ''; },
    visibleHere: () => { const me = here?.(); return places().find((p) => p.px === me?.x && p.py === me?.y) ?? null; },
    placeOf: place,
    buy: (p, crop) => {
      const T = territory?.();
      return act(farmBuy, { mapId: p.mapId >>> 0, name: String(p.name).slice(0, 48), climate: climateAt(p.px, p.py), region: p.region, crop, ...placesOf(p, T?.mine(), T?.myCharter()) });
    },
    crop: (mapId, crop) => act(farmCrop, { mapId, crop }),
    release: (mapId) => act(farmRelease, { mapId }),
    chore: (mapId) => act(farmChore, { mapId }),
    pal: (mapId, op, kind) => act(farmPalAct, { mapId, op, kind }),   // critter friends (world/critters/palFarm.js)
    garden: (mapId, action = {}) => {
      const door = io?.(), ch = character?.();
      return door && (ch || !action.op || action.op === 'read') ? farmGardenAct(door, { ...action, mapId, character: ch }) : Promise.resolve({ ok: false, error: 'offline' });
    },
    climateOf: (mapId) => { const p = place(mapId); return p ? climateAt(p.px, p.py) : null; },
    sig: () => `${version}|${whose}`,
  };
}
